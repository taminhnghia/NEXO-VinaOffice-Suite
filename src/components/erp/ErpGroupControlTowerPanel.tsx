import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Database,
  GitMerge,
  Layers,
  Plus,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { memberAuthFetch, setActiveOrgContext } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
const LazyPlatformAdminPanel = React.lazy(() => import('./ErpPlatformAdminPanel'));

interface OrgContextResponse {
  [key: string]: unknown;
  ok: boolean;
  activeCompanyId: string | null;
  tenants: Array<{ tenantId: string; tenantCode: string; name: string; planId: string; status: string; maxCompanies: number; maxBranches: number }>;
  groups: Array<{ groupId: string; tenantId: string; code: string; name: string; reportingCurrency: string; fxPolicy: string }>;
  companies: Array<{ companyId: string; tenantId: string; groupId: string; code: string; legalName: string; baseCurrency: string; isParent: boolean; status: string }>;
  branches: Array<{ branchId: string; companyId: string; code: string; name: string; city: string; type: string }>;
  departments: Array<{ departmentId: string; companyId: string; code: string; name: string; costCenterCode: string }>;
  warehouses: Array<{ warehouseId: string; companyId: string; code: string; name: string; type: string }>;
  memberships: Array<{ membershipId: string; userName: string; companyId: string; role: string; canViewFinancials: boolean; canViewCostPrice: boolean; canViewCustomerPii: boolean }>;
}

interface TowerReport {
  [key: string]: unknown;
  ok: boolean;
  basis?: string;
  statutoryCompliant?: boolean;
  disclaimerVi?: string;
  reportingCurrency?: string;
  fxPolicy?: string;
  companies: Array<{
    companyId: string;
    code: string;
    legalName: string;
    baseCurrency: string;
    branchCount: number;
    departmentCount: number;
    warehouseCount: number;
    intercompanySalesOut: number;
    intercompanyPurchasesIn: number;
    openReceivables: number;
    openPayables: number;
  }>;
  intercompanyTxns: Array<{
    id: string;
    docNumber: string;
    period: string;
    type: string;
    fromCompanyId: string;
    toCompanyId: string;
    amount: number;
    currency: string;
    reportingAmount: number;
    arApStatus: string;
  }>;
  eliminations: Array<{
    id: string;
    code: string;
    period: string;
    debitAccount: string;
    creditAccount: string;
    amountReporting: number;
    currency: string;
    status: string;
  }>;
  totals: {
    companyCount: number;
    branchCount: number;
    warehouseCount: number;
    grossIntercompanyVolume: number;
    eliminatedVolume: number;
    netUnreconciledIntercompany: number;
    openIntercompanyTxns: number;
    postedEliminationCount: number;
  };
}

const fmt = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} ₫`;

export const ErpGroupControlTowerPanel: React.FC = () => {
  const [org, setOrg] = useState<OrgContextResponse | null>(null);
  const [report, setReport] = useState<TowerReport | null>(null);
  const [activeCompanyId, setActiveCompanyId] = useState<string>('');
  const [period, setPeriod] = useState<string>('all');
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [migrationPlan, setMigrationPlan] = useState<string>('');

  const [newTenantName, setNewTenantName] = useState('');
  const [newTenantCode, setNewTenantCode] = useState('');
  const [newCompanyName, setNewCompanyName] = useState('');
  const [newCompanyCode, setNewCompanyCode] = useState('');
  const [icFrom, setIcFrom] = useState('');
  const [icTo, setIcTo] = useState('');
  const [icAmount, setIcAmount] = useState('');
  const [icPeriod, setIcPeriod] = useState(() => new Date().toISOString().slice(0, 7));

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [orgRes, repRes] = await Promise.all([
        memberAuthFetch('/api/v2/org/context'),
        memberAuthFetch(`/api/v2/group-tower/report?period=${encodeURIComponent(period)}`),
      ]);
      const { data: orgData } = await safeReadApiJson<OrgContextResponse>(orgRes);
      const { data: repData } = await safeReadApiJson<TowerReport>(repRes);
      if (orgRes.ok && orgData) {
        setOrg(orgData);
        setActiveCompanyId((prev) => prev || orgData.activeCompanyId || orgData.companies[0]?.companyId || '');
        if (!icFrom && orgData.companies[0]) setIcFrom(orgData.companies[0].companyId);
        if (!icTo && orgData.companies[1]) setIcTo(orgData.companies[1].companyId);
      }
      if (repRes.ok && repData) setReport(repData);
    } finally {
      setLoading(false);
    }
  }, [period, icFrom, icTo]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleCreateTenant = async () => {
    if (newTenantName.trim().length < 2) return;
    setNotice(null);
    const res = await memberAuthFetch('/api/v2/tenants', {
      method: 'POST',
      body: JSON.stringify({ name: newTenantName.trim(), tenantCode: newTenantCode.trim(), planId: 'enterprise', status: 'active' }),
    });
    const { data, errorText } = await safeReadApiJson<{ error?: string; tenant?: { tenantCode: string } }>(res);
    if (!res.ok) {
      setNotice({ type: 'err', text: data?.error || errorText || 'Không thể khởi tạo Tenant.' });
      return;
    }
    setNewTenantName('');
    setNewTenantCode('');
    setNotice({ type: 'ok', text: `Đã khởi tạo Tenant ${data?.tenant?.tenantCode || ''} kèm Group mặc định.` });
    await loadAll();
  };

  const handleCreateCompany = async () => {
    const tenant = org?.tenants[0];
    const group = org?.groups.find((g) => g.tenantId === tenant?.tenantId) || org?.groups[0];
    if (!tenant || !group || newCompanyName.trim().length < 2 || newCompanyCode.trim().length < 2) return;
    setNotice(null);
    const res = await memberAuthFetch('/api/v2/org/companies', {
      method: 'POST',
      body: JSON.stringify({
        tenantId: tenant.tenantId,
        groupId: group.groupId,
        code: newCompanyCode.trim(),
        legalName: newCompanyName.trim(),
        isParent: (org?.companies.length || 0) === 0,
      }),
    });
    const { data, errorText } = await safeReadApiJson<{ error?: string; company?: { code: string } }>(res);
    if (!res.ok) {
      setNotice({ type: 'err', text: data?.error || errorText || 'Không thể thêm pháp nhân.' });
      return;
    }
    setNewCompanyName('');
    setNewCompanyCode('');
    setNotice({ type: 'ok', text: `Đã thêm pháp nhân ${data?.company?.code || ''}.` });
    await loadAll();
  };

  const handleCreateIntercompany = async () => {
    const amt = Number(icAmount);
    if (!icFrom || !icTo || icFrom === icTo || !Number.isFinite(amt) || amt <= 0) {
      setNotice({ type: 'err', text: 'Chọn 2 pháp nhân khác nhau và nhập số tiền hợp lệ.' });
      return;
    }
    const res = await memberAuthFetch('/api/v2/group-tower/intercompany', {
      method: 'POST',
      body: JSON.stringify({ fromCompanyId: icFrom, toCompanyId: icTo, period: icPeriod, amount: amt, type: 'intercompany_sale' }),
    });
    const { data, errorText } = await safeReadApiJson<{ error?: string; transaction?: { docNumber: string } }>(res);
    if (!res.ok) {
      setNotice({ type: 'err', text: data?.error || errorText || 'Không thể ghi nhận giao dịch nội bộ.' });
      return;
    }
    setIcAmount('');
    setNotice({ type: 'ok', text: `Đã ghi nhận giao dịch nội bộ ${data?.transaction?.docNumber || ''}.` });
    await loadAll();
  };

  const handleEliminate = async (id: string) => {
    const res = await memberAuthFetch(`/api/v2/group-tower/intercompany/${encodeURIComponent(id)}/eliminate`, {
      method: 'POST',
    });
    const { data, errorText } = await safeReadApiJson<{ error?: string; elimination?: { code: string } }>(res);
    if (!res.ok) {
      setNotice({ type: 'err', text: data?.error || errorText || 'Không thể tạo bút toán loại trừ.' });
      return;
    }
    setNotice({ type: 'ok', text: `Đã lập bút toán loại trừ ${data?.elimination?.code || ''}.` });
    await loadAll();
  };

  const handleMigrationDryRun = async () => {
    const res = await memberAuthFetch('/api/v2/migrations/multi-company/plan', {
      method: 'POST',
      body: JSON.stringify({
        targetTenantId: org?.tenants[0]?.tenantId || 'tn_default',
        targetGroupId: org?.groups[0]?.groupId || 'grp_default',
        targetCompanyId: org?.companies[0]?.companyId || 'cmp_default',
      }),
    });
    const { data, errorText } = await safeReadApiJson<{ plan?: unknown; error?: string }>(res);
    if (!res.ok) {
      setNotice({ type: 'err', text: data?.error || errorText || 'Chỉ Super Admin được xem kế hoạch migration.' });
      return;
    }
    setMigrationPlan(JSON.stringify(data?.plan, null, 2));
  };

  return (
    <div className="space-y-4">
      {/* Flat NEXO Header */}
      <div className="rounded-xl bg-[#0829BE] text-white p-5 border border-[#0829BE]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#00CC83]">
              <Building2 className="w-4 h-4" />
              <span>NEXO Group Control Tower · V2.11</span>
            </div>
            <h2 className="text-xl font-extrabold">Đa Tenant, Đa Pháp nhân & Tổng hợp Quản trị Tập đoàn</h2>
            <p className="text-xs text-white/85 max-w-2xl">
              Quản trị chuỗi Tenant → Tập đoàn → Pháp nhân → Chi nhánh → Phòng ban → Kho hàng với kiểm tra quyền thành viên trên máy chủ.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(org?.companies.length || 0) > 0 && (
              <select
                value={activeCompanyId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  const comp = org?.companies.find((c) => c.companyId === nextId);
                  setActiveCompanyId(nextId);
                  setReport(null);
                  setActiveOrgContext({
                    tenantId: comp?.tenantId,
                    companyId: comp?.companyId,
                  });
                }}
                className="h-9 rounded-lg bg-white text-[#0829BE] px-3 text-xs font-bold border border-white"
              >
                {org?.companies.map((c) => (
                  <option key={c.companyId} value={c.companyId}>
                    {c.code} · {c.legalName}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => void loadAll()}
              className="h-9 px-3 rounded-lg bg-[#087BFA] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Làm mới</span>
            </button>
          </div>
        </div>
      </div>

      {/* Mandatory Statutory Disclaimer */}
      <div className="rounded-xl border border-[#087BFA] bg-white p-3.5 flex items-start gap-2.5 text-xs text-slate-800">
        <AlertTriangle className="w-4 h-4 text-[#0829BE] shrink-0 mt-0.5" />
        <div>
          <strong className="text-[#0829BE]">Phân định rõ phạm vi kế toán:</strong>{' '}
          {report?.disclaimerVi ||
            'Báo cáo Tổng hợp Quản trị nội bộ (Management Aggregation). KHÔNG thay thế báo cáo tài chính hợp nhất theo luật định (VAS 25 / IFRS 10) nếu chưa được kiểm toán và đối chiếu kế toán.'}
        </div>
      </div>

      {notice && (
        <div
          className={`rounded-lg px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2 border ${
            notice.type === 'ok'
              ? 'bg-white border-[#00CC83] text-slate-900'
              : 'bg-white border-rose-500 text-rose-700'
          }`}
        >
          <CheckCircle2 className={`w-4 h-4 shrink-0 ${notice.type === 'ok' ? 'text-[#00CC83]' : 'text-rose-500'}`} />
          <span>{notice.text}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Pháp nhân', value: String(report?.totals.companyCount ?? 0), accent: '#0829BE' },
          { label: 'Chi nhánh / Kho', value: `${report?.totals.branchCount ?? 0} / ${report?.totals.warehouseCount ?? 0}`, accent: '#087BFA' },
          { label: 'Doanh số nội bộ', value: fmt(report?.totals.grossIntercompanyVolume ?? 0), accent: '#0829BE' },
          { label: 'Đã loại trừ nội bộ', value: fmt(report?.totals.eliminatedVolume ?? 0), accent: '#00CC83' },
        ].map((k) => (
          <div key={k.label} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{k.label}</div>
            <div className="mt-1.5 text-lg font-extrabold truncate tabular-nums" style={{ color: k.accent }}>
              {k.value}
            </div>
          </div>
        ))}
      </div>

      {/* Org Provisioning */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#0829BE]">
            <ShieldCheck className="w-4 h-4" />
            <span>Khởi tạo Tenant / Tập đoàn</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input
              value={newTenantCode}
              onChange={(e) => setNewTenantCode(e.target.value)}
              placeholder="Mã (VD: NEXO)"
              className="h-9 rounded-lg border border-slate-300 px-2.5 text-xs"
            />
            <input
              value={newTenantName}
              onChange={(e) => setNewTenantName(e.target.value)}
              placeholder="Tên Tenant / Tập đoàn"
              className="col-span-2 h-9 rounded-lg border border-slate-300 px-2.5 text-xs"
            />
          </div>
          <button
            type="button"
            onClick={() => void handleCreateTenant()}
            className="h-9 px-3.5 rounded-lg bg-[#0829BE] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tạo Tenant & Group</span>
          </button>
          <div className="text-[11px] text-slate-500">
            Hiện có: <strong>{org?.tenants.length ?? 0}</strong> Tenant · <strong>{org?.groups.length ?? 0}</strong> Tập đoàn.
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#0829BE]">
            <Layers className="w-4 h-4" />
            <span>Thêm Pháp nhân / Công ty con</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input
              value={newCompanyCode}
              onChange={(e) => setNewCompanyCode(e.target.value)}
              placeholder="Mã (VD: HCM)"
              className="h-9 rounded-lg border border-slate-300 px-2.5 text-xs"
            />
            <input
              value={newCompanyName}
              onChange={(e) => setNewCompanyName(e.target.value)}
              placeholder="Tên pháp nhân đầy đủ"
              className="col-span-2 h-9 rounded-lg border border-slate-300 px-2.5 text-xs"
            />
          </div>
          <button
            type="button"
            onClick={() => void handleCreateCompany()}
            className="h-9 px-3.5 rounded-lg bg-[#087BFA] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm Pháp nhân</span>
          </button>
          <div className="text-[11px] text-slate-500">
            Thành viên được cấp quyền truy cập: <strong>{org?.memberships.length ?? 0}</strong> liên kết.
          </div>
        </div>
      </div>

      {/* Intercompany Reconciliation */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#0829BE]">
            <GitMerge className="w-4 h-4" />
            <span>Giao dịch Nội bộ & Bút toán Loại trừ (Intercompany)</span>
          </div>
          <input
            type="month"
            value={period === 'all' ? '' : period}
            onChange={(e) => setPeriod(e.target.value || 'all')}
            className="h-8 rounded-lg border border-slate-300 px-2 text-xs"
          />
        </div>

        {(org?.companies.length || 0) >= 2 && (
          <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
            <select value={icFrom} onChange={(e) => setIcFrom(e.target.value)} className="h-9 rounded-lg border border-slate-300 px-2 text-xs">
              {org?.companies.map((c) => <option key={c.companyId} value={c.companyId}>Từ: {c.code}</option>)}
            </select>
            <select value={icTo} onChange={(e) => setIcTo(e.target.value)} className="h-9 rounded-lg border border-slate-300 px-2 text-xs">
              {org?.companies.map((c) => <option key={c.companyId} value={c.companyId}>Đến: {c.code}</option>)}
            </select>
            <input type="month" value={icPeriod} onChange={(e) => setIcPeriod(e.target.value)} className="h-9 rounded-lg border border-slate-300 px-2 text-xs" />
            <input
              type="number"
              min="1"
              value={icAmount}
              onChange={(e) => setIcAmount(e.target.value)}
              placeholder="Số tiền (VND)"
              className="h-9 rounded-lg border border-slate-300 px-2.5 text-xs"
            />
            <button
              type="button"
              onClick={() => void handleCreateIntercompany()}
              className="h-9 rounded-lg bg-[#00CC83] text-slate-950 text-xs font-extrabold cursor-pointer"
            >
              Ghi nhận nội bộ
            </button>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500">
                <th className="py-2 pr-3 font-bold">Chứng từ</th>
                <th className="py-2 pr-3 font-bold">Kỳ</th>
                <th className="py-2 pr-3 font-bold">Loại</th>
                <th className="py-2 pr-3 font-bold text-right">Giá trị quy đổi</th>
                <th className="py-2 pr-3 font-bold">Trạng thái</th>
                <th className="py-2 font-bold text-right">Loại trừ</th>
              </tr>
            </thead>
            <tbody>
              {(report?.intercompanyTxns || []).length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    Chưa có giao dịch nội bộ. Tạo ít nhất 2 pháp nhân để ghi nhận giao dịch intercompany.
                  </td>
                </tr>
              ) : (
                report?.intercompanyTxns.map((t) => (
                  <tr key={t.id} className="border-b border-slate-100">
                    <td className="py-2 pr-3 font-bold text-[#0829BE]">{t.docNumber}</td>
                    <td className="py-2 pr-3">{t.period}</td>
                    <td className="py-2 pr-3">{t.type}</td>
                    <td className="py-2 pr-3 text-right tabular-nums font-semibold">{fmt(t.reportingAmount)}</td>
                    <td className="py-2 pr-3 font-bold">{t.arApStatus}</td>
                    <td className="py-2 text-right">
                      {t.arApStatus !== 'eliminated' ? (
                        <button
                          type="button"
                          onClick={() => void handleEliminate(t.id)}
                          className="h-7 px-2.5 rounded bg-[#0829BE] text-white text-[11px] font-bold cursor-pointer"
                        >
                          Loại trừ
                        </button>
                      ) : (
                        <span className="text-[#00CC83] font-bold">Đã loại trừ</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Legacy ownerId Migration Dry-Run Inspector */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#0829BE]">
            <Database className="w-4 h-4" />
            <span>Kế hoạch Migration dữ liệu legacy ownerId (Dry-Run)</span>
          </div>
          <button
            type="button"
            onClick={() => void handleMigrationDryRun()}
            className="h-8 px-3 rounded-lg border border-[#0829BE] text-[#0829BE] text-xs font-bold cursor-pointer"
          >
            Chạy kiểm tra Dry-Run
          </button>
        </div>
        {migrationPlan && (
          <pre className="rounded-lg bg-slate-950 text-emerald-300 p-3 text-[11px] overflow-x-auto max-h-60">
            {migrationPlan}
          </pre>
        )}
      </div>

      {/* V2.13 Platform Operations & Zero-Trust Console */}
      <React.Suspense fallback={<div className="text-xs text-slate-500 p-4">Đang tải bảng vận hành nền tảng...</div>}>
        <LazyPlatformAdminPanel />
      </React.Suspense>
    </div>
  );
};
