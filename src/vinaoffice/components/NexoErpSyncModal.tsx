import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  BookOpen,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  FileSignature,
  FileSpreadsheet,
  FileText,
  FolderSync,
  Layers,
  Loader2,
  Package,
  Presentation,
  RefreshCw,
  ShoppingCart,
  Users,
  X,
} from 'lucide-react';
import { memberAuthFetch } from '../../utils/memberAuth';
import type {
  DocType,
  ExcelPayload,
  OfficeDocument,
  PptPayload,
  WordPayload,
} from '../types';

export interface NexoErpContextBridge {
  userId?: string;
  userName: string;
  userEmail?: string;
  isManager?: boolean;
  lang?: 'vi' | 'en';
  orders?: Array<{
    id?: string;
    orderNumber?: string;
    customerName?: string;
    customerPhone?: string;
    totalAmount?: number;
    status?: string;
    paymentStatus?: string;
    createdAt?: unknown;
  }>;
  leads?: Array<{
    id?: string;
    name?: string;
    phone?: string;
    channel?: string;
    status?: string;
    dealValue?: number;
    company?: string;
  }>;
  products?: Array<{
    id?: string;
    sku?: string;
    name?: string;
    category?: string;
    price?: number;
    costPrice?: number;
    stock?: number;
    unit?: string;
  }>;
  tasks?: Array<{
    id?: string;
    title?: string;
    status?: string;
    priority?: string;
    dueDate?: string;
  }>;
  onNavigateErpSubModule?: (subModule: string) => void;
  onNavigateMainTab?: (tab: string) => void;
}

export interface VinaErpSyncLogEntry {
  id: string;
  direction: 'pull_from_erp' | 'push_to_erp';
  target: string;
  docId?: string;
  docTitle: string;
  summary: string;
  actor: string;
  timestamp: string;
}

interface ErpDocRecord {
  id: string;
  title?: string;
  name?: string;
  folder?: string;
  content?: string;
  summary?: string;
  updatedAt?: string;
}

interface ErpSpreadsheetRecord {
  id: string;
  name?: string;
  title?: string;
  columns?: string[];
  headers?: string[];
  rows?: Array<Array<string | number>>;
  updatedAt?: string;
}

interface ErpJournalLineRecord {
  accountCode?: string;
  accountName?: string;
  debitVnd?: number;
  creditVnd?: number;
}

interface ErpJournalRecord {
  id?: string;
  code?: string;
  date?: string;
  reference?: string;
  source?: string;
  memo?: string;
  description?: string;
  totalVnd?: number;
  totalDebit?: number;
  totalCredit?: number;
  lines?: ErpJournalLineRecord[];
  status?: string;
}

interface ErpHrProfileRecord {
  id?: string;
  employeeCode?: string;
  fullName?: string;
  departmentName?: string;
  jobTitle?: string;
  workEmail?: string;
  workPhone?: string;
  baseSalaryVnd?: number;
  employmentStatus?: string;
}

interface NexoErpSyncModalProps {
  open: boolean;
  onClose: () => void;
  lang: 'vi' | 'en';
  erpContext: NexoErpContextBridge;
  allDocs: OfficeDocument[];
  activeDoc: OfficeDocument | null;
  onCreateOfficeDoc: (
    type: DocType,
    title: string,
    payload: WordPayload | ExcelPayload | PptPayload,
    folder?: string
  ) => Promise<void>;
}

function escapeHtmlText(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripHtmlToPlain(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<\/(p|div|h1|h2|h3|h4|li|tr)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function colLetter(idx: number): string {
  let n = idx;
  let s = '';
  while (n >= 0) {
    s = String.fromCharCode((n % 26) + 65) + s;
    n = Math.floor(n / 26) - 1;
  }
  return s;
}

function buildExcelSheetFromTable(
  sheetName: string,
  headers: string[],
  rows: Array<Array<string | number>>,
  formulaRow?: Record<number, string>
): ExcelPayload {
  const cells: Record<string, string> = {};
  const styles: ExcelPayload['sheets'][number]['styles'] = {};

  headers.forEach((h, cIdx) => {
    const ref = `${colLetter(cIdx)}1`;
    cells[ref] = h;
    styles[ref] = { bold: true, bg: '#eef2ff', color: '#1e1b4b', align: 'center' };
  });

  rows.forEach((row, rIdx) => {
    const rowNum = rIdx + 2;
    row.forEach((val, cIdx) => {
      const ref = `${colLetter(cIdx)}${rowNum}`;
      cells[ref] = val === null || val === undefined ? '' : String(val);
      if (typeof val === 'number') {
        styles[ref] = { align: 'right' };
      }
    });
  });

  if (formulaRow) {
    const totalRowNum = rows.length + 2;
    Object.entries(formulaRow).forEach(([cStr, expr]) => {
      const cIdx = Number(cStr);
      const ref = `${colLetter(cIdx)}${totalRowNum}`;
      cells[ref] = expr;
      styles[ref] = {
        bold: true,
        bg: '#ecfdf5',
        color: '#065f46',
        align: cIdx === 0 ? 'left' : 'right',
      };
    });
  }

  return {
    activeSheetId: 'erp_sheet_1',
    sheets: [
      {
        id: 'erp_sheet_1',
        name: sheetName.slice(0, 28),
        colCount: Math.max(10, headers.length + 2),
        cells,
        styles,
      },
    ],
  };
}

function extractExcelRowsForErp(doc: OfficeDocument): {
  headers: string[];
  rows: Array<Array<string | number>>;
} {
  const payload = doc.payload as ExcelPayload;
  const sheet =
    payload?.sheets?.find((s) => s.id === payload.activeSheetId) || payload?.sheets?.[0];
  if (!sheet?.cells) {
    return { headers: ['Cột A', 'Cột B'], rows: [] };
  }
  let maxRow = 1;
  let maxCol = 1;
  const parsedCells: Array<{ r: number; c: number; v: string }> = [];
  for (const [ref, val] of Object.entries(sheet.cells)) {
    const m = /^([A-Z]+)(\d+)$/.exec(ref);
    if (!m || !String(val).trim()) continue;
    let c = 0;
    for (let i = 0; i < m[1].length; i++) {
      c = c * 26 + (m[1].charCodeAt(i) - 64);
    }
    const r = Number(m[2]);
    if (r > maxRow) maxRow = r;
    if (c > maxCol) maxCol = c;
    parsedCells.push({ r, c, v: String(val) });
  }
  maxCol = Math.min(maxCol, 14);
  maxRow = Math.min(maxRow, 120);
  const grid: string[][] = Array.from({ length: maxRow }, () =>
    Array.from({ length: maxCol }, () => '')
  );
  parsedCells.forEach(({ r, c, v }) => {
    if (r <= maxRow && c <= maxCol) {
      grid[r - 1][c - 1] = v;
    }
  });
  const headers = (grid[0] || []).map((h, i) => h.trim() || `Cột ${colLetter(i)}`);
  const rows = grid.slice(1).filter((r) => r.some((cell) => cell.trim() !== ''));
  return { headers, rows };
}

function extractDocSummaryText(doc: OfficeDocument): string {
  if (doc.type === 'word') {
    const wp = doc.payload as WordPayload;
    return stripHtmlToPlain(wp?.html || '');
  }
  if (doc.type === 'excel') {
    const { headers, rows } = extractExcelRowsForErp(doc);
    const preview = rows
      .slice(0, 12)
      .map((r) => r.join(' | '))
      .join('\n');
    return `${headers.join(' | ')}\n${preview}`;
  }
  const pp = doc.payload as PptPayload;
  return (pp?.slides || [])
    .map((s, idx) => {
      const elText = (s.elements || [])
        .map((el) => [el.content, el.subContent].filter(Boolean).join(' — '))
        .filter(Boolean)
        .join('\n');
      return `Slide ${idx + 1}: ${s.title || ''}\n${elText}`;
    })
    .join('\n\n');
}

export const NexoErpSyncModal: React.FC<NexoErpSyncModalProps> = ({
  open,
  onClose,
  lang,
  erpContext,
  allDocs,
  activeDoc,
  onCreateOfficeDoc,
}) => {
  const [tab, setTab] = useState<'pull' | 'push' | 'logs'>('pull');
  const [loadingErp, setLoadingErp] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    type: 'success' | 'error';
    text: string;
    jumpSubModule?: string;
  } | null>(null);

  const [erpJournals, setErpJournals] = useState<ErpJournalRecord[]>([]);
  const [erpHrProfiles, setErpHrProfiles] = useState<ErpHrProfileRecord[]>([]);
  const [erpDocs, setErpDocs] = useState<ErpDocRecord[]>([]);
  const [erpSpreadsheets, setErpSpreadsheets] = useState<ErpSpreadsheetRecord[]>([]);
  const [syncLogs, setSyncLogs] = useState<VinaErpSyncLogEntry[]>([]);

  const [selectedDocId, setSelectedDocId] = useState<string>('');
  const [approvalAmount, setApprovalAmount] = useState<string>('0');
  const [signerName, setSignerName] = useState<string>(erpContext.userName || 'Giám đốc');
  const [signerEmail, setSignerEmail] = useState<string>(erpContext.userEmail || 'director@nexoerp.asia');

  useEffect(() => {
    if (activeDoc?.id) {
      setSelectedDocId(activeDoc.id);
    } else if (allDocs[0]?.id && !selectedDocId) {
      setSelectedDocId(allDocs[0].id);
    }
  }, [activeDoc?.id, allDocs, selectedDocId]);

  const targetDoc = useMemo(
    () => allDocs.find((d) => d.id === selectedDocId) || activeDoc || allDocs[0] || null,
    [allDocs, selectedDocId, activeDoc]
  );

  const fetchErpSnapshots = useCallback(async () => {
    setLoadingErp(true);
    try {
      const [coreRes, extRes, syncRes] = await Promise.allSettled([
        memberAuthFetch('/api/erp/state').then((r) => (r.ok ? r.json() : null)),
        memberAuthFetch('/api/erp/extended/state').then((r) => (r.ok ? r.json() : null)),
        memberAuthFetch('/api/vinaoffice/erp-sync/state').then((r) => (r.ok ? r.json() : null)),
      ]);

      if (coreRes.status === 'fulfilled' && coreRes.value) {
        const core = coreRes.value as {
          journalEntries?: ErpJournalRecord[];
          journals?: ErpJournalRecord[];
          accountingJournals?: ErpJournalRecord[];
          employeeProfiles?: ErpHrProfileRecord[];
          state?: {
            journalEntries?: ErpJournalRecord[];
            journals?: ErpJournalRecord[];
            employeeProfiles?: ErpHrProfileRecord[];
          };
        };
        const resolvedJournals =
          core.state?.journalEntries ||
          core.journalEntries ||
          core.state?.journals ||
          core.journals ||
          core.accountingJournals ||
          [];
        setErpJournals(Array.isArray(resolvedJournals) ? resolvedJournals : []);
        const resolvedProfiles =
          core.state?.employeeProfiles || core.employeeProfiles || [];
        setErpHrProfiles(Array.isArray(resolvedProfiles) ? resolvedProfiles : []);
      }
      if (extRes.status === 'fulfilled' && extRes.value) {
        const ext = extRes.value as {
          workspaceDocs?: ErpDocRecord[];
          docs?: ErpDocRecord[];
          documents?: ErpDocRecord[];
          spreadsheets?: ErpSpreadsheetRecord[];
          state?: {
            workspaceDocs?: ErpDocRecord[];
            docs?: ErpDocRecord[];
            spreadsheets?: ErpSpreadsheetRecord[];
          };
        };
        setErpDocs(
          ext.workspaceDocs ||
            ext.state?.workspaceDocs ||
            ext.docs ||
            ext.documents ||
            ext.state?.docs ||
            []
        );
        setErpSpreadsheets(ext.spreadsheets || ext.state?.spreadsheets || []);
      }
      if (syncRes.status === 'fulfilled' && syncRes.value) {
        const s = syncRes.value as { logs?: VinaErpSyncLogEntry[] };
        setSyncLogs(Array.isArray(s.logs) ? s.logs : []);
      }
    } finally {
      setLoadingErp(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      setNotice(null);
      void fetchErpSnapshots();
    }
  }, [open, fetchErpSnapshots]);

  const recordSyncLog = async (
    direction: 'pull_from_erp' | 'push_to_erp',
    target: string,
    docTitle: string,
    summary: string,
    docId?: string
  ) => {
    try {
      const res = await memberAuthFetch('/api/vinaoffice/erp-sync/logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          direction,
          target,
          docId,
          docTitle,
          summary,
          actor: erpContext.userName || 'Thành viên NEXO',
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as { log?: VinaErpSyncLogEntry };
        if (json.log) {
          setSyncLogs((prev) => [json.log!, ...prev].slice(0, 60));
        }
      }
    } catch {
      // non-fatal log error
    }
  };

  if (!open) return null;

  const orders = erpContext.orders || [];
  const leads = erpContext.leads || [];
  const products = erpContext.products || [];

  const handlePullOrdersExcel = async () => {
    setBusyAction('pull_orders');
    setNotice(null);
    try {
      const rows = orders.map((o, idx) => [
        idx + 1,
        o.orderNumber || o.id?.slice(0, 8) || `ORD-${idx + 1}`,
        o.customerName || 'Khách lẻ',
        o.customerPhone || '',
        Number(o.totalAmount || 0),
        o.status || 'pending',
        o.paymentStatus || 'unpaid',
      ]);
      const dataRows =
        rows.length > 0
          ? rows
          : [[1, 'ORD-DEMO-01', 'Khách hàng mẫu NEXO', '0901234567', 2500000, 'completed', 'paid']];
      const lastDataRow = dataRows.length + 1;
      const payload = buildExcelSheetFromTable(
        'DonHang_NEXO_ERP',
        ['STT', 'Mã đơn', 'Khách hàng', 'Số điện thoại', 'Tổng tiền (VND)', 'Trạng thái', 'Thanh toán'],
        dataRows,
        {
          0: 'TỔNG CỘNG',
          4: `=SUM(E2:E${lastDataRow})`,
        }
      );
      const title = `Báo cáo Đơn hàng NEXO ERP (${new Date().toLocaleDateString('vi-VN')})`;
      await onCreateOfficeDoc('excel', title, payload, 'Đồng bộ NEXO ERP');
      await recordSyncLog(
        'pull_from_erp',
        'orders_excel',
        title,
        `Kéo ${dataRows.length} đơn hàng từ NEXO ERP sang VinaSheet`
      );
      setNotice({
        type: 'success',
        text: `Đã tạo bảng tính "${title}" từ ${dataRows.length} đơn hàng NEXO ERP!`,
      });
      onClose();
    } catch (e) {
      setNotice({ type: 'error', text: e instanceof Error ? e.message : 'Lỗi kéo dữ liệu đơn hàng.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handlePullLeadsExcel = async () => {
    setBusyAction('pull_leads');
    setNotice(null);
    try {
      const rows = leads.map((l, idx) => [
        idx + 1,
        l.name || 'Khách tiềm năng',
        l.phone || '',
        l.company || '',
        l.channel || 'Zalo',
        l.status || 'new',
        Number(l.dealValue || 0),
      ]);
      const dataRows =
        rows.length > 0
          ? rows
          : [[1, 'Nguyễn Minh Anh', '0912345678', 'Công ty ABC', 'Zalo', 'qualified', 15000000]];
      const lastDataRow = dataRows.length + 1;
      const payload = buildExcelSheetFromTable(
        'CRM_Leads_NEXO',
        ['STT', 'Tên khách hàng', 'SĐT', 'Doanh nghiệp', 'Kênh', 'Giai đoạn', 'Giá trị Deal (VND)'],
        dataRows,
        {
          0: 'TỔNG PIPELINE',
          6: `=SUM(G2:G${lastDataRow})`,
        }
      );
      const title = `Danh sách CRM & Leads NEXO (${new Date().toLocaleDateString('vi-VN')})`;
      await onCreateOfficeDoc('excel', title, payload, 'Đồng bộ NEXO ERP');
      await recordSyncLog(
        'pull_from_erp',
        'leads_excel',
        title,
        `Kéo ${dataRows.length} khách hàng CRM sang VinaSheet`
      );
      onClose();
    } catch (e) {
      setNotice({ type: 'error', text: e instanceof Error ? e.message : 'Lỗi kéo dữ liệu CRM.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handlePullInventoryExcel = async () => {
    setBusyAction('pull_inventory');
    setNotice(null);
    try {
      const rows = products.map((p, idx) => {
        const rowNum = idx + 2;
        return [
          idx + 1,
          p.sku || p.id?.slice(0, 8) || `SKU-${idx + 1}`,
          p.name || 'Sản phẩm',
          p.category || 'Chung',
          Number(p.stock || 0),
          Number(p.costPrice || p.price || 0),
          Number(p.price || 0),
          `=E${rowNum}*F${rowNum}`,
        ];
      });
      const dataRows =
        rows.length > 0
          ? rows
          : [[1, 'SKU-001', 'Cà phê Rang xay Đặc biệt', 'F&B', 120, 145000, 240000, '=E2*F2']];
      const lastDataRow = dataRows.length + 1;
      const payload = buildExcelSheetFromTable(
        'TonKho_WMS_NEXO',
        ['STT', 'Mã SKU', 'Tên sản phẩm', 'Nhóm', 'Tồn kho', 'Giá vốn', 'Giá bán', 'Giá trị tồn (VND)'],
        dataRows,
        {
          0: 'TỔNG TỒN KHO',
          4: `=SUM(E2:E${lastDataRow})`,
          7: `=SUM(H2:H${lastDataRow})`,
        }
      );
      const title = `Báo cáo Tồn kho WMS NEXO (${new Date().toLocaleDateString('vi-VN')})`;
      await onCreateOfficeDoc('excel', title, payload, 'Đồng bộ NEXO ERP');
      await recordSyncLog(
        'pull_from_erp',
        'inventory_excel',
        title,
        `Kéo ${dataRows.length} mã hàng tồn kho WMS sang VinaSheet`
      );
      onClose();
    } catch (e) {
      setNotice({ type: 'error', text: e instanceof Error ? e.message : 'Lỗi kéo dữ liệu kho.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handlePullAccountingExcel = async () => {
    setBusyAction('pull_accounting');
    setNotice(null);
    try {
      const rows = erpJournals.map((j, idx) => {
        const lineDebit = Array.isArray(j.lines)
          ? j.lines.reduce((acc, ln) => acc + Number(ln.debitVnd || 0), 0)
          : 0;
        const lineCredit = Array.isArray(j.lines)
          ? j.lines.reduce((acc, ln) => acc + Number(ln.creditVnd || 0), 0)
          : 0;
        const debitVal = Number(j.totalDebit ?? (lineDebit || j.totalVnd || 0));
        const creditVal = Number(j.totalCredit ?? (lineCredit || j.totalVnd || 0));
        return [
          idx + 1,
          j.code || j.id?.slice(0, 10) || `JE-${idx + 1}`,
          j.date || new Date().toISOString().slice(0, 10),
          j.memo || j.description || 'Bút toán kế toán ERP',
          debitVal,
          creditVal,
          j.status || j.source || 'posted',
        ];
      });
      const dataRows =
        rows.length > 0
          ? rows
          : [
              [
                1,
                'JE-2026-001',
                new Date().toISOString().slice(0, 10),
                'Ghi nhận doanh thu bán hàng đồng bộ NEXO',
                48500000,
                48500000,
                'posted',
              ],
            ];
      const lastDataRow = dataRows.length + 1;
      const payload = buildExcelSheetFromTable(
        'SoKeToan_GL_NEXO',
        ['STT', 'Số chứng từ', 'Ngày HT', 'Diễn giải', 'Phát sinh Nợ', 'Phát sinh Có', 'Trạng thái'],
        dataRows,
        {
          0: 'CỘNG PHÁT SINH',
          4: `=SUM(E2:E${lastDataRow})`,
          5: `=SUM(F2:F${lastDataRow})`,
        }
      );
      const title = `Sổ Nhật ký Kế toán GL NEXO (${new Date().toLocaleDateString('vi-VN')})`;
      await onCreateOfficeDoc('excel', title, payload, 'Đồng bộ NEXO ERP');
      await recordSyncLog(
        'pull_from_erp',
        'accounting_excel',
        title,
        `Kéo ${dataRows.length} bút toán sổ cái GL sang VinaSheet`
      );
      onClose();
    } catch (e) {
      setNotice({ type: 'error', text: e instanceof Error ? e.message : 'Lỗi kéo sổ kế toán.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handlePullHrExcel = async () => {
    setBusyAction('pull_hr');
    setNotice(null);
    try {
      const rows = erpHrProfiles.map((emp, idx) => [
        idx + 1,
        emp.employeeCode || `NV-${String(idx + 1).padStart(3, '0')}`,
        emp.fullName || 'Nhân sự',
        emp.departmentName || 'Vận hành',
        emp.jobTitle || 'Chuyên viên',
        emp.workEmail || '',
        emp.workPhone || '',
        Number(emp.baseSalaryVnd || 0),
        emp.employmentStatus || 'active',
      ]);
      const dataRows =
        rows.length > 0
          ? rows
          : [
              [
                1,
                'NV-001',
                erpContext.userName || 'Quản trị viên NEXO',
                'Ban Điều hành',
                'Giám đốc Vận hành',
                erpContext.userEmail || 'admin@nexoerp.asia',
                '0909000111',
                28000000,
                'active',
              ],
            ];
      const lastDataRow = dataRows.length + 1;
      const payload = buildExcelSheetFromTable(
        'NhanSu_HRM_NEXO',
        ['STT', 'Mã NV', 'Họ và tên', 'Phòng ban', 'Chức danh', 'Email', 'SĐT', 'Lương cơ bản (VND)', 'Trạng thái'],
        dataRows,
        {
          0: 'TỔNG QUỸ LƯƠNG',
          7: `=SUM(H2:H${lastDataRow})`,
        }
      );
      const title = `Danh sách Nhân sự & Quỹ lương HRM (${new Date().toLocaleDateString('vi-VN')})`;
      await onCreateOfficeDoc('excel', title, payload, 'Đồng bộ NEXO ERP');
      await recordSyncLog(
        'pull_from_erp',
        'hr_excel',
        title,
        `Kéo ${dataRows.length} hồ sơ nhân sự HRM sang VinaSheet`
      );
      onClose();
    } catch (e) {
      setNotice({ type: 'error', text: e instanceof Error ? e.message : 'Lỗi kéo dữ liệu nhân sự.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handlePullExecutiveDeck = async () => {
    setBusyAction('pull_deck');
    setNotice(null);
    try {
      const totalRev = orders.reduce((acc, o) => acc + Number(o.totalAmount || 0), 0);
      const totalPipeline = leads.reduce((acc, l) => acc + Number(l.dealValue || 0), 0);
      const totalStockVal = products.reduce(
        (acc, p) => acc + Number(p.stock || 0) * Number(p.costPrice || p.price || 0),
        0
      );
      const fmtVnd = (n: number) => `${Math.round(n).toLocaleString('vi-VN')} ₫`;
      const today = new Date().toLocaleDateString('vi-VN');

      const payload: PptPayload = {
        theme: 'navy',
        transition: 'fade',
        activeSlideIndex: 0,
        slides: [
          {
            id: 'erp_slide_1',
            layout: 'title',
            title: 'BÁO CÁO ĐIỀU HÀNH DOANH NGHIỆP NEXO ERP 360°',
            speakerNotes: `Đồng bộ trực tiếp từ NEXO ERP ngày ${today}.`,
            elements: [
              {
                id: 's1_title',
                type: 'heading',
                x: 8,
                y: 16,
                w: 84,
                h: 20,
                content: 'BÁO CÁO ĐIỀU HÀNH NEXO ERP 360°',
                fontSize: 30,
                bold: true,
                color: '#ffffff',
              },
              {
                id: 's1_sub',
                type: 'text',
                x: 8,
                y: 38,
                w: 84,
                h: 12,
                content: `Dữ liệu đồng bộ trực tiếp ngày ${today} · Người lập: ${erpContext.userName}`,
                fontSize: 16,
                color: '#cbd5e1',
              },
              {
                id: 's1_kpi1',
                type: 'kpi',
                x: 8,
                y: 58,
                w: 26,
                h: 24,
                content: fmtVnd(totalRev),
                subContent: `${orders.length} đơn hàng NEXO`,
                bg: '#1e293b',
                color: '#38bdf8',
                borderRadius: 12,
              },
              {
                id: 's1_kpi2',
                type: 'kpi',
                x: 37,
                y: 58,
                w: 26,
                h: 24,
                content: fmtVnd(totalPipeline),
                subContent: `${leads.length} khách CRM`,
                bg: '#1e293b',
                color: '#34d399',
                borderRadius: 12,
              },
              {
                id: 's1_kpi3',
                type: 'kpi',
                x: 66,
                y: 58,
                w: 26,
                h: 24,
                content: fmtVnd(totalStockVal),
                subContent: `${products.length} SKU tồn kho WMS`,
                bg: '#1e293b',
                color: '#fbbf24',
                borderRadius: 12,
              },
            ],
          },
          {
            id: 'erp_slide_2',
            layout: 'bullets',
            title: '1. Tổng quan Kinh doanh & CRM Đa kênh',
            speakerNotes: 'Tổng hợp số liệu đơn hàng và CRM leads từ NEXO.',
            elements: [
              {
                id: 's2_h',
                type: 'heading',
                x: 8,
                y: 10,
                w: 84,
                h: 14,
                content: '1. Tổng quan Kinh doanh & CRM Đa kênh',
                fontSize: 24,
                bold: true,
              },
              {
                id: 's2_b',
                type: 'text',
                x: 8,
                y: 28,
                w: 84,
                h: 58,
                content: [
                  `• Tổng đơn hàng ghi nhận trên NEXO: ${orders.length} đơn hàng`,
                  `• Tổng giá trị doanh thu gộp: ${fmtVnd(totalRev)}`,
                  `• Tổng Leads đang chăm sóc: ${leads.length} cơ hội (${fmtVnd(totalPipeline)})`,
                  '• Trọng tâm hành động: Tối ưu tỷ lệ chốt đơn và chăm sóc khách hàng đa kênh',
                ].join('\n'),
                fontSize: 17,
              },
            ],
          },
          {
            id: 'erp_slide_3',
            layout: 'bullets',
            title: '2. Kho vận WMS & Cung ứng Hàng hóa',
            speakerNotes: 'Tình hình tồn kho và định giá vốn theo thời gian thực.',
            elements: [
              {
                id: 's3_h',
                type: 'heading',
                x: 8,
                y: 10,
                w: 84,
                h: 14,
                content: '2. Kho vận WMS & Cung ứng Hàng hóa',
                fontSize: 24,
                bold: true,
              },
              {
                id: 's3_b',
                type: 'text',
                x: 8,
                y: 28,
                w: 84,
                h: 58,
                content: [
                  `• Danh mục quản lý: ${products.length} sản phẩm / SKU đang lưu kho`,
                  `• Tổng giá trị tồn kho theo giá vốn: ${fmtVnd(totalStockVal)}`,
                  '• Đề xuất điều chuyển & cảnh báo bổ sung hàng sắp chạm ngưỡng tồn tối thiểu',
                ].join('\n'),
                fontSize: 17,
              },
            ],
          },
          {
            id: 'erp_slide_4',
            layout: 'bullets',
            title: '3. Tài chính Kế toán GL & Nhân sự HRM',
            speakerNotes: 'Số liệu đồng bộ từ Kế toán sổ kép và Nhân sự HRM.',
            elements: [
              {
                id: 's4_h',
                type: 'heading',
                x: 8,
                y: 10,
                w: 84,
                h: 14,
                content: '3. Tài chính Kế toán GL & Nhân sự HRM',
                fontSize: 24,
                bold: true,
              },
              {
                id: 's4_b',
                type: 'text',
                x: 8,
                y: 28,
                w: 84,
                h: 58,
                content: [
                  `• Chứng từ sổ cái GL đã đồng bộ: ${erpJournals.length} bút toán`,
                  `• Hồ sơ nhân sự hoạt động: ${erpHrProfiles.length} nhân viên`,
                  `• Tài liệu & Bảng tính ERP lưu trữ: ${erpDocs.length} tài liệu · ${erpSpreadsheets.length} bảng tính`,
                ].join('\n'),
                fontSize: 17,
              },
            ],
          },
          {
            id: 'erp_slide_5',
            layout: 'bullets',
            title: '4. Kế hoạch Hành động & Phê duyệt Kỳ tới',
            speakerNotes: 'Đồng bộ liên phòng ban trên nền tảng NEXO ERP × VinaOffice.',
            elements: [
              {
                id: 's5_h',
                type: 'heading',
                x: 8,
                y: 10,
                w: 84,
                h: 14,
                content: '4. Kế hoạch Hành động & Phê duyệt Kỳ tới',
                fontSize: 24,
                bold: true,
              },
              {
                id: 's5_b',
                type: 'text',
                x: 8,
                y: 28,
                w: 84,
                h: 58,
                content: [
                  '• Chuẩn hóa quy trình trình ký & ký số SHA-256 cho toàn bộ hợp đồng kinh doanh',
                  '• Tự động xuất báo cáo tuần/tháng từ ERP sang VinaSheet & VinaDoc',
                  '• Đẩy nhanh vòng quay tồn kho và thu hồi công nợ quá hạn',
                ].join('\n'),
                fontSize: 17,
              },
            ],
          },
        ],
      };

      const title = `Slide Báo cáo Điều hành ERP 360° (${today})`;
      await onCreateOfficeDoc('ppt', title, payload, 'Đồng bộ NEXO ERP');
      await recordSyncLog(
        'pull_from_erp',
        'executive_slides',
        title,
        'Tạo bộ 5 slide báo cáo điều hành trực tiếp từ KPIs NEXO ERP'
      );
      onClose();
    } catch (e) {
      setNotice({ type: 'error', text: e instanceof Error ? e.message : 'Lỗi tạo slide ERP.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handlePullErpSummaryWord = async () => {
    setBusyAction('pull_word');
    setNotice(null);
    try {
      const totalRev = orders.reduce((acc, o) => acc + Number(o.totalAmount || 0), 0);
      const totalPipeline = leads.reduce((acc, l) => acc + Number(l.dealValue || 0), 0);
      const today = new Date().toLocaleDateString('vi-VN');
      const topOrdersHtml = orders
        .slice(0, 8)
        .map(
          (o, idx) =>
            `<tr><td>${idx + 1}</td><td>${escapeHtmlText(o.orderNumber || o.id?.slice(0, 8) || '-')}</td><td>${escapeHtmlText(o.customerName || 'Khách lẻ')}</td><td style="text-align:right">${Number(o.totalAmount || 0).toLocaleString('vi-VN')} ₫</td><td>${escapeHtmlText(o.status || 'pending')}</td></tr>`
        )
        .join('');

      const html = `
        <h1>BÁO CÁO TỔNG HỢP VẬN HÀNH DOANH NGHIỆP (NEXO ERP)</h1>
        <p><strong>Ngày trích xuất:</strong> ${escapeHtmlText(today)} &nbsp;|&nbsp; <strong>Người lập:</strong> ${escapeHtmlText(erpContext.userName)}</p>
        <hr />
        <h2>I. Chỉ số Vận hành Chính (KPIs Thực tế)</h2>
        <ul>
          <li><strong>Tổng số đơn hàng:</strong> ${orders.length} đơn — Doanh thu: <strong>${totalRev.toLocaleString('vi-VN')} ₫</strong></li>
          <li><strong>Khách hàng tiềm năng (CRM):</strong> ${leads.length} hồ sơ — Pipeline: <strong>${totalPipeline.toLocaleString('vi-VN')} ₫</strong></li>
          <li><strong>Danh mục sản phẩm / Kho WMS:</strong> ${products.length} SKU đang theo dõi</li>
          <li><strong>Chứng từ Kế toán GL:</strong> ${erpJournals.length} bút toán &nbsp;|&nbsp; <strong>Nhân sự HRM:</strong> ${erpHrProfiles.length} hồ sơ</li>
        </ul>
        <h2>II. Bảng kê Đơn hàng Gần nhất</h2>
        <table>
          <thead>
            <tr><th>STT</th><th>Mã đơn</th><th>Khách hàng</th><th>Giá trị</th><th>Trạng thái</th></tr>
          </thead>
          <tbody>
            ${topOrdersHtml || '<tr><td colspan="5">Chưa có đơn hàng mới trong kỳ.</td></tr>'}
          </tbody>
        </table>
        <h2>III. Đề xuất & Trình duyệt Ban Giám đốc</h2>
        <p>Kính trình Ban Giám đốc xem xét phê duyệt kế hoạch bán hàng và bổ sung tồn kho cho kỳ tiếp theo. Tài liệu này có thể đẩy trực tiếp sang phân hệ <em>Phê duyệt</em> hoặc <em>Ký số SHA-256</em> của NEXO ERP.</p>
      `.trim();

      const payload: WordPayload = {
        html,
        fontFamily: 'Plus Jakarta Sans',
        pageSize: 'A4',
        margins: 'normal',
        zoom: 100,
      };
      const title = `Báo cáo Tổng hợp NEXO ERP (${today})`;
      await onCreateOfficeDoc('word', title, payload, 'Đồng bộ NEXO ERP');
      await recordSyncLog(
        'pull_from_erp',
        'summary_word',
        title,
        'Tạo báo cáo văn bản VinaDoc từ dữ liệu NEXO ERP'
      );
      onClose();
    } catch (e) {
      setNotice({ type: 'error', text: e instanceof Error ? e.message : 'Lỗi tạo văn bản ERP.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleImportExistingErpDoc = async (docItem: ErpDocRecord) => {
    setBusyAction(`imp_doc_${docItem.id}`);
    try {
      const title = docItem.title || docItem.name || 'Tài liệu từ NEXO ERP';
      const rawText = docItem.content || docItem.summary || 'Nội dung tài liệu đồng bộ từ phân hệ Tài liệu ERP.';
      const html = `<h1>${escapeHtmlText(title)}</h1>${rawText
        .split('\n')
        .map((line) => `<p>${escapeHtmlText(line)}</p>`)
        .join('')}`;
      await onCreateOfficeDoc(
        'word',
        `${title} [ERP]`,
        { html, fontFamily: 'Plus Jakarta Sans', pageSize: 'A4', margins: 'normal', zoom: 100 },
        'Đồng bộ NEXO ERP'
      );
      await recordSyncLog('pull_from_erp', 'erp_docs', title, 'Nhập tài liệu từ Kho ERP sang VinaDoc');
      onClose();
    } finally {
      setBusyAction(null);
    }
  };

  const handleImportExistingErpSheet = async (sheetItem: ErpSpreadsheetRecord) => {
    setBusyAction(`imp_sheet_${sheetItem.id}`);
    try {
      const title = sheetItem.title || sheetItem.name || 'Bảng tính từ NEXO ERP';
      const rawCols = sheetItem.columns || sheetItem.headers;
      const headers =
        Array.isArray(rawCols) && rawCols.length > 0
          ? rawCols
          : ['Cột A', 'Cột B', 'Cột C'];
      const rows = Array.isArray(sheetItem.rows) ? sheetItem.rows : [];
      const payload = buildExcelSheetFromTable(title, headers, rows);
      await onCreateOfficeDoc('excel', `${title} [ERP]`, payload, 'Đồng bộ NEXO ERP');
      await recordSyncLog('pull_from_erp', 'erp_sheets', title, 'Nhập bảng tính từ Kho ERP sang VinaSheet');
      onClose();
    } finally {
      setBusyAction(null);
    }
  };

  const handlePushToErp = async (
    destination: 'erp_docs' | 'erp_sheets' | 'erp_approval' | 'erp_esign' | 'erp_knowledge'
  ) => {
    if (!targetDoc) {
      setNotice({ type: 'error', text: 'Vui lòng chọn một tài liệu VinaOffice để đồng bộ.' });
      return;
    }
    setBusyAction(destination);
    setNotice(null);
    try {
      const plainText = extractDocSummaryText(targetDoc);

      if (destination === 'erp_docs') {
        const folderGuess = /hợp đồng|contract/i.test(targetDoc.title)
          ? 'contracts'
          : /lương|nhân sự|hr/i.test(targetDoc.title)
          ? 'hr'
          : /tài chính|kế toán|doanh thu|ngân sách/i.test(targetDoc.title)
          ? 'finance'
          : 'operations';
        const res = await memberAuthFetch('/api/erp/docs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: targetDoc.title,
            folder: folderGuess,
            fileType: targetDoc.type === 'excel' ? 'sheet' : 'doc',
            summary: plainText.slice(0, 290) || `Tài liệu đồng bộ từ VinaOffice (${targetDoc.type.toUpperCase()})`,
            content: plainText.slice(0, 11800) || undefined,
          }),
        });
        if (!res.ok) throw new Error('Không thể lưu vào Kho Tài liệu ERP.');
        await recordSyncLog(
          'push_to_erp',
          'erp_docs',
          targetDoc.title,
          'Đã đồng bộ tài liệu sang Kho Tài liệu NEXO ERP (docs_sheets_esg)',
          targetDoc.id
        );
        setNotice({
          type: 'success',
          text: `Đã đồng bộ "${targetDoc.title}" vào Kho Tài liệu NEXO ERP!`,
          jumpSubModule: 'docs_sheets_esg',
        });
      } else if (destination === 'erp_sheets') {
        const extracted =
          targetDoc.type === 'excel'
            ? extractExcelRowsForErp(targetDoc)
            : {
                headers: ['STT', 'Nội dung trích xuất từ VinaOffice'],
                rows: plainText
                  .split('\n')
                  .filter(Boolean)
                  .slice(0, 40)
                  .map((line, i) => [i + 1, line]),
              };
        const res = await memberAuthFetch('/api/erp/spreadsheets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: targetDoc.title,
            columns: extracted.headers,
            rows: extracted.rows,
          }),
        });
        if (!res.ok) throw new Error('Không thể lưu vào Kho Bảng tính ERP.');
        await recordSyncLog(
          'push_to_erp',
          'erp_sheets',
          targetDoc.title,
          `Đồng bộ bảng tính (${extracted.rows.length} dòng) sang Kho Bảng tính ERP`,
          targetDoc.id
        );
        setNotice({
          type: 'success',
          text: `Đã đẩy "${targetDoc.title}" (${extracted.rows.length} dòng) sang Kho Bảng tính ERP!`,
          jumpSubModule: 'docs_sheets_esg',
        });
      } else if (destination === 'erp_approval') {
        const amount = Number(approvalAmount.replace(/[^\d.-]/g, '')) || 0;
        const res = await memberAuthFetch('/api/erp/approvals', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: `[VinaOffice] ${targetDoc.title}`,
            category: 'expense',
            requesterName: erpContext.userName,
            department: 'Văn phòng số · VinaOffice',
            amountVnd: amount,
            description: plainText.slice(0, 480) || `Đề xuất phê duyệt tài liệu ${targetDoc.title}`,
          }),
        });
        if (!res.ok) throw new Error('Không thể gửi phiếu trình duyệt ERP.');
        await recordSyncLog(
          'push_to_erp',
          'erp_approval',
          targetDoc.title,
          `Gửi phiếu trình duyệt ERP (${amount.toLocaleString('vi-VN')} ₫)`,
          targetDoc.id
        );
        setNotice({
          type: 'success',
          text: `Đã tạo phiếu Trình duyệt ERP cho "${targetDoc.title}"!`,
          jumpSubModule: 'approvals',
        });
      } else if (destination === 'erp_esign') {
        const res = await memberAuthFetch('/api/erp/esign', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: targetDoc.title,
            docType: /hợp đồng|contract/i.test(targetDoc.title) ? 'contract' : 'proposal',
            counterpartyName: signerName.trim() || erpContext.userName,
            counterpartyEmail: signerEmail.trim() || erpContext.userEmail || 'signer@nexoerp.asia',
            content: plainText.slice(0, 5800) || `Văn bản "${targetDoc.title}" đồng bộ từ VinaOffice.`,
          }),
        });
        if (!res.ok) throw new Error('Không thể gửi hồ sơ Ký số SHA-256.');
        await recordSyncLog(
          'push_to_erp',
          'erp_esign',
          targetDoc.title,
          `Tạo hồ sơ Ký số SHA-256 cho người ký ${signerName || erpContext.userName}`,
          targetDoc.id
        );
        setNotice({
          type: 'success',
          text: `Đã chuyển "${targetDoc.title}" sang phân hệ Ký số SHA-256 ERP!`,
          jumpSubModule: 'esign',
        });
      } else if (destination === 'erp_knowledge') {
        const res = await memberAuthFetch('/api/erp/knowledge/articles', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: targetDoc.title,
            category: targetDoc.folder || 'VinaOffice SOP',
            author: erpContext.userName,
            content: plainText.slice(0, 4000) || targetDoc.title,
            tags: ['VinaOffice', 'ERP Sync'],
          }),
        });
        if (!res.ok) throw new Error('Không thể xuất bản lên Kho Tri thức ERP.');
        await recordSyncLog(
          'push_to_erp',
          'erp_knowledge',
          targetDoc.title,
          'Xuất bản tài liệu lên Kho Tri thức nội bộ ERP',
          targetDoc.id
        );
        setNotice({
          type: 'success',
          text: `Đã xuất bản "${targetDoc.title}" lên Kho Tri thức ERP!`,
          jumpSubModule: 'knowledge_lms',
        });
      }

      // Also sync the VinaOffice document snapshot onto NEXO server storage
      void memberAuthFetch('/api/vinaoffice/erp-sync/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ document: targetDoc }),
      });
    } catch (e) {
      setNotice({
        type: 'error',
        text: e instanceof Error ? e.message : 'Đồng bộ sang NEXO ERP thất bại.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-gradient-to-r from-indigo-600 via-blue-600 to-emerald-600 text-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <FolderSync className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold truncate">
                {lang === 'vi'
                  ? 'Trung tâm Đồng bộ NEXO ERP × VinaOffice'
                  : 'NEXO ERP × VinaOffice Sync Hub'}
              </h2>
              <p className="text-xs text-white/85 truncate">
                {lang === 'vi'
                  ? 'Đồng bộ 2 chiều dữ liệu Đơn hàng, CRM, Kho WMS, Kế toán GL, Nhân sự HRM, Phê duyệt & Ký số SHA-256'
                  : 'Bi-directional sync across Orders, CRM, WMS, Accounting GL, HRM, Approvals & E-Sign'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void fetchErpSnapshots()}
              disabled={loadingErp}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingErp ? 'animate-spin' : ''}`} />
              <span>{lang === 'vi' ? 'Làm mới' : 'Refresh'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition-colors"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Live ERP Counters Strip */}
        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
          {[
            { label: 'Đơn hàng', value: orders.length, color: 'text-blue-600 dark:text-blue-400' },
            { label: 'CRM Leads', value: leads.length, color: 'text-emerald-600 dark:text-emerald-400' },
            { label: 'Kho WMS', value: products.length, color: 'text-amber-600 dark:text-amber-400' },
            { label: 'Sổ cái GL', value: erpJournals.length, color: 'text-indigo-600 dark:text-indigo-400' },
            { label: 'Nhân sự HRM', value: erpHrProfiles.length, color: 'text-purple-600 dark:text-purple-400' },
            { label: 'Tài liệu ERP', value: erpDocs.length + erpSpreadsheets.length, color: 'text-rose-600 dark:text-rose-400' },
          ].map((m) => (
            <div
              key={m.label}
              className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 py-2 px-2"
            >
              <div className={`text-base font-extrabold tabular-nums ${m.color}`}>{m.value}</div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                {m.label}
              </div>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => setTab('pull')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
              tab === 'pull'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <ArrowDownToLine className="w-3.5 h-3.5" />
            <span>Kéo dữ liệu ERP → VinaOffice</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('push')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
              tab === 'push'
                ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <ArrowUpFromLine className="w-3.5 h-3.5" />
            <span>Đẩy VinaOffice → Phân hệ ERP</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('logs')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
              tab === 'logs'
                ? 'border-slate-800 dark:border-slate-200 text-slate-900 dark:text-white'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Nhật ký Đồng bộ ({syncLogs.length})</span>
          </button>
        </div>

        {/* Notice Banner */}
        {notice && (
          <div
            className={`mx-5 mt-3 px-3.5 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-3 ${
              notice.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{notice.text}</span>
            </div>
            {notice.jumpSubModule && erpContext.onNavigateErpSubModule && (
              <button
                type="button"
                onClick={() => {
                  erpContext.onNavigateErpSubModule?.(notice.jumpSubModule!);
                  onClose();
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shrink-0"
              >
                <span>Mở trong ERP</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            )}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {tab === 'pull' && (
            <>
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
                  1. Trích xuất dữ liệu sống NEXO ERP thành tài liệu VinaOffice (có công thức tự động)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {[
                    {
                      id: 'pull_orders',
                      title: 'Bảng tính Đơn hàng & Doanh thu',
                      desc: `${orders.length} đơn hàng · Tự động tạo công thức =SUM()`,
                      badge: 'VinaSheet',
                      icon: ShoppingCart,
                      color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/50',
                      onClick: handlePullOrdersExcel,
                    },
                    {
                      id: 'pull_leads',
                      title: 'Danh sách Khách hàng CRM',
                      desc: `${leads.length} khách hàng · Pipeline & kênh bán hàng`,
                      badge: 'VinaSheet',
                      icon: Users,
                      color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50',
                      onClick: handlePullLeadsExcel,
                    },
                    {
                      id: 'pull_inventory',
                      title: 'Báo cáo Tồn kho WMS',
                      desc: `${products.length} SKU · Công thức định giá =Tồn*Giá vốn`,
                      badge: 'VinaSheet',
                      icon: Package,
                      color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/50',
                      onClick: handlePullInventoryExcel,
                    },
                    {
                      id: 'pull_accounting',
                      title: 'Sổ Nhật ký Kế toán GL',
                      desc: `${erpJournals.length} bút toán Nợ/Có đồng bộ từ Kế toán ERP`,
                      badge: 'VinaSheet',
                      icon: Layers,
                      color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/50',
                      onClick: handlePullAccountingExcel,
                    },
                    {
                      id: 'pull_hr',
                      title: 'Hồ sơ Nhân sự & Quỹ lương',
                      desc: `${erpHrProfiles.length} nhân sự từ phân hệ HRM NEXO`,
                      badge: 'VinaSheet',
                      icon: Building2,
                      color: 'text-purple-600 bg-purple-50 dark:bg-purple-950/50',
                      onClick: handlePullHrExcel,
                    },
                    {
                      id: 'pull_deck',
                      title: 'Slide Báo cáo Điều hành 360°',
                      desc: 'Bộ 5 slide thuyết trình KPI tổng hợp toàn công ty',
                      badge: 'VinaSlide',
                      icon: Presentation,
                      color: 'text-orange-600 bg-orange-50 dark:bg-orange-950/50',
                      onClick: handlePullExecutiveDeck,
                    },
                    {
                      id: 'pull_word',
                      title: 'Văn bản Báo cáo Tổng hợp ERP',
                      desc: 'Báo cáo Word chuẩn sẵn bảng kê để trình ký/ký số',
                      badge: 'VinaDoc',
                      icon: FileText,
                      color: 'text-sky-600 bg-sky-50 dark:bg-sky-950/50',
                      onClick: handlePullErpSummaryWord,
                    },
                  ].map((card) => {
                    const Icon = card.icon;
                    const busy = busyAction === card.id;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() => void card.onClick()}
                        className="text-left p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500 hover:shadow-md bg-white dark:bg-slate-900/90 transition-all flex flex-col gap-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${card.color}`}>
                            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Icon className="w-4 h-4" />}
                          </div>
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                            {card.badge}
                          </span>
                        </div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                          {card.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                          {card.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Existing ERP Docs & Spreadsheets */}
              {(erpDocs.length > 0 || erpSpreadsheets.length > 0) && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                    2. Mở Tài liệu & Bảng tính đang lưu trong Kho ERP ({erpDocs.length + erpSpreadsheets.length})
                  </h3>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {erpDocs.map((d) => (
                      <div
                        key={d.id}
                        className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                              {d.title || d.name}
                            </div>
                            <div className="text-[10px] text-slate-500 truncate">
                              Kho Tài liệu ERP · {d.folder || 'Chung'}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleImportExistingErpDoc(d)}
                          className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold shrink-0"
                        >
                          Mở VinaDoc
                        </button>
                      </div>
                    ))}
                    {erpSpreadsheets.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                              {s.name || s.title}
                            </div>
                            <div className="text-[10px] text-slate-500 truncate">
                              Kho Bảng tính ERP · {(s.rows || []).length} dòng
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleImportExistingErpSheet(s)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold shrink-0"
                        >
                          Mở VinaSheet
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {tab === 'push' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  Chọn tài liệu VinaOffice cần đẩy sang NEXO ERP:
                </label>
                <select
                  value={targetDoc?.id || ''}
                  onChange={(e) => setSelectedDocId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-900 dark:text-white"
                >
                  {allDocs.map((d) => (
                    <option key={d.id} value={d.id}>
                      [{d.type.toUpperCase()}] {d.title} ({d.folder})
                    </option>
                  ))}
                </select>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Giá trị đề xuất Trình duyệt (VND)
                    </label>
                    <input
                      type="number"
                      value={approvalAmount}
                      onChange={(e) => setApprovalAmount(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Người ký số SHA-256
                    </label>
                    <input
                      type="text"
                      value={signerName}
                      onChange={(e) => setSignerName(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Email người ký số
                    </label>
                    <input
                      type="email"
                      value={signerEmail}
                      onChange={(e) => setSignerEmail(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {[
                  {
                    id: 'erp_docs' as const,
                    title: 'Lưu Kho Tài liệu ERP',
                    desc: 'Đồng bộ thẳng vào phân hệ Tài liệu, Bảng tính & ESG',
                    icon: FileText,
                    btnClass: 'bg-blue-600 hover:bg-blue-700',
                  },
                  {
                    id: 'erp_sheets' as const,
                    title: 'Lưu Kho Bảng tính ERP',
                    desc: 'Xuất dữ liệu hàng/cột vào kho Spreadsheets của ERP',
                    icon: FileSpreadsheet,
                    btnClass: 'bg-emerald-600 hover:bg-emerald-700',
                  },
                  {
                    id: 'erp_approval' as const,
                    title: 'Tạo Phiếu Trình duyệt ERP',
                    desc: 'Đưa tài liệu vào quy trình duyệt đa cấp của lãnh đạo',
                    icon: FileCheck2,
                    btnClass: 'bg-indigo-600 hover:bg-indigo-700',
                  },
                  {
                    id: 'erp_esign' as const,
                    title: 'Gửi Ký số SHA-256 ERP',
                    desc: 'Tạo hồ sơ ký điện tử xác thực mã băm SHA-256',
                    icon: FileSignature,
                    btnClass: 'bg-purple-600 hover:bg-purple-700',
                  },
                  {
                    id: 'erp_knowledge' as const,
                    title: 'Xuất bản Kho Tri thức ERP',
                    desc: 'Chia sẻ SOP, quy định hoặc hướng dẫn cho toàn công ty',
                    icon: BookOpen,
                    btnClass: 'bg-amber-600 hover:bg-amber-700',
                  },
                ].map((dest) => {
                  const Icon = dest.icon;
                  const busy = busyAction === dest.id;
                  return (
                    <div
                      key={dest.id}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                          <Icon className="w-4 h-4 text-slate-700 dark:text-slate-200" />
                          <div className="text-xs font-bold text-slate-900 dark:text-white">
                            {dest.title}
                          </div>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                          {dest.desc}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!targetDoc || Boolean(busyAction)}
                        onClick={() => void handlePushToErp(dest.id)}
                        className={`w-full py-2 px-3 rounded-lg text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 ${dest.btnClass}`}
                      >
                        {busy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <ArrowUpFromLine className="w-3.5 h-3.5" />
                        )}
                        <span>Đồng bộ ngay</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'logs' && (
            <div className="space-y-2">
              {syncLogs.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500">
                  Chưa có lịch sử đồng bộ nào. Hãy kéo dữ liệu ERP hoặc đẩy tài liệu VinaOffice sang ERP!
                </div>
              ) : (
                syncLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            log.direction === 'pull_from_erp'
                              ? 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                              : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {log.direction === 'pull_from_erp' ? 'ERP → VinaOffice' : 'VinaOffice → ERP'}
                        </span>
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {log.docTitle}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300">
                        {log.summary}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                        {log.actor}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {new Date(log.timestamp).toLocaleString('vi-VN')}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
