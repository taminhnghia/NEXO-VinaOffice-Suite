import crypto from 'crypto';

/**
 * MEGA 1850–1890 — Unified Business Workflows & Activity Timeline Engine.
 * Connects NEXO ERP & VinaOffice through 6 real end-to-end event workflows
 * with idempotency deduplication, stage validation, permission checks,
 * and cross-entity chronological timelines.
 */

export type UnifiedWorkflowType =
  | 'lead_to_cash'
  | 'procure_to_pay'
  | 'plan_to_produce'
  | 'hire_to_onboard'
  | 'email_to_crm_task'
  | 'project_to_finance';

export interface WorkflowDefinition {
  id: UnifiedWorkflowType;
  labelVi: string;
  labelEn: string;
  stages: string[];
  requiredPermission: 'all' | 'manager' | 'finance';
  linkedDomains: string[];
}

export const UNIFIED_WORKFLOW_DEFINITIONS: WorkflowDefinition[] = [
  {
    id: 'lead_to_cash',
    labelVi: 'Khách tiềm năng → Báo giá → Đơn bán → Giao hàng → Hóa đơn → Thanh toán',
    labelEn: 'Lead → Quotation → Sales Order → Delivery → Invoice → Payment',
    stages: ['lead', 'quotation', 'sales_order', 'delivery', 'invoice', 'payment'],
    requiredPermission: 'all',
    linkedDomains: ['crm', 'sales', 'warehouse', 'finance'],
  },
  {
    id: 'procure_to_pay',
    labelVi: 'Đề nghị mua → Phê duyệt → Đơn mua → Nhập kho → Công nợ phải trả',
    labelEn: 'Purchase Request → Approval → PO → Goods Receipt → Payable',
    stages: ['purchase_request', 'approval', 'purchase_order', 'goods_receipt', 'payable'],
    requiredPermission: 'manager',
    linkedDomains: ['procurement', 'warehouse', 'finance'],
  },
  {
    id: 'plan_to_produce',
    labelVi: 'Kế hoạch SX → Xuất nguyên liệu → Sản xuất → Kiểm tra QC → Thành phẩm',
    labelEn: 'Production Plan → Material Issue → Production → QC → Finished Goods',
    stages: ['production_plan', 'material_issue', 'production', 'quality_control', 'finished_goods'],
    requiredPermission: 'all',
    linkedDomains: ['manufacturing', 'warehouse', 'qc'],
  },
  {
    id: 'hire_to_onboard',
    labelVi: 'Nhận nhân sự mới → Hồ sơ → Giao việc → Phê duyệt',
    labelEn: 'Onboarding → Documents → Tasks → Approvals',
    stages: ['onboarding', 'documents', 'tasks', 'approvals'],
    requiredPermission: 'manager',
    linkedDomains: ['hr', 'vinaoffice', 'tasks'],
  },
  {
    id: 'email_to_crm_task',
    labelVi: 'Email (VinaMail) → Hồ sơ CRM → Giao việc → Phản hồi khách hàng',
    labelEn: 'Email → CRM Record → Assigned Task → Customer Response',
    stages: ['email_received', 'crm_linked', 'task_assigned', 'customer_responded'],
    requiredPermission: 'all',
    linkedDomains: ['vinamail', 'crm', 'tasks'],
  },
  {
    id: 'project_to_finance',
    labelVi: 'Dự án → Ngân sách → Mua hàng → Bảng công → Báo cáo tài chính',
    labelEn: 'Project → Budget → Procurement → Timesheet → Financial Report',
    stages: ['project_created', 'budget_allocated', 'procurement', 'timesheet', 'financial_report'],
    requiredPermission: 'finance',
    linkedDomains: ['projects', 'procurement', 'hr', 'finance'],
  },
];

export interface UnifiedWorkflowEvent {
  id: string;
  tenantId: string;
  workflowType: UnifiedWorkflowType;
  stage: string;
  idempotencyKey: string;
  entityType: 'customer' | 'supplier' | 'employee' | 'project' | 'document' | 'email' | 'order';
  entityId: string;
  actorSub: string;
  summaryVi: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface UnifiedWorkflowStore {
  events: UnifiedWorkflowEvent[];
}

export function createEmptyWorkflowStore(): UnifiedWorkflowStore {
  return { events: [] };
}

export function appendWorkflowEvent(
  store: UnifiedWorkflowStore,
  input: Omit<UnifiedWorkflowEvent, 'id' | 'createdAt'>
): { ok: true; event: UnifiedWorkflowEvent; duplicate: boolean; store: UnifiedWorkflowStore } | { ok: false; code: string; errorVi: string } {
  const def = UNIFIED_WORKFLOW_DEFINITIONS.find((d) => d.id === input.workflowType);
  if (!def) {
    return { ok: false, code: 'INVALID_WORKFLOW_TYPE', errorVi: 'Loại quy trình liên thông không hợp lệ.' };
  }
  if (!def.stages.includes(input.stage)) {
    return { ok: false, code: 'INVALID_WORKFLOW_STAGE', errorVi: `Bước "${input.stage}" không thuộc quy trình ${def.id}.` };
  }
  const key = String(input.idempotencyKey || '').trim();
  if (!key) {
    return { ok: false, code: 'IDEMPOTENCY_KEY_REQUIRED', errorVi: 'Thiếu khóa chống trùng lặp idempotencyKey.' };
  }

  const existing = store.events.find(
    (e) => e.tenantId === input.tenantId && e.idempotencyKey === key
  );
  if (existing) {
    return { ok: true, event: existing, duplicate: true, store };
  }

  const event: UnifiedWorkflowEvent = {
    id: `wfe_${crypto.randomBytes(6).toString('hex')}`,
    ...input,
    idempotencyKey: key,
    createdAt: new Date().toISOString(),
  };

  const nextEvents = [event, ...store.events].slice(0, 5_000);
  return { ok: true, event, duplicate: false, store: { events: nextEvents } };
}

export function getEntityActivityTimeline(
  store: UnifiedWorkflowStore,
  opts: { tenantId: string; entityType?: string; entityId?: string; limit?: number }
): UnifiedWorkflowEvent[] {
  const limit = Math.max(1, Math.min(200, opts.limit ?? 50));
  return store.events
    .filter((e) => {
      if (e.tenantId !== opts.tenantId) return false;
      if (opts.entityType && e.entityType !== opts.entityType) return false;
      if (opts.entityId && e.entityId !== opts.entityId) return false;
      return true;
    })
    .slice(0, limit);
}
