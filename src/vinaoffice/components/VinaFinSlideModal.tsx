import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  FileSpreadsheet,
  FileText,
  Plus,
  Presentation,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  ExcelPayload,
  OfficeDocument,
  PptPayload,
  SlideItem,
  WordPayload,
} from '../types';
import { getActiveBrandKit } from '../utils/brandKitStore';

interface VinaFinSlideModalProps {
  lang: AppLanguage;
  officeDocs: OfficeDocument[];
  onCreatePptDoc: (title: string, payload: PptPayload, folder?: string) => void;
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
  onClose: () => void;
}

interface PeriodRow {
  id: string;
  period: string;
  revenue: number; // million VND
  expense: number; // million VND
}

const DEFAULT_ROWS: PeriodRow[] = [
  { id: 'p1', period: 'Tháng 1', revenue: 420, expense: 310 },
  { id: 'p2', period: 'Tháng 2', revenue: 485, expense: 335 },
  { id: 'p3', period: 'Tháng 3', revenue: 540, expense: 360 },
  { id: 'p4', period: 'Tháng 4', revenue: 615, expense: 390 },
  { id: 'p5', period: 'Tháng 5', revenue: 690, expense: 425 },
  { id: 'p6', period: 'Tháng 6', revenue: 760, expense: 455 },
];

function parseNumericCell(raw: string): number {
  const cleaned = String(raw || '').replace(/[^\d.-]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function extractPeriodsFromSheet(doc: OfficeDocument): PeriodRow[] {
  if (doc.type !== 'excel') return [];
  const ep = doc.payload as ExcelPayload;
  const sheet = ep.sheets.find((s) => s.id === ep.activeSheetId) || ep.sheets[0];
  if (!sheet) return [];

  const rows: PeriodRow[] = [];
  for (let r = 2; r <= 24; r++) {
    const label = (sheet.cells[`A${r}`] || '').trim();
    const rev = parseNumericCell(sheet.cells[`B${r}`] || '');
    const exp = parseNumericCell(sheet.cells[`C${r}`] || '');
    if (!label && rev === 0 && exp === 0) continue;
    if (label && (rev !== 0 || exp !== 0)) {
      rows.push({
        id: `sh_${r}`,
        period: label,
        revenue: rev,
        expense: exp,
      });
    }
  }
  return rows;
}

export const VinaFinSlideModal: React.FC<VinaFinSlideModalProps> = ({
  lang,
  officeDocs,
  onCreatePptDoc,
  onCreateWordDoc,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const brandKit = useMemo(() => getActiveBrandKit(), []);
  const excelDocs = useMemo(() => officeDocs.filter((d) => d.type === 'excel'), [officeDocs]);

  const [reportTitle, setReportTitle] = useState(
    isVi ? 'Báo cáo Kết quả Kinh doanh & KPI 6 tháng đầu năm' : 'H1 Financial & KPI Executive Report'
  );
  const [unitLabel, setUnitLabel] = useState(isVi ? 'Triệu VNĐ' : 'M VND');
  const [rows, setRows] = useState<PeriodRow[]>(DEFAULT_ROWS);
  const [selectedSheetId, setSelectedSheetId] = useState('');
  const [keyInsight, setKeyInsight] = useState(
    isVi
      ? 'Doanh thu tăng trưởng đều qua các kỳ nhờ tối ưu chuyển đổi B2B; biên lợi nhuận cải thiện rõ rệt từ Quý II.'
      : 'Revenue grew consistently across periods with improving operating margin in Q2.'
  );
  const [notice, setNotice] = useState('');

  const metrics = useMemo(() => {
    const chartData = rows.map((r) => ({
      period: r.period,
      revenue: r.revenue,
      expense: r.expense,
      profit: r.revenue - r.expense,
    }));
    const totalRev = rows.reduce((s, r) => s + r.revenue, 0);
    const totalExp = rows.reduce((s, r) => s + r.expense, 0);
    const netProfit = totalRev - totalExp;
    const margin = totalRev > 0 ? (netProfit / totalRev) * 100 : 0;
    const firstRev = rows[0]?.revenue || 0;
    const lastRev = rows[rows.length - 1]?.revenue || 0;
    const growth = firstRev > 0 ? ((lastRev - firstRev) / firstRev) * 100 : 0;
    return { chartData, totalRev, totalExp, netProfit, margin, growth };
  }, [rows]);

  const handleLoadSheet = (docId: string) => {
    setSelectedSheetId(docId);
    const doc = excelDocs.find((d) => d.id === docId);
    if (!doc) return;
    const extracted = extractPeriodsFromSheet(doc);
    if (extracted.length === 0) {
      setNotice(
        isVi
          ? 'Bảng tính cần có Cột A (Kỳ), Cột B (Doanh thu) và Cột C (Chi phí) từ dòng 2.'
          : 'Sheet needs Col A (Period), Col B (Revenue), Col C (Expense) from row 2.'
      );
      return;
    }
    setRows(extracted);
    setReportTitle(doc.title);
    setNotice(isVi ? `Đã nạp ${extracted.length} kỳ số liệu từ "${doc.title}".` : `Loaded ${extracted.length} periods.`);
  };

  const fmtNum = (n: number) => Math.round(n).toLocaleString('vi-VN');

  const handleGenerateSlideDeck = () => {
    const primary = brandKit.primaryColor || '#1d4ed8';
    const accent = brandKit.accentColor || '#059669';
    const labels = rows.map((r) => r.period);
    const revenues = rows.map((r) => r.revenue);
    const profits = rows.map((r) => r.revenue - r.expense);

    const tableRows: string[][] = [
      [isVi ? 'Kỳ báo cáo' : 'Period', isVi ? 'Doanh thu' : 'Revenue', isVi ? 'Chi phí' : 'Expense', isVi ? 'Lợi nhuận' : 'Profit', isVi ? 'Biên LN' : 'Margin'],
      ...rows.map((r) => {
        const p = r.revenue - r.expense;
        const m = r.revenue > 0 ? `${((p / r.revenue) * 100).toFixed(1)}%` : '0%';
        return [r.period, fmtNum(r.revenue), fmtNum(r.expense), fmtNum(p), m];
      }),
    ];

    const slides: SlideItem[] = [
      {
        id: `fin_s1_${Date.now()}`,
        title: reportTitle,
        layout: 'title',
        bgGradient: `linear-gradient(135deg, ${primary} 0%, #0f172a 100%)`,
        speakerNotes: `${reportTitle} - ${brandKit.companyName}`,
        elements: [
          {
            id: 'e1_company',
            type: 'text',
            x: 7,
            y: 12,
            w: 86,
            h: 8,
            content: brandKit.companyName,
            fontSize: 14,
            bold: true,
            color: '#93c5fd',
          },
          {
            id: 'e1_title',
            type: 'heading',
            x: 7,
            y: 28,
            w: 86,
            h: 24,
            content: reportTitle,
            fontSize: 38,
            bold: true,
            color: '#ffffff',
          },
          {
            id: 'e1_sub',
            type: 'text',
            x: 7,
            y: 58,
            w: 80,
            h: 14,
            content: `${isVi ? 'Đơn vị tính' : 'Unit'}: ${unitLabel} · ${isVi ? 'Ngày lập' : 'Date'}: ${new Date().toLocaleDateString('vi-VN')} · ${brandKit.representative}`,
            fontSize: 16,
            color: '#cbd5e1',
          },
        ],
      },
      {
        id: `fin_s2_${Date.now()}`,
        title: isVi ? 'Tổng quan Chỉ số Tài chính (KPI)' : 'Financial KPI Summary',
        layout: 'kpi',
        speakerNotes: keyInsight,
        elements: [
          {
            id: 'e2_hdr',
            type: 'heading',
            x: 5,
            y: 6,
            w: 90,
            h: 12,
            content: isVi ? 'Tổng quan Chỉ số Tài chính Chính' : 'Executive Financial KPIs',
            fontSize: 28,
            bold: true,
            color: primary,
          },
          {
            id: 'e2_kpi1',
            type: 'kpi',
            x: 5,
            y: 24,
            w: 21,
            h: 28,
            content: fmtNum(metrics.totalRev),
            subContent: `${isVi ? 'Tổng Doanh thu' : 'Total Revenue'} (${unitLabel})`,
            bg: '#eff6ff',
            color: primary,
            borderRadius: 12,
          },
          {
            id: 'e2_kpi2',
            type: 'kpi',
            x: 28,
            y: 24,
            w: 21,
            h: 28,
            content: fmtNum(metrics.totalExp),
            subContent: `${isVi ? 'Tổng Chi phí' : 'Total Expense'} (${unitLabel})`,
            bg: '#fef2f2',
            color: '#be123c',
            borderRadius: 12,
          },
          {
            id: 'e2_kpi3',
            type: 'kpi',
            x: 51,
            y: 24,
            w: 21,
            h: 28,
            content: fmtNum(metrics.netProfit),
            subContent: `${isVi ? 'Lợi nhuận Ròng' : 'Net Profit'} (${unitLabel})`,
            bg: '#ecfdf5',
            color: accent,
            borderRadius: 12,
          },
          {
            id: 'e2_kpi4',
            type: 'kpi',
            x: 74,
            y: 24,
            w: 21,
            h: 28,
            content: `${metrics.margin.toFixed(1)}%`,
            subContent: `${isVi ? 'Biên Lợi nhuận' : 'Net Margin'} · ${metrics.growth >= 0 ? '+' : ''}${metrics.growth.toFixed(1)}%`,
            bg: '#f8fafc',
            color: '#0f172a',
            borderRadius: 12,
          },
          {
            id: 'e2_note',
            type: 'text',
            x: 5,
            y: 60,
            w: 90,
            h: 24,
            content: keyInsight,
            fontSize: 16,
            bg: '#f8fafc',
            color: '#334155',
            borderRadius: 10,
          },
        ],
      },
      {
        id: `fin_s3_${Date.now()}`,
        title: isVi ? 'Biểu đồ Doanh thu & Lợi nhuận theo kỳ' : 'Revenue & Profit Trend',
        layout: 'two-column',
        speakerNotes: 'Phân tích xu hướng tăng trưởng doanh thu và lợi nhuận theo từng kỳ.',
        elements: [
          {
            id: 'e3_hdr',
            type: 'heading',
            x: 5,
            y: 6,
            w: 90,
            h: 11,
            content: isVi ? 'Xu hướng Doanh thu & Lợi nhuận' : 'Revenue & Profit Performance',
            fontSize: 26,
            bold: true,
            color: primary,
          },
          {
            id: 'e3_chart1',
            type: 'chart',
            x: 5,
            y: 20,
            w: 44,
            h: 68,
            content: `${isVi ? 'Doanh thu' : 'Revenue'} (${unitLabel})`,
            linkedChart: {
              sourceDocId: selectedSheetId || 'fin_local',
              sourceDocTitle: reportTitle,
              sheetId: 'sheet1',
              sheetName: 'P&L',
              labelCol: 'A',
              valueCol: 'B',
              startRow: 2,
              endRow: rows.length + 1,
              chartType: 'bar',
              labels,
              values: revenues,
              lastSyncedAt: Date.now(),
            },
          },
          {
            id: 'e3_chart2',
            type: 'chart',
            x: 51,
            y: 20,
            w: 44,
            h: 68,
            content: `${isVi ? 'Lợi nhuận ròng' : 'Net Profit'} (${unitLabel})`,
            linkedChart: {
              sourceDocId: selectedSheetId || 'fin_local',
              sourceDocTitle: reportTitle,
              sheetId: 'sheet1',
              sheetName: 'P&L',
              labelCol: 'A',
              valueCol: 'D',
              startRow: 2,
              endRow: rows.length + 1,
              chartType: 'line',
              labels,
              values: profits,
              lastSyncedAt: Date.now(),
            },
          },
        ],
      },
      {
        id: `fin_s4_${Date.now()}`,
        title: isVi ? 'Bảng Chi tiết Kết quả Kinh doanh' : 'Financial Breakdown Table',
        layout: 'blank',
        speakerNotes: 'Chi tiết số liệu từng kỳ báo cáo.',
        elements: [
          {
            id: 'e4_hdr',
            type: 'heading',
            x: 5,
            y: 6,
            w: 90,
            h: 11,
            content: `${isVi ? 'Bảng số liệu chi tiết' : 'Detailed Breakdown'} (${unitLabel})`,
            fontSize: 26,
            bold: true,
            color: primary,
          },
          {
            id: 'e4_tbl',
            type: 'table',
            x: 5,
            y: 20,
            w: 90,
            h: 68,
            content: 'P&L Table',
            tableData: tableRows,
          },
        ],
      },
    ];

    const payload: PptPayload = {
      theme: 'minimal',
      transition: 'slide',
      slides,
      activeSlideIndex: 0,
      master: {
        brandName: brandKit.companyName,
        logoUrl: brandKit.logoDataUrl,
        accentColor: primary,
        fontFamily: brandKit.fontFamily || 'Be Vietnam Pro',
        footerText: brandKit.footerText,
        showSlideNumbers: true,
      },
      brandKit: {
        brandName: brandKit.companyName,
        primaryColor: primary,
        secondaryColor: '#0f172a',
        accentColor: accent,
        bgColor: '#ffffff',
        textColor: '#0f172a',
        fontFamily: brandKit.fontFamily || 'Be Vietnam Pro',
        logoUrl: brandKit.logoDataUrl,
      },
    };

    onCreatePptDoc(reportTitle, payload, 'Báo cáo Ban Giám đốc');
    onClose();
  };

  const handleCreateSummaryDoc = () => {
    const html = `<div style="font-family:'${escapeHtml(brandKit.fontFamily)}',Arial,sans-serif;line-height:1.65;color:#0f172a;">
  <div style="border-bottom:2px solid ${escapeHtml(brandKit.primaryColor)};padding-bottom:10px;margin-bottom:14px;">
    <div style="font-size:12px;font-weight:800;color:${escapeHtml(brandKit.primaryColor)};">${escapeHtml(brandKit.companyName)}</div>
    <h1 style="margin:6px 0 2px;font-size:20px;">${escapeHtml(reportTitle)}</h1>
  </div>
  <p><strong>Tổng Doanh thu:</strong> ${fmtNum(metrics.totalRev)} ${escapeHtml(unitLabel)} · <strong>Tổng Chi phí:</strong> ${fmtNum(metrics.totalExp)} ${escapeHtml(unitLabel)} · <strong>Lợi nhuận ròng:</strong> ${fmtNum(metrics.netProfit)} ${escapeHtml(unitLabel)} (Biên LN: ${metrics.margin.toFixed(1)}%)</p>
  <p><strong>Nhận định điều hành:</strong> ${escapeHtml(keyInsight)}</p>
  <table style="width:100%;border-collapse:collapse;font-size:13px;margin-top:12px;">
    <thead><tr style="background:#f1f5f9;"><th style="border:1px solid #cbd5e1;padding:6px;">Kỳ</th><th style="border:1px solid #cbd5e1;padding:6px;text-align:right;">Doanh thu</th><th style="border:1px solid #cbd5e1;padding:6px;text-align:right;">Chi phí</th><th style="border:1px solid #cbd5e1;padding:6px;text-align:right;">Lợi nhuận</th></tr></thead>
    <tbody>
      ${rows
        .map(
          (r) =>
            `<tr><td style="border:1px solid #cbd5e1;padding:6px;">${escapeHtml(r.period)}</td><td style="border:1px solid #cbd5e1;padding:6px;text-align:right;">${fmtNum(r.revenue)}</td><td style="border:1px solid #cbd5e1;padding:6px;text-align:right;">${fmtNum(r.expense)}</td><td style="border:1px solid #cbd5e1;padding:6px;text-align:right;font-weight:700;">${fmtNum(r.revenue - r.expense)}</td></tr>`
        )
        .join('')}
    </tbody>
  </table>
</div>`;

    onCreateWordDoc(
      `Tóm tắt Tài chính - ${reportTitle}`,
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
      'Báo cáo Ban Giám đốc'
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-3 sm:p-5">
      <div className="w-full max-w-6xl max-h-[92vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'Báo cáo Tài chính & Biểu đồ KPI → VinaSlide 1 chạm' : 'Financial KPI Dashboard → 1-Click VinaSlide'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi
                  ? 'Nạp số liệu từ VinaSheet hoặc nhập nhanh · Tự dựng 4 slide chuẩn Brand Kit doanh nghiệp'
                  : 'Import from VinaSheet or edit inline · Generate 4 branded executive slides'}
              </p>
            </div>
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

        {/* Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left Data Table */}
          <div className="lg:col-span-5 border-r border-slate-200 dark:border-slate-800 p-4 overflow-y-auto space-y-3.5">
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isVi ? 'Tên báo cáo' : 'Report Title'}
                </label>
                <input
                  type="text"
                  value={reportTitle}
                  onChange={(e) => setReportTitle(e.target.value)}
                  className="w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isVi ? 'Đơn vị' : 'Unit'}
                </label>
                <input
                  type="text"
                  value={unitLabel}
                  onChange={(e) => setUnitLabel(e.target.value)}
                  className="w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {excelDocs.length > 0 && (
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                <select
                  value={selectedSheetId}
                  onChange={(e) => handleLoadSheet(e.target.value)}
                  className="w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-slate-800 dark:text-slate-200"
                >
                  <option value="">
                    {isVi ? '-- Nạp trực tiếp từ VinaSheet trong không gian làm việc --' : '-- Import from VinaSheet --'}
                  </option>
                  {excelDocs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {isVi ? 'Bảng số liệu theo kỳ' : 'Period Figures'}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setRows((prev) => [
                      ...prev,
                      { id: `p_${Date.now()}`, period: `Tháng ${prev.length + 1}`, revenue: 500, expense: 320 },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {isVi ? 'Thêm kỳ' : 'Add'}
                </button>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500">
                    <tr>
                      <th className="text-left px-2 py-1.5 font-semibold">{isVi ? 'Kỳ' : 'Period'}</th>
                      <th className="text-right px-2 py-1.5 font-semibold">{isVi ? 'Doanh thu' : 'Rev'}</th>
                      <th className="text-right px-2 py-1.5 font-semibold">{isVi ? 'Chi phí' : 'Exp'}</th>
                      <th className="w-7" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {rows.map((r) => (
                      <tr key={r.id}>
                        <td className="px-1.5 py-1">
                          <input
                            type="text"
                            value={r.period}
                            onChange={(e) =>
                              setRows((prev) => prev.map((x) => (x.id === r.id ? { ...x, period: e.target.value } : x)))
                            }
                            className="w-full bg-transparent px-1 py-0.5 text-slate-900 dark:text-white focus:outline-none"
                          />
                        </td>
                        <td className="px-1.5 py-1">
                          <input
                            type="number"
                            value={r.revenue}
                            onChange={(e) =>
                              setRows((prev) =>
                                prev.map((x) => (x.id === r.id ? { ...x, revenue: Number(e.target.value) || 0 } : x))
                              )
                            }
                            className="w-full bg-transparent text-right px-1 py-0.5 text-slate-900 dark:text-white focus:outline-none"
                          />
                        </td>
                        <td className="px-1.5 py-1">
                          <input
                            type="number"
                            value={r.expense}
                            onChange={(e) =>
                              setRows((prev) =>
                                prev.map((x) => (x.id === r.id ? { ...x, expense: Number(e.target.value) || 0 } : x))
                              )
                            }
                            className="w-full bg-transparent text-right px-1 py-0.5 text-slate-900 dark:text-white focus:outline-none"
                          />
                        </td>
                        <td className="px-1 text-center">
                          <button
                            type="button"
                            onClick={() => setRows((prev) => (prev.length > 1 ? prev.filter((x) => x.id !== r.id) : prev))}
                            className="text-slate-400 hover:text-rose-500 p-0.5"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {isVi ? 'Nhận định chính đưa lên Slide' : 'Executive Key Insight'}
              </label>
              <textarea
                value={keyInsight}
                onChange={(e) => setKeyInsight(e.target.value)}
                rows={3}
                className="w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-2 text-slate-800 dark:text-slate-200"
              />
            </div>
          </div>

          {/* Right Live KPI + Chart Preview */}
          <div className="lg:col-span-7 p-4 overflow-y-auto bg-slate-50/70 dark:bg-slate-950 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-[11px] text-slate-500">{isVi ? 'Tổng Doanh thu' : 'Total Revenue'}</div>
                <div className="text-lg font-bold text-blue-600 dark:text-blue-400 mt-0.5">
                  {fmtNum(metrics.totalRev)}
                </div>
                <div className="text-[10px] text-slate-400">{unitLabel}</div>
              </div>
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-[11px] text-slate-500">{isVi ? 'Tổng Chi phí' : 'Total Expense'}</div>
                <div className="text-lg font-bold text-rose-600 dark:text-rose-400 mt-0.5">
                  {fmtNum(metrics.totalExp)}
                </div>
                <div className="text-[10px] text-slate-400">{unitLabel}</div>
              </div>
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-[11px] text-slate-500">{isVi ? 'Lợi nhuận ròng' : 'Net Profit'}</div>
                <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                  {fmtNum(metrics.netProfit)}
                </div>
                <div className="text-[10px] text-slate-400">{unitLabel}</div>
              </div>
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-[11px] text-slate-500">{isVi ? 'Biên LN · Tăng trưởng' : 'Margin · Growth'}</div>
                <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  {metrics.margin.toFixed(1)}%
                </div>
                <div className="text-[10px] text-emerald-600 font-medium">
                  {metrics.growth >= 0 ? '+' : ''}
                  {metrics.growth.toFixed(1)}% {isVi ? 'so với kỳ đầu' : 'vs start'}
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-3">
                {isVi ? 'Xem trước Biểu đồ Doanh thu · Chi phí · Lợi nhuận' : 'Revenue · Expense · Profit Chart'}
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={metrics.chartData} margin={{ top: 6, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="revenue" name={isVi ? 'Doanh thu' : 'Revenue'} fill={brandKit.primaryColor || '#1d4ed8'} radius={[4, 4, 0, 0]} />
                    <Bar dataKey="expense" name={isVi ? 'Chi phí' : 'Expense'} fill="#f43f5e" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="profit" name={isVi ? 'Lợi nhuận' : 'Profit'} fill={brandKit.accentColor || '#059669'} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="text-xs text-slate-500 dark:text-slate-400">
              {isVi
                ? `Bộ Slide sẽ tự động áp dụng Brand Kit "${brandKit.name}" (${brandKit.companyName}) gồm 4 trang: Trang bìa, Bảng KPI, Biểu đồ 2 cột và Bảng chi tiết P&L.`
                : `Deck applies active Brand Kit "${brandKit.name}" with 4 executive slides.`}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{notice}</div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCreateSummaryDoc}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <FileText className="w-3.5 h-3.5 text-blue-600" />
              {isVi ? 'Xuất Tóm tắt VinaDoc' : 'Summary VinaDoc'}
            </button>
            <button
              type="button"
              onClick={handleGenerateSlideDeck}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shadow-sm"
            >
              <Presentation className="w-3.5 h-3.5" />
              {isVi ? 'Tạo Bộ Slide Ban Giám đốc (4 trang)' : 'Generate Executive VinaSlide (4 Slides)'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
