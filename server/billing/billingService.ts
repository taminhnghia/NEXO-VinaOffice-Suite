import crypto from 'crypto';

export type PlanId = 'starter' | 'growth' | 'enterprise';

export interface PlanEntitlements {
  planId: PlanId;
  name: string;
  monthlyVnd: number;
  annualMonthlyVnd: number;
  maxUsers: number;
  maxCompanies: number;
  maxBranches: number;
  features: string[];
  aiMonthlyRequests: number;
}

export const PLAN_ENTITLEMENTS: Record<PlanId, PlanEntitlements> = {
  starter: {
    planId: 'starter',
    name: 'NEXO Starter',
    monthlyVnd: 890_000,
    annualMonthlyVnd: 710_000,
    maxUsers: 10,
    maxCompanies: 1,
    maxBranches: 1,
    features: ['crm', 'sales', 'inventory', 'vinaoffice_core'],
    aiMonthlyRequests: 250,
  },
  growth: {
    planId: 'growth',
    name: 'NEXO Growth',
    monthlyVnd: 1_990_000,
    annualMonthlyVnd: 1_590_000,
    maxUsers: 35,
    maxCompanies: 3,
    maxBranches: 5,
    features: ['crm', 'sales', 'purchasing', 'inventory', 'accounting', 'hr_payroll', 'vinaoffice_core', 'ai_copilot'],
    aiMonthlyRequests: 1500,
  },
  enterprise: {
    planId: 'enterprise',
    name: 'NEXO Enterprise',
    monthlyVnd: 4_490_000,
    annualMonthlyVnd: 3_590_000,
    maxUsers: 500,
    maxCompanies: 20,
    maxBranches: 50,
    features: [
      'crm',
      'sales',
      'purchasing',
      'inventory',
      'manufacturing',
      'accounting',
      'hr_payroll',
      'group_consolidation',
      'master_data_governance',
      'vinaoffice_core',
      'ai_copilot',
      'sso_audit',
    ],
    aiMonthlyRequests: 10_000,
  },
};

export interface BillingEntitlementEvaluation {
  planId: PlanId;
  status: 'trial' | 'active' | 'past_due' | 'expired';
  daysRemaining: number;
  renewalReminderDue: boolean;
  seatQuotaOk: boolean;
  companyQuotaOk: boolean;
  branchQuotaOk: boolean;
  paymentMode: 'sandbox';
  liveGatewayConfigured: boolean;
}

export function evaluateEntitlements(params: {
  planId: PlanId;
  status: 'trial' | 'active' | 'past_due' | 'expired';
  renewAtIso: string;
  activeUsers: number;
  companyCount: number;
  branchCount: number;
  hasLivePaymentSecret: boolean;
}): BillingEntitlementEvaluation {
  const plan = PLAN_ENTITLEMENTS[params.planId] || PLAN_ENTITLEMENTS.growth;
  const diffMs = new Date(params.renewAtIso).getTime() - Date.now();
  const daysRemaining = Number.isFinite(diffMs) ? Math.ceil(diffMs / 86_400_000) : 0;
  const effectiveStatus = daysRemaining < 0 && params.status !== 'active' ? 'expired' : params.status;
  return {
    planId: plan.planId,
    status: effectiveStatus,
    daysRemaining,
    renewalReminderDue: daysRemaining <= 7,
    seatQuotaOk: params.activeUsers <= plan.maxUsers,
    companyQuotaOk: params.companyCount <= plan.maxCompanies,
    branchQuotaOk: params.branchCount <= plan.maxBranches,
    paymentMode: 'sandbox',
    liveGatewayConfigured: params.hasLivePaymentSecret,
  };
}

export function hasFeatureEntitlement(planId: PlanId, featureKey: string): boolean {
  const plan = PLAN_ENTITLEMENTS[planId];
  return Boolean(plan && plan.features.includes(featureKey));
}

export function verifyPaymentWebhookSignature(
  rawBody: string,
  signatureHeader: string,
  secret: string
): boolean {
  if (!secret || !signatureHeader) return false;
  try {
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    const provided = signatureHeader.replace(/^sha256=/i, '').trim().toLowerCase();
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(provided, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export interface PaymentProviderAdapter {
  readonly providerId: string;
  readonly mode: 'sandbox' | 'live';
  createCheckoutIntent(params: { planId: PlanId; billingCycle: 'monthly' | 'annual'; amountVnd: number; currency: string }): Promise<{
    intentId: string;
    status: 'awaiting_verified_payment';
  }>;
}

export function verifyWebhookTimestamp(timestampHeader: string | undefined, maxSkewSeconds = 300): {
  valid: boolean;
  reason?: string;
} {
  if (!timestampHeader) {
    return { valid: false, reason: 'Thiếu header X-Nexo-Timestamp để chống replay attack.' };
  }
  const num = Number(timestampHeader);
  const tsMs = Number.isFinite(num) ? (num < 1e12 ? num * 1000 : num) : Date.parse(timestampHeader);
  if (!Number.isFinite(tsMs)) {
    return { valid: false, reason: 'Định dạng X-Nexo-Timestamp không hợp lệ.' };
  }
  const skewSec = Math.abs(Date.now() - tsMs) / 1000;
  if (skewSec > maxSkewSeconds) {
    return { valid: false, reason: `Webhook timestamp lệch quá ${maxSkewSeconds}s (nghi ngờ replay attack).` };
  }
  return { valid: true };
}

export function verifyOrderAmountCurrency(params: {
  expectedAmountVnd?: number;
  receivedAmount?: number;
  currency?: string;
}): { valid: boolean; reason?: string } {
  const currency = String(params.currency || 'VND').toUpperCase();
  if (currency !== 'VND') {
    return { valid: false, reason: `Tiền tệ không khớp (nhận ${currency}, yêu cầu VND).` };
  }
  if (params.expectedAmountVnd !== undefined) {
    if (!Number.isFinite(params.receivedAmount) || Math.round(Number(params.receivedAmount)) !== Math.round(params.expectedAmountVnd)) {
      return {
        valid: false,
        reason: `Số tiền thanh toán không khớp (nhận ${params.receivedAmount}, cần ${params.expectedAmountVnd}).`,
      };
    }
  }
  return { valid: true };
}

export type SubscriptionLifecycleState =
  | 'trial'
  | 'active'
  | 'grace_period'
  | 'suspended'
  | 'renewed'
  | 'cancelled';

export const ALLOWED_LIFECYCLE_TRANSITIONS: Record<SubscriptionLifecycleState, SubscriptionLifecycleState[]> = {
  trial: ['active', 'grace_period', 'suspended', 'cancelled'],
  active: ['grace_period', 'renewed', 'suspended', 'cancelled'],
  grace_period: ['renewed', 'active', 'suspended', 'cancelled'],
  suspended: ['renewed', 'active', 'cancelled'],
  renewed: ['active', 'grace_period', 'suspended', 'cancelled'],
  cancelled: ['renewed', 'active'],
};

export function evaluateSubscriptionLifecyclePolicy(state: SubscriptionLifecycleState): {
  state: SubscriptionLifecycleState;
  canWriteBusinessTransactions: boolean;
  canExportData: true;
  canRecoverBackups: true;
  notice: string;
} {
  const canWrite = state === 'trial' || state === 'active' || state === 'grace_period' || state === 'renewed';
  return {
    state,
    canWriteBusinessTransactions: canWrite,
    // Enterprise customer data sovereignty: export & recovery ALWAYS remain available
    canExportData: true,
    canRecoverBackups: true,
    notice: canWrite
      ? 'Thuê bao đang hoạt động bình thường.'
      : 'Thuê bao tạm khóa ghi giao dịch mới, nhưng khách hàng vẫn giữ nguyên quyền xuất dữ liệu và khôi phục sao lưu.',
  };
}

export function canTransitionSubscriptionState(
  from: SubscriptionLifecycleState,
  to: SubscriptionLifecycleState
): boolean {
  return ALLOWED_LIFECYCLE_TRANSITIONS[from]?.includes(to) ?? false;
}

