import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Plus,
  RefreshCw,
  ScanSearch,
  Trash2,
  X,
} from 'lucide-react';
import type { AppLanguage, ExcelPayload, OfficeDocument, WordPayload } from '../types';
import { getActiveBrandKit } from '../utils/brandKitStore';

interface VinaExpiryAlertsModalProps {
  lang: AppLanguage;
  officeDocs: OfficeDocument[];
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
  onCreateExcelDoc: (title: string, payload: ExcelPayload, folder?: string) => void;
  onClose: () => void;
}

type AlertCategory = 'contract' | 'warranty' | 'debt' | 'license';

interface ExpiryAlertItem {
  id: string;
  title: string;
  partner: string;
  category: AlertCategory;
  dueDate: string; // YYYY-MM-DD
  amountText: string;
  sourceDocTitle?: string;
  resolved: boolean;
  createdAt: number;
}

const STORAGE_KEY = 'vinaoffice_expiry_alerts_v1';

const CATEGORY_LABELS: Record<AlertCategory, { vi: string; en: string }> = {
  contract: { vi: 'Hợp đồng', en: 'Contract' },
  warranty: { vi: 'Bảo hành', en: 'Warranty' },
  debt: { vi: 'Công nợ', en: 'Receivable' },
  license: { vi: 'Giấy phép', en: 'License' },
};

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function daysUntil(isoDate: string): number {
  const today = new Date();
  const base = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const target = new Date(`${isoDate}T00:00:00`).getTime();
  if (Number.isNaN(target)) return 999;
  return Math.round((target - base) / 86400_000);
}

function offsetIso(days: number): string {
  return new Date(Date.now() + days * 86400_000).toISOString().slice(0, 10);
}

function loadAlerts(): ExpiryAlertItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as ExpiryAlertItem[];
    }
  } catch {
    // ignore
  }
  return [
    {
      id: 'exp_seed_1',
      title: 'Hợp đồng thuê văn phòng tầng 12',
      partner: 'Công ty BĐS Thành Đạt',
      category: 'contract',
      dueDate: offsetIso(5),
      amountText: '65.000.000 VNĐ',
      resolved: false,
      createdAt: Date.now() - 86400_000,
    },
    {
      id: 'exp_seed_2',
      title: 'Công nợ Đợt 2 — Dự án Chuyển đổi số',
      partner: 'Tập đoàn Minh Long',
      category: 'debt',
      dueDate: offsetIso(-2),
      amountText: '145.000.000 VNĐ',
      resolved: false,
      createdAt: Date.now() - 43200_000,
    },
    {
      id: 'exp_seed_3',
      title: 'Bảo hành hệ thống máy chủ & thiết bị mạng',
      partner: 'Trung tâm Hạ tầng VN',
      category: 'warranty',
      dueDate: offsetIso(19),
      amountText: '24.000.000 VNĐ',
      resolved: false,
      createdAt: Date.now() - 21600_000,
    },
  ];
}

function saveAlerts(items: ExpiryAlertItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}

function scanWorkspaceForDates(docs: OfficeDocument[]): Omit<ExpiryAlertItem, 'id' | 'createdAt' | 'resolved'>[] {
  const found: Omit<ExpiryAlertItem, 'id' | 'createdAt' | 'resolved'>[] = [];
  const dateRe = /\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b|\b(20\d{2})-(\d{2})-(\d{2})\b/g;
  const amountRe = /\b\d{1,3}(?:[.,]\d{3})+(?:\s?(?:VNĐ|VND|đ|triệu|tỷ))?/i;

  for (const doc of docs) {
    let text = doc.title + ' ';
    if (doc.type === 'word') {
      text += stripHtml((doc.payload as WordPayload).html || '');
    } else if (doc.type === 'excel') {
      const ep = doc.payload as ExcelPayload;
      ep.sheets.forEach((s) => {
        text += ' ' + Object.values(s.cells || {}).slice(0, 300).join(' ');
      });
    } else {
      continue;
    }

    const matches = Array.from(text.matchAll(dateRe));
    if (matches.length === 0) continue;

    // Pick first valid date match
    const m = matches[0];
    let iso = '';
    if (m[1] && m[2] && m[3]) {
      const d = Number(m[1]);
      const mo = Number(m[2]);
      if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12) {
        iso = `${m[3]}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      }
    } else if (m[4] && m[5] && m[6]) {
      iso = `${m[4]}-${m[5]}-${m[6]}`;
    }
    if (!iso) continue;

    const lower = text.toLowerCase();
    const category: AlertCategory = /bảo hành|warranty/.test(lower)
      ? 'warranty'
      : /công nợ|thanh toán|hóa đơn|thu nợ/.test(lower)
      ? 'debt'
      : /giấy phép|chứng chỉ|đăng kiểm|domain|tên miền/.test(lower)
      ? 'license'
      : 'contract';

    const amt = text.match(amountRe)?.[0] || '';
    found.push({
      title: doc.title,
      partner: doc.folder || 'Hồ sơ nội bộ',
      category,
      dueDate: iso,
      amountText: amt,
      sourceDocTitle: doc.title,
    });
  }
  return found;
}

export const VinaExpiryAlertsModal: React.FC<VinaExpiryAlertsModalProps> = ({
  lang,
  officeDocs,
  onCreateWordDoc,
  onCreateExcelDoc,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const brandKit = getActiveBrandKit();

  const [items, setItems] = useState<ExpiryAlertItem[]>(() => loadAlerts());
  const [catFilter, setCatFilter] = useState<'all' | AlertCategory>('all');
  const [bucketFilter, setBucketFilter] = useState<'all' | 'overdue' | 'week' | 'month' | 'resolved'>('all');
  const [statusMsg, setStatusMsg] = useState('');

  // Quick add form
  const [newTitle, setNewTitle] = useState('');
  const [newPartner, setNewPartner] = useState('');
  const [newCategory, setNewCategory] = useState<AlertCategory>('contract');
  const [newDueDate, setNewDueDate] = useState(offsetIso(14));
  const [newAmount, setNewAmount] = useState('');

  const updateAndSave = (next: ExpiryAlertItem[]) => {
    setItems(next);
    saveAlerts(next);
  };

  const stats = useMemo(() => {
    let overdue = 0;
    let week = 0;
    let month = 0;
    let safe = 0;
    items.forEach((it) => {
      if (it.resolved) return;
      const d = daysUntil(it.dueDate);
      if (d < 0) overdue++;
      else if (d <= 7) week++;
      else if (d <= 30) month++;
      else safe++;
    });
    return { overdue, week, month, safe };
  }, [items]);

  const filtered = useMemo(() => {
    return items
      .filter((it) => {
        if (catFilter !== 'all' && it.category !== catFilter) return false;
        const d = daysUntil(it.dueDate);
        if (bucketFilter === 'resolved') return it.resolved;
        if (it.resolved && bucketFilter !== 'all') return false;
        if (bucketFilter === 'overdue') return d < 0;
        if (bucketFilter === 'week') return d >= 0 && d <= 7;
        if (bucketFilter === 'month') return d > 7 && d <= 30;
        return true;
      })
      .sort((a, b) => {
        if (a.resolved !== b.resolved) return a.resolved ? 1 : -1;
        return a.dueDate.localeCompare(b.dueDate);
      });
  }, [items, catFilter, bucketFilter]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDueDate) return;
    const created: ExpiryAlertItem = {
      id: `exp_${Date.now()}`,
      title: newTitle.trim(),
      partner: newPartner.trim() || (isVi ? 'Chưa ghi đối tác' : 'Internal'),
      category: newCategory,
      dueDate: newDueDate,
      amountText: newAmount.trim(),
      resolved: false,
      createdAt: Date.now(),
    };
    updateAndSave([created, ...items]);
    setNewTitle('');
    setNewPartner('');
    setNewAmount('');
    setStatusMsg(isVi ? 'Đã thêm lịch nhắc hạn mới.' : 'Added expiry alert.');
  };

  const handleAutoScan = () => {
    const discovered = scanWorkspaceForDates(officeDocs);
    const existingKeys = new Set(items.map((i) => `${i.title}|${i.dueDate}`));
    const fresh = discovered
      .filter((d) => !existingKeys.has(`${d.title}|${d.dueDate}`))
      .map((d, idx) => ({
        ...d,
        id: `scan_${Date.now()}_${idx}`,
        resolved: false,
        createdAt: Date.now() + idx,
      }));
    if (fresh.length === 0) {
      setStatusMsg(
        isVi
          ? `Đã quét ${officeDocs.length} tài liệu — không phát hiện mốc hạn mới trùng lặp.`
          : `Scanned ${officeDocs.length} documents — no new dates found.`
      );
      return;
    }
    updateAndSave([...fresh, ...items]);
    setStatusMsg(
      isVi
        ? `Quét tự động phát hiện và bổ sung ${fresh.length} mốc hạn từ VinaDoc & VinaSheet.`
        : `Auto-scan added ${fresh.length} upcoming deadlines.`
    );
  };

  const handleRenewPlus1Year = (id: string) => {
    updateAndSave(
      items.map((it) => {
        if (it.id !== id) return it;
        const dt = new Date(`${it.dueDate}T00:00:00`);
        dt.setFullYear(dt.getFullYear() + 1);
        return { ...it, dueDate: dt.toISOString().slice(0, 10), resolved: false };
      })
    );
    setStatusMsg(isVi ? 'Đã gia hạn thêm +1 năm.' : 'Renewed for +1 year.');
  };

  const handleExportSheet = () => {
    const cells: Record<string, string> = {
      A1: 'Hạng mục',
      B1: 'Nhóm',
      C1: 'Đối tác',
      D1: 'Ngày đến hạn',
      E1: 'Còn lại (ngày)',
      F1: 'Giá trị',
      G1: 'Trạng thái',
    };
    const styles: ExcelPayload['sheets'][0]['styles'] = {};
    ['A1', 'B1', 'C1', 'D1', 'E1', 'F1', 'G1'].forEach((k) => {
      styles[k] = { bold: true, bg: '#1e293b', color: '#ffffff' };
    });

    items.forEach((it, idx) => {
      const r = idx + 2;
      const d = daysUntil(it.dueDate);
      cells[`A${r}`] = it.title;
      cells[`B${r}`] = CATEGORY_LABELS[it.category].vi;
      cells[`C${r}`] = it.partner;
      cells[`D${r}`] = it.dueDate;
      cells[`E${r}`] = it.resolved ? '0' : String(d);
      cells[`F${r}`] = it.amountText || '-';
      cells[`G${r}`] = it.resolved ? 'Đã xử lý' : d < 0 ? 'Quá hạn' : d <= 7 ? 'Khẩn ≤7 ngày' : 'Đang theo dõi';
      if (!it.resolved && d < 0) {
        styles[`G${r}`] = { bold: true, color: '#be123c', bg: '#ffe4e6' };
      } else if (!it.resolved && d <= 7) {
        styles[`G${r}`] = { bold: true, color: '#b45309', bg: '#fef3c7' };
      }
    });

    onCreateExcelDoc(
      `Bảng Theo dõi Hạn Hợp đồng & Công nợ (${new Date().toLocaleDateString('vi-VN')})`,
      {
        sheets: [{ id: 'sheet_expiry', name: 'Theo dõi Hạn', cells, styles, freezeRow1: true }],
        activeSheetId: 'sheet_expiry',
      },
      'Quản trị Hạn'
    );
    onClose();
  };

  const handleDraftNoticeDoc = (item: ExpiryAlertItem) => {
    const d = daysUntil(item.dueDate);
    const isDebt = item.category === 'debt';
    const heading = isDebt
      ? 'THƯ NHẮC THANH TOÁN CÔNG NỢ'
      : 'THÔNG BÁO GIA HẠN HỢP ĐỒNG / BẢO HÀNH';
    const html = `<div style="font-family:'${escapeHtml(brandKit.fontFamily)}',Arial,sans-serif;line-height:1.7;color:#0f172a;">
  <div style="border-bottom:2px solid ${escapeHtml(brandKit.primaryColor)};padding-bottom:10px;margin-bottom:16px;">
    <div style="font-weight:800;font-size:13px;color:${escapeHtml(brandKit.primaryColor)};">${escapeHtml(brandKit.companyName)}</div>
    <div style="font-size:11px;color:#64748b;">MST: ${escapeHtml(brandKit.taxCode)} · ${escapeHtml(brandKit.address)}</div>
  </div>
  <h2 style="text-align:center;margin:14px 0;">${heading}</h2>
  <p>Kính gửi: <strong>${escapeHtml(item.partner)}</strong></p>
  <p>Chúng tôi trân trọng thông báo về hạng mục <strong>${escapeHtml(item.title)}</strong> (${CATEGORY_LABELS[item.category].vi}) có mốc thời hạn vào ngày <strong>${escapeHtml(item.dueDate)}</strong> (${d < 0 ? `đã quá hạn ${Math.abs(d)} ngày` : `còn ${d} ngày`}).</p>
  ${item.amountText ? `<p>Giá trị liên quan: <strong>${escapeHtml(item.amountText)}</strong>.</p>` : ''}
  <p>Đề nghị Quý đơn vị phối hợp kiểm tra, xác nhận kế hoạch ${isDebt ? 'thanh toán' : 'gia hạn / nghiệm thu'} trong thời gian sớm nhất để đảm bảo tiến độ hợp tác giữa hai bên.</p>
  <p style="margin-top:24px;">Trân trọng cảm ơn!<br/><strong>${escapeHtml(brandKit.representative)}</strong> — ${escapeHtml(brandKit.representativeTitle)}</p>
</div>`;

    onCreateWordDoc(
      `${isDebt ? 'Thư nhắc công nợ' : 'Thông báo gia hạn'} - ${item.partner}`,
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
      'Quản trị Hạn'
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-3 sm:p-5">
      <div className="w-full max-w-5xl max-h-[92vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'Cảnh báo Hạn Hợp đồng · Bảo hành · Công nợ' : 'Contract, Warranty & Receivable Alerts'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {stats.overdue} {isVi ? 'quá hạn' : 'overdue'} · {stats.week} {isVi ? '≤ 7 ngày' : '≤ 7d'} · {stats.month}{' '}
                {isVi ? '≤ 30 ngày' : '≤ 30d'} · {stats.safe} {isVi ? 'an toàn' : 'safe'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAutoScan}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-xs font-semibold hover:bg-blue-100/70"
            >
              <ScanSearch className="w-3.5 h-3.5" />
              {isVi ? `Quét ${officeDocs.length} tài liệu` : `Scan ${officeDocs.length} Docs`}
            </button>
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

        {/* Summary Strip + Add Form */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-3">
          {/* Bucket Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `${isVi ? 'Tất cả' : 'All'} (${items.length})` },
                  { id: 'overdue', label: `${isVi ? 'Quá hạn' : 'Overdue'} (${stats.overdue})` },
                  { id: 'week', label: `≤ 7 ${isVi ? 'ngày' : 'days'} (${stats.week})` },
                  { id: 'month', label: `≤ 30 ${isVi ? 'ngày' : 'days'} (${stats.month})` },
                  { id: 'resolved', label: isVi ? 'Đã xử lý' : 'Resolved' },
                ] as const
              ).map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBucketFilter(b.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                    bucketFilter === b.id
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>

            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value as 'all' | AlertCategory)}
              className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-slate-700 dark:text-slate-200"
            >
              <option value="all">{isVi ? 'Mọi nhóm hạn' : 'All categories'}</option>
              {(Object.keys(CATEGORY_LABELS) as AlertCategory[]).map((k) => (
                <option key={k} value={k}>
                  {isVi ? CATEGORY_LABELS[k].vi : CATEGORY_LABELS[k].en}
                </option>
              ))}
            </select>
          </div>

          {/* Inline Add Row */}
          <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={isVi ? 'Tên hợp đồng / công nợ / bảo hành...' : 'Contract or receivable title...'}
              className="sm:col-span-4 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-slate-900 dark:text-white"
            />
            <input
              type="text"
              value={newPartner}
              onChange={(e) => setNewPartner(e.target.value)}
              placeholder={isVi ? 'Đối tác / NCC' : 'Partner'}
              className="sm:col-span-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-slate-900 dark:text-white"
            />
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as AlertCategory)}
              className="sm:col-span-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-2 text-slate-800 dark:text-slate-200"
            >
              {(Object.keys(CATEGORY_LABELS) as AlertCategory[]).map((k) => (
                <option key={k} value={k}>
                  {isVi ? CATEGORY_LABELS[k].vi : CATEGORY_LABELS[k].en}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={newDueDate}
              onChange={(e) => setNewDueDate(e.target.value)}
              className="sm:col-span-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-2 text-slate-800 dark:text-slate-200"
            />
            <div className="sm:col-span-2 flex gap-1.5">
              <input
                type="text"
                value={newAmount}
                onChange={(e) => setNewAmount(e.target.value)}
                placeholder={isVi ? 'Giá trị' : 'Amount'}
                className="w-full min-w-0 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-2 text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shrink-0"
                title={isVi ? 'Thêm mốc hạn' : 'Add'}
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {filtered.length === 0 ? (
            <div className="py-14 text-center text-sm text-slate-500">
              {isVi ? 'Chưa có hạng mục nào trong nhóm lọc này.' : 'No items in this filter.'}
            </div>
          ) : (
            filtered.map((item) => {
              const d = daysUntil(item.dueDate);
              const urgencyColor = item.resolved
                ? 'text-slate-400'
                : d < 0
                ? 'text-rose-600 dark:text-rose-400 font-bold'
                : d <= 7
                ? 'text-amber-600 dark:text-amber-400 font-bold'
                : 'text-emerald-600 dark:text-emerald-400 font-semibold';

              const countdownLabel = item.resolved
                ? isVi
                  ? 'Đã hoàn tất'
                  : 'Resolved'
                : d < 0
                ? isVi
                  ? `Quá hạn ${Math.abs(d)} ngày`
                  : `${Math.abs(d)}d overdue`
                : d === 0
                ? isVi
                  ? 'Đến hạn hôm nay'
                  : 'Due today'
                : isVi
                ? `Còn ${d} ngày`
                : `In ${d} days`;

              return (
                <div
                  key={item.id}
                  className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 p-3 rounded-xl border transition-colors ${
                    item.resolved
                      ? 'border-slate-200 dark:border-slate-800 opacity-65'
                      : d < 0
                      ? 'border-rose-200 dark:border-rose-900/60 bg-rose-50/30 dark:bg-rose-950/15'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/50'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {!item.resolved && d < 0 && <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />}
                      <span className={`text-sm font-semibold truncate ${item.resolved ? 'line-through text-slate-500' : 'text-slate-900 dark:text-white'}`}>
                        {item.title}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {isVi ? CATEGORY_LABELS[item.category].vi : CATEGORY_LABELS[item.category].en} · {item.partner} ·{' '}
                      {item.dueDate}
                      {item.amountText ? ` · ${item.amountText}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`text-xs whitespace-nowrap ${urgencyColor}`}>{countdownLabel}</span>
                    <button
                      type="button"
                      onClick={() => handleDraftNoticeDoc(item)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <FileText className="w-3 h-3 inline mr-1 text-blue-600" />
                      {isVi ? 'Soạn thư nhắc' : 'Notice'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRenewPlus1Year(item.id)}
                      title={isVi ? 'Gia hạn +1 năm' : 'Renew +1y'}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateAndSave(items.map((x) => (x.id === item.id ? { ...x, resolved: !x.resolved } : x)))
                      }
                      title={isVi ? 'Đánh dấu đã xử lý' : 'Toggle resolved'}
                      className={`p-1.5 rounded-lg border ${
                        item.resolved
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600'
                          : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-emerald-600'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateAndSave(items.filter((x) => x.id !== item.id))}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{statusMsg}</div>
          <button
            type="button"
            onClick={handleExportSheet}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            {isVi ? 'Xuất Bảng Theo dõi VinaSheet' : 'Export Tracker VinaSheet'}
          </button>
        </div>
      </div>
    </div>
  );
};
