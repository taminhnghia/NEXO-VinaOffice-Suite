import React, { useCallback, useEffect, useState } from 'react';
import { Check, Database, Plus, RefreshCw, Search, ShieldAlert, X } from 'lucide-react';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';

interface MasterRecord {
  id: string;
  tenantId: string;
  entityType: string;
  code: string;
  name: string;
  scope: 'group_shared' | 'company_override';
  companyId?: string;
  status: 'pending_approval' | 'approved' | 'rejected' | 'archived';
  createdBy: string;
  approvedBy?: string;
  updatedAt: string;
  history: Array<{ id: string; actorName: string; action: string; summary: string; timestamp: string }>;
}

const ENTITY_LABELS: Array<{ id: string; label: string }> = [
  { id: 'product', label: 'Sản phẩm / SKU' },
  { id: 'customer', label: 'Khách hàng' },
  { id: 'supplier', label: 'Nhà cung cấp' },
  { id: 'employee', label: 'Nhân sự' },
  { id: 'warehouse', label: 'Kho hàng' },
  { id: 'uom', label: 'Đơn vị tính' },
  { id: 'price_list', label: 'Bảng giá' },
  { id: 'tax', label: 'Cấu hình Thuế' },
  { id: 'chart_of_accounts', label: 'Hệ thống TK (CoA)' },
  { id: 'cost_center', label: 'Trung tâm chi phí' },
];

export const ErpUnifiedMasterDataPanel: React.FC = () => {
  const [entityType, setEntityType] = useState('product');
  const [records, setRecords] = useState<MasterRecord[]>([]);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [scope, setScope] = useState<'group_shared' | 'company_override'>('group_shared');
  const [companyId, setCompanyId] = useState('');
  const [dupMsg, setDupMsg] = useState<string>('');
  const [notice, setNotice] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await memberAuthFetch(`/api/v2/master-data?entityType=${encodeURIComponent(entityType)}`);
      const { data } = await safeReadApiJson<{ records?: MasterRecord[] }>(res);
      if (res.ok && Array.isArray(data?.records)) setRecords(data.records);
    } finally {
      setLoading(false);
    }
  }, [entityType]);

  useEffect(() => {
    void load();
  }, [load]);

  const checkDup = async () => {
    setDupMsg('');
    if (!code.trim() && !name.trim()) return;
    const res = await memberAuthFetch('/api/v2/master-data/check-duplicates', {
      method: 'POST',
      body: JSON.stringify({ entityType, code: code.trim(), name: name.trim(), companyId: companyId || undefined }),
    });
    const { data } = await safeReadApiJson<{ hasDuplicates?: boolean; duplicates?: Array<{ code: string; reason: string }> }>(res);
    if (res.ok) {
      setDupMsg(
        data?.hasDuplicates
          ? `Cảnh báo trùng lặp: ${(data.duplicates || []).map((d) => `${d.code} (${d.reason})`).join(', ')}`
          : 'Không phát hiện bản ghi trùng lặp.'
      );
    }
  };

  const handleCreate = async () => {
    setNotice('');
    const res = await memberAuthFetch('/api/v2/master-data', {
      method: 'POST',
      body: JSON.stringify({
        entityType,
        code: code.trim(),
        name: name.trim(),
        scope,
        companyId: scope === 'company_override' ? companyId.trim() : undefined,
      }),
    });
    const { data, errorText } = await safeReadApiJson<{ error?: string }>(res);
    if (!res.ok) {
      setNotice(data?.error || errorText || 'Không thể lưu bản ghi.');
      return;
    }
    setCode('');
    setName('');
    setDupMsg('');
    setNotice('Đã lưu bản ghi dữ liệu gốc vào kho quản trị thống nhất.');
    await load();
  };

  const handleReview = async (id: string, decision: 'approve' | 'reject') => {
    const res = await memberAuthFetch(`/api/v2/master-data/${encodeURIComponent(id)}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision }),
    });
    if (res.ok) await load();
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-[#0829BE] text-white p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#00CC83]">
            <Database className="w-4 h-4" />
            <span>Unified Master Data Governance</span>
          </div>
          <h2 className="text-xl font-extrabold mt-0.5">Quản trị Dữ liệu gốc Thống nhất (Group + Override)</h2>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="h-9 px-3 rounded-lg bg-[#087BFA] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
      </div>

      {/* Category Switcher */}
      <div className="flex flex-wrap gap-1.5">
        {ENTITY_LABELS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setEntityType(item.id)}
            className={`h-8 px-3 rounded-lg text-xs font-bold border cursor-pointer ${
              entityType === item.id
                ? 'bg-[#0829BE] text-white border-[#0829BE]'
                : 'bg-white text-slate-700 border-slate-200 hover:border-[#087BFA]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Add Form */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Mã chuẩn (SKU/Code)" className="h-9 rounded-lg border border-slate-300 px-2.5 text-xs" />
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tên chính thức" className="md:col-span-2 h-9 rounded-lg border border-slate-300 px-2.5 text-xs" />
          <select value={scope} onChange={(e) => setScope(e.target.value as 'group_shared' | 'company_override')} className="h-9 rounded-lg border border-slate-300 px-2 text-xs">
            <option value="group_shared">Dùng chung Tập đoàn</option>
            <option value="company_override">Ghi đè theo Pháp nhân</option>
          </select>
          {scope === 'company_override' ? (
            <input value={companyId} onChange={(e) => setCompanyId(e.target.value)} placeholder="Mã companyId" className="h-9 rounded-lg border border-slate-300 px-2.5 text-xs" />
          ) : (
            <div className="flex gap-1.5">
              <button type="button" onClick={() => void checkDup()} className="flex-1 h-9 rounded-lg border border-[#087BFA] text-[#0829BE] text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
                <Search className="w-3.5 h-3.5" />
                <span>Kiểm trùng</span>
              </button>
              <button type="button" onClick={() => void handleCreate()} className="flex-1 h-9 rounded-lg bg-[#00CC83] text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer">
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm</span>
              </button>
            </div>
          )}
        </div>
        {scope === 'company_override' && (
          <div className="flex gap-2">
            <button type="button" onClick={() => void checkDup()} className="h-9 px-3 rounded-lg border border-[#087BFA] text-[#0829BE] text-xs font-bold cursor-pointer">Kiểm tra trùng lặp</button>
            <button type="button" onClick={() => void handleCreate()} className="h-9 px-4 rounded-lg bg-[#00CC83] text-slate-950 text-xs font-extrabold cursor-pointer">Lưu bản ghi ghi đè</button>
          </div>
        )}
        {dupMsg && (
          <div className="text-xs font-semibold text-[#0829BE] flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>{dupMsg}</span>
          </div>
        )}
        {notice && <div className="text-xs font-semibold text-slate-800">{notice}</div>}
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-200 text-left text-slate-500">
              <th className="p-3 font-bold">Mã</th>
              <th className="p-3 font-bold">Tên</th>
              <th className="p-3 font-bold">Phạm vi</th>
              <th className="p-3 font-bold">Trạng thái</th>
              <th className="p-3 font-bold">Lịch sử gần nhất</th>
              <th className="p-3 font-bold text-right">Duyệt</th>
            </tr>
          </thead>
          <tbody>
            {records.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-slate-400">
                  Chưa có bản ghi Master Data cho nhóm này (Production Zero sạch).
                </td>
              </tr>
            ) : (
              records.map((r) => (
                <tr key={r.id} className="border-b border-slate-100">
                  <td className="p-3 font-bold text-[#0829BE]">{r.code}</td>
                  <td className="p-3 font-semibold text-slate-900">{r.name}</td>
                  <td className="p-3">{r.scope === 'group_shared' ? 'Tập đoàn' : `Ghi đè (${r.companyId || '-'})`}</td>
                  <td className="p-3 font-bold">{r.status}</td>
                  <td className="p-3 text-slate-500">{r.history?.[0]?.summary || '-'}</td>
                  <td className="p-3 text-right">
                    {r.status === 'pending_approval' ? (
                      <div className="inline-flex gap-1">
                        <button type="button" onClick={() => void handleReview(r.id, 'approve')} className="h-7 px-2 rounded bg-[#00CC83] text-slate-950 font-bold cursor-pointer"><Check className="w-3.5 h-3.5" /></button>
                        <button type="button" onClick={() => void handleReview(r.id, 'reject')} className="h-7 px-2 rounded bg-rose-600 text-white font-bold cursor-pointer"><X className="w-3.5 h-3.5" /></button>
                      </div>
                    ) : (
                      <span className="text-slate-400">{r.approvedBy || '-'}</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
