import crypto from 'crypto';
import type express from 'express';
import { sanitizeText, sendApiError } from '../middleware/requestContext.js';
import {
  evaluateEntitlements,
  hasFeatureEntitlement,
  PLAN_ENTITLEMENTS,
  verifyOrderAmountCurrency,
  verifyPaymentWebhookSignature,
  verifyWebhookTimestamp,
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

  // HMAC-SHA256 verified billing webhook with timestamp skew + replay protection + amount/currency check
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
    const tsCheck = verifyWebhookTimestamp(
      String(req.headers['x-nexo-timestamp'] || req.headers['x-timestamp'] || '')
    );
    if (!tsCheck.valid) {
      sendApiError(req, res, 400, 'INVALID_WEBHOOK_TIMESTAMP', tsCheck.reason || 'Timestamp không hợp lệ.');
      return;
    }
    const signature = String(req.headers['x-nexo-signature'] || req.headers['x-signature'] || '');
    const rawBody = JSON.stringify(req.body ?? {});
    if (!verifyPaymentWebhookSignature(rawBody, signature, secret)) {
      sendApiError(req, res, 401, 'INVALID_WEBHOOK_SIGNATURE', 'Chữ ký webhook thanh toán không hợp lệ.');
      return;
    }
    const idempotencyKey = sanitizeText(req.body?.idempotencyKey || req.body?.eventId || '', 96);
    if (!idempotencyKey) {
      sendApiError(req, res, 400, 'MISSING_IDEMPOTENCY_KEY', 'Webhook bắt buộc phải có idempotencyKey hoặc eventId.');
      return;
    }
    const amtCheck = verifyOrderAmountCurrency({
      expectedAmountVnd: Number.isFinite(Number(req.body?.expectedAmountVnd))
        ? Number(req.body.expectedAmountVnd)
        : undefined,
      receivedAmount: Number.isFinite(Number(req.body?.amountVnd))
        ? Number(req.body.amountVnd)
        : undefined,
      currency: String(req.body?.currency || 'VND'),
    });
    if (!amtCheck.valid) {
      sendApiError(req, res, 400, 'AMOUNT_OR_CURRENCY_MISMATCH', amtCheck.reason || 'Số tiền/tiền tệ không khớp.');
      return;
    }
    const events = deps.readJsonFile<Array<BillingEventRecord & { idempotencyKey?: string }>>(
      deps.getBillingEventsFilePath(),
      []
    );
    if (events.some((e) => e.idempotencyKey === idempotencyKey || e.id === idempotencyKey)) {
      sendApiError(req, res, 409, 'WEBHOOK_REPLAY_DETECTED', 'Sự kiện thanh toán đã được xử lý trước đó (idempotent replay guard).');
      return;
    }
    const evt: BillingEventRecord & { idempotencyKey: string } = {
      id: `wh_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
      idempotencyKey,
      provider: sanitizeText(req.body?.provider || 'external', 40),
      eventType: sanitizeText(req.body?.eventType || 'payment.event', 64),
      orderCode: sanitizeText(req.body?.orderCode || '', 48) || undefined,
      amountVnd: Number.isFinite(Number(req.body?.amountVnd)) ? Math.round(Number(req.body.amountVnd)) : undefined,
      verified: true,
      mode: 'sandbox',
      receivedAt: new Date().toISOString(),
    };
    deps.writeJsonFile(deps.getBillingEventsFilePath(), [evt, ...events]);
    res.json({ ok: true, accepted: true, eventId: evt.id, idempotencyKey });
  });

  // Refund administration record (Super Admin only, sandbox mode)
  app.post('/api/v2/billing/refunds', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    if (!session.payload.isSuperAdmin) {
      sendApiError(req, res, 403, 'PLATFORM_ADMIN_REQUIRED', 'Chỉ Super Admin được ghi nhận yêu cầu hoàn tiền.');
      return;
    }
    const orderCode = sanitizeText(req.body?.orderCode, 48);
    const amountVnd = Number(req.body?.amountVnd);
    const reason = sanitizeText(req.body?.reason, 240);
    if (!orderCode || !Number.isFinite(amountVnd) || amountVnd <= 0 || reason.length < 3) {
      sendApiError(req, res, 400, 'INVALID_REFUND', 'Cần orderCode, amountVnd > 0 và lý do hoàn tiền.');
      return;
    }
    const events = deps.readJsonFile<BillingEventRecord[]>(deps.getBillingEventsFilePath(), []);
    const evt: BillingEventRecord = {
      id: `rfd_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
      provider: 'sandbox_refund_admin',
      eventType: 'refund.requested_pending_reconciliation',
      orderCode,
      amountVnd: Math.round(amountVnd),
      verified: false,
      mode: 'sandbox',
      receivedAt: new Date().toISOString(),
    };
    deps.writeJsonFile(deps.getBillingEventsFilePath(), [evt, ...events]);
    res.status(201).json({ ok: true, mode: 'sandbox', refund: evt, reason });
  });

  // Admin-approved manual pilot/invoice activation (NO card storage, full audit trail)
  app.post('/api/v2/billing/manual-activation', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    if (!session.payload.isSuperAdmin) {
      sendApiError(req, res, 403, 'PLATFORM_ADMIN_REQUIRED', 'Chỉ Super Admin được duyệt kích hoạt gói thủ công cho khách hàng pilot.');
      return;
    }
    const rawKeys = Object.keys(req.body ?? {});
    if (rawKeys.some((k) => /card|cvv|cvc|pan|iban|routing/i.test(k))) {
      sendApiError(req, res, 400, 'CARD_DATA_FORBIDDEN', 'Hệ thống TUYỆT ĐỐI không nhận hoặc lưu thông tin thẻ ngân hàng.');
      return;
    }
    const planId = String(req.body?.planId || '') as PlanId;
    if (!PLAN_ENTITLEMENTS[planId]) {
      sendApiError(req, res, 400, 'INVALID_PLAN', 'Gói dịch vụ không hợp lệ.');
      return;
    }
    const paymentRef = sanitizeText(req.body?.paymentRef, 120);
    const amountVnd = Number(req.body?.amountVnd);
    const durationDays = Math.max(1, Math.min(366, Math.round(Number(req.body?.durationDays) || 30)));
    const note = sanitizeText(req.body?.note, 300);
    if (!paymentRef || !Number.isFinite(amountVnd) || amountVnd < 0 || note.length < 5) {
      sendApiError(req, res, 400, 'INVALID_ACTIVATION', 'Cần mã đối soát paymentRef, amountVnd >= 0 và ghi chú (>= 5 ký tự).');
      return;
    }
    const events = deps.readJsonFile<Array<BillingEventRecord & { paymentRef?: string; approvedBy?: string }>>(
      deps.getBillingEventsFilePath(),
      []
    );
    if (events.some((e) => e.paymentRef === paymentRef)) {
      sendApiError(req, res, 409, 'DUPLICATE_PAYMENT_REF', 'Mã đối soát paymentRef đã được sử dụng trước đó.');
      return;
    }
    const renewAt = new Date(Date.now() + durationDays * 86_400_000).toISOString();
    deps.writeJsonFile(deps.getSubscriptionFilePath(), {
      planId,
      status: 'active',
      renewAt,
      activationSource: 'manual_admin_pilot',
      paymentRef,
      approvedBy: session.payload.sub,
      updatedAt: new Date().toISOString(),
    });
    const evt = {
      id: `mact_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
      provider: 'manual_admin_reconciliation',
      eventType: 'subscription.manual_pilot_activated',
      orderCode: paymentRef,
      paymentRef,
      approvedBy: session.payload.sub,
      amountVnd: Math.round(amountVnd),
      verified: true,
      mode: 'sandbox' as const,
      receivedAt: new Date().toISOString(),
    };
    deps.writeJsonFile(deps.getBillingEventsFilePath(), [evt, ...events]);
    res.status(201).json({
      ok: true,
      mode: 'manual_pilot',
      subscription: { planId, status: 'active', renewAt, durationDays },
      auditEvent: evt,
      note,
    });
  });

  // Commercial SaaS readiness & strict DEMO/PILOT/COMMERCIAL_PRODUCTION isolation gate
  app.get('/api/v2/billing/commercial-readiness', async (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const { inspectInfrastructureReadiness } = await import('../platformAdmin/infrastructureStatus.js');
    const infra = await inspectInfrastructureReadiness({ liveProbe: false });
    res.json({
      ok: true,
      releaseMode: infra.mode,
      environmentsIsolated: ['DEMO', 'PILOT', 'COMMERCIAL_PRODUCTION'],
      commercialActivationAllowed: infra.commercialProductionAllowed,
      operationalReadiness: infra.operationalReadiness,
      blockers: infra.blockers,
      payoutsEnabled: false,
      checkedAt: infra.checkedAt,
    });
  });

  // Authenticated customer support ticket intake (stored safely without secrets/card data)
  app.post('/api/v2/billing/support-ticket', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const subject = sanitizeText(req.body?.subject, 160);
    const message = sanitizeText(req.body?.message, 1200);
    const priority = ['low', 'normal', 'high', 'urgent'].includes(req.body?.priority) ? req.body.priority : 'normal';
    if (subject.length < 4 || message.length < 10) {
      sendApiError(req, res, 400, 'INVALID_TICKET', 'Vui lòng nhập tiêu đề (>= 4 ký tự) và nội dung (>= 10 ký tự).');
      return;
    }
    const ticket = {
      id: `sup_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
      provider: 'customer_support',
      eventType: 'support.ticket_created',
      verified: true,
      mode: 'sandbox' as const,
      receivedAt: new Date().toISOString(),
    };
    const events = deps.readJsonFile<BillingEventRecord[]>(deps.getBillingEventsFilePath(), []);
    deps.writeJsonFile(deps.getBillingEventsFilePath(), [ticket, ...events].slice(0, 200));
    res.status(201).json({
      ok: true,
      ticket: {
        id: ticket.id,
        subject,
        priority,
        submittedBy: session.payload.sub,
        correlationId: req.nexoContext?.requestId,
        createdAt: ticket.receivedAt,
      },
    });
  });

  // Non-destructive auditable account closure request (preserves data export & backup sovereignty)
  app.post('/api/v2/billing/account-closure-request', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const reason = sanitizeText(req.body?.reason, 300);
    const confirmPhrase = sanitizeText(req.body?.confirmPhrase, 64);
    if (reason.length < 5) {
      sendApiError(req, res, 400, 'INVALID_CLOSURE_REASON', 'Vui lòng cung cấp lý do đóng tài khoản (>= 5 ký tự).');
      return;
    }
    if (confirmPhrase !== 'CONFIRM_CLOSURE') {
      sendApiError(req, res, 400, 'CONFIRMATION_REQUIRED', 'Vui lòng nhập chính xác confirmPhrase=CONFIRM_CLOSURE.');
      return;
    }
    const reqId = `cls_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
    const closureEvent: BillingEventRecord = {
      id: reqId,
      provider: 'account_lifecycle',
      eventType: 'account.closure_requested_pending_export',
      verified: true,
      mode: 'sandbox',
      receivedAt: new Date().toISOString(),
    };
    const events = deps.readJsonFile<BillingEventRecord[]>(deps.getBillingEventsFilePath(), []);
    deps.writeJsonFile(deps.getBillingEventsFilePath(), [closureEvent, ...events].slice(0, 200));
    res.status(202).json({
      ok: true,
      requestId: reqId,
      status: 'pending_review_and_export',
      dataDeleted: false,
      canExportData: true,
      canRecoverBackups: true,
      requestedBy: session.payload.sub,
      reason,
      createdAt: closureEvent.receivedAt,
    });
  });

  // MEGA 920 — PayOS-compatible sandbox order creation (server-authoritative pricing, no card storage)
  app.post('/api/v2/billing/payos/sandbox-order', async (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const rawKeys = Object.keys(req.body ?? {});
    if (rawKeys.some((k) => /card|cvv|cvc|pan|iban|routing/i.test(k))) {
      sendApiError(req, res, 400, 'CARD_DATA_FORBIDDEN', 'Hệ thống TUYỆT ĐỐI không nhận hoặc lưu thông tin thẻ ngân hàng.');
      return;
    }
    const { buildPayosSandboxOrder } = await import('./payosPartnerService.js');
    const tenantId = sanitizeText(req.headers['x-tenant-id'] || req.body?.tenantId || session.payload.sub, 64);
    const result = buildPayosSandboxOrder({
      planId: String(req.body?.planId || ''),
      billingCycle: String(req.body?.billingCycle || 'annual'),
      tenantId,
      price: req.body?.price,
      amount: req.body?.amount,
      amountVnd: req.body?.amountVnd,
      paymentStatus: req.body?.paymentStatus,
    });
    if (!result.ok) {
      sendApiError(req, res, 400, result.code, result.reason);
      return;
    }
    res.status(201).json(result);
  });

  // MEGA 920 — PayOS canonical HMAC-SHA256 webhook verifier with replay protection
  app.post('/api/v2/billing/payos/verify-webhook', async (req, res) => {
    const { verifyPayosWebhookChecksum } = await import('./payosPartnerService.js');
    const { claimWebhookReplayKey } = await import('../persistence/redisSessionRevocation.js');
    const data = req.body?.data && typeof req.body.data === 'object' ? req.body.data : {};
    const signature = String(req.body?.signature || req.headers['x-payos-signature'] || '');
    const check = verifyPayosWebhookChecksum({ data, signature });
    if (!check.ok) {
      const status = check.code === 'PAYOS_CHECKSUM_KEY_MISSING' ? 503 : 401;
      sendApiError(req, res, status, check.code || 'INVALID_PAYOS_WEBHOOK', check.reason || 'Xác thực webhook PayOS thất bại.');
      return;
    }
    const eventKey = sanitizeText(data.reference || data.orderCode || '', 96);
    if (!eventKey) {
      sendApiError(req, res, 400, 'MISSING_ORDER_REFERENCE', 'Webhook PayOS thiếu orderCode/reference.');
      return;
    }
    const claim = await claimWebhookReplayKey('payos', eventKey, 86_400);
    if (!claim.claimed) {
      sendApiError(req, res, 409, 'WEBHOOK_REPLAY_DETECTED', 'Giao dịch PayOS đã được xử lý trước đó.');
      return;
    }
    res.json({ ok: true, mode: 'sandbox', verified: true, eventKey, replayGuardDurable: claim.durable });
  });

  // MEGA 930 — Partner & Affiliate anti-fraud referral validation (payoutsEnabled hard-locked false)
  app.post('/api/v2/partners/validate-referral', async (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const { evaluatePartnerReferral } = await import('./payosPartnerService.js');
    const result = evaluatePartnerReferral({
      partnerId: sanitizeText(req.body?.partnerId, 64),
      partnerUserId: sanitizeText(req.body?.partnerUserId, 64),
      partnerTenantId: sanitizeText(req.body?.partnerTenantId, 64) || undefined,
      partnerEmailDomain: sanitizeText(req.body?.partnerEmailDomain, 80) || undefined,
      customerUserId: sanitizeText(req.body?.customerUserId || session.payload.sub, 64),
      customerTenantId: sanitizeText(req.body?.customerTenantId || req.headers['x-tenant-id'], 64),
      customerEmailDomain: sanitizeText(req.body?.customerEmailDomain, 80) || undefined,
      requestedCommissionRate: req.body?.commissionRate,
    });
    if (!result.ok) {
      sendApiError(req, res, 409, result.code || 'REFERRAL_REJECTED', result.reason || 'Không thể ghi nhận giới thiệu.');
      return;
    }
    res.json(result);
  });
}

