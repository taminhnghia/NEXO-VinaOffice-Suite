import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowDownAZ,
  AtSign,
  Bold,
  BookMarked,
  Calendar,
  CaseSensitive,
  CheckSquare,
  ChevronDown,
  CircleDot,
  Clipboard,
  Code2,
  Columns3,
  Copy,
  Download,
  Eraser,
  FileCheck2,
  FileDiff,
  FileDown,
  FileSpreadsheet,
  FileText,
  GitBranch,
  Image as ImageIcon,
  Indent,
  Italic,
  Link2,
  List,
  ListOrdered,
  ListTree,
  Loader2,
  Mail,
  Mic,
  Minus,
  Outdent,
  Paintbrush,
  PenTool,
  Pilcrow,
  Pin,
  PinOff,
  Play,
  Printer,
  QrCode,
  Redo2,
  RefreshCw,
  Ruler,
  Scale,
  Scissors,
  Search,
  SeparatorHorizontal,
  Sparkles,
  Square,
  Stamp,
  Strikethrough,
  Subscript,
  Superscript,
  Table,
  Table2,
  Type as TypeIcon,
  Underline,
  Undo2,
  Upload,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { localWordAssist } from '../utils/localOfficeEngine';
import { isBlankOrPlaceholderWordHtml } from '../data/defaultDocs';
import type { VinaUltraTabId } from './VinaUltraSuiteView';
import {
  BarChart3,
  BookOpen,
  Bookmark,
  FileBarChart2,
  FilePlus2,
  Focus,
  Globe,
  Grid,
  Hash,
  HelpCircle,
  History,
  Layers,
  LayoutTemplate,
  Lightbulb,
  Lock,
  MessageSquarePlus,
  Network,
  Presentation,
  Puzzle,
  ShieldAlert,
  ShieldCheck,
  Sigma,
  Sliders,
  SpellCheck,
  SplitSquareVertical,
  Calculator,
  Columns2,
  FolderOpen,
  ScanText,
  StickyNote,
  Tag,
  Timer,
  Video,
  Wand2,
  Zap,
  Shapes,
  FileStack,
  Building2,
  EyeOff,
  Receipt,
  KeyRound,
  Languages,
  GraduationCap,
  IdCard,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Banknote,
  BookOpenCheck,
  MessageSquareText,
  CalendarRange,
  ClipboardCheck,
  Filter,
  Landmark,
  Plane,
  ReceiptText,
  Activity,
  BookmarkPlus,
  Compass,
} from 'lucide-react';
import {
  ClauseSnippetLibraryModal,
  convertVnEncoding,
  DebtReminderVietQrModal,
  GanttTimelineProModal,
  MoneyWordsAndLoanProModal,
  VnEncodingConverterModal,
} from './MsOfficeProSuiteModals';
import type {
  AppLanguage,
  DocType,
  DocumentVersion,
  ExcelPayload,
  OfficeDocument,
  PptPayload,
  WordCustomMargins,
  WordDocTab,
  WordDocumentTheme,
  WordFloatingObject,
  WordInlineComment,
  WordInlineSuggestion,
  WordLiveExcelLink,
  WordPageNumberFormat,
  WordPageNumberPosition,
  WordPayload,
  WordProtectionConfig,
  WordQuickPart,
  WordTrackedChange,
} from '../types';
import { t } from '../i18n';
import { OFFICE_FONTS, resolveFontCss } from '../data/fonts';
import { sanitizeDocumentHtml } from '../utils/sanitizeHtml';
import {
  downloadBlob,
  exportElementToPdf,
  exportMailMergeToZip,
  exportWordHybridPdf,
  exportWordPaginatedPdf,
  exportWordToDocx,
  exportWordToLongImage,
  importDocxToHtml,
  printDocumentReliable,
  resolveWordMarginsCm,
  sanitizeFilename,
} from '../utils/officeIO';
import { StrictCollabClauseApprovalDrawer } from './StrictCollabClauseApprovalDrawer';
import { OpenOfficeNavigatorDrawer } from './MasterDocAndNavigatorModal';
import {
  ChecklistToTaskAssignModal,
  CoverImagePickerModal,
  CustomBuildingBlocksModal,
  DocumentActivityDashboardModal,
  FormalApprovalESignModal,
  handleProSmartChipInteraction,
  htmlToCleanMarkdown,
  InlineAtSmartMenuPopup,
  markdownToCleanHtml,
  NamedVersionAndCompareModal,
  recordDocumentViewActivity,
  tryAutoFormatMarkdownOnSpace,
} from './GoogleDocsProSuite';
import { WpsParagraphToolbox } from './WpsParagraphToolbox';
import { ExportLongImageZaloModal } from './WpsBackupAndLongImageModal';
import { WordFloatingLayer } from './WordFloatingLayer';
import {
  MailMergeModal,
  SignatureStampModal,
  VoiceDictationBar,
} from './WordProModals';
import {
  ContractDiffModal,
  DigitalApprovalStampModal,
  ExecutiveEmailComposerModal,
  IdCardGpkdOcrModal,
} from './OfficeProSuiteModals';
import { LegalContractAuditorModal } from './VinaEnterpriseSuiteModals';
import { VinaDocProMaxModal } from './VinaDocProMaxModal';
import { VinaDocApexModal } from './VinaDocApexModal';
import { VinaDocNd30CheckerModal } from './VinaDocNd30CheckerModal';
import { DocToVinaSlideModal } from './VinaSlideAndIndustryModals';
import { ApprovalAndProtectedShareModal } from './ApprovalAndProtectedShareModal';
import { BilingualContractModal } from './BilingualAndPdfBinderModals';
import {
  PreFlightCheckModal,
  VnOfficeCalculatorsHubModal,
} from './VnCalculatorsAndPreFlightModals';
import {
  DispatchNumberLedgerModal,
  SmartPasteTextCleanerModal,
} from './DispatchLedgerAndTextCleanerModals';
import { VendorQuoteCompareModal } from './VendorQuoteAndPdfToolkitModals';
import { PaymentVoucherVietQrModal } from './PaymentVoucherAndLabelsModals';
import { ChatToActionBriefModal } from './OfficeSurveyAndChatActionModals';
import {
  BusinessTripOrderModal,
  SalesQuotationBuilderModal,
} from './SalesQuoteAndTripModals';
import {
  HandoverProtocolModal,
  OrgChartAndRaciModal,
} from './HandoverAndOrgRaciModals';
import {
  BatchMailMergeProModal,
  Decree30AndPreFlightAuditModal,
} from './VinaProAutomationModals';
import {
  FctDiscountUnitCalcModal,
  SheetDataCleanerModal,
} from './DataCleanerAndFctCalcModals';
import { WeeklyToMonthlyReportModal } from './WeeklyToMonthlyReportModal';
import {
  QuickReviewChecklistDrawer,
  SplitReferencePane,
} from './VinaDocWorkspacePanels';
import { OfficeBackstageModal, type BackstageTab } from './OfficeBackstageModal';
import {
  buildLiveExcelTableHtml,
  CompareDocsModal,
  LegalRedlineModal,
  LiveExcelLinkModal,
  SmartArtQrModal,
  TrackChangesDrawer,
  WORD_ND30_TEMPLATES,
} from './WordAdvancedModals';
import {
  MsOfficeProHorizontalRuler,
  MsOfficeProVerticalRuler,
} from './MsOfficeProRuler';
import {
  cycleStatusChipElement,
  DocumentTabsSidebar,
  SmartChipsAtMenuModal,
  SuggestingModeDrawer,
  toggleChecklistItemElement,
} from './GoogleDocsWorkspaceWidgets';
import {
  CaptionListModal,
  CoverPageGalleryModal,
  DocumentProtectModal,
  EquationEditorModal,
  InlineCommentsDrawer,
  QuickPartsModal,
  TextToTableModal,
  WordToSlidesModal,
} from './WordProPlusModals';
import {
  AutoCorrectModal,
  CrossRefIndexModal,
  DEFAULT_VN_AUTOCORRECT_RULES,
  DocumentInspectorModal,
  ParagraphTabDialogModal,
  Word365SmartArtChartModal,
} from './Word365Modals';
import {
  ImmersiveReaderOverlay,
  VersionHistoryModal,
  Word365CopilotModal,
  Word365NavigationPane,
} from './Word365WorkspaceTools';
import {
  BookmarkManagerModal,
  CitationBibliographyModal,
  EnvelopeLabelModal,
  OnlineMediaModal,
  ProofingThesaurusModal,
  SelectionPaneDrawer,
  WordArtModal,
  WordCountPropertiesModal,
} from './WordOriginalFeaturesModals';
import { WordHelpCenterModal, type WordHelpActionItem } from './WordHelpCenterModal';
import {
  detectSpeechLanguage,
  downloadSpeechAudioMp3,
  getBrowserVoicesAsync,
  getSpeechLangMeta,
  SmartSpeechPlayer,
  STUDIO_STYLE_OPTIONS,
  STUDIO_VOICE_OPTIONS,
  SUPPORTED_SPEECH_LANGS,
  type SpeechLangMode,
  type StudioStyleId,
  type StudioVoiceId,
} from '../utils/speechReader';
import {
  computeActiveTableMetrics,
  ensureTableColGroup,
  getCellAtLogicalCol,
  getLogicalColIndex,
  getTableLogicalColCount,
  normalizeColPercents,
  setTableColumnWidthPct,
  WordTableContextMenu,
  WordTableOverlay,
  type ActiveTableMetrics,
  type TableContextMenuState,
  type TableResizeGuide,
} from './WordTableHelpers';
import {
  MiniFormulaTableModal,
  OcrExtractModal,
  TemplateLibrary50Modal,
  VnTextUtilitiesModal,
  type VnUtilityTab,
} from './WordUtilitySuiteModals';
import {
  DigitalSignQrPdfModal,
  PomodoroFocusBar,
  SideBySideSyncCompareModal,
  StickyNotesDrawer,
} from './WordProductivityModals';
import { DiagramBuilderModal, ShapesInsertModal } from './WordShapesAndDiagramsModal';
import { PdfStudioModal, VietQrBarcodeModal } from './PdfAndQrStudioModals';
import {
  InitialSignAndNumberingModal,
  PartnerCrmModal,
  RedactionModal,
  VnCalculatorsModal,
} from './VnOfficeToolsModals';
import {
  ElectronicStampModal,
  InvoiceQuotationModal,
  VnEncodingModal,
  WordRedlineCompareModal,
} from './WordBusinessToolsModals';
import {
  AesVaultLockModal,
  TextExpanderSnippetsModal,
} from './OfficeSnippetsAndVaultModal';
import { loadSnippets, type TextSnippetItem } from '../utils/officeProEngines';
import { WordStudentPackModal } from './WordStudentPackModal';
import {
  CompanyProfileAndWorkflowModal,
  MeetingMinutesModal,
} from './AutomationSuiteModals';
import {
  TEMPLATE_VISUAL_ASSETS,
  applyCompanyProfileToHtml,
  autoPolishVietnameseHtml,
  buildBarChartSvgHtml,
  buildCompanySignatureBlockHtml,
  buildDonutChartSvgHtml,
  buildGanttRoadmapSvgHtml,
  buildOrgChartSvgHtml,
  buildProcessFlowSvgHtml,
  buildVisualBannerHtml,
  loadCompanyProfile,
  type WorkflowPreset,
} from '../utils/automationEngine';

interface WordEditorProps {
  docId?: string;
  title: string;
  payload: WordPayload;
  confidential: boolean;
  collaboratorEmails?: string[];
  currentUserName?: string;
  currentUserEmail?: string;
  lang: AppLanguage;
  allDocs?: OfficeDocument[];
  excelDocs?: OfficeDocument[];
  versions?: DocumentVersion[];
  onCreateDoc?: (type: DocType) => void;
  onOpenDoc?: (docId: string) => void;
  onSaveNow?: () => void;
  onSaveAs?: (newTitle: string, folder: string) => void;
  onCreatePptDoc?: (deckTitle: string, pptPayload: PptPayload) => void;
  onCreateExcelDoc?: (sheetTitle: string, excelPayload: ExcelPayload) => void;
  onCreateWordDoc?: (docTitle: string, wordPayload: WordPayload, folder?: string) => void;
  onChange: (next: WordPayload) => void;
  onLocationChange?: (label: string) => void;
  showAiPanel: boolean;
  onCloseAiPanel: () => void;
  eyeCareOn?: boolean;
  onOpenVinaUltra?: (tab?: VinaUltraTabId) => void;
  onClose?: () => void;
  onShareLink?: () => void;
}

type RibbonTab = 'home' | 'insert' | 'design' | 'layout' | 'references' | 'mailings' | 'review' | 'view' | 'help';

const FONT_SIZES = [9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 24, 28, 36, 48];
const TEXT_COLORS = [
  '#0f172a', '#334155', '#1d4ed8', '#0284c7', '#059669', '#15803d',
  '#dc2626', '#ea580c', '#d97706', '#7c3aed', '#be185d', '#ffffff',
];
const HIGHLIGHT_COLORS = [
  'transparent', '#fef08a', '#bbf7d0', '#bfdbfe', '#fecaca', '#fed7aa', '#e9d5ff', '#e2e8f0',
];
const SPECIAL_SYMBOLS = ['₫', '€', '£', '¥', '©', '®', '™', '±', '×', '÷', '≤', '≥', '≠', '≈', '→', '✓', '★', '§', '•', '°'];

export const WordEditor: React.FC<WordEditorProps> = ({
  docId,
  title,
  payload,
  confidential,
  collaboratorEmails = [],
  currentUserName = 'Thành viên VinaOffice',
  currentUserEmail = 'member@vinaoffice.vn',
  lang,
  allDocs = [],
  excelDocs = [],
  versions = [],
  onCreateDoc,
  onOpenDoc,
  onSaveNow,
  onSaveAs,
  onCreatePptDoc,
  onCreateExcelDoc,
  onCreateWordDoc,
  onChange,
  onLocationChange,
  showAiPanel,
  onCloseAiPanel,
  eyeCareOn = false,
  onOpenVinaUltra,
  onClose,
  onShareLink,
}) => {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const pagePaperRef = useRef<HTMLDivElement | null>(null);
  const paperScrollRef = useRef<HTMLDivElement | null>(null);
  const lastHtmlRef = useRef<string>(payload.html);
  const savedSelectionRef = useRef<Range | null>(null);
  const selectedInlineImgRef = useRef<HTMLImageElement | null>(null);
  const selectedTableCellRef = useRef<HTMLTableCellElement | null>(null);

  const [ribbonTab, setRibbonTab] = useState<RibbonTab>('home');
  const [ribbonPinned, setRibbonPinned] = useState<boolean>(() => {
    try {
      return localStorage.getItem('vinadoc_ribbon_pinned') === '1';
    } catch {
      return false;
    }
  });
  const [ribbonCollapsed, setRibbonCollapsed] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('vinadoc_ribbon_collapsed');
      if (saved !== null) return saved === '1';
      return false;
    } catch {
      return false;
    }
  });
  const [ribbonHoverOpen, setRibbonHoverOpen] = useState<boolean>(false);
  const hoverCloseTimerRef = useRef<number | null>(null);
  const [autoCollapseRibbon, setAutoCollapseRibbon] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('vinadoc_ribbon_autocollapse');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [floatingSelBar, setFloatingSelBar] = useState<{
    top: number;
    left: number;
    text: string;
  } | null>(null);

  const toggleRibbonPin = () => {
    setRibbonPinned((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('vinadoc_ribbon_pinned', next ? '1' : '0');
      } catch {
        // ignore
      }
      if (next) {
        setRibbonCollapsed(false);
        setRibbonHoverOpen(false);
        try {
          localStorage.setItem('vinadoc_ribbon_collapsed', '0');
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
          localStorage.setItem('vinadoc_ribbon_pinned', '0');
        } catch {
          // ignore
        }
      }
      try {
        localStorage.setItem('vinadoc_ribbon_collapsed', next ? '1' : '0');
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
        localStorage.setItem('vinadoc_ribbon_autocollapse', next ? '1' : '0');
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
    if (ribbonCollapsed && !ribbonPinned) {
      setRibbonHoverOpen(true);
    }
  };

  const handleRibbonZoneLeave = () => {
    if (hoverCloseTimerRef.current) window.clearTimeout(hoverCloseTimerRef.current);
    if (!ribbonPinned && ribbonCollapsed) {
      hoverCloseTimerRef.current = window.setTimeout(() => {
        setRibbonHoverOpen(false);
      }, 220);
    }
  };

  useEffect(() => {
    const onRibbonShortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'F1') {
        e.preventDefault();
        toggleManualRibbonCollapse();
      }
    };
    window.addEventListener('keydown', onRibbonShortcut);
    return () => {
      window.removeEventListener('keydown', onRibbonShortcut);
      if (hoverCloseTimerRef.current) window.clearTimeout(hoverCloseTimerRef.current);
    };
  }, []);

  const [deepFocusMode, setDeepFocusMode] = useState(false);
  const isRibbonFloatingPreview = ribbonCollapsed && ribbonHoverOpen && !ribbonPinned;
  const isRibbonVisible = !deepFocusMode && (!ribbonCollapsed || ribbonPinned || ribbonHoverOpen);

  const updateFloatingSelectionToolbar = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !editorRef.current) {
      setFloatingSelBar(null);
      return;
    }
    const text = sel.toString().trim();
    if (text.length < 2) {
      setFloatingSelBar(null);
      return;
    }
    const range = sel.getRangeAt(0);
    if (!editorRef.current.contains(range.commonAncestorContainer)) {
      setFloatingSelBar(null);
      return;
    }
    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      setFloatingSelBar(null);
      return;
    }
    const top = Math.max(56, rect.top - 48);
    const left = Math.max(16, Math.min(window.innerWidth - 360, rect.left + rect.width / 2 - 170));
    setFloatingSelBar({ top, left, text });
  };
  const [selectedFontSize, setSelectedFontSize] = useState<number>(13);
  const [selectedObjId, setSelectedObjId] = useState<string | null>(null);
  const [selectedInlineImgMeta, setSelectedInlineImgMeta] = useState<{ widthPct: number; align: string } | null>(null);
  const [inTableCell, setInTableCell] = useState(false);
  const [activeTableMetrics, setActiveTableMetrics] = useState<ActiveTableMetrics | null>(null);
  const [tableResizeGuide, setTableResizeGuide] = useState<TableResizeGuide | null>(null);
  const [tableHoverEdge, setTableHoverEdge] = useState<'col' | 'row' | null>(null);
  const [tableContextMenu, setTableContextMenu] = useState<TableContextMenuState | null>(null);
  const isResizingTableRef = useRef(false);
  const [vnUtilityTab, setVnUtilityTab] = useState<VnUtilityTab | null>(null);
  const [showOcrModal, setShowOcrModal] = useState(false);
  const [showMiniFormulaModal, setShowMiniFormulaModal] = useState(false);
  const [showTemplateLib50, setShowTemplateLib50] = useState(false);
  const [showDigitalSignQrModal, setShowDigitalSignQrModal] = useState(false);
  const [showSideCompareModal, setShowSideCompareModal] = useState(false);
  const [showStickyNotes, setShowStickyNotes] = useState(false);
  const [showPomodoroBar, setShowPomodoroBar] = useState(false);
  const [showShapesModal, setShowShapesModal] = useState(false);
  const [showDiagramModal, setShowDiagramModal] = useState(false);
  const [showPdfStudioModal, setShowPdfStudioModal] = useState(false);
  const [showVietQrModal, setShowVietQrModal] = useState(false);
  const [showVnCalcModal, setShowVnCalcModal] = useState(false);
  const [showCrmModal, setShowCrmModal] = useState(false);
  const [showRedactionModal, setShowRedactionModal] = useState(false);
  const [showInitialsNumberingModal, setShowInitialsNumberingModal] = useState(false);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [showVnEncodingModal, setShowVnEncodingModal] = useState(false);
  const [showStampStudioModal, setShowStampStudioModal] = useState(false);
  const [showRedlineCompareModal, setShowRedlineCompareModal] = useState(false);
  const [showSnippetsModal, setShowSnippetsModal] = useState(false);
  const [showAesVaultModal, setShowAesVaultModal] = useState(false);
  const [showStudentPackModal, setShowStudentPackModal] = useState(false);
  const [textSnippets, setTextSnippets] = useState<TextSnippetItem[]>(() => loadSnippets());
  const [currentPage, setCurrentPage] = useState(1);
  const [measuredPaperHeight, setMeasuredPaperHeight] = useState(1123);
  const [manualBreakSeams, setManualBreakSeams] = useState<number[]>([]);
  const isRunningPaginationRef = useRef(false);
  const [showPageJump, setShowPageJump] = useState(false);
  const [pageJumpVal, setPageJumpVal] = useState('1');
  const [showPageNumMenu, setShowPageNumMenu] = useState(false);
  const [rulerGuideCm, setRulerGuideCm] = useState<number | null>(null);
  const hRulerRailRef = useRef<HTMLDivElement | null>(null);
  const vRulerRailRef = useRef<HTMLDivElement | null>(null);
  const [rulerMetrics, setRulerMetrics] = useState<{
    leftPx: number | null;
    widthPx: number;
    topPx: number;
  }>({ leftPx: null, widthPx: 794, topPx: 24 });
  const [readSpeed, setReadSpeed] = useState<number>(1);
  const [readVoice, setReadVoice] = useState<StudioVoiceId>('Kore');
  const [readStyle, setReadStyle] = useState<StudioStyleId>('studio_anchor');
  const [readLangMode, setReadLangMode] = useState<SpeechLangMode>('auto');
  const [readPitch, setReadPitch] = useState<number>(1);
  const [readDeviceVoiceURI, setReadDeviceVoiceURI] = useState<string>('');
  const [deviceVoicesList, setDeviceVoicesList] = useState<SpeechSynthesisVoice[]>([]);
  const [activeVoiceLabel, setActiveVoiceLabel] = useState<string>('');
  const [showReadAloudBar, setShowReadAloudBar] = useState<boolean>(false);
  const [downloadingAudioMp3, setDownloadingAudioMp3] = useState<boolean>(false);
  const [activeSpeechLang, setActiveSpeechLang] = useState<string>('VI');
  const [speechLoading, setSpeechLoading] = useState<boolean>(false);
  const [showMeetingModal, setShowMeetingModal] = useState(false);
  const [automationModalTab, setAutomationModalTab] = useState<'profile' | 'workflows' | null>(null);
  const [showSplitRef, setShowSplitRef] = useState(false);
  const [showQuickReview, setShowQuickReview] = useState(false);
  const [showOfficeToolsHub, setShowOfficeToolsHub] = useState(false);
  const [officeToolSearch, setOfficeToolSearch] = useState('');
  const [insertMenuGroup, setInsertMenuGroup] = useState<'media' | 'shapes' | 'sign_qr' | 'pages' | 'nd30' | 'more' | null>(null);
  const [reviewMenuGroup, setReviewMenuGroup] = useState<'proofing' | 'compare' | 'ai' | 'security' | 'voice' | 'tools' | null>(null);

  useEffect(() => {
    setInsertMenuGroup(null);
    setReviewMenuGroup(null);
  }, [ribbonTab]);
  const [proToolModal, setProToolModal] = useState<
    | 'approval'
    | 'diff'
    | 'id_ocr'
    | 'email'
    | 'legal_audit'
    | 'doc_to_slide'
    | 'approval_share'
    | 'bilingual'
    | 'preflight'
    | 'vn_calc_pro'
    | 'dispatch_ledger'
    | 'text_cleaner'
    | 'vendor_quote'
    | 'payment_voucher'
    | 'chat_to_action'
    | 'sales_quote'
    | 'business_trip'
    | 'handover_protocol'
    | 'org_raci'
    | 'data_cleaner'
    | 'fct_calc'
    | 'weekly_report'
    | 'vn_encoding'
    | 'clause_library'
    | 'gantt_pro'
    | 'debt_reminder'
    | 'money_loan_pro'
    | null
  >(null);
  const [slashMenu, setSlashMenu] = useState<{
    open: boolean;
    query: string;
    top: number;
    left: number;
    activeIndex: number;
  }>({ open: false, query: '', top: 180, left: 120, activeIndex: 0 });

  // Ghost placeholder state: fades and disappears as soon as user types, pastes, or uses AI/tools
  const [isEditorEmpty, setIsEditorEmpty] = useState<boolean>(() =>
    isBlankOrPlaceholderWordHtml(payload.html)
  );
  const [isComposing, setIsComposing] = useState<boolean>(false);

  // Dedicated React Undo/Redo History Stack (replaces unreliable browser contentEditable undo)
  const historyStackRef = useRef<string[]>([
    isBlankOrPlaceholderWordHtml(payload.html) ? '' : payload.html,
  ]);
  const historyIndexRef = useRef<number>(0);
  const historyTimerRef = useRef<number | null>(null);
  const isApplyingHistoryRef = useRef<boolean>(false);
  const [historyMeta, setHistoryMeta] = useState({
    canUndo: false,
    canRedo: false,
    undoCount: 0,
    redoCount: 0,
  });

  // Live Active Formatting States for Home Ribbon buttons
  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    underline: false,
    strike: false,
    sub: false,
    sup: false,
    ul: false,
    ol: false,
    align: 'left' as 'left' | 'center' | 'right' | 'full',
  });

  const [formatBrush, setFormatBrush] = useState<{
    bold: boolean;
    italic: boolean;
    underline: boolean;
    color: string;
    fontFamily: string;
  } | null>(null);
  const [formatBrushLocked, setFormatBrushLocked] = useState(false);
  const [miniToolbar, setMiniToolbar] = useState<{ top: number; left: number; text: string } | null>(null);

  const [showOutline, setShowOutline] = useState(false);
  const [showFindReplace, setShowFindReplace] = useState(false);
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [showTablePicker, setShowTablePicker] = useState(false);
  const [tableHover, setTableHover] = useState({ r: 3, c: 4 });
  const [showLinkPopover, setShowLinkPopover] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const [showSymbols, setShowSymbols] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showColorMenu, setShowColorMenu] = useState<'text' | 'bg' | 'case' | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Pro Feature Modals, Backstage, Track Changes & Macro Recorder
  const [backstageTab, setBackstageTab] = useState<BackstageTab | null>(null);
  const [showVoiceBar, setShowVoiceBar] = useState(false);
  const [showSignStampModal, setShowSignStampModal] = useState(false);
  const [showMailMergeModal, setShowMailMergeModal] = useState(false);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [showSmartArtModal, setShowSmartArtModal] = useState(false);
  const [showExcelLinkModal, setShowExcelLinkModal] = useState(false);
  const [showRedlineModal, setShowRedlineModal] = useState(false);
  const [showTrackDrawer, setShowTrackDrawer] = useState(false);
  const [trackMarkupMode, setTrackMarkupMode] = useState<'all' | 'final'>('all');
  // Word Pro+ (A1–A10) modals & drawers
  const [showEquationModal, setShowEquationModal] = useState(false);
  const [showInlineComments, setShowInlineComments] = useState(false);
  const [selectedQuoteText, setSelectedQuoteText] = useState('');
  const [showCaptionModal, setShowCaptionModal] = useState(false);
  const [showProtectModal, setShowProtectModal] = useState(false);
  const [showQuickPartsModal, setShowQuickPartsModal] = useState(false);
  const [showCoverPageModal, setShowCoverPageModal] = useState(false);
  const [showTextToTableModal, setShowTextToTableModal] = useState(false);
  const [showWordToSlidesModal, setShowWordToSlidesModal] = useState(false);
  // Word 365 Complete Suite (14 features) modals & workspace modes
  const [smartArtChartTab, setSmartArtChartTab] = useState<'smartart' | 'chart' | null>(null);
  const [showParagraphModal, setShowParagraphModal] = useState(false);
  const [showAutoCorrectModal, setShowAutoCorrectModal] = useState(false);
  const [showCrossRefModal, setShowCrossRefModal] = useState(false);
  const [showInspectorModal, setShowInspectorModal] = useState(false);
  const [showImmersiveReader, setShowImmersiveReader] = useState(false);
  const [showVersionHistory, setShowVersionHistory] = useState(false);
  const [showWord365Copilot, setShowWord365Copilot] = useState(false);
  const [splitView, setSplitView] = useState(false);
  // Original Microsoft Word Parity modals, drawers & Tell Me quick command search
  const [showWordArtModal, setShowWordArtModal] = useState(false);
  const [showBookmarkModal, setShowBookmarkModal] = useState(false);
  const [showOnlineMediaModal, setShowOnlineMediaModal] = useState(false);
  const [showCitationModal, setShowCitationModal] = useState(false);
  const [envelopeModalTab, setEnvelopeModalTab] = useState<'envelope' | 'labels' | null>(null);
  const [proofingModalTab, setProofingModalTab] = useState<'proofing' | 'thesaurus' | 'translate' | null>(null);
  const [showSelectionPane, setShowSelectionPane] = useState(false);
  const [showWordCountModal, setShowWordCountModal] = useState(false);
  const [tellMeQuery, setTellMeQuery] = useState('');
  const [tellMeOpen, setTellMeOpen] = useState(false);
  const [showHelpCenter, setShowHelpCenter] = useState(false);
  const [helpQuickQuery, setHelpQuickQuery] = useState('');
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [recordingMacro, setRecordingMacro] = useState(false);
  const [macroSteps, setMacroSteps] = useState<{ command: string; value?: string }[]>([]);
  const [busyExport, setBusyExport] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [showSmartChipsModal, setShowSmartChipsModal] = useState(false);
  const [showDocTabsSidebar, setShowDocTabsSidebar] = useState(false);
  const [showSuggestingDrawer, setShowSuggestingDrawer] = useState(false);
  const [showLongImageModal, setShowLongImageModal] = useState(false);
  const [showStrictClauseDrawer, setShowStrictClauseDrawer] = useState(false);
  const [showVinaDocProMaxModal, setShowVinaDocProMaxModal] = useState(false);
  const [showVinaDocApexModal, setShowVinaDocApexModal] = useState(false);
  const [showNd30CheckerModal, setShowNd30CheckerModal] = useState(false);
  const [strictCollabMode, setStrictCollabMode] = useState(false);
  const [showNavigatorDrawer, setShowNavigatorDrawer] = useState(false);
  const [showGoogleProMenu, setShowGoogleProMenu] = useState(false);
  const proMenuBtnRef = useRef<HTMLButtonElement | null>(null);
  const exportMenuBtnRef = useRef<HTMLButtonElement | null>(null);
  const [proMenuAnchor, setProMenuAnchor] = useState<{ top: number; left: number; isMobile: boolean } | null>(null);
  const [exportMenuAnchor, setExportMenuAnchor] = useState<{ top: number; left: number; isMobile: boolean } | null>(null);
  const [showCustomBlocksModal, setShowCustomBlocksModal] = useState(false);
  const [showCoverPickerModal, setShowCoverPickerModal] = useState(false);
  const [assignTaskText, setAssignTaskText] = useState<string | null>(null);
  const [showFormalApprovalModal, setShowFormalApprovalModal] = useState(false);
  const [showActivityModal, setShowActivityModal] = useState(false);
  const [showNamedVersionsModal, setShowNamedVersionsModal] = useState(false);
  const [showDecree30AuditModal, setShowDecree30AuditModal] = useState(false);
  const [showBatchMailMergeProModal, setShowBatchMailMergeProModal] = useState(false);
  const [inlineAtMenu, setInlineAtMenu] = useState<{ top: number; left: number; query: string } | null>(null);
  const [wpsToolboxEnabled, setWpsToolboxEnabled] = useState(true);
  const [wpsToolboxTopPx, setWpsToolboxTopPx] = useState<number | null>(null);
  const activeParaBlockRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const targetId = docId || title;
    if (targetId) {
      recordDocumentViewActivity(targetId, currentUserName, currentUserEmail);
    }
  }, [docId, title, currentUserName, currentUserEmail]);

  const detectInlineAtMenuAtCaret = () => {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount || !sel.isCollapsed || !editorRef.current) {
      setInlineAtMenu(null);
      return;
    }
    const range = sel.getRangeAt(0);
    if (!editorRef.current.contains(range.startContainer) || range.startContainer.nodeType !== Node.TEXT_NODE) {
      setInlineAtMenu(null);
      return;
    }
    const txt = (range.startContainer as Text).data.slice(0, range.startOffset);
    const match = txt.match(/(?:^|\s)@([^\s@]{0,20})$/);
    if (!match) {
      setInlineAtMenu(null);
      return;
    }
    const rect = range.getBoundingClientRect();
    if (!rect || (rect.top === 0 && rect.left === 0)) {
      setInlineAtMenu(null);
      return;
    }
    setInlineAtMenu({
      top: Math.min(window.innerHeight - 330, rect.bottom + 6),
      left: Math.min(window.innerWidth - 340, Math.max(12, rect.left)),
      query: match[1] || '',
    });
  };

  const replaceAtTriggerWithHtml = (html: string) => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && sel.anchorNode?.nodeType === Node.TEXT_NODE) {
      const txtNode = sel.anchorNode as Text;
      const offset = sel.anchorOffset;
      const before = txtNode.data.slice(0, offset);
      const match = before.match(/@([^\s@]{0,20})$/);
      if (match) {
        const delRange = document.createRange();
        delRange.setStart(txtNode, offset - match[0].length);
        delRange.setEnd(txtNode, offset);
        sel.removeAllRanges();
        sel.addRange(delRange);
        delRange.deleteContents();
      }
    }
    insertHtmlAtCursor(html);
    setInlineAtMenu(null);
  };

  const updateWpsParagraphAnchor = () => {
    if (!wpsToolboxEnabled || !editorRef.current || !pagePaperRef.current) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    let node: Node | null = sel.anchorNode;
    while (node && node !== editorRef.current) {
      if (
        node.nodeType === Node.ELEMENT_NODE &&
        ['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'LI', 'BLOCKQUOTE'].includes((node as HTMLElement).tagName) &&
        node.parentNode === editorRef.current
      ) {
        const block = node as HTMLElement;
        activeParaBlockRef.current = block;
        const paperRect = pagePaperRef.current.getBoundingClientRect();
        const blockRect = block.getBoundingClientRect();
        setWpsToolboxTopPx(Math.max(18, Math.round(blockRect.top - paperRect.top)));
        return;
      }
      node = node.parentNode;
    }
  };

  const getActiveBlockOrFirst = (): HTMLElement | null => {
    if (activeParaBlockRef.current && editorRef.current?.contains(activeParaBlockRef.current)) {
      return activeParaBlockRef.current;
    }
    return (editorRef.current?.firstElementChild as HTMLElement | null) || null;
  };

  const handleMoveActiveBlock = (dir: -1 | 1) => {
    const block = getActiveBlockOrFirst();
    if (!block || !editorRef.current) return;
    if (dir === -1 && block.previousElementSibling) {
      editorRef.current.insertBefore(block, block.previousElementSibling);
      syncFromDom();
      window.setTimeout(updateWpsParagraphAnchor, 20);
    } else if (dir === 1 && block.nextElementSibling) {
      editorRef.current.insertBefore(block.nextElementSibling, block);
      syncFromDom();
      window.setTimeout(updateWpsParagraphAnchor, 20);
    }
  };

  const handleCleanEmptyLinesWps = () => {
    if (!editorRef.current) return;
    let removed = 0;
    Array.from(editorRef.current.children).forEach((child) => {
      const el = child as HTMLElement;
      const isBlank =
        (el.tagName === 'P' || el.tagName === 'DIV') &&
        !el.querySelector('img, table, hr, svg') &&
        (el.textContent || '').replace(/\u00a0/g, '').trim() === '';
      if (isBlank && editorRef.current && editorRef.current.children.length > 1) {
        el.remove();
        removed += 1;
      }
    });
    syncFromDom();
    notify(
      lang === 'vi'
        ? removed > 0
          ? `Đã dọn sạch ${removed} dòng trống thừa (Smart Clean)!`
          : 'Tài liệu đã gọn, không có dòng trống thừa.'
        : removed > 0
        ? `Cleaned ${removed} empty lines!`
        : 'No extra empty lines found.'
    );
  };

  const handleToggleActiveBlockCase = () => {
    const block = getActiveBlockOrFirst();
    if (!block) return;
    const txt = block.textContent || '';
    if (!txt.trim()) return;
    const isAllUpper = txt === txt.toUpperCase() && txt !== txt.toLowerCase();
    block.textContent = isAllUpper ? txt.charAt(0).toUpperCase() + txt.slice(1).toLowerCase() : txt.toUpperCase();
    syncFromDom();
  };

  const resolvedDocTabs: WordDocTab[] = useMemo(() => {
    if (payload.docTabs && payload.docTabs.length > 0) return payload.docTabs;
    return [
      {
        id: 'tab_main',
        title: lang === 'vi' ? 'Nội dung chính' : 'Main Document',
        html: payload.html,
        updatedAt: Date.now(),
      },
    ];
  }, [payload.docTabs, payload.html, lang]);

  const activeDocTabId = payload.activeTabId || resolvedDocTabs[0]?.id || 'tab_main';

  const handleSelectDocTab = (tabId: string) => {
    const currentHtml = editorRef.current?.innerHTML ?? payload.html;
    const syncedTabs = resolvedDocTabs.map((tab) =>
      tab.id === activeDocTabId ? { ...tab, html: currentHtml, updatedAt: Date.now() } : tab
    );
    const target = syncedTabs.find((tab) => tab.id === tabId);
    if (!target) return;
    if (editorRef.current) {
      editorRef.current.innerHTML = sanitizeDocumentHtml(target.html);
    }
    onChange({
      ...payload,
      html: target.html,
      docTabs: syncedTabs,
      activeTabId: tabId,
    });
    notify(`${lang === 'vi' ? 'Đã chuyển sang tab' : 'Switched to tab'}: ${target.title}`);
  };

  const handleAddDocTab = (parentId?: string) => {
    const currentHtml = editorRef.current?.innerHTML ?? payload.html;
    const syncedTabs = resolvedDocTabs.map((tab) =>
      tab.id === activeDocTabId ? { ...tab, html: currentHtml, updatedAt: Date.now() } : tab
    );
    const newId = `tab_${Date.now()}`;
    const nextNum = syncedTabs.length + 1;
    const newTab: WordDocTab = {
      id: newId,
      title: parentId
        ? lang === 'vi'
          ? `Mục con ${nextNum}`
          : `Sub-tab ${nextNum}`
        : lang === 'vi'
        ? `Phụ lục / Tab ${nextNum}`
        : `Tab ${nextNum}`,
      html: `<h2>${lang === 'vi' ? `Nội dung Tab ${nextNum}` : `Tab ${nextNum} Content`}</h2><p></p>`,
      parentId,
      icon: parentId ? '📌' : '📄',
      updatedAt: Date.now(),
    };
    if (editorRef.current) {
      editorRef.current.innerHTML = newTab.html;
    }
    onChange({
      ...payload,
      html: newTab.html,
      docTabs: [...syncedTabs, newTab],
      activeTabId: newId,
    });
  };

  const handleRenameDocTab = (tabId: string, newTitle: string) => {
    const nextTabs = resolvedDocTabs.map((tab) => (tab.id === tabId ? { ...tab, title: newTitle } : tab));
    onChange({ ...payload, docTabs: nextTabs, activeTabId: activeDocTabId });
  };

  const handleChangeDocTabIcon = (tabId: string, icon: string) => {
    const nextTabs = resolvedDocTabs.map((tab) => (tab.id === tabId ? { ...tab, icon } : tab));
    onChange({ ...payload, docTabs: nextTabs, activeTabId: activeDocTabId });
  };

  const handleDuplicateDocTab = (tabId: string) => {
    const src = resolvedDocTabs.find((tab) => tab.id === tabId);
    if (!src) return;
    const dup: WordDocTab = {
      id: `tab_${Date.now()}`,
      title: `${src.title} (${lang === 'vi' ? 'Bản sao' : 'Copy'})`,
      html: tabId === activeDocTabId ? editorRef.current?.innerHTML ?? payload.html : src.html,
      updatedAt: Date.now(),
    };
    onChange({
      ...payload,
      docTabs: [...resolvedDocTabs, dup],
      activeTabId: activeDocTabId,
    });
    notify(lang === 'vi' ? 'Đã nhân bản tab tài liệu!' : 'Duplicated document tab!');
  };

  const handleDeleteDocTab = (tabId: string) => {
    if (resolvedDocTabs.length <= 1) return;
    const nextTabs = resolvedDocTabs.filter((tab) => tab.id !== tabId);
    const nextActive = activeDocTabId === tabId ? nextTabs[0] : nextTabs.find((tab) => tab.id === activeDocTabId) || nextTabs[0];
    if (editorRef.current && activeDocTabId === tabId) {
      editorRef.current.innerHTML = sanitizeDocumentHtml(nextActive.html);
    }
    onChange({
      ...payload,
      html: activeDocTabId === tabId ? nextActive.html : payload.html,
      docTabs: nextTabs,
      activeTabId: nextActive.id,
    });
  };

  const handleAddInlineSuggestion = (type: 'insert' | 'delete' | 'replace', originalText: string, suggestedText: string) => {
    const item: WordInlineSuggestion = {
      id: `sugg_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      type,
      originalText,
      suggestedText,
      author: lang === 'vi' ? 'Bạn (Đề xuất)' : 'You (Suggested)',
      timestamp: Date.now(),
      status: 'pending',
    };
    onChange({
      ...payload,
      suggestingMode: true,
      pendingSuggestions: [item, ...(payload.pendingSuggestions || [])],
    });
    notify(lang === 'vi' ? 'Đã thêm đề xuất chỉnh sửa!' : 'Added edit suggestion!');
  };

  const handleAcceptInlineSuggestion = (id: string) => {
    const list = payload.pendingSuggestions || [];
    const target = list.find((s) => s.id === id);
    if (!target) return;
    let nextHtml = editorRef.current?.innerHTML ?? payload.html;
    if (target.type === 'replace' && target.originalText) {
      nextHtml = nextHtml.replace(target.originalText, target.suggestedText);
    } else if (target.type === 'delete' && target.originalText) {
      nextHtml = nextHtml.replace(target.originalText, '');
    } else if (target.type === 'insert' && target.suggestedText) {
      nextHtml = `${nextHtml}<p>${target.suggestedText}</p>`;
    }
    if (editorRef.current) {
      editorRef.current.innerHTML = sanitizeDocumentHtml(nextHtml);
    }
    onChange({
      ...payload,
      html: nextHtml,
      pendingSuggestions: list.map((s) => (s.id === id ? { ...s, status: 'accepted' as const } : s)),
    });
    notify(lang === 'vi' ? 'Đã chấp nhận đề xuất chỉnh sửa!' : 'Accepted suggestion!');
  };

  const handleRejectInlineSuggestion = (id: string) => {
    const list = payload.pendingSuggestions || [];
    onChange({
      ...payload,
      pendingSuggestions: list.map((s) => (s.id === id ? { ...s, status: 'rejected' as const } : s)),
    });
    notify(lang === 'vi' ? 'Đã từ chối đề xuất!' : 'Rejected suggestion!');
  };

  const isDocLocked = Boolean(payload.protection && payload.protection.mode !== 'none');

  // AI State
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiAction, setAiAction] = useState<string>('draft');
  const [aiLang, setAiLang] = useState<'vi' | 'en' | 'bilingual'>(lang);
  const [aiTone, setAiTone] = useState('professional');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiPreviewHtml, setAiPreviewHtml] = useState('');
  const [aiError, setAiError] = useState('');

  const notify = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((curr) => (curr === msg ? '' : curr)), 3200);
  };

  const captureVersionSnapshot = (label: string) => {
    const html = editorRef.current?.innerHTML ?? payload.html;
    const words = html.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter(Boolean).length;
    const snap = {
      id: `ver_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      label,
      html,
      wordCount: words,
      timestamp: Date.now(),
    };
    const nextVersions = [snap, ...(payload.localVersions || [])].slice(0, 25);
    onChange({ ...payload, html, localVersions: nextVersions });
  };

  const syncHistoryMeta = () => {
    const idx = historyIndexRef.current;
    const len = historyStackRef.current.length;
    setHistoryMeta({
      canUndo: idx > 0,
      canRedo: idx < len - 1,
      undoCount: idx,
      redoCount: Math.max(0, len - 1 - idx),
    });
  };

  const getCleanEditorHtml = (): string => {
    const el = editorRef.current;
    if (!el) return payload.html;
    const clone = el.cloneNode(true) as HTMLDivElement;
    clone.querySelectorAll('.word-page-break, .word-section-break').forEach((node) => {
      const pb = node as HTMLElement;
      pb.style.removeProperty('margin-top');
      pb.style.removeProperty('margin-bottom');
    });
    clone.querySelectorAll('[data-auto-page-push="1"]').forEach((node) => {
      const pushed = node as HTMLElement;
      const origMt = pushed.getAttribute('data-orig-mt');
      if (origMt) pushed.style.marginTop = origMt;
      else pushed.style.removeProperty('margin-top');
      pushed.removeAttribute('data-auto-page-push');
      pushed.removeAttribute('data-orig-mt');
    });
    clone.querySelectorAll('[data-auto-cell-push="1"]').forEach((node) => {
      const cell = node as HTMLElement;
      const origPt = cell.getAttribute('data-orig-pt');
      if (origPt) cell.style.paddingTop = origPt;
      else cell.style.removeProperty('padding-top');
      cell.removeAttribute('data-auto-cell-push');
      cell.removeAttribute('data-orig-pt');
    });
    clone.querySelectorAll('[data-auto-line-push="1"]').forEach((node) => {
      node.remove();
    });
    clone.normalize();
    return clone.innerHTML;
  };

  const pushHistorySnapshot = (html: string, immediate = false) => {
    if (isApplyingHistoryRef.current) return;
    const commit = () => {
      const stack = historyStackRef.current;
      const idx = historyIndexRef.current;
      if (stack[idx] === html) return;
      const nextStack = stack.slice(0, idx + 1);
      nextStack.push(html);
      if (nextStack.length > 80) {
        nextStack.shift();
      }
      historyStackRef.current = nextStack;
      historyIndexRef.current = nextStack.length - 1;
      syncHistoryMeta();
    };
    if (historyTimerRef.current !== null) {
      window.clearTimeout(historyTimerRef.current);
      historyTimerRef.current = null;
    }
    if (immediate) {
      commit();
    } else {
      historyTimerRef.current = window.setTimeout(() => {
        historyTimerRef.current = null;
        commit();
      }, 360);
    }
  };

  const handleUndo = () => {
    if (historyTimerRef.current !== null) {
      window.clearTimeout(historyTimerRef.current);
      historyTimerRef.current = null;
      const curHtml = getCleanEditorHtml();
      if (historyStackRef.current[historyIndexRef.current] !== curHtml) {
        pushHistorySnapshot(curHtml, true);
      }
    }
    if (historyIndexRef.current <= 0) {
      notify(lang === 'vi' ? 'Đã về trạng thái ban đầu (không còn bước Hoàn tác).' : 'Nothing left to undo.');
      return;
    }
    historyIndexRef.current -= 1;
    const prevHtml = historyStackRef.current[historyIndexRef.current];
    isApplyingHistoryRef.current = true;
    if (editorRef.current) {
      editorRef.current.innerHTML = sanitizeDocumentHtml(prevHtml);
      editorRef.current.focus();
    }
    lastHtmlRef.current = prevHtml;
    onChange({ ...payload, html: prevHtml });
    syncHistoryMeta();
    requestAnimationFrame(() => {
      isApplyingHistoryRef.current = false;
      refreshActiveFormats();
    });
  };

  const handleRedo = () => {
    if (historyIndexRef.current >= historyStackRef.current.length - 1) {
      notify(lang === 'vi' ? 'Không còn bước Làm lại (Redo).' : 'Nothing left to redo.');
      return;
    }
    historyIndexRef.current += 1;
    const nextHtml = historyStackRef.current[historyIndexRef.current];
    isApplyingHistoryRef.current = true;
    if (editorRef.current) {
      editorRef.current.innerHTML = sanitizeDocumentHtml(nextHtml);
      editorRef.current.focus();
    }
    lastHtmlRef.current = nextHtml;
    onChange({ ...payload, html: nextHtml });
    syncHistoryMeta();
    requestAnimationFrame(() => {
      isApplyingHistoryRef.current = false;
      refreshActiveFormats();
    });
  };

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const incomingEmpty = isBlankOrPlaceholderWordHtml(payload.html);
    const targetHtml = incomingEmpty ? '' : payload.html;
    setIsEditorEmpty(incomingEmpty);
    if (!incomingEmpty) {
      setIsComposing(false);
    }
    if (targetHtml !== lastHtmlRef.current && getCleanEditorHtml() !== targetHtml) {
      el.innerHTML = sanitizeDocumentHtml(targetHtml);
      lastHtmlRef.current = targetHtml;
      if (!isApplyingHistoryRef.current) {
        pushHistorySnapshot(targetHtml, true);
      }
    }
  }, [payload.html]);

  useEffect(() => {
    const initialEmpty = isBlankOrPlaceholderWordHtml(payload.html);
    const initialHtml = initialEmpty ? '' : payload.html;
    if (editorRef.current) {
      editorRef.current.innerHTML = sanitizeDocumentHtml(initialHtml);
    }
    lastHtmlRef.current = initialHtml;
    setIsEditorEmpty(initialEmpty);
    historyStackRef.current = [initialHtml];
    historyIndexRef.current = 0;
    syncHistoryMeta();
    return () => {
      if (historyTimerRef.current !== null) {
        window.clearTimeout(historyTimerRef.current);
      }
      speechPlayerRef.current?.stop();
    };
  }, []);

  const refreshActiveFormats = () => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !editorRef.current?.contains(sel.anchorNode)) return;
    try {
      const align: 'left' | 'center' | 'right' | 'full' = document.queryCommandState('justifyCenter')
        ? 'center'
        : document.queryCommandState('justifyRight')
        ? 'right'
        : document.queryCommandState('justifyFull')
        ? 'full'
        : 'left';
      setActiveFormats({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        strike: document.queryCommandState('strikeThrough'),
        sub: document.queryCommandState('subscript'),
        sup: document.queryCommandState('superscript'),
        ul: document.queryCommandState('insertUnorderedList'),
        ol: document.queryCommandState('insertOrderedList'),
        align,
      });
      const anchorEl =
        sel.anchorNode?.nodeType === Node.ELEMENT_NODE
          ? (sel.anchorNode as HTMLElement)
          : sel.anchorNode?.parentElement;
      if (anchorEl && editorRef.current.contains(anchorEl)) {
        const pxSize = parseFloat(window.getComputedStyle(anchorEl).fontSize || '0');
        if (pxSize > 0) {
          const pt = Math.round(pxSize * 0.75);
          if (pt >= 8 && pt <= 72) setSelectedFontSize(pt);
        }
      }
    } catch {
      // Ignore queryCommandState errors on detached nodes
    }
  };

  useEffect(() => {
    const onSelChange = () => {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && editorRef.current?.contains(sel.anchorNode)) {
        savedSelectionRef.current = sel.getRangeAt(0).cloneRange();
        refreshActiveFormats();
      }
    };
    document.addEventListener('selectionchange', onSelChange);
    return () => document.removeEventListener('selectionchange', onSelChange);
  }, []);

  // Global Keyboard Shortcuts: Ctrl+Z (Undo), Ctrl+Y/Ctrl+Shift+Z (Redo), Ctrl+S (Save), Ctrl+P (Print), Ctrl+F (Find)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const targetTag = ((e.target as HTMLElement)?.tagName || '').toUpperCase();
      const isFormControl = targetTag === 'INPUT' || targetTag === 'TEXTAREA' || targetTag === 'SELECT';
      const k = e.key.toLowerCase();

      if (k === 'z' && !isFormControl) {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (k === 'y' && !isFormControl) {
        e.preventDefault();
        handleRedo();
      } else if (k === 'p') {
        e.preventDefault();
        setBackstageTab('print');
      } else if (k === 's') {
        e.preventDefault();
        captureVersionSnapshot(`Lưu tự động (${new Date().toLocaleTimeString('vi-VN')})`);
        onSaveNow?.();
        notify(lang === 'vi' ? 'Đã lưu tài liệu & chụp mốc Lịch sử phiên bản!' : 'Document saved & snapshot captured!');
      } else if (k === 'f') {
        e.preventDefault();
        setShowFindReplace(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onSaveNow, lang, payload]);

  const saveSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editorRef.current?.contains(sel.anchorNode)) {
      savedSelectionRef.current = sel.getRangeAt(0).cloneRange();
    }
  };

  const restoreSelection = (): boolean => {
    const editor = editorRef.current;
    if (!editor) return false;
    editor.focus();
    const sel = window.getSelection();
    if (!sel) return false;
    if (sel.rangeCount > 0 && editor.contains(sel.anchorNode)) {
      return true;
    }
    if (savedSelectionRef.current && editor.contains(savedSelectionRef.current.commonAncestorContainer)) {
      sel.removeAllRanges();
      sel.addRange(savedSelectionRef.current);
      return true;
    }
    return false;
  };

  const syncFromDom = (extraPatch?: Partial<WordPayload>, immediateHistory = false) => {
    if (!editorRef.current) return;
    const html = getCleanEditorHtml();
    const emptyNow = isBlankOrPlaceholderWordHtml(html);
    setIsEditorEmpty(emptyNow);
    const cleanHtml = emptyNow ? '' : html;
    lastHtmlRef.current = cleanHtml;
    pushHistorySnapshot(cleanHtml, immediateHistory);
    onChange({ ...payload, ...(extraPatch || {}), html: cleanHtml });
  };

  const exec = (command: string, value?: string) => {
    if (command === 'undo') {
      handleUndo();
      return;
    }
    if (command === 'redo') {
      handleRedo();
      return;
    }
    restoreSelection();
    try {
      document.execCommand('styleWithCSS', false, 'true');
    } catch {
      // Ignore if browser rejects styleWithCSS
    }

    if (command === 'copy' || command === 'cut') {
      const selText = window.getSelection()?.toString() || '';
      const ok = document.execCommand(command, false, value);
      if (!ok && selText && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(selText).catch(() => {});
        if (command === 'cut') {
          document.execCommand('delete');
        }
      }
      if (command === 'copy' && selText) {
        notify(lang === 'vi' ? 'Đã sao chép văn bản đã chọn!' : 'Copied selection!');
      }
      if (command === 'cut') syncFromDom(undefined, true);
      saveSelection();
      refreshActiveFormats();
      return;
    }

    if (command === 'hiliteColor') {
      const applied = document.execCommand('hiliteColor', false, value);
      if (!applied) {
        document.execCommand('backColor', false, value);
      }
    } else if (command === 'removeFormat') {
      document.execCommand('removeFormat', false, undefined);
      document.execCommand('unlink', false, undefined);
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
        const plain = sel.toString();
        if (plain) {
          document.execCommand('insertText', false, plain);
        }
      }
    } else {
      document.execCommand(command, false, value);
    }

    if (recordingMacro) {
      setMacroSteps((prev) => [...prev, { command, value }]);
    }
    saveSelection();
    syncFromDom(undefined, true);
    refreshActiveFormats();
  };

  const replayMacro = () => {
    if (macroSteps.length === 0) {
      notify(lang === 'vi' ? 'Chưa có thao tác Macro nào được ghi.' : 'No recorded macro steps.');
      return;
    }
    restoreSelection();
    macroSteps.forEach((step) => document.execCommand(step.command, false, step.value));
    syncFromDom(undefined, true);
    notify(lang === 'vi' ? `Đã phát lại Macro (${macroSteps.length} bước)!` : `Replayed ${macroSteps.length} macro steps!`);
  };

  const applyDropCap = () => {
    restoreSelection();
    const sel = window.getSelection();
    const node = sel?.anchorNode;
    const block = node?.nodeType === Node.ELEMENT_NODE ? (node as HTMLElement) : node?.parentElement?.closest('p, div');
    if (block && editorRef.current?.contains(block)) {
      block.classList.toggle('word-dropcap');
      syncFromDom(undefined, true);
      notify(lang === 'vi' ? 'Đã bật/tắt Chữ cái lớn đầu đoạn (Drop Cap)!' : 'Toggled Drop Cap!');
    } else {
      notify(lang === 'vi' ? 'Hãy đặt con trỏ vào đoạn văn muốn tạo Drop Cap.' : 'Place cursor inside a paragraph first.');
    }
  };

  const applyNd30Template = (templateId: string) => {
    const tpl = WORD_ND30_TEMPLATES[templateId];
    if (!tpl || !editorRef.current) return;
    editorRef.current.innerHTML = sanitizeDocumentHtml(tpl.html);
    lastHtmlRef.current = editorRef.current.innerHTML;
    onChange({
      ...payload,
      html: editorRef.current.innerHTML,
      margins: 'vn_official',
      customMargins: { top: 2.0, bottom: 2.0, left: 3.0, right: 1.5 },
    });
    notify(`Đã áp dụng mẫu "${tpl.title}" chuẩn lề NĐ 30!`);
  };

  const syncLiveExcelLinks = () => {
    const links = payload.liveExcelLinks || [];
    if (links.length === 0 || !editorRef.current) {
      notify(lang === 'vi' ? 'Chưa có bảng Excel sống nào được nhúng trong tài liệu này.' : 'No live Excel links in document.');
      return;
    }
    let updatedCount = 0;
    links.forEach((lk) => {
      const container = editorRef.current?.querySelector(`[data-excel-link-id="${lk.id}"]`);
      const freshHtml = buildLiveExcelTableHtml(lk, excelDocs);
      if (container && freshHtml) {
        const tmp = document.createElement('div');
        tmp.innerHTML = sanitizeDocumentHtml(freshHtml);
        const replacement = tmp.firstElementChild;
        if (replacement) {
          container.replaceWith(replacement);
          updatedCount++;
        }
      }
    });
    syncFromDom();
    notify(
      updatedCount > 0
        ? `Đã đồng bộ lại ${updatedCount} bảng số liệu trực tiếp từ Excel!`
        : 'Không tìm thấy vùng bảng Excel liên kết để cập nhật.'
    );
  };

  const addTrackedChange = (originalText: string, newText: string, reason = '', severity?: 'high' | 'medium' | 'low') => {
    const id = `tc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const kind: WordTrackedChange['kind'] =
      originalText && newText ? 'redline' : originalText ? 'delete' : 'insert';
    const item: WordTrackedChange = {
      id,
      kind,
      originalText,
      newText,
      author: lang === 'vi' ? 'Bạn' : 'You',
      reason,
      severity,
      status: 'pending',
      timestamp: Date.now(),
    };

    let updatedHtml = editorRef.current?.innerHTML ?? payload.html;
    if (editorRef.current) {
      const esc = (s: string) =>
        s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      if (originalText && updatedHtml.includes(originalText)) {
        const replacementMarkup = `${
          originalText ? `<del class="track-del" data-tc-id="${id}">${esc(originalText)}</del>` : ''
        }${newText ? `<ins class="track-ins" data-tc-id="${id}">${esc(newText)}</ins>` : ''}`;
        updatedHtml = updatedHtml.replace(originalText, replacementMarkup);
        editorRef.current.innerHTML = sanitizeDocumentHtml(updatedHtml);
        lastHtmlRef.current = editorRef.current.innerHTML;
        updatedHtml = editorRef.current.innerHTML;
      } else if (!originalText && newText) {
        updatedHtml = `${updatedHtml}<p><ins class="track-ins" data-tc-id="${id}">${esc(newText)}</ins></p>`;
        editorRef.current.innerHTML = sanitizeDocumentHtml(updatedHtml);
        lastHtmlRef.current = editorRef.current.innerHTML;
        updatedHtml = editorRef.current.innerHTML;
      }
    }

    onChange({
      ...payload,
      html: updatedHtml,
      trackChangesEnabled: true,
      trackedChanges: [item, ...(payload.trackedChanges || [])],
    });
    setShowTrackDrawer(true);
    notify(lang === 'vi' ? 'Đã ghi nhận đề xuất vào Theo dõi Sửa đổi!' : 'Added change to Track Changes!');
  };

  const applySingleTrackedResolutionInDom = (
    container: HTMLElement,
    target: WordTrackedChange,
    decision: 'accept' | 'reject'
  ) => {
    const safeSelector = `[data-tc-id="${CSS.escape ? CSS.escape(target.id) : target.id}"]`;
    const matchedNodes = Array.from(container.querySelectorAll(safeSelector));

    if (matchedNodes.length > 0) {
      matchedNodes.forEach((node) => {
        const tag = node.tagName.toUpperCase();
        if (decision === 'accept') {
          if (tag === 'DEL') {
            node.remove();
          } else {
            // Unwrap INS keeping its content
            const parent = node.parentNode;
            if (parent) {
              while (node.firstChild) parent.insertBefore(node.firstChild, node);
              parent.removeChild(node);
            }
          }
        } else {
          // Reject: drop INS, unwrap DEL restoring original text
          if (tag === 'INS') {
            node.remove();
          } else {
            const parent = node.parentNode;
            if (parent) {
              while (node.firstChild) parent.insertBefore(node.firstChild, node);
              parent.removeChild(node);
            }
          }
        }
      });
      return;
    }

    // Fallback for text-only redlines without DOM markers
    if (decision === 'accept') {
      if (target.originalText && container.innerHTML.includes(target.originalText)) {
        container.innerHTML = container.innerHTML.replace(target.originalText, target.newText || '');
      } else if (target.newText && !target.originalText) {
        container.innerHTML += `<p>${target.newText}</p>`;
      }
    }
  };

  const handleAcceptTrackedChange = (id: string) => {
    const target = (payload.trackedChanges || []).find((c) => c.id === id);
    if (!target || !editorRef.current) return;
    applySingleTrackedResolutionInDom(editorRef.current, target, 'accept');
    editorRef.current.innerHTML = sanitizeDocumentHtml(editorRef.current.innerHTML);
    lastHtmlRef.current = editorRef.current.innerHTML;
    onChange({
      ...payload,
      html: editorRef.current.innerHTML,
      trackedChanges: (payload.trackedChanges || []).map((c) => (c.id === id ? { ...c, status: 'accepted' } : c)),
    });
  };

  const handleRejectTrackedChange = (id: string) => {
    const target = (payload.trackedChanges || []).find((c) => c.id === id);
    if (!target || !editorRef.current) {
      onChange({
        ...payload,
        trackedChanges: (payload.trackedChanges || []).map((c) => (c.id === id ? { ...c, status: 'rejected' } : c)),
      });
      return;
    }
    applySingleTrackedResolutionInDom(editorRef.current, target, 'reject');
    editorRef.current.innerHTML = sanitizeDocumentHtml(editorRef.current.innerHTML);
    lastHtmlRef.current = editorRef.current.innerHTML;
    onChange({
      ...payload,
      html: editorRef.current.innerHTML,
      trackedChanges: (payload.trackedChanges || []).map((c) => (c.id === id ? { ...c, status: 'rejected' } : c)),
    });
  };

  const handleAcceptAllTracked = () => {
    const pending = (payload.trackedChanges || []).filter((c) => c.status === 'pending');
    if (!editorRef.current) return;
    pending.forEach((t) => applySingleTrackedResolutionInDom(editorRef.current!, t, 'accept'));
    // Also clean any stray unmarked ins/del elements
    editorRef.current.querySelectorAll('del.track-del').forEach((n) => n.remove());
    editorRef.current.querySelectorAll('ins.track-ins').forEach((node) => {
      const parent = node.parentNode;
      if (parent) {
        while (node.firstChild) parent.insertBefore(node.firstChild, node);
        parent.removeChild(node);
      }
    });
    editorRef.current.innerHTML = sanitizeDocumentHtml(editorRef.current.innerHTML);
    lastHtmlRef.current = editorRef.current.innerHTML;
    onChange({
      ...payload,
      html: editorRef.current.innerHTML,
      trackedChanges: (payload.trackedChanges || []).map((c) => (c.status === 'pending' ? { ...c, status: 'accepted' } : c)),
    });
    notify(`Đã chấp nhận tất cả ${pending.length} thay đổi!`);
  };

  const handleRejectAllTracked = () => {
    const pending = (payload.trackedChanges || []).filter((c) => c.status === 'pending');
    if (!editorRef.current) return;
    pending.forEach((t) => applySingleTrackedResolutionInDom(editorRef.current!, t, 'reject'));
    editorRef.current.querySelectorAll('ins.track-ins').forEach((n) => n.remove());
    editorRef.current.querySelectorAll('del.track-del').forEach((node) => {
      const parent = node.parentNode;
      if (parent) {
        while (node.firstChild) parent.insertBefore(node.firstChild, node);
        parent.removeChild(node);
      }
    });
    editorRef.current.innerHTML = sanitizeDocumentHtml(editorRef.current.innerHTML);
    lastHtmlRef.current = editorRef.current.innerHTML;
    onChange({
      ...payload,
      html: editorRef.current.innerHTML,
      trackedChanges: (payload.trackedChanges || []).map((c) => (c.status === 'pending' ? { ...c, status: 'rejected' } : c)),
    });
    notify(`Đã từ chối tất cả ${pending.length} thay đổi!`);
  };

  const handleFocusTrackedChange = (id: string) => {
    if (!editorRef.current) return;
    const selector = `[data-tc-id="${CSS.escape ? CSS.escape(id) : id}"]`;
    const targetEl = editorRef.current.querySelector(selector) as HTMLElement | null;
    if (!targetEl) {
      notify(lang === 'vi' ? 'Không tìm thấy vị trí đánh dấu tương ứng trên trang.' : 'Marked position not found in document.');
      return;
    }
    if (trackMarkupMode === 'final') {
      setTrackMarkupMode('all');
    }
    targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    editorRef.current.querySelectorAll('.tc-focused-ring').forEach((el) => el.classList.remove('tc-focused-ring'));
    targetEl.classList.add('tc-focused-ring');
    window.setTimeout(() => {
      targetEl.classList.remove('tc-focused-ring');
    }, 1800);
  };

  const syncLiveTrackedInsNode = (insEl: HTMLElement) => {
    const tcId = insEl.getAttribute('data-tc-id');
    if (!tcId || !editorRef.current) return;
    const textNow = insEl.textContent || '';
    const existingList = payload.trackedChanges || [];
    const found = existingList.some((c) => c.id === tcId);
    const nextChanges: WordTrackedChange[] = found
      ? existingList.map((c) => (c.id === tcId ? { ...c, newText: textNow, timestamp: Date.now() } : c))
      : [
          {
            id: tcId,
            kind: 'insert',
            originalText: '',
            newText: textNow,
            author: lang === 'vi' ? 'Bạn' : 'You',
            status: 'pending',
            timestamp: Date.now(),
          },
          ...existingList,
        ];
    lastHtmlRef.current = editorRef.current.innerHTML;
    onChange({
      ...payload,
      html: editorRef.current.innerHTML,
      trackedChanges: nextChanges,
    });
  };

  const handleTrackChangesLiveKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): boolean => {
    if (!payload.trackChangesEnabled || !editorRef.current || isComposing) return false;
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return false;
    const range = sel.getRangeAt(0);
    if (!editorRef.current.contains(range.commonAncestorContainer)) return false;

    const anchorEl =
      range.startContainer.nodeType === Node.ELEMENT_NODE
        ? (range.startContainer as HTMLElement)
        : range.startContainer.parentElement;
    const insideIns = anchorEl?.closest('ins.track-ins') as HTMLElement | null;
    const insideDel = anchorEl?.closest('del.track-del') as HTMLElement | null;

    // 1. Intercept Backspace / Delete to mark deletions instead of erasing text
    if (e.key === 'Backspace' || e.key === 'Delete') {
      // If editing inside our own newly-inserted <ins>, allow normal Backspace so user can fix typos in their addition
      if (insideIns && range.collapsed) {
        window.setTimeout(() => {
          if (insideIns.isConnected) {
            if (!insideIns.textContent) {
              const tcId = insideIns.getAttribute('data-tc-id');
              insideIns.remove();
              if (editorRef.current) {
                lastHtmlRef.current = editorRef.current.innerHTML;
                onChange({
                  ...payload,
                  html: editorRef.current.innerHTML,
                  trackedChanges: (payload.trackedChanges || []).filter((c) => c.id !== tcId),
                });
              }
            } else {
              syncLiveTrackedInsNode(insideIns);
            }
          }
        }, 10);
        return false;
      }

      // Non-collapsed selection -> wrap deleted text in <del class="track-del">
      if (!range.collapsed) {
        const selectedText = range.toString();
        if (!selectedText.trim()) return false;
        e.preventDefault();
        const tcId = `tc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const delEl = document.createElement('del');
        delEl.className = 'track-del';
        delEl.setAttribute('data-tc-id', tcId);
        delEl.setAttribute('title', lang === 'vi' ? 'Đã xóa (Track Changes)' : 'Deleted (Track Changes)');
        delEl.textContent = selectedText;
        range.deleteContents();
        range.insertNode(delEl);
        const afterRange = document.createRange();
        afterRange.setStartAfter(delEl);
        afterRange.collapse(true);
        sel.removeAllRanges();
        sel.addRange(afterRange);

        const nextItem: WordTrackedChange = {
          id: tcId,
          kind: 'delete',
          originalText: selectedText,
          newText: '',
          author: lang === 'vi' ? 'Bạn' : 'You',
          status: 'pending',
          timestamp: Date.now(),
        };
        lastHtmlRef.current = editorRef.current.innerHTML;
        onChange({
          ...payload,
          html: editorRef.current.innerHTML,
          trackedChanges: [nextItem, ...(payload.trackedChanges || [])],
        });
        return true;
      }

      // Collapsed Backspace inside normal text node -> mark preceding character as deleted
      if (e.key === 'Backspace' && !insideDel && range.startContainer.nodeType === Node.TEXT_NODE && range.startOffset > 0) {
        e.preventDefault();
        const textNode = range.startContainer as Text;
        const charIdx = range.startOffset - 1;
        const deletedChar = textNode.data.charAt(charIdx);
        const charRange = document.createRange();
        charRange.setStart(textNode, charIdx);
        charRange.setEnd(textNode, range.startOffset);

        // If right next to an existing <del class="track-del">, prepend into it to group smoothly
        const nextSiblingEl = textNode.nextSibling as HTMLElement | null;
        if (
          charIdx + 1 === textNode.data.length &&
          nextSiblingEl &&
          nextSiblingEl.nodeType === Node.ELEMENT_NODE &&
          nextSiblingEl.tagName === 'DEL' &&
          nextSiblingEl.classList.contains('track-del')
        ) {
          charRange.deleteContents();
          nextSiblingEl.textContent = deletedChar + (nextSiblingEl.textContent || '');
          const tcId = nextSiblingEl.getAttribute('data-tc-id') || '';
          const caretRange = document.createRange();
          caretRange.setStart(textNode, charIdx);
          caretRange.collapse(true);
          sel.removeAllRanges();
          sel.addRange(caretRange);
          lastHtmlRef.current = editorRef.current.innerHTML;
          onChange({
            ...payload,
            html: editorRef.current.innerHTML,
            trackedChanges: (payload.trackedChanges || []).map((c) =>
              c.id === tcId ? { ...c, originalText: nextSiblingEl.textContent || '', timestamp: Date.now() } : c
            ),
          });
          return true;
        }

        const tcId = `tc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const delEl = document.createElement('del');
        delEl.className = 'track-del';
        delEl.setAttribute('data-tc-id', tcId);
        delEl.textContent = deletedChar;
        charRange.deleteContents();
        charRange.insertNode(delEl);
        const beforeDel = document.createRange();
        beforeDel.setStartBefore(delEl);
        beforeDel.collapse(true);
        sel.removeAllRanges();
        sel.addRange(beforeDel);

        const nextItem: WordTrackedChange = {
          id: tcId,
          kind: 'delete',
          originalText: deletedChar,
          newText: '',
          author: lang === 'vi' ? 'Bạn' : 'You',
          status: 'pending',
          timestamp: Date.now(),
        };
        lastHtmlRef.current = editorRef.current.innerHTML;
        onChange({
          ...payload,
          html: editorRef.current.innerHTML,
          trackedChanges: [nextItem, ...(payload.trackedChanges || [])],
        });
        return true;
      }
      return false;
    }

    // 2. Intercept printable single-character insertions to wrap in <ins class="track-ins">
    if (e.key.length === 1) {
      if (insideIns && range.collapsed) {
        // Already inside an <ins>, let native typing happen and sync tracked change text after tick
        window.setTimeout(() => {
          if (insideIns.isConnected) syncLiveTrackedInsNode(insideIns);
        }, 10);
        return false;
      }

      e.preventDefault();
      const replacedText = range.collapsed ? '' : range.toString();
      const tcId = `tc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      if (!range.collapsed) {
        range.deleteContents();
      }

      if (replacedText) {
        const delEl = document.createElement('del');
        delEl.className = 'track-del';
        delEl.setAttribute('data-tc-id', tcId);
        delEl.textContent = replacedText;
        range.insertNode(delEl);
        range.setStartAfter(delEl);
        range.collapse(true);
      }

      // If cursor is right after an existing <ins> (and not replacing), append into it seamlessly
      const insEl = document.createElement('ins');
      insEl.className = 'track-ins';
      insEl.setAttribute('data-tc-id', tcId);
      insEl.setAttribute('title', lang === 'vi' ? 'Đã thêm (Track Changes)' : 'Inserted (Track Changes)');
      const textNode = document.createTextNode(e.key);
      insEl.appendChild(textNode);
      range.insertNode(insEl);

      const nextRange = document.createRange();
      nextRange.setStart(textNode, textNode.length);
      nextRange.collapse(true);
      sel.removeAllRanges();
      sel.addRange(nextRange);

      const nextItem: WordTrackedChange = {
        id: tcId,
        kind: replacedText ? 'redline' : 'insert',
        originalText: replacedText,
        newText: e.key,
        author: lang === 'vi' ? 'Bạn' : 'You',
        status: 'pending',
        timestamp: Date.now(),
      };
      lastHtmlRef.current = editorRef.current.innerHTML;
      onChange({
        ...payload,
        html: editorRef.current.innerHTML,
        trackedChanges: [nextItem, ...(payload.trackedChanges || [])],
      });
      return true;
    }

    return false;
  };

  const applyFontFamily = (fontId: string) => {
    restoreSelection();
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && !sel.isCollapsed && editorRef.current?.contains(sel.anchorNode)) {
      exec('fontName', fontId);
    } else {
      onChange({ ...payload, fontFamily: fontId });
    }
  };

  const applyFontSizePt = (pt: number) => {
    const clamped = Math.min(72, Math.max(8, pt));
    setSelectedFontSize(clamped);
    restoreSelection();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !editorRef.current?.contains(sel.anchorNode)) {
      return;
    }
    if (sel.isCollapsed) {
      const span = document.createElement('span');
      span.style.fontSize = `${clamped}pt`;
      span.innerHTML = '&#8203;';
      const range = sel.getRangeAt(0);
      range.insertNode(span);
      const nextRange = document.createRange();
      nextRange.setStart(span.firstChild || span, 1);
      nextRange.collapse(true);
      sel.removeAllRanges();
      sel.addRange(nextRange);
      saveSelection();
      return;
    }
    const range = sel.getRangeAt(0);
    const extracted = range.extractContents();
    const wrapper = document.createElement('span');
    wrapper.style.fontSize = `${clamped}pt`;
    wrapper.appendChild(extracted);
    range.insertNode(wrapper);
    const nextRange = document.createRange();
    nextRange.selectNodeContents(wrapper);
    sel.removeAllRanges();
    sel.addRange(nextRange);
    saveSelection();
    syncFromDom(undefined, true);
  };

  const applyTextCase = (mode: 'upper' | 'lower' | 'title' | 'sentence') => {
    restoreSelection();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed || !editorRef.current?.contains(sel.anchorNode)) {
      notify(lang === 'vi' ? 'Hãy bôi đen đoạn chữ muốn đổi kiểu chữ HOA / thường.' : 'Select text first to change case.');
      setShowColorMenu(null);
      return;
    }
    const text = sel.toString();
    const transformed =
      mode === 'upper'
        ? text.toUpperCase()
        : mode === 'lower'
        ? text.toLowerCase()
        : mode === 'sentence'
        ? text.charAt(0).toUpperCase() + text.slice(1).toLowerCase()
        : text.replace(/\S+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
    document.execCommand('insertText', false, transformed);
    saveSelection();
    syncFromDom(undefined, true);
    setShowColorMenu(null);
  };

  const sortSelectedParagraphs = () => {
    restoreSelection();
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !editorRef.current?.contains(sel.anchorNode)) {
      notify(lang === 'vi' ? 'Hãy bôi đen các dòng muốn sắp xếp A → Z.' : 'Highlight lines to sort A → Z.');
      return;
    }
    const lines = sel.toString().split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) return;
    lines.sort((a, b) => a.localeCompare(b, lang === 'vi' ? 'vi' : 'en'));
    document.execCommand('insertHTML', false, lines.map((l) => `<p>${l}</p>`).join(''));
    syncFromDom(undefined, true);
  };

  const captureFormatBrush = (lockMulti: boolean) => {
    restoreSelection();
    const sel = window.getSelection();
    const node = sel?.anchorNode;
    const parentEl =
      node?.nodeType === Node.ELEMENT_NODE ? (node as HTMLElement) : node?.parentElement;
    if (!parentEl) return;
    const computed = window.getComputedStyle(parentEl);
    setFormatBrush({
      bold: Number(computed.fontWeight) >= 600 || computed.fontWeight === 'bold',
      italic: computed.fontStyle === 'italic',
      underline: computed.textDecorationLine.includes('underline'),
      color: computed.color,
      fontFamily: computed.fontFamily,
    });
    setFormatBrushLocked(lockMulti);
    notify(
      lockMulti
        ? 'Đã khóa Chổi định dạng nhiều lần (bôi đen liên tiếp, bấm Esc để tắt)!'
        : 'Đã sao chép định dạng — bôi đen chữ muốn áp dụng!'
    );
  };

  const toggleFormatPainter = () => {
    if (formatBrush) {
      setFormatBrush(null);
      setFormatBrushLocked(false);
      return;
    }
    captureFormatBrush(false);
  };

  useEffect(() => {
    const onEsc = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setFormatBrush(null);
        setFormatBrushLocked(false);
        setMiniToolbar(null);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, []);

  const handleCanvasMouseUp = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !editorRef.current?.contains(sel.anchorNode)) {
      setMiniToolbar(null);
      return;
    }
    const text = sel.toString();
    if (formatBrush && text) {
      const styleStr = `font-weight:${formatBrush.bold ? 700 : 400};font-style:${
        formatBrush.italic ? 'italic' : 'normal'
      };text-decoration:${formatBrush.underline ? 'underline' : 'none'};color:${
        formatBrush.color
      };font-family:${formatBrush.fontFamily};`;
      document.execCommand('insertHTML', false, `<span style="${styleStr}">${text}</span>`);
      syncFromDom();
      if (!formatBrushLocked) setFormatBrush(null);
      setMiniToolbar(null);
      return;
    }

    // Show Word 365 Mini Floating Selection Toolbar right above the highlighted text
    if (text.trim().length > 0 && sel.rangeCount > 0) {
      const rect = sel.getRangeAt(0).getBoundingClientRect();
      if (rect.width > 0 || rect.height > 0) {
        const clampedLeft = Math.max(12, Math.min(window.innerWidth - 340, rect.left + rect.width / 2 - 155));
        const clampedTop = Math.max(58, rect.top - 48);
        setMiniToolbar({ top: clampedTop, left: clampedLeft, text: text.trim() });
      }
    } else {
      setMiniToolbar(null);
    }
  };

  // Detect clicks on inline <img>, <mark data-comment-id>, or <td>/<th> inside contentEditable
  const refreshActiveTableMetrics = (td: HTMLTableCellElement | null) => {
    if (!td || !editorRef.current?.contains(td)) {
      setActiveTableMetrics(null);
      return;
    }
    setActiveTableMetrics(
      computeActiveTableMetrics(td, pagePaperRef.current, editorRef.current, payload.zoom || 100)
    );
  };

  const highlightActiveTableCell = (td: HTMLTableCellElement | null) => {
    editorRef.current?.querySelectorAll('.word-cell-active').forEach((el) => el.classList.remove('word-cell-active'));
    if (td && editorRef.current?.contains(td)) {
      td.classList.add('word-cell-active');
      selectedTableCellRef.current = td;
      setInTableCell(true);
      refreshActiveTableMetrics(td);
    } else {
      selectedTableCellRef.current = null;
      setInTableCell(false);
      setActiveTableMetrics(null);
    }
  };

  useEffect(() => {
    if (!inTableCell) return;
    const updateMetrics = () => {
      const cell = selectedTableCellRef.current;
      if (cell && editorRef.current?.contains(cell)) {
        setActiveTableMetrics(
          computeActiveTableMetrics(cell, pagePaperRef.current, editorRef.current, payload.zoom || 100)
        );
      } else {
        setActiveTableMetrics(null);
        setInTableCell(false);
      }
    };
    const raf = requestAnimationFrame(updateMetrics);
    window.addEventListener('resize', updateMetrics);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', updateMetrics);
    };
  }, [inTableCell, payload.html, payload.zoom, payload.margins, payload.customMargins, payload.pageSize, payload.orientation, payload.viewMode]);

  const applyRowHeightPx = (row: HTMLTableRowElement, targetPx: number) => {
    const h = Math.max(12, Math.min(500, Math.round(targetPx)));
    row.style.height = `${h}px`;
    row.style.minHeight = '0px';
    Array.from(row.children).forEach((el) => {
      const cellEl = el as HTMLElement;
      cellEl.style.height = `${h}px`;
      cellEl.style.minHeight = '0px';
      if (h <= 18) {
        cellEl.style.paddingTop = '0px';
        cellEl.style.paddingBottom = '0px';
        cellEl.style.lineHeight = '1';
        cellEl.style.fontSize = `${Math.max(9, h - 3)}px`;
        cellEl.style.verticalAlign = 'middle';
      } else if (h <= 26) {
        cellEl.style.paddingTop = '1px';
        cellEl.style.paddingBottom = '1px';
        cellEl.style.lineHeight = '1.1';
        cellEl.style.fontSize = '';
        cellEl.style.verticalAlign = 'middle';
      } else if (h <= 38) {
        cellEl.style.paddingTop = '2px';
        cellEl.style.paddingBottom = '2px';
        cellEl.style.lineHeight = '1.22';
        cellEl.style.fontSize = '';
        cellEl.style.verticalAlign = '';
      } else {
        cellEl.style.paddingTop = '';
        cellEl.style.paddingBottom = '';
        cellEl.style.lineHeight = '';
        cellEl.style.fontSize = '';
        cellEl.style.verticalAlign = '';
      }
    });
  };

  const detectTableBorderHit = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement | null;
    const cell = target?.closest('td, th') as HTMLTableCellElement | null;
    if (!cell || !editorRef.current?.contains(cell)) return null;
    const table = cell.closest('table') as HTMLTableElement | null;
    const row = cell.closest('tr') as HTMLTableRowElement | null;
    if (!table || !row || !editorRef.current.contains(table)) return null;

    const rect = cell.getBoundingClientRect();
    const nearRight = Math.abs(e.clientX - rect.right) <= 7;
    const nearBottom = Math.abs(e.clientY - rect.bottom) <= 6;

    if (nearRight) {
      const colCount = getTableLogicalColCount(table);
      const startCol = getLogicalColIndex(cell);
      const rightEdgeCol = startCol + (cell.colSpan || 1) - 1;
      const isRightmost = rightEdgeCol >= colCount - 1;
      return { axis: 'col' as const, table, row, cell, rightEdgeCol, colCount, isRightmost };
    }
    if (nearBottom) {
      return { axis: 'row' as const, table, row, cell, rightEdgeCol: 0, colCount: 1, isRightmost: false };
    }
    return null;
  };

  const handleCanvasMouseMove = (e: React.MouseEvent) => {
    if (isResizingTableRef.current || isDocLocked) return;
    const hit = detectTableBorderHit(e);
    const nextEdge = hit ? hit.axis : null;
    if (nextEdge !== tableHoverEdge) setTableHoverEdge(nextEdge);
  };

  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    if (isDocLocked || e.button !== 0) return;
    const hit = detectTableBorderHit(e);
    if (!hit) return;

    e.preventDefault();
    e.stopPropagation();
    highlightActiveTableCell(hit.cell);

    const zoom = Math.max(0.25, (payload.zoom || 100) / 100);
    const paperEl = pagePaperRef.current;
    const editorEl = editorRef.current;
    if (!paperEl || !editorEl) return;

    const paperRect = paperEl.getBoundingClientRect();
    const tableRect = hit.table.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    isResizingTableRef.current = true;

    if (hit.axis === 'col') {
      const cols = ensureTableColGroup(hit.table);
      const initialPcts = cols.map((c) => parseFloat(c.style.width) || 100 / cols.length);
      const tableUnscaledW = Math.max(120, tableRect.width / zoom);
      const editorStyle = window.getComputedStyle(editorEl);
      const contentWidthPx = Math.max(
        200,
        editorEl.clientWidth - (parseFloat(editorStyle.paddingLeft) || 0) - (parseFloat(editorStyle.paddingRight) || 0)
      );

      const onMove = (mv: MouseEvent) => {
        const dxUnscaled = (mv.clientX - startX) / zoom;
        if (hit.isRightmost) {
          const nextW = Math.max(140, Math.min(contentWidthPx, tableUnscaledW + dxUnscaled));
          const nextTablePct = Math.max(25, Math.min(100, Math.round((nextW / contentWidthPx) * 100)));
          hit.table.style.width = `${nextTablePct}%`;
          const curTableRect = hit.table.getBoundingClientRect();
          setTableResizeGuide({
            axis: 'table',
            posPx: (curTableRect.right - paperRect.left) / zoom,
            startPx: (curTableRect.top - paperRect.top) / zoom,
            lengthPx: curTableRect.height / zoom,
            label: `${lang === 'vi' ? 'Rộng bảng' : 'Table'}: ${nextTablePct}% (${Math.round(curTableRect.width / zoom)} px)`,
          });
        } else {
          const leftIdx = hit.rightEdgeCol;
          const rightIdx = hit.rightEdgeCol + 1;
          if (rightIdx < cols.length) {
            const deltaPct = (dxUnscaled / tableUnscaledW) * 100;
            const pairSum = initialPcts[leftIdx] + initialPcts[rightIdx];
            const minPct = Math.max(6, (36 / tableUnscaledW) * 100);
            const nextLeft = Math.max(minPct, Math.min(pairSum - minPct, initialPcts[leftIdx] + deltaPct));
            const nextRight = pairSum - nextLeft;
            cols[leftIdx].style.width = `${nextLeft.toFixed(2)}%`;
            cols[rightIdx].style.width = `${nextRight.toFixed(2)}%`;
            const curCellRect = hit.cell.getBoundingClientRect();
            setTableResizeGuide({
              axis: 'col',
              posPx: (curCellRect.right - paperRect.left) / zoom,
              startPx: (tableRect.top - paperRect.top) / zoom,
              lengthPx: tableRect.height / zoom,
              label: `C${leftIdx + 1}: ${Math.round(nextLeft)}% (${Math.round(curCellRect.width / zoom)} px)`,
            });
          }
        }
      };

      const onUp = () => {
        isResizingTableRef.current = false;
        setTableResizeGuide(null);
        setTableHoverEdge(null);
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        syncFromDom();
        refreshActiveTableMetrics(hit.cell);
      };

      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    } else {
      const startRowH = hit.row.getBoundingClientRect().height / zoom;
      const onMove = (mv: MouseEvent) => {
        const dyUnscaled = (mv.clientY - startY) / zoom;
        const nextH = Math.max(12, Math.min(500, Math.round(startRowH + dyUnscaled)));
        applyRowHeightPx(hit.row, nextH);
        const curRowRect = hit.row.getBoundingClientRect();
        setTableResizeGuide({
          axis: 'row',
          posPx: (curRowRect.bottom - paperRect.top) / zoom,
          startPx: (tableRect.left - paperRect.left) / zoom,
          lengthPx: tableRect.width / zoom,
          label: `${lang === 'vi' ? 'Cao hàng' : 'Row'}: ${nextH} px`,
        });
      };

      const onUp = () => {
        isResizingTableRef.current = false;
        setTableResizeGuide(null);
        setTableHoverEdge(null);
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        syncFromDom();
        refreshActiveTableMetrics(hit.cell);
      };

      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    }
  };

  const startTableCornerResize = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const cell = selectedTableCellRef.current;
    const table = cell?.closest('table') as HTMLTableElement | null;
    const paperEl = pagePaperRef.current;
    const editorEl = editorRef.current;
    if (!cell || !table || !paperEl || !editorEl) return;

    ensureTableColGroup(table);
    const zoom = Math.max(0.25, (payload.zoom || 100) / 100);
    const paperRect = paperEl.getBoundingClientRect();
    const startTableW = table.getBoundingClientRect().width / zoom;
    const startX = e.clientX;
    const editorStyle = window.getComputedStyle(editorEl);
    const contentWidthPx = Math.max(
      200,
      editorEl.clientWidth - (parseFloat(editorStyle.paddingLeft) || 0) - (parseFloat(editorStyle.paddingRight) || 0)
    );
    isResizingTableRef.current = true;

    const onMove = (mv: MouseEvent) => {
      const dxUnscaled = (mv.clientX - startX) / zoom;
      const nextW = Math.max(140, Math.min(contentWidthPx, startTableW + dxUnscaled));
      const nextPct = Math.max(25, Math.min(100, Math.round((nextW / contentWidthPx) * 100)));
      table.style.width = `${nextPct}%`;
      const curTableRect = table.getBoundingClientRect();
      setTableResizeGuide({
        axis: 'table',
        posPx: (curTableRect.right - paperRect.left) / zoom,
        startPx: (curTableRect.top - paperRect.top) / zoom,
        lengthPx: curTableRect.height / zoom,
        label: `${lang === 'vi' ? 'Rộng bảng' : 'Table'}: ${nextPct}% (${Math.round(curTableRect.width / zoom)} px)`,
      });
    };

    const onUp = () => {
      isResizingTableRef.current = false;
      setTableResizeGuide(null);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      syncFromDom();
      refreshActiveTableMetrics(cell);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleCanvasContextMenu = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement | null;
    const td = target?.closest('td, th') as HTMLTableCellElement | null;
    if (td && editorRef.current?.contains(td)) {
      e.preventDefault();
      highlightActiveTableCell(td);
      setTableContextMenu({ x: e.clientX, y: e.clientY });
    }
  };

  const handleCanvasClick = (e: React.MouseEvent) => {
    setSelectedObjId(null);
    saveSelection();
    const target = e.target as HTMLElement;
    if (cycleStatusChipElement(target)) {
      syncFromDom();
      notify(lang === 'vi' ? 'Đã chuyển trạng thái Smart Chip!' : 'Cycled Status Smart Chip!');
      return;
    }
    if (toggleChecklistItemElement(target)) {
      syncFromDom();
      return;
    }
    if (
      handleProSmartChipInteraction(target, {
        collapsibleEnabled: Boolean(payload.collapsibleHeadingsEnabled),
        onOpenLinkedDoc: onOpenDoc,
        onRequestAssignTask: (txt) => setAssignTaskText(txt),
      })
    ) {
      syncFromDom();
      return;
    }
    const xrefEl = target.closest('.word-xref[data-xref-target]') as HTMLElement | null;
    if (xrefEl && editorRef.current) {
      const targetText = (xrefEl.getAttribute('data-xref-target') || '').trim().toLowerCase();
      if (targetText) {
        const candidates = Array.from(editorRef.current.querySelectorAll('h1, h2, h3, .word-caption')) as HTMLElement[];
        const found = candidates.find((el) => (el.textContent || '').trim().toLowerCase().includes(targetText));
        if (found) {
          found.scrollIntoView({ behavior: 'smooth', block: 'center' });
          found.style.backgroundColor = '#fef08a';
          setTimeout(() => {
            found.style.backgroundColor = '';
          }, 1400);
          notify(`Đã nhảy tới mục tham chiếu: "${found.textContent?.slice(0, 42)}"`);
        }
      }
    }
    const commentMark = target.closest('mark[data-comment-id]') as HTMLElement | null;
    if (commentMark) {
      setShowInlineComments(true);
    }
    const td = target.closest('td, th') as HTMLTableCellElement | null;
    highlightActiveTableCell(td);

    if (selectedInlineImgRef.current) {
      selectedInlineImgRef.current.classList.remove('word-img-selected');
    }
    if (target.tagName === 'IMG') {
      const img = target as HTMLImageElement;
      img.classList.add('word-img-selected');
      selectedInlineImgRef.current = img;
      const pct = parseInt(img.style.width || '80', 10) || 80;
      const align = img.style.float || (img.style.margin === '0px auto' ? 'center' : 'left');
      setSelectedInlineImgMeta({ widthPct: Math.min(100, Math.max(15, pct)), align });
    } else {
      selectedInlineImgRef.current = null;
      setSelectedInlineImgMeta(null);
    }
  };

  // Standard Word Page Break & Pagination Controls (Ctrl+Enter, Blank Page, Section Break, Jump to Page)
  const insertStandardPageBreak = (kind: 'page' | 'blank' | 'section' = 'page') => {
    editorRef.current?.focus();
    const breakId = `pb_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const html =
      kind === 'blank'
        ? `<div class="word-page-break" contenteditable="false" data-page-break="true" id="${breakId}"></div><p><br/></p><div class="word-page-break" contenteditable="false" data-page-break="true"></div><p id="${breakId}_next"><br/></p>`
        : kind === 'section'
        ? `<div class="word-section-break" contenteditable="false" data-page-break="true" id="${breakId}">━━━ Ngắt mục &amp; Sang trang mới (Section Break · Next Page) ━━━</div><p id="${breakId}_next"><br/></p>`
        : `<div class="word-page-break" contenteditable="false" data-page-break="true" id="${breakId}"></div><p id="${breakId}_next"><br/></p>`;
    insertHtmlAtCursor(html);
    requestAnimationFrame(() => {
      const nextP = editorRef.current?.querySelector(`#${breakId}_next`) as HTMLElement | null;
      if (nextP) {
        nextP.removeAttribute('id');
        const range = document.createRange();
        range.setStart(nextP, 0);
        range.collapse(true);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
        nextP.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      syncFromDom();
    });
    notify(
      kind === 'blank'
        ? lang === 'vi'
          ? 'Đã chèn Trang trắng mới!'
          : 'Inserted Blank Page!'
        : kind === 'section'
        ? lang === 'vi'
          ? 'Đã chèn Ngắt mục & Qua trang mới!'
          : 'Inserted Next-Page Section Break!'
        : lang === 'vi'
        ? 'Đã ngắt trang & chuyển sang trang mới (Ctrl+Enter)!'
        : 'Inserted Page Break (Ctrl+Enter)!'
    );
  };

  const removeAllPageBreaks = () => {
    if (!editorRef.current) return;
    const nodes = editorRef.current.querySelectorAll('.word-page-break, .word-section-break');
    if (nodes.length === 0) {
      notify(lang === 'vi' ? 'Tài liệu chưa có dấu ngắt trang thủ công nào.' : 'No manual page breaks found.');
      return;
    }
    const count = nodes.length;
    nodes.forEach((n) => n.remove());
    syncFromDom();
    notify(lang === 'vi' ? `Đã xóa ${count} dấu ngắt trang thủ công!` : `Removed ${count} page breaks!`);
  };

  const handleCanvasDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    const breakEl = target?.closest('.word-page-break, .word-section-break');
    if (breakEl && editorRef.current?.contains(breakEl)) {
      e.preventDefault();
      breakEl.remove();
      syncFromDom();
      notify(lang === 'vi' ? 'Đã xóa dấu ngắt trang!' : 'Removed page break!');
    }
  };

  const handleAutoPolishVn = () => {
    const raw = editorRef.current ? editorRef.current.innerHTML : payload.html;
    const { html: polished, stats: polishStats } = autoPolishVietnameseHtml(raw);
    const totalFixes =
      polishStats.spacesFixed +
      polishStats.capsFixed +
      polishStats.currencyFixed +
      polishStats.clausesRenumbered;
    const clean = sanitizeDocumentHtml(polished);
    if (editorRef.current) {
      editorRef.current.innerHTML = clean;
      lastHtmlRef.current = clean;
    }
    onChange({ ...payload, html: clean });
    notify(
      totalFixes > 0
        ? lang === 'vi'
          ? `Đã chuẩn hóa văn bản Việt (${totalFixes} điểm: dấu câu, viết hoa, VNĐ, Điều/Khoản)!`
          : `Auto-polished Vietnamese text (${totalFixes} improvements)!`
        : lang === 'vi'
        ? 'Văn bản đã rất sạch chuẩn — không phát hiện lỗi dấu câu hay đánh số!'
        : 'Document already looks clean!'
    );
  };

  const handleRunWorkflowPreset = (preset: WorkflowPreset) => {
    let nextHtml = editorRef.current ? editorRef.current.innerHTML : payload.html;
    let nextPatch: Partial<WordPayload> = {};
    const profile = loadCompanyProfile();

    for (const step of preset.steps) {
      if (step === 'polish_vn') {
        nextHtml = autoPolishVietnameseHtml(nextHtml).html;
      } else if (step === 'autofill_company') {
        nextHtml = applyCompanyProfileToHtml(nextHtml, profile).html;
      } else if (step === 'apply_nd30_margins') {
        nextPatch = {
          ...nextPatch,
          pageSize: 'A4',
          orientation: 'portrait',
          margins: 'vn_official',
          fontFamily: 'Times New Roman',
          lineSpacing: 1.35,
        };
      } else if (step === 'insert_national_header') {
        if (!nextHtml.includes('CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM')) {
          const today = new Date();
          const dateLabel = `${profile.city || 'TP. Hồ Chí Minh'}, ngày ${String(today.getDate()).padStart(2, '0')} tháng ${String(today.getMonth() + 1).padStart(2, '0')} năm ${today.getFullYear()}`;
          nextHtml =
            `<table style="width:100%;border-collapse:collapse;border:none;margin-bottom:14px;"><tr>` +
            `<td style="width:45%;border:none;text-align:center;vertical-align:top;"><strong>${profile.companyName || 'CÔNG TY CỔ PHẦN VINAOFFICE'}</strong><br/><span style="font-size:12px;">Số: .../${today.getFullYear()}/CV</span></td>` +
            `<td style="width:55%;border:none;text-align:center;vertical-align:top;"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/><strong><u>Độc lập - Tự do - Hạnh phúc</u></strong><br/><em style="font-size:12px;">${dateLabel}</em></td>` +
            `</tr></table>` +
            nextHtml;
        }
      } else if (step === 'insert_company_signature') {
        nextHtml = `${nextHtml}${buildCompanySignatureBlockHtml(profile)}`;
      } else if (step === 'enable_page_numbers') {
        nextPatch = {
          ...nextPatch,
          showPageNumbers: true,
          pageNumberPosition: 'footer_right',
          pageNumberFormat: 'page_of_total',
        };
      }
    }

    const clean = sanitizeDocumentHtml(nextHtml);
    if (editorRef.current) {
      editorRef.current.innerHTML = clean;
      lastHtmlRef.current = clean;
    }
    onChange({ ...payload, ...nextPatch, html: clean });

    if (preset.steps.includes('open_reader')) {
      setShowImmersiveReader(true);
    } else if (preset.steps.includes('print_pdf')) {
      setTimeout(() => handlePrintNow(), 180);
    }
    notify(`Đã chạy quy trình 1 chạm: "${preset.name}"!`);
  };

  const slashCommandItems = useMemo(
    () => [
      {
        id: 'bang',
        cmd: '/bang',
        label: 'Chèn Bảng dữ liệu chuẩn (3×4)',
        desc: 'Bảng có tiêu đề xanh hiện đại',
        run: () =>
          insertHtmlAtCursor(
            `<table style="width:100%;border-collapse:collapse;margin:10px 0;"><thead><tr style="background:#eff6ff;"><th style="border:1px solid #cbd5e1;padding:7px;">Hạng mục</th><th style="border:1px solid #cbd5e1;padding:7px;">Phụ trách</th><th style="border:1px solid #cbd5e1;padding:7px;">Tiến độ / Giá trị</th></tr></thead><tbody><tr><td style="border:1px solid #cbd5e1;padding:7px;">Nội dung 1</td><td style="border:1px solid #cbd5e1;padding:7px;">Nhân sự A</td><td style="border:1px solid #cbd5e1;padding:7px;">100%</td></tr><tr><td style="border:1px solid #cbd5e1;padding:7px;">Nội dung 2</td><td style="border:1px solid #cbd5e1;padding:7px;">Nhân sự B</td><td style="border:1px solid #cbd5e1;padding:7px;">Đang xử lý</td></tr></tbody></table><p></p>`
          ),
      },
      {
        id: 'bieudo',
        cmd: '/bieudo',
        label: 'Chèn Biểu đồ Cột (SVG sắc nét)',
        desc: 'Biểu đồ doanh thu 4 quý in ấn không vỡ nét',
        run: () =>
          insertHtmlAtCursor(
            buildBarChartSvgHtml(
              'Biểu đồ Tăng trưởng 4 Quý',
              'Tỷ VNĐ',
              [
                { label: 'Quý 1', value: 18.4, color: '#2563eb' },
                { label: 'Quý 2', value: 24.2, color: '#0ea5e9' },
                { label: 'Quý 3', value: 29.8, color: '#10b981' },
                { label: 'Quý 4', value: 36.5, color: '#4f46e5' },
              ],
              '#2563eb'
            )
          ),
      },
      {
        id: 'tron',
        cmd: '/tron',
        label: 'Chèn Biểu đồ Cơ cấu Donut (SVG)',
        desc: 'Biểu đồ tỷ trọng chi phí / doanh thu',
        run: () =>
          insertHtmlAtCursor(
            buildDonutChartSvgHtml('Cơ cấu Phân bổ Ngân sách (%)', '100%', [
              { label: 'Vận hành & Hạ tầng', value: 42, color: '#2563eb' },
              { label: 'Marketing & Tăng trưởng', value: 28, color: '#10b981' },
              { label: 'R&D & Sản phẩm', value: 18, color: '#f59e0b' },
              { label: 'Dự phòng chiến lược', value: 12, color: '#8b5cf6' },
            ])
          ),
      },
      {
        id: 'sodo',
        cmd: '/sodo',
        label: 'Chèn Sơ đồ Quy trình 4 bước (Flowchart)',
        desc: 'Sơ đồ tiến trình mũi tên ngang chuyên nghiệp',
        run: () =>
          insertHtmlAtCursor(
            buildProcessFlowSvgHtml('Sơ đồ Quy trình Triển khai Dự án', [
              { num: 'Bước 01', title: 'Khảo sát', detail: 'Thu thập yêu cầu', color: '#2563eb' },
              { num: 'Bước 02', title: 'Thiết kế', detail: 'Giải pháp & Ngân sách', color: '#0ea5e9' },
              { num: 'Bước 03', title: 'Thực thi', detail: 'Kiểm thử & UAT', color: '#10b981' },
              { num: 'Bước 04', title: 'Bàn giao', detail: 'Vận hành & Tối ưu', color: '#7c3aed' },
            ])
          ),
      },
      {
        id: 'gantt',
        cmd: '/gantt',
        label: 'Chèn Sơ đồ Tiến độ Gantt Roadmap',
        desc: 'Lộ trình triển khai theo tuần / tháng',
        run: () =>
          insertHtmlAtCursor(
            buildGanttRoadmapSvgHtml('Lộ trình Thực hiện Dự án (6 Tháng)', [
              { name: 'Khởi động & Phân tích', owner: 'PM', startCol: 0, spanCols: 2, color: '#2563eb' },
              { name: 'Phát triển lõi sản phẩm', owner: 'Tech', startCol: 1, spanCols: 3, color: '#0ea5e9' },
              { name: 'Kiểm thử & Đào tạo', owner: 'QA', startCol: 3, spanCols: 2, color: '#10b981' },
              { name: 'Go-live & Nghiệm thu', owner: 'Ops', startCol: 4, spanCols: 2, color: '#7c3aed' },
            ])
          ),
      },
      {
        id: 'tochuc',
        cmd: '/tochuc',
        label: 'Chèn Sơ đồ Tổ chức (Org Chart)',
        desc: 'Cơ cấu Ban Giám đốc & Các phòng ban',
        run: () =>
          insertHtmlAtCursor(
            buildOrgChartSvgHtml('Sơ đồ Cơ cấu Nhân sự Dự án', 'Giám đốc Điều hành', 'Ban Điều hành Dự án', [
              { role: 'Phòng Kinh doanh', lead: 'Trưởng nhóm Sales', color: '#2563eb' },
              { role: 'Phòng Công nghệ', lead: 'Kiến trúc sư Giải pháp', color: '#0ea5e9' },
              { role: 'Phòng Tài chính', lead: 'Kế toán trưởng', color: '#10b981' },
            ])
          ),
      },
      {
        id: 'anh',
        cmd: '/anh',
        label: 'Chèn Ảnh bìa Banner Editorial',
        desc: 'Banner ảnh doanh nghiệp 16:9 độ phân giải cao',
        run: () =>
          insertHtmlAtCursor(
            buildVisualBannerHtml(
              TEMPLATE_VISUAL_ASSETS.executiveReport,
              'Báo cáo Điều hành & Chiến lược Tăng trưởng Doanh nghiệp'
            )
          ),
      },
      {
        id: 'chuki',
        cmd: '/chuki',
        label: 'Chèn Khối thông tin & Chữ ký Công ty',
        desc: 'Tự lấy tên công ty, MST & người ký từ Hồ sơ',
        run: () => insertHtmlAtCursor(buildCompanySignatureBlockHtml(loadCompanyProfile())),
      },
      {
        id: 'quochieu',
        cmd: '/quochieu',
        label: 'Chèn Quốc hiệu & Tiêu ngữ NĐ 30',
        desc: 'Cộng hòa XHCN Việt Nam chuẩn hành chính',
        run: () => insertVnOfficialHeader(),
      },
      {
        id: 'polish',
        cmd: '/polish',
        label: 'Chuẩn hóa văn bản Việt (1 chạm)',
        desc: 'Sửa dấu câu, viết hoa, VNĐ, đánh lại Điều 1..N',
        run: () => handleAutoPolishVn(),
      },
      {
        id: 'hop',
        cmd: '/hop',
        label: 'Mở Trợ lý Biên bản Họp AI',
        desc: 'Ghi âm / dán nội dung → Word + Bảng việc Excel',
        run: () => setShowMeetingModal(true),
      },
      {
        id: 'callout',
        cmd: '/callout',
        label: 'Chèn Khung Callout nổi bật (Lưu ý / Điểm nhấn)',
        desc: 'Hộp nhấn màu xanh dương với viền trái sang trọng',
        run: () =>
          insertHtmlAtCursor(
            `<div style="margin:12px 0;padding:12px 16px;border-left:4px solid #2563eb;background:#eff6ff;border-radius:8px;color:#1e3a8a;"><div style="font-weight:700;margin-bottom:4px;">💡 Điểm nhấn / Lưu ý quan trọng</div><div>Nhập thông tin trọng tâm, kết luận hoặc hướng dẫn thực hiện tại đây...</div></div><p></p>`
          ),
      },
      {
        id: 'checklist',
        cmd: '/checklist',
        label: 'Chèn Danh sách Checklist công việc',
        desc: 'Danh sách đầu mục kiểm tra với ô tích rõ ràng',
        run: () =>
          insertHtmlAtCursor(
            `<div style="margin:12px 0;padding:12px 16px;border:1px solid #e2e8f0;border-radius:10px;background:#f8fafc;"><div style="font-weight:700;color:#0f172a;margin-bottom:8px;">☑️ Danh mục Công việc Cần hoàn thành</div><p style="margin:4px 0;">☐ Hạng mục 1: Rà soát tài liệu &amp; phê duyệt đề cương</p><p style="margin:4px 0;">☐ Hạng mục 2: Phân công nhân sự &amp; ấn định mốc thời gian</p><p style="margin:4px 0;">☐ Hạng mục 3: Tổng hợp báo cáo &amp; nghiệm thu kết quả</p></div><p></p>`
          ),
      },
      {
        id: 'ky2ben',
        cmd: '/ky2ben',
        label: 'Chèn Khối Chữ ký 2 bên (Bên A – Bên B)',
        desc: 'Bảng 2 cột ký tên đóng dấu chuẩn hợp đồng / biên bản',
        run: () =>
          insertHtmlAtCursor(
            `<table style="width:100%;border-collapse:collapse;border:none;margin:18px 0;"><tr><td style="width:50%;border:none;text-align:center;vertical-align:top;padding:8px;"><div style="font-weight:700;">ĐẠI DIỆN BÊN A</div><div style="font-style:italic;font-size:11pt;color:#64748b;">(Ký, ghi rõ họ tên và đóng dấu)</div><div style="height:68px;"></div><div style="font-weight:700;">.......................................</div></td><td style="width:50%;border:none;text-align:center;vertical-align:top;padding:8px;"><div style="font-weight:700;">ĐẠI DIỆN BÊN B</div><div style="font-style:italic;font-size:11pt;color:#64748b;">(Ký, ghi rõ họ tên và đóng dấu)</div><div style="height:68px;"></div><div style="font-weight:700;">.......................................</div></td></tr></table><p></p>`
          ),
      },
      {
        id: 'baogia',
        cmd: '/baogia',
        label: 'Chèn Bảng Báo giá & Dự toán chuẩn VAT',
        desc: 'Bảng hạng mục, ĐVT, SL, Đơn giá & Thành tiền',
        run: () =>
          insertHtmlAtCursor(
            `<table style="width:100%;border-collapse:collapse;margin:12px 0;font-size:11pt;"><thead><tr style="background:#1e3a8a;color:#ffffff;"><th style="border:1px solid #cbd5e1;padding:8px;text-align:center;width:8%;">STT</th><th style="border:1px solid #cbd5e1;padding:8px;text-align:left;">Hạng mục / Dịch vụ</th><th style="border:1px solid #cbd5e1;padding:8px;text-align:center;width:12%;">ĐVT</th><th style="border:1px solid #cbd5e1;padding:8px;text-align:right;width:10%;">SL</th><th style="border:1px solid #cbd5e1;padding:8px;text-align:right;width:18%;">Đơn giá (VNĐ)</th><th style="border:1px solid #cbd5e1;padding:8px;text-align:right;width:18%;">Thành tiền (VNĐ)</th></tr></thead><tbody><tr><td style="border:1px solid #cbd5e1;padding:7px;text-align:center;">1</td><td style="border:1px solid #cbd5e1;padding:7px;">Gói tư vấn &amp; triển khai giải pháp</td><td style="border:1px solid #cbd5e1;padding:7px;text-align:center;">Gói</td><td style="border:1px solid #cbd5e1;padding:7px;text-align:right;">1</td><td style="border:1px solid #cbd5e1;padding:7px;text-align:right;">25.000.000</td><td style="border:1px solid #cbd5e1;padding:7px;text-align:right;font-weight:700;">25.000.000</td></tr><tr><td style="border:1px solid #cbd5e1;padding:7px;text-align:center;">2</td><td style="border:1px solid #cbd5e1;padding:7px;">Đào tạo vận hành &amp; chuyển giao</td><td style="border:1px solid #cbd5e1;padding:7px;text-align:center;">Buổi</td><td style="border:1px solid #cbd5e1;padding:7px;text-align:right;">2</td><td style="border:1px solid #cbd5e1;padding:7px;text-align:right;">3.500.000</td><td style="border:1px solid #cbd5e1;padding:7px;text-align:right;font-weight:700;">7.000.000</td></tr><tr style="background:#f1f5f9;"><td colspan="5" style="border:1px solid #cbd5e1;padding:8px;text-align:right;font-weight:700;">TỔNG CỘNG (Chưa VAT 8%)</td><td style="border:1px solid #cbd5e1;padding:8px;text-align:right;font-weight:800;color:#1d4ed8;">32.000.000 đ</td></tr></tbody></table><p></p>`
          ),
      },
      {
        id: 'swot',
        cmd: '/swot',
        label: 'Chèn Ma trận Phân tích SWOT 4 màu',
        desc: 'Điểm mạnh · Điểm yếu · Cơ hội · Thách thức trực quan',
        run: () =>
          insertHtmlAtCursor(
            `<table style="width:100%;border-collapse:separate;border-spacing:8px;margin:12px 0;"><tr><td style="width:50%;background:#ecfdf5;border:1.5px solid #10b981;border-radius:10px;padding:12px;vertical-align:top;"><div style="font-weight:800;color:#047857;margin-bottom:6px;">S · ĐIỂM MẠNH (Strengths)</div><div>• Đội ngũ chuyên môn giàu kinh nghiệm.<br/>• Hệ thống vận hành chuẩn hóa, linh hoạt.</div></td><td style="width:50%;background:#fff1f2;border:1.5px solid #f43f5e;border-radius:10px;padding:12px;vertical-align:top;"><div style="font-weight:800;color:#be123c;margin-bottom:6px;">W · ĐIỂM YẾU (Weaknesses)</div><div>• Nguồn lực ngân sách giai đoạn đầu còn giới hạn.<br/>• Cần đồng bộ thêm dữ liệu liên phòng ban.</div></td></tr><tr><td style="width:50%;background:#eff6ff;border:1.5px solid #3b82f6;border-radius:10px;padding:12px;vertical-align:top;"><div style="font-weight:800;color:#1d4ed8;margin-bottom:6px;">O · CƠ HỘI (Opportunities)</div><div>• Xu hướng chuyển đổi số mạnh mẽ toàn ngành.<br/>• Chính sách hỗ trợ và nhu cầu thị trường tăng cao.</div></td><td style="width:50%;background:#fffbeb;border:1.5px solid #f59e0b;border-radius:10px;padding:12px;vertical-align:top;"><div style="font-weight:800;color:#b45309;margin-bottom:6px;">T · THÁCH THỨC (Threats)</div><div>• Cạnh tranh gay gắt về tốc độ đổi mới.<br/>• Yêu cầu ngày càng cao về bảo mật &amp; tuân thủ.</div></td></tr></table><p></p>`
          ),
      },
      {
        id: 'nd30',
        cmd: '/nd30',
        label: 'Mở Kiểm định & Chuẩn hóa NĐ30/2020/NĐ-CP',
        desc: 'Chấm điểm 0–100 thể thức hành chính & chuẩn hóa 1 chạm',
        run: () => setShowNd30CheckerModal(true),
      },
      {
        id: 'ngay',
        cmd: '/ngay',
        label: 'Chèn Ngày tháng hôm nay (VN)',
        desc: 'Định dạng chuẩn ngày DD tháng MM năm YYYY',
        run: () => {
          const d = new Date();
          insertHtmlAtCursor(
            `<span>ngày ${String(d.getDate()).padStart(2, '0')} tháng ${String(d.getMonth() + 1).padStart(2, '0')} năm ${d.getFullYear()}</span>`
          );
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [payload, lang]
  );

  const filteredSlashItems = useMemo(() => {
    const q = slashMenu.query.trim().toLowerCase();
    if (!q) return slashCommandItems;
    return slashCommandItems.filter(
      (it) =>
        it.id.includes(q) ||
        it.cmd.includes(q) ||
        it.label.toLowerCase().includes(q) ||
        it.desc.toLowerCase().includes(q)
    );
  }, [slashCommandItems, slashMenu.query]);

  const detectSlashCommandAtCaret = () => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !sel.isCollapsed || sel.anchorNode?.nodeType !== Node.TEXT_NODE) {
      if (slashMenu.open) setSlashMenu((s) => ({ ...s, open: false }));
      return;
    }
    const textNode = sel.anchorNode as Text;
    if (!editorRef.current?.contains(textNode)) return;
    const before = textNode.data.slice(0, sel.anchorOffset);
    const match = before.match(/(?:^|[\s\u00A0])\/([a-zA-Z0-9]*)$/);
    if (!match) {
      if (slashMenu.open) setSlashMenu((s) => ({ ...s, open: false }));
      return;
    }
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    const top = Math.min(window.innerHeight - 310, Math.max(90, (rect.bottom || 180) + 8));
    const left = Math.min(window.innerWidth - 310, Math.max(16, rect.left || 80));
    setSlashMenu({
      open: true,
      query: match[1] || '',
      top,
      left,
      activeIndex: 0,
    });
  };

  const executeSlashCommand = (item: (typeof slashCommandItems)[number]) => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && sel.anchorNode?.nodeType === Node.TEXT_NODE) {
      const textNode = sel.anchorNode as Text;
      const before = textNode.data.slice(0, sel.anchorOffset);
      const match = before.match(/(\/[a-zA-Z0-9]*)$/);
      if (match) {
        const start = sel.anchorOffset - match[1].length;
        textNode.deleteData(start, match[1].length);
        const range = document.createRange();
        range.setStart(textNode, start);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
        savedSelectionRef.current = range.cloneRange();
      }
    }
    setSlashMenu((s) => ({ ...s, open: false, query: '', activeIndex: 0 }));
    item.run();
  };

  // Native Word Table Tab navigation + Ctrl+Enter Page Break + Slash Command Palette + Live AutoCorrect & Smart Text Expander on Space
  const handleCanvasKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (slashMenu.open && filteredSlashItems.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashMenu((s) => ({ ...s, activeIndex: (s.activeIndex + 1) % filteredSlashItems.length }));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashMenu((s) => ({
          ...s,
          activeIndex: (s.activeIndex - 1 + filteredSlashItems.length) % filteredSlashItems.length,
        }));
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        const chosen = filteredSlashItems[slashMenu.activeIndex] || filteredSlashItems[0];
        if (chosen) executeSlashCommand(chosen);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setSlashMenu((s) => ({ ...s, open: false }));
        return;
      }
    }
    // Standard Microsoft Word shortcut: Ctrl+Enter / Cmd+Enter -> Insert Page Break
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      insertStandardPageBreak('page');
      return;
    }
    if (e.key === ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && sel.isCollapsed && sel.anchorNode?.nodeType === Node.TEXT_NODE) {
        const textNode = sel.anchorNode as Text;
        const offset = sel.anchorOffset;
        const before = textNode.data.slice(0, offset);
        // 1. Check User Text Expander Snippets (/quochieu, /chuky, /stk...)
        const lowerBefore = before.toLowerCase();
        const matchedSnippet = textSnippets.find((sn) => {
          if (!sn.enabled || !lowerBefore.endsWith(sn.trigger.toLowerCase())) return false;
          const prevChar = before.slice(0, before.length - sn.trigger.length).slice(-1);
          return !prevChar || /\s|[\u00A0(]/.test(prevChar);
        });
        if (matchedSnippet) {
          e.preventDefault();
          const startPos = offset - matchedSnippet.trigger.length;
          textNode.deleteData(startPos, matchedSnippet.trigger.length);
          const range = document.createRange();
          range.setStart(textNode, startPos);
          range.collapse(true);
          sel.removeAllRanges();
          sel.addRange(range);
          document.execCommand('insertHTML', false, sanitizeDocumentHtml(matchedSnippet.html));
          syncFromDom();
          notify(`Đã bung gõ tắt "${matchedSnippet.trigger}" (${matchedSnippet.title})`);
          return;
        }
        // 2. Built-in AutoCorrect rules
        const activeRules = (payload.autoCorrectRules ?? DEFAULT_VN_AUTOCORRECT_RULES).filter((r) => r.enabled);
        const matched = activeRules.find((r) => {
          if (!before.endsWith(r.trigger)) return false;
          const prevChar = before.slice(0, before.length - r.trigger.length).slice(-1);
          return !prevChar || /\s|[\u00A0(]/.test(prevChar);
        });
        if (matched) {
          e.preventDefault();
          const now = new Date();
          const todayVn = `ngày ${String(now.getDate()).padStart(2, '0')} tháng ${String(now.getMonth() + 1).padStart(2, '0')} năm ${now.getFullYear()}`;
          const expanded = matched.replacement.replace(/\{\{TODAY_VN\}\}/g, todayVn);
          const startPos = offset - matched.trigger.length;
          textNode.replaceData(startPos, matched.trigger.length, `${expanded} `);
          const newRange = document.createRange();
          newRange.setStart(textNode, startPos + expanded.length + 1);
          newRange.collapse(true);
          sel.removeAllRanges();
          sel.addRange(newRange);
          syncFromDom();
          return;
        }
      }
    }

    if (e.key === 'Tab') {
      const sel = window.getSelection();
      const anchorEl =
        sel?.anchorNode?.nodeType === Node.ELEMENT_NODE
          ? (sel.anchorNode as HTMLElement)
          : sel?.anchorNode?.parentElement;
      const cell = (anchorEl?.closest('td, th') as HTMLTableCellElement | null) || selectedTableCellRef.current;
      const table = cell?.closest('table');
      if (cell && table && editorRef.current?.contains(table)) {
        e.preventDefault();
        const allCells = Array.from(table.querySelectorAll('th, td')) as HTMLTableCellElement[];
        const idx = allCells.indexOf(cell);
        let nextCell: HTMLTableCellElement | null = null;
        if (e.shiftKey) {
          nextCell = idx > 0 ? allCells[idx - 1] : allCells[0];
        } else if (idx < allCells.length - 1) {
          nextCell = allCells[idx + 1];
        } else {
          // Last cell: automatically append a new editable row just like Microsoft Word!
          const curRow = cell.closest('tr');
          if (curRow) {
            const newRow = document.createElement('tr');
            const cols = curRow.children.length || 3;
            for (let i = 0; i < cols; i++) {
              const td = document.createElement('td');
              td.innerHTML = '&nbsp;';
              newRow.appendChild(td);
            }
            curRow.parentElement?.appendChild(newRow);
            nextCell = newRow.querySelector('td');
            syncFromDom();
          }
        }
        if (nextCell) {
          highlightActiveTableCell(nextCell);
          const range = document.createRange();
          range.selectNodeContents(nextCell);
          range.collapse(false);
          sel?.removeAllRanges();
          sel?.addRange(range);
        }
      } else {
        // Outside tables: honor interactive Ruler Tab Stops (or standard 1.27cm tab indent)
        e.preventDefault();
        if (e.shiftKey) {
          exec('outdent');
          return;
        }
        const zoom = Math.max(0.25, (payload.zoom || 100) / 100);
        const paperRect = pagePaperRef.current?.getBoundingClientRect();
        let caretCm = marginsCm.left;
        if (sel && sel.rangeCount > 0 && paperRect) {
          const r = sel.getRangeAt(0).cloneRange();
          const rect = r.getBoundingClientRect();
          if (rect.left > 0) {
            caretCm = Math.max(0, (rect.left - paperRect.left) / zoom / CM_TO_PX);
          }
        }
        const stops = [...(payload.tabStops || [])].sort((a, b) => a.cm - b.cm);
        const nextStop = stops.find((ts) => ts.cm > caretCm + 0.18);
        if (nextStop) {
          const gapPx = Math.max(22, Math.round((nextStop.cm - caretCm) * CM_TO_PX));
          const leaderCls =
            nextStop.leader === 'dots'
              ? 'word-tab-leader-dots'
              : nextStop.leader === 'dashes'
              ? 'word-tab-leader-dashes'
              : nextStop.leader === 'underline'
              ? 'word-tab-leader-underline'
              : '';
          const barCls = nextStop.align === 'bar' ? 'word-tab-bar' : '';
          insertHtmlAtCursor(
            `<span class="word-tab-stop ${leaderCls} ${barCls}" contenteditable="false" data-tab-cm="${nextStop.cm}" data-tab-align="${nextStop.align}" data-tab-leader="${nextStop.leader}" style="width:${gapPx}px;">&nbsp;</span>&#8203;`
          );
        } else {
          insertHtmlAtCursor(`<span class="word-tab-stop" contenteditable="false" style="width:48px;">&nbsp;</span>&#8203;`);
        }
      }
    }
  };

  // Word 365 Feature Helpers: 1-Click Themes, Paragraph Dialog, Reorder Headings, Inspector, Page Numbering
  const applyDocumentTheme = (themeId: WordDocumentTheme) => {
    const presets: Record<WordDocumentTheme, Partial<WordPayload>> = {
      default: {
        documentTheme: 'default',
        fontFamily: 'Plus Jakarta Sans',
        lineSpacing: 1.6,
        firstLineIndentCm: 0,
        pageColor: 'white',
      },
      nd30_official: {
        documentTheme: 'nd30_official',
        fontFamily: 'Times New Roman',
        margins: 'vn_official',
        customMargins: { top: 2.0, bottom: 2.0, left: 3.0, right: 1.5 },
        lineSpacing: 1.35,
        firstLineIndentCm: 1.27,
        pageColor: 'white',
      },
      corporate_blue: {
        documentTheme: 'corporate_blue',
        fontFamily: 'Plus Jakarta Sans',
        margins: 'normal',
        customMargins: { top: 2.54, bottom: 2.54, left: 2.54, right: 2.54 },
        lineSpacing: 1.5,
        firstLineIndentCm: 0,
        pageColor: 'white',
      },
      academic_thesis: {
        documentTheme: 'academic_thesis',
        fontFamily: 'Merriweather',
        margins: 'vn_official',
        customMargins: { top: 2.5, bottom: 2.5, left: 3.5, right: 2.0 },
        lineSpacing: 1.5,
        firstLineIndentCm: 1.27,
        pageColor: 'ivory',
      },
      modern_minimal: {
        documentTheme: 'modern_minimal',
        fontFamily: 'Inter',
        margins: 'narrow',
        customMargins: { top: 1.8, bottom: 1.8, left: 2.0, right: 2.0 },
        lineSpacing: 1.65,
        firstLineIndentCm: 0,
        pageColor: 'white',
      },
      editorial_press: {
        documentTheme: 'editorial_press',
        fontFamily: 'Playfair Display',
        margins: 'normal',
        customMargins: { top: 2.4, bottom: 2.4, left: 2.5, right: 2.5 },
        lineSpacing: 1.6,
        firstLineIndentCm: 0.8,
        pageColor: 'ivory',
      },
    };
    onChange({ ...payload, ...presets[themeId] });
    notify(`Đã áp dụng Bộ chủ đề "${themeId}" cho toàn bộ tài liệu!`);
  };

  // Original Word Parity Helpers: Bookmarks, Merge Highlight, Proofing Replace
  const handleAddBookmark = (rawName: string) => {
    const cleanName = rawName.replace(/\s+/g, '_').replace(/["<>]/g, '');
    if (!cleanName) return;
    const snippet = window.getSelection()?.toString().trim().slice(0, 50) || '';
    const bm = { id: `bm_${Date.now()}`, name: cleanName, snippet, createdAt: Date.now() };
    insertHtmlAtCursor(
      `<span class="word-bookmark" data-bookmark="${cleanName}" title="Bookmark: ${cleanName}">⚑ ${cleanName}</span> `,
      { bookmarks: [bm, ...(payload.bookmarks || [])] }
    );
    notify(`Đã gắn Bookmark #${cleanName} tại vị trí con trỏ!`);
  };

  const jumpToBookmark = (name: string) => {
    const el = editorRef.current?.querySelector(`[data-bookmark="${name}"]`) as HTMLElement | null;
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.style.outline = '2px solid #2563eb';
      setTimeout(() => {
        el.style.outline = '';
      }, 1500);
    } else {
      notify(`Không tìm thấy vị trí Bookmark #${name} trong văn bản.`);
    }
  };

  const deleteBookmark = (id: string, name: string) => {
    const el = editorRef.current?.querySelector(`[data-bookmark="${name}"]`);
    if (el) {
      el.remove();
      syncFromDom({ bookmarks: (payload.bookmarks || []).filter((b) => b.id !== id) });
    } else {
      onChange({ ...payload, bookmarks: (payload.bookmarks || []).filter((b) => b.id !== id) });
    }
  };

  const toggleHighlightMergeFields = () => {
    if (!editorRef.current) return;
    const next = !payload.highlightMergeFields;
    if (next) {
      const updated = editorRef.current.innerHTML.replace(
        /(?<!word-merge-hl">)(\{\{[A-Za-z0-9_\u00C0-\u1EF9]+\}\})/g,
        '<span class="word-merge-hl">$1</span>'
      );
      editorRef.current.innerHTML = sanitizeDocumentHtml(updated);
    } else {
      editorRef.current.querySelectorAll('span.word-merge-hl').forEach((sp) => {
        const txt = document.createTextNode(sp.textContent || '');
        sp.replaceWith(txt);
      });
    }
    syncFromDom({ highlightMergeFields: next });
    notify(next ? 'Đã tô sáng tất cả Trường trộn {{...}}!' : 'Đã tắt tô sáng Trường trộn.');
  };

  const replaceTextInDoc = (from: string, to: string) => {
    if (!editorRef.current || !from) return;
    const cur = editorRef.current.innerHTML;
    if (cur.includes(from)) {
      editorRef.current.innerHTML = sanitizeDocumentHtml(cur.replace(from, to));
      syncFromDom();
      notify(`Đã thay "${from}" → "${to}"!`);
    } else {
      notify(`Không tìm thấy cụm "${from}" để thay tự động.`);
    }
  };

  const applyParagraphFormatting = (patch: Partial<WordPayload>) => {
    if (editorRef.current) {
      const beforePt = patch.paragraphSpaceBeforePt ?? payload.paragraphSpaceBeforePt ?? 0;
      const afterPt = patch.paragraphSpaceAfterPt ?? payload.paragraphSpaceAfterPt ?? 6;
      editorRef.current.querySelectorAll('p').forEach((p) => {
        (p as HTMLElement).style.marginTop = `${beforePt}pt`;
        (p as HTMLElement).style.marginBottom = `${afterPt}pt`;
      });
      syncFromDom(patch);
    } else {
      onChange({ ...payload, ...patch });
    }
    notify('Đã áp dụng định dạng Đoạn văn & Giãn dòng!');
  };

  const moveHeadingSection = (headingIdx: number, direction: 'up' | 'down') => {
    const editor = editorRef.current;
    if (!editor) return;
    const allHeadings = Array.from(editor.querySelectorAll('h1, h2, h3')) as HTMLElement[];
    const h = allHeadings[headingIdx];
    if (!h) return;
    const getLevel = (el: Element) => Number(el.tagName.replace('H', '')) || 3;
    const collectGroup = (headEl: HTMLElement) => {
      const lvl = getLevel(headEl);
      const group: ChildNode[] = [headEl];
      let cur = headEl.nextSibling;
      while (cur) {
        if (cur.nodeType === Node.ELEMENT_NODE && /^H[1-3]$/.test((cur as HTMLElement).tagName)) {
          if (getLevel(cur as Element) <= lvl) break;
        }
        group.push(cur);
        cur = cur.nextSibling;
      }
      return group;
    };
    const groupA = collectGroup(h);
    if (direction === 'up' && headingIdx > 0) {
      const prevH = allHeadings[headingIdx - 1];
      if (!prevH || !prevH.parentNode) return;
      groupA.forEach((n) => prevH.parentNode!.insertBefore(n, prevH));
      syncFromDom();
      notify('Đã di chuyển đề mục lên trên!');
    } else if (direction === 'down' && headingIdx < allHeadings.length - 1) {
      const nextH = allHeadings[headingIdx + 1];
      if (!nextH) return;
      const groupB = collectGroup(nextH);
      const afterB = groupB[groupB.length - 1]?.nextSibling || null;
      groupA.forEach((n) => editor.insertBefore(n, afterB));
      syncFromDom();
      notify('Đã di chuyển đề mục xuống dưới!');
    }
  };

  const jumpToTextMatch = (snippet: string) => {
    const editor = editorRef.current;
    if (!editor || !snippet.trim()) return;
    const q = snippet.trim().toLowerCase();
    const els = Array.from(editor.querySelectorAll('p, h1, h2, h3, li, td')) as HTMLElement[];
    const match = els.find((el) => (el.textContent || '').toLowerCase().includes(q));
    if (match) {
      match.scrollIntoView({ behavior: 'smooth', block: 'center' });
      match.style.backgroundColor = '#fef08a';
      setTimeout(() => {
        match.style.backgroundColor = '';
      }, 1500);
    }
  };

  const cleanupDocumentWhitespace = () => {
    if (!editorRef.current) return;
    const cleaned = editorRef.current.innerHTML
      .replace(/(&nbsp;|\s){2,}/g, ' ')
      .replace(/<p>(\s|&nbsp;|<br\s*\/?>)*<\/p>/gi, '');
    editorRef.current.innerHTML = sanitizeDocumentHtml(cleaned);
    syncFromDom();
    notify('Đã dọn sạch khoảng trắng thừa và đoạn trống!');
  };

  const fixAllMissingImageAlts = () => {
    if (!editorRef.current) return;
    let fixed = 0;
    editorRef.current.querySelectorAll('img').forEach((img, idx) => {
      if (!img.getAttribute('alt')?.trim()) {
        img.setAttribute('alt', `Hình minh họa ${idx + 1} - ${title}`);
        fixed++;
      }
    });
    syncFromDom();
    notify(fixed > 0 ? `Đã tự động điền Alt Text cho ${fixed} hình ảnh!` : 'Tất cả hình ảnh đã có Alt Text.');
  };

  const formatPageNumberDisplay = (pageNum: number, totalPages: number) => {
    const start = Math.max(1, payload.pageNumberStartAt || 1);
    const num = start + pageNum - 1;
    const total = start + totalPages - 1;
    const fmt = payload.pageNumberFormat || 'page_of_total';
    const toRom = (n: number, upper: boolean) => {
      const map: [number, string][] = [[100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
      let x = n;
      let out = '';
      for (const [v, s] of map) {
        while (x >= v) {
          out += s;
          x -= v;
        }
      }
      return upper ? out || String(n) : (out || String(n)).toLowerCase();
    };
    if (fmt === 'roman_lower') return toRom(num, false);
    if (fmt === 'roman_upper') return toRom(num, true);
    if (fmt === 'arabic') return String(num);
    return lang === 'vi' ? `Trang ${num} / ${total}` : `Page ${num} of ${total}`;
  };

  const mutateActiveTable = (
    action:
      | 'addRowAbove'
      | 'addRowBelow'
      | 'delRow'
      | 'addColLeft'
      | 'addColRight'
      | 'delCol'
      | 'clearCell'
      | 'delCellShiftLeft'
      | 'delCellShiftUp'
      | 'widenCol'
      | 'narrowCol'
      | 'setColWidthPct'
      | 'distributeCols'
      | 'autoFitTable'
      | 'setTableWidthPct'
      | 'alignTableLeft'
      | 'alignTableCenter'
      | 'alignTableRight'
      | 'incRowHeight'
      | 'decRowHeight'
      | 'setRowHeightPx'
      | 'mergeRight'
      | 'mergeDown'
      | 'splitCell'
      | 'sortAsc'
      | 'sortDesc'
      | 'formulaSum'
      | 'formulaAvg'
      | 'formulaCount'
      | 'tableToText'
      | 'delTable',
    extra?: string
  ) => {
    let cell = selectedTableCellRef.current;
    if (!cell || !editorRef.current?.contains(cell)) {
      const sel = window.getSelection();
      const node = sel?.anchorNode;
      const el = node?.nodeType === Node.ELEMENT_NODE ? (node as HTMLElement) : node?.parentElement;
      cell = (el?.closest('td, th') as HTMLTableCellElement | null) || null;
    }
    const table = cell?.closest('table') as HTMLTableElement | null;
    if (!cell || !table || !editorRef.current?.contains(table)) {
      notify(lang === 'vi' ? 'Hãy bấm vào một ô bất kỳ trong bảng trước!' : 'Click any table cell first!');
      return;
    }

    if (action === 'delTable') {
      const wrapper = table.closest('.word-excel-link');
      (wrapper || table).remove();
      highlightActiveTableCell(null);
      syncFromDom();
      notify(lang === 'vi' ? 'Đã xóa bảng!' : 'Deleted table!');
      return;
    }

    if (action === 'tableToText') {
      const lines = Array.from(table.querySelectorAll('tr')).map((r) =>
        Array.from(r.children)
          .map((c) => (c.textContent || '').trim())
          .join(' — ')
      );
      const p = document.createElement('p');
      p.innerHTML = lines.map((l) => l.replace(/</g, '&lt;')).join('<br/>');
      table.replaceWith(p);
      highlightActiveTableCell(null);
      syncFromDom();
      notify(lang === 'vi' ? 'Đã chuyển đổi bảng thành văn bản!' : 'Converted table to text!');
      return;
    }

    const row = cell.closest('tr') as HTMLTableRowElement | null;
    if (!row) return;
    const colIndex = getLogicalColIndex(cell);
    const colCount = getTableLogicalColCount(table);

    if (action === 'clearCell') {
      cell.innerHTML = '&nbsp;';
      highlightActiveTableCell(cell);
      syncFromDom();
      notify(lang === 'vi' ? 'Đã xóa nội dung ô!' : 'Cleared cell!');
      return;
    }

    if (action === 'delCellShiftLeft') {
      const sibling =
        (cell.nextElementSibling as HTMLTableCellElement | null) ||
        (cell.previousElementSibling as HTMLTableCellElement | null);
      if (row.children.length <= 1) {
        const allRows = Array.from(table.querySelectorAll('tr'));
        if (allRows.length <= 1) {
          const wrapper = table.closest('.word-excel-link');
          (wrapper || table).remove();
          highlightActiveTableCell(null);
        } else {
          const rIdx = allRows.indexOf(row);
          const nextRow = allRows[rIdx + 1] || allRows[rIdx - 1];
          row.remove();
          highlightActiveTableCell((nextRow?.children[0] as HTMLTableCellElement | null) || null);
        }
      } else {
        cell.remove();
        highlightActiveTableCell(sibling);
      }
      syncFromDom();
      notify(lang === 'vi' ? 'Đã xóa ô (dịch các ô bên phải sang trái)!' : 'Deleted cell (shifted left)!');
      return;
    }

    if (action === 'delCellShiftUp') {
      const allRows = Array.from(table.querySelectorAll('tr')) as HTMLTableRowElement[];
      const curRowIdx = allRows.indexOf(row);
      for (let i = curRowIdx; i < allRows.length - 1; i++) {
        const curHit = getCellAtLogicalCol(allRows[i], colIndex);
        const nextHit = getCellAtLogicalCol(allRows[i + 1], colIndex);
        if (curHit && nextHit) {
          curHit.cell.innerHTML = nextHit.cell.innerHTML;
        }
      }
      const lastRow = allRows[allRows.length - 1];
      const lastHit = getCellAtLogicalCol(lastRow, colIndex);
      if (lastHit) {
        lastHit.cell.innerHTML = '&nbsp;';
      }
      // If the bottom row is now completely empty and there are multiple rows, remove it cleanly
      if (
        allRows.length > 1 &&
        Array.from(lastRow.children).every((c) => !(c.textContent || '').replace(/\u00A0/g, '').trim())
      ) {
        if (lastRow === row) {
          const prevCell = getCellAtLogicalCol(allRows[allRows.length - 2], colIndex)?.cell || null;
          lastRow.remove();
          highlightActiveTableCell(prevCell);
        } else {
          lastRow.remove();
          highlightActiveTableCell(cell);
        }
      } else {
        highlightActiveTableCell(cell);
      }
      syncFromDom();
      notify(lang === 'vi' ? 'Đã xóa ô (dịch dữ liệu bên dưới lên)!' : 'Deleted cell (shifted up)!');
      return;
    }

    if (action === 'widenCol' || action === 'narrowCol') {
      const cols = ensureTableColGroup(table);
      const curPct = parseFloat(cols[colIndex]?.style.width || '') || 100 / Math.max(1, cols.length);
      const delta = action === 'widenCol' ? 5 : -5;
      setTableColumnWidthPct(table, colIndex, curPct + delta);
      syncFromDom();
      refreshActiveTableMetrics(cell);
      return;
    }

    if (action === 'setColWidthPct') {
      const targetPct = parseFloat(extra || '');
      if (Number.isFinite(targetPct) && targetPct > 0) {
        setTableColumnWidthPct(table, colIndex, targetPct);
        syncFromDom();
        refreshActiveTableMetrics(cell);
      }
      return;
    }

    if (action === 'distributeCols') {
      const cols = ensureTableColGroup(table);
      const equalPct = Number((100 / Math.max(1, cols.length)).toFixed(2));
      cols.forEach((c) => {
        c.style.width = `${equalPct}%`;
      });
      table.style.tableLayout = 'fixed';
      syncFromDom();
      refreshActiveTableMetrics(cell);
      notify(lang === 'vi' ? `Đã chia đều ${cols.length} cột (${equalPct}%/cột)!` : 'Distributed columns evenly!');
      return;
    }

    if (action === 'autoFitTable') {
      const cg = table.querySelector(':scope > colgroup');
      if (cg) cg.remove();
      table.querySelectorAll('th, td').forEach((el) => {
        (el as HTMLElement).style.width = '';
      });
      table.style.tableLayout = 'auto';
      table.style.width = '100%';
      syncFromDom();
      refreshActiveTableMetrics(cell);
      notify(lang === 'vi' ? 'Đã bật tự co giãn cột theo nội dung (AutoFit)!' : 'Applied AutoFit to table!');
      return;
    }

    if (action === 'setTableWidthPct') {
      const pct = Math.max(25, Math.min(100, parseInt(extra || '100', 10) || 100));
      ensureTableColGroup(table);
      table.style.width = `${pct}%`;
      syncFromDom();
      refreshActiveTableMetrics(cell);
      notify(lang === 'vi' ? `Đã đặt chiều rộng bảng: ${pct}%` : `Set table width to ${pct}%`);
      return;
    }

    if (action === 'alignTableLeft' || action === 'alignTableCenter' || action === 'alignTableRight') {
      if (action === 'alignTableLeft') {
        table.style.marginLeft = '0';
        table.style.marginRight = 'auto';
      } else if (action === 'alignTableCenter') {
        table.style.marginLeft = 'auto';
        table.style.marginRight = 'auto';
      } else {
        table.style.marginLeft = 'auto';
        table.style.marginRight = '0';
      }
      syncFromDom();
      refreshActiveTableMetrics(cell);
      return;
    }

    if (action === 'incRowHeight' || action === 'decRowHeight' || action === 'setRowHeightPx') {
      const zoom = Math.max(0.25, (payload.zoom || 100) / 100);
      const curH = Math.round(row.getBoundingClientRect().height / zoom);
      const nextH =
        action === 'setRowHeightPx'
          ? Math.max(12, Math.min(500, parseInt(extra || String(curH), 10) || curH))
          : Math.max(12, Math.min(500, curH + (action === 'incRowHeight' ? 4 : -4)));
      applyRowHeightPx(row, nextH);
      syncFromDom();
      refreshActiveTableMetrics(cell);
      return;
    }

    if (action === 'addRowAbove' || action === 'addRowBelow') {
      const newRow = document.createElement('tr');
      for (let i = 0; i < colCount; i++) {
        const td = document.createElement('td');
        td.innerHTML = '&nbsp;';
        newRow.appendChild(td);
      }
      if (action === 'addRowAbove') row.parentElement?.insertBefore(newRow, row);
      else row.parentElement?.insertBefore(newRow, row.nextSibling);
    } else if (action === 'delRow') {
      const allRows = Array.from(table.querySelectorAll('tr'));
      if (allRows.length <= 1) {
        const wrapper = table.closest('.word-excel-link');
        (wrapper || table).remove();
        highlightActiveTableCell(null);
      } else {
        const rIdx = allRows.indexOf(row);
        const fallbackRow = (allRows[rIdx + 1] || allRows[rIdx - 1]) as HTMLTableRowElement | undefined;
        row.remove();
        const nextCell = fallbackRow
          ? getCellAtLogicalCol(fallbackRow, colIndex)?.cell || (fallbackRow.children[0] as HTMLTableCellElement | null)
          : null;
        highlightActiveTableCell(nextCell);
      }
    } else if (action === 'addColLeft' || action === 'addColRight') {
      const insertAtCol = action === 'addColLeft' ? colIndex : colIndex + (cell.colSpan || 1);
      const existingCg = table.querySelector(':scope > colgroup');
      if (existingCg) {
        const existingCols = Array.from(existingCg.querySelectorAll('col')) as HTMLTableColElement[];
        const pcts = existingCols.map((c) => parseFloat(c.style.width) || 100 / Math.max(1, existingCols.length));
        const newColPct = Number((100 / (pcts.length + 1)).toFixed(2));
        pcts.splice(Math.min(insertAtCol, pcts.length), 0, newColPct);
        const norm = normalizeColPercents(pcts);
        existingCg.innerHTML = '';
        norm.forEach((p) => {
          const colEl = document.createElement('col');
          colEl.style.width = `${p}%`;
          existingCg.appendChild(colEl);
        });
      }
      Array.from(table.querySelectorAll('tr')).forEach((r, idx) => {
        const tr = r as HTMLTableRowElement;
        const isHead = idx === 0 && Boolean(tr.querySelector('th'));
        const el = document.createElement(isHead ? 'th' : 'td');
        el.innerHTML = isHead ? `Cột ${colCount + 1}` : '&nbsp;';
        const hit = getCellAtLogicalCol(tr, insertAtCol);
        if (hit && hit.startCol < insertAtCol && (hit.cell.colSpan || 1) > 1) {
          hit.cell.colSpan = (hit.cell.colSpan || 1) + 1;
        } else {
          tr.insertBefore(el, hit?.cell || null);
        }
      });
    } else if (action === 'delCol') {
      const rows = Array.from(table.querySelectorAll('tr')) as HTMLTableRowElement[];
      if (colCount <= 1) {
        const wrapper = table.closest('.word-excel-link');
        (wrapper || table).remove();
        highlightActiveTableCell(null);
      } else {
        // Keep colgroup synced & re-normalized to 100%
        const existingCg = table.querySelector(':scope > colgroup');
        if (existingCg) {
          const existingCols = Array.from(existingCg.querySelectorAll('col')) as HTMLTableColElement[];
          if (existingCols[colIndex]) existingCols[colIndex].remove();
          const remaining = Array.from(existingCg.querySelectorAll('col')) as HTMLTableColElement[];
          const norm = normalizeColPercents(
            remaining.map((c) => parseFloat(c.style.width) || 100 / Math.max(1, remaining.length))
          );
          remaining.forEach((c, i) => {
            c.style.width = `${norm[i]}%`;
          });
        }
        rows.forEach((r) => {
          const hit = getCellAtLogicalCol(r, colIndex);
          if (!hit) return;
          if ((hit.cell.colSpan || 1) > 1) {
            hit.cell.colSpan = hit.cell.colSpan - 1;
          } else {
            hit.cell.remove();
          }
          if (r.children.length === 0) r.remove();
        });
        if (table.querySelectorAll('tr').length === 0) {
          const wrapper = table.closest('.word-excel-link');
          (wrapper || table).remove();
          highlightActiveTableCell(null);
        } else {
          const safeRow = table.contains(row) ? row : (table.querySelector('tr') as HTMLTableRowElement | null);
          const nextCell = safeRow
            ? getCellAtLogicalCol(safeRow, Math.max(0, Math.min(colIndex, getTableLogicalColCount(table) - 1)))?.cell ||
              (safeRow.children[0] as HTMLTableCellElement | null)
            : null;
          highlightActiveTableCell(nextCell);
        }
      }
      notify(lang === 'vi' ? 'Đã xóa cột!' : 'Deleted column!');
    } else if (action === 'mergeRight') {
      const next = cell.nextElementSibling as HTMLTableCellElement | null;
      if (!next) {
        notify('Không có ô bên phải để gộp!');
        return;
      }
      const combined = `${cell.innerHTML.replace(/&nbsp;/g, '').trim()} ${next.innerHTML.replace(/&nbsp;/g, '').trim()}`.trim();
      cell.colSpan = (cell.colSpan || 1) + (next.colSpan || 1);
      cell.innerHTML = combined || '&nbsp;';
      next.remove();
    } else if (action === 'mergeDown') {
      const nextRow = row.nextElementSibling as HTMLTableRowElement | null;
      const below = nextRow ? getCellAtLogicalCol(nextRow, colIndex)?.cell : undefined;
      if (!below) {
        notify('Không có ô bên dưới để gộp!');
        return;
      }
      const combined = `${cell.innerHTML.replace(/&nbsp;/g, '').trim()}<br/>${below.innerHTML.replace(/&nbsp;/g, '').trim()}`;
      cell.rowSpan = (cell.rowSpan || 1) + (below.rowSpan || 1);
      cell.innerHTML = combined;
      below.remove();
    } else if (action === 'splitCell') {
      if ((cell.colSpan || 1) > 1) {
        const span = cell.colSpan;
        cell.colSpan = 1;
        for (let i = 1; i < span; i++) {
          const td = document.createElement(cell.tagName.toLowerCase());
          td.innerHTML = '&nbsp;';
          row.insertBefore(td, cell.nextSibling);
        }
      } else if ((cell.rowSpan || 1) > 1) {
        cell.rowSpan = 1;
        const nextRow = row.nextElementSibling as HTMLTableRowElement | null;
        if (nextRow) {
          const td = document.createElement('td');
          td.innerHTML = '&nbsp;';
          const hit = getCellAtLogicalCol(nextRow, colIndex);
          nextRow.insertBefore(td, hit?.cell || null);
        }
      } else {
        const td = document.createElement(cell.tagName.toLowerCase());
        td.innerHTML = '&nbsp;';
        row.insertBefore(td, cell.nextSibling);
      }
    } else if (action === 'sortAsc' || action === 'sortDesc') {
      const tbody = table.querySelector('tbody') || table;
      const allTrs = Array.from(tbody.querySelectorAll('tr')) as HTMLTableRowElement[];
      const hasInlineHeader = !table.querySelector('thead') && allTrs[0]?.querySelector('th');
      const sortable = hasInlineHeader ? allTrs.slice(1) : allTrs;
      sortable.sort((a, b) => {
        const av = (getCellAtLogicalCol(a, colIndex)?.cell.textContent || '').trim();
        const bv = (getCellAtLogicalCol(b, colIndex)?.cell.textContent || '').trim();
        const an = Number(av.replace(/[^\d.-]/g, ''));
        const bn = Number(bv.replace(/[^\d.-]/g, ''));
        if (av && bv && !Number.isNaN(an) && !Number.isNaN(bn)) {
          return action === 'sortAsc' ? an - bn : bn - an;
        }
        return action === 'sortAsc' ? av.localeCompare(bv, 'vi') : bv.localeCompare(av, 'vi');
      });
      sortable.forEach((tr) => tbody.appendChild(tr));
      notify(action === 'sortAsc' ? 'Đã sắp xếp cột bảng A → Z!' : 'Đã sắp xếp cột bảng Z → A!');
    } else if (action === 'formulaSum' || action === 'formulaAvg' || action === 'formulaCount') {
      const allRows = Array.from(table.querySelectorAll('tr')) as HTMLTableRowElement[];
      const curRowIdx = allRows.indexOf(row);
      const nums: number[] = [];
      for (let i = 0; i < curRowIdx; i++) {
        const txt = (getCellAtLogicalCol(allRows[i], colIndex)?.cell.textContent || '').trim();
        const cleaned = txt.replace(/[.,\s₫đ$%]/g, '').replace(/[^\d-]/g, '');
        const rawNumStr = txt.replace(/[^\d.,-]/g, '');
        const parsed =
          rawNumStr.includes('.') && rawNumStr.split('.').slice(1).every((p) => p.length === 3)
            ? Number(rawNumStr.replace(/\./g, '').replace(',', '.'))
            : Number(rawNumStr.replace(/,/g, ''));
        if (rawNumStr && Number.isFinite(parsed)) nums.push(parsed);
        else if (cleaned && Number.isFinite(Number(cleaned))) nums.push(Number(cleaned));
      }
      const val =
        action === 'formulaSum'
          ? nums.reduce((a, b) => a + b, 0)
          : action === 'formulaAvg'
          ? nums.length
            ? nums.reduce((a, b) => a + b, 0) / nums.length
            : 0
          : nums.length;
      cell.innerHTML = `<strong>${Math.round(val * 100) / 100 === Math.round(val) ? Math.round(val).toLocaleString('vi-VN') : val.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}</strong>`;
      cell.style.textAlign = 'right';
      notify(`Đã tính ${action === 'formulaSum' ? '=SUM(ABOVE)' : action === 'formulaAvg' ? '=AVG(ABOVE)' : '=COUNT(ABOVE)'} (${nums.length} ô)!`);
    }

    syncFromDom();
    refreshActiveTableMetrics(selectedTableCellRef.current);
  };

  const styleActiveTable = (patch: {
    cellBg?: string;
    cellAlign?: 'left' | 'center' | 'right';
    borderMode?: 'all' | 'horizontal' | 'none' | 'thick';
    theme?: 'office_blue' | 'finance_green' | 'dark_slate' | 'zebra';
  }) => {
    const cell = selectedTableCellRef.current;
    const table = cell?.closest('table');
    if (!cell || !table || !editorRef.current?.contains(table)) return;

    if (patch.cellBg !== undefined) {
      cell.style.backgroundColor = patch.cellBg;
    }
    if (patch.cellAlign) {
      cell.style.textAlign = patch.cellAlign;
    }
    if (patch.borderMode) {
      table.querySelectorAll('th, td').forEach((el) => {
        const h = el as HTMLElement;
        if (patch.borderMode === 'all') h.style.border = '1px solid #94a3b8';
        else if (patch.borderMode === 'thick') h.style.border = '2px solid #1e293b';
        else if (patch.borderMode === 'none') h.style.border = 'none';
        else if (patch.borderMode === 'horizontal') {
          h.style.border = 'none';
          h.style.borderBottom = '1px solid #cbd5e1';
        }
      });
    }
    if (patch.theme) {
      const palette =
        patch.theme === 'office_blue'
          ? { headBg: '#1d4ed8', headColor: '#ffffff', altBg: '#eff6ff' }
          : patch.theme === 'finance_green'
          ? { headBg: '#047857', headColor: '#ffffff', altBg: '#ecfdf5' }
          : patch.theme === 'dark_slate'
          ? { headBg: '#0f172a', headColor: '#ffffff', altBg: '#f8fafc' }
          : { headBg: '#e2e8f0', headColor: '#0f172a', altBg: '#f1f5f9' };
      const rows = Array.from(table.querySelectorAll('tr'));
      rows.forEach((r, idx) => {
        Array.from(r.children).forEach((el) => {
          const h = el as HTMLElement;
          if (idx === 0) {
            h.style.backgroundColor = palette.headBg;
            h.style.color = palette.headColor;
            h.style.fontWeight = '700';
          } else {
            h.style.backgroundColor = idx % 2 === 0 ? palette.altBg : '#ffffff';
            h.style.color = '#0f172a';
          }
        });
      });
    }
    syncFromDom();
  };

  // A4. Multi-level Heading Auto-Numbering (1. / 1.1. / 1.1.1., I./A./1., CHƯƠNG I / Điều 1.)
  const applyHeadingNumbering = (scheme: 'none' | 'decimal' | 'roman' | 'vn_legal') => {
    const editor = editorRef.current;
    if (!editor) return;
    const toRoman = (num: number) => {
      const map: [number, string][] = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
      let n = num;
      let out = '';
      for (const [v, s] of map) {
        while (n >= v) {
          out += s;
          n -= v;
        }
      }
      return out || String(num);
    };
    let c1 = 0;
    let c2 = 0;
    let c3 = 0;
    editor.querySelectorAll('h1, h2, h3').forEach((el) => {
      const raw = (el.textContent || '')
        .replace(/^(CHƯƠNG\s+[IVX]+\.\s*|Điều\s+\d+\.\s*|Khoản\s+\d+\.\s*|[IVX]+\.\s*|[A-Z]\.\s*|\d+(\.\d+)*\.\s*)/i, '')
        .trim();
      if (scheme === 'none') {
        el.textContent = raw;
        return;
      }
      if (el.tagName === 'H1') {
        c1++;
        c2 = 0;
        c3 = 0;
        el.textContent =
          scheme === 'decimal'
            ? `${c1}. ${raw}`
            : scheme === 'roman'
            ? `${toRoman(c1)}. ${raw}`
            : `CHƯƠNG ${toRoman(c1)}. ${raw}`;
      } else if (el.tagName === 'H2') {
        c2++;
        c3 = 0;
        el.textContent =
          scheme === 'decimal'
            ? `${Math.max(1, c1)}.${c2}. ${raw}`
            : scheme === 'roman'
            ? `${String.fromCharCode(64 + ((c2 - 1) % 26) + 1)}. ${raw}`
            : `Điều ${c2}. ${raw}`;
      } else {
        c3++;
        el.textContent =
          scheme === 'decimal'
            ? `${Math.max(1, c1)}.${Math.max(1, c2)}.${c3}. ${raw}`
            : scheme === 'roman'
            ? `${c3}. ${raw}`
            : `Khoản ${c3}. ${raw}`;
      }
    });
    syncFromDom({ headingNumbering: scheme });
    notify(
      scheme === 'none'
        ? 'Đã gỡ đánh số đề mục tự động!'
        : `Đã đánh số tự động toàn bộ đề mục H1–H3!`
    );
  };

  // A3. Inline Comments & @Mention Anchoring
  const handleAddInlineComment = (text: string, quote: string) => {
    const id = `icmt_${Date.now()}`;
    const mentions = text.match(/@[A-Za-z0-9_\u00C0-\u1EF9]+/g) || [];
    const newComment: WordInlineComment = {
      id,
      quote,
      author: lang === 'vi' ? 'Bạn' : 'You',
      text,
      mentions,
      resolved: false,
      timestamp: Date.now(),
      replies: [],
    };
    const editor = editorRef.current;
    if (editor && savedSelectionRef.current && !savedSelectionRef.current.collapsed && editor.contains(savedSelectionRef.current.commonAncestorContainer)) {
      try {
        const mark = document.createElement('mark');
        mark.className = 'word-comment-mark';
        mark.setAttribute('data-comment-id', id);
        mark.setAttribute('title', text);
        const frag = savedSelectionRef.current.extractContents();
        mark.appendChild(frag);
        savedSelectionRef.current.insertNode(mark);
        syncFromDom({ inlineComments: [newComment, ...(payload.inlineComments || [])] });
        notify('Đã gắn bình luận trực tiếp lên đoạn chữ!');
        return;
      } catch {
        // fallback if selection crosses element boundaries
      }
    }
    onChange({ ...payload, inlineComments: [newComment, ...(payload.inlineComments || [])] });
    notify('Đã thêm bình luận vào tài liệu!');
  };

  const updateInlineImg = (patch: { widthPct?: number; align?: 'left' | 'center' | 'right' | 'wrap-left' | 'wrap-right'; rounded?: boolean; shadow?: boolean; remove?: boolean }) => {
    const img = selectedInlineImgRef.current;
    if (!img) return;
    if (patch.remove) {
      img.remove();
      selectedInlineImgRef.current = null;
      setSelectedInlineImgMeta(null);
      syncFromDom();
      return;
    }
    if (patch.widthPct !== undefined) {
      img.style.width = `${patch.widthPct}%`;
      img.style.height = 'auto';
    }
    if (patch.align) {
      img.style.float = 'none';
      img.style.display = 'block';
      img.style.margin = '12px 0';
      if (patch.align === 'center') img.style.margin = '12px auto';
      else if (patch.align === 'right') img.style.margin = '12px 0 12px auto';
      else if (patch.align === 'wrap-left') {
        img.style.float = 'left';
        img.style.margin = '4px 16px 12px 0';
      } else if (patch.align === 'wrap-right') {
        img.style.float = 'right';
        img.style.margin = '4px 0 12px 16px';
      }
    }
    if (patch.rounded !== undefined) {
      img.style.borderRadius = patch.rounded ? '12px' : '0px';
    }
    if (patch.shadow !== undefined) {
      img.style.boxShadow = patch.shadow ? '0 10px 25px rgba(15,23,42,0.18)' : 'none';
    }
    setSelectedInlineImgMeta((prev) =>
      prev
        ? {
            widthPct: patch.widthPct ?? prev.widthPct,
            align: patch.align ?? prev.align,
          }
        : null
    );
    syncFromDom();
  };

  const insertHtmlAtCursor = (html: string, extraPatch?: Partial<WordPayload>) => {
    const editor = editorRef.current;
    if (!editor) return;
    const safe = sanitizeDocumentHtml(html);
    const tmp = document.createElement('div');
    tmp.innerHTML = safe;
    const frag = document.createDocumentFragment();
    let lastInserted: ChildNode | null = null;
    while (tmp.firstChild) {
      lastInserted = tmp.firstChild;
      frag.appendChild(tmp.firstChild);
    }
    if (!lastInserted) return;

    editor.focus();
    const sel = window.getSelection();
    let activeRange: Range | null = null;

    if (sel && sel.rangeCount > 0 && editor.contains(sel.anchorNode)) {
      activeRange = sel.getRangeAt(0);
    } else if (
      savedSelectionRef.current &&
      editor.contains(savedSelectionRef.current.commonAncestorContainer)
    ) {
      activeRange = savedSelectionRef.current;
    }

    if (activeRange) {
      activeRange.deleteContents();
      activeRange.insertNode(frag);
      const afterRange = document.createRange();
      afterRange.setStartAfter(lastInserted);
      afterRange.collapse(true);
      sel?.removeAllRanges();
      sel?.addRange(afterRange);
      savedSelectionRef.current = afterRange.cloneRange();
    } else {
      editor.appendChild(frag);
      try {
        const afterRange = document.createRange();
        afterRange.setStartAfter(lastInserted);
        afterRange.collapse(true);
        sel?.removeAllRanges();
        sel?.addRange(afterRange);
        savedSelectionRef.current = afterRange.cloneRange();
      } catch {
        // ignore range errors on detached nodes
      }
      if (lastInserted.nodeType === Node.ELEMENT_NODE) {
        (lastInserted as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }

    syncFromDom(extraPatch, true);
  };

  // Floating Objects CRUD (Textboxes, Resizable Images, Signatures, Stamps, Shapes)
  const objects = payload.objects || [];

  const addFloatingObject = (obj: Omit<WordFloatingObject, 'id'>) => {
    const id = `obj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const next: WordFloatingObject = { id, ...obj };
    onChange({ ...payload, objects: [...objects, next] });
    setSelectedObjId(id);
  };

  const updateFloatingObject = (id: string, patch: Partial<WordFloatingObject>) => {
    onChange({
      ...payload,
      objects: objects.map((o) => (o.id === id ? { ...o, ...patch } : o)),
    });
  };

  const duplicateFloatingObject = (id: string) => {
    const src = objects.find((o) => o.id === id);
    if (!src) return;
    addFloatingObject({ ...src, x: src.x + 24, y: src.y + 24 });
  };

  const deleteFloatingObject = (id: string) => {
    onChange({ ...payload, objects: objects.filter((o) => o.id !== id) });
    if (selectedObjId === id) setSelectedObjId(null);
  };

  const insertTextbox = (shapeKind: WordFloatingObject['shapeKind'] = 'rect') => {
    addFloatingObject({
      kind: shapeKind === 'rect' ? 'textbox' : 'shape',
      shapeKind,
      x: 90 + (objects.length % 4) * 20,
      y: 120 + (objects.length % 4) * 24,
      w: 260,
      h: 110,
      text:
        lang === 'vi'
          ? 'Nhập nội dung Textbox tại đây. Kéo thanh trên để di chuyển hoặc kéo 8 nút góc để thay đổi kích thước.'
          : 'Type inside this Textbox. Drag top bar to move or use 8 handles to resize.',
      bg: shapeKind === 'callout' ? '#eff6ff' : '#ffffff',
      borderColor: '#2563eb',
      borderWidth: 1.5,
      borderStyle: 'solid',
      textColor: '#0f172a',
      fontSize: 13,
      fontFamily: payload.fontFamily || 'Plus Jakarta Sans',
      align: 'left',
      shadow: shapeKind === 'callout',
    });
    notify(lang === 'vi' ? 'Đã tạo Textbox có 8 handle kéo giãn!' : 'Inserted resizable Textbox!');
  };

  const compressImageFileToDataUrl = (
    file: File,
    maxW = 1280,
    quality = 0.82
  ): Promise<{ dataUrl: string; width: number; height: number; savedPct: number }> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Failed to read image'));
      reader.onload = () => {
        const origDataUrl = String(reader.result || '');
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image'));
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const scale = Math.min(1, maxW / Math.max(1, img.width));
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve({ dataUrl: origDataUrl, width: canvas.width, height: canvas.height, savedPct: 0 });
            return;
          }
          // Preserve white backdrop when converting large PNG screenshots to compact JPEG
          const preferPng = file.type === 'image/png' && file.size < 160 * 1024;
          if (!preferPng) {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const mime = preferPng ? 'image/png' : 'image/jpeg';
          let compressed = canvas.toDataURL(mime, quality);
          // Second pass if still > 280KB so multi-image docs stay comfortably under Firestore 1MB limit
          if (compressed.length > 380_000 && !preferPng) {
            compressed = canvas.toDataURL('image/jpeg', 0.68);
          }
          const savedPct =
            origDataUrl.length > 0
              ? Math.max(0, Math.round(((origDataUrl.length - compressed.length) / origDataUrl.length) * 100))
              : 0;
          resolve({ dataUrl: compressed, width: canvas.width, height: canvas.height, savedPct });
        };
        img.src = origDataUrl;
      };
      reader.readAsDataURL(file);
    });

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, asFloating: boolean) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void compressImageFileToDataUrl(file, 1280, 0.82)
      .then(({ dataUrl: compressed, width, height, savedPct }) => {
        if (asFloating) {
          const boxW = Math.min(340, width);
          const boxH = Math.round((boxW / Math.max(1, width)) * height);
          addFloatingObject({
            kind: 'image',
            x: 120,
            y: 140,
            w: boxW,
            h: Math.max(80, boxH),
            imageUrl: compressed,
            rounded: 8,
            shadow: true,
          });
          notify(
            lang === 'vi'
              ? `Đã chèn ảnh tự do${savedPct > 15 ? ` (nén nhẹ ${savedPct}%)` : ''}!`
              : `Inserted floating image${savedPct > 15 ? ` (${savedPct}% smaller)` : ''}!`
          );
        } else {
          const safeAlt = file.name.replace(/"/g, '');
          insertHtmlAtCursor(
            `<p><img src="${compressed}" alt="${safeAlt}" style="width:70%;height:auto;border-radius:8px;display:block;margin:12px auto;" /></p>`
          );
          notify(
            lang === 'vi'
              ? `Đã chèn ảnh${savedPct > 15 ? ` (tự động nén ${savedPct}% tối ưu lưu đám mây)` : ''}. Bấm vào ảnh để chỉnh kích thước.`
              : `Image inserted${savedPct > 15 ? ` (${savedPct}% compressed)` : ''}. Click image to resize.`
          );
        }
      })
      .catch(() => {
        notify(lang === 'vi' ? 'Không thể đọc tệp ảnh này.' : 'Unable to read image file.');
      });
    e.target.value = '';
  };

  const insertTable = (rows: number, cols: number) => {
    const colPct = Number((100 / Math.max(1, cols)).toFixed(2));
    const colGroupHtml = `<colgroup>${Array.from({ length: cols }, () => `<col style="width:${colPct}%"/>`).join('')}</colgroup>`;
    const headerCells = Array.from({ length: cols }, (_, i) => `<th>Cột ${i + 1}</th>`).join('');
    const bodyRows = Array.from({ length: Math.max(1, rows - 1) }, () => {
      const cells = Array.from({ length: cols }, () => '<td>&nbsp;</td>').join('');
      return `<tr>${cells}</tr>`;
    }).join('');
    insertHtmlAtCursor(
      `<table style="width:100%;table-layout:fixed;">${colGroupHtml}<thead><tr>${headerCells}</tr></thead><tbody>${bodyRows}</tbody></table><p><br/></p>`
    );
    setShowTablePicker(false);
    // Auto-select the first cell of the newly inserted table so resize handles & delete controls appear immediately
    requestAnimationFrame(() => {
      const tables = editorRef.current?.querySelectorAll('table');
      const latestTable = tables && tables.length > 0 ? tables[tables.length - 1] : null;
      const firstCell = latestTable?.querySelector('th, td') as HTMLTableCellElement | null;
      if (firstCell) highlightActiveTableCell(firstCell);
    });
    notify(
      lang === 'vi'
        ? `Đã chèn bảng ${rows}×${cols} — kéo viền cột/hàng để đổi độ rộng, bấm chuột phải hoặc thanh công cụ để xóa ô/cột!`
        : `Inserted ${rows} × ${cols} table — drag borders to resize!`
    );
  };

  const insertVnOfficialHeader = () => {
    const today = new Date();
    const dateStr = `Ngày ${String(today.getDate()).padStart(2, '0')} tháng ${String(
      today.getMonth() + 1
    ).padStart(2, '0')} năm ${today.getFullYear()}`;
    insertHtmlAtCursor(`
      <table>
        <tbody>
          <tr>
            <td style="border:none;text-align:center;width:42%">
              <strong>CÔNG TY CỔ PHẦN VINAOFFICE</strong><br/>
              <span>Số: .../2026/CV-VO</span>
            </td>
            <td style="border:none;text-align:center;width:58%">
              <strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/>
              <strong><u>Độc lập - Tự do - Hạnh phúc</u></strong><br/>
              <em>TP. Hồ Chí Minh, ${dateStr}</em>
            </td>
          </tr>
        </tbody>
      </table>
      <p></p>
    `);
  };

  const insertSignatureBlock = () => {
    insertHtmlAtCursor(`
      <table>
        <tbody>
          <tr>
            <td style="border:none;width:50%">
              <strong><em>Nơi nhận:</em></strong><br/>
              - Như trên;<br/>
              - Ban Giám đốc (để b/c);<br/>
              - Lưu: VT, HCNS.
            </td>
            <td style="border:none;text-align:center;width:50%">
              <strong>TM. BAN GIÁM ĐỐC</strong><br/>
              <strong>GIÁM ĐỐC ĐIỀU HÀNH</strong><br/>
              <em>(Ký, ghi rõ họ tên và đóng dấu)</em><br/><br/><br/>
              <strong>Nguyễn Minh Tuấn</strong>
            </td>
          </tr>
        </tbody>
      </table>
      <p></p>
    `);
  };

  const buildTocInnerHtml = () => {
    const items = headings
      .map(
        (h, i) =>
          `<p style="margin-left:${(h.level - 1) * 18}px;margin-bottom:4px;">${i + 1}. ${h.text} ..................................... Trang ${
            Math.max(1, Math.ceil((i + 1) / 3))
          }</p>`
      )
      .join('');
    return `<strong>${lang === 'vi' ? 'MỤC LỤC TỰ ĐỘNG' : 'TABLE OF CONTENTS'}</strong>${items}`;
  };

  const insertAutoTableOfContents = () => {
    if (headings.length === 0) {
      notify(lang === 'vi' ? 'Chưa có thẻ Tiêu đề (H1/H2/H3) trong văn bản để tạo Mục lục.' : 'Add H1/H2/H3 headings first to build a Table of Contents.');
      return;
    }
    insertHtmlAtCursor(`<div class="word-callout word-toc" data-word-toc="1">${buildTocInnerHtml()}</div><p></p>`);
    notify('Đã chèn Mục lục tự động!');
  };

  const refreshAutoTableOfContents = () => {
    if (!editorRef.current) return;
    if (headings.length === 0) {
      notify('Chưa có Tiêu đề (H1–H3) để cập nhật Mục lục.');
      return;
    }
    const existing = editorRef.current.querySelector('[data-word-toc="1"], .word-toc');
    if (existing) {
      existing.innerHTML = buildTocInnerHtml();
      syncFromDom();
      notify('Đã cập nhật lại Mục lục tự động!');
    } else {
      insertAutoTableOfContents();
    }
  };

  const insertFootnote = () => {
    const num = (payload.html.match(/<sup>\[\d+\]<\/sup>/g) || []).length + 1;
    insertHtmlAtCursor(`<sup>[${num}]</sup>`);
    if (editorRef.current) {
      editorRef.current.innerHTML += `<p style="font-size:10pt;color:#475569;border-top:1px solid #cbd5e1;padding-top:6px;">[${num}] ${
        lang === 'vi' ? 'Nội dung chú thích chân trang...' : 'Footnote reference text...'
      }</p>`;
      syncFromDom();
      notify(`Đã chèn Footnote [${num}]!`);
    }
  };

  const insertEndnoteDirect = () => {
    const romanList = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii'];
    const existingCount = (payload.html.match(/data-endnote="1"/g) || []).length;
    const marker = romanList[existingCount] || String(existingCount + 1);
    insertHtmlAtCursor(`<sup data-endnote="1">[${marker}]</sup>`);
    if (editorRef.current) {
      let section = editorRef.current.querySelector('[data-endnotes-box="1"]') as HTMLElement | null;
      if (!section) {
        section = document.createElement('div');
        section.setAttribute('data-endnotes-box', '1');
        section.className = 'word-callout';
        section.innerHTML = `<strong>${lang === 'vi' ? 'GHI CHÚ CUỐI TÀI LIỆU (ENDNOTES)' : 'ENDNOTES'}</strong>`;
        editorRef.current.appendChild(section);
      }
      const p = document.createElement('p');
      p.style.fontSize = '10.5pt';
      p.style.marginBottom = '4px';
      p.innerHTML = `<strong>[${marker}]</strong> ${lang === 'vi' ? 'Nhập nội dung chú thích cuối tài liệu...' : 'Enter endnote text...'}`;
      section.appendChild(p);
      syncFromDom();
      notify(`Đã thêm Endnote [${marker}]!`);
    }
  };

  const insertListOfTables = () => {
    if (!editorRef.current) return;
    const tables = Array.from(editorRef.current.querySelectorAll('table')).filter(
      (tb) => !tb.closest('[data-word-toc="1"]')
    );
    if (tables.length === 0) {
      notify('Chưa có bảng biểu nào trong tài liệu để tạo Danh mục Bảng.');
      return;
    }
    const rows = tables
      .map((tb, idx) => {
        const firstHeader = (tb.querySelector('th, td')?.textContent || '').trim().slice(0, 56) || `Bảng số liệu ${idx + 1}`;
        return `<p style="margin-bottom:4px;"><strong>Bảng ${idx + 1}:</strong> ${firstHeader} ............................ Trang ${Math.max(1, Math.ceil((idx + 1) / 2))}</p>`;
      })
      .join('');
    insertHtmlAtCursor(`<div class="word-callout"><strong>DANH MỤC BẢNG BIỂU (${tables.length} bảng)</strong>${rows}</div><p></p>`);
    notify(`Đã tạo Danh mục ${tables.length} bảng biểu!`);
  };

  const insertListOfFigures = () => {
    if (!editorRef.current) return;
    const imgs = Array.from(editorRef.current.querySelectorAll('img'));
    if (imgs.length === 0) {
      notify('Chưa có hình ảnh nào trong tài liệu để lập Danh mục Hình ảnh.');
      return;
    }
    const rows = imgs
      .map((img, idx) => {
        const label = (img.getAttribute('alt') || '').trim() || `Hình minh họa ${idx + 1}`;
        return `<p style="margin-bottom:4px;"><strong>Hình ${idx + 1}:</strong> ${label} ............................ Trang ${Math.max(1, Math.ceil((idx + 1) / 2))}</p>`;
      })
      .join('');
    insertHtmlAtCursor(`<div class="word-callout"><strong>DANH MỤC HÌNH ẢNH (${imgs.length} hình)</strong>${rows}</div><p></p>`);
    notify(`Đã tạo Danh mục ${imgs.length} hình ảnh!`);
  };

  const insertAbbreviationsList = () => {
    if (!editorRef.current) return;
    const text = editorRef.current.innerText || '';
    const matches = Array.from(new Set((text.match(/\b[A-ZĐÂĂÊÔƠƯ]{2,7}(?:-[A-Z0-9]{2,5})?\b/g) || [])))
      .filter((w) => !['CHXHCN', 'II', 'III', 'IV', 'VI', 'VII', 'VIII'].includes(w))
      .slice(0, 20);
    const knownMeanings: Record<string, string> = {
      'NĐ-CP': 'Nghị định Chính phủ',
      BHXH: 'Bảo hiểm xã hội',
      BHYT: 'Bảo hiểm y tế',
      TNCN: 'Thuế thu nhập cá nhân',
      GTGT: 'Giá trị gia tăng (VAT)',
      VAT: 'Thuế giá trị gia tăng',
      VNĐ: 'Việt Nam Đồng',
      KPI: 'Chỉ số đo lường hiệu suất (Key Performance Indicator)',
      OKR: 'Mục tiêu và Kết quả then chốt (Objectives & Key Results)',
      SLA: 'Cam kết chất lượng dịch vụ (Service Level Agreement)',
      SOP: 'Quy trình vận hành chuẩn (Standard Operating Procedure)',
      NDA: 'Thỏa thuận bảo mật thông tin (Non-Disclosure Agreement)',
      GPA: 'Điểm trung bình tích lũy (Grade Point Average)',
      AI: 'Trí tuệ nhân tạo (Artificial Intelligence)',
      SME: 'Doanh nghiệp vừa và nhỏ',
      CNTT: 'Công nghệ thông tin',
      UBND: 'Ủy ban Nhân dân',
      HĐQT: 'Hội đồng Quản trị',
      BGĐ: 'Ban Giám đốc',
      HCNS: 'Hành chính Nhân sự',
    };
    const finalList = matches.length > 0 ? matches : ['NĐ-CP', 'BHXH', 'TNCN', 'KPI', 'AI'];
    const tbody = finalList
      .map(
        (abbr) =>
          `<tr><td><strong>${abbr}</strong></td><td>${knownMeanings[abbr] || 'Nhập giải nghĩa thuật ngữ viết tắt...'}</td></tr>`
      )
      .join('');
    insertHtmlAtCursor(`
      <h3>DANH MỤC TỪ VIẾT TẮT</h3>
      <table style="width:100%;table-layout:fixed;">
        <colgroup><col style="width:24%"/><col style="width:76%"/></colgroup>
        <thead><tr><th>Từ viết tắt</th><th>Giải nghĩa đầy đủ</th></tr></thead>
        <tbody>${tbody}</tbody>
      </table><p></p>
    `);
    notify(`Đã quét và tạo Danh mục ${finalList.length} từ viết tắt!`);
  };

  const insertLegalCitation = (lawKey: string) => {
    const laws: Record<string, string> = {
      nd30: 'Căn cứ Nghị định số 30/2020/NĐ-CP ngày 05/03/2020 của Chính phủ về công tác văn thư;',
      bll2019: 'Căn cứ Bộ luật Lao động số 45/2019/QH14 được Quốc hội thông qua ngày 20/11/2019;',
      blds2015: 'Căn cứ Bộ luật Dân sự số 91/2015/QH13 ngày 24/11/2015 của nước CHXHCN Việt Nam;',
      ldn2020: 'Căn cứ Luật Doanh nghiệp số 59/2020/QH14 ngày 17/06/2020 và các văn bản hướng dẫn thi hành;',
      nd13: 'Căn cứ Nghị định số 13/2023/NĐ-CP ngày 17/04/2023 của Chính phủ về bảo vệ dữ liệu cá nhân;',
    };
    const txt = laws[lawKey];
    if (!txt) return;
    insertHtmlAtCursor(`<p style="font-style:italic;">${txt}</p>`);
    notify('Đã chèn căn cứ trích dẫn pháp lý chuẩn!');
  };

  const applyDocumentColorPalette = (primary: string, secondary: string, tintBg: string, label: string) => {
    if (!editorRef.current) return;
    editorRef.current.querySelectorAll('h1').forEach((el) => {
      (el as HTMLElement).style.color = primary;
    });
    editorRef.current.querySelectorAll('h2, h3').forEach((el) => {
      (el as HTMLElement).style.color = secondary;
    });
    editorRef.current.querySelectorAll('th').forEach((el) => {
      (el as HTMLElement).style.backgroundColor = tintBg;
      (el as HTMLElement).style.color = primary;
    });
    editorRef.current.querySelectorAll('.word-callout').forEach((el) => {
      (el as HTMLElement).style.borderColor = secondary;
      (el as HTMLElement).style.backgroundColor = tintBg;
    });
    syncFromDom();
    notify(`Đã áp dụng bảng màu "${label}" cho toàn bộ tài liệu!`);
  };

  const applyAllTablesDesign = (mode: 'office_blue' | 'finance_green' | 'nd30_classic' | 'zebra_modern') => {
    if (!editorRef.current) return;
    const tables = Array.from(editorRef.current.querySelectorAll('table'));
    if (tables.length === 0) {
      notify('Chưa có bảng nào trong tài liệu để định dạng.');
      return;
    }
    tables.forEach((tb) => {
      const ths = Array.from(tb.querySelectorAll('th'));
      const trs = Array.from(tb.querySelectorAll('tbody tr'));
      if (mode === 'office_blue') {
        ths.forEach((th) => {
          th.style.backgroundColor = '#1d4ed8';
          th.style.color = '#ffffff';
          th.style.borderColor = '#1e40af';
        });
        trs.forEach((tr, i) => {
          Array.from(tr.children).forEach((td) => {
            (td as HTMLElement).style.backgroundColor = i % 2 === 1 ? '#eff6ff' : '#ffffff';
            (td as HTMLElement).style.borderColor = '#bfdbfe';
          });
        });
      } else if (mode === 'finance_green') {
        ths.forEach((th) => {
          th.style.backgroundColor = '#065f46';
          th.style.color = '#ffffff';
          th.style.borderColor = '#047857';
        });
        trs.forEach((tr, i) => {
          Array.from(tr.children).forEach((td) => {
            (td as HTMLElement).style.backgroundColor = i % 2 === 1 ? '#ecfdf5' : '#ffffff';
            (td as HTMLElement).style.borderColor = '#a7f3d0';
          });
        });
      } else if (mode === 'nd30_classic') {
        ths.forEach((th) => {
          th.style.backgroundColor = '#f8fafc';
          th.style.color = '#0f172a';
          th.style.borderColor = '#334155';
        });
        trs.forEach((tr) => {
          Array.from(tr.children).forEach((td) => {
            (td as HTMLElement).style.backgroundColor = '#ffffff';
            (td as HTMLElement).style.borderColor = '#334155';
          });
        });
      } else {
        ths.forEach((th) => {
          th.style.backgroundColor = '#0f172a';
          th.style.color = '#ffffff';
          th.style.borderColor = '#1e293b';
        });
        trs.forEach((tr, i) => {
          Array.from(tr.children).forEach((td) => {
            (td as HTMLElement).style.backgroundColor = i % 2 === 1 ? '#f1f5f9' : '#ffffff';
            (td as HTMLElement).style.borderColor = '#cbd5e1';
          });
        });
      }
    });
    syncFromDom();
    notify(`Đã đồng bộ thiết kế cho ${tables.length} bảng trong tài liệu!`);
  };

  const insertVietnameseDate = () => {
    const d = new Date();
    const text =
      lang === 'vi'
        ? `Ngày ${String(d.getDate()).padStart(2, '0')} tháng ${String(d.getMonth() + 1).padStart(2, '0')} năm ${d.getFullYear()}`
        : d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    exec('insertText', text);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editorRef.current) return;
    try {
      let html = '';
      if (file.name.toLowerCase().endsWith('.docx')) {
        html = await importDocxToHtml(file);
      } else {
        const raw = await file.text();
        html = file.name.toLowerCase().endsWith('.html')
          ? raw
          : raw
              .split(/\r?\n\r?\n/)
              .map((p) => `<p>${p.replace(/\r?\n/g, '<br/>')}</p>`)
              .join('');
      }
      editorRef.current.innerHTML = sanitizeDocumentHtml(html);
      syncFromDom();
      notify(lang === 'vi' ? `Đã nhập thành công tệp "${file.name}"` : `Imported "${file.name}"`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi nhập tệp');
    }
    e.target.value = '';
  };

  const findMatchCount = useMemo(() => {
    if (!findText.trim()) return 0;
    const plain = (payload.html || '').replace(/<[^>]+>/g, ' ');
    const escaped = findText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return (plain.match(new RegExp(escaped, 'gi')) || []).length;
  }, [findText, payload.html]);

  const handleReplaceAll = () => {
    if (!findText || !editorRef.current) return;
    const escaped = findText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'gi');
    const nextHtml = editorRef.current.innerHTML.replace(regex, replaceText);
    editorRef.current.innerHTML = sanitizeDocumentHtml(nextHtml);
    syncFromDom();
  };

  const speechPlayerRef = useRef<SmartSpeechPlayer | null>(null);
  if (!speechPlayerRef.current) {
    speechPlayerRef.current = new SmartSpeechPlayer();
  }

  useEffect(() => {
    if (!showReadAloudBar) return;
    let mounted = true;
    const loadVoices = async () => {
      const voices = await getBrowserVoicesAsync(900);
      if (mounted) setDeviceVoicesList(voices);
    };
    void loadVoices();
    const onChanged = () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        setDeviceVoicesList(window.speechSynthesis.getVoices() || []);
      }
    };
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', onChanged);
    }
    return () => {
      mounted = false;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.removeEventListener?.('voiceschanged', onChanged);
      }
    };
  }, [showReadAloudBar]);

  const startReadAloudWithConfig = (overrides?: {
    voice?: StudioVoiceId;
    style?: StudioStyleId;
    langMode?: SpeechLangMode;
    speed?: number;
    pitch?: number;
    deviceVoiceURI?: string;
  }) => {
    const text = editorRef.current?.innerText?.trim();
    if (!text) {
      notify(lang === 'vi' ? 'Tài liệu đang trống — hãy nhập văn bản trước khi Đọc to.' : 'Document is empty.');
      return;
    }
    const nextVoice = overrides?.voice ?? readVoice;
    const nextStyle = overrides?.style ?? readStyle;
    const nextLangMode = overrides?.langMode ?? readLangMode;
    const nextSpeed = overrides?.speed ?? readSpeed;
    const nextPitch = overrides?.pitch ?? readPitch;
    const nextDeviceURI = overrides?.deviceVoiceURI ?? readDeviceVoiceURI;

    const detected =
      nextLangMode === 'auto'
        ? detectSpeechLanguage(text, lang === 'en' ? 'en-US' : 'vi-VN')
        : nextLangMode;
    const meta = getSpeechLangMeta(detected);
    const voiceMeta = STUDIO_VOICE_OPTIONS.find((v) => v.id === nextVoice) || STUDIO_VOICE_OPTIONS[0];
    setShowReadAloudBar(true);
    setIsSpeaking(true);
    setSpeechLoading(nextVoice !== 'device');
    setActiveSpeechLang(meta.shortLabel);
    setActiveVoiceLabel(lang === 'vi' ? voiceMeta.labelVi : voiceMeta.labelEn);

    void speechPlayerRef.current?.start(text, {
      langMode: nextLangMode,
      fallbackLang: detected,
      voiceId: nextVoice,
      deviceVoiceURI: nextVoice === 'device' ? nextDeviceURI : undefined,
      studioStyle: nextStyle,
      rate: nextSpeed,
      pitch: nextPitch,
      onStatus: (st) => {
        setIsSpeaking(st.speaking);
        setSpeechLoading(st.loading);
        setActiveSpeechLang(getSpeechLangMeta(st.activeLang).shortLabel);
        if (st.voiceLabel) setActiveVoiceLabel(st.voiceLabel);
      },
    });
  };

  const toggleReadAloud = () => {
    if (isSpeaking) {
      speechPlayerRef.current?.stop();
      setIsSpeaking(false);
      setSpeechLoading(false);
      return;
    }
    setShowReadAloudBar(true);
    startReadAloudWithConfig();
  };

  const stats = useMemo(() => {
    const plain = (payload.html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const words = plain ? plain.split(' ').length : 0;
    const chars = plain.length;
    const paragraphs = Math.max(1, (payload.html.match(/<(p|h[1-3]|li|blockquote)/gi) || []).length);
    const manualBreaks = (payload.html.match(/class="[^"]*(word-page-break|word-section-break)[^"]*"/gi) || []).length;
    const estPages = Math.max(1, manualBreaks + 1, Math.ceil(words / 420));
    const readMins = Math.max(1, Math.ceil(words / 200));
    return { words, chars, paragraphs, manualBreaks, estPages, readMins };
  }, [payload.html]);

  const headings = useMemo(() => {
    const matches: { level: number; text: string; idx: number }[] = [];
    const regex = /<h([1-3])[^>]*>(.*?)<\/h\1>/gi;
    let m: RegExpExecArray | null;
    let idx = 0;
    while ((m = regex.exec(payload.html || '')) !== null) {
      const clean = m[2].replace(/<[^>]+>/g, '').trim();
      if (clean) matches.push({ level: Number(m[1]), text: clean, idx: idx++ });
    }
    return matches;
  }, [payload.html]);

  const scrollToHeading = (headingIndex: number) => {
    const nodes = editorRef.current?.querySelectorAll('h1, h2, h3');
    const target = nodes?.[headingIndex];
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      onLocationChange?.(target.textContent?.slice(0, 32) || 'Đang soạn thảo');
    }
  };

  // Normalize blank Enter lines so browser printing NEVER collapses empty lines or trailing blank pages
  const normalizeHtmlPreservingBlankLines = (rawHtml: string) => {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(rawHtml || '<p></p>', 'text/html');
      const out: string[] = [];
      Array.from(doc.body.childNodes).forEach((node) => {
        if (node.nodeType === Node.ELEMENT_NODE) {
          const el = node as HTMLElement;
          const tag = el.tagName.toUpperCase();
          if (el.classList.contains('word-page-break') || el.classList.contains('word-section-break')) {
            out.push('<div class="word-page-break">&nbsp;</div><p class="vina-blank-line" style="min-height:1em;margin:0;">&nbsp;</p>');
          } else if (tag === 'BR') {
            out.push('<p class="vina-blank-line" style="min-height:1em;margin:0 0 0.55em 0;">&nbsp;</p>');
          } else if (
            (tag === 'P' || tag === 'DIV') &&
            !el.querySelector('img, table, hr, svg') &&
            (el.textContent || '').replace(/\u00a0/g, '').trim() === ''
          ) {
            const brCount = Math.max(1, el.querySelectorAll('br').length);
            for (let i = 0; i < brCount; i++) {
              out.push('<p class="vina-blank-line" style="min-height:1em;margin:0 0 0.55em 0;">&nbsp;</p>');
            }
          } else {
            out.push(el.outerHTML);
          }
        } else if (node.textContent && node.textContent.trim()) {
          out.push(`<p>${node.textContent}</p>`);
        }
      });
      return out.join('') || '<p class="vina-blank-line" style="min-height:1em;">&nbsp;</p>';
    } catch {
      return rawHtml || '<p class="vina-blank-line" style="min-height:1em;">&nbsp;</p>';
    }
  };

  // Build printable HTML combining body + floating textboxes/images/signatures/stamps + exact blank page count preservation
  const buildPrintableHtml = (overrideBodyHtml?: string) => {
    const rawBody = overrideBodyHtml ?? (editorRef.current ? getCleanEditorHtml() : payload.html);
    const body = normalizeHtmlPreservingBlankLines(rawBody);
    const cssFont = resolveFontCss(payload.fontFamily);
    const usablePageHeightMm = Math.max(80, Math.round((pageHeightCm - marginsCm.top - marginsCm.bottom) * 10));
    const exactMinPrintHeightMm = Math.max(usablePageHeightMm - 6, totalPages * usablePageHeightMm - 8);
    const objHtml = objects
      .map((o) => {
        const baseStyle = `position:absolute;left:${o.x}px;top:${o.y}px;width:${o.w}px;height:${o.h}px;transform:${
          o.rotate ? `rotate(${o.rotate}deg)` : 'none'
        };opacity:${o.opacity ?? 1};z-index:${o.zIndex || 20};`;
        if (o.kind === 'textbox' || o.kind === 'shape') {
          return `<div style="${baseStyle}background:${o.bg || '#fff'};border:${o.borderWidth ?? 1.5}px ${
            o.borderStyle || 'solid'
          } ${o.borderColor || '#2563eb'};border-radius:${o.rounded ?? 4}px;padding:10px;color:${
            o.textColor || '#0f172a'
          };font-size:${o.fontSize || 13}px;text-align:${o.align || 'left'};white-space:pre-wrap;">${(
            o.text || ''
          ).replace(/</g, '&lt;')}</div>`;
        }
        return `<img src="${o.imageUrl}" style="${baseStyle}object-fit:contain;border-radius:${o.rounded ?? 0}px;" />`;
      })
      .join('');

    const pos = payload.pageNumberPosition || 'footer_right';
    const showNums = payload.showPageNumbers ?? true;
    const hasHeaderBand = Boolean(payload.headerText) || (showNums && pos.startsWith('header_'));
    const hasFooterBand = Boolean(payload.footerText) || (showNums && pos.startsWith('footer_'));
    const headerRow = hasHeaderBand
      ? `<thead><tr><td style="padding:0 0 10px 0;border:none;border-bottom:1px solid #e2e8f0;font-size:10.5px;color:#64748b;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
            <span>${payload.headerText || ''}</span>
            <span style="opacity:0.75;">${payload.headerText ? title : ''}</span>
          </div>
        </td></tr></thead>`
      : '';
    const footerRow = hasFooterBand
      ? `<tfoot><tr><td style="padding:10px 0 0 0;border:none;border-top:1px solid #e2e8f0;font-size:10.5px;color:#64748b;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
            <span>${payload.footerText || title}</span>
            <span style="font-family:monospace;">${pageSizeSpecLabel}</span>
          </div>
        </td></tr></tfoot>`
      : '';

    return `
      <table class="vina-print-table" style="width:100%;border-collapse:collapse;font-family:${cssFont};font-size:15px;line-height:${payload.lineSpacing || 1.65};">
        ${headerRow}
        <tbody>
          <tr>
            <td style="border:none;padding:${hasHeaderBand ? '12px' : '0'} 0 ${hasFooterBand ? '12px' : '0'} 0;vertical-align:top;">
              <div class="vina-print-content" style="position:relative;min-height:${exactMinPrintHeightMm}mm;">
                <div>${body}</div>
                ${objHtml}
              </div>
            </td>
          </tr>
        </tbody>
        ${footerRow}
      </table>
    `;
  };

  const handlePrintNow = () => {
    const cssFont = resolveFontCss(payload.fontFamily);
    printDocumentReliable({
      title: title || 'VinaOffice Word',
      bodyHtml: buildPrintableHtml(),
      pageSize: payload.pageSize || 'A4',
      orientation: payload.orientation || 'portrait',
      marginsCm,
      extraCss: `body { font-family: ${cssFont}; font-size: 15px; line-height: ${payload.lineSpacing || 1.65}; }`,
    });
    notify(
      lang === 'vi'
        ? `Đã mở hộp thoại in chuẩn ${payload.pageSize} (${totalPages} trang)!`
        : `Opened standard ${payload.pageSize} print dialog (${totalPages} pages)!`
    );
  };

  const handleExportPdf = async () => {
    if (!pagePaperRef.current) return;
    setSelectedObjId(null);
    setBusyExport(true);
    try {
      await new Promise((r) => setTimeout(r, 80));
      const cssFont = resolveFontCss(payload.fontFamily);
      const hasBreaks =
        /word-page-break|word-section-break/i.test(payload.html || '') || objects.length === 0;
      if (hasBreaks && objects.length === 0) {
        await exportWordPaginatedPdf(title || 'VinaOffice_Word', payload, cssFont);
      } else {
        await exportElementToPdf(
          pagePaperRef.current,
          title || 'VinaOffice_Word',
          payload.orientation || 'portrait',
          payload.pageSize || 'A4'
        );
      }
      notify(lang === 'vi' ? 'Đã xuất tệp PDF chuẩn phân trang thành công!' : 'Exported paginated PDF successfully!');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi xuất PDF');
    } finally {
      setBusyExport(false);
      setShowExportMenu(false);
    }
  };

  const exportDocument = async (format: 'docx' | 'pdf' | 'doc' | 'html' | 'md' | 'txt') => {
    setShowExportMenu(false);
    if (format === 'pdf') {
      await handleExportPdf();
      return;
    }
    if (format === 'docx') {
      setBusyExport(true);
      try {
        await exportWordToDocx(title, payload);
        notify(lang === 'vi' ? 'Đã xuất tệp Văn bản (.docx) chuẩn nguyên bản!' : 'Exported native .docx!');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Lỗi xuất .docx');
      } finally {
        setBusyExport(false);
      }
      return;
    }

    const safeName = sanitizeFilename(title, 'VinaOffice_Doc');
    const cssFont = resolveFontCss(payload.fontFamily);
    let blob: Blob;
    if (format === 'txt') {
      blob = new Blob([editorRef.current?.innerText || ''], { type: 'text/plain;charset=utf-8' });
    } else if (format === 'md') {
      const md = (payload.html || '')
        .replace(/<h1[^>]*>(.*?)<\/h1>/gi, '# $1\n\n')
        .replace(/<h2[^>]*>(.*?)<\/h2>/gi, '## $1\n\n')
        .replace(/<h3[^>]*>(.*?)<\/h3>/gi, '### $1\n\n')
        .replace(/<strong[^>]*>(.*?)<\/strong>/gi, '**$1**')
        .replace(/<em[^>]*>(.*?)<\/em>/gi, '*$1*')
        .replace(/<li[^>]*>(.*?)<\/li>/gi, '- $1\n')
        .replace(/<p[^>]*>(.*?)<\/p>/gi, '$1\n\n')
        .replace(/<[^>]+>/g, '');
      blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    } else if (format === 'doc') {
      const wordHtml = `<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'><title>${title}</title><style>body{font-family:${cssFont};line-height:${payload.lineSpacing || 1.6};}table{border-collapse:collapse;width:100%;}th,td{border:1px solid #cbd5e1;padding:6px;}</style></head><body>${buildPrintableHtml()}</body></html>`;
      blob = new Blob(['\ufeff', wordHtml], { type: 'application/msword;charset=utf-8' });
    } else {
      const fullHtml = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>${title}</title><style>body{max-width:820px;margin:40px auto;font-family:${cssFont};line-height:${payload.lineSpacing || 1.7};padding:0 24px;}table{border-collapse:collapse;width:100%;}th,td{border:1px solid #cbd5e1;padding:8px;}</style></head><body>${buildPrintableHtml()}</body></html>`;
      blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
    }
    downloadBlob(blob, `${safeName}.${format}`);
    notify(lang === 'vi' ? `Đã tải xuống ${safeName}.${format}` : `Downloaded ${safeName}.${format}`);
  };

  const runWordAi = async (forcedAction?: string) => {
    const actionToRun = forcedAction || aiAction;
    setAiAction(actionToRun);
    setAiLoading(true);
    setAiError('');
    try {
      const html = localWordAssist(
        actionToRun,
        aiPrompt || title,
        editorRef.current?.innerHTML || payload.html,
        aiLang,
        aiTone
      );
      setAiPreviewHtml(sanitizeDocumentHtml(html));
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Không thể xử lý văn bản');
    } finally {
      setAiLoading(false);
    }
  };

  const applyAiResult = (mode: 'insert' | 'replace') => {
    if (!aiPreviewHtml || !editorRef.current) return;
    if (mode === 'replace' || isBlankOrPlaceholderWordHtml(editorRef.current.innerHTML)) {
      editorRef.current.innerHTML = sanitizeDocumentHtml(aiPreviewHtml);
      syncFromDom();
    } else {
      editorRef.current.innerHTML = `${editorRef.current.innerHTML}<hr />${sanitizeDocumentHtml(aiPreviewHtml)}`;
      syncFromDom();
    }
    setAiPreviewHtml('');
  };

  const marginsCm = useMemo(() => resolveWordMarginsCm(payload), [payload.margins, payload.customMargins]);
  const CM_TO_PX = 37.8;
  const pageWidthCm =
    payload.orientation === 'landscape'
      ? payload.pageSize === 'A5'
        ? 21.0
        : payload.pageSize === 'Letter'
        ? 27.94
        : 29.7
      : payload.pageSize === 'A5'
      ? 14.8
      : payload.pageSize === 'Letter'
      ? 21.59
      : 21.0;

  const pageWidthPx = Math.round(pageWidthCm * CM_TO_PX);
  const pageHeightCm =
    payload.orientation === 'landscape'
      ? payload.pageSize === 'A5'
        ? 14.8
        : payload.pageSize === 'Letter'
        ? 21.59
        : 21.0
      : payload.pageSize === 'A5'
      ? 21.0
      : payload.pageSize === 'Letter'
      ? 27.94
      : 29.7;
  const pageHeightPx = Math.round(pageHeightCm * CM_TO_PX);
  const SHEET_GAP_PX = 36;
  const pageSizeSpecLabel = useMemo(() => {
    const dims =
      payload.pageSize === 'A5'
        ? payload.orientation === 'landscape'
          ? '210×148 mm'
          : '148×210 mm'
        : payload.pageSize === 'Letter'
        ? payload.orientation === 'landscape'
          ? '279×216 mm'
          : '216×279 mm'
        : payload.orientation === 'landscape'
        ? '297×210 mm'
        : '210×297 mm';
    const orientTxt = payload.orientation === 'landscape' ? (lang === 'vi' ? 'Ngang' : 'Landscape') : '';
    return `${payload.pageSize}${orientTxt ? ` ${orientTxt}` : ''} (${dims})`;
  }, [payload.pageSize, payload.orientation, lang]);

  // Unified Smart Non-Splitting Physical A5 / A4 / Letter Pagination Engine:
  // 1. Snaps every manual .word-page-break cleanly into the exact 36px sheet gap between physical pages.
  // 2. Automatically pushes charts, SVG diagrams, banners, tables, orphan headings, and colliding paragraphs
  //    past page seams so a divider bar NEVER slices across a chart, table, or line of text.
  // 3. Re-runs automatically when images finish loading or container resizes, with exact sheetStride page count.
  useEffect(() => {
    const editor = editorRef.current;
    const paper = pagePaperRef.current;
    if (!editor || !paper) return;

    let rafId = 0;

    const runPaginationLayout = () => {
      if (isRunningPaginationRef.current) return;
      isRunningPaginationRef.current = true;
      try {
        const isPrintLayout = (payload.viewMode || 'print') === 'print';
        const zoomFactor = Math.max(0.25, (payload.zoom || 100) / 100);
        const sheetStride = pageHeightPx + SHEET_GAP_PX;
        const pos = payload.pageNumberPosition || 'footer_right';
        const showNums = payload.showPageNumbers ?? true;
        const hasPrintHeader = Boolean(payload.headerText) || (showNums && pos.startsWith('header_'));
        const hasPrintFooter = Boolean(payload.footerText) || (showNums && pos.startsWith('footer_'));
        const minHeaderReserve = isPrintLayout && hasPrintHeader ? 64 : 28;
        const minFooterReserve = isPrintLayout && hasPrintFooter ? 76 : 36;
        const edStyle = window.getComputedStyle(editor);
        const topMarginPx = Math.max(
          minHeaderReserve,
          Math.round(parseFloat(edStyle.paddingTop) || marginsCm.top * CM_TO_PX)
        );
        const bottomMarginPx = Math.max(
          minFooterReserve,
          Math.round(parseFloat(edStyle.paddingBottom) || marginsCm.bottom * CM_TO_PX)
        );
        const usablePageH = Math.max(260, pageHeightPx - topMarginPx - bottomMarginPx);

        // Save plain-text caret offset if user is actively typing inside editor
        let savedCaretOffset: number | null = null;
        let didMutateLineSpacers = false;
        const activeSel = window.getSelection();
        if (
          document.activeElement === editor &&
          activeSel &&
          activeSel.rangeCount > 0 &&
          activeSel.anchorNode &&
          editor.contains(activeSel.anchorNode)
        ) {
          try {
            const preRange = document.createRange();
            preRange.selectNodeContents(editor);
            preRange.setEnd(activeSel.anchorNode, activeSel.anchorOffset);
            savedCaretOffset = preRange.toString().length;
          } catch {
            savedCaretOffset = null;
          }
        }

        // Step 1: Reset ALL previous runtime screen-only pagination spacers (top-level & nested)
        editor.querySelectorAll('.word-page-break, .word-section-break').forEach((node) => {
          const pb = node as HTMLElement;
          pb.style.marginTop = '';
          pb.style.marginBottom = '';
        });
        editor.querySelectorAll('[data-auto-page-push="1"]').forEach((node) => {
          const pushed = node as HTMLElement;
          const origMt = pushed.getAttribute('data-orig-mt');
          if (origMt) pushed.style.marginTop = origMt;
          else pushed.style.removeProperty('margin-top');
          pushed.removeAttribute('data-auto-page-push');
          pushed.removeAttribute('data-orig-mt');
        });
        editor.querySelectorAll('[data-auto-cell-push="1"]').forEach((node) => {
          const cell = node as HTMLElement;
          const origPt = cell.getAttribute('data-orig-pt');
          if (origPt) cell.style.paddingTop = origPt;
          else cell.style.removeProperty('padding-top');
          cell.removeAttribute('data-auto-cell-push');
          cell.removeAttribute('data-orig-pt');
        });
        const existingLineSpacers = editor.querySelectorAll('[data-auto-line-push="1"]');
        if (existingLineSpacers.length > 0) {
          didMutateLineSpacers = true;
          existingLineSpacers.forEach((node) => node.remove());
          editor.normalize();
        }

        const paperTop = paper.getBoundingClientRect().top;
        const occupiedSeams: number[] = [];

        const pushElementToNextPage = (el: HTMLElement, elTop: number, nextSheetContentStart: number) => {
          const delta = Math.round(nextSheetContentStart - elTop);
          if (delta > 6 && delta < pageHeightPx + SHEET_GAP_PX) {
            const origInlineMt = el.style.marginTop || '';
            const computedMt = parseFloat(window.getComputedStyle(el).marginTop) || 0;
            el.setAttribute('data-orig-mt', origInlineMt);
            el.setAttribute('data-auto-page-push', '1');
            el.style.marginTop = `${Math.round(computedMt + delta)}px`;
          }
        };

        // Line-level pagination inside any long paragraph / pasted block / bare text node
        // so text NEVER overlaps per-page Footer, Desk-Gap divider, or next page's Header!
        const paginateTallTextBlock = (containerEl: HTMLElement) => {
          if (!isPrintLayout) return;
          for (let pass = 0; pass < 10; pass++) {
            const walker = document.createTreeWalker(containerEl, NodeFilter.SHOW_TEXT, {
              acceptNode: (n) => {
                if (!n.nodeValue || !n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
                const p = n.parentElement;
                if (p && p.closest('[data-auto-line-push="1"], .word-page-break, .word-section-break, table, svg')) {
                  return NodeFilter.FILTER_REJECT;
                }
                return NodeFilter.FILTER_ACCEPT;
              },
            });

            let inserted = false;
            let textNode: Text | null = walker.nextNode() as Text | null;
            while (textNode) {
              const len = textNode.nodeValue?.length || 0;
              if (len > 0) {
                const fullRange = document.createRange();
                fullRange.selectNodeContents(textNode);
                const fullRect = fullRange.getBoundingClientRect();
                if (fullRect.height > 0) {
                  const fullTop = (fullRect.top - paperTop) / zoomFactor;
                  const fullBottom = (fullRect.bottom - paperTop) / zoomFactor;
                  const startPageIdx = Math.max(0, Math.floor(Math.max(0, fullTop) / sheetStride));
                  const sheetContentEnd = startPageIdx * sheetStride + pageHeightPx - bottomMarginPx;

                  if (fullBottom > sheetContentEnd + 1) {
                    // Binary search for the first character whose bottom crosses sheetContentEnd
                    let lo = 0;
                    let hi = len - 1;
                    let breakIdx = -1;
                    const probe = document.createRange();
                    while (lo <= hi) {
                      const mid = (lo + hi) >> 1;
                      probe.setStart(textNode, mid);
                      probe.setEnd(textNode, Math.min(len, mid + 1));
                      const r = probe.getBoundingClientRect();
                      const charBottom = r.height > 0 ? (r.bottom - paperTop) / zoomFactor : fullTop;
                      if (charBottom > sheetContentEnd + 1) {
                        breakIdx = mid;
                        hi = mid - 1;
                      } else {
                        lo = mid + 1;
                      }
                    }

                    if (breakIdx >= 0) {
                      const val = textNode.nodeValue || '';
                      // Snap backward to word boundary so we don't split a word mid-character
                      let splitAt = breakIdx;
                      while (splitAt > 0 && !/\s/.test(val[splitAt - 1])) {
                        splitAt -= 1;
                      }
                      if (splitAt === 0 && breakIdx > 0) {
                        splitAt = breakIdx;
                      }
                      probe.setStart(textNode, Math.min(len - 1, splitAt));
                      probe.setEnd(textNode, Math.min(len, splitAt + 1));
                      const splitRect = probe.getBoundingClientRect();
                      const lineTop = (splitRect.top - paperTop) / zoomFactor;
                      const targetPageIdx = Math.max(
                        startPageIdx,
                        Math.floor(Math.max(0, lineTop) / sheetStride)
                      );
                      const nextSheetContentStart = (targetPageIdx + 1) * sheetStride + topMarginPx;
                      const pushPx = Math.round(nextSheetContentStart - lineTop);

                      if (pushPx > 8 && pushPx < pageHeightPx + SHEET_GAP_PX) {
                        const spacer = document.createElement('span');
                        spacer.setAttribute('data-auto-line-push', '1');
                        spacer.setAttribute('contenteditable', 'false');
                        spacer.style.display = 'block';
                        spacer.style.height = `${pushPx}px`;
                        spacer.style.lineHeight = '0';
                        spacer.style.pointerEvents = 'none';
                        spacer.style.userSelect = 'none';
                        if (splitAt > 0 && splitAt < len) {
                          const afterNode = textNode.splitText(splitAt);
                          afterNode.parentNode?.insertBefore(spacer, afterNode);
                        } else {
                          textNode.parentNode?.insertBefore(spacer, textNode);
                        }
                        didMutateLineSpacers = true;
                        inserted = true;
                        break;
                      }
                    }
                  }
                }
              }
              textNode = walker.nextNode() as Text | null;
            }
            if (!inserted) break;
          }
        };

        const isExpandableContainer = (el: HTMLElement): boolean => {
          const tag = el.tagName;
          if (!/^(DIV|SECTION|ARTICLE|MAIN|UL|OL)$/.test(tag)) return false;
          if (
            el.classList.contains('word-visual-banner') ||
            el.classList.contains('word-chart-figure') ||
            el.classList.contains('word-diagram-block') ||
            el.classList.contains('word-kpi-grid') ||
            el.classList.contains('word-cover-page')
          ) {
            return false;
          }
          const cs = window.getComputedStyle(el);
          // Horizontal flex / grid rows (e.g., signature + red stamp + QR row) must stay intact as one atomic block
          if (
            (cs.display === 'flex' || cs.display === 'inline-flex') &&
            (cs.flexDirection === 'row' || cs.flexDirection === 'row-reverse')
          ) {
            return false;
          }
          if (cs.display === 'grid' || cs.display === 'inline-grid') {
            return false;
          }
          const blockKids = Array.from(el.children).filter((c) =>
            /^(DIV|P|H[1-6]|TABLE|UL|OL|LI|FIGURE|BLOCKQUOTE|PRE|SECTION|ARTICLE|HR)$/.test(c.tagName)
          );
          return blockKids.length >= 2 || (blockKids.length === 1 && el.children.length === 1);
        };

        const paginateTableRows = (tableEl: HTMLElement) => {
          const rows = Array.from(tableEl.querySelectorAll(':scope > tbody > tr, :scope > tr')) as HTMLElement[];
          for (let rIdx = 0; rIdx < rows.length; rIdx++) {
            const tr = rows[rIdx];
            const rect = tr.getBoundingClientRect();
            const rowH = rect.height / zoomFactor;
            if (rowH <= 1 || rowH > usablePageH * 0.85) continue;
            const rowTop = (rect.top - paperTop) / zoomFactor;
            const pageIdx = Math.max(0, Math.floor(Math.max(0, rowTop) / sheetStride));
            const sheetStart = pageIdx * sheetStride;
            const sheetContentStart = sheetStart + topMarginPx;
            const sheetContentEnd = sheetStart + pageHeightPx - bottomMarginPx;
            const nextSheetContentStart = (pageIdx + 1) * sheetStride + topMarginPx;

            if (rowTop <= sheetContentStart + 24) continue;
            if (rowTop >= sheetContentEnd - 4 || rowTop + rowH > sheetContentEnd + 2) {
              const delta = Math.round(nextSheetContentStart - rowTop);
              if (delta > 6 && delta < pageHeightPx) {
                const cells = Array.from(tr.children) as HTMLElement[];
                cells.forEach((cell) => {
                  const origPt = cell.style.paddingTop || '';
                  const compPt = parseFloat(window.getComputedStyle(cell).paddingTop) || 0;
                  cell.setAttribute('data-orig-pt', origPt);
                  cell.setAttribute('data-auto-cell-push', '1');
                  cell.style.paddingTop = `${Math.round(compPt + delta)}px`;
                });
              }
            }
          }
        };

        // Step 2: Recursive walk that respects manual breaks, atomic visual/signature blocks,
        // nested container wrappers (like approval cards/sections), lists, long pasted paragraphs, and multi-page tables.
        const walkBlocks = (parentEl: HTMLElement, depth = 0) => {
          if (depth > 5) return;
          const nodes = Array.from(parentEl.children) as HTMLElement[];
          for (let i = 0; i < nodes.length; i++) {
            const el = nodes[i];
            if (el.getAttribute('data-auto-line-push') === '1') continue;
            const isManualBreak =
              el.classList.contains('word-page-break') || el.classList.contains('word-section-break');

            if (isManualBreak) {
              if (!isPrintLayout) {
                el.style.marginTop = '16px';
                el.style.marginBottom = '16px';
                continue;
              }
              const curTop = (el.getBoundingClientRect().top - paperTop) / zoomFactor;
              const pageIdx = Math.max(0, Math.floor(Math.max(0, curTop) / sheetStride));
              const targetSeamTop = pageIdx * sheetStride + pageHeightPx;
              const pushDown = Math.max(8, Math.round(targetSeamTop - curTop));
              el.style.marginTop = `${pushDown}px`;
              el.style.marginBottom = `${topMarginPx}px`;
              const label =
                lang === 'vi'
                  ? `✂ Hết Trang ${pageIdx + 1} · ${pageSizeSpecLabel} ── Trang ${pageIdx + 2} · Nhấn đúp để xóa`
                  : `✂ End of Page ${pageIdx + 1} · ${pageSizeSpecLabel} ── Page ${pageIdx + 2} · Double-click to remove`;
              el.setAttribute('data-break-label', label);
              if (!occupiedSeams.includes(pageIdx)) occupiedSeams.push(pageIdx);
              continue;
            }

            if (!isPrintLayout) continue;

            const rect = el.getBoundingClientRect();
            const elH = rect.height / zoomFactor;
            if (elH <= 1) continue;

            const elTop = (rect.top - paperTop) / zoomFactor;
            const pageIdx = Math.max(0, Math.floor(Math.max(0, elTop) / sheetStride));
            const sheetStart = pageIdx * sheetStride;
            const sheetContentStart = sheetStart + topMarginPx;
            const sheetContentEnd = sheetStart + pageHeightPx - bottomMarginPx;
            const nextSheetContentStart = (pageIdx + 1) * sheetStride + topMarginPx;
            const crossesSeam = elTop + elH > sheetContentEnd + 2 || elTop >= sheetContentEnd - 4;
            const alreadyNearTop = elTop <= sheetContentStart + 44;

            // If a container wrapper (e.g., approval sheet card, section wrapper, long list) spans past the seam,
            // descend inside it so individual inner blocks break cleanly!
            if (crossesSeam && isExpandableContainer(el)) {
              const styleAttr = (el.getAttribute('style') || '').toLowerCase();
              const wantsKeepTogether =
                styleAttr.includes('break-inside:avoid') ||
                styleAttr.includes('break-inside: avoid') ||
                styleAttr.includes('page-break-inside:avoid') ||
                styleAttr.includes('page-break-inside: avoid');

              if (wantsKeepTogether && !alreadyNearTop && elH <= usablePageH * 0.85) {
                pushElementToNextPage(el, elTop, nextSheetContentStart);
                continue;
              }
              walkBlocks(el, depth + 1);
              continue;
            }

            // Tall tables that start near the top of a page or exceed 1 page: paginate row-by-row
            if (el.tagName === 'TABLE' && crossesSeam && (alreadyNearTop || elH > usablePageH * 0.9)) {
              paginateTableRows(el);
              continue;
            }

            const isHeading = /^H[1-4]$/.test(el.tagName);
            const hasVisualChild = Boolean(el.querySelector('svg, img, canvas'));
            const styleAttr = (el.getAttribute('style') || '').toLowerCase();
            const cs = window.getComputedStyle(el);
            const isFlexOrGrid =
              cs.display === 'flex' ||
              cs.display === 'inline-flex' ||
              cs.display === 'grid' ||
              cs.display === 'inline-grid';

            const isAtomic =
              el.tagName === 'FIGURE' ||
              el.tagName === 'TABLE' ||
              el.tagName === 'BLOCKQUOTE' ||
              el.tagName === 'PRE' ||
              hasVisualChild ||
              isFlexOrGrid ||
              styleAttr.includes('break-inside') ||
              el.classList.contains('word-visual-banner') ||
              el.classList.contains('word-chart-figure') ||
              el.classList.contains('word-diagram-block') ||
              el.classList.contains('word-kpi-grid') ||
              el.classList.contains('word-callout') ||
              el.classList.contains('word-exec-summary') ||
              el.classList.contains('word-cover-page');

            // If a non-atomic text block (e.g., long pasted <p>/<div>/<li>) crosses the footer/header seam
            // AND is either tall (>260px) or already near the top of its page, paginate it cleanly LINE-BY-LINE!
            if (crossesSeam && !isAtomic && !isHeading && (alreadyNearTop || elH > 260)) {
              paginateTallTextBlock(el);
              continue;
            }

            // Never push an atomic leaf element that is already near the top of its page
            if (alreadyNearTop) continue;

            let shouldPush = false;
            if (isHeading) {
              // Keep heading with at least 110px of following content (prevents orphan headings)
              if (elTop + elH + 110 > sheetContentEnd) shouldPush = true;
            } else if (isAtomic) {
              // Keep charts, SVG diagrams, signature+stamp+QR rows, banners, KPI strips, and tables intact
              if (elH <= usablePageH * 0.94 && crossesSeam) {
                shouldPush = true;
              }
            } else {
              // Keep short/medium paragraphs intact so page seam NEVER slices across text
              if (elTop >= sheetContentEnd - 4 || (elH <= 260 && elTop + elH > sheetContentEnd + 2)) {
                shouldPush = true;
              }
            }

            if (shouldPush) {
              pushElementToNextPage(el, elTop, nextSheetContentStart);
            }
          }
        };

        walkBlocks(editor, 0);

        // Also protect bare direct text nodes inside editor (e.g. raw text pasted without <p> wrappers)
        if (isPrintLayout) {
          const hasBareText = Array.from(editor.childNodes).some(
            (n) => n.nodeType === Node.TEXT_NODE && Boolean(n.nodeValue?.trim())
          );
          if (hasBareText) {
            paginateTallTextBlock(editor);
          }
        }

        // Restore caret seamlessly if line-level spacers mutated any text node
        if (didMutateLineSpacers && savedCaretOffset !== null && document.activeElement === editor) {
          try {
            const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
            let remaining = savedCaretOffset;
            let node: Text | null = walker.nextNode() as Text | null;
            let targetNode: Text | null = null;
            let targetOffset = 0;
            while (node) {
              const len = node.nodeValue?.length || 0;
              if (remaining <= len) {
                targetNode = node;
                targetOffset = remaining;
                break;
              }
              remaining -= len;
              targetNode = node;
              targetOffset = len;
              node = walker.nextNode() as Text | null;
            }
            if (targetNode && activeSel) {
              const restored = document.createRange();
              restored.setStart(targetNode, targetOffset);
              restored.collapse(true);
              activeSel.removeAllRanges();
              activeSel.addRange(restored);
            }
          } catch {
            // ignore caret restore edge cases
          }
        }

        // Step 3: Measure exact bottom across all visible blocks so totalPages never clips pushed content
        let maxContentBottom = pageHeightPx;
        const allCandidates = Array.from(editor.querySelectorAll('*')) as HTMLElement[];
        if (allCandidates.length === 0) {
          maxContentBottom = pageHeightPx;
        } else {
          for (let i = allCandidates.length - 1; i >= 0; i--) {
            const c = allCandidates[i];
            if (c.getAttribute('data-auto-line-push') === '1') continue;
            const r = c.getBoundingClientRect();
            if (r.height <= 0 && !c.classList.contains('word-page-break')) continue;
            const bottomRel = (r.bottom - paperTop) / zoomFactor + bottomMarginPx;
            if (bottomRel > maxContentBottom) maxContentBottom = bottomRel;
          }
        }

        const finalH = Math.max(pageHeightPx, Math.round(maxContentBottom));
        setMeasuredPaperHeight((prev) => (Math.abs(prev - finalH) > 4 ? finalH : prev));
        setManualBreakSeams((prev) =>
          prev.length === occupiedSeams.length && prev.every((v, idx) => v === occupiedSeams[idx])
            ? prev
            : occupiedSeams
        );
      } finally {
        isRunningPaginationRef.current = false;
      }
    };

    const schedule = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(runPaginationLayout);
    };

    schedule();

    // Re-layout when any banner/embedded image finishes decoding
    const imgs = Array.from(editor.querySelectorAll('img'));
    imgs.forEach((img) => {
      if (!img.complete) img.addEventListener('load', schedule, { once: true });
    });

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        if (!isRunningPaginationRef.current) schedule();
      });
      ro.observe(editor);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      imgs.forEach((img) => img.removeEventListener('load', schedule));
      ro?.disconnect();
    };
  }, [
    payload.html,
    payload.pageSize,
    payload.orientation,
    payload.margins,
    payload.customMargins,
    payload.viewMode,
    payload.lineSpacing,
    payload.columns,
    payload.zoom,
    payload.headerText,
    payload.footerText,
    payload.showPageNumbers,
    payload.pageNumberPosition,
    payload.differentFirstPage,
    pageHeightPx,
    marginsCm.top,
    marginsCm.bottom,
    pageSizeSpecLabel,
    lang,
  ]);

  const isPrintLayoutView = (payload.viewMode || 'print') === 'print';
  const pageNumPos = payload.pageNumberPosition || 'footer_right';
  const showPageNums = payload.showPageNumbers ?? true;
  const hasPerPageHeader = Boolean(payload.headerText) || (showPageNums && pageNumPos.startsWith('header_'));
  const hasPerPageFooter = Boolean(payload.footerText) || (showPageNums && pageNumPos.startsWith('footer_'));
  const effectiveTopPadPx =
    payload.viewMode === 'draft'
      ? 24
      : Math.max(isPrintLayoutView && hasPerPageHeader ? 64 : 28, Math.round(marginsCm.top * CM_TO_PX));
  const effectiveBottomPadPx =
    payload.viewMode === 'draft'
      ? 24
      : Math.max(isPrintLayoutView && hasPerPageFooter ? 76 : 36, Math.round(marginsCm.bottom * CM_TO_PX));

  const sheetStridePx = pageHeightPx + SHEET_GAP_PX;
  const heightBasedPages = Math.max(1, Math.ceil(Math.max(1, measuredPaperHeight - 28) / sheetStridePx));
  const totalPages = Math.max(1, stats.manualBreaks + 1, heightBasedPages);
  const snappedTotalPaperHeightPx = isPrintLayoutView
    ? totalPages * pageHeightPx + Math.max(0, totalPages - 1) * SHEET_GAP_PX
    : pageHeightPx;

  // Split document HTML into discrete physical A5/A4/Letter pages for Two-Page Spread View
  const splitSpreadPages = useMemo(() => {
    const raw = payload.html || '<p></p>';
    const parts = raw.split(/<div[^>]*class="[^"]*(?:word-page-break|word-section-break)[^"]*"[^>]*>[\s\S]*?<\/div>/gi);
    const cleaned = parts.map((p) => p.trim() || '<p>&nbsp;</p>');
    return cleaned.length > 0 ? cleaned : ['<p>&nbsp;</p>'];
  }, [payload.html]);

  // Track active page & keep Top Horizontal + Left Vertical Rulers pixel-aligned across ALL pages & zoom levels
  useEffect(() => {
    const scroller = paperScrollRef.current;
    if (!scroller) return;
    let rafId = 0;

    const measureRulers = () => {
      const zoomFactor = (payload.zoom || 100) / 100;
      const scaledPageH = Math.max(200, sheetStridePx * zoomFactor);
      const next = Math.min(totalPages, Math.max(1, Math.floor((scroller.scrollTop + scaledPageH * 0.35) / scaledPageH) + 1));
      setCurrentPage((prev) => (prev === next ? prev : next));

      const paperEl = pagePaperRef.current;
      const hRailEl = hRulerRailRef.current;
      const vRailEl = vRulerRailRef.current;
      if (!paperEl) return;
      const paperRect = paperEl.getBoundingClientRect();
      if (paperRect.width <= 0) return;

      const nextLeft = hRailEl ? Math.round((paperRect.left - (hRailEl.getBoundingClientRect().left + 28)) * 10) / 10 : null;
      const nextWidth = Math.round(paperRect.width * 10) / 10;
      const nextTop = vRailEl ? Math.round((paperRect.top - vRailEl.getBoundingClientRect().top) * 10) / 10 : 24;

      setRulerMetrics((prev) =>
        prev.leftPx === nextLeft && prev.widthPx === nextWidth && prev.topPx === nextTop
          ? prev
          : { leftPx: nextLeft, widthPx: nextWidth, topPx: nextTop }
      );
    };

    const scheduleMeasure = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(measureRulers);
    };

    scheduleMeasure();
    scroller.addEventListener('scroll', scheduleMeasure, { passive: true });
    window.addEventListener('resize', scheduleMeasure);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleMeasure) : null;
    if (ro) {
      ro.observe(scroller);
      if (pagePaperRef.current) ro.observe(pagePaperRef.current);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      scroller.removeEventListener('scroll', scheduleMeasure);
      window.removeEventListener('resize', scheduleMeasure);
      ro?.disconnect();
    };
  }, [
    sheetStridePx,
    payload.zoom,
    payload.pageSize,
    payload.orientation,
    payload.viewMode,
    payload.showRuler,
    totalPages,
    showOutline,
    showDocTabsSidebar,
    showSplitRef,
    showAiPanel,
    splitView,
  ]);

  const scrollToPage = (targetPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, targetPage));
    setCurrentPage(clamped);
    const scroller = paperScrollRef.current;
    if (!scroller) return;
    const manualBreakEls = editorRef.current?.querySelectorAll('.word-page-break, .word-section-break');
    if (clamped === 1) {
      scroller.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (manualBreakEls && manualBreakEls.length >= clamped - 1 && stats.manualBreaks + 1 === totalPages) {
      const targetEl = manualBreakEls[clamped - 2] as HTMLElement;
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    const zoomFactor = (payload.zoom || 100) / 100;
    const targetTop = Math.max(0, (clamped - 1) * sheetStridePx * zoomFactor);
    scroller.scrollTo({ top: targetTop, behavior: 'smooth' });
  };

  const applySmartZoom = (mode: 'fit_width' | 'fit_page') => {
    const scroller = paperScrollRef.current;
    if (!scroller) return;
    if (mode === 'fit_width') {
      const availW = Math.max(360, scroller.clientWidth - 72);
      const pct = Math.max(55, Math.min(150, Math.round((availW / pageWidthPx) * 100)));
      onChange({ ...payload, zoom: pct });
    } else {
      const availH = Math.max(360, scroller.clientHeight - 72);
      const pct = Math.max(50, Math.min(130, Math.round((availH / pageHeightPx) * 100)));
      onChange({ ...payload, zoom: pct });
    }
  };

  const maxWClass =
    payload.orientation === 'landscape'
      ? payload.pageSize === 'A5'
        ? 'max-w-[794px]'
        : payload.pageSize === 'Letter'
        ? 'max-w-[1056px]'
        : 'max-w-[1123px]'
      : payload.pageSize === 'A5'
      ? 'max-w-[559px]'
      : payload.pageSize === 'Letter'
      ? 'max-w-[816px]'
      : 'max-w-[794px]';

  const effectivePageColor = eyeCareOn ? 'eye_green' : payload.pageColor;
  const pageBgClass =
    effectivePageColor === 'eye_green'
      ? 'bg-[#E3EDCD] text-[#1f2e1d]'
      : effectivePageColor === 'ivory'
      ? 'bg-[#FDFBF5] text-stone-900'
      : effectivePageColor === 'sky'
      ? 'bg-[#F3F8FF] text-slate-900'
      : effectivePageColor === 'sepia'
      ? 'bg-[#F7EFE1] text-[#3B2F2F]'
      : effectivePageColor === 'dark'
      ? 'bg-slate-900 text-slate-100'
      : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100';

  const pageBorderClass =
    payload.pageBorder === 'thin'
      ? 'border-2 border-slate-800 dark:border-slate-300'
      : payload.pageBorder === 'double'
      ? 'border-4 border-double border-blue-900 dark:border-blue-400'
      : payload.pageBorder === 'dashed'
      ? 'border-2 border-dashed border-slate-600 dark:border-slate-400'
      : payload.pageBorder === 'ornate'
      ? 'border-[6px] border-double border-amber-700 ring-1 ring-inset ring-amber-400/60 shadow-lg'
      : payload.pageBorder === 'shadow'
      ? 'border border-slate-300 shadow-2xl'
      : 'border border-slate-200 dark:border-slate-800 shadow-sm';

  const activeFontValue =
    payload.fontFamily === 'sans'
      ? 'Plus Jakarta Sans'
      : payload.fontFamily === 'serif'
      ? 'Lora'
      : payload.fontFamily === 'mono'
      ? 'JetBrains Mono'
      : payload.fontFamily || 'Plus Jakarta Sans';

  const ribbonTabs: { id: RibbonTab; vi: string; en: string }[] = [
    { id: 'home', vi: 'Chính', en: 'Home' },
    { id: 'insert', vi: 'Chèn', en: 'Insert' },
    { id: 'design', vi: 'Mẫu', en: 'Design' },
    { id: 'layout', vi: 'Trang', en: 'Layout' },
    { id: 'references', vi: 'Mục lục', en: 'Refs' },
    { id: 'mailings', vi: 'Trộn thư', en: 'Mail' },
    { id: 'review', vi: 'Duyệt', en: 'Review' },
    { id: 'view', vi: 'Xem', en: 'View' },
    { id: 'help', vi: 'Hỗ trợ', en: 'Help' },
  ];

  // Microsoft Word "Tell me what you want to do" Quick Command Search Actions
  const tellMeActions = useMemo(
    () => [
      { label: 'Chèn Bảng 4×4 (Table)', kw: 'bang table chen', run: () => insertTable(4, 4) },
      { label: 'Chèn Chữ Nghệ thuật (WordArt)', kw: 'wordart chu nghe thuat', run: () => setShowWordArtModal(true) },
      { label: 'Chèn SmartArt Pro (Sơ đồ tổ chức / Quy trình)', kw: 'smartart so do', run: () => setSmartArtChartTab('smartart') },
      { label: 'Chèn Biểu đồ Word (Cột / Đường / Tròn)', kw: 'bieu do chart', run: () => setSmartArtChartTab('chart') },
      { label: 'Chèn Textbox có 8 nút kéo giãn', kw: 'textbox hop van ban', run: () => insertTextbox('rect') },
      { label: 'Ký tay điện tử & Đóng dấu Mộc đỏ', kw: 'ky tay moc dau signature stamp', run: () => setShowSignStampModal(true) },
      { label: 'Chèn Trang bìa chuyên nghiệp (Cover Page)', kw: 'trang bia cover page', run: () => setShowCoverPageModal(true) },
      { label: 'Chèn Công thức Toán học (Equation)', kw: 'cong thuc toan equation', run: () => setShowEquationModal(true) },
      { label: 'Đoạn văn & Tab chấm ... (Paragraph & Tabs)', kw: 'doan van tab cham paragraph', run: () => setShowParagraphModal(true) },
      { label: 'Quản lý Trích dẫn & Tài liệu tham khảo (APA/TCVN)', kw: 'trich dan citation bibliography', run: () => setShowCitationModal(true) },
      { label: 'Tạo Phong bì & Nhãn dán (Envelopes & Labels)', kw: 'phong bi nhan dan envelope label', run: () => setEnvelopeModalTab('envelope') },
      { label: 'Trộn thư từ Excel (Mail Merge)', kw: 'tron thu mail merge', run: () => setShowMailMergeModal(true) },
      { label: 'Kiểm tra Chính tả & Ngữ pháp (Spelling)', kw: 'chinh ta ngu phap spelling grammar', run: () => setProofingModalTab('proofing') },
      { label: 'Tra Từ điển Đồng nghĩa (Thesaurus)', kw: 'dong nghia thesaurus tu dien', run: () => setProofingModalTab('thesaurus') },
      { label: 'Dịch nhanh văn bản (Translate)', kw: 'dich translate ngon ngu', run: () => setProofingModalTab('translate') },
      { label: 'AI Copilot chuẩn hóa Nghị định 30 & Tóm tắt', kw: 'ai copilot nd30 tom tat', run: () => setShowWord365Copilot(true) },
      { label: 'Kiểm tra Chuẩn tài liệu (Document Inspector)', kw: 'inspector kiem tra chuan accessibility', run: () => setShowInspectorModal(true) },
      { label: 'Đọc tập trung (Focus Mode / Immersive Reader)', kw: 'doc tap trung focus mode read', run: () => setShowImmersiveReader(true) },
      { label: 'Chia đôi màn hình (Split View)', kw: 'chia doi split view', run: () => setSplitView((v) => !v) },
      { label: 'Bật/Tắt Thanh Điều hướng 3-in-1 (Navigation Pane)', kw: 'dieu huong muc luc navigation', run: () => setShowOutline((v) => !v) },
      { label: 'Quản lý Lớp đối tượng (Selection Pane)', kw: 'selection pane lop arrange', run: () => setShowSelectionPane((v) => !v) },
      { label: 'Lịch sử Phiên bản & Khôi phục (Version History)', kw: 'lich su phien ban version history', run: () => setShowVersionHistory(true) },
      { label: 'Thống kê từ & Thuộc tính tệp (Word Count)', kw: 'thong ke tu word count properties', run: () => setShowWordCountModal(true) },
      { label: 'Gõ tắt AutoCorrect (/chxh, /ngay...)', kw: 'go tat autocorrect', run: () => setShowAutoCorrectModal(true) },
      { label: 'Xem trước khi in & Canh lề (Print Preview)', kw: 'in print preview le', run: () => setBackstageTab('print') },
      { label: 'Xuất tệp Văn bản (.DOCX)', kw: 'xuat docx export', run: () => exportDocument('docx') },
      { label: 'Đọc số tiền thành chữ Tiếng Việt (125.000.000 → chữ)', kw: 'doc so tien thanh chu vnd', run: () => setVnUtilityTab('number_words') },
      { label: 'Chuyển mã Font TCVN3 / VNI ↔ Unicode', kw: 'chuyen ma font tcvn3 vni unicode', run: () => setVnUtilityTab('font_convert') },
      { label: 'Tiện ích Văn bản (Bỏ dấu, Chuẩn hóa, Xóa trùng, Sắp xếp)', kw: 'tien ich van ban bo dau chuan hoa', run: () => setVnUtilityTab('text_tools') },
      { label: 'OCR Trích xuất chữ & bảng từ Ảnh / PDF scan vào Word', kw: 'ocr anh pdf scan trich xuat', run: () => setShowOcrModal(true) },
      { label: 'Bảng tính Mini tự tính công thức trong Word (=SUM, =B2*C2)', kw: 'bang tinh mini cong thuc sum bao gia', run: () => setShowMiniFormulaModal(true) },
      { label: 'Kho 52 Biểu mẫu Hành chính – Kế toán – Nhân sự – Hợp đồng', kw: 'kho 52 bieu mau hop dong don tu bang luong', run: () => setShowTemplateLib50(true) },
      { label: 'Trình Ký số + Mộc dấu + Mã QR Xác thực → Xuất PDF', kw: 'ky so qr xac thuc moc dau pdf', run: () => setShowDigitalSignQrModal(true) },
      { label: 'So sánh 2 Văn bản Song song (Side-by-Side Sync Scroll)', kw: 'so sanh song song sync scroll diff', run: () => setShowSideCompareModal(true) },
      { label: 'Ghi chú dán (Sticky Notes) & Bộ đếm Pomodoro / Focus Mode', kw: 'ghi chu dan sticky notes pomodoro focus', run: () => { setShowStickyNotes(true); setShowPomodoroBar(true); } },
      { label: 'Chèn Hình khối (Insert Shapes — 24 hình chuẩn Word)', kw: 'chen hinh khoi insert shapes mui ten ngoi sao', run: () => setShowShapesModal(true) },
      { label: 'Vẽ Sơ đồ Tổ chức (Org Chart) & Lưu đồ Quy trình (Flowchart)', kw: 'so do to chuc org chart flowchart luu do', run: () => setShowDiagramModal(true) },
      { label: 'PDF Studio — Gộp, Tách, Xoay, Watermark & PDF sang Ảnh', kw: 'pdf studio gop tach xoay watermark', run: () => setShowPdfStudioModal(true) },
      { label: 'Tạo Mã QR Thanh toán VietQR (Napas) & Mã Vạch Barcode', kw: 'vietqr qr chuyen khoan ngan hang barcode ma vach', run: () => setShowVietQrModal(true) },
      { label: 'Tính Lương Gross ↔ Net · Ngày công · Lãi vay & Khấu hao', kw: 'tinh luong gross net bhxh thue tncn ngay cong lai vay khau hao', run: () => setShowVnCalcModal(true) },
      { label: 'Sổ Danh bạ Đối tác CRM Mini & Tự động điền Hợp đồng', kw: 'danh ba doi tac crm auto fill hop dong khach hang', run: () => setShowCrmModal(true) },
      { label: 'Che mờ Bảo mật (Redaction ẩn CCCD, SĐT, Email, STK)', kw: 'che mo bao mat redact cccd sdt email an thong tin', run: () => setShowRedactionModal(true) },
      { label: 'Ký nháy từng trang & Sổ Cấp số Công văn Tự động tăng', kw: 'ky nhay cap so cong van tu dong', run: () => setShowInitialsNumberingModal(true) },
      { label: 'Tạo Báo giá / Hóa đơn / Phiếu thu-chi (+ Đọc tiền & VietQR)', kw: 'bao gia hoa don phieu thu phieu chi doc tien vietqr', run: () => setShowInvoiceModal(true) },
      { label: 'Chuyển đổi bảng mã Tiếng Việt (TCVN3 / VNI ↔ Unicode) & Dấu thanh', kw: 'tcvn3 vni unicode chuyen ma font dau thanh oa uy', run: () => setShowVnEncodingModal(true) },
      { label: 'Xưởng tạo Con dấu điện tử (Dấu tròn Công ty & Dấu vuông Sao y/Khẩn)', kw: 'con dau tron vuong sao y ban chinh da thu tien khan mat', run: () => setShowStampStudioModal(true) },
      { label: 'So sánh 2 phiên bản văn bản Word (Redline Compare từng từ)', kw: 'so sanh redline compare diff hop dong', run: () => setShowRedlineCompareModal(true) },
      { label: 'Gõ tắt cụm văn bản nhanh (/quochieu, /chuky, /stk — Text Expander)', kw: 'go tat snippets text expander mau nhanh', run: () => setShowSnippetsModal(true) },
      { label: 'Khóa / Mở khóa file mật bằng mã hóa AES-256-GCM (.vina.enc)', kw: 'khoa mat khau ma hoa aes 256 bao mat file', run: () => setShowAesVaultModal(true) },
    ],
    []
  );

  const filteredTellMe = useMemo(() => {
    const q = tellMeQuery.trim().toLowerCase();
    if (!q) return tellMeActions.slice(0, 8);
    return tellMeActions.filter(
      (a) => a.label.toLowerCase().includes(q) || a.kw.toLowerCase().includes(q)
    ).slice(0, 10);
  }, [tellMeQuery, tellMeActions]);

  return (
    <div className="flex flex-col flex-1 min-h-0 w-full max-w-full overflow-x-hidden bg-slate-100 dark:bg-slate-950 relative">
      {/* Toast feedback */}
      {toastMsg && (
        <div className="no-print fixed bottom-12 right-5 z-50 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium shadow-lg border border-slate-700">
          {toastMsg}
        </div>
      )}

      {/* Deep Focus Mode Floating Exit Pill */}
      {deepFocusMode && (
        <button
          type="button"
          onClick={() => setDeepFocusMode(false)}
          className="no-print fixed top-3 right-5 z-50 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900/90 hover:bg-slate-800 text-white text-xs font-semibold shadow-lg border border-slate-700"
        >
          <Focus className="w-3.5 h-3.5 text-emerald-400" />
          <span>{lang === 'vi' ? 'Thoát Chế độ Tập trung (Hiện thanh công cụ)' : 'Exit Focus Mode'}</span>
        </button>
      )}

      {/* Compact Smart Ribbon Wrapper: Hover-to-Reveal + Pin (Neo) + Auto-Hide on Type */}
      <div
        className="no-print relative shrink-0 z-[45]"
        onMouseEnter={handleRibbonZoneEnter}
        onMouseLeave={handleRibbonZoneLeave}
      >
      {/* Authentic VinaDoc Blue Ribbon Tab Bar — Compact & Hover-Triggered */}
      <div className={`no-print ${deepFocusMode ? 'hidden' : 'flex'} items-center justify-between gap-1.5 px-2 sm:px-3 pt-1 bg-[#2B579A] text-white shrink-0 relative z-[60]`}>
        <div className="flex items-center gap-0.5 overflow-x-auto no-scrollbar min-w-0 flex-1">
          {/* Quick Access Toolbar (Undo / Redo / Page Break — always accessible on every Ribbon tab!) */}
          <div
            onMouseDown={(e) => e.preventDefault()}
            className="hidden md:flex items-center gap-0.5 mr-1.5 pb-1 pr-1.5 border-r border-white/20 shrink-0"
          >
            <button
              type="button"
              onClick={handleUndo}
              disabled={!historyMeta.canUndo}
              title={
                lang === 'vi'
                  ? `Hoàn tác (Ctrl+Z) · ${historyMeta.undoCount} bước`
                  : `Undo (Ctrl+Z) · ${historyMeta.undoCount} steps`
              }
              className="flex items-center gap-0.5 px-1.5 py-1 rounded bg-white/10 hover:bg-white/25 disabled:opacity-35 disabled:cursor-not-allowed text-white text-[11px] font-semibold"
            >
              <Undo2 className="w-3.5 h-3.5" />
              {historyMeta.undoCount > 0 && <span className="hidden sm:inline text-[10px] font-mono opacity-90">{historyMeta.undoCount}</span>}
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={!historyMeta.canRedo}
              title={
                lang === 'vi'
                  ? `Làm lại (Ctrl+Y) · ${historyMeta.redoCount} bước`
                  : `Redo (Ctrl+Y) · ${historyMeta.redoCount} steps`
              }
              className="flex items-center gap-0.5 px-1.5 py-1 rounded bg-white/10 hover:bg-white/25 disabled:opacity-35 disabled:cursor-not-allowed text-white text-[11px] font-semibold"
            >
              <Redo2 className="w-3.5 h-3.5" />
              {historyMeta.redoCount > 0 && <span className="hidden sm:inline text-[10px] font-mono opacity-90">{historyMeta.redoCount}</span>}
            </button>
            <button
              type="button"
              onClick={() => insertStandardPageBreak('page')}
              title={lang === 'vi' ? `Ngắt 1 trang tiêu chuẩn ${pageSizeSpecLabel} (Ctrl+Enter)` : 'Insert Standard Page Break (Ctrl+Enter)'}
              className="hidden sm:inline-flex p-1 rounded bg-white/10 hover:bg-white/25 text-white"
            >
              <SeparatorHorizontal className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Authentic Microsoft Word FILE Backstage Tab */}
          <button
            type="button"
            onClick={() => setBackstageTab('new')}
            className="px-2.5 sm:px-3.5 py-1.5 mr-1 text-xs font-bold rounded-t-md bg-[#1B3E74] hover:bg-[#142F59] text-white transition-colors whitespace-nowrap shrink-0"
          >
            {lang === 'vi' ? 'Tệp' : 'File'}
          </button>

          {ribbonTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onMouseEnter={() => {
                if (ribbonCollapsed && !ribbonPinned) {
                  setRibbonTab(tab.id);
                  setRibbonHoverOpen(true);
                }
              }}
              onClick={() => {
                if (ribbonTab === tab.id && !ribbonCollapsed && ribbonPinned) {
                  setMobileToolsOpen((v) => !v);
                } else {
                  setRibbonTab(tab.id);
                  setMobileToolsOpen(true);
                  setRibbonCollapsed(false);
                  setRibbonHoverOpen(false);
                }
              }}
              onDoubleClick={toggleManualRibbonCollapse}
              title={lang === 'vi' ? 'Rê chuột để xem nhanh · Bấm để mở · Nhấp đúp hoặc Ctrl+F1 để thu gọn' : 'Hover to preview · Click to open · Double-click or Ctrl+F1 to collapse'}
              className={`px-2 py-1 text-[11.5px] font-semibold rounded-t-md transition-colors whitespace-nowrap shrink-0 ${
                ribbonTab === tab.id && isRibbonVisible
                  ? 'bg-slate-50 dark:bg-slate-900 text-[#2B579A] dark:text-blue-400'
                  : 'text-blue-100 hover:bg-white/10 hover:text-white'
              }`}
            >
              {lang === 'vi' ? tab.vi : tab.en}
            </button>
          ))}

        </div>

        {/* Always-Visible Quick Action Search (outside overflow-x-auto so it never clips!) */}
        <div className="relative pb-1 hidden lg:block shrink-0">
          <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-white/15 focus-within:bg-white focus-within:text-slate-900 text-blue-100 transition-colors w-32 xl:w-40">
            <Lightbulb className="w-3.5 h-3.5 shrink-0 text-amber-300" />
            <input
              value={tellMeQuery}
              onFocus={() => setTellMeOpen(true)}
              onBlur={() => setTimeout(() => setTellMeOpen(false), 180)}
              onChange={(e) => {
                setTellMeQuery(e.target.value);
                setTellMeOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && filteredTellMe[0]) {
                  filteredTellMe[0].run();
                  setTellMeQuery('');
                  setTellMeOpen(false);
                }
              }}
              placeholder={lang === 'vi' ? 'Tìm lệnh...' : 'Search...'}
              className="bg-transparent text-[11px] outline-none w-full min-w-0 placeholder:text-blue-100/85 focus:placeholder:text-slate-400"
            />
          </div>
          {tellMeOpen && (
            <div className="absolute right-0 top-full mt-1 w-80 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl py-1.5 z-[120] max-h-72 overflow-y-auto">
              <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Lệnh nhanh VinaDoc (Nhấn Enter để chạy)
              </div>
              {filteredTellMe.length === 0 ? (
                <div className="px-3 py-3 text-xs text-slate-400">Không thấy lệnh phù hợp...</div>
              ) : (
                filteredTellMe.map((act) => (
                  <button
                    key={act.label}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      act.run();
                      setTellMeQuery('');
                      setTellMeOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 text-xs hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2 font-medium"
                  >
                    <Lightbulb className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span className="truncate">{act.label}</span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Clean, Non-Overlapping Right Action Cluster */}
        <div className="flex items-center gap-1 pb-1 pl-1.5 border-l border-white/15 shrink-0">
          <button
            type="button"
            onClick={() => setShowNd30CheckerModal(true)}
            className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-bold whitespace-nowrap bg-rose-500/90 hover:bg-rose-500 text-white transition-colors shadow-2xs shrink-0"
            title={
              lang === 'vi'
                ? 'Kiểm định điểm thể thức Nghị định 30/2020/NĐ-CP & Chuẩn hóa 1 chạm'
                : 'Decree 30/2020/ND-CP Compliance Grader & 1-Click Formatter'
            }
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>NĐ30</span>
          </button>
          <button
            type="button"
            onClick={() => setShowVinaDocApexModal(true)}
            className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-bold whitespace-nowrap bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors shadow-2xs shrink-0"
            title={
              lang === 'vi'
                ? 'VinaDoc Apex: Rà soát Số–Chữ, Che mờ Bảo mật, Biến sang Slide/Sheet, Thẻ Điều khoản & Dịch Song ngữ'
                : 'VinaDoc Apex: Cross-Check, Smart Redaction, Doc to Slide/Sheet, Clause Q&A & Bilingual Mirror'
            }
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>Apex</span>
          </button>
          <div className="relative shrink-0">
            <button
              ref={proMenuBtnRef}
              type="button"
              onClick={() => {
                setShowExportMenu(false);
                setShowGoogleProMenu((prev) => {
                  const next = !prev;
                  if (next && proMenuBtnRef.current) {
                    const rect = proMenuBtnRef.current.getBoundingClientRect();
                    const isMobile = window.innerWidth < 640;
                    const menuW = 296;
                    const clampedLeft = Math.max(12, Math.min(window.innerWidth - menuW - 12, rect.right - menuW));
                    setProMenuAnchor({ top: Math.min(window.innerHeight - 160, rect.bottom + 6), left: clampedLeft, isMobile });
                  }
                  return next;
                });
              }}
              className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold whitespace-nowrap transition-colors ${
                showGoogleProMenu ? 'bg-white text-[#2B579A]' : 'bg-white/15 hover:bg-white/25 text-white'
              }`}
              title={lang === 'vi' ? 'VinaDoc Pro: Radar Pháp chế, Biến Thông minh, Smart Chips, Tabs & Đề xuất' : 'VinaDoc Pro Suite'}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Pro</span>
              <ChevronDown className="w-3 h-3 shrink-0" />
            </button>
            {showGoogleProMenu && (
              <>
                <div
                  className="fixed inset-0 z-[119] bg-slate-950/20 sm:bg-transparent"
                  onClick={() => setShowGoogleProMenu(false)}
                />
                <div
                  style={
                    proMenuAnchor && !proMenuAnchor.isMobile
                      ? { top: `${proMenuAnchor.top}px`, left: `${proMenuAnchor.left}px`, width: '296px' }
                      : { top: `${Math.max(88, (proMenuAnchor?.top ?? 96))}px` }
                  }
                  className="fixed inset-x-3 sm:inset-x-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl py-1.5 z-[120] text-slate-800 dark:text-slate-100 text-xs max-h-[74vh] overflow-y-auto"
                >
                  <div className="px-3 py-1.5 flex items-center justify-between border-b border-slate-100 dark:border-slate-800 sm:hidden">
                    <span className="text-xs font-extrabold text-blue-700 dark:text-blue-400">VinaDoc Pro</span>
                    <button
                      type="button"
                      onClick={() => setShowGoogleProMenu(false)}
                      className="p-1 rounded-md text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                    {lang === 'vi' ? 'VinaDoc Apex & Pro Max · Pháp chế & Tự động hóa' : 'VinaDoc Apex & Pro Max'}
                  </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowGoogleProMenu(false);
                    setShowVinaDocApexModal(true);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-amber-50 dark:hover:bg-slate-800 flex items-center gap-2 font-bold text-amber-700 dark:text-amber-300"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>{lang === 'vi' ? 'Apex AI: Rà soát Số–Chữ, Che mờ, Biến Slide/Sheet & Dịch' : 'Apex AI: Cross-Check, Redact, Doc→Slide & Translate'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowGoogleProMenu(false);
                    setShowVinaDocProMaxModal(true);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2 font-semibold text-blue-700 dark:text-blue-300"
                >
                  <Scale className="w-3.5 h-3.5 shrink-0" />
                  <span>{lang === 'vi' ? 'Radar Pháp chế, Biến Thông minh & Kho Điều khoản' : 'Legal Radar, Smart Fields & Clauses'}</span>
                </button>
                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {lang === 'vi' ? 'Smart Canvas & Cộng tác nhanh' : 'Smart Canvas & Quick Panels'}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowGoogleProMenu(false);
                    setShowSmartChipsModal(true);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2"
                >
                  <AtSign className="w-3.5 h-3.5 text-blue-600" />
                  <span>{lang === 'vi' ? 'Chèn @ Smart Chips & Khối thông minh' : 'Insert @ Smart Chips'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowGoogleProMenu(false);
                    setShowDocTabsSidebar((v) => !v);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center justify-between"
                >
                  <span className="flex items-center gap-2">
                    <Layers className="w-3.5 h-3.5 text-indigo-600" />
                    <span>{lang === 'vi' ? `Tab tài liệu con (${resolvedDocTabs.length})` : `Document Tabs (${resolvedDocTabs.length})`}</span>
                  </span>
                  <span className={`font-bold ${showDocTabsSidebar ? 'text-emerald-600' : 'text-slate-400'}`}>
                    {showDocTabsSidebar ? 'MỞ' : 'ẨN'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowGoogleProMenu(false);
                    setShowSuggestingDrawer((v) => !v);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center justify-between"
                >
                  <span className="flex items-center gap-2">
                    <FileDiff className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{lang === 'vi' ? 'Chế độ Đề xuất chỉnh sửa (Suggesting)' : 'Suggesting Mode'}</span>
                  </span>
                  <span className={`font-bold ${showSuggestingDrawer || payload.suggestingMode ? 'text-emerald-600' : 'text-slate-400'}`}>
                    {showSuggestingDrawer || payload.suggestingMode ? 'BẬT' : 'TẮT'}
                  </span>
                </button>
                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {lang === 'vi' ? 'Bộ công cụ VinaDoc Pro' : 'VinaDoc Pro Suite'}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowGoogleProMenu(false);
                    setShowCoverPickerModal(true);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
                  <span>{lang === 'vi' ? 'Ảnh bìa tràn viền (Cover Image)' : 'Cover Image'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowGoogleProMenu(false);
                    setShowCustomBlocksModal(true);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2"
                >
                  <BookmarkPlus className="w-3.5 h-3.5 text-indigo-600" />
                  <span>{lang === 'vi' ? 'Lưu & Chèn Khối dựng sẵn cá nhân' : 'Custom Building Blocks'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowGoogleProMenu(false);
                    setShowFormalApprovalModal(true);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{lang === 'vi' ? 'Phê duyệt Chính thức & Ký số (eSign)' : 'Approvals & eSignature'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowGoogleProMenu(false);
                    setShowActivityModal(true);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2"
                >
                  <Activity className="w-3.5 h-3.5 text-violet-600" />
                  <span>{lang === 'vi' ? 'Thống kê Người xem (Activity Dashboard)' : 'Activity Dashboard'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowGoogleProMenu(false);
                    setShowNamedVersionsModal(true);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2"
                >
                  <History className="w-3.5 h-3.5 text-amber-600" />
                  <span>{lang === 'vi' ? 'Mốc Lịch sử Đặt tên & So sánh Diff' : 'Named Versions & Compare'}</span>
                </button>
                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                <button
                  type="button"
                  onClick={() => {
                    onChange({ ...payload, collapsibleHeadingsEnabled: !payload.collapsibleHeadingsEnabled });
                    setShowGoogleProMenu(false);
                    notify(
                      !payload.collapsibleHeadingsEnabled
                        ? 'Đã bật Thu gọn Tiêu đề (bấm vào H1/H2/H3 để gấp/mở chương)!'
                        : 'Đã tắt Thu gọn Tiêu đề.'
                    );
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center justify-between"
                >
                  <span>{lang === 'vi' ? 'Thu gọn Chương theo Tiêu đề (H1–H3)' : 'Collapsible Headings'}</span>
                  <span className={`font-bold ${payload.collapsibleHeadingsEnabled ? 'text-emerald-600' : 'text-slate-400'}`}>
                    {payload.collapsibleHeadingsEnabled ? 'BẬT' : 'TẮT'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = !(payload.autoMarkdownEnabled ?? true);
                    onChange({ ...payload, autoMarkdownEnabled: next });
                    setShowGoogleProMenu(false);
                    notify(next ? 'Đã bật Auto-Markdown trực tiếp!' : 'Đã tắt Auto-Markdown.');
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center justify-between"
                >
                  <span>{lang === 'vi' ? 'Tự động định dạng Markdown (#, **, [])' : 'Auto-Markdown Live'}</span>
                  <span className={`font-bold ${(payload.autoMarkdownEnabled ?? true) ? 'text-emerald-600' : 'text-slate-400'}`}>
                    {(payload.autoMarkdownEnabled ?? true) ? 'BẬT' : 'TẮT'}
                  </span>
                </button>
                <div className="px-3 py-1.5 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const md = htmlToCleanMarkdown(editorRef.current?.innerHTML ?? payload.html);
                      navigator.clipboard?.writeText(md).catch(() => {});
                      setShowGoogleProMenu(false);
                      notify(lang === 'vi' ? 'Đã sao chép toàn bài dạng Markdown!' : 'Copied as Markdown!');
                    }}
                    className="flex-1 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] font-semibold text-center"
                  >
                    Copy MD
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setShowGoogleProMenu(false);
                      try {
                        const txt = await navigator.clipboard.readText();
                        if (txt.trim()) {
                          insertHtmlAtCursor(markdownToCleanHtml(txt));
                          notify(lang === 'vi' ? 'Đã dán & chuyển Markdown thành định dạng!' : 'Pasted Markdown!');
                        }
                      } catch {
                        notify(lang === 'vi' ? 'Trình duyệt chặn đọc Clipboard — hãy dùng Ctrl+V.' : 'Clipboard blocked.');
                      }
                    }}
                    className="flex-1 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] font-semibold text-center"
                  >
                    Paste MD
                  </button>
                </div>
                <div className="px-3 py-1.5 flex items-center justify-between gap-1 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-[11px] text-slate-500">{lang === 'vi' ? 'Thả Reaction:' : 'React:'}</span>
                  <div className="flex items-center gap-1">
                    {['👍', '👀', '🎉', '❤️', '⚠️'].map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => {
                          insertHtmlAtCursor(
                            `&nbsp;<span data-vina-chip="reaction" data-emoji="${em}" data-count="1" contenteditable="false" title="Bấm để cộng cảm xúc" style="display:inline-flex;align-items:center;gap:3px;padding:1px 7px;border-radius:6px;background:#f8fafc;border:1px solid #cbd5e1;font-size:12px;font-weight:700;cursor:pointer;user-select:none;">${em} 1</span>&nbsp;`
                          );
                          setShowGoogleProMenu(false);
                        }}
                        className="w-6 h-6 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-sm flex items-center justify-center"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {lang === 'vi' ? 'Cộng tác Nâng cao & Điều hướng' : 'Advanced Collaboration & Navigation'}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowGoogleProMenu(false);
                    setShowStrictClauseDrawer((v) => !v);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2"
                >
                  <Lock className="w-3.5 h-3.5 text-rose-600" />
                  <span>{lang === 'vi' ? 'Khóa đoạn Strict Lock & Duyệt Điều khoản' : 'Strict Lock & Clause Approval'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowGoogleProMenu(false);
                    setShowNavigatorDrawer((v) => !v);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2"
                >
                  <Compass className="w-3.5 h-3.5 text-indigo-600" />
                  <span>{lang === 'vi' ? 'Cây Điều hướng Navigator Pro' : 'Navigator Pro Tree'}</span>
                </button>
              </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowVoiceBar((v) => !v)}
            className={`flex items-center gap-1 px-1.5 py-1 rounded text-[11px] font-semibold whitespace-nowrap transition-colors shrink-0 ${
              showVoiceBar ? 'bg-red-500 text-white' : 'bg-white/15 hover:bg-white/25 text-white'
            }`}
            title={lang === 'vi' ? 'Nói viết chữ (Voice Dictation)' : 'Voice Dictation'}
          >
            <Mic className="w-3.5 h-3.5 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setBackstageTab('print')}
            className="hidden xl:flex items-center gap-1 px-1.5 py-1 rounded bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold whitespace-nowrap shrink-0"
            title={lang === 'vi' ? 'Xem trước khi in & Canh lề (Ctrl+P)' : 'Print Preview & Page Setup'}
          >
            <Printer className="w-3.5 h-3.5 shrink-0" />
          </button>

          <div className="relative">
            <button
              ref={exportMenuBtnRef}
              type="button"
              disabled={busyExport}
              onClick={() => {
                setShowGoogleProMenu(false);
                setShowExportMenu((prev) => {
                  const next = !prev;
                  if (next && exportMenuBtnRef.current) {
                    const rect = exportMenuBtnRef.current.getBoundingClientRect();
                    const isMobile = window.innerWidth < 640;
                    const menuW = 264;
                    const clampedLeft = Math.max(12, Math.min(window.innerWidth - menuW - 12, rect.right - menuW));
                    setExportMenuAnchor({ top: Math.min(window.innerHeight - 160, rect.bottom + 6), left: clampedLeft, isMobile });
                  }
                  return next;
                });
              }}
              className="flex items-center gap-1 px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-semibold rounded bg-white text-[#2B579A] hover:bg-blue-50 whitespace-nowrap"
            >
              {busyExport ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{t(lang, 'export')}</span>
              <span className="sm:hidden">{lang === 'vi' ? 'Xuất' : 'Export'}</span>
              <ChevronDown className="w-3 h-3" />
            </button>
            {showExportMenu && (
              <>
                <div
                  className="fixed inset-0 z-[119] bg-slate-950/20 sm:bg-transparent"
                  onClick={() => setShowExportMenu(false)}
                />
                <div
                  style={
                    exportMenuAnchor && !exportMenuAnchor.isMobile
                      ? { top: `${exportMenuAnchor.top}px`, left: `${exportMenuAnchor.left}px`, width: '264px' }
                      : { top: `${Math.max(88, exportMenuAnchor?.top ?? 96)}px` }
                  }
                  className="fixed inset-x-3 sm:inset-x-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl py-1.5 z-[120] text-slate-800 dark:text-slate-100 max-h-[74vh] overflow-y-auto"
                >
                <button type="button" onClick={() => exportDocument('docx')} className="w-full text-left px-3 py-2 text-xs hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center justify-between font-semibold text-blue-700 dark:text-blue-400">
                  <span>Tài liệu chuẩn (.docx)</span>
                  <span className="text-[10px] opacity-75">Chuẩn gốc</span>
                </button>
                <button type="button" onClick={() => exportDocument('pdf')} className="w-full text-left px-3 py-2 text-xs hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center justify-between font-semibold text-emerald-700 dark:text-emerald-400">
                  <span>Xuất PDF trực tiếp (.pdf)</span>
                  <span className="text-[10px] opacity-75">In ấn</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setShowExportMenu(false);
                    setBusyExport(true);
                    try {
                      const currentHtml = editorRef.current?.innerHTML ?? payload.html;
                      await exportWordHybridPdf(title || 'VinaOffice_Word', { ...payload, html: currentHtml }, resolveFontCss(payload.fontFamily));
                      notify(lang === 'vi' ? 'Đã xuất Hybrid PDF thông minh (mở lại vào VinaOffice vẫn sửa được 100%)!' : 'Exported Hybrid Editable PDF!');
                    } finally {
                      setBusyExport(false);
                    }
                  }}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-cyan-50 dark:hover:bg-slate-800 flex items-center justify-between font-semibold text-cyan-700 dark:text-cyan-400"
                >
                  <span>{lang === 'vi' ? 'Hybrid PDF sửa lại được (.pdf)' : 'Hybrid Editable PDF (.pdf)'}</span>
                  <span className="text-[10px] opacity-75">Sửa lại 100%</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowExportMenu(false);
                    setShowLongImageModal(true);
                  }}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-indigo-50 dark:hover:bg-slate-800 flex items-center justify-between font-semibold text-indigo-700 dark:text-indigo-400"
                >
                  <span>{lang === 'vi' ? 'Xuất Ảnh Dài gửi Zalo (.png)' : 'Export Long Image (.png)'}</span>
                  <span className="text-[10px] opacity-75">Mobile</span>
                </button>
                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                <button type="button" onClick={() => exportDocument('doc')} className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800">
                  Word 97-2003 (.doc)
                </button>
                <button type="button" onClick={() => exportDocument('html')} className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800">
                  Web Document (.html)
                </button>
                <button type="button" onClick={() => exportDocument('md')} className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800">
                  Markdown (.md)
                </button>
                <button type="button" onClick={() => exportDocument('txt')} className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800">
                  Plain Text (.txt)
                </button>
              </div>
              </>
            )}
          </div>

          <div className="inline-flex items-center rounded bg-white/10 p-0.5 gap-0.5 shrink-0">
            <button
              type="button"
              onClick={toggleRibbonPin}
              title={
                ribbonPinned
                  ? lang === 'vi'
                    ? 'Đang neo thanh công cụ cố định (bấm để bỏ neo)'
                    : 'Ribbon pinned (click to unpin)'
                  : lang === 'vi'
                  ? 'Neo / Ghim thanh công cụ cố định'
                  : 'Pin ribbon open'
              }
              aria-label="Neo thanh công cụ"
              className={`hidden md:inline-flex items-center justify-center p-1 rounded transition-colors ${
                ribbonPinned
                  ? 'bg-amber-400 text-slate-950 shadow-xs'
                  : 'hover:bg-white/20 text-white/90'
              }`}
            >
              {ribbonPinned ? <Pin className="w-3.5 h-3.5" /> : <PinOff className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={toggleAutoCollapseRibbon}
              title={
                lang === 'vi'
                  ? `Tự ẩn khi gõ (${autoCollapseRibbon && !ribbonPinned ? 'Đang bật' : 'Đang tắt'}) — rê chuột lên tab để hiện lại`
                  : 'Auto-hide ribbon while typing'
              }
              aria-label="Tự ẩn khi gõ"
              className={`hidden md:inline-flex items-center justify-center p-1 rounded transition-colors ${
                autoCollapseRibbon && !ribbonPinned
                  ? 'bg-emerald-500 text-white'
                  : 'hover:bg-white/20 text-white/90'
              }`}
            >
              <Focus className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={toggleManualRibbonCollapse}
              title={
                isRibbonVisible
                  ? lang === 'vi'
                    ? 'Thu gọn thanh Ribbon (Ctrl+F1)'
                    : 'Collapse Ribbon (Ctrl+F1)'
                  : lang === 'vi'
                  ? 'Mở thanh Ribbon (Ctrl+F1)'
                  : 'Show Ribbon (Ctrl+F1)'
              }
              aria-label="Thu gọn / Mở Ribbon"
              className={`inline-flex items-center justify-center p-1 rounded transition-colors ${
                ribbonCollapsed && !ribbonHoverOpen
                  ? 'bg-sky-400 text-slate-950'
                  : 'hover:bg-white/20 text-white/90'
              }`}
            >
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isRibbonVisible ? 'rotate-180' : ''}`} />
            </button>
          </div>

          {onShareLink && (
            <button
              type="button"
              onClick={onShareLink}
              title={lang === 'vi' ? 'Sao chép đường dẫn chia sẻ VinaDoc' : 'Copy share link'}
              className="inline-flex items-center gap-1 px-1.5 py-1 rounded bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold whitespace-nowrap shrink-0"
            >
              <Link2 className="w-3.5 h-3.5 shrink-0" />
            </button>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              title={lang === 'vi' ? 'Đóng tài liệu đang mở' : 'Close current document'}
              aria-label={lang === 'vi' ? 'Đóng tài liệu đang mở' : 'Close current document'}
              className="inline-flex items-center justify-center p-1 rounded bg-rose-500/90 hover:bg-rose-600 text-white shrink-0 transition-colors"
            >
              <X className="w-3.5 h-3.5 shrink-0" />
            </button>
          )}
        </div>
      </div>

      {/* Ribbon Collapsible/Floating Drawer Container (Shows ALL contents compactly; floats on hover without shifting document!) */}
      <div
        className={`${
          !isRibbonVisible
            ? 'hidden'
            : isRibbonFloatingPreview
            ? 'md:absolute md:top-full md:left-0 md:right-0 md:z-50 md:shadow-2xl md:border-b-2 md:border-blue-500/40 bg-white dark:bg-slate-900'
            : 'relative'
        }`}
      >
      {/* 1-Tap Contextual Quick Action Strip (Compact single-row) */}
      <div
        onMouseDown={(e) => e.preventDefault()}
        className="no-print flex items-center gap-1 px-2 sm:px-3 py-0.5 bg-white dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 overflow-x-auto no-scrollbar shrink-0"
      >
        <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 whitespace-nowrap shrink-0 pr-0.5">
          {lang === 'vi' ? 'Nhanh:' : 'Quick:'}
        </span>
        {onCreatePptDoc && (
          <button
            type="button"
            onClick={() => setProToolModal('doc_to_slide')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-orange-50 dark:bg-orange-950/50 hover:bg-orange-100 dark:hover:bg-orange-900/60 text-orange-700 dark:text-orange-300 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors"
            title={lang === 'vi' ? 'Chuyển văn bản này thành bộ Slide VinaSlide trong 1 chạm' : 'Convert this document to VinaSlide'}
          >
            <Presentation className="w-3.5 h-3.5 shrink-0" />
            <span>{lang === 'vi' ? '→ VinaSlide' : '→ VinaSlide'}</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setShowSignStampModal(true)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors"
        >
          <Stamp className="w-3.5 h-3.5 shrink-0" />
          <span>{lang === 'vi' ? 'Ký & Đóng dấu' : 'Sign & Stamp'}</span>
        </button>
        <button
          type="button"
          onClick={() => setProToolModal('approval_share')}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors"
        >
          <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
          <span>{lang === 'vi' ? 'Trình ký' : 'Send for Approval'}</span>
        </button>
        <button
          type="button"
          onClick={() => setShowReadAloudBar((v) => !v)}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
            showReadAloudBar
              ? 'bg-blue-600 text-white'
              : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
          }`}
        >
          <Volume2 className="w-3.5 h-3.5 shrink-0" />
          <span>{lang === 'vi' ? 'Đọc to' : 'Read Aloud'}</span>
        </button>
        <button
          type="button"
          onClick={() => setShowVoiceBar((v) => !v)}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
            showVoiceBar
              ? 'bg-blue-600 text-white'
              : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
          }`}
        >
          <Mic className="w-3.5 h-3.5 shrink-0" />
          <span>{lang === 'vi' ? 'Nói để viết' : 'Dictate'}</span>
        </button>
        <button
          type="button"
          onClick={() => setShowTrackDrawer((v) => !v)}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
            showTrackDrawer
              ? 'bg-amber-600 text-white'
              : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
          }`}
        >
          <FileDiff className="w-3.5 h-3.5 shrink-0" />
          <span>
            {lang === 'vi' ? 'Theo dõi sửa' : 'Track Changes'}
            {(payload.trackedChanges || []).filter((c) => c.status === 'pending').length > 0 &&
              ` (${(payload.trackedChanges || []).filter((c) => c.status === 'pending').length})`}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setShowSmartChipsModal(true)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors"
        >
          <AtSign className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
          <span>{lang === 'vi' ? 'Smart Blocks (@)' : 'Smart Blocks'}</span>
        </button>
        <button
          type="button"
          onClick={() => setShowImmersiveReader(true)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors"
        >
          <BookOpen className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
          <span>{lang === 'vi' ? 'Đọc tập trung' : 'Focus Reader'}</span>
        </button>
        {onOpenVinaUltra && (
          <>
            <button
              type="button"
              onClick={() => onOpenVinaUltra('hybridpdf')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              <Layers className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>{lang === 'vi' ? 'Hybrid PDF & Style' : 'Hybrid PDF'}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenVinaUltra('mindmap')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              <GitBranch className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <span>MindMap</span>
            </button>
          </>
        )}
      </div>

      {/* Compact Grouped Ribbon Toolbar — Full Content Visible (md:flex-wrap md:overflow-visible), Ultra-Compact Density */}
      <div
        onMouseDown={(e) => {
          const tag = ((e.target as HTMLElement)?.tagName || '').toUpperCase();
          if (tag !== 'INPUT' && tag !== 'SELECT' && tag !== 'TEXTAREA' && tag !== 'OPTION') {
            e.preventDefault();
          }
        }}
        className={`word-ribbon-tray no-print ${
          mobileToolsOpen ? 'flex' : 'hidden md:flex'
        } flex-nowrap md:flex-wrap items-stretch gap-x-1.5 gap-y-1 px-2 sm:px-2.5 py-1 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shrink-0 relative z-40 overflow-x-auto md:overflow-visible no-scrollbar`}
      >
        {ribbonTab === 'home' && (
          <>
            {/* Group 1: Clipboard (Compact) */}
            <div className="flex flex-col justify-between pr-2 border-r border-slate-200 dark:border-slate-700 shrink-0">
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const txt = await navigator.clipboard.readText();
                      if (txt) exec('insertText', txt);
                    } catch {
                      exec('paste');
                    }
                  }}
                  className="flex flex-col items-center justify-center px-1.5 py-0.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                  title="Paste (Ctrl+V)"
                >
                  <Clipboard className="w-3.5 h-3.5 text-amber-600" />
                  <span className="text-[9.5px] leading-tight">{lang === 'vi' ? 'Dán' : 'Paste'}</span>
                </button>
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center gap-0.5">
                    <button type="button" onClick={() => exec('cut')} className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200" title="Cut (Ctrl+X)">
                      <Scissors className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => exec('copy')} className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200" title="Copy (Ctrl+C)">
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleUndo}
                      disabled={!historyMeta.canUndo}
                      className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-35 disabled:cursor-not-allowed"
                      title={lang === 'vi' ? `Hoàn tác (Ctrl+Z · ${historyMeta.undoCount} bước)` : `Undo (Ctrl+Z)`}
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleRedo}
                      disabled={!historyMeta.canRedo}
                      className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-35 disabled:cursor-not-allowed"
                      title={lang === 'vi' ? `Làm lại (Ctrl+Y · ${historyMeta.redoCount} bước)` : `Redo (Ctrl+Y)`}
                    >
                      <Redo2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={toggleFormatPainter}
                    onDoubleClick={() => captureFormatBrush(true)}
                    title={
                      lang === 'vi'
                        ? 'Bấm 1 lần: Quét định dạng 1 lần · Bấm đúp: Khóa quét nhiều lần liên tiếp (Esc để tắt)'
                        : 'Click once: apply once · Double-click: lock multi-apply (Esc to stop)'
                    }
                    className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium ${
                      formatBrushLocked
                        ? 'bg-amber-500 text-white ring-2 ring-amber-300'
                        : formatBrush
                        ? 'bg-blue-600 text-white'
                        : 'hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <Paintbrush className="w-3 h-3" />
                    <span>
                      {formatBrushLocked
                        ? lang === 'vi'
                          ? 'Khóa chổi (Esc)'
                          : 'Locked (Esc)'
                        : lang === 'vi'
                        ? 'Chổi định dạng'
                        : 'Format Painter'}
                    </span>
                  </button>
                </div>
              </div>
              <div className="text-[10px] text-center text-slate-400 mt-1">Clipboard</div>
            </div>

            {/* Group 2: Font (2-row Microsoft Word style with Live Active Format Highlight) */}
            <div className="flex flex-col justify-between pr-2.5 border-r border-slate-200 dark:border-slate-700 shrink-0">
              <div className="space-y-1">
                <div className="flex items-center gap-1">
                  <select
                    aria-label="Font Family"
                    value={activeFontValue}
                    onChange={(e) => applyFontFamily(e.target.value)}
                    className="h-7 px-1.5 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 w-36"
                  >
                    <optgroup label={lang === 'vi' ? 'Không chân (Sans)' : 'Sans-serif'}>
                      {OFFICE_FONTS.filter((f) => f.category === 'sans').map((f) => (
                        <option key={f.id} value={f.id}>{f.label}</option>
                      ))}
                    </optgroup>
                    <optgroup label={lang === 'vi' ? 'Có chân & Công văn (Serif)' : 'Serif'}>
                      {OFFICE_FONTS.filter((f) => f.category === 'serif').map((f) => (
                        <option key={f.id} value={f.id}>{f.label}</option>
                      ))}
                    </optgroup>
                    <optgroup label={lang === 'vi' ? 'Chữ viết tay' : 'Script'}>
                      {OFFICE_FONTS.filter((f) => f.category === 'script').map((f) => (
                        <option key={f.id} value={f.id}>{f.label}</option>
                      ))}
                    </optgroup>
                    <optgroup label="Monospace">
                      {OFFICE_FONTS.filter((f) => f.category === 'mono').map((f) => (
                        <option key={f.id} value={f.id}>{f.label}</option>
                      ))}
                    </optgroup>
                  </select>

                  <select
                    aria-label="Font Size"
                    value={selectedFontSize}
                    onChange={(e) => applyFontSizePt(Number(e.target.value))}
                    className="h-7 px-1 text-xs font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 w-14"
                  >
                    {FONT_SIZES.map((sz) => (
                      <option key={sz} value={sz}>{sz}</option>
                    ))}
                  </select>

                  <button type="button" onClick={() => applyFontSizePt(selectedFontSize + 2)} className="px-1.5 h-7 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200" title="Increase Font Size">
                    A↑
                  </button>
                  <button type="button" onClick={() => applyFontSizePt(selectedFontSize - 2)} className="px-1.5 h-7 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200" title="Decrease Font Size">
                    A↓
                  </button>

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowColorMenu(showColorMenu === 'case' ? null : 'case')}
                      className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                      title={lang === 'vi' ? 'Đổi kiểu chữ Hoa / Thường' : 'Change Case'}
                    >
                      <CaseSensitive className="w-3.5 h-3.5" />
                    </button>
                    {showColorMenu === 'case' && (
                      <div className="absolute left-0 top-full mt-1 w-40 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg py-1 z-50 text-xs">
                        <button type="button" onClick={() => applyTextCase('sentence')} className="w-full text-left px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800">Viết hoa đầu câu</button>
                        <button type="button" onClick={() => applyTextCase('lower')} className="w-full text-left px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800">chữ thường</button>
                        <button type="button" onClick={() => applyTextCase('upper')} className="w-full text-left px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800">CHỮ IN HOA</button>
                        <button type="button" onClick={() => applyTextCase('title')} className="w-full text-left px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800">Viết Hoa Từng Từ</button>
                      </div>
                    )}
                  </div>

                  <button type="button" onClick={() => exec('removeFormat')} className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200" title="Clear All Formatting">
                    <Eraser className="w-3.5 h-3.5 text-rose-500" />
                  </button>
                </div>

                <div className="flex items-center gap-0.5">
                  <button type="button" onClick={() => exec('bold')} className={`p-1.5 rounded ${activeFormats.bold ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 ring-1 ring-blue-300' : 'hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'}`} title="Bold (Ctrl+B)"><Bold className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => exec('italic')} className={`p-1.5 rounded ${activeFormats.italic ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 ring-1 ring-blue-300' : 'hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'}`} title="Italic (Ctrl+I)"><Italic className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => exec('underline')} className={`p-1.5 rounded ${activeFormats.underline ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 ring-1 ring-blue-300' : 'hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'}`} title="Underline (Ctrl+U)"><Underline className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => exec('strikeThrough')} className={`p-1.5 rounded ${activeFormats.strike ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 ring-1 ring-blue-300' : 'hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'}`} title="Strikethrough"><Strikethrough className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => exec('subscript')} className={`p-1.5 rounded ${activeFormats.sub ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 ring-1 ring-blue-300' : 'hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'}`} title="Subscript"><Subscript className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => exec('superscript')} className={`p-1.5 rounded ${activeFormats.sup ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 ring-1 ring-blue-300' : 'hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'}`} title="Superscript"><Superscript className="w-3.5 h-3.5" /></button>

                  <div className="relative ml-1">
                    <button type="button" onClick={() => setShowColorMenu(showColorMenu === 'bg' ? null : 'bg')} className="px-1.5 py-0.5 rounded bg-yellow-200 text-slate-900 text-[11px] font-bold" title="Highlight">ab</button>
                    {showColorMenu === 'bg' && (
                      <div className="absolute left-0 top-full mt-1 p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg grid grid-cols-4 gap-1.5 z-50 w-36">
                        {HIGHLIGHT_COLORS.map((c) => (
                          <button key={c} type="button" onClick={() => { exec('hiliteColor', c); setShowColorMenu(null); }} className="w-6 h-5 rounded border border-slate-300" style={{ backgroundColor: c === 'transparent' ? '#ffffff' : c }} />
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="relative ml-1">
                    <button type="button" onClick={() => setShowColorMenu(showColorMenu === 'text' ? null : 'text')} className="px-1.5 py-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-xs font-extrabold border-b-2 border-red-600 text-slate-800 dark:text-slate-100" title="Font Color">A</button>
                    {showColorMenu === 'text' && (
                      <div className="absolute left-0 top-full mt-1 p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg grid grid-cols-6 gap-1.5 z-50 w-44">
                        {TEXT_COLORS.map((c) => (
                          <button key={c} type="button" onClick={() => { exec('foreColor', c); setShowColorMenu(null); }} className="w-5 h-5 rounded-full border border-slate-300" style={{ backgroundColor: c }} />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="text-[10px] text-center text-slate-400 mt-1">Font</div>
            </div>

            {/* Group 3: Paragraph (2-row Microsoft Word style with Live Active Format Highlight) */}
            <div className="flex flex-col justify-between pr-2.5 border-r border-slate-200 dark:border-slate-700 shrink-0">
              <div className="space-y-1">
                <div className="flex items-center gap-0.5">
                  <button type="button" onClick={() => exec('insertUnorderedList')} className={`p-1.5 rounded ${activeFormats.ul ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 ring-1 ring-blue-300' : 'hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'}`} title="Bullets"><List className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => exec('insertOrderedList')} className={`p-1.5 rounded ${activeFormats.ol ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 ring-1 ring-blue-300' : 'hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'}`} title="Numbering"><ListOrdered className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => insertHtmlAtCursor('<p>☐ Hạng mục công việc...</p>')} className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200" title="Checklist"><CheckSquare className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => exec('outdent')} className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200" title="Decrease Indent"><Outdent className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => exec('indent')} className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200" title="Increase Indent"><Indent className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={sortSelectedParagraphs} className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200" title="Sort A→Z"><ArrowDownAZ className="w-3.5 h-3.5" /></button>
                  <button
                    type="button"
                    onClick={() => onChange({ ...payload, showFormattingMarks: !payload.showFormattingMarks })}
                    className={`p-1.5 rounded ${payload.showFormattingMarks ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300' : 'hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'}`}
                    title={lang === 'vi' ? 'Hiện/Ẩn ký hiệu định dạng (¶)' : 'Show/Hide Formatting Marks (¶)'}
                  >
                    <Pilcrow className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-center gap-0.5">
                  <button type="button" onClick={() => exec('justifyLeft')} className={`p-1.5 rounded ${activeFormats.align === 'left' ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 ring-1 ring-blue-300' : 'hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'}`} title="Align Left"><AlignLeft className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => exec('justifyCenter')} className={`p-1.5 rounded ${activeFormats.align === 'center' ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 ring-1 ring-blue-300' : 'hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'}`} title="Center"><AlignCenter className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => exec('justifyRight')} className={`p-1.5 rounded ${activeFormats.align === 'right' ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 ring-1 ring-blue-300' : 'hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'}`} title="Align Right"><AlignRight className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => exec('justifyFull')} className={`p-1.5 rounded ${activeFormats.align === 'full' ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 ring-1 ring-blue-300' : 'hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'}`} title="Justify"><AlignJustify className="w-3.5 h-3.5" /></button>
                  <select
                    aria-label="Line Spacing"
                    value={payload.lineSpacing || 1.65}
                    onChange={(e) => onChange({ ...payload, lineSpacing: Number(e.target.value) })}
                    className="h-6 ml-1 px-1 text-[11px] font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    title={lang === 'vi' ? 'Giãn dòng' : 'Line Spacing'}
                  >
                    <option value={1.15}>1.15×</option>
                    <option value={1.35}>1.35×</option>
                    <option value={1.65}>1.65×</option>
                    <option value={2}>2.0×</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setShowParagraphModal(true)}
                    className="ml-1 px-1.5 h-6 rounded border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-[11px] font-semibold flex items-center gap-1 hover:bg-blue-100"
                    title={lang === 'vi' ? 'Hộp thoại Đoạn văn & Tab chấm ... (Paragraph & Tabs)' : 'Paragraph & Tab Stops'}
                  >
                    <Sliders className="w-3 h-3" />
                    <span>Tab ...</span>
                  </button>
                </div>
              </div>
              <div className="text-[10px] text-center text-slate-400 mt-1">Paragraph</div>
            </div>

            {/* Group 4: Visual Styles Gallery (Compact) */}
            <div className="flex flex-col justify-between pr-2 border-r border-slate-200 dark:border-slate-700 shrink-0">
              <div className="flex items-center gap-1">
                {[
                  { label: 'Normal', preview: 'AaBb', cls: 'text-slate-800 dark:text-slate-200 text-[11px] leading-tight', action: () => exec('formatBlock', 'p') },
                  { label: 'H1', preview: 'AaBb', cls: 'text-blue-700 dark:text-blue-400 text-xs font-bold leading-tight', action: () => exec('formatBlock', 'h1') },
                  { label: 'H2', preview: 'AaBb', cls: 'text-blue-600 dark:text-blue-300 text-[11px] font-semibold leading-tight', action: () => exec('formatBlock', 'h2') },
                  { label: 'Italic', preview: 'AaBb', cls: 'text-slate-700 dark:text-slate-300 text-[11px] italic leading-tight', action: () => exec('italic') },
                  { label: 'Strong', preview: 'AaBb', cls: 'text-slate-900 dark:text-white text-[11px] font-extrabold leading-tight', action: () => exec('bold') },
                  { label: 'Quote', preview: '“Aa”', cls: 'text-slate-500 text-[11px] italic leading-tight', action: () => exec('formatBlock', 'blockquote') },
                ].map((st) => (
                  <button
                    key={st.label}
                    type="button"
                    onClick={st.action}
                    className="flex flex-col items-center justify-center px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-blue-500 hover:bg-blue-50/40 dark:hover:bg-blue-950/30 min-w-[46px]"
                  >
                    <span className={st.cls}>{st.preview}</span>
                    <span className="text-[9px] text-slate-500 leading-none mt-0.5">{st.label}</span>
                  </button>
                ))}
                <select
                  aria-label="Style Set Preset"
                  value={payload.documentTheme || 'default'}
                  onChange={(e) => {
                    const theme = e.target.value as WordDocumentTheme;
                    const presets: Record<WordDocumentTheme, Partial<WordPayload>> = {
                      default: { documentTheme: 'default', fontFamily: 'Times New Roman', lineSpacing: 1.5, margins: 'normal' },
                      nd30_official: { documentTheme: 'nd30_official', fontFamily: 'Times New Roman', lineSpacing: 1.35, margins: 'vn_official' },
                      corporate_blue: { documentTheme: 'corporate_blue', fontFamily: 'Plus Jakarta Sans', lineSpacing: 1.5, margins: 'normal' },
                      academic_thesis: { documentTheme: 'academic_thesis', fontFamily: 'Times New Roman', lineSpacing: 1.65, margins: 'vn_official' },
                      modern_minimal: { documentTheme: 'modern_minimal', fontFamily: 'Be Vietnam Pro', lineSpacing: 1.5, margins: 'narrow' },
                      editorial_press: { documentTheme: 'editorial_press', fontFamily: 'Merriweather', lineSpacing: 1.65, margins: 'wide' },
                    };
                    onChange({ ...payload, ...(presets[theme] || presets.default) });
                    notify(lang === 'vi' ? 'Đã áp dụng Bộ Style chuẩn toàn tài liệu!' : 'Applied Style Set preset!');
                  }}
                  title={lang === 'vi' ? 'Bộ Style Preset 1 chạm (NĐ 30, Hợp đồng, Báo cáo, Luận văn)' : '1-Click Style Set Presets'}
                  className="h-8 px-1.5 text-[10.5px] font-semibold rounded border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300"
                >
                  <option value="default">Style: Chuẩn</option>
                  <option value="nd30_official">NĐ 30 Hành chính</option>
                  <option value="corporate_blue">Báo cáo Executive</option>
                  <option value="academic_thesis">Luận văn Đại học</option>
                  <option value="modern_minimal">Hợp đồng Hiện đại</option>
                  <option value="editorial_press">Ấn phẩm Biên tập</option>
                </select>
              </div>
              <div className="text-[9px] text-center text-slate-400 mt-0.5 leading-none">Styles &amp; Presets</div>
            </div>

            {/* Group 5: Editing & AutoCorrect (Compact) */}
            <div className="flex flex-col justify-between pr-2 border-r border-slate-200 dark:border-slate-700 shrink-0">
              <div className="flex items-center gap-1 flex-wrap">
                <button
                  type="button"
                  onClick={() => setShowFindReplace((v) => !v)}
                  className="flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-[11px] text-slate-700 dark:text-slate-200 whitespace-nowrap"
                >
                  <Search className="w-3 h-3 text-blue-600" />
                  <span>{lang === 'vi' ? 'Tìm & Thay' : 'Find'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => exec('selectAll')}
                  className="flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-[11px] text-slate-700 dark:text-slate-200 whitespace-nowrap"
                >
                  <Square className="w-3 h-3 text-slate-500" />
                  <span>{lang === 'vi' ? 'Chọn hết' : 'All'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowAutoCorrectModal(true)}
                  className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-100 text-[11px] font-semibold whitespace-nowrap"
                  title="Gõ tắt AutoCorrect (VD: /chxh + Space)"
                >
                  <Zap className="w-3 h-3" />
                  <span>Gõ tắt</span>
                </button>
              </div>
              <div className="text-[9px] text-center text-slate-400 mt-0.5 leading-none">Editing</div>
            </div>

            {/* Group 6: Vietnamese Office & Smart Text Utilities (Compact Wrap — All Visible!) */}
            <div className="flex flex-col justify-between shrink-0">
              <div className="flex items-center flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setVnUtilityTab('number_words')}
                  className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-600 hover:bg-blue-700 text-white text-[10.5px] font-semibold whitespace-nowrap"
                  title="Đọc số tiền thành chữ, Đổi mã Font TCVN3/VNI, Bỏ dấu, Chuẩn hóa văn bản, Trích xuất Email/SĐT"
                >
                  <Wand2 className="w-3 h-3" />
                  <span>Tiện ích Văn bản</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowTemplateLib50(true)}
                  className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-semibold whitespace-nowrap"
                  title="Kho 52 Biểu mẫu Hành chính – Kế toán – Nhân sự – Hợp đồng"
                >
                  <FolderOpen className="w-3 h-3" />
                  <span>52 Biểu mẫu</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowOcrModal(true)}
                  className="flex items-center gap-1 px-1.5 py-0.5 rounded border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 text-[10.5px] font-semibold whitespace-nowrap"
                  title="OCR nội bộ trích xuất chữ & bảng từ Ảnh / PDF vào Word"
                >
                  <ScanText className="w-3 h-3" />
                  <span>OCR Ảnh/PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPdfStudioModal(true)}
                  className="flex items-center gap-1 px-1.5 py-0.5 rounded border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 text-[10.5px] font-semibold whitespace-nowrap"
                  title="PDF Studio: Gộp, Tách, Xoay, Watermark & PDF sang Ảnh"
                >
                  <FileStack className="w-3 h-3" />
                  <span>PDF Studio</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowVnCalcModal(true)}
                  className="flex items-center gap-1 px-1.5 py-0.5 rounded border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 text-[10.5px] font-semibold whitespace-nowrap"
                  title="Tính Lương Gross-Net, Ngày công, Lãi vay & Khấu hao"
                >
                  <Calculator className="w-3 h-3" />
                  <span>Tính Lương/Vay</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowCrmModal(true)}
                  className="flex items-center gap-1 px-1.5 py-0.5 rounded border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 hover:bg-sky-100 text-[10.5px] font-semibold whitespace-nowrap"
                  title="Sổ Danh bạ Đối tác CRM & Tự động điền Hợp đồng"
                >
                  <Building2 className="w-3 h-3" />
                  <span>Danh bạ CRM</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowInvoiceModal(true)}
                  className="flex items-center gap-1 px-1.5 py-0.5 rounded border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 text-[10.5px] font-semibold whitespace-nowrap"
                  title="Tạo Báo giá / Hóa đơn / Phiếu thu-chi tự động (+ Đọc số tiền & VietQR)"
                >
                  <Receipt className="w-3 h-3" />
                  <span>Báo giá/HĐ</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowVnEncodingModal(true)}
                  className="flex items-center gap-1 px-1.5 py-0.5 rounded border border-blue-300 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 text-[10.5px] font-semibold whitespace-nowrap"
                  title="Chuyển mã TCVN3 / VNI ↔ Unicode & Chuẩn hóa dấu thanh"
                >
                  <Languages className="w-3 h-3" />
                  <span>Chuyển mã</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowSnippetsModal(true)}
                  className="flex items-center gap-1 px-1.5 py-0.5 rounded border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 hover:bg-amber-100 text-[10.5px] font-semibold whitespace-nowrap"
                  title="Gõ tắt nhanh /quochieu, /chuky, /stk..."
                >
                  <Zap className="w-3 h-3" />
                  <span>Gõ tắt /</span>
                </button>
              </div>
              <div className="text-[9px] text-center text-slate-400 mt-0.5 leading-none">Tiện ích VP</div>
            </div>
          </>
        )}

        {ribbonTab === 'insert' && (
          <div className="flex flex-wrap items-center gap-1.5 w-full relative">
            {(insertMenuGroup || showTablePicker || showPageNumMenu) && (
              <div
                className="fixed inset-0 z-40"
                onClick={() => {
                  setInsertMenuGroup(null);
                  setShowTablePicker(false);
                  setShowPageNumMenu(false);
                }}
              />
            )}

            {/* 1. Bảng (8x8 Picker + Bảng công thức + Bảng VinaSheet sống + Chữ → Bảng) */}
            <div className="relative z-50">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setInsertMenuGroup(null);
                  setShowPageNumMenu(false);
                  setShowTablePicker((v) => !v);
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold whitespace-nowrap transition-colors ${
                  showTablePicker
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-100'
                }`}
              >
                <Table className={`w-3.5 h-3.5 ${showTablePicker ? 'text-white' : 'text-blue-600'}`} />
                <span>{lang === 'vi' ? 'Bảng' : 'Table'}</span>
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
              {showTablePicker && (
                <div className="absolute left-0 top-full mt-1.5 p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl z-50 w-64">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
                    <span>{lang === 'vi' ? `Chèn bảng ${tableHover.r} × ${tableHover.c}` : `Table ${tableHover.r} × ${tableHover.c}`}</span>
                    <button type="button" onClick={() => setShowTablePicker(false)} className="text-slate-400 hover:text-slate-700">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-8 gap-1 mb-2.5">
                    {Array.from({ length: 64 }, (_, idx) => {
                      const r = Math.floor(idx / 8) + 1;
                      const c = (idx % 8) + 1;
                      const active = r <= tableHover.r && c <= tableHover.c;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onMouseEnter={() => setTableHover({ r, c })}
                          onClick={() => insertTable(r, c)}
                          className={`w-5 h-5 rounded-xs border transition-colors ${
                            active ? 'bg-blue-500 border-blue-600' : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                          }`}
                        />
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-1 pb-2.5 mb-2 border-b border-slate-100 dark:border-slate-800">
                    {[
                      { r: 3, c: 3 },
                      { r: 4, c: 4 },
                      { r: 5, c: 5 },
                    ].map((p) => (
                      <button
                        key={`${p.r}x${p.c}`}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => insertTable(p.r, p.c)}
                        className="flex-1 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-blue-100 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                      >
                        {p.r}×{p.c}
                      </button>
                    ))}
                  </div>
                  <div className="space-y-1">
                    <button
                      type="button"
                      onClick={() => { setShowTablePicker(false); setShowMiniFormulaModal(true); }}
                      className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-teal-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                    >
                      <Calculator className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                      <span>Bảng Công thức Mini (=SUM)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setShowTablePicker(false); setShowExcelLinkModal(true); }}
                      className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-emerald-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                    >
                      <Table2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>Bảng VinaSheet sống</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setShowTablePicker(false); setShowTextToTableModal(true); }}
                      className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                    >
                      <Table2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <span>Chuyển Chữ → Bảng</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* 2. Ảnh & Media */}
            <div className="relative z-50">
              <button
                type="button"
                onClick={() => {
                  setShowTablePicker(false);
                  setShowPageNumMenu(false);
                  setInsertMenuGroup((g) => (g === 'media' ? null : 'media'));
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold whitespace-nowrap transition-colors ${
                  insertMenuGroup === 'media'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-100'
                }`}
              >
                <ImageIcon className={`w-3.5 h-3.5 ${insertMenuGroup === 'media' ? 'text-white' : 'text-emerald-600'}`} />
                <span>{lang === 'vi' ? 'Ảnh & Media' : 'Media'}</span>
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
              {insertMenuGroup === 'media' && (
                <div className="absolute left-0 top-full mt-1.5 w-60 p-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl z-50 space-y-0.5">
                  <label className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-emerald-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                    <ImageIcon className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-semibold">{lang === 'vi' ? 'Ảnh nổi 8 Handle' : 'Floating Image'}</div>
                      <div className="text-[10px] text-slate-400">Kéo thả tự do, xoay &amp; chỉnh kích thước</div>
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        handleImageUpload(e, true);
                        setInsertMenuGroup(null);
                      }}
                      className="hidden"
                    />
                  </label>
                  <label className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-blue-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                    <ImageIcon className="w-4 h-4 text-blue-600 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-semibold">{lang === 'vi' ? 'Ảnh trong dòng' : 'Inline Image'}</div>
                      <div className="text-[10px] text-slate-400">Chèn trực tiếp theo dòng chữ</div>
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        handleImageUpload(e, false);
                        setInsertMenuGroup(null);
                      }}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => { setInsertMenuGroup(null); setShowOnlineMediaModal(true); }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-rose-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <Video className="w-4 h-4 text-rose-600 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-semibold">Video Online</div>
                      <div className="text-[10px] text-slate-400">Nhúng YouTube / liên kết video</div>
                    </div>
                  </button>
                </div>
              )}
            </div>

            {/* 3. Hình, Sơ đồ & Biểu đồ */}
            <div className="relative z-50">
              <button
                type="button"
                onClick={() => {
                  setShowTablePicker(false);
                  setShowPageNumMenu(false);
                  setInsertMenuGroup((g) => (g === 'shapes' ? null : 'shapes'));
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold whitespace-nowrap transition-colors ${
                  insertMenuGroup === 'shapes'
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-100'
                }`}
              >
                <Shapes className={`w-3.5 h-3.5 ${insertMenuGroup === 'shapes' ? 'text-white' : 'text-indigo-600'}`} />
                <span>{lang === 'vi' ? 'Hình & Sơ đồ' : 'Shapes & Charts'}</span>
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
              {insertMenuGroup === 'shapes' && (
                <div className="absolute left-0 top-full mt-1.5 w-64 p-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl z-50 space-y-0.5">
                  <div className="px-2.5 pt-1 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Vẽ &amp; Chữ nghệ thuật
                  </div>
                  <button
                    type="button"
                    onClick={() => { setInsertMenuGroup(null); insertTextbox('rect'); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <TypeIcon className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>Textbox (Hộp văn bản nổi)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setInsertMenuGroup(null); insertTextbox('callout'); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <Square className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                    <span>Hộp nổi (Callout)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setInsertMenuGroup(null); setShowShapesModal(true); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-indigo-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <Shapes className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span>Shapes (24 hình khối)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setInsertMenuGroup(null); setShowWordArtModal(true); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-sky-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <span className="italic font-serif font-bold text-sm text-sky-600 w-3.5 text-center leading-none">A</span>
                    <span>WordArt (Chữ nghệ thuật)</span>
                  </button>
                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                  <div className="px-2.5 pt-0.5 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Sơ đồ &amp; Biểu đồ
                  </div>
                  <button
                    type="button"
                    onClick={() => { setInsertMenuGroup(null); setSmartArtChartTab('smartart'); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <Network className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>SmartArt Pro</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setInsertMenuGroup(null); setSmartArtChartTab('chart'); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-emerald-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <BarChart3 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Biểu đồ VinaDoc</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setInsertMenuGroup(null); setShowDiagramModal(true); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-indigo-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <GitBranch className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span>Sơ đồ Org / Flowchart</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setInsertMenuGroup(null); setShowSmartArtModal(true); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-violet-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <GitBranch className="w-3.5 h-3.5 text-violet-600 shrink-0" />
                    <span>Sơ đồ &amp; QR nhanh</span>
                  </button>
                </div>
              )}
            </div>

            {/* 4. Ký số, Con dấu & VietQR */}
            <div className="relative z-50">
              <button
                type="button"
                onClick={() => {
                  setShowTablePicker(false);
                  setShowPageNumMenu(false);
                  setInsertMenuGroup((g) => (g === 'sign_qr' ? null : 'sign_qr'));
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold whitespace-nowrap transition-colors ${
                  insertMenuGroup === 'sign_qr'
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-100'
                }`}
              >
                <Stamp className={`w-3.5 h-3.5 ${insertMenuGroup === 'sign_qr' ? 'text-white' : 'text-rose-600'}`} />
                <span>{lang === 'vi' ? 'Ký số & Dấu QR' : 'Sign & QR'}</span>
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
              {insertMenuGroup === 'sign_qr' && (
                <div className="absolute left-0 top-full mt-1.5 w-64 p-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl z-50 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => { setInsertMenuGroup(null); setShowSignStampModal(true); }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-red-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <PenTool className="w-3.5 h-3.5 text-red-600 shrink-0" />
                    <span>Ký tay &amp; Mộc đỏ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setInsertMenuGroup(null); setShowDigitalSignQrModal(true); }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-emerald-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <QrCode className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Ký số + QR xác thực PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setInsertMenuGroup(null); setShowStampStudioModal(true); }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-rose-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <Stamp className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    <span>Con dấu điện tử (Tròn / Vuông)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setInsertMenuGroup(null); setShowVietQrModal(true); }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-blue-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <QrCode className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>VietQR Chuyển khoản &amp; Barcode</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setInsertMenuGroup(null); setShowInitialsNumberingModal(true); }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-amber-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <Hash className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>Ký nháy &amp; Cấp số Công văn</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setInsertMenuGroup(null); insertSignatureBlock(); }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-blue-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <Stamp className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>Chèn Khối chữ ký chuẩn</span>
                  </button>
                </div>
              )}
            </div>

            {/* 5. Trang & Ngắt trang */}
            <div className="relative z-50">
              <button
                type="button"
                onClick={() => {
                  setShowTablePicker(false);
                  setShowPageNumMenu(false);
                  setInsertMenuGroup((g) => (g === 'pages' ? null : 'pages'));
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold whitespace-nowrap transition-colors ${
                  insertMenuGroup === 'pages'
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-100'
                }`}
              >
                <FilePlus2 className={`w-3.5 h-3.5 ${insertMenuGroup === 'pages' ? 'text-white' : 'text-blue-600'}`} />
                <span>{lang === 'vi' ? 'Trang & Ngắt' : 'Pages'}</span>
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
              {insertMenuGroup === 'pages' && (
                <div className="absolute left-0 top-full mt-1.5 w-64 p-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl z-50 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => { setInsertMenuGroup(null); insertStandardPageBreak('page'); }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-blue-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <SeparatorHorizontal className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>Ngắt trang ({payload.pageSize} · Ctrl+Enter)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setInsertMenuGroup(null); insertStandardPageBreak('blank'); }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-blue-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <FilePlus2 className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                    <span>Trang trắng (Blank Page)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setInsertMenuGroup(null); setShowCoverPageModal(true); }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-indigo-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <LayoutTemplate className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span>Trang bìa (6 mẫu đẹp)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInsertMenuGroup(null);
                      insertHtmlAtCursor('<div class="word-landscape-section" data-section-orientation="landscape"><h3>PHỤ LỤC BẢNG BIỂU KHỔ NGANG (LANDSCAPE BAND)</h3><p>Nhập hoặc dán bảng số liệu nhiều cột tại đây...</p></div><p></p>');
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <Columns2 className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 shrink-0" />
                    <span>Khối Khổ Ngang (Landscape)</span>
                  </button>
                </div>
              )}
            </div>

            {/* 6. Số trang (Header / Footer × Left / Center / Right) */}
            <div className="relative z-50 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setInsertMenuGroup(null);
                  setShowTablePicker(false);
                  setShowPageNumMenu((v) => !v);
                }}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-xs font-semibold whitespace-nowrap transition-colors ${
                  showPageNumMenu
                    ? 'bg-blue-600 text-white border-blue-600'
                    : (payload.showPageNumbers ?? true)
                    ? 'border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
                }`}
                title="Đánh số trang chuẩn (Header hoặc Footer · Trái / Giữa / Phải)"
              >
                <Hash className="w-3.5 h-3.5" />
                <span>{lang === 'vi' ? 'Số trang' : 'Page Number'}</span>
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
              {showPageNumMenu && (
                <div className="absolute left-0 top-full mt-1.5 w-72 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl z-50 text-xs space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800 dark:text-slate-100">
                      {lang === 'vi' ? 'Đánh số trang (Header / Footer)' : 'Page Number Placement'}
                    </span>
                    <button type="button" onClick={() => setShowPageNumMenu(false)} className="text-slate-400 hover:text-slate-700">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Đầu trang (Top of Page · Header)
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'header_left', label: 'Trái', hint: '1 ···' },
                          { id: 'header_center', label: 'Giữa (NĐ30)', hint: '· 1 ·' },
                          { id: 'header_right', label: 'Phải', hint: '··· 1' },
                        ] as const
                      ).map((pos) => (
                        <button
                          key={pos.id}
                          type="button"
                          onClick={() => {
                            onChange({ ...payload, showPageNumbers: true, pageNumberPosition: pos.id });
                            setShowPageNumMenu(false);
                            notify(`Đã đặt số trang ở Đầu trang (${pos.label})!`);
                          }}
                          className={`p-1.5 rounded-lg border text-center transition-colors ${
                            (payload.showPageNumbers ?? true) && (payload.pageNumberPosition || 'footer_right') === pos.id
                              ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold'
                              : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <div className="text-[10px] font-mono text-blue-600 dark:text-blue-400 border-b border-dashed border-slate-300 pb-0.5 mb-0.5">
                            {pos.hint}
                          </div>
                          <div className="text-[10px]">{pos.label}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Chân trang (Bottom of Page · Footer)
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'footer_left', label: 'Trái', hint: '1 ···' },
                          { id: 'footer_center', label: 'Giữa', hint: '· 1 ·' },
                          { id: 'footer_right', label: 'Phải', hint: '··· 1' },
                        ] as const
                      ).map((pos) => (
                        <button
                          key={pos.id}
                          type="button"
                          onClick={() => {
                            onChange({ ...payload, showPageNumbers: true, pageNumberPosition: pos.id });
                            setShowPageNumMenu(false);
                            notify(`Đã đặt số trang ở Chân trang (${pos.label})!`);
                          }}
                          className={`p-1.5 rounded-lg border text-center transition-colors ${
                            (payload.showPageNumbers ?? true) && (payload.pageNumberPosition || 'footer_right') === pos.id
                              ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold'
                              : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <div className="text-[10px] mb-0.5">{pos.label}</div>
                          <div className="text-[10px] font-mono text-blue-600 dark:text-blue-400 border-t border-dashed border-slate-300 pt-0.5">
                            {pos.hint}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-200 dark:border-slate-800">
                    <select
                      value={payload.pageNumberFormat || 'page_of_total'}
                      onChange={(e) =>
                        onChange({
                          ...payload,
                          showPageNumbers: true,
                          pageNumberFormat: e.target.value as WordPageNumberFormat,
                        })
                      }
                      className="h-7 px-1.5 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    >
                      <option value="arabic">1, 2, 3</option>
                      <option value="page_of_total">Trang 1 / N</option>
                      <option value="roman_lower">i, ii, iii</option>
                      <option value="roman_upper">I, II, III</option>
                    </select>
                    <label className="flex items-center gap-1 px-1.5 h-7 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px]">
                      <span className="text-slate-500">Từ:</span>
                      <input
                        type="number"
                        min={1}
                        max={999}
                        value={payload.pageNumberStartAt || 1}
                        onChange={(e) => onChange({ ...payload, pageNumberStartAt: Math.max(1, Number(e.target.value) || 1) })}
                        className="w-12 bg-transparent font-mono text-center outline-none"
                      />
                    </label>
                  </div>

                  <label className="flex items-center gap-1.5 text-[11px] cursor-pointer text-slate-600 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={Boolean(payload.differentFirstPage)}
                      onChange={(e) => onChange({ ...payload, differentFirstPage: e.target.checked })}
                      className="accent-blue-600"
                    />
                    <span>Ẩn số trang ở Trang đầu (Trang bìa / NĐ 30)</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      onChange({ ...payload, showPageNumbers: false });
                      setShowPageNumMenu(false);
                      notify('Đã gỡ hiển thị số trang!');
                    }}
                    className="w-full py-1 rounded border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 text-[11px] font-semibold"
                  >
                    Gỡ số trang (Tắt đánh số)
                  </button>
                </div>
              )}
            </div>

            {/* 7. Mẫu NĐ 30 & Khối nhanh */}
            <div className="relative z-50">
              <button
                type="button"
                onClick={() => {
                  setShowTablePicker(false);
                  setShowPageNumMenu(false);
                  setInsertMenuGroup((g) => (g === 'nd30' ? null : 'nd30'));
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold whitespace-nowrap transition-colors ${
                  insertMenuGroup === 'nd30'
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-100'
                }`}
              >
                <FileCheck2 className={`w-3.5 h-3.5 ${insertMenuGroup === 'nd30' ? 'text-white' : 'text-blue-600'}`} />
                <span>{lang === 'vi' ? 'Mẫu NĐ 30' : 'Templates'}</span>
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
              {insertMenuGroup === 'nd30' && (
                <div className="absolute right-0 sm:left-auto left-0 top-full mt-1.5 w-64 p-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl z-50 space-y-0.5">
                  <div className="px-2.5 pt-1 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Thể thức NĐ 30/2020
                  </div>
                  <button
                    type="button"
                    onClick={() => { setInsertMenuGroup(null); insertVnOfficialHeader(); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <FileCheck2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>Quốc hiệu &amp; Tiêu ngữ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setInsertMenuGroup(null); applyNd30Template('nd30_congvan'); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <FileText className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>Công văn hành chính</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setInsertMenuGroup(null); applyNd30Template('nd30_quyetdinh'); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <FileText className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span>Quyết định Bổ nhiệm</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setInsertMenuGroup(null); applyNd30Template('nd30_totrinh'); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <FileText className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                    <span>Tờ trình Ngân sách</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setInsertMenuGroup(null); applyNd30Template('hd_kinhte'); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <FileText className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Hợp đồng Kinh tế</span>
                  </button>
                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                  <div className="px-2.5 pt-0.5 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Kho mẫu &amp; Khối lưu sẵn
                  </div>
                  <button
                    type="button"
                    onClick={() => { setInsertMenuGroup(null); setShowStudentPackModal(true); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-emerald-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <GraduationCap className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Sinh viên &amp; Mẫu chuẩn</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInsertMenuGroup(null);
                      insertHtmlAtCursor(
                        `<table style="width:100%;border-collapse:collapse;border:none;margin:6px 0"><tbody>` +
                          `<tr><td style="border:none;padding:4px 0;white-space:nowrap;width:1%">Họ và tên:&nbsp;</td><td style="border:none;border-bottom:1px dotted #334155;padding:4px 0">&nbsp;</td></tr>` +
                          `<tr><td style="border:none;padding:4px 0;white-space:nowrap">Ngày sinh:&nbsp;</td><td style="border:none;border-bottom:1px dotted #334155;padding:4px 0">...../...../........ &nbsp;&nbsp;&nbsp; Số CCCD: .......................................</td></tr>` +
                          `<tr><td style="border:none;padding:4px 0;white-space:nowrap">Địa chỉ liên hệ:&nbsp;</td><td style="border:none;border-bottom:1px dotted #334155;padding:4px 0">&nbsp;</td></tr>` +
                          `</tbody></table>`
                      );
                      notify('Đã chèn dòng chấm điền form hành chính thẳng mép phải!');
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <Minus className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>Dòng chấm điền form (........)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setInsertMenuGroup(null); setProToolModal('clause_library'); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-indigo-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <BookMarked className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span>Kho Điều khoản Mẫu (Clause Library)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setInsertMenuGroup(null); setShowQuickPartsModal(true); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-indigo-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <Puzzle className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span>Quick Parts (Đoạn mẫu nhanh)</span>
                  </button>
                </div>
              )}
            </div>

            {/* 8. Thêm: Công thức Toán, Link, Ngày, Ký hiệu Ω, Bookmark, Drop Cap, Code, Kẻ ngang */}
            <div className="relative z-50">
              <button
                type="button"
                onClick={() => {
                  setShowTablePicker(false);
                  setShowPageNumMenu(false);
                  setInsertMenuGroup((g) => (g === 'more' ? null : 'more'));
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold whitespace-nowrap transition-colors ${
                  insertMenuGroup === 'more'
                    ? 'bg-violet-600 text-white border-violet-600'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-100'
                }`}
              >
                <Sigma className={`w-3.5 h-3.5 ${insertMenuGroup === 'more' ? 'text-white' : 'text-violet-600'}`} />
                <span>{lang === 'vi' ? 'Toán · Link · Ω' : 'More'}</span>
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
              {insertMenuGroup === 'more' && (
                <div className="absolute right-0 sm:left-auto left-0 top-full mt-1.5 w-72 p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl z-50 space-y-2">
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={() => { setInsertMenuGroup(null); setShowEquationModal(true); }}
                      className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-violet-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                    >
                      <Sigma className="w-3.5 h-3.5 text-violet-600 shrink-0" />
                      <span className="truncate">Công thức Toán</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setInsertMenuGroup(null); insertVietnameseDate(); }}
                      className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                    >
                      <Calendar className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <span className="truncate">Ngày Việt Nam</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setInsertMenuGroup(null); setShowBookmarkModal(true); }}
                      className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                    >
                      <Bookmark className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <span className="truncate">Bookmark{(payload.bookmarks?.length || 0) > 0 ? ` (${payload.bookmarks?.length})` : ''}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setInsertMenuGroup(null); applyDropCap(); }}
                      className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                    >
                      <span className="font-serif font-bold text-sm leading-none text-slate-700 dark:text-slate-200 w-3.5 text-center">D</span>
                      <span className="truncate">Drop Cap</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setInsertMenuGroup(null); insertHtmlAtCursor('<pre><code>// Code\n</code></pre><p></p>'); }}
                      className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                    >
                      <Code2 className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 shrink-0" />
                      <span className="truncate">Khối Code</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setInsertMenuGroup(null); exec('insertHorizontalRule'); }}
                      className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                    >
                      <Minus className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 shrink-0" />
                      <span className="truncate">Đường kẻ ngang</span>
                    </button>
                  </div>

                  {/* Inline Link Inserter */}
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      <Link2 className="w-3 h-3" />
                      <span>Chèn Liên kết (Link)</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="url"
                        value={linkUrl}
                        onChange={(e) => setLinkUrl(e.target.value)}
                        placeholder="https://..."
                        className="flex-1 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:border-blue-500"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (linkUrl.trim()) exec('createLink', linkUrl.trim());
                          setInsertMenuGroup(null);
                        }}
                        className="px-2.5 py-1 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded"
                      >
                        Chèn
                      </button>
                    </div>
                  </div>

                  {/* Inline Special Symbols */}
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Ký hiệu đặc biệt (Ω)
                    </div>
                    <div className="grid grid-cols-6 gap-1">
                      {SPECIAL_SYMBOLS.map((sym) => (
                        <button
                          key={sym}
                          type="button"
                          onClick={() => {
                            exec('insertText', sym);
                            setInsertMenuGroup(null);
                          }}
                          className="h-7 rounded hover:bg-blue-50 dark:hover:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200"
                        >
                          {sym}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 hidden sm:block" />

            {/* 9. Lệnh nhanh (/) */}
            <button
              type="button"
              onClick={() => {
                setInsertMenuGroup(null);
                setShowTablePicker(false);
                setShowPageNumMenu(false);
                const rect = editorRef.current?.getBoundingClientRect();
                setSlashMenu({
                  open: true,
                  query: '',
                  top: Math.max(110, Math.min(window.innerHeight - 320, (rect?.top || 160) + 40)),
                  left: Math.max(20, Math.min(window.innerWidth - 320, (rect?.left || 100) + 40)),
                  activeIndex: 0,
                });
              }}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap shrink-0"
              title="Gõ dấu / trong văn bản để chèn nhanh Biểu đồ, Sơ đồ Gantt, Quy trình, Ảnh bìa..."
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Lệnh nhanh ( / )</span>
            </button>
          </div>
        )}

        {ribbonTab === 'design' && (
          <div className="flex flex-col gap-2 w-full">
            {/* Row 1: Style Set Cards + Color Palettes + Font Pairing Sets */}
            <div className="flex flex-wrap items-center gap-2 w-full">
              {/* Visual Microsoft Word Style Set Gallery Cards */}
              <div className="flex flex-wrap items-center gap-1.5 pr-2.5 border-r border-slate-200 dark:border-slate-700">
                {(
                  [
                    { id: 'default', label: 'Chuẩn Office', titleCls: 'text-slate-900 font-bold', h1Cls: 'text-blue-600', swatch: '#2563eb' },
                    { id: 'nd30_official', label: 'Hành chính NĐ 30', titleCls: 'text-slate-900 font-serif font-bold uppercase', h1Cls: 'text-slate-800 font-serif', swatch: '#0f172a' },
                    { id: 'corporate_blue', label: 'Doanh nghiệp', titleCls: 'text-blue-900 font-extrabold', h1Cls: 'text-blue-700 underline', swatch: '#1d4ed8' },
                    { id: 'academic_thesis', label: 'Luận văn', titleCls: 'text-stone-900 font-serif font-semibold', h1Cls: 'text-amber-900 font-serif', swatch: '#7c2d12' },
                    { id: 'modern_minimal', label: 'Tối giản', titleCls: 'text-slate-950 font-black tracking-tight', h1Cls: 'text-emerald-600', swatch: '#059669' },
                    { id: 'editorial_press', label: 'Ấn phẩm', titleCls: 'text-amber-950 font-serif italic font-bold', h1Cls: 'text-orange-800', swatch: '#9a3412' },
                  ] as const
                ).map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => applyDocumentTheme(th.id)}
                    className={`flex flex-col items-start px-2.5 py-1 rounded-md border text-left transition-all min-w-[92px] ${
                      (payload.documentTheme || 'default') === th.id
                        ? 'border-blue-600 ring-1 ring-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-blue-400'
                    }`}
                  >
                    <span className={`text-[10.5px] leading-tight dark:text-slate-100 ${th.titleCls}`}>Title</span>
                    <span className={`text-[9px] leading-tight ${th.h1Cls}`}>Heading 1</span>
                    <span className="text-[9.5px] font-semibold text-slate-500 mt-0.5 flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: th.swatch }} />
                      {th.label}
                    </span>
                  </button>
                ))}
              </div>

              {/* Color Palettes (Recolors Headings, Table Headers & Callouts) */}
              <div className="flex items-center gap-1 pr-2.5 border-r border-slate-200 dark:border-slate-700">
                <span className="text-[10px] font-semibold text-slate-500 mr-0.5">Bảng màu:</span>
                {[
                  { label: 'Xanh Office', p: '#1d4ed8', s: '#2563eb', bg: '#eff6ff' },
                  { label: 'Navy Doanh nghiệp', p: '#0f172a', s: '#1e3a8a', bg: '#f1f5f9' },
                  { label: 'Lục bảo Tài chính', p: '#065f46', s: '#059669', bg: '#ecfdf5' },
                  { label: 'Đỏ Đô Trang trọng', p: '#991b1b', s: '#b91c1c', bg: '#fef2f2' },
                  { label: 'Tím Học thuật', p: '#4c1d95', s: '#6d28d9', bg: '#f5f3ff' },
                  { label: 'Nâu Cổ điển', p: '#78350f', s: '#92400e', bg: '#fffbeb' },
                ].map((pal) => (
                  <button
                    key={pal.label}
                    type="button"
                    title={`Áp dụng bảng màu ${pal.label} cho tiêu đề & bảng`}
                    onClick={() => applyDocumentColorPalette(pal.p, pal.s, pal.bg, pal.label)}
                    className="flex items-center p-0.5 rounded-md border border-slate-200 dark:border-slate-700 hover:border-blue-500 bg-white dark:bg-slate-800"
                  >
                    <span className="w-3.5 h-4 rounded-l-xs" style={{ backgroundColor: pal.p }} />
                    <span className="w-2.5 h-4 rounded-r-xs" style={{ backgroundColor: pal.s }} />
                  </button>
                ))}
              </div>

              {/* Font Pairing Sets */}
              <select
                defaultValue=""
                onChange={(e) => {
                  const v = e.target.value;
                  if (v) {
                    onChange({ ...payload, fontFamily: v });
                    notify(`Đã đổi bộ phông chữ tài liệu sang ${v}!`);
                  }
                  e.target.value = '';
                }}
                className="h-8 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                title="Bộ phông chữ tài liệu"
              >
                <option value="" disabled>Bộ Phông chữ...</option>
                <option value="Times New Roman">Hành chính NĐ 30 (Times New Roman)</option>
                <option value="Plus Jakarta Sans">Doanh nghiệp Hiện đại (Jakarta Sans)</option>
                <option value="Lora">Học thuật / Sách (Lora Serif)</option>
                <option value="Inter">Startup Tối giản (Inter)</option>
                <option value="Georgia">Báo chí / Editorial (Georgia)</option>
              </select>

              {/* Batch Table Design Styler */}
              <select
                defaultValue=""
                onChange={(e) => {
                  const v = e.target.value as 'office_blue' | 'finance_green' | 'nd30_classic' | 'zebra_modern';
                  if (v) applyAllTablesDesign(v);
                  e.target.value = '';
                }}
                className="h-8 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                title="Đồng bộ kiểu dáng tất cả Bảng trong tài liệu"
              >
                <option value="" disabled>Thiết kế toàn bộ Bảng...</option>
                <option value="office_blue">Bảng Xanh Doanh nghiệp</option>
                <option value="finance_green">Bảng Lục bảo Tài chính</option>
                <option value="nd30_classic">Bảng Hành chính NĐ 30 (Đen/Trắng)</option>
                <option value="zebra_modern">Bảng Tối giản Sọc xám (Zebra)</option>
              </select>
            </div>

            {/* Row 2: Paragraph Spacing · Page Color · Pro Page Border + Color · Quick Watermark Presets + Opacity */}
            <div className="flex flex-wrap items-center gap-2 w-full pt-1.5 border-t border-slate-200/70 dark:border-slate-800">
              <select
                defaultValue=""
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === 'compact') applyParagraphFormatting({ lineSpacing: 1.15, paragraphSpaceBeforePt: 0, paragraphSpaceAfterPt: 4 });
                  else if (v === 'tight') applyParagraphFormatting({ lineSpacing: 1.3, paragraphSpaceBeforePt: 0, paragraphSpaceAfterPt: 6 });
                  else if (v === 'open') applyParagraphFormatting({ lineSpacing: 1.5, paragraphSpaceBeforePt: 2, paragraphSpaceAfterPt: 10 });
                  else if (v === 'relaxed') applyParagraphFormatting({ lineSpacing: 1.75, paragraphSpaceBeforePt: 4, paragraphSpaceAfterPt: 12 });
                  else if (v === 'double') applyParagraphFormatting({ lineSpacing: 2.0, paragraphSpaceBeforePt: 0, paragraphSpaceAfterPt: 12 });
                  e.target.value = '';
                }}
                className="h-8 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                title="Giãn cách đoạn văn (Paragraph Spacing)"
              >
                <option value="" disabled>Giãn đoạn nhanh...</option>
                <option value="compact">Gọn chặt (1.15× · 4pt)</option>
                <option value="tight">Hành chính NĐ 30 (1.3× · 6pt)</option>
                <option value="open">Thoáng (1.5× · 10pt)</option>
                <option value="relaxed">Rộng rãi (1.75× · 12pt)</option>
                <option value="double">Giãn đôi Luận văn (2.0×)</option>
              </select>

              <select
                value={payload.pageColor || 'white'}
                onChange={(e) => onChange({ ...payload, pageColor: e.target.value as WordPayload['pageColor'] })}
                className="h-8 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                <option value="white">{lang === 'vi' ? 'Nền giấy Trắng' : 'White Page'}</option>
                <option value="ivory">{lang === 'vi' ? 'Nền Kem đọc sách' : 'Warm Ivory'}</option>
                <option value="sky">{lang === 'vi' ? 'Nền Xanh dịu mắt' : 'Soft Blue'}</option>
                <option value="sepia">{lang === 'vi' ? 'Nền Sepia cổ điển' : 'Classic Sepia'}</option>
                <option value="dark">{lang === 'vi' ? 'Nền Tối ban đêm' : 'Dark Mode'}</option>
              </select>

              <div className="flex items-center gap-1">
                <select
                  value={payload.pageBorder || 'none'}
                  onChange={(e) => onChange({ ...payload, pageBorder: e.target.value as WordPayload['pageBorder'] })}
                  className="h-8 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="none">Không viền trang</option>
                  <option value="thin">Viền đơn trang trọng</option>
                  <option value="double">Viền đôi (Bằng khen / Bìa)</option>
                  <option value="ornate">Khung Bằng khen Vàng đồng</option>
                  <option value="dashed">Viền đứt nét sáng tạo</option>
                  <option value="shadow">Viền nổi bóng đổ 3D</option>
                </select>
                {payload.pageBorder && payload.pageBorder !== 'none' && (
                  <input
                    type="color"
                    value={payload.pageBorderColor || '#1e3a8a'}
                    onChange={(e) => onChange({ ...payload, pageBorderColor: e.target.value })}
                    title="Chọn màu khung viền trang"
                    className="h-8 w-8 p-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white cursor-pointer"
                  />
                )}
              </div>

              {/* Quick Watermark Presets + Custom Input + Opacity */}
              <div className="flex flex-wrap items-center gap-1 pl-2 border-l border-slate-200 dark:border-slate-700">
                <span className="text-[10px] font-semibold text-slate-500">Chữ chìm:</span>
                {['BẢN NHÁP', 'MẬT', 'NỘI BỘ', 'BẢN SAO'].map((wm) => (
                  <button
                    key={wm}
                    type="button"
                    onClick={() => onChange({ ...payload, watermarkText: payload.watermarkText === wm ? '' : wm })}
                    className={`px-2 py-1 rounded text-[10.5px] font-semibold border ${
                      payload.watermarkText === wm
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {wm}
                  </button>
                ))}
                <input
                  value={payload.watermarkText || ''}
                  onChange={(e) => onChange({ ...payload, watermarkText: e.target.value })}
                  placeholder="Tự nhập chữ chìm..."
                  className="h-7 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 w-36"
                />
                {payload.watermarkText && (
                  <label className="flex items-center gap-1 text-[10px] text-slate-500" title="Độ đậm chữ chìm">
                    <span>Độ đậm</span>
                    <input
                      type="range"
                      min={8}
                      max={45}
                      value={payload.watermarkOpacity ?? 22}
                      onChange={(e) => onChange({ ...payload, watermarkOpacity: Number(e.target.value) })}
                      className="w-16 accent-blue-600"
                    />
                  </label>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  onChange({
                    ...payload,
                    documentTheme: 'default',
                    pageColor: 'white',
                    pageBorder: 'none',
                    pageBorderColor: undefined,
                    watermarkText: '',
                    fontFamily: 'Plus Jakarta Sans',
                    lineSpacing: 1.5,
                  });
                  notify('Đã khôi phục thiết kế mặc định!');
                }}
                className="ml-auto px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-[11px] font-medium text-slate-600 dark:text-slate-300"
              >
                Khôi phục mặc định
              </button>
            </div>
          </div>
        )}

        {ribbonTab === 'layout' && (
          <div className="flex flex-wrap items-center gap-1.5 w-full">
            <select
              value={payload.pageSize}
              onChange={(e) => onChange({ ...payload, pageSize: e.target.value as WordPayload['pageSize'] })}
              className="h-8 px-2 text-xs font-semibold rounded-md border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-800"
            >
              <option value="A4">Khổ A4 (210 × 297 mm)</option>
              <option value="A5">Khổ A5 (148 × 210 mm)</option>
              <option value="Letter">US Letter (216 × 279 mm)</option>
            </select>

            <select
              value={payload.orientation || 'portrait'}
              onChange={(e) => onChange({ ...payload, orientation: e.target.value as 'portrait' | 'landscape' })}
              className="h-8 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="portrait">{lang === 'vi' ? 'Khổ Dọc' : 'Portrait'}</option>
              <option value="landscape">{lang === 'vi' ? 'Khổ Ngang' : 'Landscape'}</option>
            </select>

            <select
              value={payload.margins}
              onChange={(e) => {
                const m = e.target.value as WordPayload['margins'];
                const nextCm: WordCustomMargins =
                  m === 'vn_official'
                    ? { top: 2.0, bottom: 2.0, left: 3.0, right: 1.5 }
                    : m === 'narrow'
                    ? { top: 1.27, bottom: 1.27, left: 1.27, right: 1.27 }
                    : m === 'wide'
                    ? { top: 2.54, bottom: 2.54, left: 4.5, right: 4.5 }
                    : m === 'custom'
                    ? marginsCm
                    : { top: 2.54, bottom: 2.54, left: 2.54, right: 2.54 };
                onChange({ ...payload, margins: m, customMargins: nextCm });
              }}
              className="h-8 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="normal">{lang === 'vi' ? 'Lề chuẩn (2.54cm)' : 'Normal'}</option>
              <option value="vn_official">{lang === 'vi' ? 'Hành chính NĐ 30 (Tr:3cm)' : 'VN Official'}</option>
              <option value="narrow">{lang === 'vi' ? 'Lề hẹp (1.27cm)' : 'Narrow'}</option>
              <option value="wide">{lang === 'vi' ? 'Lề rộng' : 'Wide'}</option>
              <option value="custom">{lang === 'vi' ? 'Lề tùy chỉnh' : 'Custom'}</option>
            </select>

            {/* Live 4-side Margin Spinners (cm) — wide enough to never clip 2.54 */}
            <div className="flex flex-wrap items-center gap-1.5 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px]">
              {(
                [
                  { k: 'top', lbl: 'T' },
                  { k: 'bottom', lbl: 'D' },
                  { k: 'left', lbl: 'Tr' },
                  { k: 'right', lbl: 'Ph' },
                ] as const
              ).map((m) => (
                <label key={m.k} className="flex items-center gap-1" title={`Lề ${m.lbl} (cm)`}>
                  <span className="text-slate-500 font-semibold">{m.lbl}:</span>
                  <input
                    type="number"
                    step={0.1}
                    min={0.5}
                    max={6}
                    value={marginsCm[m.k]}
                    onChange={(e) => {
                      const val = Math.max(0.5, Math.min(6, Number(e.target.value) || 0.5));
                      onChange({
                        ...payload,
                        margins: 'custom',
                        customMargins: { ...marginsCm, [m.k]: val },
                      });
                    }}
                    className="w-14 px-1.5 py-0.5 font-mono text-[11px] text-center rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                  />
                </label>
              ))}
              <span className="text-slate-400 font-medium">cm</span>
            </div>

            <div className="flex items-center gap-0.5 border border-slate-200 dark:border-slate-700 rounded-md px-1.5 h-8 bg-white dark:bg-slate-800">
              <Columns3 className="w-3.5 h-3.5 text-slate-500 mr-0.5" />
              {([1, 2, 3] as const).map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => onChange({ ...payload, columns: col })}
                  className={`px-1.5 py-0.5 text-xs rounded ${
                    (payload.columns || 1) === col ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {col} {lang === 'vi' ? 'cột' : 'col'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onChange({ ...payload, showRuler: !(payload.showRuler ?? true) })}
              className={`flex items-center gap-1 px-2 h-8 rounded-md text-xs font-medium ${
                (payload.showRuler ?? true) ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300' : 'text-slate-600 bg-white border border-slate-200'
              }`}
            >
              <Ruler className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Thước cm' : 'Ruler'}</span>
            </button>

            <label className="flex items-center gap-1 px-2 h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={Boolean(payload.differentFirstPage)}
                onChange={(e) => onChange({ ...payload, differentFirstPage: e.target.checked })}
                className="accent-blue-600"
              />
              <span>Trang bìa khác</span>
            </label>

            <input
              value={payload.headerText || ''}
              onChange={(e) => onChange({ ...payload, headerText: e.target.value })}
              placeholder="Header đầu trang..."
              className="h-8 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 w-36"
            />
            <input
              value={payload.footerText || ''}
              onChange={(e) => onChange({ ...payload, footerText: e.target.value })}
              placeholder="Footer chân trang..."
              className="h-8 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 w-36"
            />

            <button
              type="button"
              onClick={() => insertStandardPageBreak('page')}
              className="flex items-center gap-1 px-2.5 h-8 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap"
              title="Chèn ngắt trang tiêu chuẩn & qua trang mới (Ctrl+Enter)"
            >
              <SeparatorHorizontal className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Ngắt trang (Ctrl+Enter)' : 'Page Break'}</span>
            </button>

            <button
              type="button"
              onClick={() => insertStandardPageBreak('section')}
              className="flex items-center gap-1 px-2 h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium whitespace-nowrap"
              title="Ngắt mục & Sang trang mới (Section Break - Next Page)"
            >
              <FilePlus2 className="w-3.5 h-3.5 text-indigo-600" />
              <span>{lang === 'vi' ? 'Ngắt mục sang trang' : 'Next Page Section'}</span>
            </button>

            {stats.manualBreaks > 0 && (
              <button
                type="button"
                onClick={removeAllPageBreaks}
                className="flex items-center gap-1 px-2 h-8 rounded-md border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 hover:bg-red-100 text-xs font-medium whitespace-nowrap"
                title="Xóa toàn bộ dấu ngắt trang thủ công"
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>{lang === 'vi' ? `Xóa ngắt trang (${stats.manualBreaks})` : `Clear Breaks (${stats.manualBreaks})`}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onChange({ ...payload, showLineNumbers: !payload.showLineNumbers })}
              className={`flex items-center gap-1 px-2 h-8 rounded-md text-xs font-medium ${
                payload.showLineNumbers ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300' : 'text-slate-600 bg-white border border-slate-200 dark:bg-slate-800 dark:border-slate-700'
              }`}
            >
              <Hash className="w-3.5 h-3.5" />
              <span>Số dòng pháp lý</span>
            </button>

            <select
              value={payload.headingNumbering || 'none'}
              onChange={(e) => applyHeadingNumbering(e.target.value as 'none' | 'decimal' | 'roman' | 'vn_legal')}
              className="h-8 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              title="Đánh số đề mục tự động đa cấp H1-H3"
            >
              <option value="none">Đánh số đề mục: Tắt</option>
              <option value="decimal">Đa cấp: 1. / 1.1. / 1.1.1.</option>
              <option value="roman">La Mã: I. / A. / 1.</option>
              <option value="vn_legal">Pháp lý VN: CHƯƠNG I / Điều 1.</option>
            </select>

            <select
              value={(payload.showPageNumbers ?? true) ? (payload.pageNumberPosition || 'footer_right') : 'off'}
              onChange={(e) => {
                const v = e.target.value;
                if (v === 'off') {
                  onChange({ ...payload, showPageNumbers: false });
                } else {
                  onChange({ ...payload, showPageNumbers: true, pageNumberPosition: v as WordPageNumberPosition });
                }
              }}
              className="h-8 px-2 text-xs font-medium rounded-md border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-800"
              title="Bố trí vị trí đánh số trang ở Header hoặc Footer"
            >
              <option value="header_left">Số trang: Header Trái</option>
              <option value="header_center">Số trang: Header Giữa (NĐ30)</option>
              <option value="header_right">Số trang: Header Phải</option>
              <option value="footer_left">Số trang: Footer Trái</option>
              <option value="footer_center">Số trang: Footer Giữa</option>
              <option value="footer_right">Số trang: Footer Phải</option>
              <option value="off">Số trang: Tắt</option>
            </select>

            <select
              value={payload.pageNumberFormat || 'page_of_total'}
              onChange={(e) => onChange({ ...payload, showPageNumbers: true, pageNumberFormat: e.target.value as WordPageNumberFormat })}
              className="h-8 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              title="Định dạng đánh số trang"
            >
              <option value="page_of_total">Kiểu: Trang 1 / N</option>
              <option value="arabic">Kiểu: 1, 2, 3</option>
              <option value="roman_lower">Kiểu: i, ii, iii</option>
              <option value="roman_upper">Kiểu: I, II, III</option>
            </select>

            <label className="flex items-center gap-1 px-2 h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] whitespace-nowrap">
              <span className="text-slate-500">Bắt đầu từ:</span>
              <input
                type="number"
                min={1}
                max={999}
                value={payload.pageNumberStartAt || 1}
                onChange={(e) => onChange({ ...payload, pageNumberStartAt: Math.max(1, Number(e.target.value) || 1) })}
                className="w-12 px-1 py-0.5 text-center font-mono rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
              />
            </label>

            <button
              type="button"
              onClick={() => onChange({ ...payload, hyphenation: !payload.hyphenation })}
              className={`px-2 h-8 rounded-md text-xs font-medium whitespace-nowrap ${
                payload.hyphenation ? 'bg-blue-100 text-blue-700 border border-blue-300' : 'text-slate-600 bg-white border border-slate-200 dark:bg-slate-800 dark:border-slate-700'
              }`}
              title="Hyphenation (Tự động ngắt từ cuối dòng)"
            >
              Ngắt từ (a-b)
            </button>

            {/* Inline Paragraph Indent Left/Right & Spacing Before/After (Matches Layout Screenshot!) */}
            <div className="flex flex-wrap items-center gap-1.5 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px]">
              <label className="flex items-center gap-1" title="Thụt lề trái đoạn (cm)">
                <span className="text-slate-500">Thụt Tr:</span>
                <input
                  type="number"
                  step={0.2}
                  min={0}
                  max={5}
                  value={payload.indentLeftCm || 0}
                  onChange={(e) => onChange({ ...payload, indentLeftCm: Math.max(0, Math.min(5, Number(e.target.value) || 0)) })}
                  className="w-12 px-1 py-0.5 font-mono text-center rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                />
              </label>
              <label className="flex items-center gap-1" title="Cách đoạn trên (Before pt)">
                <span className="text-slate-500">Trên:</span>
                <input
                  type="number"
                  step={2}
                  min={0}
                  max={36}
                  value={payload.paragraphSpaceBeforePt ?? 0}
                  onChange={(e) => applyParagraphFormatting({ paragraphSpaceBeforePt: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-12 px-1 py-0.5 font-mono text-center rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                />
              </label>
              <label className="flex items-center gap-1" title="Cách đoạn dưới (After pt)">
                <span className="text-slate-500">Dưới:</span>
                <input
                  type="number"
                  step={2}
                  min={0}
                  max={36}
                  value={payload.paragraphSpaceAfterPt ?? 6}
                  onChange={(e) => applyParagraphFormatting({ paragraphSpaceAfterPt: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-12 px-1 py-0.5 font-mono text-center rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                />
              </label>
              <span className="text-slate-400">pt</span>
            </div>

            <button
              type="button"
              onClick={() => setShowParagraphModal(true)}
              className="flex items-center gap-1 px-2.5 h-8 rounded-md bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 text-xs font-semibold whitespace-nowrap"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Đoạn văn & Tab ...</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSelectionPane((v) => !v)}
              className={`flex items-center gap-1 px-2.5 h-8 rounded-md text-xs font-semibold whitespace-nowrap ${
                showSelectionPane ? 'bg-indigo-600 text-white' : 'border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
              }`}
              title="Arrange -> Selection Pane (Quản lý lớp đối tượng nổi)"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Lớp (Arrange{objects.length > 0 ? ` · ${objects.length}` : ''})</span>
            </button>

            {(payload.liveExcelLinks?.length || 0) > 0 && (
              <button
                type="button"
                onClick={syncLiveExcelLinks}
                className="flex items-center gap-1 px-2.5 h-8 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Đồng bộ Excel sống</span>
              </button>
            )}
          </div>
        )}

        {ribbonTab === 'references' && (
          <div className="flex flex-col gap-1.5 w-full">
            {/* Row 1: Table of Contents · Captions/Figures/Tables · Abbreviations · Footnotes & Endnotes */}
            <div className="flex flex-wrap items-center gap-1.5 w-full">
              <button
                type="button"
                onClick={insertAutoTableOfContents}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap"
              >
                <ListTree className="w-3.5 h-3.5" />
                <span>Mục lục tự động</span>
              </button>
              <button
                type="button"
                onClick={refreshAutoTableOfContents}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 text-xs font-semibold whitespace-nowrap"
                title="Cập nhật lại Mục lục hiện có theo các tiêu đề mới nhất"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Cập nhật Mục lục</span>
              </button>

              <span className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5" />

              <button
                type="button"
                onClick={insertListOfTables}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium whitespace-nowrap"
                title="Tự động quét các bảng biểu để tạo Danh mục Bảng"
              >
                <Table className="w-3.5 h-3.5 text-indigo-600" />
                <span>Danh mục Bảng</span>
              </button>
              <button
                type="button"
                onClick={insertListOfFigures}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium whitespace-nowrap"
                title="Tự động quét các hình ảnh để tạo Danh mục Hình"
              >
                <ImageIcon className="w-3.5 h-3.5 text-indigo-600" />
                <span>Danh mục Hình</span>
              </button>
              <button
                type="button"
                onClick={insertAbbreviationsList}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium whitespace-nowrap"
                title="Quét toàn văn bản để lập Bảng Danh mục Từ viết tắt"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                <span>Danh mục Từ viết tắt</span>
              </button>

              <span className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5" />

              <button
                type="button"
                onClick={insertFootnote}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium whitespace-nowrap"
              >
                <BookMarked className="w-3.5 h-3.5 text-blue-600" />
                <span>Chú thích chân trang (Footnote)</span>
              </button>
              <button
                type="button"
                onClick={insertEndnoteDirect}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5 text-violet-600" />
                <span>Chú thích cuối bài (Endnote)</span>
              </button>
            </div>

            {/* Row 2: Citations (APA/IEEE/TCVN) · Legal Citations VN · Captions · Cross-Ref/Index · Heading Numbering */}
            <div className="flex flex-wrap items-center gap-1.5 w-full pt-1.5 border-t border-slate-200/70 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowCitationModal(true)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
              >
                <BookMarked className="w-3.5 h-3.5" />
                <span>Trích dẫn & TLTK ({payload.citations?.length || 0})</span>
              </button>

              <select
                value={payload.citationStyle || 'APA'}
                onChange={(e) => {
                  onChange({ ...payload, citationStyle: e.target.value as WordPayload['citationStyle'] });
                  notify(`Đã chọn chuẩn trích dẫn ${e.target.value}!`);
                }}
                className="h-8 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-medium"
                title="Chuẩn trích dẫn tài liệu tham khảo"
              >
                <option value="APA">Chuẩn APA 7th</option>
                <option value="IEEE">Chuẩn IEEE [1]</option>
                <option value="MLA">Chuẩn MLA</option>
                <option value="TCVN">Chuẩn TCVN (ĐH VN)</option>
              </select>

              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) insertLegalCitation(e.target.value);
                  e.target.value = '';
                }}
                className="h-8 px-2 text-xs rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 font-semibold"
                title="Chèn nhanh căn cứ văn bản pháp luật Việt Nam"
              >
                <option value="" disabled>+ Trích dẫn Luật / NĐ VN...</option>
                <option value="nd30">Nghị định 30/2020/NĐ-CP (Văn thư)</option>
                <option value="bll2019">Bộ luật Lao động 2019</option>
                <option value="blds2015">Bộ luật Dân sự 2015</option>
                <option value="ldn2020">Luật Doanh nghiệp 2020</option>
                <option value="nd13">Nghị định 13/2023/NĐ-CP (Dữ liệu cá nhân)</option>
              </select>

              <button
                type="button"
                onClick={() => setShowCaptionModal(true)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 text-xs font-semibold whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Chèn Chú thích Hình/Bảng</span>
              </button>

              <button
                type="button"
                onClick={() => setShowCrossRefModal(true)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold whitespace-nowrap"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>Tham chiếu chéo & Bảng tra cứu (Index)</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  applyHeadingNumbering(
                    payload.headingNumbering && payload.headingNumbering !== 'none' ? payload.headingNumbering : 'decimal'
                  )
                }
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium whitespace-nowrap"
                title="Đánh số đề mục tự động 1., 1.1., 1.1.1."
              >
                <RefreshCw className="w-3.5 h-3.5 text-blue-600" />
                <span>Đánh số Đề mục</span>
              </button>

              <button
                type="button"
                onClick={() => setShowOutline((v) => !v)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium whitespace-nowrap"
              >
                <ListTree className="w-3.5 h-3.5" />
                <span>Điều hướng 3-in-1</span>
              </button>
            </div>
          </div>
        )}

        {ribbonTab === 'mailings' && (
          <div className="flex flex-wrap items-center gap-2 w-full">
            <button
              type="button"
              onClick={() => setEnvelopeModalTab('envelope')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-800 hover:bg-blue-50 text-xs font-semibold text-blue-700 dark:text-blue-300 whitespace-nowrap"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Phong bì (Envelopes)</span>
            </button>
            <button
              type="button"
              onClick={() => setEnvelopeModalTab('labels')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-800 hover:bg-emerald-50 text-xs font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap"
            >
              <Tag className="w-3.5 h-3.5" />
              <span>Nhãn dán (Labels)</span>
            </button>
            <button
              type="button"
              onClick={() => setShowMailMergeModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap"
            >
              <Mail className="w-4 h-4" />
              <span>{lang === 'vi' ? 'Trộn thư từ Excel (Mail Merge)' : 'Mail Merge Studio'}</span>
            </button>
            <button
              type="button"
              onClick={() => insertHtmlAtCursor('<p><strong>Kính gửi: Ông/Bà {{HoTen}}</strong> — {{ChucVu}}, {{PhongBan}}</p>')}
              className="px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium whitespace-nowrap"
            >
              + Lời chào (Greeting)
            </button>
            <button
              type="button"
              onClick={() => insertHtmlAtCursor('<p>{{HoTen}}<br/>{{PhongBan}}<br/>{{DiaChi}}</p>')}
              className="px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium whitespace-nowrap"
            >
              + Khối địa chỉ
            </button>
            <button
              type="button"
              onClick={toggleHighlightMergeFields}
              className={`px-2.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${
                payload.highlightMergeFields ? 'bg-sky-600 text-white' : 'border border-sky-200 bg-sky-50 text-sky-800'
              }`}
            >
              Tô sáng Trường trộn
            </button>
            {['{{HoTen}}', '{{ChucVu}}', '{{PhongBan}}', '{{Luong}}'].map((tok) => (
              <button
                key={tok}
                type="button"
                onClick={() => exec('insertText', tok)}
                className="px-2 py-1.5 rounded-md bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 font-mono text-xs whitespace-nowrap"
              >
                + {tok}
              </button>
            ))}
          </div>
        )}

        {ribbonTab === 'review' && (
          <div className="flex flex-wrap items-center gap-1.5 w-full relative">
            {reviewMenuGroup && (
              <div className="fixed inset-0 z-40" onClick={() => setReviewMenuGroup(null)} />
            )}

            {/* 1. Chính tả & Chuẩn hóa */}
            <div className="relative z-50">
              <button
                type="button"
                onClick={() => setReviewMenuGroup((g) => (g === 'proofing' ? null : 'proofing'))}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold whitespace-nowrap transition-colors ${
                  reviewMenuGroup === 'proofing'
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-100'
                }`}
              >
                <SpellCheck className={`w-3.5 h-3.5 ${reviewMenuGroup === 'proofing' ? 'text-white' : 'text-blue-600'}`} />
                <span>{lang === 'vi' ? 'Chính tả & Chuẩn hóa' : 'Proofing'}</span>
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
              {reviewMenuGroup === 'proofing' && (
                <div className="absolute left-0 top-full mt-1.5 w-64 p-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl z-50 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => { setReviewMenuGroup(null); setProofingModalTab('proofing'); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <SpellCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>Chính tả &amp; Ngữ pháp</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setReviewMenuGroup(null); handleAutoPolishVn(); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-emerald-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <Wand2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Chuẩn hóa VN (1 chạm)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setReviewMenuGroup(null); setProofingModalTab('thesaurus'); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-indigo-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <Tag className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span>Từ đồng nghĩa</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setReviewMenuGroup(null); setProofingModalTab('translate'); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-emerald-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <Globe className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Dịch nhanh đa ngôn ngữ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setReviewMenuGroup(null); setShowWordCountModal(true); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <FileBarChart2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>Đếm từ &amp; Thống kê ({stats.words})</span>
                  </button>
                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                  <button
                    type="button"
                    onClick={() => { setReviewMenuGroup(null); setShowDecree30AuditModal(true); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-slate-800 text-xs font-semibold text-blue-700 dark:text-blue-300 text-left"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>Kiểm định NĐ 30 &amp; Soát Hợp đồng</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setReviewMenuGroup(null); setShowBatchMailMergeProModal(true); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-emerald-50 dark:hover:bg-slate-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300 text-left"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Trộn thư Hàng loạt Pro (Sheet → PDF)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setReviewMenuGroup(null); setProToolModal('preflight'); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-emerald-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Kiểm tra trước khi In</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setReviewMenuGroup(null); setShowInspectorModal(true); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-amber-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>Kiểm tra chuẩn (Inspector)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setReviewMenuGroup(null); setShowFindReplace((v) => !v); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <Search className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 shrink-0" />
                    <span>Tìm &amp; Thay thế</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setReviewMenuGroup(null); setShowAutoCorrectModal(true); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-amber-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span>Gõ tắt (AutoCorrect)</span>
                  </button>
                </div>
              )}
            </div>

            {/* 2. Hiệu đính & So sánh */}
            <div className="relative z-50">
              <button
                type="button"
                onClick={() => setReviewMenuGroup((g) => (g === 'compare' ? null : 'compare'))}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold whitespace-nowrap transition-colors ${
                  reviewMenuGroup === 'compare'
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : showTrackDrawer || payload.trackChangesEnabled || showInlineComments || showSplitRef || showQuickReview
                    ? 'border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-100'
                }`}
              >
                <FileDiff className={`w-3.5 h-3.5 ${reviewMenuGroup === 'compare' ? 'text-white' : 'text-indigo-600'}`} />
                <span>{lang === 'vi' ? 'Hiệu đính & So sánh' : 'Track & Compare'}</span>
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
              {reviewMenuGroup === 'compare' && (
                <div className="absolute left-0 top-full mt-1.5 w-64 p-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl z-50 space-y-0.5">
                  <div className="px-2.5 pt-1 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Theo dõi &amp; Ghi chú
                  </div>
                  <button
                    type="button"
                    onClick={() => { setReviewMenuGroup(null); setShowTrackDrawer((v) => !v); }}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-left ${
                      showTrackDrawer || payload.trackChangesEnabled
                        ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 font-semibold'
                        : 'hover:bg-rose-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Sparkles className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      <span>
                        Track Changes
                        {(payload.trackedChanges?.filter((c) => c.status === 'pending').length || 0) > 0
                          ? ` (${payload.trackedChanges?.filter((c) => c.status === 'pending').length})`
                          : ''}
                      </span>
                    </span>
                    {(showTrackDrawer || payload.trackChangesEnabled) && <span className="text-[10px] font-bold">BẬT</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const txt = window.getSelection()?.toString().trim() || '';
                      setSelectedQuoteText(txt);
                      setShowInlineComments((v) => !v);
                      setReviewMenuGroup(null);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-left ${
                      showInlineComments
                        ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 font-semibold'
                        : 'hover:bg-amber-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <MessageSquarePlus className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>
                        Bình luận @Tag{(payload.inlineComments?.length || 0) > 0 ? ` (${payload.inlineComments?.length})` : ''}
                      </span>
                    </span>
                    {showInlineComments && <span className="text-[10px] font-bold">BẬT</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setReviewMenuGroup(null); setShowQuickReview((v) => !v); }}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-left ${
                      showQuickReview
                        ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 font-semibold'
                        : 'hover:bg-amber-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <CheckSquare className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>Đọc soát &amp; Ghi chú</span>
                    </span>
                    {showQuickReview && <span className="text-[10px] font-bold">BẬT</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setReviewMenuGroup(null); setShowSplitRef((v) => !v); }}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-left ${
                      showSplitRef
                        ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-semibold'
                        : 'hover:bg-blue-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Columns2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <span>2 Màn hình đối chiếu</span>
                    </span>
                    {showSplitRef && <span className="text-[10px] font-bold">BẬT</span>}
                  </button>
                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                  <div className="px-2.5 pt-0.5 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    So sánh phiên bản
                  </div>
                  <button
                    type="button"
                    onClick={() => { setReviewMenuGroup(null); setShowCompareModal(true); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <FileDiff className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>So sánh văn bản</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setReviewMenuGroup(null); setShowRedlineCompareModal(true); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-indigo-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <FileDiff className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span>So sánh Redline (Thêm/Xóa)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setReviewMenuGroup(null); setShowSideCompareModal(true); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-indigo-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <Columns2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span>So sánh Song song (Đồng bộ)</span>
                  </button>
                </div>
              )}
            </div>

            {/* 3. AI Trợ lý */}
            <div className="relative z-50">
              <button
                type="button"
                onClick={() => setReviewMenuGroup((g) => (g === 'ai' ? null : 'ai'))}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold whitespace-nowrap transition-colors ${
                  reviewMenuGroup === 'ai'
                    ? 'bg-violet-600 text-white border-violet-600'
                    : 'border-violet-200 dark:border-violet-800 bg-violet-50/70 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300 hover:bg-violet-100'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{lang === 'vi' ? 'AI Trợ lý' : 'AI Assist'}</span>
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
              {reviewMenuGroup === 'ai' && (
                <div className="absolute left-0 top-full mt-1.5 w-64 p-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl z-50 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => { setReviewMenuGroup(null); setShowWord365Copilot(true); }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-blue-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>AI Copilot NĐ 30 &amp; Tóm tắt</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setReviewMenuGroup(null); setShowRedlineModal(true); }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-rose-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <Scale className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    <span>AI Rà soát Hợp đồng</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setReviewMenuGroup(null); setShowWordToSlidesModal(true); }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-orange-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <Presentation className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                    <span>AI → VinaSlide (Trình chiếu)</span>
                  </button>
                </div>
              )}
            </div>

            {/* 4. Bảo mật & Ký */}
            <div className="relative z-50">
              <button
                type="button"
                onClick={() => setReviewMenuGroup((g) => (g === 'security' ? null : 'security'))}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold whitespace-nowrap transition-colors ${
                  reviewMenuGroup === 'security' || isDocLocked
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-100'
                }`}
              >
                {isDocLocked ? <Lock className="w-3.5 h-3.5" /> : <ShieldCheck className={`w-3.5 h-3.5 ${reviewMenuGroup === 'security' ? 'text-white' : 'text-rose-600'}`} />}
                <span>{isDocLocked ? 'Đang khóa' : lang === 'vi' ? 'Bảo mật & Ký' : 'Security'}</span>
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
              {reviewMenuGroup === 'security' && (
                <div className="absolute left-0 top-full mt-1.5 w-64 p-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl z-50 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => { setReviewMenuGroup(null); setShowProtectModal(true); }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-rose-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    {isDocLocked ? <Lock className="w-3.5 h-3.5 text-rose-600 shrink-0" /> : <ShieldCheck className="w-3.5 h-3.5 text-rose-600 shrink-0" />}
                    <span>{isDocLocked ? 'Quản lý Khóa mật khẩu' : 'Bảo vệ / Mật khẩu'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setReviewMenuGroup(null); setShowRedactionModal(true); }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <EyeOff className="w-3.5 h-3.5 text-slate-700 dark:text-slate-300 shrink-0" />
                    <span>Che mờ bảo mật (CCCD/SĐT/STK)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setReviewMenuGroup(null); setShowAesVaultModal(true); }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-emerald-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Khóa mã hóa AES-256</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setReviewMenuGroup(null); setShowSignStampModal(true); }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-red-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <PenTool className="w-3.5 h-3.5 text-red-600 shrink-0" />
                    <span>Ký tay &amp; Mộc đỏ</span>
                  </button>
                </div>
              )}
            </div>

            {/* 5. Đọc & Giọng nói */}
            <div className="relative z-50">
              <button
                type="button"
                onClick={() => setReviewMenuGroup((g) => (g === 'voice' ? null : 'voice'))}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold whitespace-nowrap transition-colors ${
                  reviewMenuGroup === 'voice' || isSpeaking || showVoiceBar
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-100'
                }`}
              >
                {isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className={`w-3.5 h-3.5 ${reviewMenuGroup === 'voice' || showVoiceBar ? 'text-white' : 'text-blue-600'}`} />}
                <span>
                  {speechLoading
                    ? 'Đang tải giọng...'
                    : isSpeaking
                    ? `Đang đọc · ${activeSpeechLang}`
                    : lang === 'vi'
                    ? 'Đọc & Giọng nói'
                    : 'Speech'}
                </span>
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
              {reviewMenuGroup === 'voice' && (
                <div className="absolute right-0 sm:left-auto left-0 top-full mt-1.5 w-64 p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl z-50 space-y-2">
                  <button
                    type="button"
                    onClick={() => { setShowVoiceBar((v) => !v); setReviewMenuGroup(null); }}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold text-left ${
                      showVoiceBar ? 'bg-red-600 text-white' : 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 hover:bg-blue-100'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Mic className="w-3.5 h-3.5 shrink-0" />
                      <span>{lang === 'vi' ? 'Nói viết chữ (Mic)' : 'Voice Dictation'}</span>
                    </span>
                    <span className="text-[10px]">{showVoiceBar ? 'ĐANG BẬT' : 'BẬT'}</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={toggleReadAloud}
                      className={`flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                        isSpeaking
                          ? 'bg-rose-600 text-white'
                          : 'border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                      <span>{isSpeaking ? 'Dừng đọc' : 'Đọc văn bản'}</span>
                    </button>
                    <select
                      value={readSpeed}
                      onChange={(e) => {
                        const next = Number(e.target.value);
                        setReadSpeed(next);
                        speechPlayerRef.current?.setRate(next);
                      }}
                      className="px-2 py-1.5 text-xs font-semibold rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 outline-none"
                      title="Tốc độ đọc (0.85x – 3.0x)"
                    >
                      <option value={0.85}>0.85x</option>
                      <option value={1}>1x</option>
                      <option value={1.25}>1.25x</option>
                      <option value={1.5}>1.5x</option>
                      <option value={1.75}>1.75x</option>
                      <option value={2}>2x</option>
                      <option value={2.5}>2.5x</option>
                      <option value={3}>3x</option>
                    </select>
                  </div>
                </div>
              )}
            </div>

            {/* 6. Macro & Nhập tệp */}
            <div className="relative z-50">
              <button
                type="button"
                onClick={() => setReviewMenuGroup((g) => (g === 'tools' ? null : 'tools'))}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold whitespace-nowrap transition-colors ${
                  recordingMacro
                    ? 'bg-red-600 text-white border-red-600 animate-pulse'
                    : reviewMenuGroup === 'tools'
                    ? 'bg-slate-800 text-white border-slate-800'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-100'
                }`}
              >
                <CircleDot className={`w-3.5 h-3.5 ${recordingMacro || reviewMenuGroup === 'tools' ? 'text-white' : 'text-red-500'}`} />
                <span>{recordingMacro ? 'Đang ghi Macro...' : lang === 'vi' ? 'Macro & Nhập' : 'Macro & Import'}</span>
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
              {reviewMenuGroup === 'tools' && (
                <div className="absolute right-0 sm:left-auto left-0 top-full mt-1.5 w-60 p-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl z-50 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (recordingMacro) {
                        setRecordingMacro(false);
                        notify(`Đã dừng ghi Macro (${macroSteps.length} bước). Bấm "Phát Macro" để dùng!`);
                      } else {
                        setMacroSteps([]);
                        setRecordingMacro(true);
                        notify('Đang ghi Macro... Hãy bấm các nút định dạng muốn lặp lại.');
                      }
                      setReviewMenuGroup(null);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-red-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <CircleDot className="w-3.5 h-3.5 text-red-500 shrink-0" />
                    <span>{recordingMacro ? 'Dừng ghi Macro' : 'Ghi Macro định dạng'}</span>
                  </button>
                  {macroSteps.length > 0 && (
                    <button
                      type="button"
                      onClick={() => { setReviewMenuGroup(null); replayMacro(); }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-emerald-50 dark:hover:bg-slate-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300 text-left"
                    >
                      <Play className="w-3.5 h-3.5 shrink-0" />
                      <span>Phát Macro ({macroSteps.length} bước)</span>
                    </button>
                  )}
                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                  <label className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-blue-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>{lang === 'vi' ? 'Nhập tệp .DOCX / HTML / MD' : 'Import .DOCX / HTML'}</span>
                    <input
                      type="file"
                      accept=".docx,.html,.htm,.txt,.md"
                      onChange={(e) => {
                        handleImportFile(e);
                        setReviewMenuGroup(null);
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
              )}
            </div>

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 hidden sm:block" />

            {/* 7. Kho Tiện ích Văn phòng (27) */}
            <button
              type="button"
              onClick={() => {
                setReviewMenuGroup(null);
                setOfficeToolSearch('');
                setShowOfficeToolsHub(true);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 shadow-2xs"
              title="Mở kho 27 tiện ích Văn phòng & Soạn thảo nhanh phân loại gọn (Báo giá, VietQR, NĐ 30, Gantt, Công nợ, Chuyển mã VN, Điều khoản mẫu...)"
            >
              <Grid className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Tiện ích Văn phòng (27) ▾' : 'Office Tools (27) ▾'}</span>
            </button>

            {/* Quick 1-click Stop/Play badges only when actively running */}
            {isSpeaking && (
              <button
                type="button"
                onClick={toggleReadAloud}
                className="flex items-center gap-1 px-2 py-1.5 rounded-md bg-rose-600 text-white text-xs font-semibold whitespace-nowrap shrink-0"
              >
                <VolumeX className="w-3.5 h-3.5" />
                <span>Dừng đọc</span>
              </button>
            )}
            {macroSteps.length > 0 && !recordingMacro && (
              <button
                type="button"
                onClick={replayMacro}
                className="flex items-center gap-1 px-2 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Phát Macro ({macroSteps.length})</span>
              </button>
            )}
          </div>
        )}

        {ribbonTab === 'view' && (
          <div className="flex flex-wrap items-center gap-2 w-full">
            {/* Views Group (Read Mode · Print Layout · 2-Page Book Spread · Web Layout · Draft) */}
            <div className="flex items-center gap-1 pr-2 border-r border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setShowImmersiveReader(true)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Chế độ Đọc</span>
              </button>
              {(
                [
                  { id: 'print', label: 'Bố cục In' },
                  { id: 'two_page', label: 'Xem 2 Trang' },
                  { id: 'web', label: 'Bố cục Web' },
                  { id: 'draft', label: 'Bản nháp' },
                ] as const
              ).map((vm) => (
                <button
                  key={vm.id}
                  type="button"
                  onClick={() => onChange({ ...payload, viewMode: vm.id })}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                    (payload.viewMode || 'print') === vm.id
                      ? 'bg-blue-100 text-blue-700 border border-blue-300 font-semibold'
                      : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {vm.label}
                </button>
              ))}
            </div>

            {/* Paper Theme Quick Swatches */}
            <div className="flex items-center gap-1 pr-2 border-r border-slate-200 dark:border-slate-700">
              <span className="text-[10px] font-semibold text-slate-400 mr-0.5 hidden sm:inline">Giấy:</span>
              {(
                [
                  { id: 'white', bg: '#ffffff', title: 'Trắng sáng' },
                  { id: 'eye_green', bg: '#E3EDCD', title: 'Xanh đậu Bảo vệ mắt' },
                  { id: 'ivory', bg: '#FDFBF5', title: 'Kem ngà' },
                  { id: 'sky', bg: '#F3F8FF', title: 'Xanh dịu mắt' },
                  { id: 'sepia', bg: '#F7EFE1', title: 'Sepia cổ điển' },
                  { id: 'dark', bg: '#0f172a', title: 'Nền tối ban đêm' },
                ] as const
              ).map((sw) => (
                <button
                  key={sw.id}
                  type="button"
                  onClick={() => onChange({ ...payload, pageColor: sw.id })}
                  title={sw.title}
                  style={{ backgroundColor: sw.bg }}
                  className={`w-5 h-5 rounded-full border transition-transform ${
                    (payload.pageColor || 'white') === sw.id
                      ? 'border-blue-600 ring-2 ring-blue-300 scale-110'
                      : 'border-slate-300 dark:border-slate-600 hover:scale-105'
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => setWpsToolboxEnabled((v) => !v)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                wpsToolboxEnabled
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 font-semibold'
                  : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
              }`}
              title={lang === 'vi' ? 'Hiện hộp công cụ đoạn văn nổi khi bấm vào đoạn văn' : 'Toggle floating Paragraph Toolbox'}
            >
              <span>{lang === 'vi' ? 'Hộp đoạn văn nổi' : 'Para Toolbox'}</span>
            </button>

            {/* Show Group (Ruler · Gridlines · Navigation Pane · Formatting Marks · Line Numbers) */}
            <button
              type="button"
              onClick={() => onChange({ ...payload, showRuler: !(payload.showRuler ?? true) })}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                (payload.showRuler ?? true) ? 'bg-blue-100 text-blue-700' : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
              }`}
            >
              <Ruler className="w-3.5 h-3.5" />
              <span>Thước cm</span>
            </button>

            <button
              type="button"
              onClick={() => onChange({ ...payload, showGridlines: !payload.showGridlines })}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                payload.showGridlines ? 'bg-blue-600 text-white' : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
              <span>Lưới canh (Gridlines)</span>
            </button>

            <button
              type="button"
              onClick={() => setShowOutline((v) => !v)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${
                showOutline ? 'bg-blue-100 text-blue-700 border border-blue-300' : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
              }`}
            >
              <ListTree className="w-3.5 h-3.5" />
              <span>Điều hướng 3-in-1</span>
            </button>

            <button
              type="button"
              onClick={() => onChange({ ...payload, showFormattingMarks: !payload.showFormattingMarks })}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${
                payload.showFormattingMarks ? 'bg-blue-600 text-white' : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
              }`}
            >
              <Pilcrow className="w-3.5 h-3.5" />
              <span>Ký tự ẩn ¶</span>
            </button>

            {/* Window & History */}
            <button
              type="button"
              onClick={() => setSplitView((v) => !v)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${
                splitView ? 'bg-indigo-600 text-white' : 'border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
              }`}
            >
              <SplitSquareVertical className="w-3.5 h-3.5" />
              <span>{splitView ? 'Tắt Split' : 'Chia đôi (Split)'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowVersionHistory(true)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 text-xs font-semibold whitespace-nowrap"
            >
              <History className="w-3.5 h-3.5" />
              <span>Lịch sử ({(payload.localVersions?.length || 0) + versions.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setShowWordCountModal(true)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium whitespace-nowrap"
            >
              <FileBarChart2 className="w-3.5 h-3.5 text-blue-600" />
              <span>Thuộc tính tệp</span>
            </button>

            <button
              type="button"
              onClick={() => setShowStickyNotes((v) => !v)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${
                showStickyNotes
                  ? 'bg-amber-500 text-white'
                  : 'border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 hover:bg-amber-100'
              }`}
            >
              <StickyNote className="w-3.5 h-3.5" />
              <span>Ghi chú dán ({payload.stickyNotes?.length || 0})</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPomodoroBar((v) => !v)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${
                showPomodoroBar
                  ? 'bg-rose-600 text-white'
                  : 'border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-200 hover:bg-rose-100'
              }`}
            >
              <Timer className="w-3.5 h-3.5" />
              <span>Pomodoro</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setDeepFocusMode(true);
                setShowPomodoroBar(true);
              }}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap"
              title="Ẩn toàn bộ thanh công cụ để tập trung viết sâu"
            >
              <Focus className="w-3.5 h-3.5 text-emerald-400" />
              <span>Focus Mode</span>
            </button>

            <div className="flex items-center gap-1 ml-auto">
              <button
                type="button"
                onClick={() => applySmartZoom('fit_page')}
                className="px-2 py-1 rounded text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-blue-50"
                title={lang === 'vi' ? 'Thu vừa trọn 1 trang giấy trên màn hình' : 'Fit Whole Page'}
              >
                Vừa trang
              </button>
              <button
                type="button"
                onClick={() => applySmartZoom('fit_width')}
                className="px-2 py-1 rounded text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-blue-50"
                title={lang === 'vi' ? 'Thu phóng vừa chiều rộng màn hình' : 'Fit Page Width'}
              >
                Vừa rộng
              </button>
              {[75, 100, 125].map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => onChange({ ...payload, zoom: z })}
                  className={`px-2 py-1 rounded text-xs font-mono ${
                    (payload.zoom || 100) === z ? 'bg-blue-600 text-white' : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {z}%
                </button>
              ))}
            </div>
          </div>
        )}

        {ribbonTab === 'help' && (
          <div className="flex flex-col gap-2 w-full text-xs">
            <div className="flex flex-wrap items-center gap-2 w-full">
              <button
                type="button"
                onClick={() => setShowHelpCenter(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-semibold whitespace-nowrap"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Trung tâm Hướng dẫn & Phím tắt</span>
              </button>

              <button
                type="button"
                onClick={() => setShowInspectorModal(true)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 font-medium whitespace-nowrap"
              >
                <FileCheck2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Kiểm tra Sức khỏe Tài liệu</span>
              </button>

              <button
                type="button"
                onClick={() => setShowTemplateLib50(true)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 font-medium whitespace-nowrap"
              >
                <FolderOpen className="w-3.5 h-3.5 text-blue-600" />
                <span>Kho 80 Biểu mẫu Đa ngành</span>
              </button>

              <button
                type="button"
                onClick={() => setShowStudentPackModal(true)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 font-medium whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                <span>Gói Sinh viên & Luận văn</span>
              </button>

              <button
                type="button"
                onClick={() => setShowImmersiveReader(true)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 font-medium whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5 text-violet-600" />
                <span>Chế độ Đọc tập trung</span>
              </button>

              {/* Inline Tell-Me Command Search right inside Help tab */}
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={helpQuickQuery}
                  onChange={(e) => setHelpQuickQuery(e.target.value)}
                  placeholder="Tìm lệnh nhanh: số trang, mục lục, ngắt trang, pdf, tab..."
                  className="w-full h-8 pl-8 pr-3 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {helpQuickQuery.trim() ? (
              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200/70 dark:border-slate-800">
                <span className="text-[11px] text-slate-500 font-medium">Lệnh khớp:</span>
                {[
                  { label: 'Chèn Ngắt trang (Ctrl+Enter)', kw: 'ngắt trang qua trang break a4 a5', run: () => insertStandardPageBreak('page') },
                  { label: 'Đặt Số trang Header/Footer', kw: 'số trang page number header footer', run: () => setRibbonTab('insert') },
                  { label: 'Chèn Mục lục tự động', kw: 'mục lục toc heading', run: insertAutoTableOfContents },
                  { label: 'Tạo Danh mục Từ viết tắt', kw: 'viết tắt acronym bảng', run: insertAbbreviationsList },
                  { label: 'Mở Chế độ Đọc sách', kw: 'đọc sách read mode immersive', run: () => setShowImmersiveReader(true) },
                  { label: 'Bật / Tắt Thước cm & Tab', kw: 'thước tab ruler leader', run: () => onChange({ ...payload, showRuler: !(payload.showRuler ?? true) }) },
                  { label: 'Xuất PDF chuẩn khổ giấy', kw: 'pdf in print xuất', run: handleExportPdf },
                  { label: 'Xuất Word (.docx)', kw: 'docx word tải xuống', run: () => exportDocument('docx') },
                  { label: 'Mở Kho 80 Biểu mẫu', kw: 'mẫu template luận văn hợp đồng công văn', run: () => setShowTemplateLib50(true) },
                  { label: 'Đổi Khổ giấy A5 / A4 / Letter', kw: 'khổ giấy a5 a4 letter lề', run: () => setRibbonTab('layout') },
                  { label: 'Thiết kế Viền trang & Watermark', kw: 'viền trang watermark màu giấy thiết kế', run: () => setRibbonTab('design') },
                ]
                  .filter((x) => `${x.label} ${x.kw}`.toLowerCase().includes(helpQuickQuery.trim().toLowerCase()))
                  .map((cmd) => (
                    <button
                      key={cmd.label}
                      type="button"
                      onClick={() => {
                        cmd.run();
                        setHelpQuickQuery('');
                      }}
                      className="px-2.5 py-1 rounded-md bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 font-semibold text-[11px]"
                    >
                      {cmd.label}
                    </button>
                  ))}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                <span><kbd className="font-mono font-bold text-slate-700 dark:text-slate-200">Ctrl+Z / Y</kbd> Hoàn tác / Làm lại</span>
                <span><kbd className="font-mono font-bold text-slate-700 dark:text-slate-200">Ctrl+Enter</kbd> Ngắt trang A5/A4/Letter</span>
                <span><kbd className="font-mono font-bold text-slate-700 dark:text-slate-200">Tab</kbd> Nhảy điểm Tab thước cm</span>
                <span><kbd className="font-mono font-bold text-slate-700 dark:text-slate-200">Ctrl+F</kbd> Tìm &amp; Thay thế</span>
                <span><kbd className="font-mono font-bold text-slate-700 dark:text-slate-200">Esc</kbd> Thoát Chế độ Đọc</span>
              </div>
            )}
          </div>
        )}
        {/* Bottom-right Compact Pin / Collapse Controls */}
        <div className="hidden md:flex items-center gap-1 ml-auto pl-2 self-end">
          <button
            type="button"
            onClick={toggleRibbonPin}
            title={ribbonPinned ? 'Bỏ neo (cho phép tự ẩn khi gõ)' : 'Neo thanh công cụ cố định'}
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold transition-colors ${
              ribbonPinned
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                : 'text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            {ribbonPinned ? <Pin className="w-3 h-3" /> : <PinOff className="w-3 h-3" />}
            <span>{ribbonPinned ? (lang === 'vi' ? 'Đang neo' : 'Pinned') : (lang === 'vi' ? 'Neo lại' : 'Pin')}</span>
          </button>
          <button
            type="button"
            onClick={toggleManualRibbonCollapse}
            title={lang === 'vi' ? 'Thu gọn thanh Ribbon (Ctrl+F1)' : 'Collapse Ribbon (Ctrl+F1)'}
            className="p-0.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 dark:hover:bg-slate-800"
          >
            <ChevronDown className="w-3.5 h-3.5 rotate-180" />
          </button>
        </div>
      </div>
      </div>
      </div>

      {/* Document Protection Lock Banner */}
      {isDocLocked && (
        <div className="no-print px-4 py-2 bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-800 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2 font-medium">
            <Lock className="w-3.5 h-3.5 text-amber-600" />
            <span>
              Tài liệu đang được bảo vệ ({payload.protection?.mode === 'readonly' ? 'Chỉ xem - Read-Only' : 'Chỉ cho phép Bình luận'}).
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowProtectModal(true)}
            className="px-3 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white font-semibold"
          >
            Mở khóa chỉnh sửa
          </button>
        </div>
      )}

      {/* Live Voice-to-Text Dictation Bar */}
      {showVoiceBar && (
        <VoiceDictationBar
          lang={lang}
          onInsertText={(text) => {
            if (!text || !text.trim()) return;
            if (isDocLocked) {
              notify(
                lang === 'vi'
                  ? 'Tài liệu đang ở chế độ Khóa chỉnh sửa — hãy bấm "Mở khóa chỉnh sửa" để chèn chữ từ giọng nói.'
                  : 'Document is read-only — unlock editing to insert dictated text.'
              );
              return;
            }
            const escaped = text
              .replace(/&/g, '&amp;')
              .replace(/</g, '&lt;')
              .replace(/>/g, '&gt;')
              .replace(/\n/g, '<br/>');
            insertHtmlAtCursor(`<span>${escaped}</span>`);
          }}
          onClose={() => setShowVoiceBar(false)}
        />
      )}

      {/* Customizable Read Aloud Studio Bar */}
      {showReadAloudBar && (
        <div className="no-print px-2.5 sm:px-4 py-2 bg-indigo-50/95 dark:bg-indigo-950/60 border-b border-indigo-200 dark:border-indigo-900 flex flex-col gap-1.5 text-xs">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={toggleReadAloud}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold text-white transition-colors whitespace-nowrap ${
                  isSpeaking ? 'bg-rose-600 hover:bg-rose-700' : 'bg-indigo-600 hover:bg-indigo-700'
                }`}
              >
                {speechLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : isSpeaking ? (
                  <VolumeX className="w-3.5 h-3.5" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
                <span>
                  {speechLoading
                    ? lang === 'vi'
                      ? 'Đang tạo giọng...'
                      : 'Preparing...'
                    : isSpeaking
                    ? `${lang === 'vi' ? 'Dừng đọc' : 'Stop'} (${activeSpeechLang})`
                    : lang === 'vi'
                    ? 'Đọc văn bản'
                    : 'Read Aloud'}
                </span>
              </button>

              {/* Voice Persona Selector */}
              <select
                value={readVoice}
                onChange={(e) => {
                  const next = e.target.value as StudioVoiceId;
                  setReadVoice(next);
                  startReadAloudWithConfig({ voice: next });
                }}
                className="px-2 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-[11px] font-semibold max-w-[210px]"
                title={lang === 'vi' ? 'Chọn giọng đọc Studio AI hoặc Giọng thiết bị 0đ' : 'Choose Studio AI or Device voice'}
              >
                {STUDIO_VOICE_OPTIONS.map((v) => (
                  <option key={v.id} value={v.id}>
                    {lang === 'vi' ? v.labelVi : v.labelEn}
                  </option>
                ))}
              </select>

              {/* Installed Device Voice Sub-selector when Device Voice chosen */}
              {readVoice === 'device' ? (
                <>
                  <select
                    value={readDeviceVoiceURI}
                    onChange={(e) => {
                      const next = e.target.value;
                      setReadDeviceVoiceURI(next);
                      startReadAloudWithConfig({ voice: 'device', deviceVoiceURI: next });
                    }}
                    className="px-2 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-[11px] font-medium max-w-[220px]"
                    title={lang === 'vi' ? 'Chọn giọng cụ thể đã cài trên máy tính/điện thoại' : 'Pick specific installed system voice'}
                  >
                    <option value="">
                      {lang === 'vi'
                        ? `Tự động chọn giọng máy (${deviceVoicesList.length})`
                        : `Auto device voice (${deviceVoicesList.length})`}
                    </option>
                    {deviceVoicesList
                      .slice()
                      .sort((a, b) => {
                        const aVi = a.lang.toLowerCase().startsWith('vi') ? 0 : 1;
                        const bVi = b.lang.toLowerCase().startsWith('vi') ? 0 : 1;
                        if (aVi !== bVi) return aVi - bVi;
                        return a.name.localeCompare(b.name);
                      })
                      .map((v) => (
                        <option key={`${v.voiceURI}_${v.name}`} value={v.voiceURI}>
                          {v.name} ({v.lang})
                        </option>
                      ))}
                  </select>
                  <select
                    value={readPitch}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      setReadPitch(next);
                      speechPlayerRef.current?.setPitch(next);
                      startReadAloudWithConfig({ voice: 'device', pitch: next });
                    }}
                    className="px-2 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-[11px] font-medium"
                    title={lang === 'vi' ? 'Cao độ giọng đọc' : 'Voice pitch'}
                  >
                    <option value={0.8}>{lang === 'vi' ? 'Tông trầm (0.8)' : 'Deep (0.8)'}</option>
                    <option value={0.92}>{lang === 'vi' ? 'Hơi trầm (0.92)' : 'Warm (0.92)'}</option>
                    <option value={1}>{lang === 'vi' ? 'Cao độ chuẩn (1.0)' : 'Normal (1.0)'}</option>
                    <option value={1.12}>{lang === 'vi' ? 'Tông sáng (1.12)' : 'Bright (1.12)'}</option>
                    <option value={1.25}>{lang === 'vi' ? 'Tông cao (1.25)' : 'High (1.25)'}</option>
                  </select>
                </>
              ) : (
                <select
                  value={readStyle}
                  onChange={(e) => {
                    const next = e.target.value as StudioStyleId;
                    setReadStyle(next);
                    startReadAloudWithConfig({ style: next });
                  }}
                  className="px-2 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-[11px] font-medium max-w-[175px]"
                  title={lang === 'vi' ? 'Phong cách đọc Studio AI' : 'Studio AI reading style'}
                >
                  {STUDIO_STYLE_OPTIONS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {lang === 'vi' ? s.labelVi : s.labelEn}
                    </option>
                  ))}
                </select>
              )}

              {/* Language Selector */}
              <select
                value={readLangMode}
                onChange={(e) => {
                  const next = e.target.value as SpeechLangMode;
                  setReadLangMode(next);
                  startReadAloudWithConfig({ langMode: next });
                }}
                className="px-2 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-[11px] font-medium max-w-[140px]"
                title={lang === 'vi' ? 'Ngôn ngữ giọng đọc' : 'Reading language'}
              >
                <option value="auto">{lang === 'vi' ? 'Tự động ngôn ngữ' : 'Auto Language'}</option>
                {SUPPORTED_SPEECH_LANGS.map((l) => (
                  <option key={l.code} value={l.code}>
                    {lang === 'vi' ? l.labelVi : l.labelEn}
                  </option>
                ))}
              </select>

              {/* Speed Selector */}
              <select
                value={readSpeed}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setReadSpeed(next);
                  speechPlayerRef.current?.setRate(next);
                }}
                className="px-2 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-[11px] font-semibold"
                title={lang === 'vi' ? 'Tốc độ đọc (0.75x – 3.0x)' : 'Reading speed'}
              >
                <option value={0.75}>0.75x</option>
                <option value={0.9}>0.9x</option>
                <option value={1}>1.0x</option>
                <option value={1.25}>1.25x</option>
                <option value={1.5}>1.5x</option>
                <option value={1.75}>1.75x</option>
                <option value={2}>2.0x</option>
                <option value={2.5}>2.5x</option>
                <option value={3}>3.0x</option>
              </select>

              {/* Export Audio MP3 */}
              <button
                type="button"
                disabled={downloadingAudioMp3}
                onClick={async () => {
                  const text = editorRef.current?.innerText?.trim();
                  if (!text) return;
                  setDownloadingAudioMp3(true);
                  try {
                    const ok = await downloadSpeechAudioMp3(
                      text,
                      readLangMode,
                      readVoice,
                      `${sanitizeFilename(title || 'tai-lieu')}.mp3`
                    );
                    notify(
                      ok
                        ? lang === 'vi'
                          ? 'Đã tải xuống tệp âm thanh đọc văn bản!'
                          : 'Downloaded audio file!'
                        : lang === 'vi'
                        ? 'Không thể xuất tệp âm thanh lúc này.'
                        : 'Could not export audio right now.'
                    );
                  } finally {
                    setDownloadingAudioMp3(false);
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-900 hover:bg-indigo-100/60 dark:hover:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold whitespace-nowrap disabled:opacity-50"
                title={lang === 'vi' ? 'Xuất bản thu âm văn bản thành tệp âm thanh' : 'Export spoken document as audio'}
              >
                <Download className="w-3.5 h-3.5" />
                <span>{downloadingAudioMp3 ? '...' : lang === 'vi' ? 'Tải Audio' : 'Save Audio'}</span>
              </button>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {activeVoiceLabel && (
                <span className="hidden md:inline text-[11px] text-indigo-700 dark:text-indigo-300 font-medium truncate max-w-[220px]">
                  {activeVoiceLabel}
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  speechPlayerRef.current?.stop();
                  setIsSpeaking(false);
                  setSpeechLoading(false);
                  setShowReadAloudBar(false);
                }}
                className="p-1.5 rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-900 text-indigo-700 dark:text-indigo-300"
                title={lang === 'vi' ? 'Đóng thanh Đọc to' : 'Close Read Aloud bar'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inline Image Alignment & Resize Bar (when user clicks any inline image) */}
      {selectedInlineImgMeta && (
        <div className="no-print px-4 py-1.5 bg-slate-900 text-white border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-blue-300">
              {lang === 'vi' ? 'Chỉnh sửa hình ảnh:' : 'Image Format:'}
            </span>
            <label className="flex items-center gap-1.5">
              <span>{selectedInlineImgMeta.widthPct}%</span>
              <input
                type="range"
                min={15}
                max={100}
                value={selectedInlineImgMeta.widthPct}
                onChange={(e) => updateInlineImg({ widthPct: Number(e.target.value) })}
                className="w-28 accent-blue-500"
              />
            </label>
            {[25, 50, 75, 100].map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => updateInlineImg({ widthPct: pct })}
                className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 font-mono text-[11px]"
              >
                {pct}%
              </button>
            ))}
            <div className="w-px h-4 bg-slate-700 mx-1" />
            <button type="button" onClick={() => updateInlineImg({ align: 'left' })} className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700">Trái</button>
            <button type="button" onClick={() => updateInlineImg({ align: 'center' })} className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700">Giữa</button>
            <button type="button" onClick={() => updateInlineImg({ align: 'right' })} className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700">Phải</button>
            <button type="button" onClick={() => updateInlineImg({ align: 'wrap-left' })} className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700">Chữ ôm phải</button>
            <button type="button" onClick={() => updateInlineImg({ align: 'wrap-right' })} className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700">Chữ ôm trái</button>
            <button
              type="button"
              onClick={() => {
                const img = selectedInlineImgRef.current;
                if (!img) return;
                const curMatch = (img.style.transform || '').match(/rotate\((-?\d+)deg\)/);
                const nextDeg = ((curMatch ? Number(curMatch[1]) : 0) + 15) % 360;
                img.style.transform = nextDeg === 0 ? '' : `rotate(${nextDeg}deg)`;
                syncFromDom();
              }}
              className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700"
              title="Xoay hình +15°"
            >
              Xoay +15°
            </button>
            <button
              type="button"
              onClick={() => {
                const img = selectedInlineImgRef.current;
                if (!img || !img.src) return;
                const w = Math.max(100, Math.min(480, Math.round(img.getBoundingClientRect().width || 240)));
                const h = Math.max(80, Math.min(420, Math.round(img.getBoundingClientRect().height || 160)));
                addFloatingObject({
                  kind: 'image',
                  x: 120,
                  y: 180,
                  w,
                  h,
                  imageUrl: img.src,
                  zIndex: 35,
                });
                img.remove();
                selectedInlineImgRef.current = null;
                setSelectedInlineImgMeta(null);
                syncFromDom();
                notify('Đã tách thành đối tượng nổi — kéo thả, đổi cỡ 8 điểm & xoay tự do!');
              }}
              className="px-2 py-0.5 rounded bg-indigo-600 hover:bg-indigo-700 font-semibold"
              title="Chuyển ảnh/Shape này sang lớp nổi để kéo thả & xoay tự do trên trang"
            >
              Tách nổi (Kéo thả & Xoay)
            </button>
            <button type="button" onClick={() => updateInlineImg({ rounded: true, shadow: true })} className="px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-700">Khung bóng</button>
            <button type="button" onClick={() => updateInlineImg({ remove: true })} className="px-2 py-0.5 rounded bg-red-600 hover:bg-red-700">Xóa ảnh</button>
          </div>
          <button type="button" onClick={() => setSelectedInlineImgMeta(null)} className="text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Microsoft Word Contextual Table Design & Layout Bar (Editable + Resizable Table Controls) */}
      {inTableCell && (
        <div className="no-print px-4 py-2 bg-slate-900 text-white border-b border-slate-800 flex flex-col gap-1.5 text-xs">
          {/* Row 1: Structure + Column/Row/Table Sizing Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-bold text-blue-300 mr-0.5">
                {lang === 'vi' ? 'Thiết kế & Kích thước Bảng:' : 'Table Layout & Size:'}
              </span>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('addRowAbove')} className="px-2 py-0.5 rounded bg-blue-700 hover:bg-blue-600 font-medium">+ Hàng trên</button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('addRowBelow')} className="px-2 py-0.5 rounded bg-blue-700 hover:bg-blue-600 font-medium">+ Hàng dưới</button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('addColLeft')} className="px-2 py-0.5 rounded bg-blue-700 hover:bg-blue-600 font-medium">+ Cột trái</button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('addColRight')} className="px-2 py-0.5 rounded bg-blue-700 hover:bg-blue-600 font-medium">+ Cột phải</button>
              <span className="text-slate-600">|</span>

              {/* Column Width Adjuster */}
              <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700">
                <span className="text-[10px] text-slate-300">Rộng cột:</span>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => mutateActiveTable('narrowCol')}
                  title="Thu hẹp cột -5%"
                  className="px-1 rounded bg-slate-700 hover:bg-slate-600 font-bold"
                >
                  −
                </button>
                <input
                  type="number"
                  min={6}
                  max={90}
                  key={`colw-${activeTableMetrics?.colIndex}-${activeTableMetrics?.colWidthPct}`}
                  defaultValue={activeTableMetrics?.colWidthPct ?? 25}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      mutateActiveTable('setColWidthPct', (e.target as HTMLInputElement).value);
                    }
                  }}
                  onBlur={(e) => mutateActiveTable('setColWidthPct', e.target.value)}
                  className="w-11 px-1 py-0 rounded bg-slate-900 border border-slate-600 text-center font-mono text-[11px] text-blue-200"
                />
                <span className="text-[10px] text-slate-400">%</span>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => mutateActiveTable('widenCol')}
                  title="Mở rộng cột +5%"
                  className="px-1 rounded bg-slate-700 hover:bg-slate-600 font-bold"
                >
                  +
                </button>
              </div>

              {/* Overall Table Width & Align */}
              <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700">
                <span className="text-[10px] text-slate-300">Rộng bảng:</span>
                <select
                  value={
                    [50, 60, 75, 85, 100].includes(activeTableMetrics?.tableWidthPct ?? 100)
                      ? String(activeTableMetrics?.tableWidthPct ?? 100)
                      : 'custom'
                  }
                  onChange={(e) => {
                    if (e.target.value !== 'custom') mutateActiveTable('setTableWidthPct', e.target.value);
                  }}
                  className="px-1 py-0 rounded bg-slate-900 border border-slate-600 text-[11px] text-emerald-300 font-mono"
                >
                  <option value="50">50%</option>
                  <option value="60">60%</option>
                  <option value="75">75%</option>
                  <option value="85">85%</option>
                  <option value="100">100%</option>
                  {![50, 60, 75, 85, 100].includes(activeTableMetrics?.tableWidthPct ?? 100) && (
                    <option value="custom">{activeTableMetrics?.tableWidthPct}%</option>
                  )}
                </select>
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('alignTableLeft')} title="Căn bảng trái" className="px-1 rounded bg-slate-700 hover:bg-slate-600 text-[10px]">L</button>
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('alignTableCenter')} title="Căn bảng giữa" className="px-1 rounded bg-slate-700 hover:bg-slate-600 text-[10px]">C</button>
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('alignTableRight')} title="Căn bảng phải" className="px-1 rounded bg-slate-700 hover:bg-slate-600 text-[10px]">R</button>
              </div>

              {/* Row Height & Distribute / AutoFit (Allows shrinking down to 12px!) */}
              <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700">
                <span className="text-[10px] text-slate-300">Cao hàng:</span>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => mutateActiveTable('decRowHeight')}
                  title="Giảm chiều cao hàng (-4px, nhỏ nhất 12px)"
                  className="px-1 rounded bg-slate-700 hover:bg-slate-600 font-bold"
                >
                  −
                </button>
                <input
                  type="number"
                  min={12}
                  max={500}
                  key={`rowh-${activeTableMetrics?.rowIndex}-${activeTableMetrics?.rowHeightPx}`}
                  defaultValue={activeTableMetrics?.rowHeightPx ?? 28}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      mutateActiveTable('setRowHeightPx', (e.target as HTMLInputElement).value);
                    }
                  }}
                  onBlur={(e) => mutateActiveTable('setRowHeightPx', e.target.value)}
                  className="w-11 px-1 py-0 rounded bg-slate-900 border border-slate-600 text-center font-mono text-[11px] text-amber-200"
                />
                <span className="text-[10px] text-slate-400">px</span>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => mutateActiveTable('incRowHeight')}
                  title="Tăng chiều cao hàng (+4px)"
                  className="px-1 rounded bg-slate-700 hover:bg-slate-600 font-bold"
                >
                  +
                </button>
              </div>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('distributeCols')} className="px-2 py-0.5 rounded bg-emerald-700 hover:bg-emerald-600 font-medium">Chia đều cột</button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('autoFitTable')} className="px-2 py-0.5 rounded bg-slate-700 hover:bg-slate-600">Tự co (AutoFit)</button>
            </div>
            <button type="button" onClick={() => highlightActiveTableCell(null)} className="text-slate-400 hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Row 2: Merge / Formulas / Style / Complete Delete Cell-Col-Row-Table */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800">
            <div className="flex flex-wrap items-center gap-1.5">
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('mergeRight')} className="px-2 py-0.5 rounded bg-indigo-700 hover:bg-indigo-600">Gộp phải</button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('mergeDown')} className="px-2 py-0.5 rounded bg-indigo-700 hover:bg-indigo-600">Gộp dưới</button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('splitCell')} className="px-2 py-0.5 rounded bg-indigo-700 hover:bg-indigo-600">Tách ô</button>
              <span className="text-slate-600">|</span>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('formulaSum')} className="px-2 py-0.5 rounded bg-emerald-800 hover:bg-emerald-700 font-mono text-[11px]">=SUM</button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('formulaAvg')} className="px-2 py-0.5 rounded bg-emerald-800 hover:bg-emerald-700 font-mono text-[11px]">=AVG</button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('sortAsc')} className="px-1.5 py-0.5 rounded bg-slate-700 hover:bg-slate-600">A→Z</button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('sortDesc')} className="px-1.5 py-0.5 rounded bg-slate-700 hover:bg-slate-600">Z→A</button>
              <span className="text-slate-600">|</span>
              <div className="flex items-center gap-1" title="Màu nền ô">
                {['#ffffff', '#eff6ff', '#ecfdf5', '#fef3c7', '#fee2e2', '#1d4ed8'].map((bg) => (
                  <button
                    key={bg}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => styleActiveTable({ cellBg: bg })}
                    className="w-4 h-4 rounded-xs border border-slate-500"
                    style={{ backgroundColor: bg }}
                  />
                ))}
              </div>
              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) styleActiveTable({ theme: e.target.value as 'office_blue' | 'finance_green' | 'dark_slate' | 'zebra' });
                  e.target.value = '';
                }}
                className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[11px]"
              >
                <option value="" disabled>Mẫu màu...</option>
                <option value="office_blue">Xanh Office</option>
                <option value="finance_green">Xanh Tài chính</option>
                <option value="dark_slate">Đen Sang trọng</option>
                <option value="zebra">Sọc Xám</option>
              </select>
              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) styleActiveTable({ borderMode: e.target.value as 'all' | 'horizontal' | 'none' | 'thick' });
                  e.target.value = '';
                }}
                className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[11px]"
              >
                <option value="" disabled>Viền...</option>
                <option value="all">Đủ khung</option>
                <option value="horizontal">Gạch ngang</option>
                <option value="thick">Viền đậm</option>
                <option value="none">Không viền</option>
              </select>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => styleActiveTable({ cellAlign: 'left' })} className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700">Trái</button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => styleActiveTable({ cellAlign: 'center' })} className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700">Giữa</button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => styleActiveTable({ cellAlign: 'right' })} className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700">Phải</button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('tableToText')} className="px-2 py-0.5 rounded bg-slate-700 hover:bg-slate-600">Bảng → Chữ</button>
              <span className="text-slate-600">|</span>

              {/* Full Delete Cell / Row / Column / Table Group */}
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('clearCell')} title="Xóa chữ bên trong ô" className="px-2 py-0.5 rounded bg-amber-900/70 hover:bg-amber-800 text-amber-200">Xóa ND ô</button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('delCellShiftLeft')} title="Xóa ô hiện tại và dịch các ô bên phải sang trái" className="px-2 py-0.5 rounded bg-rose-900/70 hover:bg-rose-800 text-rose-200 font-medium">Xóa ô ◄</button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('delCellShiftUp')} title="Xóa ô hiện tại và dịch dữ liệu bên dưới lên" className="px-2 py-0.5 rounded bg-rose-900/70 hover:bg-rose-800 text-rose-200 font-medium">Xóa ô ▲</button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('delRow')} className="px-2 py-0.5 rounded bg-rose-800/80 hover:bg-rose-700 text-white font-medium">Xóa hàng</button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('delCol')} className="px-2 py-0.5 rounded bg-rose-700 hover:bg-rose-600 text-white font-semibold">Xóa cột</button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('delTable')} className="px-2 py-0.5 rounded bg-red-600 hover:bg-red-700 text-white font-bold">Xóa bảng</button>
            </div>
            <span className="text-[10px] text-slate-400 hidden xl:inline">
              {lang === 'vi'
                ? 'Mẹo: Kéo trực tiếp viền cột/hàng hoặc ô vuông xanh góc bảng để chỉnh rộng; bấm chuột phải vào ô để xóa nhanh'
                : 'Tip: Drag borders or bottom-right grip to resize; right-click any cell for menu'}
            </span>
          </div>
        </div>
      )}

      {/* Find & Replace Bar */}
      {showFindReplace && (
        <div className="no-print px-4 py-2 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2 text-xs">
          <Search className="w-3.5 h-3.5 text-slate-400" />
          <input
            value={findText}
            onChange={(e) => setFindText(e.target.value)}
            placeholder={lang === 'vi' ? 'Tìm kiếm...' : 'Find...'}
            className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 w-44"
          />
          {findText && <span className="text-[11px] font-mono text-blue-600">{findMatchCount} kết quả</span>}
          <input
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
            placeholder={lang === 'vi' ? 'Thay thế bằng...' : 'Replace with...'}
            className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 w-44"
          />
          <button type="button" onClick={handleReplaceAll} className="px-3 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white font-medium">
            {lang === 'vi' ? 'Thay tất cả' : 'Replace All'}
          </button>
          <button type="button" onClick={() => setShowFindReplace(false)} className="ml-auto p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Workspace Body: Document Tabs + 3-in-1 Navigation Pane + Split/Paginated Canvas + AI Panel */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {showDocTabsSidebar && (
          <DocumentTabsSidebar
            lang={lang}
            tabs={resolvedDocTabs}
            activeTabId={activeDocTabId}
            summary={payload.summary || ''}
            onChangeSummary={(summary) => onChange({ ...payload, summary })}
            onSelectTab={handleSelectDocTab}
            onAddTab={handleAddDocTab}
            onRenameTab={handleRenameDocTab}
            onChangeTabIcon={handleChangeDocTabIcon}
            onDuplicateTab={handleDuplicateDocTab}
            onDeleteTab={handleDeleteDocTab}
            onClose={() => setShowDocTabsSidebar(false)}
          />
        )}

        {showOutline && (
          <Word365NavigationPane
            lang={lang}
            html={payload.html}
            outline={headings.map((h) => ({ text: h.text, tag: `H${h.level}`, idx: h.idx }))}
            onJumpToHeading={scrollToHeading}
            onMoveHeadingSection={moveHeadingSection}
            onJumpToTextMatch={jumpToTextMatch}
            onScrollToPercent={(pct) => {
              const scroller = paperScrollRef.current;
              if (scroller) {
                scroller.scrollTo({
                  top: pct * Math.max(0, scroller.scrollHeight - scroller.clientHeight),
                  behavior: 'smooth',
                });
              }
            }}
            onClose={() => setShowOutline(false)}
          />
        )}

        {/* Left Split-Screen Reference Pane (0đ Side-by-Side VinaSheet / VinaDoc / PDF) */}
        {showSplitRef && (
          <SplitReferencePane
            lang={lang}
            docs={allDocs}
            currentDocTitle={title}
            onInsertHtml={(html) => {
              insertHtmlAtCursor(html);
              notify(lang === 'vi' ? 'Đã chèn nhanh từ màn hình đối chiếu!' : 'Inserted from Split Reference!');
            }}
            onClose={() => setShowSplitRef(false)}
          />
        )}

        {/* Center Document Area (Supports Microsoft Word Vertical Split View) */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {splitView && (
            <div className="no-print h-56 shrink-0 border-b-2 border-blue-500 bg-slate-50 dark:bg-slate-950 flex flex-col overflow-hidden">
              <div className="px-4 py-1 bg-blue-600 text-white text-[11px] font-semibold flex items-center justify-between shrink-0">
                <span className="flex items-center gap-1.5">
                  <SplitSquareVertical className="w-3.5 h-3.5" />
                  Khung đối chiếu trên (Split View — Cuộn độc lập để đối chiếu khi soạn bên dưới)
                </span>
                <button type="button" onClick={() => setSplitView(false)} className="hover:underline">
                  Đóng Split
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-6 py-4">
                <div
                  className={`word-editor-canvas word-theme-${payload.documentTheme || 'default'} mx-auto ${maxWClass} bg-white dark:bg-slate-900 p-6 rounded border border-slate-200 dark:border-slate-800 text-[13px]`}
                  style={{ fontFamily: resolveFontCss(payload.fontFamily), lineHeight: payload.lineSpacing || 1.5 }}
                  dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(payload.html) }}
                />
              </div>
            </div>
          )}

          {/* 1. FIXED TOP HORIZONTAL RULER — Pinned permanently above multi-page scroller */}
          {(payload.showRuler ?? true) && payload.viewMode !== 'two_page' && payload.viewMode !== 'pageless' && (
            <div ref={hRulerRailRef} className="no-print hidden sm:block shrink-0 z-30">
              <MsOfficeProHorizontalRuler
                lang={lang}
                pageWidthPx={pageWidthPx}
                scaledPageWidthPx={rulerMetrics.widthPx || pageWidthPx * ((payload.zoom || 100) / 100)}
                offsetLeftPx={rulerMetrics.leftPx}
                pageWidthCm={pageWidthCm}
                marginsCm={marginsCm}
                firstLineIndentCm={payload.firstLineIndentCm || 0}
                leftIndentCm={payload.indentLeftCm || 0}
                rightIndentCm={payload.indentRightCm || 0}
                tabStopsCm={(payload.tabStops || []).map((tb) => tb.cm)}
                onChangeMargins={(nextCm) => onChange({ ...payload, margins: 'custom', customMargins: nextCm })}
                onChangeIndents={(next) =>
                  onChange({
                    ...payload,
                    firstLineIndentCm: next.firstLineIndentCm,
                    indentLeftCm: next.leftIndentCm,
                    indentRightCm: next.rightIndentCm,
                  })
                }
                onChangeTabStops={(nextCmList) =>
                  onChange({
                    ...payload,
                    tabStops: nextCmList.map((cm, idx) => ({
                      id: `tab_${idx}_${cm}`,
                      cm,
                      align: 'left',
                      leader: 'none',
                    })),
                  })
                }
              />
            </div>
          )}

          {/* 2. FIXED LEFT VERTICAL RULER + PAGINATED MULTI-PAGE PAPER SCROLLER */}
          <div className="flex-1 flex min-h-0 min-w-0 overflow-hidden relative">
            {(payload.showRuler ?? true) && payload.viewMode !== 'two_page' && payload.viewMode !== 'pageless' && (
              <div ref={vRulerRailRef} className="no-print hidden sm:block w-7 shrink-0 h-full z-20">
                <MsOfficeProVerticalRuler
                  lang={lang}
                  pageHeightPx={pageHeightPx}
                  pageHeightCm={pageHeightCm}
                  marginsCm={marginsCm}
                  totalPages={totalPages}
                  pageGapPx={SHEET_GAP_PX}
                  zoomFactor={(payload.zoom || 100) / 100}
                  paperTopOffsetPx={rulerMetrics.topPx}
                  onChangeMargins={(nextCm) => onChange({ ...payload, margins: 'custom', customMargins: nextCm })}
                />
              </div>
            )}

            {/* Paginated Word Paper */}
            <div
              ref={paperScrollRef}
              className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden sm:overflow-x-auto px-2 sm:px-8 py-2.5 sm:py-6"
              onMouseDown={() => setSelectedObjId(null)}
            >
            {/* Dynamic @page Print Spec matching selected A5 / A4 / Letter & Portrait / Landscape */}
            <style>{`@media print { @page { size: ${payload.pageSize} ${payload.orientation || 'portrait'}; margin: ${marginsCm.top}cm ${marginsCm.right}cm ${marginsCm.bottom}cm ${marginsCm.left}cm; } }`}</style>

            {/* Side-by-Side 2-Page Physical Sheet Spread View (A5 / A4 / Letter) */}
            {payload.viewMode === 'two_page' && (
              <div className="max-w-7xl mx-auto mb-6">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
                    <Columns2 className="w-4 h-4 text-blue-600" />
                    <span>
                      {lang === 'vi'
                        ? `Chế độ Xem 2 Trang Song Song · Chuẩn ${pageSizeSpecLabel} (${splitSpreadPages.length} trang)`
                        : `Two-Page Spread · ${pageSizeSpecLabel} (${splitSpreadPages.length} pages)`}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onChange({ ...payload, viewMode: 'print' });
                        setTimeout(() => insertStandardPageBreak('page'), 50);
                      }}
                      className="px-2.5 py-1 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold hover:bg-blue-100"
                    >
                      + Ngắt thêm trang {payload.pageSize}
                    </button>
                    <button
                      type="button"
                      onClick={() => onChange({ ...payload, viewMode: 'print' })}
                      className="px-2.5 py-1 rounded bg-blue-600 text-white font-semibold hover:bg-blue-700"
                    >
                      Quay về soạn thảo chuẩn
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
                  {splitSpreadPages.map((pgHtml, idx) => (
                    <div
                      key={`spread_${idx}`}
                      onClick={() => {
                        onChange({ ...payload, viewMode: 'print' });
                        setTimeout(() => scrollToPage(idx + 1), 80);
                      }}
                      style={{
                        aspectRatio: `${pageWidthCm} / ${pageHeightCm}`,
                        fontFamily: resolveFontCss(payload.fontFamily),
                      }}
                      className={`relative rounded-sm shadow-md overflow-hidden cursor-pointer group ${pageBgClass} ${pageBorderClass} hover:ring-2 hover:ring-blue-500 transition-all flex flex-col`}
                    >
                      <div className="px-6 py-2.5 border-b border-slate-200/80 dark:border-slate-800 grid grid-cols-3 items-center text-[10px] text-slate-400">
                        <span className="truncate">{payload.headerText || title}</span>
                        <span className="text-center font-mono text-[9.5px] opacity-70">{payload.pageSize}</span>
                        <span className="text-right font-mono font-semibold text-blue-600 dark:text-blue-400">
                          {formatPageNumberDisplay(idx + 1, splitSpreadPages.length)}
                        </span>
                      </div>
                      <div
                        className="flex-1 overflow-y-auto px-7 py-5 word-editor-canvas text-[13px]"
                        style={{ lineHeight: payload.lineSpacing || 1.55 }}
                        dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(pgHtml) }}
                      />
                      <div className="px-6 py-2.5 border-t border-slate-200/80 dark:border-slate-800 grid grid-cols-3 items-center text-[10px] text-slate-400">
                        <span className="truncate">{payload.footerText || pageSizeSpecLabel}</span>
                        <span className="text-center opacity-0 group-hover:opacity-100 text-blue-600 font-semibold transition-opacity">
                          Bấm để sửa →
                        </span>
                        <span className="text-right font-mono font-semibold text-slate-600 dark:text-slate-300">
                          Trang {idx + 1} / {splitSpreadPages.length}
                        </span>
                      </div>
                    </div>
                  ))}
                  {splitSpreadPages.length === 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        onChange({ ...payload, viewMode: 'print' });
                        setTimeout(() => insertStandardPageBreak('page'), 50);
                      }}
                      style={{ aspectRatio: `${pageWidthCm} / ${pageHeightCm}` }}
                      className="rounded-sm border-2 border-dashed border-slate-300 dark:border-slate-700 bg-white/40 dark:bg-slate-900/30 hover:border-blue-500 hover:bg-blue-50/40 dark:hover:bg-blue-950/20 flex flex-col items-center justify-center gap-2 text-slate-500 hover:text-blue-600 transition-colors p-6"
                    >
                      <SeparatorHorizontal className="w-7 h-7" />
                      <span className="text-sm font-bold">
                        {lang === 'vi' ? `+ Thêm Trang 2 chuẩn ${payload.pageSize}` : `+ Add Page 2 (${payload.pageSize})`}
                      </span>
                      <span className="text-xs text-slate-400">
                        {lang === 'vi' ? 'Hoặc nhấn Ctrl+Enter bất cứ lúc nào khi đang gõ' : 'Or press Ctrl+Enter anytime while typing'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="flex items-start justify-center">

              <div
                ref={pagePaperRef}
                className={`print-only-page relative ${
                  payload.viewMode === 'two_page' ? 'hidden' : ''
                } ${
                  payload.viewMode === 'web' || payload.viewMode === 'pageless' ? 'max-w-5xl w-full rounded-xl' : maxWClass
                } ${
                  isPrintLayoutView
                    ? 'bg-transparent border-0 shadow-none'
                    : `${pageBgClass} ${
                        payload.viewMode === 'pageless'
                          ? 'border border-slate-200/70 dark:border-slate-800 shadow-xs'
                          : 'border border-slate-200 dark:border-slate-800'
                      }`
                } ${payload.showGridlines ? 'word-gridlines' : ''} transition-transform origin-top`}
                style={{
                  width:
                    payload.viewMode === 'web' || payload.viewMode === 'pageless'
                      ? '100%'
                      : `min(100%, ${pageWidthPx}px)`,
                  minHeight: payload.viewMode === 'pageless' ? '78vh' : `${snappedTotalPaperHeightPx}px`,
                  height: isPrintLayoutView ? `${snappedTotalPaperHeightPx}px` : undefined,
                  transform: `scale(${(payload.zoom || 100) / 100})`,
                  fontFamily: resolveFontCss(payload.fontFamily),
                  borderColor: !isPrintLayoutView && payload.pageBorder && payload.pageBorder !== 'none' ? payload.pageBorderColor : undefined,
                  ['--word-margin-left' as string]: `${Math.round((marginsCm.left + (payload.indentLeftCm || 0) + (payload.hangingIndentCm || 0)) * CM_TO_PX)}px`,
                  ['--word-margin-right' as string]: `${Math.round((marginsCm.right + (payload.indentRightCm || 0)) * CM_TO_PX)}px`,
                }}
              >
              {/* Physical Full-Height Standard Page Sheets Layer (100% Full A4/Letter/A5 Sheet per Page in Print Layout) */}
              {isPrintLayoutView &&
                Array.from({ length: totalPages }, (_, pageIdx) => {
                  const sheetTop = pageIdx * sheetStridePx;
                  return (
                    <div
                      key={`physical_sheet_${pageIdx}`}
                      aria-hidden="true"
                      className={`pointer-events-none absolute left-0 right-0 z-0 ${pageBgClass} ${pageBorderClass} shadow-[0_3px_14px_rgba(15,23,42,0.09)] dark:shadow-[0_4px_18px_rgba(0,0,0,0.45)] ring-1 ring-slate-200/90 dark:ring-slate-700/80 overflow-hidden`}
                      style={{
                        top: `${sheetTop}px`,
                        height: `${pageHeightPx}px`,
                        borderColor:
                          payload.pageBorder && payload.pageBorder !== 'none' ? payload.pageBorderColor : undefined,
                      }}
                    >
                      {/* Per-Page Centered Watermark */}
                      {(confidential || payload.watermarkText) && (
                        <div className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden">
                          <span
                            className="text-5xl sm:text-6xl font-extrabold tracking-widest text-slate-400 dark:text-slate-600 -rotate-30 uppercase text-center px-6"
                            style={{ opacity: (payload.watermarkOpacity ?? 22) / 100 }}
                          >
                            {payload.watermarkText || (lang === 'vi' ? 'TÀI LIỆU MẬT' : 'CONFIDENTIAL')}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}

              {/* Per-Page 3-Column Header & Per-Page 3-Column Footer anchored cleanly to EVERY physical sheet */}
              {isPrintLayoutView &&
                Array.from({ length: totalPages }, (_, pageIdx) => {
                  const pageNumber = pageIdx + 1;
                  const hideForFirstPage = Boolean(payload.differentFirstPage) && pageNumber === 1;
                  if (hideForFirstPage) return null;
                  const sheetTop = pageIdx * sheetStridePx;
                  const isHeaderNum = showPageNums && pageNumPos.startsWith('header_');
                  const isFooterNum = showPageNums && pageNumPos.startsWith('footer_');
                  const numLabel = formatPageNumberDisplay(pageNumber, totalPages);
                  const padL = Math.max(24, Math.round(marginsCm.left * CM_TO_PX));
                  const padR = Math.max(24, Math.round(marginsCm.right * CM_TO_PX));
                  return (
                    <React.Fragment key={`sheet_hf_${pageIdx}`}>
                      {hasPerPageHeader && (
                        <div
                          onClick={() => setRibbonTab('layout')}
                          title={`Header Trang ${pageNumber}/${totalPages} — Bấm để chỉnh sửa ở tab Bố cục`}
                          style={{
                            top: `${sheetTop + 10}px`,
                            height: '36px',
                            paddingLeft: `${padL}px`,
                            paddingRight: `${padR}px`,
                          }}
                          className="absolute left-0 right-0 z-20 grid grid-cols-3 items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 border-b border-slate-200/80 dark:border-slate-800/80 cursor-pointer hover:bg-blue-50/30 dark:hover:bg-blue-950/20 transition-colors select-none"
                        >
                          <div className="text-left truncate">
                            {isHeaderNum && pageNumPos === 'header_left' ? (
                              <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">{numLabel}</span>
                            ) : (
                              <span>{payload.headerText || ''}</span>
                            )}
                          </div>
                          <div className="text-center truncate">
                            {isHeaderNum && pageNumPos === 'header_center' ? (
                              <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">{numLabel}</span>
                            ) : null}
                          </div>
                          <div className="text-right truncate">
                            {isHeaderNum && pageNumPos === 'header_right' ? (
                              <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">{numLabel}</span>
                            ) : isHeaderNum && pageNumPos === 'header_left' ? (
                              <span>{payload.headerText || ''}</span>
                            ) : payload.headerText ? (
                              <span className="opacity-70">{title}</span>
                            ) : null}
                          </div>
                        </div>
                      )}

                      {hasPerPageFooter && (
                        <div
                          onClick={() => setRibbonTab('layout')}
                          title={`Footer Trang ${pageNumber}/${totalPages} — Bấm để chỉnh sửa ở tab Bố cục`}
                          style={{
                            top: `${sheetTop + pageHeightPx - 46}px`,
                            height: '36px',
                            paddingLeft: `${padL}px`,
                            paddingRight: `${padR}px`,
                          }}
                          className="absolute left-0 right-0 z-20 grid grid-cols-3 items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-200/80 dark:border-slate-800/80 cursor-pointer hover:bg-blue-50/30 dark:hover:bg-blue-950/20 transition-colors select-none"
                        >
                          <div className="text-left truncate">
                            {isFooterNum && pageNumPos === 'footer_left' ? (
                              <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">{numLabel}</span>
                            ) : (
                              <span>{payload.footerText || ''}</span>
                            )}
                          </div>
                          <div className="text-center truncate">
                            {isFooterNum && pageNumPos === 'footer_center' ? (
                              <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">{numLabel}</span>
                            ) : null}
                          </div>
                          <div className="text-right truncate">
                            {isFooterNum && pageNumPos === 'footer_right' ? (
                              <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">{numLabel}</span>
                            ) : isFooterNum && pageNumPos === 'footer_left' ? (
                              <span>{payload.footerText || ''}</span>
                            ) : null}
                          </div>
                        </div>
                      )}
                    </React.Fragment>
                  );
                })}

              {/* Google Docs Full-Bleed Cover Image Banner */}
              {payload.coverImage && (
                <div
                  className="group relative z-10 w-full h-36 sm:h-44 overflow-hidden border-b border-slate-200 dark:border-slate-800"
                  style={
                    payload.coverImage.startsWith('linear-gradient')
                      ? { background: payload.coverImage }
                      : { backgroundImage: `url(${payload.coverImage})`, backgroundSize: 'cover', backgroundPosition: 'center' }
                  }
                >
                  <button
                    type="button"
                    onClick={() => setShowCoverPickerModal(true)}
                    className="no-print opacity-0 group-hover:opacity-100 transition-opacity absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-slate-950/65 hover:bg-slate-950/85 text-white text-[11px] font-semibold"
                  >
                    {lang === 'vi' ? 'Đổi ảnh bìa' : 'Change Cover'}
                  </button>
                </div>
              )}

              {/* Live Vertical Alignment Guide Line while dragging Ruler Tab Stop or Margin */}
              {rulerGuideCm !== null && (
                <div
                  aria-hidden="true"
                  className="no-print pointer-events-none absolute top-0 bottom-0 z-40 border-l border-dashed border-blue-500/80"
                  style={{ left: `${(rulerGuideCm / pageWidthCm) * 100}%` }}
                />
              )}

              {/* Desk-Gap Page Separator Indicators between Physical Full Sheets */}
              {isPrintLayoutView &&
                totalPages > 1 &&
                Array.from({ length: totalPages - 1 }, (_, idx) => {
                  if (manualBreakSeams.includes(idx)) return null;
                  const yPos = (idx + 1) * pageHeightPx + idx * SHEET_GAP_PX;
                  return (
                    <div
                      key={`auto_pg_${idx}`}
                      aria-hidden="true"
                      className="word-auto-page-divider no-print pointer-events-none absolute left-0 right-0 z-20 flex items-center justify-between px-4"
                      style={{ top: `${yPos}px`, height: `${SHEET_GAP_PX}px` }}
                    >
                      <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500">
                        {lang === 'vi' ? `Hết trang ${idx + 1}` : `End of Page ${idx + 1}`}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-md bg-white/95 dark:bg-slate-800/95 border border-slate-300/90 dark:border-slate-700 text-[10px] font-semibold text-blue-700 dark:text-blue-300 shadow-2xs">
                        {lang === 'vi'
                          ? `Trang ${idx + 2} / ${totalPages} · ${pageSizeSpecLabel}`
                          : `Page ${idx + 2} / ${totalPages} · ${pageSizeSpecLabel}`}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500">
                        {formatPageNumberDisplay(idx + 2, totalPages)}
                      </span>
                    </div>
                  );
                })}

              {/* Non-Print Layout Watermark (Web / Pageless / Draft) */}
              {!isPrintLayoutView && (confidential || payload.watermarkText) && (
                <div className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden z-0">
                  <span
                    className="text-5xl sm:text-6xl font-extrabold tracking-widest text-slate-400 dark:text-slate-600 -rotate-30 uppercase text-center px-6"
                    style={{ opacity: (payload.watermarkOpacity ?? 22) / 100 }}
                  >
                    {payload.watermarkText || (lang === 'vi' ? 'TÀI LIỆU MẬT' : 'CONFIDENTIAL')}
                  </span>
                </div>
              )}

              {/* Non-Print Layout Single Header (Web / Pageless only — Print Layout uses Per-Page Headers above) */}
              {!isPrintLayoutView && (() => {
                const isHeaderNum = showPageNums && pageNumPos.startsWith('header_');
                const shouldShowHeader =
                  payload.viewMode !== 'draft' &&
                  (!payload.differentFirstPage || currentPage > 1) &&
                  (Boolean(payload.headerText) || isHeaderNum);
                if (!shouldShowHeader) return null;
                const numLabel = formatPageNumberDisplay(currentPage, totalPages);
                return (
                  <div
                    onClick={() => setRibbonTab('layout')}
                    title="Header đầu trang — Bấm để chỉnh sửa ở tab Bố cục"
                    className="px-10 pt-4 pb-2 text-[11px] text-slate-500 dark:text-slate-400 border-b border-dashed border-slate-200 dark:border-slate-800 grid grid-cols-3 items-center gap-2 cursor-pointer hover:bg-blue-50/30 dark:hover:bg-blue-950/20 transition-colors"
                  >
                    <div className="text-left truncate">
                      {isHeaderNum && pageNumPos === 'header_left' ? (
                        <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">{numLabel}</span>
                      ) : (
                        <span>{payload.headerText || ''}</span>
                      )}
                    </div>
                    <div className="text-center truncate">
                      {isHeaderNum && pageNumPos === 'header_center' ? (
                        <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">{numLabel}</span>
                      ) : null}
                    </div>
                    <div className="text-right truncate">
                      {isHeaderNum && pageNumPos === 'header_right' ? (
                        <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">{numLabel}</span>
                      ) : isHeaderNum && pageNumPos === 'header_left' ? (
                        <span>{payload.headerText || ''}</span>
                      ) : payload.headerText ? (
                        <span className="opacity-70">{title}</span>
                      ) : null}
                    </div>
                  </div>
                );
              })()}

              {/* Legal Margin Line Numbers Gutter (A9) */}
              {payload.showLineNumbers && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute left-2 top-20 bottom-12 w-7 flex flex-col text-right pr-1.5 font-mono text-[10px] text-slate-400/80 border-r border-slate-200/70 dark:border-slate-800 overflow-hidden z-10"
                  style={{ lineHeight: `${Math.round(15 * (payload.lineSpacing || 1.65))}px` }}
                >
                  {Array.from({ length: 42 }, (_, idx) => (
                    <div key={idx}>{idx + 1}</div>
                  ))}
                </div>
              )}

              {/* WPS Floating Paragraph Smart Toolbox */}
              {wpsToolboxEnabled && wpsToolboxTopPx !== null && !isDocLocked && (
                <WpsParagraphToolbox
                  lang={lang}
                  topPx={wpsToolboxTopPx}
                  lineSpacing={payload.lineSpacing || 1.5}
                  onChangeLineSpacing={(val) => onChange({ ...payload, lineSpacing: val })}
                  onIndent={() => exec('indent')}
                  onOutdent={() => exec('outdent')}
                  onToggleSpaceAfter={() =>
                    onChange({
                      ...payload,
                      paragraphSpaceAfterPt: (payload.paragraphSpaceAfterPt ?? 6) > 2 ? 0 : 8,
                    })
                  }
                  onMoveBlockUp={() => handleMoveActiveBlock(-1)}
                  onMoveBlockDown={() => handleMoveActiveBlock(1)}
                  onCleanEmptyLines={handleCleanEmptyLinesWps}
                  onToggleBlockUppercase={handleToggleActiveBlockCase}
                  onClose={() => setWpsToolboxTopPx(null)}
                />
              )}

              {/* Interactive Rich Text Canvas with Faded Ghost Placeholder & True Centimeter Margins */}
              <div className="relative z-10">
                {isEditorEmpty && !isComposing && objects.length === 0 && (
                  <div
                    aria-hidden="true"
                    className="word-editor-placeholder no-print pointer-events-none select-none absolute inset-0 z-0 transition-opacity duration-150 text-slate-400/70 dark:text-slate-500/65"
                    style={{
                      lineHeight: payload.lineSpacing || 1.65,
                      paddingTop: `${effectiveTopPadPx}px`,
                      paddingBottom: `${effectiveBottomPadPx}px`,
                      paddingLeft: `${Math.round((marginsCm.left + (payload.indentLeftCm || 0) + (payload.hangingIndentCm || 0)) * CM_TO_PX)}px`,
                      paddingRight: `${Math.round((marginsCm.right + (payload.indentRightCm || 0)) * CM_TO_PX)}px`,
                    }}
                  >
                    <div className="text-[1.875rem] font-bold leading-[1.25] mb-3 tracking-tight">
                      {lang === 'vi' ? 'Tiêu đề tài liệu mới' : 'Untitled document'}
                    </div>
                    <p className="text-[15px] leading-relaxed font-normal">
                      {lang === 'vi' ? (
                        <>
                          Bắt đầu nhập nội dung tại đây hoặc sử dụng{' '}
                          <span className="font-semibold text-slate-400/90 dark:text-slate-400/80">Trợ lý AI</span> ở thanh bên phải để soạn thảo nhanh bằng tiếng Việt và tiếng Anh.
                        </>
                      ) : (
                        <>
                          Start typing here or use the{' '}
                          <span className="font-semibold text-slate-400/90 dark:text-slate-400/80">AI Assistant</span> on the right panel to draft quickly in Vietnamese and English.
                        </>
                      )}
                    </p>
                  </div>
                )}
                <div
                  ref={editorRef}
                  contentEditable={!isDocLocked}
                  suppressContentEditableWarning
                  onCompositionStart={() => setIsComposing(true)}
                  onCompositionEnd={() => {
                    setIsComposing(false);
                    if (editorRef.current) {
                      setIsEditorEmpty(isBlankOrPlaceholderWordHtml(editorRef.current.innerHTML));
                    }
                  }}
                  onPaste={(e) => {
                    setIsEditorEmpty(false);
                    const cd = e.clipboardData;
                    if (!cd) return;
                    // Auto-compress pasted clipboard image files to prevent oversized base64 payloads
                    if (cd.files && cd.files.length > 0) {
                      const imgFile = Array.from(cd.files).find((f) => f.type.startsWith('image/'));
                      if (imgFile) {
                        e.preventDefault();
                        void compressImageFileToDataUrl(imgFile, 1280, 0.82)
                          .then(({ dataUrl: compressed, savedPct }) => {
                            insertHtmlAtCursor(
                              `<p><img src="${compressed}" alt="Pasted image" style="width:72%;height:auto;border-radius:8px;display:block;margin:12px auto;" /></p>`
                            );
                            notify(
                              lang === 'vi'
                                ? `Đã dán & tự động nén ảnh${savedPct > 10 ? ` (giảm ${savedPct}% dung lượng)` : ''}!`
                                : `Pasted & auto-compressed image${savedPct > 10 ? ` (${savedPct}% smaller)` : ''}!`
                            );
                          })
                          .catch(() => {});
                        return;
                      }
                      return;
                    }
                    const plain = cd.getData('text/plain') || '';
                    const htmlData = cd.getData('text/html') || '';
                    if (!plain && !htmlData) return;

                    e.preventDefault();
                    const escapeHtml = (s: string) =>
                      s
                        .replace(/&/g, '&amp;')
                        .replace(/</g, '&lt;')
                        .replace(/>/g, '&gt;');

                    let insertHtml = '';
                    const hasRichStructure =
                      Boolean(htmlData) && /<(table|h[1-6]|ul|ol|img|strong|b|em|i|blockquote)\b/i.test(htmlData);

                    if (hasRichStructure) {
                      try {
                        const doc = new DOMParser().parseFromString(htmlData, 'text/html');
                        doc.querySelectorAll('script, style, meta, link, iframe, object').forEach((n) => n.remove());
                        doc.querySelectorAll('*').forEach((node) => {
                          const el = node as HTMLElement;
                          Array.from(el.attributes).forEach((attr) => {
                            if (/^on/i.test(attr.name)) el.removeAttribute(attr.name);
                          });
                          if (el.style) {
                            el.style.removeProperty('position');
                            el.style.removeProperty('height');
                            el.style.removeProperty('max-height');
                            el.style.removeProperty('overflow');
                            el.style.removeProperty('background');
                            el.style.removeProperty('background-color');
                          }
                        });
                        // Split <br> sequences inside paragraphs/divs into discrete paragraphs so pagination respects header/footer
                        doc.querySelectorAll('p, div').forEach((blk) => {
                          if (blk.querySelector('table, ul, ol, img, div, p, h1, h2, h3, h4')) return;
                          if (blk.querySelectorAll('br').length >= 1) {
                            const parts = blk.innerHTML
                              .split(/<br\s*\/?>/gi)
                              .map((part) => part.trim())
                              .filter(Boolean);
                            if (parts.length > 1) {
                              const frag = doc.createDocumentFragment();
                              parts.forEach((part) => {
                                const p = doc.createElement('p');
                                p.innerHTML = part;
                                frag.appendChild(p);
                              });
                              blk.replaceWith(frag);
                            }
                          }
                        });
                        insertHtml = doc.body.innerHTML.trim();
                      } catch {
                        insertHtml = '';
                      }
                    }

                    if (!insertHtml && plain) {
                      const lines = plain.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
                      insertHtml = lines
                        .map((line) => (line.trim() ? `<p>${escapeHtml(line)}</p>` : '<p><br></p>'))
                        .join('');
                    }

                    if (insertHtml) {
                      document.execCommand('insertHTML', false, insertHtml);
                      syncFromDom();
                    }
                  }}
                  onInput={() => {
                    syncFromDom();
                    detectSlashCommandAtCaret();
                    detectInlineAtMenuAtCaret();
                    updateWpsParagraphAnchor();
                    if (autoCollapseRibbon && !ribbonPinned) {
                      setRibbonCollapsed(true);
                      setRibbonHoverOpen(false);
                    }
                  }}
                  onClick={(e) => {
                    handleCanvasClick(e);
                    if (autoCollapseRibbon && !ribbonPinned && ribbonHoverOpen) {
                      setRibbonHoverOpen(false);
                    }
                    window.setTimeout(updateWpsParagraphAnchor, 15);
                    window.setTimeout(updateFloatingSelectionToolbar, 20);
                  }}
                  onDoubleClick={handleCanvasDoubleClick}
                  onMouseMove={handleCanvasMouseMove}
                  onMouseDown={handleCanvasMouseDown}
                  onMouseLeave={() => {
                    if (!isResizingTableRef.current) setTableHoverEdge(null);
                  }}
                  onContextMenu={handleCanvasContextMenu}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      if (floatingSelBar) setFloatingSelBar(null);
                      if (inlineAtMenu) {
                        setInlineAtMenu(null);
                        return;
                      }
                    }
                    if (
                      autoCollapseRibbon &&
                      !ribbonPinned &&
                      !e.ctrlKey &&
                      !e.metaKey &&
                      !e.altKey &&
                      (e.key.length === 1 || e.key === 'Enter' || e.key === 'Backspace')
                    ) {
                      setRibbonCollapsed(true);
                      setRibbonHoverOpen(false);
                    }
                    if (
                      e.key === ' ' &&
                      !isComposing &&
                      (payload.autoMarkdownEnabled ?? true) &&
                      editorRef.current &&
                      tryAutoFormatMarkdownOnSpace(editorRef.current)
                    ) {
                      e.preventDefault();
                      syncFromDom();
                      return;
                    }
                    if (
                      isEditorEmpty &&
                      !e.ctrlKey &&
                      !e.metaKey &&
                      !e.altKey &&
                      (e.key.length === 1 || e.key === 'Enter' || e.key === 'Tab')
                    ) {
                      setIsEditorEmpty(false);
                    }
                    if (payload.trackChangesEnabled && handleTrackChangesLiveKeyDown(e)) {
                      return;
                    }
                    handleCanvasKeyDown(e);
                  }}
                  onMouseUp={() => {
                    saveSelection();
                    handleCanvasMouseUp();
                    window.setTimeout(updateFloatingSelectionToolbar, 15);
                  }}
                  onBlur={() => {
                    setIsComposing(false);
                    saveSelection();
                    if (editorRef.current) {
                      setIsEditorEmpty(isBlankOrPlaceholderWordHtml(editorRef.current.innerHTML));
                    }
                  }}
                  onKeyUp={() => {
                    saveSelection();
                    updateWpsParagraphAnchor();
                    updateFloatingSelectionToolbar();
                    const sel = window.getSelection();
                    const anchorEl =
                      sel?.anchorNode?.nodeType === Node.ELEMENT_NODE
                        ? (sel.anchorNode as HTMLElement)
                        : sel?.anchorNode?.parentElement;
                    const td = (anchorEl?.closest('td, th') as HTMLTableCellElement | null) || null;
                    if (td !== selectedTableCellRef.current) {
                      highlightActiveTableCell(td);
                    } else if (td) {
                      refreshActiveTableMetrics(td);
                    }
                    onLocationChange?.(lang === 'vi' ? 'Đang soạn thảo VinaDoc' : 'Editing VinaDoc');
                  }}
                  style={{
                    lineHeight: payload.lineSpacing || 1.65,
                    columnCount: payload.columns || 1,
                    columnGap: '2rem',
                    minHeight: isPrintLayoutView ? `${snappedTotalPaperHeightPx}px` : `${Math.max(700, pageHeightPx - 90)}px`,
                    paddingTop: `${effectiveTopPadPx}px`,
                    paddingBottom: `${effectiveBottomPadPx}px`,
                    paddingLeft: `${Math.round((marginsCm.left + (payload.indentLeftCm || 0) + (payload.hangingIndentCm || 0)) * CM_TO_PX)}px`,
                    paddingRight: `${Math.round((marginsCm.right + (payload.indentRightCm || 0)) * CM_TO_PX)}px`,
                    textIndent: payload.hangingIndentCm
                      ? `-${Math.round(payload.hangingIndentCm * CM_TO_PX)}px`
                      : payload.firstLineIndentCm
                      ? `${Math.round(payload.firstLineIndentCm * CM_TO_PX)}px`
                      : undefined,
                  }}
                  className={`word-editor-canvas word-theme-${payload.documentTheme || 'default'} ${
                    payload.showFormattingMarks ? 'show-formatting-marks' : ''
                  } ${payload.hyphenation ? 'word-hyphenation' : ''} ${
                    trackMarkupMode === 'final' ? 'tc-final-preview' : ''
                  } ${
                    tableHoverEdge === 'col' ? 'table-hover-col' : tableHoverEdge === 'row' ? 'table-hover-row' : ''
                  } ${tableResizeGuide ? 'table-resizing' : ''} relative z-10 text-[15px]`}
                />
              </div>

              {/* Floating Table Column/Row Quick Handles, Corner Width Grip & Live Resize Guide */}
              <WordTableOverlay
                lang={lang}
                metrics={activeTableMetrics}
                resizeGuide={tableResizeGuide}
                onNudgeColWidth={(delta) => {
                  const cur = activeTableMetrics?.colWidthPct ?? 25;
                  mutateActiveTable('setColWidthPct', String(cur + delta));
                }}
                onDeleteCol={() => mutateActiveTable('delCol')}
                onAddRowBelow={() => mutateActiveTable('addRowBelow')}
                onDeleteRow={() => mutateActiveTable('delRow')}
                onDeleteCellShiftLeft={() => mutateActiveTable('delCellShiftLeft')}
                onStartCornerResize={startTableCornerResize}
              />

              {/* Floating Interactive Objects Layer (Textboxes, Resizable Images, Signatures, Stamps) */}
              <WordFloatingLayer
                objects={objects}
                selectedId={selectedObjId}
                pageWidthPx={pageWidthPx}
                lang={lang}
                onSelect={setSelectedObjId}
                onUpdate={updateFloatingObject}
                onDuplicate={duplicateFloatingObject}
                onDelete={deleteFloatingObject}
              />

              {/* Non-Print Layout Single Footer (Web / Pageless only — Print Layout uses Per-Page Footers above) */}
              {!isPrintLayoutView && (() => {
                const isFooterNum = showPageNums && pageNumPos.startsWith('footer_');
                const shouldShowFooter =
                  payload.viewMode !== 'draft' &&
                  (!payload.differentFirstPage || currentPage > 1) &&
                  (Boolean(payload.footerText) || isFooterNum);
                if (!shouldShowFooter) return null;
                const numLabel = formatPageNumberDisplay(currentPage, totalPages);
                return (
                  <div
                    onClick={() => setRibbonTab('layout')}
                    title="Footer chân trang — Bấm để chỉnh sửa ở tab Bố cục"
                    className="px-10 pb-4 pt-2 text-[11px] text-slate-500 dark:text-slate-400 border-t border-dashed border-slate-200 dark:border-slate-800 grid grid-cols-3 items-center gap-2 cursor-pointer hover:bg-blue-50/30 dark:hover:bg-blue-950/20 transition-colors"
                  >
                    <div className="text-left truncate">
                      {isFooterNum && pageNumPos === 'footer_left' ? (
                        <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">{numLabel}</span>
                      ) : (
                        <span>{payload.footerText || ''}</span>
                      )}
                    </div>
                    <div className="text-center truncate">
                      {isFooterNum && pageNumPos === 'footer_center' ? (
                        <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">{numLabel}</span>
                      ) : null}
                    </div>
                    <div className="text-right truncate">
                      {isFooterNum && pageNumPos === 'footer_right' ? (
                        <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">{numLabel}</span>
                      ) : isFooterNum && pageNumPos === 'footer_left' ? (
                        <span>{payload.footerText || ''}</span>
                      ) : null}
                    </div>
                  </div>
                );
              })()}
              </div>
            </div>
            </div>
          </div>
        </div>

        {/* Google Docs Suggesting Mode Drawer */}
        {showSuggestingDrawer && (
          <SuggestingModeDrawer
            lang={lang}
            suggestingMode={Boolean(payload.suggestingMode)}
            onToggleMode={(enabled) => onChange({ ...payload, suggestingMode: enabled })}
            suggestions={payload.pendingSuggestions || []}
            selectedText={selectedQuoteText}
            onAddSuggestion={handleAddInlineSuggestion}
            onAcceptSuggestion={handleAcceptInlineSuggestion}
            onRejectSuggestion={handleRejectInlineSuggestion}
            onClose={() => setShowSuggestingDrawer(false)}
          />
        )}

        {/* OnlyOffice Strict Co-Editing & Clause Approval Drawer */}
        {showStrictClauseDrawer && (
          <StrictCollabClauseApprovalDrawer
            lang={lang}
            docTitle={title}
            html={payload.html}
            strictMode={strictCollabMode}
            onToggleStrictMode={(strict) => {
              setStrictCollabMode(strict);
              notify(
                strict
                  ? lang === 'vi'
                    ? 'Đã bật chế độ Strict Lock: các đoạn đang sửa sẽ khóa cục bộ tới khi bấm Lưu.'
                    : 'Strict Lock mode enabled: edits stay locked locally until saved.'
                  : lang === 'vi'
                  ? 'Đã chuyển về chế độ Fast Co-Editing thời gian thực.'
                  : 'Switched back to Fast real-time Co-Editing.'
              );
            }}
            onSaveStrictCheckpoint={() => {
              onSaveNow?.();
              notify(
                lang === 'vi'
                  ? 'Đã đồng bộ & phát hành bản khóa đoạn Strict Lock cho cả nhóm!'
                  : 'Synced & published Strict Lock checkpoint to team!'
              );
            }}
            onInsertApprovalTable={(tableHtml) => {
              insertHtmlAtCursor(tableHtml);
              notify(
                lang === 'vi'
                  ? 'Đã chèn Bảng Nhật ký Phê duyệt Điều khoản!'
                  : 'Inserted Clause Approval Log Table!'
              );
            }}
            onClose={() => setShowStrictClauseDrawer(false)}
          />
        )}

        {/* Apache OpenOffice Navigator Pro Tree Drawer */}
        {showNavigatorDrawer && (
          <OpenOfficeNavigatorDrawer
            lang={lang}
            editorRef={editorRef}
            html={payload.html}
            bookmarks={payload.bookmarks}
            onClose={() => setShowNavigatorDrawer(false)}
          />
        )}

        {/* Layout -> Arrange -> Selection Pane Drawer */}
        {showSelectionPane && (
          <SelectionPaneDrawer
            lang={lang}
            objects={objects}
            selectedId={selectedObjId}
            pageWidthPx={pageWidthPx}
            onSelect={setSelectedObjId}
            onUpdate={updateFloatingObject}
            onDelete={deleteFloatingObject}
            onClose={() => setShowSelectionPane(false)}
          />
        )}

        {/* Sticky Notes Margin Drawer */}
        {showStickyNotes && (
          <StickyNotesDrawer
            lang={lang}
            notes={payload.stickyNotes || []}
            onChangeNotes={(nextNotes) => onChange({ ...payload, stickyNotes: nextNotes })}
            onClose={() => setShowStickyNotes(false)}
          />
        )}

        {/* Quick Review Highlight & Action Checklist Drawer (0đ) */}
        {showQuickReview && (
          <QuickReviewChecklistDrawer
            lang={lang}
            docKey={title || 'vinadoc_default'}
            getSelectedText={() => window.getSelection()?.toString().trim() || ''}
            onHighlightSelection={(markId, bgHex) => {
              const sel = window.getSelection();
              const root = editorRef.current;
              if (!sel || sel.rangeCount === 0 || !root) return;
              const range = sel.getRangeAt(0);
              if (range.collapsed || !root.contains(range.commonAncestorContainer)) return;
              try {
                const mark = document.createElement('mark');
                mark.setAttribute('data-vina-review-id', markId);
                mark.style.backgroundColor = bgHex;
                mark.style.padding = '1px 3px';
                mark.style.borderRadius = '3px';
                const extracted = range.extractContents();
                mark.appendChild(extracted);
                range.insertNode(mark);
                sel.removeAllRanges();
                syncFromDom(undefined, true);
              } catch {
                // fallback if range spans partial nodes
              }
            }}
            onJumpToMark={(markId) => {
              const el = editorRef.current?.querySelector(
                `mark[data-vina-review-id="${markId}"]`
              ) as HTMLElement | null;
              if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                el.style.outline = '2px solid #2563eb';
                setTimeout(() => {
                  el.style.outline = '';
                }, 1600);
              }
            }}
            onClearAllMarks={() => {
              const root = editorRef.current;
              if (!root) return;
              root.querySelectorAll('mark[data-vina-review-id]').forEach((mark) => {
                const parent = mark.parentNode;
                while (mark.firstChild) parent?.insertBefore(mark.firstChild, mark);
                mark.remove();
              });
              syncFromDom(undefined, true);
              notify(lang === 'vi' ? 'Đã gỡ toàn bộ màu highlight rà soát, sẵn sàng in!' : 'Cleared all review highlights!');
            }}
            onClose={() => setShowQuickReview(false)}
          />
        )}

        {/* Inline Comments & @Mention Drawer (A3) */}
        {showInlineComments && (
          <InlineCommentsDrawer
            lang={lang}
            comments={payload.inlineComments || []}
            selectedQuote={selectedQuoteText}
            onAddComment={handleAddInlineComment}
            onReply={(cid, replyText) => {
              onChange({
                ...payload,
                inlineComments: (payload.inlineComments || []).map((c) =>
                  c.id === cid
                    ? {
                        ...c,
                        replies: [
                          ...c.replies,
                          { id: `rep_${Date.now()}`, author: lang === 'vi' ? 'Bạn' : 'You', text: replyText, timestamp: Date.now() },
                        ],
                      }
                    : c
                ),
              });
            }}
            onToggleResolve={(cid) => {
              onChange({
                ...payload,
                inlineComments: (payload.inlineComments || []).map((c) =>
                  c.id === cid ? { ...c, resolved: !c.resolved } : c
                ),
              });
            }}
            onDelete={(cid) => {
              const mark = editorRef.current?.querySelector(`mark[data-comment-id="${cid}"]`);
              if (mark) {
                const parent = mark.parentNode;
                while (mark.firstChild) parent?.insertBefore(mark.firstChild, mark);
                mark.remove();
                syncFromDom({ inlineComments: (payload.inlineComments || []).filter((c) => c.id !== cid) });
              } else {
                onChange({ ...payload, inlineComments: (payload.inlineComments || []).filter((c) => c.id !== cid) });
              }
            }}
            onFocusComment={(cid) => {
              const mark = editorRef.current?.querySelector(`mark[data-comment-id="${cid}"]`) as HTMLElement | null;
              if (mark) {
                mark.scrollIntoView({ behavior: 'smooth', block: 'center' });
                mark.style.outline = '2px solid #f59e0b';
                setTimeout(() => {
                  mark.style.outline = '';
                }, 1500);
              }
            }}
            onClose={() => setShowInlineComments(false)}
          />
        )}

        {/* Track Changes Review Drawer */}
        {showTrackDrawer && (
          <TrackChangesDrawer
            lang={lang}
            enabled={Boolean(payload.trackChangesEnabled)}
            changes={payload.trackedChanges || []}
            markupViewMode={trackMarkupMode}
            onChangeMarkupViewMode={setTrackMarkupMode}
            onToggleEnabled={() => onChange({ ...payload, trackChangesEnabled: !payload.trackChangesEnabled })}
            onAddProposedEdit={(orig, nextTxt, reason) => addTrackedChange(orig, nextTxt, reason)}
            onAccept={handleAcceptTrackedChange}
            onReject={handleRejectTrackedChange}
            onAcceptAll={handleAcceptAllTracked}
            onRejectAll={handleRejectAllTracked}
            onFocusChange={handleFocusTrackedChange}
            onClose={() => setShowTrackDrawer(false)}
          />
        )}

        {/* Right Gemini Word AI Assistant */}
        {showAiPanel && (
          <aside className="no-print w-full sm:w-88 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col shrink-0 z-20">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{t(lang, 'wordAiTitle')}</h3>
              </div>
              <button type="button" onClick={onCloseAiPanel} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 flex-1 overflow-y-auto space-y-4">
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { id: 'draft', label: t(lang, 'wordDraft') },
                  { id: 'rewrite', label: t(lang, 'wordRewrite') },
                  { id: 'summarize', label: t(lang, 'wordSummarize') },
                  { id: 'expand', label: t(lang, 'wordExpand') },
                  { id: 'translate_en', label: t(lang, 'wordTranslateEn') },
                  { id: 'translate_vi', label: t(lang, 'wordTranslateVi') },
                  { id: 'proofread', label: t(lang, 'wordProofread') },
                ].map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => setAiAction(act.id)}
                    className={`px-2.5 py-2 rounded-lg text-xs font-medium text-left border transition-colors ${
                      aiAction === act.id
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {act.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    {lang === 'vi' ? 'Ngôn ngữ xuất' : 'Output Language'}
                  </label>
                  <select
                    value={aiLang}
                    onChange={(e) => setAiLang(e.target.value as 'vi' | 'en' | 'bilingual')}
                    className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="vi">Tiếng Việt</option>
                    <option value="en">English</option>
                    <option value="bilingual">Song ngữ VI - EN</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    {lang === 'vi' ? 'Văn phong' : 'Tone'}
                  </label>
                  <select
                    value={aiTone}
                    onChange={(e) => setAiTone(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="professional">{lang === 'vi' ? 'Chuyên nghiệp' : 'Professional'}</option>
                    <option value="executive">{lang === 'vi' ? 'Điều hành' : 'Executive'}</option>
                    <option value="legal">{lang === 'vi' ? 'Hành chính - Pháp lý' : 'Legal'}</option>
                    <option value="persuasive">{lang === 'vi' ? 'Thuyết phục' : 'Persuasive'}</option>
                  </select>
                </div>
              </div>

              <textarea
                rows={4}
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder={t(lang, 'wordAiPlaceholder')}
                className="w-full p-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />

              <button
                type="button"
                disabled={aiLoading}
                onClick={() => runWordAi()}
                className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-2"
              >
                {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>
                  {aiLoading
                    ? lang === 'vi'
                      ? 'Đang tạo nội dung...'
                      : 'Generating...'
                    : lang === 'vi'
                      ? 'Chạy trợ lý AI'
                      : 'Run AI Assistant'}
                </span>
              </button>

              {aiError && <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-xs">{aiError}</div>}

              {aiPreviewHtml && (
                <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {lang === 'vi' ? 'Bản xem trước từ AI' : 'AI Preview'}
                    </span>
                    <button type="button" onClick={() => setAiPreviewHtml('')} className="text-[11px] text-slate-400">
                      {lang === 'vi' ? 'Xóa' : 'Clear'}
                    </button>
                  </div>
                  <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 max-h-64 overflow-y-auto text-xs word-editor-canvas" dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(aiPreviewHtml) }} />
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => applyAiResult('insert')} className="py-2 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium">
                      {t(lang, 'wordInsertBelow')}
                    </button>
                    <button type="button" onClick={() => applyAiResult('replace')} className="py-2 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium">
                      {t(lang, 'wordReplaceAll')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Frosted Mobile Bottom Quick-Format Dock (< md) */}
      <div className="no-print md:hidden flex items-center justify-between gap-1 px-2 py-1.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 shrink-0 w-full max-w-full overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleUndo}
            disabled={!historyMeta.canUndo}
            className="w-7 h-7 rounded-lg flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-35"
            title="Hoàn tác"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={!historyMeta.canRedo}
            className="w-7 h-7 rounded-lg flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-35"
            title="Làm lại"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('bold')}
            className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs ${
              activeFormats.bold
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
            }`}
            title="In đậm"
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('italic')}
            className={`w-7 h-7 rounded-lg flex items-center justify-center ${
              activeFormats.italic
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
            }`}
            title="In nghiêng"
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('insertUnorderedList')}
            className={`w-7 h-7 rounded-lg flex items-center justify-center ${
              activeFormats.ul
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
            }`}
            title="Danh sách"
          >
            <List className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => insertStandardPageBreak('page')}
            className="h-7 px-1.5 rounded-lg flex items-center gap-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-semibold whitespace-nowrap"
            title="Ngắt trang"
          >
            <SeparatorHorizontal className="w-3.5 h-3.5 text-blue-600" />
            <span>Trang</span>
          </button>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setShowVoiceBar((v) => !v)}
            className={`h-7 px-2 rounded-lg flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap transition-colors ${
              showVoiceBar
                ? 'bg-rose-600 text-white animate-pulse'
                : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
            }`}
            title="Nói viết chữ (Voice Dictation)"
          >
            <Mic className="w-3.5 h-3.5" />
            <span>Nói</span>
          </button>
          <button
            type="button"
            onClick={() => setShowImmersiveReader(true)}
            className="h-7 px-2 rounded-lg flex items-center gap-1 bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 text-[11px] font-semibold whitespace-nowrap"
            title="Chế độ Đọc & Đọc giọng Studio"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Đọc</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileToolsOpen((v) => !v)}
            className={`h-7 px-2 rounded-lg flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap ${
              mobileToolsOpen
                ? 'bg-blue-600 text-white'
                : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>{mobileToolsOpen ? 'Ẩn' : 'Công cụ'}</span>
          </button>
        </div>
      </div>

      {/* Microsoft Word 365 Bottom Status Bar */}
      <footer className="no-print h-8 px-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
        <div className="flex items-center gap-2 tabular-nums whitespace-nowrap relative">
          {/* Standard Page Navigation Controls (Prev / Page X of Y / Next + Quick Jump) */}
          <div className="flex items-center gap-0.5 bg-slate-100 dark:bg-slate-800 rounded px-1 py-0.5">
            <button
              type="button"
              onClick={() => scrollToPage(currentPage - 1)}
              disabled={currentPage <= 1}
              className="p-0.5 rounded hover:bg-white dark:hover:bg-slate-700 disabled:opacity-35"
              title={lang === 'vi' ? 'Trang trước' : 'Previous Page'}
            >
              <ChevronLeft className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                setPageJumpVal(String(currentPage));
                setShowPageJump((v) => !v);
              }}
              className="px-1.5 font-semibold text-slate-700 dark:text-slate-200 hover:text-blue-600"
              title={lang === 'vi' ? 'Nhấn để đi nhanh tới trang bất kỳ' : 'Click to jump to page'}
            >
              {formatPageNumberDisplay(currentPage, totalPages)}
            </button>
            <button
              type="button"
              onClick={() => scrollToPage(currentPage + 1)}
              disabled={currentPage >= totalPages}
              className="p-0.5 rounded hover:bg-white dark:hover:bg-slate-700 disabled:opacity-35"
              title={lang === 'vi' ? 'Trang sau' : 'Next Page'}
            >
              <ChevronRight className="w-3 h-3" />
            </button>
          </div>

          {showPageJump && (
            <div className="absolute left-0 bottom-9 z-50 p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg flex items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                {lang === 'vi' ? 'Đến trang:' : 'Go to:'}
              </span>
              <input
                type="number"
                min={1}
                max={totalPages}
                value={pageJumpVal}
                onChange={(e) => setPageJumpVal(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    scrollToPage(Number(pageJumpVal) || 1);
                    setShowPageJump(false);
                  }
                }}
                className="w-12 px-1.5 py-0.5 text-xs text-center rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <button
                type="button"
                onClick={() => {
                  scrollToPage(Number(pageJumpVal) || 1);
                  setShowPageJump(false);
                }}
                className="px-2 py-0.5 rounded bg-blue-600 text-white text-[11px] font-semibold"
              >
                OK
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => insertStandardPageBreak('page')}
            className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-blue-50 dark:hover:bg-blue-950/50 text-blue-600 dark:text-blue-400 font-medium"
            title={lang === 'vi' ? 'Ngắt trang nhanh (Ctrl+Enter)' : 'Quick Page Break (Ctrl+Enter)'}
          >
            <SeparatorHorizontal className="w-3 h-3" />
            <span>{lang === 'vi' ? '+ Ngắt trang' : '+ Break'}</span>
          </button>

          <span>·</span>
          <span>{stats.words} {lang === 'vi' ? 'từ' : 'words'}</span>
          <span className="hidden sm:inline">·</span>
          <span className="hidden sm:inline">{stats.chars} {lang === 'vi' ? 'ký tự' : 'chars'}</span>
          {stats.manualBreaks > 0 && (
            <>
              <span className="hidden md:inline">·</span>
              <span className="hidden md:inline text-emerald-600 dark:text-emerald-400 font-medium">
                {stats.manualBreaks} {lang === 'vi' ? 'ngắt trang' : 'breaks'}
              </span>
            </>
          )}
          {objects.length > 0 && (
            <>
              <span>·</span>
              <span className="text-blue-600 dark:text-blue-400 font-medium">
                {objects.length} {lang === 'vi' ? 'đối tượng nổi' : 'objects'}
              </span>
            </>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {/* Quick View Mode Switcher (Word Status Bar style) */}
          <div className="hidden md:flex items-center gap-0.5 bg-slate-100 dark:bg-slate-800 rounded px-1 py-0.5">
            <button
              type="button"
              onClick={() => setShowImmersiveReader(true)}
              className="px-1.5 py-0.5 rounded hover:bg-white dark:hover:bg-slate-700"
              title="Chế độ Đọc sách (Read Mode)"
            >
              <BookOpen className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => onChange({ ...payload, viewMode: 'print' })}
              className={`px-1.5 py-0.5 rounded ${
                (payload.viewMode || 'print') === 'print'
                  ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 font-semibold shadow-2xs'
                  : 'hover:bg-white/70 dark:hover:bg-slate-700'
              }`}
              title="Bố cục In chuẩn 1 trang"
            >
              <FileText className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => onChange({ ...payload, viewMode: 'two_page' })}
              className={`px-1.5 py-0.5 rounded ${
                payload.viewMode === 'two_page'
                  ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 font-semibold shadow-2xs'
                  : 'hover:bg-white/70 dark:hover:bg-slate-700'
              }`}
              title="Xem 2 Trang Song Song (Book Spread)"
            >
              <Columns2 className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => onChange({ ...payload, viewMode: 'web' })}
              className={`px-1.5 py-0.5 rounded ${
                payload.viewMode === 'web'
                  ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 font-semibold shadow-2xs'
                  : 'hover:bg-white/70 dark:hover:bg-slate-700'
              }`}
              title="Bố cục Web (Web Layout)"
            >
              <Globe className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => onChange({ ...payload, viewMode: 'pageless' })}
              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                payload.viewMode === 'pageless'
                  ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-2xs'
                  : 'hover:bg-white/70 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300'
              }`}
              title={lang === 'vi' ? 'Chế độ Không phân trang (Pageless View)' : 'Pageless View'}
            >
              Pageless
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowOutline((v) => !v)}
            className={`hidden lg:flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 ${showOutline ? 'text-blue-600 font-semibold' : ''}`}
            title="Thanh Điều hướng 3-in-1"
          >
            <ListTree className="w-3 h-3" />
            <span>Điều hướng</span>
          </button>
          <button
            type="button"
            onClick={() => setSplitView((v) => !v)}
            className={`hidden lg:flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 ${splitView ? 'text-indigo-600 font-semibold' : ''}`}
            title="Chia đôi màn hình (Split View)"
          >
            <SplitSquareVertical className="w-3 h-3" />
            <span>Split</span>
          </button>

          <span className="hidden sm:inline text-slate-300 dark:text-slate-700">|</span>

          {/* Quick Standard Paper Size Switcher (A5 / A4 / Letter) */}
          <select
            aria-label="Khổ giấy chuẩn"
            value={payload.pageSize}
            onChange={(e) => {
              const sz = e.target.value as WordPayload['pageSize'];
              onChange({ ...payload, pageSize: sz });
              notify(lang === 'vi' ? `Đã chuyển sang khổ giấy chuẩn ${sz}!` : `Switched paper size to ${sz}!`);
            }}
            className="hidden sm:inline-block h-5 px-1 text-[11px] font-semibold rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
            title="Đổi nhanh khổ giấy chuẩn A5 / A4 / Letter"
          >
            <option value="A4">A4</option>
            <option value="A5">A5</option>
            <option value="Letter">Letter</option>
          </select>

          <button type="button" onClick={() => onChange({ ...payload, zoom: Math.max(55, (payload.zoom || 100) - 10) })} className="p-0.5 hover:text-slate-900"><ZoomOut className="w-3.5 h-3.5" /></button>
          <button
            type="button"
            onClick={() => onChange({ ...payload, zoom: 100 })}
            className="font-mono tabular-nums w-9 text-center hover:text-blue-600"
            title="Bấm để đặt lại 100%"
          >
            {payload.zoom || 100}%
          </button>
          <button type="button" onClick={() => onChange({ ...payload, zoom: Math.min(150, (payload.zoom || 100) + 10) })} className="p-0.5 hover:text-slate-900"><ZoomIn className="w-3.5 h-3.5" /></button>
        </div>
      </footer>

      {/* Pro Modals */}
      {showSignStampModal && (
        <SignatureStampModal
          lang={lang}
          onInsertImage={(dataUrl, kind, w, h) => {
            addFloatingObject({
              kind,
              x: Math.max(40, pageWidthPx - w - 90),
              y: 420,
              w,
              h,
              imageUrl: dataUrl,
            });
            notify(
              kind === 'signature'
                ? lang === 'vi'
                  ? 'Đã chèn chữ ký tay! Kéo để đặt vào vị trí ký.'
                  : 'Inserted signature! Drag to place.'
                : lang === 'vi'
                ? 'Đã đóng dấu mộc lên văn bản! Kéo góc để chỉnh cỡ.'
                : 'Applied stamp! Drag handles to resize.'
            );
          }}
          onClose={() => setShowSignStampModal(false)}
        />
      )}

      {showMailMergeModal && (
        <MailMergeModal
          lang={lang}
          templateHtml={payload.html}
          excelDocs={excelDocs}
          onInsertPlaceholder={(tok) => {
            exec('insertText', tok);
            notify(`Đã chèn trường ${tok}`);
          }}
          onApplyMergedBatch={(combinedHtml) => {
            if (editorRef.current) {
              editorRef.current.innerHTML = sanitizeDocumentHtml(combinedHtml);
              syncFromDom();
              notify(lang === 'vi' ? 'Đã trộn hàng loạt vào trang Word!' : 'Applied merged batch to document!');
            }
          }}
          onExportMergedDocx={async (combinedHtml) => {
            await exportWordToDocx(`${title}_MailMerge`, { ...payload, html: combinedHtml });
            notify(lang === 'vi' ? 'Đã xuất hàng loạt ra tệp .DOCX!' : 'Exported Mail Merge .DOCX!');
          }}
          onExportMergedZip={async (items) => {
            notify(lang === 'vi' ? `Đang đóng gói ${items.length} file .DOCX vào file ZIP...` : 'Packaging ZIP...');
            await exportMailMergeToZip(title, payload, items);
            notify(lang === 'vi' ? `Đã xuất thành công file ZIP gồm ${items.length} văn bản .DOCX riêng!` : 'Exported ZIP batch!');
          }}
          onClose={() => setShowMailMergeModal(false)}
        />
      )}

      {/* Microsoft Office File Backstage (New, Open, Save, Save As, Print Preview + Live Margins, Export) */}
      {backstageTab && (
        <OfficeBackstageModal
          docType="word"
          title={title}
          lang={lang}
          initialTab={backstageTab}
          allDocs={allDocs}
          printHtml={buildPrintableHtml()}
          printFontCss={resolveFontCss(payload.fontFamily)}
          pageSetup={{
            pageSize: payload.pageSize,
            orientation: payload.orientation || 'portrait',
            marginsPreset: payload.margins,
            customMargins: marginsCm,
            showPageNumbers: payload.showPageNumbers ?? true,
            differentFirstPage: payload.differentFirstPage,
            headerText: payload.headerText,
            footerText: payload.footerText,
          }}
          onUpdatePageSetup={(next) =>
            onChange({
              ...payload,
              pageSize: next.pageSize,
              orientation: next.orientation,
              margins: next.marginsPreset,
              customMargins: next.customMargins,
              differentFirstPage: next.differentFirstPage,
            })
          }
          onNewBlank={(type) => onCreateDoc?.(type)}
          onApplyTemplate={applyNd30Template}
          onOpenDoc={(id) => onOpenDoc?.(id)}
          onImportLocalFile={async (file) => {
            if (!editorRef.current) return;
            const html = file.name.toLowerCase().endsWith('.docx')
              ? await importDocxToHtml(file)
              : await file.text();
            editorRef.current.innerHTML = sanitizeDocumentHtml(html);
            syncFromDom();
            notify(`Đã mở tệp "${file.name}"!`);
          }}
          onSaveNow={() => onSaveNow?.()}
          onSaveAs={(newTitle, folder) => onSaveAs?.(newTitle, folder)}
          onExportFormat={(fmt) => exportDocument(fmt as 'docx' | 'pdf' | 'doc' | 'html' | 'md' | 'txt')}
          onClose={() => setBackstageTab(null)}
        />
      )}

      {showCompareModal && (
        <CompareDocsModal
          lang={lang}
          currentTitle={title}
          currentHtml={payload.html}
          wordDocs={allDocs.filter((d) => d.type === 'word')}
          versions={versions}
          onInsertComparisonReport={(html) => {
            insertHtmlAtCursor(html);
            notify('Đã chèn biên bản so sánh 2 phiên bản!');
          }}
          onClose={() => setShowCompareModal(false)}
        />
      )}

      {showSmartArtModal && (
        <SmartArtQrModal
          lang={lang}
          onInsertFloatingGraphic={(dataUrl, w, h) => {
            addFloatingObject({
              kind: 'image',
              x: 110,
              y: 180,
              w,
              h,
              imageUrl: dataUrl,
              rounded: 8,
              shadow: true,
            });
            notify('Đã chèn Sơ đồ SmartArt / Mã QR có 8 tay nắm kéo thả!');
          }}
          onClose={() => setShowSmartArtModal(false)}
        />
      )}

      {showExcelLinkModal && (
        <LiveExcelLinkModal
          lang={lang}
          excelDocs={excelDocs}
          onInsertLink={(link: WordLiveExcelLink, html: string) => {
            insertHtmlAtCursor(html, {
              liveExcelLinks: [...(payload.liveExcelLinks || []), link],
            });
            notify(`Đã nhúng bảng Excel sống "${link.title}"!`);
          }}
          onClose={() => setShowExcelLinkModal(false)}
        />
      )}

      {showRedlineModal && (
        <LegalRedlineModal
          lang={lang}
          docHtml={payload.html}
          onApplyRewrite={(orig, next) => {
            if (!editorRef.current) return;
            const cur = editorRef.current.innerHTML;
            editorRef.current.innerHTML = sanitizeDocumentHtml(
              orig && cur.includes(orig) ? cur.replace(orig, next) : `${cur}<p>${next}</p>`
            );
            syncFromDom();
            notify('Đã áp dụng điều khoản sửa đổi từ AI Luật sư!');
          }}
          onSendToTrackChanges={(finding) =>
            addTrackedChange(finding.originalQuote, finding.suggestedRewrite, `${finding.title}: ${finding.riskExplanation}`, finding.severity)
          }
          onClose={() => setShowRedlineModal(false)}
        />
      )}

      {/* Word Pro+ Modals (A1, A5, A6, A7, A8, A9, A10) */}
      {showEquationModal && (
        <EquationEditorModal
          lang={lang}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            notify('Đã chèn công thức Toán / Khoa học vào tài liệu!');
          }}
          onClose={() => setShowEquationModal(false)}
        />
      )}

      {showCaptionModal && (
        <CaptionListModal
          lang={lang}
          docHtml={payload.html}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            notify('Đã chèn Chú thích / Danh mục tự động!');
          }}
          onClose={() => setShowCaptionModal(false)}
        />
      )}

      {showProtectModal && (
        <DocumentProtectModal
          lang={lang}
          protection={payload.protection}
          onUpdateProtection={(next: WordProtectionConfig) => {
            onChange({ ...payload, protection: next });
            notify(
              next.mode === 'none'
                ? 'Đã mở khóa tài liệu thành công!'
                : 'Đã bật chế độ Bảo vệ Tài liệu!'
            );
          }}
          onClose={() => setShowProtectModal(false)}
        />
      )}

      {showQuickPartsModal && (
        <QuickPartsModal
          lang={lang}
          customParts={payload.quickParts || []}
          selectedText={window.getSelection()?.toString() || ''}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            notify('Đã chèn khối Quick Part vào văn bản!');
          }}
          onSaveCustomPart={(part: WordQuickPart) => {
            onChange({ ...payload, quickParts: [part, ...(payload.quickParts || [])] });
            notify(`Đã lưu Quick Part "${part.title}"!`);
          }}
          onDeleteCustomPart={(id) => {
            onChange({ ...payload, quickParts: (payload.quickParts || []).filter((p) => p.id !== id) });
          }}
          onClose={() => setShowQuickPartsModal(false)}
        />
      )}

      {showCoverPageModal && (
        <CoverPageGalleryModal
          lang={lang}
          docTitle={title}
          onInsertCover={(coverHtml) => {
            if (!editorRef.current) return;
            editorRef.current.innerHTML = sanitizeDocumentHtml(`${coverHtml}${editorRef.current.innerHTML}`);
            syncFromDom({ differentFirstPage: true });
            notify('Đã chèn Trang bìa chuyên nghiệp lên đầu tài liệu!');
          }}
          onClose={() => setShowCoverPageModal(false)}
        />
      )}

      {showTextToTableModal && (
        <TextToTableModal
          lang={lang}
          initialText={window.getSelection()?.toString() || ''}
          onInsertTableHtml={(html) => {
            insertHtmlAtCursor(html);
            notify('Đã chuyển văn bản thành bảng chỉnh sửa được!');
          }}
          onClose={() => setShowTextToTableModal(false)}
        />
      )}

      {showWordToSlidesModal && (
        <WordToSlidesModal
          lang={lang}
          docTitle={title}
          docHtml={payload.html}
          onCreatePptDeck={(deckTitle, pptPayload) => {
            onCreatePptDoc?.(deckTitle, pptPayload);
            setShowWordToSlidesModal(false);
          }}
          onClose={() => setShowWordToSlidesModal(false)}
        />
      )}

      {/* Word 365 Complete Suite Modals & Overlays (All 14 Features) */}
      {smartArtChartTab && (
        <Word365SmartArtChartModal
          lang={lang}
          initialTab={smartArtChartTab}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            notify(
              smartArtChartTab === 'smartart'
                ? 'Đã chèn sơ đồ SmartArt Pro vào tài liệu!'
                : 'Đã chèn Biểu đồ Word độ phân giải cao (tương thích In/PDF/DOCX)!'
            );
          }}
          onClose={() => setSmartArtChartTab(null)}
        />
      )}

      {showParagraphModal && (
        <ParagraphTabDialogModal
          lang={lang}
          payload={payload}
          onApplyParagraph={applyParagraphFormatting}
          onInsertTabLeaderHtml={(html) => {
            insertHtmlAtCursor(html);
            notify('Đã chèn dòng Tab chấm tự động chuẩn biểu mẫu!');
          }}
          onClose={() => setShowParagraphModal(false)}
        />
      )}

      {showAutoCorrectModal && (
        <AutoCorrectModal
          lang={lang}
          rules={payload.autoCorrectRules ?? DEFAULT_VN_AUTOCORRECT_RULES}
          onSaveRules={(next) => {
            onChange({ ...payload, autoCorrectRules: next });
            notify('Đã lưu cấu hình Gõ tắt AutoCorrect!');
          }}
          onClose={() => setShowAutoCorrectModal(false)}
        />
      )}

      {showCrossRefModal && (
        <CrossRefIndexModal
          lang={lang}
          html={payload.html}
          indexTerms={payload.indexTerms || []}
          endnotes={payload.endnotes || []}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            notify('Đã chèn Tham chiếu / Chỉ mục / Endnote vào tài liệu!');
          }}
          onUpdateIndexTerms={(terms) => onChange({ ...payload, indexTerms: terms })}
          onUpdateEndnotes={(notes) => onChange({ ...payload, endnotes: notes })}
          onClose={() => setShowCrossRefModal(false)}
        />
      )}

      {showInspectorModal && (
        <DocumentInspectorModal
          lang={lang}
          html={payload.html}
          inlineComments={payload.inlineComments || []}
          trackedChanges={payload.trackedChanges || []}
          showPageNumbers={payload.showPageNumbers ?? true}
          onCleanupWhitespace={cleanupDocumentWhitespace}
          onFixAllMissingAlt={fixAllMissingImageAlts}
          onEnablePageNumbers={() => {
            onChange({ ...payload, showPageNumbers: true });
            notify('Đã bật tự động đánh số trang!');
          }}
          onClose={() => setShowInspectorModal(false)}
        />
      )}

      {showImmersiveReader && (
        <ImmersiveReaderOverlay
          title={title}
          html={editorRef.current ? getCleanEditorHtml() : payload.html}
          lang={lang}
          onClose={() => setShowImmersiveReader(false)}
        />
      )}

      {showHelpCenter && (
        <WordHelpCenterModal
          lang={lang}
          html={editorRef.current ? getCleanEditorHtml() : payload.html}
          pageSize={payload.pageSize}
          showPageNumbers={payload.showPageNumbers ?? true}
          wordCount={stats.words}
          pageCount={totalPages}
          quickActions={
            [
              { id: 'open_templates', label: 'Mở Kho 80 Biểu mẫu Đa ngành', category: 'Mẫu tài liệu', keywords: 'template mẫu công văn hợp đồng luận văn', run: () => setShowTemplateLib50(true) },
              { id: 'open_student_pack', label: 'Mở Gói Sinh viên & Luận văn 1-Click', category: 'Sinh viên', keywords: 'luận văn tiểu luận sinh viên gpa', run: () => setShowStudentPackModal(true) },
              { id: 'insert_page_break', label: 'Chèn Ngắt trang tiêu chuẩn (A5/A4/Letter)', category: 'Bố cục trang', keywords: 'ngắt trang qua trang page break', run: () => insertStandardPageBreak('page') },
              { id: 'enable_page_numbers', label: 'Bật Đánh số trang Header / Footer', category: 'Chèn', keywords: 'số trang page number footer header', run: () => { onChange({ ...payload, showPageNumbers: true }); setRibbonTab('insert'); } },
              { id: 'insert_toc', label: 'Chèn / Cập nhật Mục lục tự động', category: 'Tham chiếu', keywords: 'mục lục toc heading', run: refreshAutoTableOfContents },
              { id: 'list_abbr', label: 'Tạo Danh mục Từ viết tắt tự động', category: 'Tham chiếu', keywords: 'từ viết tắt acronym', run: insertAbbreviationsList },
              { id: 'list_tables', label: 'Tạo Danh mục Bảng biểu', category: 'Tham chiếu', keywords: 'bảng biểu table', run: insertListOfTables },
              { id: 'toggle_ruler', label: 'Bật / Tắt Thước cm & Tab Stops', category: 'Xem', keywords: 'thước tab ruler', run: () => onChange({ ...payload, showRuler: !(payload.showRuler ?? true) }) },
              { id: 'read_mode', label: 'Mở Chế độ Đọc tập trung (Read Mode)', category: 'Xem', keywords: 'đọc sách read mode', run: () => setShowImmersiveReader(true) },
              { id: 'open_inspector', label: 'Kiểm tra Sức khỏe & Trợ năng Tài liệu', category: 'Xem lại', keywords: 'inspector lỗi alt', run: () => setShowInspectorModal(true) },
              { id: 'cleanup_whitespace', label: 'Dọn sạch khoảng trắng thừa 1-Click', category: 'Công cụ', keywords: 'khoảng trắng dọn dẹp', run: cleanupDocumentWhitespace },
              { id: 'export_pdf', label: 'Xuất bản PDF chuẩn A5/A4/Letter', category: 'Xuất tệp', keywords: 'pdf in ấn', run: handleExportPdf },
              { id: 'export_docx', label: 'Xuất tệp Văn bản (.docx)', category: 'Xuất tệp', keywords: 'docx word tải về', run: () => exportDocument('docx') },
            ] as WordHelpActionItem[]
          }
          onClose={() => setShowHelpCenter(false)}
        />
      )}

      {showVersionHistory && (
        <VersionHistoryModal
          lang={lang}
          currentHtml={payload.html}
          localVersions={payload.localVersions || []}
          cloudVersions={versions}
          onCaptureSnapshot={(lbl) => {
            captureVersionSnapshot(lbl);
            notify(`Đã lưu mốc phiên bản "${lbl}"!`);
          }}
          onRestoreHtml={(restoredHtml, lbl) => {
            if (!editorRef.current) return;
            captureVersionSnapshot(`Sao lưu trước khi khôi phục (${new Date().toLocaleTimeString('vi-VN')})`);
            editorRef.current.innerHTML = sanitizeDocumentHtml(restoredHtml);
            syncFromDom();
            notify(`Đã khôi phục tài liệu về phiên bản "${lbl}"!`);
          }}
          onClose={() => setShowVersionHistory(false)}
        />
      )}

      {showWord365Copilot && (
        <Word365CopilotModal
          title={title}
          html={payload.html}
          lang={lang}
          onApplyNd30Html={(formattedHtml) => {
            if (!editorRef.current) return;
            captureVersionSnapshot('Trước khi AI chuẩn hóa NĐ 30');
            editorRef.current.innerHTML = sanitizeDocumentHtml(formattedHtml);
            syncFromDom({
              documentTheme: 'nd30_official',
              fontFamily: 'Times New Roman',
              margins: 'vn_official',
              customMargins: { top: 2.0, bottom: 2.0, left: 3.0, right: 1.5 },
              lineSpacing: 1.35,
              firstLineIndentCm: 1.27,
            });
            notify('AI đã chuẩn hóa toàn bộ văn bản theo Nghị định 30/2020/NĐ-CP!');
          }}
          onInsertExecutiveSummary={(boxHtml) => {
            if (!editorRef.current) return;
            editorRef.current.innerHTML = sanitizeDocumentHtml(`${boxHtml}${editorRef.current.innerHTML}`);
            syncFromDom();
            notify('AI đã chèn Khung Tóm tắt Điều hành lên đầu văn bản!');
          }}
          onAddAiComments={(newComments) => {
            onChange({
              ...payload,
              inlineComments: [...newComments, ...(payload.inlineComments || [])],
            });
            setShowInlineComments(true);
            notify(`AI đã gắn ${newComments.length} bình luận rà soát rủi ro vào lề tài liệu!`);
          }}
          onClose={() => setShowWord365Copilot(false)}
        />
      )}

      {/* Original Microsoft Word Parity Modals (WordArt, Bookmarks, Online Video, Citations, Envelopes, Proofing/Thesaurus, Word Count) */}
      {showWordArtModal && (
        <WordArtModal
          lang={lang}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            notify('Đã chèn Chữ Nghệ thuật WordArt vào tài liệu!');
          }}
          onClose={() => setShowWordArtModal(false)}
        />
      )}

      {showBookmarkModal && (
        <BookmarkManagerModal
          lang={lang}
          bookmarks={payload.bookmarks || []}
          selectedText={window.getSelection()?.toString().trim() || ''}
          onAddBookmark={handleAddBookmark}
          onJumpToBookmark={jumpToBookmark}
          onDeleteBookmark={deleteBookmark}
          onClose={() => setShowBookmarkModal(false)}
        />
      )}

      {showOnlineMediaModal && (
        <OnlineMediaModal
          lang={lang}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            notify('Đã chèn Thẻ Video trực tuyến vào văn bản!');
          }}
          onClose={() => setShowOnlineMediaModal(false)}
        />
      )}

      {showCitationModal && (
        <CitationBibliographyModal
          lang={lang}
          sources={payload.citations || []}
          style={payload.citationStyle || 'TCVN'}
          onChangeStyle={(nextStyle) => onChange({ ...payload, citationStyle: nextStyle })}
          onUpdateSources={(nextSources) => onChange({ ...payload, citations: nextSources })}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            notify('Đã chèn Trích dẫn / Danh mục Tài liệu tham khảo!');
          }}
          onClose={() => setShowCitationModal(false)}
        />
      )}

      {envelopeModalTab && (
        <EnvelopeLabelModal
          lang={lang}
          initialTab={envelopeModalTab}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            notify(
              envelopeModalTab === 'envelope'
                ? 'Đã chèn Khung Phong bì chuẩn in!'
                : 'Đã chèn Trang Nhãn dán địa chỉ!'
            );
          }}
          onClose={() => setEnvelopeModalTab(null)}
        />
      )}

      {proofingModalTab && (
        <ProofingThesaurusModal
          lang={lang}
          initialTab={proofingModalTab}
          docHtml={payload.html}
          selectedText={window.getSelection()?.toString().trim() || ''}
          onReplaceTextInDoc={replaceTextInDoc}
          onInsertTranslatedText={(translated) => {
            insertHtmlAtCursor(`<div class="word-callout"><strong>BẢN DỊCH NHANH:</strong><p>${translated.replace(/</g, '&lt;').replace(/\n/g, '<br/>')}</p></div><p></p>`);
            notify('Đã chèn bản dịch vào văn bản!');
          }}
          onClose={() => setProofingModalTab(null)}
        />
      )}

      {showWordCountModal && (
        <WordCountPropertiesModal
          lang={lang}
          title={title}
          html={payload.html}
          properties={payload.docProperties || {}}
          onSaveProperties={(nextProps) => {
            onChange({ ...payload, docProperties: nextProps });
            notify('Đã lưu Thuộc tính văn bản!');
          }}
          onClose={() => setShowWordCountModal(false)}
        />
      )}

      {tableContextMenu && (
        <WordTableContextMenu
          lang={lang}
          menu={tableContextMenu}
          onClose={() => setTableContextMenu(null)}
          onAction={(act) =>
            mutateActiveTable(
              act as Parameters<typeof mutateActiveTable>[0]
            )
          }
        />
      )}

      {vnUtilityTab && (
        <VnTextUtilitiesModal
          lang={lang}
          initialTab={vnUtilityTab}
          selectedText={window.getSelection()?.toString().trim() || ''}
          docHtml={payload.html}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            notify('Đã chèn kết quả vào văn bản!');
          }}
          onReplaceDocTextTransform={(transformFn, label) => {
            if (!editorRef.current) return;
            captureVersionSnapshot(`Trước khi ${label}`);
            const walker = document.createTreeWalker(editorRef.current, NodeFilter.SHOW_TEXT);
            const textNodes: Text[] = [];
            let cur: Node | null = walker.nextNode();
            while (cur) {
              textNodes.push(cur as Text);
              cur = walker.nextNode();
            }
            textNodes.forEach((tn) => {
              if (tn.data) tn.data = transformFn(tn.data);
            });
            syncFromDom();
            notify(`Đã áp dụng "${label}" cho toàn bộ tài liệu!`);
          }}
          onClose={() => setVnUtilityTab(null)}
        />
      )}

      {showOcrModal && (
        <OcrExtractModal
          lang={lang}
          onInsertHtml={(html, replaceAll) => {
            if (replaceAll && editorRef.current) {
              captureVersionSnapshot('Trước khi thay thế bằng OCR');
              editorRef.current.innerHTML = sanitizeDocumentHtml(html);
              syncFromDom();
              notify('Đã trích xuất OCR và thay thế nội dung tài liệu!');
            } else {
              insertHtmlAtCursor(html);
              notify('Đã chèn nội dung trích xuất OCR vào Word!');
            }
          }}
          onClose={() => setShowOcrModal(false)}
        />
      )}

      {showMiniFormulaModal && (
        <MiniFormulaTableModal
          lang={lang}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            notify('Đã chèn Bảng tính Mini tự tính công thức vào Word!');
          }}
          onClose={() => setShowMiniFormulaModal(false)}
        />
      )}

      {showTemplateLib50 && (
        <TemplateLibrary50Modal
          lang={lang}
          onApplyTemplate={(tplHtml, tplTitle, applyNd30) => {
            if (!editorRef.current) return;
            captureVersionSnapshot(`Trước khi dùng mẫu ${tplTitle}`);
            editorRef.current.innerHTML = sanitizeDocumentHtml(tplHtml);
            syncFromDom(
              applyNd30
                ? {
                    documentTheme: 'nd30_official',
                    fontFamily: 'Times New Roman',
                    margins: 'vn_official',
                    customMargins: { top: 2.0, bottom: 2.0, left: 3.0, right: 1.5 },
                  }
                : undefined
            );
            notify(`Đã áp dụng biểu mẫu "${tplTitle}"!`);
          }}
          onClose={() => setShowTemplateLib50(false)}
        />
      )}

      {showDigitalSignQrModal && (
        <DigitalSignQrPdfModal
          lang={lang}
          docTitle={title}
          docHtml={payload.html}
          onAttachSignQrBlock={(blockHtml, alsoExportPdf) => {
            if (editorRef.current) {
              editorRef.current.innerHTML = sanitizeDocumentHtml(`${editorRef.current.innerHTML}${blockHtml}`);
              syncFromDom();
              notify('Đã gắn Khối Ký số + Mộc dấu + Mã QR Xác thực công văn!');
              if (alsoExportPdf) {
                setTimeout(() => {
                  exportDocument('pdf');
                }, 350);
              }
            }
          }}
          onClose={() => setShowDigitalSignQrModal(false)}
        />
      )}

      {showSideCompareModal && (
        <SideBySideSyncCompareModal
          lang={lang}
          currentTitle={title}
          currentHtml={payload.html}
          otherWordDocs={allDocs.filter((d) => d.type === 'word')}
          onClose={() => setShowSideCompareModal(false)}
        />
      )}

      {showPomodoroBar && (
        <PomodoroFocusBar
          lang={lang}
          focusMode={deepFocusMode}
          onToggleFocusMode={() => setDeepFocusMode((v) => !v)}
          onClose={() => setShowPomodoroBar(false)}
        />
      )}

      {/* Word 365 Mini Floating Selection Toolbar (pops up right above highlighted text) */}
      {miniToolbar && (
        <div
          onMouseDown={(e) => e.preventDefault()}
          style={{ top: `${miniToolbar.top}px`, left: `${miniToolbar.left}px` }}
          className="no-print fixed z-50 flex items-center gap-0.5 px-2 py-1 rounded-lg bg-slate-900/95 text-white shadow-2xl border border-slate-700 text-xs"
        >
          <button type="button" onClick={() => exec('bold')} className="px-1.5 py-1 rounded hover:bg-slate-700 font-bold" title="Đậm (Ctrl+B)">B</button>
          <button type="button" onClick={() => exec('italic')} className="px-1.5 py-1 rounded hover:bg-slate-700 italic" title="Nghiêng (Ctrl+I)">I</button>
          <button type="button" onClick={() => exec('underline')} className="px-1.5 py-1 rounded hover:bg-slate-700 underline" title="Gạch chân (Ctrl+U)">U</button>
          <div className="w-px h-4 bg-slate-700 mx-0.5" />
          <button type="button" onClick={() => applyFontSizePt(selectedFontSize + 2)} className="px-1.5 py-1 rounded hover:bg-slate-700 text-[11px] font-bold" title="Tăng cỡ chữ">A+</button>
          <button type="button" onClick={() => applyFontSizePt(selectedFontSize - 2)} className="px-1.5 py-1 rounded hover:bg-slate-700 text-[11px] font-bold" title="Giảm cỡ chữ">A-</button>
          <div className="w-px h-4 bg-slate-700 mx-0.5" />
          <button type="button" onClick={() => exec('foreColor', '#dc2626')} className="w-4 h-4 rounded-full bg-red-500 border border-white/60 mx-0.5" title="Chữ đỏ" />
          <button type="button" onClick={() => exec('foreColor', '#1d4ed8')} className="w-4 h-4 rounded-full bg-blue-500 border border-white/60 mx-0.5" title="Chữ xanh" />
          <button type="button" onClick={() => exec('hiliteColor', '#fef08a')} className="px-1.5 py-0.5 rounded bg-yellow-300 text-slate-900 font-bold text-[10px] mx-0.5" title="Tô sáng vàng">HL</button>
          <div className="w-px h-4 bg-slate-700 mx-0.5" />
          <button type="button" onClick={() => applyTextCase('upper')} className="px-1.5 py-1 rounded hover:bg-slate-700 text-[10px] font-semibold" title="VIẾT HOA">AA</button>
          <button
            type="button"
            onClick={() => {
              setSelectedQuoteText(miniToolbar.text);
              setShowInlineComments(true);
              setMiniToolbar(null);
            }}
            className="px-1.5 py-1 rounded hover:bg-slate-700 text-amber-300"
            title="Thêm ghi chú / bình luận"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              captureFormatBrush(false);
              setMiniToolbar(null);
            }}
            className="px-1.5 py-1 rounded hover:bg-slate-700 text-sky-300"
            title="Sao chép định dạng (Format Painter)"
          >
            <Paintbrush className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => setMiniToolbar(null)} className="p-0.5 text-slate-400 hover:text-white ml-0.5">
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {showShapesModal && (
        <ShapesInsertModal
          lang={lang}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            notify('Đã chèn Hình khối (Shape) vào văn bản!');
          }}
          onInsertFloatingShape={(dataUrl, w, h) => {
            addFloatingObject({
              kind: 'image',
              x: 160,
              y: 200,
              w,
              h,
              imageUrl: dataUrl,
              zIndex: 35,
            });
            notify('Đã chèn Hình khối dạng nổi — kéo thả, đổi cỡ 8 điểm & xoay tự do!');
          }}
          onClose={() => setShowShapesModal(false)}
        />
      )}

      {showDiagramModal && (
        <DiagramBuilderModal
          lang={lang}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            notify('Đã chèn Sơ đồ vào văn bản!');
          }}
          onClose={() => setShowDiagramModal(false)}
        />
      )}

      {showPdfStudioModal && (
        <PdfStudioModal
          lang={lang}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            notify('Đã chèn trang ảnh từ PDF vào Word!');
          }}
          onClose={() => setShowPdfStudioModal(false)}
        />
      )}

      {showVietQrModal && (
        <VietQrBarcodeModal
          lang={lang}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            notify('Đã chèn Mã VietQR / Barcode vào Word!');
          }}
          onClose={() => setShowVietQrModal(false)}
        />
      )}

      {showVnCalcModal && (
        <VnCalculatorsModal
          lang={lang}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            notify('Đã chèn bảng kết quả tính toán vào Word!');
          }}
          onClose={() => setShowVnCalcModal(false)}
        />
      )}

      {showCrmModal && (
        <PartnerCrmModal
          lang={lang}
          currentHtml={editorRef.current?.innerHTML || payload.html}
          onReplaceAllHtml={(nextHtml) => {
            if (editorRef.current) {
              editorRef.current.innerHTML = sanitizeDocumentHtml(nextHtml);
              syncFromDom();
              notify('Đã tự động điền thông tin đối tác vào tài liệu!');
            }
          }}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            notify('Đã chèn thông tin Đối tác vào tài liệu!');
          }}
          onClose={() => setShowCrmModal(false)}
        />
      )}

      {showRedactionModal && (
        <RedactionModal
          lang={lang}
          currentHtml={editorRef.current?.innerHTML || payload.html}
          onApplyRedactedHtml={(redactedHtml) => {
            if (editorRef.current) {
              editorRef.current.innerHTML = sanitizeDocumentHtml(redactedHtml);
              syncFromDom();
              notify('Đã che mờ toàn bộ thông tin nhạy cảm đã chọn!');
            }
          }}
          onClose={() => setShowRedactionModal(false)}
        />
      )}

      {showInitialsNumberingModal && (
        <InitialSignAndNumberingModal
          lang={lang}
          onSetFooterText={(footerText) => {
            onChange({ ...payload, footerText });
          }}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            notify('Đã chèn dấu Ký nháy / Số công văn vào tài liệu!');
          }}
          onClose={() => setShowInitialsNumberingModal(false)}
        />
      )}

      {showInvoiceModal && (
        <InvoiceQuotationModal
          lang={lang}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            notify('Đã chèn Chứng từ Báo giá / Hóa đơn hoàn chỉnh vào Word!');
          }}
          onClose={() => setShowInvoiceModal(false)}
        />
      )}

      {showVnEncodingModal && (
        <VnEncodingModal
          lang={lang}
          currentHtml={editorRef.current?.innerHTML || payload.html}
          onApplyDocumentHtml={(nextHtml) => {
            if (editorRef.current) {
              editorRef.current.innerHTML = sanitizeDocumentHtml(nextHtml);
              syncFromDom();
              notify('Đã chuyển bảng mã & chuẩn hóa dấu tiếng Việt toàn văn bản!');
            }
          }}
          onClose={() => setShowVnEncodingModal(false)}
        />
      )}

      {showStampStudioModal && (
        <ElectronicStampModal
          lang={lang}
          onInsertFloatingStamp={(dataUrl, w, h) => {
            addFloatingObject({
              kind: 'stamp',
              x: 420,
              y: 520,
              w,
              h,
              imageUrl: dataUrl,
              zIndex: 38,
            });
            notify('Đã đóng dấu điện tử nổi — kéo thả trực tiếp lên chữ ký & xoay tự do!');
          }}
          onInsertInlineHtml={(html) => {
            insertHtmlAtCursor(html);
            notify('Đã chèn con dấu điện tử tại vị trí con trỏ!');
          }}
          onClose={() => setShowStampStudioModal(false)}
        />
      )}

      {showRedlineCompareModal && (
        <WordRedlineCompareModal
          lang={lang}
          currentPlainText={editorRef.current?.innerText || ''}
          onInsertRedlineHtml={(html) => {
            insertHtmlAtCursor(html);
            notify('Đã chèn Báo cáo đối chiếu Redline vào Word!');
          }}
          onClose={() => setShowRedlineCompareModal(false)}
        />
      )}

      {showSnippetsModal && (
        <TextExpanderSnippetsModal
          lang={lang}
          onSnippetsChanged={setTextSnippets}
          onInsertSnippetHtml={(html) => {
            insertHtmlAtCursor(html);
            notify('Đã chèn mẫu cụm văn bản nhanh!');
          }}
          onClose={() => setShowSnippetsModal(false)}
        />
      )}

      {showAesVaultModal && (
        <AesVaultLockModal
          lang={lang}
          docType="word"
          docTitle={title}
          currentPayload={{ ...payload, html: editorRef.current?.innerHTML || payload.html }}
          onRestoreDecrypted={(restored) => {
            const wp = restored as WordPayload;
            if (wp && typeof wp.html === 'string') {
              onChange(wp);
              if (editorRef.current) editorRef.current.innerHTML = sanitizeDocumentHtml(wp.html);
              notify('Đã giải mã AES-256 và khôi phục toàn bộ tài liệu Word!');
            }
          }}
          onClose={() => setShowAesVaultModal(false)}
        />
      )}

      {showStudentPackModal && (
        <WordStudentPackModal
          lang={lang}
          currentHtml={editorRef.current?.innerHTML || payload.html}
          onApplyPresetFormat={(patch, cleanText, label) => {
            let nextHtml = editorRef.current?.innerHTML || payload.html;
            if (cleanText) {
              nextHtml = nextHtml
                .replace(/&nbsp;{2,}/gi, ' ')
                .replace(/\s{2,}/g, ' ')
                .replace(/<p>\s*<\/p>/gi, '');
            }
            if (editorRef.current) {
              editorRef.current.innerHTML = sanitizeDocumentHtml(nextHtml);
              lastHtmlRef.current = editorRef.current.innerHTML;
            }
            onChange({ ...payload, ...patch, html: editorRef.current?.innerHTML || nextHtml });
            notify(label);
          }}
          onInsertHtml={(html, label) => {
            insertHtmlAtCursor(html);
            notify(label);
          }}
          onClose={() => setShowStudentPackModal(false)}
        />
      )}

      {/* Floating Slash Command (/) Palette */}
      {slashMenu.open && (
        <div
          style={{ top: `${slashMenu.top}px`, left: `${slashMenu.left}px` }}
          className="fixed z-[115] w-80 max-h-72 overflow-y-auto rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-1.5"
        >
          <div className="px-2.5 py-1.5 flex items-center justify-between border-b border-slate-100 dark:border-slate-800 mb-1">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              Lệnh chèn nhanh (/{slashMenu.query})
            </span>
            <button
              type="button"
              onClick={() => setSlashMenu((s) => ({ ...s, open: false }))}
              className="text-slate-400 hover:text-slate-700"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {filteredSlashItems.length === 0 ? (
            <div className="px-3 py-3 text-xs text-slate-500">Không có lệnh khớp "/{slashMenu.query}"</div>
          ) : (
            filteredSlashItems.map((it, idx) => (
              <button
                key={it.id}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  executeSlashCommand(it);
                }}
                className={`w-full text-left px-2.5 py-2 rounded-lg flex items-start justify-between gap-2 transition-colors ${
                  idx === slashMenu.activeIndex
                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{it.label}</div>
                  <div className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">{it.desc}</div>
                </div>
                <span className="text-[10.5px] font-mono text-slate-400 shrink-0">{it.cmd}</span>
              </button>
            ))
          )}
        </div>
      )}

      {showMeetingModal && (
        <MeetingMinutesModal
          lang={lang}
          onClose={() => setShowMeetingModal(false)}
          onInsertIntoWord={(html, meetingTitle) => {
            insertHtmlAtCursor(html);
            notify(`Đã chèn "${meetingTitle}" kèm Sơ đồ & Bảng Action Items vào Word!`);
          }}
          onCreateExcelTasks={
            onCreateExcelDoc
              ? (sheetTitle, excelPayload) => {
                  onCreateExcelDoc(sheetTitle, excelPayload);
                  notify(`Đã tạo Bảng giao việc Excel "${sheetTitle}"!`);
                }
              : undefined
          }
        />
      )}

      {automationModalTab && (
        <CompanyProfileAndWorkflowModal
          lang={lang}
          initialTab={automationModalTab}
          onClose={() => setAutomationModalTab(null)}
          onApplyProfileToDoc={(profile) => {
            const raw = editorRef.current ? editorRef.current.innerHTML : payload.html;
            const res = applyCompanyProfileToHtml(raw, profile);
            const filled = sanitizeDocumentHtml(res.html);
            if (editorRef.current) {
              editorRef.current.innerHTML = filled;
              lastHtmlRef.current = filled;
            }
            onChange({ ...payload, html: filled, footerText: profile.companyName });
            notify(`Đã tự động điền thông tin "${profile.companyName}" (${res.replacements} vị trí)!`);
          }}
          onInsertSignatureBlock={(profile) => {
            insertHtmlAtCursor(buildCompanySignatureBlockHtml(profile));
            notify('Đã chèn khối thông tin & chữ ký công ty!');
          }}
          onRunWorkflow={handleRunWorkflowPreset}
        />
      )}

      {proToolModal === 'approval' && (
        <DigitalApprovalStampModal
          lang={lang}
          docTitle={title}
          onClose={() => setProToolModal(null)}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            notify(lang === 'vi' ? 'Đã chèn khối Ký duyệt & Mã QR xác thực vào VinaDoc!' : 'Inserted QR Approval Block!');
          }}
        />
      )}

      {proToolModal === 'id_ocr' && (
        <IdCardGpkdOcrModal
          lang={lang}
          onClose={() => setProToolModal(null)}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            notify(lang === 'vi' ? 'Đã chèn thông tin CCCD / GPKD vào VinaDoc!' : 'Inserted extracted ID/Business info!');
          }}
        />
      )}

      {proToolModal === 'diff' && (
        <ContractDiffModal
          lang={lang}
          docs={allDocs}
          initialOriginalText={(editorRef.current?.innerText || '').trim()}
          onClose={() => setProToolModal(null)}
        />
      )}

      {proToolModal === 'email' && (
        <ExecutiveEmailComposerModal
          lang={lang}
          docs={allDocs}
          initialTitle={title}
          initialContent={(editorRef.current?.innerText || '').trim()}
          onClose={() => setProToolModal(null)}
        />
      )}

      {proToolModal === 'legal_audit' && (
        <LegalContractAuditorModal
          lang={lang}
          docs={allDocs}
          initialTitle={title}
          initialContent={(editorRef.current?.innerText || '').trim()}
          onClose={() => setProToolModal(null)}
          onInsertClauseHtml={(html) => {
            insertHtmlAtCursor(html);
            notify(lang === 'vi' ? 'Đã chèn điều khoản đã hiệu chỉnh pháp lý vào VinaDoc!' : 'Inserted safe legal clause!');
          }}
        />
      )}

      {proToolModal === 'doc_to_slide' && onCreatePptDoc && (
        <DocToVinaSlideModal
          lang={lang}
          docs={allDocs}
          onClose={() => setProToolModal(null)}
          onCreatePptDoc={(deckTitle, pptPayload) => {
            onCreatePptDoc(deckTitle, pptPayload);
            notify(lang === 'vi' ? `Đã tạo bộ slide "${deckTitle}" trong VinaSlide!` : `Created VinaSlide "${deckTitle}"!`);
          }}
        />
      )}

      {proToolModal === 'approval_share' && (
        <ApprovalAndProtectedShareModal
          lang={lang}
          docs={allDocs}
          initialTab="share"
          onClose={() => setProToolModal(null)}
        />
      )}

      {proToolModal === 'preflight' && (
        <PreFlightCheckModal
          lang={lang}
          docTitle={title}
          html={editorRef.current ? getCleanEditorHtml() : payload.html}
          onApplyCleanedHtml={(nextHtml) => {
            if (editorRef.current) {
              editorRef.current.innerHTML = sanitizeDocumentHtml(nextHtml);
            }
            onChange({ ...payload, html: nextHtml });
            notify(lang === 'vi' ? 'Đã tự động làm sạch tài liệu trước khi in/gửi!' : 'Document cleaned for print/send!');
          }}
          onClose={() => setProToolModal(null)}
        />
      )}

      {proToolModal === 'bilingual' && (
        <BilingualContractModal
          lang={lang}
          docs={allDocs}
          initialTitle={title}
          initialContent={(editorRef.current?.innerText || '').trim()}
          onClose={() => setProToolModal(null)}
          onCreateWordDoc={(docTitle, wordPayload, folder) => {
            if (onCreateWordDoc) {
              onCreateWordDoc(docTitle, wordPayload, folder || 'Hợp đồng Song ngữ');
              notify(lang === 'vi' ? `Đã tạo văn bản song ngữ "${docTitle}"!` : `Created bilingual doc "${docTitle}"!`);
            } else {
              insertHtmlAtCursor(wordPayload.html);
              notify(lang === 'vi' ? 'Đã chèn bảng Hợp đồng Song ngữ 2 cột vào VinaDoc!' : 'Inserted 2-column bilingual contract!');
            }
          }}
        />
      )}

      {proToolModal === 'vn_calc_pro' && (
        <VnOfficeCalculatorsHubModal
          lang={lang}
          onClose={() => setProToolModal(null)}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            notify(lang === 'vi' ? 'Đã chèn bảng tính vào VinaDoc!' : 'Inserted calculation table!');
          }}
          onCreateWordDoc={
            onCreateWordDoc
              ? (docTitle, wordPayload, folder) => {
                  onCreateWordDoc(docTitle, wordPayload, folder || 'Tính toán Văn phòng');
                  notify(lang === 'vi' ? `Đã tạo VinaDoc "${docTitle}"!` : `Created VinaDoc "${docTitle}"!`);
                }
              : undefined
          }
          onCreateExcelDoc={
            onCreateExcelDoc
              ? (sheetTitle, excelPayload) => {
                  onCreateExcelDoc(sheetTitle, excelPayload);
                  notify(lang === 'vi' ? `Đã tạo VinaSheet "${sheetTitle}"!` : `Created VinaSheet "${sheetTitle}"!`);
                }
              : undefined
          }
        />
      )}

      {proToolModal === 'dispatch_ledger' && (
        <DispatchNumberLedgerModal
          lang={lang}
          initialSummary={title}
          onClose={() => setProToolModal(null)}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            setProToolModal(null);
            notify(lang === 'vi' ? 'Đã chèn Quốc hiệu & Số hiệu văn bản vào VinaDoc!' : 'Inserted official header & dispatch code!');
          }}
          onExportToVinaSheet={
            onCreateExcelDoc
              ? (sheetTitle, excelPayload) => {
                  onCreateExcelDoc(sheetTitle, excelPayload);
                  setProToolModal(null);
                  notify(lang === 'vi' ? `Đã xuất Sổ Công văn sang VinaSheet "${sheetTitle}"!` : `Exported dispatch ledger to "${sheetTitle}"!`);
                }
              : undefined
          }
        />
      )}

      {proToolModal === 'text_cleaner' && (
        <SmartPasteTextCleanerModal
          lang={lang}
          initialText={window.getSelection()?.toString().trim() || ''}
          onClose={() => setProToolModal(null)}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            setProToolModal(null);
            notify(lang === 'vi' ? 'Đã chèn văn bản đã làm sạch vào VinaDoc!' : 'Inserted cleaned text!');
          }}
          onReplaceDocumentHtml={(html) => {
            if (editorRef.current) {
              editorRef.current.innerHTML = sanitizeDocumentHtml(html);
              onChange({ ...payload, html: editorRef.current.innerHTML });
              setIsEditorEmpty(false);
            } else {
              onChange({ ...payload, html: sanitizeDocumentHtml(html) });
            }
            setProToolModal(null);
            notify(lang === 'vi' ? 'Đã thay thế toàn bộ tài liệu bằng văn bản sạch!' : 'Replaced document with cleaned text!');
          }}
        />
      )}

      {proToolModal === 'vendor_quote' && (
        <VendorQuoteCompareModal
          lang={lang}
          onClose={() => setProToolModal(null)}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            setProToolModal(null);
            notify(lang === 'vi' ? 'Đã chèn Bảng So sánh Báo giá 3 NCC vào VinaDoc!' : 'Inserted 3-Vendor Comparison Table!');
          }}
          onCreateWordDoc={
            onCreateWordDoc
              ? (docTitle, wordPayload, folder) => {
                  onCreateWordDoc(docTitle, wordPayload, folder || 'Mua sắm & Báo giá');
                  setProToolModal(null);
                  notify(lang === 'vi' ? `Đã tạo Tờ trình "${docTitle}"!` : `Created proposal "${docTitle}"!`);
                }
              : undefined
          }
          onCreateExcelDoc={
            onCreateExcelDoc
              ? (sheetTitle, excelPayload) => {
                  onCreateExcelDoc(sheetTitle, excelPayload);
                  setProToolModal(null);
                  notify(lang === 'vi' ? `Đã xuất VinaSheet "${sheetTitle}"!` : `Created VinaSheet "${sheetTitle}"!`);
                }
              : undefined
          }
        />
      )}

      {proToolModal === 'payment_voucher' && (
        <PaymentVoucherVietQrModal
          lang={lang}
          onClose={() => setProToolModal(null)}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            setProToolModal(null);
            notify(lang === 'vi' ? 'Đã chèn Phiếu Thu/Chi & mã VietQR vào VinaDoc!' : 'Inserted voucher & VietQR!');
          }}
          onCreateWordDoc={
            onCreateWordDoc
              ? (docTitle, wordPayload, folder) => {
                  onCreateWordDoc(docTitle, wordPayload, folder || 'Phiếu Thu Chi & VietQR');
                  setProToolModal(null);
                  notify(lang === 'vi' ? `Đã tạo VinaDoc "${docTitle}"!` : `Created VinaDoc "${docTitle}"!`);
                }
              : undefined
          }
        />
      )}

      {proToolModal === 'chat_to_action' && (
        <ChatToActionBriefModal
          lang={lang}
          onClose={() => setProToolModal(null)}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            setProToolModal(null);
            notify(lang === 'vi' ? 'Đã chèn Biên bản Chốt việc vào VinaDoc!' : 'Inserted Action Brief!');
          }}
          onCreateWordDoc={
            onCreateWordDoc
              ? (docTitle, wordPayload, folder) => {
                  onCreateWordDoc(docTitle, wordPayload, folder || 'Biên bản Chốt việc');
                  setProToolModal(null);
                  notify(lang === 'vi' ? `Đã tạo VinaDoc "${docTitle}"!` : `Created VinaDoc "${docTitle}"!`);
                }
              : undefined
          }
          onCreateExcelDoc={
            onCreateExcelDoc
              ? (sheetTitle, excelPayload) => {
                  onCreateExcelDoc(sheetTitle, excelPayload);
                  setProToolModal(null);
                  notify(lang === 'vi' ? `Đã xuất Danh sách đầu việc ra VinaSheet "${sheetTitle}"!` : `Exported action list to "${sheetTitle}"!`);
                }
              : undefined
          }
        />
      )}

      {/* Categorized Quick-Tools Launcher Modal for VinaDoc */}
      {showOfficeToolsHub && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          onClick={() => setShowOfficeToolsHub(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-4xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {lang === 'vi' ? 'Tiện ích Văn phòng & Soạn thảo Nhanh (Phân loại gọn)' : 'Categorized Office & Fast-Drafting Tools'}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {lang === 'vi' ? 'Chọn công cụ để chèn trực tiếp vào văn bản VinaDoc đang mở hoặc tạo hồ sơ liên kết.' : 'Launch any tool to insert directly into this VinaDoc or create linked files.'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative w-48 sm:w-60">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    autoFocus
                    value={officeToolSearch}
                    onChange={(e) => setOfficeToolSearch(e.target.value)}
                    placeholder={lang === 'vi' ? 'Tìm nhanh tiện ích...' : 'Search tools...'}
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowOfficeToolsHub(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {[
                {
                  group: lang === 'vi' ? '1. Soạn thảo, Văn thư NĐ 30 & Nhân sự' : '1. Drafting, Decree 30 & HR',
                  items: [
                    { label: lang === 'vi' ? 'Sổ Công văn & Cấp số NĐ 30' : 'Dispatch Ledger', icon: BookOpenCheck, badge: '0đ', run: () => setProToolModal('dispatch_ledger') },
                    { label: lang === 'vi' ? 'Làm sạch Văn bản Dán PDF/Zalo' : 'Smart Paste Cleaner', icon: Eraser, badge: '0đ', run: () => setProToolModal('text_cleaner') },
                    { label: lang === 'vi' ? 'Chuyển mã TCVN3 / VNI ↔ Unicode' : 'VN Font Encoding Converter', icon: Languages, badge: '0đ', run: () => setProToolModal('vn_encoding') },
                    { label: lang === 'vi' ? 'Kho Điều khoản Mẫu & Snippet' : 'Clause & Snippet Library', icon: BookMarked, badge: '0đ', run: () => setProToolModal('clause_library') },
                    { label: lang === 'vi' ? 'Quyết định & Dự toán Công tác' : 'Business Trip Order', icon: Plane, badge: '0đ', run: () => setProToolModal('business_trip') },
                    { label: lang === 'vi' ? 'Biên bản Bàn giao 3 bên' : '3-Party Handover', icon: ClipboardCheck, badge: '0đ', run: () => setProToolModal('handover_protocol') },
                    { label: lang === 'vi' ? 'Hồ sơ Công ty & Macro 1 chạm' : 'Company Profile & Flows', icon: Building2, badge: '0đ', run: () => setAutomationModalTab('workflows') },
                    { label: lang === 'vi' ? 'Quét CCCD Chip & GPKD (OCR)' : 'ID / Business OCR', icon: IdCard, badge: '0đ', run: () => setProToolModal('id_ocr') },
                  ],
                },
                {
                  group: lang === 'vi' ? '2. Báo giá, Thanh toán VietQR & Tính toán' : '2. Quotes, VietQR & Calculators',
                  items: [
                    { label: lang === 'vi' ? 'Tạo Báo giá Bán hàng & VietQR' : 'Sales Quotation & QR', icon: ReceiptText, badge: '0đ', run: () => setProToolModal('sales_quote') },
                    { label: lang === 'vi' ? 'Phiếu Thu/Chi TT200 & VietQR' : 'TT200 Voucher & QR', icon: Banknote, badge: '0đ', run: () => setProToolModal('payment_voucher') },
                    { label: lang === 'vi' ? 'Công nợ Quá hạn, Lãi phạt & Nhắc nợ QR' : 'Overdue Debt & VietQR Notice', icon: AlertTriangle, badge: '0đ', run: () => setProToolModal('debt_reminder') },
                    { label: lang === 'vi' ? 'Đọc số Tiền Việt–Anh & Tính Lãi vay' : 'Currency Words & Loan Schedule', icon: Landmark, badge: '0đ', run: () => setProToolModal('money_loan_pro') },
                    { label: lang === 'vi' ? 'So sánh Báo giá 3 NCC & Chọn thầu' : '3-Vendor Quote Matrix', icon: Scale, badge: '0đ', run: () => setProToolModal('vendor_quote') },
                    { label: lang === 'vi' ? 'Tính Lương Gross/Net, OT & Ngày công' : 'VN Gross/Net & OT', icon: Calculator, badge: '0đ', run: () => setProToolModal('vn_calc_pro') },
                    { label: lang === 'vi' ? 'Thuế Nhà thầu FCT, Chiết khấu & Quy đổi' : 'FCT, Discounts & FX', icon: Calculator, badge: '0đ', run: () => setProToolModal('fct_calc') },
                    { label: lang === 'vi' ? 'Làm sạch Dữ liệu Danh sách (Data Cleaner)' : 'List Data Cleaner', icon: Filter, badge: '0đ', run: () => setProToolModal('data_cleaner') },
                  ],
                },
                {
                  group: lang === 'vi' ? '3. Hợp đồng, Pháp lý & Duyệt ký' : '3. Contracts, Legal & Signing',
                  items: [
                    { label: lang === 'vi' ? 'Dịch & Dàn Hợp đồng Song ngữ 2 cột' : 'Bilingual 2-Col Contract', icon: Languages, badge: '0đ+AI', run: () => setProToolModal('bilingual') },
                    { label: lang === 'vi' ? 'Trợ lý Pháp lý & Soát Hợp đồng VN' : 'VN Legal Auditor', icon: Scale, badge: 'AI', run: () => setProToolModal('legal_audit') },
                    { label: lang === 'vi' ? 'So sánh 2 bản Hợp đồng (Redline)' : 'Contract Redline Diff', icon: FileDiff, badge: '0đ', run: () => setProToolModal('diff') },
                    { label: lang === 'vi' ? 'Ký duyệt Nội bộ & Đóng dấu QR' : 'Digital Approval & Seal', icon: Stamp, badge: '0đ', run: () => setProToolModal('approval') },
                    { label: lang === 'vi' ? 'Duyệt Nhiều cấp & Link Mật Watermark' : 'Approval & Protected Link', icon: Lock, badge: '0đ', run: () => setProToolModal('approval_share') },
                  ],
                },
                {
                  group: lang === 'vi' ? '4. Sơ đồ, Báo cáo, Họp & Chuyển đổi' : '4. Diagrams, Reports & Convert',
                  items: [
                    { label: lang === 'vi' ? 'Biểu đồ Gantt & Tiến độ Dự án Pro' : 'Gantt Timeline Pro', icon: CalendarRange, badge: '0đ', run: () => setProToolModal('gantt_pro') },
                    { label: lang === 'vi' ? 'Sơ đồ Tổ chức (SVG) & Ma trận RACI' : 'Org Chart & RACI', icon: Network, badge: '0đ', run: () => setProToolModal('org_raci') },
                    { label: lang === 'vi' ? 'Nhật ký Báo cáo Tuần → Báo cáo Tháng' : 'Weekly → Monthly Report', icon: CalendarRange, badge: '0đ+AI', run: () => setProToolModal('weekly_report') },
                    { label: lang === 'vi' ? 'Chat Zalo / Email → Biên bản Chốt việc' : 'Chat → Action Brief', icon: MessageSquareText, badge: '0đ+AI', run: () => setProToolModal('chat_to_action') },
                    { label: lang === 'vi' ? 'Trợ lý Biên bản Họp AI' : 'AI Meeting Minutes', icon: FileText, badge: 'AI', run: () => setShowMeetingModal(true) },
                    { label: lang === 'vi' ? 'Email Công việc 1 chạm từ Văn bản' : '1-Tap Executive Email', icon: Mail, badge: '0đ+AI', run: () => setProToolModal('email') },
                    ...(onCreatePptDoc
                      ? [{ label: lang === 'vi' ? 'Biến VinaDoc này → Bộ Slide VinaSlide' : 'Convert to VinaSlide', icon: Presentation, badge: '0đ+AI', run: () => setProToolModal('doc_to_slide') }]
                      : []),
                  ],
                },
              ].map((sec) => {
                const q = officeToolSearch.trim().toLowerCase();
                const visible = q ? sec.items.filter((i) => i.label.toLowerCase().includes(q)) : sec.items;
                if (visible.length === 0) return null;
                return (
                  <div key={sec.group} className="space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      {sec.group}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {visible.map((item) => {
                        const IconComp = item.icon;
                        return (
                          <button
                            key={item.label}
                            type="button"
                            onClick={() => {
                              setShowOfficeToolsHub(false);
                              item.run();
                            }}
                            className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 hover:border-blue-500 hover:bg-white dark:hover:bg-slate-800 text-left transition-colors"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <IconComp className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                              <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                                {item.label}
                              </span>
                            </span>
                            <span
                              className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                                item.badge === '0đ'
                                  ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300'
                              }`}
                            >
                              {item.badge}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {proToolModal === 'sales_quote' && (
        <SalesQuotationBuilderModal
          lang={lang}
          onClose={() => setProToolModal(null)}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            setProToolModal(null);
            notify(lang === 'vi' ? 'Đã chèn Bảng Báo giá Bán hàng & VietQR vào VinaDoc!' : 'Inserted Sales Quotation!');
          }}
          onCreateWordDoc={
            onCreateWordDoc
              ? (docTitle, wordPayload, folder) => {
                  onCreateWordDoc(docTitle, wordPayload, folder || 'Báo giá Bán hàng');
                  setProToolModal(null);
                }
              : undefined
          }
          onCreateExcelDoc={
            onCreateExcelDoc
              ? (sheetTitle, excelPayload) => {
                  onCreateExcelDoc(sheetTitle, excelPayload);
                  setProToolModal(null);
                }
              : undefined
          }
        />
      )}

      {proToolModal === 'business_trip' && (
        <BusinessTripOrderModal
          lang={lang}
          onClose={() => setProToolModal(null)}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            setProToolModal(null);
            notify(lang === 'vi' ? 'Đã chèn Quyết định & Dự toán Công tác vào VinaDoc!' : 'Inserted Travel Order!');
          }}
          onCreateWordDoc={
            onCreateWordDoc
              ? (docTitle, wordPayload, folder) => {
                  onCreateWordDoc(docTitle, wordPayload, folder || 'Quyết định Công tác');
                  setProToolModal(null);
                }
              : undefined
          }
          onCreateExcelDoc={
            onCreateExcelDoc
              ? (sheetTitle, excelPayload) => {
                  onCreateExcelDoc(sheetTitle, excelPayload);
                  setProToolModal(null);
                }
              : undefined
          }
        />
      )}

      {proToolModal === 'handover_protocol' && (
        <HandoverProtocolModal
          lang={lang}
          onClose={() => setProToolModal(null)}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            setProToolModal(null);
            notify(lang === 'vi' ? 'Đã chèn Biên bản Bàn giao 3 bên vào VinaDoc!' : 'Inserted Handover Protocol!');
          }}
          onCreateWordDoc={
            onCreateWordDoc
              ? (docTitle, wordPayload, folder) => {
                  onCreateWordDoc(docTitle, wordPayload, folder || 'Hành chính Nhân sự');
                  setProToolModal(null);
                }
              : undefined
          }
          onCreateExcelDoc={
            onCreateExcelDoc
              ? (sheetTitle, excelPayload) => {
                  onCreateExcelDoc(sheetTitle, excelPayload);
                  setProToolModal(null);
                }
              : undefined
          }
        />
      )}

      {proToolModal === 'org_raci' && (
        <OrgChartAndRaciModal
          lang={lang}
          onClose={() => setProToolModal(null)}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            setProToolModal(null);
            notify(lang === 'vi' ? 'Đã chèn Sơ đồ Tổ chức / Ma trận RACI vào VinaDoc!' : 'Inserted Org Chart / RACI!');
          }}
          onCreateWordDoc={
            onCreateWordDoc
              ? (docTitle, wordPayload, folder) => {
                  onCreateWordDoc(docTitle, wordPayload, folder || 'Quản trị & Tổ chức');
                  setProToolModal(null);
                }
              : undefined
          }
          onCreateExcelDoc={
            onCreateExcelDoc
              ? (sheetTitle, excelPayload) => {
                  onCreateExcelDoc(sheetTitle, excelPayload);
                  setProToolModal(null);
                }
              : undefined
          }
        />
      )}

      {proToolModal === 'data_cleaner' && (
        <SheetDataCleanerModal
          lang={lang}
          docs={allDocs}
          onClose={() => setProToolModal(null)}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            setProToolModal(null);
            notify(lang === 'vi' ? 'Đã chèn danh sách dữ liệu sạch vào VinaDoc!' : 'Inserted cleaned data table!');
          }}
          onCreateExcelDoc={
            onCreateExcelDoc
              ? (sheetTitle, excelPayload) => {
                  onCreateExcelDoc(sheetTitle, excelPayload);
                  setProToolModal(null);
                }
              : undefined
          }
        />
      )}

      {proToolModal === 'fct_calc' && (
        <FctDiscountUnitCalcModal
          lang={lang}
          onClose={() => setProToolModal(null)}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            setProToolModal(null);
            notify(lang === 'vi' ? 'Đã chèn bảng giải trình FCT / Chiết khấu vào VinaDoc!' : 'Inserted calculation table!');
          }}
          onCreateWordDoc={
            onCreateWordDoc
              ? (docTitle, wordPayload, folder) => {
                  onCreateWordDoc(docTitle, wordPayload, folder || 'Tính toán Văn phòng');
                  setProToolModal(null);
                }
              : undefined
          }
          onCreateExcelDoc={
            onCreateExcelDoc
              ? (sheetTitle, excelPayload) => {
                  onCreateExcelDoc(sheetTitle, excelPayload);
                  setProToolModal(null);
                }
              : undefined
          }
        />
      )}

      {proToolModal === 'weekly_report' && (
        <WeeklyToMonthlyReportModal
          lang={lang}
          onClose={() => setProToolModal(null)}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            setProToolModal(null);
            notify(lang === 'vi' ? 'Đã chèn Báo cáo Tổng kết Tháng vào VinaDoc!' : 'Inserted Monthly Report!');
          }}
          onCreateWordDoc={
            onCreateWordDoc
              ? (docTitle, wordPayload, folder) => {
                  onCreateWordDoc(docTitle, wordPayload, folder || 'Báo cáo Định kỳ');
                  setProToolModal(null);
                }
              : undefined
          }
        />
      )}

      {proToolModal === 'vn_encoding' && (
        <VnEncodingConverterModal
          lang={lang}
          onClose={() => setProToolModal(null)}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            setProToolModal(null);
            notify(lang === 'vi' ? 'Đã chèn văn bản Unicode sạch vào VinaDoc!' : 'Inserted converted Unicode text!');
          }}
          onConvertCurrentDoc={(mode) => {
            if (!editorRef.current) return;
            const walker = document.createTreeWalker(editorRef.current, NodeFilter.SHOW_TEXT);
            let node: Node | null;
            while ((node = walker.nextNode())) {
              if (node.nodeValue && node.nodeValue.trim()) {
                node.nodeValue = convertVnEncoding(node.nodeValue, mode).output;
              }
            }
            syncFromDom();
            notify(lang === 'vi' ? 'Đã chuyển đổi bảng mã cho toàn bộ tài liệu hiện tại!' : 'Converted entire document encoding!');
          }}
        />
      )}

      {proToolModal === 'clause_library' && (
        <ClauseSnippetLibraryModal
          lang={lang}
          onClose={() => setProToolModal(null)}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            setProToolModal(null);
            notify(lang === 'vi' ? 'Đã chèn điều khoản mẫu vào VinaDoc!' : 'Inserted clause snippet!');
          }}
        />
      )}

      {proToolModal === 'gantt_pro' && (
        <GanttTimelineProModal
          lang={lang}
          onClose={() => setProToolModal(null)}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            setProToolModal(null);
            notify(lang === 'vi' ? 'Đã chèn Biểu đồ Gantt + Bảng Tiến độ vào VinaDoc!' : 'Inserted Gantt timeline!');
          }}
          onExportSheet={
            onCreateExcelDoc
              ? (sheetTitle, headers, rows) => {
                  const cells: Record<string, string> = {};
                  const styles: Record<string, { bold?: boolean; bg?: string }> = {};
                  headers.forEach((h, c) => {
                    const col = String.fromCharCode(65 + c);
                    cells[`${col}1`] = h;
                    styles[`${col}1`] = { bold: true, bg: '#e2e8f0' };
                  });
                  rows.forEach((r, rIdx) => {
                    r.forEach((val, c) => {
                      const col = String.fromCharCode(65 + c);
                      cells[`${col}${rIdx + 2}`] = val;
                    });
                  });
                  onCreateExcelDoc(sheetTitle, {
                    activeSheetId: 'gantt_1',
                    sheets: [{ id: 'gantt_1', name: 'Tiến độ Gantt', cells, styles }],
                  });
                  setProToolModal(null);
                }
              : undefined
          }
        />
      )}

      {proToolModal === 'debt_reminder' && (
        <DebtReminderVietQrModal
          lang={lang}
          onClose={() => setProToolModal(null)}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            setProToolModal(null);
            notify(lang === 'vi' ? 'Đã chèn Công văn Nhắc nợ + VietQR vào VinaDoc!' : 'Inserted overdue notice!');
          }}
        />
      )}

      {proToolModal === 'money_loan_pro' && (
        <MoneyWordsAndLoanProModal
          lang={lang}
          onClose={() => setProToolModal(null)}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            setProToolModal(null);
            notify(lang === 'vi' ? 'Đã chèn kết quả vào VinaDoc!' : 'Inserted result into VinaDoc!');
          }}
          onExportSheet={
            onCreateExcelDoc
              ? (sheetTitle, headers, rows) => {
                  const cells: Record<string, string> = {};
                  const styles: Record<string, { bold?: boolean; bg?: string }> = {};
                  headers.forEach((h, c) => {
                    const col = String.fromCharCode(65 + c);
                    cells[`${col}1`] = h;
                    styles[`${col}1`] = { bold: true, bg: '#e2e8f0' };
                  });
                  rows.forEach((r, rIdx) => {
                    r.forEach((val, c) => {
                      const col = String.fromCharCode(65 + c);
                      cells[`${col}${rIdx + 2}`] = val;
                    });
                  });
                  onCreateExcelDoc(sheetTitle, {
                    activeSheetId: 'loan_1',
                    sheets: [{ id: 'loan_1', name: 'Lịch trả nợ', cells, styles }],
                  });
                  setProToolModal(null);
                }
              : undefined
          }
        />
      )}

      {showSmartChipsModal && (
        <SmartChipsAtMenuModal
          lang={lang}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            setShowSmartChipsModal(false);
            notify(lang === 'vi' ? 'Đã chèn Smart Chip / Khối nội dung vào VinaDoc!' : 'Inserted Smart Chip!');
          }}
          onClose={() => setShowSmartChipsModal(false)}
        />
      )}

      {showLongImageModal && (
        <ExportLongImageZaloModal
          lang={lang}
          docTitle={title}
          onExportLongImage={async (opts) => {
            const currentHtml = editorRef.current?.innerHTML ?? payload.html;
            await exportWordToLongImage(title, { ...payload, html: currentHtml }, opts);
            notify(lang === 'vi' ? 'Đã tải Ảnh Dài tối ưu gửi Zalo thành công!' : 'Long image exported!');
          }}
          onClose={() => setShowLongImageModal(false)}
        />
      )}

      {inlineAtMenu && (
        <InlineAtSmartMenuPopup
          lang={lang}
          position={{ top: inlineAtMenu.top, left: inlineAtMenu.left }}
          query={inlineAtMenu.query}
          allDocs={allDocs}
          onInsertHtml={(html) => replaceAtTriggerWithHtml(html)}
          onClose={() => setInlineAtMenu(null)}
        />
      )}

      {showCustomBlocksModal && (
        <CustomBuildingBlocksModal
          lang={lang}
          selectedHtml={selectedQuoteText}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            notify(lang === 'vi' ? 'Đã chèn Khối dựng sẵn cá nhân!' : 'Inserted Custom Block!');
          }}
          onClose={() => setShowCustomBlocksModal(false)}
        />
      )}

      {showCoverPickerModal && (
        <CoverImagePickerModal
          lang={lang}
          currentCover={payload.coverImage}
          onSelectCover={(coverImage) => {
            onChange({ ...payload, coverImage });
            notify(coverImage ? (lang === 'vi' ? 'Đã cập nhật Ảnh bìa tài liệu!' : 'Cover image updated!') : 'Đã gỡ ảnh bìa.');
          }}
          onClose={() => setShowCoverPickerModal(false)}
        />
      )}

      {assignTaskText !== null && (
        <ChecklistToTaskAssignModal
          lang={lang}
          initialText={assignTaskText}
          docTitle={title}
          onAssigned={(summary) =>
            notify(lang === 'vi' ? `Đã đồng bộ công việc sang Nhắc lịch: ${summary}` : `Synced task: ${summary}`)
          }
          onClose={() => setAssignTaskText(null)}
        />
      )}

      {showFormalApprovalModal && (
        <FormalApprovalESignModal
          lang={lang}
          docTitle={title}
          currentHtml={editorRef.current?.innerHTML ?? payload.html}
          workflow={payload.approvalWorkflow}
          onUpdateWorkflow={(approvalWorkflow) => {
            onChange({
              ...payload,
              approvalWorkflow,
              ...(approvalWorkflow.locked
                ? { protection: { mode: 'readonly', lockedBy: 'Luồng Phê duyệt eSign' } }
                : payload.protection?.lockedBy === 'Luồng Phê duyệt eSign'
                ? { protection: { mode: 'none' } }
                : {}),
            });
          }}
          onInsertESignBlock={(html) => {
            insertHtmlAtCursor(html);
            notify(lang === 'vi' ? 'Đã chèn Bảng Phê duyệt & Ký điện tử vào tài liệu!' : 'Inserted eSignature block!');
          }}
          onClose={() => setShowFormalApprovalModal(false)}
        />
      )}

      {showActivityModal && (
        <DocumentActivityDashboardModal
          lang={lang}
          docId={docId || title}
          docTitle={title}
          collaboratorEmails={collaboratorEmails}
          onClose={() => setShowActivityModal(false)}
        />
      )}

      {showNamedVersionsModal && (
        <NamedVersionAndCompareModal
          lang={lang}
          docTitle={title}
          currentHtml={editorRef.current?.innerHTML ?? payload.html}
          localVersions={payload.localVersions || []}
          cloudVersions={versions}
          allDocs={allDocs}
          onSaveNamedVersion={(label) => {
            const currentHtml = editorRef.current?.innerHTML ?? payload.html;
            const plain = (editorRef.current?.innerText || '').trim();
            const wordCount = plain ? plain.split(/\s+/).length : 0;
            const snap = {
              id: `ver_${Date.now()}`,
              label,
              html: currentHtml,
              wordCount,
              timestamp: Date.now(),
            };
            onChange({
              ...payload,
              localVersions: [snap, ...(payload.localVersions || [])].slice(0, 30),
            });
            notify(lang === 'vi' ? `Đã lưu mốc đặt tên "${label}"!` : `Saved version "${label}"!`);
          }}
          onRestoreHtml={(html) => {
            if (editorRef.current) editorRef.current.innerHTML = sanitizeDocumentHtml(html);
            onChange({ ...payload, html });
            notify(lang === 'vi' ? 'Đã khôi phục nội dung từ mốc lịch sử!' : 'Restored version!');
          }}
          onCreateDiffDoc={
            onCreateWordDoc
              ? (diffTitle, diffHtml) =>
                  onCreateWordDoc(diffTitle, {
                    ...payload,
                    html: diffHtml,
                    zoom: 100,
                  })
              : undefined
          }
          onClose={() => setShowNamedVersionsModal(false)}
        />
      )}

      {showDecree30AuditModal && (
        <Decree30AndPreFlightAuditModal
          lang={lang}
          title={title}
          payload={{
            ...payload,
            html: editorRef.current?.innerHTML ?? payload.html,
          }}
          onAutoFixDecree30={() => {
            onChange({
              ...payload,
              pageSize: 'A4',
              orientation: 'portrait',
              margins: 'vn_official',
              fontFamily: 'Times New Roman',
              showPageNumbers: true,
              pageNumberPosition: 'footer_right',
              pageNumberFormat: 'page_of_total',
              viewMode: 'print',
            });
            notify(
              lang === 'vi'
                ? 'Đã tự động chuẩn hóa A4, lề Nghị định 30/2020 (3/1.5/2/2cm), Times New Roman & đánh số trang!'
                : 'Auto-formatted to Decree 30/2020 A4 standard!'
            );
          }}
          onClose={() => setShowDecree30AuditModal(false)}
        />
      )}

      {showBatchMailMergeProModal && (
        <BatchMailMergeProModal
          lang={lang}
          docTitle={title}
          templateHtml={editorRef.current?.innerHTML ?? payload.html}
          excelDocs={excelDocs}
          onCreateMergedDoc={
            onCreateWordDoc
              ? (mergedTitle, mergedPayload) => onCreateWordDoc(mergedTitle, mergedPayload, 'Trộn thư Hàng loạt')
              : undefined
          }
          onClose={() => setShowBatchMailMergeProModal(false)}
        />
      )}
      {showVinaDocProMaxModal && (
        <VinaDocProMaxModal
          lang={lang}
          docTitle={title}
          currentHtml={editorRef.current?.innerHTML ?? payload.html}
          allWordDocs={[]}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
          }}
          onReplaceHtml={(nextHtml, toast) => {
            if (editorRef.current) {
              editorRef.current.innerHTML = sanitizeDocumentHtml(nextHtml);
            }
            onChange({ ...payload, html: sanitizeDocumentHtml(nextHtml) });
            notify(toast);
          }}
          onClose={() => setShowVinaDocProMaxModal(false)}
        />
      )}
      {showVinaDocApexModal && (
        <VinaDocApexModal
          open={showVinaDocApexModal}
          title={title}
          payload={{ ...payload, html: editorRef.current?.innerHTML ?? payload.html }}
          lang={lang}
          onClose={() => setShowVinaDocApexModal(false)}
          onUpdateHtml={(nextHtml, note) => {
            const clean = sanitizeDocumentHtml(nextHtml);
            if (editorRef.current) {
              editorRef.current.innerHTML = clean;
            }
            onChange({ ...payload, html: clean });
            if (note) notify(note);
          }}
          onJumpToText={(snippet) => {
            if (!editorRef.current || !snippet.trim()) return;
            const needle = snippet.trim().toLowerCase().slice(0, 42);
            const blocks = Array.from(
              editorRef.current.querySelectorAll('p, li, td, th, h1, h2, h3, h4, div')
            );
            const hit = blocks.find((el) =>
              (el.textContent || '').toLowerCase().includes(needle)
            );
            if (hit) {
              hit.scrollIntoView({ behavior: 'smooth', block: 'center' });
              const origBg = (hit as HTMLElement).style.backgroundColor;
              (hit as HTMLElement).style.backgroundColor = '#fef08a';
              window.setTimeout(() => {
                (hit as HTMLElement).style.backgroundColor = origBg;
              }, 2600);
            }
          }}
          onCreatePptDoc={onCreatePptDoc}
          onCreateExcelDoc={onCreateExcelDoc}
          onCreateWordDoc={onCreateWordDoc}
        />
      )}
      {showNd30CheckerModal && (
        <VinaDocNd30CheckerModal
          open={showNd30CheckerModal}
          lang={lang}
          title={title}
          payload={{ ...payload, html: editorRef.current?.innerHTML ?? payload.html }}
          onApplyPayload={(nextPayload, toast) => {
            const clean = sanitizeDocumentHtml(nextPayload.html);
            if (editorRef.current) {
              editorRef.current.innerHTML = clean;
            }
            onChange({ ...nextPayload, html: clean });
            notify(toast);
          }}
          onInsertBlock={(blockHtml, toast) => {
            insertHtmlAtCursor(blockHtml);
            notify(toast);
          }}
          onClose={() => setShowNd30CheckerModal(false)}
        />
      )}
      {floatingSelBar && !isDocLocked && (
        <div
          onMouseDown={(e) => e.preventDefault()}
          style={{
            position: 'fixed',
            top: `${floatingSelBar.top}px`,
            left: `${floatingSelBar.left}px`,
          }}
          className="no-print z-[65] flex items-center gap-0.5 px-1.5 py-1 rounded-lg bg-slate-900 text-white shadow-2xl border border-slate-700/80 text-xs"
        >
          <button
            type="button"
            onClick={() => exec('bold')}
            title="In đậm (Ctrl+B)"
            className="p-1.5 rounded hover:bg-white/15 font-bold"
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => exec('italic')}
            title="In nghiêng (Ctrl+I)"
            className="p-1.5 rounded hover:bg-white/15"
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => exec('underline')}
            title="Gạch chân (Ctrl+U)"
            className="p-1.5 rounded hover:bg-white/15"
          >
            <Underline className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => exec('hiliteColor', '#fef08a')}
            title="Tô màu nổi bật vàng"
            className="px-1.5 py-1 rounded hover:bg-white/15 text-[11px] font-bold text-amber-300"
          >
            HL
          </button>
          <div className="w-px h-4 bg-white/20 mx-0.5" />
          <button
            type="button"
            onClick={() => {
              const out = localWordAssist('rewrite', '', floatingSelBar.text, lang, 'professional');
              if (out) {
                restoreSelection();
                exec('insertHTML', sanitizeDocumentHtml(out));
                notify(lang === 'vi' ? 'Đã viết lại đoạn văn chọn theo văn phong chuyên nghiệp!' : 'Rewrote selection!');
              }
              setFloatingSelBar(null);
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-600 hover:bg-blue-500 text-[11px] font-semibold whitespace-nowrap"
            title="Chuẩn hóa văn phong đoạn bôi đen"
          >
            <Sparkles className="w-3 h-3" />
            <span>{lang === 'vi' ? 'Viết lại' : 'Rewrite'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const out = localWordAssist('translate', '', floatingSelBar.text, lang, 'professional');
              if (out) {
                restoreSelection();
                exec('insertHTML', sanitizeDocumentHtml(out));
                notify(lang === 'vi' ? 'Đã dịch nhanh đoạn văn đã chọn!' : 'Translated selection!');
              }
              setFloatingSelBar(null);
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-white/15 text-[11px] font-semibold whitespace-nowrap"
            title="Dịch Việt ↔ Anh"
          >
            <Languages className="w-3 h-3 text-emerald-300" />
            <span>{lang === 'vi' ? 'Dịch' : 'Translate'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const out = localWordAssist('summarize', '', floatingSelBar.text, lang, 'professional');
              if (out) {
                restoreSelection();
                exec('insertHTML', sanitizeDocumentHtml(out));
                notify(lang === 'vi' ? 'Đã tóm tắt đoạn văn đã chọn!' : 'Summarized selection!');
              }
              setFloatingSelBar(null);
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-white/15 text-[11px] font-semibold whitespace-nowrap"
            title="Tóm tắt ý chính"
          >
            <span>{lang === 'vi' ? 'Tóm tắt' : 'Summary'}</span>
          </button>
          <button
            type="button"
            onClick={() => setFloatingSelBar(null)}
            className="p-1 rounded hover:bg-white/15 text-slate-400"
            title="Đóng"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}
    </div>
  );
};
