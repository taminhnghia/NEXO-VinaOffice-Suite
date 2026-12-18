import { sanitizeDocumentHtml } from '../utils/sanitizeHtml';
import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  FileText,
  Network,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { AppLanguage, CellStyle, ExcelPayload, WordPayload } from '../types';

function escapeHtml(s: string): string {
  return (s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildExcelPayload(sheetName: string, rows: string[][]): ExcelPayload {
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
        name: sheetName.slice(0, 28) || 'BanGiao',
        colCount: Math.max(8, (rows[0]?.length || 5) + 2),
        cells,
        styles,
        colWidths: { A: 70, B: 230, C: 140, D: 150, E: 190 },
        rowHeights: {},
        freezeRow1: true,
      },
    ],
  };
}

// ============================================================================
// 3. 3-PARTY WORK & ASSET HANDOVER PROTOCOL GENERATOR (0đ)
// ============================================================================
interface HandoverRow {
  id: string;
  category: 'task' | 'account' | 'asset';
  item: string;
  status: string;
  note: string;
}

export const HandoverProtocolModal: React.FC<{
  lang: AppLanguage;
  onClose: () => void;
  onInsertHtml?: (html: string) => void;
  onCreateWordDoc?: (title: string, payload: WordPayload, folder?: string) => void;
  onCreateExcelDoc?: (title: string, payload: ExcelPayload, folder?: string) => void;
}> = ({ lang, onClose, onInsertHtml, onCreateWordDoc, onCreateExcelDoc }) => {
  const isVi = lang === 'vi';
  const [orgName, setOrgName] = useState('CÔNG TY CỔ PHẦN VINAOFFICE VIỆT NAM');
  const [reason, setReason] = useState<'resign' | 'transfer' | 'leave'>('resign');
  const [handoverDate, setHandoverDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [fromName, setFromName] = useState('Nguyễn Văn Hùng – Chuyên viên Kinh doanh');
  const [toName, setToName] = useState('Trần Thị Ngọc Lan – Chuyên viên Kinh doanh');
  const [managerName, setManagerName] = useState('Lê Minh Đức – Trưởng phòng Kinh doanh');
  const [rows, setRows] = useState<HandoverRow[]>([
    { id: 'h1', category: 'task', item: 'Hợp đồng cung cấp giải pháp cho Công ty Alpha (giai đoạn nghiệm thu)', status: 'Đang thực hiện (80%)', note: 'Hạn xuất hóa đơn 25/05' },
    { id: 'h2', category: 'task', item: 'Danh sách 42 khách hàng tiềm năng Quý 2 trên CRM', status: 'Đã bàn giao file', note: 'Đính kèm VinaSheet KH_Q2' },
    { id: 'h3', category: 'account', item: 'Email doanh nghiệp & Thư mục Drive dự án Kinh doanh', status: 'Đã chuyển quyền sở hữu', note: 'IT thu hồi sau 17h ngày bàn giao' },
    { id: 'h4', category: 'asset', item: 'Laptop Dell Latitude 5440 (Mã TS: VO-LT-042) + Sạc zin', status: 'Hoạt động tốt (95%)', note: 'Đã xóa dữ liệu cá nhân' },
    { id: 'h5', category: 'asset', item: 'Thẻ ra vào văn phòng & Chìa khóa tủ hồ sơ tầng 5', status: 'Đầy đủ nguyên vẹn', note: 'Giao trực tiếp HCNS' },
  ]);

  const reasonLabel =
    reason === 'resign'
      ? 'Nghỉ việc / Chấm dứt Hợp đồng Lao động'
      : reason === 'transfer'
      ? 'Luân chuyển / Thay đổi vị trí công tác'
      : 'Nghỉ phép dài ngày / Thai sản';

  const updateRow = (id: string, patch: Partial<HandoverRow>) => {
    setRows((p) => p.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const addRow = (category: HandoverRow['category']) => {
    setRows((p) => [
      ...p,
      {
        id: `h_${Date.now()}`,
        category,
        item: category === 'task' ? 'Đầu việc đang phụ trách' : category === 'account' ? 'Tài khoản / Hồ sơ số' : 'Thiết bị / Tài sản vật chất',
        status: 'Đã bàn giao đầy đủ',
        note: '',
      },
    ]);
  };

  const buildHandoverHtml = () => {
    const renderSection = (title: string, cat: HandoverRow['category']) => {
      const list = rows.filter((r) => r.category === cat);
      const body = list.length
        ? list
            .map(
              (r, i) => `
          <tr>
            <td style="border:1px solid #94a3b8;padding:6px;text-align:center;">${i + 1}</td>
            <td style="border:1px solid #94a3b8;padding:6px;">${escapeHtml(r.item)}</td>
            <td style="border:1px solid #94a3b8;padding:6px;">${escapeHtml(r.status)}</td>
            <td style="border:1px solid #94a3b8;padding:6px;">${escapeHtml(r.note)}</td>
          </tr>`
            )
            .join('')
        : `<tr><td colspan="4" style="border:1px solid #94a3b8;padding:6px;text-align:center;color:#64748b;">Không có hạng mục bàn giao</td></tr>`;
      return `
        <h3 style="font-size:11.5pt;margin:12px 0 6px 0;">${title}</h3>
        <table style="width:100%;border-collapse:collapse;font-size:10.5pt;">
          <thead>
            <tr style="background:#f1f5f9;">
              <th style="border:1px solid #94a3b8;padding:6px;width:38px;">STT</th>
              <th style="border:1px solid #94a3b8;padding:6px;text-align:left;">Nội dung / Tài sản bàn giao</th>
              <th style="border:1px solid #94a3b8;padding:6px;width:140px;text-align:left;">Tình trạng</th>
              <th style="border:1px solid #94a3b8;padding:6px;width:165px;text-align:left;">Ghi chú / Hạn xử lý</th>
            </tr>
          </thead>
          <tbody>${body}</tbody>
        </table>
      `;
    };

    return `
      <table style="width:100%;border-collapse:collapse;margin-bottom:12px;">
        <tr>
          <td style="width:45%;text-align:center;font-size:11pt;"><strong>${escapeHtml(orgName)}</strong></td>
          <td style="width:55%;text-align:center;font-size:11pt;"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/><strong><u>Độc lập - Tự do - Hạnh phúc</u></strong></td>
        </tr>
      </table>

      <h2 style="text-align:center;font-size:14pt;margin:10px 0 4px 0;">BIÊN BẢN BÀN GIAO CÔNG VIỆC VÀ TÀI SẢN</h2>
      <p style="text-align:center;font-style:italic;margin:0 0 12px 0;">Ngày lập: ${escapeHtml(handoverDate)} · Lý do: ${escapeHtml(reasonLabel)}</p>

      <div style="border:1px solid #cbd5e1;border-radius:6px;padding:10px;background:#f8fafc;font-size:10.5pt;margin-bottom:10px;">
        <p style="margin:2px 0;"><strong>1. Bên giao (Người bàn giao):</strong> ${escapeHtml(fromName)}</p>
        <p style="margin:2px 0;"><strong>2. Bên nhận (Người tiếp nhận):</strong> ${escapeHtml(toName)}</p>
        <p style="margin:2px 0;"><strong>3. Người chứng kiến / Quản lý trực tiếp:</strong> ${escapeHtml(managerName)}</p>
      </div>

      ${renderSection('I. CÔNG VIỆC, DỰ ÁN & KHÁCH HÀNG ĐANG PHỤ TRÁCH', 'task')}
      ${renderSection('II. HỒ SƠ, TÀI LIỆU SỐ & TÀI KHOẢN HỆ THỐNG', 'account')}
      ${renderSection('III. THIẾT BỊ, CÔNG CỤ DỤNG CỤ & TÀI SẢN CÔNG TY', 'asset')}

      <p style="margin-top:12px;font-size:10.5pt;">Hai bên xác nhận toàn bộ nội dung công việc, hồ sơ và tài sản nêu trên đã được bàn giao đầy đủ, đúng hiện trạng. Biên bản được lập thành 03 bản có giá trị như nhau (Bên giao giữ 01 bản, Bên nhận giữ 01 bản, Phòng HCNS lưu 01 bản).</p>

      <table style="width:100%;border-collapse:collapse;margin-top:18px;text-align:center;font-size:10.5pt;">
        <tr>
          <td style="width:33%;"><strong>BÊN GIAO</strong><br/><em>(Ký, ghi rõ họ tên)</em><br/><br/><br/><br/></td>
          <td style="width:33%;"><strong>BÊN NHẬN</strong><br/><em>(Ký, ghi rõ họ tên)</em><br/><br/><br/><br/></td>
          <td style="width:34%;"><strong>QUẢN LÝ XÁC NHẬN</strong><br/><em>(Ký, ghi rõ họ tên)</em><br/><br/><br/><br/></td>
        </tr>
      </table>
    `;
  };

  const handleExportExcel = () => {
    if (!onCreateExcelDoc) return;
    const catName = (c: HandoverRow['category']) =>
      c === 'task' ? 'Công việc' : c === 'account' ? 'Tài khoản / Hồ sơ' : 'Tài sản / Thiết bị';
    const sheetRows: string[][] = [
      ['STT', 'Nhóm bàn giao', 'Nội dung / Thiết bị', 'Tình trạng', 'Ghi chú'],
      ...rows.map((r, i) => [String(i + 1), catName(r.category), r.item, r.status, r.note]),
    ];
    onCreateExcelDoc(`Danh mục Bàn giao - ${fromName.split('–')[0].trim()}`, buildExcelPayload('DanhMucBanGiao', sheetRows), 'Hành chính Nhân sự');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center">
              <ClipboardCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Biên bản Bàn giao Công việc & Tài sản 3 bên (0đ)' : '3-Party Work & Asset Handover Protocol (0đ)'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isVi ? 'Phục vụ nghỉ việc, chuyển vị trí hoặc nghỉ dài ngày — đầy đủ 3 bảng Công việc · Tài khoản · Thiết bị.' : 'Structured handover covering active tasks, digital accounts & company equipment.'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Công ty / Đơn vị' : 'Company'}</label>
              <input value={orgName} onChange={(e) => setOrgName(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Lý do bàn giao' : 'Reason'}</label>
              <select value={reason} onChange={(e) => setReason(e.target.value as 'resign' | 'transfer' | 'leave')} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs">
                <option value="resign">{isVi ? 'Nghỉ việc / Chấm dứt HĐLĐ' : 'Offboarding / Resignation'}</option>
                <option value="transfer">{isVi ? 'Luân chuyển / Đổi vị trí' : 'Role Transfer'}</option>
                <option value="leave">{isVi ? 'Nghỉ phép dài ngày / Thai sản' : 'Extended / Parental Leave'}</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Ngày bàn giao' : 'Handover Date'}</label>
              <input type="date" value={handoverDate} onChange={(e) => setHandoverDate(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Bên giao (Người bàn giao)' : 'Outgoing Staff'}</label>
              <input value={fromName} onChange={(e) => setFromName(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Bên nhận (Người tiếp nhận)' : 'Incoming Staff'}</label>
              <input value={toName} onChange={(e) => setToName(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Quản lý trực tiếp xác nhận' : 'Supervising Manager'}</label>
              <input value={managerName} onChange={(e) => setManagerName(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => addRow('task')} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-semibold">
              <Plus className="w-3.5 h-3.5" />
              <span>{isVi ? 'Thêm Công việc' : 'Add Task'}</span>
            </button>
            <button type="button" onClick={() => addRow('account')} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-semibold">
              <Plus className="w-3.5 h-3.5" />
              <span>{isVi ? 'Thêm Tài khoản / Hồ sơ' : 'Add Account'}</span>
            </button>
            <button type="button" onClick={() => addRow('asset')} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 text-xs font-semibold">
              <Plus className="w-3.5 h-3.5" />
              <span>{isVi ? 'Thêm Thiết bị / Tài sản' : 'Add Asset'}</span>
            </button>
          </div>

          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 text-[11px] text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <th className="p-2 w-32 text-left">{isVi ? 'Phân nhóm' : 'Category'}</th>
                  <th className="p-2 text-left">{isVi ? 'Nội dung bàn giao' : 'Item'}</th>
                  <th className="p-2 w-40 text-left">{isVi ? 'Tình trạng' : 'Status'}</th>
                  <th className="p-2 w-44 text-left">{isVi ? 'Ghi chú' : 'Notes'}</th>
                  <th className="p-2 w-9" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="p-1.5">
                      <select value={r.category} onChange={(e) => updateRow(r.id, { category: e.target.value as HandoverRow['category'] })} className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs">
                        <option value="task">{isVi ? 'Công việc' : 'Task'}</option>
                        <option value="account">{isVi ? 'Tài khoản/Hồ sơ' : 'Account'}</option>
                        <option value="asset">{isVi ? 'Thiết bị/Tài sản' : 'Asset'}</option>
                      </select>
                    </td>
                    <td className="p-1.5">
                      <input value={r.item} onChange={(e) => updateRow(r.id, { item: e.target.value })} className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
                    </td>
                    <td className="p-1.5">
                      <input value={r.status} onChange={(e) => updateRow(r.id, { status: e.target.value })} className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
                    </td>
                    <td className="p-1.5">
                      <input value={r.note} onChange={(e) => updateRow(r.id, { note: e.target.value })} className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
                    </td>
                    <td className="p-1.5 text-center">
                      <button type="button" onClick={() => setRows((p) => p.filter((x) => x.id !== r.id))} className="p-1 text-slate-400 hover:text-rose-600">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex flex-wrap items-center justify-end gap-2">
          {onCreateExcelDoc && (
            <button type="button" onClick={handleExportExcel} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{isVi ? 'Xuất Danh mục VinaSheet' : 'Export VinaSheet'}</span>
            </button>
          )}
          {onInsertHtml && (
            <button
              type="button"
              onClick={() => {
                onInsertHtml(buildHandoverHtml());
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isVi ? 'Chèn vào VinaDoc' : 'Insert into VinaDoc'}</span>
            </button>
          )}
          {onCreateWordDoc && (
            <button
              type="button"
              onClick={() => {
                onCreateWordDoc(
                  `Biên bản Bàn giao - ${fromName.split('–')[0].trim()}`,
                  {
                    html: buildHandoverHtml(),
                    fontFamily: 'Times New Roman',
                    pageSize: 'A4',
                    orientation: 'portrait',
                    margins: 'vn_official',
                    lineSpacing: 1.4,
                    headerText: '',
                    footerText: '',
                    zoom: 100,
                  },
                  'Hành chính Nhân sự'
                );
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isVi ? 'Tạo Biên bản VinaDoc' : 'Create Handover VinaDoc'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 4. ORG CHART SVG BUILDER & RACI RESPONSIBILITY MATRIX (0đ)
// ============================================================================
type RaciCode = '' | 'R' | 'A' | 'C' | 'I';

const RACI_CYCLE: RaciCode[] = ['', 'R', 'A', 'C', 'I'];
const RACI_STYLES: Record<RaciCode, { bg: string; fg: string; label: string }> = {
  '': { bg: '#f8fafc', fg: '#94a3b8', label: '—' },
  R: { bg: '#dbeafe', fg: '#1d4ed8', label: 'R' },
  A: { bg: '#fee2e2', fg: '#b91c1c', label: 'A' },
  C: { bg: '#fef3c7', fg: '#b45309', label: 'C' },
  I: { bg: '#dcfce7', fg: '#15803d', label: 'I' },
};

interface OrgBranch {
  id: string;
  dept: string;
  lead: string;
  members: string;
}

export const OrgChartAndRaciModal: React.FC<{
  lang: AppLanguage;
  onClose: () => void;
  onInsertHtml?: (html: string) => void;
  onCreateWordDoc?: (title: string, payload: WordPayload, folder?: string) => void;
  onCreateExcelDoc?: (title: string, payload: ExcelPayload, folder?: string) => void;
}> = ({ lang, onClose, onInsertHtml, onCreateWordDoc, onCreateExcelDoc }) => {
  const isVi = lang === 'vi';
  const [tab, setTab] = useState<'org' | 'raci'>('org');

  // Org Chart State
  const [orgTitle, setOrgTitle] = useState('SƠ ĐỒ TỔ CHỨC CÔNG TY CỔ PHẦN VINAOFFICE');
  const [ceoTitle, setCeoTitle] = useState('TỔNG GIÁM ĐỐC');
  const [ceoName, setCeoName] = useState('Nguyễn Minh Tuấn');
  const [branches, setBranches] = useState<OrgBranch[]>([
    { id: 'b1', dept: 'Khối Kinh doanh', lead: 'Trần Quốc Bảo', members: 'Bán hàng B2B\nChăm sóc KH\nMarketing' },
    { id: 'b2', dept: 'Khối Công nghệ', lead: 'Lê Hoàng Nam', members: 'Phát triển SP\nVận hành Cloud\nKiểm thử QA' },
    { id: 'b3', dept: 'Tài chính - Kế toán', lead: 'Phạm Thu Hà', members: 'Kế toán Tổng hợp\nThuế & Hóa đơn' },
    { id: 'b4', dept: 'Hành chính Nhân sự', lead: 'Đỗ Ngọc Anh', members: 'Tuyển dụng & C&B\nVăn thư Pháp chế' },
  ]);

  // RACI Matrix State
  const [raciTitle, setRaciTitle] = useState('MA TRẬN PHÂN CÔNG TRÁCH NHIỆM (RACI) – DỰ ÁN TRIỂN KHAI ERP');
  const [roles, setRoles] = useState<string[]>(['Giám đốc', 'PM Dự án', 'Kỹ thuật/IT', 'Kế toán', 'HCNS']);
  const [tasks, setTasks] = useState<{ id: string; name: string; cells: RaciCode[] }[]>([
    { id: 't1', name: 'Phê duyệt ngân sách & phạm vi dự án', cells: ['A', 'R', 'C', 'C', 'I'] },
    { id: 't2', name: 'Khảo sát quy trình & chuẩn hóa biểu mẫu', cells: ['I', 'A', 'R', 'C', 'C'] },
    { id: 't3', name: 'Cài đặt hệ thống, phân quyền & bảo mật', cells: ['I', 'C', 'A', 'I', 'I'] },
    { id: 't4', name: 'Nghiệm thu, đối chiếu chứng từ thanh toán', cells: ['A', 'R', 'C', 'R', 'I'] },
    { id: 't5', name: 'Đào tạo nhân sự & ban hành quy định sử dụng', cells: ['I', 'C', 'R', 'I', 'A'] },
  ]);

  const missingACount = useMemo(
    () => tasks.filter((t) => t.cells.filter((c) => c === 'A').length !== 1).length,
    [tasks]
  );

  const orgSvgString = useMemo(() => {
    const cols = Math.max(1, branches.length);
    const cardW = 166;
    const gap = 18;
    const width = Math.max(660, cols * cardW + (cols + 1) * gap);
    const maxMembers = Math.max(
      1,
      ...branches.map((b) => b.members.split('\n').map((s) => s.trim()).filter(Boolean).length)
    );
    const height = 215 + maxMembers * 34;
    const topX = width / 2;
    const palette = ['#2563eb', '#0d9488', '#d97706', '#7c3aed', '#e11d48'];

    const colCenters = branches.map((_, i) => gap + i * (cardW + gap) + cardW / 2);
    const firstX = colCenters[0] ?? topX;
    const lastX = colCenters[colCenters.length - 1] ?? topX;

    const branchSvg = branches
      .map((b, i) => {
        const cx = colCenters[i];
        const x = cx - cardW / 2;
        const color = palette[i % palette.length];
        const mems = b.members.split('\n').map((s) => s.trim()).filter(Boolean);
        const memSvg = mems
          .map(
            (m, mi) => `
          <line x1="${cx}" y1="${178 + mi * 34 - 8}" x2="${cx}" y2="${178 + mi * 34}" stroke="#94a3b8" stroke-width="1.5"/>
          <rect x="${x + 8}" y="${178 + mi * 34}" width="${cardW - 16}" height="26" rx="6" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>
          <text x="${cx}" y="${195 + mi * 34}" text-anchor="middle" font-family="Arial,sans-serif" font-size="11" fill="#334155">${escapeHtml(m.slice(0, 24))}</text>`
          )
          .join('');
        return `
          <line x1="${cx}" y1="98" x2="${cx}" y2="118" stroke="#64748b" stroke-width="1.8"/>
          <rect x="${x}" y="118" width="${cardW}" height="52" rx="10" fill="#ffffff" stroke="${color}" stroke-width="2"/>
          <rect x="${x}" y="118" width="${cardW}" height="18" rx="8" fill="${color}"/>
          <text x="${cx}" y="131" text-anchor="middle" font-family="Arial,sans-serif" font-size="10.5" font-weight="700" fill="#ffffff">${escapeHtml(b.dept.slice(0, 22))}</text>
          <text x="${cx}" y="154" text-anchor="middle" font-family="Arial,sans-serif" font-size="11.5" font-weight="700" fill="#0f172a">${escapeHtml(b.lead.slice(0, 22))}</text>
          ${memSvg}
        `;
      })
      .join('');

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" style="max-width:100%;height:auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;">
      <rect x="${topX - 115}" y="18" width="230" height="56" rx="12" fill="#0f172a"/>
      <text x="${topX}" y="40" text-anchor="middle" font-family="Arial,sans-serif" font-size="11" font-weight="700" fill="#93c5fd">${escapeHtml(ceoTitle.slice(0, 30))}</text>
      <text x="${topX}" y="60" text-anchor="middle" font-family="Arial,sans-serif" font-size="13" font-weight="700" fill="#ffffff">${escapeHtml(ceoName.slice(0, 28))}</text>
      <line x1="${topX}" y1="74" x2="${topX}" y2="98" stroke="#64748b" stroke-width="2"/>
      <line x1="${firstX}" y1="98" x2="${lastX}" y2="98" stroke="#64748b" stroke-width="2"/>
      ${branchSvg}
    </svg>`;
  }, [ceoTitle, ceoName, branches]);

  const buildOrgHtml = () => `
    <h2 style="text-align:center;font-size:14pt;margin-bottom:10px;">${escapeHtml(orgTitle)}</h2>
    <div style="text-align:center;margin:10px 0 14px 0;">${orgSvgString}</div>
  `;

  const buildRaciHtml = () => {
    const headerCols = roles.map((r) => `<th style="border:1px solid #94a3b8;padding:6px;text-align:center;">${escapeHtml(r)}</th>`).join('');
    const bodyRows = tasks
      .map((t, i) => {
        const tds = roles
          .map((_, ci) => {
            const code = t.cells[ci] || '';
            const st = RACI_STYLES[code];
            return `<td style="border:1px solid #94a3b8;padding:6px;text-align:center;background:${st.bg};color:${st.fg};font-weight:700;">${st.label}</td>`;
          })
          .join('');
        return `<tr><td style="border:1px solid #94a3b8;padding:6px;text-align:center;">${i + 1}</td><td style="border:1px solid #94a3b8;padding:6px;">${escapeHtml(t.name)}</td>${tds}</tr>`;
      })
      .join('');
    return `
      <h2 style="text-align:center;font-size:13.5pt;margin-bottom:8px;">${escapeHtml(raciTitle)}</h2>
      <p style="font-size:9.5pt;color:#475569;text-align:center;margin-bottom:10px;"><strong>R</strong> (Responsible – Thực hiện) · <strong>A</strong> (Accountable – Chịu trách nhiệm duyệt) · <strong>C</strong> (Consulted – Tham vấn) · <strong>I</strong> (Informed – Nhận thông báo)</p>
      <table style="width:100%;border-collapse:collapse;font-size:10.5pt;">
        <thead><tr style="background:#f1f5f9;"><th style="border:1px solid #94a3b8;padding:6px;width:36px;">STT</th><th style="border:1px solid #94a3b8;padding:6px;text-align:left;">Đầu việc / Hạng mục</th>${headerCols}</tr></thead>
        <tbody>${bodyRows}</tbody>
      </table>
    `;
  };

  const downloadSvg = () => {
    const blob = new Blob([orgSvgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'so-do-to-chuc.svg';
    a.click();
    URL.revokeObjectURL(url);
  };

  const cycleRaci = (taskId: string, roleIdx: number) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t;
        const nextCells = [...t.cells];
        const curr = nextCells[roleIdx] || '';
        const idx = RACI_CYCLE.indexOf(curr);
        nextCells[roleIdx] = RACI_CYCLE[(idx + 1) % RACI_CYCLE.length];
        return { ...t, cells: nextCells };
      })
    );
  };

  const handleExportRaciExcel = () => {
    if (!onCreateExcelDoc) return;
    const rows: string[][] = [
      ['STT', 'Đầu việc / Hạng mục', ...roles],
      ...tasks.map((t, i) => [String(i + 1), t.name, ...roles.map((_, ci) => t.cells[ci] || '')]),
    ];
    onCreateExcelDoc('Ma trận RACI Phân công', buildExcelPayload('MaTranRACI', rows), 'Quản trị Dự án');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 flex items-center justify-center">
              <Network className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Sơ đồ Tổ chức (SVG) & Ma trận Phân công RACI (0đ)' : 'Org Chart SVG & RACI Responsibility Matrix (0đ)'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isVi ? 'Dựng sơ đồ bộ máy sắc nét & bảng RACI chuẩn màu chèn thẳng vào VinaDoc / VinaSlide.' : 'Build vector org charts & color-coded RACI tables for VinaDoc & VinaSlide.'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pt-3 flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <button
            type="button"
            onClick={() => setTab('org')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold ${tab === 'org' ? 'bg-violet-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}`}
          >
            {isVi ? '1. Sơ đồ Tổ chức (SVG)' : '1. Org Chart (SVG)'}
          </button>
          <button
            type="button"
            onClick={() => setTab('raci')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold ${tab === 'raci' ? 'bg-violet-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}`}
          >
            {isVi ? '2. Ma trận Phân công RACI' : '2. RACI Matrix'}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {tab === 'org' ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input value={orgTitle} onChange={(e) => setOrgTitle(e.target.value)} placeholder="Tiêu đề sơ đồ" className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
                <input value={ceoTitle} onChange={(e) => setCeoTitle(e.target.value)} placeholder="Chức danh cấp cao nhất" className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
                <input value={ceoName} onChange={(e) => setCeoName(e.target.value)} placeholder="Tên lãnh đạo" className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{isVi ? `Các Khối / Phòng ban (${branches.length})` : `Departments (${branches.length})`}</span>
                {branches.length < 5 && (
                  <button
                    type="button"
                    onClick={() => setBranches((p) => [...p, { id: `b_${Date.now()}`, dept: 'Phòng ban mới', lead: 'Trưởng phòng', members: 'Nhóm 1\nNhóm 2' }])}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-600 text-white text-[11px] font-semibold"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{isVi ? 'Thêm Phòng' : 'Add Dept'}</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {branches.map((b) => (
                  <div key={b.id} className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-1.5">
                    <div className="flex items-center justify-between gap-1">
                      <input value={b.dept} onChange={(e) => setBranches((p) => p.map((x) => (x.id === b.id ? { ...x, dept: e.target.value } : x)))} className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold" />
                      {branches.length > 2 && (
                        <button type="button" onClick={() => setBranches((p) => p.filter((x) => x.id !== b.id))} className="p-1 text-slate-400 hover:text-rose-600">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <input value={b.lead} onChange={(e) => setBranches((p) => p.map((x) => (x.id === b.id ? { ...x, lead: e.target.value } : x)))} placeholder="Trưởng bộ phận" className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
                    <textarea rows={3} value={b.members} onChange={(e) => setBranches((p) => p.map((x) => (x.id === b.id ? { ...x, members: e.target.value } : x)))} placeholder="Nhóm con (mỗi dòng 1 nhóm)" className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px]" />
                  </div>
                ))}
              </div>

              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white overflow-x-auto" dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(orgSvgString) }} />
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input value={raciTitle} onChange={(e) => setRaciTitle(e.target.value)} className="flex-1 min-w-[240px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold" />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTasks((p) => [...p, { id: `t_${Date.now()}`, name: 'Đầu việc mới', cells: roles.map(() => '' as RaciCode) }])}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-600 text-white text-xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isVi ? 'Thêm đầu việc' : 'Add Task'}</span>
                  </button>
                  {roles.length < 7 && (
                    <button
                      type="button"
                      onClick={() => {
                        setRoles((r) => [...r, `Vai trò ${r.length + 1}`]);
                        setTasks((ts) => ts.map((t) => ({ ...t, cells: [...t.cells, ''] })));
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isVi ? 'Thêm vai trò' : 'Add Role'}</span>
                    </button>
                  )}
                </div>
              </div>

              {missingACount > 0 && (
                <div className="px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    {isVi
                      ? `Lưu ý quản trị: Có ${missingACount} đầu việc chưa có đúng 1 người chịu trách nhiệm phê duyệt duy nhất (A). Bấm vào ô để đổi R / A / C / I.`
                      : `${missingACount} task(s) should have exactly one Accountable (A). Click cells to cycle R / A / C / I.`}
                  </span>
                </div>
              )}

              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800">
                      <th className="p-2 text-left">{isVi ? 'Đầu việc / Hạng mục (bấm ô để đổi R/A/C/I)' : 'Deliverable / Task'}</th>
                      {roles.map((r, ri) => (
                        <th key={ri} className="p-1.5 w-24 text-center">
                          <input
                            value={r}
                            onChange={(e) => setRoles((prev) => prev.map((x, idx) => (idx === ri ? e.target.value : x)))}
                            className="w-full px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px] text-center font-semibold"
                          />
                        </th>
                      ))}
                      <th className="p-2 w-9" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {tasks.map((t) => (
                      <tr key={t.id}>
                        <td className="p-1.5">
                          <input
                            value={t.name}
                            onChange={(e) => setTasks((p) => p.map((x) => (x.id === t.id ? { ...x, name: e.target.value } : x)))}
                            className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                          />
                        </td>
                        {roles.map((_, ri) => {
                          const code = t.cells[ri] || '';
                          const st = RACI_STYLES[code];
                          return (
                            <td key={ri} className="p-1.5 text-center">
                              <button
                                type="button"
                                onClick={() => cycleRaci(t.id, ri)}
                                style={{ backgroundColor: st.bg, color: st.fg }}
                                className="w-11 h-8 rounded-lg font-extrabold text-xs border border-slate-200/80 hover:opacity-85 transition-opacity"
                              >
                                {st.label}
                              </button>
                            </td>
                          );
                        })}
                        <td className="p-1.5 text-center">
                          <button type="button" onClick={() => setTasks((p) => p.filter((x) => x.id !== t.id))} className="p-1 text-slate-400 hover:text-rose-600">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex flex-wrap items-center justify-end gap-2">
          {tab === 'org' && (
            <button type="button" onClick={downloadSvg} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold">
              <Download className="w-3.5 h-3.5" />
              <span>{isVi ? 'Tải ảnh vector SVG' : 'Download SVG'}</span>
            </button>
          )}
          {tab === 'raci' && onCreateExcelDoc && (
            <button type="button" onClick={handleExportRaciExcel} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{isVi ? 'Xuất RACI sang VinaSheet' : 'Export RACI VinaSheet'}</span>
            </button>
          )}
          {onInsertHtml && (
            <button
              type="button"
              onClick={() => {
                onInsertHtml(tab === 'org' ? buildOrgHtml() : buildRaciHtml());
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isVi ? 'Chèn vào VinaDoc' : 'Insert into VinaDoc'}</span>
            </button>
          )}
          {onCreateWordDoc && (
            <button
              type="button"
              onClick={() => {
                onCreateWordDoc(
                  tab === 'org' ? orgTitle : raciTitle,
                  {
                    html: tab === 'org' ? buildOrgHtml() : buildRaciHtml(),
                    fontFamily: 'Times New Roman',
                    pageSize: 'A4',
                    orientation: tab === 'org' ? 'landscape' : 'portrait',
                    margins: 'normal',
                    lineSpacing: 1.35,
                    headerText: '',
                    footerText: '',
                    zoom: 100,
                  },
                  'Quản trị & Tổ chức'
                );
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isVi ? 'Tạo VinaDoc mới' : 'Create VinaDoc'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
