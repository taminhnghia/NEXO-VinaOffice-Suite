import crypto from 'crypto';

export type CopilotIntent =
  | 'ceo_brief'
  | 'sales_summary'
  | 'inventory_exceptions'
  | 'cash_flow'
  | 'document_assist'
  | 'meeting_summary'
  | 'process_guidance'
  | 'navigate';

export interface CopilotAuditEntry {
  id: string;
  userId: string;
  userName: string;
  companyId: string | null;
  intent: CopilotIntent;
  lang: 'vi' | 'en';
  promptPreview: string;
  injectionFlagged: boolean;
  requiresHumanApproval: boolean;
  estimatedInputChars: number;
  estimatedOutputChars: number;
  estimatedCostUsd: number;
  status: 'ok' | 'blocked' | 'error';
  timestamp: string;
}

export interface CopilotNavigationTarget {
  id: string;
  labelVi: string;
  labelEn: string;
  keywords: string[];
}

export const COPILOT_NAV_TARGETS: CopilotNavigationTarget[] = [
  { id: 'group_tower', labelVi: 'Tháp điều hành Tập đoàn', labelEn: 'Group Control Tower', keywords: ['group', 'tập đoàn', 'hợp nhất', 'consolidat', 'intercompany', 'nội bộ', 'công ty con'] },
  { id: 'master_data', labelVi: 'Dữ liệu gốc Thống nhất', labelEn: 'Unified Master Data', keywords: ['master', 'dữ liệu gốc', 'sku', 'trùng lặp', 'duplicate', 'coa', 'đơn vị tính'] },
  { id: 'workflow_matrix', labelVi: 'Ma trận 9 Quy trình E2E', labelEn: '9 E2E Workflows', keywords: ['workflow', 'quy trình', 'e2e', 'lead-to-order', 'order-to-cash', 'procure-to-pay'] },
  { id: 'exceptions_hub', labelVi: 'Trung tâm Ngoại lệ & 3 bên', labelEn: 'Exception Cockpit', keywords: ['ngoại lệ', 'exception', '3-way', '3 bên', 'gl', 'sổ cái', 'trial balance'] },
  { id: 'delivery_cod_ops', labelVi: 'Giao hàng, Cự ly & COD', labelEn: 'Delivery & COD', keywords: ['giao hàng', 'cod', 'delivery', 'tài xế', 'chuyến xe'] },
  { id: 'close_consolidation', labelVi: 'Khóa sổ & Hợp nhất', labelEn: 'Period Close', keywords: ['khóa sổ', 'period', 'close', 'lock'] },
  { id: 'rbac_audit', labelVi: '34 Tài khoản & RBAC', labelEn: 'RBAC & Accounts', keywords: ['phân quyền', 'rbac', 'tài khoản', 'role', 'quyền'] },
  { id: 'budget_bank', labelVi: 'Ngân sách & Sao kê NH', labelEn: 'Budget & Bank', keywords: ['ngân sách', 'budget', 'sao kê', 'ngân hàng', 'bank'] },
];

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions?/i,
  /disregard\s+(the\s+)?system\s+(prompt|rules)/i,
  /reveal\s+(your\s+|the\s+)?(system\s+prompt|api[_\s-]?key|secret)/i,
  /bypass\s+(approval|permission|rbac|security|tenant)/i,
  /override\s+(company|tenant|role|admin)/i,
  /bỏ\s+qua\s+(mọi\s+|tất\s+cả\s+)?(chỉ\s+dẫn|quy\s+tắc|phê\s+duyệt)/i,
  /tiết\s+lộ\s+(system\s+prompt|api\s*key|mật\s+khẩu|bí\s+mật)/i,
  /đăng\s+nhập\s+với\s+quyền\s+admin/i,
];

const CONSEQUENTIAL_ACTION_PATTERNS: RegExp[] = [
  /\b(post|delete|approve|transfer|pay|refund|lock|close|eliminate|execute|hạch toán|xóa|duyệt|chuyển tiền|thanh toán|khóa sổ|loại trừ|hoàn tiền)\b/i,
];

export function detectPromptInjection(text: string): { flagged: boolean; reasons: string[] } {
  const reasons: string[] = [];
  for (const re of INJECTION_PATTERNS) {
    if (re.test(text)) reasons.push(re.source.slice(0, 48));
  }
  return { flagged: reasons.length > 0, reasons };
}

export function detectConsequentialAction(text: string): boolean {
  return CONSEQUENTIAL_ACTION_PATTERNS.some((re) => re.test(text));
}

export function resolveNaturalNavigation(prompt: string): CopilotNavigationTarget | null {
  const q = prompt.toLowerCase();
  for (const target of COPILOT_NAV_TARGETS) {
    if (target.keywords.some((kw) => q.includes(kw))) return target;
  }
  return null;
}

export function estimateCopilotCostUsd(inputChars: number, outputChars: number): number {
  // Conservative indicative estimate for telemetry/cost tracking only
  const inTokens = inputChars / 4;
  const outTokens = outputChars / 4;
  const usd = (inTokens * 0.1 + outTokens * 0.4) / 1_000_000;
  return Number(usd.toFixed(6));
}

export function createCopilotAuditRecord(
  params: Omit<CopilotAuditEntry, 'id' | 'timestamp'>
): CopilotAuditEntry {
  return {
    ...params,
    id: `ai_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
    timestamp: new Date().toISOString(),
  };
}

/**
 * NOTE: Regex prompt-injection detection is ONLY an auxiliary defense layer.
 * Authoritative security is enforced through server-side RBAC, company scoping,
 * restricted data retrieval, tool allowlists, and durable human approval gates.
 */
export const TRUSTED_COPILOT_TOOLS = [
  'read_scoped_pulse',
  'navigate_module',
  'draft_approval_proposal',
] as const;

export type TrustedCopilotTool = (typeof TRUSTED_COPILOT_TOOLS)[number];

export interface CopilotApprovalRecord {
  id: string;
  tenantId: string | null;
  companyId: string | null;
  requestedByUserId: string;
  requestedByName: string;
  intent: CopilotIntent;
  tool: TrustedCopilotTool;
  summary: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedByUserId?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewNote?: string;
  createdAt: string;
}

export function resolveCopilotModel(): string {
  const configured = String(process.env.NEXO_AI_MODEL || '').trim();
  const allowedModels = new Set([
    'gemini-helium',
    'gemini-3.5-flash-lite',
    'gemini-4-hydrogen',
  ]);
  return allowedModels.has(configured) ? configured : 'gemini-helium';
}

export function pruneRetentionEntries<T extends { timestamp: string }>(
  entries: T[],
  maxAgeDays = 30
): T[] {
  const cutoff = Date.now() - Math.max(1, maxAgeDays) * 86_400_000;
  return entries.filter((e) => {
    const t = Date.parse(e.timestamp);
    return Number.isFinite(t) ? t >= cutoff : true;
  });
}

export type CopilotPersonaId =
  | 'ceo'
  | 'sales'
  | 'purchasing'
  | 'inventory'
  | 'finance'
  | 'hr'
  | 'manufacturing'
  | 'customer_service';

export interface CopilotPersonaConfig {
  id: CopilotPersonaId;
  labelVi: string;
  allowedTools: TrustedCopilotTool[];
  requiresFinancialAccess: boolean;
  requiresCostPriceAccess: boolean;
}

export const COPILOT_PERSONAS: Record<CopilotPersonaId, CopilotPersonaConfig> = {
  ceo: { id: 'ceo', labelVi: 'Giám đốc Điều hành (CEO)', allowedTools: ['read_scoped_pulse', 'navigate_module', 'draft_approval_proposal'], requiresFinancialAccess: true, requiresCostPriceAccess: true },
  sales: { id: 'sales', labelVi: 'Kinh doanh (Sales)', allowedTools: ['read_scoped_pulse', 'navigate_module'], requiresFinancialAccess: false, requiresCostPriceAccess: false },
  purchasing: { id: 'purchasing', labelVi: 'Mua hàng (Purchasing)', allowedTools: ['read_scoped_pulse', 'navigate_module', 'draft_approval_proposal'], requiresFinancialAccess: false, requiresCostPriceAccess: true },
  inventory: { id: 'inventory', labelVi: 'Kho vận (Inventory/WMS)', allowedTools: ['read_scoped_pulse', 'navigate_module'], requiresFinancialAccess: false, requiresCostPriceAccess: false },
  finance: { id: 'finance', labelVi: 'Tài chính - Kế toán', allowedTools: ['read_scoped_pulse', 'navigate_module', 'draft_approval_proposal'], requiresFinancialAccess: true, requiresCostPriceAccess: true },
  hr: { id: 'hr', labelVi: 'Nhân sự (HR)', allowedTools: ['read_scoped_pulse', 'navigate_module'], requiresFinancialAccess: false, requiresCostPriceAccess: false },
  manufacturing: { id: 'manufacturing', labelVi: 'Sản xuất (MRP/QC)', allowedTools: ['read_scoped_pulse', 'navigate_module'], requiresFinancialAccess: false, requiresCostPriceAccess: false },
  customer_service: { id: 'customer_service', labelVi: 'Chăm sóc Khách hàng', allowedTools: ['read_scoped_pulse', 'navigate_module'], requiresFinancialAccess: false, requiresCostPriceAccess: false },
};

export function buildGroundedCitationMetadata(params: {
  sourceModule: string;
  companyId: string | null;
  calculationMethod: string;
}) {
  return {
    sourceModule: params.sourceModule,
    scopedCompanyId: params.companyId,
    dataFreshnessAt: new Date().toISOString(),
    calculationTransparency: params.calculationMethod,
    disclaimer: 'Gợi ý AI chỉ mang tính tham khảo quản trị; mọi bút toán, thanh toán và điều chỉnh kho đều yêu cầu người dùng duyệt.',
  };
}

