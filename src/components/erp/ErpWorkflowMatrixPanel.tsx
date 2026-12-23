import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, GitBranch, ShieldCheck, Users } from 'lucide-react';
import type { ErpSubModuleId } from '../../types/erpTypes';

interface WorkflowDef {
  id: number;
  name: string;
  states: string;
  owner: string;
  approvalRule: string;
  idempotency: string;
  status: 'active' | 'partial' | 'foundation';
  targetModule?: ErpSubModuleId;
  onSelectEnterpriseTab?: string;
}

const NINE_WORKFLOWS: WorkflowDef[] = [
  { id: 1, name: 'Lead-to-Order', states: 'Lead → Qualify → Quote → SO', owner: 'Sales Lead', approvalRule: 'Duyệt chiết khấu vượt khung', idempotency: 'Mã báo giá duy nhất', status: 'partial', targetModule: 'sales_fmcg' },
  { id: 2, name: 'Order-to-Cash', states: 'Draft → Approved → Pick → Ship → Invoice → Paid', owner: 'Sales / Kế toán', approvalRule: 'Kiểm hạn mức công nợ trước xuất', idempotency: '6 chặng SO + chặn trùng thu', status: 'active', onSelectEnterpriseTab: 'exceptions_hub' },
  { id: 3, name: 'Procure-to-Pay', states: 'PR → PO → GRN → 3-Way Match → AP → Pay', owner: 'Purchasing / Kế toán', approvalRule: 'Khớp PO–GRN–Hóa đơn NCC', idempotency: 'Optimistic lock 409', status: 'active', onSelectEnterpriseTab: 'exceptions_hub' },
  { id: 4, name: 'Inventory-to-Fulfillment', states: 'Reserve → Pick → Transfer → Dispatch → POD', owner: 'Warehouse Lead', approvalRule: 'Chặn tồn âm khi điều chuyển', idempotency: 'Mã phiếu xuất duy nhất', status: 'partial', onSelectEnterpriseTab: 'delivery_cod_ops' },
  { id: 5, name: 'Plan-to-Produce', states: 'Forecast → BOM → MO → Issue → Receipt', owner: 'Production Lead', approvalRule: 'Duyệt định mức hao hụt', idempotency: 'Chốt lô sản xuất', status: 'partial', targetModule: 'mrp_qc' },
  { id: 6, name: 'Hire-to-Retire', states: 'Hồ sơ → Chấm công → Lương → GL → Ngân hàng', owner: 'HR / Kế toán', approvalRule: 'Khóa kỳ lương trước khi chi', idempotency: 'Khóa bút toán lương 409', status: 'active', targetModule: 'hrm_suite' },
  { id: 7, name: 'Record-to-Report', states: 'Chứng từ → Bút toán → Trial Balance → Khóa sổ', owner: 'Finance Controller', approvalRule: 'Cân đối Nợ = Có bắt buộc', idempotency: 'Period lock + Audit diff', status: 'active', onSelectEnterpriseTab: 'close_consolidation' },
  { id: 8, name: 'Document-to-Action', states: 'Soạn thảo → Ký eSign → SHA-256 → Task ERP', owner: 'VinaOffice / Legal', approvalRule: 'Phân quyền che PII & giá vốn', idempotency: 'SHA-256 hash xác thực', status: 'active', onSelectEnterpriseTab: 'rbac_audit' },
  { id: 9, name: 'Group-to-Consolidation', states: 'IC Txn → Đối chiếu AR/AP → Loại trừ → Tổng hợp', owner: 'Group CEO / Controller', approvalRule: 'Phân tách Quản trị vs Luật định', idempotency: 'Chặn loại trừ trùng 409', status: 'foundation', onSelectEnterpriseTab: 'group_tower' },
];

const TEN_ROLES = [
  { id: 'group_ceo', label: 'Group CEO', focus: 'Tháp điều hành Tập đoàn, loại trừ nội bộ, KPI liên công ty', tab: 'group_tower' },
  { id: 'company_ceo', label: 'Company CEO', focus: 'Bản tin ngày, ngoại lệ trọng yếu, phê duyệt cấp cao', tab: 'exceptions_hub' },
  { id: 'finance_controller', label: 'Tài chính / Kế toán', focus: 'Đối chiếu 3 bên, Sổ cái GL, Khóa sổ & Hợp nhất', tab: 'close_consolidation' },
  { id: 'sales_lead', label: 'Kinh doanh', focus: 'Lead-to-Order, Pipeline 6 chặng SO, báo giá VinaOffice', tab: 'exceptions_hub' },
  { id: 'purchasing_lead', label: 'Mua hàng', focus: 'PR/PO, dữ liệu nhà cung cấp, đối chiếu hóa đơn NCC', tab: 'master_data' },
  { id: 'warehouse_lead', label: 'Kho vận', focus: 'Tồn kho đa kho, điều chuyển nội bộ, chuyến giao & COD', tab: 'delivery_cod_ops' },
  { id: 'production_lead', label: 'Sản xuất', focus: 'BOM, kế hoạch lệnh sản xuất, hao hụt & chất lượng', tab: 'master_data' },
  { id: 'hr_lead', label: 'Nhân sự', focus: 'Hồ sơ, chấm công → bảng lương, chuyển khoản ngân hàng', tab: 'rbac_audit' },
  { id: 'office_staff', label: 'Văn phòng (VinaOffice)', focus: 'Soạn thảo, họp → task, che PII & giá vốn tự động', tab: 'workflow_matrix' },
  { id: 'system_admin', label: 'Quản trị hệ thống', focus: 'Đa Tenant, RBAC, SaaS Entitlements, Migration & Audit', tab: 'rbac_audit' },
];

interface ErpWorkflowMatrixPanelProps {
  onNavigateModule: (sub: ErpSubModuleId) => void;
  onSelectEnterpriseTab: (tab: string) => void;
}

export const ErpWorkflowMatrixPanel: React.FC<ErpWorkflowMatrixPanelProps> = ({
  onNavigateModule,
  onSelectEnterpriseTab,
}) => {
  const [selectedRole, setSelectedRole] = useState('group_ceo');
  const activeRole = TEN_ROLES.find((r) => r.id === selectedRole) || TEN_ROLES[0];

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-[#0829BE] text-white p-5">
        <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#00CC83]">
          <GitBranch className="w-4 h-4" />
          <span>9 End-to-End Business Workflows & 10 Role Workspaces</span>
        </div>
        <h2 className="text-xl font-extrabold mt-0.5">Ma trận Quy trình Liên thông & Không gian Làm việc theo Vai trò</h2>
      </div>

      {/* 10 Role Presets */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex items-center gap-2 text-sm font-extrabold text-[#0829BE]">
          <Users className="w-4 h-4" />
          <span>Chọn Vai trò (10 Personalized Workspaces)</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {TEN_ROLES.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setSelectedRole(r.id)}
              className={`h-8 px-3 rounded-lg text-xs font-bold border cursor-pointer ${
                selectedRole === r.id
                  ? 'bg-[#0829BE] text-white border-[#0829BE]'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-[#087BFA]'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
        <div className="rounded-lg border border-[#087BFA] bg-white p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <strong className="text-[#0829BE]">{activeRole.label}:</strong>{' '}
            <span className="text-slate-700">{activeRole.focus}</span>
          </div>
          <button
            type="button"
            onClick={() => onSelectEnterpriseTab(activeRole.tab)}
            className="h-8 px-3 rounded-lg bg-[#00CC83] text-slate-950 font-extrabold inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Mở không gian ưu tiên</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 9 Workflows Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {NINE_WORKFLOWS.map((wf) => (
          <div key={wf.id} className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#0829BE]">
                  0{wf.id}. {wf.name}
                </span>
                <span
                  className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded ${
                    wf.status === 'active'
                      ? 'bg-[#00CC83] text-slate-950'
                      : wf.status === 'foundation'
                        ? 'bg-[#087BFA] text-white'
                        : 'bg-slate-200 text-slate-800'
                  }`}
                >
                  {wf.status}
                </span>
              </div>
              <div className="text-[11px] font-semibold text-slate-700">{wf.states}</div>
              <div className="text-[11px] text-slate-500">Chủ quy trình: {wf.owner}</div>
              <div className="text-[11px] text-slate-500 flex items-start gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0829BE] shrink-0 mt-0.5" />
                <span>{wf.approvalRule}</span>
              </div>
              <div className="text-[11px] text-slate-600 flex items-start gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#00CC83] shrink-0 mt-0.5" />
                <span>{wf.idempotency}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (wf.onSelectEnterpriseTab) onSelectEnterpriseTab(wf.onSelectEnterpriseTab);
                else if (wf.targetModule) onNavigateModule(wf.targetModule);
              }}
              className="h-8 rounded-lg border border-[#0829BE] text-[#0829BE] text-xs font-bold hover:bg-[#0829BE] hover:text-white transition-colors inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <span>Kiểm tra & Thực thi</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
