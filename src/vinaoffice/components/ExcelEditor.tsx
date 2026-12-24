import { memberAuthFetch } from '../../utils/memberAuth';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { localExcelAnalyze, localExcelGenerate } from '../utils/localOfficeEngine';
import { runFlashFill } from '../utils/flashFillEngine';
import type { VinaUltraTabId } from './VinaUltraSuiteView';
import { ExcelForecastModal } from './ExcelForecastModal';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  AlertTriangle,
  ArrowDown,
  ArrowDownAZ,
  ArrowRight,
  ArrowUpZA,
  BarChart3,
  Bold,
  Bookmark,
  BookOpen,
  Calculator,
  Camera,
  ChevronDown,
  CircleDot,
  Columns,
  Combine,
  Download,
  Eye,
  Filter,
  FolderMinus,
  GitBranch,
  Grid2x2,
  History,
  Image as ImageIcon,
  Italic,
  LayoutDashboard,
  ListChecks,
  Loader2,
  Lock,
  Palette,
  Pin,
  PinOff,
  Play,
  Plus,
  Printer,
  Redo2,
  Rows3,
  Sigma,
  SlidersHorizontal,
  Sparkles,
  StickyNote,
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
  QrCode,
  FileStack,
  Layers,
  Languages,
  KeyRound,
  Paintbrush,
  Search,
  Strikethrough,
  Ruler,
  AlignVerticalJustifyStart,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  FileText,
  Presentation,
  Receipt,
  Scissors,
  Copy,
  Clipboard,
  ClipboardPaste,
  Eraser,
  Link2,
  IndentIncrease,
  IndentDecrease,
  RotateCw,
  Maximize2,
  Minimize2,
  Check,
  ExternalLink,
  CopyPlus,
  Database,
  Sliders,
  Zap,
  LayoutPanelTop,
  EyeOff,
  List,
  CheckCheck,
  ScissorsLineDashed,
  SplitSquareHorizontal,
  SplitSquareVertical,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AppLanguage,
  CellFormatType,
  CellStyle,
  DocType,
  ExcelCellImage,
  ExcelColumnFilter,
  ExcelConditionalRule,
  ExcelMergeRange,
  ExcelPayload,
  ExcelRowGroup,
  ExcelSheet,
  ExcelSparklineConfig,
  OfficeDocument,
  PptPayload,
  WordPayload,
} from '../types';
import { t } from '../i18n';
import { OFFICE_FONTS, resolveFontCss } from '../data/fonts';
import {
  colIndexToLetter,
  evaluateCell,
  EXCEL_FUNCTION_CATALOG,
  expandRange,
  extractFormulaReferences,
  formatCellValue,
  parseCellRef,
  shiftFormulaRefs,
} from '../utils/formulaEngine';
import {
  downloadBlob,
  exportElementToPdf,
  exportExcelToXlsx,
  importXlsxFile,
  sanitizeFilename,
} from '../utils/officeIO';
import { DataValidationModal, PivotTableModal, ReceiptOcrModal } from './ExcelProModals';
import {
  buildVnExcelTemplate,
  ExcelDataToolsModal,
  GoalSeekModal,
  SparklineGroupModal,
} from './ExcelAdvancedModals';
import {
  AiFormulaCopilotModal,
  CellImageQrModal,
  CellNoteModal,
  ColumnFilterPopover,
  ConditionalFormatModal,
  NameManagerHistoryModal,
  VnFinanceToolkitModal,
} from './ExcelProPlusModals';
import { BackstageTab, OfficeBackstageModal } from './OfficeBackstageModal';
import { ExcelPowerCleanModal } from './ExcelPowerCleanModal';
import { PdfStudioModal, VietQrBarcodeModal } from './PdfAndQrStudioModals';
import { detectSheetAnomalies, VinaSheetPivotAnomalyModal } from './VinaSheetPivotAnomalyModal';
import { VnCalculatorsModal } from './VnOfficeToolsModals';
import { ExcelConsolidateAndSparklineModal } from './ExcelConsolidateAndSparklineModal';
import { VnEncodingModal } from './WordBusinessToolsModals';
import { AesVaultLockModal } from './OfficeSnippetsAndVaultModal';
import { ExcelCellFormatModal } from './ExcelCellFormatModal';
import { ExcelProToolkitModal } from './ExcelProToolkitModal';
import { transformVietnameseText } from '../utils/officeProEngines';
import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';
import { BatchInvoiceOcrModal, type ExtractedInvoiceRow } from './AutomationSuiteModals';
import {
  buildPptDeckFromExcelSnapshot,
  buildWordReportFromExcelSnapshot,
  extractExcelSheetSnapshot,
} from '../utils/automationEngine';
import { VinaSheetProMaxModal } from './VinaSheetProMaxModal';
import { VinaSheetApexModal } from './VinaSheetApexModal';
import { ExcelWhatIfProModal } from './ExcelWhatIfModals';
import { SheetGoalSeekScenarioModal } from './SheetGoalSeekScenarioModal';
import {
  applySmartTableToSheet,
  ColumnStatsDrawer,
  FilterViewsModal,
  SmartCleanupModal,
  SmartTableBuilderModal,
  STATUS_DROPDOWN_COLOR_PRESET,
} from './GoogleSheetsWorkspaceWidgets';
import {
  AllNotesAndProtectModal,
  CELL_STYLE_PRESETS,
  CellHyperlinkModal,
  FormulaCatalogPanel,
  MultiSortModal,
  PageSetupModal,
  SheetContextMenu,
  SheetTabContextMenu,
  type MultiSortRule,
} from './VinaSheetOfficeModals';
import { ExecutiveKpiDashboardModal } from './VinaProAutomationModals';
import { VinaSheetUltimateStudioModal, type VinaSheetUltimateTab } from './VinaSheetUltimateStudioModal';
import { VinaSheetKanbanFormModal, type VinaSheetKanbanFormTab } from './VinaSheetKanbanFormModal';
import { VinaSheetClassicToolbar } from './VinaSheetClassicToolbar';

interface ExcelEditorProps {
  title: string;
  payload: ExcelPayload;
  lang: AppLanguage;
  allDocs?: OfficeDocument[];
  onChange: (next: ExcelPayload) => void;
  onLocationChange?: (label: string) => void;
  onCreateDoc?: (type: DocType) => void;
  onOpenDoc?: (docId: string) => void;
  onSaveNow?: () => void;
  onSaveAs?: (newTitle: string, folder: string) => void;
  onCreateWordDoc?: (docTitle: string, wordPayload: WordPayload) => void;
  onCreatePptDoc?: (deckTitle: string, pptPayload: PptPayload) => void;
  showAiPanel: boolean;
  onCloseAiPanel: () => void;
  onOpenVinaUltra?: (tab?: VinaUltraTabId) => void;
  onClose?: () => void;
  onShareLink?: () => void;
}

interface AiAnalysisResult {
  executiveSummary: string;
  insights: string[];
  anomalies: string[];
  suggestedFormulas: {
    label: string;
    targetCell: string;
    formula: string;
    explanation: string;
  }[];
}

type ExcelTab =
  | 'home'
  | 'insert'
  | 'page_layout'
  | 'formulas'
  | 'data'
  | 'review'
  | 'view'
  | 'tools'
  | 'pro';

const COLS_COUNT = 26; // Max A..Z for imports/exports; visible sheet grid uses activeColsCount
const DEFAULT_ROW_HEIGHT = 32;
const CHART_COLORS = ['#1d4ed8', '#059669', '#ea580c', '#7c3aed', '#0891b2', '#d97706'];
const FILL_PALETTE = ['', '#f1f5f9', '#ecfdf5', '#eff6ff', '#fef3c7', '#fee2e2', '#f3e8ff'];
const TEXT_PALETTE = ['#0f172a', '#1d4ed8', '#059669', '#dc2626', '#d97706', '#7c3aed'];

export const ExcelEditor: React.FC<ExcelEditorProps> = ({
  title,
  payload,
  lang,
  allDocs = [],
  onChange,
  onLocationChange,
  onCreateDoc,
  onOpenDoc,
  onSaveNow,
  onSaveAs,
  onCreateWordDoc,
  onCreatePptDoc,
  showAiPanel,
  onCloseAiPanel,
  onOpenVinaUltra,
  onClose,
  onShareLink,
}) => {
  const [excelTab, setExcelTab] = useState<ExcelTab>('home');
  const [toolbarMode, setToolbarMode] = useState<'classic' | 'ribbon'>(() => {
    try {
      const saved = localStorage.getItem('vinasheet_toolbar_mode_v1');
      return saved === 'ribbon' ? 'ribbon' : 'classic';
    } catch {
      return 'classic';
    }
  });
  const [showFormulaBarSumMenu, setShowFormulaBarSumMenu] = useState(false);
  const [formulaBarExpanded, setFormulaBarExpanded] = useState(false);
  const [sheetViewMode, setSheetViewMode] = useState<'normal' | 'pagebreak'>('normal');
  const [splitViewMode, setSplitViewMode] = useState<'none' | 'horizontal' | 'vertical'>('none');
  const [draggingBreak, setDraggingBreak] = useState<'row' | 'col' | null>(null);
  const [dragTabId, setDragTabId] = useState<string | null>(null);
  const [dragOverTabId, setDragOverTabId] = useState<string | null>(null);
  const [showSheetListMenu, setShowSheetListMenu] = useState(false);
  const [sheetListSearch, setSheetListSearch] = useState('');
  const [showHiddenSheetsMenu, setShowHiddenSheetsMenu] = useState(false);
  const [copiedStatKey, setCopiedStatKey] = useState<string | null>(null);
  const switchToolbarMode = (next: 'classic' | 'ribbon') => {
    setToolbarMode(next);
    try {
      localStorage.setItem('vinasheet_toolbar_mode_v1', next);
    } catch {
      // ignore
    }
  };
  const [ribbonPinned, setRibbonPinned] = useState<boolean>(() => {
    try {
      return localStorage.getItem('vinasheet_ribbon_pinned') === '1';
    } catch {
      return false;
    }
  });
  const [ribbonCollapsed, setRibbonCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('vinasheet_ribbon_collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [ribbonHoverOpen, setRibbonHoverOpen] = useState<boolean>(false);
  const hoverCloseTimerRef = useRef<number | null>(null);
  const [autoCollapseRibbon, setAutoCollapseRibbon] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('vinasheet_ribbon_autocollapse');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const toggleRibbonPin = () => {
    setRibbonPinned((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('vinasheet_ribbon_pinned', next ? '1' : '0');
      } catch {
        // ignore
      }
      if (next) {
        setRibbonCollapsed(false);
        setRibbonHoverOpen(false);
        try {
          localStorage.setItem('vinasheet_ribbon_collapsed', '0');
        } catch {
          // ignore
        }
      }
      return next;
    });
  };
  const toggleManualRibbonCollapse = () => {
    setRibbonCollapsed((prev) => {
      const next = !prev;
      if (next) {
        setRibbonPinned(false);
        setRibbonHoverOpen(false);
        try {
          localStorage.setItem('vinasheet_ribbon_pinned', '0');
        } catch {
          // ignore
        }
      }
      try {
        localStorage.setItem('vinasheet_ribbon_collapsed', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };
  const toggleAutoCollapseRibbon = () => {
    setAutoCollapseRibbon((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('vinasheet_ribbon_autocollapse', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };
  const handleRibbonZoneEnter = () => {
    if (hoverCloseTimerRef.current) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
    if (ribbonCollapsed && !ribbonPinned) setRibbonHoverOpen(true);
  };
  const handleRibbonZoneLeave = () => {
    if (hoverCloseTimerRef.current) window.clearTimeout(hoverCloseTimerRef.current);
    if (ribbonCollapsed && !ribbonPinned) {
      hoverCloseTimerRef.current = window.setTimeout(() => setRibbonHoverOpen(false), 220);
    }
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'F1') {
        e.preventDefault();
        toggleManualRibbonCollapse();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (hoverCloseTimerRef.current) window.clearTimeout(hoverCloseTimerRef.current);
    };
  }, []);
  const isRibbonFloatingPreview = ribbonCollapsed && ribbonHoverOpen && !ribbonPinned;
  const isRibbonVisible = !ribbonCollapsed || ribbonPinned || ribbonHoverOpen;
  const [anchorCell, setAnchorCell] = useState<string>('A1');
  const [focusCell, setFocusCell] = useState<string>('A1');
  const [isDraggingRange, setIsDraggingRange] = useState(false);
  const [editingCell, setEditingCell] = useState<string | null>(null);
  const [rowCount, setRowCount] = useState<number>(30);
  const [showChartPanel, setShowChartPanel] = useState<boolean>(false);
  const [showFunctionLib, setShowFunctionLib] = useState<boolean>(false);
  const [filterQuery, setFilterQuery] = useState<string>('');
  const [renamingSheetId, setRenamingSheetId] = useState<string | null>(null);
  const [resizingCol, setResizingCol] = useState<{ col: string; startX: number; startW: number; currentW: number } | null>(null);
  const [resizingRow, setResizingRow] = useState<{ row: number; startY: number; startH: number; currentH: number } | null>(null);
  const [fillDragTarget, setFillDragTarget] = useState<string | null>(null);
  const [isDraggingFillHandle, setIsDraggingFillHandle] = useState(false);
  const [formatPainterStyle, setFormatPainterStyle] = useState<CellStyle | null>(null);
  const [formatPainterLocked, setFormatPainterLocked] = useState(false);
  const [showCellSizeModal, setShowCellSizeModal] = useState(false);
  const [showProToolkitModal, setShowProToolkitModal] = useState(false);
  const [showFindReplace, setShowFindReplace] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [gridZoom, setGridZoom] = useState<number>(100);
  const [showFormulaBar, setShowFormulaBar] = useState<boolean>(true);
  const [showGridlines, setShowGridlines] = useState<boolean>(true);
  const [printOrientation, setPrintOrientation] = useState<'landscape' | 'portrait'>('landscape');
  const [printPaperSize, setPrintPaperSize] = useState<'a4' | 'a3'>('a4');
  const [showPivotModal, setShowPivotModal] = useState(false);
  const [pivotAnomalyTab, setPivotAnomalyTab] = useState<'pivot' | 'anomaly' | null>(null);
  const [ultimateSheetTab, setUltimateSheetTab] = useState<VinaSheetUltimateTab | null>(null);
  const [kanbanFormTab, setKanbanFormTab] = useState<VinaSheetKanbanFormTab | null>(null);
  const [showForecastModal, setShowForecastModal] = useState(false);
  const [showValidationModal, setShowValidationModal] = useState(false);
  const [showOcrModal, setShowOcrModal] = useState(false);
  const [backstageTab, setBackstageTab] = useState<BackstageTab | null>(null);
  const [showGoalSeek, setShowGoalSeek] = useState(false);
  const [showExecutiveKpiModal, setShowExecutiveKpiModal] = useState(false);
  const [showSheetProMaxModal, setShowSheetProMaxModal] = useState(false);
  const [showSheetApexModal, setShowSheetApexModal] = useState(false);
  const [showDataTools, setShowDataTools] = useState(false);
  const [showSparklineModal, setShowSparklineModal] = useState(false);
  // Excel Pro+ (B1–B10) state
  const [showCondFormatModal, setShowCondFormatModal] = useState(false);
  const [activeFilterCol, setActiveFilterCol] = useState<string | null>(null);
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [showFinanceToolkit, setShowFinanceToolkit] = useState(false);
  const [showCopilotModal, setShowCopilotModal] = useState(false);
  const [showCellImageModal, setShowCellImageModal] = useState(false);
  const [showPowerCleanModal, setShowPowerCleanModal] = useState(false);
  const [showVnCalcModal, setShowVnCalcModal] = useState(false);
  const [showVietQrModal, setShowVietQrModal] = useState(false);
  const [showPdfStudioModal, setShowPdfStudioModal] = useState(false);
  const [nameHistoryTab, setNameHistoryTab] = useState<'names' | 'history' | null>(null);
  const [traceMode, setTraceMode] = useState<'none' | 'precedents' | 'dependents'>('none');
  const [recordingMacro, setRecordingMacro] = useState(false);
  const [macroSteps, setMacroSteps] = useState<
    Array<
      | { kind: 'style'; patch: Partial<CellStyle> }
      | { kind: 'sort'; dir: 'asc' | 'desc' }
      | { kind: 'fill'; dir: 'down' | 'right' }
    >
  >([]);
  const [toastMsg, setToastMsg] = useState('');
  const [showConsolidateModal, setShowConsolidateModal] = useState(false);
  const [showVnEncodingModal, setShowVnEncodingModal] = useState(false);
  const [showAesVaultModal, setShowAesVaultModal] = useState(false);
  const [formulaBarFocused, setFormulaBarFocused] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [showBatchInvoiceModal, setShowBatchInvoiceModal] = useState(false);
  const [exportingCrossApp, setExportingCrossApp] = useState<'word' | 'ppt' | null>(null);
  const [whatIfTab, setWhatIfTab] = useState<'goalseek' | 'scenarios' | 'audit' | 'validation' | null>(null);
  const [showColumnStats, setShowColumnStats] = useState(false);
  const [showFilterViewsModal, setShowFilterViewsModal] = useState(false);
  const [showSmartTableModal, setShowSmartTableModal] = useState(false);
  const [showSmartCleanupModal, setShowSmartCleanupModal] = useState(false);
  const [showCalcGoalSeekModal, setShowCalcGoalSeekModal] = useState(false);
  // Full Desktop Office Parity States
  const [internalClipboard, setInternalClipboard] = useState<{
    mode: 'copy' | 'cut';
    cells: string[];
    rows: { raw: string; evalVal: string; style?: CellStyle }[][];
    minR: number;
    minC: number;
  } | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; cellKey: string } | null>(null);
  const [tabContextMenu, setTabContextMenu] = useState<{ x: number; y: number; sheetId: string } | null>(null);
  const [showMultiSortModal, setShowMultiSortModal] = useState(false);
  const [showHyperlinkModal, setShowHyperlinkModal] = useState(false);
  const [showPageSetupModal, setShowPageSetupModal] = useState(false);
  const [notesProtectTab, setNotesProtectTab] = useState<'notes' | 'protect' | null>(null);
  const [isFullscreenGrid, setIsFullscreenGrid] = useState(false);
  const [nameBoxEditing, setNameBoxEditing] = useState(false);
  const [nameBoxDraft, setNameBoxDraft] = useState('A1');
  const [showCellStylesMenu, setShowCellStylesMenu] = useState(false);
  const [showClearMenu, setShowClearMenu] = useState(false);
  const [showPasteSpecialMenu, setShowPasteSpecialMenu] = useState(false);
  const [showFreezeMenu, setShowFreezeMenu] = useState(false);
  const [showAutoSumMenu, setShowAutoSumMenu] = useState(false);
  const tableRef = useRef<HTMLTableElement | null>(null);
  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const toggleShowFormulasRef = useRef<() => void>(() => {});
  const runFlashFillRef = useRef<() => void>(() => {});

  const notify = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((curr) => (curr === msg ? '' : curr)), 3200);
  };

  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        onSaveNow?.();
        notify(lang === 'vi' ? 'Đã lưu bảng tính!' : 'Workbook saved!');
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setBackstageTab('print');
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        setShowFindReplace((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        runFlashFillRef.current();
      } else if (e.key === 'Escape') {
        setFormatPainterStyle(null);
        setFormatPainterLocked(false);
      } else if ((e.ctrlKey || e.metaKey) && (e.key === '`' || e.code === 'Backquote')) {
        e.preventDefault();
        toggleShowFormulasRef.current();
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [lang, onSaveNow]);

  // Undo/Redo stack
  const undoStackRef = useRef<ExcelPayload[]>([]);
  const redoStackRef = useRef<ExcelPayload[]>([]);

  // AI State
  const [aiMode, setAiMode] = useState<'analyze' | 'generate'>('analyze');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiResult, setAiResult] = useState<AiAnalysisResult | null>(null);

  const activeSheet: ExcelSheet = useMemo(() => {
    return (
      payload.sheets.find((s) => s.id === payload.activeSheetId) ||
      payload.sheets[0] || {
        id: 'sheet_1',
        name: 'Sheet 1',
        cells: {},
        styles: {},
      }
    );
  }, [payload]);

  const commitChange = (next: ExcelPayload) => {
    undoStackRef.current = [...undoStackRef.current.slice(-29), payload];
    redoStackRef.current = [];
    onChange(next);
  };

  const handleBatchInvoicesToSheet = (rows: ExtractedInvoiceRow[]) => {
    if (!rows.length) return;
    const cells: Record<string, string> = {
      A1: 'Ngày HĐ',
      B1: 'Số hóa đơn',
      C1: 'Nhà cung cấp',
      D1: 'Mã số thuế',
      E1: 'Tiền hàng',
      F1: 'Thuế VAT',
      G1: 'Tổng cộng',
      H1: 'Phân loại',
    };
    const styles: Record<string, CellStyle> = {};
    ['A1', 'B1', 'C1', 'D1', 'E1', 'F1', 'G1', 'H1'].forEach((ref) => {
      styles[ref] = { bold: true, bg: '#ecfdf5', color: '#065f46', align: 'center' };
    });

    rows.forEach((r, idx) => {
      const rn = idx + 2;
      cells[`A${rn}`] = r.date || '';
      cells[`B${rn}`] = r.invoiceNo || '';
      cells[`C${rn}`] = r.vendor || '';
      cells[`D${rn}`] = r.taxId || '';
      cells[`E${rn}`] = String(r.subtotal || 0);
      cells[`F${rn}`] = String(r.vat || 0);
      cells[`G${rn}`] = `=E${rn}+F${rn}`;
      cells[`H${rn}`] = r.category || 'Chi phí vận hành';
      styles[`E${rn}`] = { format: 'vnd', align: 'right' };
      styles[`F${rn}`] = { format: 'vnd', align: 'right' };
      styles[`G${rn}`] = { format: 'vnd', bold: true, align: 'right', color: '#047857' };
    });

    const totalRow = rows.length + 2;
    cells[`A${totalRow}`] = 'TỔNG CỘNG';
    cells[`C${totalRow}`] = `${rows.length} hóa đơn`;
    cells[`E${totalRow}`] = `=SUM(E2:E${totalRow - 1})`;
    cells[`F${totalRow}`] = `=SUM(F2:F${totalRow - 1})`;
    cells[`G${totalRow}`] = `=SUM(G2:G${totalRow - 1})`;
    ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].forEach((col) => {
      styles[`${col}${totalRow}`] = {
        bold: true,
        bg: '#eff6ff',
        color: '#1e3a8a',
        format: ['E', 'F', 'G'].includes(col) ? 'vnd' : undefined,
        align: ['E', 'F', 'G'].includes(col) ? 'right' : 'left',
      };
    });

    const newSheetId = `sheet_inv_${Date.now()}`;
    const newSheet: ExcelSheet = {
      id: newSheetId,
      name: `Bảng kê HĐ (${rows.length})`,
      cells,
      styles,
      colWidths: { A: 105, B: 100, C: 220, D: 115, E: 125, F: 110, G: 135, H: 145 },
      freezeRow1: true,
      colCount: 10,
    };

    commitChange({
      ...payload,
      activeSheetId: newSheetId,
      sheets: [...payload.sheets, newSheet],
    });
    notify(`Đã tạo sheet "Bảng kê HĐ (${rows.length})" kèm công thức =SUM() tự động!`);
  };

  const handleExportExcelToWord = async () => {
    if (!onCreateWordDoc) return;
    setExportingCrossApp('word');
    try {
      const snap = extractExcelSheetSnapshot(payload);
      let aiAnalysisHtml: string | undefined;
      try {
        const res = await memberAuthFetch('/api/ai/excel-to-doc', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            target: 'word',
            title,
            sheetName: snap.sheetName,
            headers: snap.headers,
            rows: snap.rows.slice(0, 15),
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (typeof data?.analysisHtml === 'string' && data.analysisHtml.trim()) {
            aiAnalysisHtml = data.analysisHtml;
          }
        }
      } catch {
        // Fallback to structured deterministic report below
      }
      const wordPayload = buildWordReportFromExcelSnapshot(title || snap.sheetName, snap, aiAnalysisHtml);
      onCreateWordDoc(`Báo cáo Phân tích - ${title || snap.sheetName}`, wordPayload);
      notify('Đã xuất Báo cáo Word kèm KPI & Biểu đồ SVG từ bảng tính!');
    } finally {
      setExportingCrossApp(null);
    }
  };

  const handleExportExcelToPpt = async () => {
    if (!onCreatePptDoc) return;
    setExportingCrossApp('ppt');
    try {
      const snap = extractExcelSheetSnapshot(payload);
      const pptPayload = buildPptDeckFromExcelSnapshot(title || snap.sheetName, snap);
      onCreatePptDoc(`Slide Báo cáo - ${title || snap.sheetName}`, pptPayload);
      notify('Đã tạo Bộ Slide VinaSlide 3 trang kèm KPI trực quan từ bảng tính!');
    } finally {
      setExportingCrossApp(null);
    }
  };

  const handleUndo = () => {
    if (undoStackRef.current.length === 0) return;
    const prev = undoStackRef.current[undoStackRef.current.length - 1];
    undoStackRef.current = undoStackRef.current.slice(0, -1);
    redoStackRef.current = [...redoStackRef.current.slice(-29), payload];
    onChange(prev);
  };

  const handleRedo = () => {
    if (redoStackRef.current.length === 0) return;
    const next = redoStackRef.current[redoStackRef.current.length - 1];
    redoStackRef.current = redoStackRef.current.slice(0, -1);
    undoStackRef.current = [...undoStackRef.current.slice(-29), payload];
    onChange(next);
  };

  const updateActiveSheet = (updater: (sheet: ExcelSheet) => ExcelSheet) => {
    const nextSheets = payload.sheets.map((s) => (s.id === activeSheet.id ? updater(s) : s));
    commitChange({ ...payload, sheets: nextSheets });
  };

  const selectedRangeCells = useMemo(() => {
    const list = expandRange(anchorCell, focusCell);
    return list.length > 0 ? list : [anchorCell];
  }, [anchorCell, focusCell]);

  const selectedSet = useMemo(() => new Set(selectedRangeCells), [selectedRangeCells]);

  const selectionLabel = anchorCell === focusCell ? anchorCell : `${anchorCell}:${focusCell}`;

  const setCellRaw = (cellKey: string, value: string) => {
    if (
      activeSheet.protected &&
      (activeSheet.cells[cellKey] || '').startsWith('=') &&
      !(activeSheet.unlockedCells || []).includes(cellKey)
    ) {
      notify(
        lang === 'vi'
          ? `Ô công thức ${cellKey} đang được khóa bảo vệ! Bấm "Mở khóa Sheet" để chỉnh sửa.`
          : `Formula cell ${cellKey} is protected!`
      );
      return;
    }
    updateActiveSheet((s) => {
      const oldVal = s.cells[cellKey] ?? '';
      const nextCells = { ...s.cells };
      if (value === '') delete nextCells[cellKey];
      else nextCells[cellKey] = value;
      const nextHistory =
        oldVal !== value
          ? [
              {
                id: `eh_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                cell: cellKey,
                oldVal,
                newVal: value,
                author: lang === 'vi' ? 'Bạn' : 'You',
                timestamp: Date.now(),
              },
              ...(s.editHistory || []),
            ].slice(0, 80)
          : s.editHistory;
      return { ...s, cells: nextCells, editHistory: nextHistory };
    });
  };

  toggleShowFormulasRef.current = () => {
    updateActiveSheet((s) => {
      const next = !s.showFormulas;
      notify(
        next
          ? lang === 'vi'
            ? 'Đã bật chế độ Hiện tất cả Công thức (Ctrl+`)'
            : 'Show Formulas enabled (Ctrl+`)'
          : lang === 'vi'
          ? 'Đã quay lại chế độ hiển thị giá trị tính toán'
          : 'Returned to calculated values'
      );
      return { ...s, showFormulas: next };
    });
  };

  // Apply style patch to ALL cells in the selected range!
  const updateRangeStyle = (patch: Partial<CellStyle>) => {
    if (recordingMacro) {
      setMacroSteps((prev) => [...prev, { kind: 'style', patch }]);
    }
    updateActiveSheet((s) => {
      const nextStyles = { ...s.styles };
      for (const k of selectedRangeCells) {
        nextStyles[k] = { ...(nextStyles[k] || {}), ...patch };
      }
      return { ...s, styles: nextStyles };
    });
  };

  const selectSingleCell = (key: string) => {
    setAnchorCell(key);
    setFocusCell(key);
    onLocationChange?.(`${activeSheet.name} · ${key}`);
  };

  const selectedStyle = activeSheet.styles[anchorCell] || {};
  const selectedRaw = activeSheet.cells[anchorCell] ?? '';

  // Map of every sheet in the workbook for live cross-sheet formulas (=Sheet2!B2, =SUM('Doanh thu'!F2:F10))
  const allSheetsCellsMap = useMemo(() => {
    const m: Record<string, Record<string, string>> = {};
    for (const s of payload.sheets) {
      m[s.name] = s.cells;
      m[s.id] = s.cells;
    }
    return m;
  }, [payload.sheets]);

  const evaluatedMap = useMemo(() => {
    const map: Record<string, string | number | boolean> = {};
    for (const key of Object.keys(activeSheet.cells)) {
      map[key] = evaluateCell(
        key,
        activeSheet.cells,
        new Set(),
        activeSheet.namedRanges,
        allSheetsCellsMap,
        activeSheet.name
      );
    }
    return map;
  }, [activeSheet.cells, activeSheet.namedRanges, activeSheet.name, allSheetsCellsMap]);

  const liveAnomalyCount = useMemo(
    () => detectSheetAnomalies(activeSheet, evaluatedMap, 'standard').length,
    [activeSheet, evaluatedMap]
  );

  const printAreaSet = useMemo(() => {
    const pa = activeSheet.printArea?.trim();
    if (!pa) return new Set<string>();
    const parts = pa.split(':');
    const keys = parts.length === 2 ? expandRange(parts[0].trim(), parts[1].trim()) : [pa];
    return new Set(keys);
  }, [activeSheet.printArea]);

  const clipboardCellSet = useMemo(
    () => new Set(internalClipboard?.cells || []),
    [internalClipboard]
  );

  // Sync Name Box when selection changes
  useEffect(() => {
    if (!nameBoxEditing) setNameBoxDraft(selectionLabel);
  }, [selectionLabel, nameBoxEditing]);

  // Close open ribbon popovers on outside click
  useEffect(() => {
    if (!showCellStylesMenu && !showClearMenu && !showPasteSpecialMenu && !showFreezeMenu && !showAutoSumMenu) return;
    const closeAll = () => {
      setShowCellStylesMenu(false);
      setShowClearMenu(false);
      setShowPasteSpecialMenu(false);
      setShowFreezeMenu(false);
      setShowAutoSumMenu(false);
    };
    window.addEventListener('click', closeAll);
    return () => window.removeEventListener('click', closeAll);
  }, [showCellStylesMenu, showClearMenu, showPasteSpecialMenu, showFreezeMenu, showAutoSumMenu]);

  // Max numeric value per column for Data Bars conditional formatting
  const colMaxNumeric = useMemo(() => {
    const maxMap: Record<string, number> = {};
    if (!activeSheet.showDataBars) return maxMap;
    for (const [k, v] of Object.entries(evaluatedMap)) {
      if (typeof v === 'number' && v > 0) {
        const col = k.replace(/\d+$/, '');
        maxMap[col] = Math.max(maxMap[col] || 0, v);
      }
    }
    return maxMap;
  }, [evaluatedMap, activeSheet.showDataBars]);

  // B1. Compute Conditional Formatting Styles (Color Scales, Icon Sets, Duplicates, Top 10%, Above/Below Avg)
  const conditionalStyleMap = useMemo(() => {
    const map: Record<string, { bg?: string; color?: string; icon?: string }> = {};
    const rules = activeSheet.conditionalRules || [];
    if (rules.length === 0) return map;

    for (const rule of rules) {
      const parts = rule.range.split(':');
      const keys = parts.length === 2 ? expandRange(parts[0].trim(), parts[1].trim()) : [rule.range.trim()];
      if (keys.length === 0) continue;

      if (rule.kind === 'duplicates') {
        const counts = new Map<string, number>();
        for (const k of keys) {
          const v = String(evaluatedMap[k] ?? '').trim();
          if (v) counts.set(v, (counts.get(v) || 0) + 1);
        }
        for (const k of keys) {
          const v = String(evaluatedMap[k] ?? '').trim();
          if (v && (counts.get(v) || 0) > 1) {
            map[k] = { ...map[k], bg: '#ffe4e6', color: '#be123c' };
          }
        }
        continue;
      }

      const numEntries: { k: string; val: number }[] = [];
      for (const k of keys) {
        const rawV = evaluatedMap[k];
        if (typeof rawV === 'number' && Number.isFinite(rawV)) {
          numEntries.push({ k, val: rawV });
        }
      }
      if (numEntries.length === 0) continue;

      const vals = numEntries.map((e) => e.val);
      const min = Math.min(...vals);
      const max = Math.max(...vals);
      const span = max - min || 1;
      const avg = vals.reduce((a, b) => a + b, 0) / vals.length;

      if (rule.kind === 'color_scale_gyr') {
        for (const { k, val } of numEntries) {
          const ratio = (val - min) / span;
          const hue = Math.round(ratio * 120); // 0=red, 60=yellow, 120=green
          map[k] = { ...map[k], bg: `hsl(${hue}, 78%, 88%)`, color: '#0f172a' };
        }
      } else if (rule.kind === 'color_scale_blue') {
        for (const { k, val } of numEntries) {
          const ratio = (val - min) / span;
          const light = Math.round(97 - ratio * 28);
          map[k] = { ...map[k], bg: `hsl(214, 88%, ${light}%)`, color: '#0f172a' };
        }
      } else if (rule.kind === 'icon_arrows') {
        for (const { k, val } of numEntries) {
          const ratio = (val - min) / span;
          const icon = ratio >= 0.66 ? '▲' : ratio >= 0.33 ? '►' : '▼';
          map[k] = { ...map[k], icon };
        }
      } else if (rule.kind === 'icon_traffic') {
        for (const { k, val } of numEntries) {
          const ratio = (val - min) / span;
          const icon = ratio >= 0.66 ? '🟢' : ratio >= 0.33 ? '🟡' : '🔴';
          map[k] = { ...map[k], icon };
        }
      } else if (rule.kind === 'top10pct') {
        const sortedDesc = [...vals].sort((a, b) => b - a);
        const cutoffIdx = Math.max(0, Math.ceil(sortedDesc.length * 0.1) - 1);
        const threshold = sortedDesc[cutoffIdx];
        for (const { k, val } of numEntries) {
          if (val >= threshold) {
            map[k] = { ...map[k], bg: '#dcfce7', color: '#166534' };
          }
        }
      } else if (rule.kind === 'above_avg') {
        for (const { k, val } of numEntries) {
          if (val > avg) map[k] = { ...map[k], bg: '#d1fae5', color: '#065f46' };
        }
      } else if (rule.kind === 'below_avg') {
        for (const { k, val } of numEntries) {
          if (val < avg) map[k] = { ...map[k], bg: '#ffedd5', color: '#9a3412' };
        }
      }
    }
    return map;
  }, [activeSheet.conditionalRules, evaluatedMap]);

  // B2. Formula Auditing (Trace Precedents & Trace Dependents)
  const auditHighlights = useMemo(() => {
    const precedents = new Set<string>();
    const dependents = new Set<string>();
    if (traceMode === 'none') return { precedents, dependents };

    if (traceMode === 'precedents') {
      const raw = activeSheet.cells[anchorCell] || '';
      for (const ref of extractFormulaReferences(raw, activeSheet.namedRanges)) {
        precedents.add(ref);
      }
    } else if (traceMode === 'dependents') {
      for (const [k, raw] of Object.entries(activeSheet.cells)) {
        if (!raw.startsWith('=')) continue;
        const refs = extractFormulaReferences(raw, activeSheet.namedRanges);
        if (refs.includes(anchorCell)) dependents.add(k);
      }
    }
    return { precedents, dependents };
  }, [traceMode, anchorCell, activeSheet.cells, activeSheet.namedRanges]);

  // Dynamic visible columns (14..26) & Hidden Columns/Rows support
  const activeColsCount = Math.max(14, Math.min(26, activeSheet.colCount || 14));
  const hiddenColsSet = useMemo(() => new Set(activeSheet.hiddenCols || []), [activeSheet.hiddenCols]);
  const hiddenRowsSet = useMemo(() => new Set(activeSheet.hiddenRows || []), [activeSheet.hiddenRows]);
  const visibleColIndices = useMemo(() => {
    const arr: number[] = [];
    for (let ci = 0; ci < activeColsCount; ci++) {
      if (!hiddenColsSet.has(colIndexToLetter(ci))) arr.push(ci);
    }
    return arr;
  }, [activeColsCount, hiddenColsSet]);

  const getRowHeight = (r: number) => activeSheet.rowHeights?.[r] ?? DEFAULT_ROW_HEIGHT;
  const getColWidth = (colLetter: string, ci: number) =>
    activeSheet.colWidths?.[colLetter] ?? (ci === 0 ? 185 : 132);

  // B9. Precompute sticky left & top offsets for custom multi-column/row Freeze Panes
  const freezeRowsCount = activeSheet.freezeRows ?? (activeSheet.freezeRow1 === false ? 0 : 1);
  const freezeColsCount = activeSheet.freezeCols ?? 0;
  const colLeftOffsets = useMemo(() => {
    const offsets: Record<number, number> = {};
    let acc = 44; // Row number header column w-11 (44px)
    for (const ci of visibleColIndices) {
      offsets[ci] = acc;
      const colLetter = colIndexToLetter(ci);
      acc += activeSheet.colWidths?.[colLetter] ?? (ci === 0 ? 185 : 132);
    }
    return offsets;
  }, [activeSheet.colWidths, visibleColIndices]);

  const rowTopOffsets = useMemo(() => {
    const offsets: Record<number, number> = {};
    let acc = 32; // Header height h-8 (32px)
    for (let r = 1; r <= rowCount; r++) {
      if (hiddenRowsSet.has(r)) continue;
      offsets[r] = acc;
      acc += activeSheet.rowHeights?.[r] ?? DEFAULT_ROW_HEIGHT;
    }
    return offsets;
  }, [activeSheet.rowHeights, rowCount, hiddenRowsSet]);

  const selectedBounds = useMemo(() => {
    const s = parseCellRef(anchorCell) || { col: 0, row: 1 };
    const e = parseCellRef(focusCell) || s;
    const rows: number[] = [];
    for (let r = Math.min(s.row, e.row); r <= Math.max(s.row, e.row); r++) rows.push(r);
    const cols: string[] = [];
    for (let c = Math.min(s.col, e.col); c <= Math.max(s.col, e.col); c++) cols.push(colIndexToLetter(c));
    return {
      minR: Math.min(s.row, e.row),
      maxR: Math.max(s.row, e.row),
      minC: Math.min(s.col, e.col),
      maxC: Math.max(s.col, e.col),
      rows,
      cols,
    };
  }, [anchorCell, focusCell]);

  // Live Excel Bottom Status Bar stats for the currently selected range
  const selectionStats = useMemo(() => {
    const nums: number[] = [];
    let nonEmpty = 0;
    for (const k of selectedRangeCells) {
      const v = evaluatedMap[k];
      if (v !== undefined && v !== '') nonEmpty++;
      if (typeof v === 'number' && Number.isFinite(v)) nums.push(v);
    }
    const sum = nums.reduce((a, b) => a + b, 0);
    const avg = nums.length ? sum / nums.length : 0;
    const min = nums.length ? Math.min(...nums) : 0;
    const max = nums.length ? Math.max(...nums) : 0;
    return { count: nonEmpty, numCount: nums.length, sum, avg, min, max };
  }, [selectedRangeCells, evaluatedMap]);

  const handleRunFlashFill = () => {
    const res = runFlashFill({
      cells: activeSheet.cells,
      evaluatedMap,
      anchorCell,
      maxRow: rowCount,
    });
    if (res.count === 0) {
      notify(lang === 'vi' ? res.ruleLabelVi : res.ruleLabelEn);
      return;
    }
    updateActiveSheet((s) => ({
      ...s,
      cells: { ...s.cells, ...res.filledCells },
    }));
    notify(
      lang === 'vi'
        ? `Flash Fill đã điền nhanh ${res.count} ô (${res.ruleLabelVi}) — bấm Ctrl+Z nếu muốn hoàn tác`
        : `Flash Fill populated ${res.count} cells (${res.ruleLabelEn})`
    );
  };
  runFlashFillRef.current = handleRunFlashFill;

  // Compute merge lookup maps (top-left spans & covered cells to skip)
  const mergeLayout = useMemo(() => {
    const spans = new Map<string, { colSpan: number; rowSpan: number }>();
    const covered = new Set<string>();
    for (const mg of activeSheet.merges || []) {
      const s = parseCellRef(mg.start);
      const e = parseCellRef(mg.end);
      if (!s || !e) continue;
      const minC = Math.min(s.col, e.col);
      const maxC = Math.max(s.col, e.col);
      const minR = Math.min(s.row, e.row);
      const maxR = Math.max(s.row, e.row);
      const topLeft = `${colIndexToLetter(minC)}${minR}`;
      spans.set(topLeft, { colSpan: maxC - minC + 1, rowSpan: maxR - minR + 1 });
      for (let r = minR; r <= maxR; r++) {
        for (let c = minC; c <= maxC; c++) {
          const k = `${colIndexToLetter(c)}${r}`;
          if (k !== topLeft) covered.add(k);
        }
      }
    }
    return { spans, covered };
  }, [activeSheet.merges]);

  const toggleMergeSelection = () => {
    const s = parseCellRef(anchorCell);
    const e = parseCellRef(focusCell);
    if (!s || !e) return;
    const minC = Math.min(s.col, e.col);
    const maxC = Math.max(s.col, e.col);
    const minR = Math.min(s.row, e.row);
    const maxR = Math.max(s.row, e.row);
    const startKey = `${colIndexToLetter(minC)}${minR}`;
    const endKey = `${colIndexToLetter(maxC)}${maxR}`;

    const existing = activeSheet.merges || [];
    const overlapping = existing.some((mg) => {
      const cells = expandRange(mg.start, mg.end);
      return cells.some((k) => selectedSet.has(k));
    });

    if (overlapping) {
      updateActiveSheet((sh) => ({
        ...sh,
        merges: (sh.merges || []).filter((mg) => !expandRange(mg.start, mg.end).some((k) => selectedSet.has(k))),
      }));
      notify(lang === 'vi' ? 'Đã bỏ gộp ô!' : 'Unmerged cells!');
      return;
    }

    if (startKey === endKey) {
      notify(lang === 'vi' ? 'Hãy kéo chọn từ 2 ô trở lên để gộp ô.' : 'Select at least 2 cells to merge.');
      return;
    }

    const nextMerge: ExcelMergeRange = { start: startKey, end: endKey };
    updateActiveSheet((sh) => ({
      ...sh,
      merges: [...(sh.merges || []), nextMerge],
      styles: {
        ...sh.styles,
        [startKey]: { ...(sh.styles[startKey] || {}), align: 'center', bold: true },
      },
    }));
    notify(lang === 'vi' ? `Đã gộp vùng ${startKey}:${endKey}!` : `Merged ${startKey}:${endKey}!`);
  };

  const applyDropdownValidation = (options: string[] | null) => {
    updateActiveSheet((sh) => {
      const nextVal = { ...(sh.validations || {}) };
      for (const k of selectedRangeCells) {
        if (!options || options.length === 0) delete nextVal[k];
        else nextVal[k] = options;
      }
      return { ...sh, validations: nextVal };
    });
    notify(
      options
        ? lang === 'vi'
          ? `Đã gắn danh sách chọn cho ${selectionLabel}`
          : `Applied dropdown to ${selectionLabel}`
        : lang === 'vi'
        ? 'Đã xóa danh sách chọn'
        : 'Removed dropdown validation'
    );
  };

  // Column width resize pointer events (36px .. 540px like Microsoft Excel)
  useEffect(() => {
    if (!resizingCol) return;
    const onMove = (e: MouseEvent) => {
      const nextW = Math.max(36, Math.min(540, Math.round(resizingCol.startW + (e.clientX - resizingCol.startX))));
      setResizingCol((curr) => (curr ? { ...curr, currentW: nextW } : null));
      const nextSheets = payload.sheets.map((s) =>
        s.id === activeSheet.id
          ? { ...s, colWidths: { ...(s.colWidths || {}), [resizingCol.col]: nextW } }
          : s
      );
      onChange({ ...payload, sheets: nextSheets });
    };
    const onUp = () => setResizingCol(null);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [resizingCol, payload, activeSheet.id, onChange]);

  // Row height resize pointer events (18px .. 320px like Microsoft Excel)
  useEffect(() => {
    if (!resizingRow) return;
    const onMove = (e: MouseEvent) => {
      const nextH = Math.max(18, Math.min(320, Math.round(resizingRow.startH + (e.clientY - resizingRow.startY))));
      setResizingRow((curr) => (curr ? { ...curr, currentH: nextH } : null));
      const nextSheets = payload.sheets.map((s) =>
        s.id === activeSheet.id
          ? { ...s, rowHeights: { ...(s.rowHeights || {}), [resizingRow.row]: nextH } }
          : s
      );
      onChange({ ...payload, sheets: nextSheets });
    };
    const onUp = () => setResizingRow(null);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [resizingRow, payload, activeSheet.id, onChange]);

  // AutoFit Column Widths based on actual formatted text & font size
  const autoFitColumns = (cols?: string[]) => {
    const targetCols = cols && cols.length > 0 ? cols : visibleColIndices.map((ci) => colIndexToLetter(ci));
    updateActiveSheet((sh) => {
      const nextWidths = { ...(sh.colWidths || {}) };
      for (const colLetter of targetCols) {
        let maxW = 64;
        for (let r = 1; r <= rowCount; r++) {
          const k = `${colLetter}${r}`;
          const st = sh.styles[k] || {};
          const ev = evaluatedMap[k];
          const txt = sh.showFormulas ? sh.cells[k] || '' : formatCellValue(ev ?? '', st.format, st.decimals);
          if (!txt) continue;
          const longestLine = txt.split('\n').reduce((m, line) => Math.max(m, line.length), 0);
          const fontPx = st.fontSize || 12;
          const est = Math.round(longestLine * (fontPx * 0.62) + (st.bold ? 14 : 8) + 22);
          if (est > maxW) maxW = est;
        }
        nextWidths[colLetter] = Math.max(48, Math.min(440, maxW));
      }
      return { ...sh, colWidths: nextWidths };
    });
    notify(lang === 'vi' ? 'Đã AutoFit độ rộng cột theo nội dung!' : 'AutoFitted column widths!');
  };

  // AutoFit Row Heights based on font size, line breaks, and wrapped text
  const autoFitRows = (rows?: number[]) => {
    const targetRows = rows && rows.length > 0 ? rows : Array.from({ length: rowCount }, (_, i) => i + 1);
    updateActiveSheet((sh) => {
      const nextHeights = { ...(sh.rowHeights || {}) };
      for (const r of targetRows) {
        let maxH = 26;
        for (const ci of visibleColIndices) {
          const colLetter = colIndexToLetter(ci);
          const k = `${colLetter}${r}`;
          const st = sh.styles[k] || {};
          const ev = evaluatedMap[k];
          const txt = sh.showFormulas ? sh.cells[k] || '' : formatCellValue(ev ?? '', st.format, st.decimals);
          const fontPx = st.fontSize || 12;
          if (!txt) {
            if (sh.cellImages?.[k]) maxH = Math.max(maxH, 40);
            continue;
          }
          const colW = Math.max(40, (sh.colWidths?.[colLetter] ?? (ci === 0 ? 185 : 132)) - 16);
          const charsPerLine = Math.max(4, Math.floor(colW / (fontPx * 0.6)));
          let lines = 1;
          if (st.wrap) {
            lines = txt.split('\n').reduce((sum, seg) => sum + Math.max(1, Math.ceil(seg.length / charsPerLine)), 0);
          } else {
            lines = txt.split('\n').length;
          }
          const estH = Math.round(lines * (fontPx * 1.45) + 10);
          if (estH > maxH) maxH = estH;
        }
        nextHeights[r] = Math.max(20, Math.min(280, maxH));
      }
      return { ...sh, rowHeights: nextHeights };
    });
    notify(lang === 'vi' ? 'Đã AutoFit chiều cao hàng!' : 'AutoFitted row heights!');
  };

  // Smart Series AutoFill Helper (Drag-to-Autofill Fill Handle like Excel)
  const computeSmartSeriesValue = (srcVals: string[], stepOffset: number, rowDelta: number, colDelta: number): string => {
    const base = srcVals[0] ?? '';
    if (base.startsWith('=')) {
      return shiftFormulaRefs(base, colDelta, rowDelta);
    }
    // 2+ numeric seed cells -> arithmetic progression
    if (srcVals.length >= 2) {
      const nums = srcVals.map((v) => Number(v.replace(/,/g, '').trim()));
      if (nums.every((n) => !Number.isNaN(n) && vNonEmpty(srcVals))) {
        const diff = nums[1] - nums[0];
        return String(nums[nums.length - 1] + diff * stepOffset);
      }
    }
    // Pattern "Prefix + Number" (e.g. "Tháng 1", "Quý 1", "NV01", "SP-001")
    const seqMatch = base.match(/^(.*?)(\d+)$/);
    if (seqMatch) {
      const [, prefix, numStr] = seqMatch;
      const nextNum = parseInt(numStr, 10) + stepOffset;
      const padded = numStr.length > 1 && numStr.startsWith('0') ? String(nextNum).padStart(numStr.length, '0') : String(nextNum);
      return `${prefix}${padded}`;
    }
    // Vietnamese weekdays ("Thứ 2".."Chủ nhật", "T2".."CN")
    const viDaysFull = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];
    const viFullIdx = viDaysFull.findIndex((d) => d.toLowerCase() === base.trim().toLowerCase());
    if (viFullIdx >= 0) {
      return viDaysFull[(viFullIdx + stepOffset) % viDaysFull.length];
    }
    const viDaysShort = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
    const viShortIdx = viDaysShort.findIndex((d) => d.toLowerCase() === base.trim().toLowerCase());
    if (viShortIdx >= 0) {
      return viDaysShort[(viShortIdx + stepOffset) % viDaysShort.length];
    }
    // English weekdays
    const enDaysShort = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const enShortIdx = enDaysShort.findIndex((d) => d.toLowerCase() === base.trim().toLowerCase());
    if (enShortIdx >= 0) {
      return enDaysShort[(enShortIdx + stepOffset) % enDaysShort.length];
    }
    // ISO Date YYYY-MM-DD -> +1 day per step
    const isoMatch = base.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (isoMatch) {
      const d = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
      d.setDate(d.getDate() + stepOffset);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }
    // Date DD/MM/YYYY -> +1 day per step
    const dateMatch = base.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (dateMatch) {
      const d = new Date(Number(dateMatch[3]), Number(dateMatch[2]) - 1, Number(dateMatch[1]));
      d.setDate(d.getDate() + stepOffset);
      return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
    }
    // Single pure number -> copy or increment by 1 if integer <= 10000
    const singleNum = Number(base.trim());
    if (base.trim() !== '' && !Number.isNaN(singleNum) && Number.isInteger(singleNum) && Math.abs(singleNum) <= 9999) {
      return String(singleNum + stepOffset);
    }
    return srcVals[(stepOffset - 1) % srcVals.length] ?? base;
  };

  const vNonEmpty = (arr: string[]) => arr.every((v) => v.trim() !== '');

  // Commit Fill Handle Drag on mouseup
  useEffect(() => {
    if (!isDraggingFillHandle) return;
    const onUp = () => {
      if (fillDragTarget) {
        const targetPos = parseCellRef(fillDragTarget);
        if (targetPos) {
          const { minR, maxR, minC, maxC } = selectedBounds;
          const downRows = targetPos.row - maxR;
          const rightCols = targetPos.col - maxC;

          if (downRows > 0 && downRows >= rightCols) {
            updateActiveSheet((sh) => {
              const nextCells = { ...sh.cells };
              const nextStyles = { ...sh.styles };
              for (let c = minC; c <= maxC; c++) {
                const colL = colIndexToLetter(c);
                const srcVals: string[] = [];
                for (let r = minR; r <= maxR; r++) srcVals.push(sh.cells[`${colL}${r}`] ?? '');
                const srcLen = maxR - minR + 1;
                const templateStyle = sh.styles[`${colL}${maxR}`];
                for (let step = 1; step <= downRows; step++) {
                  const destR = maxR + step;
                  const destKey = `${colL}${destR}`;
                  const srcRefRow = minR + ((step - 1) % srcLen);
                  const srcRaw = sh.cells[`${colL}${srcRefRow}`] ?? '';
                  nextCells[destKey] = srcRaw.startsWith('=')
                    ? shiftFormulaRefs(srcRaw, 0, destR - srcRefRow)
                    : computeSmartSeriesValue(srcVals, step, destR - minR, 0);
                  if (templateStyle) nextStyles[destKey] = { ...templateStyle };
                }
              }
              return { ...sh, cells: nextCells, styles: nextStyles };
            });
            setFocusCell(`${colIndexToLetter(maxC)}${targetPos.row}`);
            notify(lang === 'vi' ? `Đã AutoFill xuống ${downRows} hàng!` : `AutoFilled down ${downRows} rows!`);
          } else if (rightCols > 0) {
            updateActiveSheet((sh) => {
              const nextCells = { ...sh.cells };
              const nextStyles = { ...sh.styles };
              for (let r = minR; r <= maxR; r++) {
                const srcVals: string[] = [];
                for (let c = minC; c <= maxC; c++) srcVals.push(sh.cells[`${colIndexToLetter(c)}${r}`] ?? '');
                const srcLen = maxC - minC + 1;
                const templateStyle = sh.styles[`${colIndexToLetter(maxC)}${r}`];
                for (let step = 1; step <= rightCols; step++) {
                  const destC = maxC + step;
                  const destKey = `${colIndexToLetter(destC)}${r}`;
                  const srcRefCol = minC + ((step - 1) % srcLen);
                  const srcRaw = sh.cells[`${colIndexToLetter(srcRefCol)}${r}`] ?? '';
                  nextCells[destKey] = srcRaw.startsWith('=')
                    ? shiftFormulaRefs(srcRaw, destC - srcRefCol, 0)
                    : computeSmartSeriesValue(srcVals, step, 0, destC - minC);
                  if (templateStyle) nextStyles[destKey] = { ...templateStyle };
                }
              }
              return { ...sh, cells: nextCells, styles: nextStyles };
            });
            setFocusCell(`${colIndexToLetter(targetPos.col)}${maxR}`);
            notify(lang === 'vi' ? `Đã AutoFill sang phải ${rightCols} cột!` : `AutoFilled right ${rightCols} cols!`);
          }
        }
      }
      setIsDraggingFillHandle(false);
      setFillDragTarget(null);
    };
    window.addEventListener('mouseup', onUp);
    return () => window.removeEventListener('mouseup', onUp);
  }, [isDraggingFillHandle, fillDragTarget, selectedBounds, lang]);

  // Excel Find & Replace handlers
  const handleExcelFindNext = () => {
    const q = findQuery.trim().toLowerCase();
    if (!q) return;
    const keys: string[] = [];
    for (let r = 1; r <= rowCount; r++) {
      for (let c = 0; c < activeColsCount; c++) {
        keys.push(`${colIndexToLetter(c)}${r}`);
      }
    }
    const startIdx = Math.max(0, keys.indexOf(anchorCell) + 1);
    const ordered = [...keys.slice(startIdx), ...keys.slice(0, startIdx)];
    const found = ordered.find((k) => {
      const raw = String(activeSheet.cells[k] ?? '').toLowerCase();
      const ev = String(evaluatedMap[k] ?? '').toLowerCase();
      return raw.includes(q) || ev.includes(q);
    });
    if (found) {
      selectSingleCell(found);
      notify(lang === 'vi' ? `Tìm thấy tại ô ${found}` : `Found at ${found}`);
    } else {
      notify(lang === 'vi' ? 'Không tìm thấy kết quả phù hợp.' : 'No matching cell found.');
    }
  };

  const handleExcelReplaceAll = () => {
    const q = findQuery.trim();
    if (!q) return;
    let count = 0;
    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    updateActiveSheet((sh) => {
      const nextCells = { ...sh.cells };
      for (const [k, v] of Object.entries(nextCells)) {
        if (!v) continue;
        const replaced = v.replace(regex, replaceText);
        if (replaced !== v) {
          nextCells[k] = replaced;
          count++;
        }
      }
      return { ...sh, cells: nextCells };
    });
    notify(
      lang === 'vi'
        ? `Đã thay thế trong ${count} ô trên sheet "${activeSheet.name}"!`
        : `Replaced across ${count} cells!`
    );
  };

  // Internal Clipboard (Cut / Copy / Paste All / Values / Formats / Transpose)
  const copyOrCutSelection = async (mode: 'copy' | 'cut') => {
    const { minR, maxR, minC, maxC } = selectedBounds;
    const rows: { raw: string; evalVal: string; style?: CellStyle }[][] = [];
    const tsvLines: string[] = [];
    const capturedCells: string[] = [];

    for (let r = minR; r <= maxR; r++) {
      const rowItems: { raw: string; evalVal: string; style?: CellStyle }[] = [];
      const tsvVals: string[] = [];
      for (let c = minC; c <= maxC; c++) {
        const k = `${colIndexToLetter(c)}${r}`;
        capturedCells.push(k);
        const raw = activeSheet.cells[k] ?? '';
        const ev = evaluatedMap[k];
        rowItems.push({
          raw,
          evalVal: ev !== undefined && ev !== null ? String(ev) : '',
          style: activeSheet.styles[k] ? { ...activeSheet.styles[k] } : undefined,
        });
        tsvVals.push(String(raw));
      }
      rows.push(rowItems);
      tsvLines.push(tsvVals.join('\t'));
    }

    setInternalClipboard({ mode, cells: capturedCells, rows, minR, minC });
    try {
      await navigator.clipboard.writeText(tsvLines.join('\n'));
    } catch {
      // ignore clipboard denial
    }
    notify(
      mode === 'cut'
        ? lang === 'vi'
          ? `Đã cắt vùng ${selectionLabel}. Chọn ô đích rồi nhấn Ctrl+V để dán.`
          : `Cut ${selectionLabel}`
        : lang === 'vi'
        ? `Đã sao chép vùng ${selectionLabel}`
        : `Copied ${selectionLabel}`
    );
  };

  const pasteFromInternalClipboard = (pasteMode: 'all' | 'values' | 'formats' | 'transpose') => {
    if (!internalClipboard) {
      notify(lang === 'vi' ? 'Chưa có dữ liệu sao chép trong bộ nhớ tạm.' : 'Clipboard is empty.');
      return;
    }
    const start = parseCellRef(anchorCell);
    if (!start) return;
    const srcRows = internalClipboard.rows;
    const rowLen = srcRows.length;
    const colLen = srcRows[0]?.length || 0;
    const dRow = start.row - internalClipboard.minR;
    const dCol = start.col - internalClipboard.minC;

    updateActiveSheet((sh) => {
      const nextCells = { ...sh.cells };
      const nextStyles = { ...sh.styles };

      if (internalClipboard.mode === 'cut' && pasteMode !== 'formats') {
        for (const ck of internalClipboard.cells) {
          delete nextCells[ck];
          if (pasteMode === 'all') delete nextStyles[ck];
        }
      }

      if (pasteMode === 'transpose') {
        for (let r = 0; r < rowLen; r++) {
          for (let c = 0; c < colLen; c++) {
            const destC = start.col + r;
            const destR = start.row + c;
            if (destC >= COLS_COUNT || destR > 120) continue;
            const k = `${colIndexToLetter(destC)}${destR}`;
            const item = srcRows[r][c];
            if (item.evalVal !== '') nextCells[k] = item.evalVal;
            else delete nextCells[k];
            if (item.style) nextStyles[k] = { ...item.style };
          }
        }
      } else {
        for (let r = 0; r < rowLen; r++) {
          for (let c = 0; c < colLen; c++) {
            const destC = start.col + c;
            const destR = start.row + r;
            if (destC >= COLS_COUNT || destR > 120) continue;
            const k = `${colIndexToLetter(destC)}${destR}`;
            const item = srcRows[r][c];
            if (pasteMode === 'all') {
              const val = item.raw.startsWith('=') ? shiftFormulaRefs(item.raw, dCol, dRow) : item.raw;
              if (val !== '') nextCells[k] = val;
              else delete nextCells[k];
              if (item.style) nextStyles[k] = { ...item.style };
            } else if (pasteMode === 'values') {
              if (item.evalVal !== '') nextCells[k] = item.evalVal;
              else delete nextCells[k];
            } else if (pasteMode === 'formats') {
              if (item.style) nextStyles[k] = { ...item.style };
            }
          }
        }
      }
      return { ...sh, cells: nextCells, styles: nextStyles };
    });

    if (internalClipboard.mode === 'cut') setInternalClipboard(null);
    const labelMap = {
      all: lang === 'vi' ? 'Đã dán dữ liệu & định dạng!' : 'Pasted all!',
      values: lang === 'vi' ? 'Đã dán chỉ giá trị (Paste Values)!' : 'Pasted values only!',
      formats: lang === 'vi' ? 'Đã dán chỉ định dạng (Paste Formats)!' : 'Pasted formats only!',
      transpose: lang === 'vi' ? 'Đã dán chuyển vị Hàng ↔ Cột!' : 'Pasted transposed!',
    };
    notify(labelMap[pasteMode]);
  };

  const clearSelection = (mode: 'contents' | 'formats' | 'all') => {
    updateActiveSheet((s) => {
      const nextCells = { ...s.cells };
      const nextStyles = { ...s.styles };
      const nextNotes = { ...(s.notes || {}) };
      for (const k of selectedRangeCells) {
        if (mode === 'contents' || mode === 'all') delete nextCells[k];
        if (mode === 'formats' || mode === 'all') delete nextStyles[k];
        if (mode === 'all') delete nextNotes[k];
      }
      return { ...s, cells: nextCells, styles: nextStyles, notes: nextNotes };
    });
    notify(
      mode === 'contents'
        ? lang === 'vi' ? `Đã xóa nội dung vùng ${selectionLabel}` : 'Cleared contents'
        : mode === 'formats'
        ? lang === 'vi' ? `Đã xóa định dạng vùng ${selectionLabel}` : 'Cleared formatting'
        : lang === 'vi' ? `Đã xóa toàn bộ nội dung, định dạng & ghi chú vùng ${selectionLabel}` : 'Cleared all'
    );
  };

  // Multi-Level Sort (up to 4 columns)
  const handleMultiSort = (rules: MultiSortRule[], hasHeader: boolean) => {
    if (rules.length === 0) return;
    const startRow = hasHeader ? 2 : 1;
    const dataRows: number[] = [];
    for (let r = startRow; r <= rowCount; r++) {
      const hasAny = Array.from({ length: COLS_COUNT }, (_, ci) => activeSheet.cells[`${colIndexToLetter(ci)}${r}`]).some(Boolean);
      if (hasAny) dataRows.push(r);
    }
    if (dataRows.length < 2) {
      notify(lang === 'vi' ? 'Cần ít nhất 2 dòng dữ liệu để sắp xếp.' : 'Need at least 2 rows to sort.');
      return;
    }

    const extracted = dataRows.map((r) => {
      const rowData: Record<number, { val?: string; style?: CellStyle }> = {};
      for (let ci = 0; ci < COLS_COUNT; ci++) {
        const k = `${colIndexToLetter(ci)}${r}`;
        rowData[ci] = { val: activeSheet.cells[k], style: activeSheet.styles[k] };
      }
      const sortKeys = rules.map((rule) =>
        evaluateCell(`${rule.col}${r}`, activeSheet.cells, new Set(), activeSheet.namedRanges, allSheetsCellsMap, activeSheet.name)
      );
      return { r, sortKeys, rowData };
    });

    extracted.sort((a, b) => {
      for (let i = 0; i < rules.length; i++) {
        const dir = rules[i].dir;
        const av = a.sortKeys[i];
        const bv = b.sortKeys[i];
        const an = typeof av === 'number' ? av : Number(String(av).replace(/,/g, ''));
        const bn = typeof bv === 'number' ? bv : Number(String(bv).replace(/,/g, ''));
        let cmp = 0;
        if (String(av) !== '' && String(bv) !== '' && !Number.isNaN(an) && !Number.isNaN(bn)) {
          cmp = an - bn;
        } else {
          cmp = String(av).localeCompare(String(bv), 'vi');
        }
        if (cmp !== 0) return dir === 'asc' ? cmp : -cmp;
      }
      return 0;
    });

    updateActiveSheet((s) => {
      const nextCells = { ...s.cells };
      const nextStyles = { ...s.styles };
      dataRows.forEach((targetRow, idx) => {
        const source = extracted[idx];
        for (let ci = 0; ci < COLS_COUNT; ci++) {
          const k = `${colIndexToLetter(ci)}${targetRow}`;
          if (source.rowData[ci].val !== undefined) nextCells[k] = source.rowData[ci].val!;
          else delete nextCells[k];
          if (source.rowData[ci].style) nextStyles[k] = source.rowData[ci].style!;
          else delete nextStyles[k];
        }
      });
      return { ...s, cells: nextCells, styles: nextStyles };
    });
    notify(lang === 'vi' ? `Đã sắp xếp theo ${rules.length} tiêu chí cột!` : `Sorted by ${rules.length} levels!`);
  };

  // Name Box jump handler (supports A1, A1:D10, or Named Range)
  const handleNameBoxCommit = (rawInput: string) => {
    const clean = rawInput.trim();
    if (!clean) return;
    const namedTarget = activeSheet.namedRanges?.[clean] ||
      Object.entries(activeSheet.namedRanges || {}).find(([k]) => k.toLowerCase() === clean.toLowerCase())?.[1];
    const target = (namedTarget || clean).toUpperCase();
    if (target.includes(':')) {
      const [s, e] = target.split(':');
      if (parseCellRef(s) && parseCellRef(e)) {
        setAnchorCell(s);
        setFocusCell(e);
        notify(lang === 'vi' ? `Đã chọn vùng ${target}` : `Selected ${target}`);
      }
    } else if (parseCellRef(target)) {
      const p = parseCellRef(target)!;
      if (p.row > rowCount) setRowCount(Math.min(120, p.row + 5));
      selectSingleCell(target);
    }
  };

  // Point-and-click cell reference helper while typing a formula
  const tryAppendFormulaRefOnClick = (clickedKey: string): boolean => {
    const activeTarget = editingCell || (formulaBarFocused ? anchorCell : null);
    if (!activeTarget || activeTarget === clickedKey) return false;
    const curr = activeSheet.cells[activeTarget] ?? '';
    if (!curr.startsWith('=')) return false;
    if (/[=+\-*/(,;:&<>^]\s*$/.test(curr)) {
      setCellRaw(activeTarget, `${curr}${clickedKey}`);
      return true;
    }
    return false;
  };

  // Global keyboard shortcuts (Desktop Office Parity: direct typing, F2, Shift+Arrows, Tab, Ctrl+X/C/V/Shift+V/B/I/U/A/D/R/;)
  const handleGridKeyDown = async (e: React.KeyboardEvent) => {
    if (editingCell) return;
    const mod = e.ctrlKey || e.metaKey;

    if (mod && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      handleUndo();
      return;
    }
    if (mod && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      handleRedo();
      return;
    }
    if (mod && e.key.toLowerCase() === 'a') {
      e.preventDefault();
      setAnchorCell('A1');
      setFocusCell(`${colIndexToLetter(activeColsCount - 1)}${rowCount}`);
      return;
    }
    if (mod && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      updateRangeStyle({ bold: !selectedStyle.bold });
      return;
    }
    if (mod && e.key.toLowerCase() === 'i') {
      e.preventDefault();
      updateRangeStyle({ italic: !selectedStyle.italic });
      return;
    }
    if (mod && e.key.toLowerCase() === 'u') {
      e.preventDefault();
      updateRangeStyle({ underline: !selectedStyle.underline });
      return;
    }
    if (mod && e.key.toLowerCase() === 'd') {
      e.preventDefault();
      handleFill('down');
      return;
    }
    if (mod && e.key.toLowerCase() === 'r') {
      e.preventDefault();
      handleFill('right');
      return;
    }
    if (mod && e.key === ';') {
      e.preventDefault();
      const now = new Date();
      setCellRaw(
        anchorCell,
        e.shiftKey
          ? now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
          : now.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
      );
      return;
    }
    if (mod && e.key.toLowerCase() === 'c') {
      e.preventDefault();
      await copyOrCutSelection('copy');
      return;
    }
    if (mod && e.key.toLowerCase() === 'x') {
      e.preventDefault();
      await copyOrCutSelection('cut');
      return;
    }
    if (mod && e.shiftKey && e.key.toLowerCase() === 'v') {
      e.preventDefault();
      pasteFromInternalClipboard('values');
      return;
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      clearSelection('contents');
      return;
    }
    if (e.key === 'F2') {
      e.preventDefault();
      setEditingCell(anchorCell);
      return;
    }

    const pos = parseCellRef(e.shiftKey ? focusCell : anchorCell);
    if (!pos) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = `${colIndexToLetter(pos.col)}${Math.min(rowCount, pos.row + 1)}`;
      if (e.shiftKey) setFocusCell(next);
      else selectSingleCell(next);
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      const next = `${colIndexToLetter(pos.col)}${Math.max(1, pos.row - 1)}`;
      if (e.shiftKey) setFocusCell(next);
      else selectSingleCell(next);
      return;
    }
    if (e.key === 'ArrowRight' || (e.key === 'Tab' && !e.shiftKey)) {
      e.preventDefault();
      const next = `${colIndexToLetter(Math.min(activeColsCount - 1, pos.col + 1))}${pos.row}`;
      if (e.shiftKey && e.key === 'ArrowRight') setFocusCell(next);
      else selectSingleCell(next);
      return;
    }
    if (e.key === 'ArrowLeft' || (e.key === 'Tab' && e.shiftKey)) {
      e.preventDefault();
      const next = `${colIndexToLetter(Math.max(0, pos.col - 1))}${pos.row}`;
      if (e.shiftKey && e.key === 'ArrowLeft') setFocusCell(next);
      else selectSingleCell(next);
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      setEditingCell(anchorCell);
      return;
    }

    // Direct typing into selected cell (just like desktop spreadsheets!)
    if (!mod && !e.altKey && e.key.length === 1) {
      e.preventDefault();
      setCellRaw(anchorCell, e.key);
      setEditingCell(anchorCell);
    }
  };

  // Multi-cell TSV paste support (prefers internal clipboard when formulas/styles exist, else pastes TSV from OS!)
  const handleGridPaste = (e: React.ClipboardEvent) => {
    if (editingCell) return;
    const text = e.clipboardData.getData('text/plain');
    if (internalClipboard && (!text || text === internalClipboard.rows.map((r) => r.map((c) => c.raw).join('\t')).join('\n'))) {
      e.preventDefault();
      pasteFromInternalClipboard('all');
      return;
    }
    if (!text) return;
    const start = parseCellRef(anchorCell);
    if (!start) return;
    e.preventDefault();
    const rows = text.replace(/\r/g, '').split('\n').filter((line, idx, arr) => idx < arr.length - 1 || line !== '');
    updateActiveSheet((s) => {
      const nextCells = { ...s.cells };
      rows.forEach((line, rOff) => {
        line.split('\t').forEach((val, cOff) => {
          if (start.col + cOff < COLS_COUNT && start.row + rOff <= 120) {
            const k = `${colIndexToLetter(start.col + cOff)}${start.row + rOff}`;
            nextCells[k] = val;
          }
        });
      });
      return { ...s, cells: nextCells };
    });
  };

  // Smart Fill Down / Fill Right with Excel relative formula reference shifting
  const handleFill = (direction: 'down' | 'right') => {
    if (recordingMacro) {
      setMacroSteps((prev) => [...prev, { kind: 'fill', dir: direction }]);
    }
    const s = parseCellRef(anchorCell);
    const e = parseCellRef(focusCell);
    if (!s || !e) return;
    const minC = Math.min(s.col, e.col);
    const maxC = Math.max(s.col, e.col);
    const minR = Math.min(s.row, e.row);
    const maxR = Math.max(s.row, e.row);

    updateActiveSheet((sh) => {
      const nextCells = { ...sh.cells };
      const nextStyles = { ...sh.styles };
      if (direction === 'down') {
        for (let c = minC; c <= maxC; c++) {
          const srcKey = `${colIndexToLetter(c)}${minR}`;
          const srcVal = sh.cells[srcKey] ?? '';
          const srcStyle = sh.styles[srcKey];
          const srcNum = srcVal !== '' && !srcVal.startsWith('=') && !Number.isNaN(Number(srcVal)) ? Number(srcVal) : null;
          for (let r = minR + 1; r <= maxR; r++) {
            const dstKey = `${colIndexToLetter(c)}${r}`;
            if (srcVal.startsWith('=')) {
              nextCells[dstKey] = shiftFormulaRefs(srcVal, 0, r - minR);
            } else if (srcNum !== null) {
              nextCells[dstKey] = String(srcNum + (r - minR));
            } else {
              nextCells[dstKey] = srcVal;
            }
            if (srcStyle) nextStyles[dstKey] = { ...srcStyle };
          }
        }
      } else {
        for (let r = minR; r <= maxR; r++) {
          const srcKey = `${colIndexToLetter(minC)}${r}`;
          const srcVal = sh.cells[srcKey] ?? '';
          const srcStyle = sh.styles[srcKey];
          for (let c = minC + 1; c <= maxC; c++) {
            const dstKey = `${colIndexToLetter(c)}${r}`;
            nextCells[dstKey] = srcVal.startsWith('=') ? shiftFormulaRefs(srcVal, c - minC, 0) : srcVal;
            if (srcStyle) nextStyles[dstKey] = { ...srcStyle };
          }
        }
      }
      return { ...sh, cells: nextCells, styles: nextStyles };
    });
  };

  // Insert / Delete Row or Column at active cell
  const mutateRowStructure = (mode: 'insert' | 'delete') => {
    const pos = parseCellRef(anchorCell);
    if (!pos) return;
    const targetRow = pos.row;
    updateActiveSheet((s) => {
      const nextCells: Record<string, string> = {};
      const nextStyles: Record<string, CellStyle> = {};
      for (const [k, val] of Object.entries(s.cells)) {
        const p = parseCellRef(k);
        if (!p) continue;
        if (mode === 'insert') {
          const nr = p.row >= targetRow ? p.row + 1 : p.row;
          nextCells[`${colIndexToLetter(p.col)}${nr}`] = val;
        } else {
          if (p.row === targetRow) continue;
          const nr = p.row > targetRow ? p.row - 1 : p.row;
          nextCells[`${colIndexToLetter(p.col)}${nr}`] = val;
        }
      }
      for (const [k, st] of Object.entries(s.styles)) {
        const p = parseCellRef(k);
        if (!p) continue;
        if (mode === 'insert') {
          const nr = p.row >= targetRow ? p.row + 1 : p.row;
          nextStyles[`${colIndexToLetter(p.col)}${nr}`] = st;
        } else {
          if (p.row === targetRow) continue;
          const nr = p.row > targetRow ? p.row - 1 : p.row;
          nextStyles[`${colIndexToLetter(p.col)}${nr}`] = st;
        }
      }
      return { ...s, cells: nextCells, styles: nextStyles };
    });
    if (mode === 'insert') setRowCount((r) => Math.min(80, r + 1));
  };

  const mutateColStructure = (mode: 'insert' | 'delete') => {
    const pos = parseCellRef(anchorCell);
    if (!pos) return;
    const targetCol = pos.col;
    updateActiveSheet((s) => {
      const nextCells: Record<string, string> = {};
      const nextStyles: Record<string, CellStyle> = {};
      for (const [k, val] of Object.entries(s.cells)) {
        const p = parseCellRef(k);
        if (!p) continue;
        if (mode === 'insert') {
          const nc = p.col >= targetCol ? p.col + 1 : p.col;
          if (nc < COLS_COUNT) nextCells[`${colIndexToLetter(nc)}${p.row}`] = val;
        } else {
          if (p.col === targetCol) continue;
          const nc = p.col > targetCol ? p.col - 1 : p.col;
          nextCells[`${colIndexToLetter(nc)}${p.row}`] = val;
        }
      }
      for (const [k, st] of Object.entries(s.styles)) {
        const p = parseCellRef(k);
        if (!p) continue;
        if (mode === 'insert') {
          const nc = p.col >= targetCol ? p.col + 1 : p.col;
          if (nc < COLS_COUNT) nextStyles[`${colIndexToLetter(nc)}${p.row}`] = st;
        } else {
          if (p.col === targetCol) continue;
          const nc = p.col > targetCol ? p.col - 1 : p.col;
          nextStyles[`${colIndexToLetter(nc)}${p.row}`] = st;
        }
      }
      return { ...s, cells: nextCells, styles: nextStyles };
    });
  };

  const handleQuickAggregate = (fnName: 'SUM' | 'AVERAGE' | 'COUNT' | 'MAX' | 'MIN') => {
    const match = anchorCell.match(/^([A-Z]+)(\d+)$/);
    if (!match) return;
    const col = match[1];
    const row = parseInt(match[2], 10);
    if (row <= 2) return;
    setCellRaw(anchorCell, `=${fnName}(${col}2:${col}${row - 1})`);
  };

  const handleAutoSum = () => handleQuickAggregate('SUM');

  const handleSortColumn = (dir: 'asc' | 'desc', colOverride?: string) => {
    if (recordingMacro) {
      setMacroSteps((prev) => [...prev, { kind: 'sort', dir }]);
    }
    const match = anchorCell.match(/^([A-Z]+)(\d+)$/);
    const colLetter = colOverride || match?.[1];
    if (!colLetter) return;
    const dataRows: number[] = [];
    for (let r = 2; r <= rowCount; r++) {
      const hasAny = Array.from({ length: COLS_COUNT }, (_, ci) => activeSheet.cells[`${colIndexToLetter(ci)}${r}`]).some(Boolean);
      if (hasAny) dataRows.push(r);
    }
    if (dataRows.length < 2) return;

    const extracted = dataRows.map((r) => {
      const rowData: Record<number, { val?: string; style?: CellStyle }> = {};
      for (let ci = 0; ci < COLS_COUNT; ci++) {
        const k = `${colIndexToLetter(ci)}${r}`;
        rowData[ci] = { val: activeSheet.cells[k], style: activeSheet.styles[k] };
      }
      const sortVal = evaluateCell(`${colLetter}${r}`, activeSheet.cells, new Set(), activeSheet.namedRanges, allSheetsCellsMap, activeSheet.name);
      return { r, sortVal, rowData };
    });

    extracted.sort((a, b) => {
      const an = typeof a.sortVal === 'number' ? a.sortVal : Number(a.sortVal);
      const bn = typeof b.sortVal === 'number' ? b.sortVal : Number(b.sortVal);
      if (!Number.isNaN(an) && !Number.isNaN(bn)) {
        return dir === 'asc' ? an - bn : bn - an;
      }
      return dir === 'asc'
        ? String(a.sortVal).localeCompare(String(b.sortVal), 'vi')
        : String(b.sortVal).localeCompare(String(a.sortVal), 'vi');
    });

    updateActiveSheet((s) => {
      const nextCells = { ...s.cells };
      const nextStyles = { ...s.styles };
      dataRows.forEach((targetRow, idx) => {
        const source = extracted[idx];
        for (let ci = 0; ci < COLS_COUNT; ci++) {
          const k = `${colIndexToLetter(ci)}${targetRow}`;
          if (source.rowData[ci].val !== undefined) nextCells[k] = source.rowData[ci].val!;
          else delete nextCells[k];
          if (source.rowData[ci].style) nextStyles[k] = source.rowData[ci].style!;
          else delete nextStyles[k];
        }
      });
      return { ...s, cells: nextCells, styles: nextStyles };
    });
  };

  const addSheet = () => {
    const id = `sheet_${Date.now()}`;
    const newSheet: ExcelSheet = {
      id,
      name: `${lang === 'vi' ? 'Trang tính' : 'Sheet'} ${payload.sheets.length + 1}`,
      cells: {},
      styles: {},
    };
    commitChange({
      ...payload,
      sheets: [...payload.sheets, newSheet],
      activeSheetId: id,
    });
  };

  const duplicateSheet = (id: string) => {
    const src = payload.sheets.find((s) => s.id === id);
    if (!src) return;
    const newId = `sheet_dup_${Date.now()}`;
    const copy: ExcelSheet = {
      ...JSON.parse(JSON.stringify(src)),
      id: newId,
      name: `${src.name} (Bản sao)`.slice(0, 28),
    };
    const idx = payload.sheets.findIndex((s) => s.id === id);
    const nextSheets = [...payload.sheets];
    nextSheets.splice(idx + 1, 0, copy);
    commitChange({ ...payload, sheets: nextSheets, activeSheetId: newId });
    notify(lang === 'vi' ? `Đã nhân bản "${src.name}"!` : `Duplicated "${src.name}"!`);
  };

  const moveSheet = (id: string, delta: -1 | 1) => {
    const idx = payload.sheets.findIndex((s) => s.id === id);
    const target = idx + delta;
    if (idx < 0 || target < 0 || target >= payload.sheets.length) return;
    const nextSheets = [...payload.sheets];
    const [item] = nextSheets.splice(idx, 1);
    nextSheets.splice(target, 0, item);
    commitChange({ ...payload, sheets: nextSheets });
  };

  const setSheetTabColor = (id: string, color: string) => {
    commitChange({
      ...payload,
      sheets: payload.sheets.map((s) => (s.id === id ? { ...s, tabColor: color || undefined } : s)),
    });
  };

  const reorderSheet = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    const fromIdx = payload.sheets.findIndex((s) => s.id === fromId);
    const toIdx = payload.sheets.findIndex((s) => s.id === toId);
    if (fromIdx < 0 || toIdx < 0) return;
    const nextSheets = [...payload.sheets];
    const [moved] = nextSheets.splice(fromIdx, 1);
    nextSheets.splice(toIdx, 0, moved);
    commitChange({ ...payload, sheets: nextSheets });
  };

  const hideSheet = (id: string) => {
    const visibleSheets = payload.sheets.filter((s) => !s.hidden);
    if (visibleSheets.length <= 1) {
      notify(lang === 'vi' ? 'Không thể ẩn trang tính hiển thị cuối cùng!' : 'Cannot hide the last visible sheet!');
      return;
    }
    const nextSheets = payload.sheets.map((s) => (s.id === id ? { ...s, hidden: true } : s));
    const nextActive = payload.activeSheetId === id
      ? (nextSheets.find((s) => !s.hidden)?.id || nextSheets[0].id)
      : payload.activeSheetId;
    commitChange({ ...payload, sheets: nextSheets, activeSheetId: nextActive });
    const targetName = payload.sheets.find((s) => s.id === id)?.name || '';
    notify(lang === 'vi' ? `Đã ẩn trang "${targetName}". Bấm "Hiện" dưới đáy để mở lại.` : `Hidden "${targetName}".`);
  };

  const unhideSheet = (id: string) => {
    const nextSheets = payload.sheets.map((s) => (s.id === id ? { ...s, hidden: false } : s));
    commitChange({ ...payload, sheets: nextSheets, activeSheetId: id });
    setShowHiddenSheetsMenu(false);
  };

  const copyStatValue = async (statKey: string, label: string, num: number) => {
    const formatted = String(Number.isInteger(num) ? num : Number(num.toFixed(4)));
    try {
      await navigator.clipboard.writeText(formatted);
    } catch {
      // ignore clipboard restrictions
    }
    setCopiedStatKey(statKey);
    window.setTimeout(() => setCopiedStatKey((cur) => (cur === statKey ? null : cur)), 1400);
    notify(lang === 'vi' ? `Đã sao chép ${label}: ${num.toLocaleString('vi-VN', { maximumFractionDigits: 4 })}` : `Copied ${label}: ${formatted}`);
  };

  const deleteSheet = (id: string) => {
    if (payload.sheets.length <= 1) return;
    const filtered = payload.sheets.filter((s) => s.id !== id);
    commitChange({
      ...payload,
      sheets: filtered,
      activeSheetId: filtered.find((s) => !s.hidden)?.id || filtered[0].id,
    });
  };

  const exportCsv = () => {
    const lines: string[] = [];
    for (let r = 1; r <= rowCount; r++) {
      const rowVals: string[] = [];
      let nonEmpty = false;
      for (let c = 0; c < COLS_COUNT; c++) {
        const k = `${colIndexToLetter(c)}${r}`;
        const val = evaluatedMap[k] ?? '';
        if (val !== '') nonEmpty = true;
        rowVals.push(`"${String(val).replace(/"/g, '""')}"`);
      }
      if (nonEmpty) lines.push(rowVals.join(','));
    }
    const blob = new Blob(['\ufeff', lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    downloadBlob(blob, `${sanitizeFilename(title, 'VinaOffice_Sheet')}.csv`);
    notify(lang === 'vi' ? 'Đã xuất tệp .CSV thành công!' : 'Exported .CSV!');
  };

  const exportXlsx = () => {
    exportExcelToXlsx(title || 'VinaOffice_Excel', payload);
    notify(lang === 'vi' ? 'Đã xuất tệp Bảng tính (.xlsx) chuẩn gốc kèm công thức!' : 'Exported native .xlsx workbook!');
  };

  const handleExportChartPng = async () => {
    if (!chartContainerRef.current) return;
    try {
      const canvas = await html2canvas(chartContainerRef.current, { scale: 2, backgroundColor: '#ffffff' });
      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `${sanitizeFilename(chartCfg.title || title, 'VinaSheet_Chart')}.png`;
      a.click();
      notify(lang === 'vi' ? 'Đã tải xuống ảnh biểu đồ (.PNG) sắc nét!' : 'Exported chart PNG!');
    } catch {
      notify(lang === 'vi' ? 'Không thể xuất ảnh biểu đồ.' : 'Chart export failed.');
    }
  };

  const buildSheetPrintHtml = () => {
    let minR = 1;
    let maxR = rowCount;
    let minC = 0;
    let maxC = activeColsCount - 1;
    if (activeSheet.printArea) {
      const parts = activeSheet.printArea.split(':');
      const s = parseCellRef(parts[0]?.trim() || '');
      const e = parseCellRef(parts[1]?.trim() || parts[0]?.trim() || '');
      if (s && e) {
        minR = Math.min(s.row, e.row);
        maxR = Math.max(s.row, e.row);
        minC = Math.min(s.col, e.col);
        maxC = Math.max(s.col, e.col);
      }
    }
    let headerRow = '';
    let tableRows = '';
    for (let r = minR; r <= maxR; r++) {
      let tds = '';
      let nonEmpty = false;
      for (let c = minC; c <= maxC; c++) {
        const k = `${colIndexToLetter(c)}${r}`;
        const val = evaluatedMap[k] ?? '';
        if (val !== '') nonEmpty = true;
        const st = activeSheet.styles[k] || {};
        const formatted = formatCellValue(val, st.format, st.decimals);
        const borderCss = showGridlines ? '1px solid #cbd5e1' : 'none';
        tds += `<td style="border:${borderCss};padding:5px 7px;font-size:11px;font-weight:${st.bold ? 700 : 400};text-align:${st.align || (typeof val === 'number' ? 'right' : 'left')};background:${st.bg || '#fff'};color:${st.color || '#0f172a'};">${String(formatted).replace(/</g, '&lt;')}</td>`;
      }
      if (nonEmpty) {
        if (r === minR && activeSheet.repeatRow1OnPrint !== false) headerRow = `<thead><tr>${tds}</tr></thead>`;
        else tableRows += `<tr>${tds}</tr>`;
      }
    }
    const hdr = activeSheet.printHeader
      ? `<div style="font-size:11px;color:#64748b;margin-bottom:4px;text-align:right;">${activeSheet.printHeader.replace(/</g, '&lt;')}</div>`
      : '';
    const ftr = activeSheet.printFooter
      ? `<div style="font-size:10px;color:#64748b;margin-top:10px;border-top:1px solid #e2e8f0;padding-top:4px;">${activeSheet.printFooter.replace(/</g, '&lt;')}</div>`
      : '';
    return `${hdr}<h2 style="font-size:16px;font-weight:700;margin-bottom:10px;">${title.replace(/</g, '&lt;')} — ${activeSheet.name.replace(/</g, '&lt;')}</h2><table style="width:100%;border-collapse:collapse;">${headerRow}<tbody>${tableRows}</tbody></table>${ftr}`;
  };

  const applyVnTemplate = (templateId: string) => {
    const tplSheet = buildVnExcelTemplate(templateId);
    commitChange({
      ...payload,
      sheets: [...payload.sheets, tplSheet],
      activeSheetId: tplSheet.id,
    });
    notify(
      lang === 'vi'
        ? `Đã tạo Sheet mẫu "${tplSheet.name}" kèm công thức động!`
        : `Created template sheet "${tplSheet.name}"!`
    );
  };

  const playExcelMacro = () => {
    if (macroSteps.length === 0) {
      notify(lang === 'vi' ? 'Chưa có Macro nào được ghi.' : 'No macro recorded yet.');
      return;
    }
    for (const step of macroSteps) {
      if (step.kind === 'style') updateRangeStyle(step.patch);
      else if (step.kind === 'sort') handleSortColumn(step.dir);
      else if (step.kind === 'fill') handleFill(step.dir);
    }
    notify(
      lang === 'vi'
        ? `Đã phát Macro (${macroSteps.length} thao tác) lên vùng ${selectionLabel}!`
        : `Replayed Macro (${macroSteps.length} steps) on ${selectionLabel}!`
    );
  };

  const handleExportPdf = async () => {
    if (!tableRef.current) return;
    try {
      await exportElementToPdf(tableRef.current, `${title}_${activeSheet.name}`, 'landscape');
      notify(lang === 'vi' ? 'Đã xuất bảng tính sang PDF!' : 'Exported PDF!');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi xuất PDF');
    }
  };

  const handleExportFitPdf = async (opts: {
    orientation: 'landscape' | 'portrait';
    fitMode: 'fit_cols' | 'fit_sheet';
    showGridlines: boolean;
    paperSize: 'a4' | 'a3';
  }) => {
    if (!tableRef.current) return;
    try {
      const canvas = await html2canvas(tableRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        onclone: (_doc, clonedEl) => {
          if (!opts.showGridlines) {
            clonedEl.querySelectorAll('td, th').forEach((cell) => {
              (cell as HTMLElement).style.borderColor = 'transparent';
            });
          }
        },
      });
      const imgData = canvas.toDataURL('image/jpeg', 0.94);
      const pdf = new jsPDF({
        orientation: opts.orientation,
        unit: 'mm',
        format: opts.paperSize,
      });
      const margin = 8;
      const pageW = pdf.internal.pageSize.getWidth() - margin * 2;
      const pageH = pdf.internal.pageSize.getHeight() - margin * 2;

      if (opts.fitMode === 'fit_sheet') {
        const scale = Math.min(pageW / canvas.width, pageH / canvas.height);
        const w = canvas.width * scale;
        const h = canvas.height * scale;
        pdf.addImage(imgData, 'JPEG', margin, margin, w, h, undefined, 'FAST');
      } else {
        const imgW = pageW;
        const imgH = (canvas.height * imgW) / canvas.width;
        let heightLeft = imgH;
        let position = margin;
        pdf.addImage(imgData, 'JPEG', margin, position, imgW, imgH, undefined, 'FAST');
        heightLeft -= pageH;
        while (heightLeft > 2) {
          position = heightLeft - imgH + margin;
          pdf.addPage();
          pdf.addImage(imgData, 'JPEG', margin, position, imgW, imgH, undefined, 'FAST');
          heightLeft -= pageH;
        }
      }
      pdf.save(`${(title || 'VinaOffice_Excel').replace(/[^\w\-\u00C0-\u1EF9]+/g, '_')}_${activeSheet.name}.pdf`);
      notify(lang === 'vi' ? 'Đã xuất PDF vừa khít trang chuẩn in!' : 'Exported Fit-to-Page PDF!');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi xuất PDF vừa trang');
    }
  };

  const importWorkbookFile = async (file: File) => {
    try {
      if (file.name.toLowerCase().endsWith('.xlsx') || file.name.toLowerCase().endsWith('.xls')) {
        const importedSheets = await importXlsxFile(file);
        if (importedSheets.length > 0) {
          commitChange({
            ...payload,
            sheets: [...payload.sheets, ...importedSheets],
            activeSheetId: importedSheets[0].id,
          });
          notify(
            lang === 'vi'
              ? `Đã nhập ${importedSheets.length} sheet từ "${file.name}"!`
              : `Imported ${importedSheets.length} sheet(s) from "${file.name}"!`
          );
        }
      } else {
        const text = await file.text();
        const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
        const nextCells: Record<string, string> = {};
        const nextStyles: Record<string, CellStyle> = {};
        lines.slice(0, 60).forEach((line, rIdx) => {
          const parts = line.split(',').map((p) => p.replace(/^"|"$/g, '').trim());
          parts.slice(0, COLS_COUNT).forEach((val, cIdx) => {
            const key = `${colIndexToLetter(cIdx)}${rIdx + 1}`;
            nextCells[key] = val;
            if (rIdx === 0) nextStyles[key] = { bold: true, bg: '#f1f5f9' };
          });
        });
        if (lines.length > rowCount) setRowCount(Math.min(70, lines.length + 5));
        updateActiveSheet((s) => ({ ...s, cells: nextCells, styles: nextStyles }));
        notify(lang === 'vi' ? `Đã nhập CSV "${file.name}"!` : `Imported "${file.name}"!`);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi nhập tệp Excel');
    }
  };

  const handleImportWorkbook = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await importWorkbookFile(file);
    e.target.value = '';
  };

  const handleInsertOcrSheet = (sheetTitle: string, rows: string[][], summary: string) => {
    const newCells: Record<string, string> = {};
    const newStyles: Record<string, CellStyle> = {};
    rows.forEach((row, rIdx) => {
      row.slice(0, COLS_COUNT).forEach((val, cIdx) => {
        const key = `${colIndexToLetter(cIdx)}${rIdx + 1}`;
        newCells[key] = String(val ?? '');
        if (rIdx === 0) {
          newStyles[key] = { bold: true, bg: '#ecfdf5', align: cIdx === 0 ? 'left' : 'right' };
        } else if (rIdx === rows.length - 1) {
          newStyles[key] = { bold: true, bg: '#f1f5f9', border: 'bottom', align: cIdx === 0 ? 'left' : 'right' };
        } else if (!Number.isNaN(Number(val)) && val !== '') {
          newStyles[key] = { align: 'right', format: Math.abs(Number(val)) >= 1000 ? 'vnd' : 'number' };
        }
      });
    });
    const id = `ocr_${Date.now()}`;
    const nextSheet: ExcelSheet = {
      id,
      name: sheetTitle.slice(0, 24),
      cells: newCells,
      styles: newStyles,
      freezeRow1: true,
    };
    commitChange({ ...payload, sheets: [...payload.sheets, nextSheet], activeSheetId: id });
    notify(summary || (lang === 'vi' ? 'Đã bóc tách hóa đơn sang Sheet mới!' : 'Extracted receipt to new sheet!'));
  };

  const chartCfg = payload.chartConfig || {
    type: 'bar' as const,
    labelCol: 'A',
    valueCol: 'F',
    startRow: 2,
    endRow: 6,
    title: lang === 'vi' ? 'Biểu đồ trực quan' : 'Live Chart',
  };

  const applySelectionToChart = () => {
    const s = parseCellRef(anchorCell);
    const e = parseCellRef(focusCell);
    if (!s || !e) return;
    const labelCol = colIndexToLetter(Math.min(s.col, e.col));
    const valueCol = colIndexToLetter(Math.max(s.col, e.col));
    const startRow = Math.min(s.row, e.row);
    const endRow = Math.max(s.row, e.row);
    commitChange({
      ...payload,
      chartConfig: { ...chartCfg, labelCol, valueCol, startRow, endRow },
    });
    setShowChartPanel(true);
  };

  const chartData = useMemo(() => {
    const rows: { name: string; xIndex: number; value: number; secondary?: number; trend?: number }[] = [];
    for (let r = chartCfg.startRow; r <= chartCfg.endRow; r++) {
      const label = String(
        evaluateCell(`${chartCfg.labelCol}${r}`, activeSheet.cells, new Set(), activeSheet.namedRanges, allSheetsCellsMap, activeSheet.name) || `Hàng ${r}`
      );
      const rawVal = evaluateCell(`${chartCfg.valueCol}${r}`, activeSheet.cells, new Set(), activeSheet.namedRanges, allSheetsCellsMap, activeSheet.name);
      const num = typeof rawVal === 'number' ? rawVal : Number(String(rawVal).replace(/,/g, ''));
      if (!Number.isNaN(num)) {
        let secondary: number | undefined;
        if (chartCfg.secondaryCol) {
          const rawSec = evaluateCell(
            `${chartCfg.secondaryCol}${r}`,
            activeSheet.cells,
            new Set(),
            activeSheet.namedRanges,
            allSheetsCellsMap,
            activeSheet.name
          );
          const secNum = typeof rawSec === 'number' ? rawSec : Number(String(rawSec).replace(/,/g, ''));
          if (!Number.isNaN(secNum)) secondary = secNum;
        }
        rows.push({ name: label.slice(0, 22), xIndex: rows.length + 1, value: num, secondary });
      }
    }
    // B5. Linear Regression Trendline
    if (chartCfg.showTrendline && rows.length >= 2) {
      const n = rows.length;
      const sumX = (n * (n - 1)) / 2;
      const sumY = rows.reduce((s, r) => s + r.value, 0);
      const sumXY = rows.reduce((s, r, i) => s + i * r.value, 0);
      const sumXX = rows.reduce((s, _, i) => s + i * i, 0);
      const denom = n * sumXX - sumX * sumX || 1;
      const slope = (n * sumXY - sumX * sumY) / denom;
      const intercept = (sumY - slope * sumX) / n;
      rows.forEach((row, i) => {
        row.trend = Number((intercept + slope * i).toFixed(2));
      });
    }
    return rows;
  }, [activeSheet.cells, activeSheet.namedRanges, activeSheet.name, allSheetsCellsMap, chartCfg]);

  // Helper: Unique values in a column (for B3 AutoFilter & B4 Slicers)
  const getUniqueColValues = (colLetter: string) => {
    const counts = new Map<string, number>();
    for (let r = 2; r <= rowCount; r++) {
      const hasAnyInRow = Array.from({ length: COLS_COUNT }, (_, ci) => activeSheet.cells[`${colIndexToLetter(ci)}${r}`]).some(Boolean);
      if (!hasAnyInRow) continue;
      const val = String(evaluatedMap[`${colLetter}${r}`] ?? '').trim();
      counts.set(val, (counts.get(val) || 0) + 1);
    }
    return counts;
  };

  const activeColFilterCount = Object.keys(activeSheet.columnFilters || {}).length;

  // Visible rows after quick Filter, B3 Per-Column AutoFilters, B4 Slicers & collapsed Row Groups
  const visibleRows = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    const collapsedGroups = (activeSheet.rowGroups || []).filter((g) => g.collapsed);
    const colFilters = activeSheet.columnFilters || {};
    const filterEntries = Object.entries(colFilters);

    const list: number[] = [];
    for (let r = 1; r <= rowCount; r++) {
      if (collapsedGroups.some((g) => r >= g.startRow && r <= g.endRow)) {
        continue;
      }
      if (r === 1) {
        list.push(r);
        continue;
      }

      // Check B3/B4 Per-Column AutoFilter rules
      if (filterEntries.length > 0) {
        const hasAnyData = Array.from({ length: COLS_COUNT }, (_, ci) => activeSheet.cells[`${colIndexToLetter(ci)}${r}`]).some(Boolean);
        if (hasAnyData) {
          let pass = true;
          for (const [colLetter, f] of filterEntries) {
            const rawVal = evaluatedMap[`${colLetter}${r}`];
            const strVal = String(rawVal ?? '').trim();
            if (f.excludedValues && f.excludedValues.includes(strVal)) {
              pass = false;
              break;
            }
            if (f.numOp && f.numOp !== 'none' && f.numVal1?.trim() !== '') {
              const num = typeof rawVal === 'number' ? rawVal : Number(strVal);
              const n1 = Number(f.numVal1);
              const n2 = Number(f.numVal2 || '0');
              if (Number.isNaN(num)) {
                pass = false;
                break;
              }
              if (f.numOp === 'gt' && !(num > n1)) pass = false;
              else if (f.numOp === 'gte' && !(num >= n1)) pass = false;
              else if (f.numOp === 'lt' && !(num < n1)) pass = false;
              else if (f.numOp === 'lte' && !(num <= n1)) pass = false;
              else if (f.numOp === 'between' && !(num >= Math.min(n1, n2) && num <= Math.max(n1, n2))) pass = false;
              if (!pass) break;
            }
          }
          if (!pass) continue;
        }
      }

      if (hiddenRowsSet.has(r)) continue;
      if (!q) {
        list.push(r);
        continue;
      }
      const matches = Array.from({ length: activeColsCount }, (_, ci) => {
        const k = `${colIndexToLetter(ci)}${r}`;
        return String(evaluatedMap[k] ?? '').toLowerCase();
      }).some((v) => v.includes(q));
      if (matches) list.push(r);
    }
    return list;
  }, [rowCount, filterQuery, evaluatedMap, activeSheet.rowGroups, activeSheet.columnFilters, activeSheet.cells, hiddenRowsSet, activeColsCount]);

  // Viewport Row Virtualization for large spreadsheets (>80 rows)
  const [gridScrollTop, setGridScrollTop] = useState(0);
  const [gridViewportH, setGridViewportH] = useState(640);
  const gridContainerRef = useRef<HTMLDivElement | null>(null);

  const virtualRowWindow = useMemo(() => {
    const VIRTUAL_THRESHOLD = 80;
    const OVERSCAN = 14;
    if (visibleRows.length <= VIRTUAL_THRESHOLD) {
      return { rows: visibleRows, topSpacerPx: 0, bottomSpacerPx: 0, isVirtualized: false };
    }
    const frozenRows: number[] = [];
    const scrollableRows: number[] = [];
    for (const r of visibleRows) {
      if (r <= freezeRowsCount) frozenRows.push(r);
      else scrollableRows.push(r);
    }
    const avgH = DEFAULT_ROW_HEIGHT;
    const approxStart = Math.max(0, Math.floor(gridScrollTop / avgH) - OVERSCAN);
    const visibleCount = Math.ceil(gridViewportH / avgH) + OVERSCAN * 2;
    const approxEnd = Math.min(scrollableRows.length, approxStart + visibleCount);

    let topSpacerPx = 0;
    for (let i = 0; i < approxStart; i++) {
      topSpacerPx += getRowHeight(scrollableRows[i]);
    }
    let bottomSpacerPx = 0;
    for (let i = approxEnd; i < scrollableRows.length; i++) {
      bottomSpacerPx += getRowHeight(scrollableRows[i]);
    }
    const sliced = scrollableRows.slice(approxStart, approxEnd);
    return {
      rows: [...frozenRows, ...sliced],
      topSpacerPx,
      bottomSpacerPx,
      isVirtualized: true,
    };
  }, [visibleRows, freezeRowsCount, gridScrollTop, gridViewportH, activeSheet.rowHeights]);

  const toggleSlicerOption = (colLetter: string, val: string) => {
    const allVals = Array.from(getUniqueColValues(colLetter).keys());
    updateActiveSheet((s) => {
      const nextFilters = { ...(s.columnFilters || {}) };
      const curr = nextFilters[colLetter];
      const currExcluded = new Set(curr?.excludedValues || []);
      // If nothing excluded yet, clicking a slicer button selects ONLY that value
      if (currExcluded.size === 0) {
        const excluded = allVals.filter((v) => v !== val);
        if (excluded.length > 0) nextFilters[colLetter] = { ...(curr || {}), excludedValues: excluded };
      } else {
        // Toggle this value in/out of selection
        if (currExcluded.has(val)) {
          currExcluded.delete(val);
        } else {
          // If it's the only selected value left, clicking it clears filter
          const remainingSelected = allVals.filter((v) => !currExcluded.has(v));
          if (remainingSelected.length <= 1) {
            delete nextFilters[colLetter];
            return { ...s, columnFilters: nextFilters };
          }
          currExcluded.add(val);
        }
        if (currExcluded.size === 0 && (!curr?.numOp || curr.numOp === 'none')) {
          delete nextFilters[colLetter];
        } else {
          nextFilters[colLetter] = { ...(curr || {}), excludedValues: Array.from(currExcluded) };
        }
      }
      return { ...s, columnFilters: nextFilters };
    });
  };

  const renderSparklineSvg = (cfg: ExcelSparklineConfig) => {
    const parts = cfg.range.split(':');
    const keys = parts.length === 2 ? expandRange(parts[0].trim(), parts[1].trim()) : [cfg.range.trim()];
    const nums = keys
      .map((k) => {
        const v = evaluatedMap[k];
        return typeof v === 'number' ? v : Number(v);
      })
      .filter((n) => Number.isFinite(n));
    if (nums.length === 0) return null;

    const w = 104;
    const h = 24;
    const min = Math.min(...nums);
    const max = Math.max(...nums);
    const span = max - min || 1;

    if (cfg.type === 'bar' || cfg.type === 'winloss') {
      const barW = Math.max(3, Math.floor((w - 4) / nums.length) - 2);
      return (
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-6 overflow-visible">
          {nums.map((n, i) => {
            const x = 2 + i * ((w - 4) / nums.length);
            if (cfg.type === 'winloss') {
              const positive = n >= 0;
              return (
                <rect
                  key={i}
                  x={x}
                  y={positive ? 3 : h / 2 + 1}
                  width={barW}
                  height={h / 2 - 4}
                  rx={1}
                  fill={positive ? '#059669' : '#dc2626'}
                />
              );
            }
            const bh = Math.max(3, ((n - Math.min(0, min)) / (Math.max(max, 0) - Math.min(0, min) || 1)) * (h - 4));
            return (
              <rect
                key={i}
                x={x}
                y={h - bh - 2}
                width={barW}
                height={bh}
                rx={1}
                fill={cfg.color || '#059669'}
              />
            );
          })}
        </svg>
      );
    }

    const pts = nums
      .map((n, i) => {
        const x = nums.length === 1 ? w / 2 : 3 + (i / (nums.length - 1)) * (w - 6);
        const y = h - 3 - ((n - min) / span) * (h - 6);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
    const lastPt = pts.split(' ').pop()?.split(',') || ['0', '0'];
    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-6 overflow-visible">
        <polyline fill="none" stroke={cfg.color || '#1d4ed8'} strokeWidth={1.8} points={pts} />
        <circle cx={Number(lastPt[0])} cy={Number(lastPt[1])} r={2.4} fill="#059669" />
      </svg>
    );
  };

  const buildTablePreview = () => {
    const lines: string[] = [];
    for (let r = 1; r <= rowCount; r++) {
      const rowEntries: string[] = [];
      for (let c = 0; c < COLS_COUNT; c++) {
        const k = `${colIndexToLetter(c)}${r}`;
        if (activeSheet.cells[k]) {
          rowEntries.push(`${k}=${activeSheet.cells[k]} (val:${evaluatedMap[k]})`);
        }
      }
      if (rowEntries.length) lines.push(rowEntries.join(' | '));
    }
    return lines.join('\n');
  };

  const runExcelAi = async () => {
    setAiLoading(true);
    setAiError('');
    try {
      const data =
        aiMode === 'generate'
          ? localExcelGenerate(aiPrompt, lang === 'en' ? 'en' : 'vi')
          : localExcelAnalyze(activeSheet.name, buildTablePreview(), aiPrompt, lang === 'en' ? 'en' : 'vi');

      if (aiMode === 'generate' && 'rows' in data && Array.isArray(data.rows)) {
        const newCells: Record<string, string> = {};
        const newStyles: Record<string, CellStyle> = {};
        (data.rows as string[][]).forEach((row, rIdx) => {
          row.slice(0, COLS_COUNT).forEach((val, cIdx) => {
            const key = `${colIndexToLetter(cIdx)}${rIdx + 1}`;
            newCells[key] = String(val ?? '');
            if (rIdx === 0) {
              newStyles[key] = { bold: true, bg: '#f1f5f9', align: cIdx === 0 ? 'left' : 'right' };
            } else if (rIdx === data.rows.length - 1) {
              newStyles[key] = { bold: true, bg: '#ecfdf5', align: cIdx === 0 ? 'left' : 'right' };
            } else if (!Number.isNaN(Number(val)) && val !== '') {
              newStyles[key] = { align: 'right', format: Number(val) >= 10000 ? 'vnd' : 'number' };
            }
          });
        });
        const newSheetId = `sheet_ai_${Date.now()}`;
        const newSheet: ExcelSheet = {
          id: newSheetId,
          name: String(data.sheetTitle || 'AI Sheet').slice(0, 24),
          cells: newCells,
          styles: newStyles,
        };
        commitChange({
          ...payload,
          sheets: [...payload.sheets, newSheet],
          activeSheetId: newSheetId,
        });
        setAiResult({
          executiveSummary:
            data.summary ||
            (lang === 'vi' ? 'Đã tạo bảng tính tự động kèm công thức.' : 'Generated spreadsheet table with formulas.'),
          insights: [],
          anomalies: [],
          suggestedFormulas: [],
        });
      } else {
        setAiResult(data as AiAnalysisResult);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Lỗi phân tích AI');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div
      className={
        isFullscreenGrid
          ? 'fixed inset-0 z-50 flex flex-col w-full h-full overflow-x-hidden bg-white dark:bg-slate-950'
          : 'flex flex-col flex-1 min-h-0 w-full max-w-full overflow-x-hidden bg-white dark:bg-slate-950'
      }
      onMouseUp={() => setIsDraggingRange(false)}
    >
      {/* Classic 3-Tier Menu + 2-Row Icon Toolbar OR 9-Tab Ribbon */}
      {toolbarMode === 'classic' ? (
        <VinaSheetClassicToolbar
          lang={lang}
          activeSheet={activeSheet}
          selectedStyle={selectedStyle}
          anchorCell={anchorCell}
          selectionLabel={selectionLabel}
          selectedSetSize={selectedSet.size}
          formatPainterActive={!!formatPainterStyle}
          showFindReplace={showFindReplace}
          showChartPanel={showChartPanel}
          showFormulaBar={showFormulaBar}
          showGridlines={showGridlines}
          gridZoom={gridZoom}
          isFullscreenGrid={isFullscreenGrid}
          freezeRowsCount={freezeRowsCount}
          freezeColsCount={freezeColsCount}
          showFunctionLib={showFunctionLib}
          printOrientation={printOrientation}
          printPaperSize={printPaperSize}
          liveAnomalyCount={liveAnomalyCount}
          activeColFilterCount={activeColFilterCount}
          fillPalette={FILL_PALETTE}
          textPalette={TEXT_PALETTE}
          canExportWord={!!onCreateWordDoc}
          canExportPpt={!!onCreatePptDoc}
          hasVinaUltra={!!onOpenVinaUltra}
          onSwitchToRibbon={() => switchToolbarMode('ribbon')}
          onSaveNow={onSaveNow}
          onOpenBackstage={(tab) => setBackstageTab(tab)}
          onImportWorkbook={handleImportWorkbook}
          onExportXlsx={exportXlsx}
          onExportCsv={exportCsv}
          onExportPdf={handleExportPdf}
          onExportFitPdf={(opts) => void handleExportFitPdf(opts)}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onCopyOrCut={(mode) => void copyOrCutSelection(mode)}
          onPaste={pasteFromInternalClipboard}
          onToggleFormatPainter={(lock) => {
            if (lock) {
              setFormatPainterStyle({ ...selectedStyle });
              setFormatPainterLocked(true);
              notify(lang === 'vi' ? 'Đã khóa Chổi định dạng (Esc để tắt).' : 'Format Painter locked (Esc to cancel).');
            } else if (formatPainterStyle) {
              setFormatPainterStyle(null);
              setFormatPainterLocked(false);
            } else {
              setFormatPainterStyle({ ...selectedStyle });
              setFormatPainterLocked(false);
              notify(lang === 'vi' ? 'Đã sao chép định dạng! Nhấn ô đích để quét (Nhấp đúp để khóa).' : 'Format Painter active!');
            }
          }}
          onClearSelection={clearSelection}
          onUpdateRangeStyle={updateRangeStyle}
          onToggleMerge={toggleMergeSelection}
          onToggleFindReplace={() => setShowFindReplace((v) => !v)}
          onSortColumn={handleSortColumn}
          onToggleChartPanel={() => setShowChartPanel((v) => !v)}
          onToggleFormulaBar={() => setShowFormulaBar((v) => !v)}
          onToggleGridlines={() => setShowGridlines((v) => !v)}
          onToggleHeadings={() => updateActiveSheet((s) => ({ ...s, showHeadings: s.showHeadings === false }))}
          onToggleDataBars={() => updateActiveSheet((s) => ({ ...s, showDataBars: !s.showDataBars }))}
          onToggleShowFormulas={() => toggleShowFormulasRef.current()}
          onToggleFullscreen={() => setIsFullscreenGrid((v) => !v)}
          onSetZoom={setGridZoom}
          sheetViewMode={sheetViewMode}
          onSetSheetViewMode={setSheetViewMode}
          splitViewMode={splitViewMode}
          onSetSplitViewMode={setSplitViewMode}
          onFreezeAtCursor={() => {
            const pos = parseCellRef(anchorCell);
            if (pos) {
              updateActiveSheet((s) => ({ ...s, freezeRow1: pos.row > 0, freezeRows: pos.row, freezeCols: pos.col }));
              notify(lang === 'vi' ? `Đã đóng băng tại ô ${anchorCell}!` : `Frozen at ${anchorCell}!`);
            }
          }}
          onFreezeTopRow={() => {
            updateActiveSheet((s) => ({ ...s, freezeRow1: true, freezeRows: 1, freezeCols: 0 }));
            notify(lang === 'vi' ? 'Đã đóng băng Hàng tiêu đề 1!' : 'Frozen top row!');
          }}
          onFreezeFirstCol={() => {
            updateActiveSheet((s) => ({ ...s, freezeRow1: false, freezeRows: 0, freezeCols: 1 }));
            notify(lang === 'vi' ? 'Đã đóng băng Cột A!' : 'Frozen Column A!');
          }}
          onUnfreeze={() => {
            updateActiveSheet((s) => ({ ...s, freezeRow1: false, freezeRows: 0, freezeCols: 0 }));
            notify(lang === 'vi' ? 'Đã bỏ đóng băng khung!' : 'Unfrozen panes!');
          }}
          onMutateRow={mutateRowStructure}
          onMutateCol={mutateColStructure}
          onAddSheet={addSheet}
          onAutoSum={handleAutoSum}
          onQuickAggregate={handleQuickAggregate}
          onFill={handleFill}
          onToggleFunctionLib={() => setShowFunctionLib((v) => !v)}
          onFlashFill={handleRunFlashFill}
          onToggleCheckboxes={() => {
            const keys = Array.from(selectedSet);
            if (keys.length === 0) return;
            updateActiveSheet((s) => {
              const cbSet = new Set<string>(s.checkboxCells || []);
              const nextCells = { ...s.cells };
              const allAlready = keys.every((k) => cbSet.has(k));
              keys.forEach((k) => {
                if (allAlready) cbSet.delete(k);
                else {
                  cbSet.add(k);
                  if (!nextCells[k]) nextCells[k] = 'FALSE';
                }
              });
              return { ...s, checkboxCells: Array.from(cbSet), cells: nextCells };
            });
            notify(lang === 'vi' ? `Đã chèn/bỏ Checkbox cho ${selectedSet.size} ô!` : 'Toggled Checkboxes!');
          }}
          onApplyStatusChips={() => {
            const keys = Array.from(selectedSet);
            if (keys.length === 0) return;
            const opts = lang === 'vi'
              ? ['Chưa làm', 'Đang xử lý', 'Chờ duyệt', 'Hoàn thành', 'Trễ hạn']
              : ['Pending', 'In Progress', 'Done', 'Overdue'];
            updateActiveSheet((s) => {
              const nextVal = { ...(s.validations || {}) };
              const nextColors = { ...(s.dropdownColors || {}) };
              const nextCells = { ...s.cells };
              keys.forEach((k) => {
                nextVal[k] = opts;
                nextColors[k] = { ...STATUS_DROPDOWN_COLOR_PRESET };
                if (!nextCells[k]) nextCells[k] = opts[0];
              });
              return { ...s, validations: nextVal, dropdownColors: nextColors, cells: nextCells };
            });
            notify(lang === 'vi' ? `Đã gắn Nhãn trạng thái màu cho ${selectedSet.size} ô!` : 'Applied Status Chips!');
          }}
          onTogglePrintArea={() => {
            if (activeSheet.printArea) {
              updateActiveSheet((s) => ({ ...s, printArea: undefined }));
              notify(lang === 'vi' ? 'Đã xóa vùng in cố định.' : 'Cleared Print Area.');
            } else {
              updateActiveSheet((s) => ({ ...s, printArea: selectionLabel }));
              notify(lang === 'vi' ? `Đã đặt Vùng in cố định: ${selectionLabel}` : `Set Print Area: ${selectionLabel}`);
            }
          }}
          onToggleSlicerForCol={() => {
            const col = anchorCell.replace(/\d+$/, '') || 'A';
            updateActiveSheet((s) => {
              const curr = s.slicerCols || [];
              const exists = curr.includes(col);
              return { ...s, slicerCols: exists ? curr.filter((c) => c !== col) : [...curr, col] };
            });
          }}
          onClearColFilters={() => updateActiveSheet((s) => ({ ...s, columnFilters: {} }))}
          onSetPrintOrientation={setPrintOrientation}
          onSetPrintPaperSize={setPrintPaperSize}
          onOpenModal={(modal) => {
            switch (modal) {
              case 'apex': setShowSheetApexModal(true); break;
              case 'pivot': setShowPivotModal(true); break;
              case 'pivotChart': setPivotAnomalyTab('pivot'); break;
              case 'smartTable': setShowSmartTableModal(true); break;
              case 'sparkline': setShowSparklineModal(true); break;
              case 'cellImage': setShowCellImageModal(true); break;
              case 'hyperlink': setShowHyperlinkModal(true); break;
              case 'note': setShowNoteModal(true); break;
              case 'condFormat': setShowCondFormatModal(true); break;
              case 'cellSize': setShowCellSizeModal(true); break;
              case 'pageSetup': setShowPageSetupModal(true); break;
              case 'multiSort': setShowMultiSortModal(true); break;
              case 'filterViews': setShowFilterViewsModal(true); break;
              case 'validation': setShowValidationModal(true); break;
              case 'smartCleanup': setShowSmartCleanupModal(true); break;
              case 'dataTools': setShowDataTools(true); break;
              case 'powerClean': setShowPowerCleanModal(true); break;
              case 'consolidate': setShowConsolidateModal(true); break;
              case 'columnStats': setShowColumnStats((v) => !v); break;
              case 'allNotes': setNotesProtectTab('notes'); break;
              case 'protect': setNotesProtectTab('protect'); break;
              case 'history': setNameHistoryTab('history'); break;
              case 'names': setNameHistoryTab('names'); break;
              case 'aesVault': setShowAesVaultModal(true); break;
              case 'execKpi': setShowExecutiveKpiModal(true); break;
              case 'sheetProMax': setShowSheetProMaxModal(true); break;
              case 'copilot': setShowCopilotModal(true); break;
              case 'ocr': setShowOcrModal(true); break;
              case 'batchInvoice': setShowBatchInvoiceModal(true); break;
              case 'vnCalc': setShowVnCalcModal(true); break;
              case 'financeToolkit': setShowFinanceToolkit(true); break;
              case 'vietQr': setShowVietQrModal(true); break;
              case 'pdfStudio': setShowPdfStudioModal(true); break;
              case 'vnEncoding': setShowVnEncodingModal(true); break;
              case 'proToolkit': setShowProToolkitModal(true); break;
              case 'whatIf': setWhatIfTab('goalseek'); break;
              case 'goalSeek': setShowGoalSeek(true); break;
              case 'forecast': setShowForecastModal(true); break;
              case 'anomaly': setPivotAnomalyTab('anomaly'); break;
              case 'dashboard': setUltimateSheetTab('dashboard'); break;
              case 'kanban': setKanbanFormTab('kanban'); break;
              case 'ultraSplitMerge': onOpenVinaUltra?.('splitmerge'); break;
              case 'ultraQuery': onOpenVinaUltra?.('vinaquery'); break;
              case 'ultraSolver': onOpenVinaUltra?.('solver'); break;
            }
          }}
          onExportToWord={handleExportExcelToWord}
          onExportToPpt={handleExportExcelToPpt}
          onShareLink={onShareLink}
          onClose={onClose}
          onNotify={notify}
        />
      ) : (
      /* Smart Compact Ribbon Wrapper: Hover-to-Reveal + Pin + Auto-Hide */
      <div
        className="relative shrink-0 z-40"
        onMouseEnter={handleRibbonZoneEnter}
        onMouseLeave={handleRibbonZoneLeave}
      >
      {/* Full 9-Tab VinaSheet Ribbon Header (Compact) */}
      <div className="flex items-center justify-between gap-2 px-2.5 sm:px-3 pt-1 bg-[#f5f2f3] dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shrink-0 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setBackstageTab('new')}
            className="px-2.5 py-1 mr-1 mb-0.5 rounded-md bg-[#0f764a] hover:bg-[#0b5c39] text-white text-xs font-bold whitespace-nowrap shadow-2xs transition-colors"
          >
            {lang === 'vi' ? 'Tệp' : 'File'}
          </button>
          {(
            [
              { id: 'home', vi: 'Trang chủ', en: 'Home' },
              { id: 'insert', vi: 'Chèn', en: 'Insert' },
              { id: 'page_layout', vi: 'Bố cục trang', en: 'Page Layout' },
              { id: 'formulas', vi: 'Công thức', en: 'Formulas' },
              { id: 'data', vi: 'Dữ liệu', en: 'Data' },
              { id: 'review', vi: 'Xem lại', en: 'Review' },
              { id: 'view', vi: 'Hiển thị', en: 'View' },
              { id: 'tools', vi: 'Công cụ', en: 'Tools' },
              { id: 'pro', vi: 'Nâng cao', en: 'Pro' },
            ] as const
          ).map((tab) => {
            const active = excelTab === tab.id && isRibbonVisible;
            return (
              <button
                key={tab.id}
                type="button"
                onMouseEnter={() => {
                  if (ribbonCollapsed && !ribbonPinned) {
                    setExcelTab(tab.id);
                    setRibbonHoverOpen(true);
                  }
                }}
                onClick={() => {
                  if (excelTab === tab.id && !ribbonCollapsed && ribbonPinned) setMobileToolsOpen((v) => !v);
                  else {
                    setExcelTab(tab.id);
                    setMobileToolsOpen(true);
                    setRibbonCollapsed(false);
                    setRibbonHoverOpen(false);
                  }
                }}
                onDoubleClick={toggleManualRibbonCollapse}
                title={lang === 'vi' ? 'Rê chuột để xem nhanh · Bấm để mở · Nhấp đúp hoặc Ctrl+F1 để thu gọn' : 'Hover to preview · Click to open · Double-click or Ctrl+F1'}
                className={`px-2 sm:px-2.5 py-1.5 text-[12px] border-b-2 transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[#0f764a] text-[#0f764a] dark:border-emerald-400 dark:text-emerald-400 font-bold'
                    : 'border-transparent text-slate-700 dark:text-slate-300 font-medium hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                {lang === 'vi' ? tab.vi : tab.en}
              </button>
            );
          })}
        </div>

        {/* Right Quick Action Strip (Always accessible, never crowds the 9 tabs) */}
        <div className="flex items-center gap-1 pb-1 shrink-0">
          <button
            type="button"
            onClick={() => setMobileToolsOpen((v) => !v)}
            className={`md:hidden flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-md border whitespace-nowrap ${
              mobileToolsOpen
                ? 'bg-[#0f764a] text-white border-[#0f764a]'
                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
            }`}
          >
            <span>{mobileToolsOpen ? (lang === 'vi' ? 'Ẩn thanh' : 'Hide') : (lang === 'vi' ? 'Công cụ' : 'Tools')}</span>
          </button>

          <label className="hidden 2xl:flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md border border-slate-300/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap">
            <Upload className="w-3.5 h-3.5 text-slate-500" />
            <span>{lang === 'vi' ? 'Nhập' : 'Import'}</span>
            <input type="file" accept=".xlsx,.xls,.csv,text/csv" onChange={handleImportWorkbook} className="hidden" />
          </label>

          <button
            type="button"
            onClick={() => setBackstageTab('print')}
            className="hidden xl:flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md border border-slate-300/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 whitespace-nowrap"
            title={lang === 'vi' ? 'Xem trước & In (Ctrl+P)' : 'Print Preview (Ctrl+P)'}
          >
            <Printer className="w-3.5 h-3.5 text-[#0f764a] dark:text-emerald-400" />
            <span>{lang === 'vi' ? 'In' : 'Print'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSheetApexModal(true)}
            className="flex items-center gap-1 px-2 py-1 text-[11px] font-bold rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 whitespace-nowrap transition-colors shadow-2xs shrink-0"
            title={
              lang === 'vi'
                ? 'VinaSheet Apex: Kanban · Lịch · KPI, Hỏi Công thức Tiếng Việt, Đối chiếu 2 Bảng, Phiếu VietQR & Dịch giữ công thức'
                : 'VinaSheet Apex: Kanban/Calendar/KPI, NL2Formula, 2-Sheet Reconciliation, VietQR Batch & Translate'
            }
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="xl:hidden">Apex</span>
            <span className="hidden xl:inline">Apex AI</span>
          </button>

          <button
            type="button"
            onClick={exportXlsx}
            className="flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-md bg-[#0f764a] hover:bg-[#0b5c39] text-white whitespace-nowrap transition-colors"
            title={lang === 'vi' ? 'Tải xuống tệp bảng tính chuẩn .XLSX' : 'Export .XLSX'}
          >
            <Download className="w-3.5 h-3.5" />
            <span>.XLSX</span>
          </button>

          <button
            type="button"
            onClick={() => switchToolbarMode('classic')}
            className="hidden sm:inline-flex items-center gap-1 px-1.5 py-1 text-[11px] font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
            title={lang === 'vi' ? 'Chuyển sang Thanh lệnh Cổ điển (Menu + 2 dòng biểu tượng)' : 'Switch to Classic Toolbar'}
          >
            <LayoutPanelTop className="w-3.5 h-3.5 text-[#0f764a] dark:text-emerald-400 shrink-0" />
            <span>{lang === 'vi' ? 'Cổ điển' : 'Classic'}</span>
          </button>

          <div className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5 gap-0.5 shrink-0">
            <button
              type="button"
              onClick={toggleRibbonPin}
              title={ribbonPinned ? (lang === 'vi' ? 'Đang neo thanh công cụ (bấm để bỏ neo)' : 'Pinned') : (lang === 'vi' ? 'Neo thanh công cụ cố định' : 'Pin Ribbon')}
              aria-label="Neo thanh công cụ"
              className={`hidden md:inline-flex items-center justify-center p-1 rounded transition-colors ${
                ribbonPinned
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {ribbonPinned ? <Pin className="w-3.5 h-3.5" /> : <PinOff className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={toggleAutoCollapseRibbon}
              title={lang === 'vi' ? `Tự ẩn khi gõ (${autoCollapseRibbon && !ribbonPinned ? 'Đang bật' : 'Đang tắt'})` : 'Auto-hide ribbon while typing'}
              aria-label="Tự ẩn khi gõ"
              className={`hidden md:inline-flex items-center justify-center p-1 rounded transition-colors ${
                autoCollapseRibbon && !ribbonPinned
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={toggleManualRibbonCollapse}
              title={isRibbonVisible ? (lang === 'vi' ? 'Thu gọn Ribbon (Ctrl+F1)' : 'Collapse Ribbon (Ctrl+F1)') : (lang === 'vi' ? 'Mở rộng Ribbon (Ctrl+F1)' : 'Show Ribbon (Ctrl+F1)')}
              aria-label="Thu gọn / Mở Ribbon"
              className={`inline-flex items-center justify-center p-1 rounded transition-colors ${
                ribbonCollapsed && !ribbonHoverOpen
                  ? 'bg-sky-400 text-slate-950'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isRibbonVisible ? 'rotate-180' : ''}`} />
            </button>
          </div>

          {onShareLink && (
            <button
              type="button"
              onClick={onShareLink}
              title={lang === 'vi' ? 'Sao chép đường dẫn chia sẻ VinaSheet' : 'Share VinaSheet link'}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 text-[11px] font-semibold whitespace-nowrap"
            >
              <Link2 className="w-3.5 h-3.5 shrink-0 text-[#0f764a]" />
            </button>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              title={lang === 'vi' ? 'Đóng tài liệu đang mở' : 'Close current document'}
              aria-label={lang === 'vi' ? 'Đóng tài liệu đang mở' : 'Close current document'}
              className="inline-flex items-center justify-center p-1.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white shrink-0 transition-colors"
            >
              <X className="w-3.5 h-3.5 shrink-0" />
            </button>
          )}
        </div>
      </div>

      {/* Collapsible / Hover-Overlay Ribbon Drawer */}
      <div
        className={`${
          !isRibbonVisible
            ? 'hidden'
            : isRibbonFloatingPreview
            ? 'md:absolute md:top-full md:left-0 md:right-0 md:z-50 md:shadow-2xl md:border-b-2 md:border-emerald-500/40 bg-white dark:bg-slate-900'
            : 'relative'
        }`}
      >
      {/* 1-Tap Contextual Quick Action Strip for VinaSheet (Compact) */}
      <div className="flex items-center gap-1 px-2.5 sm:px-3 py-0.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 overflow-x-auto no-scrollbar shrink-0">
        <span className="text-[10.5px] font-semibold text-slate-400 dark:text-slate-500 whitespace-nowrap shrink-0 pr-1">
          {lang === 'vi' ? 'Thao tác nhanh:' : 'Quick:'}
        </span>
        <button
          type="button"
          onClick={handleRunFlashFill}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors"
          title={lang === 'vi' ? 'Tự học quy luật tách/ghép chuỗi từ ô mẫu và điền cả cột (Ctrl+E)' : 'Auto-detect pattern and fill column (Ctrl+E)'}
        >
          <Zap className="w-3.5 h-3.5 shrink-0" />
          <span>Flash Fill (Ctrl+E)</span>
        </button>
        <button
          type="button"
          onClick={() => setShowPivotModal(true)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-300 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors"
        >
          <Table2 className="w-3.5 h-3.5 shrink-0" />
          <span>{lang === 'vi' ? 'Pivot & Slicer' : 'Pivot & Slicer'}</span>
        </button>
        <button
          type="button"
          onClick={() => setPivotAnomalyTab('pivot')}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold whitespace-nowrap shrink-0 shadow-xs transition-colors"
          title={lang === 'vi' ? 'Tổng hợp Bảng & Biểu đồ Pivot tương tác, xuất 1 chạm sang Sheet mới' : 'Interactive Pivot Table & Charts'}
        >
          <BarChart3 className="w-3.5 h-3.5 shrink-0" />
          <span>{lang === 'vi' ? 'Biểu đồ Pivot' : 'Pivot Chart'}</span>
        </button>
        <button
          type="button"
          onClick={() => setShowForecastModal(true)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold whitespace-nowrap shrink-0 shadow-xs transition-colors"
          title={lang === 'vi' ? 'Dự báo xu hướng tài chính 3 kịch bản (Thận trọng / Cơ sở / Tích cực) bằng hồi quy tuyến tính & chèn công thức 1 chạm' : 'AI 3-Scenario Financial Forecast'}
        >
          <TrendingUp className="w-3.5 h-3.5 shrink-0" />
          <span>{lang === 'vi' ? 'Dự báo AI' : 'AI Forecast'}</span>
        </button>
        <button
          type="button"
          onClick={() => setPivotAnomalyTab('anomaly')}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
            liveAnomalyCount > 0
              ? 'bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
              : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
          }`}
          title={lang === 'vi' ? 'Tự động phát hiện số liệu tăng/giảm đột biến (Z-Score & IQR)' : 'Automatic Anomaly Detection'}
        >
          <AlertTriangle className={`w-3.5 h-3.5 shrink-0 ${liveAnomalyCount > 0 ? 'text-rose-600' : 'text-amber-500'}`} />
          <span>{lang === 'vi' ? 'Cảnh báo Bất thường' : 'Anomalies'}</span>
          {liveAnomalyCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px] font-bold">
              {liveAnomalyCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setShowSmartCleanupModal(true)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors"
        >
          <Wand2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>{lang === 'vi' ? 'Làm sạch dữ liệu' : 'Smart Cleanup'}</span>
        </button>
        <button
          type="button"
          onClick={() => setShowChartPanel((v) => !v)}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
            showChartPanel
              ? 'bg-emerald-700 text-white'
              : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5 shrink-0" />
          <span>{lang === 'vi' ? 'Biểu đồ' : 'Charts'}</span>
        </button>
        <button
          type="button"
          onClick={() => setUltimateSheetTab('dashboard')}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors"
          title={lang === 'vi' ? 'Dashboard Kéo-Thả, Waterfall, Biểu đồ Gantt, Đối soát 2 bảng & Quy tắc Cảnh báo' : 'Dashboard, Gantt, 2-Way Reconcile & Alert Rules'}
        >
          <LayoutDashboard className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>{lang === 'vi' ? 'Dashboard · Gantt · Đối soát' : 'Dashboard · Gantt · Reconcile'}</span>
        </button>
        <button
          type="button"
          onClick={() => setKanbanFormTab('kanban')}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-teal-50 dark:bg-teal-950/50 hover:bg-teal-100 dark:hover:bg-teal-900/60 text-teal-800 dark:text-teal-200 border border-teal-200 dark:border-teal-800 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors"
          title={lang === 'vi' ? 'Xem dạng bảng Kanban kéo-thả & Biểu mẫu nhập liệu (Sheet-to-Form)' : 'Drag-and-drop Kanban Board & Sheet-to-Form Data Entry'}
        >
          <Columns className="w-3.5 h-3.5 text-teal-600 shrink-0" />
          <span>{lang === 'vi' ? 'Kanban · Form' : 'Kanban · Form'}</span>
        </button>
        <button
          type="button"
          onClick={() => setShowVietQrModal(true)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors"
        >
          <QrCode className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <span>{lang === 'vi' ? 'Hóa đơn VietQR' : 'VietQR Invoice'}</span>
        </button>
        {onOpenVinaUltra && (
          <>
            <button
              type="button"
              onClick={() => onOpenVinaUltra('splitmerge')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              <Scissors className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>{lang === 'vi' ? 'Tách / Gộp Sheet' : 'Split / Merge'}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenVinaUltra('vinaquery')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              <Database className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span>VinaQuery ETL</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenVinaUltra('solver')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              <Calculator className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span>Calc Solver</span>
            </button>
          </>
        )}
      </div>

      {/* Contextual Ribbon Controls — Compact Full-Content Wrap (md:flex-wrap md:overflow-visible) */}
      <div className={`${mobileToolsOpen ? 'flex' : 'hidden md:flex'} flex-nowrap md:flex-wrap items-center gap-x-1.5 gap-y-1 px-2.5 sm:px-3 py-1 bg-white dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 shrink-0 overflow-x-auto md:overflow-visible no-scrollbar`}>
        {/* 1. HOME / TRANG CHỦ */}
        {excelTab === 'home' && (
          <>
            <button type="button" onClick={handleUndo} className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0" title={lang === 'vi' ? 'Hoàn tác (Ctrl+Z)' : 'Undo (Ctrl+Z)'}>
              <Undo2 className="w-4 h-4" />
            </button>
            <button type="button" onClick={handleRedo} className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0" title={lang === 'vi' ? 'Làm lại (Ctrl+Y)' : 'Redo (Ctrl+Y)'}>
              <Redo2 className="w-4 h-4" />
            </button>

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />

            {/* Clipboard: Cut, Copy, Paste Special Dropdown */}
            <button type="button" onClick={() => void copyOrCutSelection('cut')} className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0" title={lang === 'vi' ? 'Cắt (Ctrl+X)' : 'Cut (Ctrl+X)'}>
              <Scissors className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => void copyOrCutSelection('copy')} className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0" title={lang === 'vi' ? 'Sao chép (Ctrl+C)' : 'Copy (Ctrl+C)'}>
              <Copy className="w-4 h-4" />
            </button>
            <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => pasteFromInternalClipboard('all')}
                  className="flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-l whitespace-nowrap"
                  title={lang === 'vi' ? 'Dán (Ctrl+V)' : 'Paste (Ctrl+V)'}
                >
                  <Clipboard className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="hidden xl:inline">{lang === 'vi' ? 'Dán' : 'Paste'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPasteSpecialMenu((v) => !v)}
                  className="px-1 py-1 border-l border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-r"
                  title={lang === 'vi' ? 'Dán đặc biệt (Paste Special)' : 'Paste Special'}
                >
                  <ChevronDown className="w-3 h-3" />
                </button>
              </div>
              {showPasteSpecialMenu && (
                <div className="absolute left-0 top-full mt-1 z-50 w-52 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl py-1 text-xs text-slate-700 dark:text-slate-200">
                  <button type="button" onClick={() => { pasteFromInternalClipboard('all'); setShowPasteSpecialMenu(false); }} className="w-full px-3 py-1.5 hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center gap-2">
                    <Clipboard className="w-3.5 h-3.5 text-emerald-600" /> {lang === 'vi' ? 'Dán tất cả (Ctrl+V)' : 'Paste All'}
                  </button>
                  <button type="button" onClick={() => { pasteFromInternalClipboard('values'); setShowPasteSpecialMenu(false); }} className="w-full px-3 py-1.5 hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center gap-2">
                    <ClipboardPaste className="w-3.5 h-3.5 text-blue-600" /> {lang === 'vi' ? 'Chỉ dán giá trị (Ctrl+⇧+V)' : 'Paste Values Only'}
                  </button>
                  <button type="button" onClick={() => { pasteFromInternalClipboard('formats'); setShowPasteSpecialMenu(false); }} className="w-full px-3 py-1.5 hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center gap-2">
                    <Paintbrush className="w-3.5 h-3.5 text-amber-600" /> {lang === 'vi' ? 'Chỉ dán định dạng' : 'Paste Formats Only'}
                  </button>
                  <button type="button" onClick={() => { pasteFromInternalClipboard('transpose'); setShowPasteSpecialMenu(false); }} className="w-full px-3 py-1.5 hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center gap-2">
                    <Columns className="w-3.5 h-3.5 text-violet-600" /> {lang === 'vi' ? 'Dán chuyển vị (Hàng ↔ Cột)' : 'Paste Transpose'}
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                if (formatPainterStyle) {
                  setFormatPainterStyle(null);
                  setFormatPainterLocked(false);
                } else {
                  setFormatPainterStyle({ ...selectedStyle });
                  setFormatPainterLocked(false);
                  notify(lang === 'vi' ? 'Đã sao chép định dạng! Nhấn ô đích để quét (Double-click để khóa).' : 'Format Painter active!');
                }
              }}
              onDoubleClick={() => {
                setFormatPainterStyle({ ...selectedStyle });
                setFormatPainterLocked(true);
                notify(lang === 'vi' ? 'Đã khóa Chổi định dạng (Esc để tắt).' : 'Format Painter locked (Esc to cancel).');
              }}
              className={`p-1.5 rounded shrink-0 ${
                formatPainterStyle
                  ? 'bg-amber-100 text-amber-800 ring-1 ring-amber-400 dark:bg-amber-950/60 dark:text-amber-300'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title={lang === 'vi' ? 'Chổi định dạng (Click 1 lần · Double-click để khóa)' : 'Format Painter'}
            >
              <Paintbrush className="w-4 h-4" />
            </button>

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />

            <select
              aria-label="Cell Font Family"
              value={selectedStyle.fontFamily || 'Plus Jakarta Sans'}
              onChange={(e) => updateRangeStyle({ fontFamily: e.target.value })}
              className="h-8 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 max-w-[145px] shrink-0"
            >
              {OFFICE_FONTS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Cell Font Size"
              value={selectedStyle.fontSize || 12}
              onChange={(e) => updateRangeStyle({ fontSize: Number(e.target.value) })}
              className="h-8 px-1.5 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 w-14 shrink-0"
            >
              {[10, 11, 12, 13, 14, 16, 18, 20].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => updateRangeStyle({ bold: !selectedStyle.bold })}
              className={`p-1.5 rounded shrink-0 ${
                selectedStyle.bold
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title={lang === 'vi' ? 'In đậm (Ctrl+B)' : 'Bold'}
            >
              <Bold className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => updateRangeStyle({ italic: !selectedStyle.italic })}
              className={`p-1.5 rounded shrink-0 ${
                selectedStyle.italic
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title={lang === 'vi' ? 'In nghiêng (Ctrl+I)' : 'Italic'}
            >
              <Italic className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => updateRangeStyle({ underline: !selectedStyle.underline })}
              className={`p-1.5 rounded shrink-0 ${
                selectedStyle.underline
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title={lang === 'vi' ? 'Gạch chân (Ctrl+U)' : 'Underline'}
            >
              <Underline className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => updateRangeStyle({ strike: !selectedStyle.strike })}
              className={`p-1.5 rounded shrink-0 ${
                selectedStyle.strike
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title={lang === 'vi' ? 'Gạch ngang chữ' : 'Strikethrough'}
            >
              <Strikethrough className="w-4 h-4" />
            </button>

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />

            <button type="button" onClick={() => updateRangeStyle({ align: 'left' })} className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0" title={lang === 'vi' ? 'Căn trái' : 'Align Left'}>
              <AlignLeft className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => updateRangeStyle({ align: 'center' })} className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0" title={lang === 'vi' ? 'Căn giữa' : 'Align Center'}>
              <AlignCenter className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => updateRangeStyle({ align: 'right' })} className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0" title={lang === 'vi' ? 'Căn phải' : 'Align Right'}>
              <AlignRight className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => updateRangeStyle({ vAlign: 'top' })} className={`p-1.5 rounded shrink-0 ${selectedStyle.vAlign === 'top' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'}`} title={lang === 'vi' ? 'Căn trên' : 'Top Align'}>
              <AlignVerticalJustifyStart className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => updateRangeStyle({ vAlign: 'middle' })} className={`p-1.5 rounded shrink-0 ${!selectedStyle.vAlign || selectedStyle.vAlign === 'middle' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'}`} title={lang === 'vi' ? 'Căn giữa dọc' : 'Middle Align'}>
              <AlignVerticalJustifyCenter className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => updateRangeStyle({ vAlign: 'bottom' })} className={`p-1.5 rounded shrink-0 ${selectedStyle.vAlign === 'bottom' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'}`} title={lang === 'vi' ? 'Căn dưới' : 'Bottom Align'}>
              <AlignVerticalJustifyEnd className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => updateRangeStyle({ indent: Math.max(0, (selectedStyle.indent || 0) - 1) })}
              className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0"
              title={lang === 'vi' ? 'Giảm thụt lề chữ' : 'Decrease Indent'}
            >
              <IndentDecrease className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => updateRangeStyle({ indent: Math.min(5, (selectedStyle.indent || 0) + 1) })}
              className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0"
              title={lang === 'vi' ? 'Tăng thụt lề chữ' : 'Increase Indent'}
            >
              <IndentIncrease className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                const cycle: Array<0 | 45 | -45 | 90> = [0, 45, -45, 90];
                const idx = cycle.indexOf(selectedStyle.textRotation || 0);
                const next = cycle[(idx + 1) % cycle.length];
                updateRangeStyle({ textRotation: next });
                notify(lang === 'vi' ? `Góc xoay chữ: ${next}°` : `Text rotation: ${next}°`);
              }}
              className={`p-1.5 rounded shrink-0 ${
                selectedStyle.textRotation
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title={lang === 'vi' ? 'Xoay hướng chữ (0° / 45° / -45° / 90°)' : 'Rotate Text'}
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => updateRangeStyle({ wrap: !selectedStyle.wrap })}
              className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-medium shrink-0 ${
                selectedStyle.wrap
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title={lang === 'vi' ? 'Tự xuống dòng trong ô' : 'Wrap Text'}
            >
              <WrapText className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">{lang === 'vi' ? 'Xuống dòng' : 'Wrap'}</span>
            </button>

            <button
              type="button"
              onClick={toggleMergeSelection}
              className="flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
              title={lang === 'vi' ? 'Gộp ô & Căn giữa (hoặc Bỏ gộp)' : 'Merge & Center'}
            >
              <Combine className="w-3.5 h-3.5 text-emerald-600" />
              <span>{lang === 'vi' ? 'Gộp ô' : 'Merge'}</span>
            </button>

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />

            <select
              aria-label="Borders"
              value={selectedStyle.border || 'none'}
              onChange={(e) => updateRangeStyle({ border: e.target.value as CellStyle['border'] })}
              className="h-8 px-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0"
            >
              <option value="none">{lang === 'vi' ? 'Viền mặc định' : 'Default Border'}</option>
              <option value="all">{lang === 'vi' ? 'Viền đậm toàn ô' : 'All Borders'}</option>
              <option value="bottom">{lang === 'vi' ? 'Viền kẻ dưới' : 'Bottom Border'}</option>
              <option value="thick">{lang === 'vi' ? 'Khung nhấn đậm' : 'Thick Box'}</option>
            </select>

            <select
              aria-label="Number Format"
              value={selectedStyle.format || 'general'}
              onChange={(e) => updateRangeStyle({ format: e.target.value as CellFormatType })}
              className="h-8 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 shrink-0"
            >
              <option value="general">{lang === 'vi' ? 'Chung' : 'General'}</option>
              <option value="vnd">VND (₫)</option>
              <option value="accounting">{lang === 'vi' ? 'Kế toán (₫)' : 'Accounting'}</option>
              <option value="usd">USD ($)</option>
              <option value="eur">EUR (€)</option>
              <option value="percent">{lang === 'vi' ? 'Phần trăm (%)' : 'Percent'}</option>
              <option value="number">{lang === 'vi' ? 'Số (1.000,00)' : 'Number'}</option>
              <option value="date">{lang === 'vi' ? 'Ngày (dd/mm/yyyy)' : 'Date'}</option>
              <option value="datetime">{lang === 'vi' ? 'Ngày & Giờ' : 'Date & Time'}</option>
              <option value="scientific">{lang === 'vi' ? 'Khoa học (1.2E+3)' : 'Scientific'}</option>
              <option value="text">{lang === 'vi' ? 'Văn bản thuần' : 'Plain Text'}</option>
            </select>

            <button type="button" onClick={() => updateRangeStyle({ decimals: Math.max(0, (selectedStyle.decimals ?? 1) - 1) })} className="px-1.5 py-1 rounded text-[11px] font-mono border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 shrink-0" title={lang === 'vi' ? 'Giảm số thập phân' : 'Decrease decimals'}>
              .0←
            </button>
            <button type="button" onClick={() => updateRangeStyle({ decimals: Math.min(4, (selectedStyle.decimals ?? 0) + 1) })} className="px-1.5 py-1 rounded text-[11px] font-mono border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 shrink-0" title={lang === 'vi' ? 'Tăng số thập phân' : 'Increase decimals'}>
              .00→
            </button>

            <div className="flex items-center gap-1 ml-0.5 shrink-0" title={lang === 'vi' ? 'Màu nền ô' : 'Fill color'}>
              {FILL_PALETTE.map((bg, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => updateRangeStyle({ bg: bg || undefined })}
                  className="w-4 h-4 rounded-xs border border-slate-300 dark:border-slate-600"
                  style={{ backgroundColor: bg || '#ffffff' }}
                  title={bg ? `Nền ${bg}` : 'Xóa màu nền'}
                />
              ))}
            </div>

            <div className="flex items-center gap-1 pl-1.5 border-l border-slate-200 dark:border-slate-700 shrink-0" title={lang === 'vi' ? 'Màu chữ' : 'Text color'}>
              {TEXT_PALETTE.map((c, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => updateRangeStyle({ color: c })}
                  className="w-4 h-4 rounded-full border border-slate-300"
                  style={{ backgroundColor: c }}
                  title={`Chữ ${c}`}
                />
              ))}
            </div>

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />

            {/* Cell Styles Preset Gallery Dropdown */}
            <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setShowCellStylesMenu((v) => !v)}
                className="flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
              >
                <span>{lang === 'vi' ? 'Kiểu ô' : 'Cell Styles'}</span>
                <ChevronDown className="w-3 h-3" />
              </button>
              {showCellStylesMenu && (
                <div className="absolute right-0 top-full mt-1 z-50 w-56 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-2 space-y-1">
                  {CELL_STYLE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        updateRangeStyle(preset.style);
                        setShowCellStylesMenu(false);
                      }}
                      style={{ backgroundColor: preset.previewBg, color: preset.previewColor }}
                      className="w-full px-2.5 py-1.5 rounded text-left text-xs font-semibold border border-black/5 hover:opacity-90"
                    >
                      {lang === 'vi' ? preset.labelVi : preset.labelEn}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Clear Dropdown (Contents / Formats / All) */}
            <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setShowClearMenu((v) => !v)}
                className="flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
              >
                <Eraser className="w-3.5 h-3.5 text-slate-500" />
                <span>{lang === 'vi' ? 'Xóa' : 'Clear'}</span>
                <ChevronDown className="w-3 h-3" />
              </button>
              {showClearMenu && (
                <div className="absolute right-0 top-full mt-1 z-50 w-44 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl py-1 text-xs text-slate-700 dark:text-slate-200">
                  <button type="button" onClick={() => { clearSelection('contents'); setShowClearMenu(false); }} className="w-full px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-left">
                    {lang === 'vi' ? 'Xóa nội dung (Del)' : 'Clear Contents'}
                  </button>
                  <button type="button" onClick={() => { clearSelection('formats'); setShowClearMenu(false); }} className="w-full px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-left">
                    {lang === 'vi' ? 'Xóa định dạng ô' : 'Clear Formats'}
                  </button>
                  <button type="button" onClick={() => { clearSelection('all'); setShowClearMenu(false); }} className="w-full px-3 py-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 text-left">
                    {lang === 'vi' ? 'Xóa tất cả' : 'Clear All'}
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowCondFormatModal(true)}
              className={`flex items-center gap-1 px-2 py-1 rounded border text-xs font-medium whitespace-nowrap shrink-0 ${
                (activeSheet.conditionalRules || []).length > 0
                  ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
              }`}
            >
              <Palette className="w-3.5 h-3.5 text-emerald-600" />
              <span>
                {lang === 'vi' ? 'Định dạng ĐK' : 'Cond. Format'}
                {(activeSheet.conditionalRules || []).length > 0 ? ` (${activeSheet.conditionalRules?.length})` : ''}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowCellSizeModal(true)}
              className="flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <Ruler className="w-3.5 h-3.5 text-emerald-600" />
              <span>{lang === 'vi' ? 'Kích thước Ô' : 'Cell Size'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowFindReplace((v) => !v)}
              className={`flex items-center gap-1 px-2 py-1 rounded border text-xs font-medium whitespace-nowrap shrink-0 ${
                showFindReplace
                  ? 'border-blue-400 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
              }`}
              title="Ctrl+H"
            >
              <Search className="w-3.5 h-3.5 text-blue-600" />
              <span>{lang === 'vi' ? 'Tìm & Thay' : 'Find'}</span>
            </button>
          </>
        )}

        {/* 2. INSERT / CHÈN */}
        {excelTab === 'insert' && (
          <>
            <button
              type="button"
              onClick={() => setShowPivotModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#0f764a] hover:bg-[#0b5c39] text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Bảng xoay Pivot' : 'Pivot Table'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSmartTableModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 text-emerald-800 dark:text-emerald-300 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Bảng thông minh' : 'Smart Table'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowChartPanel((v) => !v)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 ${
                showChartPanel
                  ? 'bg-emerald-600 text-white'
                  : 'border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5 text-emerald-600" />
              <span>{lang === 'vi' ? 'Biểu đồ trực quan' : 'Charts'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSparklineModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <TrendingUp className="w-3.5 h-3.5 text-blue-600" />
              <span>{lang === 'vi' ? 'Sparkline & Nhóm hàng' : 'Sparklines'}</span>
            </button>

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />

            <button
              type="button"
              onClick={() => {
                const keys = Array.from(selectedSet);
                if (keys.length === 0) return;
                updateActiveSheet((s) => {
                  const cbSet = new Set<string>(s.checkboxCells || []);
                  const nextCells = { ...s.cells };
                  const allAlready = keys.every((k) => cbSet.has(k));
                  keys.forEach((k) => {
                    if (allAlready) cbSet.delete(k);
                    else {
                      cbSet.add(k);
                      if (!nextCells[k]) nextCells[k] = 'FALSE';
                    }
                  });
                  return { ...s, checkboxCells: Array.from(cbSet), cells: nextCells };
                });
                notify(lang === 'vi' ? `Đã chèn/bỏ Checkbox cho ${selectedSet.size} ô!` : `Toggled Checkboxes!`);
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-emerald-50 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <ListChecks className="w-3.5 h-3.5 text-emerald-600" />
              <span>{lang === 'vi' ? 'Ô Checkbox' : 'Checkbox'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const keys = Array.from(selectedSet);
                if (keys.length === 0) return;
                const opts = lang === 'vi'
                  ? ['Chưa làm', 'Đang xử lý', 'Chờ duyệt', 'Hoàn thành', 'Trễ hạn']
                  : ['Pending', 'In Progress', 'Done', 'Overdue'];
                updateActiveSheet((s) => {
                  const nextVal = { ...(s.validations || {}) };
                  const nextColors = { ...(s.dropdownColors || {}) };
                  const nextCells = { ...s.cells };
                  keys.forEach((k) => {
                    nextVal[k] = opts;
                    nextColors[k] = { ...STATUS_DROPDOWN_COLOR_PRESET };
                    if (!nextCells[k]) nextCells[k] = opts[0];
                  });
                  return { ...s, validations: nextVal, dropdownColors: nextColors, cells: nextCells };
                });
                notify(lang === 'vi' ? `Đã gắn Nhãn trạng thái màu cho ${selectedSet.size} ô!` : `Applied Status Chips!`);
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-blue-50 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <CircleDot className="w-3.5 h-3.5 text-blue-600" />
              <span>{lang === 'vi' ? 'Nhãn trạng thái màu' : 'Status Chips'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCellImageModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
              <span>{lang === 'vi' ? 'Ảnh / Mã VietQR vào ô' : 'Image / QR'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowHyperlinkModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-blue-50 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <Link2 className="w-3.5 h-3.5 text-blue-600" />
              <span>{lang === 'vi' ? 'Liên kết (Link)' : 'Hyperlink'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowNoteModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-amber-50 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <StickyNote className="w-3.5 h-3.5 text-amber-500" />
              <span>{lang === 'vi' ? 'Ghi chú ô' : 'Cell Note'}</span>
            </button>

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />

            <button type="button" onClick={() => mutateRowStructure('insert')} className="flex items-center gap-1 px-2 py-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0">
              <Rows3 className="w-3.5 h-3.5 text-emerald-600" />
              <span>+ {lang === 'vi' ? 'Chèn hàng' : 'Row'}</span>
            </button>
            <button type="button" onClick={() => mutateRowStructure('delete')} className="px-2 py-1.5 rounded hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-medium text-red-600 whitespace-nowrap shrink-0">
              − {lang === 'vi' ? 'Xóa hàng' : 'Del Row'}
            </button>
            <button type="button" onClick={() => mutateColStructure('insert')} className="flex items-center gap-1 px-2 py-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0">
              <Columns className="w-3.5 h-3.5 text-emerald-600" />
              <span>+ {lang === 'vi' ? 'Chèn cột' : 'Col'}</span>
            </button>
            <button type="button" onClick={() => mutateColStructure('delete')} className="px-2 py-1.5 rounded hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-medium text-red-600 whitespace-nowrap shrink-0">
              − {lang === 'vi' ? 'Xóa cột' : 'Del Col'}
            </button>
            <button type="button" onClick={addSheet} className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">
              <Plus className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Trang tính mới' : 'New Sheet'}</span>
            </button>
          </>
        )}

        {/* 3. PAGE LAYOUT / BỐ CỤC TRANG */}
        {excelTab === 'page_layout' && (
          <>
            <button
              type="button"
              onClick={() => setBackstageTab('print')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0f764a] hover:bg-[#0b5c39] text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Xem trước & In ấn (Ctrl+P)' : 'Print Preview & Setup'}</span>
            </button>

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />

            <div className="flex items-center gap-1 shrink-0">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 px-1">
                {lang === 'vi' ? 'Hướng giấy:' : 'Orientation:'}
              </span>
              <button
                type="button"
                onClick={() => setPrintOrientation('landscape')}
                className={`px-2.5 py-1 rounded text-xs font-semibold whitespace-nowrap ${
                  printOrientation === 'landscape'
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                }`}
              >
                {lang === 'vi' ? 'Ngang (Landscape)' : 'Landscape'}
              </button>
              <button
                type="button"
                onClick={() => setPrintOrientation('portrait')}
                className={`px-2.5 py-1 rounded text-xs font-semibold whitespace-nowrap ${
                  printOrientation === 'portrait'
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                }`}
              >
                {lang === 'vi' ? 'Dọc (Portrait)' : 'Portrait'}
              </button>
            </div>

            <select
              aria-label="Paper Size"
              value={printPaperSize}
              onChange={(e) => setPrintPaperSize(e.target.value as 'a4' | 'a3')}
              className="h-8 px-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0"
            >
              <option value="a4">{lang === 'vi' ? 'Khổ giấy A4' : 'A4 Paper'}</option>
              <option value="a3">{lang === 'vi' ? 'Khổ giấy A3' : 'A3 Paper'}</option>
            </select>

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />

            <button
              type="button"
              onClick={() =>
                void handleExportFitPdf({
                  orientation: printOrientation,
                  fitMode: 'fit_cols',
                  showGridlines,
                  paperSize: printPaperSize,
                })
              }
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 text-emerald-800 dark:text-emerald-300 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Xuất PDF vừa khít cột' : 'Fit All Columns PDF'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                void handleExportFitPdf({
                  orientation: printOrientation,
                  fitMode: 'fit_sheet',
                  showGridlines,
                  paperSize: printPaperSize,
                })
              }
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-blue-600" />
              <span>{lang === 'vi' ? 'Xuất PDF vừa 1 trang' : 'Fit Sheet on 1 Page PDF'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPageSetupModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 text-emerald-800 dark:text-emerald-300 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Thiết lập Trang in' : 'Page Setup'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (activeSheet.printArea) {
                  updateActiveSheet((s) => ({ ...s, printArea: undefined }));
                  notify(lang === 'vi' ? 'Đã xóa vùng in cố định.' : 'Cleared Print Area.');
                } else {
                  updateActiveSheet((s) => ({ ...s, printArea: selectionLabel }));
                  notify(lang === 'vi' ? `Đã đặt Vùng in cố định: ${selectionLabel}` : `Set Print Area: ${selectionLabel}`);
                }
              }}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 ${
                activeSheet.printArea
                  ? 'border-blue-400 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
              }`}
            >
              <span>
                {activeSheet.printArea
                  ? `${lang === 'vi' ? 'Vùng in' : 'Print Area'}: ${activeSheet.printArea} (✕)`
                  : lang === 'vi'
                  ? `Đặt Vùng in (${selectionLabel})`
                  : `Set Print Area (${selectionLabel})`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowGridlines((v) => !v)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 ${
                showGridlines
                  ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Grid2x2 className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Đường lưới in' : 'Print Gridlines'}</span>
            </button>

            <button
              type="button"
              onClick={() => updateActiveSheet((s) => ({ ...s, showHeadings: s.showHeadings === false }))}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 ${
                activeSheet.showHeadings !== false
                  ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <span>{lang === 'vi' ? 'Tiêu đề A,B,C' : 'Headings'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCellSizeModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <Ruler className="w-3.5 h-3.5 text-emerald-600" />
              <span>{lang === 'vi' ? 'Căn rộng cột / AutoFit' : 'Column Width / AutoFit'}</span>
            </button>
          </>
        )}

        {/* 4. FORMULAS / CÔNG THỨC */}
        {excelTab === 'formulas' && (
          <>
            {/* AutoSum Split Button (SUM / AVERAGE / COUNT / MAX / MIN) */}
            <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center rounded-md bg-[#0f764a] text-white">
                <button
                  type="button"
                  onClick={handleAutoSum}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 hover:bg-[#0b5c39] rounded-l-md text-xs font-semibold whitespace-nowrap"
                >
                  <Sigma className="w-3.5 h-3.5" />
                  <span>{t(lang, 'excelAutoSum')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowAutoSumMenu((v) => !v)}
                  className="px-1.5 py-1.5 border-l border-emerald-500/40 hover:bg-[#0b5c39] rounded-r-md"
                  title={lang === 'vi' ? 'Hàm thống kê nhanh' : 'Quick Aggregate'}
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>
              {showAutoSumMenu && (
                <div className="absolute left-0 top-full mt-1 z-50 w-44 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl py-1 text-xs text-slate-700 dark:text-slate-200">
                  {(
                    [
                      { fn: 'SUM', vi: 'Tổng (SUM)', en: 'Sum (SUM)' },
                      { fn: 'AVERAGE', vi: 'Trung bình (AVERAGE)', en: 'Average' },
                      { fn: 'COUNT', vi: 'Đếm số (COUNT)', en: 'Count Numbers' },
                      { fn: 'MAX', vi: 'Lớn nhất (MAX)', en: 'Max' },
                      { fn: 'MIN', vi: 'Nhỏ nhất (MIN)', en: 'Min' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.fn}
                      type="button"
                      onClick={() => {
                        handleQuickAggregate(item.fn);
                        setShowAutoSumMenu(false);
                      }}
                      className="w-full px-3 py-1.5 text-left hover:bg-emerald-50 dark:hover:bg-slate-800 font-medium"
                    >
                      {lang === 'vi' ? item.vi : item.en}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowCopilotModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 shadow-2xs"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Trợ lý Công thức AI' : 'AI Formula Copilot'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowFunctionLib((v) => !v)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 ${
                showFunctionLib
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Thư viện 100+ Hàm' : '100+ Functions'}</span>
            </button>

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />

            {[
              { label: 'AVERAGE', fn: '=AVERAGE(B2:B10)' },
              { label: 'DOCSO', fn: '=DOCSO(F7)' },
              { label: 'THUETNCN', fn: '=THUETNCN(F2)' },
              { label: 'VND2USD', fn: '=VND2USD(F2)' },
              { label: 'XLOOKUP', fn: '=XLOOKUP(A2,A2:A10,F2:F10,"Không thấy")' },
            ].map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={() => {
                  setCellRaw(anchorCell, q.fn);
                  setEditingCell(anchorCell);
                }}
                className="px-2 py-1 rounded-md text-xs font-mono font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 whitespace-nowrap shrink-0"
              >
                {q.label}
              </button>
            ))}

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />

            <button
              type="button"
              onClick={() => toggleShowFormulasRef.current()}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 ${
                activeSheet.showFormulas
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
              }`}
              title="Ctrl+`"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Hiện công thức' : 'Show Formulas'}</span>
            </button>

            <button
              type="button"
              onClick={() => setTraceMode((m) => (m === 'precedents' ? 'none' : 'precedents'))}
              className={`flex items-center gap-1 px-2 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 ${
                traceMode === 'precedents'
                  ? 'bg-blue-100 border-blue-500 text-blue-800 dark:bg-blue-950/60 dark:text-blue-200'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
              }`}
            >
              <GitBranch className="w-3.5 h-3.5 text-blue-600" />
              <span>{lang === 'vi' ? 'Truy vết nguồn' : 'Precedents'}</span>
            </button>

            <button
              type="button"
              onClick={() => setTraceMode((m) => (m === 'dependents' ? 'none' : 'dependents'))}
              className={`flex items-center gap-1 px-2 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 ${
                traceMode === 'dependents'
                  ? 'bg-violet-100 border-violet-500 text-violet-800 dark:bg-violet-950/60 dark:text-violet-200'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
              }`}
            >
              <GitBranch className="w-3.5 h-3.5 text-violet-600 rotate-180" />
              <span>{lang === 'vi' ? 'Ô phụ thuộc' : 'Dependents'}</span>
            </button>

            <button
              type="button"
              onClick={() => setNameHistoryTab('names')}
              className="flex items-center gap-1 px-2 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <Bookmark className="w-3.5 h-3.5 text-emerald-600" />
              <span>
                {lang === 'vi' ? 'Vùng đặt tên' : 'Names'}
                {Object.keys(activeSheet.namedRanges || {}).length > 0
                  ? ` (${Object.keys(activeSheet.namedRanges || {}).length})`
                  : ''}
              </span>
            </button>

            <button type="button" onClick={() => handleFill('down')} className="flex items-center gap-1 px-2 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0">
              <ArrowDown className="w-3.5 h-3.5 text-emerald-600" />
              <span>{lang === 'vi' ? 'Điền xuống' : 'Fill Down'}</span>
            </button>
            <button type="button" onClick={() => handleFill('right')} className="flex items-center gap-1 px-2 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0">
              <ArrowRight className="w-3.5 h-3.5 text-emerald-600" />
              <span>{lang === 'vi' ? 'Điền phải' : 'Fill Right'}</span>
            </button>
          </>
        )}

        {/* 5. DATA / DỮ LIỆU */}
        {excelTab === 'data' && (
          <>
            <button type="button" onClick={() => handleSortColumn('asc')} className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0">
              <ArrowDownAZ className="w-3.5 h-3.5 text-emerald-600" />
              <span>A → Z</span>
            </button>
            <button type="button" onClick={() => handleSortColumn('desc')} className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0">
              <ArrowUpZA className="w-3.5 h-3.5 text-emerald-600" />
              <span>Z → A</span>
            </button>
            <button
              type="button"
              onClick={() => setShowMultiSortModal(true)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-emerald-300 dark:border-emerald-700 bg-emerald-50/70 dark:bg-emerald-950/40 hover:bg-emerald-100 text-xs font-semibold text-emerald-800 dark:text-emerald-300 whitespace-nowrap shrink-0"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Sắp xếp nhiều cột' : 'Multi-Sort'}</span>
            </button>

            <div className="relative flex items-center shrink-0">
              <Filter className="w-3.5 h-3.5 text-slate-400 absolute left-2.5" />
              <input
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder={lang === 'vi' ? 'Lọc nhanh dòng...' : 'Filter rows...'}
                className="h-8 pl-8 pr-2.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 w-36 focus:outline-none focus:border-emerald-500"
              />
            </div>

            {activeColFilterCount > 0 && (
              <button
                type="button"
                onClick={() => updateActiveSheet((s) => ({ ...s, columnFilters: {} }))}
                className="px-2 py-1 rounded bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold whitespace-nowrap shrink-0"
              >
                ✕ {lang === 'vi' ? `Xóa ${activeColFilterCount} bộ lọc` : `Clear ${activeColFilterCount} filters`}
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowFilterViewsModal(true)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 ${
                activeSheet.activeFilterViewId
                  ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
              }`}
            >
              <Filter className="w-3.5 h-3.5 text-emerald-600" />
              <span>{lang === 'vi' ? 'Chế độ lọc riêng' : 'Filter Views'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const col = anchorCell.replace(/\d+$/, '') || 'A';
                updateActiveSheet((s) => {
                  const curr = s.slicerCols || [];
                  const exists = curr.includes(col);
                  return { ...s, slicerCols: exists ? curr.filter((c) => c !== col) : [...curr, col] };
                });
              }}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 ${
                (activeSheet.slicerCols || []).includes(anchorCell.replace(/\d+$/, ''))
                  ? 'bg-emerald-100 border-emerald-500 text-emerald-800'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-600" />
              <span>Slicer {anchorCell.replace(/\d+$/, '')}</span>
            </button>

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />

            <button
              type="button"
              onClick={() => setShowValidationModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <ListChecks className="w-3.5 h-3.5 text-emerald-600" />
              <span>{lang === 'vi' ? 'Ràng buộc / Dropdown' : 'Validation'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSmartCleanupModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-amber-300 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/40 hover:bg-amber-100 text-xs font-semibold text-amber-800 dark:text-amber-300 whitespace-nowrap shrink-0"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Dọn trùng & khoảng trắng' : 'Smart Cleanup'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowDataTools(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <Columns className="w-3.5 h-3.5 text-blue-600" />
              <span>{lang === 'vi' ? 'Tách cột / Flash Fill' : 'Text to Columns'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPowerCleanModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#0f764a] hover:bg-[#0b5c39] text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Power Clean & So sánh Sheet' : 'Power Clean & Diff'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowConsolidateModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-teal-300 dark:border-teal-700 bg-teal-50 dark:bg-teal-950/40 hover:bg-teal-100 text-teal-800 dark:text-teal-300 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Gom nhiều tệp / Sheet' : 'Consolidate'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowColumnStats((v) => !v)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 ${
                showColumnStats
                  ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5 text-emerald-600" />
              <span>{lang === 'vi' ? 'Thống kê cột' : 'Column Stats'}</span>
            </button>
          </>
        )}

        {/* 6. REVIEW / XEM LẠI */}
        {excelTab === 'review' && (
          <>
            <button
              type="button"
              onClick={() => setShowNoteModal(true)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold whitespace-nowrap shrink-0 ${
                activeSheet.notes?.[anchorCell]
                  ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
              }`}
            >
              <StickyNote className="w-3.5 h-3.5 text-amber-500" />
              <span>{lang === 'vi' ? 'Ghi chú / Nhận xét ô' : 'Cell Note'}</span>
            </button>

            <button
              type="button"
              onClick={() => setNotesProtectTab('notes')}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <StickyNote className="w-3.5 h-3.5 text-emerald-600" />
              <span>
                {lang === 'vi' ? 'Tất cả ghi chú' : 'All Notes'}
                {Object.keys(activeSheet.notes || {}).length > 0 ? ` (${Object.keys(activeSheet.notes || {}).length})` : ''}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setNameHistoryTab('history')}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <History className="w-3.5 h-3.5 text-blue-600" />
              <span>
                {lang === 'vi' ? 'Lịch sử chỉnh sửa ô' : 'Edit History'}
                {(activeSheet.editHistory || []).length > 0 ? ` (${activeSheet.editHistory?.length})` : ''}
              </span>
            </button>

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />

            <button
              type="button"
              onClick={() => setNotesProtectTab('protect')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold whitespace-nowrap shrink-0 ${
                activeSheet.protected
                  ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
              }`}
            >
              {activeSheet.protected ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              <span>{activeSheet.protected ? (lang === 'vi' ? 'Đang khóa trang tính' : 'Protected') : lang === 'vi' ? 'Bảo vệ Trang tính (Mật khẩu)' : 'Protect Sheet'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAesVaultModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 text-xs font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap shrink-0"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Mã hóa tệp AES-256' : 'AES-256 Vault Lock'}</span>
            </button>

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />

            {onCreateWordDoc && (
              <button
                type="button"
                disabled={exportingCrossApp !== null}
                onClick={handleExportExcelToWord}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                {exportingCrossApp === 'word' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
                <span>{lang === 'vi' ? 'Xuất báo cáo VinaDoc' : 'Export to VinaDoc'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowExecutiveKpiModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'KPI Dashboard Điều hành' : 'Executive KPI Dashboard'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSheetProMaxModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 text-xs font-semibold whitespace-nowrap shrink-0"
              title={lang === 'vi' ? '3 Kịch bản, Goal Seek, Kiểm toán Bảng tính & Chuẩn hóa Dữ liệu VN' : 'Scenario, Audit & Data Cleaning'}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Kịch bản, Kiểm toán & Làm sạch Pro' : 'Scenario, Audit & Clean Pro'}</span>
            </button>

            {onCreatePptDoc && (
              <button
                type="button"
                disabled={exportingCrossApp !== null}
                onClick={handleExportExcelToPpt}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-orange-200 dark:border-orange-800 bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 hover:bg-orange-100 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                {exportingCrossApp === 'ppt' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Presentation className="w-3.5 h-3.5" />}
                <span>{lang === 'vi' ? 'Chuyển sang VinaSlide' : 'Export to VinaSlide'}</span>
              </button>
            )}
          </>
        )}

        {/* 7. VIEW / HIỂN THỊ */}
        {excelTab === 'view' && (
          <>
            <button
              type="button"
              onClick={() => setShowFormulaBar((v) => !v)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 ${
                showFormulaBar
                  ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Thanh công thức' : 'Formula Bar'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowGridlines((v) => !v)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 ${
                showGridlines
                  ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Grid2x2 className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Đường lưới ô' : 'Gridlines'}</span>
            </button>

            <button
              type="button"
              onClick={() => updateActiveSheet((s) => ({ ...s, showDataBars: !s.showDataBars }))}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 ${
                activeSheet.showDataBars
                  ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Thanh dữ liệu (Data Bars)' : 'Data Bars'}</span>
            </button>

            <button
              type="button"
              onClick={() => updateActiveSheet((s) => ({ ...s, showHeadings: s.showHeadings === false }))}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 ${
                activeSheet.showHeadings !== false
                  ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <span>{lang === 'vi' ? 'Tiêu đề A,B,C' : 'Headings'}</span>
            </button>

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />

            {/* Freeze Panes Dropdown */}
            <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setShowFreezeMenu((v) => !v)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold whitespace-nowrap ${
                  freezeRowsCount > 0 || freezeColsCount > 0
                    ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Pin className="w-3.5 h-3.5" />
                <span>
                  {freezeRowsCount > 0 || freezeColsCount > 0
                    ? `${lang === 'vi' ? 'Đóng băng' : 'Frozen'} (${freezeRowsCount}H, ${freezeColsCount}C)`
                    : lang === 'vi' ? 'Đóng băng khung' : 'Freeze Panes'}
                </span>
                <ChevronDown className="w-3 h-3" />
              </button>
              {showFreezeMenu && (
                <div className="absolute left-0 top-full mt-1 z-50 w-56 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl py-1 text-xs text-slate-700 dark:text-slate-200">
                  <button
                    type="button"
                    onClick={() => {
                      const pos = parseCellRef(anchorCell);
                      if (pos) {
                        updateActiveSheet((s) => ({ ...s, freezeRow1: pos.row > 0, freezeRows: pos.row, freezeCols: pos.col }));
                        notify(lang === 'vi' ? `Đã đóng băng tại ô ${anchorCell}!` : `Frozen at ${anchorCell}!`);
                      }
                      setShowFreezeMenu(false);
                    }}
                    className="w-full px-3 py-1.5 hover:bg-emerald-50 dark:hover:bg-slate-800 text-left font-medium"
                  >
                    {lang === 'vi' ? `Đóng băng tại ô ${anchorCell}` : `Freeze at ${anchorCell}`}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      updateActiveSheet((s) => ({ ...s, freezeRow1: true, freezeRows: 1, freezeCols: 0 }));
                      notify(lang === 'vi' ? 'Đã đóng băng Hàng tiêu đề 1!' : 'Frozen top row!');
                      setShowFreezeMenu(false);
                    }}
                    className="w-full px-3 py-1.5 hover:bg-emerald-50 dark:hover:bg-slate-800 text-left"
                  >
                    {lang === 'vi' ? 'Đóng băng Hàng 1 (Top Row)' : 'Freeze Top Row'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      updateActiveSheet((s) => ({ ...s, freezeRow1: false, freezeRows: 0, freezeCols: 1 }));
                      notify(lang === 'vi' ? 'Đã đóng băng Cột A!' : 'Frozen Column A!');
                      setShowFreezeMenu(false);
                    }}
                    className="w-full px-3 py-1.5 hover:bg-emerald-50 dark:hover:bg-slate-800 text-left"
                  >
                    {lang === 'vi' ? 'Đóng băng Cột A (First Col)' : 'Freeze First Column'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      updateActiveSheet((s) => ({ ...s, freezeRow1: false, freezeRows: 0, freezeCols: 0 }));
                      notify(lang === 'vi' ? 'Đã bỏ đóng băng khung!' : 'Unfrozen panes!');
                      setShowFreezeMenu(false);
                    }}
                    className="w-full px-3 py-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 text-left border-t border-slate-100 dark:border-slate-800 mt-1"
                  >
                    {lang === 'vi' ? 'Bỏ đóng băng tất cả' : 'Unfreeze Panes'}
                  </button>
                </div>
              )}
            </div>

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />

            <div className="flex items-center gap-1 shrink-0">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 px-1">
                {lang === 'vi' ? 'Thu phóng:' : 'Zoom:'}
              </span>
              {[80, 90, 100, 115, 125].map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => setGridZoom(z)}
                  className={`px-2 py-1 rounded text-xs font-mono tabular-nums transition-colors ${
                    gridZoom === z
                      ? 'bg-[#0f764a] text-white font-bold'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {z}%
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setIsFullscreenGrid((v) => !v)}
              className={`ml-auto flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold whitespace-nowrap shrink-0 ${
                isFullscreenGrid
                  ? 'border-emerald-500 bg-emerald-600 text-white'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
              }`}
            >
              {isFullscreenGrid ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span>{isFullscreenGrid ? (lang === 'vi' ? 'Thu gọn' : 'Exit Full') : lang === 'vi' ? 'Toàn màn hình' : 'Fullscreen'}</span>
            </button>
          </>
        )}

        {/* 8. TOOLS / CÔNG CỤ */}
        {excelTab === 'tools' && (
          <>
            <button
              type="button"
              onClick={() => setShowOcrModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Quét 1 hóa đơn AI' : 'AI Receipt OCR'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowBatchInvoiceModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#0f764a] hover:bg-[#0b5c39] text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Quét nhiều hóa đơn (1–12 ảnh)' : 'Batch Invoice OCR'}</span>
            </button>

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />

            <button
              type="button"
              onClick={() => setShowVnCalcModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 hover:bg-emerald-100 text-xs font-semibold text-emerald-800 dark:text-emerald-300 whitespace-nowrap shrink-0"
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Tính Lương Gross–Net & Lãi vay' : 'Salary & Loan Calc'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowFinanceToolkit(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 text-xs font-semibold text-blue-700 dark:text-blue-300 whitespace-nowrap shrink-0"
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Lịch vay & Đối chiếu 2 Sheet' : 'Loan & Recon'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowVietQrModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 text-xs font-semibold text-blue-700 dark:text-blue-300 whitespace-nowrap shrink-0"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>VietQR &amp; Barcode</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPdfStudioModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-xs font-semibold text-rose-700 dark:text-rose-300 whitespace-nowrap shrink-0"
            >
              <FileStack className="w-3.5 h-3.5" />
              <span>VinaPDF Studio</span>
            </button>

            <button
              type="button"
              onClick={() => setShowVnEncodingModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <Languages className="w-3.5 h-3.5 text-blue-600" />
              <span>{lang === 'vi' ? 'Chuyển mã TCVN3/VNI' : 'VN Encoding'}</span>
            </button>

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />

            <button type="button" onClick={handleExportPdf} className="flex items-center gap-1 px-2 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0">
              <Download className="w-3.5 h-3.5" />
              <span>PDF</span>
            </button>
            <button type="button" onClick={exportCsv} className="flex items-center gap-1 px-2 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0">
              <span>CSV</span>
            </button>
          </>
        )}

        {/* 9. PRO / NÂNG CAO */}
        {excelTab === 'pro' && (
          <>
            <button
              type="button"
              onClick={() => setShowProToolkitModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0f764a] hover:bg-[#0b5c39] text-white text-xs font-semibold whitespace-nowrap shrink-0"
              title="Paste Special, Tách cột, Table Styles, Auto-Subtotal & In vừa 1 trang"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'VinaSheet Pro Toolkit' : 'VinaSheet Pro Toolkit'}</span>
            </button>

            <button
              type="button"
              onClick={() => setWhatIfTab('goalseek')}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Goal Seek · 3 Kịch bản · Quét lỗi' : 'Goal Seek · What-If · Audit'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowGoalSeek(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 text-xs font-semibold text-emerald-800 dark:text-emerald-300 whitespace-nowrap shrink-0"
            >
              <Target className="w-3.5 h-3.5" />
              <span>Goal Seek nhanh</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCalcGoalSeekModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <Calculator className="w-3.5 h-3.5 text-emerald-600" />
              <span>{lang === 'vi' ? 'Solver What-If' : 'What-If Solver'}</span>
            </button>

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />

            <button
              type="button"
              onClick={() => {
                if (recordingMacro) {
                  setRecordingMacro(false);
                  notify(
                    lang === 'vi'
                      ? `Đã dừng ghi Macro (${macroSteps.length} bước).`
                      : `Stopped Macro (${macroSteps.length} steps).`
                  );
                } else {
                  setMacroSteps([]);
                  setRecordingMacro(true);
                  notify(lang === 'vi' ? 'Đang ghi Macro tự động hóa...' : 'Recording Macro...');
                }
              }}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-xs font-semibold whitespace-nowrap shrink-0 ${
                recordingMacro
                  ? 'border-rose-500 bg-rose-50 text-rose-700'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
              }`}
            >
              <CircleDot className="w-3.5 h-3.5 text-rose-600" />
              <span>{recordingMacro ? (lang === 'vi' ? 'Dừng ghi Macro' : 'Stop Macro') : (lang === 'vi' ? 'Ghi Macro' : 'Record Macro')}</span>
            </button>

            {macroSteps.length > 0 && !recordingMacro && (
              <button
                type="button"
                onClick={playExcelMacro}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>
                  {lang === 'vi' ? `Phát Macro (${macroSteps.length})` : `Run Macro (${macroSteps.length})`}
                </span>
              </button>
            )}

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />

            <select
              aria-label="VN Financial Templates"
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) applyVnTemplate(e.target.value);
                e.target.value = '';
              }}
              className="h-8 px-2.5 text-xs font-semibold rounded-md border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 shrink-0"
            >
              <option value="">{lang === 'vi' ? '+ Nạp nhanh 8 Mẫu Bảng tính Pro...' : '+ 8 Pro Sheet Templates...'}</option>
              <option value="vn_payroll">Bảng lương BHXH &amp; Thuế TNCN 7 bậc</option>
              <option value="vn_cashflow">Báo cáo Dòng tiền &amp; P&amp;L 4 Quý</option>
              <option value="vn_inventory">Quản lý Xuất–Nhập–Tồn &amp; Cảnh báo Kho</option>
              <option value="vn_kpi_sales">Bảng KPI Doanh số &amp; Hoa hồng Sales</option>
              <option value="vn_depreciation">Lịch Khấu hao TSCĐ (TT 45/BTC)</option>
              <option value="vn_invoice">Hóa đơn VAT &amp; Hàm =DOCSO()</option>
              <option value="vn_student_budget">Quản lý Chi tiêu Sinh viên 50/30/20</option>
              <option value="vn_student_gpa">Bảng tính Điểm GPA Đại học (Hệ 4)</option>
            </select>
          </>
        )}
        <div className="hidden md:flex items-center gap-1 ml-auto pl-2">
          <button
            type="button"
            onClick={toggleRibbonPin}
            title={ribbonPinned ? 'Bỏ neo' : 'Neo thanh công cụ cố định'}
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold ${
              ribbonPinned
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {ribbonPinned ? <Pin className="w-3 h-3" /> : <PinOff className="w-3 h-3" />}
            <span>{ribbonPinned ? (lang === 'vi' ? 'Đang neo' : 'Pinned') : (lang === 'vi' ? 'Neo' : 'Pin')}</span>
          </button>
          <button
            type="button"
            onClick={toggleManualRibbonCollapse}
            title={lang === 'vi' ? 'Thu gọn thanh Ribbon (Ctrl+F1)' : 'Collapse Ribbon (Ctrl+F1)'}
            className="p-0.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ChevronDown className="w-3.5 h-3.5 rotate-180" />
          </button>
        </div>
      </div>
      </div>
      </div>
      )}

      {/* Categorized 100+ Functions Library & Cross-Sheet Formula Builder */}
      {showFunctionLib && (
        <FormulaCatalogPanel
          lang={lang}
          anchorCell={anchorCell}
          sheets={payload.sheets}
          activeSheetId={activeSheet.id}
          onInsertFormula={(formula) => {
            setCellRaw(anchorCell, formula);
            setEditingCell(anchorCell);
            setShowFunctionLib(false);
          }}
          onClose={() => setShowFunctionLib(false)}
        />
      )}

      {/* Formula Bar with Interactive Name Box, AutoSum Dropdown & Expand Toggle */}
      {showFormulaBar && (
      <div
        className={`relative flex ${formulaBarExpanded ? 'items-start' : 'items-center'} gap-1.5 px-1.5 sm:px-2 py-1 bg-[#f5f6f8] dark:bg-slate-900 border-b border-slate-300/90 dark:border-slate-800 w-full max-w-full shrink-0`}
        onClick={() => { if (showFormulaBarSumMenu) setShowFormulaBarSumMenu(false); }}
      >
        <input
          type="text"
          aria-label="Name Box"
          value={nameBoxDraft}
          onFocus={() => setNameBoxEditing(true)}
          onBlur={() => {
            setNameBoxEditing(false);
            setNameBoxDraft(selectionLabel);
          }}
          onChange={(e) => setNameBoxDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              handleNameBoxCommit(nameBoxDraft);
              setNameBoxEditing(false);
              (e.target as HTMLInputElement).blur();
            } else if (e.key === 'Escape') {
              setNameBoxDraft(selectionLabel);
              setNameBoxEditing(false);
              (e.target as HTMLInputElement).blur();
            }
          }}
          title={lang === 'vi' ? 'Hộp Tên — nhập tọa độ ô (VD: G12, A1:D10) hoặc Tên vùng rồi nhấn Enter' : 'Name Box — type cell/range and press Enter'}
          className="w-20 sm:w-28 h-[24px] px-1.5 sm:px-2 text-[11.5px] font-mono font-semibold text-left rounded-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 tabular-nums shrink-0 focus:outline-none focus:ring-1 focus:ring-[#0f764a]"
        />
        <div className="h-[18px] w-px bg-slate-300 dark:bg-slate-700 shrink-0" />
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setCellRaw(anchorCell, '');
              setEditingCell(null);
            }}
            className="p-1 text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-sm"
            title={lang === 'vi' ? 'Xóa nội dung ô hiện tại' : 'Clear Cell'}
          >
            <X className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setEditingCell(null)}
            className="p-1 text-slate-500 hover:text-[#0f764a] hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded-sm"
            title={lang === 'vi' ? 'Xác nhận công thức (Enter)' : 'Confirm (Enter)'}
          >
            <Check className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowFunctionLib((v) => !v)}
            className={`px-1.5 h-[24px] text-[12px] font-serif italic font-bold rounded-sm transition-colors ${
              showFunctionLib
                ? 'bg-emerald-100 text-[#0f764a] dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'text-[#0f764a] dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50'
            }`}
            title={lang === 'vi' ? 'Chèn hàm từ thư viện 100+ hàm' : 'Insert Function'}
          >
            fx
          </button>
          {/* AutoSum Split Dropdown */}
          <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
            <div className="inline-flex items-center rounded-sm hover:bg-slate-200/80 dark:hover:bg-slate-800">
              <button
                type="button"
                onClick={handleAutoSum}
                className="px-1 h-[24px] inline-flex items-center justify-center text-slate-700 dark:text-slate-200 hover:text-[#0f764a]"
                title={lang === 'vi' ? 'Tự động tính Tổng (SUM)' : 'AutoSum (SUM)'}
              >
                <Sigma className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowFormulaBarSumMenu((v) => !v)}
                className="px-0.5 h-[24px] inline-flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white"
                title={lang === 'vi' ? 'Chọn hàm thống kê nhanh' : 'Quick aggregate function'}
              >
                <ChevronDown className="w-2.5 h-2.5" />
              </button>
            </div>
            {showFormulaBarSumMenu && (
              <div className="absolute left-0 top-full mt-1 z-[120] w-44 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl py-1 text-xs text-slate-700 dark:text-slate-200">
                {(
                  [
                    { fn: 'SUM', vi: 'Tổng (SUM)', en: 'Sum (SUM)' },
                    { fn: 'AVERAGE', vi: 'Trung bình (AVERAGE)', en: 'Average' },
                    { fn: 'COUNT', vi: 'Đếm số (COUNT)', en: 'Count' },
                    { fn: 'MAX', vi: 'Lớn nhất (MAX)', en: 'Max' },
                    { fn: 'MIN', vi: 'Nhỏ nhất (MIN)', en: 'Min' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.fn}
                    type="button"
                    onClick={() => {
                      handleQuickAggregate(item.fn);
                      setShowFormulaBarSumMenu(false);
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-emerald-50 dark:hover:bg-slate-800 font-medium"
                  >
                    {lang === 'vi' ? item.vi : item.en}
                  </button>
                ))}
              </div>
            )}
          </div>
          <span className="px-1 text-[12px] font-mono text-slate-500 dark:text-slate-400 select-none">=</span>
        </div>
        {formulaBarExpanded ? (
          <textarea
            rows={3}
            value={selectedRaw}
            onFocus={() => setFormulaBarFocused(true)}
            onBlur={() => setTimeout(() => setFormulaBarFocused(false), 180)}
            onChange={(e) => setCellRaw(anchorCell, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                setFormulaBarFocused(false);
                (e.target as HTMLTextAreaElement).blur();
              }
            }}
            placeholder={
              lang === 'vi'
                ? 'Nhập giá trị hoặc công thức (=SUM, =DOCSO, =XLOOKUP, =Sheet2!B2...)'
                : 'Enter value or formula (=SUM, =DOCSO, =XLOOKUP, =Sheet2!B2...)'
            }
            className="flex-1 min-w-0 px-2 py-1 text-xs font-mono rounded-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#0f764a] resize-y"
          />
        ) : (
          <input
            type="text"
            value={selectedRaw}
            onFocus={() => setFormulaBarFocused(true)}
            onBlur={() => setTimeout(() => setFormulaBarFocused(false), 180)}
            onChange={(e) => setCellRaw(anchorCell, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                setFormulaBarFocused(false);
                (e.target as HTMLInputElement).blur();
              }
            }}
            placeholder={
              lang === 'vi'
                ? 'Nhập giá trị hoặc công thức (=SUM, =DOCSO, =XLOOKUP, =Sheet2!B2...)'
                : 'Enter value or formula (=SUM, =DOCSO, =XLOOKUP, =Sheet2!B2...)'
            }
            className="flex-1 min-w-0 h-[24px] px-2 text-xs font-mono rounded-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#0f764a]"
          />
        )}
        <button
          type="button"
          onClick={() => setFormulaBarExpanded((v) => !v)}
          title={formulaBarExpanded ? (lang === 'vi' ? 'Thu gọn thanh công thức' : 'Collapse formula bar') : (lang === 'vi' ? 'Mở rộng thanh công thức nhiều dòng' : 'Expand formula bar')}
          className="h-[24px] w-[22px] inline-flex items-center justify-center rounded-sm text-slate-500 hover:bg-slate-200/80 dark:hover:bg-slate-800 shrink-0"
        >
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${formulaBarExpanded ? 'rotate-180' : ''}`} />
        </button>
        {formulaBarFocused && selectedRaw.startsWith('=') && (() => {
          const matchToken = selectedRaw.slice(1).match(/([A-Z_]+)$/i)?.[1]?.toUpperCase() || '';
          const matches = EXCEL_FUNCTION_CATALOG.filter((fn) =>
            matchToken ? fn.name.toUpperCase().includes(matchToken) : true
          ).slice(0, 7);
          if (matches.length === 0) return null;
          return (
            <div className="absolute left-28 right-4 top-full mt-0.5 z-50 bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-800 rounded-lg shadow-xl overflow-hidden text-xs">
              <div className="px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/50 border-b border-emerald-200 dark:border-emerald-900 text-[10px] font-semibold text-emerald-800 dark:text-emerald-300">
                Gợi ý hàm nâng cao &amp; Việt hóa (bấm để chèn nhanh vào {anchorCell})
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-52 overflow-y-auto">
                {matches.map((fn) => (
                  <button
                    key={fn.name}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setCellRaw(anchorCell, fn.syntax);
                      setFormulaBarFocused(false);
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-emerald-50/70 dark:hover:bg-emerald-950/40 flex items-center justify-between gap-3"
                  >
                    <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 shrink-0">{fn.syntax}</span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{fn.descVi}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })()}
      </div>
      )}

      {/* Visual Color-Coded Formula Reference Legend Strip */}
      {selectedRaw.startsWith('=') && (() => {
        const refPalette = ['#2563eb', '#dc2626', '#7c3aed', '#059669', '#d97706'];
        const refs = Array.from(new Set(extractFormulaReferences(selectedRaw, activeSheet.namedRanges))).slice(0, 8);
        if (refs.length === 0) return null;
        return (
          <div className="flex items-center gap-1.5 px-2.5 py-0.5 bg-slate-50/90 dark:bg-slate-900/80 border-b border-slate-200/90 dark:border-slate-800 text-[10.5px] overflow-x-auto no-scrollbar shrink-0">
            <span className="font-semibold text-slate-500 dark:text-slate-400 shrink-0">
              {lang === 'vi' ? 'Tham chiếu công thức:' : 'Refs:'}
            </span>
            {refs.map((refKey, i) => {
              const color = refPalette[i % refPalette.length];
              const ev = evaluatedMap[refKey];
              const preview = ev !== undefined && ev !== '' ? (typeof ev === 'number' ? ev.toLocaleString('vi-VN', { maximumFractionDigits: 2 }) : String(ev).slice(0, 18)) : 'trống';
              return (
                <button
                  key={refKey}
                  type="button"
                  onClick={() => selectSingleCell(refKey)}
                  style={{ borderColor: color, color }}
                  className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-sm border bg-white dark:bg-slate-800 font-mono hover:opacity-80 shrink-0"
                  title={lang === 'vi' ? `Nhấn để nhảy tới ô ${refKey}` : `Jump to ${refKey}`}
                >
                  <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                  <span className="font-bold">{refKey}</span>
                  <span className="text-slate-500 dark:text-slate-400">= {preview}</span>
                </button>
              );
            })}
          </div>
        );
      })()}

      {/* Live Multi-Cell Selection Action & Summary Strip (Appears automatically when >= 2 cells are highlighted) */}
      {selectedRangeCells.length >= 2 && (
        <div className="flex items-center justify-between gap-3 px-3 py-1 bg-emerald-50/80 dark:bg-emerald-950/35 border-b border-emerald-200/80 dark:border-emerald-900/60 text-[11px] overflow-x-auto no-scrollbar shrink-0">
          <div className="flex items-center gap-3 whitespace-nowrap text-emerald-950 dark:text-emerald-200 tabular-nums">
            <span className="font-bold font-mono">{selectionLabel}</span>
            <span aria-hidden="true" className="text-emerald-300 dark:text-emerald-800">·</span>
            <span>
              {lang === 'vi' ? 'Đếm' : 'Count'}: <strong>{selectionStats.count}</strong>
            </span>
            {selectionStats.numCount > 0 && (
              <>
                <span aria-hidden="true" className="text-emerald-300 dark:text-emerald-800">·</span>
                <span>
                  SUM: <strong>{selectionStats.sum.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}</strong>
                </span>
                <span aria-hidden="true" className="text-emerald-300 dark:text-emerald-800">·</span>
                <span>
                  AVG: <strong>{selectionStats.avg.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}</strong>
                </span>
                <span aria-hidden="true" className="text-emerald-300 dark:text-emerald-800">·</span>
                <span>
                  MAX: <strong>{selectionStats.max.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}</strong>
                </span>
              </>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => updateRangeStyle({ bold: !selectedStyle.bold })}
              className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 font-bold hover:bg-emerald-100/70"
              title="In đậm vùng chọn"
            >
              B
            </button>
            <button
              type="button"
              onClick={() => updateRangeStyle({ format: 'vnd', align: 'right' })}
              className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 font-semibold hover:bg-emerald-100/70 whitespace-nowrap"
            >
              ₫ VND
            </button>
            <button
              type="button"
              onClick={() => updateRangeStyle({ format: 'percent', align: 'right' })}
              className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 font-semibold hover:bg-emerald-100/70"
            >
              %
            </button>
            <button
              type="button"
              onClick={() => updateRangeStyle({ bg: '#ecfdf5' })}
              className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 font-semibold hover:bg-emerald-100/70 whitespace-nowrap"
            >
              {lang === 'vi' ? 'Tô nổi bật' : 'Highlight'}
            </button>
            <button
              type="button"
              onClick={handleRunFlashFill}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-700 text-white font-bold hover:bg-emerald-800 whitespace-nowrap"
            >
              <Zap className="w-3 h-3" />
              <span>Flash Fill</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content Split: Grid + Chart / AI Panel */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
          {/* Interactive Chart Studio Drawer */}
          {showChartPanel && (
            <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 p-4 shrink-0">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <input
                    value={chartCfg.title || ''}
                    onChange={(e) =>
                      commitChange({
                        ...payload,
                        chartConfig: { ...chartCfg, title: e.target.value },
                      })
                    }
                    placeholder={lang === 'vi' ? 'Tiêu đề biểu đồ...' : 'Chart title...'}
                    className="w-40 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold text-slate-800 dark:text-slate-100"
                  />
                  <select
                    value={chartCfg.type}
                    onChange={(e) => {
                      const nextType = e.target.value as NonNullable<ExcelPayload['chartConfig']>['type'];
                      commitChange({
                        ...payload,
                        chartConfig: {
                          ...chartCfg,
                          type: nextType,
                          secondaryCol:
                            (nextType === 'combo' || nextType === 'stacked_bar') && !chartCfg.secondaryCol
                              ? colIndexToLetter(Math.min(COLS_COUNT - 1, (parseCellRef(`${chartCfg.valueCol}1`)?.col ?? 1) + 1))
                              : chartCfg.secondaryCol,
                        },
                      });
                    }}
                    className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                  >
                    <option value="bar">{lang === 'vi' ? 'Biểu đồ Cột (Bar)' : 'Bar Chart'}</option>
                    <option value="stacked_bar">{lang === 'vi' ? 'Cột chồng (Stacked Bar)' : 'Stacked Bar'}</option>
                    <option value="line">{lang === 'vi' ? 'Biểu đồ Đường (Line)' : 'Line Chart'}</option>
                    <option value="combo">{lang === 'vi' ? 'Kết hợp (Cột + Đường 2 trục)' : 'Combo (Dual Y-Axis)'}</option>
                    <option value="area">{lang === 'vi' ? 'Biểu đồ Miền (Area)' : 'Area Chart'}</option>
                    <option value="pie">{lang === 'vi' ? 'Biểu đồ Tròn (Pie)' : 'Pie Chart'}</option>
                    <option value="donut">{lang === 'vi' ? 'Biểu đồ Vành khuyên (Donut)' : 'Donut Chart'}</option>
                    <option value="scatter">{lang === 'vi' ? 'Biểu đồ Phân tán (Scatter XY)' : 'Scatter XY'}</option>
                  </select>
                  <span className="text-slate-500">{lang === 'vi' ? 'Cột nhãn:' : 'Label:'}</span>
                  <input
                    value={chartCfg.labelCol}
                    onChange={(e) =>
                      commitChange({
                        ...payload,
                        chartConfig: { ...chartCfg, labelCol: e.target.value.toUpperCase().slice(0, 1) || 'A' },
                      })
                    }
                    className="w-10 px-1.5 py-1 text-center font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <span className="text-slate-500">{lang === 'vi' ? 'Cột số 1:' : 'Val 1:'}</span>
                  <input
                    value={chartCfg.valueCol}
                    onChange={(e) =>
                      commitChange({
                        ...payload,
                        chartConfig: { ...chartCfg, valueCol: e.target.value.toUpperCase().slice(0, 1) || 'B' },
                      })
                    }
                    className="w-10 px-1.5 py-1 text-center font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  {(chartCfg.type === 'combo' || chartCfg.type === 'stacked_bar') && (
                    <>
                      <span className="text-slate-500">{lang === 'vi' ? 'Cột số 2:' : 'Val 2:'}</span>
                      <input
                        value={chartCfg.secondaryCol || 'C'}
                        onChange={(e) =>
                          commitChange({
                            ...payload,
                            chartConfig: { ...chartCfg, secondaryCol: e.target.value.toUpperCase().slice(0, 1) || 'C' },
                          })
                        }
                        className="w-10 px-1.5 py-1 text-center font-mono rounded border border-blue-300 dark:border-blue-700 bg-white dark:bg-slate-800"
                      />
                    </>
                  )}
                  <span className="text-slate-500">{lang === 'vi' ? 'Hàng:' : 'Rows:'}</span>
                  <input
                    type="number"
                    min={1}
                    max={rowCount}
                    value={chartCfg.startRow}
                    onChange={(e) =>
                      commitChange({
                        ...payload,
                        chartConfig: { ...chartCfg, startRow: Math.max(1, Number(e.target.value)) },
                      })
                    }
                    className="w-12 px-1.5 py-1 text-center font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <span>–</span>
                  <input
                    type="number"
                    min={1}
                    max={rowCount}
                    value={chartCfg.endRow}
                    onChange={(e) =>
                      commitChange({
                        ...payload,
                        chartConfig: { ...chartCfg, endRow: Math.max(1, Number(e.target.value)) },
                      })
                    }
                    className="w-12 px-1.5 py-1 text-center font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  {chartCfg.type !== 'pie' && chartCfg.type !== 'donut' && chartCfg.type !== 'scatter' && (
                    <label className="flex items-center gap-1 cursor-pointer select-none px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                      <input
                        type="checkbox"
                        checked={!!chartCfg.showTrendline}
                        onChange={(e) =>
                          commitChange({
                            ...payload,
                            chartConfig: { ...chartCfg, showTrendline: e.target.checked },
                          })
                        }
                        className="accent-rose-600"
                      />
                      <span>{lang === 'vi' ? 'Đường xu hướng' : 'Trendline'}</span>
                    </label>
                  )}
                  <button
                    type="button"
                    onClick={applySelectionToChart}
                    className="px-2.5 py-1 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-medium hover:bg-emerald-100"
                  >
                    {lang === 'vi' ? 'Dùng vùng đang chọn' : 'Use Selection'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleExportChartPng()}
                    className="flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 font-medium"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{lang === 'vi' ? 'Tải PNG' : 'PNG'}</span>
                  </button>
                </div>
                <button type="button" onClick={() => setShowChartPanel(false)} className="text-slate-400 hover:text-slate-700">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div ref={chartContainerRef} className="h-60 w-full bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-3 flex flex-col">
                {chartCfg.title && (
                  <div className="text-xs font-bold text-center text-slate-800 dark:text-slate-100 mb-1 shrink-0">
                    {chartCfg.title}
                  </div>
                )}
                {chartData.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
                    {lang === 'vi' ? 'Chưa có dữ liệu số trong vùng cột đã chọn.' : 'No numeric data in selected range.'}
                  </div>
                ) : (
                  <div className="flex-1 min-h-0">
                  <ResponsiveContainer width="100%" height="100%">
                    {chartCfg.type === 'combo' ? (
                      <ComposedChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                        <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} stroke="#1d4ed8" />
                        <Tooltip formatter={(v) => Number(v).toLocaleString('vi-VN')} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar yAxisId="left" dataKey="value" name={`Cột ${chartCfg.valueCol}`} fill="#059669" radius={[4, 4, 0, 0]} />
                        <Line yAxisId="right" type="monotone" dataKey="secondary" name={`Cột ${chartCfg.secondaryCol || 'C'}`} stroke="#1d4ed8" strokeWidth={2.5} dot={{ r: 4 }} />
                        {chartCfg.showTrendline && (
                          <Line yAxisId="left" type="linear" dataKey="trend" name="Xu hướng" stroke="#dc2626" strokeWidth={2} strokeDasharray="5 5" dot={false} />
                        )}
                      </ComposedChart>
                    ) : chartCfg.type === 'stacked_bar' ? (
                      <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip formatter={(v) => Number(v).toLocaleString('vi-VN')} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar dataKey="value" stackId="a" name={`Cột ${chartCfg.valueCol}`} fill="#059669" />
                        <Bar dataKey="secondary" stackId="a" name={`Cột ${chartCfg.secondaryCol || 'C'}`} fill="#2563eb" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    ) : chartCfg.type === 'bar' ? (
                      chartCfg.showTrendline ? (
                        <ComposedChart data={chartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip formatter={(v) => Number(v).toLocaleString('vi-VN')} />
                          <Legend wrapperStyle={{ fontSize: 11 }} />
                          <Bar dataKey="value" name={`Cột ${chartCfg.valueCol}`} fill="#059669" radius={[4, 4, 0, 0]} />
                          <Line type="linear" dataKey="trend" name="Xu hướng tuyến tính" stroke="#dc2626" strokeWidth={2} strokeDasharray="5 5" dot={false} />
                        </ComposedChart>
                      ) : (
                        <BarChart data={chartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip formatter={(v) => Number(v).toLocaleString('vi-VN')} />
                          <Bar dataKey="value" fill="#059669" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      )
                    ) : chartCfg.type === 'line' ? (
                      <LineChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip formatter={(v) => Number(v).toLocaleString('vi-VN')} />
                        <Line type="monotone" dataKey="value" name={`Cột ${chartCfg.valueCol}`} stroke="#1d4ed8" strokeWidth={2.5} dot={{ r: 4 }} />
                        {chartCfg.showTrendline && (
                          <Line type="linear" dataKey="trend" name="Xu hướng" stroke="#dc2626" strokeWidth={2} strokeDasharray="5 5" dot={false} />
                        )}
                      </LineChart>
                    ) : chartCfg.type === 'area' ? (
                      <AreaChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip formatter={(v) => Number(v).toLocaleString('vi-VN')} />
                        <Area type="monotone" dataKey="value" stroke="#059669" fill="#a7f3d0" fillOpacity={0.5} />
                      </AreaChart>
                    ) : chartCfg.type === 'scatter' ? (
                      <ScatterChart>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis type="number" dataKey="xIndex" name="STT" tick={{ fontSize: 11 }} />
                        <YAxis type="number" dataKey="value" name={`Cột ${chartCfg.valueCol}`} tick={{ fontSize: 11 }} />
                        <Tooltip cursor={{ strokeDasharray: '3 3' }} formatter={(v) => Number(v).toLocaleString('vi-VN')} />
                        <Scatter name={`Cột ${chartCfg.valueCol}`} data={chartData} fill="#059669" />
                      </ScatterChart>
                    ) : (
                      <PieChart>
                        <Tooltip formatter={(v) => Number(v).toLocaleString('vi-VN')} />
                        <Pie
                          data={chartData}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={chartCfg.type === 'donut' ? 42 : 0}
                          outerRadius={76}
                          label
                        >
                          {chartData.map((_, idx) => (
                            <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                          ))}
                        </Pie>
                      </PieChart>
                    )}
                  </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* B2. Formula Auditing Status Strip */}
          {(traceMode !== 'none' || activeSheet.showFormulas) && (
            <div className="px-3 py-1.5 bg-blue-50 dark:bg-blue-950/40 border-b border-blue-200 dark:border-blue-900 flex flex-wrap items-center justify-between gap-2 text-xs text-blue-800 dark:text-blue-200 shrink-0">
              <div className="flex flex-wrap items-center gap-3">
                {activeSheet.showFormulas && (
                  <span className="font-semibold">
                    👁️ Đang hiển thị công thức gốc (nhấn Ctrl+` để tắt)
                  </span>
                )}
                {traceMode === 'precedents' && (
                  <span>
                    🔵 Truy vết nguồn của <strong>{anchorCell}</strong>: tìm thấy{' '}
                    <strong>{auditHighlights.precedents.size}</strong> ô tham chiếu
                  </span>
                )}
                {traceMode === 'dependents' && (
                  <span>
                    🟣 Ô phụ thuộc vào <strong>{anchorCell}</strong>: tìm thấy{' '}
                    <strong>{auditHighlights.dependents.size}</strong> ô công thức sử dụng ô này
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {traceMode !== 'none' && (
                  <button
                    type="button"
                    onClick={() => setTraceMode('none')}
                    className="px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-blue-300 text-[11px] font-semibold"
                  >
                    Tắt truy vết
                  </button>
                )}
              </div>
            </div>
          )}

          {/* B4. Interactive Visual Slicers Bar */}
          {(activeSheet.slicerCols || []).length > 0 && (
            <div className="px-3 py-2 bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-start gap-3 shrink-0">
              {(activeSheet.slicerCols || []).map((colLetter) => {
                const counts = getUniqueColValues(colLetter);
                const entries = Array.from(counts.entries());
                const headerLabel = String(evaluatedMap[`${colLetter}1`] || `Cột ${colLetter}`);
                const excluded = new Set(activeSheet.columnFilters?.[colLetter]?.excludedValues || []);
                return (
                  <div
                    key={colLetter}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xs min-w-[200px] max-w-md"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1">
                        <SlidersHorizontal className="w-3 h-3 text-emerald-600" />
                        <span>
                          {headerLabel} ({colLetter})
                        </span>
                      </span>
                      <div className="flex items-center gap-1.5">
                        {excluded.size > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateActiveSheet((s) => {
                                const next = { ...(s.columnFilters || {}) };
                                delete next[colLetter];
                                return { ...s, columnFilters: next };
                              })
                            }
                            className="text-[10px] text-emerald-600 font-semibold hover:underline"
                          >
                            Bỏ lọc
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveSheet((s) => ({
                              ...s,
                              slicerCols: (s.slicerCols || []).filter((c) => c !== colLetter),
                            }))
                          }
                          className="text-slate-400 hover:text-rose-500"
                          title="Đóng Slicer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {entries.slice(0, 14).map(([val, cnt]) => {
                        const isSelected = !excluded.has(val);
                        return (
                          <button
                            key={val}
                            type="button"
                            onClick={() => toggleSlicerOption(colLetter, val)}
                            className={`px-2 py-0.5 rounded text-[11px] font-medium border transition-colors ${
                              isSelected
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-slate-100 dark:bg-slate-900 text-slate-500 border-slate-200 dark:border-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            {val || '(Trống)'} <span className="opacity-75">({cnt})</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Collapsible Row Groups Quick Bar */}
          {(activeSheet.rowGroups || []).length > 0 && (
            <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="font-semibold text-slate-500 flex items-center gap-1">
                <FolderMinus className="w-3.5 h-3.5 text-emerald-600" />
                <span>{lang === 'vi' ? 'Nhóm dòng:' : 'Row Groups:'}</span>
              </span>
              {(activeSheet.rowGroups || []).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() =>
                    updateActiveSheet((s) => ({
                      ...s,
                      rowGroups: (s.rowGroups || []).map((item) =>
                        item.id === g.id ? { ...item, collapsed: !item.collapsed } : item
                      ),
                    }))
                  }
                  className={`px-2 py-0.5 rounded border font-medium ${
                    g.collapsed
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {g.collapsed ? '+' : '−'} {g.label} ({g.startRow}–{g.endRow})
                </button>
              ))}
            </div>
          )}

          {/* Inline Excel Find & Replace Bar (Ctrl+H) */}
          {showFindReplace && (
            <div className="px-3 py-2 bg-blue-50/80 dark:bg-blue-950/40 border-b border-blue-200 dark:border-blue-900 flex flex-wrap items-center gap-2 text-xs shrink-0">
              <Search className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <input
                value={findQuery}
                onChange={(e) => setFindQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleExcelFindNext();
                }}
                placeholder={lang === 'vi' ? 'Tìm trong ô / công thức...' : 'Find in cells/formulas...'}
                className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-44 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <input
                value={replaceText}
                onChange={(e) => setReplaceText(e.target.value)}
                placeholder={lang === 'vi' ? 'Thay thế bằng...' : 'Replace with...'}
                className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-40 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <button
                type="button"
                onClick={handleExcelFindNext}
                className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white font-semibold"
              >
                {lang === 'vi' ? 'Tìm tiếp' : 'Find Next'}
              </button>
              <button
                type="button"
                onClick={handleExcelReplaceAll}
                className="px-2.5 py-1 rounded border border-blue-300 bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-300 font-semibold hover:bg-blue-50"
              >
                {lang === 'vi' ? 'Thay tất cả' : 'Replace All'}
              </button>
              <button
                type="button"
                onClick={() => setShowFindReplace(false)}
                className="ml-auto p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Live Resize Dimension HUD Badge */}
          {(resizingCol || resizingRow) && (
            <div className="fixed bottom-12 right-6 z-50 px-3 py-1.5 rounded-lg bg-slate-900/90 text-white text-xs font-mono shadow-lg pointer-events-none">
              {resizingCol
                ? `${lang === 'vi' ? 'Cột' : 'Col'} ${resizingCol.col}: W = ${resizingCol.currentW}px`
                : resizingRow
                ? `${lang === 'vi' ? 'Hàng' : 'Row'} ${resizingRow.row}: H = ${resizingRow.currentH}px`
                : ''}
            </div>
          )}

          {/* Page Break Preview Interactive Banner */}
          {sheetViewMode === 'pagebreak' && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1 bg-blue-50 dark:bg-blue-950/50 border-b border-blue-200 dark:border-blue-800 text-[11px] text-blue-900 dark:text-blue-200 shrink-0">
              <div className="flex items-center gap-2">
                <ScissorsLineDashed className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span>
                  {lang === 'vi'
                    ? `Xem trước Ngắt trang: Ngắt ngang sau hàng ${activeSheet.pageBreakRow ?? 28} · Ngắt dọc sau cột ${colIndexToLetter((activeSheet.pageBreakCol ?? 8) - 1)}`
                    : `Page Break Preview: Row ${activeSheet.pageBreakRow ?? 28} · Col ${colIndexToLetter((activeSheet.pageBreakCol ?? 8) - 1)}`}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const pos = parseCellRef(anchorCell);
                    if (!pos) return;
                    updateActiveSheet((s) => ({
                      ...s,
                      pageBreakRow: Math.max(2, pos.row),
                      pageBreakCol: Math.max(1, pos.col + 1),
                    }));
                    notify(lang === 'vi' ? `Đã đặt ngắt trang tại sau ô ${anchorCell}!` : `Set page break at ${anchorCell}!`);
                  }}
                  className="px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                >
                  {lang === 'vi' ? `Đặt tại ô ${anchorCell}` : `Break at ${anchorCell}`}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateActiveSheet((s) => ({ ...s, pageBreakRow: undefined, pageBreakCol: undefined }));
                    notify(lang === 'vi' ? 'Đã đặt lại ngắt trang mặc định.' : 'Reset page breaks.');
                  }}
                  className="px-2 py-0.5 rounded border border-blue-300 dark:border-blue-700 bg-white dark:bg-slate-900 hover:bg-blue-100/70"
                >
                  {lang === 'vi' ? 'Đặt lại' : 'Reset'}
                </button>
                <button
                  type="button"
                  onClick={() => setSheetViewMode('normal')}
                  className="p-0.5 rounded hover:bg-blue-200/60 dark:hover:bg-blue-900/60"
                  title={lang === 'vi' ? 'Thoát xem ngắt trang' : 'Exit Page Break Preview'}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Split View Container: Wraps Primary Grid + Optional Synced Reference Pane */}
          <div className={`flex flex-1 min-h-0 overflow-hidden ${splitViewMode === 'horizontal' ? 'flex-col' : splitViewMode === 'vertical' ? 'flex-row' : 'flex-col'}`}>
            {splitViewMode !== 'none' && (
              <div
                className={`flex flex-col bg-slate-50/70 dark:bg-slate-900/70 overflow-hidden shrink-0 ${
                  splitViewMode === 'horizontal'
                    ? 'h-[36%] border-b-2 border-[#0f764a]/60'
                    : 'w-[40%] min-w-[260px] border-r-2 border-[#0f764a]/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2 px-2.5 py-1 bg-emerald-50/90 dark:bg-emerald-950/40 border-b border-emerald-200 dark:border-emerald-900 text-[11px] shrink-0">
                  <span className="font-semibold text-[#0f764a] dark:text-emerald-300 truncate">
                    {lang === 'vi' ? `Khung đối chiếu · ${activeSheet.name}` : `Reference Pane · ${activeSheet.name}`}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSplitViewMode(splitViewMode === 'horizontal' ? 'vertical' : 'horizontal')}
                      className="px-1.5 py-0.5 rounded border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-800 hover:bg-emerald-100/70 text-[10.5px] font-medium"
                    >
                      {splitViewMode === 'horizontal' ? (lang === 'vi' ? 'Chia dọc' : 'Vertical') : (lang === 'vi' ? 'Chia ngang' : 'Horizontal')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSplitViewMode('none')}
                      className="p-0.5 rounded hover:bg-rose-100 text-slate-500 hover:text-rose-600"
                      title={lang === 'vi' ? 'Đóng chia màn hình' : 'Close Split View'}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="flex-1 overflow-auto">
                  <table className="border-collapse text-[11px] w-max">
                    <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-800">
                      <tr>
                        <th className="w-9 border border-slate-200 dark:border-slate-700 text-slate-400 font-mono">#</th>
                        {visibleColIndices.slice(0, 14).map((ci) => {
                          const cl = colIndexToLetter(ci);
                          return (
                            <th key={cl} className="min-w-[82px] px-1.5 py-1 border border-slate-200 dark:border-slate-700 font-semibold text-slate-600 dark:text-slate-300">
                              {cl}
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {visibleRows.slice(0, 80).map((r) => (
                        <tr key={r} className="h-6">
                          <td className="text-center font-mono text-slate-400 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 sticky left-0">
                            {r}
                          </td>
                          {visibleColIndices.slice(0, 14).map((ci) => {
                            const k = `${colIndexToLetter(ci)}${r}`;
                            const ev = evaluatedMap[k] ?? '';
                            const st = activeSheet.styles[k] || {};
                            const txt = activeSheet.showFormulas ? (activeSheet.cells[k] ?? '') : formatCellValue(ev, st.format, st.decimals);
                            const active = k === anchorCell;
                            return (
                              <td
                                key={k}
                                onClick={() => selectSingleCell(k)}
                                className={`px-1.5 py-0.5 border border-slate-200 dark:border-slate-800 truncate max-w-[140px] cursor-pointer ${
                                  active ? 'bg-emerald-100 dark:bg-emerald-950/60 font-semibold ring-1 ring-inset ring-[#0f764a]' : 'bg-white dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-900'
                                } ${typeof ev === 'number' ? 'text-right font-mono tabular-nums' : ''}`}
                              >
                                {txt}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

          {/* Spreadsheet Grid (Virtualized for 5,000+ rows) */}
          <div
            ref={gridContainerRef}
            tabIndex={0}
            onKeyDown={handleGridKeyDown}
            onPaste={handleGridPaste}
            onMouseMove={(e) => {
              if (!draggingBreak) return;
              const target = (e.target as HTMLElement).closest('td[data-cell-rc], th[data-col-idx]');
              if (!target) return;
              if (draggingBreak === 'row') {
                const rc = target.getAttribute('data-cell-rc');
                if (rc) {
                  const rNum = Number(rc.split(',')[0]);
                  if (rNum >= 2) updateActiveSheet((s) => ({ ...s, pageBreakRow: rNum }));
                }
              } else if (draggingBreak === 'col') {
                const cAttr = target.getAttribute('data-col-idx');
                if (cAttr) {
                  const cNum = Number(cAttr);
                  if (cNum >= 1) updateActiveSheet((s) => ({ ...s, pageBreakCol: cNum }));
                }
              }
            }}
            onMouseUp={() => {
              if (draggingBreak) setDraggingBreak(null);
            }}
            onScroll={(e) => {
              if (visibleRows.length > 80) {
                const el = e.currentTarget;
                setGridScrollTop(el.scrollTop);
                if (el.clientHeight > 0 && Math.abs(el.clientHeight - gridViewportH) > 40) {
                  setGridViewportH(el.clientHeight);
                }
              }
            }}
            className="flex-1 overflow-auto focus:outline-none select-none relative"
          >
            <table
              ref={tableRef}
              data-no-autotranslate="true"
              style={gridZoom !== 100 ? { zoom: `${gridZoom}%` } : undefined}
              className="border-collapse table-fixed text-xs"
            >
              {activeSheet.showHeadings !== false && (
              <thead className="sticky top-0 z-30">
                <tr>
                  <th
                    onClick={() => {
                      setAnchorCell('A1');
                      setFocusCell(`${colIndexToLetter(activeColsCount - 1)}${rowCount}`);
                    }}
                    title={lang === 'vi' ? 'Chọn toàn bộ bảng tính' : 'Select All'}
                    className="w-11 bg-slate-100 dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 border border-slate-200 dark:border-slate-800 text-slate-400 font-mono sticky left-0 z-40 cursor-pointer"
                  >
                    ◢
                  </th>
                  {visibleColIndices.map((ci) => {
                    const colLetter = colIndexToLetter(ci);
                    const width = getColWidth(colLetter, ci);
                    const activeCol = selectedBounds.cols.includes(colLetter);
                    const isFrozenCol = ci < freezeColsCount;
                    const hasColFilter = !!activeSheet.columnFilters?.[colLetter];
                    return (
                      <th
                        key={colLetter}
                        onClick={(e) => {
                          if ((e.target as HTMLElement).closest('button')) return;
                          setAnchorCell(`${colLetter}1`);
                          setFocusCell(`${colLetter}${rowCount}`);
                        }}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          setAnchorCell(`${colLetter}1`);
                          setFocusCell(`${colLetter}${rowCount}`);
                          setContextMenu({ x: e.clientX, y: e.clientY, cellKey: `${colLetter}1` });
                        }}
                        data-col-idx={ci + 1}
                        style={{
                          width: `${width}px`,
                          minWidth: `${width}px`,
                          left: isFrozenCol ? `${colLeftOffsets[ci]}px` : undefined,
                          borderRight: sheetViewMode === 'pagebreak' && ci + 1 === (activeSheet.pageBreakCol ?? 8) ? '2px dashed #2563eb' : undefined,
                        }}
                        className={`h-8 border border-slate-200 dark:border-slate-800 font-semibold text-center select-none cursor-pointer ${
                          isFrozenCol ? 'sticky z-30' : 'relative'
                        } ${
                          activeCol
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                            : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        <div className="flex items-center justify-center gap-1 px-1">
                          <span>{colLetter}</span>
                          {/* B3. Per-Column AutoFilter Dropdown Trigger */}
                          <button
                            type="button"
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveFilterCol(colLetter);
                            }}
                            className={`p-0.5 rounded transition-colors ${
                              hasColFilter
                                ? 'bg-emerald-600 text-white'
                                : 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/80 dark:hover:bg-slate-800'
                            }`}
                            title={lang === 'vi' ? `Lọc & Sắp xếp Cột ${colLetter}` : `Filter Column ${colLetter}`}
                          >
                            <ChevronDown className="w-3 h-3" />
                          </button>
                        </div>
                        {/* Column Resize Handle (Drag to Resize · Double-click to AutoFit) */}
                        <div
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            setResizingCol({ col: colLetter, startX: e.clientX, startW: width, currentW: width });
                          }}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            autoFitColumns([colLetter]);
                          }}
                          title={lang === 'vi' ? 'Kéo để đổi độ rộng cột · Nhấp đúp để AutoFit' : 'Drag to resize · Double-click to AutoFit'}
                          className="absolute right-0 top-0 bottom-0 w-2 cursor-col-resize hover:bg-emerald-500/70 transition-colors"
                        />
                        {sheetViewMode === 'pagebreak' && ci + 1 === (activeSheet.pageBreakCol ?? 8) && (
                          <div
                            onMouseDown={(e) => {
                              e.stopPropagation();
                              e.preventDefault();
                              setDraggingBreak('col');
                            }}
                            title={lang === 'vi' ? 'Kéo sang trái/phải để đổi ranh giới ngắt trang dọc' : 'Drag to move vertical page break'}
                            className="absolute -right-1 top-0 bottom-0 w-2.5 bg-blue-600/25 hover:bg-blue-600/60 cursor-col-resize z-40"
                          />
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              )}
              <tbody>
                {virtualRowWindow.topSpacerPx > 0 && (
                  <tr aria-hidden="true" style={{ height: `${virtualRowWindow.topSpacerPx}px` }}>
                    <td colSpan={visibleColIndices.length + (activeSheet.showHeadings !== false ? 1 : 0)} />
                  </tr>
                )}
                {virtualRowWindow.rows.map((rowNum) => {
                  const isFrozenRow = rowNum <= freezeRowsCount;
                  const stickyTopPx = (activeSheet.showHeadings !== false ? rowTopOffsets[rowNum] : (rowTopOffsets[rowNum] ?? 32) - 32) ?? (rowNum - 1) * DEFAULT_ROW_HEIGHT;
                  const rowH = getRowHeight(rowNum);
                  const activeRow = selectedBounds.rows.includes(rowNum);
                  return (
                    <tr
                      key={rowNum}
                      style={{
                        height: `${rowH}px`,
                        ...(isFrozenRow ? { top: `${stickyTopPx}px` } : {}),
                      }}
                      className={isFrozenRow ? 'sticky z-20 shadow-xs' : ''}
                    >
                      {activeSheet.showHeadings !== false && (
                      <td
                        onClick={() => {
                          setAnchorCell(`A${rowNum}`);
                          setFocusCell(`${colIndexToLetter(activeColsCount - 1)}${rowNum}`);
                        }}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          setAnchorCell(`A${rowNum}`);
                          setFocusCell(`${colIndexToLetter(activeColsCount - 1)}${rowNum}`);
                          setContextMenu({ x: e.clientX, y: e.clientY, cellKey: `A${rowNum}` });
                        }}
                        style={{ height: `${rowH}px` }}
                        className={`text-center font-mono tabular-nums border border-slate-200 dark:border-slate-800 select-none sticky left-0 cursor-pointer relative ${
                          isFrozenRow ? 'z-30' : 'z-10'
                        } ${
                          activeRow
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold'
                            : 'bg-slate-100 dark:bg-slate-900 text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        <span className="leading-none">{rowNum}</span>
                        {sheetViewMode === 'pagebreak' && rowNum === (activeSheet.pageBreakRow ?? 28) && (
                          <div
                            onMouseDown={(e) => {
                              e.stopPropagation();
                              e.preventDefault();
                              setDraggingBreak('row');
                            }}
                            title={lang === 'vi' ? 'Kéo lên/xuống để đổi ranh giới ngắt trang ngang' : 'Drag to move horizontal page break'}
                            className="absolute left-0 right-0 -bottom-1 h-2.5 bg-blue-600/25 hover:bg-blue-600/60 cursor-row-resize z-40"
                          />
                        )}
                        {/* Row Height Resize Handle (Drag 18px-320px · Double-click to AutoFit) */}
                        <div
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            setResizingRow({ row: rowNum, startY: e.clientY, startH: rowH, currentH: rowH });
                          }}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            autoFitRows([rowNum]);
                          }}
                          title={lang === 'vi' ? 'Kéo để đổi chiều cao hàng · Nhấp đúp để AutoFit' : 'Drag to resize row · Double-click to AutoFit'}
                          className="absolute left-0 right-0 bottom-0 h-1.5 cursor-row-resize hover:bg-emerald-500/70 transition-colors"
                        />
                      </td>
                      )}
                      {visibleColIndices.map((ci) => {
                        const colLetter = colIndexToLetter(ci);
                        const key = `${colLetter}${rowNum}`;
                        if (mergeLayout.covered.has(key)) return null;
                        const span = mergeLayout.spans.get(key);
                        const depRule = activeSheet.dependentValidations?.[key];
                        const depParentVal = depRule ? String(evaluatedMap[depRule.sourceCell] ?? activeSheet.cells[depRule.sourceCell] ?? '').trim() : '';
                        const dropdownOpts =
                          (depRule && depParentVal && depRule.mapping[depParentVal]?.length ? depRule.mapping[depParentVal] : undefined) ||
                          activeSheet.validations?.[key];
                        const isAnchor = anchorCell === key;
                        const isSelectionBottomRight =
                          rowNum === selectedBounds.maxR && ci === selectedBounds.maxC;
                        const inRange = selectedSet.has(key);
                        const isEditing = editingCell === key;
                        const st = activeSheet.styles[key] || {};
                        const condSt = conditionalStyleMap[key];
                        const cellNote = activeSheet.notes?.[key];
                        const cellImg = activeSheet.cellImages?.[key];
                        const isFrozenCol = ci < freezeColsCount;
                        const isPrecedent = auditHighlights.precedents.has(key);
                        const isDependent = auditHighlights.dependents.has(key);
                        const evalVal = evaluatedMap[key] ?? '';
                        const rawFormulaText = activeSheet.cells[key] ?? '';
                        const numValRule = activeSheet.numberValidations?.[key];
                        const isNumOutOfRange =
                          Boolean(numValRule) &&
                          rawFormulaText.trim() !== '' &&
                          (!Number.isFinite(Number(evalVal)) ||
                            (numValRule?.min !== undefined && Number(evalVal) < numValRule.min) ||
                            (numValRule?.max !== undefined && Number(evalVal) > numValRule.max));
                        const formatted = activeSheet.showFormulas
                          ? rawFormulaText
                          : formatCellValue(evalVal, st.format, st.decimals);
                        const isNumeric = !activeSheet.showFormulas && typeof evalVal === 'number';
                        const isNegative = isNumeric && evalVal < 0;

                        const dataBarPct =
                          activeSheet.showDataBars && isNumeric && evalVal > 0 && colMaxNumeric[colLetter]
                            ? Math.min(100, Math.round((evalVal / colMaxNumeric[colLetter]) * 100))
                            : 0;

                        const borderClass = isNumOutOfRange
                          ? 'border-2 border-rose-500 bg-rose-50/50 dark:bg-rose-950/30'
                          : st.border === 'all'
                            ? 'border-slate-700 dark:border-slate-300'
                            : st.border === 'bottom'
                            ? `${showGridlines ? 'border-slate-200 dark:border-slate-800' : 'border-transparent'} border-b-2 border-b-slate-800 dark:border-b-slate-200`
                            : st.border === 'thick'
                            ? 'border-2 border-slate-800 dark:border-slate-200'
                            : showGridlines
                            ? 'border-slate-200 dark:border-slate-800'
                            : 'border-transparent';

                        const liveFormulaRefs = selectedRaw.startsWith('=')
                          ? extractFormulaReferences(selectedRaw, activeSheet.namedRanges)
                          : [];
                        const liveRefIdx = liveFormulaRefs.indexOf(key);
                        const liveRefPalette = ['#2563eb', '#dc2626', '#7c3aed', '#059669', '#d97706'];
                        const liveRefColor = liveRefIdx >= 0 ? liveRefPalette[liveRefIdx % liveRefPalette.length] : undefined;

                        // Fill-handle live preview highlight
                        let inFillPreview = false;
                        if (isDraggingFillHandle && fillDragTarget) {
                          const tp = parseCellRef(fillDragTarget);
                          if (tp) {
                            const downD = tp.row - selectedBounds.maxR;
                            const rightD = tp.col - selectedBounds.maxC;
                            if (downD > 0 && downD >= rightD) {
                              inFillPreview =
                                ci >= selectedBounds.minC &&
                                ci <= selectedBounds.maxC &&
                                rowNum > selectedBounds.maxR &&
                                rowNum <= tp.row;
                            } else if (rightD > 0) {
                              inFillPreview =
                                rowNum >= selectedBounds.minR &&
                                rowNum <= selectedBounds.maxR &&
                                ci > selectedBounds.maxC &&
                                ci <= tp.col;
                            }
                          }
                        }

                        const vAlignCss =
                          st.vAlign === 'top' ? 'top' : st.vAlign === 'bottom' ? 'bottom' : 'middle';

                        const isClipboardCell = clipboardCellSet.has(key);
                        const isPrintAreaCell = printAreaSet.has(key);

                        return (
                          <td
                            data-cell-rc={`${rowNum},${ci + 1}`}
                            key={key}
                            colSpan={span?.colSpan}
                            rowSpan={span?.rowSpan}
                            title={
                              cellNote
                                ? `Ghi chú (${key}): ${cellNote}`
                                : st.hyperlink
                                ? `Liên kết: ${st.hyperlink}`
                                : undefined
                            }
                            onContextMenu={(e) => {
                              e.preventDefault();
                              if (!selectedSet.has(key)) {
                                setAnchorCell(key);
                                setFocusCell(key);
                              }
                              setContextMenu({ x: e.clientX, y: e.clientY, cellKey: key });
                            }}
                            onMouseDown={(e) => {
                              if (e.button === 2) return;
                              if ((e.target as HTMLElement).tagName === 'SELECT' || (e.target as HTMLElement).closest('a')) return;
                              if (tryAppendFormulaRefOnClick(key)) {
                                e.preventDefault();
                                return;
                              }
                              if (editingCell && editingCell !== key) setEditingCell(null);
                              if (formatPainterStyle) {
                                updateActiveSheet((sh) => ({
                                  ...sh,
                                  styles: { ...sh.styles, [key]: { ...formatPainterStyle } },
                                }));
                                if (!formatPainterLocked) setFormatPainterStyle(null);
                              }
                              if (e.shiftKey) {
                                setFocusCell(key);
                              } else {
                                setAnchorCell(key);
                                setFocusCell(key);
                                setIsDraggingRange(true);
                                onLocationChange?.(`${activeSheet.name} · ${key}`);
                              }
                            }}
                            onMouseEnter={() => {
                              if (isDraggingFillHandle) {
                                setFillDragTarget(key);
                              } else if (isDraggingRange) {
                                setFocusCell(key);
                              }
                            }}
                            onDoubleClick={() => {
                              if (dropdownOpts) return;
                              setAnchorCell(key);
                              setFocusCell(key);
                              setEditingCell(key);
                            }}
                            style={{
                              height: `${rowH}px`,
                              verticalAlign: vAlignCss,
                              paddingLeft: st.indent ? `${8 + st.indent * 12}px` : undefined,
                              backgroundColor:
                                condSt?.bg ||
                                st.bg ||
                                (isPrintAreaCell ? '#eff6ff44' : undefined) ||
                                (isFrozenRow || isFrozenCol ? '#f8fafc' : undefined),
                              color: condSt?.color || st.color || (isNegative ? '#dc2626' : undefined),
                              fontFamily: activeSheet.showFormulas
                                ? 'monospace'
                                : st.fontFamily
                                ? resolveFontCss(st.fontFamily)
                                : undefined,
                              fontSize: st.fontSize ? `${st.fontSize}px` : undefined,
                              left: isFrozenCol ? `${activeSheet.showHeadings !== false ? colLeftOffsets[ci] : colLeftOffsets[ci] - 44}px` : undefined,
                              outline: inFillPreview
                                ? '2px dashed #059669'
                                : isClipboardCell
                                ? `2px dashed ${internalClipboard?.mode === 'cut' ? '#d97706' : '#059669'}`
                                : !isAnchor && liveRefColor
                                ? `2px dashed ${liveRefColor}`
                                : undefined,
                              outlineOffset:
                                inFillPreview || isClipboardCell || (!isAnchor && liveRefColor) ? '-2px' : undefined,
                              borderBottom:
                                sheetViewMode === 'pagebreak' && rowNum === (activeSheet.pageBreakRow ?? 28)
                                  ? '2px dashed #2563eb'
                                  : undefined,
                              borderRight:
                                sheetViewMode === 'pagebreak' && ci + 1 === (activeSheet.pageBreakCol ?? 8)
                                  ? '2px dashed #2563eb'
                                  : undefined,
                            }}
                            className={`px-2 py-0.5 border ${formatPainterStyle ? 'cursor-crosshair' : 'cursor-cell'} ${borderClass} ${
                              isFrozenCol ? (isFrozenRow ? 'sticky z-30' : 'sticky z-10') : 'relative'
                            } ${st.wrap ? 'whitespace-normal leading-snug' : 'truncate'} ${
                              isAnchor
                                ? 'ring-2 ring-inset ring-emerald-600 z-20'
                                : isPrecedent
                                ? 'ring-2 ring-inset ring-blue-500 bg-blue-50/70'
                                : isDependent
                                ? 'ring-2 ring-inset ring-violet-500 bg-violet-50/70'
                                : inFillPreview
                                ? 'bg-emerald-100/60 dark:bg-emerald-950/50'
                                : inRange
                                ? 'bg-emerald-50/70 dark:bg-emerald-950/40'
                                : ''
                            } ${st.bold ? 'font-semibold' : ''} ${st.italic ? 'italic' : ''} ${
                              st.underline ? 'underline' : ''
                            } ${st.strike ? 'line-through' : ''} ${
                              st.align === 'right' || (!st.align && isNumeric)
                                ? 'text-right font-mono tabular-nums'
                                : st.align === 'center'
                                ? 'text-center'
                                : 'text-left'
                            } ${
                              !condSt?.color && !st.color && !isNegative ? 'text-slate-900 dark:text-slate-100' : ''
                            }`}
                          >
                            {/* B6. Classic Red Corner Note Indicator */}
                            {cellNote && (
                              <span
                                aria-label="Cell Note"
                                className="absolute top-0 right-0 w-0 h-0 border-t-[7px] border-t-red-500 border-l-[7px] border-l-transparent pointer-events-none z-20"
                              />
                            )}

                            {dataBarPct > 0 && !isEditing && (
                              <div
                                className="absolute inset-y-1 left-0.5 bg-emerald-500/20 pointer-events-none rounded-xs"
                                style={{ width: `${dataBarPct}%` }}
                              />
                            )}

                            {(activeSheet.checkboxCells || []).includes(key) ? (
                              <div
                                onMouseDown={(e) => e.stopPropagation()}
                                className="flex items-center justify-center w-full h-full relative z-10"
                              >
                                <input
                                  type="checkbox"
                                  checked={String(activeSheet.cells[key] ?? '').toUpperCase() === 'TRUE'}
                                  onChange={(e) => setCellRaw(key, e.target.checked ? 'TRUE' : 'FALSE')}
                                  className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer accent-emerald-600"
                                />
                              </div>
                            ) : dropdownOpts && dropdownOpts.length > 0 ? (
                              (() => {
                                const currentVal = activeSheet.cells[key] ?? '';
                                const chipTheme =
                                  activeSheet.dropdownColors?.[key]?.[currentVal] ||
                                  STATUS_DROPDOWN_COLOR_PRESET[currentVal];
                                return (
                                  <select
                                    value={currentVal}
                                    onChange={(e) => setCellRaw(key, e.target.value)}
                                    style={
                                      chipTheme
                                        ? {
                                            backgroundColor: chipTheme.bg,
                                            color: chipTheme.text,
                                          }
                                        : undefined
                                    }
                                    className={`w-full text-xs focus:outline-none cursor-pointer relative z-10 ${
                                      chipTheme
                                        ? 'rounded-md px-1.5 py-0.5 font-semibold'
                                        : 'h-full bg-transparent'
                                    }`}
                                  >
                                    <option value="">— Chọn —</option>
                                    {dropdownOpts.map((opt) => (
                                      <option key={opt} value={opt}>
                                        {opt}
                                      </option>
                                    ))}
                                  </select>
                                );
                              })()
                            ) : isEditing ? (
                              <input
                                autoFocus
                                value={activeSheet.cells[key] ?? ''}
                                onFocus={() => {
                                  if (autoCollapseRibbon && !ribbonPinned) {
                                    setRibbonCollapsed(true);
                                    setRibbonHoverOpen(false);
                                  }
                                }}
                                onChange={(e) => {
                                  if (autoCollapseRibbon && !ribbonPinned) {
                                    setRibbonCollapsed(true);
                                    setRibbonHoverOpen(false);
                                  }
                                  setCellRaw(key, e.target.value);
                                }}
                                onBlur={() => setEditingCell(null)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    setEditingCell(null);
                                    selectSingleCell(`${colLetter}${Math.min(rowCount, rowNum + 1)}`);
                                  } else if (e.key === 'Tab') {
                                    e.preventDefault();
                                    setEditingCell(null);
                                    selectSingleCell(`${colIndexToLetter(Math.min(activeColsCount - 1, ci + 1))}${rowNum}`);
                                  } else if (e.key === 'Escape') {
                                    setEditingCell(null);
                                  }
                                }}
                                className="absolute inset-0 w-full h-full px-2 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-xs focus:outline-none z-20"
                              />
                            ) : activeSheet.sparklines?.[key] ? (
                              <div className="relative z-10 flex items-center h-full">
                                {renderSparklineSvg(activeSheet.sparklines[key])}
                              </div>
                            ) : cellImg ? (
                              <div className="relative z-10 flex items-center gap-1.5 h-full">
                                <img
                                  src={cellImg.url}
                                  alt={cellImg.label || key}
                                  className="h-7 w-7 object-contain rounded border border-slate-200 bg-white shrink-0"
                                />
                                <span className="truncate text-[11px]">{formatted || cellImg.label}</span>
                              </div>
                            ) : st.hyperlink ? (
                              <a
                                href={st.hyperlink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="relative z-10 inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 underline hover:text-blue-800"
                              >
                                <ExternalLink className="w-3 h-3 shrink-0" />
                                <span className="truncate">{formatted || st.hyperlink}</span>
                              </a>
                            ) : (
                              <span
                                style={
                                  st.textRotation
                                    ? {
                                        display: 'inline-block',
                                        transform: `rotate(${st.textRotation}deg)`,
                                        transformOrigin: 'center',
                                      }
                                    : undefined
                                }
                                className="relative z-10 inline-flex items-center gap-1"
                              >
                                {condSt?.icon && <span className="text-[11px]">{condSt.icon}</span>}
                                <span>{formatted}</span>
                              </span>
                            )}

                            {/* Interactive Drag-to-Autofill Fill Handle on bottom-right of selection */}
                            {isSelectionBottomRight && !isEditing && (
                              <div
                                onMouseDown={(e) => {
                                  e.stopPropagation();
                                  e.preventDefault();
                                  setIsDraggingFillHandle(true);
                                  setFillDragTarget(key);
                                }}
                                onDoubleClick={(e) => {
                                  e.stopPropagation();
                                  e.preventDefault();
                                  const { minR, maxR, minC, maxC } = selectedBounds;
                                  const neighborCol = minC > 0 ? minC - 1 : maxC + 1;
                                  const neighborLetter = colIndexToLetter(neighborCol);
                                  let lastPopulatedRow = maxR;
                                  for (let r = maxR + 1; r <= rowCount; r++) {
                                    if ((activeSheet.cells[`${neighborLetter}${r}`] ?? '').trim() !== '') {
                                      lastPopulatedRow = r;
                                    } else {
                                      break;
                                    }
                                  }
                                  const downRows = lastPopulatedRow - maxR;
                                  if (downRows <= 0) return;
                                  updateActiveSheet((sh) => {
                                    const nextCells = { ...sh.cells };
                                    const nextStyles = { ...sh.styles };
                                    const srcLen = maxR - minR + 1;
                                    for (let c = minC; c <= maxC; c++) {
                                      const colL = colIndexToLetter(c);
                                      const srcVals: string[] = [];
                                      for (let r = minR; r <= maxR; r++) srcVals.push(sh.cells[`${colL}${r}`] ?? '');
                                      const templateStyle = sh.styles[`${colL}${maxR}`];
                                      for (let step = 1; step <= downRows; step++) {
                                        const destR = maxR + step;
                                        const destKey = `${colL}${destR}`;
                                        const srcRefRow = minR + ((step - 1) % srcLen);
                                        const srcRaw = sh.cells[`${colL}${srcRefRow}`] ?? '';
                                        nextCells[destKey] = srcRaw.startsWith('=')
                                          ? shiftFormulaRefs(srcRaw, 0, destR - srcRefRow)
                                          : computeSmartSeriesValue(srcVals, step, destR - minR, 0);
                                        if (templateStyle) nextStyles[destKey] = { ...templateStyle };
                                      }
                                    }
                                    return { ...sh, cells: nextCells, styles: nextStyles };
                                  });
                                  setFocusCell(`${colIndexToLetter(maxC)}${lastPopulatedRow}`);
                                  notify(
                                    lang === 'vi'
                                      ? `Đã điền nhanh công thức xuống ${downRows} hàng!`
                                      : `Flash-filled down ${downRows} rows!`
                                  );
                                }}
                                title={
                                  lang === 'vi'
                                    ? 'Kéo xuống/phải hoặc nhấp đúp để AutoFill công thức theo bảng'
                                    : 'Drag down/right or double-click to flash-fill down'
                                }
                                className="absolute -bottom-1 -right-1 w-2.5 h-2.5 bg-emerald-600 hover:scale-125 border border-white dark:border-slate-900 z-30 cursor-crosshair transition-transform"
                              />
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
                {virtualRowWindow.bottomSpacerPx > 0 && (
                  <tr aria-hidden="true" style={{ height: `${virtualRowWindow.bottomSpacerPx}px` }}>
                    <td colSpan={visibleColIndices.length + (activeSheet.showHeadings !== false ? 1 : 0)} />
                  </tr>
                )}
              </tbody>
            </table>

            <div className="p-2 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setRowCount((r) => Math.min(5000, r + 50))}
                className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-emerald-700 px-3 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                + {lang === 'vi' ? 'Thêm 50 hàng' : 'Add 50 rows'}
              </button>
              <button
                type="button"
                onClick={() => setRowCount((r) => Math.min(5000, r + 500))}
                className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-emerald-700 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                + 500
              </button>
              {activeColsCount < 26 && (
                <button
                  type="button"
                  onClick={() =>
                    updateActiveSheet((s) => ({
                      ...s,
                      colCount: Math.min(26, (s.colCount || 14) + 4),
                    }))
                  }
                  className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-blue-700 px-3 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  + {lang === 'vi' ? `Thêm 4 cột (${activeColsCount}/26)` : `Add 4 cols (${activeColsCount}/26)`}
                </button>
              )}
              {((activeSheet.hiddenRows?.length || 0) > 0 || (activeSheet.hiddenCols?.length || 0) > 0) && (
                <button
                  type="button"
                  onClick={() =>
                    updateActiveSheet((s) => ({ ...s, hiddenRows: [], hiddenCols: [] }))
                  }
                  className="text-xs font-semibold text-amber-700 dark:text-amber-300 px-3 py-1 rounded border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40"
                >
                  {lang === 'vi'
                    ? `Hiện lại ${activeSheet.hiddenRows?.length || 0} hàng & ${activeSheet.hiddenCols?.length || 0} cột đang ẩn`
                    : 'Unhide rows/cols'}
                </button>
              )}
              <span className="ml-auto text-[11px] text-slate-400 hidden sm:inline">
                {lang === 'vi'
                  ? 'Mẹo: Kéo viền hàng/cột để chỉnh kích thước · Nhấp đúp viền để AutoFit · Kéo chấm xanh góc ô để AutoFill'
                  : 'Tip: Drag borders to resize · Double-click to AutoFit · Drag corner square to AutoFill'}
              </span>
            </div>
          </div>
          </div>

          {/* Bottom Sheet Tabs + Click-to-Copy Mini-Summary & View Mode Status Bar */}
          <div className="relative flex flex-wrap items-center justify-between gap-2 px-2.5 py-1 bg-slate-100 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shrink-0">
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar min-w-0">
              {/* Quick Sheet Switcher / Search Button */}
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setShowSheetListMenu((v) => !v)}
                  title={lang === 'vi' ? 'Danh sách & tìm nhanh trang tính' : 'All Sheets Switcher'}
                  className="inline-flex items-center justify-center w-6 h-6 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                >
                  <List className="w-3.5 h-3.5" />
                </button>
                {showSheetListMenu && (
                  <div className="fixed bottom-10 left-3 z-[120] w-60 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl p-1.5 text-xs">
                    <input
                      autoFocus
                      value={sheetListSearch}
                      onChange={(e) => setSheetListSearch(e.target.value)}
                      placeholder={lang === 'vi' ? 'Tìm tên trang tính...' : 'Search sheet...'}
                      className="w-full px-2 py-1 mb-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0f764a]"
                    />
                    <div className="max-h-56 overflow-y-auto space-y-0.5">
                      {payload.sheets
                        .filter((sh) => sh.name.toLowerCase().includes(sheetListSearch.trim().toLowerCase()))
                        .map((sh) => (
                          <button
                            key={sh.id}
                            type="button"
                            onClick={() => {
                              if (sh.hidden) unhideSheet(sh.id);
                              else commitChange({ ...payload, activeSheetId: sh.id });
                              setShowSheetListMenu(false);
                              setSheetListSearch('');
                            }}
                            className={`w-full px-2 py-1.5 rounded flex items-center justify-between gap-2 text-left ${
                              sh.id === activeSheet.id
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-[#0f764a] font-semibold'
                                : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/10"
                                style={{ backgroundColor: sh.tabColor || '#94a3b8' }}
                              />
                              <span className={`truncate ${sh.hidden ? 'italic text-slate-400' : ''}`}>
                                {sh.name}
                              </span>
                            </span>
                            <span className="flex items-center gap-1 shrink-0">
                              {sh.hidden && <EyeOff className="w-3 h-3 text-amber-500" />}
                              {sh.protected && <Lock className="w-3 h-3 text-amber-600" />}
                            </span>
                          </button>
                        ))}
                    </div>
                  </div>
                )}
              </div>

              {payload.sheets.filter((s) => !s.hidden).map((s) => {
                const active = s.id === activeSheet.id;
                const isDropTarget = dragOverTabId === s.id && dragTabId !== s.id;
                return (
                  <div
                    key={s.id}
                    draggable={renamingSheetId !== s.id}
                    onDragStart={() => setDragTabId(s.id)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragTabId && dragTabId !== s.id) setDragOverTabId(s.id);
                    }}
                    onDragLeave={() => {
                      if (dragOverTabId === s.id) setDragOverTabId(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragTabId && dragTabId !== s.id) reorderSheet(dragTabId, s.id);
                      setDragTabId(null);
                      setDragOverTabId(null);
                    }}
                    onDragEnd={() => {
                      setDragTabId(null);
                      setDragOverTabId(null);
                    }}
                    style={
                      s.tabColor
                        ? { borderBottomColor: s.tabColor, borderBottomWidth: '3px' }
                        : undefined
                    }
                    className={`group flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer shrink-0 transition-all ${
                      isDropTarget ? 'ring-2 ring-[#0f764a]' : ''
                    } ${
                      active
                        ? 'bg-white dark:bg-slate-800 text-[#0f764a] dark:text-emerald-300 border border-slate-300 dark:border-slate-700 shadow-xs font-semibold'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800/60'
                    }`}
                    onClick={() => commitChange({ ...payload, activeSheetId: s.id })}
                    onDoubleClick={() => setRenamingSheetId(s.id)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setTabContextMenu({ x: e.clientX, y: e.clientY, sheetId: s.id });
                    }}
                    title={lang === 'vi' ? 'Kéo thả để đổi vị trí · Nhấp đúp đổi tên · Chuột phải tô màu / nhân bản / ẩn' : 'Drag to reorder · Double-click rename · Right-click options'}
                  >
                    {s.tabColor && (
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: s.tabColor }}
                      />
                    )}
                    {s.protected && <Lock className="w-3 h-3 text-amber-600 shrink-0" />}
                    {renamingSheetId === s.id ? (
                      <input
                        autoFocus
                        defaultValue={s.name}
                        onBlur={(e) => {
                          const val = e.target.value.trim() || s.name;
                          commitChange({
                            ...payload,
                            sheets: payload.sheets.map((sh) => (sh.id === s.id ? { ...sh, name: val } : sh)),
                          });
                          setRenamingSheetId(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                        }}
                        className="w-24 bg-transparent border-b border-emerald-500 focus:outline-none"
                      />
                    ) : (
                      <span>{s.name}</span>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        duplicateSheet(s.id);
                      }}
                      title={lang === 'vi' ? 'Nhân bản trang tính' : 'Duplicate sheet'}
                      className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-emerald-600"
                    >
                      <CopyPlus className="w-3 h-3" />
                    </button>
                    {payload.sheets.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteSheet(s.id);
                        }}
                        title={lang === 'vi' ? 'Xóa trang tính' : 'Delete sheet'}
                        className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}

              <button
                type="button"
                onClick={addSheet}
                className="flex items-center gap-1 px-2 py-1 rounded-md text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t(lang, 'excelAddSheet')}</span>
              </button>

              {payload.sheets.some((s) => s.hidden) && (
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowHiddenSheetsMenu((v) => !v)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 hover:bg-amber-200/80 shrink-0"
                    title={lang === 'vi' ? 'Hiện lại các trang tính đang ẩn' : 'Unhide hidden sheets'}
                  >
                    <Eye className="w-3 h-3" />
                    <span>{lang === 'vi' ? `Hiện (${payload.sheets.filter((s) => s.hidden).length})` : `Unhide (${payload.sheets.filter((s) => s.hidden).length})`}</span>
                  </button>
                  {showHiddenSheetsMenu && (
                    <div className="fixed bottom-10 left-32 z-[120] w-52 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl p-1 text-xs">
                      {payload.sheets.filter((s) => s.hidden).map((sh) => (
                        <button
                          key={sh.id}
                          type="button"
                          onClick={() => unhideSheet(sh.id)}
                          className="w-full px-2.5 py-1.5 rounded hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center gap-2 text-left"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#0f764a]" />
                          <span className="truncate">{sh.name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Click-to-Copy Live Mini-Summary & View Mode Controls */}
            <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400 shrink-0">
              <button
                type="button"
                onClick={() => void copyStatValue('count', lang === 'vi' ? 'Đếm' : 'Count', selectionStats.count)}
                title={lang === 'vi' ? 'Bấm để sao chép số ô đếm được' : 'Click to copy Count'}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-white dark:hover:bg-slate-800 transition-colors"
              >
                <span>{lang === 'vi' ? 'Đếm' : 'Count'}:</span>
                <strong className="text-slate-900 dark:text-slate-100">{selectionStats.count}</strong>
                {copiedStatKey === 'count' && <CheckCheck className="w-3 h-3 text-[#0f764a]" />}
              </button>
              {selectionStats.numCount > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => void copyStatValue('sum', lang === 'vi' ? 'Tổng' : 'Sum', selectionStats.sum)}
                    title={lang === 'vi' ? 'Bấm để sao chép Tổng (SUM)' : 'Click to copy Sum'}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/80 dark:bg-slate-800/80 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-slate-200/80 dark:border-slate-700/80 transition-colors"
                  >
                    <span>{lang === 'vi' ? 'Tổng' : 'Sum'}:</span>
                    <strong className="text-[#0f764a] dark:text-emerald-300">
                      {selectionStats.sum.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}
                    </strong>
                    {copiedStatKey === 'sum' && <CheckCheck className="w-3 h-3 text-[#0f764a]" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyStatValue('avg', lang === 'vi' ? 'Trung bình' : 'Avg', selectionStats.avg)}
                    title={lang === 'vi' ? 'Bấm để sao chép Trung bình (AVERAGE)' : 'Click to copy Average'}
                    className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-white dark:hover:bg-slate-800 transition-colors"
                  >
                    <span>{lang === 'vi' ? 'TB' : 'Avg'}:</span>
                    <strong className="text-slate-900 dark:text-slate-100">
                      {selectionStats.avg.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}
                    </strong>
                    {copiedStatKey === 'avg' && <CheckCheck className="w-3 h-3 text-[#0f764a]" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyStatValue('min', 'Min', selectionStats.min)}
                    title={lang === 'vi' ? 'Bấm để sao chép giá trị Min' : 'Click to copy Min'}
                    className="hidden lg:inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-white dark:hover:bg-slate-800 transition-colors"
                  >
                    <span>Min:</span>
                    <strong className="text-slate-900 dark:text-slate-100">
                      {selectionStats.min.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}
                    </strong>
                    {copiedStatKey === 'min' && <CheckCheck className="w-3 h-3 text-[#0f764a]" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyStatValue('max', 'Max', selectionStats.max)}
                    title={lang === 'vi' ? 'Bấm để sao chép giá trị Max' : 'Click to copy Max'}
                    className="hidden lg:inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-white dark:hover:bg-slate-800 transition-colors"
                  >
                    <span>Max:</span>
                    <strong className="text-slate-900 dark:text-slate-100">
                      {selectionStats.max.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}
                    </strong>
                    {copiedStatKey === 'max' && <CheckCheck className="w-3 h-3 text-[#0f764a]" />}
                  </button>
                </>
              )}

              <span className="hidden sm:inline text-slate-300 dark:text-slate-700">|</span>

              {/* Quick View Switchers: Normal · Page Break · Split View */}
              <div className="hidden md:flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => setSheetViewMode('normal')}
                  title={lang === 'vi' ? 'Chế độ xem Bình thường' : 'Normal View'}
                  className={`p-1 rounded ${sheetViewMode === 'normal' ? 'bg-white dark:bg-slate-800 text-[#0f764a] shadow-2xs' : 'hover:bg-slate-200 dark:hover:bg-slate-800'}`}
                >
                  <Grid2x2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSheetViewMode(sheetViewMode === 'pagebreak' ? 'normal' : 'pagebreak')}
                  title={lang === 'vi' ? 'Xem trước Ngắt trang' : 'Page Break Preview'}
                  className={`p-1 rounded ${sheetViewMode === 'pagebreak' ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300' : 'hover:bg-slate-200 dark:hover:bg-slate-800'}`}
                >
                  <ScissorsLineDashed className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSplitViewMode(splitViewMode === 'none' ? 'horizontal' : splitViewMode === 'horizontal' ? 'vertical' : 'none')}
                  title={lang === 'vi' ? 'Chia màn hình đối chiếu (Ngang / Dọc)' : 'Split View'}
                  className={`p-1 rounded ${splitViewMode !== 'none' ? 'bg-emerald-100 text-[#0f764a] dark:bg-emerald-950/60 dark:text-emerald-300' : 'hover:bg-slate-200 dark:hover:bg-slate-800'}`}
                >
                  {splitViewMode === 'vertical' ? <SplitSquareHorizontal className="w-3.5 h-3.5" /> : <SplitSquareVertical className="w-3.5 h-3.5" />}
                </button>
              </div>

              <div className="hidden sm:flex items-center gap-1.5 pl-1">
                <input
                  type="range"
                  min={75}
                  max={140}
                  step={5}
                  value={gridZoom}
                  onChange={(e) => setGridZoom(Number(e.target.value))}
                  aria-label="Zoom"
                  className="w-16 accent-[#0f764a]"
                />
                <button
                  type="button"
                  onClick={() => setGridZoom(100)}
                  className="text-[11px] font-mono w-9 text-right hover:text-[#0f764a]"
                  title={lang === 'vi' ? 'Nhấn để đặt về 100%' : 'Click to reset 100%'}
                >
                  {gridZoom}%
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right AI Data Analyst Panel */}
        {showAiPanel && (
          <aside className="w-full sm:w-96 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col shrink-0">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {t(lang, 'excelAiTitle')}
                </h3>
              </div>
              <button type="button" onClick={onCloseAiPanel} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 flex-1 overflow-y-auto space-y-4">
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => setAiMode('analyze')}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                    aiMode === 'analyze'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {t(lang, 'excelAnalyze')}
                </button>
                <button
                  type="button"
                  onClick={() => setAiMode('generate')}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                    aiMode === 'generate'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {t(lang, 'excelGenerateTable')}
                </button>
              </div>

              <div>
                <textarea
                  rows={3}
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder={t(lang, 'excelPromptPlaceholder')}
                  className="w-full p-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={runExcelAi}
                  className="mt-2 w-full flex items-center justify-center gap-2 py-2 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold transition-colors"
                >
                  {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>{aiMode === 'analyze' ? t(lang, 'excelAnalyze') : t(lang, 'excelGenerateTable')}</span>
                </button>
              </div>

              {aiError && (
                <div className="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
                  {aiError}
                </div>
              )}

              {aiResult && (
                <div className="space-y-4 text-xs">
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1">
                      {lang === 'vi' ? 'Tổng quan điều hành' : 'Executive Summary'}
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{aiResult.executiveSummary}</p>
                  </div>

                  {aiResult.insights?.length > 0 && (
                    <div>
                      <div className="font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                        {lang === 'vi' ? 'Nhận định chính' : 'Key Insights'}
                      </div>
                      <ul className="space-y-1.5 list-disc pl-4 text-slate-600 dark:text-slate-300">
                        {aiResult.insights.map((ins, i) => (
                          <li key={i}>{ins}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {aiResult.anomalies?.length > 0 && (
                    <div>
                      <div className="font-semibold text-amber-700 dark:text-amber-400 mb-1.5">
                        {lang === 'vi' ? 'Điểm cần lưu ý / Bất thường' : 'Anomalies & Risks'}
                      </div>
                      <ul className="space-y-1.5 list-disc pl-4 text-slate-600 dark:text-slate-300">
                        {aiResult.anomalies.map((an, i) => (
                          <li key={i}>{an}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {aiResult.suggestedFormulas?.length > 0 && (
                    <div>
                      <div className="font-semibold text-slate-800 dark:text-slate-200 mb-2">
                        {lang === 'vi' ? 'Công thức đề xuất' : 'Suggested Formulas'}
                      </div>
                      <div className="space-y-2">
                        {aiResult.suggestedFormulas.map((sf, idx) => (
                          <div
                            key={idx}
                            className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-800 dark:text-slate-100">{sf.label}</span>
                              <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                                {sf.targetCell}
                              </span>
                            </div>
                            <code className="block px-2 py-1 rounded bg-slate-100 dark:bg-slate-900 font-mono text-[11px] text-slate-800 dark:text-slate-200 overflow-x-auto">
                              {sf.formula}
                            </code>
                            <p className="text-slate-500 dark:text-slate-400">{sf.explanation}</p>
                            <button
                              type="button"
                              onClick={() => {
                                const target = sf.targetCell.toUpperCase().replace(/[^A-Z0-9]/g, '');
                                if (target) {
                                  setCellRaw(target, sf.formula);
                                  selectSingleCell(target);
                                }
                              }}
                              className="w-full py-1.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-medium hover:bg-emerald-100 dark:hover:bg-emerald-900/60"
                            >
                              {t(lang, 'excelApplyFormula')} ({sf.targetCell})
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
        )}

        {showColumnStats && (
          <ColumnStatsDrawer
            lang={lang}
            sheet={activeSheet}
            colLetter={anchorCell.replace(/\d+$/, '') || 'A'}
            rowCount={rowCount}
            onClose={() => setShowColumnStats(false)}
          />
        )}
      </div>

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-12 right-5 z-50 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium shadow-lg border border-slate-700">
          {toastMsg}
        </div>
      )}

      {/* Excel Pro Modals */}
      {showPivotModal && (
        <PivotTableModal
          lang={lang}
          sheet={activeSheet}
          onCreatePivotSheet={(newSheet) => {
            commitChange({
              ...payload,
              sheets: [...payload.sheets, newSheet],
              activeSheetId: newSheet.id,
            });
            notify(lang === 'vi' ? `Đã tạo Pivot Sheet "${newSheet.name}"!` : `Created Pivot Sheet "${newSheet.name}"!`);
          }}
          onClose={() => setShowPivotModal(false)}
        />
      )}

      {showValidationModal && (
        <DataValidationModal
          lang={lang}
          selectionLabel={selectionLabel}
          initialOptions={activeSheet.validations?.[anchorCell] || []}
          onApply={applyDropdownValidation}
          onClose={() => setShowValidationModal(false)}
        />
      )}

      {showOcrModal && (
        <ReceiptOcrModal
          lang={lang}
          onInsertOcrSheet={handleInsertOcrSheet}
          onClose={() => setShowOcrModal(false)}
        />
      )}

      {showGoalSeek && (
        <GoalSeekModal
          lang={lang}
          sheet={activeSheet}
          defaultTargetCell={anchorCell}
          onApplyValue={(cell, val) => {
            setCellRaw(cell, val);
            notify(
              lang === 'vi'
                ? `Đã cập nhật ô ${cell} = ${val} theo lời giải Goal Seek!`
                : `Updated ${cell} = ${val} from Goal Seek!`
            );
          }}
          onClose={() => setShowGoalSeek(false)}
        />
      )}

      {showDataTools && (
        <ExcelDataToolsModal
          lang={lang}
          sheet={activeSheet}
          defaultCol={anchorCell.replace(/\d+$/, '') || 'A'}
          onApplyCells={(nextCells, msg) => {
            updateActiveSheet((s) => ({ ...s, cells: nextCells }));
            notify(msg);
          }}
          onClose={() => setShowDataTools(false)}
        />
      )}

      {showSparklineModal && (
        <SparklineGroupModal
          lang={lang}
          targetCell={anchorCell}
          existingGroups={activeSheet.rowGroups || []}
          onSaveSparkline={(cell, cfg) => {
            updateActiveSheet((s) => {
              const nextSpark = { ...(s.sparklines || {}) };
              if (!cfg) delete nextSpark[cell];
              else nextSpark[cell] = cfg;
              return { ...s, sparklines: nextSpark };
            });
            notify(
              cfg
                ? lang === 'vi'
                  ? `Đã chèn Sparkline vào ô ${cell}!`
                  : `Inserted Sparkline in ${cell}!`
                : lang === 'vi'
                ? `Đã xóa Sparkline tại ${cell}`
                : `Removed Sparkline from ${cell}`
            );
          }}
          onAddRowGroup={(grp: ExcelRowGroup) => {
            updateActiveSheet((s) => ({
              ...s,
              rowGroups: [...(s.rowGroups || []), grp],
            }));
            notify(lang === 'vi' ? `Đã tạo nhóm hàng "${grp.label}"` : `Added row group "${grp.label}"`);
          }}
          onToggleRowGroup={(id) => {
            updateActiveSheet((s) => ({
              ...s,
              rowGroups: (s.rowGroups || []).map((g) => (g.id === id ? { ...g, collapsed: !g.collapsed } : g)),
            }));
          }}
          onDeleteRowGroup={(id) => {
            updateActiveSheet((s) => ({
              ...s,
              rowGroups: (s.rowGroups || []).filter((g) => g.id !== id),
            }));
          }}
          onClose={() => setShowSparklineModal(false)}
        />
      )}

      {/* Excel Pro+ Modals (B1–B10) */}
      {showCondFormatModal && (
        <ConditionalFormatModal
          lang={lang}
          selectionRange={selectionLabel}
          rules={activeSheet.conditionalRules || []}
          onAddRule={(rule: ExcelConditionalRule) => {
            updateActiveSheet((s) => ({
              ...s,
              conditionalRules: [...(s.conditionalRules || []), rule],
            }));
            notify(lang === 'vi' ? `Đã áp dụng định dạng có điều kiện cho ${rule.range}` : `Added rule for ${rule.range}`);
          }}
          onDeleteRule={(id) => {
            updateActiveSheet((s) => ({
              ...s,
              conditionalRules: (s.conditionalRules || []).filter((r) => r.id !== id),
            }));
          }}
          onClose={() => setShowCondFormatModal(false)}
        />
      )}

      {activeFilterCol && (
        <ColumnFilterPopover
          colLetter={activeFilterCol}
          uniqueValues={Array.from(getUniqueColValues(activeFilterCol).keys())}
          currentFilter={activeSheet.columnFilters?.[activeFilterCol]}
          onSortCol={(dir) => handleSortColumn(dir, activeFilterCol)}
          onApplyFilter={(filter: ExcelColumnFilter | null) => {
            updateActiveSheet((s) => {
              const next = { ...(s.columnFilters || {}) };
              if (!filter) delete next[activeFilterCol];
              else next[activeFilterCol] = filter;
              return { ...s, columnFilters: next };
            });
          }}
          onClose={() => setActiveFilterCol(null)}
        />
      )}

      {showNoteModal && (
        <CellNoteModal
          cellKey={anchorCell}
          initialNote={activeSheet.notes?.[anchorCell] || ''}
          onSave={(note) => {
            updateActiveSheet((s) => {
              const nextNotes = { ...(s.notes || {}) };
              if (!note) delete nextNotes[anchorCell];
              else nextNotes[anchorCell] = note;
              return { ...s, notes: nextNotes };
            });
            notify(note ? `Đã lưu ghi chú cho ô ${anchorCell}!` : `Đã xóa ghi chú ô ${anchorCell}`);
          }}
          onClose={() => setShowNoteModal(false)}
        />
      )}

      {showFinanceToolkit && (
        <VnFinanceToolkitModal
          lang={lang}
          sheets={payload.sheets}
          onCreateSheet={(newSheet) => {
            commitChange({
              ...payload,
              sheets: [...payload.sheets, newSheet],
              activeSheetId: newSheet.id,
            });
            notify(lang === 'vi' ? `Đã tạo Sheet "${newSheet.name}"!` : `Created sheet "${newSheet.name}"!`);
          }}
          onClose={() => setShowFinanceToolkit(false)}
        />
      )}

      {showCopilotModal && (
        <AiFormulaCopilotModal
          lang={lang}
          activeCell={anchorCell}
          sheetName={activeSheet.name}
          tablePreview={buildTablePreview()}
          namedRanges={activeSheet.namedRanges}
          onInsertFormula={(cellKey, formula) => {
            const cleanKey = cellKey.toUpperCase().replace(/[^A-Z0-9]/g, '') || anchorCell;
            setCellRaw(cleanKey, formula);
            selectSingleCell(cleanKey);
            notify(lang === 'vi' ? `Đã chèn công thức AI vào ô ${cleanKey}!` : `Inserted AI formula into ${cleanKey}!`);
          }}
          onClose={() => setShowCopilotModal(false)}
        />
      )}

      {showCellImageModal && (
        <CellImageQrModal
          cellKey={anchorCell}
          current={activeSheet.cellImages?.[anchorCell]}
          onSave={(img: ExcelCellImage | null) => {
            updateActiveSheet((s) => {
              const nextImgs = { ...(s.cellImages || {}) };
              if (!img) delete nextImgs[anchorCell];
              else nextImgs[anchorCell] = img;
              return { ...s, cellImages: nextImgs };
            });
            notify(img ? `Đã chèn ảnh/QR vào ô ${anchorCell}!` : `Đã xóa ảnh ô ${anchorCell}`);
          }}
          onClose={() => setShowCellImageModal(false)}
        />
      )}

      {nameHistoryTab && (
        <NameManagerHistoryModal
          lang={lang}
          initialTab={nameHistoryTab}
          selectionRange={selectionLabel}
          activeCell={anchorCell}
          namedRanges={activeSheet.namedRanges || {}}
          editHistory={activeSheet.editHistory || []}
          onUpdateNamedRanges={(next) => {
            updateActiveSheet((s) => ({ ...s, namedRanges: next }));
            notify(lang === 'vi' ? 'Đã cập nhật Vùng đặt tên!' : 'Updated Named Ranges!');
          }}
          onInsertNameFormula={(formula) => {
            setCellRaw(anchorCell, formula);
            notify(lang === 'vi' ? `Đã chèn ${formula} vào ô ${anchorCell}` : `Inserted ${formula}`);
          }}
          onRestoreCellValue={(cellKey, val) => {
            setCellRaw(cellKey, val);
            selectSingleCell(cellKey);
            notify(lang === 'vi' ? `Đã khôi phục ô ${cellKey} về "${val || '(trống)'}"` : `Restored ${cellKey}`);
          }}
          onClose={() => setNameHistoryTab(null)}
        />
      )}

      {backstageTab && (
        <OfficeBackstageModal
          docType="excel"
          title={title}
          lang={lang}
          initialTab={backstageTab}
          allDocs={allDocs}
          printHtml={buildSheetPrintHtml()}
          onNewBlank={(type) => onCreateDoc?.(type)}
          onApplyTemplate={applyVnTemplate}
          onOpenDoc={(id) => onOpenDoc?.(id)}
          onImportLocalFile={(file) => {
            void importWorkbookFile(file);
          }}
          onSaveNow={() => onSaveNow?.()}
          onSaveAs={(newTitle, folder) => onSaveAs?.(newTitle, folder)}
          onExportFormat={(fmt) => {
            if (fmt === 'xlsx') exportXlsx();
            else if (fmt === 'csv') exportCsv();
            else if (fmt === 'pdf') void handleExportPdf();
          }}
          onClose={() => setBackstageTab(null)}
        />
      )}

      {showPowerCleanModal && (
        <ExcelPowerCleanModal
          lang={lang}
          sheets={payload.sheets}
          activeSheet={activeSheet}
          onUpdateActiveSheet={(nextCells, nextStyles, message) => {
            updateActiveSheet((s) => ({
              ...s,
              cells: nextCells,
              styles: nextStyles ?? s.styles,
            }));
            if (message) notify(message);
          }}
          onClose={() => setShowPowerCleanModal(false)}
        />
      )}

      {showVnCalcModal && (
        <VnCalculatorsModal
          lang={lang}
          onCreateExcelSheet={(sheetTitle, rows) => {
            const newCells: Record<string, string> = {};
            const newStyles: Record<string, CellStyle> = {};
            rows.forEach((row, rIdx) => {
              row.slice(0, COLS_COUNT).forEach((val, cIdx) => {
                const key = `${colIndexToLetter(cIdx)}${rIdx + 1}`;
                newCells[key] = String(val ?? '');
                if (rIdx === 0) {
                  newStyles[key] = { bold: true, bg: '#f1f5f9', align: cIdx === 0 ? 'left' : 'right' };
                } else if (rIdx === rows.length - 1) {
                  newStyles[key] = { bold: true, bg: '#ecfdf5', align: cIdx === 0 ? 'left' : 'right' };
                } else if (!Number.isNaN(Number(val)) && val !== '') {
                  newStyles[key] = { align: 'right', format: Math.abs(Number(val)) >= 10000 ? 'vnd' : 'number' };
                }
              });
            });
            const newSheetId = `sheet_calc_${Date.now()}`;
            const newSheet: ExcelSheet = {
              id: newSheetId,
              name: sheetTitle.slice(0, 24),
              cells: newCells,
              styles: newStyles,
            };
            commitChange({
              ...payload,
              sheets: [...payload.sheets, newSheet],
              activeSheetId: newSheetId,
            });
            notify(`Đã tạo sheet "${sheetTitle}" thành công!`);
          }}
          onClose={() => setShowVnCalcModal(false)}
        />
      )}

      {showVietQrModal && (
        <VietQrBarcodeModal
          lang={lang}
          onClose={() => setShowVietQrModal(false)}
        />
      )}

      {showPdfStudioModal && (
        <PdfStudioModal
          lang={lang}
          onClose={() => setShowPdfStudioModal(false)}
        />
      )}

      {showConsolidateModal && (
        <ExcelConsolidateAndSparklineModal
          lang={lang}
          sheets={payload.sheets}
          activeSheet={activeSheet}
          onCreateMergedSheet={(sheetName, rows) => {
            const newCells: Record<string, string> = {};
            const newStyles: Record<string, CellStyle> = {};
            rows.forEach((row, rIdx) => {
              row.slice(0, COLS_COUNT).forEach((val, cIdx) => {
                const key = `${colIndexToLetter(cIdx)}${rIdx + 1}`;
                newCells[key] = String(val ?? '');
                if (rIdx === 0) newStyles[key] = { bold: true, bg: '#f1f5f9' };
              });
            });
            const newSheetId = `sheet_merge_${Date.now()}`;
            const newSheet: ExcelSheet = {
              id: newSheetId,
              name: sheetName.slice(0, 24),
              cells: newCells,
              styles: newStyles,
            };
            commitChange({
              ...payload,
              sheets: [...payload.sheets, newSheet],
              activeSheetId: newSheetId,
            });
            notify(`Đã gom dữ liệu & tạo sheet "${sheetName}" (${rows.length} dòng)!`);
          }}
          onApplyBatchSparklines={(updates, toggleDataBars) => {
            updateActiveSheet((s) => ({
              ...s,
              sparklines: { ...(s.sparklines || {}), ...updates },
              showDataBars: toggleDataBars !== undefined ? toggleDataBars : s.showDataBars,
            }));
            notify(`Đã chèn ${Object.keys(updates).length} biểu đồ mini Sparklines!`);
          }}
          onClose={() => setShowConsolidateModal(false)}
        />
      )}

      {showVnEncodingModal && (
        <VnEncodingModal
          lang={lang}
          onApplyExcelSheet={(action) => {
            let count = 0;
            const nextCells: Record<string, string> = { ...activeSheet.cells };
            for (const [k, v] of Object.entries(nextCells)) {
              if (!v || v.startsWith('=')) continue;
              const conv = transformVietnameseText(v, action);
              if (conv !== v) {
                nextCells[k] = conv;
                count++;
              }
            }
            updateActiveSheet((s) => ({ ...s, cells: nextCells }));
            notify(`Đã chuyển mã Tiếng Việt cho ${count} ô trong Sheet "${activeSheet.name}"!`);
            return count;
          }}
          onClose={() => setShowVnEncodingModal(false)}
        />
      )}

      {showCellSizeModal && (
        <ExcelCellFormatModal
          lang={lang}
          selectedRows={selectedBounds.rows}
          selectedCols={selectedBounds.cols}
          currentRowHeight={getRowHeight(selectedBounds.minR)}
          currentColWidth={getColWidth(selectedBounds.cols[0] || 'A', selectedBounds.minC)}
          hiddenRowsCount={activeSheet.hiddenRows?.length || 0}
          hiddenColsCount={activeSheet.hiddenCols?.length || 0}
          colsCount={activeColsCount}
          onSetRowHeights={(rows, h) => {
            updateActiveSheet((s) => {
              const next = { ...(s.rowHeights || {}) };
              rows.forEach((r) => {
                next[r] = h;
              });
              return { ...s, rowHeights: next };
            });
            notify(lang === 'vi' ? `Đã đặt chiều cao ${h}px cho ${rows.length} hàng!` : `Set ${rows.length} rows to ${h}px!`);
          }}
          onSetColWidths={(cols, w) => {
            updateActiveSheet((s) => {
              const next = { ...(s.colWidths || {}) };
              cols.forEach((c) => {
                next[c] = w;
              });
              return { ...s, colWidths: next };
            });
            notify(lang === 'vi' ? `Đã đặt độ rộng ${w}px cho ${cols.length} cột!` : `Set ${cols.length} cols to ${w}px!`);
          }}
          onAutoFitRows={autoFitRows}
          onAutoFitCols={autoFitColumns}
          onHideRows={(rows) => {
            updateActiveSheet((s) => ({
              ...s,
              hiddenRows: Array.from(new Set([...(s.hiddenRows || []), ...rows])),
            }));
            notify(lang === 'vi' ? `Đã ẩn ${rows.length} hàng!` : `Hidden ${rows.length} rows!`);
          }}
          onHideCols={(cols) => {
            updateActiveSheet((s) => ({
              ...s,
              hiddenCols: Array.from(new Set([...(s.hiddenCols || []), ...cols])),
            }));
            notify(lang === 'vi' ? `Đã ẩn ${cols.length} cột!` : `Hidden ${cols.length} cols!`);
          }}
          onUnhideAll={() => {
            updateActiveSheet((s) => ({ ...s, hiddenRows: [], hiddenCols: [] }));
            notify(lang === 'vi' ? 'Đã hiện lại toàn bộ hàng và cột bị ẩn!' : 'Unhidden all rows & columns!');
          }}
          onResetAllSizes={() => {
            updateActiveSheet((s) => ({ ...s, rowHeights: {}, colWidths: {} }));
            notify(lang === 'vi' ? 'Đã đặt lại kích thước hàng & cột mặc định!' : 'Reset all cell sizes!');
          }}
          onAddColumns={(delta) => {
            updateActiveSheet((s) => ({
              ...s,
              colCount: Math.min(26, (s.colCount || 14) + delta),
            }));
            notify(lang === 'vi' ? `Đã mở rộng thêm ${delta} cột!` : `Added ${delta} columns!`);
          }}
          onClose={() => setShowCellSizeModal(false)}
        />
      )}

      {showProToolkitModal && (
        <ExcelProToolkitModal
          lang={lang}
          sheet={activeSheet}
          evaluatedMap={evaluatedMap}
          anchorCell={anchorCell}
          focusCell={focusCell}
          rowCount={rowCount}
          colsCount={activeColsCount}
          onApplySheetUpdate={(updater, msg) => {
            updateActiveSheet(updater);
            notify(msg);
          }}
          onExportFitPdf={handleExportFitPdf}
          onClose={() => setShowProToolkitModal(false)}
        />
      )}

      {showAesVaultModal && (
        <AesVaultLockModal
          lang={lang}
          docType="excel"
          docTitle={title}
          currentPayload={payload}
          onRestoreDecrypted={(restored) => {
            const ep = restored as ExcelPayload;
            if (ep && Array.isArray(ep.sheets) && ep.sheets.length > 0) {
              commitChange(ep);
              notify('Đã giải mã AES-256 và khôi phục toàn bộ Workbook Excel!');
            }
          }}
          onClose={() => setShowAesVaultModal(false)}
        />
      )}

      {showBatchInvoiceModal && (
        <BatchInvoiceOcrModal
          lang={lang}
          onClose={() => setShowBatchInvoiceModal(false)}
          onExportRowsToExcel={handleBatchInvoicesToSheet}
        />
      )}

      {whatIfTab && (
        <ExcelWhatIfProModal
          lang={lang}
          sheet={activeSheet}
          evaluatedMap={evaluatedMap}
          anchorCell={anchorCell}
          initialTab={whatIfTab}
          onApplyCellValue={(cell, value, message) => {
            setCellRaw(cell, value);
            notify(message);
          }}
          onUpdateSheet={(updater, message) => {
            updateActiveSheet(updater);
            notify(message);
          }}
          onCreateScenarioSheet={(sheetName, cells, styles) => {
            const newId = `sh_scen_${Date.now()}`;
            const nextSheets: ExcelSheet[] = [
              ...payload.sheets,
              { id: newId, name: sheetName, cells, styles },
            ];
            commitChange({ ...payload, sheets: nextSheets, activeSheetId: newId });
            notify(lang === 'vi' ? `Đã tạo Sheet "${sheetName}"!` : `Created sheet "${sheetName}"!`);
          }}
          onJumpToCell={(cell) => {
            setAnchorCell(cell);
            setFocusCell(cell);
            notify(lang === 'vi' ? `Đã chuyển tới ô ${cell}` : `Jumped to ${cell}`);
          }}
          onClose={() => setWhatIfTab(null)}
        />
      )}

      {showCalcGoalSeekModal && (
        <SheetGoalSeekScenarioModal
          lang={lang}
          sheet={activeSheet}
          onApplyCellValue={(cellKey, value) => {
            setCellRaw(cellKey, value);
            notify(lang === 'vi' ? `Đã áp dụng nghiệm Goal Seek vào ô ${cellKey} = ${value}` : `Applied Goal Seek to ${cellKey}`);
          }}
          onCreateScenarioSheet={(newSheet) => {
            const nextSheets = [...payload.sheets, newSheet];
            commitChange({ ...payload, sheets: nextSheets, activeSheetId: newSheet.id });
            notify(lang === 'vi' ? `Đã tạo Sheet "${newSheet.name}"!` : `Created sheet "${newSheet.name}"!`);
          }}
          onClose={() => setShowCalcGoalSeekModal(false)}
        />
      )}

      {showFilterViewsModal && (
        <FilterViewsModal
          lang={lang}
          filterViews={activeSheet.filterViews || []}
          activeFilterViewId={activeSheet.activeFilterViewId}
          currentFilters={activeSheet.columnFilters || {}}
          onSaveNewView={(viewName) => {
            const newView = {
              id: `fv_${Date.now()}`,
              name: viewName,
              columnFilters: { ...(activeSheet.columnFilters || {}) },
              createdAt: Date.now(),
            };
            updateActiveSheet((s) => ({
              ...s,
              filterViews: [...(s.filterViews || []), newView],
              activeFilterViewId: newView.id,
            }));
            notify(lang === 'vi' ? `Đã lưu chế độ lọc "${viewName}"!` : `Saved Filter View "${viewName}"!`);
          }}
          onApplyView={(view) => {
            if (!view) {
              updateActiveSheet((s) => ({
                ...s,
                columnFilters: {},
                activeFilterViewId: undefined,
              }));
              notify(lang === 'vi' ? 'Đã tắt bộ lọc cá nhân!' : 'Cleared Filter View!');
            } else {
              updateActiveSheet((s) => ({
                ...s,
                columnFilters: { ...view.columnFilters },
                activeFilterViewId: view.id,
              }));
              notify(lang === 'vi' ? `Đang xem bộ lọc "${view.name}"` : `Applied Filter View "${view.name}"`);
            }
          }}
          onDeleteView={(id) => {
            updateActiveSheet((s) => ({
              ...s,
              filterViews: (s.filterViews || []).filter((v) => v.id !== id),
              activeFilterViewId: s.activeFilterViewId === id ? undefined : s.activeFilterViewId,
            }));
          }}
          onClose={() => setShowFilterViewsModal(false)}
        />
      )}

      {showSmartTableModal && (
        <SmartTableBuilderModal
          lang={lang}
          defaultRange={selectionLabel.includes(':') ? selectionLabel : 'A1:F8'}
          onApplySmartTable={(cfg) => {
            updateActiveSheet((s) => applySmartTableToSheet(s, cfg));
            notify(lang === 'vi' ? `Đã tạo Bảng thông minh "${cfg.name}"!` : `Applied Smart Table "${cfg.name}"!`);
          }}
          onClose={() => setShowSmartTableModal(false)}
        />
      )}

      {showSmartCleanupModal && (
        <SmartCleanupModal
          lang={lang}
          sheet={activeSheet}
          rowCount={rowCount}
          colCount={activeColsCount}
          onApplyCleanup={(nextCells, summary) => {
            updateActiveSheet((s) => ({ ...s, cells: nextCells }));
            notify(summary);
          }}
          onClose={() => setShowSmartCleanupModal(false)}
        />
      )}

      {/* Right-Click Cell / Row / Column Context Menu */}
      {contextMenu && (
        <SheetContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          lang={lang}
          targetCell={contextMenu.cellKey}
          selectionLabel={selectionLabel}
          hasInternalClipboard={Boolean(internalClipboard)}
          isUnlocked={(activeSheet.unlockedCells || []).includes(contextMenu.cellKey)}
          onClose={() => setContextMenu(null)}
          onCut={() => void copyOrCutSelection('cut')}
          onCopy={() => void copyOrCutSelection('copy')}
          onPaste={(mode) => pasteFromInternalClipboard(mode)}
          onInsertRow={() => mutateRowStructure('insert')}
          onDeleteRow={() => mutateRowStructure('delete')}
          onInsertCol={() => mutateColStructure('insert')}
          onDeleteCol={() => mutateColStructure('delete')}
          onClear={(mode) => clearSelection(mode)}
          onToggleMerge={toggleMergeSelection}
          onOpenNote={() => setShowNoteModal(true)}
          onOpenHyperlink={() => setShowHyperlinkModal(true)}
          onSort={(dir) => handleSortColumn(dir, contextMenu.cellKey.replace(/\d+$/, ''))}
          onAutoFitCol={() => autoFitColumns([contextMenu.cellKey.replace(/\d+$/, '')])}
          onOpenCellSize={() => setShowCellSizeModal(true)}
          onToggleUnlock={() => {
            updateActiveSheet((s) => {
              const cur = new Set(s.unlockedCells || []);
              const already = cur.has(contextMenu.cellKey);
              for (const k of selectedRangeCells) {
                if (already) cur.delete(k);
                else cur.add(k);
              }
              return { ...s, unlockedCells: Array.from(cur) };
            });
            notify(lang === 'vi' ? `Đã cập nhật quyền sửa khi bảo vệ cho vùng ${selectionLabel}` : 'Updated cell lock status');
          }}
          targetCellValue={String(evaluatedMap[contextMenu.cellKey] ?? activeSheet.cells[contextMenu.cellKey] ?? '').trim()}
          onQuickFormat={(patch) => updateRangeStyle(patch)}
          onFilterByValue={() => {
            const colLetter = contextMenu.cellKey.replace(/\d+$/, '') || 'A';
            const targetVal = String(evaluatedMap[contextMenu.cellKey] ?? activeSheet.cells[contextMenu.cellKey] ?? '').trim();
            const uniqueVals = new Set<string>();
            for (let r = 2; r <= rowCount; r++) {
              const k = `${colLetter}${r}`;
              const v = String(evaluatedMap[k] ?? activeSheet.cells[k] ?? '').trim();
              if (v !== '' && v !== targetVal) uniqueVals.add(v);
            }
            updateActiveSheet((s) => ({
              ...s,
              columnFilters: {
                ...(s.columnFilters || {}),
                [colLetter]: { excludedValues: Array.from(uniqueVals) },
              },
            }));
            notify(lang === 'vi' ? `Đã lọc cột ${colLetter} theo giá trị "${targetVal || '(trống)'}"` : `Filtered ${colLetter}`);
          }}
          onFreezeAtCell={() => {
            const pos = parseCellRef(contextMenu.cellKey);
            if (!pos) return;
            updateActiveSheet((s) => ({ ...s, freezeRow1: pos.row > 0, freezeRows: pos.row, freezeCols: pos.col }));
            notify(lang === 'vi' ? `Đã cố định khung tại ô ${contextMenu.cellKey}!` : `Frozen at ${contextMenu.cellKey}!`);
          }}
          onApplyStatusChips={() => {
            const keys = Array.from(selectedSet);
            if (keys.length === 0) return;
            const opts = lang === 'vi'
              ? ['Chưa làm', 'Đang xử lý', 'Chờ duyệt', 'Hoàn thành', 'Trễ hạn']
              : ['Pending', 'In Progress', 'Done', 'Overdue'];
            updateActiveSheet((s) => {
              const nextVal = { ...(s.validations || {}) };
              const nextColors = { ...(s.dropdownColors || {}) };
              const nextCells = { ...s.cells };
              keys.forEach((k) => {
                nextVal[k] = opts;
                nextColors[k] = { ...STATUS_DROPDOWN_COLOR_PRESET };
                if (!nextCells[k]) nextCells[k] = opts[0];
              });
              return { ...s, validations: nextVal, dropdownColors: nextColors, cells: nextCells };
            });
            notify(lang === 'vi' ? `Đã gắn Nhãn trạng thái màu cho ${selectedSet.size} ô!` : 'Applied Status Chips!');
          }}
        />
      )}

      {/* Right-Click Sheet Tab Context Menu */}
      {tabContextMenu && (() => {
        const idx = payload.sheets.findIndex((sh) => sh.id === tabContextMenu.sheetId);
        const targetSheet = payload.sheets[idx];
        if (!targetSheet) return null;
        return (
          <SheetTabContextMenu
            x={tabContextMenu.x}
            y={tabContextMenu.y}
            lang={lang}
            sheet={targetSheet}
            canMoveLeft={idx > 0}
            canMoveRight={idx < payload.sheets.length - 1}
            canDelete={payload.sheets.length > 1}
            canHide={payload.sheets.filter((sh) => !sh.hidden).length > 1}
            onClose={() => setTabContextMenu(null)}
            onRename={() => setRenamingSheetId(targetSheet.id)}
            onDuplicate={() => duplicateSheet(targetSheet.id)}
            onMove={(dir) => moveSheet(targetSheet.id, dir)}
            onSetTabColor={(color) => setSheetTabColor(targetSheet.id, color)}
            onToggleProtect={() => {
              commitChange({ ...payload, activeSheetId: targetSheet.id });
              setNotesProtectTab('protect');
            }}
            onHide={() => hideSheet(targetSheet.id)}
            onDelete={() => deleteSheet(targetSheet.id)}
          />
        );
      })()}

      {/* Multi-Level Sort Modal */}
      {showMultiSortModal && (
        <MultiSortModal
          lang={lang}
          colsCount={activeColsCount}
          sheet={activeSheet}
          onApply={handleMultiSort}
          onClose={() => setShowMultiSortModal(false)}
        />
      )}

      {/* Cell Hyperlink Modal */}
      {showHyperlinkModal && (
        <CellHyperlinkModal
          lang={lang}
          cellKey={anchorCell}
          initialUrl={selectedStyle.hyperlink || ''}
          initialText={activeSheet.cells[anchorCell] || ''}
          onSave={(url, displayText) => {
            setCellRaw(anchorCell, displayText);
            updateRangeStyle({ hyperlink: url });
            notify(lang === 'vi' ? `Đã gắn liên kết vào ô ${anchorCell}!` : `Saved hyperlink in ${anchorCell}!`);
          }}
          onRemove={() => {
            updateRangeStyle({ hyperlink: undefined });
            notify(lang === 'vi' ? 'Đã xóa liên kết khỏi ô.' : 'Removed hyperlink.');
          }}
          onClose={() => setShowHyperlinkModal(false)}
        />
      )}

      {/* Page Setup Modal (Print Area, Margins, Header/Footer, Repeat Row 1) */}
      {showPageSetupModal && (
        <PageSetupModal
          lang={lang}
          sheet={activeSheet}
          selectionLabel={selectionLabel}
          orientation={printOrientation}
          paperSize={printPaperSize}
          showGridlines={showGridlines}
          onChangeOrientation={setPrintOrientation}
          onChangePaperSize={setPrintPaperSize}
          onToggleGridlines={() => setShowGridlines((v) => !v)}
          onSavePageConfig={(patch) => {
            updateActiveSheet((s) => ({ ...s, ...patch }));
            notify(lang === 'vi' ? 'Đã lưu thiết lập trang in!' : 'Saved Page Setup!');
          }}
          onOpenPrintPreview={() => setBackstageTab('print')}
          onClose={() => setShowPageSetupModal(false)}
        />
      )}

      {/* All Notes Navigator & Password-Protected Sheet Protection Modal */}
      {notesProtectTab && (
        <AllNotesAndProtectModal
          lang={lang}
          initialTab={notesProtectTab}
          sheet={activeSheet}
          selectionLabel={selectionLabel}
          selectedCells={selectedRangeCells}
          onJumpToCell={(k) => selectSingleCell(k)}
          onDeleteNote={(k) => {
            updateActiveSheet((s) => {
              const nextNotes = { ...(s.notes || {}) };
              delete nextNotes[k];
              return { ...s, notes: nextNotes };
            });
            notify(lang === 'vi' ? `Đã xóa ghi chú tại ô ${k}` : `Deleted note at ${k}`);
          }}
          onUpdateProtection={(nextProtected, password, unlockedCells) => {
            updateActiveSheet((s) => ({
              ...s,
              protected: nextProtected,
              protectPassword: password,
              unlockedCells,
            }));
            notify(
              nextProtected
                ? lang === 'vi'
                  ? 'Đã bật khóa bảo vệ trang tính!'
                  : 'Sheet protection enabled!'
                : lang === 'vi'
                ? 'Đã mở khóa trang tính!'
                : 'Sheet unprotected!'
            );
          }}
          onClose={() => setNotesProtectTab(null)}
        />
      )}

      {showExecutiveKpiModal && (
        <ExecutiveKpiDashboardModal
          lang={lang}
          docTitle={title}
          sheet={activeSheet}
          evalCellValue={(cellId) =>
            String(
              evaluateCell(
                cellId,
                activeSheet.cells,
                new Set(),
                activeSheet.namedRanges,
                allSheetsCellsMap,
                activeSheet.name
              ) ?? ''
            )
          }
          onExportPpt={onCreatePptDoc}
          onClose={() => setShowExecutiveKpiModal(false)}
        />
      )}
      {showSheetProMaxModal && (
        <VinaSheetProMaxModal
          lang={lang}
          sheets={payload.sheets}
          activeSheet={activeSheet}
          allSheetsCellsMap={allSheetsCellsMap}
          onUpdateActiveCells={(nextCells, toastMessage) => {
            updateActiveSheet((s) => ({ ...s, cells: nextCells }));
            notify(toastMessage);
          }}
          onAddConsolidatedSheet={(name, cells) => {
            const newId = `sh_cons_${Date.now()}`;
            onChange({
              ...payload,
              activeSheetId: newId,
              sheets: [...payload.sheets, { id: newId, name, cells, styles: {} }],
            });
            notify(lang === 'vi' ? `Đã tạo sheet tổng hợp "${name}"!` : `Created "${name}"!`);
          }}
          onJumpToCell={(cellId) => {
            setAnchorCell(cellId);
            setFocusCell(cellId);
            setNameBoxDraft(cellId);
          }}
          onClose={() => setShowSheetProMaxModal(false)}
        />
      )}
      {showSheetApexModal && (
        <VinaSheetApexModal
          open={showSheetApexModal}
          title={title}
          payload={payload}
          selectedCell={anchorCell}
          lang={lang}
          allDocs={allDocs}
          onClose={() => setShowSheetApexModal(false)}
          onChange={(next) => onChange(next)}
          onCreateWordDoc={onCreateWordDoc}
        />
      )}
      {pivotAnomalyTab && (
        <VinaSheetPivotAnomalyModal
          lang={lang}
          sheet={activeSheet}
          evaluatedMap={evaluatedMap}
          initialTab={pivotAnomalyTab}
          onJumpToCell={(cellRef) => {
            setAnchorCell(cellRef);
            setFocusCell(cellRef);
            setNameBoxDraft(cellRef);
            notify(lang === 'vi' ? `Đã chọn ô bất thường ${cellRef}` : `Jumped to ${cellRef}`);
          }}
          onHighlightAnomalies={(cellRefs) => {
            if (!cellRefs.length) return;
            updateActiveSheet((s) => {
              const nextStyles = { ...s.styles };
              const nextNotes = { ...(s.notes || {}) };
              cellRefs.forEach((ref) => {
                nextStyles[ref] = {
                  ...(nextStyles[ref] || {}),
                  bg: '#ffe4e6',
                  color: '#be123c',
                  bold: true,
                };
                if (!nextNotes[ref]) {
                  nextNotes[ref] = '⚠️ Cảnh báo số liệu bất thường (VinaSheet Anomaly Detector)';
                }
              });
              return { ...s, styles: nextStyles, notes: nextNotes };
            });
            notify(
              lang === 'vi'
                ? `Đã tô màu đỏ cảnh báo & gắn ghi chú cho ${cellRefs.length} ô bất thường!`
                : `Highlighted ${cellRefs.length} anomaly cells!`
            );
          }}
          onInsertPivotSheet={(sheetName, rows) => {
            const cells: Record<string, string> = {};
            const styles: Record<string, CellStyle> = {};
            const colLetters = ['A', 'B', 'C', 'D', 'E', 'F'];
            rows.forEach((row, rIdx) => {
              const rn = rIdx + 1;
              const isHeader = rIdx === 0;
              const isTotal = rIdx === rows.length - 1;
              row.forEach((val, cIdx) => {
                const col = colLetters[cIdx] || String.fromCharCode(65 + cIdx);
                const ref = `${col}${rn}`;
                cells[ref] = val;
                if (isHeader) {
                  styles[ref] = { bold: true, bg: '#ecfdf5', color: '#065f46', align: cIdx === 0 ? 'left' : 'right' };
                } else if (isTotal) {
                  styles[ref] = { bold: true, bg: '#eff6ff', color: '#1e3a8a', align: cIdx === 0 ? 'left' : 'right' };
                } else if (cIdx > 0) {
                  styles[ref] = { align: 'right' };
                }
              });
            });
            const newId = `sh_pivot_${Date.now()}`;
            const newSheet: ExcelSheet = {
              id: newId,
              name: sheetName,
              cells,
              styles,
              colWidths: { A: 210, B: 165, C: 110, D: 115 },
              freezeRow1: true,
              colCount: 8,
            };
            commitChange({
              ...payload,
              activeSheetId: newId,
              sheets: [...payload.sheets, newSheet],
            });
            notify(
              lang === 'vi'
                ? `Đã chèn Bảng tổng hợp Pivot vào sheet mới "${sheetName}"!`
                : `Inserted Pivot sheet "${sheetName}"!`
            );
          }}
          onClose={() => setPivotAnomalyTab(null)}
        />
      )}
      {showForecastModal && (
        <ExcelForecastModal
          lang={lang}
          sheet={activeSheet}
          evaluatedMap={evaluatedMap}
          onInsertForecastRows={(updates, summaryLabel) => {
            updateActiveSheet((s) => ({
              ...s,
              cells: { ...s.cells, ...updates },
            }));
            notify(summaryLabel);
          }}
          onClose={() => setShowForecastModal(false)}
        />
      )}
      {ultimateSheetTab && (
        <VinaSheetUltimateStudioModal
          lang={lang}
          docTitle={title}
          payload={payload}
          activeSheet={activeSheet}
          evaluatedMap={evaluatedMap}
          initialTab={ultimateSheetTab}
          onUpdatePayload={(next) => commitChange(next)}
          onHighlightCells={(sheetId, updates) => {
            if (!updates.length) return;
            commitChange({
              ...payload,
              sheets: payload.sheets.map((s) => {
                if (s.id !== sheetId) return s;
                const nextStyles = { ...s.styles };
                const nextNotes = { ...(s.notes || {}) };
                updates.forEach((u) => {
                  nextStyles[u.cellRef] = {
                    ...(nextStyles[u.cellRef] || {}),
                    bg: u.bg,
                    color: u.color,
                    bold: true,
                  };
                  if (u.note) nextNotes[u.cellRef] = u.note;
                });
                return { ...s, styles: nextStyles, notes: nextNotes };
              }),
            });
          }}
          onAddSheet={(sheet, makeActive = true) => {
            commitChange({
              ...payload,
              activeSheetId: makeActive ? sheet.id : payload.activeSheetId,
              sheets: [...payload.sheets, sheet],
            });
          }}
          onNotify={notify}
          onClose={() => setUltimateSheetTab(null)}
        />
      )}
      {kanbanFormTab && (
        <VinaSheetKanbanFormModal
          open={Boolean(kanbanFormTab)}
          initialTab={kanbanFormTab}
          lang={lang}
          sheet={activeSheet}
          evaluatedMap={evaluatedMap}
          onUpdateCells={(updates, toast) => {
            updateActiveSheet((s) => ({
              ...s,
              cells: { ...s.cells, ...updates },
            }));
            notify(toast);
          }}
          onAddSheet={(newSheet, makeActive = true) => {
            commitChange({
              ...payload,
              activeSheetId: makeActive ? newSheet.id : payload.activeSheetId,
              sheets: [...payload.sheets, newSheet],
            });
            notify(lang === 'vi' ? `Đã tạo sheet "${newSheet.name}".` : `Created sheet "${newSheet.name}".`);
          }}
          onClose={() => setKanbanFormTab(null)}
        />
      )}
    </div>
  );
};
