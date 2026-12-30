import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APP_RELEASE_HISTORY, APP_VERSION_TAG } from './version';
import { memberAuthFetch } from '../utils/memberAuth';
import type { NexoErpContextBridge } from './components/NexoErpSyncModal';
import {
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  AlarmClock,
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  ArrowUpDown,
  Banknote,
  BookmarkPlus,
  BookOpen,
  BookOpenCheck,
  Building2,
  Calculator,
  Camera,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Cloud,
  CloudOff,
  Command,
  Copy,
  Crown,
  ExternalLink,
  Eraser,
  Eye,
  FileCheck2,
  FileDiff,
  FileSignature,
  FileSpreadsheet,
  FileStack,
  FileText,
  FolderArchive,
  FolderOpen,
  FolderSync,
  FolderUp,
  Globe,
  GraduationCap,
  Headphones,
  History,
  Home,
  IdCard,
  Languages,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  List,
  Lock,
  LogIn,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  MessageSquare,
  MessageSquareText,
  Mic,
  Moon,
  Palette,
  PanelLeft,
  PanelLeftClose,
  PanelLeftOpen,
  Pin,
  PinOff,
  Plus,
  Presentation,
  QrCode,
  Radio,
  Receipt,
  RefreshCw,
  Save,
  Scale,
  Scissors,
  Search,
  Share2,
  Shield,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Stamp,
  Star,
  Sun,
  Tag,
  Trash2,
  UploadCloud,
  User as UserIcon,
  UserCheck,
  Users,
  Workflow,
  X,
} from 'lucide-react';
import { auth, FIREBASE_AUTH_SETTINGS_URL, formatFriendlyCloudError, googleProvider } from './firebase';
import { t } from './i18n';
import type {
  AdminPermission,
  AppLanguage,
  AuditEvent,
  CmsConfigData,
  DocType,
  DocumentComment,
  DocumentVersion,
  ExcelPayload,
  OfficeDocument,
  PptPayload,
  SupportTicketItem,
  UserAccountProfile,
  WordPayload,
} from './types';
import {
  createBlankExcelPayload,
  createBlankPptPayload,
  createBlankWordPayload,
  getStarterDocuments,
} from './data/defaultDocs';
import { WORKSPACE_TEMPLATES, type WorkspaceTemplateItem } from './data/workspaceTemplates';
import { BRAND_LOGO_URL, DEFAULT_AVATAR_URL, OG_THUMBNAIL_URL } from './constants/branding';
import {
  addCloudComment,
  createCloudDocument,
  createCloudSupportTicket,
  DEFAULT_CMS_CONFIG,
  deleteCloudComment,
  deleteCloudDocument,
  ensureUserProfile,
  fetchSharedDocumentById,
  getCurrentAdminAccess,
  getPlanDisplayLabel,
  isSuperAdminEmail,
  loadCloudSupportTickets,
  loadCloudVersions,
  loadCmsConfig,
  recordTrialLead,
  saveCloudVersion,
  subscribeDocComments,
  subscribeUserDocuments,
  toggleCloudComment,
  updateCloudDocument,
} from './services/officeStore';
import { useCollabSocket } from './hooks/useCollabSocket';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { startAutoEnUiTranslator } from './utils/autoEnTranslator';
import { NetVietProvider } from './components/NetVietProvider';
import { NetVietTaskbarDock } from './components/NetVietTaskbarDock';
import { sanitizeDocumentHtml } from './utils/sanitizeHtml';
import type { ConverterHubTab } from './components/AdvancedConverterHubView';
import type { VinaPdfTabId } from './components/VinaPdfModuleView';
import { OfflineIndicator, PWAInstallButton } from './components/PwaWidgets';
import { ErrorBoundary } from './components/ErrorBoundary';
import type { ExtractedInvoiceRow } from './components/AutomationSuiteModals';
import type { CommandActionItem } from './components/CommandPaletteAndVoiceFormModals';
import {
  ALL_UTILITIES,
  OfficeUtilitiesDirectory,
  type UnifiedOfficeToolId,
  type UtilityCategoryKey,
} from './components/OfficeUtilitiesDirectory';
import { VinaSplashScreen } from './components/VinaSplashScreen';
import {
  WorkspaceRightSidePanel,
  type OfflineSyncQueueEntry,
} from './components/WorkspaceRightSidePanel';
import {
  DueReminderToastBanner,
  ScheduleReminderNotesModal,
  useDueRemindersWatcher,
} from './components/ScheduleReminderNotesModal';
import { extractLinkedChartFromDoc } from './components/GoogleSlidesWorkspaceWidgets';
import { WpsMultiTabBar, WpsSplitDocumentPane } from './components/WpsMultiTabBar';
import {
  EyeCareScreenOverlay,
  EyeRestBreakBanner,
  useEyeCareMode,
  WpsEyeCareControl,
} from './components/WpsEyeCareBar';
import type { LocalBackupSnapshot } from './components/WpsBackupAndLongImageModal';
import type { LiveWorkspaceVariable } from './components/LiveVariablesSsoTModal';
import { VinaBottomNavBar } from './components/VinaBottomNavBar';
import type { VinaNextTabId } from './components/VinaNextSuiteView';
import type { VinaUltraTabId } from './components/VinaUltraSuiteView';
import type { VinaBreakthroughTabId } from './components/VinaBreakthroughSuiteView';
import type { OutgoingCallRequest } from './components/VinaCallOverlay';
import { RealtimeNotificationBell } from './components/RealtimeNotificationBell';
import { DesktopAuthHandoffScreen, readDesktopAuthParams } from './components/DesktopAuthHandoffScreen';
import type { CommunityTemplateItem, UserRolePreset } from './types';
import {
  LicenseExpiryReminderBanner,
  LicenseRenewalModal,
  QuickStartTourModal,
} from './components/LicenseExpiryAndTourModals';
import { TodayCommandCockpit } from './components/TodayCommandCockpit';
import { GlobalQuickDockWidgets } from './components/GlobalQuickDockWidgets';
import {
  copyToolShareUrl,
  getEffectiveLicenseStatus,
  getOrInitLocalTrial,
  getPinnedUtilityIds,
  getSavedRolePreset,
  getSubscriptionExpiryStatus,
  isQuickTourDone,
  markQuickTourDone,
  parseDeepLinkFromLocation,
  setSavedRolePreset,
  syncBrowserUrl,
  togglePinnedUtilityId,
} from './utils/licenseTrialEngine';
import { computeSyncFingerprintSync } from './utils/officeWorker';
import { cacheDocumentsToOfflineVault } from './utils/offlineVaultEngine';

// Core Suite Views (lazy-loaded + idle-prefetched after startup)
const loadWordEditor = () => import('./components/WordEditor');
const loadExcelEditor = () => import('./components/ExcelEditor');
const loadPowerPointEditor = () => import('./components/PowerPointEditor');
const loadVinaDriveCloudView = () => import('./components/VinaDriveCloudView');

const WordEditor = lazy(() => loadWordEditor().then((m) => ({ default: m.WordEditor })));
const ExcelEditor = lazy(() => loadExcelEditor().then((m) => ({ default: m.ExcelEditor })));
const PowerPointEditor = lazy(() => loadPowerPointEditor().then((m) => ({ default: m.PowerPointEditor })));
const AdminCmsView = lazy(() => import('./components/AdminCmsView').then((m) => ({ default: m.AdminCmsView })));
const AdvancedConverterHubView = lazy(() => import('./components/AdvancedConverterHubView').then((m) => ({ default: m.AdvancedConverterHubView })));
const VinaPdfModuleView = lazy(() => import('./components/VinaPdfModuleView').then((m) => ({ default: m.VinaPdfModuleView })));
const VinaFlowApprovalView = lazy(() => import('./components/VinaFlowApprovalView').then((m) => ({ default: m.VinaFlowApprovalView })));
const VinaHubProjectSyncView = lazy(() => import('./components/VinaHubProjectSyncView').then((m) => ({ default: m.VinaHubProjectSyncView })));
const VinaDataIntakeView = lazy(() => import('./components/VinaDataIntakeView').then((m) => ({ default: m.VinaDataIntakeView })));
const VinaNextSuiteView = lazy(() => import('./components/VinaNextSuiteView').then((m) => ({ default: m.VinaNextSuiteView })));
const VinaUltraSuiteView = lazy(() => import('./components/VinaUltraSuiteView').then((m) => ({ default: m.VinaUltraSuiteView })));
const VinaDriveCloudView = lazy(() => loadVinaDriveCloudView().then((m) => ({ default: m.VinaDriveCloudView })));
const VinaBreakthroughSuiteView = lazy(() => import('./components/VinaBreakthroughSuiteView').then((m) => ({ default: m.VinaBreakthroughSuiteView })));
const VinaBookChatView = lazy(() => import('./components/VinaBookChatView').then((m) => ({ default: m.VinaBookChatView })));

// Secondary Full Views & Heavy Overlays (lazy-loaded on demand)
const SalesLandingPage = lazy(() => import('./components/SalesLandingPage').then((m) => ({ default: m.SalesLandingPage })));
const CollabDrawer = lazy(() => import('./components/CollabDrawers').then((m) => ({ default: m.CollabDrawer })));
const ShareModal = lazy(() => import('./components/CollabDrawers').then((m) => ({ default: m.ShareModal })));
const PlansAndSupportView = lazy(() => import('./components/EnterpriseViews').then((m) => ({ default: m.PlansAndSupportView })));
const SecurityCenterView = lazy(() => import('./components/EnterpriseViews').then((m) => ({ default: m.SecurityCenterView })));
const MemberAccountView = lazy(() => import('./components/MemberAccountView').then((m) => ({ default: m.MemberAccountView })));
const MemberFeedbackView = lazy(() => import('./components/MemberFeedbackView').then((m) => ({ default: m.MemberFeedbackView })));
const FeatureGuideModal = lazy(() => import('./components/FeatureGuideModal').then((m) => ({ default: m.FeatureGuideModal })));
const VinaCallOverlay = lazy(() => import('./components/VinaCallOverlay').then((m) => ({ default: m.VinaCallOverlay })));
const VinaSlideAudiencePollPage = lazy(() => import('./components/VinaSlideStudioExtraModal').then((m) => ({ default: m.VinaSlideAudiencePollPage })));
const VinaSlideRemoteController = lazy(() => import('./components/VinaSlideRemoteController').then((m) => ({ default: m.VinaSlideRemoteController })));

// Heavy Utility & Pro Modal Bundles (lazy-loaded on click + hover-prefetched)
const loadAutomationSuite = () => import('./components/AutomationSuiteModals');
const loadOfficeProSuite = () => import('./components/OfficeProSuiteModals');
const loadEnterpriseSuite = () => import('./components/VinaEnterpriseSuiteModals');
const loadSlideIndustrySuite = () => import('./components/VinaSlideAndIndustryModals');
const loadApprovalShare = () => import('./components/ApprovalAndProtectedShareModal');
const loadStudentStudy = () => import('./components/StudentStudyAndThesisModal');
const loadCommandVoice = () => import('./components/CommandPaletteAndVoiceFormModals');
const loadBilingualBinder = () => import('./components/BilingualAndPdfBinderModals');
const loadVnCalculators = () => import('./components/VnCalculatorsAndPreFlightModals');
const loadDispatchCleaner = () => import('./components/DispatchLedgerAndTextCleanerModals');
const loadVendorPdfToolkit = () => import('./components/VendorQuoteAndPdfToolkitModals');
const loadVoucherLabels = () => import('./components/PaymentVoucherAndLabelsModals');
const loadSurveyChatAction = () => import('./components/OfficeSurveyAndChatActionModals');
const loadSalesQuoteTrip = () => import('./components/SalesQuoteAndTripModals');
const loadHandoverOrgRaci = () => import('./components/HandoverAndOrgRaciModals');
const loadDataCleanerFct = () => import('./components/DataCleanerAndFctCalcModals');
const loadWeeklyReport = () => import('./components/WeeklyToMonthlyReportModal');
const loadMsOfficeProSuite = () => import('./components/MsOfficeProSuiteModals');
const loadWpsPdfStudio = () => import('./components/WpsPdfStudioModal');
const loadBackupVault = () => import('./components/WpsBackupAndLongImageModal');
const loadFillableForm = () => import('./components/OnlyOfficeFillableFormModal');
const loadMasterDoc = () => import('./components/MasterDocAndNavigatorModal');
const loadLiveVars = () => import('./components/LiveVariablesSsoTModal');
const loadInvoiceStamp = () => import('./components/VinaInvoiceAndStampModals');
const loadContractPortal = () => import('./components/ContractPortalAndCrossCheckModals');
const loadBatchFileWiki = () => import('./components/BatchFileLabAndMiniWikiModals');
const loadAdvancedOps = () => import('./components/VinaAdvancedOpsModals');
const loadProductivityStudio = () => import('./components/VinaProductivityStudioModals');
const loadVinaAutomate = () => import('./components/VinaAutomateModal');
const loadVinaOcrTable = () => import('./components/VinaOcrTableModal');
const loadVinaTaskHub = () => import('./components/VinaTaskHubModal');
const loadVinaBrandKit = () => import('./components/VinaBrandKitModal');
const loadVinaBatchSignZip = () => import('./components/VinaBatchSignZipModal');
const loadVinaVaultSearch = () => import('./components/VinaVaultSearchModal');
const loadVinaMeetNotes = () => import('./components/VinaMeetNotesModal');
const loadVinaExpiryAlerts = () => import('./components/VinaExpiryAlertsModal');
const loadVinaFinSlide = () => import('./components/VinaFinSlideModal');
const loadVinaPhotoLab = () => import('./components/VinaOfficePhotoLabModal');
const loadVinaBoard = () => import('./components/VinaBoardModal');
const loadVinaCrmMini = () => import('./components/VinaCrmMiniModal');
const loadVinaPayrollStudio = () => import('./components/VinaPayrollStudioModal');
const loadVinaCashflow = () => import('./components/VinaCashflowModal');

const BatchInvoiceOcrModal = lazy(() => loadAutomationSuite().then((m) => ({ default: m.BatchInvoiceOcrModal })));
const CompanyProfileAndWorkflowModal = lazy(() => loadAutomationSuite().then((m) => ({ default: m.CompanyProfileAndWorkflowModal })));
const DeadlinesHubPanel = lazy(() => loadAutomationSuite().then((m) => ({ default: m.DeadlinesHubPanel })));
const MeetingMinutesModal = lazy(() => loadAutomationSuite().then((m) => ({ default: m.MeetingMinutesModal })));
const ContractDiffModal = lazy(() => loadOfficeProSuite().then((m) => ({ default: m.ContractDiffModal })));
const DigitalApprovalStampModal = lazy(() => loadOfficeProSuite().then((m) => ({ default: m.DigitalApprovalStampModal })));
const ExecutiveEmailComposerModal = lazy(() => loadOfficeProSuite().then((m) => ({ default: m.ExecutiveEmailComposerModal })));
const IdCardGpkdOcrModal = lazy(() => loadOfficeProSuite().then((m) => ({ default: m.IdCardGpkdOcrModal })));
const OfficeCommandHubModal = lazy(() => loadOfficeProSuite().then((m) => ({ default: m.OfficeCommandHubModal })));
const SmartMailMergeModal = lazy(() => loadOfficeProSuite().then((m) => ({ default: m.SmartMailMergeModal })));
const LegalContractAuditorModal = lazy(() => loadEnterpriseSuite().then((m) => ({ default: m.LegalContractAuditorModal })));
const VatInvoiceLedgerModal = lazy(() => loadEnterpriseSuite().then((m) => ({ default: m.VatInvoiceLedgerModal })));
const DocToVinaSlideModal = lazy(() => loadSlideIndustrySuite().then((m) => ({ default: m.DocToVinaSlideModal })));
const SmartIndustryBundlesModal = lazy(() => loadSlideIndustrySuite().then((m) => ({ default: m.SmartIndustryBundlesModal })));
const ApprovalAndProtectedShareModal = lazy(() => loadApprovalShare().then((m) => ({ default: m.ApprovalAndProtectedShareModal })));
const StudentStudyAndThesisModal = lazy(() => loadStudentStudy().then((m) => ({ default: m.StudentStudyAndThesisModal })));
const GlobalCommandPaletteModal = lazy(() => loadCommandVoice().then((m) => ({ default: m.GlobalCommandPaletteModal })));
const VoiceToFormModal = lazy(() => loadCommandVoice().then((m) => ({ default: m.VoiceToFormModal })));
const BilingualContractModal = lazy(() => loadBilingualBinder().then((m) => ({ default: m.BilingualContractModal })));
const PdfBinderModal = lazy(() => loadBilingualBinder().then((m) => ({ default: m.PdfBinderModal })));
const VnOfficeCalculatorsHubModal = lazy(() => loadVnCalculators().then((m) => ({ default: m.VnOfficeCalculatorsHubModal })));
const DispatchNumberLedgerModal = lazy(() => loadDispatchCleaner().then((m) => ({ default: m.DispatchNumberLedgerModal })));
const SmartPasteTextCleanerModal = lazy(() => loadDispatchCleaner().then((m) => ({ default: m.SmartPasteTextCleanerModal })));
const PdfToolkitModal = lazy(() => loadVendorPdfToolkit().then((m) => ({ default: m.PdfToolkitModal })));
const VendorQuoteCompareModal = lazy(() => loadVendorPdfToolkit().then((m) => ({ default: m.VendorQuoteCompareModal })));
const OfficeLabelsAndAssetQrModal = lazy(() => loadVoucherLabels().then((m) => ({ default: m.OfficeLabelsAndAssetQrModal })));
const PaymentVoucherVietQrModal = lazy(() => loadVoucherLabels().then((m) => ({ default: m.PaymentVoucherVietQrModal })));
const ChatToActionBriefModal = lazy(() => loadSurveyChatAction().then((m) => ({ default: m.ChatToActionBriefModal })));
const OfficeMiniFormBuilderModal = lazy(() => loadSurveyChatAction().then((m) => ({ default: m.OfficeMiniFormBuilderModal })));
const BusinessTripOrderModal = lazy(() => loadSalesQuoteTrip().then((m) => ({ default: m.BusinessTripOrderModal })));
const SalesQuotationBuilderModal = lazy(() => loadSalesQuoteTrip().then((m) => ({ default: m.SalesQuotationBuilderModal })));
const HandoverProtocolModal = lazy(() => loadHandoverOrgRaci().then((m) => ({ default: m.HandoverProtocolModal })));
const OrgChartAndRaciModal = lazy(() => loadHandoverOrgRaci().then((m) => ({ default: m.OrgChartAndRaciModal })));
const FctDiscountUnitCalcModal = lazy(() => loadDataCleanerFct().then((m) => ({ default: m.FctDiscountUnitCalcModal })));
const SheetDataCleanerModal = lazy(() => loadDataCleanerFct().then((m) => ({ default: m.SheetDataCleanerModal })));
const WeeklyToMonthlyReportModal = lazy(() => loadWeeklyReport().then((m) => ({ default: m.WeeklyToMonthlyReportModal })));
const ClauseSnippetLibraryModal = lazy(() => loadMsOfficeProSuite().then((m) => ({ default: m.ClauseSnippetLibraryModal })));
const DebtReminderVietQrModal = lazy(() => loadMsOfficeProSuite().then((m) => ({ default: m.DebtReminderVietQrModal })));
const GanttTimelineProModal = lazy(() => loadMsOfficeProSuite().then((m) => ({ default: m.GanttTimelineProModal })));
const MoneyWordsAndLoanProModal = lazy(() => loadMsOfficeProSuite().then((m) => ({ default: m.MoneyWordsAndLoanProModal })));
const VnEncodingConverterModal = lazy(() => loadMsOfficeProSuite().then((m) => ({ default: m.VnEncodingConverterModal })));
const WpsPdfStudioModal = lazy(() => loadWpsPdfStudio().then((m) => ({ default: m.WpsPdfStudioModal })));
const WpsAutoBackupVaultModal = lazy(() => loadBackupVault().then((m) => ({ default: m.WpsAutoBackupVaultModal })));
const OnlyOfficeFillableFormModal = lazy(() => loadFillableForm().then((m) => ({ default: m.OnlyOfficeFillableFormModal })));
const MasterDocumentBuilderModal = lazy(() => loadMasterDoc().then((m) => ({ default: m.MasterDocumentBuilderModal })));
const LiveVariablesSsoTModal = lazy(() => loadLiveVars().then((m) => ({ default: m.LiveVariablesSsoTModal })));
const BatchStampAndSealModal = lazy(() => loadInvoiceStamp().then((m) => ({ default: m.BatchStampAndSealModal })));
const VinaInvoiceStudioModal = lazy(() => loadInvoiceStamp().then((m) => ({ default: m.VinaInvoiceStudioModal })));
const ClientESignPortalModal = lazy(() => loadContractPortal().then((m) => ({ default: m.ClientESignPortalModal })));
const ContractCrossCheckModal = lazy(() => loadContractPortal().then((m) => ({ default: m.ContractCrossCheckModal })));
const BatchFileLabModal = lazy(() => loadBatchFileWiki().then((m) => ({ default: m.BatchFileLabModal })));
const MiniWikiPublishModal = lazy(() => loadBatchFileWiki().then((m) => ({ default: m.MiniWikiPublishModal })));
const VinaRedactProModal = lazy(() => loadAdvancedOps().then((m) => ({ default: m.VinaRedactProModal })));
const VinaBankReconcileModal = lazy(() => loadAdvancedOps().then((m) => ({ default: m.VinaBankReconcileModal })));
const VinaExcelSplitterModal = lazy(() => loadAdvancedOps().then((m) => ({ default: m.VinaExcelSplitterModal })));
const VinaBrandCardModal = lazy(() => loadProductivityStudio().then((m) => ({ default: m.VinaBrandCardModal })));
const VinaCaptureStudioModal = lazy(() => loadProductivityStudio().then((m) => ({ default: m.VinaCaptureStudioModal })));
const VinaShiftOtModal = lazy(() => loadProductivityStudio().then((m) => ({ default: m.VinaShiftOtModal })));
const VinaAutomateModal = lazy(() => loadVinaAutomate().then((m) => ({ default: m.VinaAutomateModal })));
const VinaOcrTableModal = lazy(() => loadVinaOcrTable().then((m) => ({ default: m.VinaOcrTableModal })));
const VinaTaskHubModal = lazy(() => loadVinaTaskHub().then((m) => ({ default: m.VinaTaskHubModal })));
const VinaBrandKitModal = lazy(() => loadVinaBrandKit().then((m) => ({ default: m.VinaBrandKitModal })));
const VinaBatchSignZipModal = lazy(() => loadVinaBatchSignZip().then((m) => ({ default: m.VinaBatchSignZipModal })));
const VinaVaultSearchModal = lazy(() => loadVinaVaultSearch().then((m) => ({ default: m.VinaVaultSearchModal })));
const VinaMeetNotesModal = lazy(() => loadVinaMeetNotes().then((m) => ({ default: m.VinaMeetNotesModal })));
const VinaExpiryAlertsModal = lazy(() => loadVinaExpiryAlerts().then((m) => ({ default: m.VinaExpiryAlertsModal })));
const VinaFinSlideModal = lazy(() => loadVinaFinSlide().then((m) => ({ default: m.VinaFinSlideModal })));
const VinaOfficePhotoLabModal = lazy(() => loadVinaPhotoLab().then((m) => ({ default: m.VinaOfficePhotoLabModal })));
const VinaBoardModal = lazy(() => loadVinaBoard().then((m) => ({ default: m.VinaBoardModal })));
const VinaCrmMiniModal = lazy(() => loadVinaCrmMini().then((m) => ({ default: m.VinaCrmMiniModal })));
const VinaPayrollStudioModal = lazy(() => loadVinaPayrollStudio().then((m) => ({ default: m.VinaPayrollStudioModal })));
const VinaCashflowModal = lazy(() => loadVinaCashflow().then((m) => ({ default: m.VinaCashflowModal })));
const NexoErpSyncModal = lazy(() => import('./components/NexoErpSyncModal').then((m) => ({ default: m.NexoErpSyncModal })));

const prefetchedToolsSet = new Set<string>();
function prefetchToolChunk(toolId: UnifiedOfficeToolId) {
  if (prefetchedToolsSet.has(toolId)) return;
  prefetchedToolsSet.add(toolId);
  const loaders: Partial<Record<UnifiedOfficeToolId, () => Promise<unknown>>> = {
    command_palette: loadCommandVoice,
    voice_form: loadCommandVoice,
    auto_meeting: loadAutomationSuite,
    auto_invoices: loadAutomationSuite,
    auto_profile: loadAutomationSuite,
    mail_merge: loadOfficeProSuite,
    approval: loadOfficeProSuite,
    diff: loadOfficeProSuite,
    id_ocr: loadOfficeProSuite,
    email: loadOfficeProSuite,
    command_hub: loadOfficeProSuite,
    vat_ledger: loadEnterpriseSuite,
    legal_audit: loadEnterpriseSuite,
    doc_to_slide: loadSlideIndustrySuite,
    industry_bundles: loadSlideIndustrySuite,
    approval_share: loadApprovalShare,
    student_study: loadStudentStudy,
    bilingual_contract: loadBilingualBinder,
    pdf_binder: loadBilingualBinder,
    vn_calculators: loadVnCalculators,
    dispatch_ledger: loadDispatchCleaner,
    text_cleaner: loadDispatchCleaner,
    vendor_quote: loadVendorPdfToolkit,
    pdf_toolkit: loadVendorPdfToolkit,
    payment_voucher: loadVoucherLabels,
    office_labels: loadVoucherLabels,
    mini_form: loadSurveyChatAction,
    chat_to_action: loadSurveyChatAction,
    sales_quote: loadSalesQuoteTrip,
    business_trip: loadSalesQuoteTrip,
    handover_protocol: loadHandoverOrgRaci,
    org_raci: loadHandoverOrgRaci,
    data_cleaner: loadDataCleanerFct,
    fct_calc: loadDataCleanerFct,
    weekly_report: loadWeeklyReport,
    vn_encoding: loadMsOfficeProSuite,
    clause_library: loadMsOfficeProSuite,
    gantt_pro: loadMsOfficeProSuite,
    debt_reminder: loadMsOfficeProSuite,
    money_loan_pro: loadMsOfficeProSuite,
    wps_pdf_studio: loadWpsPdfStudio,
    backup_vault: loadBackupVault,
    fillable_form: loadFillableForm,
    master_doc: loadMasterDoc,
    live_vars_ssot: loadLiveVars,
    vina_invoice: loadInvoiceStamp,
    batch_stamp_seal: loadInvoiceStamp,
    client_esign_portal: loadContractPortal,
    contract_crosscheck: loadContractPortal,
    batch_file_lab: loadBatchFileWiki,
    mini_wiki_publish: loadBatchFileWiki,
    vina_redact: loadAdvancedOps,
    bank_reconcile: loadAdvancedOps,
    excel_splitter: loadAdvancedOps,
    brand_card: loadProductivityStudio,
    capture_studio: loadProductivityStudio,
    shift_ot: loadProductivityStudio,
    vina_automate: loadVinaAutomate,
    vina_ocr_table: loadVinaOcrTable,
    vina_task_hub: loadVinaTaskHub,
    vina_brand_kit: loadVinaBrandKit,
    vina_batch_sign_zip: loadVinaBatchSignZip,
    vina_vault_search: loadVinaVaultSearch,
    vina_meet_notes: loadVinaMeetNotes,
    vina_expiry_alerts: loadVinaExpiryAlerts,
    vina_fin_slide: loadVinaFinSlide,
    vina_photo_lab: loadVinaPhotoLab,
    vina_board: loadVinaBoard,
    vina_crm_mini: loadVinaCrmMini,
    vina_payroll_studio: loadVinaPayrollStudio,
    vina_cashflow_sme: loadVinaCashflow,
  };
  const fn = loaders[toolId];
  if (fn) {
    void fn().catch(() => {
      prefetchedToolsSet.delete(toolId);
    });
  }
}

const SWR_CMS_KEY = 'vinaoffice_swr_cms_v1';
const SWR_PROFILE_PREFIX = 'vinaoffice_swr_profile_v1_';
const SWR_RBAC_PREFIX = 'vinaoffice_swr_rbac_v1_';
const SWR_DOCS_PREFIX = 'vinaoffice_swr_docs_v1_';

function saveSwrCompactDocs(uid: string, docs: OfficeDocument[]) {
  try {
    // Cache up to 18 most recent docs if compact (< 420KB) for instant warm reload
    const subset = docs.slice(0, 18);
    const serialized = JSON.stringify(subset);
    if (serialized.length <= 420_000) {
      localStorage.setItem(`${SWR_DOCS_PREFIX}${uid}`, serialized);
    } else {
      const tiny = docs.slice(0, 6);
      const tinyStr = JSON.stringify(tiny);
      if (tinyStr.length <= 420_000) {
        localStorage.setItem(`${SWR_DOCS_PREFIX}${uid}`, tinyStr);
      }
    }
  } catch {
    // ignore storage quota errors
  }
}

type MainSection =
  | 'landing'
  | 'hub'
  | 'templates'
  | 'word'
  | 'excel'
  | 'ppt'
  | 'vinapdf'
  | 'vinadrive'
  | 'vinabook'
  | 'vinaflow'
  | 'vinahub'
  | 'vinadata'
  | 'vinanext'
  | 'vinaultra'
  | 'vinapro'
  | 'converters'
  | 'security'
  | 'plans'
  | 'account'
  | 'feedback'
  | 'admin';

interface SavedCustomTemplate {
  id: string;
  docType: DocType;
  title: string;
  subtitle: string;
  createdAt: number;
  payload: WordPayload | ExcelPayload | PptPayload;
}

const LOCAL_DOCS_KEY = 'vinaoffice_local_docs_v1';
const LOCAL_CUSTOM_TEMPLATES_KEY = 'vinaoffice_custom_templates_v1';
const LOCAL_COMMENTS_KEY = 'vinaoffice_local_comments_v1';
const LOCAL_VERSIONS_KEY = 'vinaoffice_local_versions_v1';
const LOCAL_AUDIT_KEY = 'vinaoffice_local_audit_v1';
const LOCAL_TICKETS_KEY = 'vinaoffice_local_tickets_v1';
const OFFLINE_QUEUE_KEY = 'vinaoffice_offline_queue_v1';

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

interface VinaOfficeAppProps {
  erpContext?: NexoErpContextBridge;
}

function VinaOfficeApp({ erpContext }: VinaOfficeAppProps = {}) {
  const embeddedInErp = Boolean(erpContext);
  const [showErpSyncModal, setShowErpSyncModal] = useState(false);
  const pendingErpSyncDocRef = useRef<OfficeDocument | null>(null);
  const isOnline = useOnlineStatus();
  const [lang, setLang] = useState<AppLanguage>(() => {
    const saved = localStorage.getItem('vinaoffice_lang');
    return saved === 'en' ? 'en' : 'vi';
  });
  const [darkMode, setDarkMode] = useState<boolean>(() => localStorage.getItem('vinaoffice_theme') === 'dark');

  useEffect(() => {
    document.documentElement.lang = lang;
    window.dispatchEvent(new CustomEvent('vinaoffice:lang', { detail: lang }));
    if (lang !== 'en') return;
    return startAutoEnUiTranslator();
  }, [lang]);

  // Auth & RBAC State
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserAccountProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [adminPermissions, setAdminPermissions] = useState<AdminPermission[]>([]);
  const [templateTypeFilter, setTemplateTypeFilter] = useState<'all' | 'mine' | DocType>('all');
  const [templateCategoryFilter, setTemplateCategoryFilter] = useState<'all' | WorkspaceTemplateItem['category']>('all');
  const [templateSearch, setTemplateSearch] = useState('');
  const [previewTemplate, setPreviewTemplate] = useState<WorkspaceTemplateItem | null>(null);
  const [customTemplates, setCustomTemplates] = useState<SavedCustomTemplate[]>(() =>
    loadJson<SavedCustomTemplate[]>(LOCAL_CUSTOM_TEMPLATES_KEY, [])
  );
  const [templateSavedToast, setTemplateSavedToast] = useState(false);
  const [docTypeFilter, setDocTypeFilter] = useState<'all' | DocType>('all');
  const [docFolderFilter, setDocFolderFilter] = useState<string>('all');
  const [docSortBy, setDocSortBy] = useState<'updated' | 'title'>('updated');
  const [docViewMode, setDocViewMode] = useState<'list' | 'grid'>('list');
  const [cmsConfig, setCmsConfig] = useState<CmsConfigData>(() => {
    const cached = loadJson<Partial<CmsConfigData> | null>(SWR_CMS_KEY, null);
    return cached ? { ...DEFAULT_CMS_CONFIG, ...cached } : DEFAULT_CMS_CONFIG;
  });
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authDomainBlocked, setAuthDomainBlocked] = useState(false);
  const [copiedDomain, setCopiedDomain] = useState(false);

  // Navigation & UI State (Activated members bypass Sales Landing Page and enter Workspace directly)
  const [trialEmail, setTrialEmail] = useState<string>(() => {
    try {
      return localStorage.getItem('vinaoffice_trial_email') || '';
    } catch {
      return '';
    }
  });
  const userManuallyOpenedLandingRef = useRef<boolean>(false);
  const [section, setSection] = useState<MainSection>(() => {
    if (embeddedInErp) return 'hub';
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('view') === 'sales' || params.get('sales') === '1') {
        userManuallyOpenedLandingRef.current = true;
        return 'landing';
      }
      if (params.get('vinanext') || params.get('vinaform')) {
        return 'vinanext';
      }
      if (params.get('view') === 'app' || params.get('doc')) {
        return 'hub';
      }
      const isMemberActivated =
        localStorage.getItem('vinaoffice_member_activated') === '1' ||
        Boolean((localStorage.getItem('vinaoffice_trial_email') || '').trim());
      const isStandalonePwa =
        typeof window !== 'undefined' &&
        (window.matchMedia('(display-mode: standalone)').matches ||
          (window.navigator as Navigator & { standalone?: boolean }).standalone === true);
      if (isMemberActivated || isStandalonePwa) {
        return 'hub';
      }
    } catch {
      // ignore URL/storage parsing errors
    }
    return 'landing';
  });
  const [vinaNextTab, setVinaNextTab] = useState<VinaNextTabId>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('vinanext');
      if (
        tabParam === 'vinaform' ||
        tabParam === 'bulksign' ||
        tabParam === 'knowledge' ||
        tabParam === 'automate' ||
        tabParam === 'phonescan' ||
        tabParam === 'brandaudit'
      ) {
        return tabParam;
      }
    } catch {
      // ignore
    }
    return 'vinaform';
  });
  const [vinaUltraTab, setVinaUltraTab] = useState<VinaUltraTabId>('smartcanvas');
  const [vinaProTab, setVinaProTab] = useState<VinaBreakthroughTabId>('live_collab');
  const [converterTab, setConverterTab] = useState<ConverterHubTab>('vcb_fx');
  const [vinaPdfTab, setVinaPdfTab] = useState<VinaPdfTabId>('studio');
  const [vinaBookTab, setVinaBookTab] = useState<'feed' | 'chat' | 'locket' | 'setlog' | 'templates' | 'backup'>('feed');
  const [vinaBookPostId, setVinaBookPostId] = useState<string>('');
  const [outgoingCall, setOutgoingCall] = useState<OutgoingCallRequest | null>(null);
  const [slidePollRoom, setSlidePollRoom] = useState<string>(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      if (p.get('section') === 'slide_poll' && p.get('room')) {
        return (p.get('room') || '').trim();
      }
    } catch {
      // ignore
    }
    return '';
  });
  const [slideRemoteCode, setSlideRemoteCode] = useState<string>(() => {
    try {
      return (new URLSearchParams(window.location.search).get('slideRemote') || '').trim().toUpperCase();
    } catch {
      return '';
    }
  });
  const [hubShowcaseTab, setHubShowcaseTab] = useState<'docs' | 'cloud' | 'utilities' | 'templates' | 'deadlines'>('docs');
  const [hubUtilityCategory, setHubUtilityCategory] = useState<UtilityCategoryKey>('featured');
  const [sidebarUtilitiesOpen, setSidebarUtilitiesOpen] = useState(false);
  const [showFeatureGuideModal, setShowFeatureGuideModal] = useState(false);

  // Role-based Quick Start, Pinned Top-5 Tools, 3-Step Quick Tour & 30-Day Local Trial Expiry
  const [rolePreset, setRolePreset] = useState<UserRolePreset>(() => getSavedRolePreset());
  const [pinnedToolIds, setPinnedToolIds] = useState<string[]>(() => getPinnedUtilityIds());
  const [mobileQuickModeOpen, setMobileQuickModeOpen] = useState<boolean>(false);
  const [mobilePinnedOpen, setMobilePinnedOpen] = useState<boolean>(false);
  const [showQuickTour, setShowQuickTour] = useState<boolean>(false);
  const [showRenewalModal, setShowRenewalModal] = useState<boolean>(false);
  const [reminderDismissed, setReminderDismissed] = useState<boolean>(false);
  const [shareToast, setShareToast] = useState<string>('');

  const licenseState = useMemo(
    () => getEffectiveLicenseStatus(userProfile, Boolean(user), isAdmin),
    [userProfile, user, isAdmin]
  );

  const handleShareDeepLink = useCallback(
    async (
      params: { section: string; tab?: string; tool?: string; doc?: string; post?: string },
      label?: string
    ) => {
      await copyToolShareUrl(params);
      const msg = label
        ? `Đã sao chép đường dẫn chia sẻ: ${label}`
        : 'Đã sao chép đường dẫn chia sẻ công cụ!';
      setShareToast(msg);
      window.setTimeout(() => setShareToast((cur) => (cur === msg ? '' : cur)), 3200);
    },
    []
  );

  const handleSelectRolePreset = (next: UserRolePreset) => {
    setRolePreset(next);
    setSavedRolePreset(next);
  };

  const handleTogglePinUtility = (toolId: UnifiedOfficeToolId) => {
    const res = togglePinnedUtilityId(toolId);
    setPinnedToolIds(res.list);
    const msg = res.limitReached
      ? 'Đã đạt tối đa 5 tiện ích ghim. Hãy bỏ ghim bớt 1 mục trước!'
      : res.pinned
      ? 'Đã ghim tiện ích lên thanh Top 5 trên Hub!'
      : 'Đã bỏ ghim tiện ích khỏi thanh Top 5.';
    setShareToast(msg);
    window.setTimeout(() => setShareToast((cur) => (cur === msg ? '' : cur)), 2400);
  };

  // Initialize 30-day local trial timestamp & parse deep-link URL on first mount
  const deepLinkAppliedRef = useRef(false);
  useEffect(() => {
    if (embeddedInErp) return;
    getOrInitLocalTrial();
    if (deepLinkAppliedRef.current) return;
    deepLinkAppliedRef.current = true;
    const dl = parseDeepLinkFromLocation();
    if (!dl) return;
    const validSections: MainSection[] = [
      'landing', 'hub', 'templates', 'word', 'excel', 'ppt', 'vinapdf', 'vinadrive',
      'vinabook', 'vinaflow', 'vinahub', 'vinadata', 'vinanext', 'vinaultra', 'vinapro',
      'converters', 'security', 'plans', 'account', 'feedback', 'admin',
    ];
    if (dl.section === 'utilities') {
      setSection('hub');
      setHubShowcaseTab('utilities');
      if (dl.tool) {
        window.setTimeout(() => {
          handleLaunchUnifiedTool(dl.tool as UnifiedOfficeToolId);
        }, 120);
      }
      return;
    }
    if (dl.section && validSections.includes(dl.section as MainSection)) {
      const target = dl.section as MainSection;
      if (target === 'landing') userManuallyOpenedLandingRef.current = true;
      setSection(target);
      if (target === 'converters' && dl.tab) setConverterTab(dl.tab as ConverterHubTab);
      if (target === 'vinapdf' && dl.tab) setVinaPdfTab(dl.tab as VinaPdfTabId);
      if (target === 'vinanext' && dl.tab) setVinaNextTab(dl.tab as VinaNextTabId);
      if (target === 'vinaultra' && dl.tab) setVinaUltraTab(dl.tab as VinaUltraTabId);
      if (target === 'vinapro' && dl.tab) setVinaProTab(dl.tab as VinaBreakthroughTabId);
      if (target === 'vinabook') {
        if (
          dl.tab === 'chat' ||
          dl.tab === 'backup' ||
          dl.tab === 'feed' ||
          dl.tab === 'locket' ||
          dl.tab === 'setlog' ||
          dl.tab === 'templates'
        ) {
          setVinaBookTab(dl.tab);
        }
        if (dl.post) setVinaBookPostId(dl.post);
      }
    }
  }, []);

  // 30s Quick Tour disabled per user request (modal remains intact and can be re-enabled anytime)

  // Keep browser URL synced with current section for effortless sharing
  useEffect(() => {
    if (embeddedInErp || section === 'landing') return;
    const extraTab =
      section === 'converters'
        ? converterTab
        : section === 'vinapdf'
        ? vinaPdfTab
        : section === 'vinanext'
        ? vinaNextTab
        : section === 'vinaultra'
        ? vinaUltraTab
        : section === 'vinapro'
        ? vinaProTab
        : section === 'vinabook'
        ? vinaBookTab
        : undefined;
    syncBrowserUrl({ section, tab: extraTab });
  }, [section, converterTab, vinaPdfTab, vinaNextTab, vinaUltraTab, vinaProTab, vinaBookTab]);
  const [collapsedNavGroups, setCollapsedNavGroups] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem('vinaoffice_nav_groups_v1');
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : { system: true };
    } catch {
      return { system: true };
    }
  });
  const [pinnedNavIds, setPinnedNavIds] = useState<MainSection[]>(() => {
    try {
      const raw = localStorage.getItem('vinaoffice_pinned_nav_v1');
      return raw ? (JSON.parse(raw) as MainSection[]) : ['vinaultra', 'vinaflow'];
    } catch {
      return ['vinaultra', 'vinaflow'];
    }
  });
  const toggleNavGroup = (groupKey: string) => {
    setCollapsedNavGroups((prev) => {
      const next = { ...prev, [groupKey]: !prev[groupKey] };
      try {
        localStorage.setItem('vinaoffice_nav_groups_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };
  const togglePinNav = (navId: MainSection) => {
    setPinnedNavIds((prev) => {
      const exists = prev.includes(navId);
      const next = exists ? prev.filter((x) => x !== navId) : [...prev, navId].slice(0, 5);
      try {
        localStorage.setItem('vinaoffice_pinned_nav_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };
  const openVinaUltra = useCallback((tab: VinaUltraTabId = 'smartcanvas') => {
    setActiveDocId(null);
    setVinaUltraTab(tab);
    setSection('vinaultra');
    setMobileMenuOpen(false);
    setSidebarHoverOpen(false);
  }, []);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileCreateSheetOpen, setMobileCreateSheetOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('vinaoffice_sidebar_collapsed_v2') === '1';
    } catch {
      return false;
    }
  });
  const [sidebarHoverOpen, setSidebarHoverOpen] = useState(false);
  const [showReleaseNotesModal, setShowReleaseNotesModal] = useState(false);
  const sidebarHoverTimerRef = useRef<number | null>(null);

  const toggleSidebarCollapsed = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('vinaoffice_sidebar_collapsed_v2', next ? '1' : '0');
      } catch {
        // ignore storage error
      }
      return next;
    });
  }, []);

  useEffect(() => {
    return () => {
      if (sidebarHoverTimerRef.current) {
        window.clearTimeout(sidebarHoverTimerRef.current);
      }
    };
  }, []);

  const pendingSignBadgeCount = useMemo(() => {
    let count = 0;
    try {
      const rawBulk = localStorage.getItem('vinaoffice_bulksign_campaigns_v1');
      if (rawBulk) {
        const parsed = JSON.parse(rawBulk) as { recipients?: { status?: string }[] }[];
        if (Array.isArray(parsed)) {
          for (const c of parsed) {
            count += (c.recipients || []).filter((r) => r.status !== 'signed').length;
          }
        }
      } else {
        count = 3;
      }
    } catch {
      count = 3;
    }
    return count;
  }, [section, mobileCreateSheetOpen]);
  const [searchQuery, setSearchQuery] = useState('');
  const [hubFilter, setHubFilter] = useState<'all' | 'starred' | 'shared'>('all');
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [collabTab, setCollabTab] = useState<'comments' | 'history' | 'chat' | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [hubAutomationModal, setHubAutomationModal] = useState<'meeting' | 'invoices' | 'profile' | null>(null);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [proOfficeModal, setProOfficeModal] = useState<
    | 'mail_merge'
    | 'approval'
    | 'diff'
    | 'id_ocr'
    | 'email'
    | 'command_hub'
    | 'vat_ledger'
    | 'legal_audit'
    | 'doc_to_slide'
    | 'industry_bundles'
    | 'approval_share'
    | 'student_study'
    | 'voice_form'
    | 'bilingual_contract'
    | 'pdf_binder'
    | 'vn_calculators'
    | 'dispatch_ledger'
    | 'text_cleaner'
    | 'vendor_quote'
    | 'pdf_toolkit'
    | 'payment_voucher'
    | 'office_labels'
    | 'mini_form'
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
  const [showReminderNotesModal, setShowReminderNotesModal] = useState(false);
  const [showWpsPdfStudio, setShowWpsPdfStudio] = useState(false);
  const [showBackupVault, setShowBackupVault] = useState(false);
  const [showFillableFormModal, setShowFillableFormModal] = useState(false);
  const [showMasterDocModal, setShowMasterDocModal] = useState(false);
  const [showLiveVarsModal, setShowLiveVarsModal] = useState(false);
  const [showInvoiceStudioModal, setShowInvoiceStudioModal] = useState(false);
  const [showBatchStampModal, setShowBatchStampModal] = useState(false);
  const [showClientESignModal, setShowClientESignModal] = useState(false);
  const [showContractCrossCheckModal, setShowContractCrossCheckModal] = useState(false);
  const [showBatchFileLabModal, setShowBatchFileLabModal] = useState(false);
  const [showMiniWikiModal, setShowMiniWikiModal] = useState(false);
  const [showVinaRedactModal, setShowVinaRedactModal] = useState(false);
  const [showBankReconcileModal, setShowBankReconcileModal] = useState(false);
  const [showExcelSplitterModal, setShowExcelSplitterModal] = useState(false);
  const [showBrandCardModal, setShowBrandCardModal] = useState(false);
  const [showCaptureStudioModal, setShowCaptureStudioModal] = useState(false);
  const [showShiftOtModal, setShowShiftOtModal] = useState(false);
  const [showVinaAutomateModal, setShowVinaAutomateModal] = useState(false);
  const [showVinaOcrTableModal, setShowVinaOcrTableModal] = useState(false);
  const [showVinaTaskHubModal, setShowVinaTaskHubModal] = useState(false);
  const [showVinaBrandKitModal, setShowVinaBrandKitModal] = useState(false);
  const [showVinaBatchSignZipModal, setShowVinaBatchSignZipModal] = useState(false);
  const [showVinaVaultSearchModal, setShowVinaVaultSearchModal] = useState(false);
  const [showVinaMeetNotesModal, setShowVinaMeetNotesModal] = useState(false);
  const [showVinaExpiryAlertsModal, setShowVinaExpiryAlertsModal] = useState(false);
  const [showVinaFinSlideModal, setShowVinaFinSlideModal] = useState(false);
  const [showVinaPhotoLabModal, setShowVinaPhotoLabModal] = useState(false);
  const [showVinaBoardModal, setShowVinaBoardModal] = useState(false);
  const [showVinaCrmMiniModal, setShowVinaCrmMiniModal] = useState(false);
  const [showVinaPayrollStudioModal, setShowVinaPayrollStudioModal] = useState(false);
  const [showVinaCashflowModal, setShowVinaCashflowModal] = useState(false);
  const lastSyncedFingerprintRef = useRef<Map<string, string>>(new Map());
  const [openTabIds, setOpenTabIds] = useState<string[]>(() =>
    loadJson<string[]>('vinaoffice_open_tabs_v1', [])
  );
  const [pinnedTabIds, setPinnedTabIds] = useState<string[]>(() =>
    loadJson<string[]>('vinaoffice_pinned_tabs_v1', [])
  );
  const [splitDocId, setSplitDocId] = useState<string | null>(null);
  const eyeCare = useEyeCareMode();
  const [localImportBusy, setLocalImportBusy] = useState(false);
  const [localImportNotice, setLocalImportNotice] = useState<string | null>(null);
  const localFileInputRef = useRef<HTMLInputElement | null>(null);
  const { dueReminder, dismissDue, snoozeDue } = useDueRemindersWatcher();
  const [offlineQueue, setOfflineQueue] = useState<OfflineSyncQueueEntry[]>(() =>
    loadJson<OfflineSyncQueueEntry[]>(OFFLINE_QUEUE_KEY, [])
  );
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'error'>('saved');
  const [syncError, setSyncError] = useState('');

  // Data State
  const [localDocs, setLocalDocs] = useState<OfficeDocument[]>(() =>
    loadJson<OfficeDocument[]>(LOCAL_DOCS_KEY, getStarterDocuments('local_guest', 'Khách dùng thử'))
  );
  const [cloudDocs, setCloudDocs] = useState<OfficeDocument[]>([]);
  const [sharedLinkDoc, setSharedLinkDoc] = useState<OfficeDocument | null>(null);

  const [comments, setComments] = useState<DocumentComment[]>([]);
  const [versions, setVersions] = useState<DocumentVersion[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>(() =>
    loadJson<AuditEvent[]>(LOCAL_AUDIT_KEY, [])
  );
  const [tickets, setTickets] = useState<SupportTicketItem[]>(() =>
    loadJson<SupportTicketItem[]>(LOCAL_TICKETS_KEY, [])
  );
  const [localCommentsMap, setLocalCommentsMap] = useState<Record<string, DocumentComment[]>>(() =>
    loadJson(LOCAL_COMMENTS_KEY, {})
  );
  const [localVersionsMap, setLocalVersionsMap] = useState<Record<string, DocumentVersion[]>>(() =>
    loadJson(LOCAL_VERSIONS_KEY, {})
  );

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingCloudDocRef = useRef<OfficeDocument | null>(null);
  const pendingCreatePromisesRef = useRef<Map<string, Promise<boolean>>>(new Map());
  const [pendingCreateIds, setPendingCreateIds] = useState<Record<string, boolean>>({});
  const isRemotePatchRef = useRef(false);

  // Sync theme & language
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('vinaoffice_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    localStorage.setItem('vinaoffice_lang', lang);
    document.documentElement.lang = lang;
  }, [lang]);

  // Persist local collections
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_DOCS_KEY, JSON.stringify(localDocs));
    } catch {
      // Ignore storage quota errors
    }
  }, [localDocs]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_COMMENTS_KEY, JSON.stringify(localCommentsMap));
    } catch {
      // ignore
    }
  }, [localCommentsMap]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_VERSIONS_KEY, JSON.stringify(localVersionsMap));
    } catch {
      // ignore
    }
  }, [localVersionsMap]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_AUDIT_KEY, JSON.stringify(auditEvents.slice(0, 50)));
    } catch {
      // ignore
    }
  }, [auditEvents]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_TICKETS_KEY, JSON.stringify(tickets));
    } catch {
      // ignore
    }
  }, [tickets]);

  // Load Public CMS Pricing & Announcement Config (Stale-While-Revalidate)
  useEffect(() => {
    loadCmsConfig()
      .then((fresh) => {
        setCmsConfig(fresh);
        try {
          localStorage.setItem(SWR_CMS_KEY, JSON.stringify(fresh));
        } catch {
          // ignore
        }
      })
      .catch(() => {});
  }, []);

  // Gentle idle prefetch of the primary editor on fast connections (avoids downloading 4 giant chunks on open)
  useEffect(() => {
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (conn?.saveData || conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g') {
      return;
    }
    const warmPrimaryChunk = () => {
      void loadWordEditor().catch(() => {});
    };
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const t = window.setTimeout(() => {
      if (typeof win.requestIdleCallback === 'function') {
        win.requestIdleCallback(warmPrimaryChunk, { timeout: 5000 });
      } else {
        warmPrimaryChunk();
      }
    }, 5000);
    return () => window.clearTimeout(t);
  }, []);

  // Capture ?ref=CODE affiliate invite link on arrival
  useEffect(() => {
    try {
      const refParam = new URLSearchParams(window.location.search).get('ref');
      if (refParam && refParam.trim().length >= 3) {
        localStorage.setItem('vinaoffice_ref_code', refParam.trim().toUpperCase().slice(0, 32));
      }
    } catch {
      // ignore
    }
  }, []);

  // Auth Readiness Gate + Granular RBAC Role Check + Instant SWR Hydration
  useEffect(() => {
    if (embeddedInErp) {
      setUser(null);
      setAuthReady(true);
      setSyncError('');
      const erpEmail = (erpContext?.userEmail || '').trim().toLowerCase();
      const isVinaAdmin =
        Boolean(erpContext?.isManager) ||
        (Boolean(erpEmail) && isSuperAdminEmail(erpEmail));
      setIsAdmin(isVinaAdmin);
      setIsSuperAdmin(isVinaAdmin);
      // Hydrate VinaOffice documents synced with NEXO ERP server
      memberAuthFetch('/api/vinaoffice/erp-sync/state')
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { documents?: OfficeDocument[] } | null) => {
          if (data && Array.isArray(data.documents) && data.documents.length > 0) {
            setLocalDocs((prev) => {
              const map = new Map<string, OfficeDocument>();
              for (const d of data.documents!) {
                if (d && typeof d.id === 'string') map.set(d.id, d);
              }
              for (const d of prev) {
                if (!map.has(d.id) || (d.updatedAt || 0) > (map.get(d.id)?.updatedAt || 0)) {
                  map.set(d.id, d);
                }
              }
              return Array.from(map.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
            });
          }
        })
        .catch(() => {});
      return;
    }
    // Capture completed redirect sign-in (skip when system-browser desktop handoff screen owns the redirect result)
    if (!readDesktopAuthParams()) {
      getRedirectResult(auth)
        .then((res) => {
          if (res?.user) {
            try {
              localStorage.setItem('vinaoffice_member_activated', '1');
            } catch {
              // ignore
            }
            setAuthError('');
          }
        })
        .catch((err) => {
          const raw = err instanceof Error ? err.message : String(err);
          if (raw.toLowerCase().includes('unauthorized-domain')) {
            setAuthDomainBlocked(true);
          }
          setAuthError(formatFriendlyCloudError(err, lang));
        });
    }

    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setAuthReady(true);
      setSyncError('');
      if (u) {
        try {
          localStorage.setItem('vinaoffice_member_activated', '1');
        } catch {
          // ignore storage error
        }
        // Instant SWR hydration: paint cached profile, RBAC & recent docs in <5ms before Firestore replies
        const cachedProfile = loadJson<UserAccountProfile | null>(`${SWR_PROFILE_PREFIX}${u.uid}`, null);
        if (cachedProfile) setUserProfile(cachedProfile);
        const cachedRbac = loadJson<{ isAdmin: boolean; isSuperAdmin: boolean; permissions: AdminPermission[] } | null>(
          `${SWR_RBAC_PREFIX}${u.uid}`,
          null
        );
        if (cachedRbac) {
          setIsAdmin(Boolean(cachedRbac.isAdmin));
          setIsSuperAdmin(Boolean(cachedRbac.isSuperAdmin));
          setAdminPermissions(Array.isArray(cachedRbac.permissions) ? cachedRbac.permissions : []);
        }
        const cachedDocs = loadJson<OfficeDocument[]>(`${SWR_DOCS_PREFIX}${u.uid}`, []);
        if (cachedDocs.length > 0) {
          setCloudDocs((prev) => (prev.length === 0 ? cachedDocs : prev));
        }

        // Immediately enter workspace for already-signed-in accounts without waiting for Firestore network calls
        if (!userManuallyOpenedLandingRef.current) {
          setSection((curr) => (curr === 'landing' ? 'hub' : curr));
        }
        let capturedRef = '';
        try {
          capturedRef = localStorage.getItem('vinaoffice_ref_code') || '';
        } catch {
          capturedRef = '';
        }
        // Critical startup reads only: profile + RBAC (support tickets deferred off critical path)
        const [profileRes, adminRes] = await Promise.allSettled([
          ensureUserProfile(u, lang, capturedRef),
          getCurrentAdminAccess(u),
        ]);
        const resolvedProfile = profileRes.status === 'fulfilled' ? profileRes.value : null;
        if (resolvedProfile) {
          setUserProfile(resolvedProfile);
          try {
            localStorage.setItem(`${SWR_PROFILE_PREFIX}${u.uid}`, JSON.stringify(resolvedProfile));
          } catch {
            // ignore
          }
        } else if (profileRes.status === 'rejected') {
          setSyncError(formatFriendlyCloudError(profileRes.reason, lang));
        }
        const isActiveMember = resolvedProfile ? resolvedProfile.accountStatus !== 'suspended' : true;
        try {
          if (isActiveMember) {
            localStorage.setItem('vinaoffice_member_activated', '1');
          } else {
            localStorage.removeItem('vinaoffice_member_activated');
          }
        } catch {
          // ignore storage error
        }
        if (isActiveMember && !userManuallyOpenedLandingRef.current) {
          setSection((curr) => (curr === 'landing' ? 'hub' : curr));
        }
        let nextIsAdmin = false;
        let nextIsSuper = false;
        let nextPerms: AdminPermission[] = [];
        if (adminRes.status === 'fulfilled') {
          nextIsAdmin = adminRes.value.isAdmin || resolvedProfile?.role === 'admin';
          nextIsSuper = adminRes.value.isSuperAdmin;
          nextPerms = adminRes.value.permissions;
        } else {
          nextIsAdmin = resolvedProfile?.role === 'admin';
        }
        setIsAdmin(nextIsAdmin);
        setIsSuperAdmin(nextIsSuper);
        setAdminPermissions(nextPerms);
        try {
          localStorage.setItem(
            `${SWR_RBAC_PREFIX}${u.uid}`,
            JSON.stringify({ isAdmin: nextIsAdmin, isSuperAdmin: nextIsSuper, permissions: nextPerms })
          );
        } catch {
          // ignore
        }

        // Load support tickets asynchronously in background after critical workspace data is hydrated
        void loadCloudSupportTickets(u)
          .then((list) => setTickets(list))
          .catch(() => {});
      } else {
        setUserProfile(null);
        setIsAdmin(false);
        setIsSuperAdmin(false);
        setAdminPermissions([]);
        try {
          if (!(localStorage.getItem('vinaoffice_trial_email') || '').trim()) {
            localStorage.removeItem('vinaoffice_member_activated');
          }
        } catch {
          // ignore
        }
        setSection((curr) => (curr === 'admin' ? 'hub' : curr));
      }
    });
    return unsub;
  }, []);

  // Live Firestore Documents Subscription (Gated on authReady + uid + SWR cache sync)
  useEffect(() => {
    if (embeddedInErp || !authReady || !user) {
      setCloudDocs([]);
      return;
    }
    const unsub = subscribeUserDocuments(
      user,
      (docs) => {
        setCloudDocs(docs);
        saveSwrCompactDocs(user.uid, docs);
        setSyncError('');
      },
      (err) => {
        setSyncError(formatFriendlyCloudError(err, lang));
      }
    );
    return unsub;
  }, [authReady, user?.uid]);

  // Check URL ?doc=<id> for direct shared link opening
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const linkedDocId = params.get('doc');
    if (!linkedDocId) return;
    if (authReady && user) {
      fetchSharedDocumentById(linkedDocId)
        .then((d) => {
          if (d) {
            setSharedLinkDoc(d);
            setActiveDocId(d.id);
          }
        })
        .catch(() => {});
    } else if (localDocs.some((d) => d.id === linkedDocId)) {
      setActiveDocId(linkedDocId);
    }
  }, [authReady, user?.uid]);

  // Unified Document List (Cloud when signed in, Local otherwise)
  const allDocs = useMemo(() => {
    const base = user ? [...cloudDocs] : [...localDocs];
    if (sharedLinkDoc && !base.some((d) => d.id === sharedLinkDoc.id)) {
      base.unshift(sharedLinkDoc);
    }
    return base;
  }, [user, cloudDocs, localDocs, sharedLinkDoc]);

  const activeDoc = useMemo(
    () => allDocs.find((d) => d.id === activeDocId) || null,
    [allDocs, activeDocId]
  );

  // Subscribe to comments & load versions for active document (wait until newly created doc exists on Firestore)
  const isPendingCloudCreate = Boolean(activeDoc && pendingCreateIds[activeDoc.id]);
  useEffect(() => {
    if (!activeDoc) {
      setComments([]);
      setVersions([]);
      return;
    }
    if (user && activeDoc.isCloudSynced) {
      if (isPendingCloudCreate) {
        setComments([]);
        setVersions([]);
        return;
      }
      const unsub = subscribeDocComments(activeDoc.id, setComments);
      loadCloudVersions(activeDoc.id).then(setVersions).catch(() => setVersions([]));
      return unsub;
    } else if (!user) {
      setComments(localCommentsMap[activeDoc.id] || []);
      setVersions(localVersionsMap[activeDoc.id] || []);
    } else {
      setComments([]);
      setVersions([]);
    }
  }, [activeDoc?.id, activeDoc?.isCloudSynced, isPendingCloudCreate, user?.uid, localCommentsMap, localVersionsMap]);

  const recordAudit = useCallback(
    (docTitle: string, action: string) => {
      const ev: AuditEvent = {
        id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        docTitle,
        action,
        actor: user?.displayName || user?.email || (lang === 'vi' ? 'Người dùng cục bộ' : 'Local User'),
        timestamp: Date.now(),
      };
      setAuditEvents((prev) => [ev, ...prev.slice(0, 49)]);
    },
    [user, lang]
  );

  // Real-time WebSocket Collaboration Room
  const handleRemotePatch = useCallback(
    (patch: unknown) => {
      if (!activeDocId || !patch || typeof patch !== 'object') return;
      isRemotePatchRef.current = true;
      const incoming = patch as Partial<OfficeDocument>;
      const applyUpdate = (list: OfficeDocument[]) =>
        list.map((d) =>
          d.id === activeDocId
            ? {
                ...d,
                ...(incoming.title !== undefined ? { title: incoming.title } : {}),
                ...(incoming.payload !== undefined ? { payload: incoming.payload } : {}),
                updatedAt: Date.now(),
              }
            : d
        );
      if (user) {
        setCloudDocs(applyUpdate);
      } else {
        setLocalDocs(applyUpdate);
      }
      setTimeout(() => {
        isRemotePatchRef.current = false;
      }, 60);
    },
    [activeDocId, user]
  );

  const collab = useCollabSocket({
    docId: activeDoc?.id || null,
    userId: user?.uid || (embeddedInErp && erpContext?.userId ? erpContext.userId : 'local_guest'),
    userName:
      user?.displayName ||
      user?.email ||
      (embeddedInErp && erpContext?.userName ? erpContext.userName : lang === 'vi' ? 'Bạn (Ngoại tuyến)' : 'You (Local)'),
    onRemoteSync: handleRemotePatch,
  });

  // Flush any pending debounced cloud save immediately
  const flushPendingCloudSave = useCallback(async () => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (embeddedInErp && !user) {
      const pendingErpDoc = pendingErpSyncDocRef.current;
      if (!pendingErpDoc) return;
      pendingErpSyncDocRef.current = null;
      try {
        await memberAuthFetch('/api/vinaoffice/erp-sync/documents', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ document: pendingErpDoc }),
        });
      } catch {
        // non-fatal background flush
      }
      return;
    }
    const pending = pendingCloudDocRef.current;
    if (!pending || !user) return;
    pendingCloudDocRef.current = null;
    setSaveState('saving');
    try {
      const createWait = pendingCreatePromisesRef.current.get(pending.id);
      if (createWait) await createWait;
      await updateCloudDocument(pending, user, pending.ownerId === user.uid);
      setSyncError('');
      setSaveState('saved');
    } catch (e) {
      console.error('Flush cloud save failed:', e);
      setSyncError(formatFriendlyCloudError(e, lang));
      setSaveState('error');
    }
  }, [user, lang, embeddedInErp]);

  // Update active document (Optimistic local + WebSocket delta + Debounced Firestore write with real error state)
  const mutateActiveDoc = useCallback(
    (updater: (doc: OfficeDocument) => OfficeDocument, immediateCloud = false) => {
      if (!activeDoc) return;
      const actorName =
        user?.displayName ||
        user?.email ||
        (embeddedInErp && erpContext?.userName ? erpContext.userName : 'Bạn');
      const updated: OfficeDocument = {
        ...updater(activeDoc),
        lastEditedBy: actorName,
        updatedAt: Date.now(),
      };

      if (user) {
        setCloudDocs((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
        if (sharedLinkDoc?.id === updated.id) setSharedLinkDoc(updated);
      } else {
        setLocalDocs((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
        if (embeddedInErp) {
          pendingErpSyncDocRef.current = updated;
          if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
          if (immediateCloud) {
            pendingErpSyncDocRef.current = null;
            void memberAuthFetch('/api/vinaoffice/erp-sync/documents', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ document: updated }),
            }).catch(() => {});
          } else {
            saveTimerRef.current = setTimeout(() => {
              const docToSync = pendingErpSyncDocRef.current || updated;
              pendingErpSyncDocRef.current = null;
              void memberAuthFetch('/api/vinaoffice/erp-sync/documents', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ document: docToSync }),
              }).catch(() => {});
            }, 900);
          }
        }
      }

      if (!isRemotePatchRef.current) {
        collab.broadcastPatch({ title: updated.title, payload: updated.payload });
      }

      if (user) {
        const nextFp = computeSyncFingerprintSync({ t: updated.title, f: updated.folder, p: updated.payload });
        if (!immediateCloud && lastSyncedFingerprintRef.current.get(updated.id) === nextFp) {
          setSaveState('saved');
          return;
        }
        if (!isOnline) {
          void cacheDocumentsToOfflineVault([updated]).catch(() => undefined);
          setOfflineQueue((prev) => {
            const next = [
              { docId: updated.id, docTitle: updated.title, queuedAt: Date.now() },
              ...prev.filter((q) => q.docId !== updated.id),
            ];
            try {
              localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(next));
            } catch {
              // ignore storage error
            }
            return next;
          });
          setSaveState('saved');
          return;
        }
        setSaveState('saving');
        pendingCloudDocRef.current = updated;
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        const persist = async () => {
          saveTimerRef.current = null;
          pendingCloudDocRef.current = null;
          try {
            const createWait = pendingCreatePromisesRef.current.get(updated.id);
            if (createWait) await createWait;
            await updateCloudDocument(updated, user, updated.ownerId === user.uid);
            lastSyncedFingerprintRef.current.set(updated.id, nextFp);
            setSyncError('');
            setSaveState('saved');
          } catch (e) {
            console.error('Cloud update failed:', e);
            void cacheDocumentsToOfflineVault([updated]).catch(() => undefined);
            setSyncError(formatFriendlyCloudError(e, lang));
            setSaveState('error');
            setOfflineQueue((prev) => {
              const next = [
                { docId: updated.id, docTitle: updated.title, queuedAt: Date.now() },
                ...prev.filter((q) => q.docId !== updated.id),
              ];
              try {
                localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(next));
              } catch {
                // ignore
              }
              return next;
            });
          }
        };
        if (immediateCloud) {
          persist();
        } else {
          saveTimerRef.current = setTimeout(persist, 1200);
        }
      }
    },
    [activeDoc, user, collab, sharedLinkDoc, lang, isOnline]
  );

  // Flush queued offline document changes automatically when online
  const handleFlushOfflineQueue = useCallback(async () => {
    if (!isOnline || offlineQueue.length === 0) return;
    if (!user) {
      setOfflineQueue([]);
      try {
        localStorage.removeItem(OFFLINE_QUEUE_KEY);
      } catch {
        // ignore
      }
      return;
    }
    const remaining: OfflineSyncQueueEntry[] = [];
    for (const entry of offlineQueue) {
      const target = cloudDocs.find((d) => d.id === entry.docId);
      if (!target) continue;
      try {
        await updateCloudDocument(target, user, target.ownerId === user.uid);
      } catch {
        remaining.push(entry);
      }
    }
    setOfflineQueue(remaining);
    try {
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(remaining));
    } catch {
      // ignore
    }
  }, [isOnline, offlineQueue, user, cloudDocs]);

  useEffect(() => {
    if (isOnline && offlineQueue.length > 0 && user) {
      handleFlushOfflineQueue();
    }
  }, [isOnline, user, offlineQueue.length, handleFlushOfflineQueue]);

  // Sync all linked VinaSheet charts embedded inside any VinaSlide presentation across workspace
  const handleSyncAllCrossLinks = useCallback((): number => {
    let syncedCount = 0;
    const syncList = (docs: OfficeDocument[]) =>
      docs.map((doc) => {
        if (doc.type !== 'ppt') return doc;
        const payload = doc.payload as PptPayload;
        let docChanged = false;
        const nextSlides = payload.slides.map((slide) => {
          let slideChanged = false;
          const nextElements = slide.elements.map((el) => {
            if (el.type !== 'chart' || !el.linkedChart) return el;
            const srcDoc = docs.find((d) => d.id === el.linkedChart?.sourceDocId && d.type === 'excel');
            if (!srcDoc) return el;
            const refreshed = extractLinkedChartFromDoc(
              srcDoc,
              el.linkedChart.sheetId,
              el.linkedChart.labelCol,
              el.linkedChart.valueCol,
              el.linkedChart.startRow,
              el.linkedChart.endRow,
              el.linkedChart.chartType
            );
            if (!refreshed) return el;
            syncedCount += 1;
            slideChanged = true;
            docChanged = true;
            return { ...el, linkedChart: refreshed };
          });
          return slideChanged ? { ...slide, elements: nextElements } : slide;
        });
        if (!docChanged) return doc;
        const nextDoc: OfficeDocument = {
          ...doc,
          payload: { ...payload, slides: nextSlides },
          updatedAt: Date.now(),
        };
        if (user && isOnline) {
          updateCloudDocument(nextDoc, user, nextDoc.ownerId === user.uid).catch(() => undefined);
        }
        return nextDoc;
      });

    if (user) {
      setCloudDocs((prev) => syncList(prev));
    } else {
      setLocalDocs((prev) => syncList(prev));
    }
    return syncedCount;
  }, [user, isOnline]);

  const triggerOpenLocalFile = useCallback(() => {
    localFileInputRef.current?.click();
  }, []);

  const handleOpenLocalFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLocalImportBusy(true);
    setLocalImportNotice(null);
    try {
      const { importLocalFileToDocument } = await import('./utils/officeIO');
      const imported = await importLocalFileToDocument(file);
      if (imported.type === 'word' && imported.wordPayload) {
        await handleCreateCustomDoc('word', imported.title, imported.wordPayload, 'Mở từ Máy tính');
      } else if (imported.type === 'excel' && imported.excelPayload) {
        await handleCreateCustomDoc('excel', imported.title, imported.excelPayload, 'Mở từ Máy tính');
      } else if (imported.type === 'ppt' && imported.pptPayload) {
        await handleCreateCustomDoc('ppt', imported.title, imported.pptPayload, 'Mở từ Máy tính');
      }
      setLocalImportNotice(
        lang === 'vi' ? `Đã mở "${file.name}" vào VinaOffice` : `Opened "${file.name}" in VinaOffice`
      );
      window.setTimeout(() => setLocalImportNotice(null), 4000);
    } catch (err) {
      console.error('Local file import error:', err);
      setSyncError(
        lang === 'vi'
          ? `Không thể đọc tệp "${file.name}". Hỗ trợ .docx, .doc, .xlsx, .xls, .csv, .pptx, .html, .md, .txt.`
          : `Could not open "${file.name}". Supported: .docx, .xlsx, .csv, .pptx, .html, .md, .txt.`
      );
    } finally {
      setLocalImportBusy(false);
    }
  };

  const persistNewDocument = async (newDoc: OfficeDocument, auditLabel: string) => {
    if (user) {
      setSaveState('saving');
      setPendingCreateIds((prev) => ({ ...prev, [newDoc.id]: true }));
      const optimisticDoc: OfficeDocument = { ...newDoc, isCloudSynced: false };
      setCloudDocs((prev) => [optimisticDoc, ...prev.filter((d) => d.id !== newDoc.id)]);
      setActiveDocId(newDoc.id);
      const createPromise = (async () => {
        try {
          await createCloudDocument(newDoc, user);
          setCloudDocs((prev) =>
            prev.map((d) => (d.id === newDoc.id ? { ...d, isCloudSynced: true } : d))
          );
          setPendingCreateIds((prev) => {
            const next = { ...prev };
            delete next[newDoc.id];
            return next;
          });
          setSyncError('');
          setSaveState('saved');
          return true;
        } catch (e) {
          console.error('Cloud create failed:', e);
          setSyncError(formatFriendlyCloudError(e, lang));
          setSaveState('error');
          return false;
        } finally {
          pendingCreatePromisesRef.current.delete(newDoc.id);
        }
      })();
      pendingCreatePromisesRef.current.set(newDoc.id, createPromise);
      await createPromise;
    } else {
      setLocalDocs((prev) => [newDoc, ...prev]);
      setActiveDocId(newDoc.id);
      if (embeddedInErp) {
        void memberAuthFetch('/api/vinaoffice/erp-sync/documents', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ document: newDoc }),
        }).catch(() => {});
      }
    }
    recordAudit(newDoc.title, auditLabel);
    setMobileMenuOpen(false);
  };

  const handleCreateDoc = async (type: DocType) => {
    const id = `doc_${type}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const defaultTitles: Record<DocType, string> = {
      word: lang === 'vi' ? 'Tài liệu Văn bản mới' : 'New Word Document',
      excel: lang === 'vi' ? 'Bảng tính Dữ liệu mới' : 'New Excel Workbook',
      ppt: lang === 'vi' ? 'Bài thuyết trình mới' : 'New Presentation Deck',
    };
    const payload =
      type === 'word'
        ? createBlankWordPayload()
        : type === 'excel'
        ? createBlankExcelPayload()
        : createBlankPptPayload();

    const newDoc: OfficeDocument = {
      id,
      ownerId: user?.uid || 'local_guest',
      ownerName: user?.displayName || user?.email || 'Bạn',
      title: defaultTitles[type],
      type,
      folder: lang === 'vi' ? 'Chung' : 'General',
      starred: false,
      confidential: false,
      shareMode: 'private',
      collaboratorEmails: [],
      payload,
      lastEditedBy: user?.displayName || user?.email || 'Bạn',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      isCloudSynced: Boolean(user),
    };

    await persistNewDocument(newDoc, lang === 'vi' ? 'Tạo tài liệu mới' : 'Created document');
  };

  const handleCreateExcelFromGpa = async (docTitle: string, excelPayload: ExcelPayload) => {
    const id = `doc_excel_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newDoc: OfficeDocument = {
      id,
      ownerId: user?.uid || 'local_guest',
      ownerName: user?.displayName || user?.email || 'Bạn',
      title: docTitle,
      type: 'excel',
      folder: lang === 'vi' ? 'Học tập · Sinh viên' : 'Academic',
      starred: false,
      confidential: false,
      shareMode: 'private',
      collaboratorEmails: [],
      payload: excelPayload,
      lastEditedBy: user?.displayName || user?.email || 'Bạn',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      isCloudSynced: Boolean(user),
    };
    await persistNewDocument(newDoc, lang === 'vi' ? 'Tạo bảng Excel tính điểm GPA' : 'Created GPA Excel Sheet');
  };

  const handleCreateFromTemplate = async (tpl: WorkspaceTemplateItem) => {
    const id = `doc_${tpl.docType}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newDoc: OfficeDocument = {
      id,
      ownerId: user?.uid || 'local_guest',
      ownerName: user?.displayName || user?.email || 'Bạn',
      title: tpl.title,
      type: tpl.docType,
      folder: tpl.categoryLabel,
      starred: false,
      confidential: false,
      shareMode: 'private',
      collaboratorEmails: [],
      payload: tpl.buildPayload(),
      lastEditedBy: user?.displayName || user?.email || 'Bạn',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      isCloudSynced: Boolean(user),
    };
    await persistNewDocument(newDoc, `${lang === 'vi' ? 'Tạo từ mẫu' : 'Created from template'}: ${tpl.title}`);
  };

  const handleSaveAsDoc = async (newTitle: string, folder: string) => {
    if (!activeDoc) return;
    const id = `doc_${activeDoc.type}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const copyDoc: OfficeDocument = {
      ...activeDoc,
      id,
      ownerId: user?.uid || 'local_guest',
      ownerName: user?.displayName || user?.email || 'Bạn',
      title: newTitle.trim() || `${activeDoc.title} (Copy)`,
      folder: folder.trim() || activeDoc.folder,
      payload: JSON.parse(JSON.stringify(activeDoc.payload)),
      lastEditedBy: user?.displayName || user?.email || 'Bạn',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      isCloudSynced: Boolean(user),
    };
    await persistNewDocument(copyDoc, lang === 'vi' ? 'Lưu thành bản sao mới (Save As)' : 'Saved As new document');
  };

  const handleCreateCustomDoc = async (
    type: DocType,
    docTitle: string,
    payload: WordPayload | ExcelPayload | PptPayload,
    folder?: string
  ) => {
    const id = `doc_${type}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newDoc: OfficeDocument = {
      id,
      ownerId: user?.uid || 'local_guest',
      ownerName: user?.displayName || user?.email || 'Bạn',
      title: docTitle.trim() || 'Tài liệu tự động',
      type,
      folder: folder || activeDoc?.folder || (lang === 'vi' ? 'Tự động hóa' : 'Automation'),
      starred: false,
      confidential: false,
      shareMode: 'private',
      collaboratorEmails: [],
      payload,
      lastEditedBy: user?.displayName || user?.email || 'Bạn',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      isCloudSynced: Boolean(user),
    };
    await persistNewDocument(newDoc, `${lang === 'vi' ? 'Tạo tài liệu tự động' : 'Auto-created document'}: ${docTitle}`);
    if (section === 'landing') {
      setSection('hub');
    }
  };

  const handleCreateExcelFromInvoices = async (rows: ExtractedInvoiceRow[]) => {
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
    const styles: ExcelPayload['sheets'][number]['styles'] = {};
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
    const sheetId = `sheet_inv_${Date.now()}`;
    const excelPayload: ExcelPayload = {
      activeSheetId: sheetId,
      sheets: [
        {
          id: sheetId,
          name: `Bảng kê HĐ (${rows.length})`,
          cells,
          styles,
          colWidths: { A: 105, B: 100, C: 220, D: 115, E: 125, F: 110, G: 135, H: 145 },
          freezeRow1: true,
          colCount: 10,
        },
      ],
      chartConfig: {
        type: 'bar',
        labelCol: 'C',
        valueCol: 'G',
        startRow: 2,
        endRow: rows.length + 1,
        title: 'Chi phí theo Hóa đơn (VNĐ)',
      },
    };
    await handleCreateCustomDoc('excel', `Bảng kê Hóa đơn OCR (${rows.length} chứng từ)`, excelPayload, 'Kế toán · Hóa đơn');
  };

  const handleCreatePptFromWord = async (deckTitle: string, pptPayload: PptPayload) => {
    await handleCreateCustomDoc('ppt', deckTitle.trim() || 'Bài thuyết trình từ Word', pptPayload);
  };

  const handleDeleteDoc = async (docItem: OfficeDocument) => {
    if (user && docItem.isCloudSynced) {
      try {
        await deleteCloudDocument(docItem.id);
        setSyncError('');
      } catch (e) {
        setSyncError(formatFriendlyCloudError(e, lang));
        return;
      }
    } else {
      setLocalDocs((prev) => prev.filter((d) => d.id !== docItem.id));
      if (embeddedInErp) {
        if (pendingErpSyncDocRef.current?.id === docItem.id) {
          pendingErpSyncDocRef.current = null;
        }
        void memberAuthFetch(`/api/vinaoffice/erp-sync/documents/${encodeURIComponent(docItem.id)}`, {
          method: 'DELETE',
        }).catch(() => {});
      }
    }
    if (activeDocId === docItem.id) setActiveDocId(null);
    recordAudit(docItem.title, lang === 'vi' ? 'Xóa tài liệu' : 'Deleted document');
  };

  const handleToggleStar = async (docItem: OfficeDocument) => {
    const updated = { ...docItem, starred: !docItem.starred, updatedAt: Date.now() };
    if (user && docItem.isCloudSynced) {
      try {
        await updateCloudDocument(updated, user, updated.ownerId === user.uid);
        setSyncError('');
      } catch (e) {
        setSyncError(formatFriendlyCloudError(e, lang));
      }
    } else {
      setLocalDocs((prev) => prev.map((d) => (d.id === docItem.id ? updated : d)));
      if (embeddedInErp) {
        void memberAuthFetch('/api/vinaoffice/erp-sync/documents', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ document: updated }),
        }).catch(() => {});
      }
    }
  };

  const handleToggleConfidential = async (docId: string) => {
    const docItem = allDocs.find((d) => d.id === docId);
    if (!docItem) return;
    const updated = { ...docItem, confidential: !docItem.confidential, updatedAt: Date.now() };
    if (user && docItem.isCloudSynced) {
      try {
        await updateCloudDocument(updated, user, updated.ownerId === user.uid);
        setSyncError('');
      } catch (e) {
        setSyncError(formatFriendlyCloudError(e, lang));
        return;
      }
    } else {
      setLocalDocs((prev) => prev.map((d) => (d.id === docId ? updated : d)));
      if (embeddedInErp) {
        void memberAuthFetch('/api/vinaoffice/erp-sync/documents', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ document: updated }),
        }).catch(() => {});
      }
    }
    recordAudit(
      docItem.title,
      updated.confidential
        ? lang === 'vi'
          ? 'Bật bảo mật mật'
          : 'Enabled confidential protection'
        : lang === 'vi'
        ? 'Tắt chế độ mật'
        : 'Disabled confidential mode'
    );
  };

  const handleSeedCloudStarters = async () => {
    if (!user) return;
    const starters = getStarterDocuments(user.uid, user.displayName || user.email || 'Người dùng');
    const stamp = Date.now().toString(36);
    try {
      for (const s of starters) {
        const uniqueDoc: OfficeDocument = {
          ...s,
          id: `${s.id}_${user.uid.slice(0, 6)}_${stamp}`,
          isCloudSynced: true,
        };
        await createCloudDocument(uniqueDoc, user);
      }
      setSyncError('');
      recordAudit('Bộ mẫu doanh nghiệp (3 tệp)', lang === 'vi' ? 'Đồng bộ lên đám mây' : 'Uploaded templates to cloud');
    } catch (e) {
      setSyncError(formatFriendlyCloudError(e, lang));
    }
  };

  const shouldFallbackToRedirectSignIn = (err: unknown): boolean => {
    const raw = err instanceof Error ? err.message : String(err);
    const code = typeof err === 'object' && err && 'code' in err ? String((err as { code?: unknown }).code || '') : '';
    const combined = `${code} ${raw}`.toLowerCase();
    const isPopupBlocked =
      combined.includes('popup-blocked') ||
      combined.includes('operation-not-supported-in-this-environment');
    if (!isPopupBlocked || typeof window === 'undefined') return false;
    try {
      // Only redirect in top-level windows (Desktop app / PWA / standalone tab); never inside iframes
      return window.self === window.top;
    } catch {
      return false;
    }
  };

  const desktopAuthParams = useMemo(() => readDesktopAuthParams(), []);

  const performSmartGoogleSignIn = async () => {
    const desktopBridge = (
      window as unknown as {
        vinaOfficeDesktop?: {
          isDesktop?: boolean;
          signInWithGoogleExternal?: () => Promise<{ idToken?: string; accessToken?: string }>;
        };
      }
    ).vinaOfficeDesktop;

    if (desktopBridge?.signInWithGoogleExternal) {
      const tokens = await desktopBridge.signInWithGoogleExternal();
      const credential = GoogleAuthProvider.credential(tokens.idToken || null, tokens.accessToken || null);
      return signInWithCredential(auth, credential);
    }
    return signInWithPopup(auth, googleProvider);
  };

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setAuthDomainBlocked(false);
    try {
      const cred = await performSmartGoogleSignIn();
      if (cred.user) {
        try {
          localStorage.setItem('vinaoffice_member_activated', '1');
        } catch {
          // ignore
        }
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      if (raw.includes('desktop-auth-replaced')) return;
      if (shouldFallbackToRedirectSignIn(err)) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          setAuthError(formatFriendlyCloudError(redirectErr, lang));
          return;
        }
      }
      if (raw.toLowerCase().includes('unauthorized-domain')) {
        setAuthDomainBlocked(true);
      }
      setAuthError(formatFriendlyCloudError(err, lang));
    }
  };

  const handleLandingGoogleSignIn = async (): Promise<{ ok: boolean; error?: string }> => {
    setAuthError('');
    setAuthDomainBlocked(false);
    try {
      const cred = await performSmartGoogleSignIn();
      if (cred.user) {
        try {
          localStorage.setItem('vinaoffice_member_activated', '1');
        } catch {
          // ignore
        }
        userManuallyOpenedLandingRef.current = false;
        setSection('hub');
        try {
          const url = new URL(window.location.href);
          if (url.searchParams.has('view') || url.searchParams.has('sales')) {
            url.searchParams.delete('view');
            url.searchParams.delete('sales');
            window.history.replaceState({}, '', url.toString());
          }
        } catch {
          // ignore
        }
        return { ok: true };
      }
      return { ok: false };
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      if (raw.includes('desktop-auth-replaced')) return { ok: false };
      if (shouldFallbackToRedirectSignIn(err)) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return { ok: true };
        } catch (redirectErr) {
          const friendlyRedirect = formatFriendlyCloudError(redirectErr, lang);
          setAuthError(friendlyRedirect);
          return { ok: false, error: friendlyRedirect };
        }
      }
      if (raw.toLowerCase().includes('unauthorized-domain')) {
        setAuthDomainBlocked(true);
      }
      const friendly = formatFriendlyCloudError(err, lang);
      setAuthError(friendly);
      return { ok: false, error: friendly };
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setTrialEmail('');
    try {
      localStorage.removeItem('vinaoffice_member_activated');
      localStorage.removeItem('vinaoffice_trial_email');
    } catch {
      // ignore
    }
    setActiveDocId(null);
    setSharedLinkDoc(null);
  };

  // Comments & Version Handlers
  const handleAddComment = async (text: string) => {
    if (!activeDoc) return;
    if (user) {
      const createWait = pendingCreatePromisesRef.current.get(activeDoc.id);
      if (createWait) {
        const ok = await createWait;
        if (!ok) return;
      }
      await addCloudComment(activeDoc.id, user, text);
    } else {
      const c: DocumentComment = {
        id: `cmt_${Date.now()}`,
        docId: activeDoc.id,
        authorId: 'local_guest',
        authorName: 'Bạn',
        text,
        resolved: false,
        createdAt: Date.now(),
      };
      setLocalCommentsMap((prev) => ({ ...prev, [activeDoc.id]: [c, ...(prev[activeDoc.id] || [])] }));
    }
  };

  const handleToggleComment = async (commentId: string) => {
    if (!activeDoc) return;
    const target = comments.find((c) => c.id === commentId);
    if (!target) return;
    if (user) {
      await toggleCloudComment(activeDoc.id, commentId, !target.resolved);
    } else {
      setLocalCommentsMap((prev) => ({
        ...prev,
        [activeDoc.id]: (prev[activeDoc.id] || []).map((c) =>
          c.id === commentId ? { ...c, resolved: !c.resolved } : c
        ),
      }));
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!activeDoc) return;
    if (user) {
      await deleteCloudComment(activeDoc.id, commentId);
    } else {
      setLocalCommentsMap((prev) => ({
        ...prev,
        [activeDoc.id]: (prev[activeDoc.id] || []).filter((c) => c.id !== commentId),
      }));
    }
  };

  const handleSaveVersion = async (label: string) => {
    if (!activeDoc) return;
    if (user) {
      const createWait = pendingCreatePromisesRef.current.get(activeDoc.id);
      if (createWait) {
        const ok = await createWait;
        if (!ok) return;
      }
      await saveCloudVersion(activeDoc.id, user, label, activeDoc.payload);
      const refreshed = await loadCloudVersions(activeDoc.id);
      setVersions(refreshed);
    } else {
      const v: DocumentVersion = {
        id: `ver_${Date.now()}`,
        docId: activeDoc.id,
        authorId: 'local_guest',
        authorName: 'Bạn',
        label,
        payload: JSON.parse(JSON.stringify(activeDoc.payload)),
        createdAt: Date.now(),
      };
      setLocalVersionsMap((prev) => ({ ...prev, [activeDoc.id]: [v, ...(prev[activeDoc.id] || [])] }));
    }
    recordAudit(activeDoc.title, `${lang === 'vi' ? 'Lưu phiên bản' : 'Saved version'}: ${label}`);
  };

  const handleRestoreVersion = (v: DocumentVersion) => {
    mutateActiveDoc((d) => ({ ...d, payload: v.payload }), true);
    if (activeDoc) {
      recordAudit(activeDoc.title, `${lang === 'vi' ? 'Khôi phục phiên bản' : 'Restored version'}: ${v.label}`);
    }
  };

  const handleSubmitTicket = async (
    subject: string,
    message: string,
    priority: 'normal' | 'high' | 'urgent'
  ) => {
    if (user) {
      const created = await createCloudSupportTicket(user, subject, message, priority);
      setTickets((prev) => [created, ...prev]);
    } else {
      const localTk: SupportTicketItem = {
        id: `tkt_${Date.now()}`,
        subject,
        message,
        priority,
        status: 'open',
        createdAt: Date.now(),
      };
      setTickets((prev) => [localTk, ...prev]);
    }
  };

  const availableDocFolders = useMemo(() => {
    const set = new Set<string>();
    allDocs.forEach((d) => {
      if (d.folder && d.folder.trim()) set.add(d.folder.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [allDocs]);

  // Filtered & sorted docs for Hub & Module views
  const filteredDocs = useMemo(() => {
    const list = allDocs.filter((d) => {
      if (section === 'word' && d.type !== 'word') return false;
      if (section === 'excel' && d.type !== 'excel') return false;
      if (section === 'ppt' && d.type !== 'ppt') return false;
      if (section === 'hub' && docTypeFilter !== 'all' && d.type !== docTypeFilter) return false;
      if (docFolderFilter !== 'all' && d.folder !== docFolderFilter) return false;
      if (hubFilter === 'starred' && !d.starred) return false;
      if (hubFilter === 'shared' && d.shareMode === 'private' && d.collaboratorEmails.length === 0)
        return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          d.title.toLowerCase().includes(q) ||
          d.folder.toLowerCase().includes(q) ||
          d.lastEditedBy.toLowerCase().includes(q)
        );
      }
      return true;
    });
    return [...list].sort((a, b) =>
      docSortBy === 'title' ? a.title.localeCompare(b.title, 'vi') : b.updatedAt - a.updatedAt
    );
  }, [allDocs, section, hubFilter, searchQuery, docTypeFilter, docFolderFilter, docSortBy]);

  const docAccent = (type: DocType) => {
    if (type === 'word') return { icon: FileText, color: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-50 dark:bg-blue-950/50', label: 'VinaDoc' };
    if (type === 'excel') return { icon: FileSpreadsheet, color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-950/50', label: 'VinaSheet' };
    return { icon: Presentation, color: 'text-orange-600 dark:text-orange-400', bg: 'bg-orange-50 dark:bg-orange-950/50', label: 'VinaSlide' };
  };

  // Global Ctrl+K (Command Palette) & Ctrl+O (Open Local File) shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        if (section === 'landing' && !activeDoc) return;
        e.preventDefault();
        setShowCommandPalette((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
        if (section === 'landing' && !activeDoc) return;
        e.preventDefault();
        setShowVinaVaultSearchModal((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') {
        if (section === 'landing' && !activeDoc) return;
        e.preventDefault();
        triggerOpenLocalFile();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [section, activeDoc, triggerOpenLocalFile]);

  const commandPaletteActions: CommandActionItem[] = useMemo(() => {
    const isVi = lang === 'vi';
    const openTool = (
      tool:
        | 'voice_form'
        | 'bilingual_contract'
        | 'pdf_binder'
        | 'vn_calculators'
        | 'dispatch_ledger'
        | 'text_cleaner'
        | 'vendor_quote'
        | 'pdf_toolkit'
        | 'payment_voucher'
        | 'office_labels'
        | 'mini_form'
        | 'chat_to_action'
        | 'sales_quote'
        | 'business_trip'
        | 'handover_protocol'
        | 'org_raci'
        | 'data_cleaner'
        | 'fct_calc'
        | 'weekly_report'
        | 'mail_merge'
        | 'id_ocr'
        | 'vat_ledger'
        | 'legal_audit'
        | 'doc_to_slide'
        | 'industry_bundles'
        | 'approval_share'
        | 'student_study'
        | 'email'
        | 'diff'
        | 'command_hub'
        | 'vn_encoding'
        | 'clause_library'
        | 'gantt_pro'
        | 'debt_reminder'
        | 'money_loan_pro'
    ) => {
      const overlayTools = new Set([
        'voice_form',
        'bilingual_contract',
        'pdf_binder',
        'vn_calculators',
        'dispatch_ledger',
        'text_cleaner',
        'vendor_quote',
        'pdf_toolkit',
        'payment_voucher',
        'office_labels',
        'vn_encoding',
        'clause_library',
        'gantt_pro',
        'debt_reminder',
        'money_loan_pro',
        'mini_form',
        'chat_to_action',
        'sales_quote',
        'business_trip',
        'handover_protocol',
        'org_raci',
        'data_cleaner',
        'fct_calc',
        'weekly_report',
      ]);
      if (activeDoc && !overlayTools.has(tool)) {
        setActiveDocId(null);
      }
      setProOfficeModal(tool);
    };
    return [
      {
        id: 'new_vinadoc',
        group: 'create',
        label: isVi ? 'Tạo tài liệu VinaDoc mới' : 'New VinaDoc Document',
        keywords: 'new doc word soan thao van ban nd30',
        subtitle: isVi ? 'Soạn thảo chuẩn A4 & NĐ 30' : 'Standard A4 document editor',
        onRun: () => handleCreateDoc('word'),
      },
      {
        id: 'new_vinasheet',
        group: 'create',
        label: isVi ? 'Tạo bảng tính VinaSheet mới' : 'New VinaSheet Spreadsheet',
        keywords: 'new sheet excel bang tinh cong thuc',
        subtitle: isVi ? 'Bảng tính công thức & biểu đồ' : 'Formula spreadsheet & charts',
        onRun: () => handleCreateDoc('excel'),
      },
      {
        id: 'new_vinaslide',
        group: 'create',
        label: isVi ? 'Tạo bài trình chiếu VinaSlide mới' : 'New VinaSlide Presentation',
        keywords: 'new slide ppt thuyet trinh trinh chieu',
        subtitle: isVi ? 'Slide thuyết trình 16:9' : '16:9 presentation deck',
        onRun: () => handleCreateDoc('ppt'),
      },
      {
        id: 'tool_voice_form',
        group: 'tools',
        label: isVi ? 'Điền Biểu mẫu bằng Giọng nói (NĐ 30)' : 'Voice-to-Form Instant Drafter',
        keywords: 'giong noi voice mic tam ung nghi phep de nghi nd30',
        subtitle: isVi ? '0đ tại máy + tùy chọn AI trau chuốt' : 'Free on-device speech + optional AI',
        onRun: () => openTool('voice_form'),
      },
      {
        id: 'tool_bilingual',
        group: 'tools',
        label: isVi ? 'Dịch & Dàn Hợp đồng Song ngữ 2 cột' : 'Bilingual 2-Column Contract Studio',
        keywords: 'dich song ngu hop dong bilingual translate en ja ko zh',
        subtitle: isVi ? 'Việt ⇄ Anh / Nhật / Hàn / Trung' : 'VI ⇄ EN / JA / KO / ZH side-by-side',
        onRun: () => openTool('bilingual_contract'),
      },
      {
        id: 'tool_pdf_binder',
        group: 'tools',
        label: isVi ? 'Bộ Đóng gói Hồ sơ PDF (PDF Binder 0đ)' : '0đ PDF Dossier Binder',
        keywords: 'ghep pdf binder ho so thanh toan muc luc danh so trang',
        subtitle: isVi ? 'Gộp PDF + Ảnh + VinaDoc, thêm trang bìa & số trang' : 'Merge PDFs/images/docs with TOC & page numbers',
        onRun: () => openTool('pdf_binder'),
      },
      {
        id: 'tool_vn_calc',
        group: 'tools',
        label: isVi ? 'Bộ Tính nhanh Lương Gross/Net, OT & Lãi phạt (0đ)' : 'VN Salary Gross/Net, OT & Workdays Calc',
        keywords: 'luong gross net bhxh thue tncn ot tang ca lai cham tra ngay cong',
        subtitle: isVi ? 'Chuẩn BLLĐ 2019 & biểu thuế VN, chèn VinaDoc/VinaSheet' : 'Vietnam labor law calculators',
        onRun: () => openTool('vn_calculators'),
      },
      {
        id: 'tool_dispatch_ledger',
        group: 'tools',
        label: isVi ? 'Sổ Công văn Đi/Đến & Cấp số Hiệu NĐ 30 (0đ)' : 'Dispatch Ledger & Auto Document Numbering (0đ)',
        keywords: 'so cong van di den cap so ky hieu van thu nd30 quyet dinh thong bao',
        subtitle: isVi ? 'Tự tăng số hiệu CV/QĐ/TB/TTr, xuất sổ ra VinaSheet' : 'Auto-increment official codes & export to VinaSheet',
        onRun: () => openTool('dispatch_ledger'),
      },
      {
        id: 'tool_text_cleaner',
        group: 'tools',
        label: isVi ? 'Làm sạch Văn bản Dán từ PDF / Zalo / Web (0đ)' : 'Smart Paste Text Cleaner (0đ)',
        keywords: 'lam sach van ban dan paste pdf zalo gay dong khoang trang dau cau',
        subtitle: isVi ? 'Nối dòng gãy, sửa dấu câu, chuẩn hóa chữ HOA/thường 1 chạm' : 'Fix broken PDF lines, spacing & Vietnamese punctuation',
        onRun: () => openTool('text_cleaner'),
      },
      {
        id: 'tool_vendor_quote',
        group: 'tools',
        label: isVi ? 'So sánh Báo giá 3 Nhà cung cấp & Tờ trình Chọn thầu (0đ)' : '3-Vendor Quote Matrix & Selection Proposal (0đ)',
        keywords: 'bao gia 3 nha cung cap chon thau mua sam to trinh cham diem',
        subtitle: isVi ? 'Chấm điểm trọng số tự động, xuất VinaDoc & VinaSheet' : 'Weighted scoring matrix exported to VinaDoc & VinaSheet',
        onRun: () => openTool('vendor_quote'),
      },
      {
        id: 'tool_pdf_toolkit',
        group: 'tools',
        label: isVi ? 'Bộ Xử lý PDF Nhanh: Tách · Xoay · Xóa · Đóng dấu (0đ)' : 'Quick PDF Toolkit: Split · Rotate · Watermark (0đ)',
        keywords: 'tach pdf cat trang xoay pdf xoa trang dong dau chim watermark',
        subtitle: isVi ? 'Xử lý trực tiếp tại trình duyệt, không tải file lên máy chủ' : '100% browser-local PDF processing',
        onRun: () => openTool('pdf_toolkit'),
      },
      {
        id: 'tool_payment_voucher',
        group: 'tools',
        label: isVi ? 'Phiếu Thu/Chi · Đề nghị Thanh toán kèm VietQR (0đ)' : 'TT200 Payment Voucher & VietQR Studio (0đ)',
        keywords: 'phieu thu phieu chi de nghi thanh toan vietqr doc so bang chu tt200',
        subtitle: isVi ? 'Tự đọc số tiền Việt–Anh + mã VietQR chuẩn Ngân hàng VN' : 'Auto VI/EN amount-to-words + live VietQR',
        onRun: () => openTool('payment_voucher'),
      },
      {
        id: 'tool_office_labels',
        group: 'tools',
        label: isVi ? 'Dàn Thẻ tên Hội nghị · Nhãn Bì thư · Tem QR Tài sản A4 (0đ)' : 'A4 Event Badges, Envelopes & Asset QR Tags (0đ)',
        keywords: 'the ten hoi nghi nhan bi thu tem qr tai san in a4',
        subtitle: isVi ? 'Kéo dữ liệu từ VinaSheet ra lưới A4 in sắc nét' : 'Pull from VinaSheet into print-ready A4 sheets',
        onRun: () => openTool('office_labels'),
      },
      {
        id: 'tool_mini_form',
        group: 'tools',
        label: isVi ? 'Biểu mẫu Đăng ký / Khảo sát Nội bộ → VinaSheet (0đ)' : 'Internal Registration / Survey Form → VinaSheet (0đ)',
        keywords: 'bieu mau dang ky khao sat noi bo tang ca com trua vinasheet',
        subtitle: isVi ? 'Thu thập phản hồi, biểu đồ thống kê & xuất VinaSheet' : 'Collect responses with instant stats & VinaSheet export',
        onRun: () => openTool('mini_form'),
      },
      {
        id: 'tool_chat_action',
        group: 'tools',
        label: isVi ? 'Chuỗi Chat Zalo / Email → Biên bản Chốt việc (0đ + AI)' : 'Zalo / Email Thread → Action Brief (0đ + AI)',
        keywords: 'chat zalo email bien ban chot viec dau viec deadline phan cong',
        subtitle: isVi ? 'Tách người phụ trách, hạn chót & xuất VinaDoc/VinaSheet' : 'Extract decisions, owners & deadlines',
        onRun: () => openTool('chat_to_action'),
      },
      {
        id: 'tool_sales_quote',
        group: 'tools',
        label: isVi ? 'Tạo Báo giá Bán hàng Chiết khấu, VAT & VietQR (0đ)' : 'Sales Quotation Builder with VAT & VietQR (0đ)',
        keywords: 'bao gia ban hang chiet khau vat vietqr in pdf don hang',
        subtitle: isVi ? 'Chiết khấu dòng/đơn, đọc số tiền & in PDF 1 chạm' : 'Line discounts, VAT, amount-to-words & deposit QR',
        onRun: () => openTool('sales_quote'),
      },
      {
        id: 'tool_business_trip',
        group: 'tools',
        label: isVi ? 'Dự toán & Quyết định Cử đi Công tác NĐ 30 (0đ)' : 'Business Trip Order & Per-Diem Budget (0đ)',
        keywords: 'cong tac quyet dinh cu di du toan per diem khach san ve may bay',
        subtitle: isVi ? 'Tính công tác phí & xuất Quyết định + Bảng dự toán' : 'Auto per-diem, hotel & travel order generator',
        onRun: () => openTool('business_trip'),
      },
      {
        id: 'tool_handover',
        group: 'tools',
        label: isVi ? 'Biên bản Bàn giao Công việc & Tài sản 3 bên (0đ)' : '3-Party Work & Asset Handover Protocol (0đ)',
        keywords: 'ban giao cong viec tai san nghi viec chuyen vi tri hcns',
        subtitle: isVi ? 'Đầy đủ 3 bảng Công việc · Tài khoản · Thiết bị' : 'Tasks, digital accounts & equipment handover',
        onRun: () => openTool('handover_protocol'),
      },
      {
        id: 'tool_org_raci',
        group: 'tools',
        label: isVi ? 'Sơ đồ Tổ chức (SVG) & Ma trận RACI (0đ)' : 'Org Chart SVG & RACI Responsibility Matrix (0đ)',
        keywords: 'so do to chuc org chart raci phan cong vai tro svg',
        subtitle: isVi ? 'Vẽ sơ đồ vector & bảng RACI chuẩn màu chèn VinaDoc' : 'Vector org charts & color-coded RACI tables',
        onRun: () => openTool('org_raci'),
      },
      {
        id: 'tool_data_cleaner',
        group: 'tools',
        label: isVi ? 'Làm sạch Dữ liệu Danh sách — Data Cleaner (0đ)' : 'List & Sheet Data Cleaner (0đ)',
        keywords: 'lam sach du lieu trung lap sdt email mst cccd tach ho ten',
        subtitle: isVi ? 'Lọc trùng, chuẩn hóa SĐT VN & tách Họ đệm + Tên' : 'Dedupe, normalize VN phones & split names',
        onRun: () => openTool('data_cleaner'),
      },
      {
        id: 'tool_fct_calc',
        group: 'tools',
        label: isVi ? 'Tính Thuế Nhà thầu (FCT), Chiết khấu & Quy đổi (0đ)' : 'FCT Tax, Stacked Discounts & FX/Units (0đ)',
        keywords: 'thue nha thau fct tt103 chiet khau kep ty gia quy doi don vi',
        subtitle: isVi ? 'Chuẩn TT 103 Gross/Net, chiết khấu kép & tỷ giá' : 'Vietnam FCT, double discounts & quick unit converter',
        onRun: () => openTool('fct_calc'),
      },
      {
        id: 'tool_weekly_report',
        group: 'tools',
        label: isVi ? 'Nhật ký Báo cáo Tuần & 1-1 → Báo cáo Tháng (0đ + AI)' : 'Weekly Logbook & 1-1 → Monthly Report (0đ + AI)',
        keywords: 'bao cao tuan bao cao thang 1-1 okr tong hop',
        subtitle: isVi ? 'Gộp 4 tuần thành Báo cáo Tổng kết Tháng chuẩn sếp duyệt' : 'Roll up weekly logs into an executive monthly report',
        onRun: () => openTool('weekly_report'),
      },
      {
        id: 'tool_vina_invoice',
        group: 'tools',
        label: isVi ? 'VinaInvoice Studio — Hóa đơn & Báo giá VietQR (0đ)' : 'VinaInvoice Studio — VAT & VietQR Builder (0đ)',
        keywords: 'hoa don bao gia vietqr vat chiet khau in pdf',
        subtitle: isVi ? 'Thuế VAT 0/8/10%, đọc tiền chữ & mã VietQR thanh toán' : 'VAT, amount-in-words & instant VietQR',
        onRun: () => setShowInvoiceStudioModal(true),
      },
      {
        id: 'tool_batch_stamp_seal',
        group: 'tools',
        label: isVi ? 'Đóng dấu Mộc đỏ & Dấu Giáp lai PDF Hàng loạt (0đ)' : 'Batch Red Company Seal & Seam Stamp PDF (0đ)',
        keywords: 'dong dau moc do giap lai pdf hop dong',
        subtitle: isVi ? 'Tạo con dấu pháp nhân & đóng giáp lai toàn bộ trang PDF' : 'Generate seal & stamp every PDF page seam',
        onRun: () => setShowBatchStampModal(true),
      },
      {
        id: 'tool_client_esign_portal',
        group: 'tools',
        label: isVi ? 'Cổng Ký Hợp đồng Bảo mật Mã PIN (eSign SHA-256)' : 'PIN-Protected Client eSign Portal (SHA-256)',
        keywords: 'ky dien tu esign pin hop dong sha256 chung thu',
        subtitle: isVi ? 'Mở cổng ký đối tác bằng mã PIN 6 số & biên bản chứng thư' : '6-digit PIN client signing & SHA-256 certificate',
        onRun: () => setShowClientESignModal(true),
      },
      {
        id: 'tool_contract_crosscheck',
        group: 'tools',
        label: isVi ? 'Kiểm tra Chéo Hợp đồng & Pháp lý VN (0đ)' : 'Vietnamese Contract Cross-Check & Legal Audit (0đ)',
        keywords: 'kiem tra cheo hop dong mst ngay ky phap ly tien chu',
        subtitle: isVi ? 'Soát MST 10/13 số, tiền chữ-số, thiếu điều khoản bắt buộc' : 'Audit tax IDs, amounts, dates & mandatory clauses',
        onRun: () => setShowContractCrossCheckModal(true),
      },
      {
        id: 'tool_batch_file_lab',
        group: 'tools',
        label: isVi ? 'Xử lý Tệp Hàng loạt 0đ (Ghép PDF · Tách · Watermark)' : 'Batch File Lab 0đ (Merge · Split · Watermark PDF)',
        keywords: 'ghep pdf tach trang watermark dong dau mo xu ly tep',
        subtitle: isVi ? 'Ghép PDF & ảnh, tách dải trang và đóng Watermark tại máy' : 'Merge PDFs/images, extract pages & watermark locally',
        onRun: () => setShowBatchFileLabModal(true),
      },
      {
        id: 'tool_mini_wiki_publish',
        group: 'tools',
        label: isVi ? 'Xuất bản Tài liệu VinaDoc → Trang Web / Mini Wiki HTML' : 'Publish VinaDoc Tabs → Standalone Mini Wiki HTML',
        keywords: 'xuat ban web mini wiki html cam nang noi bo',
        subtitle: isVi ? 'Đóng gói nhiều tab VinaDoc thành 1 file Web độc lập có mục lục' : 'Export multi-tab VinaDoc into standalone searchable HTML',
        onRun: () => setShowMiniWikiModal(true),
      },
      {
        id: 'tool_vina_redact',
        group: 'tools',
        label: isVi ? 'VinaRedact Pro · Che mờ & Ẩn thông tin mật Ảnh/PDF (0đ)' : 'VinaRedact Pro · Local Image & PDF Redaction (0đ)',
        keywords: 'che mo an thong tin mat cccd stk bang luong redact blur pdf',
        subtitle: isVi ? 'Che số CCCD, STK, bảng lương 100% tại máy + chữ chéo chống lạm dụng' : 'Blur/blackout sensitive info locally + anti-misuse watermark',
        onRun: () => setShowVinaRedactModal(true),
      },
      {
        id: 'tool_bank_reconcile',
        group: 'tools',
        label: isVi ? 'Đối soát Sao kê Ngân hàng & Công nợ Tự động (0đ)' : 'Automated Bank & Invoice Reconciliation (0đ)',
        keywords: 'doi soat sao ke ngan hang cong no hoa don vcb tcb mb',
        subtitle: isVi ? 'Khớp Excel/CSV sao kê ngân hàng với hóa đơn & xuất VinaSheet' : 'Match bank statement & invoices, export to VinaSheet',
        onRun: () => setShowBankReconcileModal(true),
      },
      {
        id: 'tool_excel_splitter',
        group: 'tools',
        label: isVi ? 'Tách File Excel Hàng loạt theo Nhóm & Nén ZIP (0đ)' : 'Batch Excel Splitter by Group & ZIP (0đ)',
        keywords: 'tach file excel hang loat phong ban chi nhanh bang luong zip',
        subtitle: isVi ? 'Tách 1 file Excel tổng thành hàng chục file .xlsx đóng gói ZIP' : 'Split master Excel by column into separate .xlsx files in ZIP',
        onRun: () => setShowExcelSplitterModal(true),
      },
      {
        id: 'tool_brand_card',
        group: 'tools',
        label: isVi ? 'Studio Chữ ký Email HTML & Danh thiếp QR vCard (0đ)' : 'HTML Email Signature & QR vCard Studio (0đ)',
        keywords: 'chu ky email html gmail outlook danh thiep so vcard qr vcf',
        subtitle: isVi ? 'Copy chữ ký dán thẳng Gmail/Outlook + tải QR lưu danh bạ' : 'Copy Gmail/Outlook signature + scannable vCard QR',
        onRun: () => setShowBrandCardModal(true),
      },
      {
        id: 'tool_capture_studio',
        group: 'tools',
        label: isVi ? 'Quay Màn hình / Ghi âm Cuộc họp + Mốc thời gian' : 'Screen & Voice Recorder with Timestamp Markers',
        keywords: 'quay man hinh ghi am cuoc hop moc thoi gian video audio bien ban',
        subtitle: isVi ? 'Ghi ngay trên trình duyệt, gắn mốc giờ & xuất biên bản VinaDoc' : 'Record locally with timeline notes & export to VinaDoc',
        onRun: () => setShowCaptureStudioModal(true),
      },
      {
        id: 'tool_shift_ot',
        group: 'tools',
        label: isVi ? 'Xếp Ca, Tính Tăng ca OT (150/200/300%) & Phép năm (0đ)' : 'VN Shift, Overtime (150/200/300%) & Leave Calculator',
        keywords: 'xep ca tinh tang ca ot 150 200 300 ca dem phep nam bang cong luong',
        subtitle: isVi ? 'Tính OT chuẩn Bộ luật Lao động VN & xuất bảng công VinaSheet' : 'Calculate VN Labor Code OT & export formula sheet',
        onRun: () => setShowShiftOtModal(true),
      },
      {
        id: 'tool_id_ocr',
        group: 'tools',
        label: isVi ? 'Quét CCCD gắn chip & GPKD (0đ)' : 'Free ID Card QR & Business License OCR',
        keywords: 'cccd cmnd qr gpkd ocr quet',
        subtitle: isVi ? 'Đọc QR chip & OCR tiếng Việt ngay tại máy' : 'Local QR & Vietnamese OCR',
        onRun: () => openTool('id_ocr'),
      },
      {
        id: 'tool_vat_ledger',
        group: 'tools',
        label: isVi ? 'Quét Hóa đơn VAT XML/PDF → VinaSheet' : 'Batch VAT Invoice XML/PDF → VinaSheet',
        keywords: 'hoa don vat xml pdf ke toan bang ke',
        subtitle: isVi ? 'Bóc tách MST, thuế GTGT & xuất bảng kê' : 'Extract tax IDs & VAT totals',
        onRun: () => openTool('vat_ledger'),
      },
      {
        id: 'tool_legal_audit',
        group: 'tools',
        label: isVi ? 'Trợ lý Pháp lý & Kiểm tra Hợp đồng VN' : 'Vietnam Legal Contract Auditor',
        keywords: 'phap ly hop dong rui ro luat',
        subtitle: isVi ? 'Rà soát điều khoản rủi ro theo Luật VN' : 'Audit clauses against Vietnam Law',
        onRun: () => openTool('legal_audit'),
      },
      {
        id: 'tool_doc_to_slide',
        group: 'tools',
        label: isVi ? 'Biến VinaDoc / VinaSheet → VinaSlide' : 'Convert Doc / Sheet → VinaSlide',
        keywords: 'chuyen slide thuyet trinh pitch deck',
        subtitle: isVi ? 'Sinh slide 1 chạm có ghi chú diễn giả' : '1-click structured presentation',
        onRun: () => openTool('doc_to_slide'),
      },
      {
        id: 'tool_industry_bundles',
        group: 'tools',
        label: isVi ? 'Kho Mẫu Ngành nghề & NĐ 30 Liên kết' : 'Smart Industry Bundles (Decree 30)',
        keywords: 'mau nganh nghe nd30 to trinh quyet dinh nghiem thu',
        subtitle: isVi ? '1 form sinh trọn bộ 3–4 hồ sơ liên kết' : 'Generate 3–4 linked official docs',
        onRun: () => openTool('industry_bundles'),
      },
      {
        id: 'tool_mail_merge',
        group: 'tools',
        label: isVi ? 'Trộn thư Hàng loạt (VinaSheet → VinaDoc)' : 'Smart Mail Merge',
        keywords: 'tron thu mail merge hang loat hop dong',
        subtitle: isVi ? 'Xuất hàng chục văn bản từ danh sách' : 'Bulk generate personalized docs',
        onRun: () => openTool('mail_merge'),
      },
      {
        id: 'tool_student',
        group: 'tools',
        label: isVi ? 'Học tập, Khóa luận & Flashcard (0đ)' : 'Student Thesis & Flashcards',
        keywords: 'sinh vien khoa luan luan van apa ieee flashcard',
        subtitle: isVi ? 'Căn lề khóa luận chuẩn + APA/IEEE' : 'Thesis formatter & study cards',
        onRun: () => openTool('student_study'),
      },
      ...(!(cmsConfig.disabledTools || []).includes('vn_encoding')
        ? [
            {
              id: 'tool_vn_encoding',
              group: 'tools' as const,
              label: isVi ? 'Chuyển mã Font TCVN3 / VNI ↔ Unicode (0đ)' : 'TCVN3 / VNI ↔ Unicode Converter',
              keywords: 'chuyen ma font tcvn3 vni unicode loi font abc',
              subtitle: isVi ? 'Cứu văn bản nhà nước bị lỗi font ngay lập tức' : 'Fix legacy Vietnamese encoding instantly',
              onRun: () => openTool('vn_encoding'),
            },
          ]
        : []),
      ...(!(cmsConfig.disabledTools || []).includes('clause_library')
        ? [
            {
              id: 'tool_clause_library',
              group: 'tools' as const,
              label: isVi ? 'Thư viện Điều khoản Hợp đồng & Đoạn mẫu (0đ)' : 'Contract Clause & Snippet Library',
              keywords: 'dieu khoan hop dong bao mat nda bat kha khang phat vi pham',
              subtitle: isVi ? 'Chèn nhanh điều khoản pháp lý + tự lưu đoạn dùng lại' : 'Insert legal clauses & reusable snippets',
              onRun: () => openTool('clause_library'),
            },
          ]
        : []),
      ...(!(cmsConfig.disabledTools || []).includes('gantt_pro')
        ? [
            {
              id: 'tool_gantt_pro',
              group: 'tools' as const,
              label: isVi ? 'Lịch Tiến độ Dự án Gantt Pro (0đ)' : 'Gantt Project Timeline Pro',
              keywords: 'gantt tien do du an ke hoach lich trinh',
              subtitle: isVi ? 'Tự trừ T7/CN, vẽ thanh Gantt SVG xuất Word/Excel' : 'Skip weekends & export Gantt to Word/Excel',
              onRun: () => openTool('gantt_pro'),
            },
          ]
        : []),
      ...(!(cmsConfig.disabledTools || []).includes('debt_reminder')
        ? [
            {
              id: 'tool_debt_reminder',
              group: 'tools' as const,
              label: isVi ? 'Tính Lãi Quá hạn & Thư Nhắc nợ VietQR (0đ)' : 'Overdue Debt & VietQR Reminder',
              keywords: 'cong no nhac no lai qua han vietqr thanh toan',
              subtitle: isVi ? '3 cấp độ thư nhắc nợ + mã VietQR thanh toán đúng số tiền' : '3-tier reminders with auto VietQR',
              onRun: () => openTool('debt_reminder'),
            },
          ]
        : []),
      ...(!(cmsConfig.disabledTools || []).includes('money_loan_pro')
        ? [
            {
              id: 'tool_money_loan_pro',
              group: 'tools' as const,
              label: isVi ? 'Đọc Số tiền Việt–Anh & Lịch Trả nợ Vay (0đ)' : 'Bilingual Money-to-Words & Loan Schedule',
              keywords: 'doc so tien bang chu song ngu tieng anh vay von tra gop',
              subtitle: isVi ? 'Đổi số thành chữ VND/USD/EUR + lịch gốc lãi ngân hàng' : 'Spell currency VI/EN & amortization table',
              onRun: () => openTool('money_loan_pro'),
            },
          ]
        : []),
      {
        id: 'tool_open_local_file',
        group: 'create',
        label: isVi ? 'Mở tài liệu từ máy tính (.docx, .xlsx, .pptx, .csv, .txt)' : 'Open Document from Computer (Ctrl+O)',
        keywords: 'mo tep may tinh import upload docx xlsx pptx csv txt html md ctrl+o',
        subtitle: isVi ? 'Mở trực tiếp file Office từ máy tính để chỉnh sửa (Ctrl+O)' : 'Open local Office files directly into VinaOffice',
        onRun: () => triggerOpenLocalFile(),
      },
      {
        id: 'tool_reminder_notes',
        group: 'tools',
        label: isVi ? 'Nhắc lịch & Ghi chú thông minh (0đ)' : 'Schedule Reminders & Quick Notes (0đ)',
        keywords: 'nhac lich hen gio bao thuc ghi chu note keep lich hop deadline',
        subtitle: isVi ? 'Hẹn giờ báo chuông, lặp lịch & ghim ghi chú nhanh' : 'Timed chime reminders & color sticky notes',
        onRun: () => setShowReminderNotesModal(true),
      },
      {
        id: 'nav_account',
        group: 'navigation',
        label: isVi ? 'Tài khoản, Thời hạn gói, Hoa hồng & Đổi Voucher' : 'Member Account, Affiliate & Vouchers',
        keywords: 'tai khoan goi cuoc het han hoa hong gioi thieu tich diem voucher',
        onRun: () => {
          setActiveDocId(null);
          setSection('account');
        },
      },
      {
        id: 'nav_feedback',
        group: 'navigation',
        label: isVi ? 'Góp ý, Báo sự cố & Đề xuất nâng cấp phần mềm' : 'Feedback, Bug Report & Feature Requests',
        keywords: 'gop y bao loi su co nang cap cai thien phan mem y kien dong gop',
        onRun: () => {
          setActiveDocId(null);
          setSection('feedback');
        },
      },
      {
        id: 'nav_hub',
        group: 'navigation',
        label: isVi ? 'Về Không gian làm việc chính (Hub)' : 'Go to Workspace Hub',
        keywords: 'hub home trang chu khong gian',
        onRun: () => {
          setActiveDocId(null);
          setSection('hub');
        },
      },
      {
        id: 'nav_templates',
        group: 'navigation',
        label: isVi ? 'Mở Kho mẫu tài liệu' : 'Open Template Gallery',
        keywords: 'kho mau template bieu mau',
        onRun: () => {
          setActiveDocId(null);
          setSection('templates');
        },
      },
      {
        id: 'nav_converters',
        group: 'navigation',
        label: isVi ? 'Chuyển đổi Nâng cao & Tiện ích (12 công cụ)' : 'Advanced Converters & 12 Utilities',
        keywords: 'chuyen doi pdf docx xlsx zip qr vietqr luong gross net nen anh webp convert',
        onRun: () => {
          setActiveDocId(null);
          setSection('converters');
        },
      },
      {
        id: 'nav_vinadrive',
        group: 'navigation',
        label: isVi ? 'VinaDrive Cloud · Lưu trữ Đám mây Giá Hạt Dẻ VN' : 'VinaDrive Cloud Storage',
        keywords: 'cloud drive luu tru dam may upload file dung luong 50gb 200gb 1tb vietqr',
        subtitle: isVi ? 'Lưu trữ PDF, Hợp đồng, Ảnh & Sao lưu VinaOffice từ 9.000đ/tháng' : 'Cloud file drive & backup from 9,000 VND/mo',
        onRun: () => {
          setActiveDocId(null);
          setSection('vinadrive');
        },
      },
      {
        id: 'ultra_smartcanvas',
        group: 'tools',
        label: isVi ? 'VinaUltra · Smart Blocks (@roadmap, @meeting, @decision)' : 'VinaUltra · Smart Canvas @ Blocks',
        keywords: 'smart canvas blocks @roadmap @meeting @people @countdown @decision',
        subtitle: isVi ? 'Chèn nhanh khối dự án, biên bản checkbox, đếm ngược vào VinaDoc' : 'Insert structured blocks into VinaDoc',
        onRun: () => openVinaUltra('smartcanvas'),
      },
      {
        id: 'ultra_mindmap',
        group: 'tools',
        label: isVi ? 'VinaUltra · Bản đồ Tư duy MindMap ↔ VinaDoc / VinaSlide' : 'VinaUltra · Two-Way MindMap Studio',
        keywords: 'mindmap ban do tu duy so do cay y tuong dan y slide',
        subtitle: isVi ? 'Vẽ sơ đồ tư duy và chuyển 1 chạm sang Word hoặc Slide Morph' : 'Visual MindMap to Doc & Slide',
        onRun: () => openVinaUltra('mindmap'),
      },
      {
        id: 'ultra_splitmerge',
        group: 'tools',
        label: isVi ? 'VinaUltra · Tách Sheet theo Cột & Gộp Nhiều File Excel' : 'VinaUltra · Sheet Split & Multi-File Merge',
        keywords: 'tach sheet gop sheet split merge excel xlsx csv phong ban chi nhanh',
        subtitle: isVi ? 'Tách bảng lương/doanh số theo cột hoặc gộp hàng loạt báo cáo' : 'Split by column or merge multiple workbooks',
        onRun: () => openVinaUltra('splitmerge'),
      },
      {
        id: 'ultra_vinaquery',
        group: 'tools',
        label: isVi ? 'VinaUltra · VinaQuery ETL (Gộp & Làm sạch Đa tệp)' : 'VinaUltra · VinaQuery ETL Pipeline',
        keywords: 'power query vinaquery etl lam sach du lieu vat gop file',
        subtitle: isVi ? 'Lưu kịch bản làm sạch dữ liệu & bấm Làm mới mỗi tháng' : 'Reusable multi-file ETL cleaning pipeline',
        onRun: () => openVinaUltra('vinaquery'),
      },
      {
        id: 'ultra_timeline',
        group: 'tools',
        label: isVi ? 'VinaUltra · Timeline Gantt Trực quan → VinaSheet' : 'VinaUltra · Interactive Timeline Gantt',
        keywords: 'timeline gantt lich trinh ke hoach du an',
        subtitle: isVi ? 'Dịch chuyển tiến độ từng ngày và xuất thẳng sang VinaSheet' : 'Interactive project timeline synced to VinaSheet',
        onRun: () => openVinaUltra('timeline'),
      },
      {
        id: 'ultra_coach',
        group: 'tools',
        label: isVi ? 'VinaUltra · Presenter Coach (Luyện Thuyết trình Micro)' : 'VinaUltra · Presenter Coach',
        keywords: 'presenter coach luyen thuyet trinh micro wpm tu dem slide',
        subtitle: isVi ? 'Đo tốc độ nói, bắt lỗi từ đệm & xuất báo cáo phản hồi' : 'Live WPM, filler word & slide-reading feedback',
        onRun: () => openVinaUltra('coach'),
      },
      {
        id: 'ultra_hybridpdf',
        group: 'tools',
        label: isVi ? 'VinaUltra · Hybrid PDF 2 Chiều & Style Kế thừa Phân cấp' : 'VinaUltra · Hybrid PDF & Master Styles',
        keywords: 'hybrid pdf mo sua lai style ke thua phan cap font h1 h2',
        subtitle: isVi ? 'Xuất PDF nhúng tệp gốc để mở sửa lại không vỡ bố cục' : 'Two-way editable Hybrid PDF & cascade styles',
        onRun: () => openVinaUltra('hybridpdf'),
      },
      {
        id: 'ultra_solver',
        group: 'tools',
        label: isVi ? 'VinaUltra · Calc Solver (Tối ưu hóa Đa ràng buộc)' : 'VinaUltra · Calc Solver Optimizer',
        keywords: 'calc solver toi uu hoa loi nhuan chi phi rang buoc excel',
        subtitle: isVi ? 'Tìm cơ cấu sản lượng/ngân sách tối ưu hóa lợi nhuận' : 'Multi-constraint profit/cost optimization solver',
        onRun: () => openVinaUltra('solver'),
      },
      {
        id: 'ultra_focusreader',
        group: 'tools',
        label: isVi ? 'VinaUltra · Chế độ Đọc Tập trung & Bút Tô sáng 4 Màu' : 'VinaUltra · Focus Reader & Highlighter',
        keywords: 'doc tap trung focus reader highlight to sang tom tat hop dong',
        subtitle: isVi ? 'Đọc sâu không xao nhãng, đánh dấu 4 màu & gom bản tóm tắt' : '4-color contract highlighter with 1-click summary',
        onRun: () => openVinaUltra('focusreader'),
      },
      {
        id: 'tool_wps_pdf_studio',
        group: 'tools',
        label: isVi ? 'VinaPDF Studio Pro · Ký số · Highlight · Nén · Chuyển đổi (0đ)' : 'VinaPDF Studio Pro · Sign · Compress · Convert',
        keywords: 'pdf studio ky so highlight dong dau nen pdf chuyen doi word excel',
        subtitle: isVi ? 'Chỉnh sửa, ký tay, đóng mộc đỏ, nén PDF & xuất VinaDoc/VinaSheet' : 'Annotate, sign, stamp, compress & convert PDF locally',
        onRun: () => setShowWpsPdfStudio(true),
      },
      {
        id: 'tool_backup_vault',
        group: 'tools',
        label: isVi ? 'Két Sao lưu Tự động & Khôi phục (Backup Vault)' : 'Auto-Backup & Recovery Vault',
        keywords: 'sao luu backup khoi phuc vault lich su ban nhap chong mat du lieu',
        subtitle: isVi ? 'Khôi phục bản nháp tự động mỗi 90 giây & tải tệp sao lưu .JSON' : 'Restore 90s auto-snapshots & export .JSON backups',
        onRun: () => setShowBackupVault(true),
      },
      {
        id: 'tool_fillable_form',
        group: 'tools',
        label: isVi ? 'Biểu Mẫu Khóa Khung Điền Liệu (.oform · 0đ)' : 'Locked Fillable Forms Studio (.oform)',
        keywords: 'bieu mau khoa khung dien lieu form oform cccd mst vietqr',
        subtitle: isVi ? 'Khóa khung NĐ 30, kiểm tra MST/CCCD/SĐT, đọc tiền bằng chữ & xuất VinaDoc' : 'Strict Fill Mode with validation & VietQR',
        onRun: () => setShowFillableFormModal(true),
      },
      {
        id: 'tool_master_doc',
        group: 'tools',
        label: isVi ? 'Master Document — Ghép Hồ Sơ Nhiều Chương (0đ)' : 'Master Document Compiler',
        keywords: 'master document ghep chuong tong hop ho so muc luc danh muc bang hinh',
        subtitle: isVi ? 'Gộp nhiều VinaDoc thành 1 hồ sơ có trang bìa, mục lục & danh mục bảng/hình' : 'Compile multiple VinaDocs with Auto-TOC',
        onRun: () => setShowMasterDocModal(true),
      },
      {
        id: 'tool_live_vars_ssot',
        group: 'tools',
        label: isVi ? 'Kho Biến Dữ Liệu Sống Xuyên Ứng Dụng (SSoT · 0đ)' : 'Live Cross-App Variables Hub (SSoT)',
        keywords: 'bien du lieu song ssot variable hub dong bo xuyen ung dung',
        subtitle: isVi ? 'Sửa 1 lần biến {{KEY}} (liên kết VinaSheet) → đồng bộ toàn bộ Doc/Sheet/Slide' : 'Sync {{VARIABLES}} across all workspace docs',
        onRun: () => setShowLiveVarsModal(true),
      },
      {
        id: 'set_eye_care',
        group: 'settings',
        label: isVi
          ? eyeCare.eyeCareOn
            ? 'Tắt chế độ Bảo vệ mắt (Eye Care)'
            : 'Bật chế độ Bảo vệ mắt nền xanh dịu (Eye Care)'
          : eyeCare.eyeCareOn
          ? 'Disable Eye Protection Mode'
          : 'Enable Eye Protection Mode',
        keywords: 'bao ve mat eye care xanh diu nghi mat',
        onRun: () => eyeCare.toggleEyeCare(),
      },
      {
        id: 'set_theme',
        group: 'settings',
        label: isVi ? (darkMode ? 'Chuyển giao diện Sáng' : 'Chuyển giao diện Tối') : darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        keywords: 'theme dark light sang toi giao dien',
        onRun: () => setDarkMode((d) => !d),
      },
      {
        id: 'set_lang',
        group: 'settings',
        label: isVi ? 'Chuyển ngôn ngữ sang Tiếng Anh (EN)' : 'Switch Language to Vietnamese (VI)',
        keywords: 'language ngon ngu vi en tieng anh tieng viet',
        onRun: () => setLang((l) => (l === 'vi' ? 'en' : 'vi')),
      },
    ];
  }, [lang, darkMode, activeDoc, eyeCare.eyeCareOn]);

  // WPS All-in-One Multi-Tab persistence & automatic tab tracking
  useEffect(() => {
    if (!activeDocId) return;
    setOpenTabIds((prev) => {
      if (prev.includes(activeDocId)) return prev;
      const next = [...prev, activeDocId].slice(-12);
      try {
        localStorage.setItem('vinaoffice_open_tabs_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, [activeDocId]);

  const openTabDocs = useMemo(
    () =>
      openTabIds
        .map((id) => allDocs.find((d) => d.id === id))
        .filter((d): d is OfficeDocument => Boolean(d)),
    [openTabIds, allDocs]
  );

  const handleCloseTab = (docId: string) => {
    setOpenTabIds((prev) => {
      const next = prev.filter((id) => id !== docId);
      try {
        localStorage.setItem('vinaoffice_open_tabs_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      if (activeDocId === docId) {
        const remainingValid = next.filter((id) => allDocs.some((d) => d.id === id));
        setActiveDocId(remainingValid.length > 0 ? remainingValid[remainingValid.length - 1] : null);
      }
      return next;
    });
    if (splitDocId === docId) setSplitDocId(null);
  };

  const handleTogglePinTab = (docId: string) => {
    setPinnedTabIds((prev) => {
      const next = prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId];
      try {
        localStorage.setItem('vinaoffice_pinned_tabs_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // WPS Auto-Backup Vault: silent local recovery snapshot every 90s while editing
  useEffect(() => {
    if (!activeDoc) return;
    const id = window.setInterval(() => {
      void loadBackupVault().then((m) => m.saveBackupSnapshotToVault(activeDoc, 'auto'));
    }, 90_000);
    return () => window.clearInterval(id);
  }, [activeDoc]);

  const handleRestoreFromBackupVault = async (snap: LocalBackupSnapshot) => {
    const existing = allDocs.find((d) => d.id === snap.docId);
    if (existing) {
      setActiveDocId(existing.id);
      if (user) {
        const restored = { ...existing, payload: snap.payload, updatedAt: Date.now() };
        setCloudDocs((prev) => prev.map((d) => (d.id === restored.id ? restored : d)));
        if (isOnline) {
          updateCloudDocument(restored, user, restored.ownerId === user.uid).catch(() => undefined);
        }
      } else {
        setLocalDocs((prev) =>
          prev.map((d) => (d.id === existing.id ? { ...d, payload: snap.payload, updatedAt: Date.now() } : d))
        );
      }
      setLocalImportNotice(
        lang === 'vi' ? `Đã khôi phục "${snap.docTitle}" từ két sao lưu!` : `Restored "${snap.docTitle}"!`
      );
      window.setTimeout(() => setLocalImportNotice(null), 3500);
    } else {
      await handleCreateCustomDoc(snap.docType, `${snap.docTitle} (Khôi phục)`, snap.payload, 'Khôi phục Két Sao lưu');
    }
  };

  const handlePatchAnyDocPayload = (
    docId: string,
    nextPayload: WordPayload | ExcelPayload | PptPayload
  ) => {
    const existing = allDocs.find((d) => d.id === docId);
    if (!existing) return;
    const updated: OfficeDocument = { ...existing, payload: nextPayload, updatedAt: Date.now() };
    if (user) {
      setCloudDocs((prev) => prev.map((d) => (d.id === docId ? updated : d)));
      if (isOnline) {
        updateCloudDocument(updated, user, updated.ownerId === user.uid).catch(() => undefined);
      }
    } else {
      setLocalDocs((prev) => prev.map((d) => (d.id === docId ? updated : d)));
    }
  };

  const handleSyncVariablesAcrossWorkspace = (
    vars: LiveWorkspaceVariable[]
  ): { docsUpdated: number; replacements: number } => {
    let docsUpdated = 0;
    let replacements = 0;

    const replaceInText = (text: string): { next: string; count: number } => {
      let out = text;
      let count = 0;
      vars.forEach((v) => {
        const token = `{{${v.key}}}`;
        if (out.includes(token)) {
          const parts = out.split(token);
          count += parts.length - 1;
          out = parts.join(v.value);
        }
      });
      return { next: out, count };
    };

    const replaceInHtml = (html: string): { next: string; count: number } => {
      let out = html;
      let count = 0;
      vars.forEach((v) => {
        const safeVal = v.value.replace(/</g, '&lt;').replace(/>/g, '&gt;');
        // Update live data-vina-var spans first
        const spanRe = new RegExp(`(<span[^>]*data-vina-var="${v.key}"[^>]*>)([\\s\\S]*?)(</span>)`, 'gi');
        out = out.replace(spanRe, (_m, open, _old, close) => {
          count += 1;
          return `${open}${safeVal}${close}`;
        });
        // Replace raw {{KEY}} tokens with live tagged span so future syncs keep updating!
        const token = `{{${v.key}}}`;
        if (out.includes(token)) {
          const parts = out.split(token);
          count += parts.length - 1;
          out = parts.join(
            `<span data-vina-var="${v.key}" style="padding:1px 5px;border-radius:4px;background:#ecfeff;color:#0e7490;border:1px solid #a5f3fc;font-weight:600;">${safeVal}</span>`
          );
        }
      });
      return { next: out, count };
    };

    const updateDocList = (list: OfficeDocument[]): OfficeDocument[] =>
      list.map((doc) => {
        let docCount = 0;
        let nextPayload = doc.payload;
        if (doc.type === 'word') {
          const wp = doc.payload as WordPayload;
          const rMain = replaceInHtml(wp.html || '');
          docCount += rMain.count;
          const nextTabs = wp.docTabs?.map((tb) => {
            const rt = replaceInHtml(tb.html || '');
            docCount += rt.count;
            return rt.count > 0 ? { ...tb, html: rt.next } : tb;
          });
          if (docCount > 0) {
            nextPayload = { ...wp, html: rMain.next, ...(nextTabs ? { docTabs: nextTabs } : {}) };
          }
        } else if (doc.type === 'excel') {
          const ep = doc.payload as ExcelPayload;
          const nextSheets = ep.sheets.map((sh) => {
            let changed = false;
            const nextCells: Record<string, string> = {};
            for (const [k, val] of Object.entries(sh.cells)) {
              const r = replaceInText(val);
              if (r.count > 0) {
                docCount += r.count;
                changed = true;
                nextCells[k] = r.next;
              } else {
                nextCells[k] = val;
              }
            }
            return changed ? { ...sh, cells: nextCells } : sh;
          });
          if (docCount > 0) nextPayload = { ...ep, sheets: nextSheets };
        } else if (doc.type === 'ppt') {
          const pp = doc.payload as PptPayload;
          const nextSlides = pp.slides.map((sl) => ({
            ...sl,
            elements: sl.elements.map((el) => {
              const r1 = replaceInText(el.content || '');
              const r2 = el.subContent ? replaceInText(el.subContent) : { next: '', count: 0 };
              docCount += r1.count + r2.count;
              if (r1.count + r2.count === 0) return el;
              return { ...el, content: r1.next, ...(el.subContent ? { subContent: r2.next } : {}) };
            }),
          }));
          if (docCount > 0) nextPayload = { ...pp, slides: nextSlides };
        }

        if (docCount > 0) {
          docsUpdated += 1;
          replacements += docCount;
          const updated = { ...doc, payload: nextPayload, updatedAt: Date.now() };
          if (user && isOnline && doc.isCloudSynced) {
            updateCloudDocument(updated, user, updated.ownerId === user.uid).catch(() => undefined);
          }
          return updated;
        }
        return doc;
      });

    if (user) {
      setCloudDocs((prev) => updateDocList(prev));
    } else {
      setLocalDocs((prev) => updateDocList(prev));
    }

    return { docsUpdated, replacements };
  };

  const sharedQuickModals = (
    <Suspense fallback={null}>
      <input
        ref={localFileInputRef}
        type="file"
        accept=".docx,.doc,.pdf,.html,.htm,.md,.markdown,.txt,.xlsx,.xls,.csv,.pptx,.json"
        onChange={handleOpenLocalFileChange}
        className="hidden"
      />

      {localImportNotice && (
        <div className="fixed bottom-4 left-4 z-50 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold shadow-xl flex items-center gap-2">
          <FolderUp className="w-3.5 h-3.5 shrink-0" />
          <span>{localImportNotice}</span>
        </div>
      )}

      {showReminderNotesModal && (
        <ScheduleReminderNotesModal
          lang={lang}
          onClose={() => setShowReminderNotesModal(false)}
          onExportToWord={(docTitle, html) =>
            handleCreateCustomDoc(
              'word',
              docTitle,
              {
                html,
                fontFamily: 'Times New Roman',
                pageSize: 'A4',
                margins: 'vn_official',
                orientation: 'portrait',
                lineSpacing: 1.5,
                showPageNumbers: true,
                zoom: 100,
              },
              'Nhắc lịch & Ghi chú'
            )
          }
        />
      )}

      {dueReminder && (
        <DueReminderToastBanner
          lang={lang}
          reminder={dueReminder}
          onSnooze={() => snoozeDue(10)}
          onDismiss={dismissDue}
        />
      )}

      <EyeCareScreenOverlay active={eyeCare.eyeCareOn} />
      {eyeCare.breakDue && <EyeRestBreakBanner lang={lang} onDismiss={eyeCare.dismissBreak} />}

      {showWpsPdfStudio && (
        <WpsPdfStudioModal
          lang={lang}
          onCreateWordDoc={(docTitle, wordPayload, folder) =>
            handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'VinaPDF Studio')
          }
          onCreateExcelDoc={(sheetTitle, excelPayload, folder) =>
            handleCreateCustomDoc('excel', sheetTitle, excelPayload, folder || 'VinaPDF Studio')
          }
          onClose={() => setShowWpsPdfStudio(false)}
        />
      )}

      {showBackupVault && (
        <WpsAutoBackupVaultModal
          lang={lang}
          activeDoc={activeDoc}
          onRestoreSnapshot={handleRestoreFromBackupVault}
          onManualBackupNow={() => {
            if (activeDoc) {
              void loadBackupVault().then((m) => m.saveBackupSnapshotToVault(activeDoc, 'manual'));
            }
          }}
          onClose={() => setShowBackupVault(false)}
        />
      )}

      {showFillableFormModal && (
        <OnlyOfficeFillableFormModal
          lang={lang}
          onCreateWordDoc={(docTitle, wordPayload, folder) =>
            handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'Biểu mẫu Khóa khung')
          }
          onClose={() => setShowFillableFormModal(false)}
        />
      )}

      {showMasterDocModal && (
        <MasterDocumentBuilderModal
          lang={lang}
          allDocs={allDocs}
          onCreateMasterWordDoc={(docTitle, wordPayload) =>
            handleCreateCustomDoc('word', docTitle, wordPayload, 'Master Document')
          }
          onClose={() => setShowMasterDocModal(false)}
        />
      )}

      {showLiveVarsModal && (
        <LiveVariablesSsoTModal
          lang={lang}
          allDocs={allDocs}
          onSyncVariablesAcrossWorkspace={handleSyncVariablesAcrossWorkspace}
          onClose={() => setShowLiveVarsModal(false)}
        />
      )}

      {showInvoiceStudioModal && (
        <VinaInvoiceStudioModal
          lang={lang}
          onCreateWordDoc={(docTitle, wordPayload, folder) =>
            handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'Hóa đơn & Báo giá')
          }
          onCreateExcelDoc={(docTitle, excelPayload, folder) =>
            handleCreateCustomDoc('excel', docTitle, excelPayload, folder || 'Hóa đơn & Báo giá')
          }
          onClose={() => setShowInvoiceStudioModal(false)}
        />
      )}

      {showBatchStampModal && (
        <BatchStampAndSealModal
          lang={lang}
          onClose={() => setShowBatchStampModal(false)}
        />
      )}

      {showClientESignModal && (
        <ClientESignPortalModal
          lang={lang}
          allDocs={allDocs}
          onCreateWordDoc={(docTitle, wordPayload, folder) =>
            handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'Hợp đồng Đã ký')
          }
          onClose={() => setShowClientESignModal(false)}
        />
      )}

      {showContractCrossCheckModal && (
        <ContractCrossCheckModal
          lang={lang}
          allDocs={allDocs}
          onCreateWordDoc={(docTitle, wordPayload, folder) =>
            handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'Rà soát Pháp chế')
          }
          onClose={() => setShowContractCrossCheckModal(false)}
        />
      )}

      {showBatchFileLabModal && (
        <BatchFileLabModal
          lang={lang}
          onClose={() => setShowBatchFileLabModal(false)}
        />
      )}

      {showMiniWikiModal && (
        <MiniWikiPublishModal
          lang={lang}
          allDocs={allDocs}
          onClose={() => setShowMiniWikiModal(false)}
        />
      )}

      {showVinaRedactModal && (
        <VinaRedactProModal
          lang={lang}
          onClose={() => setShowVinaRedactModal(false)}
        />
      )}

      {showBankReconcileModal && (
        <VinaBankReconcileModal
          lang={lang}
          onCreateExcelDoc={(docTitle, excelPayload, folder) =>
            handleCreateCustomDoc('excel', docTitle, excelPayload, folder || 'Kế toán & Đối soát')
          }
          onClose={() => setShowBankReconcileModal(false)}
        />
      )}

      {showExcelSplitterModal && (
        <VinaExcelSplitterModal
          lang={lang}
          onClose={() => setShowExcelSplitterModal(false)}
        />
      )}

      {showBrandCardModal && (
        <VinaBrandCardModal
          lang={lang}
          onClose={() => setShowBrandCardModal(false)}
        />
      )}

      {showCaptureStudioModal && (
        <VinaCaptureStudioModal
          lang={lang}
          onCreateWordDoc={(docTitle, wordPayload, folder) =>
            handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'Biên bản & Ghi chú')
          }
          onClose={() => setShowCaptureStudioModal(false)}
        />
      )}

      {showShiftOtModal && (
        <VinaShiftOtModal
          lang={lang}
          onCreateExcelDoc={(docTitle, excelPayload, folder) =>
            handleCreateCustomDoc('excel', docTitle, excelPayload, folder || 'Nhân sự & Tiền lương')
          }
          onClose={() => setShowShiftOtModal(false)}
        />
      )}

      {showVinaAutomateModal && (
        <VinaAutomateModal
          lang={lang}
          onCreateWordDoc={(docTitle, wordPayload, folder) =>
            handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'VinaAutomate')
          }
          onCreateExcelDoc={(docTitle, excelPayload, folder) =>
            handleCreateCustomDoc('excel', docTitle, excelPayload, folder || 'VinaAutomate')
          }
          onClose={() => setShowVinaAutomateModal(false)}
        />
      )}

      {showVinaOcrTableModal && (
        <VinaOcrTableModal
          lang={lang}
          onCreateExcelDoc={(docTitle, excelPayload, folder) =>
            handleCreateCustomDoc('excel', docTitle, excelPayload, folder || 'VinaOCR · Trích xuất')
          }
          onCreateWordDoc={(docTitle, wordPayload, folder) =>
            handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'VinaOCR · Trích xuất')
          }
          onClose={() => setShowVinaOcrTableModal(false)}
        />
      )}

      {showVinaTaskHubModal && (
        <VinaTaskHubModal
          lang={lang}
          officeDocs={allDocs}
          onCreateWordDoc={(docTitle, wordPayload, folder) =>
            handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'VinaTask · Báo cáo')
          }
          onCreateExcelDoc={(docTitle, excelPayload, folder) =>
            handleCreateCustomDoc('excel', docTitle, excelPayload, folder || 'VinaTask · Sprint')
          }
          onClose={() => setShowVinaTaskHubModal(false)}
        />
      )}

      {showVinaBrandKitModal && (
        <VinaBrandKitModal
          lang={lang}
          onCreateWordDoc={(docTitle, wordPayload, folder) =>
            handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'Brand Kit · Tài liệu')
          }
          onCreatePptDoc={(docTitle, pptPayload, folder) =>
            handleCreateCustomDoc('ppt', docTitle, pptPayload, folder || 'Brand Kit · Trình chiếu')
          }
          onClose={() => setShowVinaBrandKitModal(false)}
        />
      )}

      {showVinaBatchSignZipModal && (
        <VinaBatchSignZipModal
          lang={lang}
          officeDocs={allDocs}
          onCreateWordDoc={(docTitle, wordPayload, folder) =>
            handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'VinaSign')
          }
          onClose={() => setShowVinaBatchSignZipModal(false)}
        />
      )}

      {showVinaVaultSearchModal && (
        <VinaVaultSearchModal
          lang={lang}
          officeDocs={allDocs}
          onOpenDoc={(docId) => setActiveDocId(docId)}
          onLaunchTool={(toolId) => handleLaunchUnifiedTool(toolId)}
          onClose={() => setShowVinaVaultSearchModal(false)}
        />
      )}

      {showVinaMeetNotesModal && (
        <VinaMeetNotesModal
          lang={lang}
          onCreateWordDoc={(docTitle, wordPayload, folder) =>
            handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'Biên bản họp')
          }
          onOpenVinaTask={() => {
            setShowVinaMeetNotesModal(false);
            setShowVinaTaskHubModal(true);
          }}
          onClose={() => setShowVinaMeetNotesModal(false)}
        />
      )}

      {showVinaExpiryAlertsModal && (
        <VinaExpiryAlertsModal
          lang={lang}
          officeDocs={allDocs}
          onCreateWordDoc={(docTitle, wordPayload, folder) =>
            handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'Quản trị Hạn')
          }
          onCreateExcelDoc={(docTitle, excelPayload, folder) =>
            handleCreateCustomDoc('excel', docTitle, excelPayload, folder || 'Quản trị Hạn')
          }
          onClose={() => setShowVinaExpiryAlertsModal(false)}
        />
      )}

      {showVinaFinSlideModal && (
        <VinaFinSlideModal
          lang={lang}
          officeDocs={allDocs}
          onCreatePptDoc={(docTitle, pptPayload, folder) =>
            handleCreateCustomDoc('ppt', docTitle, pptPayload, folder || 'Báo cáo Ban Giám đốc')
          }
          onCreateWordDoc={(docTitle, wordPayload, folder) =>
            handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'Báo cáo Ban Giám đốc')
          }
          onClose={() => setShowVinaFinSlideModal(false)}
        />
      )}

      {showVinaPhotoLabModal && (
        <VinaOfficePhotoLabModal
          lang={lang}
          onClose={() => setShowVinaPhotoLabModal(false)}
        />
      )}

      {showVinaBoardModal && (
        <VinaBoardModal
          lang={lang}
          onCreatePptDoc={(docTitle, pptPayload, folder) =>
            handleCreateCustomDoc('ppt', docTitle, pptPayload, folder || 'VinaBoard')
          }
          onOpenVinaTask={() => {
            setShowVinaBoardModal(false);
            setShowVinaTaskHubModal(true);
          }}
          onClose={() => setShowVinaBoardModal(false)}
        />
      )}

      {showVinaCrmMiniModal && (
        <VinaCrmMiniModal
          lang={lang}
          officeDocs={allDocs}
          onCreateWordDoc={(docTitle, wordPayload, folder) =>
            handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'VinaCRM')
          }
          onCreateExcelDoc={(docTitle, excelPayload, folder) =>
            handleCreateCustomDoc('excel', docTitle, excelPayload, folder || 'VinaCRM')
          }
          onOpenDoc={(docId) => setActiveDocId(docId)}
          onClose={() => setShowVinaCrmMiniModal(false)}
        />
      )}

      {showVinaPayrollStudioModal && (
        <VinaPayrollStudioModal
          lang={lang}
          onCreateExcelDoc={(docTitle, excelPayload, folder) =>
            handleCreateCustomDoc('excel', docTitle, excelPayload, folder || 'Lương & BHXH')
          }
          onClose={() => setShowVinaPayrollStudioModal(false)}
        />
      )}

      {showVinaCashflowModal && (
        <VinaCashflowModal
          lang={lang}
          onCreateExcelDoc={(docTitle, excelPayload, folder) =>
            handleCreateCustomDoc('excel', docTitle, excelPayload, folder || 'Sổ Quỹ SME')
          }
          onClose={() => setShowVinaCashflowModal(false)}
        />
      )}

      {/* Live Template Preview Modal */}
      {previewTemplate && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          onClick={() => setPreviewTemplate(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                  <span>{docAccent(previewTemplate.docType).label}</span>
                  <span aria-hidden="true">·</span>
                  <span>{previewTemplate.categoryLabel}</span>
                </div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                  {previewTemplate.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewTemplate(null)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-50 dark:bg-slate-950/60 space-y-4">
              {previewTemplate.previewImage && (
                <div className="h-44 sm:h-52 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white">
                  <img
                    src={previewTemplate.previewImage}
                    alt={previewTemplate.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {previewTemplate.subtitle}
                {previewTemplate.visualHighlights ? ` — ${previewTemplate.visualHighlights}` : ''}
              </p>

              {previewTemplate.docType === 'word' && (() => {
                const wp = previewTemplate.buildPayload() as WordPayload;
                return (
                  <div className="bg-white text-slate-900 rounded-xl border border-slate-200 shadow-xs p-5 sm:p-7 max-h-[420px] overflow-y-auto word-editor-canvas text-xs">
                    <div dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(wp.html) }} />
                  </div>
                );
              })()}

              {previewTemplate.docType === 'excel' && (() => {
                const ep = previewTemplate.buildPayload() as ExcelPayload;
                const sh = ep.sheets[0];
                const cols = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
                const rows = Array.from({ length: 10 }, (_, i) => i + 1);
                return (
                  <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
                    <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                      Sheet: {sh?.name || 'Trang tính 1'} ({ep.sheets.length} sheet · Công thức tự động)
                    </div>
                    <table className="w-full text-[11px] border-collapse">
                      <thead>
                        <tr className="bg-slate-100 dark:bg-slate-800">
                          <th className="border border-slate-200 dark:border-slate-700 px-2 py-1 text-slate-500 w-8">#</th>
                          {cols.map((c) => (
                            <th key={c} className="border border-slate-200 dark:border-slate-700 px-2 py-1 text-slate-600 dark:text-slate-300 font-semibold">
                              {c}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r) => (
                          <tr key={r}>
                            <td className="border border-slate-200 dark:border-slate-700 px-2 py-1 text-center text-slate-400 font-mono">{r}</td>
                            {cols.map((c) => {
                              const val = sh?.cells[`${c}${r}`] ?? '';
                              return (
                                <td key={c} className="border border-slate-200 dark:border-slate-700 px-2 py-1 text-slate-700 dark:text-slate-200 truncate max-w-[140px]">
                                  {val}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })()}

              {previewTemplate.docType === 'ppt' && (() => {
                const pp = previewTemplate.buildPayload() as PptPayload;
                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {pp.slides.map((sl, idx) => (
                      <div
                        key={sl.id}
                        className="rounded-xl p-4 border border-slate-200 dark:border-slate-700 shadow-2xs space-y-1.5"
                        style={{ backgroundColor: sl.bgOverride || '#ffffff' }}
                      >
                        <div className="text-[10px] font-bold uppercase tracking-wider opacity-60 text-slate-500">
                          Slide {idx + 1} / {pp.slides.length} · {sl.title}
                        </div>
                        <div className="space-y-1">
                          {sl.elements.slice(0, 3).map((el) => (
                            <div
                              key={el.id}
                              className="text-xs leading-snug line-clamp-2"
                              style={{ color: el.color || '#0f172a', fontWeight: el.bold ? 700 : 400 }}
                            >
                              {el.content || el.type}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPreviewTemplate(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {lang === 'vi' ? 'Đóng' : 'Close'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const chosen = previewTemplate;
                  setPreviewTemplate(null);
                  handleCreateFromTemplate(chosen);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{lang === 'vi' ? 'Sử dụng mẫu này ngay' : 'Use This Template'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {showCommandPalette && (
        <GlobalCommandPaletteModal
          lang={lang}
          docs={allDocs}
          actions={commandPaletteActions}
          onOpenDoc={(docId) => setActiveDocId(docId)}
          onClose={() => setShowCommandPalette(false)}
        />
      )}

      {proOfficeModal === 'voice_form' && (
        <VoiceToFormModal
          lang={lang}
          onClose={() => setProOfficeModal(null)}
          onCreateWordDoc={(docTitle, wordPayload, folder) =>
            handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'Biểu mẫu Giọng nói')
          }
        />
      )}

      {proOfficeModal === 'bilingual_contract' && (
        <BilingualContractModal
          lang={lang}
          docs={allDocs}
          onClose={() => setProOfficeModal(null)}
          onCreateWordDoc={(docTitle, wordPayload, folder) =>
            handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'Hợp đồng Song ngữ')
          }
        />
      )}

      {proOfficeModal === 'pdf_binder' && (
        <PdfBinderModal
          lang={lang}
          docs={allDocs}
          onClose={() => setProOfficeModal(null)}
        />
      )}

      {proOfficeModal === 'vn_calculators' && (
        <VnOfficeCalculatorsHubModal
          lang={lang}
          onClose={() => setProOfficeModal(null)}
          onCreateWordDoc={(docTitle, wordPayload, folder) =>
            handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'Tính toán Văn phòng')
          }
          onCreateExcelDoc={(sheetTitle, excelPayload, folder) =>
            handleCreateCustomDoc('excel', sheetTitle, excelPayload, folder || 'Tính toán Văn phòng')
          }
        />
      )}

      {proOfficeModal === 'dispatch_ledger' && (
        <DispatchNumberLedgerModal
          lang={lang}
          onClose={() => setProOfficeModal(null)}
          onInsertHtml={(html) => {
            handleCreateCustomDoc(
              'word',
              lang === 'vi' ? 'Văn bản có Quốc hiệu & Số hiệu NĐ 30' : 'Official Document Header',
              { ...createBlankWordPayload(), html },
              'Sổ Công văn'
            );
            setProOfficeModal(null);
          }}
          onExportToVinaSheet={(sheetTitle, excelPayload) => {
            handleCreateCustomDoc('excel', sheetTitle, excelPayload, 'Sổ Công văn');
            setProOfficeModal(null);
          }}
        />
      )}

      {proOfficeModal === 'text_cleaner' && (
        <SmartPasteTextCleanerModal
          lang={lang}
          onClose={() => setProOfficeModal(null)}
          onInsertHtml={(html) => {
            handleCreateCustomDoc(
              'word',
              lang === 'vi' ? 'Văn bản đã Làm sạch Chuẩn' : 'Cleaned Document',
              { ...createBlankWordPayload(), html },
              'Làm sạch Văn bản'
            );
            setProOfficeModal(null);
          }}
        />
      )}

      {proOfficeModal === 'vendor_quote' && (
        <VendorQuoteCompareModal
          lang={lang}
          onClose={() => setProOfficeModal(null)}
          onCreateWordDoc={(docTitle, wordPayload, folder) => {
            handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'Mua sắm & Báo giá');
            setProOfficeModal(null);
          }}
          onCreateExcelDoc={(sheetTitle, excelPayload, folder) => {
            handleCreateCustomDoc('excel', sheetTitle, excelPayload, folder || 'Mua sắm & Báo giá');
            setProOfficeModal(null);
          }}
        />
      )}

      {proOfficeModal === 'pdf_toolkit' && (
        <PdfToolkitModal lang={lang} onClose={() => setProOfficeModal(null)} />
      )}

      {proOfficeModal === 'payment_voucher' && (
        <PaymentVoucherVietQrModal
          lang={lang}
          onClose={() => setProOfficeModal(null)}
          onCreateWordDoc={(docTitle, wordPayload, folder) => {
            handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'Phiếu Thu Chi & VietQR');
            setProOfficeModal(null);
          }}
        />
      )}

      {proOfficeModal === 'office_labels' && (
        <OfficeLabelsAndAssetQrModal
          lang={lang}
          docs={allDocs}
          onClose={() => setProOfficeModal(null)}
          onCreateWordDoc={(docTitle, wordPayload, folder) => {
            handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'Thẻ tên & Tem QR');
            setProOfficeModal(null);
          }}
        />
      )}

      {proOfficeModal === 'mini_form' && (
        <OfficeMiniFormBuilderModal
          lang={lang}
          onClose={() => setProOfficeModal(null)}
          onCreateExcelDoc={(sheetTitle, excelPayload, folder) => {
            handleCreateCustomDoc('excel', sheetTitle, excelPayload, folder || 'Biểu mẫu Khảo sát');
            setProOfficeModal(null);
          }}
          onCreateWordDoc={(docTitle, wordPayload, folder) => {
            handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'Biểu mẫu Khảo sát');
            setProOfficeModal(null);
          }}
        />
      )}

      {proOfficeModal === 'chat_to_action' && (
        <ChatToActionBriefModal
          lang={lang}
          onClose={() => setProOfficeModal(null)}
          onCreateWordDoc={(docTitle, wordPayload, folder) => {
            handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'Biên bản Chốt việc');
            setProOfficeModal(null);
          }}
          onCreateExcelDoc={(sheetTitle, excelPayload, folder) => {
            handleCreateCustomDoc('excel', sheetTitle, excelPayload, folder || 'Biên bản Chốt việc');
            setProOfficeModal(null);
          }}
        />
      )}

      {proOfficeModal === 'sales_quote' && (
        <SalesQuotationBuilderModal
          lang={lang}
          onClose={() => setProOfficeModal(null)}
          onCreateWordDoc={(docTitle, wordPayload, folder) => {
            handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'Báo giá Bán hàng');
            setProOfficeModal(null);
          }}
          onCreateExcelDoc={(sheetTitle, excelPayload, folder) => {
            handleCreateCustomDoc('excel', sheetTitle, excelPayload, folder || 'Báo giá Bán hàng');
            setProOfficeModal(null);
          }}
        />
      )}

      {proOfficeModal === 'business_trip' && (
        <BusinessTripOrderModal
          lang={lang}
          onClose={() => setProOfficeModal(null)}
          onCreateWordDoc={(docTitle, wordPayload, folder) => {
            handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'Quyết định Công tác');
            setProOfficeModal(null);
          }}
          onCreateExcelDoc={(sheetTitle, excelPayload, folder) => {
            handleCreateCustomDoc('excel', sheetTitle, excelPayload, folder || 'Công tác phí');
            setProOfficeModal(null);
          }}
        />
      )}

      {proOfficeModal === 'handover_protocol' && (
        <HandoverProtocolModal
          lang={lang}
          onClose={() => setProOfficeModal(null)}
          onCreateWordDoc={(docTitle, wordPayload, folder) => {
            handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'Hành chính Nhân sự');
            setProOfficeModal(null);
          }}
          onCreateExcelDoc={(sheetTitle, excelPayload, folder) => {
            handleCreateCustomDoc('excel', sheetTitle, excelPayload, folder || 'Hành chính Nhân sự');
            setProOfficeModal(null);
          }}
        />
      )}

      {proOfficeModal === 'org_raci' && (
        <OrgChartAndRaciModal
          lang={lang}
          onClose={() => setProOfficeModal(null)}
          onCreateWordDoc={(docTitle, wordPayload, folder) => {
            handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'Quản trị & Tổ chức');
            setProOfficeModal(null);
          }}
          onCreateExcelDoc={(sheetTitle, excelPayload, folder) => {
            handleCreateCustomDoc('excel', sheetTitle, excelPayload, folder || 'Quản trị Dự án');
            setProOfficeModal(null);
          }}
        />
      )}

      {proOfficeModal === 'data_cleaner' && (
        <SheetDataCleanerModal
          lang={lang}
          docs={allDocs}
          onClose={() => setProOfficeModal(null)}
          onCreateExcelDoc={(sheetTitle, excelPayload, folder) => {
            handleCreateCustomDoc('excel', sheetTitle, excelPayload, folder || 'Dữ liệu Chuẩn hóa');
            setProOfficeModal(null);
          }}
        />
      )}

      {proOfficeModal === 'fct_calc' && (
        <FctDiscountUnitCalcModal
          lang={lang}
          onClose={() => setProOfficeModal(null)}
          onCreateWordDoc={(docTitle, wordPayload, folder) => {
            handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'Tính toán Văn phòng');
            setProOfficeModal(null);
          }}
          onCreateExcelDoc={(sheetTitle, excelPayload, folder) => {
            handleCreateCustomDoc('excel', sheetTitle, excelPayload, folder || 'Kế toán Thuế');
            setProOfficeModal(null);
          }}
        />
      )}

      {proOfficeModal === 'weekly_report' && (
        <WeeklyToMonthlyReportModal
          lang={lang}
          onClose={() => setProOfficeModal(null)}
          onCreateWordDoc={(docTitle, wordPayload, folder) => {
            handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'Báo cáo Định kỳ');
            setProOfficeModal(null);
          }}
        />
      )}

      {proOfficeModal === 'vn_encoding' && (
        <VnEncodingConverterModal
          lang={lang}
          onClose={() => setProOfficeModal(null)}
          onInsertHtml={(html, docTitle) => {
            handleCreateCustomDoc(
              'word',
              docTitle || (lang === 'vi' ? 'Văn bản đã chuyển mã Unicode' : 'Converted Unicode Document'),
              { ...createBlankWordPayload(), html },
              'Chuyển mã Font VN'
            );
            setProOfficeModal(null);
          }}
        />
      )}

      {proOfficeModal === 'clause_library' && (
        <ClauseSnippetLibraryModal
          lang={lang}
          onClose={() => setProOfficeModal(null)}
          onInsertHtml={(html, docTitle) => {
            handleCreateCustomDoc(
              'word',
              docTitle || (lang === 'vi' ? 'Điều khoản Hợp đồng Mẫu' : 'Contract Clause'),
              { ...createBlankWordPayload(), html },
              'Thư viện Điều khoản'
            );
            setProOfficeModal(null);
          }}
        />
      )}

      {proOfficeModal === 'gantt_pro' && (
        <GanttTimelineProModal
          lang={lang}
          onClose={() => setProOfficeModal(null)}
          onInsertHtml={(html, docTitle) => {
            handleCreateCustomDoc(
              'word',
              docTitle || 'Tiến độ Dự án Gantt',
              { ...createBlankWordPayload(), html },
              'Quản lý Dự án'
            );
            setProOfficeModal(null);
          }}
          onExportSheet={(sheetTitle, headers, rows) => {
            const cells: Record<string, string> = {};
            const styles: ExcelPayload['sheets'][number]['styles'] = {};
            headers.forEach((h, cIdx) => {
              const col = String.fromCharCode(65 + cIdx);
              cells[`${col}1`] = h;
              styles[`${col}1`] = { bold: true, bg: '#eff6ff', color: '#1e3a8a', align: 'center' };
            });
            rows.forEach((row, rIdx) => {
              row.forEach((val, cIdx) => {
                const col = String.fromCharCode(65 + cIdx);
                cells[`${col}${rIdx + 2}`] = val;
              });
            });
            const sid = `sheet_gantt_${Date.now()}`;
            handleCreateCustomDoc(
              'excel',
              sheetTitle,
              {
                activeSheetId: sid,
                sheets: [{ id: sid, name: 'Gantt Pro', cells, styles, freezeRow1: true, colCount: Math.max(8, headers.length) }],
              },
              'Quản lý Dự án'
            );
            setProOfficeModal(null);
          }}
        />
      )}

      {proOfficeModal === 'debt_reminder' && (
        <DebtReminderVietQrModal
          lang={lang}
          onClose={() => setProOfficeModal(null)}
          onInsertHtml={(html, docTitle) => {
            handleCreateCustomDoc(
              'word',
              docTitle || 'Thông báo Đối chiếu Công nợ',
              { ...createBlankWordPayload(), html },
              'Công nợ & VietQR'
            );
            setProOfficeModal(null);
          }}
        />
      )}

      {proOfficeModal === 'money_loan_pro' && (
        <MoneyWordsAndLoanProModal
          lang={lang}
          onClose={() => setProOfficeModal(null)}
          onInsertHtml={(html, docTitle) => {
            handleCreateCustomDoc(
              'word',
              docTitle || 'Bảng Đọc số tiền & Lịch trả nợ',
              { ...createBlankWordPayload(), html },
              'Tài chính & Kế toán'
            );
            setProOfficeModal(null);
          }}
          onExportSheet={(sheetTitle, headers, rows) => {
            const cells: Record<string, string> = {};
            const styles: ExcelPayload['sheets'][number]['styles'] = {};
            headers.forEach((h, cIdx) => {
              const col = String.fromCharCode(65 + cIdx);
              cells[`${col}1`] = h;
              styles[`${col}1`] = { bold: true, bg: '#ecfdf5', color: '#065f46', align: 'center' };
            });
            rows.forEach((row, rIdx) => {
              row.forEach((val, cIdx) => {
                const col = String.fromCharCode(65 + cIdx);
                cells[`${col}${rIdx + 2}`] = val;
              });
            });
            const sid = `sheet_loan_${Date.now()}`;
            handleCreateCustomDoc(
              'excel',
              sheetTitle,
              {
                activeSheetId: sid,
                sheets: [{ id: sid, name: 'Lịch trả nợ', cells, styles, freezeRow1: true, colCount: Math.max(8, headers.length) }],
              },
              'Tài chính & Kế toán'
            );
            setProOfficeModal(null);
          }}
        />
      )}
    </Suspense>
  );

  const handleLaunchUnifiedTool = (toolId: UnifiedOfficeToolId) => {
    if (toolId === 'command_palette') {
      setShowCommandPalette(true);
      return;
    }
    if (toolId === 'auto_meeting') {
      setHubAutomationModal('meeting');
      return;
    }
    if (toolId === 'auto_invoices') {
      setHubAutomationModal('invoices');
      return;
    }
    if (toolId === 'auto_profile') {
      setHubAutomationModal('profile');
      return;
    }
    if (toolId === 'reminder_notes') {
      setShowReminderNotesModal(true);
      return;
    }
    if (toolId === 'wps_pdf_studio') {
      setShowWpsPdfStudio(true);
      return;
    }
    if (toolId === 'backup_vault') {
      setShowBackupVault(true);
      return;
    }
    if (toolId === 'fillable_form') {
      setShowFillableFormModal(true);
      return;
    }
    if (toolId === 'master_doc') {
      setShowMasterDocModal(true);
      return;
    }
    if (toolId === 'live_vars_ssot') {
      setShowLiveVarsModal(true);
      return;
    }
    if (toolId === 'vina_invoice') {
      setShowInvoiceStudioModal(true);
      return;
    }
    if (toolId === 'batch_stamp_seal') {
      setShowBatchStampModal(true);
      return;
    }
    if (toolId === 'client_esign_portal') {
      setShowClientESignModal(true);
      return;
    }
    if (toolId === 'contract_crosscheck') {
      setShowContractCrossCheckModal(true);
      return;
    }
    if (toolId === 'batch_file_lab') {
      setShowBatchFileLabModal(true);
      return;
    }
    if (toolId === 'mini_wiki_publish') {
      setShowMiniWikiModal(true);
      return;
    }
    if (toolId === 'vina_redact') {
      setShowVinaRedactModal(true);
      return;
    }
    if (toolId === 'bank_reconcile') {
      setShowBankReconcileModal(true);
      return;
    }
    if (toolId === 'excel_splitter') {
      setShowExcelSplitterModal(true);
      return;
    }
    if (toolId === 'brand_card') {
      setShowBrandCardModal(true);
      return;
    }
    if (toolId === 'capture_studio') {
      setShowCaptureStudioModal(true);
      return;
    }
    if (toolId === 'shift_ot') {
      setShowShiftOtModal(true);
      return;
    }
    if (toolId === 'vina_snap') {
      setVinaBookTab('locket');
      setSection('vinabook');
      return;
    }
    if (toolId === 'vina_mood') {
      setVinaBookTab('setlog');
      setSection('vinabook');
      return;
    }
    if (toolId === 'vina_automate') {
      setShowVinaAutomateModal(true);
      return;
    }
    if (toolId === 'vina_ocr_table') {
      setShowVinaOcrTableModal(true);
      return;
    }
    if (toolId === 'vina_task_hub') {
      setShowVinaTaskHubModal(true);
      return;
    }
    if (toolId === 'vina_brand_kit') {
      setShowVinaBrandKitModal(true);
      return;
    }
    if (toolId === 'vina_batch_sign_zip') {
      setShowVinaBatchSignZipModal(true);
      return;
    }
    if (toolId === 'vina_vault_search') {
      setShowVinaVaultSearchModal(true);
      return;
    }
    if (toolId === 'vina_meet_notes') {
      setShowVinaMeetNotesModal(true);
      return;
    }
    if (toolId === 'vina_expiry_alerts') {
      setShowVinaExpiryAlertsModal(true);
      return;
    }
    if (toolId === 'vina_fin_slide') {
      setShowVinaFinSlideModal(true);
      return;
    }
    if (toolId === 'vina_photo_lab') {
      setShowVinaPhotoLabModal(true);
      return;
    }
    if (toolId === 'vina_board') {
      setShowVinaBoardModal(true);
      return;
    }
    if (toolId === 'vina_crm_mini') {
      setShowVinaCrmMiniModal(true);
      return;
    }
    if (toolId === 'vina_payroll_studio') {
      setShowVinaPayrollStudioModal(true);
      return;
    }
    if (toolId === 'vina_cashflow_sme') {
      setShowVinaCashflowModal(true);
      return;
    }
    setProOfficeModal(toolId);
  };

  const handleStartVinaCall = (
    target: { uid: string; name: string; avatar?: string },
    mode: 'audio' | 'video'
  ) => {
    if (!user) {
      void handleGoogleSignIn();
      return;
    }
    if (target.uid === user.uid) return;
    setOutgoingCall({
      id: `call_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      targetUid: target.uid,
      targetName: target.name,
      targetAvatar: target.avatar,
      mode,
    });
  };

  // System-Browser Google OAuth Handoff for Windows/macOS Desktop App (?desktop_auth_port=...&desktop_auth_state=...)
  if (desktopAuthParams) {
    return (
      <DesktopAuthHandoffScreen
        params={desktopAuthParams}
        lang={lang}
        brandLogoUrl={BRAND_LOGO_URL}
      />
    );
  }

  // Standalone Mobile Audience View for VinaSlide Live Poll & Q&A (?section=slide_poll&room=ROOM)
  if (slidePollRoom) {
    return (
      <VinaSlideAudiencePollPage
        roomId={slidePollRoom}
        onExit={() => {
          setSlidePollRoom('');
          try {
            const url = new URL(window.location.href);
            url.searchParams.delete('section');
            url.searchParams.delete('room');
            window.history.replaceState({}, '', url.toString());
          } catch {
            // ignore
          }
        }}
      />
    );
  }

  // Standalone Mobile Phone Remote Controller for VinaSlide Presenter Studio (?slideRemote=CODE)
  if (slideRemoteCode) {
    return (
      <VinaSlideRemoteController
        roomCode={slideRemoteCode}
        onExit={() => {
          setSlideRemoteCode('');
          try {
            const url = new URL(window.location.href);
            url.searchParams.delete('slideRemote');
            window.history.replaceState({}, '', url.toString());
          } catch {
            // ignore history error
          }
        }}
      />
    );
  }

  const persistentCallOverlay = (
    <Suspense fallback={null}>
      {(user || outgoingCall) && (!embeddedInErp || section === 'vinabook' || Boolean(outgoingCall)) && (
        <VinaCallOverlay
          key="vina-call-overlay-root"
          user={user}
          officeDocs={allDocs}
          outgoingRequest={outgoingCall}
          onClearOutgoing={() => setOutgoingCall(null)}
          onOpenDoc={(docId) => {
            setActiveDocId(docId);
          }}
          onNotify={(msg) => setShareToast(msg)}
        />
      )}
      {erpContext && showErpSyncModal && (
        <NexoErpSyncModal
          open={showErpSyncModal}
          onClose={() => setShowErpSyncModal(false)}
          lang={lang}
          erpContext={erpContext}
          allDocs={allDocs}
          activeDoc={activeDoc}
          onCreateOfficeDoc={handleCreateCustomDoc}
        />
      )}
    </Suspense>
  );

  // If a document is open, render the full-screen Office Studio Editor
  if (activeDoc) {
    const meta = docAccent(activeDoc.type);
    const TypeIconComp = meta.icon;

    const splitDoc = splitDocId ? allDocs.find((d) => d.id === splitDocId) || null : null;

    return (
      <>
      <div
        className={`${embeddedInErp ? 'h-[calc(100vh-4rem)]' : 'h-screen'} w-full max-w-full flex flex-col overflow-hidden ${
          eyeCare.eyeCareOn ? 'bg-[#EDF4DF] dark:bg-slate-950' : 'bg-slate-50 dark:bg-slate-950'
        }`}
      >
        {/* WPS All-in-One Multi-Document Tab Bar */}
        <WpsMultiTabBar
          lang={lang}
          openTabs={openTabDocs.length > 0 ? openTabDocs : [activeDoc]}
          activeDocId={activeDoc.id}
          pinnedTabIds={pinnedTabIds}
          splitDocId={splitDoc?.id || null}
          onSelectTab={async (docId) => {
            if (docId === activeDoc.id) return;
            await flushPendingCloudSave();
            setActiveDocId(docId);
          }}
          onCloseTab={handleCloseTab}
          onTogglePinTab={handleTogglePinTab}
          onToggleSplitView={(docId) => setSplitDocId(docId ?? null)}
          onCreateDoc={handleCreateDoc}
          onOpenLocalFile={triggerOpenLocalFile}
          onGoHome={async () => {
            await flushPendingCloudSave();
            setActiveDocId(null);
            setShowAiPanel(false);
            setCollabTab(null);
          }}
        />

        {/* Clean Single-Row Studio Header (Compact & Overflow-Safe on Mobile) */}
        <header className="no-print h-12 sm:h-14 px-2 sm:px-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 sm:gap-3 shrink-0 w-full max-w-full overflow-hidden">
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={async () => {
                await flushPendingCloudSave();
                setActiveDocId(null);
                setShowAiPanel(false);
                setCollabTab(null);
              }}
              className="p-1.5 sm:p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              title={t(lang, 'backToHub')}
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            <div className={`hidden sm:flex w-8 h-8 rounded-lg ${meta.bg} ${meta.color} items-center justify-center shrink-0`}>
              <TypeIconComp className="w-4 h-4" />
            </div>

            <div className="min-w-0 flex-1 max-w-md">
              <input
                value={activeDoc.title}
                onChange={(e) => mutateActiveDoc((d) => ({ ...d, title: e.target.value }))}
                className="w-full text-[13px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100 bg-transparent border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-blue-500 rounded px-1 sm:px-1.5 py-0.5 focus:outline-none truncate"
              />
              <div className="flex items-center gap-1.5 px-1 sm:px-1.5 text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 truncate">
                <span className={saveState === 'error' ? 'text-red-600 dark:text-red-400 font-semibold' : ''}>
                  {activeDoc.isCloudSynced
                    ? saveState === 'saving'
                      ? t(lang, 'syncing')
                      : saveState === 'error'
                      ? lang === 'vi'
                        ? 'Lỗi ghi nhận đám mây'
                        : 'Cloud sync failed'
                      : t(lang, 'cloudSynced')
                    : t(lang, 'localMode')}
                </span>
                {activeDoc.confidential && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-red-600 dark:text-red-400 font-medium">
                      {lang === 'vi' ? 'Mật' : 'Confidential'}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right Studio Actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Live Presence Avatars */}
            {collab.collaborators.length > 0 && (
              <div className="hidden lg:flex items-center -space-x-1.5 mr-2">
                {collab.collaborators.slice(0, 4).map((u) => (
                  <div
                    key={u.clientId}
                    title={`${u.name}${u.locationLabel ? ` (${u.locationLabel})` : ''}`}
                    className="w-7 h-7 rounded-full border-2 border-white dark:border-slate-900 text-[11px] font-bold text-white flex items-center justify-center"
                    style={{ backgroundColor: u.color }}
                  >
                    {u.name.slice(0, 1).toUpperCase()}
                  </div>
                ))}
              </div>
            )}

            {user && activeDoc.isCloudSynced && (
              <button
                type="button"
                onClick={() => mutateActiveDoc((d) => d, true)}
                className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{t(lang, 'saveNow')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={triggerOpenLocalFile}
              disabled={localImportBusy}
              className="hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap"
              title={lang === 'vi' ? 'Mở tài liệu từ máy tính (.docx, .xlsx, .pptx, .csv, .txt · Ctrl+O)' : 'Open file from computer (Ctrl+O)'}
            >
              <FolderUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{lang === 'vi' ? 'Mở tệp' : 'Open'}</span>
            </button>

            <WpsEyeCareControl
              lang={lang}
              eyeCareOn={eyeCare.eyeCareOn}
              timerActive={eyeCare.timerActive}
              intervalMins={eyeCare.intervalMins}
              secondsLeft={eyeCare.secondsLeft}
              onToggleEyeCare={eyeCare.toggleEyeCare}
              onToggleTimer={() => eyeCare.setTimerActive((v) => !v)}
              onChangeInterval={eyeCare.changeInterval}
              onResetTimer={eyeCare.resetTimer}
            />

            <button
              type="button"
              onClick={() => setShowBackupVault(true)}
              className="hidden lg:flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap"
              title={lang === 'vi' ? 'Két Sao lưu Tự động & Khôi phục (Backup Vault)' : 'Auto-Backup & Recovery Vault'}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setShowReminderNotesModal(true)}
              className="hidden md:flex items-center gap-1.5 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-amber-600 dark:text-amber-400 whitespace-nowrap"
              title={lang === 'vi' ? 'Nhắc lịch & Ghi chú nhanh' : 'Schedule Reminders & Notes'}
            >
              <AlarmClock className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setShowCommandPalette(true)}
              className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-800/80 hover:border-blue-400 text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap transition-colors"
              title={lang === 'vi' ? 'Bạn muốn làm gì? Mở Thanh lệnh nhanh (Ctrl + K)' : 'What do you want to do? (Ctrl + K)'}
            >
              <Search className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
              <span className="hidden xl:inline text-slate-500 dark:text-slate-400">
                {lang === 'vi' ? 'Bạn muốn làm gì?' : 'What to do?'}
              </span>
              <kbd className="hidden md:inline text-[10px] font-mono text-slate-500 px-1 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                Ctrl+K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowAiPanel((v) => !v);
                if (!showAiPanel) setCollabTab(null);
              }}
              className={`flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                showAiPanel
                  ? 'bg-blue-600 text-white'
                  : 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="sm:hidden">AI</span>
              <span className="hidden sm:inline">{t(lang, 'aiAssistant')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCollabTab(collabTab === 'comments' ? null : 'comments');
                setShowAiPanel(false);
              }}
              className={`hidden sm:flex p-2 rounded-lg transition-colors ${
                collabTab === 'comments'
                  ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title={t(lang, 'comments')}
            >
              <MessageSquare className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setCollabTab(collabTab === 'chat' ? null : 'chat');
                setShowAiPanel(false);
              }}
              className={`hidden md:flex p-2 rounded-lg transition-colors ${
                collabTab === 'chat'
                  ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title={t(lang, 'teamChat')}
            >
              <Users className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (!activeDoc) return;
                const nextTpl: SavedCustomTemplate = {
                  id: `my_tpl_${Date.now()}`,
                  docType: activeDoc.type,
                  title: activeDoc.title,
                  subtitle:
                    lang === 'vi'
                      ? `Mẫu cá nhân lưu từ ${activeDoc.type === 'word' ? 'VinaDoc' : activeDoc.type === 'excel' ? 'VinaSheet' : 'VinaSlide'} · ${new Date().toLocaleDateString('vi-VN')}`
                      : `Personal template saved on ${new Date().toLocaleDateString('en-US')}`,
                  createdAt: Date.now(),
                  payload: JSON.parse(JSON.stringify(activeDoc.payload)),
                };
                setCustomTemplates((prev) => {
                  const updated = [nextTpl, ...prev].slice(0, 40);
                  try {
                    localStorage.setItem(LOCAL_CUSTOM_TEMPLATES_KEY, JSON.stringify(updated));
                  } catch {
                    // ignore storage quota errors
                  }
                  return updated;
                });
                setTemplateSavedToast(true);
                setTimeout(() => setTemplateSavedToast(false), 2400);
              }}
              className={`hidden md:flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                templateSavedToast
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title={lang === 'vi' ? 'Lưu tài liệu này vào Kho mẫu của riêng tôi' : 'Save as personal template'}
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              <span>{templateSavedToast ? (lang === 'vi' ? 'Đã lưu mẫu!' : 'Saved!') : lang === 'vi' ? 'Lưu làm mẫu' : 'Save Template'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCollabTab(collabTab === 'history' ? null : 'history');
                setShowAiPanel(false);
              }}
              className={`hidden sm:flex p-2 rounded-lg transition-colors ${
                collabTab === 'history'
                  ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title={t(lang, 'history')}
            >
              <History className="w-4 h-4" />
            </button>

            {embeddedInErp && (
              <button
                type="button"
                onClick={() => setShowErpSyncModal(true)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-emerald-600 text-white text-xs font-semibold hover:opacity-95 whitespace-nowrap shadow-xs cursor-pointer"
                title="Đồng bộ 2 chiều tài liệu này với NEXO ERP"
              >
                <FolderSync className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Đồng bộ ERP</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowShareModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t(lang, 'share')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                flushPendingCloudSave();
                handleCloseTab(activeDoc.id);
              }}
              className="flex items-center justify-center p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-900 hover:bg-rose-600 hover:text-white shrink-0 transition-colors"
              title={lang === 'vi' ? 'Đóng tài liệu đang mở (giữ nguyên cửa sổ làm việc)' : 'Close current document tab'}
              aria-label={lang === 'vi' ? 'Đóng tài liệu đang mở' : 'Close current document tab'}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {/* Visible Cloud Sync Error Alert with Retry (Never silently fail!) */}
        {syncError && (
          <div className="no-print px-4 py-2 bg-red-50 dark:bg-red-950/60 border-b border-red-200 dark:border-red-900 text-red-700 dark:text-red-200 text-xs flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span className="truncate">{syncError}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => mutateActiveDoc((d) => d, true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-600 hover:bg-red-700 text-white font-semibold"
              >
                <RefreshCw className="w-3 h-3" />
                <span>{lang === 'vi' ? 'Thử lưu lại' : 'Retry'}</span>
              </button>
              <button
                type="button"
                onClick={() => setSyncError('')}
                className="p-1 rounded hover:bg-red-100 dark:hover:bg-red-900"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Active Editor Body + Optional Collab Drawer */}
        <div className="flex flex-1 min-h-0 overflow-hidden">
          {activeDoc.type === 'word' && (
            <WordEditor
              docId={activeDoc.id}
              title={activeDoc.title}
              payload={activeDoc.payload as WordPayload}
              confidential={activeDoc.confidential}
              collaboratorEmails={activeDoc.collaboratorEmails}
              currentUserName={user?.displayName || userProfile?.displayName || 'Thành viên VinaOffice'}
              currentUserEmail={user?.email || userProfile?.email || 'member@vinaoffice.vn'}
              lang={lang}
              allDocs={allDocs}
              excelDocs={allDocs.filter((d) => d.type === 'excel')}
              versions={versions}
              onCreateDoc={handleCreateDoc}
              onOpenDoc={(id) => setActiveDocId(id)}
              onSaveNow={() => mutateActiveDoc((d) => d, true)}
              onSaveAs={handleSaveAsDoc}
              onCreatePptDoc={handleCreatePptFromWord}
              onCreateExcelDoc={(t, p) => handleCreateCustomDoc('excel', t, p, 'Họp & Giao việc')}
              onCreateWordDoc={(t, p, f) => handleCreateCustomDoc('word', t, p, f || 'VinaDoc')}
              onChange={(next) => mutateActiveDoc((d) => ({ ...d, payload: next }))}
              onLocationChange={collab.sendLocation}
              showAiPanel={showAiPanel}
              onCloseAiPanel={() => setShowAiPanel(false)}
              eyeCareOn={eyeCare.eyeCareOn}
              onOpenVinaUltra={openVinaUltra}
              onClose={() => {
                flushPendingCloudSave();
                handleCloseTab(activeDoc.id);
              }}
              onShareLink={() =>
                void handleShareDeepLink({ section: 'word', doc: activeDoc.id }, activeDoc.title)
              }
            />
          )}

          {activeDoc.type === 'excel' && (
            <ExcelEditor
              title={activeDoc.title}
              payload={activeDoc.payload as ExcelPayload}
              lang={lang}
              allDocs={allDocs}
              onCreateDoc={handleCreateDoc}
              onOpenDoc={(id) => setActiveDocId(id)}
              onSaveNow={() => mutateActiveDoc((d) => d, true)}
              onSaveAs={handleSaveAsDoc}
              onCreateWordDoc={(t, p) => handleCreateCustomDoc('word', t, p, 'Báo cáo Phân tích')}
              onCreatePptDoc={(t, p) => handleCreateCustomDoc('ppt', t, p, 'Thuyết trình')}
              onChange={(next) => mutateActiveDoc((d) => ({ ...d, payload: next }))}
              onLocationChange={collab.sendLocation}
              showAiPanel={showAiPanel}
              onCloseAiPanel={() => setShowAiPanel(false)}
              onOpenVinaUltra={openVinaUltra}
              onClose={() => {
                flushPendingCloudSave();
                handleCloseTab(activeDoc.id);
              }}
              onShareLink={() =>
                void handleShareDeepLink({ section: 'excel', doc: activeDoc.id }, activeDoc.title)
              }
            />
          )}

          {activeDoc.type === 'ppt' && (
            <PowerPointEditor
              title={activeDoc.title}
              payload={activeDoc.payload as PptPayload}
              lang={lang}
              allDocs={allDocs}
              onCreateDoc={handleCreateDoc}
              onOpenDoc={(id) => setActiveDocId(id)}
              onCreateWordDoc={(t, p) => handleCreateCustomDoc('word', t, p, 'VinaSlide Xuất')}
              onSaveNow={() => mutateActiveDoc((d) => d, true)}
              onSaveAs={handleSaveAsDoc}
              onChange={(next) => mutateActiveDoc((d) => ({ ...d, payload: next }))}
              onLocationChange={collab.sendLocation}
              showAiPanel={showAiPanel}
              onCloseAiPanel={() => setShowAiPanel(false)}
              onOpenVinaUltra={openVinaUltra}
              onClose={() => {
                flushPendingCloudSave();
                handleCloseTab(activeDoc.id);
              }}
              onShareLink={() =>
                void handleShareDeepLink({ section: 'ppt', doc: activeDoc.id }, activeDoc.title)
              }
            />
          )}

          {splitDoc && (
            <WpsSplitDocumentPane
              lang={lang}
              doc={splitDoc}
              allDocs={allDocs}
              onChangeDoc={(id) => setSplitDocId(id)}
              onPromoteToMain={(id) => {
                setSplitDocId(activeDoc.id);
                setActiveDocId(id);
              }}
              onClose={() => setSplitDocId(null)}
            />
          )}

          {collabTab && (
            <Suspense fallback={null}>
              <CollabDrawer
                tab={collabTab}
                lang={lang}
                comments={comments}
                versions={versions}
                collaborators={collab.collaborators}
                chatMessages={collab.chatMessages}
                wsConnected={collab.connected}
                onAddComment={handleAddComment}
                onToggleComment={handleToggleComment}
                onDeleteComment={handleDeleteComment}
                onSaveVersion={handleSaveVersion}
                onRestoreVersion={handleRestoreVersion}
                onSendChat={collab.sendChatMessage}
                onChangeTab={setCollabTab}
                onClose={() => setCollabTab(null)}
              />
            </Suspense>
          )}

          <WorkspaceRightSidePanel
            lang={lang}
            isOnline={isOnline}
            allDocs={allDocs}
            activeDoc={activeDoc}
            offlineQueue={offlineQueue}
            onFlushOfflineQueue={handleFlushOfflineQueue}
            onOpenDoc={(id) => setActiveDocId(id)}
            onSyncAllCrossLinks={handleSyncAllCrossLinks}
            onCreateMeetingMinutes={() => setHubAutomationModal('meeting')}
          />
        </div>

        {showShareModal && (
          <Suspense fallback={null}>
            <ShareModal
              doc={activeDoc}
              lang={lang}
              onUpdateShare={(patch) => {
                mutateActiveDoc((d) => ({ ...d, ...patch }), true);
                recordAudit(activeDoc.title, lang === 'vi' ? 'Cập nhật phân quyền chia sẻ' : 'Updated sharing policy');
              }}
              onClose={() => setShowShareModal(false)}
            />
          </Suspense>
        )}

        {sharedQuickModals}
        <OfflineIndicator lang={lang} />
      </div>
      {persistentCallOverlay}
      </>
    );
  }

  // Standalone Full-Bleed Sales & Product Introduction Page (Default Landing Entry)
  if (section === 'landing') {
    const enterWorkspace = (
      email?: string,
      templateId?: string,
      sourceOverride?: 'landing_hero' | 'landing_modal' | 'landing_template' | 'workspace_prompt'
    ) => {
      const cleanedEmail = (email || '').trim();
      if (cleanedEmail) {
        if (cleanedEmail !== trialEmail) {
          setTrialEmail(cleanedEmail);
          try {
            localStorage.setItem('vinaoffice_trial_email', cleanedEmail);
          } catch {
            // ignore storage error
          }
        }
        try {
          localStorage.setItem('vinaoffice_member_activated', '1');
        } catch {
          // ignore storage error
        }
        // Always persist 1-tap email trial / member login lead to Firestore /trialLeads for Admin CMS CRM
        void recordTrialLead({
          email: cleanedEmail,
          source: sourceOverride || (templateId ? 'landing_template' : 'landing_hero'),
          templateId: templateId || 'hub',
          lang,
        });
      }
      userManuallyOpenedLandingRef.current = false;
      setSection('hub');
      try {
        const url = new URL(window.location.href);
        if (url.searchParams.has('view') || url.searchParams.has('sales')) {
          url.searchParams.delete('view');
          url.searchParams.delete('sales');
          window.history.replaceState({}, '', url.toString());
        }
      } catch {
        // ignore history error
      }
      if (templateId) {
        const found =
          WORKSPACE_TEMPLATES.find((item) => item.id === templateId) || WORKSPACE_TEMPLATES[0];
        if (found) {
          void handleCreateFromTemplate(found);
        }
      }
    };

    return (
      <>
        <SalesLandingPage
          lang={lang}
          onChangeLang={setLang}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode((d) => !d)}
          cmsConfig={cmsConfig}
          initialTrialEmail={user?.email || trialEmail}
          isSignedIn={Boolean(user)}
          userDisplayName={user?.displayName || userProfile?.displayName || ''}
          userPhotoUrl={user?.photoURL || ''}
          onStartTrial={(email, templateId) => enterWorkspace(email, templateId)}
          onGoogleSignIn={handleLandingGoogleSignIn}
          onMemberEmailLogin={(email) => enterWorkspace(email, undefined, 'landing_modal')}
          onEnterWorkspace={() => enterWorkspace(user?.email || trialEmail)}
          onLaunchUtility={(toolId) => handleLaunchUnifiedTool(toolId)}
          onPrefetchUtility={prefetchToolChunk}
          disabledToolIds={cmsConfig.disabledTools || []}
          onSubmitTicket={handleSubmitTicket}
        />
        {sharedQuickModals}
        {persistentCallOverlay}
      </>
    );
  }

  // Workspace Sidebar Content (reused for desktop expanded/collapsed icon rail & mobile slide-over)
  const renderSidebar = (isIconRail: boolean) => {
    type NavItemDef = {
      id: MainSection;
      modKey?: string;
      icon: React.FC<{ className?: string }>;
      label: string;
      iconColor?: string;
    };
    const navGroups: { key: string; title: string; items: NavItemDef[] }[] = [
      {
        key: 'core',
        title: lang === 'vi' ? 'Soạn thảo chính' : 'Core Suite',
        items: [
          { id: 'hub', icon: FolderOpen, label: t(lang, 'navDashboard'), iconColor: 'text-blue-600 dark:text-blue-400' },
          { id: 'templates', modKey: 'templates', icon: Sparkles, label: lang === 'vi' ? 'Kho mẫu tài liệu' : 'Template Gallery', iconColor: 'text-amber-500 dark:text-amber-400' },
          { id: 'word', modKey: 'word', icon: FileText, label: t(lang, 'navWord'), iconColor: 'text-sky-600 dark:text-sky-400' },
          { id: 'excel', modKey: 'excel', icon: FileSpreadsheet, label: t(lang, 'navExcel'), iconColor: 'text-emerald-600 dark:text-emerald-400' },
          { id: 'ppt', modKey: 'ppt', icon: Presentation, label: t(lang, 'navPpt'), iconColor: 'text-orange-500 dark:text-orange-400' },
          { id: 'vinapdf', icon: FileCheck2, label: lang === 'vi' ? 'VinaPDF · Ký & Biên tập' : 'VinaPDF Studio', iconColor: 'text-rose-500 dark:text-rose-400' },
        ],
      },
      {
        key: 'pro',
        title: lang === 'vi' ? 'Cloud & Siêu công cụ' : 'Cloud & Pro Tools',
        items: [
          { id: 'vinadrive', icon: Cloud, label: lang === 'vi' ? 'VinaDrive · Lưu trữ Cloud' : 'VinaDrive Cloud', iconColor: 'text-teal-600 dark:text-teal-400' },
          { id: 'vinabook', icon: Users, label: lang === 'vi' ? 'VinaBook & VinaChat' : 'VinaBook & Chat', iconColor: 'text-cyan-600 dark:text-cyan-400' },
          { id: 'vinapro', icon: Sparkles, label: lang === 'vi' ? '6 Công nghệ Vượt trội' : '6 Breakthrough Tech', iconColor: 'text-violet-600 dark:text-violet-400' },
          { id: 'vinaultra', icon: Layers, label: lang === 'vi' ? 'VinaUltra · 9 Siêu Công cụ' : 'VinaUltra · 9 Pro Tools', iconColor: 'text-indigo-600 dark:text-indigo-400' },
          { id: 'vinaflow', icon: Stamp, label: lang === 'vi' ? 'VinaFlow · Trình ký & QR' : 'VinaFlow Approvals', iconColor: 'text-emerald-600 dark:text-emerald-400' },
          { id: 'vinahub', icon: RefreshCw, label: lang === 'vi' ? 'VinaHub · Dự án & Sync sống' : 'VinaHub Live Sync', iconColor: 'text-blue-600 dark:text-blue-400' },
          { id: 'vinadata', icon: Receipt, label: lang === 'vi' ? 'VinaData · Quét HĐ & Biên bản' : 'VinaData Intake', iconColor: 'text-amber-600 dark:text-amber-400' },
          { id: 'vinanext', icon: Workflow, label: lang === 'vi' ? 'VinaNext · 6 Công cụ AI' : 'VinaNext · 6 AI Tools', iconColor: 'text-fuchsia-600 dark:text-fuchsia-400' },
          { id: 'converters', modKey: 'converters', icon: ArrowLeftRight, label: lang === 'vi' ? 'Chuyển đổi & Tiện ích (14)' : 'Converters & Tools', iconColor: 'text-rose-500 dark:text-rose-400' },
        ],
      },
      {
        key: 'system',
        title: lang === 'vi' ? 'Tài khoản & Hệ thống' : 'Account & System',
        items: [
          { id: 'account', icon: UserCheck, label: lang === 'vi' ? 'Tài khoản & Điểm thưởng' : 'Account & Rewards', iconColor: 'text-emerald-600 dark:text-emerald-400' },
          { id: 'feedback', modKey: 'feedback', icon: MessageSquareText, label: lang === 'vi' ? 'Góp ý & Cải thiện' : 'Feedback & Updates', iconColor: 'text-sky-600 dark:text-sky-400' },
          { id: 'security', icon: ShieldCheck, label: t(lang, 'navSecurity'), iconColor: 'text-slate-600 dark:text-slate-300' },
          { id: 'plans', icon: Headphones, label: t(lang, 'navPlans'), iconColor: 'text-indigo-500 dark:text-indigo-400' },
          { id: 'landing', icon: Megaphone, label: lang === 'vi' ? 'Trang giới thiệu & Bán hàng' : 'Product Sales Page', iconColor: 'text-pink-500 dark:text-pink-400' },
        ],
      },
    ];

    const allVisibleItems = navGroups
      .flatMap((g) => g.items)
      .filter((item) => !(item.modKey && (cmsConfig.disabledModules || []).includes(item.modKey)));

    const pinnedItems = pinnedNavIds
      .map((pid) => allVisibleItems.find((i) => i.id === pid))
      .filter((x): x is NavItemDef => Boolean(x));

    // Compact Mini Icon Rail Mode (Desktop Collapsed — matches NEXO collapsed rail)
    if (isIconRail) {
      return (
        <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200/90 dark:border-slate-800 items-center select-none">
          {/* Top Brand Logo + Version */}
          <div className="py-2 w-full flex flex-col items-center justify-center border-b border-slate-200/90 dark:border-slate-800 shrink-0 gap-0.5">
            <button
              type="button"
              onClick={() => setSection('hub')}
              title={`${t(lang, 'brand')} ${APP_VERSION_TAG} — ${lang === 'vi' ? 'Trang chủ' : 'Dashboard'}`}
              className="p-1 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <img
                src={BRAND_LOGO_URL}
                alt="VinaOffice AI"
                referrerPolicy="no-referrer"
                className="w-8 h-8 min-w-8 min-h-8 aspect-square rounded-xl object-contain shadow-xs select-none"
              />
            </button>
            <button
              type="button"
              onClick={() => setShowReleaseNotesModal(true)}
              title={lang === 'vi' ? `Phiên bản ${APP_VERSION_TAG} — Xem lịch sử nâng cấp` : `Version ${APP_VERSION_TAG} — Release notes`}
              className="text-[9.5px] font-mono font-bold text-slate-400 dark:text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 leading-none transition-colors"
            >
              {APP_VERSION_TAG}
            </button>
          </div>

          {/* Icon-Only Grouped Navigation */}
          <nav className="flex-1 w-full py-2.5 px-2 overflow-y-auto no-scrollbar flex flex-col items-center gap-1">
            {navGroups.map((group, gIdx) => {
              const items = group.items.filter(
                (item) => !(item.modKey && (cmsConfig.disabledModules || []).includes(item.modKey))
              );
              if (items.length === 0) return null;
              return (
                <React.Fragment key={group.key}>
                  {gIdx > 0 && (
                    <div className="w-7 border-t border-slate-200/80 dark:border-slate-800 my-1.5 shrink-0" />
                  )}
                  <div className="flex flex-col items-center gap-1 w-full">
                    {items.map((item) => {
                      const active = section === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            userManuallyOpenedLandingRef.current = item.id === 'landing';
                            setSection(item.id);
                          }}
                          title={item.label}
                          aria-label={item.label}
                          className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all shrink-0 ${
                            active
                              ? 'bg-blue-50 dark:bg-emerald-950/60 ring-1 ring-blue-200/80 dark:ring-emerald-800/70 shadow-2xs'
                              : 'hover:bg-slate-100 dark:hover:bg-slate-800/80'
                          }`}
                        >
                          <item.icon
                            className={`w-[18px] h-[18px] transition-transform ${
                              active
                                ? 'text-blue-600 dark:text-emerald-400 scale-105'
                                : item.iconColor || 'text-slate-500 dark:text-slate-400'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </React.Fragment>
              );
            })}

            {isAdmin && (
              <>
                <div className="w-7 border-t border-slate-200/80 dark:border-slate-800 my-1.5 shrink-0" />
                <button
                  type="button"
                  onClick={() => setSection('admin')}
                  title={lang === 'vi' ? 'Quản trị Admin CMS' : 'Admin CMS'}
                  aria-label="Admin CMS"
                  className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all shrink-0 ${
                    section === 'admin'
                      ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 ring-1 ring-amber-300/70'
                      : 'text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30'
                  }`}
                >
                  <Crown className="w-[18px] h-[18px]" />
                </button>
              </>
            )}
          </nav>

          {/* Bottom Compact Utility Icons (Expand, Guide/Theme, Sign Out/In) */}
          <div className="w-full py-2.5 px-2 border-t border-slate-200/90 dark:border-slate-800 flex flex-col items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleSidebarCollapsed}
              title={lang === 'vi' ? 'Mở rộng thanh điều hướng' : 'Expand sidebar'}
              aria-label={lang === 'vi' ? 'Mở rộng thanh điều hướng' : 'Expand sidebar'}
              className="w-10 h-10 rounded-xl border border-indigo-200/90 dark:border-slate-700 bg-indigo-50/60 dark:bg-slate-800/80 hover:bg-indigo-100/80 dark:hover:bg-slate-700 text-indigo-600 dark:text-indigo-300 flex items-center justify-center transition-colors"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowFeatureGuideModal(true)}
              title={lang === 'vi' ? 'Cẩm nang hướng dẫn sử dụng' : 'User Guide'}
              aria-label={lang === 'vi' ? 'Cẩm nang hướng dẫn sử dụng' : 'User Guide'}
              className="w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-indigo-600 dark:text-indigo-400 flex items-center justify-center transition-colors"
            >
              <BookOpen className="w-4 h-4" />
            </button>
            {user ? (
              <button
                type="button"
                onClick={handleSignOut}
                title={`${user.displayName || user.email || 'Tài khoản'} — ${t(lang, 'signOut')}`}
                aria-label={t(lang, 'signOut')}
                className="w-10 h-10 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 flex items-center justify-center transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                title={t(lang, 'signInGoogle')}
                aria-label={t(lang, 'signInGoogle')}
                className="w-10 h-10 rounded-xl bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center transition-colors"
              >
                <LogIn className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      );
    }

    const renderNavRow = (item: NavItemDef, isPinnedRow = false) => {
      const active = section === item.id;
      const isPinned = pinnedNavIds.includes(item.id);
      return (
        <div key={`${isPinnedRow ? 'pin_' : ''}${item.id}`} className="space-y-0.5">
          <div className="group/nav flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => {
                userManuallyOpenedLandingRef.current = item.id === 'landing';
                if (item.id === 'vinabook') setVinaBookTab('feed');
                setSection(item.id);
                setMobileMenuOpen(false);
                setSidebarHoverOpen(false);
              }}
              className={`flex-1 min-w-0 flex items-center gap-2 lg:gap-2.5 px-2 lg:px-2.5 py-1 lg:py-1.5 rounded-lg text-[11.5px] lg:text-xs font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-blue-50/90 dark:bg-emerald-950/50 text-blue-700 dark:text-emerald-200 font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <item.icon
                className={`w-3.5 h-3.5 lg:w-4 lg:h-4 shrink-0 ${
                  active ? 'text-blue-600 dark:text-emerald-400' : item.iconColor || ''
                }`}
              />
              <span className="truncate">{item.label}</span>
            </button>
            <button
              type="button"
              onClick={() => togglePinNav(item.id)}
              title={
                isPinned
                  ? lang === 'vi'
                    ? 'Bỏ ghim khỏi Truy cập nhanh'
                    : 'Unpin from Quick Access'
                  : lang === 'vi'
                  ? 'Ghim lên Truy cập nhanh'
                  : 'Pin to Quick Access'
              }
              className={`p-1 rounded-md transition-opacity shrink-0 ${
                isPinned
                  ? 'text-amber-500 opacity-90 hover:bg-slate-100 dark:hover:bg-slate-800'
                  : 'text-slate-300 dark:text-slate-600 opacity-0 group-hover/nav:opacity-100 hover:text-amber-500'
              }`}
            >
              <Star className={`w-3 h-3 ${isPinned ? 'fill-current' : ''}`} />
            </button>
          </div>
          {!isPinnedRow && item.id === 'hub' && (
            <div className="pl-5 pr-2 pb-0.5 space-y-1">
              <button
                type="button"
                onClick={() => {
                  if (section === 'hub' && hubShowcaseTab === 'utilities') {
                    setSidebarUtilitiesOpen((v) => !v);
                  } else {
                    setSection('hub');
                    setHubShowcaseTab('utilities');
                    setSidebarUtilitiesOpen(true);
                  }
                }}
                className={`w-full flex items-center justify-between gap-1.5 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  section === 'hub' && hubShowcaseTab === 'utilities'
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                    : 'bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-indigo-50/70 dark:hover:bg-indigo-950/40 hover:text-indigo-700'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 truncate">
                  <Layers className="w-3 h-3 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <span className="truncate">
                    {lang === 'vi' ? `Trung tâm Tiện ích (${ALL_UTILITIES.length})` : `Utilities Hub (${ALL_UTILITIES.length})`}
                  </span>
                </span>
                <ChevronDown
                  className={`w-3 h-3 shrink-0 transition-transform ${sidebarUtilitiesOpen ? 'rotate-180' : ''}`}
                />
              </button>
              {sidebarUtilitiesOpen && (
                <div className="grid grid-cols-2 gap-1 pl-1">
                  {(
                    [
                      { id: 'featured', vi: 'Nổi bật', en: 'Featured' },
                      { id: 'drafting', vi: 'Soạn thảo', en: 'Drafting' },
                      { id: 'finance', vi: 'Tài chính', en: 'Finance' },
                      { id: 'legal', vi: 'Pháp chế', en: 'Legal' },
                      { id: 'pdf_data', vi: 'PDF · Ảnh', en: 'PDF & Photo' },
                      { id: 'team', vi: 'Board · CRM', en: 'Board · CRM' },
                    ] as const
                  ).map((cat) => (
                    <button
                      key={`sb_u_${cat.id}`}
                      type="button"
                      onClick={() => {
                        setHubUtilityCategory(cat.id);
                        setSection('hub');
                        setHubShowcaseTab('utilities');
                        setMobileMenuOpen(false);
                        setSidebarHoverOpen(false);
                      }}
                      className={`px-1.5 py-1 rounded text-left text-[10.5px] font-medium truncate transition-colors ${
                        section === 'hub' && hubShowcaseTab === 'utilities' && hubUtilityCategory === cat.id
                          ? 'bg-indigo-600 text-white font-semibold'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {lang === 'vi' ? cat.vi : cat.en}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {!isPinnedRow && item.id === 'vinabook' && (
            <div className="pl-6 pr-2 pb-0.5 grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => {
                  setVinaBookTab('locket');
                  setSection('vinabook');
                  setMobileMenuOpen(false);
                  setSidebarHoverOpen(false);
                }}
                className={`inline-flex items-center justify-center gap-1 px-1.5 py-1 rounded-md text-[10.5px] font-semibold transition-colors ${
                  section === 'vinabook' && vinaBookTab === 'locket'
                    ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-200'
                    : 'bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 hover:text-amber-700'
                }`}
                title="VinaSnap · Khoảnh khắc 1:1"
              >
                <Camera className="w-3 h-3 text-amber-500 shrink-0" />
                <span className="truncate">VinaSnap</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setVinaBookTab('setlog');
                  setSection('vinabook');
                  setMobileMenuOpen(false);
                  setSidebarHoverOpen(false);
                }}
                className={`inline-flex items-center justify-center gap-1 px-1.5 py-1 rounded-md text-[10.5px] font-semibold transition-colors ${
                  section === 'vinabook' && vinaBookTab === 'setlog'
                    ? 'bg-indigo-100 dark:bg-indigo-950/70 text-indigo-800 dark:text-indigo-200'
                    : 'bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 hover:text-indigo-700'
                }`}
                title="VinaMood · Trạng thái trực tiếp"
              >
                <Radio className="w-3 h-3 text-indigo-500 shrink-0" />
                <span className="truncate">VinaMood</span>
              </button>
            </div>
          )}
        </div>
      );
    };

    return (
      <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
        <div className="h-11 lg:h-14 px-3 lg:px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
          <button
            type="button"
            onClick={() => {
              setSection('hub');
              setMobileMenuOpen(false);
            }}
            className="flex items-center gap-2 lg:gap-2.5 text-left whitespace-nowrap shrink-0 group min-w-0"
          >
            <img
              src={BRAND_LOGO_URL}
              alt="VinaOffice AI"
              referrerPolicy="no-referrer"
              className="w-7 h-7 min-w-7 min-h-7 lg:w-8 lg:h-8 lg:min-w-8 lg:min-h-8 aspect-square rounded-lg lg:rounded-xl object-contain shadow-xs shrink-0 flex-none select-none"
            />
            <div className="leading-tight min-w-0">
              <div className="text-xs lg:text-sm font-bold tracking-tight text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                {t(lang, 'brand')}
              </div>
              <div className="flex items-center gap-1.5 text-[10px] font-medium text-slate-400 dark:text-slate-500 truncate">
                <span className="hidden lg:inline truncate">
                  {lang === 'vi' ? 'Văn phòng Đám mây' : 'Cloud Office'}
                </span>
                <span className="hidden lg:inline">·</span>
                <span className="font-mono font-semibold text-blue-600/80 dark:text-blue-400/90">
                  {APP_VERSION_TAG}
                </span>
              </div>
            </div>
          </button>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={toggleSidebarCollapsed}
              className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200/80 dark:border-slate-700/80 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title={lang === 'vi' ? 'Thu gọn menu thành thanh icon' : 'Collapse sidebar to icons'}
              aria-label={lang === 'vi' ? 'Thu gọn menu thành thanh icon' : 'Collapse sidebar'}
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Quick Create Suite Actions */}
        <div className="p-2 lg:p-3.5 space-y-1 lg:space-y-2 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="hidden lg:block text-[11px] font-medium text-slate-500 dark:text-slate-400 px-1">
            {t(lang, 'newDoc')}
          </div>
          <div className="grid grid-cols-4 lg:grid-cols-2 gap-1 lg:gap-1.5">
            <button
              type="button"
              onClick={() => handleCreateDoc('word')}
              className="flex flex-col lg:flex-row items-center justify-center gap-0.5 lg:gap-1.5 py-1.5 lg:py-2 px-1 lg:px-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-400 hover:bg-blue-50/50 dark:hover:bg-blue-950/30 transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
              <span className="text-[10px] lg:text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                <span className="lg:hidden">Doc</span>
                <span className="hidden lg:inline">VinaDoc</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleCreateDoc('excel')}
              className="flex flex-col lg:flex-row items-center justify-center gap-0.5 lg:gap-1.5 py-1.5 lg:py-2 px-1 lg:px-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-emerald-400 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/30 transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="text-[10px] lg:text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                <span className="lg:hidden">Sheet</span>
                <span className="hidden lg:inline">VinaSheet</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleCreateDoc('ppt')}
              className="flex flex-col lg:flex-row items-center justify-center gap-0.5 lg:gap-1.5 py-1.5 lg:py-2 px-1 lg:px-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-orange-400 hover:bg-orange-50/50 dark:hover:bg-orange-950/30 transition-colors"
            >
              <Presentation className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400 shrink-0" />
              <span className="text-[10px] lg:text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                <span className="lg:hidden">Slide</span>
                <span className="hidden lg:inline">VinaSlide</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSection('vinapdf');
                setMobileMenuOpen(false);
              }}
              className="flex flex-col lg:flex-row items-center justify-center gap-0.5 lg:gap-1.5 py-1.5 lg:py-2 px-1 lg:px-2 rounded-lg border border-rose-200/80 dark:border-rose-900/70 bg-rose-50/40 dark:bg-rose-950/20 hover:border-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
            >
              <FileCheck2 className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
              <span className="text-[10px] lg:text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                <span className="lg:hidden">PDF</span>
                <span className="hidden lg:inline">VinaPDF</span>
              </span>
            </button>
          </div>
        </div>

        {/* Navigation Links: Quick Pinned Access + 3 Clean Collapsible Groups */}
        <nav className="flex-1 p-2 lg:p-3 space-y-1.5 lg:space-y-3 overflow-y-auto">
          {pinnedItems.length > 0 && (
            <div className="space-y-0.5 pb-1.5 lg:pb-2 border-b border-slate-100 dark:border-slate-800/80">
              <div className="px-2 lg:px-2.5 pb-0.5 lg:pb-1 text-[10px] lg:text-[10.5px] font-semibold text-amber-700 dark:text-amber-400">
                {lang === 'vi' ? 'Truy cập nhanh (Đã ghim)' : 'Pinned Quick Access'}
              </div>
              {pinnedItems.map((item) => renderNavRow(item, true))}
            </div>
          )}

          {navGroups.map((group) => {
            const items = group.items.filter(
              (item) => !(item.modKey && (cmsConfig.disabledModules || []).includes(item.modKey))
            );
            if (items.length === 0) return null;
            const isCollapsed = Boolean(collapsedNavGroups[group.key]);
            return (
              <div key={group.key} className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => toggleNavGroup(group.key)}
                  className="w-full flex items-center justify-between px-2 lg:px-2.5 py-0.5 lg:py-1 text-[10.5px] lg:text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition-colors"
                >
                  <span>{group.title}</span>
                  {isCollapsed ? (
                    <ChevronRight className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
                {!isCollapsed && <div className="space-y-0.5">{items.map((item) => renderNavRow(item))}</div>}
              </div>
            );
          })}

          {isAdmin && (
            <div className="pt-1.5 lg:pt-2 mt-1.5 lg:mt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setSection('admin');
                  setMobileMenuOpen(false);
                  setSidebarHoverOpen(false);
                }}
                className={`w-full flex items-center gap-2 lg:gap-2.5 px-2 lg:px-3 py-1.5 lg:py-2 rounded-lg text-[11.5px] lg:text-xs font-semibold transition-colors whitespace-nowrap ${
                  section === 'admin'
                    ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300'
                    : 'text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30'
                }`}
              >
                <Crown className="w-3.5 h-3.5 lg:w-4 lg:h-4 shrink-0" />
                <span>{lang === 'vi' ? 'Quản trị Admin CMS' : 'Admin CMS'}</span>
              </button>
            </div>
          )}
        </nav>

        {/* Compact Bottom Controls: PWA Install, Language/Theme/Version Bar & Sleek Account Row */}
        <div className="p-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5 shrink-0">
          <PWAInstallButton lang={lang} />

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setLang((l) => (l === 'vi' ? 'en' : 'vi'))}
              className="flex-1 flex items-center justify-center gap-1 py-1 px-2 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              title={lang === 'vi' ? 'Đổi ngôn ngữ' : 'Switch language'}
            >
              <Globe className="w-3 h-3 shrink-0" />
              <span>{lang === 'vi' ? 'Tiếng Việt' : 'English'}</span>
            </button>
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shrink-0"
              title={darkMode ? 'Light mode' : 'Dark mode'}
              aria-label={darkMode ? 'Light mode' : 'Dark mode'}
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowReleaseNotesModal(true);
                setMobileMenuOpen(false);
              }}
              className="px-1.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[10.5px] font-mono font-bold text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:border-blue-300 dark:hover:border-blue-700 transition-colors shrink-0"
              title={lang === 'vi' ? `Phiên bản ${APP_VERSION_TAG} — Xem có gì mới` : `Version ${APP_VERSION_TAG} — What's new`}
            >
              {APP_VERSION_TAG}
            </button>
          </div>

          {user ? (
            <div
              className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 min-w-0"
              title={`${user.displayName || 'Người dùng'} (${user.email || ''})`}
            >
              <button
                type="button"
                onClick={() => {
                  setSection('account');
                  setMobileMenuOpen(false);
                }}
                className="flex items-center gap-2 min-w-0 flex-1 text-left group"
              >
                <img
                  src={user.photoURL || DEFAULT_AVATAR_URL}
                  alt={user.displayName || 'User'}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700 shrink-0"
                />
                <div className="min-w-0 flex-1 leading-tight">
                  <div className="text-[11.5px] font-semibold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 truncate transition-colors">
                    {user.displayName || 'Người dùng'}
                  </div>
                  <div className="flex items-center gap-1 text-[10px] font-semibold truncate mt-0.5">
                    <span
                      className={
                        isAdmin
                          ? 'text-amber-700 dark:text-amber-400 shrink-0'
                          : 'text-blue-600 dark:text-blue-400 shrink-0'
                      }
                    >
                      {isAdmin ? 'Admin CMS' : lang === 'vi' ? 'Thành viên' : 'Member'}
                    </span>
                    <span className="text-slate-300 dark:text-slate-600">·</span>
                    <span className="text-slate-500 dark:text-slate-400 truncate">
                      {getPlanDisplayLabel(userProfile?.plan, lang)}
                    </span>
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-white dark:hover:bg-slate-700 transition-colors shrink-0"
                title={t(lang, 'signOut')}
                aria-label={t(lang, 'signOut')}
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{t(lang, 'signInGoogle')}</span>
              </button>
              {authError && (
                <div className="p-2 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 space-y-1.5">
                  <p className="text-[11px] text-red-700 dark:text-red-300 leading-snug">{authError}</p>
                  {authDomainBlocked && typeof window !== 'undefined' && (
                    <div className="space-y-1.5 pt-1 border-t border-red-200/70 dark:border-red-900">
                      <div className="text-[10px] text-slate-600 dark:text-slate-300">
                        {lang === 'vi'
                          ? 'Thêm tên miền này vào Firebase Auth → Settings → Authorized domains:'
                          : 'Add this domain to Firebase Auth → Settings → Authorized domains:'}
                      </div>
                      <div className="flex items-center gap-1">
                        <code className="flex-1 px-1.5 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] font-mono text-slate-800 dark:text-slate-200 truncate">
                          {window.location.hostname}
                        </code>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(window.location.hostname).catch(() => {});
                            setCopiedDomain(true);
                            setTimeout(() => setCopiedDomain(false), 2000);
                          }}
                          className="px-1.5 py-1 rounded bg-slate-900 text-white text-[10px] font-semibold inline-flex items-center gap-1 shrink-0"
                        >
                          <Copy className="w-2.5 h-2.5" />
                          <span>{copiedDomain ? 'Đã chép' : 'Chép'}</span>
                        </button>
                      </div>
                      <a
                        href={FIREBASE_AUTH_SETTINGS_URL}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                      >
                        <ExternalLink className="w-2.5 h-2.5" />
                        <span>
                          {lang === 'vi' ? 'Mở Firebase Auth Authorized Domains' : 'Open Firebase Auth Settings'}
                        </span>
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  // Main Workspace Dashboard View
  return (
    <>
    <div className={`${embeddedInErp ? 'relative min-h-[calc(100vh-4rem)] rounded-xl overflow-x-clip border border-slate-200 dark:border-slate-800' : 'min-h-screen'} flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100`}>
      {/* Desktop Sidebar: Expanded by default (w-64) or Compact Icon Rail (w-[68px]) */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 ${embeddedInErp ? 'h-[calc(100vh-4rem)]' : 'h-screen'} transition-[width] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          sidebarCollapsed ? 'w-[68px]' : 'w-64'
        }`}
      >
        {renderSidebar(sidebarCollapsed)}
      </aside>

      {/* Mobile Drawer Sidebar (always expanded inside drawer) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full">{renderSidebar(false)}</div>
          <div className="flex-1 bg-slate-950/50" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean Workspace Top Bar — Zero Overflow & Balanced 3-Zone Responsive Layout */}
        <header className="h-14 px-3 sm:px-5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/90 dark:border-slate-800 flex items-center justify-between gap-2 sm:gap-3 sticky top-0 z-20">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {sidebarCollapsed && (
              <button
                type="button"
                onClick={toggleSidebarCollapsed}
                className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors shrink-0 shadow-2xs"
                title={lang === 'vi' ? 'Mở rộng thanh menu bên trái' : 'Expand left navigation sidebar'}
                aria-label={lang === 'vi' ? 'Mở rộng thanh menu bên trái' : 'Expand navigation sidebar'}
              >
                <PanelLeftOpen className="w-4 h-4 shrink-0" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden flex items-center justify-center p-1 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 flex-none"
              aria-label="Mở trình đơn"
            >
              <img
                src={BRAND_LOGO_URL}
                alt="VinaOffice AI"
                referrerPolicy="no-referrer"
                className="w-7 h-7 min-w-7 min-h-7 aspect-square rounded-lg object-contain shadow-2xs shrink-0 flex-none select-none"
              />
            </button>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold tracking-tight text-slate-900 dark:text-white truncate leading-tight">
                {section === 'hub'
                  ? t(lang, 'navDashboard')
                  : section === 'templates'
                  ? lang === 'vi'
                    ? 'Kho mẫu tài liệu'
                    : 'Template Gallery'
                  : section === 'word'
                  ? t(lang, 'navWord')
                  : section === 'excel'
                  ? t(lang, 'navExcel')
                  : section === 'ppt'
                  ? t(lang, 'navPpt')
                  : section === 'vinapdf'
                  ? 'VinaPDF Studio'
                  : section === 'vinadrive'
                  ? 'VinaDrive Cloud'
                  : section === 'vinabook'
                  ? lang === 'vi'
                    ? 'VinaBook & VinaChat · Sao lưu Google Riêng'
                    : 'VinaBook & VinaChat · Private Google Backup'
                  : section === 'vinaflow'
                  ? lang === 'vi'
                    ? 'VinaFlow · Trình ký & SHA-256'
                    : 'VinaFlow · E-Approval & SHA-256'
                  : section === 'vinahub'
                  ? lang === 'vi'
                    ? 'VinaHub · Dự án & Sync sống'
                    : 'VinaHub · Projects & Live Sync'
                  : section === 'vinadata'
                  ? lang === 'vi'
                    ? 'VinaData · Quét Hóa đơn & Biên bản'
                    : 'VinaData · Invoice & Minutes OCR'
                  : section === 'vinanext'
                  ? lang === 'vi'
                    ? 'VinaNext · 6 Công cụ AI'
                    : 'VinaNext · 6 AI Tools'
                  : section === 'vinaultra'
                  ? lang === 'vi'
                    ? 'VinaUltra · 9 Siêu Công cụ'
                    : 'VinaUltra · 9 Office Tools'
                  : section === 'vinapro'
                  ? lang === 'vi'
                    ? '6 Công nghệ Vượt trội'
                    : '6 Breakthrough Modules'
                  : section === 'converters'
                  ? lang === 'vi'
                    ? 'Chuyển đổi & Tiện ích'
                    : 'Converters & Tools'
                  : section === 'account'
                  ? lang === 'vi'
                    ? 'Tài khoản & Điểm thưởng'
                    : 'Account & Rewards'
                  : section === 'feedback'
                  ? lang === 'vi'
                    ? 'Góp ý & Cải thiện phần mềm'
                    : 'Feedback & Software Updates'
                  : section === 'security'
                  ? t(lang, 'navSecurity')
                  : section === 'admin'
                  ? lang === 'vi'
                    ? 'Quản trị Admin CMS'
                    : 'Admin CMS'
                  : t(lang, 'navPlans')}
              </div>
              <div className="sm:hidden text-[10px] text-slate-500 dark:text-slate-400 truncate leading-tight">
                {user && isOnline ? t(lang, 'cloudSynced') : t(lang, 'localMode')}
              </div>
            </div>
            <span className="hidden xl:inline text-slate-300 dark:text-slate-700 shrink-0">/</span>
            <span className="hidden xl:inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
              {user && isOnline ? (
                <>
                  <Cloud className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>{t(lang, 'cloudSynced')}</span>
                </>
              ) : (
                <>
                  <CloudOff className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>{t(lang, 'localMode')}</span>
                </>
              )}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {embeddedInErp && (
              <button
                type="button"
                onClick={() => setShowErpSyncModal(true)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-emerald-600 hover:opacity-95 text-white text-xs font-semibold shadow-xs transition-all shrink-0 cursor-pointer"
                title="Đồng bộ 2 chiều dữ liệu NEXO ERP ↔ VinaOffice"
              >
                <FolderSync className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Đồng bộ ERP</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowCommandPalette(true)}
              className="flex items-center gap-1.5 sm:gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/90 hover:border-emerald-500 text-xs text-slate-600 dark:text-slate-300 transition-colors shrink-0"
              title={lang === 'vi' ? 'Tìm nhanh lệnh & công cụ toàn hệ thống (Ctrl + K)' : 'Quick Search & Commands (Ctrl + K)'}
            >
              <Search className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <span className="hidden md:inline 2xl:hidden max-w-[120px] truncate">
                {lang === 'vi' ? 'Tìm công cụ...' : 'Search tools...'}
              </span>
              <span className="hidden 2xl:inline max-w-[200px] truncate">
                {lang === 'vi' ? 'Tìm lệnh & công cụ (VinaDoc → Slide...)' : 'What do you want to do?'}
              </span>
              <kbd className="hidden lg:inline px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] font-mono text-slate-500">
                Ctrl+K
              </kbd>
            </button>
            {!(cmsConfig.disabledModules || []).includes('feedback') && (
              <button
                type="button"
                onClick={() => setSection('feedback')}
                className={`hidden 2xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  section === 'feedback'
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:border-blue-400 text-slate-700 dark:text-slate-200'
                }`}
                title={lang === 'vi' ? 'Góp ý, báo sự cố & nhận tin cải thiện phần mềm' : 'Feedback, bug reports & software updates'}
              >
                <MessageSquareText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>{lang === 'vi' ? 'Góp ý' : 'Feedback'}</span>
              </button>
            )}
            <div className="hidden sm:block shrink-0">
              <WpsEyeCareControl
                lang={lang}
                eyeCareOn={eyeCare.eyeCareOn}
                timerActive={eyeCare.timerActive}
                intervalMins={eyeCare.intervalMins}
                secondsLeft={eyeCare.secondsLeft}
                onToggleEyeCare={eyeCare.toggleEyeCare}
                onToggleTimer={() => eyeCare.setTimerActive((v) => !v)}
                onChangeInterval={eyeCare.changeInterval}
                onResetTimer={eyeCare.resetTimer}
              />
            </div>
            <button
              type="button"
              onClick={() => setShowReminderNotesModal(true)}
              className="inline-flex items-center justify-center gap-1.5 p-2 xl:px-2.5 xl:py-1.5 rounded-lg border border-amber-200 dark:border-amber-800/80 bg-amber-50/70 dark:bg-amber-950/30 hover:border-amber-400 text-xs font-semibold text-amber-800 dark:text-amber-300 whitespace-nowrap shrink-0 transition-colors"
              title={lang === 'vi' ? 'Nhắc lịch & Ghi chú thông minh (0đ)' : 'Schedule Reminders & Quick Notes'}
            >
              <AlarmClock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="hidden xl:inline">{lang === 'vi' ? 'Nhắc lịch' : 'Reminders'}</span>
            </button>
            <GlobalQuickDockWidgets
              lang={lang}
              onCreateWordDoc={(docTitle, wordPayload, folder) =>
                handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'Ghi chú')
              }
            />
            <button
              type="button"
              onClick={triggerOpenLocalFile}
              disabled={localImportBusy}
              className="inline-flex items-center justify-center gap-1.5 p-2 2xl:px-2.5 2xl:py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:border-emerald-500 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 transition-colors"
              title={lang === 'vi' ? 'Mở tài liệu từ máy tính (.docx, .xlsx, .pptx, .csv, .txt · Ctrl+O)' : 'Open Document from Computer (Ctrl+O)'}
            >
              <FolderUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="hidden 2xl:inline">{lang === 'vi' ? 'Mở tệp máy tính' : 'Open File'}</span>
            </button>
            <PWAInstallButton lang={lang} variant="header" />
            <RealtimeNotificationBell
              user={user}
              officeDocs={allDocs}
              lang={lang}
              onOpenVinaBook={(tab, postId) => {
                setVinaBookTab(tab);
                setVinaBookPostId(postId || '');
                setSection('vinabook');
              }}
              onOpenApprovalDoc={(docId) => {
                setActiveDocId(docId);
              }}
              onSignIn={() => void handleGoogleSignIn()}
            />
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
              aria-label="Đổi giao diện Sáng/Tối"
              title={lang === 'vi' ? 'Đổi giao diện Sáng/Tối' : 'Toggle Dark Mode'}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => handleCreateDoc(section === 'excel' ? 'excel' : section === 'ppt' ? 'ppt' : 'word')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span className="xl:hidden">{lang === 'vi' ? 'Tạo mới' : 'New'}</span>
              <span className="hidden xl:inline">{t(lang, 'newDoc')}</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden relative rounded-full p-0.5 ring-1 ring-slate-200 dark:ring-slate-700 hover:ring-blue-500 transition-all shrink-0"
              aria-label="Tài khoản & Trình đơn"
            >
              <img
                src={user?.photoURL || DEFAULT_AVATAR_URL}
                alt={user?.displayName || 'VinaOffice Profile'}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-full object-cover"
              />
              {isAdmin && (
                <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-amber-500 ring-2 ring-white dark:ring-slate-900" />
              )}
            </button>
          </div>
        </header>

        {/* Live Admin CMS System Announcement Banner */}
        {cmsConfig.announcementEnabled && cmsConfig.announcementText.trim() && (
          <div
            className={`px-4 sm:px-6 py-2 text-xs font-medium flex items-center gap-2 border-b ${
              cmsConfig.announcementType === 'promo'
                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
                : cmsConfig.announcementType === 'warning'
                ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200'
                : 'bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-900 text-blue-800 dark:text-blue-200'
            }`}
          >
            <Megaphone className="w-3.5 h-3.5 shrink-0" />
            <span className="flex-1">{cmsConfig.announcementText}</span>
          </div>
        )}

        {/* Automatic 30-Day Local Trial & Subscription Expiry Reminder Banner */}
        {!reminderDismissed && (
          <LicenseExpiryReminderBanner
            license={licenseState}
            onOpenRenewal={() => setShowRenewalModal(true)}
            onSignIn={() => void handleGoogleSignIn()}
            onDismiss={() => setReminderDismissed(true)}
          />
        )}

        {/* Automatic Subscription Expiry Reminder Banner */}
        {(() => {
          const expStatus = getSubscriptionExpiryStatus(userProfile);
          if (!user || (!expStatus.isExpired && !expStatus.isExpiringSoon)) return null;
          return (
            <div
              className={`px-4 sm:px-6 py-2 text-xs font-medium flex flex-wrap items-center justify-between gap-2 border-b ${
                expStatus.isExpired
                  ? 'bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-900 text-red-800 dark:text-red-200'
                  : 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200'
              }`}
            >
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {expStatus.isExpired
                    ? lang === 'vi'
                      ? 'Gói dịch vụ của bạn đã hết hạn sử dụng. Gia hạn ngay để giữ liền mạch lưu trữ Cloud & tính năng Pro.'
                      : 'Your subscription plan has expired. Renew now.'
                    : lang === 'vi'
                    ? `Nhắc gia hạn: Gói ${getPlanDisplayLabel(userProfile?.plan, 'vi')} còn ${expStatus.daysLeft} ngày nữa sẽ hết hạn (${new Date(
                        userProfile?.planExpiresAt || 0
                      ).toLocaleDateString('vi-VN')}).`
                    : `Renewal reminder: Your plan expires in ${expStatus.daysLeft} days.`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowRenewalModal(true)}
                className="px-2.5 py-1 rounded bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[11px] font-semibold shrink-0"
              >
                {lang === 'vi' ? 'Gia hạn VietQR →' : 'Renew via VietQR →'}
              </button>
            </div>
          );
        })()}

        {/* Dashboard Cloud Sync Error Banner */}
        {syncError && (
          <div className="px-4 sm:px-6 py-2 bg-red-50 dark:bg-red-950/60 border-b border-red-200 dark:border-red-900 text-red-700 dark:text-red-200 text-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span className="truncate">{syncError}</span>
            </div>
            <button
              type="button"
              onClick={() => setSyncError('')}
              className="p-1 rounded hover:bg-red-100 dark:hover:bg-red-900 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Viewport Body + Collapsible Right Workspace Side Panel */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
        <main className="flex-1 overflow-y-auto pb-20 lg:pb-6">
          <Suspense
            fallback={
              <div className="min-h-[320px] flex items-center justify-center p-6">
                <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs text-xs font-medium text-slate-600 dark:text-slate-300">
                  <div className="w-4 h-4 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
                  <span>{lang === 'vi' ? 'Đang mở phân hệ...' : 'Loading module...'}</span>
                </div>
              </div>
            }
          >
          {section === 'admin' && isAdmin && user ? (
            <AdminCmsView
              user={user}
              lang={lang}
              cmsConfig={cmsConfig}
              onCmsConfigSaved={setCmsConfig}
              adminPermissions={adminPermissions}
              isSuperAdmin={isSuperAdmin}
            />
          ) : section === 'account' ? (
            user && userProfile ? (
              <MemberAccountView
                user={user}
                lang={lang}
                profile={userProfile}
                cmsConfig={cmsConfig}
                onProfileUpdated={setUserProfile}
                onOpenPlans={() => setSection('plans')}
                onRequestRenewTicket={async (subject, message) => {
                  await handleSubmitTicket(subject, message, 'high');
                }}
              />
            ) : (
              <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto">
                  <UserCheck className="w-6 h-6" />
                </div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {lang === 'vi'
                    ? 'Đăng nhập để quản trị Tài khoản, Hoa hồng & Điểm thưởng'
                    : 'Sign in to access Member Account & Rewards'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {lang === 'vi'
                    ? 'Theo dõi thời hạn sử dụng gói, bật nhắc gia hạn tự động, lấy link giới thiệu hưởng hoa hồng và đổi điểm lấy Voucher Highlands, Grab, Shopee.'
                    : 'Track subscription expiry, affiliate commissions, and redeem loyalty points for partner vouchers.'}
                </p>
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{t(lang, 'signInGoogle')}</span>
                </button>
              </div>
            )
          ) : section === 'feedback' ? (
            <MemberFeedbackView user={user} lang={lang} onSignIn={handleGoogleSignIn} />
          ) : section === 'templates' ? (
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {lang === 'vi' ? 'Kho mẫu tài liệu chuyên nghiệp đa ngành' : 'Professional Multi-Domain Template Library'}
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {lang === 'vi'
                      ? 'Chọn mẫu chuẩn VinaDoc, VinaSheet hoặc VinaSlide có sẵn ảnh biên tập, biểu đồ & công thức tự động (cùng 80 mẫu NĐ 30 bên trong VinaDoc).'
                      : 'Start instantly with ready-made VinaDoc, VinaSheet, and VinaSlide templates with live formulas & visuals.'}
                  </p>
                </div>
                <div className="relative w-full sm:w-68">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={templateSearch}
                    onChange={(e) => setTemplateSearch(e.target.value)}
                    placeholder={lang === 'vi' ? 'Tìm hồ sơ năng lực, ROI, OKR, hợp đồng...' : 'Search templates...'}
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* Type Tabs + Domain Category Filter */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl max-w-full overflow-x-auto">
                  {(
                    [
                      { id: 'all', label: `${lang === 'vi' ? 'Tất cả' : 'All'} (${WORKSPACE_TEMPLATES.length})` },
                      { id: 'word', label: `VinaDoc (${WORKSPACE_TEMPLATES.filter((x) => x.docType === 'word').length})` },
                      { id: 'excel', label: `VinaSheet (${WORKSPACE_TEMPLATES.filter((x) => x.docType === 'excel').length})` },
                      { id: 'ppt', label: `VinaSlide (${WORKSPACE_TEMPLATES.filter((x) => x.docType === 'ppt').length})` },
                      { id: 'mine', label: `${lang === 'vi' ? 'Mẫu của tôi' : 'My Templates'} (${customTemplates.length})` },
                    ] as const
                  ).map((ft) => (
                    <button
                      key={ft.id}
                      type="button"
                      onClick={() => setTemplateTypeFilter(ft.id)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                        templateTypeFilter === ft.id
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {ft.label}
                    </button>
                  ))}
                </div>

                {templateTypeFilter !== 'mine' && (
                <div className="flex items-center gap-1 flex-wrap">
                  {(
                    [
                      { id: 'all', label: lang === 'vi' ? 'Mọi lĩnh vực' : 'All domains' },
                      { id: 'enterprise', label: lang === 'vi' ? 'Doanh nghiệp' : 'Enterprise' },
                      { id: 'finance', label: lang === 'vi' ? 'Tài chính' : 'Finance' },
                      { id: 'legal', label: lang === 'vi' ? 'Pháp chế' : 'Legal' },
                      { id: 'marketing', label: lang === 'vi' ? 'Marketing' : 'Marketing' },
                      { id: 'student', label: lang === 'vi' ? 'Sinh viên' : 'Academic' },
                    ] as const
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setTemplateCategoryFilter(cat.id)}
                      className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border transition-colors ${
                        templateCategoryFilter === cat.id
                          ? 'bg-blue-600 border-blue-600 text-white'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-blue-400'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
                )}
              </div>

              {templateTypeFilter === 'mine' ? (
                customTemplates.length === 0 ? (
                  <div className="rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-2">
                    <BookmarkPlus className="w-8 h-8 mx-auto text-slate-300" />
                    <div className="text-sm font-bold text-slate-800 dark:text-slate-100">
                      {lang === 'vi' ? 'Bạn chưa lưu mẫu cá nhân nào' : 'No personal templates saved yet'}
                    </div>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      {lang === 'vi'
                        ? 'Mở bất kỳ tài liệu VinaDoc, VinaSheet hoặc VinaSlide nào rồi bấm nút "Lưu làm mẫu" trên thanh tiêu đề để tái sử dụng nhanh cho các lần sau.'
                        : 'Open any VinaDoc, VinaSheet, or VinaSlide file and click "Save Template" in the top bar to reuse it anytime.'}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
                    {customTemplates
                      .filter((ct) => {
                        const q = templateSearch.trim().toLowerCase();
                        return !q || `${ct.title} ${ct.subtitle}`.toLowerCase().includes(q);
                      })
                      .map((ct) => {
                        const meta = docAccent(ct.docType);
                        const IconComp = meta.icon;
                        return (
                          <div
                            key={ct.id}
                            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-3 shadow-2xs"
                          >
                            <div className="space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <div className={`w-7 h-7 rounded-lg ${meta.bg} ${meta.color} flex items-center justify-center`}>
                                  <IconComp className="w-3.5 h-3.5" />
                                </div>
                                <span className="text-[11px] font-semibold text-slate-500">
                                  {meta.label} · {lang === 'vi' ? 'Mẫu cá nhân' : 'Personal Template'}
                                </span>
                              </div>
                              <div className="text-sm font-bold text-slate-900 dark:text-white">{ct.title}</div>
                              <p className="text-xs text-slate-500">{ct.subtitle}</p>
                            </div>
                            <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                              <button
                                type="button"
                                onClick={() =>
                                  handleCreateCustomDoc(
                                    ct.docType,
                                    ct.title,
                                    JSON.parse(JSON.stringify(ct.payload)),
                                    'Mẫu của tôi'
                                  )
                                }
                                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>{lang === 'vi' ? 'Dùng mẫu này' : 'Use Template'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setCustomTemplates((prev) => {
                                    const updated = prev.filter((item) => item.id !== ct.id);
                                    try {
                                      localStorage.setItem(LOCAL_CUSTOM_TEMPLATES_KEY, JSON.stringify(updated));
                                    } catch {
                                      // ignore
                                    }
                                    return updated;
                                  });
                                }}
                                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600"
                                title={lang === 'vi' ? 'Xóa mẫu' : 'Delete template'}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )
              ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
                {WORKSPACE_TEMPLATES.filter((tpl) => {
                  if (templateTypeFilter !== 'all' && tpl.docType !== templateTypeFilter) return false;
                  if (templateCategoryFilter !== 'all' && tpl.category !== templateCategoryFilter) return false;
                  const q = templateSearch.trim().toLowerCase();
                  if (!q) return true;
                  return `${tpl.title} ${tpl.subtitle} ${tpl.categoryLabel} ${tpl.visualHighlights || ''}`
                    .toLowerCase()
                    .includes(q);
                }).map((tpl) => {
                  const meta = docAccent(tpl.docType);
                  const IconComp = meta.icon;
                  return (
                    <div
                      key={tpl.id}
                      className="group text-left rounded-2xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-blue-500 transition-all flex flex-col justify-between shadow-2xs hover:shadow-md"
                    >
                      <div>
                        {tpl.previewImage && (
                          <div
                            onClick={() => setPreviewTemplate(tpl)}
                            className="aspect-[16/9] w-full overflow-hidden bg-slate-100 dark:bg-slate-800 border-b border-slate-200/70 dark:border-slate-800 cursor-pointer relative"
                          >
                            <img
                              src={tpl.previewImage}
                              alt={tpl.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                            />
                          </div>
                        )}
                        <div className="p-4 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className={`w-7 h-7 rounded-lg ${meta.bg} ${meta.color} flex items-center justify-center shrink-0`}>
                              <IconComp className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium truncate">
                              {meta.label} · {tpl.categoryLabel}
                            </span>
                          </div>
                          <div>
                            <div className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                              {tpl.title}
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                              {tpl.subtitle}
                            </p>
                            {tpl.visualHighlights && (
                              <p className="text-[11px] font-medium text-blue-700 dark:text-blue-400 mt-1.5">
                                {tpl.visualHighlights}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="px-4 pb-3.5 pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewTemplate(tpl)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{lang === 'vi' ? 'Xem trước' : 'Preview'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCreateFromTemplate(tpl)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{lang === 'vi' ? 'Dùng mẫu' : 'Use'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              )}
            </div>
          ) : section === 'vinapdf' ? (
            <VinaPdfModuleView
              lang={lang}
              initialTab={vinaPdfTab}
              allDocs={allDocs}
              currentUserName={user?.displayName || userProfile?.displayName || 'Thành viên VinaOffice'}
              onCreateWordDoc={(t, p, f) => handleCreateCustomDoc('word', t, p, f || 'VinaPDF Chuyển đổi')}
              onClose={() => setSection('hub')}
              onShareLink={(tabId) =>
                void handleShareDeepLink({ section: 'vinapdf', tab: tabId }, `VinaPDF (${tabId})`)
              }
            />
          ) : section === 'vinaflow' ? (
            <div className="space-y-2">
              <div className="max-w-7xl mx-auto px-4 pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => void handleShareDeepLink({ section: 'vinaflow' }, 'VinaFlow Trình ký')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  <Share2 className="w-3.5 h-3.5 text-blue-600" />
                  <span>{lang === 'vi' ? 'Chia sẻ' : 'Share'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSection('hub')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-xs font-semibold text-rose-700 dark:text-rose-300"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{lang === 'vi' ? 'Đóng' : 'Close'}</span>
                </button>
              </div>
              <VinaFlowApprovalView
                lang={lang}
                allDocs={allDocs}
                currentUserId={user?.uid}
                currentUserName={user?.displayName || userProfile?.displayName || (lang === 'vi' ? 'Thành viên VinaOffice' : 'VinaOffice Member')}
                onOpenDoc={(id) => setActiveDocId(id)}
                onUpdateWordDocPayload={(id, wp) => handlePatchAnyDocPayload(id, wp)}
              />
            </div>
          ) : section === 'vinahub' ? (
            <div className="space-y-2">
              <div className="max-w-7xl mx-auto px-4 pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => void handleShareDeepLink({ section: 'vinahub' }, 'VinaHub')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  <Share2 className="w-3.5 h-3.5 text-blue-600" />
                  <span>{lang === 'vi' ? 'Chia sẻ' : 'Share'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSection('hub')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-xs font-semibold text-rose-700 dark:text-rose-300"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{lang === 'vi' ? 'Đóng' : 'Close'}</span>
                </button>
              </div>
              <VinaHubProjectSyncView
                lang={lang}
                allDocs={allDocs}
                currentUserId={user?.uid}
                onOpenDoc={(id) => setActiveDocId(id)}
                onUpdateDocPayload={handlePatchAnyDocPayload}
              />
            </div>
          ) : section === 'vinadata' ? (
            <div className="space-y-2">
              <div className="max-w-7xl mx-auto px-4 pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => void handleShareDeepLink({ section: 'vinadata' }, 'VinaData')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  <Share2 className="w-3.5 h-3.5 text-blue-600" />
                  <span>{lang === 'vi' ? 'Chia sẻ' : 'Share'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSection('hub')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-xs font-semibold text-rose-700 dark:text-rose-300"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{lang === 'vi' ? 'Đóng' : 'Close'}</span>
                </button>
              </div>
              <VinaDataIntakeView
                lang={lang}
                currentUserId={user?.uid}
                onCreateExcelDoc={(t, p, f) => handleCreateCustomDoc('excel', t, p, f || 'VinaData')}
                onCreateWordDoc={(t, p, f) => handleCreateCustomDoc('word', t, p, f || 'VinaData')}
              />
            </div>
          ) : section === 'vinanext' ? (
            <VinaNextSuiteView
              lang={lang}
              initialTab={vinaNextTab}
              allDocs={allDocs}
              onOpenDoc={(id) => setActiveDocId(id)}
              onCreateWordDoc={(t, p, f) => handleCreateCustomDoc('word', t, p, f || 'VinaNext Pro')}
              onCreateExcelDoc={(t, p, f) => handleCreateCustomDoc('excel', t, p, f || 'VinaNext Pro')}
              onUpdateDocPayload={handlePatchAnyDocPayload}
              onClose={() => setSection('hub')}
              onShareLink={(tabId) =>
                void handleShareDeepLink({ section: 'vinanext', tab: tabId }, `VinaNext (${tabId})`)
              }
            />
          ) : section === 'vinadrive' ? (
            <VinaDriveCloudView
              lang={lang}
              user={user}
              currentPlan={userProfile?.plan || 'student_free'}
              activeDriveTier={userProfile?.driveTier}
              planExpiresAt={userProfile?.planExpiresAt || 0}
              driveBonusGb={userProfile?.driveBonusGb || 0}
              cmsConfig={cmsConfig}
              officeDocs={allDocs}
              onOpenOfficeDoc={(id) => setActiveDocId(id)}
              onSignIn={() => void handleGoogleSignIn()}
              onClose={() => setSection('hub')}
              onShareLink={() => void handleShareDeepLink({ section: 'vinadrive' }, 'VinaDrive Cloud')}
              onSubmitUpgradeTicket={handleSubmitTicket}
            />
          ) : section === 'vinabook' ? (
            <VinaBookChatView
              user={user}
              userProfile={userProfile}
              lang={lang}
              officeDocs={allDocs}
              initialTab={vinaBookTab}
              initialPostId={vinaBookPostId}
              onRestoreDocs={(restored) => {
                setLocalDocs((prev) => {
                  const byId = new Map(prev.map((d) => [d.id, d]));
                  restored.forEach((d) => byId.set(d.id, d));
                  const merged = Array.from(byId.values()).sort((a, b) => b.updatedAt - a.updatedAt);
                  try {
                    localStorage.setItem(LOCAL_DOCS_KEY, JSON.stringify(merged));
                  } catch {
                    // ignore
                  }
                  return merged;
                });
              }}
              onCloneCommunityTemplate={(tpl: CommunityTemplateItem) => {
                try {
                  const parsed = JSON.parse(tpl.payloadJson);
                  void handleCreateCustomDoc(
                    tpl.docType,
                    `${tpl.title} (Bản sao)`,
                    parsed,
                    'Kho Mẫu VinaBook'
                  );
                } catch {
                  setShareToast('Không thể đọc dữ liệu mẫu này. Vui lòng thử mẫu khác!');
                }
              }}
              onSignIn={() => void handleGoogleSignIn()}
              onClose={() => setSection('hub')}
              onShareLink={() =>
                void handleShareDeepLink({ section: 'vinabook', tab: vinaBookTab }, 'VinaBook & VinaChat')
              }
              onStartCall={handleStartVinaCall}
              onOpenOfficeDoc={(docId) => setActiveDocId(docId)}
            />
          ) : section === 'vinaultra' ? (
            <VinaUltraSuiteView
              lang={lang}
              initialTab={vinaUltraTab}
              allDocs={allDocs}
              onCreateWordDoc={(t, p, f) => handleCreateCustomDoc('word', t, p, f || 'VinaUltra')}
              onCreateExcelDoc={(t, p, f) => handleCreateCustomDoc('excel', t, p, f || 'VinaUltra')}
              onCreatePptDoc={(t, p, f) => handleCreateCustomDoc('ppt', t, p, f || 'VinaUltra')}
              onUpdateWordDoc={(id, wp) => handlePatchAnyDocPayload(id, wp)}
              onClose={() => setSection('hub')}
              onShareLink={(tabId) =>
                void handleShareDeepLink({ section: 'vinaultra', tab: tabId }, `VinaUltra (${tabId})`)
              }
            />
          ) : section === 'vinapro' ? (
            <VinaBreakthroughSuiteView
              lang={lang}
              user={user}
              initialTab={vinaProTab}
              allDocs={allDocs}
              onOpenDoc={(id) => setActiveDocId(id)}
              onCreateWordDoc={(t, p, f) => handleCreateCustomDoc('word', t, p, f || 'Công nghệ Vượt trội')}
              onCreateExcelDoc={(t, p, f) => handleCreateCustomDoc('excel', t, p, f || 'Công nghệ Vượt trội')}
              onUpdateDocPayload={handlePatchAnyDocPayload}
              onClose={() => setSection('hub')}
              onShareLink={(tabId) =>
                void handleShareDeepLink({ section: 'vinapro', tab: tabId }, `Công nghệ Vượt trội (${tabId})`)
              }
            />
          ) : section === 'converters' ? (
            <AdvancedConverterHubView
              lang={lang}
              initialTab={converterTab}
              onCreateExcelFromGpa={handleCreateExcelFromGpa}
              onClose={() => setSection('hub')}
              onShareLink={(tabId) =>
                void handleShareDeepLink({ section: 'converters', tab: tabId }, `Chuyển đổi (${tabId})`)
              }
            />
          ) : section === 'security' ? (
            <SecurityCenterView
              docs={allDocs}
              auditEvents={auditEvents}
              lang={lang}
              onToggleConfidential={handleToggleConfidential}
              onOpenDoc={(id) => setActiveDocId(id)}
            />
          ) : section === 'plans' ? (
            <PlansAndSupportView
              lang={lang}
              tickets={tickets}
              currentPlan={userProfile?.plan || 'student_free'}
              isAdmin={isAdmin}
              cmsConfig={cmsConfig}
              onSubmitTicket={handleSubmitTicket}
            />
          ) : (
            <div className="max-w-6xl mx-auto px-2.5 sm:px-5 py-2 sm:py-4 space-y-2 sm:space-y-3">
              {/* Compact Single-Row Command & Quick-Create Bar (Replaces Tall Stacked Hero on Hub) */}
              {section === 'hub' ? (
                <>
                  <section className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 sm:px-4 py-2 sm:py-3 flex flex-col md:flex-row md:items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                      <img
                        src={BRAND_LOGO_URL}
                        alt="VinaOffice AI"
                        referrerPolicy="no-referrer"
                        className="w-6 h-6 sm:w-8 sm:h-8 min-w-6 sm:min-w-8 min-h-6 sm:min-h-8 aspect-square rounded-lg object-contain shrink-0 flex-none select-none"
                      />
                      <div className="min-w-0">
                        <h1 className="text-[13px] sm:text-sm font-bold tracking-tight text-slate-900 dark:text-white truncate">
                          {lang === 'vi'
                            ? 'VinaOffice Cloud'
                            : 'VinaOffice Cloud'}
                        </h1>
                        <p className="hidden sm:block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {lang === 'vi'
                            ? 'Chọn thẻ Showcase bên dưới để mở đúng khu vực cần dùng'
                            : 'Pick a showcase card below to open the workspace view you need'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-nowrap md:flex-wrap items-center gap-1.5 overflow-x-auto no-scrollbar -mx-0.5 px-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCreateDoc('word')}
                        className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>VinaDoc</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCreateDoc('excel')}
                        className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        <span>VinaSheet</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCreateDoc('ppt')}
                        className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg border border-orange-200 dark:border-orange-800 bg-orange-50/70 dark:bg-orange-950/40 hover:bg-orange-100 dark:hover:bg-orange-900/50 text-orange-800 dark:text-orange-300 text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                      >
                        <Presentation className="w-3.5 h-3.5" />
                        <span>VinaSlide</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSection('vinapdf')}
                        className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-800 dark:text-rose-300 text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                      >
                        <FileCheck2 className="w-3.5 h-3.5" />
                        <span>VinaPDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setVinaBookTab('feed');
                          setSection('vinabook');
                        }}
                        className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 hover:bg-blue-100 text-blue-800 dark:text-blue-300 text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                      >
                        <Users className="w-3.5 h-3.5" />
                        <span>VinaBook & Chat</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowFeatureGuideModal(true)}
                        className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                        title={lang === 'vi' ? 'Xem & Tải Cẩm nang Tính năng + Hướng dẫn Sử dụng đầy đủ' : 'Features & User Guide'}
                      >
                        <BookOpen className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                        <span>{lang === 'vi' ? 'Hướng dẫn' : 'Guide'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          userManuallyOpenedLandingRef.current = true;
                          setSection('landing');
                        }}
                        className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                      >
                        <Megaphone className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{lang === 'vi' ? 'Giới thiệu' : 'Overview'}</span>
                      </button>
                    </div>
                  </section>

                  {/* Today Morning Command Cockpit */}
                  <TodayCommandCockpit
                    lang={lang}
                    onLaunchTool={(toolId) => handleLaunchUnifiedTool(toolId)}
                    onOpenVcbFx={() => {
                      setConverterTab('vcb_fx');
                      setSection('converters');
                    }}
                    onNavigateErpSubModule={erpContext?.onNavigateErpSubModule}
                    onNavigateMainTab={erpContext?.onNavigateMainTab}
                    isManager={Boolean(erpContext?.isManager)}
                  />

                  {/* Role-Based Quick Start Bar + Pinned Top-5 Favorite Tools (Compact Collapsible on Mobile) */}
                  <section className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 px-2 sm:px-3.5 py-1.5 sm:py-2.5 space-y-1.5 sm:space-y-2">
                    {/* Mobile Compact Accordion Trigger Row (< md) */}
                    <div className="flex md:hidden items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setMobileQuickModeOpen((prev) => !prev);
                          setMobilePinnedOpen(false);
                        }}
                        aria-expanded={mobileQuickModeOpen}
                        className={`flex-1 min-w-0 inline-flex items-center justify-between gap-1 px-2 py-1 rounded-lg border text-[11px] font-bold transition-colors ${
                          mobileQuickModeOpen
                            ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                            : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <span className="truncate flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0" />
                          <span className="truncate">
                            {lang === 'vi' ? 'Chế độ: ' : 'Mode: '}
                            {rolePreset === 'student'
                              ? lang === 'vi'
                                ? 'HS – SV'
                                : 'Student'
                              : rolePreset === 'accounting'
                              ? lang === 'vi'
                                ? 'Kế toán'
                                : 'Finance'
                              : rolePreset === 'sales'
                              ? lang === 'vi'
                                ? 'Kinh doanh'
                                : 'Sales'
                              : rolePreset === 'manager'
                              ? lang === 'vi'
                                ? 'Quản lý'
                                : 'Manager'
                              : lang === 'vi'
                              ? 'Văn phòng'
                              : 'Office'}
                          </span>
                        </span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                            mobileQuickModeOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {pinnedToolIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setMobilePinnedOpen((prev) => !prev);
                            setMobileQuickModeOpen(false);
                          }}
                          aria-expanded={mobilePinnedOpen}
                          className={`flex-1 min-w-0 inline-flex items-center justify-between gap-1 px-2 py-1 rounded-lg border text-[11px] font-bold transition-colors ${
                            mobilePinnedOpen
                              ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300'
                              : 'bg-amber-50/50 dark:bg-amber-950/20 border-amber-200/80 dark:border-amber-900/60 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          <span className="truncate inline-flex items-center gap-1">
                            <Star className="w-3 h-3 fill-current shrink-0" />
                            <span className="truncate">
                              {lang === 'vi' ? `Top ${pinnedToolIds.length} Đã ghim` : `Top ${pinnedToolIds.length} Pinned`}
                            </span>
                          </span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                              mobilePinnedOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                      )}
                    </div>

                    {/* Quick Mode Content (Always visible on md+, Collapsible on Mobile) */}
                    <div
                      className={`${
                        mobileQuickModeOpen ? 'flex pt-1 border-t border-slate-100 dark:border-slate-800 md:pt-0 md:border-t-0' : 'hidden md:flex'
                      } flex-wrap items-center justify-between gap-2`}
                    >
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                          {lang === 'vi' ? 'Chế độ dùng nhanh:' : 'Quick Mode:'}
                        </span>
                        {(
                          [
                            { id: 'student', label: lang === 'vi' ? 'Học sinh – SV' : 'Student' },
                            { id: 'office', label: lang === 'vi' ? 'Văn phòng – HR' : 'Office & HR' },
                            { id: 'accounting', label: lang === 'vi' ? 'Kế toán – Tài chính' : 'Accounting' },
                            { id: 'sales', label: lang === 'vi' ? 'Kinh doanh – Sales' : 'Sales & CRM' },
                            { id: 'manager', label: lang === 'vi' ? 'Quản lý – Điều hành' : 'Management' },
                          ] as const
                        ).map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => handleSelectRolePreset(r.id)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                              rolePreset === r.id
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                            }`}
                          >
                            {r.label}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {(rolePreset === 'student'
                          ? [
                              { label: lang === 'vi' ? 'VinaBoard Mindmap' : 'VinaBoard Mindmap', action: () => handleLaunchUnifiedTool('vina_board') },
                              { label: lang === 'vi' ? 'Tính GPA 4.0' : 'GPA 4.0 Calc', action: () => { setConverterTab('gpa'); setSection('converters'); } },
                              { label: lang === 'vi' ? 'Tạo Slide thuyết trình' : 'Create Slide Deck', action: () => handleCreateDoc('ppt') },
                              { label: lang === 'vi' ? 'Luận văn & Pomodoro' : 'Thesis & Pomodoro', action: () => handleLaunchUnifiedTool('student_study') },
                            ]
                          : rolePreset === 'accounting'
                          ? [
                              { label: lang === 'vi' ? 'Lương Net/Gross ZIP' : 'Payroll Net/Gross', action: () => handleLaunchUnifiedTool('vina_payroll_studio') },
                              { label: lang === 'vi' ? 'Sổ Quỹ Thu – Chi' : 'SME Cashflow', action: () => handleLaunchUnifiedTool('vina_cashflow_sme') },
                              { label: lang === 'vi' ? 'Hóa đơn & VietQR' : 'Invoice & VietQR', action: () => handleLaunchUnifiedTool('vina_invoice') },
                              { label: lang === 'vi' ? 'Báo cáo KPI → Slide' : 'KPI to Slide', action: () => handleLaunchUnifiedTool('vina_fin_slide') },
                            ]
                          : rolePreset === 'sales'
                          ? [
                              { label: lang === 'vi' ? 'VinaCRM Pipeline' : 'VinaCRM Pipeline', action: () => handleLaunchUnifiedTool('vina_crm_mini') },
                              { label: lang === 'vi' ? 'Cảnh báo Công nợ' : 'Debt Alerts', action: () => handleLaunchUnifiedTool('vina_expiry_alerts') },
                              { label: lang === 'vi' ? 'Ký hàng loạt ZIP' : 'Batch Sign ZIP', action: () => handleLaunchUnifiedTool('vina_batch_sign_zip') },
                              { label: lang === 'vi' ? 'Báo giá Bán hàng' : 'Sales Quote', action: () => handleLaunchUnifiedTool('sales_quote') },
                            ]
                          : rolePreset === 'manager'
                          ? [
                              { label: lang === 'vi' ? 'VinaBoard Kế hoạch' : 'VinaBoard Strategy', action: () => handleLaunchUnifiedTool('vina_board') },
                              { label: lang === 'vi' ? 'Ghi âm Họp → VinaTask' : 'Meet → VinaTask', action: () => handleLaunchUnifiedTool('vina_meet_notes') },
                              { label: lang === 'vi' ? 'Báo cáo KPI → Slide' : 'KPI to Slide', action: () => handleLaunchUnifiedTool('vina_fin_slide') },
                              { label: lang === 'vi' ? 'Tra cứu VinaVault' : 'VinaVault Search', action: () => handleLaunchUnifiedTool('vina_vault_search') },
                            ]
                          : [
                              { label: lang === 'vi' ? 'Soạn Công văn NĐ 30' : 'Decree 30 Letter', action: () => handleCreateDoc('word') },
                              { label: lang === 'vi' ? 'Ký hàng loạt ZIP' : 'Batch Sign ZIP', action: () => handleLaunchUnifiedTool('vina_batch_sign_zip') },
                              { label: lang === 'vi' ? 'Xưởng Ảnh 0đ' : 'Office Photo Lab', action: () => handleLaunchUnifiedTool('vina_photo_lab') },
                              { label: lang === 'vi' ? 'VinaTask Sprint' : 'VinaTask Sprint', action: () => handleLaunchUnifiedTool('vina_task_hub') },
                            ]
                        ).map((qa) => (
                          <button
                            key={qa.label}
                            type="button"
                            onClick={() => {
                              setMobileQuickModeOpen(false);
                              qa.action();
                            }}
                            className="px-2.5 py-1 rounded-lg border border-blue-200/80 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-950/30 hover:bg-blue-100 text-[11px] font-semibold text-blue-700 dark:text-blue-300 transition-colors"
                          >
                            {qa.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Pinned Top 5 Tools (Always visible on md+, Collapsible on Mobile) */}
                    {pinnedToolIds.length > 0 && (
                      <div
                        className={`${
                          mobilePinnedOpen ? 'flex' : 'hidden md:flex'
                        } items-center gap-1.5 flex-wrap pt-2 border-t border-slate-100 dark:border-slate-800`}
                      >
                        <span className="hidden md:inline-flex text-[11px] font-bold text-amber-600 dark:text-amber-400 items-center gap-1">
                          <Star className="w-3 h-3 fill-current" />
                          <span>{lang === 'vi' ? `Top ${pinnedToolIds.length} Đã ghim:` : `Top ${pinnedToolIds.length} Pinned:`}</span>
                        </span>
                        {pinnedToolIds.map((pid) => {
                          const meta = ALL_UTILITIES.find((u) => u.id === pid);
                          if (!meta) return null;
                          const toolLabel = lang === 'vi' ? meta.titleVi : meta.titleEn;
                          return (
                            <span
                              key={pid}
                              className="inline-flex items-center gap-1 pl-2.5 pr-1 py-0.5 rounded-lg bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-900 text-[11px] font-semibold text-slate-800 dark:text-slate-200"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setMobilePinnedOpen(false);
                                  handleLaunchUnifiedTool(meta.id);
                                }}
                                className="hover:text-blue-600 dark:hover:text-blue-400 text-left"
                              >
                                {toolLabel}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleShareDeepLink(
                                    { section: 'utilities', tool: meta.id },
                                    toolLabel
                                  )
                                }
                                className="p-0.5 text-slate-400 hover:text-blue-600"
                                title={lang === 'vi' ? 'Sao chép link tiện ích' : 'Copy tool link'}
                              >
                                <Share2 className="w-2.5 h-2.5" />
                              </button>
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  {/* Interactive Showcase Display Deck — Single-Row 5-Column Strip on Mobile & Desktop */}
                  <section
                    aria-label={lang === 'vi' ? 'Khay hiển thị Showcase' : 'Workspace Showcase Display'}
                    className="grid grid-cols-5 gap-1 sm:gap-2 md:gap-2.5"
                  >
                    {(
                      [
                        {
                          id: 'docs',
                          icon: FolderOpen,
                          title: lang === 'vi' ? 'Tài liệu gần đây' : 'Recent Files',
                          shortTitle: lang === 'vi' ? 'Tài liệu' : 'Files',
                          metric: `${allDocs.length} ${lang === 'vi' ? 'tệp' : 'files'}`,
                          shortMetric: `${allDocs.length}`,
                          desc: lang === 'vi' ? 'Mở nhanh Doc · Sheet · Slide' : 'Quick open workspace files',
                          accent: 'text-blue-600 dark:text-blue-400',
                          iconBg: 'bg-blue-50 dark:bg-blue-950/60',
                          activeRing: 'border-blue-500 ring-1 ring-blue-500/25 bg-blue-50/35 dark:bg-blue-950/20',
                        },
                        {
                          id: 'cloud',
                          icon: Cloud,
                          title: 'VinaDrive Cloud',
                          shortTitle: 'Drive',
                          metric: lang === 'vi' ? 'Từ 9k₫ / 50GB' : 'From 9k / 50GB',
                          shortMetric: '9k₫',
                          desc: lang === 'vi' ? 'Lưu trữ đám mây giá hạt dẻ' : 'Vietnam cloud storage drive',
                          accent: 'text-emerald-600 dark:text-emerald-400',
                          iconBg: 'bg-emerald-50 dark:bg-emerald-950/60',
                          activeRing: 'border-emerald-500 ring-1 ring-emerald-500/25 bg-emerald-50/35 dark:bg-emerald-950/20',
                        },
                        {
                          id: 'utilities',
                          icon: Layers,
                          title: lang === 'vi' ? 'Trung tâm Tiện ích' : 'Office Utilities',
                          shortTitle: lang === 'vi' ? 'Tiện ích' : 'Tools',
                          metric: lang === 'vi' ? '73 công cụ 0đ' : '73 local tools',
                          shortMetric: '73',
                          desc: lang === 'vi' ? 'Hóa đơn QR, dấu đỏ, ký eSign' : 'Invoice QR, stamp, eSign',
                          accent: 'text-indigo-600 dark:text-indigo-400',
                          iconBg: 'bg-indigo-50 dark:bg-indigo-950/60',
                          activeRing: 'border-indigo-500 ring-1 ring-indigo-500/25 bg-indigo-50/35 dark:bg-indigo-950/20',
                        },
                        {
                          id: 'templates',
                          icon: Sparkles,
                          title: lang === 'vi' ? 'Kho mẫu nổi bật' : 'Visual Templates',
                          shortTitle: lang === 'vi' ? 'Kho mẫu' : 'Templates',
                          metric: `${WORKSPACE_TEMPLATES.length}+ ${lang === 'vi' ? 'mẫu' : 'templates'}`,
                          shortMetric: `${WORKSPACE_TEMPLATES.length}+`,
                          desc: lang === 'vi' ? 'Báo cáo, P&L, Pitch Deck' : 'Reports, P&L & Pitch Decks',
                          accent: 'text-amber-600 dark:text-amber-400',
                          iconBg: 'bg-amber-50 dark:bg-amber-950/60',
                          activeRing: 'border-amber-500 ring-1 ring-amber-500/25 bg-amber-50/35 dark:bg-amber-950/20',
                        },
                        {
                          id: 'deadlines',
                          icon: AlarmClock,
                          title: lang === 'vi' ? 'Nhắc hạn & Việc' : 'Deadlines & Tasks',
                          shortTitle: lang === 'vi' ? 'Nhắc hạn' : 'Tasks',
                          metric: lang === 'vi' ? 'Tự quét' : 'Auto-scan',
                          shortMetric: lang === 'vi' ? 'Quét' : 'Scan',
                          desc: lang === 'vi' ? 'Theo dõi hạn nộp & duyệt ký' : 'Track due dates & tasks',
                          accent: 'text-rose-600 dark:text-rose-400',
                          iconBg: 'bg-rose-50 dark:bg-rose-950/60',
                          activeRing: 'border-rose-500 ring-1 ring-rose-500/25 bg-rose-50/35 dark:bg-rose-950/20',
                        },
                      ] as const
                    ).map((tile) => {
                      const active = hubShowcaseTab === tile.id;
                      const TIcon = tile.icon;
                      return (
                        <button
                          key={tile.id}
                          type="button"
                          onClick={() => setHubShowcaseTab(tile.id)}
                          aria-pressed={active}
                          className={`text-center md:text-left p-1.5 sm:p-2 md:p-3 rounded-xl border transition-all flex flex-col items-center md:items-stretch justify-between gap-1 md:gap-2 min-w-0 ${
                            active
                              ? tile.activeRing
                              : 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center justify-center md:justify-between gap-1.5 w-full">
                            <div className={`w-6 h-6 md:w-7 md:h-7 rounded-lg ${tile.iconBg} flex items-center justify-center shrink-0`}>
                              <TIcon className={`w-3.5 h-3.5 ${tile.accent}`} />
                            </div>
                            <span className="hidden md:inline text-[10.5px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums truncate">
                              {tile.metric}
                            </span>
                          </div>
                          <div className="min-w-0 w-full">
                            <div className="text-[10.5px] md:text-xs font-bold text-slate-900 dark:text-white truncate leading-tight">
                              <span className="md:hidden">{tile.shortTitle}</span>
                              <span className="hidden md:inline">{tile.title}</span>
                            </div>
                            <div className="md:hidden text-[9.5px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums truncate">
                              {tile.shortMetric}
                            </div>
                            <div className="hidden md:block text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                              {tile.desc}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </section>
                </>
              ) : (
                <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
                  <div className="flex items-center gap-3 min-w-0">
                    {(() => {
                      const mType: DocType = section === 'excel' ? 'excel' : section === 'ppt' ? 'ppt' : 'word';
                      const m = docAccent(mType);
                      const MIcon = m.icon;
                      return (
                        <>
                          <div className={`w-9 h-9 rounded-xl ${m.bg} ${m.color} flex items-center justify-center shrink-0`}>
                            <MIcon className="w-4.5 h-4.5" />
                          </div>
                          <div className="min-w-0">
                            <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                              {lang === 'vi' ? `Không gian ${m.label}` : `${m.label} Documents`}
                            </h1>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                              {filteredDocs.length} {lang === 'vi' ? 'tài liệu khả dụng' : 'documents'} ·{' '}
                              {availableDocFolders.length} {lang === 'vi' ? 'thư mục' : 'folders'}
                            </p>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => handleCreateDoc(section === 'excel' ? 'excel' : section === 'ppt' ? 'ppt' : 'word')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>
                        {section === 'excel'
                          ? t(lang, 'newExcel')
                          : section === 'ppt'
                          ? t(lang, 'newPpt')
                          : t(lang, 'newWord')}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={triggerOpenLocalFile}
                      disabled={localImportBusy}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold"
                    >
                      <FolderUp className="w-3.5 h-3.5" />
                      <span>{lang === 'vi' ? 'Mở từ máy tính' : 'Open Local'}</span>
                    </button>
                  </div>
                </section>
              )}

              {/* Showcase Stage: VinaDrive Cloud (Only shown when 'cloud' card is clicked on Hub) */}
              {section === 'hub' && hubShowcaseTab === 'cloud' && (
                <VinaDriveCloudView
                  lang={lang}
                  user={user}
                  currentPlan={userProfile?.plan || 'student_free'}
                  activeDriveTier={userProfile?.driveTier}
                  planExpiresAt={userProfile?.planExpiresAt || 0}
                  driveBonusGb={userProfile?.driveBonusGb || 0}
                  cmsConfig={cmsConfig}
                  officeDocs={allDocs}
                  compact
                  onOpenFullDrive={() => setSection('vinadrive')}
                  onOpenOfficeDoc={(id) => setActiveDocId(id)}
                  onSignIn={() => void handleGoogleSignIn()}
                  onSubmitUpgradeTicket={handleSubmitTicket}
                />
              )}

              {/* Showcase Stage: Categorized Office Utilities Directory (Only shown when 'utilities' card is clicked) */}
              {section === 'hub' && hubShowcaseTab === 'utilities' && (
                <OfficeUtilitiesDirectory
                  lang={lang}
                  onLaunchTool={handleLaunchUnifiedTool}
                  onPrefetchTool={prefetchToolChunk}
                  disabledToolIds={cmsConfig.disabledTools || []}
                  pinnedToolIds={pinnedToolIds}
                  externalCategory={hubUtilityCategory}
                  onCategoryChange={setHubUtilityCategory}
                  onTogglePinTool={handleTogglePinUtility}
                  onShareTool={(toolId, title) =>
                    void handleShareDeepLink({ section: 'utilities', tool: toolId }, title)
                  }
                />
              )}

              {/* Showcase Stage: Featured Visual Templates (Only shown when 'templates' card is clicked) */}
              {section === 'hub' && hubShowcaseTab === 'templates' && (
                <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                        {lang === 'vi' ? 'Kho mẫu có Hình ảnh, Biểu đồ & Sơ đồ nổi bật' : 'Visual Featured Templates'}
                      </h2>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {lang === 'vi' ? 'Bấm trực tiếp vào mẫu để khởi tạo ngay tài liệu hoàn chỉnh' : 'Click any template to create immediately'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection('templates')}
                      className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
                    >
                      {lang === 'vi' ? `Xem toàn bộ (${WORKSPACE_TEMPLATES.length})` : 'Browse all'}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {[
                      WORKSPACE_TEMPLATES.find((x) => x.id === 'ws_word_exec_quarterly') || WORKSPACE_TEMPLATES[0],
                      WORKSPACE_TEMPLATES.find((x) => x.id === 'ws_word_tech_proposal') || WORKSPACE_TEMPLATES[1],
                      WORKSPACE_TEMPLATES.find((x) => x.id === 'ws_excel_cashflow') || WORKSPACE_TEMPLATES[11],
                      WORKSPACE_TEMPLATES.find((x) => x.id === 'ws_ppt_pitch') || WORKSPACE_TEMPLATES[16],
                    ]
                      .filter(Boolean)
                      .map((tpl) => {
                        const meta = docAccent(tpl.docType);
                        const IconComp = meta.icon;
                        return (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => handleCreateFromTemplate(tpl)}
                            className="group text-left rounded-xl overflow-hidden bg-slate-50/60 dark:bg-slate-800/40 border border-slate-200/90 dark:border-slate-800 hover:border-blue-400 transition-all flex flex-col"
                          >
                            {tpl.previewImage && (
                              <div className="h-[92px] w-full overflow-hidden bg-slate-100 dark:bg-slate-800 border-b border-slate-200/70 dark:border-slate-800">
                                <img
                                  src={tpl.previewImage}
                                  alt={tpl.title}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                                />
                              </div>
                            )}
                            <div className="p-2.5 space-y-1">
                              <div className="flex items-center gap-1.5">
                                <div className={`w-5 h-5 rounded ${meta.bg} ${meta.color} flex items-center justify-center shrink-0`}>
                                  <IconComp className="w-3 h-3" />
                                </div>
                                <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                  {meta.label} · {tpl.categoryLabel}
                                </span>
                              </div>
                              <div className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">
                                {tpl.title}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                  </div>
                </section>
              )}

              {/* Showcase Stage: Deadlines & Action Checklist Hub (Only shown when 'deadlines' card is clicked) */}
              {section === 'hub' && hubShowcaseTab === 'deadlines' && (
                <Suspense fallback={null}>
                  <DeadlinesHubPanel
                    docs={allDocs}
                    lang={lang}
                    onOpenDoc={(id) => setActiveDocId(id)}
                  />
                </Suspense>
              )}

              {/* Cloud Sync Starter Import Prompt (Shown on Docs view when signed in with empty cloud) */}
              {(section !== 'hub' || hubShowcaseTab === 'docs') && user && cloudDocs.length === 0 && (
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {lang === 'vi'
                        ? 'Không gian đám mây của bạn đã sẵn sàng'
                        : 'Your Cloud Workspace is Ready'}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {lang === 'vi'
                        ? 'Tải ngay 3 mẫu tài liệu doanh nghiệp Việt Nam (Báo cáo VinaDoc, Doanh thu VinaSheet, Chiến lược VinaSlide) lên đám mây.'
                        : 'Load 3 executive templates (VinaDoc Report, VinaSheet Revenue, VinaSlide Strategy) into your cloud workspace.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSeedCloudStarters}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    <UploadCloud className="w-4 h-4" />
                    <span>{lang === 'vi' ? 'Nạp 3 mẫu doanh nghiệp' : 'Load 3 Enterprise Templates'}</span>
                  </button>
                </div>
              )}

              {/* Pro Compact Search, Filter, Folder, Sort & View Bar (Shown on Docs Showcase or Dedicated Doc Modules) */}
              {(section !== 'hub' || hubShowcaseTab === 'docs') && (
              <>
              <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2">
                <div className="relative flex-1 min-w-[180px] max-w-sm">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t(lang, 'searchPlaceholder')}
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
                    {(
                      [
                        { id: 'all', label: t(lang, 'filterAll') },
                        { id: 'starred', label: t(lang, 'filterStarred') },
                        { id: 'shared', label: t(lang, 'filterShared') },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setHubFilter(tab.id)}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-md whitespace-nowrap transition-colors ${
                          hubFilter === tab.id
                            ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {section === 'hub' && (
                    <select
                      value={docTypeFilter}
                      onChange={(e) => setDocTypeFilter(e.target.value as 'all' | DocType)}
                      className="px-2 py-1.5 text-[11px] font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      <option value="all">{lang === 'vi' ? 'Mọi loại tệp' : 'All types'}</option>
                      <option value="word">VinaDoc</option>
                      <option value="excel">VinaSheet</option>
                      <option value="ppt">VinaSlide</option>
                    </select>
                  )}

                  {availableDocFolders.length > 0 && (
                    <select
                      value={docFolderFilter}
                      onChange={(e) => setDocFolderFilter(e.target.value)}
                      className="px-2 py-1.5 text-[11px] font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 max-w-[140px]"
                    >
                      <option value="all">{lang === 'vi' ? 'Mọi thư mục' : 'All folders'}</option>
                      {availableDocFolders.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  )}

                  <button
                    type="button"
                    onClick={() => setDocSortBy((prev) => (prev === 'updated' ? 'title' : 'updated'))}
                    className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                    title={lang === 'vi' ? 'Đổi thứ tự sắp xếp' : 'Toggle sort order'}
                  >
                    <ArrowUpDown className="w-3 h-3" />
                    <span>{docSortBy === 'updated' ? (lang === 'vi' ? 'Mới nhất' : 'Latest') : 'A–Z'}</span>
                  </button>

                  <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setDocViewMode('list')}
                      className={`p-1 rounded-md ${
                        docViewMode === 'list'
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500'
                      }`}
                      title={lang === 'vi' ? 'Chế độ danh sách' : 'List view'}
                    >
                      <List className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDocViewMode('grid')}
                      className={`p-1 rounded-md ${
                        docViewMode === 'grid'
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500'
                      }`}
                      title={lang === 'vi' ? 'Chế độ lưới thẻ' : 'Card grid view'}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Documents List / Grid (High-density SaaS Layout) */}
              <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900/60">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    {t(lang, 'recentDocs')}
                  </h2>
                  <span className="text-xs font-medium text-slate-500 tabular-nums">
                    {filteredDocs.length} {lang === 'vi' ? 'tài liệu' : 'files'}
                  </span>
                </div>

                {filteredDocs.length === 0 ? (
                  <div className="p-8 text-center space-y-2">
                    <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      {t(lang, 'emptyDocsTitle')}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                      {t(lang, 'emptyDocsDesc')}
                    </p>
                  </div>
                ) : docViewMode === 'grid' ? (
                  <div className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {filteredDocs.map((docItem) => {
                      const meta = docAccent(docItem.type);
                      const IconComp = meta.icon;
                      return (
                        <div
                          key={docItem.id}
                          onClick={() => setActiveDocId(docItem.id)}
                          className="group p-3 rounded-xl border border-slate-200/90 dark:border-slate-800 hover:border-blue-400 bg-slate-50/40 dark:bg-slate-950/30 hover:bg-white dark:hover:bg-slate-800/70 cursor-pointer transition-all flex flex-col justify-between gap-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className={`w-8 h-8 rounded-lg ${meta.bg} ${meta.color} flex items-center justify-center shrink-0`}>
                              <IconComp className="w-4 h-4" />
                            </div>
                            <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                              <button
                                type="button"
                                onClick={() => handleToggleStar(docItem)}
                                className={`p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-700 ${
                                  docItem.starred ? 'text-amber-500' : 'text-slate-400'
                                }`}
                              >
                                <Star className={`w-3.5 h-3.5 ${docItem.starred ? 'fill-current' : ''}`} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteDoc(docItem)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">
                                {docItem.title}
                              </span>
                              {docItem.confidential && <Lock className="w-3 h-3 text-red-600 shrink-0" />}
                            </div>
                            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                              <span className="truncate">{meta.label} · {docItem.folder}</span>
                              <span className="tabular-nums shrink-0 ml-2">
                                {new Date(docItem.updatedAt).toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-US')}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
                    {filteredDocs.map((docItem) => {
                      const meta = docAccent(docItem.type);
                      const IconComp = meta.icon;
                      return (
                        <div
                          key={docItem.id}
                          onClick={() => setActiveDocId(docItem.id)}
                          className="group px-3.5 sm:px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 active:bg-slate-100 dark:active:bg-slate-800 cursor-pointer transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div className={`w-8 h-8 rounded-lg ${meta.bg} ${meta.color} flex items-center justify-center shrink-0`}>
                              <IconComp className="w-4 h-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                                  {docItem.title}
                                </span>
                                {docItem.confidential && (
                                  <Lock className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0" />
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                                <span className="font-medium">{meta.label}</span>
                                <span className="hidden sm:inline" aria-hidden="true">·</span>
                                <span className="hidden sm:inline truncate">{docItem.folder}</span>
                                <span className="hidden md:inline" aria-hidden="true">·</span>
                                <span className="hidden md:inline truncate">{docItem.lastEditedBy}</span>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums shrink-0">
                                  {new Date(docItem.updatedAt).toLocaleDateString(
                                    lang === 'vi' ? 'vi-VN' : 'en-US'
                                  )}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div
                            className="flex items-center gap-0.5 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => handleToggleStar(docItem)}
                              className={`p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-700 ${
                                docItem.starred ? 'text-amber-500' : 'text-slate-400'
                              }`}
                              title="Star"
                            >
                              <Star className={`w-4 h-4 ${docItem.starred ? 'fill-current' : ''}`} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteDoc(docItem)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                              title={t(lang, 'deleteDoc')}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
              </>
              )}
            </div>
          )}
          </Suspense>
        </main>
        <WorkspaceRightSidePanel
          lang={lang}
          isOnline={isOnline}
          allDocs={allDocs}
          activeDoc={null}
          offlineQueue={offlineQueue}
          onFlushOfflineQueue={handleFlushOfflineQueue}
          onOpenDoc={(id) => setActiveDocId(id)}
          onSyncAllCrossLinks={handleSyncAllCrossLinks}
          onCreateMeetingMinutes={() => setHubAutomationModal('meeting')}
        />
        </div>
      </div>

      {/* Center Orb Quick Launcher Bottom Sheet: Create Docs + 6 VinaNext Breakthrough Tools */}
      {mobileCreateSheetOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end">
          <div
            className="flex-1 bg-slate-950/45 backdrop-blur-[2px]"
            onClick={() => setMobileCreateSheetOpen(false)}
          />
          <div className="bg-white dark:bg-slate-900 rounded-t-3xl border-t border-slate-200 dark:border-slate-800 px-4 pt-3 pb-7 shadow-2xl space-y-4 max-h-[82vh] overflow-y-auto">
            <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto" />
            <div className="flex items-center justify-between px-1">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {lang === 'vi' ? 'Trung tâm VinaNext & Tạo nhanh' : 'VinaNext Hub & Quick Create'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {lang === 'vi' ? 'Khởi tạo tài liệu hoặc mở ngay 6 công cụ đột phá' : 'Create files or open 6 automation tools'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileCreateSheetOpen(false)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 4-column Quick Create Row */}
            <div className="grid grid-cols-4 gap-2">
              {[
                {
                  label: 'VinaDoc',
                  icon: FileText,
                  cls: 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400',
                  action: () => {
                    setMobileCreateSheetOpen(false);
                    handleCreateDoc('word');
                  },
                },
                {
                  label: 'VinaSheet',
                  icon: FileSpreadsheet,
                  cls: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400',
                  action: () => {
                    setMobileCreateSheetOpen(false);
                    handleCreateDoc('excel');
                  },
                },
                {
                  label: 'VinaSlide',
                  icon: Presentation,
                  cls: 'bg-orange-50 dark:bg-orange-950/50 text-orange-700 dark:text-orange-400',
                  action: () => {
                    setMobileCreateSheetOpen(false);
                    handleCreateDoc('ppt');
                  },
                },
                {
                  label: 'VinaPDF',
                  icon: FileCheck2,
                  cls: 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400',
                  action: () => {
                    setMobileCreateSheetOpen(false);
                    setSection('vinapdf');
                  },
                },
              ].map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={q.action}
                  className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-1 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 active:scale-95 transition-transform"
                >
                  <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${q.cls}`}>
                    <q.icon className="w-4.5 h-4.5" />
                  </span>
                  <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200">{q.label}</span>
                </button>
              ))}
            </div>

            {/* 6 VinaNext Pro Breakthrough Tools */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold text-emerald-800 dark:text-emerald-400 px-1">
                {lang === 'vi' ? '6 Công cụ Đột phá VinaNext Pro' : '6 VinaNext Pro Modules'}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    {
                      tab: 'vinaform' as const,
                      icon: QrCode,
                      title: 'VinaForm & QR',
                      sub: lang === 'vi' ? 'Thu thập QR ngoại tuyến' : 'Offline QR intake',
                    },
                    {
                      tab: 'bulksign' as const,
                      icon: FileSignature,
                      title: lang === 'vi' ? 'Ký số hàng loạt' : 'Bulk e-Sign',
                      sub: lang === 'vi' ? 'Nhắc ký tự động SHA-256' : 'Auto reminders',
                    },
                    {
                      tab: 'knowledge' as const,
                      icon: BookOpen,
                      title: 'VinaKnowledge',
                      sub: lang === 'vi' ? 'Hỏi đáp toàn kho tài liệu' : 'Cited corpus Q&A',
                    },
                    {
                      tab: 'automate' as const,
                      icon: Workflow,
                      title: 'VinaAutomate',
                      sub: lang === 'vi' ? 'Tự động hóa liên phân hệ' : 'No-code workflows',
                    },
                    {
                      tab: 'phonescan' as const,
                      icon: Smartphone,
                      title: lang === 'vi' ? 'Quét ĐT → Máy tính' : 'Phone QR Scan',
                      sub: lang === 'vi' ? 'Chụp HĐ, CCCD qua QR' : 'Instant camera OCR',
                    },
                    {
                      tab: 'brandaudit' as const,
                      icon: Palette,
                      title: lang === 'vi' ? 'Kiểm định Thương hiệu' : 'Brand Auditor',
                      sub: lang === 'vi' ? 'Sửa đồng loạt font/màu' : '1-click brand fix',
                    },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.tab}
                    type="button"
                    onClick={() => {
                      setVinaNextTab(item.tab);
                      setSection('vinanext');
                      setMobileCreateSheetOpen(false);
                    }}
                    className="flex items-start gap-2.5 p-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-800/50 active:bg-emerald-50/60 dark:active:bg-emerald-950/30 text-left transition-colors"
                  >
                    <span className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                      <item.icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{item.title}</div>
                      <div className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate mt-0.5">{item.sub}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Signature 5-Tab VinaOffice Bottom Navigation Bar (Emerald-Gold Elevated Center Orb) */}
      <VinaBottomNavBar
        className="lg:hidden"
        ariaLabel={lang === 'vi' ? 'Thanh điều hướng VinaOffice' : 'VinaOffice Mobile Navigation'}
        items={[
          {
            id: 'hub',
            label: lang === 'vi' ? 'Trang chủ' : 'Home',
            icon: Home,
            active: section === 'hub' || ['word', 'excel', 'ppt'].includes(section),
            onClick: () => setSection('hub'),
          },
          {
            id: 'suite',
            label: lang === 'vi' ? 'Phân hệ' : 'Modules',
            icon: LayoutGrid,
            active: ['templates', 'vinapdf', 'vinahub', 'vinadata', 'converters'].includes(section),
            onClick: () => setSection('templates'),
          },
          {
            id: 'vinanext_orb',
            label: 'VinaNext',
            icon: Sparkles,
            isCenterHero: true,
            active: section === 'vinanext' || mobileCreateSheetOpen,
            onClick: () => setMobileCreateSheetOpen((v) => !v),
          },
          {
            id: 'vinaflow',
            label: lang === 'vi' ? 'Trình ký' : 'Sign',
            icon: Stamp,
            badgeCount: pendingSignBadgeCount,
            active: section === 'vinaflow',
            onClick: () => setSection('vinaflow'),
          },
          {
            id: 'account',
            label: lang === 'vi' ? 'Tài khoản' : 'Account',
            icon: UserIcon,
            active: section === 'account' || section === 'plans',
            onClick: () => setSection('account'),
          },
        ]}
      />

      <Suspense fallback={null}>
      {hubAutomationModal === 'meeting' && (
        <MeetingMinutesModal
          lang={lang}
          onClose={() => setHubAutomationModal(null)}
          onCreateWordDoc={(docTitle, wordPayload) => handleCreateCustomDoc('word', docTitle, wordPayload, 'Biên bản Họp')}
          onCreateExcelTasks={(sheetTitle, excelPayload) => handleCreateCustomDoc('excel', sheetTitle, excelPayload, 'Họp & Giao việc')}
        />
      )}

      {hubAutomationModal === 'invoices' && (
        <BatchInvoiceOcrModal
          lang={lang}
          onClose={() => setHubAutomationModal(null)}
          onExportRowsToExcel={(rows) => void handleCreateExcelFromInvoices(rows)}
        />
      )}

      {hubAutomationModal === 'profile' && (
        <CompanyProfileAndWorkflowModal
          lang={lang}
          initialTab="profile"
          onClose={() => setHubAutomationModal(null)}
        />
      )}

      {proOfficeModal === 'mail_merge' && (
        <SmartMailMergeModal
          lang={lang}
          docs={allDocs}
          onClose={() => setProOfficeModal(null)}
          onCreateWordDoc={(docTitle, wordPayload) =>
            handleCreateCustomDoc('word', docTitle, wordPayload, 'Trộn thư & Hợp đồng')
          }
        />
      )}

      {proOfficeModal === 'approval' && (
        <DigitalApprovalStampModal
          lang={lang}
          onClose={() => setProOfficeModal(null)}
          onCreateWordDoc={(docTitle, wordPayload) =>
            handleCreateCustomDoc('word', docTitle, wordPayload, 'Ký duyệt QR')
          }
        />
      )}

      {proOfficeModal === 'diff' && (
        <ContractDiffModal
          lang={lang}
          docs={allDocs}
          onClose={() => setProOfficeModal(null)}
          onCreateWordDoc={(docTitle, wordPayload) =>
            handleCreateCustomDoc('word', docTitle, wordPayload, 'Đối chiếu Hợp đồng')
          }
        />
      )}

      {proOfficeModal === 'id_ocr' && (
        <IdCardGpkdOcrModal
          lang={lang}
          onClose={() => setProOfficeModal(null)}
          onCreateWordDoc={(docTitle, wordPayload) =>
            handleCreateCustomDoc('word', docTitle, wordPayload, 'Hồ sơ Pháp lý')
          }
        />
      )}

      {proOfficeModal === 'email' && (
        <ExecutiveEmailComposerModal
          lang={lang}
          docs={allDocs}
          onClose={() => setProOfficeModal(null)}
          onCreateWordDoc={(docTitle, wordPayload) =>
            handleCreateCustomDoc('word', docTitle, wordPayload, 'Email Công việc')
          }
        />
      )}

      {proOfficeModal === 'command_hub' && (
        <OfficeCommandHubModal
          lang={lang}
          docs={allDocs}
          onOpenDoc={(docId) => setActiveDocId(docId)}
          onClose={() => setProOfficeModal(null)}
        />
      )}

      {proOfficeModal === 'vat_ledger' && (
        <VatInvoiceLedgerModal
          lang={lang}
          onClose={() => setProOfficeModal(null)}
          onExportToVinaSheet={(sheetTitle, excelPayload) =>
            handleCreateCustomDoc('excel', sheetTitle, excelPayload, 'Bảng kê Hóa đơn VAT')
          }
        />
      )}

      {proOfficeModal === 'legal_audit' && (
        <LegalContractAuditorModal
          lang={lang}
          docs={allDocs}
          onClose={() => setProOfficeModal(null)}
          onCreateWordDoc={(docTitle, wordPayload) =>
            handleCreateCustomDoc('word', docTitle, wordPayload, 'Thẩm định Pháp lý')
          }
        />
      )}

      {proOfficeModal === 'doc_to_slide' && (
        <DocToVinaSlideModal
          lang={lang}
          docs={allDocs}
          onClose={() => setProOfficeModal(null)}
          onCreatePptDoc={(deckTitle, pptPayload) =>
            handleCreateCustomDoc('ppt', deckTitle, pptPayload, 'Thuyết trình VinaSlide')
          }
        />
      )}

      {proOfficeModal === 'industry_bundles' && (
        <SmartIndustryBundlesModal
          lang={lang}
          onClose={() => setProOfficeModal(null)}
          onCreateWordDocsBatch={(items) => {
            items.forEach((item) => {
              handleCreateCustomDoc('word', item.title, item.payload, item.folder);
            });
          }}
        />
      )}

      {showFeatureGuideModal && (
        <FeatureGuideModal
          lang={lang}
          onClose={() => setShowFeatureGuideModal(false)}
          onOpenInVinaDoc={(docTitle, wordPayload) =>
            handleCreateCustomDoc('word', docTitle, wordPayload, 'Hướng dẫn Sử dụng')
          }
        />
      )}

      {proOfficeModal === 'approval_share' && (
        <ApprovalAndProtectedShareModal
          lang={lang}
          docs={allDocs}
          currentUserName={userProfile?.displayName || user?.displayName || 'Quản trị viên'}
          onClose={() => setProOfficeModal(null)}
          onCreateWordDoc={(docTitle, wordPayload) =>
            handleCreateCustomDoc('word', docTitle, wordPayload, 'Nhật ký Phê duyệt')
          }
        />
      )}

      {proOfficeModal === 'student_study' && (
        <StudentStudyAndThesisModal
          lang={lang}
          onClose={() => setProOfficeModal(null)}
          onCreateWordDoc={(docTitle, wordPayload, folder) =>
            handleCreateCustomDoc('word', docTitle, wordPayload, folder || 'Học tập & Luận văn')
          }
        />
      )}
      </Suspense>

      {sharedQuickModals}

      {showQuickTour && (
        <QuickStartTourModal
          open={showQuickTour}
          onFinish={() => {
            markQuickTourDone();
            setShowQuickTour(false);
          }}
        />
      )}

      {!embeddedInErp && (showRenewalModal || (licenseState.isExpired && !isAdmin)) && (
        <LicenseRenewalModal
          open={showRenewalModal || (licenseState.isExpired && !isAdmin)}
          forceLock={licenseState.isExpired && !isAdmin}
          license={licenseState}
          user={user}
          cmsConfig={cmsConfig}
          officeDocs={allDocs}
          onSignIn={() => void handleGoogleSignIn()}
          onClose={() => setShowRenewalModal(false)}
        />
      )}

      {showReleaseNotesModal && (
        <div
          className="fixed inset-0 z-[130] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          onClick={() => setShowReleaseNotesModal(false)}
        >
          <div
            className="w-full max-w-xl max-h-[85vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-gradient-to-r from-blue-700 to-indigo-700 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={BRAND_LOGO_URL}
                  alt="VinaOffice AI"
                  className="w-9 h-9 rounded-xl bg-white/10 p-1 object-contain shrink-0"
                />
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold truncate">
                    VinaOffice AI · {APP_VERSION_TAG}
                  </h3>
                  <p className="text-[11.5px] text-blue-100 truncate">
                    {lang === 'vi'
                      ? 'Lịch sử phiên bản & các tính năng mới vừa nâng cấp'
                      : 'Version history & latest upgrades'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowReleaseNotesModal(false)}
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition-colors shrink-0"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {APP_RELEASE_HISTORY.map((rel, idx) => (
                <div
                  key={rel.version}
                  className={`rounded-xl border p-4 space-y-2 ${
                    idx === 0
                      ? 'border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/30'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white font-mono text-[11px] font-bold">
                        v{rel.version}
                      </span>
                      {idx === 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                          {lang === 'vi' ? 'Mới nhất' : 'Latest'}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                      {rel.date}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {lang === 'vi' ? rel.titleVi : rel.titleEn}
                  </div>
                  <ul className="space-y-1 text-[11.5px] text-slate-600 dark:text-slate-300 list-disc pl-4">
                    {(lang === 'vi' ? rel.highlightsVi : rel.highlightsEn).map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {shareToast && (
        <div className="fixed bottom-20 lg:bottom-6 right-5 z-[80] px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-xl border border-slate-700 flex items-center gap-2">
          <Share2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>{shareToast}</span>
        </div>
      )}

      <OfflineIndicator lang={lang} />
    </div>
    {persistentCallOverlay}
    </>
  );
}

export function VinaOfficeEmbeddedWorkspace({
  erpContext,
  initialApp,
}: {
  erpContext: NexoErpContextBridge;
  initialApp?: string;
}) {
  const initialLang: AppLanguage =
    typeof window !== 'undefined' && localStorage.getItem('vinaoffice_lang') === 'en' ? 'en' : 'vi';
  return (
    <ErrorBoundary>
      <NetVietProvider appLang={initialLang}>
        <Suspense
          fallback={
            <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center bg-[#F6F8FA] dark:bg-slate-950 text-slate-600 dark:text-slate-300 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                <div className="w-4 h-4 rounded-full border-2 border-[#0F766E] border-t-transparent animate-spin" />
                <span>{initialLang === 'vi' ? 'Đang mở không gian VinaOffice v1.9.0...' : 'Loading VinaOffice v1.9.0 workspace...'}</span>
              </div>
            </div>
          }
        >
          <div data-initial-app={initialApp || undefined} className="contents">
            <VinaOfficeApp erpContext={erpContext} />
          </div>
        </Suspense>
        <NetVietTaskbarDock />
      </NetVietProvider>
    </ErrorBoundary>
  );
}

export default function App() {
  const initialLang: AppLanguage =
    typeof window !== 'undefined' && localStorage.getItem('vinaoffice_lang') === 'en' ? 'en' : 'vi';
  return (
    <ErrorBoundary>
      <NetVietProvider appLang={initialLang}>
        <VinaSplashScreen lang={initialLang} />
        <Suspense
          fallback={
            <div className="min-h-screen flex items-center justify-center bg-[#F6F8FA] dark:bg-slate-950 text-slate-600 dark:text-slate-300 text-xs font-medium">
              <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                <div className="w-4 h-4 rounded-full border-2 border-[#0F766E] border-t-transparent animate-spin" />
                <span>{initialLang === 'vi' ? 'Đang mở ứng dụng VinaOffice...' : 'Loading VinaOffice workspace...'}</span>
              </div>
            </div>
          }
        >
          <VinaOfficeApp />
        </Suspense>
        <NetVietTaskbarDock />
      </NetVietProvider>
    </ErrorBoundary>
  );
}
