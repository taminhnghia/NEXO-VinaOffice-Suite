import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  ArrowDown,
  ArrowDownAZ,
  ArrowRight,
  ArrowUpZA,
  BarChart3,
  Bold,
  BookOpen,
  Bookmark,
  Calculator,
  Calendar,
  Camera,
  Check,
  ChevronDown,
  CircleDot,
  Clipboard,
  ClipboardPaste,
  Columns,
  Combine,
  Copy,
  Database,
  Download,
  Eraser,
  Eye,
  FileDown,
  FileSpreadsheet,
  FileStack,
  FileText,
  Filter,
  FolderOpen,
  GitBranch,
  Grid2x2,
  History,
  Image as ImageIcon,
  IndentDecrease,
  IndentIncrease,
  Italic,
  KeyRound,
  Languages,
  Layers,
  LayoutDashboard,
  LayoutPanelTop,
  Link2,
  ListChecks,
  Lock,
  Maximize2,
  Minimize2,
  Paintbrush,
  Palette,
  Pin,
  Plus,
  Presentation,
  Printer,
  QrCode,
  Receipt,
  Redo2,
  RotateCw,
  Rows3,
  Ruler,
  Save,
  Scissors,
  ScissorsLineDashed,
  Search,
  Sigma,
  Sliders,
  SlidersHorizontal,
  Sparkles,
  SplitSquareHorizontal,
  SplitSquareVertical,
  StickyNote,
  Strikethrough,
  Table2,
  Target,
  Trash2,
  TrendingUp,
  Underline,
  Undo2,
  Unlock,
  Upload,
  Wand2,
  WrapText,
  X,
  Zap,
} from 'lucide-react';
import type { AppLanguage, CellFormatType, CellStyle, ExcelSheet } from '../types';
import { OFFICE_FONTS } from '../data/fonts';
import { CELL_STYLE_PRESETS } from './VinaSheetOfficeModals';

interface ClassicMenuItem {
  id: string;
  label: string;
  shortcut?: string;
  icon?: React.ReactNode;
  active?: boolean;
  danger?: boolean;
  disabled?: boolean;
  onClick: () => void;
  separatorAfter?: boolean;
}

type ClassicMenuId =
  | 'file'
  | 'edit'
  | 'view'
  | 'insert'
  | 'format'
  | 'styles'
  | 'sheet'
  | 'data'
  | 'tools'
  | 'help';

export interface VinaSheetClassicToolbarProps {
  lang: AppLanguage;
  activeSheet: ExcelSheet;
  selectedStyle: CellStyle;
  anchorCell: string;
  selectionLabel: string;
  selectedSetSize: number;
  formatPainterActive: boolean;
  showFindReplace: boolean;
  showChartPanel: boolean;
  showFormulaBar: boolean;
  showGridlines: boolean;
  gridZoom: number;
  isFullscreenGrid: boolean;
  freezeRowsCount: number;
  freezeColsCount: number;
  showFunctionLib: boolean;
  printOrientation: 'landscape' | 'portrait';
  printPaperSize: 'a4' | 'a3';
  liveAnomalyCount: number;
  activeColFilterCount: number;
  fillPalette: string[];
  textPalette: string[];
  canExportWord: boolean;
  canExportPpt: boolean;
  hasVinaUltra: boolean;

  onSwitchToRibbon: () => void;
  onSaveNow?: () => void;
  onOpenBackstage: (tab: 'new' | 'print') => void;
  onImportWorkbook: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onExportXlsx: () => void;
  onExportCsv: () => void;
  onExportPdf: () => void;
  onExportFitPdf: (opts: {
    orientation: 'landscape' | 'portrait';
    fitMode: 'fit_cols' | 'fit_sheet';
    showGridlines: boolean;
    paperSize: 'a4' | 'a3';
  }) => void;
  onUndo: () => void;
  onRedo: () => void;
  onCopyOrCut: (mode: 'cut' | 'copy') => void;
  onPaste: (mode: 'all' | 'values' | 'formats' | 'transpose') => void;
  onToggleFormatPainter: (lock?: boolean) => void;
  onClearSelection: (mode: 'contents' | 'formats' | 'all') => void;
  onUpdateRangeStyle: (patch: Partial<CellStyle>) => void;
  onToggleMerge: () => void;
  onToggleFindReplace: () => void;
  onSortColumn: (dir: 'asc' | 'desc') => void;
  onToggleChartPanel: () => void;
  onToggleFormulaBar: () => void;
  onToggleGridlines: () => void;
  onToggleHeadings: () => void;
  onToggleDataBars: () => void;
  onToggleShowFormulas: () => void;
  onToggleFullscreen: () => void;
  onSetZoom: (z: number) => void;
  sheetViewMode: 'normal' | 'pagebreak';
  onSetSheetViewMode: (mode: 'normal' | 'pagebreak') => void;
  splitViewMode: 'none' | 'horizontal' | 'vertical';
  onSetSplitViewMode: (mode: 'none' | 'horizontal' | 'vertical') => void;
  onFreezeAtCursor: () => void;
  onFreezeTopRow: () => void;
  onFreezeFirstCol: () => void;
  onUnfreeze: () => void;
  onMutateRow: (op: 'insert' | 'delete') => void;
  onMutateCol: (op: 'insert' | 'delete') => void;
  onAddSheet: () => void;
  onAutoSum: () => void;
  onQuickAggregate: (fn: 'SUM' | 'AVERAGE' | 'COUNT' | 'MAX' | 'MIN') => void;
  onFill: (dir: 'down' | 'right') => void;
  onToggleFunctionLib: () => void;
  onFlashFill: () => void;
  onToggleCheckboxes: () => void;
  onApplyStatusChips: () => void;
  onTogglePrintArea: () => void;
  onToggleSlicerForCol: () => void;
  onClearColFilters: () => void;
  onSetPrintOrientation: (o: 'landscape' | 'portrait') => void;
  onSetPrintPaperSize: (p: 'a4' | 'a3') => void;
  onOpenModal: (
    modal:
      | 'apex'
      | 'pivot'
      | 'pivotChart'
      | 'smartTable'
      | 'sparkline'
      | 'cellImage'
      | 'hyperlink'
      | 'note'
      | 'condFormat'
      | 'cellSize'
      | 'pageSetup'
      | 'multiSort'
      | 'filterViews'
      | 'validation'
      | 'smartCleanup'
      | 'dataTools'
      | 'powerClean'
      | 'consolidate'
      | 'columnStats'
      | 'allNotes'
      | 'protect'
      | 'history'
      | 'names'
      | 'aesVault'
      | 'execKpi'
      | 'sheetProMax'
      | 'copilot'
      | 'ocr'
      | 'batchInvoice'
      | 'vnCalc'
      | 'financeToolkit'
      | 'vietQr'
      | 'pdfStudio'
      | 'vnEncoding'
      | 'proToolkit'
      | 'whatIf'
      | 'goalSeek'
      | 'forecast'
      | 'anomaly'
      | 'dashboard'
      | 'kanban'
      | 'ultraSplitMerge'
      | 'ultraQuery'
      | 'ultraSolver'
  ) => void;
  onExportToWord?: () => void;
  onExportToPpt?: () => void;
  onShareLink?: () => void;
  onClose?: () => void;
  onNotify: (msg: string) => void;
}

const CLASSIC_TEXT_SWATCHES = [
  '#0f172a',
  '#334155',
  '#dc2626',
  '#ea580c',
  '#d97706',
  '#059669',
  '#0f764a',
  '#0284c7',
  '#1d4ed8',
  '#7c3aed',
  '#db2777',
  '#ffffff',
];

const CLASSIC_FILL_SWATCHES = [
  '',
  '#f8fafc',
  '#f1f5f9',
  '#e2e8f0',
  '#fef9c3',
  '#fef3c7',
  '#ffedd5',
  '#fee2e2',
  '#fce7f3',
  '#f3e8ff',
  '#dbeafe',
  '#e0f2fe',
  '#dcfce7',
  '#d1fae5',
];

type FixedPopoverState = {
  id: string;
  left: number;
  top: number;
  width?: number;
} | null;

export const VinaSheetClassicToolbar: React.FC<VinaSheetClassicToolbarProps> = (props) => {
  const {
    lang,
    activeSheet,
    selectedStyle,
    anchorCell,
    selectionLabel,
    formatPainterActive,
    showFindReplace,
    showChartPanel,
    showFormulaBar,
    showGridlines,
    gridZoom,
    isFullscreenGrid,
    freezeRowsCount,
    freezeColsCount,
    showFunctionLib,
    printOrientation,
    printPaperSize,
    liveAnomalyCount,
    activeColFilterCount,
  } = props;

  const [openMenu, setOpenMenu] = useState<ClassicMenuId | null>(null);
  const [menuPos, setMenuPos] = useState<{ left: number; top: number }>({ left: 8, top: 64 });
  const [popover, setPopover] = useState<FixedPopoverState>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [qatPins, setQatPins] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('vinasheet_qat_pins_v1') || 'null');
      if (Array.isArray(saved) && saved.length > 0) return saved.slice(0, 8);
    } catch {
      // ignore
    }
    return ['save', 'undo', 'redo', 'xlsx', 'print'];
  });
  const toggleQatPin = (id: string) => {
    setQatPins((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((k) => k !== id) : prev.length < 8 ? [...prev, id] : prev;
      try {
        localStorage.setItem('vinasheet_qat_pins_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const vi = lang === 'vi';

  useEffect(() => {
    const closeAll = () => {
      setOpenMenu(null);
      setPopover(null);
    };
    const onMouseDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        closeAll();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAll();
    };
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const openMenuAt = (id: ClassicMenuId, el: HTMLElement) => {
    const rect = el.getBoundingClientRect();
    const maxLeft = Math.max(8, window.innerWidth - 252);
    setPopover(null);
    setMenuPos({ left: Math.min(rect.left, maxLeft), top: rect.bottom + 1 });
    setOpenMenu(id);
  };

  const togglePopoverAt = (id: string, el: HTMLElement, width = 196) => {
    setOpenMenu(null);
    if (popover?.id === id) {
      setPopover(null);
      return;
    }
    const rect = el.getBoundingClientRect();
    const maxLeft = Math.max(8, window.innerWidth - width - 8);
    setPopover({ id, left: Math.min(rect.left, maxLeft), top: rect.bottom + 2, width });
  };

  const runAndClose = (fn: () => void) => {
    setOpenMenu(null);
    setPopover(null);
    fn();
  };

  const menus: Array<{ id: ClassicMenuId; label: string; items: ClassicMenuItem[] }> = [
    {
      id: 'file',
      label: vi ? 'Tệp' : 'File',
      items: [
        { id: 'new', label: vi ? 'Bảng tính mới / Mẫu' : 'New / Templates', icon: <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />, onClick: () => props.onOpenBackstage('new') },
        { id: 'import', label: vi ? 'Mở / Nhập tệp (.XLSX, .CSV)' : 'Import (.XLSX, .CSV)', icon: <FolderOpen className="w-3.5 h-3.5 text-amber-600" />, onClick: () => fileInputRef.current?.click() },
        ...(props.onSaveNow
          ? [{ id: 'save', label: vi ? 'Lưu ngay' : 'Save Now', shortcut: 'Ctrl+S', icon: <Save className="w-3.5 h-3.5 text-emerald-700" />, onClick: props.onSaveNow, separatorAfter: true }]
          : []),
        { id: 'xlsx', label: vi ? 'Tải xuống .XLSX' : 'Export .XLSX', icon: <Download className="w-3.5 h-3.5 text-emerald-600" />, onClick: props.onExportXlsx },
        { id: 'csv', label: vi ? 'Tải xuống .CSV' : 'Export .CSV', icon: <FileText className="w-3.5 h-3.5 text-slate-500" />, onClick: props.onExportCsv },
        { id: 'pdf', label: vi ? 'Xuất PDF nhanh' : 'Export PDF', icon: <FileDown className="w-3.5 h-3.5 text-rose-600" />, onClick: props.onExportPdf },
        {
          id: 'fit-pdf',
          label: vi ? 'Xuất PDF vừa khít 1 trang' : 'Fit Sheet to 1 Page PDF',
          icon: <FileDown className="w-3.5 h-3.5 text-blue-600" />,
          onClick: () =>
            props.onExportFitPdf({
              orientation: printOrientation,
              fitMode: 'fit_sheet',
              showGridlines,
              paperSize: printPaperSize,
            }),
          separatorAfter: true,
        },
        { id: 'page-setup', label: vi ? 'Thiết lập trang in' : 'Page Setup', icon: <Sliders className="w-3.5 h-3.5 text-slate-600" />, onClick: () => props.onOpenModal('pageSetup') },
        { id: 'print', label: vi ? 'Xem trước & In' : 'Print Preview', shortcut: 'Ctrl+P', icon: <Printer className="w-3.5 h-3.5 text-slate-700" />, onClick: () => props.onOpenBackstage('print') },
        ...(props.canExportWord
          ? [{ id: 'to-word', label: vi ? 'Xuất báo cáo VinaDoc' : 'Export to VinaDoc', icon: <FileText className="w-3.5 h-3.5 text-blue-600" />, onClick: () => props.onExportToWord?.() }]
          : []),
        ...(props.canExportPpt
          ? [{ id: 'to-ppt', label: vi ? 'Chuyển sang VinaSlide' : 'Export to VinaSlide', icon: <Presentation className="w-3.5 h-3.5 text-orange-600" />, onClick: () => props.onExportToPpt?.() }]
          : []),
      ],
    },
    {
      id: 'edit',
      label: vi ? 'Sửa' : 'Edit',
      items: [
        { id: 'undo', label: vi ? 'Hoàn tác' : 'Undo', shortcut: 'Ctrl+Z', icon: <Undo2 className="w-3.5 h-3.5" />, onClick: props.onUndo },
        { id: 'redo', label: vi ? 'Làm lại' : 'Redo', shortcut: 'Ctrl+Y', icon: <Redo2 className="w-3.5 h-3.5" />, onClick: props.onRedo, separatorAfter: true },
        { id: 'cut', label: vi ? 'Cắt' : 'Cut', shortcut: 'Ctrl+X', icon: <Scissors className="w-3.5 h-3.5" />, onClick: () => props.onCopyOrCut('cut') },
        { id: 'copy', label: vi ? 'Sao chép' : 'Copy', shortcut: 'Ctrl+C', icon: <Copy className="w-3.5 h-3.5" />, onClick: () => props.onCopyOrCut('copy') },
        { id: 'paste', label: vi ? 'Dán tất cả' : 'Paste All', shortcut: 'Ctrl+V', icon: <Clipboard className="w-3.5 h-3.5 text-emerald-600" />, onClick: () => props.onPaste('all') },
        { id: 'paste-val', label: vi ? 'Chỉ dán giá trị' : 'Paste Values', shortcut: 'Ctrl+⇧+V', icon: <ClipboardPaste className="w-3.5 h-3.5 text-blue-600" />, onClick: () => props.onPaste('values') },
        { id: 'paste-fmt', label: vi ? 'Chỉ dán định dạng' : 'Paste Formats', icon: <Paintbrush className="w-3.5 h-3.5 text-amber-600" />, onClick: () => props.onPaste('formats') },
        { id: 'paste-tr', label: vi ? 'Dán chuyển vị (Hàng ↔ Cột)' : 'Transpose Paste', icon: <Columns className="w-3.5 h-3.5 text-violet-600" />, onClick: () => props.onPaste('transpose'), separatorAfter: true },
        { id: 'find', label: vi ? 'Tìm kiếm & Thay thế' : 'Find & Replace', shortcut: 'Ctrl+H', icon: <Search className="w-3.5 h-3.5 text-blue-600" />, onClick: props.onToggleFindReplace },
        { id: 'fill-d', label: vi ? 'Điền xuống dưới' : 'Fill Down', icon: <ArrowDown className="w-3.5 h-3.5 text-emerald-600" />, onClick: () => props.onFill('down') },
        { id: 'fill-r', label: vi ? 'Điền sang phải' : 'Fill Right', icon: <ArrowRight className="w-3.5 h-3.5 text-emerald-600" />, onClick: () => props.onFill('right') },
        { id: 'flash', label: 'Flash Fill', shortcut: 'Ctrl+E', icon: <Zap className="w-3.5 h-3.5 text-amber-500" />, onClick: props.onFlashFill, separatorAfter: true },
        { id: 'clr-val', label: vi ? 'Xóa nội dung ô' : 'Clear Contents', shortcut: 'Del', icon: <Eraser className="w-3.5 h-3.5" />, onClick: () => props.onClearSelection('contents') },
        { id: 'clr-fmt', label: vi ? 'Xóa định dạng ô' : 'Clear Formats', icon: <Eraser className="w-3.5 h-3.5 text-amber-600" />, onClick: () => props.onClearSelection('formats') },
        { id: 'clr-all', label: vi ? 'Xóa tất cả' : 'Clear All', icon: <Trash2 className="w-3.5 h-3.5 text-rose-600" />, danger: true, onClick: () => props.onClearSelection('all') },
      ],
    },
    {
      id: 'view',
      label: vi ? 'Xem' : 'View',
      items: [
        { id: 'toolbar-ribbon', label: vi ? 'Chuyển sang Ribbon theo Tab' : 'Switch to Tabbed Ribbon', icon: <LayoutPanelTop className="w-3.5 h-3.5 text-emerald-600" />, onClick: props.onSwitchToRibbon, separatorAfter: true },
        { id: 'fbar', label: vi ? 'Thanh công thức' : 'Formula Bar', active: showFormulaBar, icon: showFormulaBar ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <span className="w-3.5 h-3.5" />, onClick: props.onToggleFormulaBar },
        { id: 'grid', label: vi ? 'Đường lưới ô' : 'Gridlines', active: showGridlines, icon: showGridlines ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <span className="w-3.5 h-3.5" />, onClick: props.onToggleGridlines },
        { id: 'head', label: vi ? 'Tiêu đề cột A,B,C & hàng' : 'Row/Col Headings', active: activeSheet.showHeadings !== false, icon: activeSheet.showHeadings !== false ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <span className="w-3.5 h-3.5" />, onClick: props.onToggleHeadings },
        { id: 'formulas', label: vi ? 'Hiện công thức' : 'Show Formulas', shortcut: 'Ctrl+`', active: !!activeSheet.showFormulas, icon: activeSheet.showFormulas ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <span className="w-3.5 h-3.5" />, onClick: props.onToggleShowFormulas },
        { id: 'databars', label: vi ? 'Thanh dữ liệu (Data Bars)' : 'Data Bars', active: !!activeSheet.showDataBars, icon: activeSheet.showDataBars ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <span className="w-3.5 h-3.5" />, onClick: props.onToggleDataBars, separatorAfter: true },
        { id: 'frz-cur', label: vi ? `Đóng băng tại ô ${anchorCell}` : `Freeze at ${anchorCell}`, icon: <Pin className="w-3.5 h-3.5 text-emerald-600" />, onClick: props.onFreezeAtCursor },
        { id: 'frz-row', label: vi ? 'Đóng băng Hàng 1' : 'Freeze Top Row', icon: <Pin className="w-3.5 h-3.5" />, onClick: props.onFreezeTopRow },
        { id: 'frz-col', label: vi ? 'Đóng băng Cột A' : 'Freeze First Column', icon: <Pin className="w-3.5 h-3.5" />, onClick: props.onFreezeFirstCol },
        { id: 'unfrz', label: vi ? 'Bỏ đóng băng khung' : 'Unfreeze Panes', icon: <X className="w-3.5 h-3.5 text-slate-500" />, onClick: props.onUnfreeze, separatorAfter: true },
        { id: 'v-normal', label: vi ? 'Chế độ xem Bình thường' : 'Normal View', active: props.sheetViewMode === 'normal', icon: props.sheetViewMode === 'normal' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Grid2x2 className="w-3.5 h-3.5" />, onClick: () => props.onSetSheetViewMode('normal') },
        { id: 'v-pb', label: vi ? 'Xem trước Ngắt trang (kéo tay)' : 'Page Break Preview', active: props.sheetViewMode === 'pagebreak', icon: props.sheetViewMode === 'pagebreak' ? <Check className="w-3.5 h-3.5 text-blue-600" /> : <ScissorsLineDashed className="w-3.5 h-3.5 text-blue-600" />, onClick: () => props.onSetSheetViewMode(props.sheetViewMode === 'pagebreak' ? 'normal' : 'pagebreak') },
        { id: 'sp-h', label: vi ? 'Chia màn hình Ngang (trên / dưới)' : 'Split View Horizontal', active: props.splitViewMode === 'horizontal', icon: <SplitSquareVertical className="w-3.5 h-3.5 text-emerald-600" />, onClick: () => props.onSetSplitViewMode(props.splitViewMode === 'horizontal' ? 'none' : 'horizontal') },
        { id: 'sp-v', label: vi ? 'Chia màn hình Dọc (trái / phải)' : 'Split View Vertical', active: props.splitViewMode === 'vertical', icon: <SplitSquareHorizontal className="w-3.5 h-3.5 text-indigo-600" />, onClick: () => props.onSetSplitViewMode(props.splitViewMode === 'vertical' ? 'none' : 'vertical'), separatorAfter: true },
        { id: 'full', label: isFullscreenGrid ? (vi ? 'Thoát toàn màn hình' : 'Exit Fullscreen') : (vi ? 'Toàn màn hình' : 'Fullscreen'), icon: isFullscreenGrid ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />, onClick: props.onToggleFullscreen },
        { id: 'zoom-100', label: `${vi ? 'Đặt lại thu phóng 100%' : 'Reset Zoom 100%'} (${gridZoom}%)`, icon: <Eye className="w-3.5 h-3.5" />, onClick: () => props.onSetZoom(100) },
      ],
    },
    {
      id: 'insert',
      label: vi ? 'Chèn' : 'Insert',
      items: [
        { id: 'chart', label: vi ? 'Biểu đồ trực quan' : 'Chart', icon: <BarChart3 className="w-3.5 h-3.5 text-emerald-600" />, onClick: props.onToggleChartPanel },
        { id: 'pivot', label: vi ? 'Bảng xoay Pivot' : 'Pivot Table', icon: <Table2 className="w-3.5 h-3.5 text-blue-600" />, onClick: () => props.onOpenModal('pivot') },
        { id: 'smart-tbl', label: vi ? 'Bảng thông minh' : 'Smart Table', icon: <Table2 className="w-3.5 h-3.5 text-emerald-600" />, onClick: () => props.onOpenModal('smartTable') },
        { id: 'spark', label: vi ? 'Sparkline & Nhóm hàng' : 'Sparklines & Groups', icon: <TrendingUp className="w-3.5 h-3.5 text-indigo-600" />, onClick: () => props.onOpenModal('sparkline'), separatorAfter: true },
        { id: 'img', label: vi ? 'Ảnh / Mã VietQR vào ô' : 'Image / VietQR', icon: <ImageIcon className="w-3.5 h-3.5 text-blue-600" />, onClick: () => props.onOpenModal('cellImage') },
        { id: 'link', label: vi ? 'Liên kết (Hyperlink)' : 'Hyperlink', icon: <Link2 className="w-3.5 h-3.5 text-blue-600" />, onClick: () => props.onOpenModal('hyperlink') },
        { id: 'note', label: vi ? 'Ghi chú / Nhận xét ô' : 'Cell Note', icon: <StickyNote className="w-3.5 h-3.5 text-amber-500" />, onClick: () => props.onOpenModal('note') },
        { id: 'cb', label: vi ? 'Ô Checkbox' : 'Checkbox', icon: <ListChecks className="w-3.5 h-3.5 text-emerald-600" />, onClick: props.onToggleCheckboxes },
        { id: 'chip', label: vi ? 'Nhãn trạng thái màu' : 'Status Chips', icon: <CircleDot className="w-3.5 h-3.5 text-blue-600" />, onClick: props.onApplyStatusChips, separatorAfter: true },
        { id: 'fx-lib', label: vi ? 'Thư viện 100+ Hàm' : 'Function Library', icon: <BookOpen className="w-3.5 h-3.5 text-emerald-700" />, onClick: props.onToggleFunctionLib },
        { id: 'sum', label: vi ? 'Tự động tính Tổng (SUM)' : 'AutoSum (SUM)', icon: <Sigma className="w-3.5 h-3.5 text-emerald-700" />, onClick: props.onAutoSum },
      ],
    },
    {
      id: 'format',
      label: vi ? 'Định dạng' : 'Format',
      items: [
        { id: 'bold', label: vi ? 'In đậm' : 'Bold', shortcut: 'Ctrl+B', active: !!selectedStyle.bold, icon: <Bold className="w-3.5 h-3.5" />, onClick: () => props.onUpdateRangeStyle({ bold: !selectedStyle.bold }) },
        { id: 'italic', label: vi ? 'In nghiêng' : 'Italic', shortcut: 'Ctrl+I', active: !!selectedStyle.italic, icon: <Italic className="w-3.5 h-3.5" />, onClick: () => props.onUpdateRangeStyle({ italic: !selectedStyle.italic }) },
        { id: 'under', label: vi ? 'Gạch chân' : 'Underline', shortcut: 'Ctrl+U', active: !!selectedStyle.underline, icon: <Underline className="w-3.5 h-3.5" />, onClick: () => props.onUpdateRangeStyle({ underline: !selectedStyle.underline }) },
        { id: 'strike', label: vi ? 'Gạch ngang chữ' : 'Strikethrough', active: !!selectedStyle.strike, icon: <Strikethrough className="w-3.5 h-3.5" />, onClick: () => props.onUpdateRangeStyle({ strike: !selectedStyle.strike }), separatorAfter: true },
        { id: 'wrap', label: vi ? 'Tự xuống dòng trong ô' : 'Wrap Text', active: !!selectedStyle.wrap, icon: <WrapText className="w-3.5 h-3.5" />, onClick: () => props.onUpdateRangeStyle({ wrap: !selectedStyle.wrap }) },
        { id: 'merge', label: vi ? 'Gộp ô & Căn giữa / Bỏ gộp' : 'Merge & Center / Unmerge', icon: <Combine className="w-3.5 h-3.5 text-emerald-600" />, onClick: props.onToggleMerge },
        { id: 'size', label: vi ? 'Kích thước ô / AutoFit' : 'Row/Col Size & AutoFit', icon: <Ruler className="w-3.5 h-3.5 text-emerald-600" />, onClick: () => props.onOpenModal('cellSize'), separatorAfter: true },
        { id: 'cond', label: vi ? 'Định dạng có điều kiện' : 'Conditional Formatting', icon: <Palette className="w-3.5 h-3.5 text-emerald-600" />, onClick: () => props.onOpenModal('condFormat') },
        { id: 'print-area', label: activeSheet.printArea ? `${vi ? 'Xóa vùng in' : 'Clear Print Area'} (${activeSheet.printArea})` : `${vi ? 'Đặt vùng in' : 'Set Print Area'} (${selectionLabel})`, icon: <Printer className="w-3.5 h-3.5 text-blue-600" />, onClick: props.onTogglePrintArea },
      ],
    },
    {
      id: 'styles',
      label: vi ? 'Kiểu' : 'Styles',
      items: CELL_STYLE_PRESETS.map((preset) => ({
        id: preset.id,
        label: vi ? preset.labelVi : preset.labelEn,
        icon: (
          <span
            className="w-3.5 h-3.5 rounded-xs border border-black/10 inline-block"
            style={{ backgroundColor: preset.previewBg }}
          />
        ),
        onClick: () => props.onUpdateRangeStyle(preset.style),
      })),
    },
    {
      id: 'sheet',
      label: vi ? 'Trang tính' : 'Sheet',
      items: [
        { id: 'add-sh', label: vi ? 'Thêm trang tính mới' : 'Insert New Sheet', icon: <Plus className="w-3.5 h-3.5 text-emerald-600" />, onClick: props.onAddSheet, separatorAfter: true },
        { id: 'ins-r', label: vi ? 'Chèn hàng mới' : 'Insert Row', icon: <Rows3 className="w-3.5 h-3.5 text-emerald-600" />, onClick: () => props.onMutateRow('insert') },
        { id: 'del-r', label: vi ? 'Xóa hàng hiện tại' : 'Delete Row', icon: <Trash2 className="w-3.5 h-3.5 text-rose-600" />, danger: true, onClick: () => props.onMutateRow('delete') },
        { id: 'ins-c', label: vi ? 'Chèn cột mới' : 'Insert Column', icon: <Columns className="w-3.5 h-3.5 text-emerald-600" />, onClick: () => props.onMutateCol('insert') },
        { id: 'del-c', label: vi ? 'Xóa cột hiện tại' : 'Delete Column', icon: <Trash2 className="w-3.5 h-3.5 text-rose-600" />, danger: true, onClick: () => props.onMutateCol('delete'), separatorAfter: true },
        { id: 'names', label: vi ? 'Vùng đặt tên' : 'Named Ranges', icon: <Bookmark className="w-3.5 h-3.5 text-emerald-600" />, onClick: () => props.onOpenModal('names') },
        { id: 'notes', label: vi ? 'Tất cả ghi chú' : 'All Notes', icon: <StickyNote className="w-3.5 h-3.5 text-amber-500" />, onClick: () => props.onOpenModal('allNotes') },
        { id: 'hist', label: vi ? 'Lịch sử chỉnh sửa ô' : 'Edit History', icon: <History className="w-3.5 h-3.5 text-blue-600" />, onClick: () => props.onOpenModal('history'), separatorAfter: true },
        { id: 'prot', label: activeSheet.protected ? (vi ? 'Đang khóa trang tính' : 'Sheet Protected') : (vi ? 'Bảo vệ Trang tính (Mật khẩu)' : 'Protect Sheet'), icon: activeSheet.protected ? <Lock className="w-3.5 h-3.5 text-amber-600" /> : <Unlock className="w-3.5 h-3.5" />, onClick: () => props.onOpenModal('protect') },
        { id: 'aes', label: vi ? 'Mã hóa tệp AES-256' : 'AES-256 Vault Lock', icon: <KeyRound className="w-3.5 h-3.5 text-emerald-700" />, onClick: () => props.onOpenModal('aesVault') },
      ],
    },
    {
      id: 'data',
      label: vi ? 'Dữ liệu' : 'Data',
      items: [
        { id: 'asc', label: vi ? 'Sắp xếp tăng dần (A → Z)' : 'Sort Ascending (A → Z)', icon: <ArrowDownAZ className="w-3.5 h-3.5 text-emerald-600" />, onClick: () => props.onSortColumn('asc') },
        { id: 'desc', label: vi ? 'Sắp xếp giảm dần (Z → A)' : 'Sort Descending (Z → A)', icon: <ArrowUpZA className="w-3.5 h-3.5 text-emerald-600" />, onClick: () => props.onSortColumn('desc') },
        { id: 'msort', label: vi ? 'Sắp xếp nhiều cột' : 'Multi-Sort', icon: <Sliders className="w-3.5 h-3.5 text-emerald-700" />, onClick: () => props.onOpenModal('multiSort'), separatorAfter: true },
        { id: 'fview', label: vi ? 'Chế độ lọc riêng (Filter Views)' : 'Filter Views', icon: <Filter className="w-3.5 h-3.5 text-emerald-600" />, onClick: () => props.onOpenModal('filterViews') },
        { id: 'slicer', label: `Slicer ${anchorCell.replace(/\d+$/, '') || 'A'}`, icon: <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-600" />, onClick: props.onToggleSlicerForCol },
        ...(activeColFilterCount > 0
          ? [{ id: 'clr-flt', label: vi ? `Xóa ${activeColFilterCount} bộ lọc cột` : `Clear ${activeColFilterCount} filters`, icon: <X className="w-3.5 h-3.5 text-rose-600" />, danger: true, onClick: props.onClearColFilters }]
          : []),
        { id: 'valid', label: vi ? 'Ràng buộc dữ liệu / Dropdown' : 'Data Validation', icon: <ListChecks className="w-3.5 h-3.5 text-emerald-600" />, onClick: () => props.onOpenModal('validation'), separatorAfter: true },
        { id: 'clean', label: vi ? 'Dọn trùng & khoảng trắng' : 'Smart Cleanup', icon: <Wand2 className="w-3.5 h-3.5 text-amber-600" />, onClick: () => props.onOpenModal('smartCleanup') },
        { id: 'split', label: vi ? 'Tách cột / Flash Fill' : 'Text to Columns', icon: <Columns className="w-3.5 h-3.5 text-blue-600" />, onClick: () => props.onOpenModal('dataTools') },
        { id: 'pclean', label: vi ? 'Power Clean & So sánh Sheet' : 'Power Clean & Diff', icon: <Sparkles className="w-3.5 h-3.5 text-emerald-700" />, onClick: () => props.onOpenModal('powerClean') },
        { id: 'consol', label: vi ? 'Gom nhiều tệp / Sheet' : 'Consolidate Sheets', icon: <Layers className="w-3.5 h-3.5 text-teal-600" />, onClick: () => props.onOpenModal('consolidate') },
        { id: 'stats', label: vi ? 'Thống kê nhanh cột' : 'Column Stats', icon: <BarChart3 className="w-3.5 h-3.5 text-emerald-600" />, onClick: () => props.onOpenModal('columnStats') },
      ],
    },
    {
      id: 'tools',
      label: vi ? 'Công cụ' : 'Tools',
      items: [
        { id: 'copilot', label: vi ? 'Trợ lý Công thức AI' : 'AI Formula Copilot', icon: <Sparkles className="w-3.5 h-3.5 text-emerald-600" />, onClick: () => props.onOpenModal('copilot') },
        { id: 'apex', label: vi ? 'VinaSheet Apex (AI · Kanban · KPI)' : 'VinaSheet Apex Suite', icon: <Sparkles className="w-3.5 h-3.5 text-amber-500" />, onClick: () => props.onOpenModal('apex') },
        { id: 'forecast', label: vi ? 'Dự báo xu hướng AI' : 'AI Forecast', icon: <TrendingUp className="w-3.5 h-3.5 text-indigo-600" />, onClick: () => props.onOpenModal('forecast') },
        { id: 'anom', label: vi ? `Cảnh báo bất thường${liveAnomalyCount > 0 ? ` (${liveAnomalyCount})` : ''}` : `Anomaly Alerts${liveAnomalyCount > 0 ? ` (${liveAnomalyCount})` : ''}`, icon: <GitBranch className="w-3.5 h-3.5 text-rose-600" />, onClick: () => props.onOpenModal('anomaly'), separatorAfter: true },
        { id: 'ocr', label: vi ? 'Quét 1 hóa đơn AI' : 'AI Receipt OCR', icon: <Camera className="w-3.5 h-3.5 text-emerald-600" />, onClick: () => props.onOpenModal('ocr') },
        { id: 'bocr', label: vi ? 'Quét nhiều hóa đơn (1–12 ảnh)' : 'Batch Invoice OCR', icon: <Receipt className="w-3.5 h-3.5 text-emerald-700" />, onClick: () => props.onOpenModal('batchInvoice') },
        { id: 'vncalc', label: vi ? 'Tính Lương Gross–Net & Lãi vay' : 'Salary & Loan Calc', icon: <Calculator className="w-3.5 h-3.5 text-emerald-600" />, onClick: () => props.onOpenModal('vnCalc') },
        { id: 'fintk', label: vi ? 'Lịch vay & Đối chiếu 2 Sheet' : 'Loan & Recon', icon: <Calculator className="w-3.5 h-3.5 text-blue-600" />, onClick: () => props.onOpenModal('financeToolkit') },
        { id: 'qr', label: 'VietQR & Barcode', icon: <QrCode className="w-3.5 h-3.5 text-blue-600" />, onClick: () => props.onOpenModal('vietQr') },
        { id: 'pdfst', label: 'VinaPDF Studio', icon: <FileStack className="w-3.5 h-3.5 text-rose-600" />, onClick: () => props.onOpenModal('pdfStudio') },
        { id: 'enc', label: vi ? 'Chuyển mã TCVN3/VNI' : 'VN Encoding Converter', icon: <Languages className="w-3.5 h-3.5 text-blue-600" />, onClick: () => props.onOpenModal('vnEncoding'), separatorAfter: true },
        { id: 'dash', label: vi ? 'Dashboard · Gantt · Đối soát' : 'Dashboard · Gantt · Reconcile', icon: <LayoutDashboard className="w-3.5 h-3.5 text-emerald-600" />, onClick: () => props.onOpenModal('dashboard') },
        { id: 'kanban', label: vi ? 'Xem dạng Kanban & Form' : 'Kanban & Form View', icon: <Columns className="w-3.5 h-3.5 text-teal-600" />, onClick: () => props.onOpenModal('kanban') },
        { id: 'kpi', label: vi ? 'KPI Dashboard Điều hành' : 'Executive KPI Dashboard', icon: <BarChart3 className="w-3.5 h-3.5 text-indigo-600" />, onClick: () => props.onOpenModal('execKpi') },
        { id: 'goalseek', label: vi ? 'Goal Seek · 3 Kịch bản' : 'Goal Seek · Scenarios', icon: <Target className="w-3.5 h-3.5 text-emerald-700" />, onClick: () => props.onOpenModal('whatIf') },
        { id: 'protk', label: 'VinaSheet Pro Toolkit', icon: <Sparkles className="w-3.5 h-3.5 text-emerald-700" />, onClick: () => props.onOpenModal('proToolkit') },
        ...(props.hasVinaUltra
          ? [
              { id: 'usplit', label: vi ? 'Tách / Gộp Sheet hàng loạt' : 'Batch Split / Merge', icon: <Scissors className="w-3.5 h-3.5 text-amber-600" />, onClick: () => props.onOpenModal('ultraSplitMerge') },
              { id: 'uquery', label: 'VinaQuery ETL', icon: <Database className="w-3.5 h-3.5 text-emerald-700" />, onClick: () => props.onOpenModal('ultraQuery') },
              { id: 'usolver', label: vi ? 'Bộ giải Solver' : 'Formula Solver', icon: <Calculator className="w-3.5 h-3.5 text-indigo-600" />, onClick: () => props.onOpenModal('ultraSolver') },
            ]
          : []),
      ],
    },
    {
      id: 'help',
      label: vi ? 'Trợ giúp' : 'Help',
      items: [
        { id: 'h-fn', label: vi ? 'Tra cứu thư viện 100+ hàm' : 'Browse 100+ Functions', icon: <BookOpen className="w-3.5 h-3.5 text-emerald-600" />, onClick: props.onToggleFunctionLib },
        { id: 'h-ai', label: vi ? 'Hỏi công thức bằng Tiếng Việt' : 'Ask Formula in Plain Text', icon: <Sparkles className="w-3.5 h-3.5 text-amber-500" />, onClick: () => props.onOpenModal('copilot') },
        {
          id: 'h-keys',
          label: vi ? 'Phím tắt thông dụng (Ctrl+Z, Ctrl+H, Ctrl+`...)' : 'Keyboard Shortcuts Tip',
          icon: <Zap className="w-3.5 h-3.5 text-blue-600" />,
          onClick: () =>
            props.onNotify(
              vi
                ? 'Phím tắt: Ctrl+Z Hoàn tác · Ctrl+Y Làm lại · Ctrl+H Tìm/Thay · Ctrl+E Flash Fill · Ctrl+` Hiện công thức · Ctrl+P In'
                : 'Shortcuts: Ctrl+Z Undo · Ctrl+Y Redo · Ctrl+H Find/Replace · Ctrl+E Flash Fill · Ctrl+` Formulas · Ctrl+P Print'
            ),
        },
        { id: 'h-ribbon', label: vi ? 'Chuyển sang giao diện Ribbon theo Tab' : 'Switch to Tabbed Ribbon', icon: <LayoutPanelTop className="w-3.5 h-3.5 text-emerald-600" />, onClick: props.onSwitchToRibbon },
      ],
    },
  ];

  const activeMenuObj = menus.find((m) => m.id === openMenu) || null;
  const iconBtn = (active = false) =>
    `inline-flex items-center justify-center h-[26px] w-[26px] rounded transition-colors shrink-0 ${
      active
        ? 'bg-emerald-100 text-[#0f764a] ring-1 ring-emerald-400/70 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-600'
        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-800'
    }`;

  const splitChevronBtn =
    'inline-flex items-center justify-center h-[26px] w-[14px] rounded-r text-slate-500 dark:text-slate-400 hover:bg-slate-200/80 dark:hover:bg-slate-800 shrink-0';

  const sep = <div className="h-[18px] w-px bg-slate-300/80 dark:bg-slate-700 mx-0.5 shrink-0" />;

  const currentTextColor = selectedStyle.color || '#0f172a';
  const currentFillColor = selectedStyle.bg || '';

  return (
    <div
      ref={rootRef}
      className="relative shrink-0 z-40 select-none bg-[#f5f6f8] dark:bg-slate-900 border-b border-slate-300/90 dark:border-slate-800"
    >
      {/* Hidden shared file input for Import */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv,text/csv"
        onChange={props.onImportWorkbook}
        className="hidden"
      />

      {/* TIER 1: Classic Single-Row Text Menu Bar + Customizable Quick Access Bar */}
      <div className="flex items-center justify-between gap-2 px-1.5 sm:px-2 h-7 bg-[#f2f3f5] dark:bg-slate-900 border-b border-slate-200/90 dark:border-slate-800 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-0.5 shrink-0">
          {/* Quick Access Pinned Tools (up to 8 user-selected 1-click buttons) */}
          <div className="inline-flex items-center gap-0.5 pr-1 mr-1 border-r border-slate-300 dark:border-slate-700 shrink-0">
            {([
              { id: 'save', label: vi ? 'Lưu nhanh (Ctrl+S)' : 'Save', icon: <Save className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />, onClick: () => (props.onSaveNow ? props.onSaveNow() : props.onExportXlsx()) },
              { id: 'undo', label: vi ? 'Hoàn tác (Ctrl+Z)' : 'Undo', icon: <Undo2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />, onClick: props.onUndo },
              { id: 'redo', label: vi ? 'Làm lại (Ctrl+Y)' : 'Redo', icon: <Redo2 className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />, onClick: props.onRedo },
              { id: 'xlsx', label: vi ? 'Xuất .XLSX' : 'Export .XLSX', icon: <Download className="w-3.5 h-3.5 text-[#0f764a] dark:text-emerald-400" />, onClick: props.onExportXlsx },
              { id: 'print', label: vi ? 'In (Ctrl+P)' : 'Print', icon: <Printer className="w-3.5 h-3.5 text-slate-700 dark:text-slate-200" />, onClick: () => props.onOpenBackstage('print') },
              { id: 'pdf', label: vi ? 'Xuất PDF nhanh' : 'Export PDF', icon: <FileDown className="w-3.5 h-3.5 text-rose-600" />, onClick: props.onExportPdf },
              { id: 'find', label: vi ? 'Tìm & Thay (Ctrl+H)' : 'Find', icon: <Search className="w-3.5 h-3.5 text-blue-600" />, onClick: props.onToggleFindReplace },
              { id: 'flash', label: 'Flash Fill (Ctrl+E)', icon: <Zap className="w-3.5 h-3.5 text-amber-500" />, onClick: props.onFlashFill },
              { id: 'sum', label: vi ? 'Tự động SUM' : 'AutoSum', icon: <Sigma className="w-3.5 h-3.5 text-emerald-700" />, onClick: props.onAutoSum },
              { id: 'chart', label: vi ? 'Biểu đồ' : 'Charts', icon: <BarChart3 className="w-3.5 h-3.5 text-amber-600" />, onClick: props.onToggleChartPanel },
            ] as const)
              .filter((t) => qatPins.includes(t.id))
              .map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={t.onClick}
                  title={t.label}
                  className="inline-flex items-center justify-center w-[22px] h-[22px] rounded-sm hover:bg-slate-200/90 dark:hover:bg-slate-800 transition-colors"
                >
                  {t.icon}
                </button>
              ))}
            <button
              type="button"
              onClick={(e) => togglePopoverAt('qat', e.currentTarget, 224)}
              title={vi ? 'Tùy chỉnh thanh truy cập nhanh (tối đa 8 nút)' : 'Customize Quick Access Toolbar'}
              className="inline-flex items-center justify-center w-[16px] h-[22px] rounded-sm text-slate-500 hover:bg-slate-200/90 dark:hover:bg-slate-800"
            >
              <ChevronDown className="w-2.5 h-2.5" />
            </button>
          </div>
          {menus.map((m) => {
            const isActive = openMenu === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={(e) => {
                  if (isActive) setOpenMenu(null);
                  else openMenuAt(m.id, e.currentTarget);
                }}
                onMouseEnter={(e) => {
                  if (openMenu && openMenu !== m.id) openMenuAt(m.id, e.currentTarget);
                }}
                className={`px-2 py-0.5 text-[12px] leading-5 rounded-sm whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-[#0f764a] text-white font-medium'
                    : 'text-slate-800 dark:text-slate-200 hover:bg-slate-200/90 dark:hover:bg-slate-800'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        {/* Right compact utility actions */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => props.onOpenModal('apex')}
            className="inline-flex items-center gap-1 px-2 h-5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10.5px] font-bold whitespace-nowrap transition-colors"
            title={vi ? 'VinaSheet Apex: AI Công thức, Kanban, KPI & VietQR' : 'VinaSheet Apex Suite'}
          >
            <Sparkles className="w-3 h-3 shrink-0" />
            <span>Apex AI</span>
          </button>

          <button
            type="button"
            onClick={props.onExportXlsx}
            className="inline-flex items-center gap-1 px-2 h-5 rounded bg-[#0f764a] hover:bg-[#0b5c39] text-white text-[10.5px] font-semibold whitespace-nowrap transition-colors"
            title={vi ? 'Tải xuống bảng tính chuẩn .XLSX' : 'Export .XLSX'}
          >
            <Download className="w-3 h-3 shrink-0" />
            <span>.XLSX</span>
          </button>

          <button
            type="button"
            onClick={props.onSwitchToRibbon}
            className="inline-flex items-center gap-1 px-1.5 h-5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10.5px] font-medium whitespace-nowrap transition-colors"
            title={vi ? 'Chuyển sang giao diện Ribbon theo Tab' : 'Switch to Tabbed Ribbon'}
          >
            <LayoutPanelTop className="w-3 h-3 text-[#0f764a] dark:text-emerald-400 shrink-0" />
            <span className="hidden sm:inline">{vi ? 'Ribbon' : 'Ribbon'}</span>
          </button>

          {props.onShareLink && (
            <button
              type="button"
              onClick={props.onShareLink}
              className="inline-flex items-center justify-center w-6 h-5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[#0f764a] dark:text-emerald-400"
              title={vi ? 'Sao chép đường dẫn chia sẻ' : 'Copy share link'}
              aria-label={vi ? 'Chia sẻ' : 'Share'}
            >
              <Link2 className="w-3 h-3" />
            </button>
          )}

          {props.onClose && (
            <button
              type="button"
              onClick={props.onClose}
              className="inline-flex items-center justify-center w-6 h-5 rounded text-slate-600 dark:text-slate-300 hover:bg-rose-600 hover:text-white transition-colors"
              title={vi ? 'Đóng bảng tính' : 'Close spreadsheet'}
              aria-label={vi ? 'Đóng' : 'Close'}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* TIER 2: Standard Quick Actions Icon Strip */}
      <div className="flex items-center gap-0.5 px-1.5 sm:px-2 py-0.5 bg-[#f7f8fa] dark:bg-slate-900/95 border-b border-slate-200/80 dark:border-slate-800 overflow-x-auto no-scrollbar">
        {/* File group */}
        <button type="button" onClick={() => props.onOpenBackstage('new')} className={iconBtn()} title={vi ? 'Tạo mới / Kho mẫu VinaSheet' : 'New / Templates'}>
          <FileSpreadsheet className="w-[15px] h-[15px] text-[#0f764a] dark:text-emerald-400" />
        </button>
        <button type="button" onClick={() => fileInputRef.current?.click()} className={iconBtn()} title={vi ? 'Mở / Nhập tệp .XLSX hoặc .CSV' : 'Import .XLSX / .CSV'}>
          <FolderOpen className="w-[15px] h-[15px] text-amber-600 dark:text-amber-400" />
        </button>
        <div className="inline-flex items-center shrink-0">
          <button type="button" onClick={() => (props.onSaveNow ? props.onSaveNow() : props.onExportXlsx())} className={`${iconBtn()} rounded-r-none`} title={vi ? 'Lưu nhanh (Ctrl+S)' : 'Save (Ctrl+S)'}>
            <Save className="w-[15px] h-[15px] text-violet-600 dark:text-violet-400" />
          </button>
          <button
            type="button"
            onClick={(e) => togglePopoverAt('save', e.currentTarget, 178)}
            className={splitChevronBtn}
            title={vi ? 'Tùy chọn lưu / xuất tệp' : 'Export options'}
          >
            <ChevronDown className="w-2.5 h-2.5" />
          </button>
        </div>
        <button type="button" onClick={props.onExportPdf} className={iconBtn()} title={vi ? 'Xuất nhanh PDF' : 'Export PDF'}>
          <FileDown className="w-[15px] h-[15px] text-rose-600 dark:text-rose-400" />
        </button>
        <button type="button" onClick={() => props.onOpenBackstage('print')} className={iconBtn()} title={vi ? 'Xem trước & In ấn (Ctrl+P)' : 'Print Preview (Ctrl+P)'}>
          <Printer className="w-[15px] h-[15px]" />
        </button>
        <button type="button" onClick={() => props.onOpenModal('pageSetup')} className={iconBtn()} title={vi ? 'Thiết lập trang in & vùng in' : 'Page Setup'}>
          <Sliders className="w-[15px] h-[15px] text-sky-600 dark:text-sky-400" />
        </button>

        {sep}

        {/* Clipboard group */}
        <button type="button" onClick={() => props.onCopyOrCut('cut')} className={iconBtn()} title={vi ? 'Cắt (Ctrl+X)' : 'Cut (Ctrl+X)'}>
          <Scissors className="w-[15px] h-[15px]" />
        </button>
        <button type="button" onClick={() => props.onCopyOrCut('copy')} className={iconBtn()} title={vi ? 'Sao chép (Ctrl+C)' : 'Copy (Ctrl+C)'}>
          <Copy className="w-[15px] h-[15px]" />
        </button>
        <div className="inline-flex items-center shrink-0">
          <button type="button" onClick={() => props.onPaste('all')} className={`${iconBtn()} rounded-r-none`} title={vi ? 'Dán (Ctrl+V)' : 'Paste (Ctrl+V)'}>
            <ClipboardPaste className="w-[15px] h-[15px] text-amber-600 dark:text-amber-400" />
          </button>
          <button
            type="button"
            onClick={(e) => togglePopoverAt('paste', e.currentTarget, 210)}
            className={splitChevronBtn}
            title={vi ? 'Dán đặc biệt (Chỉ giá trị / Định dạng / Chuyển vị)' : 'Paste Special'}
          >
            <ChevronDown className="w-2.5 h-2.5" />
          </button>
        </div>

        {sep}

        {/* Format painter & clear */}
        <button
          type="button"
          onClick={() => props.onToggleFormatPainter(false)}
          onDoubleClick={() => props.onToggleFormatPainter(true)}
          className={iconBtn(formatPainterActive)}
          title={vi ? 'Chổi định dạng (Click 1 lần · Nhấp đúp để khóa)' : 'Format Painter'}
        >
          <Paintbrush className="w-[15px] h-[15px] text-amber-600 dark:text-amber-400" />
        </button>
        <button type="button" onClick={() => props.onClearSelection('formats')} className={iconBtn()} title={vi ? 'Xóa định dạng vùng chọn' : 'Clear Direct Formatting'}>
          <Eraser className="w-[15px] h-[15px] text-rose-500" />
        </button>

        {sep}

        {/* Undo / Redo */}
        <button type="button" onClick={props.onUndo} className={iconBtn()} title={vi ? 'Hoàn tác (Ctrl+Z)' : 'Undo (Ctrl+Z)'}>
          <Undo2 className="w-[15px] h-[15px] text-sky-600 dark:text-sky-400" />
        </button>
        <button type="button" onClick={props.onRedo} className={iconBtn()} title={vi ? 'Làm lại (Ctrl+Y)' : 'Redo (Ctrl+Y)'}>
          <Redo2 className="w-[15px] h-[15px] text-slate-500 dark:text-slate-400" />
        </button>

        {sep}

        {/* Find & Smart Clean */}
        <button type="button" onClick={props.onToggleFindReplace} className={iconBtn(showFindReplace)} title={vi ? 'Tìm & Thay thế (Ctrl+H)' : 'Find & Replace (Ctrl+H)'}>
          <Search className="w-[15px] h-[15px] text-blue-600 dark:text-blue-400" />
        </button>
        <button type="button" onClick={() => props.onOpenModal('smartCleanup')} className={iconBtn()} title={vi ? 'Làm sạch dữ liệu, xóa trùng & khoảng trắng' : 'Smart Cleanup'}>
          <Wand2 className="w-[15px] h-[15px] text-emerald-600 dark:text-emerald-400" />
        </button>

        {sep}

        {/* Table, Row/Col, Sort & Filter */}
        <button type="button" onClick={() => props.onOpenModal('smartTable')} className={iconBtn()} title={vi ? 'Tạo Bảng thông minh' : 'Smart Table'}>
          <Table2 className="w-[15px] h-[15px] text-blue-600 dark:text-blue-400" />
        </button>
        <div className="inline-flex items-center shrink-0">
          <button type="button" onClick={() => props.onMutateRow('insert')} className={`${iconBtn()} rounded-r-none`} title={vi ? 'Chèn hàng mới tại vị trí chọn' : 'Insert Row'}>
            <Rows3 className="w-[15px] h-[15px] text-emerald-600 dark:text-emerald-400" />
          </button>
          <button
            type="button"
            onClick={(e) => togglePopoverAt('rowcol', e.currentTarget, 178)}
            className={splitChevronBtn}
            title={vi ? 'Chèn / Xóa hàng & cột' : 'Row & Column actions'}
          >
            <ChevronDown className="w-2.5 h-2.5" />
          </button>
        </div>
        <button type="button" onClick={() => props.onSortColumn('asc')} className={iconBtn()} title={vi ? 'Sắp xếp cột A → Z' : 'Sort Ascending'}>
          <ArrowDownAZ className="w-[15px] h-[15px] text-emerald-700 dark:text-emerald-400" />
        </button>
        <button type="button" onClick={() => props.onSortColumn('desc')} className={iconBtn()} title={vi ? 'Sắp xếp cột Z → A' : 'Sort Descending'}>
          <ArrowUpZA className="w-[15px] h-[15px] text-indigo-600 dark:text-indigo-400" />
        </button>
        <div className="inline-flex items-center shrink-0">
          <button type="button" onClick={() => props.onOpenModal('multiSort')} className={`${iconBtn(activeColFilterCount > 0)} rounded-r-none`} title={vi ? 'Sắp xếp nhiều cột & Bộ lọc' : 'Sort & Filter'}>
            <Filter className="w-[15px] h-[15px] text-amber-600 dark:text-amber-400" />
          </button>
          <button
            type="button"
            onClick={(e) => togglePopoverAt('filter', e.currentTarget, 198)}
            className={splitChevronBtn}
            title={vi ? 'Tùy chọn lọc & Slicer' : 'Filter options'}
          >
            <ChevronDown className="w-2.5 h-2.5" />
          </button>
        </div>

        {sep}

        {/* Insert Objects */}
        <button type="button" onClick={() => props.onOpenModal('cellImage')} className={iconBtn()} title={vi ? 'Chèn ảnh hoặc mã VietQR vào ô' : 'Insert Image / VietQR'}>
          <ImageIcon className="w-[15px] h-[15px] text-sky-600 dark:text-sky-400" />
        </button>
        <button type="button" onClick={props.onToggleChartPanel} className={iconBtn(showChartPanel)} title={vi ? 'Chèn / Bật khung Biểu đồ trực quan' : 'Charts'}>
          <BarChart3 className="w-[15px] h-[15px] text-amber-600 dark:text-amber-400" />
        </button>
        <button type="button" onClick={() => props.onOpenModal('pivot')} className={iconBtn()} title={vi ? 'Bảng xoay Pivot tổng hợp nhanh' : 'Pivot Table'}>
          <LayoutDashboard className="w-[15px] h-[15px] text-teal-600 dark:text-teal-400" />
        </button>
        <button type="button" onClick={() => props.onOpenModal('sparkline')} className={iconBtn()} title={vi ? 'Sparkline & Nhóm hàng' : 'Sparklines & Groups'}>
          <TrendingUp className="w-[15px] h-[15px] text-indigo-600 dark:text-indigo-400" />
        </button>
        <button type="button" onClick={() => props.onOpenModal('hyperlink')} className={iconBtn()} title={vi ? 'Chèn liên kết (Hyperlink)' : 'Hyperlink'}>
          <Link2 className="w-[15px] h-[15px] text-blue-600 dark:text-blue-400" />
        </button>
        <button type="button" onClick={() => props.onOpenModal('note')} className={iconBtn(!!activeSheet.notes?.[anchorCell])} title={vi ? 'Thêm / Xem ghi chú ô' : 'Cell Note'}>
          <StickyNote className="w-[15px] h-[15px] text-amber-500" />
        </button>
        <button type="button" onClick={props.onToggleCheckboxes} className={iconBtn()} title={vi ? 'Chèn / Bỏ Checkbox trong ô' : 'Toggle Checkboxes'}>
          <ListChecks className="w-[15px] h-[15px] text-emerald-600 dark:text-emerald-400" />
        </button>

        {sep}

        {/* Freeze, Formulas, Flash Fill & VN Tools */}
        <div className="inline-flex items-center shrink-0">
          <button
            type="button"
            onClick={(e) => togglePopoverAt('freeze', e.currentTarget, 210)}
            className={`${iconBtn(freezeRowsCount > 0 || freezeColsCount > 0)} w-auto px-1 gap-0.5`}
            title={
              freezeRowsCount > 0 || freezeColsCount > 0
                ? `${vi ? 'Đang đóng băng' : 'Frozen'} (${freezeRowsCount}H, ${freezeColsCount}C)`
                : vi ? 'Đóng băng hàng / cột tiêu đề' : 'Freeze Panes'
            }
          >
            <Pin className="w-[14px] h-[14px] text-[#0f764a] dark:text-emerald-400" />
            <ChevronDown className="w-2.5 h-2.5 text-slate-500" />
          </button>
        </div>
        <button
          type="button"
          onClick={props.onToggleShowFormulas}
          className={iconBtn(!!activeSheet.showFormulas)}
          title={vi ? 'Hiện công thức trên ô (Ctrl+`)' : 'Show Formulas (Ctrl+`)'}
        >
          <span className="text-[11px] font-mono font-bold">fx</span>
        </button>
        <button type="button" onClick={props.onFlashFill} className={iconBtn()} title={vi ? 'Flash Fill — tự học quy luật tách/ghép chuỗi (Ctrl+E)' : 'Flash Fill (Ctrl+E)'}>
          <Zap className="w-[15px] h-[15px] text-amber-500" />
        </button>
        <button type="button" onClick={() => props.onOpenModal('vietQr')} className={iconBtn()} title={vi ? 'Tạo hóa đơn / mã VietQR & Barcode' : 'VietQR & Barcode'}>
          <QrCode className="w-[15px] h-[15px] text-blue-600 dark:text-blue-400" />
        </button>
        <button type="button" onClick={() => props.onOpenModal('ocr')} className={iconBtn()} title={vi ? 'Quét hóa đơn ảnh sang bảng tính (AI OCR)' : 'Receipt OCR'}>
          <Camera className="w-[15px] h-[15px] text-emerald-600 dark:text-emerald-400" />
        </button>
        <button type="button" onClick={() => props.onOpenModal('forecast')} className={iconBtn()} title={vi ? 'Dự báo xu hướng AI 3 kịch bản' : 'AI Forecast'}>
          <Sparkles className="w-[15px] h-[15px] text-indigo-600 dark:text-indigo-400" />
        </button>
        <button type="button" onClick={() => props.onOpenModal('kanban')} className={iconBtn()} title={vi ? 'Chế độ xem Kanban kéo-thả & Form nhập liệu' : 'Kanban & Form View'}>
          <Columns className="w-[15px] h-[15px] text-teal-600 dark:text-teal-400" />
        </button>
        <button type="button" onClick={() => props.onOpenModal('protect')} className={iconBtn(!!activeSheet.protected)} title={vi ? 'Bảo vệ trang tính bằng mật khẩu' : 'Protect Sheet'}>
          {activeSheet.protected ? <Lock className="w-[14px] h-[14px] text-amber-600" /> : <Unlock className="w-[14px] h-[14px]" />}
        </button>
        {sep}
        <button
          type="button"
          onClick={() => props.onSetSheetViewMode(props.sheetViewMode === 'pagebreak' ? 'normal' : 'pagebreak')}
          className={iconBtn(props.sheetViewMode === 'pagebreak')}
          title={vi ? 'Xem trước Ngắt trang (kéo tay đường xanh để canh in)' : 'Page Break Preview'}
        >
          <ScissorsLineDashed className="w-[14px] h-[14px] text-blue-600 dark:text-blue-400" />
        </button>
        <button
          type="button"
          onClick={() =>
            props.onSetSplitViewMode(
              props.splitViewMode === 'none'
                ? 'horizontal'
                : props.splitViewMode === 'horizontal'
                ? 'vertical'
                : 'none'
            )
          }
          className={iconBtn(props.splitViewMode !== 'none')}
          title={
            props.splitViewMode === 'none'
              ? vi ? 'Chia màn hình đối chiếu (Ngang / Dọc)' : 'Split View'
              : props.splitViewMode === 'horizontal'
              ? vi ? 'Đang chia ngang — bấm để chuyển chia dọc' : 'Split Horizontal'
              : vi ? 'Đang chia dọc — bấm để tắt chia màn hình' : 'Split Vertical'
          }
        >
          {props.splitViewMode === 'vertical' ? (
            <SplitSquareHorizontal className="w-[14px] h-[14px] text-indigo-600 dark:text-indigo-400" />
          ) : (
            <SplitSquareVertical className="w-[14px] h-[14px] text-emerald-700 dark:text-emerald-400" />
          )}
        </button>
      </div>

      {/* TIER 3: Formatting & Number Controls Strip */}
      <div className="flex items-center gap-0.5 px-1.5 sm:px-2 py-0.5 bg-[#f7f8fa] dark:bg-slate-900/95 overflow-x-auto no-scrollbar">
        {/* Font Family & Size */}
        <select
          aria-label={vi ? 'Phông chữ' : 'Font Family'}
          value={selectedStyle.fontFamily || 'Plus Jakarta Sans'}
          onChange={(e) => props.onUpdateRangeStyle({ fontFamily: e.target.value })}
          className="h-[24px] px-1.5 text-[11.5px] rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 w-[132px] shrink-0 focus:outline-none focus:border-[#0f764a]"
        >
          {OFFICE_FONTS.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label}
            </option>
          ))}
        </select>

        <select
          aria-label={vi ? 'Cỡ chữ' : 'Font Size'}
          value={selectedStyle.fontSize || 12}
          onChange={(e) => props.onUpdateRangeStyle({ fontSize: Number(e.target.value) })}
          className="h-[24px] px-1 text-[11.5px] font-mono tabular-nums rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 w-[52px] shrink-0 focus:outline-none focus:border-[#0f764a]"
        >
          {[9, 10, 11, 12, 13, 14, 16, 18, 20, 24].map((s) => (
            <option key={s} value={s}>
              {s} pt
            </option>
          ))}
        </select>

        {sep}

        {/* Text Style B / I / U / S */}
        <button type="button" onClick={() => props.onUpdateRangeStyle({ bold: !selectedStyle.bold })} className={iconBtn(!!selectedStyle.bold)} title={vi ? 'In đậm (Ctrl+B)' : 'Bold (Ctrl+B)'}>
          <Bold className="w-[14px] h-[14px]" />
        </button>
        <button type="button" onClick={() => props.onUpdateRangeStyle({ italic: !selectedStyle.italic })} className={iconBtn(!!selectedStyle.italic)} title={vi ? 'In nghiêng (Ctrl+I)' : 'Italic (Ctrl+I)'}>
          <Italic className="w-[14px] h-[14px]" />
        </button>
        <button type="button" onClick={() => props.onUpdateRangeStyle({ underline: !selectedStyle.underline })} className={iconBtn(!!selectedStyle.underline)} title={vi ? 'Gạch chân (Ctrl+U)' : 'Underline (Ctrl+U)'}>
          <Underline className="w-[14px] h-[14px]" />
        </button>
        <button type="button" onClick={() => props.onUpdateRangeStyle({ strike: !selectedStyle.strike })} className={iconBtn(!!selectedStyle.strike)} title={vi ? 'Gạch ngang chữ' : 'Strikethrough'}>
          <Strikethrough className="w-[14px] h-[14px]" />
        </button>

        {sep}

        {/* Text Color & Fill Color pickers with live swatch underline */}
        <div className="inline-flex items-center shrink-0">
          <button
            type="button"
            onClick={(e) => togglePopoverAt('textColor', e.currentTarget, 198)}
            className="inline-flex items-center gap-0.5 px-1.5 h-[26px] rounded hover:bg-slate-200/80 dark:hover:bg-slate-800"
            title={vi ? 'Màu chữ' : 'Text Color'}
          >
            <span className="flex flex-col items-center leading-none">
              <span className="text-[12.5px] font-bold text-slate-800 dark:text-slate-100 leading-none">A</span>
              <span className="w-3.5 h-[3px] rounded-xs mt-[1px]" style={{ backgroundColor: currentTextColor }} />
            </span>
            <ChevronDown className="w-2.5 h-2.5 text-slate-500" />
          </button>
        </div>

        <div className="inline-flex items-center shrink-0">
          <button
            type="button"
            onClick={(e) => togglePopoverAt('fillColor', e.currentTarget, 212)}
            className="inline-flex items-center gap-0.5 px-1.5 h-[26px] rounded hover:bg-slate-200/80 dark:hover:bg-slate-800"
            title={vi ? 'Màu nền ô' : 'Fill Color'}
          >
            <span className="flex flex-col items-center leading-none">
              <Palette className="w-[13px] h-[13px] text-slate-700 dark:text-slate-200" />
              <span
                className="w-3.5 h-[3px] rounded-xs mt-[1px] border border-slate-300 dark:border-slate-600"
                style={{ backgroundColor: currentFillColor || '#ffffff' }}
              />
            </span>
            <ChevronDown className="w-2.5 h-2.5 text-slate-500" />
          </button>
        </div>

        {sep}

        {/* Horizontal & Vertical Alignment */}
        <button type="button" onClick={() => props.onUpdateRangeStyle({ align: 'left' })} className={iconBtn(selectedStyle.align === 'left')} title={vi ? 'Căn trái' : 'Align Left'}>
          <AlignLeft className="w-[14px] h-[14px]" />
        </button>
        <button type="button" onClick={() => props.onUpdateRangeStyle({ align: 'center' })} className={iconBtn(selectedStyle.align === 'center')} title={vi ? 'Căn giữa' : 'Align Center'}>
          <AlignCenter className="w-[14px] h-[14px]" />
        </button>
        <button type="button" onClick={() => props.onUpdateRangeStyle({ align: 'right' })} className={iconBtn(selectedStyle.align === 'right')} title={vi ? 'Căn phải' : 'Align Right'}>
          <AlignRight className="w-[14px] h-[14px]" />
        </button>

        {sep}

        <button type="button" onClick={() => props.onUpdateRangeStyle({ vAlign: 'top' })} className={iconBtn(selectedStyle.vAlign === 'top')} title={vi ? 'Căn trên' : 'Top Align'}>
          <AlignVerticalJustifyStart className="w-[14px] h-[14px]" />
        </button>
        <button type="button" onClick={() => props.onUpdateRangeStyle({ vAlign: 'middle' })} className={iconBtn(!selectedStyle.vAlign || selectedStyle.vAlign === 'middle')} title={vi ? 'Căn giữa dọc' : 'Middle Align'}>
          <AlignVerticalJustifyCenter className="w-[14px] h-[14px]" />
        </button>
        <button type="button" onClick={() => props.onUpdateRangeStyle({ vAlign: 'bottom' })} className={iconBtn(selectedStyle.vAlign === 'bottom')} title={vi ? 'Căn dưới' : 'Bottom Align'}>
          <AlignVerticalJustifyEnd className="w-[14px] h-[14px]" />
        </button>

        {sep}

        {/* Wrap Text, Rotate & Merge */}
        <button type="button" onClick={() => props.onUpdateRangeStyle({ wrap: !selectedStyle.wrap })} className={iconBtn(!!selectedStyle.wrap)} title={vi ? 'Tự xuống dòng trong ô' : 'Wrap Text'}>
          <WrapText className="w-[14px] h-[14px]" />
        </button>
        <button
          type="button"
          onClick={() => {
            const cycle: Array<0 | 45 | -45 | 90> = [0, 45, -45, 90];
            const idx = cycle.indexOf(selectedStyle.textRotation || 0);
            const next = cycle[(idx + 1) % cycle.length];
            props.onUpdateRangeStyle({ textRotation: next });
            props.onNotify(vi ? `Góc xoay chữ: ${next}°` : `Text rotation: ${next}°`);
          }}
          className={iconBtn(!!selectedStyle.textRotation)}
          title={vi ? 'Xoay hướng chữ (0° / 45° / -45° / 90°)' : 'Rotate Text'}
        >
          <RotateCw className="w-[13.5px] h-[13.5px]" />
        </button>
        <button type="button" onClick={props.onToggleMerge} className={iconBtn()} title={vi ? 'Gộp ô & Căn giữa (hoặc Bỏ gộp)' : 'Merge & Center'}>
          <Combine className="w-[14px] h-[14px] text-[#0f764a] dark:text-emerald-400" />
        </button>

        {sep}

        {/* Number Format Quick Icons */}
        <button
          type="button"
          onClick={() => props.onUpdateRangeStyle({ format: 'vnd' })}
          className={`${iconBtn(selectedStyle.format === 'vnd')} text-[12px] font-bold`}
          title={vi ? 'Định dạng tiền tệ VNĐ (₫)' : 'Currency VND (₫)'}
        >
          ₫
        </button>
        <button
          type="button"
          onClick={() => props.onUpdateRangeStyle({ format: 'percent' })}
          className={`${iconBtn(selectedStyle.format === 'percent')} text-[12px] font-bold`}
          title={vi ? 'Phần trăm (%)' : 'Percent (%)'}
        >
          %
        </button>
        <button
          type="button"
          onClick={() => props.onUpdateRangeStyle({ format: 'number' })}
          className={`${iconBtn(selectedStyle.format === 'number')} text-[10.5px] font-mono font-bold w-auto px-1`}
          title={vi ? 'Số phân cách hàng nghìn (1.000,00)' : 'Number format'}
        >
          0.0
        </button>
        <button
          type="button"
          onClick={() => props.onUpdateRangeStyle({ format: 'date' })}
          className={iconBtn(selectedStyle.format === 'date')}
          title={vi ? 'Định dạng ngày (dd/mm/yyyy)' : 'Date format'}
        >
          <Calendar className="w-[14px] h-[14px]" />
        </button>
        <button
          type="button"
          onClick={() => props.onUpdateRangeStyle({ decimals: Math.min(4, (selectedStyle.decimals ?? 0) + 1) })}
          className={`${iconBtn()} text-[10px] font-mono font-bold w-auto px-1`}
          title={vi ? 'Tăng chữ số thập phân' : 'Increase Decimal Places'}
        >
          .00+
        </button>
        <button
          type="button"
          onClick={() => props.onUpdateRangeStyle({ decimals: Math.max(0, (selectedStyle.decimals ?? 1) - 1) })}
          className={`${iconBtn()} text-[10px] font-mono font-bold w-auto px-1`}
          title={vi ? 'Giảm chữ số thập phân' : 'Decrease Decimal Places'}
        >
          .00−
        </button>
        <select
          aria-label={vi ? 'Định dạng số' : 'Number Format'}
          value={selectedStyle.format || 'general'}
          onChange={(e) => props.onUpdateRangeStyle({ format: e.target.value as CellFormatType })}
          className="h-[24px] px-1 text-[11px] rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 max-w-[92px] shrink-0 focus:outline-none focus:border-[#0f764a]"
        >
          <option value="general">{vi ? 'Chung' : 'General'}</option>
          <option value="vnd">VNĐ (₫)</option>
          <option value="accounting">{vi ? 'Kế toán' : 'Accounting'}</option>
          <option value="usd">USD ($)</option>
          <option value="eur">EUR (€)</option>
          <option value="percent">%</option>
          <option value="number">{vi ? 'Số' : 'Number'}</option>
          <option value="date">{vi ? 'Ngày' : 'Date'}</option>
          <option value="datetime">{vi ? 'Ngày giờ' : 'DateTime'}</option>
          <option value="scientific">{vi ? 'Khoa học' : 'Scientific'}</option>
          <option value="text">{vi ? 'Văn bản' : 'Text'}</option>
        </select>

        {sep}

        {/* Indent */}
        <button
          type="button"
          onClick={() => props.onUpdateRangeStyle({ indent: Math.max(0, (selectedStyle.indent || 0) - 1) })}
          className={iconBtn()}
          title={vi ? 'Giảm thụt lề chữ' : 'Decrease Indent'}
        >
          <IndentDecrease className="w-[14px] h-[14px]" />
        </button>
        <button
          type="button"
          onClick={() => props.onUpdateRangeStyle({ indent: Math.min(5, (selectedStyle.indent || 0) + 1) })}
          className={iconBtn()}
          title={vi ? 'Tăng thụt lề chữ' : 'Increase Indent'}
        >
          <IndentIncrease className="w-[14px] h-[14px]" />
        </button>

        {sep}

        {/* Borders Popover */}
        <button
          type="button"
          onClick={(e) => togglePopoverAt('borders', e.currentTarget, 172)}
          className={`${iconBtn(!!selectedStyle.border && selectedStyle.border !== 'none')} w-auto px-1 gap-0.5`}
          title={vi ? 'Đường viền ô' : 'Cell Borders'}
        >
          <Grid2x2 className="w-[14px] h-[14px]" />
          <ChevronDown className="w-2.5 h-2.5 text-slate-500" />
        </button>

        {/* Conditional Format & Cell Styles */}
        <button
          type="button"
          onClick={() => props.onOpenModal('condFormat')}
          className={`${iconBtn((activeSheet.conditionalRules || []).length > 0)} w-auto px-1.5 gap-1 text-[11px] font-medium`}
          title={vi ? 'Định dạng có điều kiện (tô màu theo ngưỡng số)' : 'Conditional Formatting'}
        >
          <SlidersHorizontal className="w-[13.5px] h-[13.5px] text-[#0f764a] dark:text-emerald-400" />
          <span className="hidden lg:inline">{vi ? 'ĐK' : 'CF'}</span>
        </button>

        <button
          type="button"
          onClick={(e) => togglePopoverAt('styles', e.currentTarget, 210)}
          className={`${iconBtn()} w-auto px-1.5 gap-0.5 text-[11px] font-medium`}
          title={vi ? 'Thư viện kiểu ô nhanh' : 'Cell Styles'}
        >
          <span className="hidden xl:inline">{vi ? 'Kiểu ô' : 'Styles'}</span>
          <span className="xl:hidden font-bold">Aa</span>
          <ChevronDown className="w-2.5 h-2.5 text-slate-500" />
        </button>

        <button
          type="button"
          onClick={() => props.onOpenModal('cellSize')}
          className={iconBtn()}
          title={vi ? 'Kích thước ô & tự động vừa khít (AutoFit)' : 'Cell Size & AutoFit'}
        >
          <Ruler className="w-[14px] h-[14px] text-emerald-700 dark:text-emerald-400" />
        </button>

        <button
          type="button"
          onClick={props.onToggleGridlines}
          className={iconBtn(showGridlines)}
          title={vi ? 'Bật / Tắt đường lưới bảng tính' : 'Toggle Gridlines'}
        >
          <Grid2x2 className="w-[13.5px] h-[13.5px] text-slate-500" />
        </button>

        <button
          type="button"
          onClick={() => props.onOpenModal('copilot')}
          className="inline-flex items-center gap-1 h-[24px] px-2 ml-1 rounded border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 text-[#0f764a] dark:text-emerald-300 text-[11px] font-semibold whitespace-nowrap shrink-0"
          title={vi ? 'Trợ lý viết công thức bằng Tiếng Việt' : 'Formula Copilot'}
        >
          <Sparkles className="w-3 h-3 shrink-0" />
          <span className="hidden 2xl:inline">{vi ? 'Trợ lý công thức' : 'Formula AI'}</span>
        </button>
      </div>

      {/* FIXED POSITIONED CLASSIC MENU DROPDOWN (Never clipped by overflow-x-auto) */}
      {activeMenuObj && (
        <div
          style={{ left: menuPos.left, top: menuPos.top }}
          className="fixed z-[120] min-w-[238px] max-h-[75vh] overflow-y-auto rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl py-1 text-[12px] text-slate-800 dark:text-slate-100"
        >
          {activeMenuObj.items.map((item) => (
            <React.Fragment key={item.id}>
              <button
                type="button"
                disabled={item.disabled}
                onClick={() => runAndClose(item.onClick)}
                className={`w-full px-2.5 py-1.5 flex items-center justify-between gap-4 text-left transition-colors disabled:opacity-40 ${
                  item.danger
                    ? 'hover:bg-rose-50 dark:hover:bg-rose-950/50 text-rose-600 dark:text-rose-400'
                    : item.active
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/40 hover:bg-emerald-100/80 text-[#0f764a] dark:text-emerald-300 font-medium'
                    : 'hover:bg-emerald-50 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span className="w-4 flex items-center justify-center shrink-0 text-slate-500 dark:text-slate-400">
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </span>
                {item.shortcut && (
                  <span className="text-[10.5px] font-mono text-slate-400 dark:text-slate-500 shrink-0">
                    {item.shortcut}
                  </span>
                )}
              </button>
              {item.separatorAfter && (
                <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
              )}
            </React.Fragment>
          ))}
        </div>
      )}

      {/* FIXED POSITIONED SPLIT / PALETTE POPOVERS */}
      {popover && (
        <div
          style={{ left: popover.left, top: popover.top, width: popover.width }}
          className="fixed z-[120] rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl p-1.5 text-[12px] text-slate-800 dark:text-slate-100"
        >
          {popover.id === 'save' && (
            <div className="space-y-0.5">
              {props.onSaveNow && (
                <button type="button" onClick={() => runAndClose(props.onSaveNow!)} className="w-full px-2 py-1.5 rounded hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center gap-2 text-left">
                  <Save className="w-3.5 h-3.5 text-emerald-600" /> {vi ? 'Lưu ngay (Ctrl+S)' : 'Save Now'}
                </button>
              )}
              <button type="button" onClick={() => runAndClose(props.onExportXlsx)} className="w-full px-2 py-1.5 rounded hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center gap-2 text-left">
                <Download className="w-3.5 h-3.5 text-emerald-600" /> {vi ? 'Tải xuống .XLSX' : 'Export .XLSX'}
              </button>
              <button type="button" onClick={() => runAndClose(props.onExportCsv)} className="w-full px-2 py-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 text-left">
                <FileText className="w-3.5 h-3.5 text-slate-500" /> {vi ? 'Tải xuống .CSV' : 'Export .CSV'}
              </button>
              <button
                type="button"
                onClick={() =>
                  runAndClose(() =>
                    props.onExportFitPdf({
                      orientation: printOrientation,
                      fitMode: 'fit_cols',
                      showGridlines,
                      paperSize: printPaperSize,
                    })
                  )
                }
                className="w-full px-2 py-1.5 rounded hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2 text-left"
              >
                <FileDown className="w-3.5 h-3.5 text-blue-600" /> {vi ? 'PDF vừa khít cột' : 'Fit Columns PDF'}
              </button>
            </div>
          )}

          {popover.id === 'paste' && (
            <div className="space-y-0.5">
              <button type="button" onClick={() => runAndClose(() => props.onPaste('all'))} className="w-full px-2 py-1.5 rounded hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center gap-2 text-left">
                <Clipboard className="w-3.5 h-3.5 text-emerald-600" /> {vi ? 'Dán tất cả (Ctrl+V)' : 'Paste All'}
              </button>
              <button type="button" onClick={() => runAndClose(() => props.onPaste('values'))} className="w-full px-2 py-1.5 rounded hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center gap-2 text-left">
                <ClipboardPaste className="w-3.5 h-3.5 text-blue-600" /> {vi ? 'Chỉ dán giá trị' : 'Values Only'}
              </button>
              <button type="button" onClick={() => runAndClose(() => props.onPaste('formats'))} className="w-full px-2 py-1.5 rounded hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center gap-2 text-left">
                <Paintbrush className="w-3.5 h-3.5 text-amber-600" /> {vi ? 'Chỉ dán định dạng' : 'Formats Only'}
              </button>
              <button type="button" onClick={() => runAndClose(() => props.onPaste('transpose'))} className="w-full px-2 py-1.5 rounded hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center gap-2 text-left">
                <Columns className="w-3.5 h-3.5 text-violet-600" /> {vi ? 'Chuyển vị (Hàng ↔ Cột)' : 'Transpose'}
              </button>
            </div>
          )}

          {popover.id === 'rowcol' && (
            <div className="space-y-0.5">
              <button type="button" onClick={() => runAndClose(() => props.onMutateRow('insert'))} className="w-full px-2 py-1.5 rounded hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center gap-2 text-left">
                <Rows3 className="w-3.5 h-3.5 text-emerald-600" /> {vi ? 'Chèn hàng mới' : 'Insert Row'}
              </button>
              <button type="button" onClick={() => runAndClose(() => props.onMutateRow('delete'))} className="w-full px-2 py-1.5 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 flex items-center gap-2 text-left">
                <Trash2 className="w-3.5 h-3.5" /> {vi ? 'Xóa hàng hiện tại' : 'Delete Row'}
              </button>
              <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
              <button type="button" onClick={() => runAndClose(() => props.onMutateCol('insert'))} className="w-full px-2 py-1.5 rounded hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center gap-2 text-left">
                <Columns className="w-3.5 h-3.5 text-emerald-600" /> {vi ? 'Chèn cột mới' : 'Insert Column'}
              </button>
              <button type="button" onClick={() => runAndClose(() => props.onMutateCol('delete'))} className="w-full px-2 py-1.5 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 flex items-center gap-2 text-left">
                <Trash2 className="w-3.5 h-3.5" /> {vi ? 'Xóa cột hiện tại' : 'Delete Column'}
              </button>
            </div>
          )}

          {popover.id === 'filter' && (
            <div className="space-y-0.5">
              <button type="button" onClick={() => runAndClose(() => props.onOpenModal('multiSort'))} className="w-full px-2 py-1.5 rounded hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center gap-2 text-left">
                <Sliders className="w-3.5 h-3.5 text-emerald-600" /> {vi ? 'Sắp xếp nhiều cột' : 'Multi-Sort'}
              </button>
              <button type="button" onClick={() => runAndClose(() => props.onOpenModal('filterViews'))} className="w-full px-2 py-1.5 rounded hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center gap-2 text-left">
                <Filter className="w-3.5 h-3.5 text-blue-600" /> {vi ? 'Chế độ lọc riêng' : 'Filter Views'}
              </button>
              <button type="button" onClick={() => runAndClose(props.onToggleSlicerForCol)} className="w-full px-2 py-1.5 rounded hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center gap-2 text-left">
                <SlidersHorizontal className="w-3.5 h-3.5 text-amber-600" /> Slicer {anchorCell.replace(/\d+$/, '') || 'A'}
              </button>
              {activeColFilterCount > 0 && (
                <button type="button" onClick={() => runAndClose(props.onClearColFilters)} className="w-full px-2 py-1.5 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 flex items-center gap-2 text-left">
                  <X className="w-3.5 h-3.5" /> {vi ? `Xóa ${activeColFilterCount} bộ lọc` : 'Clear Filters'}
                </button>
              )}
            </div>
          )}

          {popover.id === 'freeze' && (
            <div className="space-y-0.5">
              <button type="button" onClick={() => runAndClose(props.onFreezeAtCursor)} className="w-full px-2 py-1.5 rounded hover:bg-emerald-50 dark:hover:bg-slate-800 text-left font-medium">
                {vi ? `Đóng băng tại ô ${anchorCell}` : `Freeze at ${anchorCell}`}
              </button>
              <button type="button" onClick={() => runAndClose(props.onFreezeTopRow)} className="w-full px-2 py-1.5 rounded hover:bg-emerald-50 dark:hover:bg-slate-800 text-left">
                {vi ? 'Đóng băng Hàng 1' : 'Freeze Top Row'}
              </button>
              <button type="button" onClick={() => runAndClose(props.onFreezeFirstCol)} className="w-full px-2 py-1.5 rounded hover:bg-emerald-50 dark:hover:bg-slate-800 text-left">
                {vi ? 'Đóng băng Cột A' : 'Freeze First Column'}
              </button>
              <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
              <button type="button" onClick={() => runAndClose(props.onUnfreeze)} className="w-full px-2 py-1.5 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 text-left">
                {vi ? 'Bỏ đóng băng tất cả' : 'Unfreeze All'}
              </button>
            </div>
          )}

          {popover.id === 'borders' && (
            <div className="space-y-0.5">
              {(
                [
                  { id: 'none', vi: 'Viền mặc định (Ẩn)', en: 'Default / Clear' },
                  { id: 'all', vi: 'Viền đậm toàn ô', en: 'All Borders' },
                  { id: 'bottom', vi: 'Viền kẻ dưới', en: 'Bottom Border' },
                  { id: 'thick', vi: 'Khung viền nhấn đậm', en: 'Thick Box Border' },
                ] as const
              ).map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => runAndClose(() => props.onUpdateRangeStyle({ border: b.id }))}
                  className={`w-full px-2 py-1.5 rounded text-left flex items-center justify-between hover:bg-emerald-50 dark:hover:bg-slate-800 ${
                    (selectedStyle.border || 'none') === b.id ? 'bg-emerald-50 dark:bg-emerald-950/40 text-[#0f764a] font-semibold' : ''
                  }`}
                >
                  <span>{vi ? b.vi : b.en}</span>
                  {(selectedStyle.border || 'none') === b.id && <Check className="w-3.5 h-3.5" />}
                </button>
              ))}
            </div>
          )}

          {popover.id === 'textColor' && (
            <div className="space-y-2 p-1">
              <div className="text-[10.5px] font-semibold text-slate-500">{vi ? 'Màu chữ' : 'Text Color'}</div>
              <div className="grid grid-cols-6 gap-1.5">
                {CLASSIC_TEXT_SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => runAndClose(() => props.onUpdateRangeStyle({ color: c }))}
                    className="w-6 h-6 rounded border border-slate-300 dark:border-slate-600 hover:scale-110 transition-transform"
                    style={{ backgroundColor: c }}
                    title={c}
                  />
                ))}
              </div>
              <label className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200 dark:border-slate-800 text-[11px] cursor-pointer">
                <span>{vi ? 'Màu tùy chỉnh' : 'Custom'}</span>
                <input
                  type="color"
                  value={currentTextColor.startsWith('#') ? currentTextColor : '#0f172a'}
                  onChange={(e) => props.onUpdateRangeStyle({ color: e.target.value })}
                  className="w-7 h-5 rounded border border-slate-300 cursor-pointer"
                />
              </label>
            </div>
          )}

          {popover.id === 'fillColor' && (
            <div className="space-y-2 p-1">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-semibold text-slate-500">{vi ? 'Màu nền ô' : 'Fill Color'}</span>
                <button
                  type="button"
                  onClick={() => runAndClose(() => props.onUpdateRangeStyle({ bg: undefined }))}
                  className="text-[10.5px] text-rose-600 hover:underline font-medium"
                >
                  {vi ? 'Không tô màu' : 'No Fill'}
                </button>
              </div>
              <div className="grid grid-cols-7 gap-1">
                {CLASSIC_FILL_SWATCHES.filter(Boolean).map((bg) => (
                  <button
                    key={bg}
                    type="button"
                    onClick={() => runAndClose(() => props.onUpdateRangeStyle({ bg }))}
                    className="w-6 h-6 rounded border border-slate-300 dark:border-slate-600 hover:scale-110 transition-transform"
                    style={{ backgroundColor: bg }}
                    title={bg}
                  />
                ))}
              </div>
              <label className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200 dark:border-slate-800 text-[11px] cursor-pointer">
                <span>{vi ? 'Màu tùy chỉnh' : 'Custom'}</span>
                <input
                  type="color"
                  value={currentFillColor || '#ecfdf5'}
                  onChange={(e) => props.onUpdateRangeStyle({ bg: e.target.value })}
                  className="w-7 h-5 rounded border border-slate-300 cursor-pointer"
                />
              </label>
            </div>
          )}

          {popover.id === 'styles' && (
            <div className="space-y-1 p-0.5">
              {CELL_STYLE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => runAndClose(() => props.onUpdateRangeStyle(preset.style))}
                  style={{ backgroundColor: preset.previewBg, color: preset.previewColor }}
                  className="w-full px-2.5 py-1.5 rounded text-left text-[11.5px] font-semibold border border-black/5 hover:opacity-90"
                >
                  {vi ? preset.labelVi : preset.labelEn}
                </button>
              ))}
            </div>
          )}

          {popover.id === 'qat' && (
            <div className="space-y-1 p-1">
              <div className="px-1.5 pb-1 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <span>{vi ? 'Ghim công cụ nhanh' : 'Quick Access Pins'}</span>
                <span className="font-mono text-[10px] text-slate-400">{qatPins.length}/8</span>
              </div>
              {([
                { id: 'save', label: vi ? 'Lưu nhanh (Ctrl+S)' : 'Save' },
                { id: 'undo', label: vi ? 'Hoàn tác (Ctrl+Z)' : 'Undo' },
                { id: 'redo', label: vi ? 'Làm lại (Ctrl+Y)' : 'Redo' },
                { id: 'xlsx', label: vi ? 'Xuất tệp .XLSX' : 'Export .XLSX' },
                { id: 'print', label: vi ? 'Xem trước & In' : 'Print' },
                { id: 'pdf', label: vi ? 'Xuất PDF nhanh' : 'Export PDF' },
                { id: 'find', label: vi ? 'Tìm & Thay thế' : 'Find & Replace' },
                { id: 'flash', label: 'Flash Fill (Ctrl+E)' },
                { id: 'sum', label: vi ? 'Tự động tính SUM' : 'AutoSum' },
                { id: 'chart', label: vi ? 'Biểu đồ trực quan' : 'Charts' },
              ] as const).map((item) => {
                const pinned = qatPins.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleQatPin(item.id)}
                    className={`w-full px-2 py-1 rounded flex items-center justify-between text-left text-[11.5px] transition-colors ${
                      pinned
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-[#0f764a] dark:text-emerald-300 font-medium'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <span>{item.label}</span>
                    {pinned && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
