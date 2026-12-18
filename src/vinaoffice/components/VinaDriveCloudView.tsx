import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Archive,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  FileArchive,
  FileImage,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderPlus,
  Gift,
  HardDrive,
  Link2,
  Lock,
  Presentation,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  CloudFileCategory,
  CloudFileItem,
  CloudFileShareMode,
  CloudPaymentOrder,
  CloudStorageTierId,
  CmsConfigData,
  OfficeDocument,
  SubscriptionPlanId,
} from '../types';
import {
  createCloudFile,
  createCloudPaymentOrder,
  deleteCloudFile,
  getActivePromotions,
  getEffectiveDriveTiers,
  resolveEffectiveDriveQuota,
  subscribeCloudFiles,
  subscribeUserPaymentOrders,
  updateCloudFile,
} from '../services/officeStore';
import { formatFriendlyCloudError } from '../firebase';
import { buildVietQrPayload, renderQrPngDataUrl } from '../utils/vietQrAndBarcode';
import { downloadBlob } from '../utils/officeIO';

export interface CloudStorageTierSpec {
  id: CloudStorageTierId;
  nameVi: string;
  nameEn: string;
  quotaGb: number;
  quotaBytes: number;
  monthlyVnd: number;
  annualMonthlyVnd: number;
  googleOneCompareVnd: number;
  audienceVi: string;
  audienceEn: string;
  highlightsVi: string[];
  highlightsEn: string[];
  popular?: boolean;
  enabled?: boolean;
  promoTag?: string;
}

export const VINADRIVE_STORAGE_TIERS: CloudStorageTierSpec[] = [
  {
    id: 'free_5gb',
    nameVi: 'Miễn phí 5 GB',
    nameEn: 'Free 5 GB',
    quotaGb: 5,
    quotaBytes: 5 * 1024 * 1024 * 1024,
    monthlyVnd: 0,
    annualMonthlyVnd: 0,
    googleOneCompareVnd: 0,
    audienceVi: 'Cho học sinh, sinh viên & dùng thử',
    audienceEn: 'For students & getting started',
    highlightsVi: [
      '5 GB lưu trữ VinaDoc, VinaSheet, PDF & Ảnh',
      'Đồng bộ tự động đa thiết bị qua tài khoản Google',
      'Thùng rác khôi phục 30 ngày miễn phí',
    ],
    highlightsEn: [
      '5 GB for VinaDoc, VinaSheet, PDFs & Images',
      'Automatic cross-device sync via Google account',
      '30-day trash recovery included',
    ],
  },
  {
    id: 'vn_50gb',
    nameVi: 'Hạt Dẻ 50 GB',
    nameEn: 'Starter 50 GB',
    quotaGb: 50,
    quotaBytes: 50 * 1024 * 1024 * 1024,
    monthlyVnd: 9000,
    annualMonthlyVnd: 7500,
    googleOneCompareVnd: 45000,
    audienceVi: 'Chỉ ~300đ/ngày · Rẻ hơn ly trà đá',
    audienceEn: 'Everyday personal cloud',
    highlightsVi: [
      '50 GB tốc độ cao (lưu ~12.000 hợp đồng PDF & ảnh scan)',
      'Chia sẻ link tài liệu có mã PIN bảo mật',
      'Tiết kiệm 80% so với mặt bằng gói đám mây quốc tế 100GB (45.000đ)',
    ],
    highlightsEn: [
      '50 GB high-speed storage (~12,000 PDFs & scans)',
      'PIN-protected file share links',
      'Save 80% compared to international cloud storage tiers',
    ],
  },
  {
    id: 'vn_200gb',
    nameVi: 'Tiết Kiệm 200 GB',
    nameEn: 'Value 200 GB',
    quotaGb: 200,
    quotaBytes: 200 * 1024 * 1024 * 1024,
    monthlyVnd: 19000,
    annualMonthlyVnd: 15000,
    googleOneCompareVnd: 69000,
    audienceVi: 'Phổ biến nhất · Văn phòng & Freelancer',
    audienceEn: 'Most popular · Office & Freelancers',
    popular: true,
    highlightsVi: [
      '200 GB lưu trữ chuyên nghiệp + lịch sử phiên bản 90 ngày',
      'Đồng bộ tự động 1 chạm toàn bộ VinaOffice AI',
      'Rẻ hơn 72% so với gói lưu trữ quốc tế 200GB (69.000đ/tháng)',
    ],
    highlightsEn: [
      '200 GB cloud + 90-day version history',
      '1-click full VinaOffice workspace backup',
      '72% cheaper than international 200GB cloud tiers',
    ],
  },
  {
    id: 'vn_1tb',
    nameVi: 'Pro Cloud 1 TB',
    nameEn: 'Pro Cloud 1 TB',
    quotaGb: 1024,
    quotaBytes: 1024 * 1024 * 1024 * 1024,
    monthlyVnd: 49000,
    annualMonthlyVnd: 39000,
    googleOneCompareVnd: 225000,
    audienceVi: 'Cho nhóm dự án, kế toán & sáng tạo',
    audienceEn: 'For project teams & heavy media',
    highlightsVi: [
      '1 TB (1.024 GB) lưu trữ dữ liệu dự án, hồ sơ thầu & media',
      'Chia sẻ nhóm tối đa 5 thành viên không tốn phí thêm',
      'Rẻ hơn 78% so với gói lưu trữ quốc tế dung lượng lớn',
    ],
    highlightsEn: [
      '1 TB storage for bids, accounting archives & media',
      'Share across up to 5 team members at no extra cost',
      '78% cheaper than international multi-TB cloud plans',
    ],
  },
  {
    id: 'vn_5tb',
    nameVi: 'Doanh Nghiệp 5 TB',
    nameEn: 'Enterprise 5 TB',
    quotaGb: 5120,
    quotaBytes: 5 * 1024 * 1024 * 1024 * 1024,
    monthlyVnd: 149000,
    annualMonthlyVnd: 119000,
    googleOneCompareVnd: 560000,
    audienceVi: 'Cho công ty SME · Xuất hóa đơn VAT',
    audienceEn: 'For SMEs · VAT invoice included',
    highlightsVi: [
      '5 TB dùng chung toàn công ty (tối đa 15 tài khoản)',
      'Phân quyền thư mục phòng ban + Nhật ký Audit NĐ 13',
      'Xuất hóa đơn VAT điện tử & hỗ trợ kỹ thuật 24/7',
    ],
    highlightsEn: [
      '5 TB pooled company storage (up to 15 seats)',
      'Department RBAC & compliance audit trail',
      'Electronic VAT invoice & 24/7 priority support',
    ],
  },
];

const LOCAL_CLOUD_KEY = 'vinaoffice_vinadrive_local_v1';

async function compressReceiptImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc ảnh biên lai.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Định dạng ảnh biên lai không hợp lệ.'));
      img.onload = () => {
        const maxDim = 960;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || '').slice(0, 380_000));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        let quality = 0.78;
        let out = canvas.toDataURL('image/jpeg', quality);
        while (out.length > 350_000 && quality > 0.35) {
          quality -= 0.1;
          out = canvas.toDataURL('image/jpeg', quality);
        }
        resolve(out);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

const DEFAULT_FOLDERS = [
  'Tài liệu chung',
  'VinaOffice Sync',
  'Hợp đồng & PDF',
  'Kế toán & Hóa đơn',
  'Ảnh & Scan',
];

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function detectCategory(fileName: string, mimeType: string): CloudFileCategory {
  const lower = fileName.toLowerCase();
  const mime = mimeType.toLowerCase();
  if (lower.endsWith('.pdf') || mime.includes('pdf')) return 'pdf';
  if (/\.(xlsx|xls|csv|ods)$/.test(lower) || mime.includes('spreadsheet') || mime.includes('excel')) {
    return 'spreadsheet';
  }
  if (/\.(pptx|ppt|odp)$/.test(lower) || mime.includes('presentation') || mime.includes('powerpoint')) {
    return 'presentation';
  }
  if (/\.(docx|doc|odt|txt|md|rtf|html)$/.test(lower) || mime.includes('word') || mime.includes('text')) {
    return 'document';
  }
  if (/\.(png|jpg|jpeg|webp|gif|svg|bmp)$/.test(lower) || mime.startsWith('image/')) {
    return 'image';
  }
  if (/\.(zip|rar|7z|tar|gz)$/.test(lower) || mime.includes('zip')) {
    return 'archive';
  }
  return 'other';
}

function categoryIcon(cat: CloudFileCategory) {
  switch (cat) {
    case 'document':
      return { Icon: FileText, cls: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-50 dark:bg-blue-950/60' };
    case 'spreadsheet':
      return { Icon: FileSpreadsheet, cls: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-950/60' };
    case 'presentation':
      return { Icon: Presentation, cls: 'text-orange-600 dark:text-orange-400', bg: 'bg-orange-50 dark:bg-orange-950/60' };
    case 'pdf':
      return { Icon: FileText, cls: 'text-rose-600 dark:text-rose-400', bg: 'bg-rose-50 dark:bg-rose-950/60' };
    case 'image':
      return { Icon: FileImage, cls: 'text-indigo-600 dark:text-indigo-400', bg: 'bg-indigo-50 dark:bg-indigo-950/60' };
    case 'archive':
      return { Icon: FileArchive, cls: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-950/60' };
    default:
      return { Icon: HardDrive, cls: 'text-slate-600 dark:text-slate-400', bg: 'bg-slate-100 dark:bg-slate-800' };
  }
}

interface VinaDriveCloudViewProps {
  lang: AppLanguage;
  user: User | null;
  currentPlan?: string;
  activeDriveTier?: CloudStorageTierId;
  planExpiresAt?: number;
  driveBonusGb?: number;
  cmsConfig?: CmsConfigData;
  officeDocs: OfficeDocument[];
  compact?: boolean;
  onOpenFullDrive?: () => void;
  onOpenOfficeDoc?: (docId: string) => void;
  onSignIn?: () => void;
  onClose?: () => void;
  onShareLink?: () => void;
  onSubmitUpgradeTicket?: (
    subject: string,
    message: string,
    priority: 'normal' | 'high' | 'urgent'
  ) => Promise<void>;
}

export const VinaDriveCloudView: React.FC<VinaDriveCloudViewProps> = ({
  lang,
  user,
  currentPlan = 'student_free',
  activeDriveTier,
  planExpiresAt = 0,
  driveBonusGb = 0,
  cmsConfig,
  officeDocs,
  compact = false,
  onOpenFullDrive,
  onOpenOfficeDoc,
  onSignIn,
  onClose,
  onShareLink,
  onSubmitUpgradeTicket,
}) => {
  const isVi = lang === 'vi';
  const [cloudFiles, setCloudFiles] = useState<CloudFileItem[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_CLOUD_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  // Merge Admin CMS customized VinaDrive tiers & pricing
  const liveTiers = useMemo<CloudStorageTierSpec[]>(() => {
    const cfgTiers = getEffectiveDriveTiers(cmsConfig);
    return VINADRIVE_STORAGE_TIERS.map((base) => {
      const custom = cfgTiers.find((c) => c.id === base.id);
      if (!custom) return { ...base, enabled: true };
      const quotaGb = Math.max(1, custom.quotaGb);
      return {
        ...base,
        nameVi: custom.nameVi || base.nameVi,
        nameEn: custom.nameEn || base.nameEn,
        quotaGb,
        quotaBytes: quotaGb * 1024 * 1024 * 1024,
        monthlyVnd: custom.monthlyVnd,
        annualMonthlyVnd: custom.annualMonthlyVnd,
        popular: custom.popular !== undefined ? custom.popular : base.popular,
        enabled: custom.enabled !== false,
        promoTag: custom.promoTag || '',
      };
    }).filter((t) => t.id === 'free_5gb' || t.enabled !== false);
  }, [cmsConfig]);

  const activePromos = useMemo(() => getActivePromotions(cmsConfig, 'vinadrive'), [cmsConfig]);
  const topPromo = activePromos[0] || null;

  // Synchronized effective GB quota combining VinaOffice plan, VinaDrive tier, bonus GB, and plan expiry
  const quotaInfo = useMemo(
    () =>
      resolveEffectiveDriveQuota(
        {
          plan: currentPlan as SubscriptionPlanId,
          driveTier: activeDriveTier,
          driveBonusGb,
          planExpiresAt,
        },
        cmsConfig
      ),
    [currentPlan, activeDriveTier, driveBonusGb, planExpiresAt, cmsConfig]
  );

  const selectedTierId = quotaInfo.effectiveTierId;

  const getDiscountedPrice = (baseVnd: number): number => {
    if (!topPromo || topPromo.discountPct <= 0 || baseVnd <= 0) return baseVnd;
    return Math.max(0, Math.round((baseVnd * (100 - topPromo.discountPct)) / 100 / 500) * 500);
  };

  const [paymentOrders, setPaymentOrders] = useState<CloudPaymentOrder[]>([]);
  const [viewMode, setViewMode] = useState<'drive' | 'pricing'>('drive');
  const [activeNav, setActiveNav] = useState<'all' | 'starred' | 'shared' | 'trash' | string>('all');
  const [customFolders, setCustomFolders] = useState<string[]>(DEFAULT_FOLDERS);
  const [newFolderName, setNewFolderName] = useState('');
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [search, setSearch] = useState('');
  const [activeTagFilter, setActiveTagFilter] = useState<string>('');
  const [fileTagsMap, setFileTagsMap] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem('vinaoffice_drive_color_tags_v1');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const DRIVE_COLOR_TAGS = [
    { id: 'important', labelVi: 'Quan trọng', labelEn: 'Important', dot: 'bg-rose-500', badge: 'bg-rose-50 text-rose-700 border-rose-200' },
    { id: 'finance', labelVi: 'Kế toán', labelEn: 'Finance', dot: 'bg-emerald-500', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    { id: 'contract', labelVi: 'Hợp đồng', labelEn: 'Contract', dot: 'bg-blue-500', badge: 'bg-blue-50 text-blue-700 border-blue-200' },
    { id: 'internal', labelVi: 'Nội bộ', labelEn: 'Internal', dot: 'bg-amber-500', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  ];
  const cycleFileTag = (fileId: string) => {
    setFileTagsMap((prev) => {
      const cur = prev[fileId] || '';
      const ids = ['', ...DRIVE_COLOR_TAGS.map((t) => t.id)];
      const nextTag = ids[(ids.indexOf(cur) + 1) % ids.length];
      const next = { ...prev };
      if (!nextTag) delete next[fileId];
      else next[fileId] = nextTag;
      try {
        localStorage.setItem('vinaoffice_drive_color_tags_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [statusToast, setStatusToast] = useState('');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('annual');

  // Share & Preview modals
  const [shareTarget, setShareTarget] = useState<CloudFileItem | null>(null);
  const [sharePinDraft, setSharePinDraft] = useState('');
  const [copiedId, setCopiedId] = useState('');

  // VietQR Upgrade Verification Modal (requires Admin CMS approval)
  const [checkoutTier, setCheckoutTier] = useState<CloudStorageTierSpec | null>(null);
  const [checkoutQrUrl, setCheckoutQrUrl] = useState('');
  const [checkoutTransferCode, setCheckoutTransferCode] = useState('');
  const [senderName, setSenderName] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [bankRef, setBankRef] = useState('');
  const [transferNote, setTransferNote] = useState('');
  const [receiptImageData, setReceiptImageData] = useState('');
  const [checkoutError, setCheckoutError] = useState('');
  const [checkoutSubmitted, setCheckoutSubmitted] = useState(false);
  const [checkoutSubmitting, setCheckoutSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const receiptInputRef = useRef<HTMLInputElement | null>(null);

  const notify = (msg: string) => {
    setStatusToast(msg);
    window.setTimeout(() => setStatusToast((cur) => (cur === msg ? '' : cur)), 3800);
  };

  // Subscribe to real Firestore /cloudFiles when signed in
  useEffect(() => {
    if (!user) return;
    const unsub = subscribeCloudFiles(
      user.uid,
      (files) => {
        setCloudFiles(files);
        try {
          localStorage.setItem(LOCAL_CLOUD_KEY, JSON.stringify(files.slice(0, 60)));
        } catch {
          // ignore quota error
        }
      },
      (err) => {
        notify(formatFriendlyCloudError(err, lang));
      }
    );
    return () => unsub();
  }, [user, lang]);

  // Subscribe to user's VietQR payment verification orders
  useEffect(() => {
    if (!user) {
      setPaymentOrders([]);
      return;
    }
    const unsub = subscribeUserPaymentOrders(
      user.uid,
      (orders) => setPaymentOrders(orders),
      () => {}
    );
    return () => unsub();
  }, [user]);

  // Reset verification form whenever opening a checkout tier
  useEffect(() => {
    if (!checkoutTier) return;
    const code = `VD-${checkoutTier.quotaGb}G-${Date.now().toString(36).toUpperCase().slice(-5)}`;
    setCheckoutTransferCode(code);
    setSenderName(user?.displayName || user?.email?.split('@')[0] || '');
    setBankRef('');
    setTransferNote('');
    setReceiptImageData('');
    setCheckoutError('');
    setCheckoutSubmitted(false);
  }, [checkoutTier, user]);

  // Persist local guest drive files
  useEffect(() => {
    if (user) return;
    try {
      localStorage.setItem(LOCAL_CLOUD_KEY, JSON.stringify(cloudFiles.slice(0, 60)));
    } catch {
      // ignore
    }
  }, [cloudFiles, user]);

  // Generate offline EMVCo VietQR with unique transferCode for Admin reconciliation
  useEffect(() => {
    let active = true;
    if (!checkoutTier || checkoutTier.monthlyVnd <= 0) {
      setCheckoutQrUrl('');
      return;
    }
    const rawAmount =
      billingCycle === 'annual' ? checkoutTier.annualMonthlyVnd * 12 : checkoutTier.monthlyVnd;
    const amount = getDiscountedPrice(rawAmount);
    const memo = `${checkoutTransferCode || `VD${checkoutTier.quotaGb}G`} ${
      billingCycle === 'annual' ? '12T' : '1T'
    }${topPromo?.code ? ` ${topPromo.code}` : ''}`;
    const payload = buildVietQrPayload({
      bankBin: '970422', // MB Bank Napas 247
      accountNo: '0988686868',
      amount,
      description: memo,
    });
    void renderQrPngDataUrl(payload, 220).then((url) => {
      if (active) setCheckoutQrUrl(url);
    });
    return () => {
      active = false;
    };
  }, [checkoutTier, billingCycle, checkoutTransferCode, topPromo]);

  const activeTier = useMemo(() => {
    const base = liveTiers.find((t) => t.id === selectedTierId) || liveTiers[0] || VINADRIVE_STORAGE_TIERS[0];
    return {
      ...base,
      quotaGb: quotaInfo.totalQuotaGb,
      quotaBytes: quotaInfo.totalQuotaBytes,
    };
  }, [liveTiers, selectedTierId, quotaInfo]);

  const storageBreakdown = useMemo(() => {
    const activeItems = cloudFiles.filter((f) => !f.trashed);
    let docsBytes = 0;
    let pdfBytes = 0;
    let imgBytes = 0;
    let otherBytes = 0;
    for (const f of activeItems) {
      if (f.category === 'document' || f.category === 'spreadsheet' || f.category === 'presentation') {
        docsBytes += f.sizeBytes;
      } else if (f.category === 'pdf') {
        pdfBytes += f.sizeBytes;
      } else if (f.category === 'image') {
        imgBytes += f.sizeBytes;
      } else {
        otherBytes += f.sizeBytes;
      }
    }
    // Include live VinaOffice workspace docs estimate
    const workspaceBytes = officeDocs.reduce((acc, d) => {
      try {
        return acc + new Blob([JSON.stringify(d.payload || {})]).size;
      } catch {
        return acc + 12_000;
      }
    }, 0);
    const totalUsed = docsBytes + pdfBytes + imgBytes + otherBytes + workspaceBytes;
    const pct = Math.min(100, (totalUsed / Math.max(1, activeTier.quotaBytes)) * 100);
    return {
      activeCount: activeItems.length,
      trashCount: cloudFiles.filter((f) => f.trashed).length,
      starredCount: activeItems.filter((f) => f.starred).length,
      sharedCount: activeItems.filter((f) => f.shareMode !== 'private').length,
      docsBytes: docsBytes + workspaceBytes,
      pdfBytes,
      imgBytes,
      otherBytes,
      totalUsed,
      pct,
    };
  }, [cloudFiles, officeDocs, activeTier]);

  const allFolders = useMemo(() => {
    const set = new Set<string>(customFolders);
    cloudFiles.forEach((f) => {
      if (f.folder) set.add(f.folder);
    });
    return Array.from(set);
  }, [customFolders, cloudFiles]);

  const visibleFiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cloudFiles.filter((f) => {
      if (activeNav === 'trash') {
        if (!f.trashed) return false;
      } else {
        if (f.trashed) return false;
        if (activeNav === 'starred' && !f.starred) return false;
        if (activeNav === 'shared' && f.shareMode === 'private') return false;
        if (!['all', 'starred', 'shared', 'trash'].includes(activeNav) && f.folder !== activeNav) {
          return false;
        }
      }
      if (activeTagFilter && fileTagsMap[f.id] !== activeTagFilter) return false;
      if (!q) return true;
      const tagMeta = DRIVE_COLOR_TAGS.find((t) => t.id === fileTagsMap[f.id]);
      return (
        f.name.toLowerCase().includes(q) ||
        f.folder.toLowerCase().includes(q) ||
        f.extension.toLowerCase().includes(q) ||
        (f.previewText || '').toLowerCase().includes(q) ||
        Boolean(tagMeta && (tagMeta.labelVi.toLowerCase().includes(q) || tagMeta.labelEn.toLowerCase().includes(q)))
      );
    });
  }, [cloudFiles, activeNav, search, activeTagFilter, fileTagsMap]);

  const [visibleFileLimit, setVisibleFileLimit] = useState(30);
  useEffect(() => {
    setVisibleFileLimit(30);
  }, [activeNav, search, activeTagFilter]);

  const handleUploadFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setBusy(true);
    const targetFolder = !['all', 'starred', 'shared', 'trash'].includes(activeNav)
      ? activeNav
      : 'Tài liệu chung';
    let added = 0;

    for (const file of Array.from(fileList)) {
      const ext = (file.name.split('.').pop() || '').toLowerCase().slice(0, 16);
      const category = detectCategory(file.name, file.type);
      let previewText = '';
      let inlineData = '';

      try {
        if (file.size <= 380_000) {
          if (file.type.startsWith('text/') || ['txt', 'md', 'csv', 'json', 'html'].includes(ext)) {
            const txt = await file.text();
            previewText = txt.slice(0, 3500);
            inlineData = `data:${file.type || 'text/plain'};base64,${btoa(
              unescape(encodeURIComponent(txt.slice(0, 350_000)))
            )}`;
          } else {
            inlineData = await new Promise<string>((resolve) => {
              const reader = new FileReader();
              reader.onload = () => resolve(String(reader.result || '').slice(0, 560_000));
              reader.onerror = () => resolve('');
              reader.readAsDataURL(file);
            });
          }
        } else {
          previewText = isVi
            ? `Tệp dung lượng ${formatBytes(file.size)} đã lập chỉ mục lên VinaDrive Cloud.`
            : `File (${formatBytes(file.size)}) indexed in VinaDrive Cloud.`;
        }

        if (user) {
          await createCloudFile(user, {
            name: file.name,
            folder: targetFolder,
            mimeType: file.type || 'application/octet-stream',
            extension: ext,
            category,
            sizeBytes: file.size,
            storageTier: selectedTierId,
            previewText,
            inlineData,
          });
        } else {
          const localItem: CloudFileItem = {
            id: `local_cf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            ownerId: 'local_guest',
            ownerName: isVi ? 'Khách trình duyệt' : 'Local Guest',
            name: file.name,
            folder: targetFolder,
            mimeType: file.type || 'application/octet-stream',
            extension: ext,
            category,
            sizeBytes: file.size,
            starred: false,
            trashed: false,
            shareMode: 'private',
            shareCode: `VN${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
            sharePin: '',
            storageTier: selectedTierId,
            linkedDocId: '',
            previewText,
            inlineData,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          };
          setCloudFiles((prev) => [localItem, ...prev]);
        }
        added += 1;
      } catch (err) {
        notify(formatFriendlyCloudError(err, lang));
      }
    }

    setBusy(false);
    if (added > 0) {
      notify(
        isVi
          ? `Đã tải lên ${added} tệp vào "${targetFolder}" (${user ? 'Đã đồng bộ Cloud' : 'Lưu cục bộ — Đăng nhập để đồng bộ đa thiết bị'}).`
          : `Uploaded ${added} file(s) to "${targetFolder}".`
      );
    }
  };

  const handleSyncOfficeDocs = async () => {
    if (officeDocs.length === 0) {
      notify(isVi ? 'Chưa có tài liệu VinaOffice nào để sao lưu.' : 'No VinaOffice documents to back up.');
      return;
    }
    setBusy(true);
    let synced = 0;
    const existingLinked = new Set(cloudFiles.map((f) => f.linkedDocId).filter(Boolean));
    for (const d of officeDocs.slice(0, 12)) {
      if (existingLinked.has(d.id)) continue;
      const ext = d.type === 'word' ? 'docx' : d.type === 'excel' ? 'xlsx' : 'pptx';
      const category: CloudFileCategory =
        d.type === 'word' ? 'document' : d.type === 'excel' ? 'spreadsheet' : 'presentation';
      const rawJson = JSON.stringify(d.payload || {});
      const sizeBytes = new Blob([rawJson]).size;
      const previewText = `${d.title} · ${d.folder || 'VinaOffice'} · ${new Date(
        d.updatedAt
      ).toLocaleDateString('vi-VN')}`;
      try {
        if (user) {
          await createCloudFile(user, {
            name: `${d.title}.${ext}`,
            folder: 'VinaOffice Sync',
            mimeType: 'application/vnd.vinaoffice',
            extension: ext,
            category,
            sizeBytes,
            storageTier: selectedTierId,
            linkedDocId: d.id,
            previewText,
            inlineData: '',
          });
        } else {
          setCloudFiles((prev) => [
            {
              id: `sync_${d.id}_${Date.now()}`,
              ownerId: 'local_guest',
              ownerName: d.ownerName || 'Bạn',
              name: `${d.title}.${ext}`,
              folder: 'VinaOffice Sync',
              mimeType: 'application/vnd.vinaoffice',
              extension: ext,
              category,
              sizeBytes,
              starred: d.starred,
              trashed: false,
              shareMode: 'private',
              shareCode: `VN${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
              sharePin: '',
              storageTier: selectedTierId,
              linkedDocId: d.id,
              previewText,
              inlineData: '',
              createdAt: Date.now(),
              updatedAt: Date.now(),
            },
            ...prev,
          ]);
        }
        synced += 1;
      } catch (err) {
        notify(formatFriendlyCloudError(err, lang));
        break;
      }
    }
    setBusy(false);
    notify(
      synced > 0
        ? isVi
          ? `Đã sao lưu ${synced} tài liệu VinaOffice lên thư mục VinaOffice Sync.`
          : `Backed up ${synced} VinaOffice document(s) to VinaDrive.`
        : isVi
        ? 'Tất cả tài liệu VinaOffice đã được sao lưu mới nhất trên VinaDrive!'
        : 'All VinaOffice documents are already backed up.'
    );
  };

  const handleToggleStar = async (item: CloudFileItem) => {
    const next = !item.starred;
    if (user && !item.id.startsWith('local_')) {
      await updateCloudFile(item.id, { starred: next });
    } else {
      setCloudFiles((prev) => prev.map((f) => (f.id === item.id ? { ...f, starred: next } : f)));
    }
  };

  const handleToggleTrash = async (item: CloudFileItem) => {
    const next = !item.trashed;
    if (user && !item.id.startsWith('local_')) {
      await updateCloudFile(item.id, { trashed: next });
    } else {
      setCloudFiles((prev) => prev.map((f) => (f.id === item.id ? { ...f, trashed: next } : f)));
    }
    notify(
      next
        ? isVi
          ? `Đã chuyển "${item.name}" vào Thùng rác.`
          : `Moved "${item.name}" to Trash.`
        : isVi
        ? `Đã khôi phục "${item.name}".`
        : `Restored "${item.name}".`
    );
  };

  const handlePermanentDelete = async (item: CloudFileItem) => {
    if (user && !item.id.startsWith('local_')) {
      await deleteCloudFile(item.id);
    } else {
      setCloudFiles((prev) => prev.filter((f) => f.id !== item.id));
    }
    notify(isVi ? `Đã xóa vĩnh viễn "${item.name}".` : `Permanently deleted "${item.name}".`);
  };

  const handleEmptyTrash = async () => {
    const trashed = cloudFiles.filter((f) => f.trashed);
    if (trashed.length === 0) return;
    setBusy(true);
    try {
      for (const item of trashed) {
        if (user && !item.id.startsWith('local_')) {
          await deleteCloudFile(item.id);
        }
      }
      setCloudFiles((prev) => prev.filter((f) => !f.trashed));
      notify(isVi ? `Đã dọn sạch ${trashed.length} tệp trong Thùng rác.` : `Emptied ${trashed.length} items from Trash.`);
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreAllTrash = async () => {
    const trashed = cloudFiles.filter((f) => f.trashed);
    if (trashed.length === 0) return;
    setBusy(true);
    try {
      for (const item of trashed) {
        if (user && !item.id.startsWith('local_')) {
          await updateCloudFile(item.id, { trashed: false });
        }
      }
      setCloudFiles((prev) => prev.map((f) => (f.trashed ? { ...f, trashed: false } : f)));
      notify(isVi ? `Đã khôi phục ${trashed.length} tệp từ Thùng rác!` : `Restored ${trashed.length} files from Trash!`);
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadFile = (item: CloudFileItem) => {
    if (item.linkedDocId && onOpenOfficeDoc) {
      onOpenOfficeDoc(item.linkedDocId);
      return;
    }
    if (item.inlineData && item.inlineData.startsWith('data:')) {
      const a = document.createElement('a');
      a.href = item.inlineData;
      a.download = item.name;
      a.click();
      return;
    }
    const fallback = new Blob(
      [
        `VinaDrive Cloud Record\nFile: ${item.name}\nFolder: ${item.folder}\nSize: ${formatBytes(
          item.sizeBytes
        )}\nShare Code: ${item.shareCode}\n\n${item.previewText || ''}`,
      ],
      { type: 'text/plain;charset=utf-8' }
    );
    downloadBlob(fallback, `${item.name.replace(/\.[^.]+$/, '')}_info.txt`);
  };

  const handleSaveShare = async (mode: CloudFileShareMode) => {
    if (!shareTarget) return;
    const cleanPin = sharePinDraft.replace(/\D/g, '').slice(0, 6);
    if (user && !shareTarget.id.startsWith('local_')) {
      await updateCloudFile(shareTarget.id, { shareMode: mode, sharePin: cleanPin });
    } else {
      setCloudFiles((prev) =>
        prev.map((f) => (f.id === shareTarget.id ? { ...f, shareMode: mode, sharePin: cleanPin } : f))
      );
    }
    setShareTarget((cur) => (cur ? { ...cur, shareMode: mode, sharePin: cleanPin } : null));
    notify(isVi ? 'Đã cập nhật quyền chia sẻ VinaDrive.' : 'Updated VinaDrive share permissions.');
  };

  const handleCopyShareLink = (item: CloudFileItem) => {
    const url = `${window.location.origin}/?drive=${item.shareCode}${item.sharePin ? '&pin=1' : ''}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedId(item.id);
    window.setTimeout(() => setCopiedId(''), 1800);
    notify(isVi ? 'Đã sao chép liên kết chia sẻ VinaDrive!' : 'Share link copied!');
  };

  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressReceiptImage(file);
      setReceiptImageData(compressed);
      setCheckoutError('');
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Không thể nén ảnh biên lai.');
    }
    e.target.value = '';
  };

  const handleConfirmTierUpgrade = async () => {
    if (!checkoutTier) return;
    if (!user) {
      setCheckoutError(
        isVi
          ? 'Vui lòng đăng nhập tài khoản Google trước khi gửi xác thực chuyển khoản VietQR.'
          : 'Please sign in with Google before submitting VietQR verification.'
      );
      return;
    }
    if (!senderName.trim()) {
      setCheckoutError(
        isVi
          ? 'Vui lòng nhập Họ tên người chuyển khoản để Admin CMS đối soát.'
          : 'Please enter the sender full name for verification.'
      );
      return;
    }
    if (!bankRef.trim() && !receiptImageData) {
      setCheckoutError(
        isVi
          ? 'Vui lòng nhập Mã giao dịch ngân hàng hoặc tải lên ảnh biên lai chuyển khoản.'
          : 'Please provide a bank transaction reference or upload a receipt screenshot.'
      );
      return;
    }

    setCheckoutError('');
    setCheckoutSubmitting(true);
    const rawTotalAmount =
      billingCycle === 'annual' ? checkoutTier.annualMonthlyVnd * 12 : checkoutTier.monthlyVnd;
    const totalAmount = getDiscountedPrice(rawTotalAmount);
    const code = checkoutTransferCode.trim() || `VD-${checkoutTier.quotaGb}G`;
    const promoSuffix = topPromo ? `[KM: ${topPromo.code}]` : '';
    const finalNote = [promoSuffix, transferNote.trim()].filter(Boolean).join(' ').slice(0, 500);
    try {
      await createCloudPaymentOrder(user, {
        orderType: 'vinadrive_tier',
        targetTierId: checkoutTier.id,
        targetLabel: `${checkoutTier.nameVi} (${
          checkoutTier.quotaGb >= 1024 ? `${checkoutTier.quotaGb / 1024} TB` : `${checkoutTier.quotaGb} GB`
        })`,
        billingCycle,
        amountVnd: totalAmount,
        transferCode: code,
        bankRef: bankRef.trim(),
        senderName: senderName.trim(),
        phone: senderPhone.trim(),
        receiptImageData,
        note: finalNote,
      });
      if (onSubmitUpgradeTicket) {
        await onSubmitUpgradeTicket(
          `[Chờ duyệt QR] VinaDrive ${checkoutTier.nameVi} · Mã ${code}`,
          `Người chuyển: ${senderName.trim()} (${senderPhone.trim() || 'chưa nhập SĐT'})\nSố tiền: ${totalAmount.toLocaleString(
            'vi-VN'
          )} ₫ (${billingCycle === 'annual' ? '12 tháng' : '1 tháng'})\nMã giao dịch NH: ${
            bankRef.trim() || '(Đính kèm ảnh biên lai)'
          }\nGhi chú: ${finalNote || 'Không có'}. Đang chờ Admin CMS đối soát và duyệt kích hoạt.`,
          'high'
        ).catch(() => {});
      }
      setCheckoutSubmitted(true);
      notify(
        isVi
          ? `Đã gửi yêu cầu xác thực mã ${code}! Dung lượng ${checkoutTier.nameVi} sẽ kích hoạt ngay sau khi Admin CMS duyệt.`
          : `Verification submitted (${code}). Quota activates once Admin approves.`
      );
    } catch (err) {
      setCheckoutError(formatFriendlyCloudError(err, lang));
    } finally {
      setCheckoutSubmitting(false);
    }
  };

  const renderVietQrVerificationModal = () => {
    if (!checkoutTier) return null;
    const rawTotalVnd =
      billingCycle === 'annual' ? checkoutTier.annualMonthlyVnd * 12 : checkoutTier.monthlyVnd;
    const totalVnd = getDiscountedPrice(rawTotalVnd);
    return (
      <div
        className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
        onClick={() => setCheckoutTier(null)}
      >
        <div
          className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <QrCode className="w-4 h-4 text-emerald-600" />
                <span>
                  {isVi
                    ? `Thanh toán VietQR & Gửi xác thực · ${checkoutTier.nameVi}`
                    : `VietQR Verification · ${checkoutTier.nameEn}`}
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {checkoutTier.quotaGb >= 1024 ? `${checkoutTier.quotaGb / 1024} TB` : `${checkoutTier.quotaGb} GB`} ·{' '}
                {isVi
                  ? 'Bắt buộc gửi xác thực để Admin CMS đối soát & duyệt kích hoạt thủ công'
                  : 'Requires transfer verification & manual Admin CMS approval'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCheckoutTier(null)}
              className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setBillingCycle('monthly')}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-md ${
                billingCycle === 'monthly'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500'
              }`}
            >
              {isVi ? 'Thanh toán 1 tháng' : 'Monthly'}
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('annual')}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-md ${
                billingCycle === 'annual'
                  ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                  : 'text-slate-500'
              }`}
            >
              {isVi ? 'Trả theo năm (-20%)' : 'Annual (-20%)'}
            </button>
          </div>

          {checkoutQrUrl && (
            <div className="flex flex-col sm:flex-row items-center gap-4 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
              <img
                src={checkoutQrUrl}
                alt="VietQR VinaDrive Cloud"
                className="w-36 h-36 rounded-lg bg-white p-1.5 shadow-xs shrink-0"
              />
              <div className="text-xs space-y-1.5 flex-1">
                <div className="text-lg font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {totalVnd.toLocaleString('vi-VN')} ₫
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-300">
                  Ngân hàng: <strong>MB Bank (Napas 247)</strong>
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-300">
                  Số TK: <strong className="font-mono">0988686868</strong> · Công ty CP VinaOffice VN
                </div>
                <div className="flex items-center gap-1.5 pt-1">
                  <span className="text-[11px] text-slate-500">Nội dung CK:</span>
                  <code className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 font-bold text-[11px]">
                    {checkoutTransferCode}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(checkoutTransferCode).catch(() => {});
                      notify(isVi ? 'Đã sao chép mã chuyển khoản!' : 'Transfer code copied!');
                    }}
                    className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500"
                    title="Sao chép mã"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {!user ? (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 space-y-2">
              <div className="font-semibold flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>
                  {isVi
                    ? 'Cần đăng nhập Google để gắn đơn xác thực VietQR vào tài khoản của bạn'
                    : 'Sign in with Google to link your VietQR order'}
                </span>
              </div>
              {onSignIn && (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                >
                  {isVi ? 'Đăng nhập Google ngay' : 'Sign in with Google'}
                </button>
              )}
            </div>
          ) : checkoutSubmitted ? (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs space-y-1.5">
              <div className="font-bold flex items-center gap-1.5">
                <Clock className="w-4 h-4 shrink-0 text-amber-600" />
                <span>
                  {isVi
                    ? `Đã gửi xác thực giao dịch (${checkoutTransferCode}) — Đang chờ Admin CMS duyệt`
                    : `Verification submitted (${checkoutTransferCode}) — Pending Admin review`}
                </span>
              </div>
              <p className="text-[11px] opacity-90">
                {isVi
                  ? 'Hệ thống đã lưu biên lai & mã bút toán lên cổng Admin CMS. Ngay khi quản trị viên đối soát và nhấn Duyệt, dung lượng VinaDrive mới sẽ tự động cập nhật trên tài khoản của bạn.'
                  : 'Your transfer proof is queued in Admin CMS. Storage upgrades automatically once approved.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    {isVi ? 'Họ tên chủ TK chuyển *' : 'Sender Full Name *'}
                  </label>
                  <input
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="VD: Nguyễn Văn A"
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    {isVi ? 'Số điện thoại / Zalo' : 'Phone / Zalo'}
                  </label>
                  <input
                    value={senderPhone}
                    onChange={(e) => setSenderPhone(e.target.value)}
                    placeholder="09xx xxx xxx"
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  {isVi
                    ? 'Mã giao dịch / Số bút toán ngân hàng (hoặc đính ảnh biên lai bên dưới) *'
                    : 'Bank Transaction Reference *'}
                </label>
                <input
                  value={bankRef}
                  onChange={(e) => setBankRef(e.target.value)}
                  placeholder="VD: FT2634819283 hoặc 4 số cuối giao dịch"
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={receiptInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handleReceiptUpload(e)}
                />
                <button
                  type="button"
                  onClick={() => receiptInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  <Upload className="w-3.5 h-3.5 text-blue-600" />
                  <span>
                    {receiptImageData
                      ? isVi
                        ? 'Đã đính ảnh biên lai · Chọn ảnh khác'
                        : 'Receipt attached · Change'
                      : isVi
                      ? 'Đính kèm ảnh chụp biên lai CK'
                      : 'Attach Transfer Receipt'}
                  </span>
                </button>
                {receiptImageData && (
                  <img
                    src={receiptImageData}
                    alt="Biên lai CK"
                    className="w-10 h-10 rounded-md object-cover border border-slate-200 dark:border-slate-700"
                  />
                )}
              </div>

              <div>
                <input
                  value={transferNote}
                  onChange={(e) => setTransferNote(e.target.value)}
                  placeholder={isVi ? 'Ghi chú thêm cho kế toán / xuất hóa đơn VAT (tùy chọn)...' : 'Optional note...'}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              {checkoutError && (
                <div className="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs">
                  {checkoutError}
                </div>
              )}

              <button
                type="button"
                disabled={checkoutSubmitting}
                onClick={() => void handleConfirmTierUpgrade()}
                className="w-full py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {checkoutSubmitting
                    ? isVi
                      ? 'Đang gửi hồ sơ xác thực...'
                      : 'Submitting verification...'
                    : isVi
                    ? 'Gửi xác thực chuyển khoản · Chờ Admin CMS duyệt'
                    : 'Submit Transfer Proof for Admin Approval'}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  // Compact Showcase Mode (rendered cleanly inside the Workspace Hub Showcase Display)
  if (compact) {
    return (
      <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-900/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Cloud className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'VinaDrive Cloud — Lưu trữ Đám mây Giá Hạt Dẻ VN' : 'VinaDrive Cloud Storage'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {formatBytes(storageBreakdown.totalUsed)} / {activeTier.quotaGb >= 1024 ? `${activeTier.quotaGb / 1024} TB` : `${activeTier.quotaGb} GB`} · {activeTier.nameVi} ·{' '}
                {isVi ? 'Chỉ từ 9.000đ/tháng (50 GB)' : 'From 9,000 VND/mo'}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              <span>{isVi ? 'Tải tệp lên Cloud' : 'Upload Files'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSyncOfficeDocs()}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
              <span>{isVi ? 'Sao lưu VinaOffice' : 'Backup Docs'}</span>
            </button>
            {onOpenFullDrive && (
              <button
                type="button"
                onClick={onOpenFullDrive}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-100 whitespace-nowrap"
              >
                <span>{isVi ? 'Mở VinaDrive & Bảng giá' : 'Open Full Drive'}</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            void handleUploadFiles(e.target.files);
            e.target.value = '';
          }}
        />

        {statusToast && (
          <div className="px-4 py-2 text-xs font-medium bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-b border-emerald-200/70 dark:border-emerald-900">
            {statusToast}
          </div>
        )}

        {/* Quota bar + compact cheap Vietnam tier strip */}
        <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-5 space-y-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {isVi ? 'Dung lượng đã dùng' : 'Used Storage'}
                </span>
                <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  {formatBytes(storageBreakdown.totalUsed)} / {activeTier.quotaGb >= 1024 ? `${activeTier.quotaGb / 1024} TB` : `${activeTier.quotaGb} GB`}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                <div
                  className="bg-blue-600 h-full transition-all"
                  style={{ width: `${Math.max(storageBreakdown.totalUsed > 0 ? 4 : 0, storageBreakdown.pct)}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                <span>Tài liệu: {formatBytes(storageBreakdown.docsBytes)}</span>
                <span>·</span>
                <span>PDF: {formatBytes(storageBreakdown.pdfBytes)}</span>
                <span>·</span>
                <span>Ảnh: {formatBytes(storageBreakdown.imgBytes)}</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              {VINADRIVE_STORAGE_TIERS.slice(1, 4).map((tier) => (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => {
                    setCheckoutSubmitted(false);
                    setCheckoutTier(tier);
                  }}
                  className={`text-left p-2.5 rounded-lg border transition-colors ${
                    tier.popular
                      ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/30'
                      : 'border-slate-200 dark:border-slate-800 hover:border-blue-400 bg-slate-50/70 dark:bg-slate-800/40'
                  }`}
                >
                  <div className="text-[11px] font-bold text-slate-900 dark:text-white">
                    {tier.quotaGb >= 1024 ? '1 TB' : `${tier.quotaGb} GB`}
                  </div>
                  <div className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
                    {(tier.monthlyVnd / 1000).toFixed(0)}k₫/th
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 line-through tabular-nums">
                    {(tier.googleOneCompareVnd / 1000).toFixed(0)}k₫
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                {isVi ? 'Tệp gần đây trên VinaDrive' : 'Recent VinaDrive Files'}
              </span>
              <span className="text-[11px] text-slate-500 tabular-nums">
                {storageBreakdown.activeCount} {isVi ? 'tệp' : 'files'}
              </span>
            </div>
            {visibleFiles.length === 0 ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  void handleUploadFiles(e.dataTransfer.files);
                }}
                className={`p-5 rounded-xl border border-dashed text-center space-y-2 transition-colors ${
                  dragOver
                    ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/30'
                    : 'border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/30'
                }`}
              >
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  {isVi
                    ? 'Kéo thả PDF, Word, Excel, ảnh vào đây hoặc bấm "Sao lưu VinaOffice" để đưa tài liệu lên đám mây.'
                    : 'Drop PDF, Office docs, or images here or click Backup Docs.'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200/80 dark:divide-slate-800 border border-slate-200/80 dark:border-slate-800 rounded-lg overflow-hidden">
                {visibleFiles.slice(0, 4).map((f) => {
                  const { Icon, cls, bg } = categoryIcon(f.category);
                  return (
                    <div
                      key={f.id}
                      className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className={`w-7 h-7 rounded-md ${bg} flex items-center justify-center shrink-0`}>
                          <Icon className={`w-3.5 h-3.5 ${cls}`} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                            {f.name}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            {f.folder} · {formatBytes(f.sizeBytes)}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDownloadFile(f)}
                        className="px-2 py-1 rounded-md text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 whitespace-nowrap"
                      >
                        {f.linkedDocId ? (isVi ? 'Mở' : 'Open') : isVi ? 'Tải' : 'Download'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {renderVietQrVerificationModal()}
      </section>
    );
  }

  // Full VinaDrive Cloud Studio View
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Cloud className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <span>
              {isVi
                ? 'VinaDrive Cloud — Lưu trữ Dữ liệu Đám mây Giá Hạt Dẻ Việt Nam'
                : 'VinaDrive Cloud — Affordable Cloud Storage'}
            </span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isVi
              ? 'Lưu trữ PDF, Hợp đồng, Hóa đơn, VinaDoc/VinaSheet & Ảnh an toàn trên đám mây — chi phí chỉ từ 9.000đ/tháng (tiết kiệm 70–80% so với dịch vụ đám mây quốc tế).'
              : 'Store PDFs, Office files & media securely in the cloud at Vietnam-friendly pricing starting from 9,000 VND/month.'}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setViewMode('drive')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${
                viewMode === 'drive'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {isVi ? 'Kho tệp Cloud' : 'My Cloud Drive'}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('pricing')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${
                viewMode === 'pricing'
                  ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {isVi ? 'Gói Dung lượng Giá Hạt Dẻ' : 'Vietnam Storage Plans'}
            </button>
          </div>
          {onShareLink && (
            <button
              type="button"
              onClick={onShareLink}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              title="Sao chép liên kết VinaDrive"
            >
              <Link2 className="w-3.5 h-3.5 text-blue-600" />
              <span>{isVi ? 'Chia sẻ' : 'Share'}</span>
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100"
              title="Đóng VinaDrive"
            >
              <X className="w-3.5 h-3.5" />
              <span>{isVi ? 'Đóng' : 'Close'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Live VietQR Verification Orders Status Banner */}
      {paymentOrders.length > 0 && (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
            <span className="flex items-center gap-1.5">
              <QrCode className="w-4 h-4 text-emerald-600" />
              {isVi ? 'Trạng thái đơn xác thực VietQR của bạn' : 'Your VietQR Verification Orders'}
            </span>
            <span className="text-[11px] font-normal text-slate-500">
              {paymentOrders.length} {isVi ? 'yêu cầu' : 'orders'}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {paymentOrders.slice(0, 4).map((ord) => (
              <div
                key={ord.id}
                className="flex items-start justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 dark:text-white truncate">
                    {ord.targetLabel} · {ord.amountVnd.toLocaleString('vi-VN')} ₫
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    Mã: <span className="font-mono">{ord.transferCode}</span>
                    {ord.bankRef ? ` · NH: ${ord.bankRef}` : ''}
                  </div>
                  {ord.adminNote && (
                    <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                      Admin: {ord.adminNote}
                    </div>
                  )}
                </div>
                <span
                  className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                    ord.status === 'approved'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : ord.status === 'rejected'
                      ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                  }`}
                >
                  {ord.status === 'approved'
                    ? isVi
                      ? 'Đã duyệt'
                      : 'Approved'
                    : ord.status === 'rejected'
                    ? isVi
                      ? 'Từ chối'
                      : 'Rejected'
                    : isVi
                    ? 'Chờ Admin duyệt'
                    : 'Pending'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {statusToast && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusToast}</span>
        </div>
      )}

      {!user && (
        <div className="px-4 py-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-blue-900 dark:text-blue-200">
            {isVi
              ? 'Bạn đang dùng VinaDrive ở chế độ cục bộ. Đăng nhập Google để đồng bộ tệp lên Firestore Cloud trên mọi thiết bị.'
              : 'You are using local mode. Sign in with Google to sync files across all devices.'}
          </div>
          {onSignIn && (
            <button
              type="button"
              onClick={onSignIn}
              className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap"
            >
              {isVi ? 'Đăng nhập đồng bộ Cloud' : 'Sign In to Sync'}
            </button>
          )}
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          void handleUploadFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {viewMode === 'drive' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Drive Rail: Upload + Folders + Live Quota Meter */}
          <aside className="lg:col-span-3 space-y-4">
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs"
              >
                <CloudUpload className="w-4 h-4" />
                <span>{busy ? (isVi ? 'Đang tải lên...' : 'Uploading...') : isVi ? 'Tải tệp lên VinaDrive' : 'Upload to Drive'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleSyncOfficeDocs()}
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                <span>{isVi ? 'Sao lưu toàn bộ VinaOffice' : 'Sync VinaOffice Docs'}</span>
              </button>
            </div>

            {/* Folder Navigation */}
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
              {[
                { id: 'all', label: isVi ? 'Tất cả tệp Cloud' : 'All Cloud Files', icon: HardDrive, count: storageBreakdown.activeCount },
                { id: 'starred', label: isVi ? 'Đã gắn sao' : 'Starred', icon: Star, count: storageBreakdown.starredCount },
                { id: 'shared', label: isVi ? 'Đang chia sẻ link' : 'Shared Links', icon: Share2, count: storageBreakdown.sharedCount },
                { id: 'trash', label: isVi ? 'Thùng rác (30 ngày)' : 'Trash', icon: Trash2, count: storageBreakdown.trashCount },
              ].map((nav) => (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => setActiveNav(nav.id)}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                    activeNav === nav.id
                      ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <nav.icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{nav.label}</span>
                  </span>
                  <span className="text-[11px] text-slate-400 tabular-nums">{nav.count}</span>
                </button>
              ))}

              <div className="pt-2 mt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between px-2.5 pb-1">
                  <span className="text-[11px] font-semibold text-slate-500">
                    {isVi ? 'Thư mục' : 'Folders'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowNewFolder((v) => !v)}
                    className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                    title={isVi ? 'Tạo thư mục mới' : 'New folder'}
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                  </button>
                </div>
                {showNewFolder && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const clean = newFolderName.trim();
                      if (!clean) return;
                      if (!customFolders.includes(clean)) setCustomFolders((prev) => [...prev, clean]);
                      setActiveNav(clean);
                      setNewFolderName('');
                      setShowNewFolder(false);
                    }}
                    className="flex gap-1 px-1 pb-2"
                  >
                    <input
                      value={newFolderName}
                      onChange={(e) => setNewFolderName(e.target.value)}
                      placeholder={isVi ? 'Tên thư mục...' : 'Folder name...'}
                      className="flex-1 min-w-0 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                    <button
                      type="submit"
                      className="px-2 py-1 rounded bg-blue-600 text-white text-xs font-semibold"
                    >
                      +
                    </button>
                  </form>
                )}
                {allFolders.map((folder) => {
                  const cnt = cloudFiles.filter((f) => !f.trashed && f.folder === folder).length;
                  return (
                    <button
                      key={folder}
                      type="button"
                      onClick={() => setActiveNav(folder)}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                        activeNav === folder
                          ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <Folder className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span className="truncate">{folder}</span>
                      </span>
                      <span className="text-[11px] text-slate-400 tabular-nums">{cnt}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Storage Quota Card (Synced with Account Plan & Expiry) */}
            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {activeTier.nameVi}
                </span>
                <span className="text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold shrink-0">
                  {storageBreakdown.pct.toFixed(2)}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    quotaInfo.isExpired ? 'bg-red-500' : 'bg-blue-600'
                  }`}
                  style={{ width: `${Math.max(storageBreakdown.totalUsed > 0 ? 3 : 0, storageBreakdown.pct)}%` }}
                />
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums space-y-1">
                <div>
                  Đã dùng{' '}
                  <strong className="text-slate-800 dark:text-slate-200">
                    {formatBytes(storageBreakdown.totalUsed)}
                  </strong>{' '}
                  trong{' '}
                  <strong className="text-slate-900 dark:text-white">
                    {quotaInfo.totalQuotaGb >= 1024
                      ? `${(quotaInfo.totalQuotaGb / 1024).toFixed(quotaInfo.totalQuotaGb % 1024 === 0 ? 0 : 1)} TB`
                      : `${quotaInfo.totalQuotaGb} GB`}
                  </strong>
                  {quotaInfo.bonusGb > 0 && (
                    <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                      {' '}
                      (+{quotaInfo.bonusGb} GB KM)
                    </span>
                  )}
                </div>
                {quotaInfo.expiresAt > 0 && (
                  <div
                    className={`text-[10.5px] font-medium flex items-center gap-1 ${
                      quotaInfo.isExpired
                        ? 'text-red-600 dark:text-red-400 font-bold'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <Clock className="w-3 h-3 shrink-0" />
                    <span>
                      {quotaInfo.isExpired
                        ? isVi
                          ? `Gói đã hết hạn (${new Date(quotaInfo.expiresAt).toLocaleDateString('vi-VN')}) · Tạm về 5 GB`
                          : `Plan expired (${new Date(quotaInfo.expiresAt).toLocaleDateString('en-US')}) · Reverted to 5 GB`
                        : isVi
                        ? `Đồng bộ hạn VinaOffice đến ${new Date(quotaInfo.expiresAt).toLocaleDateString('vi-VN')}`
                        : `Synced with VinaOffice until ${new Date(quotaInfo.expiresAt).toLocaleDateString('en-US')}`}
                    </span>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setViewMode('pricing')}
                className={`w-full py-2 rounded-lg border text-xs font-bold ${
                  quotaInfo.isExpired
                    ? 'border-red-300 bg-red-600 hover:bg-red-700 text-white'
                    : 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300'
                }`}
              >
                {quotaInfo.isExpired
                  ? isVi
                    ? `Gia hạn khôi phục ${quotaInfo.configuredTierConfig.quotaGb} GB`
                    : `Renew to restore ${quotaInfo.configuredTierConfig.quotaGb} GB`
                  : isVi
                  ? 'Mua thêm dung lượng & Xem Khuyến mãi'
                  : 'Upgrade Storage & View Promos'}
              </button>
            </div>
          </aside>

          {/* Main File Explorer */}
          <div className="lg:col-span-9 space-y-4">
            {/* Search & Dropzone */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={isVi ? 'Tìm tệp PDF, hợp đồng, ảnh, thư mục...' : 'Search cloud files...'}
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {visibleFiles.length} {isVi ? 'tệp' : 'files'}
              </span>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                void handleUploadFiles(e.dataTransfer.files);
              }}
              className={`rounded-xl border border-dashed px-4 py-4 text-center transition-colors cursor-pointer ${
                dragOver
                  ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30'
                  : 'border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50 hover:border-blue-400'
              }`}
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {isVi
                  ? 'Kéo thả nhiều tệp vào đây (PDF, DOCX, XLSX, PNG, ZIP...) để lưu trữ Cloud an toàn'
                  : 'Drag & drop files here to upload to VinaDrive Cloud'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {isVi
                  ? 'Mã hóa TLS 1.3 · Cô lập quyền riêng tư theo tài khoản · Chia sẻ link có mã PIN'
                  : 'TLS 1.3 encrypted · Owner-isolated Firestore storage · Optional PIN share links'}
              </div>
            </div>

            {/* Color Tags Quick Filter + Trash Bulk Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-500">
                  {isVi ? 'Nhãn màu:' : 'Color tags:'}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTagFilter('')}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                    !activeTagFilter
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {isVi ? 'Tất cả' : 'All'}
                </button>
                {DRIVE_COLOR_TAGS.map((tag) => (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => setActiveTagFilter((prev) => (prev === tag.id ? '' : tag.id))}
                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                      activeTagFilter === tag.id
                        ? tag.badge
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${tag.dot}`} />
                    <span>{isVi ? tag.labelVi : tag.labelEn}</span>
                  </button>
                ))}
              </div>
              {activeNav === 'trash' && storageBreakdown.trashCount > 0 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleRestoreAllTrash()}
                    className="px-2.5 py-1 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-[11px] font-semibold"
                  >
                    {isVi ? 'Khôi phục tất cả' : 'Restore All'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleEmptyTrash()}
                    className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold"
                  >
                    {isVi ? 'Dọn sạch Thùng rác' : 'Empty Trash'}
                  </button>
                </div>
              )}
            </div>

            {/* File Table */}
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              {visibleFiles.length === 0 ? (
                <div className="p-10 text-center space-y-2">
                  <Archive className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                  <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    {activeNav === 'trash'
                      ? isVi
                        ? 'Thùng rác đang trống'
                        : 'Trash is empty'
                      : isVi
                      ? 'Chưa có tệp nào trong mục này'
                      : 'No files in this view yet'}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {isVi
                      ? 'Bấm "Tải tệp lên VinaDrive" hoặc "Sao lưu toàn bộ VinaOffice" để bắt đầu lưu trữ.'
                      : 'Upload files or sync your VinaOffice documents to get started.'}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-left border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="px-4 py-2.5 font-semibold">{isVi ? 'Tên tệp' : 'Name'}</th>
                        <th className="px-3 py-2.5 font-semibold">{isVi ? 'Thư mục & Nhãn' : 'Folder & Tag'}</th>
                        <th className="px-3 py-2.5 font-semibold text-right">{isVi ? 'Dung lượng' : 'Size'}</th>
                        <th className="px-3 py-2.5 font-semibold">{isVi ? 'Chia sẻ' : 'Access'}</th>
                        <th className="px-4 py-2.5 font-semibold text-right">{isVi ? 'Thao tác' : 'Actions'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                      {visibleFiles.slice(0, visibleFileLimit).map((f) => {
                        const { Icon, cls, bg } = categoryIcon(f.category);
                        const activeTag = DRIVE_COLOR_TAGS.find((t) => t.id === fileTagsMap[f.id]);
                        return (
                          <tr key={f.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                            <td className="px-4 py-2.5">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className={`w-7 h-7 rounded-lg ${bg} flex items-center justify-center shrink-0`}>
                                  <Icon className={`w-3.5 h-3.5 ${cls}`} />
                                </div>
                                <div className="min-w-0">
                                  <div className="font-semibold text-slate-900 dark:text-white truncate max-w-[260px]">
                                    {f.name}
                                  </div>
                                  <div className="text-[11px] text-slate-400 tabular-nums">
                                    {new Date(f.updatedAt).toLocaleDateString('vi-VN')}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <span>{f.folder}</span>
                                <button
                                  type="button"
                                  onClick={() => cycleFileTag(f.id)}
                                  title={isVi ? 'Bấm để đổi nhãn màu' : 'Click to cycle color tag'}
                                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-semibold ${
                                    activeTag
                                      ? activeTag.badge
                                      : 'border-dashed border-slate-300 dark:border-slate-700 text-slate-400 hover:text-slate-600'
                                  }`}
                                >
                                  {activeTag ? (
                                    <>
                                      <span className={`w-1.5 h-1.5 rounded-full ${activeTag.dot}`} />
                                      <span>{isVi ? activeTag.labelVi : activeTag.labelEn}</span>
                                    </>
                                  ) : (
                                    <span>+ {isVi ? 'Nhãn' : 'Tag'}</span>
                                  )}
                                </button>
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              {formatBytes(f.sizeBytes)}
                            </td>
                            <td className="px-3 py-2.5 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              {f.shareMode === 'private'
                                ? isVi
                                  ? 'Riêng tư'
                                  : 'Private'
                                : f.sharePin
                                ? isVi
                                  ? 'Link + PIN'
                                  : 'Link + PIN'
                                : isVi
                                ? 'Link công khai'
                                : 'Link view'}
                            </td>
                            <td className="px-4 py-2.5">
                              <div className="flex items-center justify-end gap-1">
                                {!f.trashed ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => void handleToggleStar(f)}
                                      className={`p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 ${
                                        f.starred ? 'text-amber-500' : 'text-slate-400'
                                      }`}
                                      title={isVi ? 'Gắn sao' : 'Star'}
                                    >
                                      <Star className={`w-3.5 h-3.5 ${f.starred ? 'fill-amber-400' : ''}`} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setShareTarget(f);
                                        setSharePinDraft(f.sharePin || '');
                                      }}
                                      className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-blue-600"
                                      title={isVi ? 'Chia sẻ link' : 'Share'}
                                    >
                                      <Share2 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDownloadFile(f)}
                                      className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-emerald-600"
                                      title={f.linkedDocId ? (isVi ? 'Mở trong VinaOffice' : 'Open') : isVi ? 'Tải xuống' : 'Download'}
                                    >
                                      <Download className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleToggleTrash(f)}
                                      className="p-1.5 rounded-md hover:bg-red-50 dark:hover:bg-red-950/40 text-slate-400 hover:text-red-600"
                                      title={isVi ? 'Chuyển vào thùng rác' : 'Move to Trash'}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => void handleToggleTrash(f)}
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold"
                                    >
                                      <RotateCcw className="w-3 h-3" />
                                      <span>{isVi ? 'Khôi phục' : 'Restore'}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handlePermanentDelete(f)}
                                      className="px-2 py-1 rounded-md bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-[11px] font-semibold"
                                    >
                                      {isVi ? 'Xóa hẳn' : 'Delete'}
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {visibleFiles.length > visibleFileLimit && (
                    <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-900/40">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {isVi
                          ? `Đang hiển thị ${visibleFileLimit} / ${visibleFiles.length} tệp`
                          : `Showing ${visibleFileLimit} of ${visibleFiles.length} files`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setVisibleFileLimit((c) => c + 40)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                      >
                        {isVi ? 'Hiển thị thêm tệp' : 'Load more files'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Vietnam Cheap Cloud Pricing & Google One Comparison */
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi
                  ? 'Bảng giá Lưu trữ VinaDrive Cloud — Giá Hạt Dẻ Chuẩn Việt Nam'
                  : 'VinaDrive Cloud Storage Pricing'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isVi
                  ? 'Thanh toán dễ dàng bằng VietQR Napas 247 (không cần thẻ tín dụng quốc tế), tiết kiệm đến 78% so với mặt bằng dịch vụ đám mây quốc tế.'
                  : 'Pay via VietQR with zero foreign credit card fees and save up to 78% vs international cloud services.'}
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${
                  billingCycle === 'monthly'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {isVi ? 'Theo tháng' : 'Monthly'}
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('annual')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${
                  billingCycle === 'annual'
                    ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {isVi ? 'Trả theo năm (-20%)' : 'Annual (-20%)'}
              </button>
            </div>
          </div>

          {/* Active Admin CMS Promotion Banner */}
          {activePromos.length > 0 && (
            <div className="rounded-xl bg-gradient-to-r from-rose-600 via-orange-600 to-amber-500 p-4 text-white shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/20 text-[10.5px] font-bold uppercase tracking-wider">
                    <Sparkles className="w-3 h-3" />
                    {isVi ? 'Chương trình Khuyến mãi đang áp dụng' : 'Active Promotion'}
                  </span>
                  {topPromo?.badgeText && (
                    <span className="px-2 py-0.5 rounded bg-slate-950/30 text-[11px] font-bold">
                      {topPromo.badgeText}
                    </span>
                  )}
                </div>
                <div className="text-sm font-extrabold">{topPromo?.name}</div>
                {topPromo?.description && (
                  <p className="text-xs text-white/90">{topPromo.description}</p>
                )}
              </div>
              {topPromo?.code && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(topPromo.code).catch(() => {});
                    notify(isVi ? `Đã sao chép mã khuyến mãi ${topPromo.code}!` : `Copied promo code ${topPromo.code}!`);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white text-rose-700 hover:bg-rose-50 text-xs font-extrabold shrink-0 shadow-xs"
                >
                  <Tag className="w-3.5 h-3.5" />
                  <span className="font-mono">{topPromo.code}</span>
                  <Copy className="w-3 h-3 opacity-70" />
                </button>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
            {liveTiers.map((tier) => {
              const baseEffPrice = billingCycle === 'annual' ? tier.annualMonthlyVnd : tier.monthlyVnd;
              const effPrice = getDiscountedPrice(baseEffPrice);
              const hasPromoDiscount = effPrice < baseEffPrice && baseEffPrice > 0;
              const isCurrent = tier.id === selectedTierId && !quotaInfo.isExpired;
              const savingYear =
                tier.googleOneCompareVnd > effPrice
                  ? (tier.googleOneCompareVnd - effPrice) * 12
                  : 0;
              return (
                <div
                  key={tier.id}
                  className={`p-4 rounded-xl border flex flex-col justify-between gap-4 bg-white dark:bg-slate-900 ${
                    tier.popular
                      ? 'border-emerald-500 ring-1 ring-emerald-500/30'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                          {isVi ? tier.audienceVi : tier.audienceEn}
                        </span>
                        {tier.promoTag && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
                            {tier.promoTag}
                          </span>
                        )}
                      </div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                        {isVi ? tier.nameVi : tier.nameEn}
                      </h3>
                      <div className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 mt-0.5">
                        {tier.quotaGb >= 1024 ? `${(tier.quotaGb / 1024).toFixed(0)} TB` : `${tier.quotaGb} GB`}
                        {topPromo && topPromo.bonusGb > 0 && tier.monthlyVnd > 0
                          ? ` + ${topPromo.bonusGb} GB tặng thêm`
                          : ''}
                      </div>
                    </div>

                    <div className="space-y-0.5">
                      {hasPromoDiscount && (
                        <div className="text-xs text-slate-400 line-through tabular-nums">
                          {baseEffPrice.toLocaleString('vi-VN')} ₫/tháng
                        </div>
                      )}
                      <div className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                        {effPrice === 0 ? '0 ₫' : `${effPrice.toLocaleString('vi-VN')} ₫`}
                        <span className="text-xs font-medium text-slate-500">/tháng</span>
                      </div>
                      {topPromo && topPromo.bonusMonths > 0 && tier.monthlyVnd > 0 && (
                        <div className="inline-flex items-center gap-1 text-[10.5px] font-bold text-rose-600 dark:text-rose-400">
                          <Gift className="w-3 h-3" />
                          <span>Tặng thêm +{topPromo.bonusMonths} tháng hạn gói</span>
                        </div>
                      )}
                      {tier.googleOneCompareVnd > 0 && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {isVi ? 'Thị trường:' : 'Market avg:'}{' '}
                          <span className="line-through">{tier.googleOneCompareVnd.toLocaleString('vi-VN')}₫</span>
                          {savingYear > 0 && (
                            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                              {' '}
                              · Tiết kiệm {(savingYear / 1000).toFixed(0)}k₫/năm
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <ul className="space-y-1.5 text-[11.5px] text-slate-600 dark:text-slate-300 pt-1">
                      {(isVi ? tier.highlightsVi : tier.highlightsEn).map((h, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (tier.monthlyVnd === 0) {
                        notify(isVi ? 'Gói Miễn phí 5 GB luôn được kích hoạt mặc định.' : 'Free 5 GB plan is active by default.');
                      } else {
                        setCheckoutSubmitted(false);
                        setCheckoutTier(tier);
                      }
                    }}
                    className={`w-full py-2 rounded-lg text-xs font-bold transition-colors ${
                      isCurrent
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        : tier.popular
                        ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                        : 'bg-blue-600 hover:bg-blue-700 text-white'
                    }`}
                  >
                    {isCurrent
                      ? isVi
                        ? 'Gói đang dùng'
                        : 'Current Plan'
                      : tier.monthlyVnd === 0
                      ? isVi
                        ? 'Chọn gói 0đ'
                        : 'Select Free'
                      : isVi
                      ? 'Nâng cấp qua VietQR'
                      : 'Upgrade via VietQR'}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                {isVi
                  ? 'Bảo mật chuẩn ISO 27001 & Nghị định 13/2023/NĐ-CP · Dữ liệu cô lập tuyệt đối theo từng chủ sở hữu Firestore.'
                  : 'ISO 27001 & strict owner-isolated cloud storage security rules.'}
              </span>
            </div>
            <span className="font-semibold text-slate-900 dark:text-white">
              {isVi ? 'Hỗ trợ xuất hóa đơn VAT điện tử cho doanh nghiệp' : 'VAT invoices supported'}
            </span>
          </div>
        </div>
      )}

      {/* Share Link & PIN Modal */}
      {shareTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShareTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 truncate">
                <Link2 className="w-4 h-4 text-blue-600 shrink-0" />
                <span className="truncate">{shareTarget.name}</span>
              </h3>
              <button
                type="button"
                onClick={() => setShareTarget(null)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {isVi ? 'Chế độ truy cập' : 'Access Mode'}
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'private', label: isVi ? 'Riêng tư' : 'Private' },
                    { id: 'link_view', label: isVi ? 'Link chỉ xem' : 'Link View' },
                    { id: 'team_edit', label: isVi ? 'Nhóm sửa' : 'Team Edit' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => void handleSaveShare(m.id)}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold border ${
                      shareTarget.shareMode === m.id
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-slate-400" />
                <span>{isVi ? 'Mã PIN bảo vệ liên kết (Tùy chọn, 4–6 số)' : 'Optional Link PIN (4-6 digits)'}</span>
              </label>
              <div className="flex gap-2">
                <input
                  value={sharePinDraft}
                  onChange={(e) => setSharePinDraft(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="VD: 2026"
                  className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                />
                <button
                  type="button"
                  onClick={() => void handleSaveShare(shareTarget.shareMode)}
                  className="px-3 py-2 rounded-lg bg-slate-900 dark:bg-slate-700 text-white text-xs font-semibold"
                >
                  {isVi ? 'Lưu PIN' : 'Save PIN'}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleCopyShareLink(shareTarget)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                {copiedId === shareTarget.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedId === shareTarget.id ? (isVi ? 'Đã sao chép' : 'Copied') : isVi ? 'Sao chép liên kết' : 'Copy Link'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VietQR Upgrade Verification Modal */}
      {renderVietQrVerificationModal()}
    </div>
  );
};
