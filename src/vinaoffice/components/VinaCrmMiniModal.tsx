import { memberAuthFetch } from '../../utils/memberAuth';
import React, { useMemo, useState } from 'react';
import {
  Building2,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  Loader2,
  Plus,
  Search,
  Trash2,
  Users2,
  X,
} from 'lucide-react';
import type { AppLanguage, ExcelPayload, OfficeDocument, WordPayload } from '../types';
import { getActiveBrandKit } from '../utils/brandKitStore';

interface VinaCrmMiniModalProps {
  lang: AppLanguage;
  officeDocs: OfficeDocument[];
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
  onCreateExcelDoc: (title: string, payload: ExcelPayload, folder?: string) => void;
  onOpenDoc: (docId: string) => void;
  onClose: () => void;
}

type DealStage = 'lead' | 'quoted' | 'negotiation' | 'won';

interface CrmContact {
  id: string;
  companyName: string;
  taxCode: string;
  address: string;
  contactName: string;
  phone: string;
  email: string;
  dealValueM: number; // million VND
  stage: DealStage;
  note: string;
  updatedAt: number;
}

const CRM_STORAGE_KEY = 'vinaoffice_vinacrm_v1';

const STAGES: { id: DealStage; vi: string; en: string; accent: string }[] = [
  { id: 'lead', vi: 'Tiềm năng', en: 'Lead', accent: 'text-slate-700 dark:text-slate-200' },
  { id: 'quoted', vi: 'Đã báo giá', en: 'Quoted', accent: 'text-blue-700 dark:text-blue-300' },
  { id: 'negotiation', vi: 'Đàm phán', en: 'Negotiation', accent: 'text-amber-700 dark:text-amber-300' },
  { id: 'won', vi: 'Đã ký HĐ', en: 'Won', accent: 'text-emerald-700 dark:text-emerald-300' },
];

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function loadContacts(): CrmContact[] {
  try {
    const raw = localStorage.getItem(CRM_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return [
    {
      id: 'crm_1',
      companyName: 'CÔNG TY CP THƯƠNG MẠI MINH LONG',
      taxCode: '0106543210',
      address: 'Quận Đống Đa, TP. Hà Nội',
      contactName: 'Trần Hoàng Nam',
      phone: '0912 345 678',
      email: 'nam.th@minhlong.vn',
      dealValueM: 180,
      stage: 'negotiation',
      note: 'Đang chốt điều khoản thanh toán 2 đợt.',
      updatedAt: Date.now() - 86400_000,
    },
    {
      id: 'crm_2',
      companyName: 'CÔNG TY TNHH LOGISTICS ĐÔNG Á',
      taxCode: '0314892105',
      address: 'Quận 1, TP. Hồ Chí Minh',
      contactName: 'Lê Ngọc Mai',
      phone: '0908 776 543',
      email: 'mai.le@dongalogistics.vn',
      dealValueM: 95,
      stage: 'quoted',
      note: 'Đã gửi báo giá gói triển khai 12 tháng.',
      updatedAt: Date.now() - 43200_000,
    },
    {
      id: 'crm_3',
      companyName: 'CÔNG TY TNHH NỘI THẤT AN PHÁT',
      taxCode: '0109123456',
      address: 'Quận Cầu Giấy, TP. Hà Nội',
      contactName: 'Phạm Đức Anh',
      phone: '0988 221 199',
      email: 'anh.pd@anphat.vn',
      dealValueM: 240,
      stage: 'won',
      note: 'Đã ký hợp đồng & nghiệm thu đợt 1.',
      updatedAt: Date.now() - 12000_000,
    },
  ];
}

function saveContacts(list: CrmContact[]): void {
  try {
    localStorage.setItem(CRM_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export const VinaCrmMiniModal: React.FC<VinaCrmMiniModalProps> = ({
  lang,
  officeDocs,
  onCreateWordDoc,
  onCreateExcelDoc,
  onOpenDoc,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const brandKit = getActiveBrandKit();

  const [contacts, setContacts] = useState<CrmContact[]>(() => loadContacts());
  const [viewMode, setViewMode] = useState<'pipeline' | 'directory'>('pipeline');
  const [selectedId, setSelectedId] = useState<string | null>(contacts[0]?.id || null);
  const [searchQ, setSearchQ] = useState('');

  // Quick add form
  const [mst, setMst] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [address, setAddress] = useState('');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [dealValueM, setDealValueM] = useState('120');
  const [lookingUpMst, setLookingUpMst] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const updateAndSave = (next: CrmContact[]) => {
    setContacts(next);
    saveContacts(next);
  };

  const handleLookupMst = async () => {
    const cleaned = mst.trim();
    if (!cleaned) return;
    setLookingUpMst(true);
    setStatusMsg('');
    try {
      const res = await memberAuthFetch(`/api/vn/tax-lookup?mst=${encodeURIComponent(cleaned)}`);
      if (!res.ok) throw new Error('not found');
      const data = await res.json();
      if (data.name || data.companyName) {
        setCompanyName(data.name || data.companyName);
        if (data.address) setAddress(data.address);
        setStatusMsg(isVi ? `Đã điền thông tin từ MST ${cleaned}.` : `Populated from Tax ID ${cleaned}.`);
      } else {
        setStatusMsg(isVi ? 'Không tìm thấy MST trên hệ thống công khai — bạn có thể nhập tay.' : 'Tax ID not found.');
      }
    } catch {
      setStatusMsg(isVi ? 'Không tra được MST lúc này — nhập trực tiếp tên công ty.' : 'Lookup unavailable.');
    } finally {
      setLookingUpMst(false);
    }
  };

  const handleAddContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim()) return;
    const item: CrmContact = {
      id: `crm_${Date.now()}`,
      companyName: companyName.trim(),
      taxCode: mst.trim(),
      address: address.trim() || 'Việt Nam',
      contactName: contactName.trim() || (isVi ? 'Đại diện doanh nghiệp' : 'Contact'),
      phone: phone.trim(),
      email: '',
      dealValueM: Number(dealValueM) || 0,
      stage: 'lead',
      note: '',
      updatedAt: Date.now(),
    };
    updateAndSave([item, ...contacts]);
    setSelectedId(item.id);
    setMst('');
    setCompanyName('');
    setAddress('');
    setContactName('');
    setPhone('');
    setStatusMsg(isVi ? 'Đã thêm khách hàng mới vào VinaCRM.' : 'Added new CRM customer.');
  };

  const filtered = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter((c) =>
      `${c.companyName} ${c.taxCode} ${c.contactName} ${c.phone}`.toLowerCase().includes(q)
    );
  }, [contacts, searchQ]);

  const totalPipelineM = useMemo(
    () => contacts.reduce((s, c) => s + (c.dealValueM || 0), 0),
    [contacts]
  );
  const wonPipelineM = useMemo(
    () => contacts.filter((c) => c.stage === 'won').reduce((s, c) => s + (c.dealValueM || 0), 0),
    [contacts]
  );

  const selectedContact = contacts.find((c) => c.id === selectedId) || null;

  const relatedDocs = useMemo(() => {
    if (!selectedContact) return [];
    const tokens = selectedContact.companyName
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !['công', 'tnhh', 'thương', 'mại'].includes(w));
    return officeDocs.filter((d) => {
      const hay = `${d.title} ${d.folder}`.toLowerCase();
      return (
        (selectedContact.taxCode && hay.includes(selectedContact.taxCode.toLowerCase())) ||
        tokens.some((tok) => hay.includes(tok))
      );
    });
  }, [selectedContact, officeDocs]);

  const handleMoveStage = (id: string) => {
    const order: DealStage[] = ['lead', 'quoted', 'negotiation', 'won'];
    updateAndSave(
      contacts.map((c) => {
        if (c.id !== id) return c;
        const nextIdx = (order.indexOf(c.stage) + 1) % order.length;
        return { ...c, stage: order[nextIdx], updatedAt: Date.now() };
      })
    );
  };

  const handleGenerateDocForCustomer = (c: CrmContact, docKind: 'quote' | 'contract') => {
    const isQuote = docKind === 'quote';
    const title = isQuote
      ? `Báo giá - ${c.companyName}`
      : `Hợp đồng Dịch vụ - ${c.companyName}`;
    const valueVnd = `${(c.dealValueM * 1_000_000).toLocaleString('vi-VN')} VNĐ`;

    const html = `<div style="font-family:'${escapeHtml(brandKit.fontFamily)}',Arial,sans-serif;line-height:1.7;color:#0f172a;">
  <div style="border-bottom:2px solid ${escapeHtml(brandKit.primaryColor)};padding-bottom:10px;margin-bottom:16px;">
    <div style="font-size:13px;font-weight:800;color:${escapeHtml(brandKit.primaryColor)};">${escapeHtml(brandKit.companyName)}</div>
    <div style="font-size:11px;color:#64748b;">MST: ${escapeHtml(brandKit.taxCode)} · ${escapeHtml(brandKit.address)} · ĐT: ${escapeHtml(brandKit.phone)}</div>
  </div>
  <h2 style="text-align:center;margin:12px 0 16px;">${isQuote ? 'BẢNG BÁO GIÁ DỊCH VỤ' : 'HỢP ĐỒNG CUNG CẤP DỊCH VỤ'}</h2>
  <p><strong>Khách hàng (Bên A):</strong> ${escapeHtml(c.companyName)}<br/>
  <strong>Mã số thuế:</strong> ${escapeHtml(c.taxCode || 'Đang cập nhật')} · <strong>Địa chỉ:</strong> ${escapeHtml(c.address)}<br/>
  <strong>Người liên hệ:</strong> ${escapeHtml(c.contactName)} ${c.phone ? `· ĐT: ${escapeHtml(c.phone)}` : ''}</p>
  <p><strong>Đơn vị cung cấp (Bên B):</strong> ${escapeHtml(brandKit.companyName)} — Đại diện: ${escapeHtml(brandKit.representative)} (${escapeHtml(brandKit.representativeTitle)})</p>
  <p><strong>Giá trị dự kiến / Hợp đồng:</strong> ${valueVnd} (chưa bao gồm VAT nếu có).</p>
  <p><strong>Ghi chú triển khai:</strong> ${escapeHtml(c.note || 'Thực hiện theo tiến độ thống nhất giữa hai bên.')}</p>
</div>`;

    onCreateWordDoc(
      title,
      {
        html,
        fontFamily: brandKit.fontFamily || 'Be Vietnam Pro',
        pageSize: 'A4',
        orientation: 'portrait',
        margins: 'vn_official',
        zoom: 100,
        headerText: brandKit.headerText,
        footerText: brandKit.footerText,
      },
      'VinaCRM'
    );
    onClose();
  };

  const handleExportPipelineSheet = () => {
    const cells: Record<string, string> = {
      A1: 'Tên Khách hàng / Doanh nghiệp',
      B1: 'Mã số thuế',
      C1: 'Người liên hệ',
      D1: 'Điện thoại',
      E1: 'Giai đoạn',
      F1: 'Giá trị (Triệu VNĐ)',
      G1: 'Ghi chú',
    };
    const styles: ExcelPayload['sheets'][0]['styles'] = {};
    ['A1', 'B1', 'C1', 'D1', 'E1', 'F1', 'G1'].forEach((k) => {
      styles[k] = { bold: true, bg: '#1e293b', color: '#ffffff' };
    });

    contacts.forEach((c, i) => {
      const r = i + 2;
      const st = STAGES.find((s) => s.id === c.stage);
      cells[`A${r}`] = c.companyName;
      cells[`B${r}`] = c.taxCode;
      cells[`C${r}`] = c.contactName;
      cells[`D${r}`] = c.phone;
      cells[`E${r}`] = st?.vi || c.stage;
      cells[`F${r}`] = String(c.dealValueM);
      cells[`G${r}`] = c.note;
    });
    const sumRow = contacts.length + 2;
    cells[`E${sumRow}`] = 'TỔNG CỘNG';
    cells[`F${sumRow}`] = `=SUM(F2:F${sumRow - 1})`;
    styles[`E${sumRow}`] = { bold: true };
    styles[`F${sumRow}`] = { bold: true, color: '#059669' };

    onCreateExcelDoc(
      `VinaCRM Pipeline (${new Date().toLocaleDateString('vi-VN')})`,
      {
        sheets: [{ id: 'crm_pipeline', name: 'Khách hàng & Pipeline', cells, styles, freezeRow1: true }],
        activeSheetId: 'crm_pipeline',
      },
      'VinaCRM'
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-3 sm:p-5">
      <div className="w-full max-w-6xl max-h-[92vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Users2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'VinaCRM Mini · Sổ Khách hàng & Đường ống Bán hàng' : 'VinaCRM Mini · Customer & Deal Pipeline'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {contacts.length} {isVi ? 'đối tác' : 'accounts'} · {isVi ? 'Tổng Pipeline' : 'Pipeline'}:{' '}
                {totalPipelineM.toLocaleString('vi-VN')} tr · {isVi ? 'Đã chốt' : 'Won'}:{' '}
                {wonPipelineM.toLocaleString('vi-VN')} tr
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">
              <button
                type="button"
                onClick={() => setViewMode('pipeline')}
                className={`px-2.5 py-1 rounded-md font-semibold ${
                  viewMode === 'pipeline' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'
                }`}
              >
                Pipeline
              </button>
              <button
                type="button"
                onClick={() => setViewMode('directory')}
                className={`px-2.5 py-1 rounded-md font-semibold ${
                  viewMode === 'directory' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'
                }`}
              >
                {isVi ? 'Danh bạ 360°' : 'Directory'}
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={isVi ? 'Đóng' : 'Close'}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Add Bar + MST Auto-Lookup */}
        <form
          onSubmit={handleAddContact}
          className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 grid grid-cols-1 sm:grid-cols-12 gap-2"
        >
          <div className="sm:col-span-2 flex gap-1">
            <input
              type="text"
              value={mst}
              onChange={(e) => setMst(e.target.value)}
              placeholder={isVi ? 'MST...' : 'Tax ID'}
              className="w-full min-w-0 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-slate-900 dark:text-white"
            />
            <button
              type="button"
              onClick={handleLookupMst}
              disabled={lookingUpMst || !mst.trim()}
              title={isVi ? 'Tra cứu tự động tên công ty theo MST' : 'Auto-lookup Tax ID'}
              className="px-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 text-blue-600 text-xs font-semibold shrink-0 disabled:opacity-40"
            >
              {lookingUpMst ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
            </button>
          </div>
          <input
            type="text"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder={isVi ? 'Tên Công ty / Khách hàng *' : 'Company / Client Name *'}
            className="sm:col-span-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-900 dark:text-white"
          />
          <input
            type="text"
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            placeholder={isVi ? 'Người liên hệ' : 'Contact person'}
            className="sm:col-span-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-900 dark:text-white"
          />
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder={isVi ? 'Điện thoại' : 'Phone'}
            className="sm:col-span-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-900 dark:text-white"
          />
          <input
            type="number"
            value={dealValueM}
            onChange={(e) => setDealValueM(e.target.value)}
            placeholder={isVi ? 'Giá trị (tr)' : 'Value (M)'}
            className="sm:col-span-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-900 dark:text-white"
          />
          <button
            type="submit"
            className="sm:col-span-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            {isVi ? 'Thêm' : 'Add'}
          </button>
        </form>

        {/* Main Workspace */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          <div className="lg:col-span-8 p-4 overflow-y-auto space-y-3 border-r border-slate-200 dark:border-slate-800">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder={isVi ? 'Lọc theo tên công ty, MST, người liên hệ...' : 'Filter accounts...'}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
              />
            </div>

            {viewMode === 'pipeline' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
                {STAGES.map((stage) => {
                  const colItems = filtered.filter((c) => c.stage === stage.id);
                  const colSum = colItems.reduce((s, c) => s + (c.dealValueM || 0), 0);
                  return (
                    <div
                      key={stage.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-2.5 space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className={stage.accent}>{isVi ? stage.vi : stage.en}</span>
                        <span className="text-[11px] text-slate-500">{colSum} tr</span>
                      </div>
                      <div className="space-y-2">
                        {colItems.map((c) => (
                          <div
                            key={c.id}
                            onClick={() => setSelectedId(c.id)}
                            className={`p-2.5 rounded-lg border bg-white dark:bg-slate-900 cursor-pointer transition-colors ${
                              selectedId === c.id
                                ? 'border-indigo-500 ring-1 ring-indigo-500/30'
                                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                            }`}
                          >
                            <div className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2">
                              {c.companyName}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5 truncate">{c.contactName}</div>
                            <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-slate-100 dark:border-slate-800">
                              <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                                {c.dealValueM} tr
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleMoveStage(c.id);
                                }}
                                title={isVi ? 'Chuyển sang giai đoạn tiếp theo' : 'Advance stage'}
                                className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-indigo-600 hover:underline"
                              >
                                {isVi ? 'Tiến' : 'Next'}
                                <ChevronRight className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2">
                {filtered.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => setSelectedId(c.id)}
                    className={`flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer ${
                      selectedId === c.id
                        ? 'border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/20'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{c.companyName}</div>
                      <div className="text-[11px] text-slate-500 truncate">
                        MST: {c.taxCode || '—'} · {c.contactName} · {c.phone || '—'}
                      </div>
                    </div>
                    <div className="text-xs font-bold text-emerald-600 shrink-0">{c.dealValueM} tr</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right Detail & 1-Click Actions */}
          <div className="lg:col-span-4 p-4 overflow-y-auto bg-slate-50/50 dark:bg-slate-950/40 space-y-4">
            {selectedContact ? (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                      <Building2 className="w-3.5 h-3.5" />
                      {isVi ? 'Hồ sơ Khách hàng 360°' : 'Customer 360°'}
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-1">
                      {selectedContact.companyName}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      MST: {selectedContact.taxCode || '—'} · {selectedContact.address}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const next = contacts.filter((x) => x.id !== selectedContact.id);
                      updateAndSave(next);
                      setSelectedId(next[0]?.id || null);
                    }}
                    className="p-1.5 text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2 text-xs">
                  <div>
                    <span className="text-slate-500">{isVi ? 'Người liên hệ:' : 'Contact:'}</span>{' '}
                    <strong className="text-slate-900 dark:text-white">{selectedContact.contactName}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">{isVi ? 'Điện thoại:' : 'Phone:'}</span>{' '}
                    <strong className="text-slate-900 dark:text-white">{selectedContact.phone || '—'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">{isVi ? 'Giá trị cơ hội:' : 'Deal Value:'}</span>{' '}
                    <strong className="text-emerald-600">{selectedContact.dealValueM.toLocaleString('vi-VN')} triệu VNĐ</strong>
                  </div>
                  <textarea
                    value={selectedContact.note}
                    onChange={(e) =>
                      updateAndSave(
                        contacts.map((x) => (x.id === selectedContact.id ? { ...x, note: e.target.value } : x))
                      )
                    }
                    rows={3}
                    placeholder={isVi ? 'Ghi chú chăm sóc / điều khoản...' : 'Account notes...'}
                    className="w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 text-slate-800 dark:text-slate-200"
                  />
                </div>

                {/* 1-click doc generation */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleGenerateDocForCustomer(selectedContact, 'quote')}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    {isVi ? 'Tạo Báo giá' : 'Create Quote'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGenerateDocForCustomer(selectedContact, 'contract')}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    {isVi ? 'Tạo Hợp đồng' : 'Create Contract'}
                  </button>
                </div>

                {/* Linked workspace docs */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    {isVi ? `Tài liệu liên quan (${relatedDocs.length})` : `Linked Docs (${relatedDocs.length})`}
                  </div>
                  {relatedDocs.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      {isVi ? 'Chưa có tài liệu trùng tên khách hàng này.' : 'No linked workspace docs yet.'}
                    </p>
                  ) : (
                    relatedDocs.slice(0, 5).map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          onOpenDoc(d.id);
                          onClose();
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-400 text-xs font-medium text-slate-800 dark:text-slate-200 truncate"
                      >
                        {d.title}
                      </button>
                    ))
                  )}
                </div>
              </>
            ) : (
              <div className="py-12 text-center text-xs text-slate-500">
                {isVi ? 'Chọn 1 khách hàng để xem chi tiết & tạo tài liệu 1 chạm.' : 'Select a customer.'}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{statusMsg}</div>
          <button
            type="button"
            onClick={handleExportPipelineSheet}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            {isVi ? 'Xuất Sổ Khách hàng & Pipeline VinaSheet' : 'Export CRM Pipeline VinaSheet'}
          </button>
        </div>
      </div>
    </div>
  );
};
