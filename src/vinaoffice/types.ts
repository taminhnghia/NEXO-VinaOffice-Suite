export type AppLanguage = 'vi' | 'en';
export type DocType = 'word' | 'excel' | 'ppt';
export type ShareMode = 'private' | 'team_view' | 'team_edit';

export interface WordFloatingObject {
  id: string;
  kind: 'textbox' | 'image' | 'signature' | 'stamp' | 'shape';
  x: number; // px from left of page
  y: number; // px from top of page
  w: number; // px
  h: number; // px
  rotate?: number; // degrees
  text?: string;
  imageUrl?: string;
  bg?: string;
  borderColor?: string;
  borderWidth?: number;
  borderStyle?: 'solid' | 'dashed' | 'dotted' | 'none';
  textColor?: string;
  fontSize?: number;
  fontFamily?: string;
  align?: 'left' | 'center' | 'right';
  opacity?: number;
  zIndex?: number;
  rounded?: number;
  shadow?: boolean;
  shapeKind?: 'rect' | 'rounded' | 'pill' | 'callout';
}

export interface WordTrackedChange {
  id: string;
  kind: 'insert' | 'delete' | 'redline';
  originalText: string;
  newText: string;
  author: string;
  reason?: string;
  severity?: 'high' | 'medium' | 'low';
  status: 'pending' | 'accepted' | 'rejected';
  timestamp: number;
}

export interface WordLiveExcelLink {
  id: string;
  excelDocId: string;
  sheetId: string;
  range: string;
  title: string;
  includeChart?: boolean;
  lastSyncedAt: number;
}

export interface WordCustomMargins {
  top: number;    // cm
  bottom: number; // cm
  left: number;   // cm
  right: number;  // cm
}

export interface WordInlineCommentReply {
  id: string;
  author: string;
  text: string;
  timestamp: number;
}

export interface WordInlineComment {
  id: string;
  quote: string;
  author: string;
  text: string;
  mentions?: string[];
  resolved: boolean;
  timestamp: number;
  replies: WordInlineCommentReply[];
}

export interface WordQuickPart {
  id: string;
  title: string;
  category: string;
  html: string;
}

export interface WordProtectionConfig {
  mode: 'none' | 'readonly' | 'comment_only';
  passwordHash?: string;
  lockedBy?: string;
}

export interface WordAutoCorrectRule {
  id: string;
  trigger: string;
  replacement: string;
  enabled: boolean;
}

export interface WordVersionSnapshot {
  id: string;
  label: string;
  html: string;
  wordCount: number;
  timestamp: number;
}

export interface WordEndnote {
  id: string;
  num: number;
  text: string;
}

export type WordDocumentTheme =
  | 'default'
  | 'nd30_official'
  | 'corporate_blue'
  | 'academic_thesis'
  | 'modern_minimal'
  | 'editorial_press';

export type WordPageNumberFormat = 'arabic' | 'page_of_total' | 'roman_lower' | 'roman_upper';
export type WordPageNumberPosition =
  | 'header_left'
  | 'header_center'
  | 'header_right'
  | 'footer_left'
  | 'footer_center'
  | 'footer_right';
export type WordViewMode = 'print' | 'two_page' | 'web' | 'draft' | 'pageless';
export type WordCitationStyle = 'APA' | 'IEEE' | 'MLA' | 'TCVN';
export type WordTabAlign = 'left' | 'center' | 'right' | 'decimal' | 'bar';
export type WordTabLeader = 'none' | 'dots' | 'dashes' | 'underline';

export interface WordTabStop {
  id: string;
  cm: number;
  align: WordTabAlign;
  leader: WordTabLeader;
}

export interface WordBookmark {
  id: string;
  name: string;
  snippet: string;
  createdAt: number;
}

export interface WordCitationSource {
  id: string;
  type: 'book' | 'journal' | 'website' | 'legal';
  author: string;
  title: string;
  year: string;
  publisher?: string;
  url?: string;
}

export interface WordDocProperties {
  author?: string;
  organization?: string;
  subject?: string;
  keywords?: string;
  category?: string;
}

export interface WordStickyNote {
  id: string;
  text: string;
  color: 'yellow' | 'pink' | 'blue' | 'green';
  pinned?: boolean;
  createdAt: number;
}

export interface WordDocTab {
  id: string;
  title: string;
  html: string;
  parentId?: string;
  icon?: string;
  updatedAt: number;
}

export interface WordApprovalSigner {
  id: string;
  name: string;
  role: string;
  email: string;
  status: 'pending' | 'approved' | 'rejected';
  signedAt?: number;
  note?: string;
  signatureText?: string;
}

export interface WordApprovalWorkflow {
  enabled: boolean;
  title: string;
  dueDate: string;
  autoLockOnApprove: boolean;
  resetOnEdit: boolean;
  locked: boolean;
  contentHash?: string;
  signers: WordApprovalSigner[];
  updatedAt: number;
}

export interface WordInlineSuggestion {
  id: string;
  type: 'insert' | 'delete' | 'replace';
  originalText: string;
  suggestedText: string;
  author: string;
  timestamp: number;
  status: 'pending' | 'accepted' | 'rejected';
}

export interface WordPayload {
  html: string;
  fontFamily: string;
  pageSize: 'A4' | 'Letter' | 'A5';
  orientation?: 'portrait' | 'landscape';
  margins: 'normal' | 'narrow' | 'wide' | 'vn_official' | 'custom';
  customMargins?: WordCustomMargins;
  firstLineIndentCm?: number;
  hangingIndentCm?: number;
  indentLeftCm?: number;
  indentRightCm?: number;
  paragraphSpaceBeforePt?: number;
  paragraphSpaceAfterPt?: number;
  columns?: 1 | 2 | 3;
  lineSpacing?: number;
  hyphenation?: boolean;
  viewMode?: WordViewMode;
  showGridlines?: boolean;
  highlightMergeFields?: boolean;
  pageColor?: 'white' | 'ivory' | 'sky' | 'sepia' | 'eye_green' | 'dark';
  pageBorder?: 'none' | 'thin' | 'double' | 'shadow' | 'dashed' | 'ornate';
  pageBorderColor?: string;
  tabStops?: WordTabStop[];
  documentTheme?: WordDocumentTheme;
  headerText?: string;
  footerText?: string;
  differentFirstPage?: boolean;
  showPageNumbers?: boolean;
  pageNumberFormat?: WordPageNumberFormat;
  pageNumberPosition?: WordPageNumberPosition;
  pageNumberStartAt?: number;
  showRuler?: boolean;
  showFormattingMarks?: boolean;
  showLineNumbers?: boolean;
  headingNumbering?: 'none' | 'decimal' | 'roman' | 'vn_legal';
  protection?: WordProtectionConfig;
  inlineComments?: WordInlineComment[];
  quickParts?: WordQuickPart[];
  autoCorrectRules?: WordAutoCorrectRule[];
  bookmarks?: WordBookmark[];
  citations?: WordCitationSource[];
  citationStyle?: WordCitationStyle;
  docProperties?: WordDocProperties;
  stickyNotes?: WordStickyNote[];
  indexTerms?: string[];
  endnotes?: WordEndnote[];
  localVersions?: WordVersionSnapshot[];
  trackChangesEnabled?: boolean;
  trackedChanges?: WordTrackedChange[];
  liveExcelLinks?: WordLiveExcelLink[];
  zoom: number;
  watermarkText?: string;
  watermarkOpacity?: number;
  objects?: WordFloatingObject[];
  docTabs?: WordDocTab[];
  activeTabId?: string;
  suggestingMode?: boolean;
  pendingSuggestions?: WordInlineSuggestion[];
  coverImage?: string;
  summary?: string;
  collapsibleHeadingsEnabled?: boolean;
  autoMarkdownEnabled?: boolean;
  approvalWorkflow?: WordApprovalWorkflow;
}

export type CellFormatType =
  | 'general'
  | 'vnd'
  | 'usd'
  | 'eur'
  | 'percent'
  | 'number'
  | 'accounting'
  | 'date'
  | 'datetime'
  | 'scientific'
  | 'text';

export interface CellStyle {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  align?: 'left' | 'center' | 'right';
  vAlign?: 'top' | 'middle' | 'bottom';
  indent?: number;
  textRotation?: 0 | 45 | -45 | 90;
  hyperlink?: string;
  bg?: string;
  color?: string;
  fontFamily?: string;
  fontSize?: number;
  format?: CellFormatType;
  decimals?: number;
  wrap?: boolean;
  border?: 'none' | 'all' | 'bottom' | 'thick';
}

export interface ExcelMergeRange {
  start: string; // e.g. "A1"
  end: string;   // e.g. "D1"
}

export interface ExcelSparklineConfig {
  range: string; // e.g. "B2:E2"
  type: 'line' | 'bar' | 'winloss';
  color?: string;
}

export interface ExcelRowGroup {
  id: string;
  label: string;
  startRow: number; // 1-indexed
  endRow: number;   // 1-indexed
  collapsed?: boolean;
}

export interface ExcelConditionalRule {
  id: string;
  range: string; // e.g. "B2:B20"
  kind:
    | 'color_scale_gyr'
    | 'color_scale_blue'
    | 'icon_arrows'
    | 'icon_traffic'
    | 'duplicates'
    | 'top10pct'
    | 'above_avg'
    | 'below_avg';
}

export interface ExcelColumnFilter {
  excludedValues?: string[];
  numOp?: 'none' | 'gt' | 'lt' | 'gte' | 'lte' | 'between';
  numVal1?: string;
  numVal2?: string;
}

export interface ExcelCellEditEntry {
  id: string;
  cell: string;
  oldVal: string;
  newVal: string;
  author: string;
  timestamp: number;
}

export interface ExcelCellImage {
  url: string;
  label?: string;
}

export interface ExcelSmartTable {
  id: string;
  name: string;
  range: string;
  headerBg: string;
  banded: boolean;
  groupByCol?: string;
  showFooterTotal?: boolean;
}

export interface ExcelFilterView {
  id: string;
  name: string;
  columnFilters: Record<string, ExcelColumnFilter>;
  createdAt: number;
}

export interface ExcelSheet {
  id: string;
  name: string;
  tabColor?: string;
  cells: Record<string, string>; // key e.g. "A1", value e.g. "=SUM(B2:B6)" or "125000000"
  styles: Record<string, CellStyle>;
  colWidths?: Record<string, number>;
  rowHeights?: Record<number, number>;
  hiddenRows?: number[];
  hiddenCols?: string[];
  colCount?: number;
  merges?: ExcelMergeRange[];
  validations?: Record<string, string[]>; // e.g. { "C2": ["Đã duyệt", "Chờ duyệt", "Từ chối"] }
  dropdownColors?: Record<string, Record<string, { bg: string; text: string }>>;
  checkboxCells?: string[];
  dependentValidations?: Record<string, { sourceCell: string; mapping: Record<string, string[]> }>;
  numberValidations?: Record<string, { min?: number; max?: number; label?: string }>;
  sparklines?: Record<string, ExcelSparklineConfig>;
  rowGroups?: ExcelRowGroup[];
  notes?: Record<string, string>;
  cellImages?: Record<string, ExcelCellImage>;
  namedRanges?: Record<string, string>;
  conditionalRules?: ExcelConditionalRule[];
  columnFilters?: Record<string, ExcelColumnFilter>;
  filterViews?: ExcelFilterView[];
  activeFilterViewId?: string;
  smartTables?: ExcelSmartTable[];
  slicerCols?: string[];
  editHistory?: ExcelCellEditEntry[];
  protected?: boolean;
  protectPassword?: string;
  unlockedCells?: string[];
  freezeRow1?: boolean;
  freezeColA?: boolean;
  freezeRows?: number;
  freezeCols?: number;
  showFormulas?: boolean;
  showDataBars?: boolean;
  highlightNegatives?: boolean;
  showHeadings?: boolean;
  printArea?: string;
  printHeader?: string;
  printFooter?: string;
  printMargins?: 'normal' | 'narrow' | 'wide';
  repeatRow1OnPrint?: boolean;
  hidden?: boolean;
  pageBreakRow?: number;
  pageBreakCol?: number;
}

export interface ExcelDashboardWidget {
  id: string;
  kind: 'kpi' | 'bar' | 'line' | 'pie' | 'waterfall';
  title: string;
  sheetId: string;
  labelCol: string;
  valueCol: string;
  startRow: number;
  endRow: number;
  kpiCell?: string;
  kpiAgg?: 'sum' | 'avg' | 'max' | 'min' | 'count' | 'cell';
  accent?: string;
  span?: 1 | 2;
}

export interface ExcelAutomationRule {
  id: string;
  name: string;
  sheetId: string;
  col: string;
  op: 'lt' | 'lte' | 'gt' | 'gte' | 'eq' | 'contains' | 'overdue_date';
  threshold: string;
  highlightBg: string;
  highlightColor: string;
  badgeText: string;
  pushToReminders?: boolean;
  enabled: boolean;
}

export interface ExcelGanttConfig {
  sheetId: string;
  taskCol: string;
  startCol: string;
  endCol: string;
  progressCol: string;
  ownerCol?: string;
  startRow: number;
  endRow: number;
}

export interface ExcelPayload {
  sheets: ExcelSheet[];
  activeSheetId: string;
  chartConfig?: {
    type: 'bar' | 'stacked_bar' | 'line' | 'area' | 'pie' | 'donut' | 'combo' | 'scatter';
    labelCol: string;
    valueCol: string;
    secondaryCol?: string;
    showTrendline?: boolean;
    startRow: number;
    endRow: number;
    title: string;
  };
  dashboardWidgets?: ExcelDashboardWidget[];
  automationRules?: ExcelAutomationRule[];
  ganttConfig?: ExcelGanttConfig;
}

export type SlideElementType =
  | 'text'
  | 'heading'
  | 'bullets'
  | 'shape'
  | 'kpi'
  | 'image'
  | 'table'
  | 'chart'
  | 'embed'
  | 'progress'
  | 'media';

export type SlideAnimationEffect =
  | 'none'
  | 'fade'
  | 'fly_up'
  | 'fly_down'
  | 'fly_left'
  | 'fly_right'
  | 'zoom'
  | 'pop'
  | 'blur_reveal'
  | 'bounce_in'
  | 'flip_in'
  | 'rotate_in'
  | 'wipe_reveal'
  | 'elastic_scale'
  | 'rise_tilt'
  | 'drop_stamp';

export type SlideEmphasisEffect = 'none' | 'pulse' | 'float' | 'glow' | 'shimmer' | 'wiggle';

export type SlideShapeKind =
  | 'rect'
  | 'rounded'
  | 'circle'
  | 'pill'
  | 'diamond'
  | 'triangle'
  | 'arrow_right'
  | 'chevron'
  | 'star'
  | 'hexagon'
  | 'callout'
  | 'divider';

export type SlideImageFilter = 'none' | 'grayscale' | 'warm' | 'vivid' | 'cinematic' | 'circle_frame';

export type SlideBgPattern = 'none' | 'dots' | 'grid' | 'diagonal' | 'spotlight' | 'mesh';

export interface SlideLinkedChartData {
  sourceDocId: string;
  sourceDocTitle: string;
  sheetId: string;
  sheetName: string;
  labelCol: string;
  valueCol: string;
  startRow: number;
  endRow: number;
  chartType: 'bar' | 'line' | 'pie';
  labels: string[];
  values: number[];
  lastSyncedAt: number;
}

export interface SlideElement {
  id: string;
  type: SlideElementType;
  x: number; // percentage 0..100
  y: number; // percentage 0..100
  w: number; // percentage 5..100
  h: number; // percentage 5..100
  content: string;
  subContent?: string;
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  shadow?: boolean;
  glass?: boolean;
  rotation?: number; // degrees -180..180
  align?: 'left' | 'center' | 'right';
  color?: string;
  bg?: string;
  bgGradient?: string;
  borderColor?: string;
  borderWidth?: number;
  borderRadius?: number;
  opacity?: number;
  shapeKind?: SlideShapeKind;
  imageUrl?: string;
  imageFilter?: SlideImageFilter;
  progressValue?: number; // 0..100 for progress bar element
  tableData?: string[][];
  linkedChart?: SlideLinkedChartData;
  embedUrl?: string;
  morphId?: string;
  mediaKind?: 'video' | 'audio';
  mediaUrl?: string;
  mediaAutoPlay?: boolean;
  mediaLoop?: boolean;
  locked?: boolean;
  animation?: {
    effect: SlideAnimationEffect;
    order: number;
    durationMs?: number;
    delayMs?: number;
    emphasis?: SlideEmphasisEffect;
  };
}

export type SlideThemeId =
  | 'navy'
  | 'minimal'
  | 'emerald'
  | 'midnight'
  | 'terracotta'
  | 'royal'
  | 'obsidian'
  | 'aurora'
  | 'swiss'
  | 'botanical'
  | 'cyber_slate';

export type SlideTransition =
  | 'fade'
  | 'slide'
  | 'slide_up'
  | 'zoom'
  | 'morph'
  | 'cube'
  | 'blur_in'
  | 'flip_x'
  | 'flip_y'
  | 'curtain'
  | 'iris'
  | 'wipe_right'
  | 'swirl'
  | 'drop'
  | 'shutter'
  | 'none';

export interface SlideMasterConfig {
  brandName?: string;
  logoUrl?: string;
  accentColor?: string;
  fontFamily?: string;
  footerText?: string;
  showSlideNumbers?: boolean;
}

export interface SlideQaQuestion {
  id: string;
  author: string;
  text: string;
  votes: number;
  answered?: boolean;
  createdAt: number;
}

export interface SlideBrandKit {
  brandName: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  bgColor: string;
  textColor: string;
  fontFamily: string;
  logoUrl?: string;
  locked?: boolean;
}

export interface SlideItem {
  id: string;
  title: string;
  layout: 'title' | 'bullets' | 'two-column' | 'kpi' | 'quote' | 'blank';
  bgOverride?: string;
  bgGradient?: string;
  bgPattern?: SlideBgPattern;
  transitionOverride?: SlideTransition;
  speakerNotes: string;
  elements: SlideElement[];
  skipped?: boolean;
  qaQuestions?: SlideQaQuestion[];
  narrationAudioUrl?: string;
  narrationDurationSec?: number;
  narrationAutoPlay?: boolean;
}

export interface PptPayload {
  theme: SlideThemeId;
  transition: SlideTransition;
  transitionDurationMs?: number;
  autoAdvanceSec?: number;
  slides: SlideItem[];
  activeSlideIndex: number;
  master?: SlideMasterConfig;
  brandKit?: SlideBrandKit;
  qaQuestions?: SlideQaQuestion[];
}

export interface OfficeDocument {
  id: string;
  ownerId: string;
  ownerName: string;
  title: string;
  type: DocType;
  folder: string;
  starred: boolean;
  confidential: boolean;
  shareMode: ShareMode;
  collaboratorEmails: string[];
  payload: WordPayload | ExcelPayload | PptPayload;
  lastEditedBy: string;
  createdAt: number;
  updatedAt: number;
  isCloudSynced?: boolean;
}

export interface DocumentComment {
  id: string;
  docId: string;
  authorId: string;
  authorName: string;
  text: string;
  resolved: boolean;
  createdAt: number;
}

export interface DocumentVersion {
  id: string;
  docId: string;
  authorId: string;
  authorName: string;
  label: string;
  payload: WordPayload | ExcelPayload | PptPayload;
  createdAt: number;
}

export interface CollaboratorPresence {
  clientId: string;
  userId: string;
  name: string;
  color: string;
  docId: string;
  locationLabel?: string;
  lastSeen: number;
}

export interface TeamChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderColor: string;
  text: string;
  timestamp: number;
}

export interface AuditEvent {
  id: string;
  docTitle: string;
  action: string;
  actor: string;
  timestamp: number;
}

export interface SupportTicketItem {
  id: string;
  userId?: string;
  userName?: string;
  subject: string;
  message: string;
  priority: 'normal' | 'high' | 'urgent';
  status: 'open' | 'resolved';
  createdAt: number;
}

export type UserRole = 'member' | 'admin';
export type AccountStatus = 'active' | 'suspended';
export type SubscriptionPlanId = 'student_free' | 'basic' | 'pro' | 'enterprise' | 'free' | 'sme';

export type AdminPermission =
  | 'overview'
  | 'users'
  | 'features'
  | 'rewards'
  | 'leads'
  | 'tickets'
  | 'feedback'
  | 'pricing'
  | 'rbac';

export type AdminTier = 'super_admin' | 'ops_manager' | 'finance_admin' | 'support_admin';

export interface UserAccountProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  preferredLang: AppLanguage;
  plan: SubscriptionPlanId;
  driveTier?: CloudStorageTierId;
  driveBonusGb?: number; // Extra promotional / admin-granted bonus GB
  planExpiresAt?: number; // epoch ms (0 or undefined = lifetime / free)
  expiryReminderDays?: number; // e.g., 7 days before expiry
  referralCode?: string;
  referredByCode?: string;
  referredCount?: number;
  commissionBalance?: number; // VNĐ available
  commissionTotalEarned?: number; // VNĐ lifetime
  loyaltyPoints?: number;
  role: UserRole;
  accountStatus: AccountStatus;
  orgName?: string;
  createdAt: number;
  updatedAt: number;
}

export interface AdminMemberRecord {
  uid: string;
  email: string;
  displayName: string;
  grantedBy: string;
  adminTier?: AdminTier;
  permissions?: AdminPermission[];
  createdAt: number;
}

export interface VinaDriveTierConfig {
  id: CloudStorageTierId;
  nameVi: string;
  nameEn: string;
  quotaGb: number;
  monthlyVnd: number;
  annualMonthlyVnd: number;
  popular?: boolean;
  enabled?: boolean;
  promoTag?: string;
}

export type PromoCampaignScope = 'all' | 'vinadrive' | 'vinaoffice';

export interface PromoCampaignItem {
  id: string;
  name: string;
  code: string;
  scope: PromoCampaignScope;
  discountPct: number;
  bonusGb: number;
  bonusMonths: number;
  badgeText: string;
  description: string;
  startAt: number; // epoch ms (0 = immediate)
  endAt: number; // epoch ms (0 = no expiry)
  active: boolean;
}

export interface PlanDriveQuotaMap {
  student_free: CloudStorageTierId;
  basic: CloudStorageTierId;
  pro: CloudStorageTierId;
  enterprise: CloudStorageTierId;
}

export interface CmsConfigData {
  announcementEnabled: boolean;
  announcementText: string;
  announcementType: 'info' | 'promo' | 'warning';
  studentPriceMonthly: number;
  basicPriceMonthly: number;
  proPriceMonthly: number;
  enterprisePriceMonthly: number;
  annualDiscountPct: number;
  supportHotline: string;
  disabledTools?: string[];
  disabledModules?: string[];
  commissionRatePct?: number;
  pointsPerReferral?: number;
  driveTiers?: VinaDriveTierConfig[];
  promoCampaigns?: PromoCampaignItem[];
  planDriveQuotaMap?: PlanDriveQuotaMap;
  updatedBy: string;
  updatedAt: number;
}

export interface PartnerVoucherItem {
  id: string;
  partnerName: string;
  title: string;
  description: string;
  category: 'coffee_food' | 'shopping' | 'travel' | 'tech_office' | 'education';
  pointsCost: number;
  faceValueVnd: number;
  codePrefix: string;
  stock: number;
  active: boolean;
  expiresAt: number; // epoch ms
  createdAt: number;
  updatedAt: number;
}

export interface VoucherRedemptionItem {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  voucherId: string;
  partnerName: string;
  voucherTitle: string;
  pointsCost: number;
  voucherCode: string;
  status: 'issued' | 'used' | 'cancelled';
  createdAt: number;
}

export interface ReferralRecordItem {
  id: string;
  referrerUid: string;
  referrerEmail: string;
  referralCode: string;
  refereeEmail: string;
  refereeName: string;
  planPurchased: SubscriptionPlanId;
  commissionVnd: number;
  pointsAwarded: number;
  status: 'pending' | 'approved' | 'paid' | 'rejected';
  note: string;
  createdAt: number;
  updatedAt: number;
}

export type TrialLeadSource = 'landing_hero' | 'landing_modal' | 'landing_template' | 'workspace_prompt';
export type TrialLeadStatus = 'new' | 'contacted' | 'converted' | 'unsubscribed';

export interface TrialLeadItem {
  id: string;
  email: string;
  source: TrialLeadSource;
  templateId: string;
  lang: AppLanguage;
  status: TrialLeadStatus;
  note: string;
  utmSource: string;
  createdAt: number;
  updatedAt: number;
}

export type FeedbackCategory =
  | 'feature_request'
  | 'bug_report'
  | 'upgrade_request'
  | 'suggestion'
  | 'other';

export type FeedbackModuleArea =
  | 'vinadoc'
  | 'vinasheet'
  | 'vinaslide'
  | 'utilities'
  | 'account_billing'
  | 'system';

export type FeedbackPriority = 'low' | 'normal' | 'high' | 'critical';

export type FeedbackStatus =
  | 'new'
  | 'reviewing'
  | 'planned'
  | 'in_progress'
  | 'shipped'
  | 'closed';

export interface MemberFeedbackItem {
  id: string;
  userId: string;
  authorName: string;
  category: FeedbackCategory;
  moduleArea: FeedbackModuleArea;
  priority: FeedbackPriority;
  title: string;
  description: string;
  envNote: string;
  status: FeedbackStatus;
  isPublic: boolean;
  subscribeUpdates: boolean;
  upvotes: number;
  upvoterUids: string[];
  adminReply: string;
  adminRepliedBy: string;
  adminRepliedAt: number;
  createdAt: number;
  updatedAt: number;
}

export type CloudStorageTierId = 'free_5gb' | 'vn_50gb' | 'vn_200gb' | 'vn_1tb' | 'vn_5tb';

export type CloudFileCategory =
  | 'document'
  | 'spreadsheet'
  | 'presentation'
  | 'pdf'
  | 'image'
  | 'archive'
  | 'other';

export type CloudFileShareMode = 'private' | 'link_view' | 'team_edit';

export interface CloudFileItem {
  id: string;
  ownerId: string;
  ownerName: string;
  name: string;
  folder: string;
  mimeType: string;
  extension: string;
  category: CloudFileCategory;
  sizeBytes: number;
  starred: boolean;
  trashed: boolean;
  shareMode: CloudFileShareMode;
  shareCode: string;
  sharePin: string;
  storageTier: CloudStorageTierId;
  linkedDocId: string;
  previewText: string;
  inlineData: string;
  createdAt: number;
  updatedAt: number;
}

export type UserRolePreset = 'student' | 'office' | 'accounting' | 'sales' | 'manager';

export type CloudPaymentOrderType = 'vinadrive_tier' | 'plan_renewal';
export type CloudPaymentBillingCycle = 'monthly' | '3m' | '6m' | 'annual';
export type CloudPaymentOrderStatus = 'pending' | 'approved' | 'rejected';

export interface CloudPaymentOrder {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  orderType: CloudPaymentOrderType;
  targetTierId: string;
  targetLabel: string;
  billingCycle: CloudPaymentBillingCycle;
  amountVnd: number;
  transferCode: string;
  bankRef: string;
  senderName: string;
  phone: string;
  receiptImageData: string;
  note: string;
  status: CloudPaymentOrderStatus;
  adminNote: string;
  reviewedBy: string;
  reviewedAt: number;
  createdAt: number;
  updatedAt: number;
}

export type SocialPostCategory =
  | 'general'
  | 'template_share'
  | 'qa_office'
  | 'student_corner'
  | 'announcement';

export type SocialPostMediaType = 'none' | 'image' | 'video_link' | 'audio_link' | 'doc_link';

export interface SocialPostItem {
  id: string;
  authorId: string;
  authorName: string;
  authorPhoto: string;
  category: SocialPostCategory;
  content: string;
  mediaType: SocialPostMediaType;
  mediaUrl: string;
  mediaDataUrl: string;
  mediaCaption: string;
  likesCount: number;
  likedByUids: string[];
  commentsCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface ArchivedSocialPostItem {
  id: string;
  ownerId: string;
  originalPostId: string;
  authorName: string;
  authorPhoto: string;
  category: SocialPostCategory;
  content: string;
  mediaType: SocialPostMediaType;
  mediaUrl: string;
  mediaDataUrl: string;
  mediaCaption: string;
  originalCreatedAt: number;
  archivedAt: number;
}

export interface SocialCommentItem {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorPhoto: string;
  text: string;
  createdAt: number;
}

export interface VinaChatMessage {
  id: string;
  roomId: string;
  roomType: 'community' | 'dm';
  senderId: string;
  senderName: string;
  senderPhoto: string;
  recipientId: string;
  recipientName: string;
  text: string;
  mediaDataUrl: string;
  sharedUrl: string;
  replyToSender?: string;
  replyToText?: string;
  reactionsJson?: string;
  pinned?: boolean;
  createdAt: number;
}

export interface PersonalBackupItem {
  id: string;
  ownerId: string;
  ownerEmail: string;
  label: string;
  docCount: number;
  sizeBytes: number;
  snapshotJson: string;
  createdAt: number;
}

export type SocialReactionType = 'like' | 'love' | 'haha' | 'wow' | 'sad' | 'angry';

export type FriendRequestStatus = 'pending' | 'accepted' | 'rejected';

export interface FriendRequestItem {
  id: string;
  fromUid: string;
  fromName: string;
  fromPhoto: string;
  toUid: string;
  toName: string;
  toPhoto: string;
  status: FriendRequestStatus;
  createdAt: number;
  updatedAt: number;
}

export interface SocialReactionItem {
  id: string;
  postId: string;
  targetId: string; // 'post' or commentId
  userId: string;
  userName: string;
  reactionType: SocialReactionType;
  updatedAt: number;
}

export type CommunityTemplateCategory =
  | 'office'
  | 'accounting'
  | 'student'
  | 'hr'
  | 'sales'
  | 'design';

export interface CommunityTemplateItem {
  id: string;
  authorId: string;
  authorName: string;
  authorPhoto: string;
  title: string;
  description: string;
  docType: DocType;
  category: CommunityTemplateCategory;
  tags: string[];
  payloadJson: string;
  cloneCount: number;
  likesCount: number;
  likedByUids: string[];
  createdAt: number;
  updatedAt: number;
}

export type LocketCaptionTheme = 'glass' | 'sunset' | 'neon' | 'minimal';
export type LocketAudience = 'public' | 'friends' | 'private';
export type LocketReactionKey = 'heart' | 'fire' | 'haha' | 'wow' | 'clap';

export interface LocketMomentItem {
  id: string;
  authorId: string;
  authorName: string;
  authorPhoto: string;
  imageDataUrl: string;
  caption: string;
  captionTheme: LocketCaptionTheme;
  moodTag: string;
  locationTag: string;
  audience: LocketAudience;
  reactionCounts: Record<LocketReactionKey, number>;
  reactedByUids: string[];
  createdAt: number;
  updatedAt: number;
}

export type StatusLogTheme = 'indigo' | 'emerald' | 'amber' | 'rose' | 'sky' | 'violet';

export interface StatusLogItem {
  id: string;
  authorId: string;
  authorName: string;
  authorPhoto: string;
  emoji: string;
  moodLabel: string;
  text: string;
  activityTag: string;
  locationTag: string;
  musicTag: string;
  themeColor: StatusLogTheme;
  audience: LocketAudience;
  expiresAt: number;
  cheersCount: number;
  cheeredByUids: string[];
  createdAt: number;
  updatedAt: number;
}






