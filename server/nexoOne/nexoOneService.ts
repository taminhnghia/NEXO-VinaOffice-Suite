import crypto from 'crypto';
import { PLAN_ENTITLEMENTS, type PlanId } from '../billing/billingService.js';

export type NexoOneEventType =
  | 'lead.registered'
  | 'demo.requested'
  | 'referral.tracked'
  | 'onboarding.status_updated'
  | 'subscription.activated'
  | 'subscription.renewed'
  | 'commission.eligible';

export interface NexoOneEventRecord {
  id: string;
  contractVersion: 'v1';
  partnerId: string;
  eventType: NexoOneEventType;
  idempotencyKey: string;
  referralCode?: string;
  tenantId?: string;
  status: 'accepted' | 'pending_review';
  /** Strictly non-financial, non-PII commercial status metadata only */
  metadata: Record<string, string | number | boolean>;
  receivedAt: string;
}

export interface NexoOneStore {
  events: NexoOneEventRecord[];
  processedKeys: Record<string, string>;
}

export function createEmptyNexoOneStore(): NexoOneStore {
  return { events: [], processedKeys: {} };
}

export const ALLOWED_NEXO_ONE_EVENTS: NexoOneEventType[] = [
  'lead.registered',
  'demo.requested',
  'referral.tracked',
  'onboarding.status_updated',
  'subscription.activated',
  'subscription.renewed',
  'commission.eligible',
];

const MAX_SKEW_SECONDS = 300;

export function verifyNexoOneSignature(params: {
  rawBody: string;
  signature: string;
  timestamp: string;
  secret?: string;
}): { ok: true } | { ok: false; status: number; code: string; reason: string } {
  const secret = (params.secret ?? process.env.NEXO_ONE_SERVICE_SECRET ?? '').trim();
  if (!secret || secret.length < 16) {
    return {
      ok: false,
      status: 503,
      code: 'NEXO_ONE_SECRET_NOT_CONFIGURED',
      reason: 'Chưa cấu hình NEXO_ONE_SERVICE_SECRET phía server.',
    };
  }
  const ts = Number(params.timestamp);
  if (!Number.isFinite(ts)) {
    return { ok: false, status: 400, code: 'INVALID_TIMESTAMP', reason: 'Thiếu hoặc sai định dạng X-Nexo-Timestamp.' };
  }
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - ts) > MAX_SKEW_SECONDS) {
    return { ok: false, status: 400, code: 'TIMESTAMP_OUT_OF_WINDOW', reason: 'Chữ ký hết hạn (lệch > 300s).' };
  }
  const signedPayload = `${params.timestamp}.${params.rawBody}`;
  const expected = crypto.createHmac('sha256', secret).update(signedPayload).digest('hex');
  const provided = params.signature.trim().replace(/^sha256=/i, '');
  if (!/^[0-9a-f]{64}$/i.test(provided)) {
    return { ok: false, status: 401, code: 'INVALID_SIGNATURE_FORMAT', reason: 'Chữ ký HMAC không hợp lệ.' };
  }
  const match = crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(provided.toLowerCase(), 'hex'));
  if (!match) {
    return { ok: false, status: 401, code: 'SIGNATURE_MISMATCH', reason: 'Chữ ký dịch vụ NEXO One không khớp.' };
  }
  return { ok: true };
}

/**
 * Strip any customer operational/financial/PII fields before storing or returning to commercial partners.
 */
export function sanitizePartnerMetadata(input: Record<string, unknown> | undefined): Record<string, string | number | boolean> {
  if (!input || typeof input !== 'object') return {};
  const blocked = /revenue|profit|balance|ledger|salary|payroll|costprice|cogs|taxcode|password|token|secret|phone|address|cccd|cmnd|bank/i;
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(input)) {
    if (blocked.test(k)) continue;
    if (typeof v === 'string') out[k] = v.slice(0, 120);
    else if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
    else if (typeof v === 'boolean') out[k] = v;
  }
  return out;
}

const AUTHORITATIVE_COMMISSION_RATE_PCT = 15;

export interface AuthoritativePartnerQuote {
  ok: true;
  planId: PlanId;
  billingCycle: 'monthly' | 'annual';
  authoritativeAmountVnd: number;
  authoritativeCommissionRatePct: number;
  authoritativePaymentStatus: 'pending_verified_gateway';
  payoutsEnabled: false;
  ignoredClientFields: string[];
}

/**
 * Computes subscription pricing & commission eligibility strictly on the server.
 * Any client-supplied price, amount, commissionRate, discount, or paymentStatus is explicitly ignored.
 */
export function validatePartnerSubscriptionPayload(
  input: Record<string, unknown> | undefined
): AuthoritativePartnerQuote | { ok: false; code: 'INVALID_PLAN'; reason: string } {
  const raw = input && typeof input === 'object' ? input : {};
  const planId = String(raw.planId || '').trim().toLowerCase() as PlanId;
  const plan = PLAN_ENTITLEMENTS[planId];
  if (!plan) {
    return {
      ok: false,
      code: 'INVALID_PLAN',
      reason: 'Gói dịch vụ không hợp lệ (chỉ hỗ trợ starter, growth, enterprise).',
    };
  }
  const billingCycle: 'monthly' | 'annual' = raw.billingCycle === 'monthly' ? 'monthly' : 'annual';
  const authoritativeAmountVnd =
    billingCycle === 'annual' ? plan.annualMonthlyVnd * 12 : plan.monthlyVnd;

  const forbiddenClientKeys = [
    'price',
    'amount',
    'amountVnd',
    'totalVnd',
    'unitPrice',
    'commissionRate',
    'commissionAmount',
    'paymentStatus',
    'paid',
    'verified',
    'payoutsEnabled',
  ];
  const ignoredClientFields = forbiddenClientKeys.filter((k) => k in raw);

  return {
    ok: true,
    planId,
    billingCycle,
    authoritativeAmountVnd,
    authoritativeCommissionRatePct: AUTHORITATIVE_COMMISSION_RATE_PCT,
    authoritativePaymentStatus: 'pending_verified_gateway',
    payoutsEnabled: false,
    ignoredClientFields,
  };
}

