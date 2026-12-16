import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpenCheck,
  Check,
  Copy,
  Eraser,
  FileSpreadsheet,
  FileText,
  Hash,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { AppLanguage, CellStyle, ExcelPayload } from '../types';

function escapeHtml(s: string): string {
  return (s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildExcelPayloadFromMatrix(sheetName: string, rows: string[][]): ExcelPayload {
  const cells: Record<string, string> = {};
  const styles: Record<string, CellStyle> = {};
  const colLetter = (idx: number) => {
    let n = idx;
    let out = '';
    while (n >= 0) {
      out = String.fromCharCode(65 + (n % 26)) + out;
      n = Math.floor(n / 26) - 1;
    }
    return out;
  };
  rows.forEach((row, rIdx) => {
    row.forEach((val, cIdx) => {
      const ref = `${colLetter(cIdx)}${rIdx + 1}`;
      cells[ref] = val;
      styles[ref] = {
        bold: rIdx === 0,
        bg: rIdx === 0 ? '#e2e8f0' : undefined,
        align: rIdx === 0 ? 'center' : 'left',
      };
    });
  });
  return {
    activeSheetId: 'sheet_1',
    sheets: [
      {
        id: 'sheet_1',
        name: sheetName.slice(0, 28) || 'Sheet1',
        colCount: Math.max(10, (rows[0]?.length || 6) + 2),
        cells,
        styles,
        colWidths: { A: 70, B: 170, C: 110, D: 110, E: 280, F: 170, G: 150 },
        rowHeights: {},
        freezeRow1: true,
      },
    ],
  };
}

// ============================================================================
// 1. AUTO DISPATCH NUMBERING & INCOMING/OUTGOING LEDGER (0đ ON-DEVICE)
// ============================================================================
export type DispatchDocKind = 'CV' | 'QĐ' | 'TB' | 'TTr' | 'HĐ' | 'BB';

export interface DispatchEntry {
  id: string;
  direction: 'outgoing' | 'incoming';
  kind: DispatchDocKind;
  seq: number;
  code: string;
  date: string;
  summary: string;
  recipientOrSender: string;
  signer: string;
  createdAt: number;
}

const DISPATCH_STORAGE_KEY = 'vinaoffice_dispatch_ledger_v1';
const DISPATCH_ORG_KEY = 'vinaoffice_dispatch_org_v1';

const KIND_LABELS: Record<DispatchDocKind, { vi: string; en: string }> = {
  CV: { vi: 'Công văn (CV)', en: 'Official Letter (CV)' },
  QĐ: { vi: 'Quyết định (QĐ)', en: 'Decision (QĐ)' },
  TB: { vi: 'Thông báo (TB)', en: 'Notice (TB)' },
  TTr: { vi: 'Tờ trình (TTr)', en: 'Proposal (TTr)' },
  HĐ: { vi: 'Hợp đồng (HĐ)', en: 'Contract (HĐ)' },
  BB: { vi: 'Biên bản (BB)', en: 'Minutes (BB)' },
};

function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDateVi(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export const DispatchNumberLedgerModal: React.FC<{
  lang: AppLanguage;
  initialSummary?: string;
  onClose: () => void;
  onInsertHtml?: (html: string) => void;
  onExportToVinaSheet?: (sheetTitle: string, payload: ExcelPayload) => void;
}> = ({ lang, initialSummary = '', onClose, onInsertHtml, onExportToVinaSheet }) => {
  const isVi = lang === 'vi';
  const currentYear = new Date().getFullYear();

  const [orgCode, setOrgCode] = useState<string>(() => {
    try {
      return localStorage.getItem(DISPATCH_ORG_KEY) || 'VN';
    } catch {
      return 'VN';
    }
  });
  const [entries, setEntries] = useState<DispatchEntry[]>(() => {
    try {
      const raw = localStorage.getItem(DISPATCH_STORAGE_KEY);
      if (raw) return JSON.parse(raw) as DispatchEntry[];
    } catch {
      // ignore
    }
    return [
      {
        id: 'seed_1',
        direction: 'outgoing',
        kind: 'QĐ',
        seq: 1,
        code: `01/${currentYear}/QĐ-VN`,
        date: todayIso(),
        summary: 'Quyết định ban hành Quy chế quản trị văn bản nội bộ năm ' + currentYear,
        recipientOrSender: 'Toàn thể các Phòng/Ban',
        signer: 'Giám đốc Điều hành',
        createdAt: Date.now() - 86400000,
      },
      {
        id: 'seed_2',
        direction: 'outgoing',
        kind: 'TB',
        seq: 1,
        code: `01/${currentYear}/TB-VN`,
        date: todayIso(),
        summary: 'Thông báo lịch chốt công và thanh toán lương tháng hiện tại',
        recipientOrSender: 'Phòng HCNS & Kế toán',
        signer: 'Trưởng phòng HCNS',
        createdAt: Date.now() - 3600000,
      },
    ];
  });

  const [direction, setDirection] = useState<'outgoing' | 'incoming'>('outgoing');
  const [kind, setKind] = useState<DispatchDocKind>('CV');
  const [date, setDate] = useState<string>(todayIso());
  const [summary, setSummary] = useState<string>(initialSummary);
  const [recipientOrSender, setRecipientOrSender] = useState<string>('');
  const [signer, setSigner] = useState<string>('Giám đốc');
  const [search, setSearch] = useState<string>('');
  const [dirFilter, setDirFilter] = useState<'all' | 'outgoing' | 'incoming'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string>('');

  useEffect(() => {
    try {
      localStorage.setItem(DISPATCH_STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // ignore
    }
  }, [entries]);

  useEffect(() => {
    try {
      localStorage.setItem(DISPATCH_ORG_KEY, orgCode);
    } catch {
      // ignore
    }
  }, [orgCode]);

  const yearNum = useMemo(() => {
    const y = Number(date.slice(0, 4));
    return Number.isFinite(y) && y > 2000 ? y : currentYear;
  }, [date, currentYear]);

  const nextSeq = useMemo(() => {
    const matching = entries.filter(
      (e) => e.direction === direction && e.kind === kind && e.date.startsWith(String(yearNum))
    );
    const maxSeq = matching.reduce((acc, item) => Math.max(acc, item.seq), 0);
    return maxSeq + 1;
  }, [entries, direction, kind, yearNum]);

  const previewCode = useMemo(() => {
    const padded = String(nextSeq).padStart(2, '0');
    const cleanOrg = (orgCode.trim() || 'VN').toUpperCase().replace(/\s+/g, '');
    if (direction === 'incoming') {
      return `ĐẾN-${padded}/${yearNum}/${kind}`;
    }
    return `${padded}/${yearNum}/${kind}-${cleanOrg}`;
  }, [nextSeq, yearNum, kind, orgCode, direction]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (dirFilter !== 'all' && e.direction !== dirFilter) return false;
      if (!q) return true;
      return (
        e.code.toLowerCase().includes(q) ||
        e.summary.toLowerCase().includes(q) ||
        e.recipientOrSender.toLowerCase().includes(q) ||
        e.signer.toLowerCase().includes(q)
      );
    });
  }, [entries, dirFilter, search]);

  const handleIssueNumber = () => {
    const cleanSummary = summary.trim() || `${KIND_LABELS[kind].vi} ngày ${formatDateVi(date)}`;
    const newEntry: DispatchEntry = {
      id: `disp_${Date.now()}`,
      direction,
      kind,
      seq: nextSeq,
      code: previewCode,
      date,
      summary: cleanSummary,
      recipientOrSender: recipientOrSender.trim() || (direction === 'outgoing' ? 'Các đơn vị liên quan' : 'Cơ quan / Đối tác ngoài'),
      signer: signer.trim() || 'Giám đốc',
      createdAt: Date.now(),
    };
    setEntries((prev) => [newEntry, ...prev]);
    setSummary('');
    setNotice(isVi ? `Đã cấp số hiệu ${newEntry.code} và ghi vào Sổ Công văn!` : `Issued ${newEntry.code} & logged!`);
    window.setTimeout(() => setNotice(''), 3000);
  };

  const handleCopyCode = async (id: string, code: string) => {
    try {
      await navigator.clipboard.writeText(`Số: ${code}`);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  const handleInsertIntoDoc = (entry: DispatchEntry) => {
    if (!onInsertHtml) return;
    const html = `<p style="font-size:13pt;"><strong>Số: ${escapeHtml(entry.code)}</strong> <em>(Ngày ban hành: ${escapeHtml(formatDateVi(entry.date))})</em></p>`;
    onInsertHtml(html);
    onClose();
  };

  const handleExportSheet = () => {
    if (!onExportToVinaSheet) return;
    const rows: string[][] = [
      ['STT', 'Số hiệu văn bản', 'Chiều', 'Loại', 'Ngày văn bản', 'Trích yếu nội dung', 'Nơi nhận / Nơi gửi', 'Người ký'],
      ...entries.map((e, i) => [
        String(i + 1),
        e.code,
        e.direction === 'outgoing' ? 'Văn bản Đi' : 'Văn bản Đến',
        e.kind,
        formatDateVi(e.date),
        e.summary,
        e.recipientOrSender,
        e.signer,
      ]),
    ];
    onExportToVinaSheet(
      `Sổ Đăng ký Công văn Đi-Đến ${currentYear}`,
      buildExcelPayloadFromMatrix(`SoCongVan_${currentYear}`, rows)
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[90vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <BookOpenCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'Sổ Công văn Đi/Đến & Cấp số Hiệu Tự động (0đ)' : 'Auto Dispatch Numbering & Document Ledger (0đ)'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi
                  ? 'Tự cấp số hiệu chuẩn NĐ 30 không bao giờ trùng · Lưu cục bộ tại máy · Xuất VinaSheet 1 chạm'
                  : 'Zero-duplicate Decree 30 document numbering · Local browser ledger · 1-click VinaSheet export'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Quick Issue Card */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDirection('outgoing')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    direction === 'outgoing'
                      ? 'bg-blue-600 text-white'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {isVi ? 'Văn bản Đi' : 'Outgoing'}
                </button>
                <button
                  type="button"
                  onClick={() => setDirection('incoming')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    direction === 'incoming'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {isVi ? 'Văn bản Đến' : 'Incoming'}
                </button>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-500">{isVi ? 'Số hiệu tiếp theo:' : 'Next Code:'}</span>
                <span className="px-2.5 py-1 rounded-lg bg-blue-600/10 text-blue-700 dark:text-blue-300 font-mono font-bold">
                  Số: {previewCode}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isVi ? 'Loại văn bản' : 'Doc Kind'}
                </label>
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value as DispatchDocKind)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                >
                  {(Object.keys(KIND_LABELS) as DispatchDocKind[]).map((k) => (
                    <option key={k} value={k}>
                      {isVi ? KIND_LABELS[k].vi : KIND_LABELS[k].en}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isVi ? 'Ký hiệu Cơ quan/Phòng' : 'Org / Dept Code'}
                </label>
                <input
                  value={orgCode}
                  onChange={(e) => setOrgCode(e.target.value)}
                  placeholder="VD: VN, HCNS, KT"
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isVi ? 'Ngày ban hành / đến' : 'Date'}
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isVi ? 'Người ký / Phụ trách' : 'Signer'}
                </label>
                <input
                  value={signer}
                  onChange={(e) => setSigner(e.target.value)}
                  placeholder="Giám đốc / Trưởng phòng"
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-7">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isVi ? 'Trích yếu nội dung văn bản' : 'Document Subject / Summary'}
                </label>
                <input
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder={isVi ? 'VD: V/v đề nghị phê duyệt kế hoạch mua sắm thiết bị Quý 2...' : 'Subject summary...'}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </div>
              <div className="sm:col-span-5">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {direction === 'outgoing' ? (isVi ? 'Nơi nhận' : 'Recipient') : isVi ? 'Cơ quan gửi đến' : 'Sender'}
                </label>
                <input
                  value={recipientOrSender}
                  onChange={(e) => setRecipientOrSender(e.target.value)}
                  placeholder={isVi ? 'VD: Ban Giám đốc, Công ty ABC...' : 'Department or Partner'}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{notice}</div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleIssueNumber}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isVi ? `Cấp số ${previewCode} & Lưu sổ` : `Issue ${previewCode}`}</span>
                </button>
                {onExportToVinaSheet && (
                  <button
                    type="button"
                    onClick={handleExportSheet}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 text-xs font-semibold"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>{isVi ? 'Xuất Sổ sang VinaSheet' : 'Export to VinaSheet'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Search & Ledger Table */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={isVi ? 'Tìm theo số hiệu, trích yếu, nơi nhận...' : 'Search ledger...'}
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </div>
              <div className="flex items-center gap-1 text-xs">
                {(['all', 'outgoing', 'incoming'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setDirFilter(f)}
                    className={`px-2.5 py-1.5 rounded-lg font-medium ${
                      dirFilter === f
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                        : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {f === 'all'
                      ? isVi
                        ? `Tất cả (${entries.length})`
                        : `All (${entries.length})`
                      : f === 'outgoing'
                      ? isVi
                        ? 'Đi'
                        : 'Out'
                      : isVi
                      ? 'Đến'
                      : 'In'}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-2.5 px-3 font-semibold">{isVi ? 'Số hiệu' : 'Code'}</th>
                    <th className="py-2.5 px-3 font-semibold">{isVi ? 'Ngày' : 'Date'}</th>
                    <th className="py-2.5 px-3 font-semibold">{isVi ? 'Trích yếu nội dung' : 'Subject'}</th>
                    <th className="py-2.5 px-3 font-semibold">{isVi ? 'Nơi nhận / Gửi' : 'Party'}</th>
                    <th className="py-2.5 px-3 font-semibold text-right">{isVi ? 'Thao tác' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredEntries.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-mono font-bold text-slate-900 dark:text-white">{item.code}</div>
                        <div className="text-[10px] text-slate-500">
                          {item.direction === 'outgoing' ? (isVi ? 'Văn bản Đi' : 'Outgoing') : isVi ? 'Văn bản Đến' : 'Incoming'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap tabular-nums text-slate-600 dark:text-slate-300">
                        {formatDateVi(item.date)}
                      </td>
                      <td className="py-2.5 px-3 text-slate-800 dark:text-slate-200 max-w-xs">
                        <div className="font-medium leading-snug">{item.summary}</div>
                        <div className="text-[10px] text-slate-500">{isVi ? 'Ký:' : 'By:'} {item.signer}</div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{item.recipientOrSender}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleCopyCode(item.id, item.code)}
                            className="p-1.5 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                            title={isVi ? 'Sao chép số hiệu' : 'Copy code'}
                          >
                            {copiedId === item.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                          {onInsertHtml && (
                            <button
                              type="button"
                              onClick={() => handleInsertIntoDoc(item)}
                              className="px-2 py-1 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100 text-[11px] font-semibold"
                            >
                              {isVi ? 'Chèn' : 'Insert'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setEntries((prev) => prev.filter((e) => e.id !== item.id))}
                            className="p-1.5 rounded-md hover:bg-rose-100 dark:hover:bg-rose-950/60 text-slate-400 hover:text-rose-600"
                            title={isVi ? 'Xóa khỏi sổ' : 'Delete'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredEntries.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        {isVi ? 'Chưa có văn bản phù hợp trong sổ.' : 'No matching dispatch records.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. SMART PASTE & TEXT CLEANER FOR PDF / ZALO / WEB (0đ ON-DEVICE)
// ============================================================================
function stripVietnameseDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

function toSentenceCase(text: string): string {
  return text
    .toLowerCase()
    .replace(/(^\s*|[.!?]\s+|\n\s*)([a-zàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ])/g, (_, p1, p2) => p1 + p2.toUpperCase());
}

function toTitleCase(text: string): string {
  return text
    .toLowerCase()
    .replace(/(^|\s)([a-zàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ])/g, (_, p1, p2) => p1 + p2.toUpperCase());
}

export const SmartPasteTextCleanerModal: React.FC<{
  lang: AppLanguage;
  initialText?: string;
  onClose: () => void;
  onInsertHtml?: (html: string) => void;
  onReplaceDocumentHtml?: (html: string) => void;
}> = ({ lang, initialText = '', onClose, onInsertHtml, onReplaceDocumentHtml }) => {
  const isVi = lang === 'vi';
  const [rawText, setRawText] = useState<string>(
    initialText.trim() ||
      `CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM\n\nKính gửi :   Ban Giám đốc Công ty  ,\nChúng tôi xin gửi báo cáo tiến độ\ntriển khai dự án Quý 2/2026 bị gãy dòng\nkhi sao chép từ tệp PDF hoặc tin nhắn Zalo .\n\n\n   - Hạng mục 1 : Hoàn thành khảo sát   \n   - Hạng mục 2 : Ký nghiệm thu đợt 1`
  );
  const [fixPdfLineBreaks, setFixPdfLineBreaks] = useState(true);
  const [normalizeSpacesPunct, setNormalizeSpacesPunct] = useState(true);
  const [removeExtraBlankLines, setRemoveExtraBlankLines] = useState(true);
  const [autoNumberLines, setAutoNumberLines] = useState(false);
  const [stripAccents, setStripAccents] = useState(false);
  const [caseMode, setCaseMode] = useState<'keep' | 'sentence' | 'title' | 'upper' | 'lower'>('keep');
  const [copied, setCopied] = useState(false);

  const cleanedText = useMemo(() => {
    let out = rawText.replace(/\r\n/g, '\n').replace(/\u00A0/g, ' ').replace(/\t+/g, ' ');
    if (fixPdfLineBreaks) {
      // Preserve paragraph breaks (2+ newlines) and bullet lines; join single soft wraps
      const blocks = out.split(/\n{2,}/);
      out = blocks
        .map((blk) => {
          const lines = blk.split('\n').map((l) => l.trim()).filter(Boolean);
          const merged: string[] = [];
          lines.forEach((line) => {
            const isListOrHeading = /^([-•*+]|\d+[.)]|Điều\s+\d+|Chương\s+)/i.test(line);
            if (merged.length === 0 || isListOrHeading) {
              merged.push(line);
            } else {
              const prev = merged[merged.length - 1];
              if (/[.!?:;]$/.test(prev) && prev.length < 70) {
                merged.push(line);
              } else {
                merged[merged.length - 1] = `${prev} ${line}`;
              }
            }
          });
          return merged.join('\n');
        })
        .join('\n\n');
    }
    if (normalizeSpacesPunct) {
      out = out
        .replace(/[ ]{2,}/g, ' ')
        .replace(/\s+([,.;:!?])/g, '$1')
        .replace(/([,.;:!?])([^\s\d"\')\]])/g, '$1 $2')
        .replace(/ +\n/g, '\n')
        .replace(/\n +/g, '\n')
        .trim();
    }
    if (removeExtraBlankLines) {
      out = out.replace(/\n{3,}/g, '\n\n');
    }
    if (caseMode === 'sentence') out = toSentenceCase(out);
    else if (caseMode === 'title') out = toTitleCase(out);
    else if (caseMode === 'upper') out = out.toUpperCase();
    else if (caseMode === 'lower') out = out.toLowerCase();

    if (stripAccents) {
      out = stripVietnameseDiacritics(out);
    }
    if (autoNumberLines) {
      let idx = 0;
      out = out
        .split('\n')
        .map((line) => {
          const t = line.trim();
          if (!t) return '';
          idx += 1;
          return `${idx}. ${t.replace(/^([-•*+]|\d+[.)])\s*/, '')}`;
        })
        .join('\n');
    }
    return out;
  }, [rawText, fixPdfLineBreaks, normalizeSpacesPunct, removeExtraBlankLines, caseMode, stripAccents, autoNumberLines]);

  const toCleanHtml = () => {
    const paragraphs = cleanedText
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    return paragraphs
      .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br/>')}</p>`)
      .join('');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(cleanedText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5">
      <div className="w-full max-w-5xl max-h-[90vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Eraser className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'Làm sạch Văn bản Dán từ PDF / Zalo / Web (0đ)' : 'Smart Paste & Text Cleaner for PDF / Chat / Web (0đ)'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi
                  ? 'Nối dòng gãy PDF · Chuẩn hóa dấu câu tiếng Việt · Đổi chữ HOA/thường · Bỏ dấu nhanh tại máy'
                  : 'Fix broken PDF line breaks · Normalize punctuation · Convert case · Strip Vietnamese accents locally'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Controls Bar */}
          <div className="flex flex-wrap items-center gap-2 bg-slate-50 dark:bg-slate-950/60 p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
            {[
              { label: isVi ? 'Nối dòng gãy PDF' : 'Join PDF Linebreaks', val: fixPdfLineBreaks, set: setFixPdfLineBreaks },
              { label: isVi ? 'Chuẩn dấu câu & khoảng trắng' : 'Fix Spaces & Punctuation', val: normalizeSpacesPunct, set: setNormalizeSpacesPunct },
              { label: isVi ? 'Xóa dòng trống thừa' : 'Trim Blank Lines', val: removeExtraBlankLines, set: setRemoveExtraBlankLines },
              { label: isVi ? 'Đánh số 1, 2, 3...' : 'Auto Numbering', val: autoNumberLines, set: setAutoNumberLines },
              { label: isVi ? 'Bỏ dấu tiếng Việt' : 'Strip VN Accents', val: stripAccents, set: setStripAccents },
            ].map((opt) => (
              <label
                key={opt.label}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border cursor-pointer select-none font-medium transition-colors ${
                  opt.val
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                }`}
              >
                <input
                  type="checkbox"
                  checked={opt.val}
                  onChange={(e) => opt.set(e.target.checked)}
                  className="accent-blue-600"
                />
                <span>{opt.label}</span>
              </label>
            ))}

            <div className="flex items-center gap-1.5 ml-auto">
              <span className="text-[11px] font-semibold text-slate-500">{isVi ? 'Kiểu chữ:' : 'Case:'}</span>
              <select
                value={caseMode}
                onChange={(e) => setCaseMode(e.target.value as typeof caseMode)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
              >
                <option value="keep">{isVi ? 'Giữ nguyên' : 'Keep original'}</option>
                <option value="sentence">{isVi ? 'Viết hoa đầu câu' : 'Sentence case'}</option>
                <option value="title">{isVi ? 'Viết Hoa Mỗi Từ' : 'Title Case'}</option>
                <option value="upper">{isVi ? 'VIẾT HOA TOÀN BỘ' : 'UPPERCASE'}</option>
                <option value="lower">{isVi ? 'viết thường toàn bộ' : 'lowercase'}</option>
              </select>
            </div>
          </div>

          {/* Side-by-side Input & Cleaned Output */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {isVi ? 'Văn bản gốc (dán từ PDF / Zalo / Web)' : 'Raw Input Text'}
                </span>
                <span className="font-mono text-[11px] text-slate-400">
                  {rawText.length} {isVi ? 'ký tự' : 'chars'} · {rawText.split('\n').length} {isVi ? 'dòng' : 'lines'}
                </span>
              </div>
              <textarea
                rows={13}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs leading-relaxed font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Kết quả đã làm sạch chuẩn tiếng Việt' : 'Cleaned Output'}</span>
                </span>
                <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                  {cleanedText.length} {isVi ? 'ký tự' : 'chars'} · {cleanedText.split('\n').length} {isVi ? 'dòng' : 'lines'}
                </span>
              </div>
              <textarea
                rows={13}
                readOnly
                value={cleanedText}
                className="w-full p-3 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/30 dark:bg-emerald-950/20 text-xs leading-relaxed focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <Hash className="w-3.5 h-3.5" />
            <span>{isVi ? 'Xử lý 100% cục bộ 0đ ngay tại trình duyệt.' : '100% local 0đ processing.'}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 text-xs font-semibold"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? (isVi ? 'Đã chép' : 'Copied') : isVi ? 'Sao chép kết quả' : 'Copy Result'}</span>
            </button>
            {onInsertHtml && (
              <button
                type="button"
                onClick={() => {
                  onInsertHtml(toCleanHtml());
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{isVi ? 'Chèn vào con trỏ VinaDoc' : 'Insert into VinaDoc'}</span>
              </button>
            )}
            {onReplaceDocumentHtml && (
              <button
                type="button"
                onClick={() => {
                  onReplaceDocumentHtml(toCleanHtml());
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 text-xs font-semibold"
              >
                <span>{isVi ? 'Thay toàn bộ nội dung VinaDoc' : 'Replace Doc Body'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
