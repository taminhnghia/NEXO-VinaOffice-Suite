import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Layers,
  Play,
  Plus,
  Sparkles,
  Trash2,
  Workflow,
  X,
} from 'lucide-react';
import type { AppLanguage, ExcelPayload, WordPayload } from '../types';
import { getActiveBrandKit } from '../utils/brandKitStore';

interface VinaAutomateModalProps {
  lang: AppLanguage;
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
  onCreateExcelDoc: (title: string, payload: ExcelPayload, folder?: string) => void;
  onClose: () => void;
}

type WorkflowPresetId = 'contract_pipeline' | 'quote_revenue' | 'meeting_sprint' | 'payment_voucher';

interface CustomWorkflowDef {
  id: string;
  name: string;
  preset: WorkflowPresetId;
  defaultFolder: string;
  createDoc: boolean;
  createSheet: boolean;
  createdAt: number;
}

const CUSTOM_WORKFLOWS_KEY = 'vinaoffice_automate_workflows_v1';

interface PresetMeta {
  id: WorkflowPresetId;
  titleVi: string;
  titleEn: string;
  descVi: string;
  descEn: string;
  folder: string;
  stepsVi: string[];
  stepsEn: string[];
}

const PRESETS: PresetMeta[] = [
  {
    id: 'contract_pipeline',
    titleVi: 'Khách hàng mới → Hợp đồng VinaDoc + Sổ theo dõi VinaSheet',
    titleEn: 'New Client → VinaDoc Contract + VinaSheet Tracker',
    descVi: 'Nhập thông tin đối tác một lần để sinh đồng thời Hợp đồng dịch vụ chuẩn NĐ 30 và Bảng theo dõi thanh toán.',
    descEn: 'Enter partner info once to generate both a compliant service contract and payment tracker sheet.',
    folder: 'VinaAutomate · Hợp đồng',
    stepsVi: ['1. Nhập dữ liệu khách hàng', '2. Áp dụng Brand Kit công ty', '3. Sinh Hợp đồng VinaDoc NĐ 30', '4. Tạo Sổ theo dõi VinaSheet'],
    stepsEn: ['1. Capture client fields', '2. Apply Company Brand Kit', '3. Generate VinaDoc Contract', '4. Create VinaSheet Tracker'],
  },
  {
    id: 'quote_revenue',
    titleVi: 'Yêu cầu báo giá → Báo giá VinaDoc + Bảng tính Doanh thu',
    titleEn: 'Quote Request → VinaDoc Proposal + Revenue Sheet',
    descVi: 'Tự động tính VAT 8%/10%, lập Thư báo giá chuyên nghiệp kèm bảng tính doanh thu có công thức =SUM().',
    descEn: 'Auto-compute VAT, build a branded quotation doc and formula-driven revenue sheet.',
    folder: 'VinaAutomate · Kinh doanh',
    stepsVi: ['1. Nhập hạng mục & đơn giá', '2. Tính VAT & tổng tự động', '3. Xuất Thư báo giá VinaDoc', '4. Xuất Bảng tính VinaSheet'],
    stepsEn: ['1. Input items & pricing', '2. Auto-calculate VAT & total', '3. Generate VinaDoc Quote', '4. Generate VinaSheet P&L'],
  },
  {
    id: 'meeting_sprint',
    titleVi: 'Ghi chú họp → Biên bản VinaDoc + Bảng giao việc VinaSheet',
    titleEn: 'Meeting Notes → VinaDoc Minutes + Action Tracker',
    descVi: 'Chuyển các gạch đầu dòng sau cuộc họp thành Biên bản cuộc họp chính thức và Bảng phân công hạn chót.',
    descEn: 'Convert meeting bullet points into formal minutes and an actionable task spreadsheet.',
    folder: 'VinaAutomate · Điều hành',
    stepsVi: ['1. Nhập nội dung & đầu việc', '2. Tách người phụ trách & hạn', '3. Tạo Biên bản họp VinaDoc', '4. Tạo Bảng giao việc VinaSheet'],
    stepsEn: ['1. Paste agenda & actions', '2. Extract owners & deadlines', '3. Build VinaDoc Minutes', '4. Build VinaSheet Task Grid'],
  },
  {
    id: 'payment_voucher',
    titleVi: 'Đề nghị chi → Tờ trình VinaDoc + Nhật ký Chi phí VinaSheet',
    titleEn: 'Expense Claim → Approval Doc + Cost Ledger',
    descVi: 'Chuẩn hóa quy trình thanh toán nội bộ: sinh Tờ trình đề nghị thanh toán kèm Sổ theo dõi ngân sách.',
    descEn: 'Standardize internal disbursement with an approval memo and budget tracking ledger.',
    folder: 'VinaAutomate · Tài chính',
    stepsVi: ['1. Nhập khoản chi & chứng từ', '2. Đính kèm thông tin thụ hưởng', '3. Sinh Đề nghị chi VinaDoc', '4. Tạo Sổ chi phí VinaSheet'],
    stepsEn: ['1. Enter expense & voucher', '2. Attach beneficiary info', '3. Generate Approval Doc', '4. Create Cost Sheet'],
  },
];

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtVnd(n: number): string {
  return new Intl.NumberFormat('vi-VN').format(Math.round(n));
}

export const VinaAutomateModal: React.FC<VinaAutomateModalProps> = ({
  lang,
  onCreateWordDoc,
  onCreateExcelDoc,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const brandKit = useMemo(() => getActiveBrandKit(), []);

  const [selectedPreset, setSelectedPreset] = useState<WorkflowPresetId>('contract_pipeline');
  const [enableDoc, setEnableDoc] = useState(true);
  const [enableSheet, setEnableSheet] = useState(true);
  const [customWorkflows, setCustomWorkflows] = useState<CustomWorkflowDef[]>(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_WORKFLOWS_KEY);
      return raw ? (JSON.parse(raw) as CustomWorkflowDef[]) : [];
    } catch {
      return [];
    }
  });
  const [newFlowName, setNewFlowName] = useState('');

  // Dynamic input fields
  const [partnerName, setPartnerName] = useState('Công ty Cổ phần Thương mại Minh Phát');
  const [partnerTax, setPartnerTax] = useState('0316543210');
  const [partnerRep, setPartnerRep] = useState('Trần Quốc Bảo');
  const [projectTitle, setProjectTitle] = useState('Triển khai gói chuyển đổi số văn phòng Q2');
  const [amountVnd, setAmountVnd] = useState('45000000');
  const [vatPct, setVatPct] = useState('8');
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date(Date.now() + 14 * 86400_000);
    return d.toISOString().slice(0, 10);
  });
  const [notesList, setNotesList] = useState(
    'Hoàn thiện hồ sơ kỹ thuật & bản vẽ - Phụ trách: Minh Anh\nTrình ký ban giám đốc trước thứ 6 - Phụ trách: Hoàng Nam\nBàn giao tài khoản & hướng dẫn sử dụng - Phụ trách: Thu Trang'
  );

  const [runningStep, setRunningStep] = useState<number>(-1);
  const [runLog, setRunLog] = useState<string[]>([]);

  const activePreset = PRESETS.find((p) => p.id === selectedPreset) || PRESETS[0];

  const handleSaveCustomWorkflow = () => {
    const name = newFlowName.trim();
    if (!name) return;
    const item: CustomWorkflowDef = {
      id: `wf_${Date.now()}`,
      name,
      preset: selectedPreset,
      defaultFolder: activePreset.folder,
      createDoc: enableDoc,
      createSheet: enableSheet,
      createdAt: Date.now(),
    };
    const next = [item, ...customWorkflows].slice(0, 12);
    setCustomWorkflows(next);
    setNewFlowName('');
    try {
      localStorage.setItem(CUSTOM_WORKFLOWS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleDeleteCustomWorkflow = (id: string) => {
    const next = customWorkflows.filter((w) => w.id !== id);
    setCustomWorkflows(next);
    try {
      localStorage.setItem(CUSTOM_WORKFLOWS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleExecuteWorkflow = () => {
    if (!enableDoc && !enableSheet) return;
    const numAmount = Math.max(0, Number(amountVnd.replace(/[^\d]/g, '')) || 0);
    const numVat = Math.max(0, Number(vatPct) || 0);
    const vatAmount = Math.round((numAmount * numVat) / 100);
    const grandTotal = numAmount + vatAmount;
    const todayStr = new Date().toLocaleDateString('vi-VN');
    const actionLines = notesList
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    setRunLog([]);
    setRunningStep(0);

    window.setTimeout(() => setRunningStep(1), 160);
    window.setTimeout(() => {
      setRunningStep(2);
      const logs: string[] = [];

      if (enableDoc) {
        let docTitle = '';
        let html = '';

        if (selectedPreset === 'contract_pipeline') {
          docTitle = `Hợp đồng - ${partnerName.slice(0, 42)}`;
          html = `
            <div style="border-bottom:3px solid ${brandKit.primaryColor};padding-bottom:10px;margin-bottom:16px;">
              <p style="margin:0;font-weight:700;color:${brandKit.primaryColor};font-size:13pt;">${escapeHtml(brandKit.companyName)}</p>
              <p style="margin:2px 0 0;font-size:9.5pt;color:#475569;">MST: ${escapeHtml(brandKit.taxCode)} · ${escapeHtml(brandKit.address)}</p>
            </div>
            <p style="text-align:center;font-weight:700;margin:0;">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</p>
            <p style="text-align:center;font-weight:600;margin:2px 0 14px;">Độc lập - Tự do - Hạnh phúc</p>
            <h1 style="text-align:center;font-size:15pt;color:${brandKit.primaryColor};margin:8px 0;">HỢP ĐỒNG CUNG CẤP DỊCH VỤ</h1>
            <p style="text-align:center;font-style:italic;margin-bottom:16px;">Ngày ${todayStr}</p>
            <p><strong>BÊN A (Bên sử dụng dịch vụ):</strong> ${escapeHtml(partnerName)}<br/>
            Mã số thuế: ${escapeHtml(partnerTax)} · Đại diện: ${escapeHtml(partnerRep)}</p>
            <p><strong>BÊN B (Bên cung cấp dịch vụ):</strong> ${escapeHtml(brandKit.companyName)}<br/>
            Mã số thuế: ${escapeHtml(brandKit.taxCode)} · Đại diện: ${escapeHtml(brandKit.representative)} (${escapeHtml(brandKit.representativeTitle)})</p>
            <h3>Điều 1. Nội dung công việc</h3>
            <p>Bên B thực hiện gói công việc: <strong>${escapeHtml(projectTitle)}</strong>, thời hạn hoàn thành dự kiến trước ngày <strong>${escapeHtml(dueDate)}</strong>.</p>
            <ul>${actionLines.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>
            <h3>Điều 2. Giá trị hợp đồng & Thanh toán</h3>
            <table style="width:100%;border-collapse:collapse;margin:10px 0;">
              <tr style="background:${brandKit.surfaceColor};"><th style="border:1px solid #cbd5e1;padding:8px;text-align:left;">Hạng mục</th><th style="border:1px solid #cbd5e1;padding:8px;text-align:right;">Thành tiền (VNĐ)</th></tr>
              <tr><td style="border:1px solid #cbd5e1;padding:8px;">Giá trị trước thuế (${escapeHtml(projectTitle)})</td><td style="border:1px solid #cbd5e1;padding:8px;text-align:right;">${fmtVnd(numAmount)}</td></tr>
              <tr><td style="border:1px solid #cbd5e1;padding:8px;">Thuế GTGT (${numVat}%)</td><td style="border:1px solid #cbd5e1;padding:8px;text-align:right;">${fmtVnd(vatAmount)}</td></tr>
              <tr style="font-weight:700;"><td style="border:1px solid #cbd5e1;padding:8px;">TỔNG CỘNG THANH TOÁN</td><td style="border:1px solid #cbd5e1;padding:8px;text-align:right;color:${brandKit.primaryColor};">${fmtVnd(grandTotal)}</td></tr>
            </table>
            <table style="width:100%;margin-top:28px;border:none;"><tr>
              <td style="width:50%;text-align:center;"><strong>ĐẠI DIỆN BÊN A</strong><br/><br/><br/>${escapeHtml(partnerRep)}</td>
              <td style="width:50%;text-align:center;"><strong>ĐẠI DIỆN BÊN B</strong><br/><br/><br/>${escapeHtml(brandKit.representative)}</td>
            </tr></table>
          `;
        } else if (selectedPreset === 'quote_revenue') {
          docTitle = `Báo giá - ${partnerName.slice(0, 42)}`;
          html = `
            <div style="border-left:4px solid ${brandKit.primaryColor};padding-left:12px;margin-bottom:16px;">
              <h1 style="margin:0;font-size:16pt;color:${brandKit.primaryColor};">BẢNG BÁO GIÁ DỊCH VỤ</h1>
              <p style="margin:4px 0 0;color:#475569;">${escapeHtml(brandKit.companyName)} · Ngày ${todayStr}</p>
            </div>
            <p><strong>Kính gửi:</strong> ${escapeHtml(partnerName)} (Người nhận: ${escapeHtml(partnerRep)})</p>
            <p><strong>Gói dịch vụ:</strong> ${escapeHtml(projectTitle)} · Hiệu lực đến: ${escapeHtml(dueDate)}</p>
            <table style="width:100%;border-collapse:collapse;margin:12px 0;">
              <tr style="background:${brandKit.primaryColor};color:#ffffff;"><th style="border:1px solid #cbd5e1;padding:8px;">STT</th><th style="border:1px solid #cbd5e1;padding:8px;text-align:left;">Hạng mục triển khai</th><th style="border:1px solid #cbd5e1;padding:8px;text-align:right;">Giá trị (VNĐ)</th></tr>
              ${actionLines
                .map(
                  (line, idx) =>
                    `<tr><td style="border:1px solid #cbd5e1;padding:7px;text-align:center;">${idx + 1}</td><td style="border:1px solid #cbd5e1;padding:7px;">${escapeHtml(line)}</td><td style="border:1px solid #cbd5e1;padding:7px;text-align:right;">${fmtVnd(numAmount / Math.max(1, actionLines.length))}</td></tr>`
                )
                .join('')}
              <tr><td colspan="2" style="border:1px solid #cbd5e1;padding:7px;text-align:right;">Thuế VAT (${numVat}%)</td><td style="border:1px solid #cbd5e1;padding:7px;text-align:right;">${fmtVnd(vatAmount)}</td></tr>
              <tr style="font-weight:700;background:${brandKit.surfaceColor};"><td colspan="2" style="border:1px solid #cbd5e1;padding:8px;text-align:right;">TỔNG CỘNG</td><td style="border:1px solid #cbd5e1;padding:8px;text-align:right;color:${brandKit.primaryColor};">${fmtVnd(grandTotal)}</td></tr>
            </table>
          `;
        } else if (selectedPreset === 'meeting_sprint') {
          docTitle = `Biên bản họp - ${projectTitle.slice(0, 42)}`;
          html = `
            <h1 style="text-align:center;color:${brandKit.primaryColor};font-size:15pt;">BIÊN BẢN CUỘC HỌP & CHỐT ĐẦU VIỆC</h1>
            <p style="text-align:center;color:#475569;">Chủ đề: <strong>${escapeHtml(projectTitle)}</strong> · Ngày ${todayStr}</p>
            <p><strong>Đơn vị chủ trì:</strong> ${escapeHtml(brandKit.companyName)} · <strong>Chủ tọa:</strong> ${escapeHtml(brandKit.representative)} · <strong>Đối tác/Tham dự:</strong> ${escapeHtml(partnerRep)}</p>
            <h3>Danh sách đầu việc đã thống nhất (Hạn hoàn thành: ${escapeHtml(dueDate)})</h3>
            <ol>${actionLines.map((l) => `<li style="margin:6px 0;">[ ] ${escapeHtml(l)}</li>`).join('')}</ol>
          `;
        } else {
          docTitle = `Đề nghị thanh toán - ${projectTitle.slice(0, 38)}`;
          html = `
            <h1 style="text-align:center;color:${brandKit.primaryColor};font-size:15pt;">GIẤY ĐỀ NGHỊ THANH TOÁN</h1>
            <p style="text-align:center;color:#475569;">${escapeHtml(brandKit.companyName)} · Ngày ${todayStr}</p>
            <p><strong>Kính gửi:</strong> Ban Giám đốc & Phòng Kế toán</p>
            <p><strong>Nội dung chi:</strong> ${escapeHtml(projectTitle)}</p>
            <p><strong>Đơn vị thụ hưởng:</strong> ${escapeHtml(partnerName)} (MST: ${escapeHtml(partnerTax)})</p>
            <p><strong>Tổng số tiền đề nghị (gồm VAT ${numVat}%):</strong> <strong style="color:${brandKit.primaryColor};">${fmtVnd(grandTotal)} VNĐ</strong> · Hạn thanh toán: ${escapeHtml(dueDate)}</p>
            <ul>${actionLines.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>
          `;
        }

        const wordPayload: WordPayload = {
          html,
          fontFamily: brandKit.fontFamily || 'Be Vietnam Pro',
          pageSize: 'A4',
          margins: 'vn_official',
          headerText: brandKit.headerText,
          footerText: brandKit.footerText,
          zoom: 100,
        };
        onCreateWordDoc(docTitle, wordPayload, activePreset.folder);
        logs.push(isVi ? `Đã tạo tài liệu VinaDoc: ${docTitle}` : `Created VinaDoc: ${docTitle}`);
      }

      if (enableSheet) {
        const sheetTitle = `Theo dõi - ${projectTitle.slice(0, 36)}`;
        const cells: Record<string, string> = {
          A1: 'STT',
          B1: 'Hạng mục / Đầu việc',
          C1: 'Đối tác / Phụ trách',
          D1: 'Hạn hoàn thành',
          E1: 'Giá trị (VNĐ)',
          F1: 'Trạng thái',
        };
        const styles: Record<string, { bold?: boolean; bg?: string; color?: string; align?: 'left' | 'center' | 'right'; format?: 'vnd' }> = {};
        ['A1', 'B1', 'C1', 'D1', 'E1', 'F1'].forEach((k) => {
          styles[k] = { bold: true, bg: brandKit.primaryColor, color: '#ffffff', align: 'center' };
        });

        const unitAmt = Math.round(numAmount / Math.max(1, actionLines.length));
        actionLines.forEach((line, i) => {
          const r = i + 2;
          const parts = line.split(/[-–]/);
          const taskTitle = (parts[0] || line).trim();
          const owner = (parts[1] || partnerRep).replace(/phụ trách:/i, '').trim();
          cells[`A${r}`] = String(i + 1);
          cells[`B${r}`] = taskTitle;
          cells[`C${r}`] = owner;
          cells[`D${r}`] = dueDate;
          cells[`E${r}`] = String(unitAmt);
          cells[`F${r}`] = 'Đang xử lý';
          styles[`E${r}`] = { format: 'vnd', align: 'right' };
        });

        const totalRow = actionLines.length + 2;
        cells[`B${totalRow}`] = 'TỔNG CỘNG TRƯỚC VAT';
        cells[`E${totalRow}`] = `=SUM(E2:E${totalRow - 1})`;
        styles[`B${totalRow}`] = { bold: true };
        styles[`E${totalRow}`] = { bold: true, format: 'vnd', align: 'right' };

        const vatRow = totalRow + 1;
        cells[`B${vatRow}`] = `THUẾ VAT (${numVat}%)`;
        cells[`E${vatRow}`] = `=E${totalRow}*${numVat}/100`;
        styles[`E${vatRow}`] = { format: 'vnd', align: 'right' };

        const grandRow = vatRow + 1;
        cells[`B${grandRow}`] = 'TỔNG THANH TOÁN';
        cells[`E${grandRow}`] = `=E${totalRow}+E${vatRow}`;
        styles[`B${grandRow}`] = { bold: true, bg: '#eff6ff', color: brandKit.primaryColor };
        styles[`E${grandRow}`] = { bold: true, bg: '#eff6ff', color: brandKit.primaryColor, format: 'vnd', align: 'right' };

        const excelPayload: ExcelPayload = {
          activeSheetId: 'sh_auto_1',
          sheets: [
            {
              id: 'sh_auto_1',
              name: 'Quy trình Tự động',
              cells,
              styles,
              colWidths: { A: 54, B: 280, C: 165, D: 120, E: 145, F: 120 },
              freezeRow1: true,
            },
          ],
        };
        onCreateExcelDoc(sheetTitle, excelPayload, activePreset.folder);
        logs.push(isVi ? `Đã tạo bảng tính VinaSheet: ${sheetTitle}` : `Created VinaSheet: ${sheetTitle}`);
      }

      setRunningStep(3);
      setRunLog(logs);
    }, 420);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Workflow className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'VinaAutomate · Quy trình Tự động không cần code' : 'VinaAutomate · No-Code Workflow Builder'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi
                  ? 'Nhập 1 lần · Tự sinh đồng bộ Hợp đồng VinaDoc + Bảng tính VinaSheet theo Brand Kit'
                  : 'Enter once · Generate synchronized VinaDoc + VinaSheet outputs using your Brand Kit'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            title="Đóng"
            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 inline-flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Workflow Templates & Saved Chains */}
          <div className="lg:col-span-5 space-y-4">
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                {isVi ? 'Chọn chuỗi quy trình mẫu' : 'Select Workflow Chain'}
              </div>
              <div className="space-y-2">
                {PRESETS.map((p) => {
                  const active = p.id === selectedPreset;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSelectedPreset(p.id);
                        setRunningStep(-1);
                        setRunLog([]);
                      }}
                      className={`w-full text-left p-3 rounded-xl border transition-colors space-y-1 ${
                        active
                          ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                        {isVi ? p.titleVi : p.titleEn}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                        {isVi ? p.descVi : p.descEn}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Visual Pipeline Preview */}
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5">
              <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-blue-600" />
                <span>{isVi ? 'Sơ đồ các bước thực thi' : 'Execution Pipeline'}</span>
              </div>
              <div className="space-y-1.5">
                {(isVi ? activePreset.stepsVi : activePreset.stepsEn).map((st, idx) => {
                  const done = runningStep >= idx;
                  return (
                    <div
                      key={st}
                      className={`flex items-center gap-2 text-xs px-2.5 py-1.5 rounded-lg transition-colors ${
                        done
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-semibold'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {done ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      ) : (
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                      <span>{st}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Save Custom Preset */}
            <div className="space-y-2 pt-1">
              <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                {isVi ? 'Lưu quy trình riêng của bạn' : 'Save Custom Workflow'}
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newFlowName}
                  onChange={(e) => setNewFlowName(e.target.value)}
                  placeholder={isVi ? 'VD: Quy trình chốt HĐ phòng Kinh doanh' : 'e.g. Sales Contract Flow'}
                  className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={handleSaveCustomWorkflow}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Lưu' : 'Save'}</span>
                </button>
              </div>
              {customWorkflows.length > 0 && (
                <div className="space-y-1">
                  {customWorkflows.map((wf) => (
                    <div
                      key={wf.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPreset(wf.preset);
                          setEnableDoc(wf.createDoc);
                          setEnableSheet(wf.createSheet);
                        }}
                        className="font-medium text-slate-700 dark:text-slate-200 hover:text-blue-600 truncate text-left"
                      >
                        {wf.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomWorkflow(wf.id)}
                        className="text-slate-400 hover:text-rose-500 shrink-0"
                        title="Xóa"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Live Input Form & Output Selector */}
          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  {isVi ? 'Dữ liệu đầu vào quy trình' : 'Workflow Trigger Inputs'}
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Brand Kit: <strong className="text-slate-700 dark:text-slate-200">{brandKit.name}</strong>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isVi ? 'Tên đối tác / Khách hàng / Phòng ban' : 'Client / Partner / Department'}
                  </label>
                  <input
                    type="text"
                    value={partnerName}
                    onChange={(e) => setPartnerName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isVi ? 'Mã số thuế / Mã hồ sơ' : 'Tax ID / Ref Code'}
                  </label>
                  <input
                    type="text"
                    value={partnerTax}
                    onChange={(e) => setPartnerTax(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isVi ? 'Người đại diện / Phụ trách' : 'Representative / Owner'}
                  </label>
                  <input
                    type="text"
                    value={partnerRep}
                    onChange={(e) => setPartnerRep(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isVi ? 'Hạn hoàn thành / Hiệu lực' : 'Due / Valid Until'}
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isVi ? 'Tên dự án / Nội dung gói công việc' : 'Project / Package Title'}
                </label>
                <input
                  type="text"
                  value={projectTitle}
                  onChange={(e) => setProjectTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isVi ? 'Giá trị trước thuế (VNĐ)' : 'Pre-Tax Amount (VND)'}
                  </label>
                  <input
                    type="text"
                    value={amountVnd}
                    onChange={(e) => setAmountVnd(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isVi ? 'Thuế VAT (%)' : 'VAT (%)'}
                  </label>
                  <select
                    value={vatPct}
                    onChange={(e) => setVatPct(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  >
                    <option value="0">0%</option>
                    <option value="5">5%</option>
                    <option value="8">8%</option>
                    <option value="10">10%</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isVi ? 'Danh sách hạng mục / đầu việc (mỗi dòng 1 mục)' : 'Line Items / Action Items (one per line)'}
                </label>
                <textarea
                  rows={4}
                  value={notesList}
                  onChange={(e) => setNotesList(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 leading-relaxed"
                />
              </div>

              {/* Output Toggles */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enableDoc}
                    onChange={(e) => setEnableDoc(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  <FileText className="w-3.5 h-3.5 text-blue-600" />
                  <span>{isVi ? 'Tạo tài liệu VinaDoc' : 'Generate VinaDoc'}</span>
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enableSheet}
                    onChange={(e) => setEnableSheet(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{isVi ? 'Tạo bảng tính VinaSheet (=SUM)' : 'Generate VinaSheet (=SUM)'}</span>
                </label>
              </div>
            </div>

            {runLog.length > 0 && (
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3.5 space-y-1.5">
                <div className="text-xs font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Đã thực thi chuỗi quy trình thành công' : 'Workflow executed successfully'}</span>
                </div>
                {runLog.map((line, i) => (
                  <div key={i} className="text-xs text-emerald-700 dark:text-emerald-300">
                    • {line}
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {isVi ? 'Đóng' : 'Close'}
              </button>
              <button
                type="button"
                disabled={!enableDoc && !enableSheet}
                onClick={handleExecuteWorkflow}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-colors"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{isVi ? 'Chạy quy trình ngay' : 'Run Workflow Now'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
