import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Layers,
  Presentation,
  Printer,
  ShieldCheck,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  ExcelPayload,
  ExcelSheet,
  OfficeDocument,
  PptPayload,
  WordPayload,
} from '../types';
import { printDocumentReliable } from '../utils/officeIO';
import { WORD_PAGE_BREAK_HTML } from '../utils/automationEngine';

// ============================================================================
// 1. VINADOC: 1-CLICK DECREE 30/2020/NĐ-CP & CONTRACT PRE-FLIGHT AUDIT MODAL
// ============================================================================
interface Decree30AuditModalProps {
  lang: AppLanguage;
  title: string;
  payload: WordPayload;
  onAutoFixDecree30: () => void;
  onClose: () => void;
}

interface AuditCheckItem {
  id: string;
  label: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
}

function stripHtmlPlain(html: string): string {
  const div = document.createElement('div');
  div.innerHTML = html || '';
  return (div.innerText || div.textContent || '').trim();
}

export const Decree30AndPreFlightAuditModal: React.FC<Decree30AuditModalProps> = ({
  lang,
  title,
  payload,
  onAutoFixDecree30,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const [fixedToast, setFixedToast] = useState(false);

  const auditResult = useMemo(() => {
    const plain = stripHtmlPlain(payload.html || '');
    const checks: AuditCheckItem[] = [];

    // 1. Paper size A4
    const isA4 = (payload.pageSize || 'A4') === 'A4';
    checks.push({
      id: 'paper',
      label: isVi ? 'Khổ giấy tiêu chuẩn A4 (210 × 297 mm)' : 'Standard A4 Paper Size',
      status: isA4 ? 'pass' : 'fail',
      detail: isA4 ? 'Đạt chuẩn A4 theo NĐ 30/2020/NĐ-CP.' : `Đang chọn ${payload.pageSize} — cần chuyển về A4.`,
    });

    // 2. Margins vn_official (Trái 3cm, Phải 1.5cm, Trên/Dưới 2cm)
    const isVnMargin = payload.margins === 'vn_official';
    checks.push({
      id: 'margins',
      label: isVi ? 'Căn lề hành chính (Trái 3cm · Phải 1.5cm · Trên/Dưới 2cm)' : 'Decree 30 Official Margins',
      status: isVnMargin ? 'pass' : 'warn',
      detail: isVnMargin
        ? 'Lề chuẩn Nghị định 30/2020/NĐ-CP.'
        : `Đang dùng lề "${payload.margins || 'normal'}" — bấm Tự động chuẩn hóa để áp lề hành chính.`,
    });

    // 3. Font Times New Roman
    const isTimes = (payload.fontFamily || '').toLowerCase().includes('times');
    checks.push({
      id: 'font',
      label: isVi ? 'Phông chữ tiếng Việt Unicode Times New Roman' : 'Unicode Times New Roman Font',
      status: isTimes ? 'pass' : 'warn',
      detail: isTimes ? 'Đạt chuẩn Times New Roman.' : `Đang dùng "${payload.fontFamily || 'Mặc định'}".`,
    });

    // 4. Page numbering
    const hasPageNums = payload.showPageNumbers ?? true;
    checks.push({
      id: 'page_nums',
      label: isVi ? 'Đánh số trang tự động từng trang (Footer/Header)' : 'Per-page numbering enabled',
      status: hasPageNums ? 'pass' : 'warn',
      detail: hasPageNums ? 'Đã bật số trang tự động trên mọi trang.' : 'Chưa bật đánh số trang.',
    });

    // 5. Unfilled placeholders
    const bracketMatches = plain.match(/\[[^\]]{2,40}\]|\.{5,}|_{4,}|xxx/gi) || [];
    checks.push({
      id: 'placeholders',
      label: isVi ? 'Kiểm tra chỗ trống chưa điền ([...], ....., ____)' : 'Unfilled placeholder check',
      status: bracketMatches.length === 0 ? 'pass' : 'fail',
      detail:
        bracketMatches.length === 0
          ? 'Không phát hiện chỗ trống hoặc dấu chấm lửng chưa điền.'
          : `Phát hiện ${bracketMatches.length} vị trí chưa điền: ${bracketMatches.slice(0, 4).join(', ')}`,
    });

    // 6. Tax ID / CCCD format validation
    const mstMatches = plain.match(/(?:MST|Mã số thuế)[:\s]*([0-9\-]+)/gi) || [];
    const invalidMst = mstMatches.filter((m) => {
      const digits = m.replace(/\D/g, '');
      return digits.length !== 10 && digits.length !== 13;
    });
    checks.push({
      id: 'mst',
      label: isVi ? 'Kiểm tra định dạng Mã số thuế (10 hoặc 13 chữ số)' : 'Tax ID (MST) format check',
      status: invalidMst.length === 0 ? 'pass' : 'fail',
      detail:
        invalidMst.length === 0
          ? mstMatches.length > 0
            ? `Hợp lệ (${mstMatches.length} mã số thuế đạt chuẩn 10/13 số).`
            : 'Không phát hiện lỗi định dạng MST.'
          : `MST nghi ngờ sai độ dài: ${invalidMst.join(', ')}`,
    });

    // 7. Monetary & Vietnamese wording check
    const hasMoney = /\d{1,3}(?:[.,]\d{3})+\s*(?:đ|vnđ|vnd|đồng)/i.test(plain);
    const hasInWords = /bằng chữ/i.test(plain);
    checks.push({
      id: 'money_words',
      label: isVi ? 'Đối chiếu số tiền bằng số & bằng chữ pháp lý' : 'Monetary amount in words check',
      status: !hasMoney || hasInWords ? 'pass' : 'warn',
      detail:
        !hasMoney
          ? 'Văn bản không có điều khoản giá trị tiền tệ.'
          : hasInWords
          ? 'Đã có mục "Bằng chữ" đối chiếu số tiền.'
          : 'Phát hiện số tiền nhưng chưa thấy dòng "(Bằng chữ: ...)" — nên bổ sung để tránh tranh chấp.',
    });

    const passCount = checks.filter((c) => c.status === 'pass').length;
    const score = Math.round((passCount / checks.length) * 100);
    return { checks, score };
  }, [payload, isVi]);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Kiểm định Nghị định 30/2020 & Soát lỗi Hợp đồng Trước ký' : 'Decree 30 Compliance & Pre-Flight Audit'}
              </h2>
              <p className="text-[11px] text-slate-500 truncate max-w-md">{title}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {/* Score Bar */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-slate-500">
                {isVi ? 'Điểm tuân thủ chuẩn hành chính & pháp lý' : 'Compliance Readiness Score'}
              </div>
              <div className="text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {auditResult.score} / 100
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onAutoFixDecree30();
                setFixedToast(true);
                setTimeout(() => setFixedToast(false), 2600);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs"
            >
              <Wand2 className="w-4 h-4" />
              <span>{fixedToast ? (isVi ? 'Đã chuẩn hóa NĐ 30!' : 'Fixed!') : isVi ? '1-Click Chuẩn hóa NĐ 30' : 'Auto-Fix Decree 30'}</span>
            </button>
          </div>

          {/* Checklist */}
          <div className="space-y-2">
            {auditResult.checks.map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-start gap-3"
              >
                {item.status === 'pass' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : item.status === 'warn' ? (
                  <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">{item.label}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{item.detail}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. VINADOC: BATCH MAIL MERGE PRO (VINASHEET → VINADOC → MULTI-PAGE A4 PDF)
// ============================================================================
interface BatchMailMergeProModalProps {
  lang: AppLanguage;
  docTitle: string;
  templateHtml: string;
  excelDocs: OfficeDocument[];
  onCreateMergedDoc?: (title: string, payload: WordPayload) => void;
  onClose: () => void;
}

export const BatchMailMergeProModal: React.FC<BatchMailMergeProModalProps> = ({
  lang,
  docTitle,
  templateHtml,
  excelDocs,
  onCreateMergedDoc,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const [selectedExcelId, setSelectedExcelId] = useState<string>(excelDocs[0]?.id || '');

  const parsedTable = useMemo(() => {
    const doc = excelDocs.find((d) => d.id === selectedExcelId);
    if (!doc) return { headers: [] as string[], rows: [] as Record<string, string>[] };
    const payload = doc.payload as ExcelPayload;
    const sheet: ExcelSheet | undefined =
      payload?.sheets?.find((s) => s.id === payload.activeSheetId) || payload?.sheets?.[0];
    if (!sheet) return { headers: [], rows: [] };

    const cols = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
    const headerCols = cols
      .map((c) => ({ col: c, name: (sheet.cells[`${c}1`] || '').trim() }))
      .filter((x) => Boolean(x.name));

    const rows: Record<string, string>[] = [];
    for (let r = 2; r <= 50; r++) {
      const rowObj: Record<string, string> = {};
      let hasVal = false;
      headerCols.forEach(({ col, name }) => {
        const val = (sheet.cells[`${col}${r}`] || '').trim();
        if (val) hasVal = true;
        rowObj[name] = val;
        rowObj[col] = val;
      });
      if (hasVal) rows.push(rowObj);
    }
    return { headers: headerCols.map((h) => h.name), rows };
  }, [excelDocs, selectedExcelId]);

  const buildMergedPagesHtml = (): string[] => {
    return parsedTable.rows.map((row) => {
      let out = templateHtml || '<p></p>';
      Object.entries(row).forEach(([key, val]) => {
        const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        out = out.replace(new RegExp(`\\{\\{\\s*${escapedKey}\\s*\\}\\}`, 'gi'), val || '');
      });
      return out;
    });
  };

  const handlePrintBatchPdf = () => {
    const pages = buildMergedPagesHtml();
    if (pages.length === 0) return;
    const html = pages
      .map(
        (pg, idx) =>
          `<div style="${idx > 0 ? 'page-break-before:always;' : ''}">${pg}</div>`
      )
      .join('');
    printDocumentReliable({
      title: `${docTitle} - Trộn thư (${pages.length} bản)`,
      bodyHtml: html,
      pageSize: 'A4',
      orientation: 'portrait',
      marginsCm: { top: 2, bottom: 2, left: 2.5, right: 2 },
    });
  };

  const handleCreateCombinedVinaDoc = () => {
    const pages = buildMergedPagesHtml();
    if (pages.length === 0 || !onCreateMergedDoc) return;
    onCreateMergedDoc(`${docTitle} (${pages.length} bản trộn)`, {
      html: pages.join(WORD_PAGE_BREAK_HTML),
      pageSize: 'A4',
      orientation: 'portrait',
      margins: 'normal',
      fontFamily: 'Times New Roman',
      lineSpacing: 1.45,
      headerText: docTitle,
      footerText: 'Trộn thư hàng loạt bởi VinaOffice AI',
      showPageNumbers: true,
      pageNumberPosition: 'footer_right',
      pageNumberFormat: 'page_of_total',
      pageNumberStartAt: 1,
      viewMode: 'print',
      zoom: 100,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Trộn thư Hàng loạt Pro (VinaSheet → VinaDoc → PDF A4)' : 'Batch Mail Merge Pro'}
              </h2>
              <p className="text-[11px] text-slate-500">
                {isVi
                  ? 'Dùng cú pháp {{Tên Cột}} trong văn bản để tự động sinh hàng chục hợp đồng, thư mời hoặc phiếu lương.'
                  : 'Use {{Column Name}} placeholders to batch-generate letters, contracts, or payslips.'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {excelDocs.length === 0 ? (
            <div className="p-6 text-center rounded-xl border border-dashed border-slate-300 text-slate-500">
              {isVi
                ? 'Bạn chưa có tệp VinaSheet nào. Hãy tạo 1 bảng danh sách nhân sự/khách hàng trong VinaSheet trước.'
                : 'Create a VinaSheet table first to use as a merge data source.'}
            </div>
          ) : (
            <>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                  {isVi ? '1. Chọn nguồn dữ liệu VinaSheet:' : '1. Select VinaSheet source:'}
                </label>
                <select
                  value={selectedExcelId}
                  onChange={(e) => setSelectedExcelId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
                >
                  {excelDocs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                  {isVi ? '2. Các trường biến khả dụng (bấm để chép):' : '2. Available merge fields:'}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {parsedTable.headers.map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(`{{${h}}}`).catch(() => {})}
                      className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 font-mono text-[11px] hover:bg-blue-100"
                    >
                      {`{{${h}}}`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-3 py-2 bg-slate-50 dark:bg-slate-800 font-bold text-slate-700 dark:text-slate-200">
                  {isVi ? `Xem trước dữ liệu (${parsedTable.rows.length} bản ghi)` : `Data Preview (${parsedTable.rows.length} rows)`}
                </div>
                <div className="max-h-44 overflow-auto">
                  <table className="w-full text-[11px] border-collapse">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-900">
                        {parsedTable.headers.slice(0, 5).map((h) => (
                          <th key={h} className="px-2.5 py-1.5 text-left border-b border-slate-200 dark:border-slate-800">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {parsedTable.rows.slice(0, 6).map((r, i) => (
                        <tr key={i} className="border-b border-slate-100 dark:border-slate-800">
                          {parsedTable.headers.slice(0, 5).map((h) => (
                            <td key={h} className="px-2.5 py-1.5 truncate max-w-[140px]">
                              {r[h] || '—'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  type="button"
                  disabled={parsedTable.rows.length === 0}
                  onClick={handlePrintBatchPdf}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold disabled:opacity-40"
                >
                  <Printer className="w-4 h-4" />
                  <span>{isVi ? `Xuất PDF hàng loạt (${parsedTable.rows.length} trang A4)` : `Print/PDF (${parsedTable.rows.length} pages)`}</span>
                </button>
                {onCreateMergedDoc && (
                  <button
                    type="button"
                    disabled={parsedTable.rows.length === 0}
                    onClick={handleCreateCombinedVinaDoc}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold disabled:opacity-40"
                  >
                    <FileText className="w-4 h-4" />
                    <span>{isVi ? 'Sinh tài liệu VinaDoc tổng hợp' : 'Create Combined VinaDoc'}</span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 3. VINASHEET: EXECUTIVE KPI DASHBOARD BUILDER MODAL
// ============================================================================
interface ExecutiveKpiDashboardModalProps {
  lang: AppLanguage;
  docTitle: string;
  sheet: ExcelSheet;
  evalCellValue: (cellId: string) => string;
  onExportPpt?: (title: string, payload: PptPayload) => void;
  onClose: () => void;
}

export const ExecutiveKpiDashboardModal: React.FC<ExecutiveKpiDashboardModalProps> = ({
  lang,
  docTitle,
  sheet,
  evalCellValue,
  onExportPpt,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const cols = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

  const detectedCols = useMemo(() => {
    return cols
      .map((c) => ({ col: c, header: (sheet.cells[`${c}1`] || `Cột ${c}`).trim() }))
      .filter((x) => Boolean(sheet.cells[`${x.col}1`] || sheet.cells[`${x.col}2`]));
  }, [sheet]);

  const [labelCol, setLabelCol] = useState<string>(detectedCols[0]?.col || 'A');
  const [valueCol, setValueCol] = useState<string>(detectedCols[detectedCols.length - 1]?.col || 'B');
  const [targetNum, setTargetNum] = useState<string>('');

  const metrics = useMemo(() => {
    const rows: { label: string; value: number }[] = [];
    for (let r = 2; r <= 60; r++) {
      const lbl = (evalCellValue(`${labelCol}${r}`) || '').trim();
      const rawVal = (evalCellValue(`${valueCol}${r}`) || '').replace(/[^0-9.\-]/g, '');
      const num = parseFloat(rawVal);
      if (lbl && !Number.isNaN(num) && !/tổng|total/i.test(lbl)) {
        rows.push({ label: lbl, value: num });
      }
    }
    const total = rows.reduce((s, r) => s + r.value, 0);
    const avg = rows.length ? total / rows.length : 0;
    const sorted = [...rows].sort((a, b) => b.value - a.value);
    const maxItem = sorted[0] || { label: '—', value: 0 };
    const minItem = sorted[sorted.length - 1] || { label: '—', value: 0 };
    return { rows: sorted, total, avg, maxItem, minItem };
  }, [labelCol, valueCol, evalCellValue]);

  const fmt = (n: number) =>
    new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(n);

  const targetVal = parseFloat(targetNum.replace(/[^0-9.]/g, '')) || Math.max(1, metrics.total * 1.15);
  const progressPct = Math.min(100, Math.round((metrics.total / targetVal) * 100));

  const handleExportToSlide = () => {
    if (!onExportPpt) return;
    const ppt: PptPayload = {
      theme: 'emerald',
      transition: 'fade',
      activeSlideIndex: 0,
      slides: [
        {
          id: 'kpi_s1',
          title: `Executive KPI — ${docTitle}`,
          layout: 'kpi',
          speakerNotes: `Tổng hợp tự động từ VinaSheet ${sheet.name}. Tổng cộng đạt ${fmt(metrics.total)}.`,
          elements: [
            {
              id: 'k_h',
              type: 'heading',
              x: 6,
              y: 8,
              w: 88,
              h: 14,
              content: `BÁO CÁO KPI ĐIỀU HÀNH — ${sheet.name.toUpperCase()}`,
              fontSize: 28,
              bold: true,
              align: 'left',
            },
            {
              id: 'k_1',
              type: 'kpi',
              x: 6,
              y: 30,
              w: 27,
              h: 46,
              content: fmt(metrics.total),
              subContent: `Tổng cộng (${metrics.rows.length} hạng mục)`,
              bg: '#065f46',
              color: '#ffffff',
              borderRadius: 12,
            },
            {
              id: 'k_2',
              type: 'kpi',
              x: 36.5,
              y: 30,
              w: 27,
              h: 46,
              content: fmt(metrics.avg),
              subContent: 'Giá trị Trung bình / Hạng mục',
              bg: '#1e3a8a',
              color: '#ffffff',
              borderRadius: 12,
            },
            {
              id: 'k_3',
              type: 'kpi',
              x: 67,
              y: 30,
              w: 27,
              h: 46,
              content: `${progressPct}%`,
              subContent: `Dẫn đầu: ${metrics.maxItem.label}`,
              bg: '#4338ca',
              color: '#ffffff',
              borderRadius: 12,
            },
          ],
        },
        {
          id: 'kpi_s2',
          title: 'Xếp hạng Top Hạng mục',
          layout: 'bullets',
          speakerNotes: 'Danh sách các hạng mục đóng góp cao nhất.',
          elements: [
            {
              id: 'k2_h',
              type: 'heading',
              x: 6,
              y: 8,
              w: 88,
              h: 14,
              content: 'Top Hạng mục Đóng góp Cao nhất',
              fontSize: 28,
              bold: true,
              align: 'left',
            },
            {
              id: 'k2_b',
              type: 'bullets',
              x: 6,
              y: 26,
              w: 88,
              h: 60,
              content: metrics.rows
                .slice(0, 6)
                .map((r, i) => `#${i + 1} ${r.label}: ${fmt(r.value)} (${metrics.total ? Math.round((r.value / metrics.total) * 100) : 0}%)`)
                .join('\n'),
              fontSize: 18,
              align: 'left',
            },
          ],
        },
      ],
    };
    onExportPpt(`KPI Dashboard — ${docTitle}`, ppt);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-3xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Executive KPI Dashboard — Báo cáo Điều hành Tự động' : 'Executive KPI Dashboard Builder'}
              </h2>
              <p className="text-[11px] text-slate-500">
                {docTitle} · Sheet: {sheet.name}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {/* Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Cột Danh mục (Nhãn):</span>
              <select
                value={labelCol}
                onChange={(e) => setLabelCol(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
              >
                {detectedCols.map((c) => (
                  <option key={c.col} value={c.col}>
                    Cột {c.col} — {c.header}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Cột Giá trị Số liệu:</span>
              <select
                value={valueCol}
                onChange={(e) => setValueCol(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
              >
                {detectedCols.map((c) => (
                  <option key={c.col} value={c.col}>
                    Cột {c.col} — {c.header}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Chỉ tiêu KPI mục tiêu:</span>
              <input
                type="text"
                value={targetNum}
                onChange={(e) => setTargetNum(e.target.value)}
                placeholder={fmt(targetVal)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
              />
            </label>
          </div>

          {/* 4 Live KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: 'Tổng giá trị', val: fmt(metrics.total), sub: `${metrics.rows.length} dòng dữ liệu`, accent: 'text-emerald-700 dark:text-emerald-400' },
              { label: 'Trung bình', val: fmt(metrics.avg), sub: 'Bình quân mỗi mục', accent: 'text-blue-700 dark:text-blue-400' },
              { label: 'Cao nhất', val: fmt(metrics.maxItem.value), sub: metrics.maxItem.label, accent: 'text-indigo-700 dark:text-indigo-400' },
              { label: 'Thấp nhất', val: fmt(metrics.minItem.value), sub: metrics.minItem.label, accent: 'text-slate-700 dark:text-slate-300' },
            ].map((c) => (
              <div
                key={c.label}
                className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              >
                <div className="text-[11px] font-semibold text-slate-500">{c.label}</div>
                <div className={`text-lg font-extrabold tabular-nums mt-1 ${c.accent}`}>{c.val}</div>
                <div className="text-[10.5px] text-slate-400 truncate mt-0.5">{c.sub}</div>
              </div>
            ))}
          </div>

          {/* Progress to KPI Target */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span>{isVi ? 'Tiến độ hoàn thành chỉ tiêu KPI' : 'Target Attainment'}</span>
              <span className="tabular-nums text-emerald-700 dark:text-emerald-400">{progressPct}%</span>
            </div>
            <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Top 6 Ranking Bars */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="text-xs font-bold text-slate-900 dark:text-white">
              {isVi ? 'Xếp hạng Đóng góp Top 6 Hạng mục' : 'Top 6 Contributors'}
            </div>
            {metrics.rows.length === 0 ? (
              <div className="text-xs text-slate-400 py-4 text-center">
                {isVi ? 'Hãy chọn cột chứa số liệu để vẽ biểu đồ.' : 'Select a numeric column to chart.'}
              </div>
            ) : (
              metrics.rows.slice(0, 6).map((row, idx) => {
                const pct = metrics.maxItem.value > 0 ? Math.max(4, Math.round((row.value / metrics.maxItem.value) * 100)) : 4;
                const share = metrics.total > 0 ? Math.round((row.value / metrics.total) * 100) : 0;
                return (
                  <div key={idx} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700 dark:text-slate-200 truncate pr-2">
                        #{idx + 1} · {row.label}
                      </span>
                      <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white shrink-0">
                        {fmt(row.value)} ({share}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-blue-600"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {onExportPpt && (
            <button
              type="button"
              onClick={handleExportToSlide}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold shadow-xs"
            >
              <Presentation className="w-4 h-4" />
              <span>{isVi ? '1-Click Tạo Bộ Slide Báo cáo KPI trên VinaSlide' : '1-Click Generate VinaSlide KPI Deck'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
