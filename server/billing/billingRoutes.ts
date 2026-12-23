import crypto from 'crypto';
import type express from 'express';
import { sanitizeText, sendApiError } from '../middleware/requestContext.js';
import {
  evaluateEntitlements,
  hasFeatureEntitlement,
  PLAN_ENTITLEMENTS,
  verifyPaymentWebhookSignature,
  type PlanId,
} from './billingService.js';
import type { SessionIdentity } from '../tenants/types.js';

export interface BillingRoutesDeps {
  readJsonFile: <T>(filePath: string, fallback: T) => T;
  writeJsonFile: (filePath: string, value: unknown) => void;
  getSubscriptionFilePath: () => string;
  getBillingEventsFilePath: () => string;
  getActiveMemberCount: () => number;
  getOrgCounts: () => { companyCount: number; branchCount: number };
  requireMemberSession: (req: express.Request, res: express.Response) => { payload: SessionIdentity } | null;
  requireManagerSession: (req: express.Request, res: express.Response) => { payload: SessionIdentity } | null;
}

interface BillingEventRecord {
  id: string;
  provider: string;
  eventType: string;
  orderCode?: string;
  amountVnd?: number;
  verified: boolean;
  mode: 'sandbox';
  receivedAt: string;
}

export function registerSaaSBillingRoutes(app: express.Express, deps: BillingRoutesDeps): void {
  const getWebhookSecret = () => String(process.env.NEXO_PAYMENT_WEBHOOK_SECRET || process.env.KOVA_WEBHOOK_SECRET || '').trim();

  app.get('/api/v2/billing/entitlements', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const saved = deps.readJsonFile<{ planId?: string; status?: string; renewAt?: string }>(
      deps.getSubscriptionFilePath(),
      {}
    );
    const planId: PlanId =
      saved.planId === 'starter' || saved.planId === 'enterprise' ? saved.planId : 'growth';
    const { companyCount, branchCount } = deps.getOrgCounts();
    const evaluation = evaluateEntitlements({
      planId,
      status: saved.status === 'active' ? 'active' : 'trial',
      renewAtIso: saved.renewAt || new Date(Date.now() + 14 * 86_400_000).toISOString(),
      activeUsers: Math.max(1, deps.getActiveMemberCount()),
      companyCount,
      branchCount,
      hasLivePaymentSecret: Boolean(getWebhookSecret()),
    });
    const featureCheck = sanitizeText(req.query.feature || '', 64);
    res.json({
      ok: true,
      plan: PLAN_ENTITLEMENTS[planId],
      plans: Object.values(PLAN_ENTITLEMENTS),
      evaluation,
      ...(featureCheck ? { featureAllowed: hasFeatureEntitlement(planId, featureCheck) } : {}),
      events: deps.readJsonFile<BillingEventRecord[]>(deps.getBillingEventsFilePath(), []).slice(0, 20),
    });
  });

  // Sandbox payment intent endpoint — NEVER marks invoice paid automatically!
  app.post('/api/v2/billing/sandbox-intent', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const targetPlan = String(req.body?.planId || 'growth') as PlanId;
    if (!PLAN_ENTITLEMENTS[targetPlan]) {
      sendApiError(req, res, 400, 'INVALID_PLAN', 'Gói dịch vụ không hợp lệ.');
      return;
    }
    const billingCycle = req.body?.billingCycle === 'monthly' ? 'monthly' : 'annual';
    const plan = PLAN_ENTITLEMENTS[targetPlan];
    const months = billingCycle === 'annual' ? 12 : 1;
    const amountVnd = (billingCycle === 'annual' ? plan.annualMonthlyVnd : plan.monthlyVnd) * months;
    const intentId = `sbx_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
    const events = deps.readJsonFile<BillingEventRecord[]>(deps.getBillingEventsFilePath(), []);
    deps.writeJsonFile(deps.getBillingEventsFilePath(), [
      {
        id: intentId,
        provider: 'sandbox_manual_transfer',
        eventType: 'intent.created_awaiting_verification',
        orderCode: intentId.toUpperCase(),
        amountVnd,
        verified: false,
        mode: 'sandbox' as const,
        receivedAt: new Date().toISOString(),
      },
      ...events,
    ].slice(0, 100));
    res.status(201).json({
      ok: true,
      mode: 'sandbox',
      status: 'awaiting_verified_payment',
      message:
        'Chế độ Sandbox: Đã tạo yêu cầu thanh toán chờ đối soát. Hệ thống KHÔNG tự động giả lập thanh toán thành công.',
      intent: {
        id: intentId,
        planId: targetPlan,
        billingCycle,
        months,
        amountVnd,
      },
    });
  });

  // HMAC-SHA256 verified billing webhook
  app.post('/api/v2/webhooks/billing', (req, res) => {
    const secret = getWebhookSecret();
    if (!secret) {
      sendApiError(
        req,
        res,
        503,
        'BILLING_WEBHOOK_NOT_CONFIGURED',
        'Chưa cấu hình NEXO_PAYMENT_WEBHOOK_SECRET trên máy chủ.'
      );
      return;
    }
    const signature = String(req.headers['x-nexo-signature'] || req.headers['x-signature'] || '');
    const rawBody = JSON.stringify(req.body ?? {});
    if (!verifyPaymentWebhookSignature(rawBody, signature, secret)) {
      sendApiError(req, res, 401, 'INVALID_WEBHOOK_SIGNATURE', 'Chữ ký webhook thanh toán không hợp lệ.');
      return;
    }
    const evt: BillingEventRecord = {
      id: `wh_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
      provider: sanitizeText(req.body?.provider || 'external', 40),
      eventType: sanitizeText(req.body?.eventType || 'payment.event', 64),
      orderCode: sanitizeText(req.body?.orderCode || '', 48) || undefined,
      amountVnd: Number.isFinite(Number(req.body?.amountVnd)) ? Math.round(Number(req.body.amountVnd)) : undefined,
      verified: true,
      mode: 'sandbox',
      receivedAt: new Date().toISOString(),
    };
    const events = deps.readJsonFile<BillingEventRecord[]>(deps.getBillingEventsFilePath(), []);
    deps.writeJsonFile(deps.getBillingEventsFilePath(), [evt, ...events].slice(0, 100));
    res.json({ ok: true, accepted: true, eventId: evt.id });
  });
}
