import React, { useMemo, useRef, useState } from 'react';
import html2canvas from 'html2canvas-pro';
import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  BellRing,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Download,
  GitCompareArrows,
  GripVertical,
  LayoutDashboard,
  Maximize2,
  Minimize2,
  Plus,
  Printer,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type {
  AppLanguage,
  CellStyle,
  ExcelAutomationRule,
  ExcelDashboardWidget,
  ExcelGanttConfig,
  ExcelPayload,
  ExcelSheet,
} from '../types';

export type VinaSheetUltimateTab = 'dashboard' | 'gantt' | 'reconcile' | 'rules';

interface Props {
  lang: AppLanguage;
  docTitle: string;
  payload: ExcelPayload;
  activeSheet: ExcelSheet;
  evaluatedMap: Record<string, string | number | boolean>;
  initialTab?: VinaSheetUltimateTab;
  onUpdatePayload: (next: ExcelPayload) => void;
  onHighlightCells: (
    sheetId: string,
    updates: Array<{ cellRef: string; bg: string; color: string; note?: string }>
  ) => void;
  onAddSheet: (sheet: ExcelSheet, makeActive?: boolean) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

const REMINDERS_STORAGE_KEY = 'vinaoffice_reminders_v1';
const COL_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];
const CHART_COLORS = ['#059669', '#2563eb', '#f59e0b', '#e11d48', '#7c3aed', '#0891b2', '#ea580c', '#4f46e5'];

function parseNum(raw: string | undefined): number {
  if (!raw) return NaN;
  const cleaned = String(raw)
    .replace(/[^\d.,-]/g, '')
    .trim();
  if (!cleaned) return NaN;
  // Handle Vietnamese/European dot-thousand formatting e.g. 12.500.000
  const dotCount = (cleaned.match(/\./g) || []).length;
  const commaCount = (cleaned.match(/,/g) || []).length;
  let normalized = cleaned;
  if (dotCount > 1 && commaCount === 0) {
    normalized = cleaned.replace(/\./g, '');
  } else if (commaCount > 1 && dotCount === 0) {
    normalized = cleaned.replace(/,/g, '');
  } else if (dotCount === 1 && commaCount === 0 && /\.\d{3}$/.test(cleaned)) {
    normalized = cleaned.replace(/\./g, '');
  } else if (commaCount === 1 && dotCount === 0 && /,\d{3}$/.test(cleaned)) {
    normalized = cleaned.replace(/,/g, '');
  } else if (dotCount >= 1 && commaCount === 1) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else {
    normalized = cleaned.replace(/,/g, '');
  }
  const n = Number(normalized);
  return Number.isFinite(n) ? n : NaN;
}

function formatCompactVnd(n: number): string {
  if (!Number.isFinite(n)) return '0';
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)} tỷ`;
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(1)} tr`;
  if (abs >= 1_000) return Math.round(n).toLocaleString('vi-VN');
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function parseFlexibleDate(raw: string | undefined): Date | null {
  if (!raw) return null;
  const s = String(raw).trim();
  if (!s) return null;
  // YYYY-MM-DD
  const iso = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (iso) {
    const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  // DD/MM/YYYY or DD-MM-YYYY
  const vn = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (vn) {
    const d = new Date(Number(vn[3]), Number(vn[2]) - 1, Number(vn[1]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const parsed = new Date(s);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatShortDate(d: Date): string {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}`;
}

function toIsoDate(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function getSheetCellValue(
  sheet: ExcelSheet,
  ref: string,
  activeSheetId: string,
  evaluatedMap: Record<string, string | number | boolean>
): string {
  if (sheet.id === activeSheetId && evaluatedMap[ref] !== undefined) {
    return String(evaluatedMap[ref]);
  }
  const raw = sheet.cells[ref] ?? '';
  if (!raw.startsWith('=')) return raw;
  // Lightweight SUM(A1:A10) fallback for non-active sheets
  const sumMatch = raw.trim().match(/^=SUM\(([A-Z]+)(\d+):([A-Z]+)(\d+)\)$/i);
  if (sumMatch) {
    const col = sumMatch[1].toUpperCase();
    const r1 = Number(sumMatch[2]);
    const r2 = Number(sumMatch[4]);
    let total = 0;
    for (let r = Math.min(r1, r2); r <= Math.max(r1, r2); r++) {
      const v = parseNum(sheet.cells[`${col}${r}`]);
      if (Number.isFinite(v)) total += v;
    }
    return String(total);
  }
  return raw;
}

function detectUsedCols(sheet: ExcelSheet): string[] {
  const cols = new Set<string>();
  Object.keys(sheet.cells).forEach((ref) => {
    const m = ref.match(/^([A-Z]+)\d+$/);
    if (m) cols.add(m[1]);
  });
  const list = Array.from(cols).sort((a, b) => a.length - b.length || a.localeCompare(b));
  return list.length > 0 ? list : ['A', 'B', 'C', 'D', 'E'];
}

function detectMaxRow(sheet: ExcelSheet): number {
  let maxR = 2;
  Object.entries(sheet.cells).forEach(([ref, val]) => {
    if (!String(val || '').trim()) return;
    const m = ref.match(/^[A-Z]+(\d+)$/);
    if (m) maxR = Math.max(maxR, Number(m[1]));
  });
  return Math.min(200, Math.max(2, maxR));
}

export const VinaSheetUltimateStudioModal: React.FC<Props> = ({
  lang,
  docTitle,
  payload,
  activeSheet,
  evaluatedMap,
  initialTab = 'dashboard',
  onUpdatePayload,
  onHighlightCells,
  onAddSheet,
  onNotify,
  onClose,
}) => {
  const [tab, setTab] = useState<VinaSheetUltimateTab>(initialTab);
  const dashboardExportRef = useRef<HTMLDivElement | null>(null);
  const ganttExportRef = useRef<HTMLDivElement | null>(null);
  const [exportingPng, setExportingPng] = useState(false);

  // =========================================================================
  // 1. MULTI-WIDGET DRAG/REORDER EXECUTIVE DASHBOARD
  // =========================================================================
  const defaultWidgets = useMemo<ExcelDashboardWidget[]>(() => {
    if (payload.dashboardWidgets && payload.dashboardWidgets.length > 0) {
      return payload.dashboardWidgets;
    }
    const usedCols = detectUsedCols(activeSheet);
    const maxR = Math.max(5, detectMaxRow(activeSheet));
    const labelCol = usedCols[0] || 'A';
    // Find first numeric column after labelCol
    let valueCol = usedCols[1] || 'B';
    for (const c of usedCols.slice(1)) {
      let numHits = 0;
      for (let r = 2; r <= Math.min(maxR, 15); r++) {
        if (Number.isFinite(parseNum(getSheetCellValue(activeSheet, `${c}${r}`, activeSheet.id, evaluatedMap)))) {
          numHits++;
        }
      }
      if (numHits >= 2) {
        valueCol = c;
        break;
      }
    }
    const headerVal = activeSheet.cells[`${valueCol}1`] || (lang === 'vi' ? 'Giá trị' : 'Value');
    return [
      {
        id: 'w_kpi_sum',
        kind: 'kpi',
        title: `${lang === 'vi' ? 'Tổng' : 'Total'} ${headerVal}`,
        sheetId: activeSheet.id,
        labelCol,
        valueCol,
        startRow: 2,
        endRow: maxR,
        kpiAgg: 'sum',
        accent: '#059669',
        span: 1,
      },
      {
        id: 'w_kpi_avg',
        kind: 'kpi',
        title: `${lang === 'vi' ? 'Trung bình' : 'Average'} ${headerVal}`,
        sheetId: activeSheet.id,
        labelCol,
        valueCol,
        startRow: 2,
        endRow: maxR,
        kpiAgg: 'avg',
        accent: '#2563eb',
        span: 1,
      },
      {
        id: 'w_bar_main',
        kind: 'bar',
        title: `${lang === 'vi' ? 'Biểu đồ Cột:' : 'Bar Chart:'} ${headerVal}`,
        sheetId: activeSheet.id,
        labelCol,
        valueCol,
        startRow: 2,
        endRow: maxR,
        accent: '#059669',
        span: 1,
      },
      {
        id: 'w_waterfall_main',
        kind: 'waterfall',
        title: `${lang === 'vi' ? 'Dòng tiền Waterfall:' : 'Cashflow Waterfall:'} ${headerVal}`,
        sheetId: activeSheet.id,
        labelCol,
        valueCol,
        startRow: 2,
        endRow: maxR,
        accent: '#0891b2',
        span: 1,
      },
    ];
  }, [payload.dashboardWidgets, activeSheet, evaluatedMap, lang]);

  const widgets = payload.dashboardWidgets && payload.dashboardWidgets.length > 0 ? payload.dashboardWidgets : defaultWidgets;
  const [dragWidgetId, setDragWidgetId] = useState<string | null>(null);
  const [newWidgetKind, setNewWidgetKind] = useState<ExcelDashboardWidget['kind']>('bar');
  const [newWidgetTitle, setNewWidgetTitle] = useState('');
  const [newWidgetSheetId, setNewWidgetSheetId] = useState(activeSheet.id);
  const [newWidgetLabelCol, setNewWidgetLabelCol] = useState('A');
  const [newWidgetValueCol, setNewWidgetValueCol] = useState('B');
  const [newWidgetAgg, setNewWidgetAgg] = useState<NonNullable<ExcelDashboardWidget['kpiAgg']>>('sum');

  const saveWidgets = (next: ExcelDashboardWidget[]) => {
    onUpdatePayload({ ...payload, dashboardWidgets: next });
  };

  const handleAddWidget = () => {
    const targetSheet = payload.sheets.find((s) => s.id === newWidgetSheetId) || activeSheet;
    const maxR = Math.max(6, detectMaxRow(targetSheet));
    const colTitle = targetSheet.cells[`${newWidgetValueCol}1`] || newWidgetValueCol;
    const kindLabels: Record<ExcelDashboardWidget['kind'], string> = {
      kpi: 'KPI',
      bar: lang === 'vi' ? 'Biểu đồ Cột' : 'Bar Chart',
      line: lang === 'vi' ? 'Xu hướng Line' : 'Line Trend',
      pie: lang === 'vi' ? 'Tỷ trọng Donut' : 'Donut Share',
      waterfall: lang === 'vi' ? 'Dòng tiền Waterfall' : 'Waterfall Cashflow',
    };
    const w: ExcelDashboardWidget = {
      id: `w_${Date.now()}`,
      kind: newWidgetKind,
      title: newWidgetTitle.trim() || `${kindLabels[newWidgetKind]} — ${colTitle}`,
      sheetId: targetSheet.id,
      labelCol: newWidgetLabelCol,
      valueCol: newWidgetValueCol,
      startRow: 2,
      endRow: maxR,
      kpiAgg: newWidgetAgg,
      accent: CHART_COLORS[widgets.length % CHART_COLORS.length],
      span: newWidgetKind === 'waterfall' ? 2 : 1,
    };
    saveWidgets([...widgets, w]);
    setNewWidgetTitle('');
    onNotify(lang === 'vi' ? `Đã thêm thẻ "${w.title}" vào Dashboard!` : `Added "${w.title}" widget!`);
  };

  const handleMoveWidget = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= widgets.length) return;
    const copy = [...widgets];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    saveWidgets(copy);
  };

  const handleDropWidget = (targetId: string) => {
    if (!dragWidgetId || dragWidgetId === targetId) return;
    const fromIdx = widgets.findIndex((w) => w.id === dragWidgetId);
    const toIdx = widgets.findIndex((w) => w.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    const copy = [...widgets];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    saveWidgets(copy);
    setDragWidgetId(null);
  };

  const extractWidgetSeries = (w: ExcelDashboardWidget) => {
    const sheet = payload.sheets.find((s) => s.id === w.sheetId) || activeSheet;
    const points: Array<{ label: string; value: number }> = [];
    for (let r = w.startRow; r <= w.endRow; r++) {
      const rawLabel = getSheetCellValue(sheet, `${w.labelCol}${r}`, activeSheet.id, evaluatedMap).trim();
      const rawVal = getSheetCellValue(sheet, `${w.valueCol}${r}`, activeSheet.id, evaluatedMap);
      const num = parseNum(rawVal);
      if (!rawLabel && !Number.isFinite(num)) continue;
      if (rawLabel.toLowerCase().startsWith('tổng') || rawLabel.toLowerCase() === 'total') continue;
      if (Number.isFinite(num)) {
        points.push({ label: rawLabel || `D${r}`, value: num });
      }
    }
    return points.slice(0, 14);
  };

  const handleExportNodePng = async (el: HTMLElement | null, fileSuffix: string) => {
    if (!el) return;
    setExportingPng(true);
    try {
      const canvas = await html2canvas(el, { scale: 2, backgroundColor: '#ffffff', useCORS: true });
      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(docTitle || 'VinaSheet').replace(/[^\p{L}\p{N}_-]+/gu, '_')}_${fileSuffix}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      onNotify(lang === 'vi' ? 'Đã xuất hình ảnh PNG sắc nét (2x Retina)!' : 'Exported crisp 2x PNG!');
    } catch {
      onNotify(lang === 'vi' ? 'Không thể xuất ảnh PNG, hãy thử lại.' : 'PNG export failed.');
    } finally {
      setExportingPng(false);
    }
  };

  // =========================================================================
  // 2. INTERACTIVE PROJECT GANTT CHART & TIMELINE
  // =========================================================================
  const [ganttConfig, setGanttConfig] = useState<ExcelGanttConfig>(() => {
    if (payload.ganttConfig) return payload.ganttConfig;
    // Auto-detect date/task columns in active sheet
    const used = detectUsedCols(activeSheet);
    let taskCol = used[0] || 'A';
    let startCol = used[1] || 'B';
    let endCol = used[2] || 'C';
    let progressCol = used[3] || 'D';
    let ownerCol = used[4] || 'E';
    used.forEach((c) => {
      const h = (activeSheet.cells[`${c}1`] || '').toLowerCase();
      if (h.includes('công việc') || h.includes('hạng mục') || h.includes('task')) taskCol = c;
      if (h.includes('bắt đầu') || h.includes('start')) startCol = c;
      if (h.includes('kết thúc') || h.includes('hạn') || h.includes('end')) endCol = c;
      if (h.includes('tiến độ') || h.includes('%') || h.includes('progress')) progressCol = c;
      if (h.includes('phụ trách') || h.includes('owner') || h.includes('người')) ownerCol = c;
    });
    return {
      sheetId: activeSheet.id,
      taskCol,
      startCol,
      endCol,
      progressCol,
      ownerCol,
      startRow: 2,
      endRow: Math.max(12, detectMaxRow(activeSheet)),
    };
  });

  const updateGanttCfg = (patch: Partial<ExcelGanttConfig>) => {
    setGanttConfig((prev) => {
      const next = { ...prev, ...patch };
      onUpdatePayload({ ...payload, ganttConfig: next });
      return next;
    });
  };

  const ganttSheet = payload.sheets.find((s) => s.id === ganttConfig.sheetId) || activeSheet;

  const ganttTasks = useMemo(() => {
    const list: Array<{
      row: number;
      name: string;
      start: Date;
      end: Date;
      progress: number;
      owner: string;
    }> = [];
    for (let r = ganttConfig.startRow; r <= ganttConfig.endRow; r++) {
      const name = getSheetCellValue(ganttSheet, `${ganttConfig.taskCol}${r}`, activeSheet.id, evaluatedMap).trim();
      const sDate = parseFlexibleDate(
        getSheetCellValue(ganttSheet, `${ganttConfig.startCol}${r}`, activeSheet.id, evaluatedMap)
      );
      const eDate = parseFlexibleDate(
        getSheetCellValue(ganttSheet, `${ganttConfig.endCol}${r}`, activeSheet.id, evaluatedMap)
      );
      if (!name || !sDate || !eDate) continue;
      const pRaw = getSheetCellValue(ganttSheet, `${ganttConfig.progressCol}${r}`, activeSheet.id, evaluatedMap);
      let pct = parseNum(pRaw);
      if (!Number.isFinite(pct)) pct = 0;
      if (pct > 0 && pct <= 1 && !String(pRaw).includes('%')) pct = Math.round(pct * 100);
      pct = Math.max(0, Math.min(100, Math.round(pct)));
      const owner = ganttConfig.ownerCol
        ? getSheetCellValue(ganttSheet, `${ganttConfig.ownerCol}${r}`, activeSheet.id, evaluatedMap).trim()
        : '';
      list.push({
        row: r,
        name,
        start: sDate,
        end: eDate >= sDate ? eDate : sDate,
        progress: pct,
        owner,
      });
    }
    return list;
  }, [ganttSheet, ganttConfig, activeSheet.id, evaluatedMap]);

  const ganttBounds = useMemo(() => {
    if (ganttTasks.length === 0) return null;
    let minMs = ganttTasks[0].start.getTime();
    let maxMs = ganttTasks[0].end.getTime();
    ganttTasks.forEach((t) => {
      minMs = Math.min(minMs, t.start.getTime());
      maxMs = Math.max(maxMs, t.end.getTime());
    });
    const padMs = 86400_000 * 2;
    const startMs = minMs - padMs;
    const endMs = Math.max(maxMs + padMs, startMs + 86400_000 * 7);
    const totalDays = Math.max(7, Math.ceil((endMs - startMs) / 86400_000));
    return { startMs, endMs, totalDays };
  }, [ganttTasks]);

  const handleGenerateSampleGanttSheet = () => {
    const today = new Date();
    const dayShift = (offset: number) => {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
      return toIsoDate(d);
    };
    const rows = [
      ['Hạng mục Công việc', 'Ngày bắt đầu', 'Ngày kết thúc', 'Tiến độ (%)', 'Người phụ trách', 'Trạng thái'],
      ['1. Khảo sát & Chốt phạm vi Dự án', dayShift(-10), dayShift(-5), '100%', 'Minh Nghĩa', 'Hoàn thành'],
      ['2. Thiết kế UI/UX & Wireframe', dayShift(-6), dayShift(-1), '100%', 'Lan Anh', 'Hoàn thành'],
      ['3. Phát triển Module Lõi (Backend/API)', dayShift(-3), dayShift(5), '70%', 'Hoàng Nam', 'Đang chạy'],
      ['4. Xây dựng Giao diện & Tích hợp', dayShift(0), dayShift(8), '45%', 'Quốc Bảo', 'Đang chạy'],
      ['5. Kiểm thử Bảo mật & Hiệu năng QA', dayShift(6), dayShift(11), '15%', 'Thu Hà', 'Chuẩn bị'],
      ['6. Đào tạo Nhân sự & Viết HDSD', dayShift(9), dayShift(13), '0%', 'Ngọc Trâm', 'Chưa bắt đầu'],
      ['7. Go-Live & Nghiệm thu Bàn giao', dayShift(13), dayShift(15), '0%', 'Minh Nghĩa', 'Mốc chính'],
    ];
    const cells: Record<string, string> = {};
    const styles: Record<string, CellStyle> = {};
    rows.forEach((row, rIdx) => {
      const rn = rIdx + 1;
      row.forEach((val, cIdx) => {
        const ref = `${COL_LETTERS[cIdx]}${rn}`;
        cells[ref] = val;
        if (rIdx === 0) {
          styles[ref] = { bold: true, bg: '#ecfdf5', color: '#065f46', align: cIdx === 0 ? 'left' : 'center' };
        } else if (cIdx === 3) {
          styles[ref] = { align: 'right', bold: true, color: '#047857' };
        }
      });
    });
    const newId = `sh_gantt_${Date.now()}`;
    const sheet: ExcelSheet = {
      id: newId,
      name: lang === 'vi' ? 'Tiến độ Dự án (Gantt)' : 'Project Gantt Plan',
      cells,
      styles,
      colWidths: { A: 260, B: 115, C: 115, D: 100, E: 130, F: 120 },
      freezeRow1: true,
      colCount: 8,
    };
    onAddSheet(sheet, true);
    updateGanttCfg({
      sheetId: newId,
      taskCol: 'A',
      startCol: 'B',
      endCol: 'C',
      progressCol: 'D',
      ownerCol: 'E',
      startRow: 2,
      endRow: 10,
    });
    onNotify(lang === 'vi' ? 'Đã tạo Sheet Tiến độ Dự án mẫu & vẽ biểu đồ Gantt!' : 'Generated sample Gantt project sheet!');
  };

  // =========================================================================
  // 3. TWO-WAY BANK <-> INVOICE RECONCILIATION ENGINE
  // =========================================================================
  const [recSheetAId, setRecSheetAId] = useState(payload.sheets[0]?.id || activeSheet.id);
  const [recSheetBId, setRecSheetBId] = useState(payload.sheets[1]?.id || payload.sheets[0]?.id || activeSheet.id);
  const [recKeyColA, setRecKeyColA] = useState('A');
  const [recAmtColA, setRecAmtColA] = useState('C');
  const [recKeyColB, setRecKeyColB] = useState('A');
  const [recAmtColB, setRecAmtColB] = useState('C');
  const [recTolerance, setRecTolerance] = useState(1000);
  const [recFilter, setRecFilter] = useState<'all' | 'matched' | 'diff' | 'onlyA' | 'onlyB' | 'dup'>('all');

  const recSheetA = payload.sheets.find((s) => s.id === recSheetAId) || activeSheet;
  const recSheetB = payload.sheets.find((s) => s.id === recSheetBId) || activeSheet;

  const reconciliation = useMemo(() => {
    type RowRec = {
      key: string;
      rowA?: number;
      rowB?: number;
      amtA: number | null;
      amtB: number | null;
      delta: number;
      status: 'matched' | 'diff' | 'onlyA' | 'onlyB' | 'dup';
      note: string;
    };

    const readMap = (sheet: ExcelSheet, keyCol: string, amtCol: string) => {
      const map = new Map<string, Array<{ row: number; amt: number }>>();
      const maxR = detectMaxRow(sheet);
      for (let r = 2; r <= maxR; r++) {
        const key = getSheetCellValue(sheet, `${keyCol}${r}`, activeSheet.id, evaluatedMap).trim().toUpperCase();
        if (!key || key.startsWith('TỔNG') || key === 'TOTAL') continue;
        const amt = parseNum(getSheetCellValue(sheet, `${amtCol}${r}`, activeSheet.id, evaluatedMap));
        const val = Number.isFinite(amt) ? amt : 0;
        const arr = map.get(key) || [];
        arr.push({ row: r, amt: val });
        map.set(key, arr);
      }
      return map;
    };

    const mapA = readMap(recSheetA, recKeyColA, recAmtColA);
    const mapB = readMap(recSheetB, recKeyColB, recAmtColB);
    const allKeys = Array.from(new Set([...mapA.keys(), ...mapB.keys()]));

    const rows: RowRec[] = [];
    allKeys.forEach((key) => {
      const listA = mapA.get(key) || [];
      const listB = mapB.get(key) || [];
      if (listA.length > 1 || listB.length > 1) {
        const sumA = listA.reduce((s, x) => s + x.amt, 0);
        const sumB = listB.reduce((s, x) => s + x.amt, 0);
        rows.push({
          key,
          rowA: listA[0]?.row,
          rowB: listB[0]?.row,
          amtA: listA.length ? sumA : null,
          amtB: listB.length ? sumB : null,
          delta: sumA - sumB,
          status: 'dup',
          note:
            lang === 'vi'
              ? `Trùng mã (${listA.length} dòng ở A, ${listB.length} dòng ở B)`
              : `Duplicate key (${listA.length} in A, ${listB.length} in B)`,
        });
      } else if (listA.length === 1 && listB.length === 0) {
        rows.push({
          key,
          rowA: listA[0].row,
          amtA: listA[0].amt,
          amtB: null,
          delta: listA[0].amt,
          status: 'onlyA',
          note: lang === 'vi' ? `Thiếu ở "${recSheetB.name}"` : `Missing in "${recSheetB.name}"`,
        });
      } else if (listA.length === 0 && listB.length === 1) {
        rows.push({
          key,
          rowB: listB[0].row,
          amtA: null,
          amtB: listB[0].amt,
          delta: -listB[0].amt,
          status: 'onlyB',
          note: lang === 'vi' ? `Thiếu ở "${recSheetA.name}"` : `Missing in "${recSheetA.name}"`,
        });
      } else {
        const a = listA[0];
        const b = listB[0];
        const diff = a.amt - b.amt;
        const ok = Math.abs(diff) <= recTolerance;
        rows.push({
          key,
          rowA: a.row,
          rowB: b.row,
          amtA: a.amt,
          amtB: b.amt,
          delta: diff,
          status: ok ? 'matched' : 'diff',
          note: ok
            ? lang === 'vi'
              ? 'Khớp hoàn toàn'
              : 'Exact match'
            : lang === 'vi'
            ? `Lệch ${diff > 0 ? '+' : ''}${Math.round(diff).toLocaleString('vi-VN')} đ`
            : `Delta ${diff > 0 ? '+' : ''}${Math.round(diff).toLocaleString('en-US')}`,
        });
      }
    });

    const stats = {
      total: rows.length,
      matched: rows.filter((r) => r.status === 'matched').length,
      diff: rows.filter((r) => r.status === 'diff').length,
      onlyA: rows.filter((r) => r.status === 'onlyA').length,
      onlyB: rows.filter((r) => r.status === 'onlyB').length,
      dup: rows.filter((r) => r.status === 'dup').length,
      totalDelta: rows.reduce((s, r) => s + Math.abs(r.delta), 0),
    };
    return { rows, stats };
  }, [recSheetA, recSheetB, recKeyColA, recAmtColA, recKeyColB, recAmtColB, recTolerance, activeSheet.id, evaluatedMap, lang]);

  const handleGenerateSampleReconcileSheets = () => {
    const idA = `sh_bank_${Date.now()}`;
    const idB = `sh_inv_${Date.now() + 1}`;
    const bankRows = [
      ['Mã giao dịch / HĐ', 'Nội dung sao kê', 'Số tiền (VNĐ)', 'Ngày'],
      ['HD-2026-001', 'TT Công ty Minh Phát', '25000000', '2026-12-01'],
      ['HD-2026-002', 'TT Công ty Hoàng Long', '18500000', '2026-12-02'],
      ['HD-2026-003', 'TT Đại lý Tân Tiến (thiếu phí)', '11850000', '2026-12-03'],
      ['HD-2026-004', 'TT Công ty Sao Mai', '42000000', '2026-12-05'],
      ['HD-2026-005', 'Khách lẻ chuyển dư chưa xuất HĐ', '6500000', '2026-12-06'],
      ['HD-2026-002', 'CK trùng lần 2 Hoàng Long', '18500000', '2026-12-07'],
    ];
    const invRows = [
      ['Mã hóa đơn', 'Khách hàng', 'Tổng tiền HĐ (VNĐ)', 'Hạn thanh toán'],
      ['HD-2026-001', 'Công ty Minh Phát', '25000000', '2026-12-10'],
      ['HD-2026-002', 'Công ty Hoàng Long', '18500000', '2026-12-10'],
      ['HD-2026-003', 'Đại lý Tân Tiến', '12000000', '2026-12-12'],
      ['HD-2026-004', 'Công ty Sao Mai', '42000000', '2026-12-15'],
      ['HD-2026-006', 'Công ty Ánh Dương (chưa CK)', '31000000', '2026-12-16'],
    ];
    const buildSheet = (id: string, name: string, data: string[][]): ExcelSheet => {
      const cells: Record<string, string> = {};
      const styles: Record<string, CellStyle> = {};
      data.forEach((row, rIdx) => {
        row.forEach((val, cIdx) => {
          const ref = `${COL_LETTERS[cIdx]}${rIdx + 1}`;
          cells[ref] = val;
          if (rIdx === 0) styles[ref] = { bold: true, bg: '#eff6ff', color: '#1e3a8a' };
          else if (cIdx === 2) styles[ref] = { align: 'right', format: 'vnd' };
        });
      });
      return { id, name, cells, styles, colWidths: { A: 145, B: 230, C: 145, D: 115 }, freezeRow1: true, colCount: 6 };
    };
    const sA = buildSheet(idA, 'Sao kê Ngân hàng', bankRows);
    const sB = buildSheet(idB, 'Sổ Hóa đơn', invRows);
    onUpdatePayload({
      ...payload,
      activeSheetId: idA,
      sheets: [...payload.sheets, sA, sB],
    });
    setRecSheetAId(idA);
    setRecSheetBId(idB);
    setRecKeyColA('A');
    setRecAmtColA('C');
    setRecKeyColB('A');
    setRecAmtColB('C');
    onNotify(lang === 'vi' ? 'Đã tạo 2 sheet mẫu "Sao kê Ngân hàng" & "Sổ Hóa đơn" để đối soát ngay!' : 'Created 2 sample reconciliation sheets!');
  };

  const handleHighlightDiscrepancies = () => {
    const updatesA: Array<{ cellRef: string; bg: string; color: string; note?: string }> = [];
    const updatesB: Array<{ cellRef: string; bg: string; color: string; note?: string }> = [];
    reconciliation.rows.forEach((r) => {
      if (r.status === 'matched') return;
      const bg = r.status === 'diff' ? '#fef3c7' : r.status === 'dup' ? '#f3e8ff' : '#ffe4e6';
      const color = r.status === 'diff' ? '#92400e' : r.status === 'dup' ? '#6b21a8' : '#be123c';
      if (r.rowA) {
        updatesA.push({ cellRef: `${recKeyColA}${r.rowA}`, bg, color, note: `Đối soát: ${r.note}` });
        updatesA.push({ cellRef: `${recAmtColA}${r.rowA}`, bg, color, note: `Đối soát: ${r.note}` });
      }
      if (r.rowB) {
        updatesB.push({ cellRef: `${recKeyColB}${r.rowB}`, bg, color, note: `Đối soát: ${r.note}` });
        updatesB.push({ cellRef: `${recAmtColB}${r.rowB}`, bg, color, note: `Đối soát: ${r.note}` });
      }
    });
    if (updatesA.length > 0) onHighlightCells(recSheetA.id, updatesA);
    if (updatesB.length > 0 && recSheetB.id !== recSheetA.id) onHighlightCells(recSheetB.id, updatesB);
    onNotify(
      lang === 'vi'
        ? `Đã tô màu cảnh báo & gắn ghi chú cho ${updatesA.length + updatesB.length} ô lệch đối soát!`
        : `Highlighted ${updatesA.length + updatesB.length} discrepancy cells!`
    );
  };

  const handleExportReconcileSheet = () => {
    const cells: Record<string, string> = {};
    const styles: Record<string, CellStyle> = {};
    const headers = [
      'Mã đối chiếu',
      `Số tiền (${recSheetA.name})`,
      `Số tiền (${recSheetB.name})`,
      'Chênh lệch (Δ)',
      'Trạng thái',
      'Chi tiết',
    ];
    headers.forEach((h, cIdx) => {
      const ref = `${COL_LETTERS[cIdx]}1`;
      cells[ref] = h;
      styles[ref] = { bold: true, bg: '#0f172a', color: '#ffffff', align: cIdx >= 1 && cIdx <= 3 ? 'right' : 'left' };
    });
    const statusLabel: Record<string, string> = {
      matched: 'Khớp 100%',
      diff: 'Lệch tiền',
      onlyA: `Thiếu ở ${recSheetB.name}`,
      onlyB: `Thiếu ở ${recSheetA.name}`,
      dup: 'Trùng mã',
    };
    reconciliation.rows.forEach((r, idx) => {
      const rn = idx + 2;
      const vals = [
        r.key,
        r.amtA !== null ? String(r.amtA) : '',
        r.amtB !== null ? String(r.amtB) : '',
        String(r.delta),
        statusLabel[r.status] || r.status,
        r.note,
      ];
      const rowBg =
        r.status === 'matched'
          ? '#ecfdf5'
          : r.status === 'diff'
          ? '#fef3c7'
          : r.status === 'dup'
          ? '#f3e8ff'
          : '#ffe4e6';
      const rowColor =
        r.status === 'matched'
          ? '#065f46'
          : r.status === 'diff'
          ? '#92400e'
          : r.status === 'dup'
          ? '#6b21a8'
          : '#be123c';
      vals.forEach((v, cIdx) => {
        const ref = `${COL_LETTERS[cIdx]}${rn}`;
        cells[ref] = v;
        styles[ref] = {
          bg: rowBg,
          color: rowColor,
          bold: cIdx === 0 || cIdx === 4,
          align: cIdx >= 1 && cIdx <= 3 ? 'right' : 'left',
          format: cIdx >= 1 && cIdx <= 3 && v !== '' ? 'vnd' : undefined,
        };
      });
    });
    const reportSheet: ExcelSheet = {
      id: `sh_rec_${Date.now()}`,
      name: lang === 'vi' ? 'Báo cáo Đối soát' : 'Reconciliation Report',
      cells,
      styles,
      colWidths: { A: 140, B: 155, C: 155, D: 145, E: 150, F: 240 },
      freezeRow1: true,
      colCount: 8,
    };
    onAddSheet(reportSheet, true);
    onNotify(lang === 'vi' ? 'Đã xuất Sheet "Báo cáo Đối soát" mới!' : 'Exported new Reconciliation Report sheet!');
  };

  // =========================================================================
  // 4. NO-CODE SHEET AUTOMATION & ALERT RULES -> NHẮC HẠN & VIỆC
  // =========================================================================
  const rules = payload.automationRules || [];
  const [ruleName, setRuleName] = useState('');
  const [ruleCol, setRuleCol] = useState('B');
  const [ruleOp, setRuleOp] = useState<ExcelAutomationRule['op']>('lt');
  const [ruleThreshold, setRuleThreshold] = useState('10');
  const [ruleBadge, setRuleBadge] = useState('⚠️ Cảnh báo');
  const [ruleBg, setRuleBg] = useState('#ffe4e6');
  const [ruleColor, setRuleColor] = useState('#be123c');

  const saveRules = (next: ExcelAutomationRule[]) => {
    onUpdatePayload({ ...payload, automationRules: next });
  };

  const handleAddRule = (preset?: Partial<ExcelAutomationRule>) => {
    const newRule: ExcelAutomationRule = {
      id: `rule_${Date.now()}`,
      name:
        preset?.name ||
        ruleName.trim() ||
        `${lang === 'vi' ? 'Quy tắc cột' : 'Column rule'} ${preset?.col || ruleCol}`,
      sheetId: activeSheet.id,
      col: preset?.col || ruleCol,
      op: preset?.op || ruleOp,
      threshold: preset?.threshold ?? ruleThreshold,
      highlightBg: preset?.highlightBg || ruleBg,
      highlightColor: preset?.highlightColor || ruleColor,
      badgeText: preset?.badgeText || ruleBadge || '⚠️ Cảnh báo',
      pushToReminders: true,
      enabled: true,
    };
    saveRules([...rules, newRule]);
    if (!preset) setRuleName('');
    onNotify(lang === 'vi' ? `Đã thêm quy tắc "${newRule.name}"!` : `Added rule "${newRule.name}"!`);
  };

  const ruleMatches = useMemo(() => {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const hits: Array<{
      rule: ExcelAutomationRule;
      sheet: ExcelSheet;
      row: number;
      cellRef: string;
      rowLabel: string;
      value: string;
    }> = [];

    rules
      .filter((r) => r.enabled)
      .forEach((rule) => {
        const sheet = payload.sheets.find((s) => s.id === rule.sheetId) || activeSheet;
        const maxR = detectMaxRow(sheet);
        const threshNum = parseNum(rule.threshold);
        for (let row = 2; row <= maxR; row++) {
          const cellRef = `${rule.col}${row}`;
          const rawVal = getSheetCellValue(sheet, cellRef, activeSheet.id, evaluatedMap).trim();
          if (!rawVal) continue;
          const rowLabel =
            getSheetCellValue(sheet, `A${row}`, activeSheet.id, evaluatedMap).trim() || `Dòng ${row}`;
          let matched = false;
          if (rule.op === 'overdue_date') {
            const d = parseFlexibleDate(rawVal);
            if (d && d.getTime() < todayStart.getTime()) matched = true;
          } else if (rule.op === 'contains') {
            if (rule.threshold && rawVal.toLowerCase().includes(rule.threshold.toLowerCase())) matched = true;
          } else if (rule.op === 'eq') {
            const vNum = parseNum(rawVal);
            if (Number.isFinite(vNum) && Number.isFinite(threshNum)) matched = vNum === threshNum;
            else matched = rawVal.toLowerCase() === rule.threshold.toLowerCase();
          } else {
            const vNum = parseNum(rawVal);
            if (Number.isFinite(vNum) && Number.isFinite(threshNum)) {
              if (rule.op === 'lt') matched = vNum < threshNum;
              if (rule.op === 'lte') matched = vNum <= threshNum;
              if (rule.op === 'gt') matched = vNum > threshNum;
              if (rule.op === 'gte') matched = vNum >= threshNum;
            }
          }
          if (matched) {
            hits.push({ rule, sheet, row, cellRef, rowLabel, value: rawVal });
          }
        }
      });
    return hits;
  }, [rules, payload.sheets, activeSheet, evaluatedMap]);

  const handleApplyRulesToSheet = () => {
    if (ruleMatches.length === 0) {
      onNotify(lang === 'vi' ? 'Chưa có ô nào khớp quy tắc hiện tại.' : 'No cells match active rules.');
      return;
    }
    const bySheet = new Map<string, Array<{ cellRef: string; bg: string; color: string; note?: string }>>();
    ruleMatches.forEach((h) => {
      const arr = bySheet.get(h.sheet.id) || [];
      arr.push({
        cellRef: h.cellRef,
        bg: h.rule.highlightBg,
        color: h.rule.highlightColor,
        note: `${h.rule.badgeText} — ${h.rule.name} (${h.value})`,
      });
      bySheet.set(h.sheet.id, arr);
    });
    bySheet.forEach((updates, sheetId) => onHighlightCells(sheetId, updates));
    onNotify(
      lang === 'vi'
        ? `Đã tô màu & gắn ghi chú cảnh báo cho ${ruleMatches.length} ô theo quy tắc tự động!`
        : `Applied highlight & notes to ${ruleMatches.length} matched cells!`
    );
  };

  const handlePushRulesToReminders = () => {
    if (ruleMatches.length === 0) {
      onNotify(lang === 'vi' ? 'Không có cảnh báo nào để đẩy sang Nhắc hạn & Việc.' : 'No alerts to push.');
      return;
    }
    try {
      const existingRaw = localStorage.getItem(REMINDERS_STORAGE_KEY);
      const existing: Array<{
        id: string;
        title: string;
        date: string;
        time: string;
        note?: string;
        priority: 'normal' | 'high' | 'urgent';
        repeat: 'none' | 'daily' | 'weekly';
        done: boolean;
        createdAt: number;
      }> = existingRaw ? JSON.parse(existingRaw) : [];

      const todayIso = toIsoDate(new Date());
      let addedCount = 0;
      const existingTitles = new Set(existing.map((item) => item.title));

      ruleMatches.slice(0, 15).forEach((hit, idx) => {
        const title = `[VinaSheet] ${hit.rule.badgeText}: ${hit.rowLabel} (${hit.cellRef} = ${hit.value})`;
        if (existingTitles.has(title)) return;
        existing.unshift({
          id: `rem_sheet_${Date.now()}_${idx}`,
          title,
          date: todayIso,
          time: '09:00',
          note: `Tài liệu: ${docTitle} · Sheet: ${hit.sheet.name} · Quy tắc: ${hit.rule.name}`,
          priority: hit.rule.op === 'overdue_date' ? 'urgent' : 'high',
          repeat: 'none',
          done: false,
          createdAt: Date.now() + idx,
        });
        existingTitles.add(title);
        addedCount++;
      });

      localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(existing));
      onNotify(
        addedCount > 0
          ? lang === 'vi'
            ? `Đã đẩy ${addedCount} cảnh báo sang mục "Nhắc hạn & Việc" (Biểu tượng Đồng hồ trên thanh công cụ)!`
            : `Pushed ${addedCount} alerts to Reminders!`
          : lang === 'vi'
          ? 'Các cảnh báo này đã tồn tại trong Nhắc hạn & Việc.'
          : 'These alerts are already in Reminders.'
      );
    } catch {
      onNotify(lang === 'vi' ? 'Không thể lưu vào Nhắc hạn & Việc.' : 'Could not save reminders.');
    }
  };

  // =========================================================================
  // SVG WIDGET RENDERER FOR EXECUTIVE DASHBOARD
  // =========================================================================
  const renderWidgetBody = (w: ExcelDashboardWidget) => {
    const series = extractWidgetSeries(w);
    if (series.length === 0) {
      return (
        <div className="h-36 flex items-center justify-center text-xs text-slate-400 text-center px-4">
          {lang === 'vi'
            ? `Chưa có dữ liệu số ở cột ${w.valueCol} (dòng ${w.startRow}–${w.endRow}).`
            : `No numeric values in col ${w.valueCol} (rows ${w.startRow}-${w.endRow}).`}
        </div>
      );
    }

    if (w.kind === 'kpi') {
      const vals = series.map((s) => s.value);
      const sum = vals.reduce((a, b) => a + b, 0);
      const avg = sum / vals.length;
      const max = Math.max(...vals);
      const min = Math.min(...vals);
      const displayVal =
        w.kpiAgg === 'avg'
          ? avg
          : w.kpiAgg === 'max'
          ? max
          : w.kpiAgg === 'min'
          ? min
          : w.kpiAgg === 'count'
          ? vals.length
          : sum;
      return (
        <div className="flex flex-col justify-between py-2">
          <div
            className="text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums"
            style={{ color: w.accent || '#059669' }}
          >
            {w.kpiAgg === 'count' ? vals.length : formatCompactVnd(displayVal)}
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            <span>
              Min: <strong className="text-slate-700 dark:text-slate-200">{formatCompactVnd(min)}</strong>
            </span>
            <span>
              Max: <strong className="text-slate-700 dark:text-slate-200">{formatCompactVnd(max)}</strong>
            </span>
            <span>{vals.length} mục</span>
          </div>
          {/* Mini Sparkline Bar */}
          <div className="mt-2.5 flex items-end gap-1 h-8">
            {series.slice(0, 12).map((pt, i) => {
              const hPct = max > 0 ? Math.max(12, Math.round((Math.abs(pt.value) / Math.max(Math.abs(max), Math.abs(min), 1)) * 100)) : 20;
              return (
                <div
                  key={i}
                  title={`${pt.label}: ${Math.round(pt.value).toLocaleString('vi-VN')}`}
                  className="flex-1 rounded-t-sm transition-all"
                  style={{
                    height: `${hPct}%`,
                    backgroundColor: pt.value < 0 ? '#e11d48' : w.accent || '#059669',
                    opacity: 0.78,
                  }}
                />
              );
            })}
          </div>
        </div>
      );
    }

    if (w.kind === 'bar') {
      const maxAbs = Math.max(...series.map((s) => Math.abs(s.value)), 1);
      return (
        <div className="h-44 flex items-end gap-2 pt-4 pb-1 px-1">
          {series.map((pt, i) => {
            const pct = Math.max(8, Math.round((Math.abs(pt.value) / maxAbs) * 100));
            return (
              <div key={i} className="flex-1 min-w-0 flex flex-col items-center h-full justify-end group">
                <span className="text-[9.5px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums mb-1 truncate max-w-full">
                  {formatCompactVnd(pt.value)}
                </span>
                <div
                  className="w-full max-w-[34px] rounded-t-md transition-all group-hover:opacity-90"
                  style={{
                    height: `${pct * 0.72}%`,
                    backgroundColor: pt.value < 0 ? '#e11d48' : CHART_COLORS[i % CHART_COLORS.length],
                  }}
                  title={`${pt.label}: ${Math.round(pt.value).toLocaleString('vi-VN')}`}
                />
                <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-full mt-1.5">
                  {pt.label}
                </span>
              </div>
            );
          })}
        </div>
      );
    }

    if (w.kind === 'line') {
      const minV = Math.min(...series.map((s) => s.value), 0);
      const maxV = Math.max(...series.map((s) => s.value), 1);
      const range = maxV - minV || 1;
      const svgW = 360;
      const svgH = 145;
      const padX = 18;
      const padY = 18;
      const coords = series.map((pt, i) => {
        const x = padX + (series.length === 1 ? (svgW - padX * 2) / 2 : (i / (series.length - 1)) * (svgW - padX * 2));
        const y = svgH - padY - ((pt.value - minV) / range) * (svgH - padY * 2);
        return { x, y, ...pt };
      });
      const poly = coords.map((c) => `${c.x},${c.y}`).join(' ');
      const area = `${padX},${svgH - padY} ${poly} ${coords[coords.length - 1].x},${svgH - padY}`;
      return (
        <div className="w-full">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-40 overflow-visible">
            <polygon points={area} fill={w.accent || '#2563eb'} fillOpacity="0.12" />
            <polyline fill="none" stroke={w.accent || '#2563eb'} strokeWidth="2.5" strokeLinejoin="round" points={poly} />
            {coords.map((c, i) => (
              <g key={i}>
                <circle cx={c.x} cy={c.y} r="3.8" fill="#ffffff" stroke={w.accent || '#2563eb'} strokeWidth="2" />
                <text x={c.x} y={c.y - 7} textAnchor="middle" className="fill-slate-600 dark:fill-slate-300 text-[8.5px] font-semibold">
                  {formatCompactVnd(c.value)}
                </text>
              </g>
            ))}
          </svg>
          <div className="flex items-center justify-between gap-1 text-[10px] text-slate-500 px-2">
            {series.slice(0, 6).map((s, i) => (
              <span key={i} className="truncate">
                {s.label}
              </span>
            ))}
          </div>
        </div>
      );
    }

    if (w.kind === 'pie') {
      const posSeries = series.map((s) => ({ ...s, abs: Math.abs(s.value) })).filter((s) => s.abs > 0);
      const total = posSeries.reduce((a, b) => a + b.abs, 0) || 1;
      let cumAngle = -Math.PI / 2;
      const cx = 64;
      const cy = 64;
      const rOuter = 54;
      const rInner = 30;
      const slices = posSeries.slice(0, 7).map((item, i) => {
        const angle = (item.abs / total) * Math.PI * 2;
        const x1 = cx + rOuter * Math.cos(cumAngle);
        const y1 = cy + rOuter * Math.sin(cumAngle);
        const x2 = cx + rOuter * Math.cos(cumAngle + angle);
        const y2 = cy + rOuter * Math.sin(cumAngle + angle);
        const ix1 = cx + rInner * Math.cos(cumAngle + angle);
        const iy1 = cy + rInner * Math.sin(cumAngle + angle);
        const ix2 = cx + rInner * Math.cos(cumAngle);
        const iy2 = cy + rInner * Math.sin(cumAngle);
        const large = angle > Math.PI ? 1 : 0;
        const d = `M ${x1} ${y1} A ${rOuter} ${rOuter} 0 ${large} 1 ${x2} ${y2} L ${ix1} ${iy1} A ${rInner} ${rInner} 0 ${large} 0 ${ix2} ${iy2} Z`;
        cumAngle += angle;
        return { d, color: CHART_COLORS[i % CHART_COLORS.length], label: item.label, pct: Math.round((item.abs / total) * 100) };
      });
      return (
        <div className="flex items-center gap-4 py-1">
          <svg viewBox="0 0 128 128" className="w-32 h-32 shrink-0">
            {slices.map((s, i) => (
              <path key={i} d={s.d} fill={s.color} stroke="#ffffff" strokeWidth="1.5" />
            ))}
            <text x={cx} y={cy + 4} textAnchor="middle" className="fill-slate-800 dark:fill-slate-100 text-[10px] font-bold">
              {formatCompactVnd(total)}
            </text>
          </svg>
          <div className="flex-1 min-w-0 space-y-1.5">
            {slices.map((s, i) => (
              <div key={i} className="flex items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: s.color }} />
                  <span className="truncate text-slate-700 dark:text-slate-200">{s.label}</span>
                </div>
                <span className="font-bold tabular-nums text-slate-800 dark:text-slate-100 shrink-0">{s.pct}%</span>
              </div>
            ))}
          </div>
        </div>
      );
    }

    // CASHFLOW WATERFALL CHART (Floating positive/negative bars + final Net Total bar)
    let running = 0;
    const steps: Array<{ label: string; start: number; end: number; value: number; isTotal?: boolean }> = series
      .slice(0, 8)
      .map((pt) => {
        const start = running;
        running += pt.value;
        return { label: pt.label, start, end: running, value: pt.value };
      });
    steps.push({ label: lang === 'vi' ? 'Tổng ròng' : 'Net Total', start: 0, end: running, value: running, isTotal: true });

    const allY = steps.flatMap((s) => [s.start, s.end, 0]);
    const minY = Math.min(...allY);
    const maxY = Math.max(...allY);
    const spanY = maxY - minY || 1;
    const svgW = 460;
    const svgH = 165;
    const topPad = 20;
    const botPad = 24;
    const plotH = svgH - topPad - botPad;
    const yOf = (v: number) => topPad + ((maxY - v) / spanY) * plotH;
    const colW = svgW / steps.length;
    const barW = Math.min(38, colW * 0.62);

    return (
      <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-44 overflow-visible">
        <line x1={0} y1={yOf(0)} x2={svgW} y2={yOf(0)} stroke="#cbd5e1" strokeDasharray="3 3" strokeWidth="1" />
        {steps.map((st, i) => {
          const x = i * colW + (colW - barW) / 2;
          const yTop = yOf(Math.max(st.start, st.end));
          const yBot = yOf(Math.min(st.start, st.end));
          const h = Math.max(4, yBot - yTop);
          const fill = st.isTotal ? '#1e293b' : st.value >= 0 ? '#10b981' : '#f43f5e';
          const nextStep = steps[i + 1];
          return (
            <g key={i}>
              {nextStep && !nextStep.isTotal && (
                <line
                  x1={x + barW}
                  y1={yOf(st.end)}
                  x2={(i + 1) * colW + (colW - barW) / 2}
                  y2={yOf(st.end)}
                  stroke="#94a3b8"
                  strokeDasharray="2 2"
                  strokeWidth="1"
                />
              )}
              <rect x={x} y={yTop} width={barW} height={h} rx="4" fill={fill} />
              <text
                x={x + barW / 2}
                y={yTop - 4}
                textAnchor="middle"
                className="fill-slate-700 dark:fill-slate-200 text-[8.5px] font-bold"
              >
                {st.value > 0 && !st.isTotal ? '+' : ''}
                {formatCompactVnd(st.value)}
              </text>
              <text
                x={x + barW / 2}
                y={svgH - 6}
                textAnchor="middle"
                className="fill-slate-500 dark:fill-slate-400 text-[8.5px]"
              >
                {st.label.length > 9 ? `${st.label.slice(0, 8)}…` : st.label}
              </text>
            </g>
          );
        })}
      </svg>
    );
  };

  const todayMs = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }, []);

  const filteredRecRows = useMemo(
    () => (recFilter === 'all' ? reconciliation.rows : reconciliation.rows.filter((r) => r.status === recFilter)),
    [reconciliation.rows, recFilter]
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-6xl max-h-[92vh] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/90 dark:bg-slate-900/90 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <LayoutDashboard className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {lang === 'vi'
                  ? 'VinaSheet Ultimate Studio · Dashboard, Gantt, Đối soát & Quy tắc'
                  : 'VinaSheet Ultimate Studio · Dashboard, Gantt, Reconcile & Rules'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {docTitle} · {payload.sheets.length} sheet
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-500 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 4 Feature Tabs */}
        <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto no-scrollbar bg-white dark:bg-slate-900 shrink-0">
          {(
            [
              {
                id: 'dashboard',
                icon: LayoutDashboard,
                label: lang === 'vi' ? 'Dashboard & Waterfall' : 'Dashboard & Waterfall',
                badge: widgets.length,
              },
              {
                id: 'gantt',
                icon: CalendarRange,
                label: lang === 'vi' ? 'Biểu đồ Gantt Dự án' : 'Project Gantt',
                badge: ganttTasks.length || undefined,
              },
              {
                id: 'reconcile',
                icon: GitCompareArrows,
                label: lang === 'vi' ? 'Đối soát 2 Bảng (Sao kê ↔ HĐ)' : '2-Way Reconcile',
                badge: reconciliation.stats.diff + reconciliation.stats.onlyA + reconciliation.stats.onlyB || undefined,
              },
              {
                id: 'rules',
                icon: BellRing,
                label: lang === 'vi' ? 'Quy tắc Cảnh báo → Nhắc việc' : 'Alert Rules → Reminders',
                badge: ruleMatches.length || undefined,
              },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors shrink-0 ${
                  active
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                }`}
              >
                <item.icon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
                {item.badge ? (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                      active ? 'bg-white/25 text-white' : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* ==================== TAB 1: DASHBOARD & WATERFALL ==================== */}
          {tab === 'dashboard' && (
            <>
              {/* Add Widget Toolbar */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center gap-2">
                <select
                  value={newWidgetKind}
                  onChange={(e) => setNewWidgetKind(e.target.value as ExcelDashboardWidget['kind'])}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                >
                  <option value="kpi">KPI Card</option>
                  <option value="bar">{lang === 'vi' ? 'Biểu đồ Cột (Bar)' : 'Bar Chart'}</option>
                  <option value="line">{lang === 'vi' ? 'Đường xu hướng (Line)' : 'Line Chart'}</option>
                  <option value="pie">{lang === 'vi' ? 'Tỷ trọng (Donut)' : 'Donut Chart'}</option>
                  <option value="waterfall">{lang === 'vi' ? 'Dòng tiền (Waterfall)' : 'Cashflow Waterfall'}</option>
                </select>
                <select
                  value={newWidgetSheetId}
                  onChange={(e) => setNewWidgetSheetId(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                >
                  {payload.sheets.map((s) => (
                    <option key={s.id} value={s.id}>
                      Sheet: {s.name}
                    </option>
                  ))}
                </select>
                <label className="inline-flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300">
                  <span>{lang === 'vi' ? 'Cột nhãn' : 'Label'}:</span>
                  <select
                    value={newWidgetLabelCol}
                    onChange={(e) => setNewWidgetLabelCol(e.target.value)}
                    className="px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                  >
                    {COL_LETTERS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="inline-flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300">
                  <span>{lang === 'vi' ? 'Cột số' : 'Value'}:</span>
                  <select
                    value={newWidgetValueCol}
                    onChange={(e) => setNewWidgetValueCol(e.target.value)}
                    className="px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                  >
                    {COL_LETTERS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                {newWidgetKind === 'kpi' && (
                  <select
                    value={newWidgetAgg}
                    onChange={(e) => setNewWidgetAgg(e.target.value as NonNullable<ExcelDashboardWidget['kpiAgg']>)}
                    className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  >
                    <option value="sum">SUM (Tổng)</option>
                    <option value="avg">AVG (TB)</option>
                    <option value="max">MAX (Lớn nhất)</option>
                    <option value="min">MIN (Nhỏ nhất)</option>
                    <option value="count">COUNT (Đếm)</option>
                  </select>
                )}
                <input
                  type="text"
                  value={newWidgetTitle}
                  onChange={(e) => setNewWidgetTitle(e.target.value)}
                  placeholder={lang === 'vi' ? 'Tên thẻ Dashboard...' : 'Widget title...'}
                  className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddWidget}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{lang === 'vi' ? 'Thêm thẻ' : 'Add Widget'}</span>
                </button>
                <div className="flex items-center gap-1.5 ml-auto">
                  <button
                    type="button"
                    disabled={exportingPng}
                    onClick={() => handleExportNodePng(dashboardExportRef.current, 'dashboard')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-600" />
                    <span>PNG</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    <Printer className="w-3.5 h-3.5 text-blue-600" />
                    <span>PDF</span>
                  </button>
                </div>
              </div>

              {/* Draggable Multi-Widget Executive Board */}
              <div ref={dashboardExportRef} className="p-3 rounded-2xl bg-slate-50/70 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between px-1">
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {docTitle} — {lang === 'vi' ? 'Bảng Điều hành Trực quan' : 'Executive Live Dashboard'}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {lang === 'vi'
                        ? 'Kéo thả thẻ để sắp xếp vị trí · Dữ liệu đồng bộ trực tiếp với công thức VinaSheet'
                        : 'Drag cards to reorder · Synced live with sheet formulas'}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {widgets.map((w, idx) => (
                    <div
                      key={w.id}
                      draggable
                      onDragStart={() => setDragWidgetId(w.id)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleDropWidget(w.id)}
                      className={`p-3.5 rounded-xl bg-white dark:bg-slate-900 border transition-all shadow-2xs ${
                        w.span === 2 ? 'md:col-span-2' : ''
                      } ${
                        dragWidgetId === w.id
                          ? 'border-emerald-500 ring-2 ring-emerald-200 opacity-75'
                          : 'border-slate-200 dark:border-slate-800 hover:border-emerald-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <GripVertical className="w-3.5 h-3.5 text-slate-400 cursor-grab shrink-0" />
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                            {w.title}
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 shrink-0">
                            {w.labelCol}:{w.valueCol}
                          </span>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleMoveWidget(idx, -1)}
                            disabled={idx === 0}
                            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 disabled:opacity-30"
                            title="Di chuyển lên"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveWidget(idx, 1)}
                            disabled={idx === widgets.length - 1}
                            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 disabled:opacity-30"
                            title="Di chuyển xuống"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              saveWidgets(
                                widgets.map((item) =>
                                  item.id === w.id ? { ...item, span: item.span === 2 ? 1 : 2 } : item
                                )
                              )
                            }
                            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
                            title={w.span === 2 ? 'Thu 1 cột' : 'Mở rộng 2 cột'}
                          >
                            {w.span === 2 ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => saveWidgets(widgets.filter((item) => item.id !== w.id))}
                            className="p-1 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-600"
                            title="Xóa thẻ"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      {renderWidgetBody(w)}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* ==================== TAB 2: PROJECT GANTT CHART ==================== */}
          {tab === 'gantt' && (
            <>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center gap-2">
                <select
                  value={ganttConfig.sheetId}
                  onChange={(e) => updateGanttCfg({ sheetId: e.target.value })}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                >
                  {payload.sheets.map((s) => (
                    <option key={s.id} value={s.id}>
                      Sheet: {s.name}
                    </option>
                  ))}
                </select>
                {(
                  [
                    { key: 'taskCol', label: lang === 'vi' ? 'Công việc' : 'Task' },
                    { key: 'startCol', label: lang === 'vi' ? 'Bắt đầu' : 'Start' },
                    { key: 'endCol', label: lang === 'vi' ? 'Kết thúc' : 'End' },
                    { key: 'progressCol', label: '%' },
                    { key: 'ownerCol', label: lang === 'vi' ? 'Phụ trách' : 'Owner' },
                  ] as const
                ).map((field) => (
                  <label key={field.key} className="inline-flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300">
                    <span>{field.label}:</span>
                    <select
                      value={(ganttConfig[field.key] as string) || 'E'}
                      onChange={(e) => updateGanttCfg({ [field.key]: e.target.value })}
                      className="px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                    >
                      {COL_LETTERS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
                <div className="flex items-center gap-1.5 ml-auto">
                  <button
                    type="button"
                    onClick={handleGenerateSampleGanttSheet}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{lang === 'vi' ? 'Tạo Sheet Dự án Mẫu (Gantt)' : 'Generate Sample Gantt Sheet'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={exportingPng || ganttTasks.length === 0}
                    onClick={() => handleExportNodePng(ganttExportRef.current, 'gantt')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-600" />
                    <span>PNG</span>
                  </button>
                </div>
              </div>

              {ganttTasks.length === 0 || !ganttBounds ? (
                <div className="p-8 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-3">
                  <CalendarRange className="w-10 h-10 text-emerald-600 mx-auto opacity-80" />
                  <div className="text-sm font-bold text-slate-800 dark:text-slate-100">
                    {lang === 'vi'
                      ? 'Sheet hiện tại chưa có cột Ngày bắt đầu / Ngày kết thúc (YYYY-MM-DD hoặc DD/MM/YYYY)'
                      : 'No Start/End Date rows detected in selected sheet'}
                  </div>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    {lang === 'vi'
                      ? 'Hãy bấm nút "Tạo Sheet Dự án Mẫu (Gantt)" để VinaSheet tự sinh bảng tiến độ 7 hạng mục mẫu và vẽ sơ đồ Gantt ngay lập tức.'
                      : 'Click "Generate Sample Gantt Sheet" to create a ready-to-edit 7-task timeline.'}
                  </p>
                  <button
                    type="button"
                    onClick={handleGenerateSampleGanttSheet}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>{lang === 'vi' ? 'Tạo Sheet Dự án Mẫu ngay' : 'Create Sample Gantt Sheet'}</span>
                  </button>
                </div>
              ) : (
                <div ref={ganttExportRef} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                  {/* Gantt Summary Header */}
                  <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        {ganttSheet.name} · {ganttTasks.length} {lang === 'vi' ? 'hạng mục' : 'tasks'}
                      </div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        {formatShortDate(new Date(ganttBounds.startMs))} → {formatShortDate(new Date(ganttBounds.endMs))} ({ganttBounds.totalDays} {lang === 'vi' ? 'ngày' : 'days'})
                      </div>
                    </div>
                    <div className="flex items-center gap-3 text-xs tabular-nums">
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-bold">
                        {lang === 'vi' ? 'Tiến độ TB:' : 'Avg:'}{' '}
                        {Math.round(ganttTasks.reduce((s, t) => s + t.progress, 0) / ganttTasks.length)}%
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-rose-600 font-semibold">
                        <span className="w-2.5 h-0.5 bg-rose-500 inline-block" />
                        {lang === 'vi' ? 'Hôm nay' : 'Today'}
                      </span>
                    </div>
                  </div>

                  {/* Gantt Timeline Grid */}
                  <div className="overflow-x-auto">
                    <div className="min-w-[700px] p-3 space-y-2">
                      {/* Date Tick Header */}
                      <div className="grid grid-cols-12 items-center gap-2 pb-1.5 border-b border-slate-200 dark:border-slate-800 text-[10.5px] font-semibold text-slate-500">
                        <div className="col-span-4 px-1">{lang === 'vi' ? 'Hạng mục & Phụ trách' : 'Task & Owner'}</div>
                        <div className="col-span-8 flex items-center justify-between px-1 tabular-nums">
                          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => (
                            <span key={ratio}>
                              {formatShortDate(new Date(ganttBounds.startMs + (ganttBounds.endMs - ganttBounds.startMs) * ratio))}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Task Rows */}
                      {ganttTasks.map((task, idx) => {
                        const spanMs = ganttBounds.endMs - ganttBounds.startMs;
                        const leftPct = ((task.start.getTime() - ganttBounds.startMs) / spanMs) * 100;
                        const widthPct = Math.max(
                          3,
                          ((task.end.getTime() - task.start.getTime() + 86400_000) / spanMs) * 100
                        );
                        const todayPct = ((todayMs - ganttBounds.startMs) / spanMs) * 100;
                        const isOverdue = task.progress < 100 && task.end.getTime() < todayMs;
                        const barColor = isOverdue
                          ? '#e11d48'
                          : task.progress === 100
                          ? '#059669'
                          : CHART_COLORS[idx % CHART_COLORS.length];

                        return (
                          <div
                            key={task.row}
                            className="grid grid-cols-12 items-center gap-2 py-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/40"
                          >
                            <div className="col-span-4 px-1 min-w-0">
                              <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                                {task.name}
                              </div>
                              <div className="flex items-center gap-2 text-[10px] text-slate-500 tabular-nums">
                                <span>
                                  {formatShortDate(task.start)}–{formatShortDate(task.end)}
                                </span>
                                {task.owner && <span className="truncate">· {task.owner}</span>}
                                {isOverdue && (
                                  <span className="text-rose-600 font-bold">{lang === 'vi' ? 'Trễ hạn' : 'Overdue'}</span>
                                )}
                              </div>
                            </div>
                            <div className="col-span-8 relative h-7 bg-slate-100/80 dark:bg-slate-800/60 rounded-lg overflow-hidden">
                              {/* Today vertical line */}
                              {todayPct >= 0 && todayPct <= 100 && (
                                <div
                                  className="absolute top-0 bottom-0 w-0.5 bg-rose-500/85 z-10 pointer-events-none"
                                  style={{ left: `${todayPct}%` }}
                                />
                              )}
                              {/* Task Bar */}
                              <div
                                className="absolute top-1 bottom-1 rounded-md overflow-hidden flex items-center shadow-2xs"
                                style={{
                                  left: `${Math.max(0, leftPct)}%`,
                                  width: `${Math.min(100 - Math.max(0, leftPct), widthPct)}%`,
                                  backgroundColor: `${barColor}33`,
                                  border: `1px solid ${barColor}`,
                                }}
                                title={`${task.name}: ${task.progress}% (${formatShortDate(task.start)} → ${formatShortDate(task.end)})`}
                              >
                                <div
                                  className="h-full transition-all"
                                  style={{ width: `${task.progress}%`, backgroundColor: barColor }}
                                />
                                <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-slate-900 dark:text-white drop-shadow-2xs tabular-nums">
                                  {task.progress}%
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {/* ==================== TAB 3: 2-WAY RECONCILIATION ==================== */}
          {tab === 'reconcile' && (
            <>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold text-blue-700 dark:text-blue-400">
                      {lang === 'vi' ? 'Bảng A (Sao kê):' : 'Sheet A:'}
                    </span>
                    <select
                      value={recSheetAId}
                      onChange={(e) => setRecSheetAId(e.target.value)}
                      className="flex-1 min-w-[110px] px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                    >
                      {payload.sheets.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <label className="text-[11px] inline-flex items-center gap-1">
                      <span>Mã:</span>
                      <select
                        value={recKeyColA}
                        onChange={(e) => setRecKeyColA(e.target.value)}
                        className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 font-mono text-xs bg-white dark:bg-slate-900"
                      >
                        {COL_LETTERS.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="text-[11px] inline-flex items-center gap-1">
                      <span>Tiền:</span>
                      <select
                        value={recAmtColA}
                        onChange={(e) => setRecAmtColA(e.target.value)}
                        className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 font-mono text-xs bg-white dark:bg-slate-900"
                      >
                        {COL_LETTERS.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                      {lang === 'vi' ? 'Bảng B (Hóa đơn):' : 'Sheet B:'}
                    </span>
                    <select
                      value={recSheetBId}
                      onChange={(e) => setRecSheetBId(e.target.value)}
                      className="flex-1 min-w-[110px] px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                    >
                      {payload.sheets.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <label className="text-[11px] inline-flex items-center gap-1">
                      <span>Mã:</span>
                      <select
                        value={recKeyColB}
                        onChange={(e) => setRecKeyColB(e.target.value)}
                        className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 font-mono text-xs bg-white dark:bg-slate-900"
                      >
                        {COL_LETTERS.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="text-[11px] inline-flex items-center gap-1">
                      <span>Tiền:</span>
                      <select
                        value={recAmtColB}
                        onChange={(e) => setRecAmtColB(e.target.value)}
                        className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 font-mono text-xs bg-white dark:bg-slate-900"
                      >
                        {COL_LETTERS.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                    <span>{lang === 'vi' ? 'Sai số cho phép (đ):' : 'Tolerance:'}</span>
                    <input
                      type="number"
                      min={0}
                      step={500}
                      value={recTolerance}
                      onChange={(e) => setRecTolerance(Math.max(0, Number(e.target.value) || 0))}
                      className="w-24 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={handleGenerateSampleReconcileSheets}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{lang === 'vi' ? 'Tạo 2 Sheet Mẫu Đối soát' : 'Create 2 Sample Sheets'}</span>
                  </button>
                  <div className="flex items-center gap-1.5 ml-auto">
                    <button
                      type="button"
                      onClick={handleHighlightDiscrepancies}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold"
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>{lang === 'vi' ? 'Tô màu dòng lệch' : 'Highlight Mismatches'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportReconcileSheet}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                    >
                      <Columns2 className="w-3.5 h-3.5" />
                      <span>{lang === 'vi' ? 'Xuất Sheet Báo cáo' : 'Export Report Sheet'}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* KPI Summary Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {(
                  [
                    { id: 'all', label: 'Tổng mã', count: reconciliation.stats.total, cls: 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100' },
                    { id: 'matched', label: 'Khớp 100%', count: reconciliation.stats.matched, cls: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300' },
                    { id: 'diff', label: 'Lệch tiền (Δ)', count: reconciliation.stats.diff, cls: 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300' },
                    { id: 'onlyA', label: 'Thiếu Bảng B', count: reconciliation.stats.onlyA, cls: 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300' },
                    { id: 'onlyB', label: 'Thiếu Bảng A', count: reconciliation.stats.onlyB + reconciliation.stats.dup, cls: 'bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300' },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setRecFilter(s.id)}
                    className={`p-2.5 rounded-xl border text-left transition-all ${s.cls} ${
                      recFilter === s.id ? 'border-slate-900 dark:border-white ring-1 ring-slate-400' : 'border-transparent'
                    }`}
                  >
                    <div className="text-[11px] font-medium opacity-80">{s.label}</div>
                    <div className="text-lg font-extrabold tabular-nums">{s.count}</div>
                  </button>
                ))}
              </div>

              {/* Reconciliation Result Table */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="overflow-x-auto max-h-[320px]">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 sticky top-0">
                      <tr>
                        <th className="text-left px-3 py-2 font-bold">Mã đối chiếu</th>
                        <th className="text-right px-3 py-2 font-bold">{recSheetA.name}</th>
                        <th className="text-right px-3 py-2 font-bold">{recSheetB.name}</th>
                        <th className="text-right px-3 py-2 font-bold">Chênh lệch (Δ)</th>
                        <th className="text-left px-3 py-2 font-bold">Kết quả</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredRecRows.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                            {lang === 'vi'
                              ? 'Không có dòng dữ liệu nào. Bấm "Tạo 2 Sheet Mẫu Đối soát" để trải nghiệm ngay!'
                              : 'No matching rows.'}
                          </td>
                        </tr>
                      ) : (
                        filteredRecRows.map((row) => (
                          <tr key={row.key} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            <td className="px-3 py-2 font-mono font-bold text-slate-900 dark:text-white">{row.key}</td>
                            <td className="px-3 py-2 text-right tabular-nums">
                              {row.amtA !== null ? Math.round(row.amtA).toLocaleString('vi-VN') : '—'}
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums">
                              {row.amtB !== null ? Math.round(row.amtB).toLocaleString('vi-VN') : '—'}
                            </td>
                            <td
                              className={`px-3 py-2 text-right font-bold tabular-nums ${
                                row.delta === 0 ? 'text-emerald-600' : 'text-rose-600'
                              }`}
                            >
                              {row.delta > 0 ? '+' : ''}
                              {Math.round(row.delta).toLocaleString('vi-VN')}
                            </td>
                            <td className="px-3 py-2">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                                  row.status === 'matched'
                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                    : row.status === 'diff'
                                    ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                    : row.status === 'dup'
                                    ? 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300'
                                    : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                }`}
                              >
                                {row.status === 'matched' ? (
                                  <CheckCircle2 className="w-3 h-3" />
                                ) : (
                                  <AlertTriangle className="w-3 h-3" />
                                )}
                                <span>{row.note}</span>
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* ==================== TAB 4: NO-CODE AUTOMATION & ALERT RULES ==================== */}
          {tab === 'rules' && (
            <>
              {/* Quick Business Presets */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  {lang === 'vi' ? 'Mẫu quy tắc nhanh:' : 'Quick Presets:'}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    handleAddRule({
                      name: 'Tồn kho thấp (< 10)',
                      col: 'B',
                      op: 'lt',
                      threshold: '10',
                      badgeText: '⚠️ Sắp hết hàng',
                      highlightBg: '#fef3c7',
                      highlightColor: '#92400e',
                    })
                  }
                  className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-semibold hover:bg-amber-100"
                >
                  + Tồn kho &lt; 10 (Cột B)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleAddRule({
                      name: 'Công nợ / Hạn quá ngày hôm nay',
                      col: 'D',
                      op: 'overdue_date',
                      threshold: '',
                      badgeText: '🚨 Quá hạn',
                      highlightBg: '#ffe4e6',
                      highlightColor: '#be123c',
                    })
                  }
                  className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold hover:bg-rose-100"
                >
                  + Quá hạn ngày hôm nay (Cột D)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleAddRule({
                      name: 'Chi phí vượt 50 triệu',
                      col: 'C',
                      op: 'gt',
                      threshold: '50000000',
                      badgeText: '🔥 Vượt ngân sách',
                      highlightBg: '#fee2e2',
                      highlightColor: '#991b1b',
                    })
                  }
                  className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-xs font-semibold hover:bg-indigo-100"
                >
                  + Chi phí &gt; 50.000.000 đ (Cột C)
                </button>
              </div>

              {/* Rule Builder Form */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={ruleName}
                  onChange={(e) => setRuleName(e.target.value)}
                  placeholder={lang === 'vi' ? 'Tên quy tắc (VD: Cảnh báo tồn kho)...' : 'Rule name...'}
                  className="flex-1 min-w-[150px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
                <label className="inline-flex items-center gap-1 text-xs">
                  <span>Cột:</span>
                  <select
                    value={ruleCol}
                    onChange={(e) => setRuleCol(e.target.value)}
                    className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs"
                  >
                    {COL_LETTERS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <select
                  value={ruleOp}
                  onChange={(e) => setRuleOp(e.target.value as ExcelAutomationRule['op'])}
                  className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                >
                  <option value="lt">&lt; Nhỏ hơn</option>
                  <option value="lte">&lt;= Nhỏ hơn hoặc bằng</option>
                  <option value="gt">&gt; Lớn hơn</option>
                  <option value="gte">&gt;= Lớn hơn hoặc bằng</option>
                  <option value="eq">= Bằng</option>
                  <option value="contains">Chứa từ khóa</option>
                  <option value="overdue_date">Ngày quá hạn hôm nay</option>
                </select>
                {ruleOp !== 'overdue_date' && (
                  <input
                    type="text"
                    value={ruleThreshold}
                    onChange={(e) => setRuleThreshold(e.target.value)}
                    placeholder="Ngưỡng..."
                    className="w-28 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                  />
                )}
                <input
                  type="text"
                  value={ruleBadge}
                  onChange={(e) => setRuleBadge(e.target.value)}
                  placeholder="Nhãn cảnh báo"
                  className="w-32 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
                <input
                  type="color"
                  value={ruleBg}
                  onChange={(e) => setRuleBg(e.target.value)}
                  title="Màu nền ô cảnh báo"
                  className="w-7 h-7 rounded cursor-pointer border border-slate-200"
                />
                <input
                  type="color"
                  value={ruleColor}
                  onChange={(e) => setRuleColor(e.target.value)}
                  title="Màu chữ cảnh báo"
                  className="w-7 h-7 rounded cursor-pointer border border-slate-200"
                />
                <button
                  type="button"
                  onClick={() => handleAddRule()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{lang === 'vi' ? 'Thêm quy tắc' : 'Add Rule'}</span>
                </button>
              </div>

              {/* Active Rules List + Live Triggered Matches */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      {lang === 'vi' ? `Danh sách Quy tắc (${rules.length})` : `Active Rules (${rules.length})`}
                    </h4>
                  </div>
                  {rules.length === 0 ? (
                    <p className="text-xs text-slate-400 py-6 text-center">
                      {lang === 'vi'
                        ? 'Chưa có quy tắc nào. Bấm 1 mẫu quy tắc nhanh ở trên để kích hoạt ngay.'
                        : 'No rules yet. Click a quick preset above to add one.'}
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {rules.map((r) => (
                        <div
                          key={r.id}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="checkbox"
                                checked={r.enabled}
                                onChange={() =>
                                  saveRules(rules.map((x) => (x.id === r.id ? { ...x, enabled: !x.enabled } : x)))
                                }
                                className="rounded accent-emerald-600"
                              />
                              <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                                {r.name}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5 pl-5">
                              Cột <strong>{r.col}</strong> · {r.op} {r.threshold} ·{' '}
                              <span
                                className="px-1.5 py-0.2 rounded font-semibold"
                                style={{ backgroundColor: r.highlightBg, color: r.highlightColor }}
                              >
                                {r.badgeText}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => saveRules(rules.filter((x) => x.id !== r.id))}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5 flex flex-col">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-amber-500" />
                      <span>
                        {lang === 'vi'
                          ? `Ô đang kích hoạt cảnh báo (${ruleMatches.length})`
                          : `Triggered Alerts (${ruleMatches.length})`}
                      </span>
                    </h4>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleApplyRulesToSheet}
                        disabled={ruleMatches.length === 0}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white text-[11px] font-semibold"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>{lang === 'vi' ? 'Tô màu lên Sheet' : 'Apply to Sheet'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handlePushRulesToReminders}
                        disabled={ruleMatches.length === 0}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-[11px] font-semibold"
                      >
                        <BellRing className="w-3 h-3" />
                        <span>{lang === 'vi' ? 'Đẩy sang Nhắc hạn & Việc' : 'Push to Reminders'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 max-h-[260px] overflow-y-auto space-y-1.5">
                    {ruleMatches.length === 0 ? (
                      <div className="py-8 text-center text-xs text-slate-400">
                        {lang === 'vi'
                          ? 'Chưa có ô nào vi phạm ngưỡng quy tắc.'
                          : 'No cells currently violate active rules.'}
                      </div>
                    ) : (
                      ruleMatches.map((h, i) => (
                        <div
                          key={`${h.rule.id}_${h.cellRef}_${i}`}
                          className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-xs"
                          style={{
                            backgroundColor: `${h.rule.highlightBg}66`,
                            borderColor: h.rule.highlightBg,
                          }}
                        >
                          <div className="min-w-0">
                            <div className="font-bold truncate" style={{ color: h.rule.highlightColor }}>
                              {h.rule.badgeText} · {h.rowLabel}
                            </div>
                            <div className="text-[11px] text-slate-600 dark:text-slate-300">
                              Sheet {h.sheet.name} · Ô <strong className="font-mono">{h.cellRef}</strong> ={' '}
                              <strong>{h.value}</strong>
                            </div>
                          </div>
                          <ArrowLeftRight className="w-3.5 h-3.5 opacity-40 shrink-0" />
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
