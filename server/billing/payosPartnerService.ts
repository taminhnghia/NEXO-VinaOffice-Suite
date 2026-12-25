import crypto from 'crypto';
import { PLAN_ENTITLEMENTS, type PlanId } from './billingService.js';

export interface PayosSandboxOrderResult {
  ok: true;
  mode: 'sandbox';
  livePaymentActivated: false;
  cardDataStored: false;
  orderCode: number;
  planId: PlanId;
  billingCycle: 'monthly' | 'annual';
  authoritativeAmountVnd: number;
  currency: 'VND';
  description: string;
  status: 'awaiting_verified_payment';
  qrPayloadHint: string;
  ignoredClientFields: string[];
  createdAt: string;
}

const AUTHORITATIVE_COMMISSION_RATE_PCT = 15;

/**
 * MEGA 920 — PayOS-compatible sandbox order builder.
 * Computes amount strictly from server PLAN_ENTITLEMENTS — ignores client-supplied price/amount/status.
 */
export function buildPayosSandboxOrder(input: {
  planId?: string;
  billingCycle?: string;
  tenantId: string;
  price?: unknown;
  amount?: unknown;
  amountVnd?: unknown;
  paymentStatus?: unknown;
}): PayosSandboxOrderResult | { ok: false; code: string; reason: string } {
  const planId = String(input.planId || '').trim().toLowerCase() as PlanId;
  const plan = PLAN_ENTITLEMENTS[planId];
  if (!plan) {
    return { ok: false, code: 'INVALID_PLAN', reason: 'Gói dịch vụ không hợp lệ (starter, growth, enterprise).' };
  }
  const billingCycle: 'monthly' | 'annual' = input.billingCycle === 'monthly' ? 'monthly' : 'annual';
  const authoritativeAmountVnd = billingCycle === 'annual' ? plan.annualMonthlyVnd * 12 : plan.monthlyVnd;
  const orderCode = Number(`${Math.floor(Date.now() / 1000)}${crypto.randomInt(10, 99)}`);
  const ignoredClientFields = (['price', 'amount', 'amountVnd', 'paymentStatus'] as const).filter(
    (k) => input[k] !== undefined
  );
  return {
    ok: true,
    mode: 'sandbox',
    livePaymentActivated: false,
    cardDataStored: false,
    orderCode,
    planId,
    billingCycle,
    authoritativeAmountVnd,
    currency: 'VND',
    description: `NEXO ${planId.toUpperCase()} ${billingCycle} (${input.tenantId.slice(0, 12)})`,
    status: 'awaiting_verified_payment',
    qrPayloadHint: `SANDBOX-PAYOS:${orderCode}:${authoritativeAmountVnd}`,
    ignoredClientFields,
    createdAt: new Date().toISOString(),
  };
}

/**
 * MEGA 920 — PayOS canonical sorted-key HMAC-SHA256 webhook signature verifier.
 */
export function verifyPayosWebhookChecksum(params: {
  data: Record<string, string | number | boolean | null | undefined>;
  signature: string;
  checksumKey?: string;
}): { ok: boolean; code?: string; reason?: string } {
  const key = String(params.checksumKey ?? process.env.PAYOS_CHECKSUM_KEY ?? process.env.NEXO_PAYMENT_WEBHOOK_SECRET ?? '').trim();
  if (!key) {
    return { ok: false, code: 'PAYOS_CHECKSUM_KEY_MISSING', reason: 'Chưa cấu hình PAYOS_CHECKSUM_KEY trên máy chủ.' };
  }
  if (!params.signature || !/^[0-9a-f]{64}$/i.test(params.signature.trim())) {
    return { ok: false, code: 'INVALID_SIGNATURE_FORMAT', reason: 'Chữ ký PayOS không đúng định dạng SHA-256 hex.' };
  }
  const canonical = Object.keys(params.data || {})
    .sort()
    .map((k) => `${k}=${params.data[k] ?? ''}`)
    .join('&');
  const expected = crypto.createHmac('sha256', key).update(canonical).digest('hex');
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(params.signature.trim().toLowerCase(), 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, code: 'SIGNATURE_MISMATCH', reason: 'Chữ ký PayOS không khớp dữ liệu giao dịch.' };
  }
  return { ok: true };
}

/**
 * MEGA 930 — Partner & Affiliate anti-fraud attribution validator.
 * Blocks self-referral, duplicate attribution, client-tampered commission rates, and keeps payoutsEnabled=false.
 */
export function evaluatePartnerReferral(params: {
  partnerId: string;
  partnerUserId: string;
  partnerTenantId?: string;
  partnerEmailDomain?: string;
  customerUserId: string;
  customerTenantId: string;
  customerEmailDomain?: string;
  existingReferralKeys?: Set<string>;
  requestedCommissionRate?: unknown;
}): {
  ok: boolean;
  code?: string;
  reason?: string;
  fraudFlags: string[];
  authoritativeCommissionRatePct: number;
  payoutsEnabled: false;
} {
  const fraudFlags: string[] = [];
  if (params.partnerUserId && params.partnerUserId === params.customerUserId) {
    fraudFlags.push('SELF_REFERRAL_USER');
  }
  if (params.partnerTenantId && params.partnerTenantId === params.customerTenantId) {
    fraudFlags.push('SELF_REFERRAL_TENANT');
  }
  if (
    params.partnerEmailDomain &&
    params.customerEmailDomain &&
    params.partnerEmailDomain.toLowerCase() === params.customerEmailDomain.toLowerCase() &&
    !['gmail.com', 'outlook.com', 'yahoo.com'].includes(params.partnerEmailDomain.toLowerCase())
  ) {
    fraudFlags.push('SAME_CORPORATE_DOMAIN');
  }
  const attrKey = `${params.partnerId}:${params.customerTenantId}`;
  if (params.existingReferralKeys?.has(attrKey)) {
    return {
      ok: false,
      code: 'DUPLICATE_REFERRAL_ATTRIBUTION',
      reason: 'Khách hàng này đã được ghi nhận mã giới thiệu trước đó.',
      fraudFlags: ['DUPLICATE_ATTRIBUTION'],
      authoritativeCommissionRatePct: AUTHORITATIVE_COMMISSION_RATE_PCT,
      payoutsEnabled: false,
    };
  }
  if (fraudFlags.length > 0) {
    return {
      ok: false,
      code: 'REFERRAL_FRAUD_BLOCKED',
      reason: 'Hệ thống từ chối ghi nhận hoa hồng do phát hiện dấu hiệu tự giới thiệu (self-referral).',
      fraudFlags,
      authoritativeCommissionRatePct: AUTHORITATIVE_COMMISSION_RATE_PCT,
      payoutsEnabled: false,
    };
  }
  return {
    ok: true,
    fraudFlags: [],
    authoritativeCommissionRatePct: AUTHORITATIVE_COMMISSION_RATE_PCT,
    payoutsEnabled: false,
  };
}
