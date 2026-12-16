import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudUpload,
  DatabaseBackup,
  Download,
  ExternalLink,
  HardDrive,
  Loader2,
  Mail,
  RefreshCw,
  Server,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import type { Language, UserRole } from '../types';
import { ConfirmActionModal } from './ConfirmActionModal';
import { memberAuthFetch } from '../utils/memberAuth';
import { useAdminPolicy } from '../utils/staffPermissions';
import {
  enterDemoMode,
  exitDemoMode,
  getDemoShareUrl,
  getProductionShareUrl,
  isDemoMode,
} from '../utils/workspaceMode';
import {
  auth,
  connectGoogleWorkspace,
  getWorkspaceAccessToken,
  subscribeWorkspaceToken,
} from '../firebase';
import {
  deleteGoogleDriveBackup,
  downloadGoogleDriveBackup,
  listGoogleDriveBackups,
  sendBackupReceiptViaGmail,
  uploadBackupToGoogleDrive,
  type DriveBackupFileItem,
} from '../utils/workspaceClient';
import { clearOwnerFirestoreCrmData } from '../services/crmService';
import { clearProductionErpCloudShards } from '../services/erpCloudSync';

interface WorkspaceBackupPanelProps {
  lang: Language;
  effectiveRole: UserRole;
  isSuperAdmin?: boolean;
  userEmail?: string;
}

interface BackupSnapshot {
  schemaVersion: number;
  app?: string;
  exportedAt?: string;
  stores: Record<string, unknown>;
}

const STORE_LABELS: Record<string, { vi: string; en: string }> = {
  inventory: { vi: 'Sản phẩm Kho (SKU)', en: 'Inventory SKUs' },
  expenses: { vi: 'Phiếu chi vận hành', en: 'Operating Expenses' },
  affiliates: { vi: 'Đối tác CTV Affiliate', en: 'Affiliate Partners' },
  tickets: { vi: 'Phiếu bảo hành & CSKH', en: 'Support Tickets' },
  quotes: { vi: 'Báo giá ký điện tử', en: 'E-Sign Proposals' },
  milestones: { vi: 'Lịch sinh nhật & VIP', en: 'VIP Milestones' },
  contracts: { vi: 'Hợp đồng định kỳ (MRR)', en: 'Recurring Contracts' },
  bookings: { vi: 'Lịch hẹn khách đặt online', en: 'Online Bookings' },
  bookingConfig: { vi: 'Cấu hình đặt lịch hẹn', en: 'Booking Settings' },
  pricelists: { vi: 'Bảng giá sỉ/lẻ theo cấp', en: 'Tiered Price Lists' },
  csat: { vi: 'Khảo sát CSAT / NPS', en: 'CSAT / NPS Surveys' },
  suppliers: { vi: 'Danh bạ Nhà cung cấp', en: 'Suppliers' },
  purchaseOrders: { vi: 'Phiếu nhập kho (PO)', en: 'Purchase Orders' },
  permissions: { vi: 'Ma trận phân quyền Staff', en: 'Staff Permissions' },
  shifts: { vi: 'Nhật ký chấm công ca làm', en: 'Shift Attendance' },
  inbox: { vi: 'Hộp thư CSKH Đa kênh', en: 'Omnichannel Inbox' },
  leadScoring: { vi: 'Quy tắc Chấm điểm & Chia Lead', en: 'Lead Scoring & Routing' },
  approvals: { vi: 'Hàng đợi Phê duyệt Đa cấp', en: 'Approval Workflows' },
  commissionConfig: { vi: 'Dự báo & Bậc thang Hoa hồng', en: 'Forecast & Commission Rules' },
  batches: { vi: 'Lô hàng & Hạn sử dụng FEFO', en: 'FEFO Inventory Batches' },
  stocktakes: { vi: 'Biên bản Kiểm kê Mã vạch', en: 'Barcode Stocktake Audits' },
  salesDocs: { vi: 'Kho Tài liệu & Catalogue Theo dõi', en: 'Trackable Sales Docs' },
  projects: { vi: 'Dự án Kanban & Gantt (Wework)', en: 'Projects & Gantt Tasks' },
  sopWorkflows: { vi: 'Quy trình Vận hành SOP (Workflow)', en: 'SOP Workflows' },
  internalRequests: { vi: 'Đề xuất Nội bộ & E-Forms (Request)', en: 'Internal Requests' },
  okrs: { vi: 'Cây Mục tiêu OKR & KPI (Goal)', en: 'OKR & KPI Tree' },
  optInForms: { vi: 'Opt-in Form Thu Lead Nhúng Web', en: 'Web Opt-in Lead Forms' },
  dripJourneys: { vi: 'Chuỗi Chăm sóc Tự động Drip', en: 'Multi-Day Drip Journeys' },
  insidePosts: { vi: 'Bảng tin Nội bộ & Bình chọn (Inside)', en: 'Internal Newsfeed & Polls' },
  companyAssets: { vi: 'Sổ Tài sản & Thiết bị Demo (Asset)', en: 'Company Assets & Demos' },
  vatInvoices: { vi: 'Hóa đơn điện tử VAT', en: 'VAT E-Invoices' },
  warehouses: { vi: 'Hệ thống Đa kho Chi nhánh', en: 'Multi-Warehouse Branches' },
  stockTransfers: { vi: 'Lệnh Điều chuyển Nội bộ', en: 'Stock Transfers' },
  fieldVisits: { vi: 'Nhật ký Đi tuyến GPS (DMS)', en: 'Field Sales GPS Visits' },
  dealRooms: { vi: 'Phòng làm việc Deal B2B', en: 'B2B Mutual Deal Rooms' },
  payrollConfig: { vi: 'Khung lương & Ngân hàng Nhân sự', en: 'Payroll Salary Rules' },
  payrollRuns: { vi: 'Kỳ Bảng lương & Phiếu lương', en: 'Monthly Payroll Runs' },
  playbooks: { vi: 'Thư viện xử lý từ chối', en: 'Objection Playbooks' },
  callLogs: { vi: 'Nhật ký cuộc gọi AI', en: 'AI Call Logs' },
  shipments: { vi: 'Mã vận đơn giao hàng', en: 'Shipment Records' },
  deliveryAddresses: { vi: 'Địa chỉ giao hàng', en: 'Delivery Addresses' },
  publicCatalog: { vi: 'Cấu hình Gian hàng QR', en: 'Public Store Catalog' },
  targets: { vi: 'KPI & Giá vốn tháng', en: 'Monthly KPI Targets' },
  commercialSubscription: { vi: 'Gói thuê bao & hóa đơn VAT', en: 'Commercial Subscription' },
  trialRequests: { vi: 'Yêu cầu dùng thử & Tư vấn', en: 'Trial Leads' },
  onboardingState: { vi: 'Tiến độ khởi tạo 5 bước', en: 'Onboarding Progress' },
  printTemplates: { vi: 'Mẫu in Thương hiệu', en: 'Brand Print Templates' },
  alertRules: { vi: 'Quy tắc Cảnh báo Chủ DN', en: 'Smart Owner Alerts' },
  tenants: { vi: 'Không gian Đa doanh nghiệp', en: 'Multi-Tenant Workspaces' },
  customerInteractionLogs: { vi: 'Nhật ký chăm sóc khách 360°', en: 'Customer 360 Logs' },
  erpSuiteState: { vi: 'Dữ liệu Trung tâm ERP Doanh nghiệp', en: 'Enterprise ERP Suite Data' },
  erpModulesConfig: { vi: 'Cấu hình Bật/Tắt Phân hệ ERP', en: 'ERP Modules Config' },
  posChainPro: { vi: 'Chuỗi POS & Quầy Bán lẻ', en: 'POS Chain Pro' },
  wms3pl: { vi: 'Kho vận WMS 3PL & Lô HSD', en: 'WMS 3PL Operations' },
  nexoTier1: { vi: 'NEXO Tier-1 ERP Pro (6 phân hệ)', en: 'NEXO Tier-1 ERP Pro' },
  nexoFrontier: { vi: 'NEXO Frontier 2026+ (7 hệ thống)', en: 'NEXO Frontier 2026+' },
  nexoApex: { vi: 'NEXO Apex 2027+ (5 hệ thống)', en: 'NEXO Apex 2027+' },
  nexoHorizon: { vi: 'NEXO Horizon 2028+ (4 hệ thống)', en: 'NEXO Horizon 2028+' },
};

const LAST_DRIVE_BACKUP_KEY = 'nexo_last_google_drive_backup_at';

export const WorkspaceBackupPanel: React.FC<WorkspaceBackupPanelProps> = ({
  lang,
  effectiveRole,
  isSuperAdmin = false,
  userEmail = '',
}) => {
  const adminPolicy = useAdminPolicy();
  const canBackupRestore =
    isSuperAdmin || (effectiveRole === 'manager' && adminPolicy.managerCanBackupRestore);
  const [downloading, setDownloading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [parsedSnapshot, setParsedSnapshot] = useState<BackupSnapshot | null>(null);
  const [fileName, setFileName] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedEnvLink, setCopiedEnvLink] = useState<'prod' | 'demo' | null>(null);
  const [confirmProdZeroOpen, setConfirmProdZeroOpen] = useState(false);
  const [zeroingProd, setZeroingProd] = useState(false);
  const activeDemoMode = isDemoMode();
  const prodUrl = getProductionShareUrl();
  const demoUrl = getDemoShareUrl();

  const handleConfirmProductionZero = async () => {
    setZeroingProd(true);
    setErrorMsg('');
    setStatusMessage('');
    try {
      const res = await memberAuthFetch('/api/admin/production-zero', {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Không thể đưa dữ liệu Production về 0.');
      }
      const fbUser = auth.currentUser;
      if (fbUser && fbUser.emailVerified) {
        await clearOwnerFirestoreCrmData(fbUser.uid).catch(() => 0);
        await clearProductionErpCloudShards().catch(() => 0);
        try {
          window.localStorage.setItem(
            `nexo_prod_zero_firestore_v2_${fbUser.uid}`,
            new Date().toISOString()
          );
        } catch {
          // ignore
        }
      }
      setStatusMessage(
        lang === 'vi'
          ? 'Đã đưa toàn bộ dữ liệu Production (máy chủ + ERP + CRM đám mây) về 0 thành công! Đang tải lại giao diện...'
          : 'All Production data has been reset to zero! Reloading...'
      );
      setConfirmProdZeroOpen(false);
      window.setTimeout(() => {
        window.location.reload();
      }, 650);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể đưa dữ liệu Production về 0.');
    } finally {
      setZeroingProd(false);
    }
  };

  const handleCopyEnvLink = async (which: 'prod' | 'demo') => {
    try {
      await navigator.clipboard.writeText(which === 'demo' ? demoUrl : prodUrl);
      setCopiedEnvLink(which);
      window.setTimeout(() => setCopiedEnvLink(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  // Google Drive & Gmail Cloud Vault state
  const [googleConnected, setGoogleConnected] = useState<boolean>(() =>
    Boolean(getWorkspaceAccessToken())
  );
  const [connectingGoogle, setConnectingGoogle] = useState(false);
  const [driveFiles, setDriveFiles] = useState<DriveBackupFileItem[]>([]);
  const [loadingDriveList, setLoadingDriveList] = useState(false);
  const [driveBusy, setDriveBusy] = useState(false);
  const [sendGmailReceipt, setSendGmailReceipt] = useState(true);
  const [receiptEmail, setReceiptEmail] = useState<string>(
    () => userEmail || auth.currentUser?.email || ''
  );
  const [backupTag, setBackupTag] = useState('');
  const [confirmDriveUploadOpen, setConfirmDriveUploadOpen] = useState(false);
  const [deleteTargetFile, setDeleteTargetFile] = useState<DriveBackupFileItem | null>(null);
  const [lastDriveBackupAt, setLastDriveBackupAt] = useState<string>(() => {
    try {
      return window.localStorage.getItem(LAST_DRIVE_BACKUP_KEY) || '';
    } catch {
      return '';
    }
  });

  // Cloud KV Multi-Tenant Persistence status (Vercel Serverless durability)
  const [cloudStatus, setCloudStatus] = useState<{
    storageMode: 'vercel_cloud_kv' | 'local_json';
    cloudKvConfigured: boolean;
    isServerlessEnv: boolean;
    tenants: Array<{ tenantCode: string; companyName: string; status: string }>;
  } | null>(null);
  const [selectedTenantCode, setSelectedTenantCode] = useState('NEXO-MAIN');
  const [cloudBusy, setCloudBusy] = useState<'push' | 'pull' | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const unsub = subscribeWorkspaceToken((tok) => {
      setGoogleConnected(Boolean(tok));
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!receiptEmail && (userEmail || auth.currentUser?.email)) {
      setReceiptEmail(userEmail || auth.currentUser?.email || '');
    }
  }, [userEmail, receiptEmail]);

  const loadCloudStatus = useCallback(async () => {
    if (!canBackupRestore) return;
    try {
      const res = await memberAuthFetch('/api/enterprise/cloud-persistence/status');
      if (res.ok) {
        const json = await res.json();
        setCloudStatus(json);
      }
    } catch {
      // ignore
    }
  }, [canBackupRestore]);

  useEffect(() => {
    loadCloudStatus();
  }, [loadCloudStatus]);

  const refreshDriveBackups = useCallback(async () => {
    if (!getWorkspaceAccessToken()) return;
    setLoadingDriveList(true);
    try {
      const items = await listGoogleDriveBackups();
      setDriveFiles(items);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể tải danh sách bản sao lưu Google Drive.'
      );
    } finally {
      setLoadingDriveList(false);
    }
  }, []);

  useEffect(() => {
    if (googleConnected && canBackupRestore) {
      void refreshDriveBackups();
    }
  }, [googleConnected, canBackupRestore, refreshDriveBackups]);

  const handleConnectGoogleCloud = async () => {
    setErrorMsg('');
    setStatusMessage('');
    setConnectingGoogle(true);
    try {
      await connectGoogleWorkspace();
      if (!receiptEmail && auth.currentUser?.email) {
        setReceiptEmail(auth.currentUser.email);
      }
      setStatusMessage(
        lang === 'vi'
          ? 'Đã kết nối Google Drive & Gmail thành công! Bạn có thể lưu và khôi phục bản chụp dữ liệu NEXO trực tiếp trên đám mây Google.'
          : 'Connected to Google Drive & Gmail! You can now back up and restore NEXO snapshots on Google Cloud.'
      );
      await refreshDriveBackups();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Không thể kết nối Google Drive & Gmail. Vui lòng thử lại.'
      );
    } finally {
      setConnectingGoogle(false);
    }
  };

  const handleConfirmDriveUpload = async () => {
    setDriveBusy(true);
    setErrorMsg('');
    setStatusMessage('');
    try {
      const res = await memberAuthFetch('/api/admin/backup');
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Không thể tổng hợp dữ liệu sao lưu từ máy chủ.');
      }
      const snapshot = (await res.json()) as BackupSnapshot;
      const uploaded = await uploadBackupToGoogleDrive(
        snapshot as unknown as Record<string, unknown>,
        backupTag
      );

      const nowIso = uploaded.modifiedTime || new Date().toISOString();
      setLastDriveBackupAt(nowIso);
      try {
        window.localStorage.setItem(LAST_DRIVE_BACKUP_KEY, nowIso);
      } catch {
        // ignore
      }

      let gmailNote = '';
      const targetEmail = receiptEmail.trim();
      if (sendGmailReceipt && targetEmail && targetEmail.includes('@')) {
        try {
          await sendBackupReceiptViaGmail({
            to: targetEmail,
            fileName: uploaded.name,
            webViewLink: uploaded.webViewLink,
            storeCount: Object.keys(snapshot.stores || {}).length,
            sizeKb: Math.max(1, Math.round(uploaded.sizeBytes / 1024)),
            exportedAt: snapshot.exportedAt || nowIso,
          });
          gmailNote =
            lang === 'vi'
              ? ` Đồng thời đã gửi email xác nhận kèm link sao lưu về Gmail (${targetEmail}).`
              : ` Also sent backup receipt via Gmail (${targetEmail}).`;
        } catch (mailErr) {
          gmailNote =
            lang === 'vi'
              ? ` (Lưu Google Drive thành công, nhưng gửi email biên nhận gặp lỗi: ${mailErr instanceof Error ? mailErr.message : 'không rõ'}).`
              : ` (Saved to Google Drive, but Gmail receipt failed).`;
        }
      }

      setBackupTag('');
      setStatusMessage(
        (lang === 'vi'
          ? `Đã tạo bản sao lưu "${uploaded.name}" thành công vào thư mục "NEXO Cloud Backup" trên Google Drive.`
          : `Saved backup "${uploaded.name}" to "NEXO Cloud Backup" on Google Drive.`) + gmailNote
      );
      await refreshDriveBackups();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể đẩy bản sao lưu lên Google Drive.'
      );
    } finally {
      setDriveBusy(false);
      setConfirmDriveUploadOpen(false);
    }
  };

  const handleLoadFromGoogleDrive = async (item: DriveBackupFileItem) => {
    setDriveBusy(true);
    setErrorMsg('');
    setStatusMessage('');
    try {
      const json = (await downloadGoogleDriveBackup(item.id)) as unknown as BackupSnapshot;
      if (json.schemaVersion !== 1 || !json.stores || typeof json.stores !== 'object') {
        throw new Error(
          lang === 'vi'
            ? 'Tệp trên Google Drive không đúng định dạng sao lưu NEXO.'
            : 'Invalid NEXO backup snapshot format on Google Drive.'
        );
      }
      setParsedSnapshot(json);
      setFileName(`Google Drive · ${item.name}`);
      setConfirmOpen(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể tải bản sao lưu từ Google Drive.'
      );
    } finally {
      setDriveBusy(false);
    }
  };

  const handleConfirmDeleteDriveFile = async () => {
    if (!deleteTargetFile) return;
    setDriveBusy(true);
    setErrorMsg('');
    setStatusMessage('');
    try {
      await deleteGoogleDriveBackup(deleteTargetFile.id);
      setStatusMessage(
        lang === 'vi'
          ? `Đã xóa bản sao lưu cũ "${deleteTargetFile.name}" trên Google Drive.`
          : `Deleted backup "${deleteTargetFile.name}" from Google Drive.`
      );
      setDriveFiles((prev) => prev.filter((f) => f.id !== deleteTargetFile.id));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể xóa tệp sao lưu trên Google Drive.'
      );
    } finally {
      setDriveBusy(false);
      setDeleteTargetFile(null);
    }
  };

  const handleCloudAction = async (action: 'push' | 'pull') => {
    setCloudBusy(action);
    setErrorMsg('');
    setStatusMessage('');
    try {
      const res = await memberAuthFetch(`/api/enterprise/cloud-persistence/${action}`, {
        method: 'POST',
        body: JSON.stringify({ tenantCode: selectedTenantCode }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || 'Thao tác đồng bộ Cloud KV thất bại.');
        return;
      }
      setStatusMessage(
        data.message ||
          (action === 'push'
            ? `Đã đồng bộ dữ liệu ${selectedTenantCode} lên Cloud KV.`
            : `Đã khôi phục dữ liệu ${selectedTenantCode} từ Cloud KV.`)
      );
      await loadCloudStatus();
    } catch {
      setErrorMsg('Lỗi kết nối tới dịch vụ đồng bộ Cloud KV.');
    } finally {
      setCloudBusy(null);
    }
  };

  const handleDownloadBackup = async () => {
    setErrorMsg('');
    setStatusMessage('');
    setDownloading(true);
    try {
      const res = await memberAuthFetch('/api/admin/backup');
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Backup download failed');
      }
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `NEXO-Backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setStatusMessage(
        lang === 'vi'
          ? 'Đã tải xuống tệp sao lưu toàn bộ không gian làm việc (.json) thành công.'
          : 'Full workspace JSON snapshot downloaded successfully.'
      );
    } catch {
      setErrorMsg(
        lang === 'vi'
          ? 'Không thể tải tệp sao lưu. Vui lòng thử lại.'
          : 'Failed to export backup snapshot.'
      );
    } finally {
      setDownloading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg('');
    setStatusMessage('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const json = JSON.parse(text) as BackupSnapshot;
      if (json.schemaVersion !== 1 || !json.stores || typeof json.stores !== 'object') {
        throw new Error(
          lang === 'vi'
            ? 'Tệp không đúng định dạng sao lưu NEXO (schemaVersion = 1).'
            : 'Invalid NEXO backup file (expected schemaVersion = 1).'
        );
      }
      setParsedSnapshot(json);
      setFileName(file.name);
    } catch (err) {
      setParsedSnapshot(null);
      setFileName('');
      setErrorMsg(err instanceof Error ? err.message : 'Invalid JSON file.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const previewSummary = parsedSnapshot
    ? Object.entries(parsedSnapshot.stores).map(([key, val]) => {
        const label = STORE_LABELS[key]?.[lang] || key;
        const count = Array.isArray(val)
          ? val.length
          : val && typeof val === 'object'
            ? Object.keys(val as Record<string, unknown>).length
            : 0;
        return `${label}: ${count}`;
      })
    : [];

  const handleConfirmRestore = async () => {
    if (!parsedSnapshot) return;
    setRestoring(true);
    setErrorMsg('');
    try {
      const res = await memberAuthFetch('/api/admin/restore', {
        method: 'POST',
        body: JSON.stringify(parsedSnapshot),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Restore failed');
      setStatusMessage(
        lang === 'vi'
          ? `Khôi phục thành công ${(data.restoredKeys || []).length} nhóm dữ liệu (máy chủ đã tự động giữ 1 bản sao dự phòng trước khi ghi đè).`
          : `Successfully restored ${(data.restoredKeys || []).length} data stores!`
      );
      setParsedSnapshot(null);
      setFileName('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Restore failed.');
    } finally {
      setRestoring(false);
      setConfirmOpen(false);
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
      <div className="flex items-start gap-3">
        <DatabaseBackup className="w-5 h-5 text-blue-600 dark:text-blue-400 mt-0.5 shrink-0" />
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            {lang === 'vi'
              ? 'Sao lưu Đám mây Google Drive / Gmail & Khôi phục Toàn bộ Dữ liệu'
              : 'Google Drive / Gmail Cloud Vault & Full Workspace Backup'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
            {lang === 'vi'
              ? 'Bảo vệ vĩnh viễn hơn 85 phân hệ dữ liệu phát sinh (CRM, POS, Kho WMS 3PL, Sổ quỹ, Công nợ, ERP, Tier-1, Frontier, Apex, Horizon...) trực tiếp lên Google Drive & gửi biên nhận qua Gmail để không bao giờ thất thoát khi cập nhật hệ thống.'
              : 'Safeguard all 85+ operational stores directly on your Google Drive & Gmail so generated data is never lost across deployments.'}
          </p>
        </div>
      </div>

      {/* PRODUCTION (0 DATA) VS DEMO SANDBOX (/demo) ENVIRONMENT LINKS */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {lang === 'vi'
                  ? 'Phân tách Môi trường Production & Bản Demo (/demo)'
                  : 'Production vs Demo Sandbox (/demo)'}
              </h3>
              <span
                className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                  activeDemoMode
                    ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-300'
                    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                }`}
              >
                {activeDemoMode
                  ? lang === 'vi'
                    ? 'Đang ở Bản Demo'
                    : 'Active: Demo'
                  : lang === 'vi'
                    ? 'Đang ở Bản Production'
                    : 'Active: Production'}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              {lang === 'vi'
                ? 'Bản Production khởi tạo sạch ở mức 0 cho vận hành thực tế. Bản Demo chạy dữ liệu mẫu tách biệt hoàn toàn để trình chiếu & đào tạo.'
                : 'Production starts cleanly at 0 for live operations. Demo runs completely isolated sample data for presentations and training.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-white dark:bg-slate-950/60 p-3 flex flex-col justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                {lang === 'vi' ? 'Link Bản Production (Dữ liệu thật)' : 'Production Link (Live Data)'}
              </div>
              <div className="text-[11px] font-mono text-slate-600 dark:text-slate-300 mt-1 break-all">
                {prodUrl}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleCopyEnvLink('prod')}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {copiedEnvLink === 'prod' ? (lang === 'vi' ? 'Đã copy' : 'Copied') : 'Copy link'}
              </button>
              {activeDemoMode ? (
                <button
                  type="button"
                  onClick={exitDemoMode}
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                >
                  {lang === 'vi' ? 'Chuyển sang Production' : 'Open Production'}
                </button>
              ) : (
                canBackupRestore && (
                  <button
                    type="button"
                    disabled={zeroingProd}
                    onClick={() => setConfirmProdZeroOpen(true)}
                    className="px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/70 text-xs font-semibold cursor-pointer inline-flex items-center gap-1 disabled:opacity-60"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{lang === 'vi' ? 'Đưa Production về 0' : 'Zero Production'}</span>
                  </button>
                )
              )}
            </div>
          </div>

          <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-white dark:bg-slate-950/60 p-3 flex flex-col justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-amber-700 dark:text-amber-400">
                {lang === 'vi' ? 'Link Bản Demo (Đầy đủ dữ liệu mẫu)' : 'Demo Link (Full Sample Data)'}
              </div>
              <div className="text-[11px] font-mono text-slate-600 dark:text-slate-300 mt-1 break-all">
                {demoUrl}
              </div>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleCopyEnvLink('demo')}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {copiedEnvLink === 'demo' ? (lang === 'vi' ? 'Đã copy' : 'Copied') : 'Copy link Demo'}
              </button>
              {!activeDemoMode && (
                <button
                  type="button"
                  onClick={enterDemoMode}
                  className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                >
                  <span>{lang === 'vi' ? 'Mở Bản Demo' : 'Open Demo'}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* GOOGLE DRIVE & GMAIL CLOUD VAULT */}
      {canBackupRestore && (
        <div className="rounded-xl border border-indigo-200 dark:border-indigo-900/70 bg-gradient-to-br from-indigo-50/70 via-white to-sky-50/50 dark:from-indigo-950/35 dark:via-slate-900 dark:to-sky-950/25 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Cloud className="w-5 h-5 text-indigo-600 dark:text-indigo-400 mt-0.5 shrink-0" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {lang === 'vi'
                      ? 'Kho Sao lưu Cloud gắn Tài khoản Google (Drive + Gmail)'
                      : 'Google Account Cloud Backup Vault (Drive + Gmail)'}
                  </h3>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                      googleConnected
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                        : 'bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {googleConnected
                      ? lang === 'vi'
                        ? 'Đã kết nối Google Cloud'
                        : 'Google Connected'
                      : lang === 'vi'
                        ? 'Chưa kết nối phiên này'
                        : 'Not Connected'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  {lang === 'vi'
                    ? 'Lưu bản chụp JSON toàn phần vào thư mục riêng "NEXO Cloud Backup" trên Google Drive của bạn, kèm tùy chọn gửi email lưu vết về Gmail. Khôi phục 1 chạm mọi lúc, mọi thiết bị.'
                    : 'Stores full JSON snapshots inside your dedicated "NEXO Cloud Backup" Google Drive folder with optional Gmail receipt and 1-click restore.'}
                </p>
                {lastDriveBackupAt && (
                  <div className="mt-1.5 text-[11px] font-mono-num text-emerald-700 dark:text-emerald-400">
                    {lang === 'vi' ? 'Bản sao lưu Google Drive gần nhất:' : 'Last Google Drive backup:'}{' '}
                    {new Date(lastDriveBackupAt).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US')}
                  </div>
                )}
              </div>
            </div>

            {!googleConnected ? (
              <button
                type="button"
                disabled={connectingGoogle}
                onClick={handleConnectGoogleCloud}
                className="inline-flex items-center justify-center gap-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-white shadow-xs hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 shrink-0 cursor-pointer"
              >
                {connectingGoogle ? (
                  <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                ) : (
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                  </svg>
                )}
                <span>
                  {lang === 'vi' ? 'Sign in with Google (Drive & Gmail)' : 'Sign in with Google'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                disabled={loadingDriveList}
                onClick={() => void refreshDriveBackups()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingDriveList ? 'animate-spin' : ''}`} />
                <span>{lang === 'vi' ? 'Làm mới Drive' : 'Refresh Drive'}</span>
              </button>
            )}
          </div>

          {googleConnected && (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
                <input
                  type="text"
                  value={backupTag}
                  onChange={(e) => setBackupTag(e.target.value)}
                  placeholder={
                    lang === 'vi'
                      ? 'Nhãn ghi chú tùy chọn (VD: chot-ca-thang-12)...'
                      : 'Optional tag (e.g. month-end)...'
                  }
                  className="md:col-span-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <div className="md:col-span-5 flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5">
                  <input
                    id="nexo-gmail-receipt-toggle"
                    type="checkbox"
                    checked={sendGmailReceipt}
                    onChange={(e) => setSendGmailReceipt(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                  />
                  <Mail className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <input
                    type="email"
                    value={receiptEmail}
                    onChange={(e) => setReceiptEmail(e.target.value)}
                    disabled={!sendGmailReceipt}
                    placeholder="Gmail nhận biên nhận sao lưu..."
                    className="flex-1 min-w-0 bg-transparent text-xs text-slate-800 dark:text-slate-200 focus:outline-none disabled:opacity-50"
                  />
                </div>
                <button
                  type="button"
                  disabled={driveBusy}
                  onClick={() => setConfirmDriveUploadOpen(true)}
                  className="md:col-span-3 inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
                >
                  {driveBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CloudUpload className="w-3.5 h-3.5" />
                  )}
                  <span>{lang === 'vi' ? 'Sao lưu lên Drive ngay' : 'Back Up to Drive'}</span>
                </button>
              </div>

              {/* Saved Google Drive Snapshots List */}
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/80 divide-y divide-slate-100 dark:divide-slate-800">
                <div className="px-3.5 py-2 flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <HardDrive className="w-3.5 h-3.5 text-indigo-500" />
                    {lang === 'vi'
                      ? `Bản sao lưu đang lưu trong Google Drive / NEXO Cloud Backup (${driveFiles.length})`
                      : `Snapshots in Google Drive / NEXO Cloud Backup (${driveFiles.length})`}
                  </span>
                </div>
                {loadingDriveList ? (
                  <div className="p-4 text-center text-xs text-slate-500">
                    <Loader2 className="w-4 h-4 animate-spin inline mr-1.5" />
                    {lang === 'vi' ? 'Đang tải danh sách từ Google Drive...' : 'Loading Drive backups...'}
                  </div>
                ) : driveFiles.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-500">
                    {lang === 'vi'
                      ? 'Chưa có bản sao lưu nào trên Google Drive. Bấm "Sao lưu lên Drive ngay" để tạo bản đầu tiên!'
                      : 'No Google Drive backups yet. Click "Back Up to Drive" to create your first cloud snapshot.'}
                  </div>
                ) : (
                  <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {driveFiles.map((f) => (
                      <div
                        key={f.id}
                        className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-mono-num font-semibold text-slate-900 dark:text-white truncate">
                            {f.name}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num">
                            {f.modifiedTime
                              ? new Date(f.modifiedTime).toLocaleString(
                                  lang === 'vi' ? 'vi-VN' : 'en-US'
                                )
                              : '—'}{' '}
                            · {Math.max(1, Math.round(f.sizeBytes / 1024))} KB
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {f.webViewLink && (
                            <a
                              href={f.webViewLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>Drive</span>
                            </a>
                          )}
                          <button
                            type="button"
                            disabled={driveBusy}
                            onClick={() => void handleLoadFromGoogleDrive(f)}
                            className="inline-flex items-center gap-1 rounded-md bg-amber-600 hover:bg-amber-700 px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-60 cursor-pointer"
                          >
                            <CloudDownload className="w-3 h-3" />
                            <span>{lang === 'vi' ? 'Khôi phục' : 'Restore'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={driveBusy}
                            onClick={() => setDeleteTargetFile(f)}
                            className="inline-flex items-center justify-center rounded-md border border-rose-200 dark:border-rose-900 p-1.5 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50 cursor-pointer"
                            title={lang === 'vi' ? 'Xóa bản sao lưu này' : 'Delete backup'}
                            aria-label="Delete Drive backup"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Local JSON File Backup / Restore */}
      <div className="flex flex-wrap items-center gap-3 pt-1">
        {canBackupRestore ? (
          <>
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownloadBackup}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
            >
              {downloading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>
                {lang === 'vi' ? 'Tải tệp sao lưu về máy (.json)' : 'Download Backup File (.json)'}
              </span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>
                {lang === 'vi' ? 'Chọn tệp từ máy để Khôi phục' : 'Load Backup File to Restore'}
              </span>
            </button>
          </>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <ShieldAlert className="w-3.5 h-3.5" />
            {lang === 'vi'
              ? 'Chỉ Quản lý mới có quyền tải sao lưu và khôi phục toàn bộ dữ liệu.'
              : 'Only Managers can download backups or perform workspace restore.'}
          </span>
        )}
      </div>

      {/* Vercel Cloud KV Multi-Tenant Durable Sync */}
      {canBackupRestore && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <Server className="w-4 h-4 text-blue-600 dark:text-blue-400 mt-0.5 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Đồng bộ bền vững lên Cloud KV theo từng mã doanh nghiệp (Multi-Tenant Vercel)
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {cloudStatus?.cloudKvConfigured
                    ? 'Đã kết nối Cloud KV: dữ liệu máy chủ được bảo toàn qua mọi đợt triển khai mới trên Vercel.'
                    : 'Đang lưu tệp cục bộ kết hợp Firebase Firestore & Google Drive Cloud Backup ở trên. Có thể gắn thêm KOVA_CLOUD_KV_URL nếu dùng Vercel KV.'}
                </p>
              </div>
            </div>
            <span
              className={`self-start sm:self-center rounded-md px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
                cloudStatus?.cloudKvConfigured
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                  : 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
              }`}
            >
              {cloudStatus?.cloudKvConfigured ? 'Cloud KV đã kết nối' : 'Chế độ lưu nội bộ'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedTenantCode}
              onChange={(e) => setSelectedTenantCode(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-mono-num text-slate-800 dark:text-slate-200"
              aria-label="Chọn mã doanh nghiệp đồng bộ"
            >
              {(cloudStatus?.tenants?.length
                ? cloudStatus.tenants
                : [{ tenantCode: 'NEXO-MAIN', companyName: 'Không gian Chính', status: 'active' }]
              ).map((tn) => (
                <option key={tn.tenantCode} value={tn.tenantCode}>
                  {tn.tenantCode} — {tn.companyName}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={cloudBusy !== null}
              onClick={() => handleCloudAction('push')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {cloudBusy === 'push' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CloudUpload className="w-3.5 h-3.5" />
              )}
              <span>Đẩy lên Cloud KV</span>
            </button>

            <button
              type="button"
              disabled={cloudBusy !== null}
              onClick={() => handleCloudAction('pull')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              {cloudBusy === 'pull' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CloudDownload className="w-3.5 h-3.5" />
              )}
              <span>Kéo từ Cloud KV</span>
            </button>
          </div>
        </div>
      )}

      {parsedSnapshot && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                {lang === 'vi' ? 'Bản sao lưu sẵn sàng khôi phục:' : 'Snapshot ready to restore:'}{' '}
                <span className="font-mono-num text-blue-700 dark:text-blue-400">{fileName}</span>
              </div>
              {parsedSnapshot.exportedAt && (
                <div className="text-[11px] text-slate-500 font-mono-num">
                  {lang === 'vi' ? 'Thời điểm xuất:' : 'Exported at:'}{' '}
                  {new Date(parsedSnapshot.exportedAt).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US')}
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setParsedSnapshot(null);
                  setFileName('');
                }}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
              >
                {lang === 'vi' ? 'Hủy chọn' : 'Clear'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmOpen(true)}
                className="rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-amber-700 cursor-pointer"
              >
                {lang === 'vi' ? 'Xác nhận Khôi phục' : 'Restore Now'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[11px] text-slate-700 dark:text-slate-300 font-mono-num">
            {previewSummary.map((line, i) => (
              <div key={i} className="truncate">
                • {line}
              </div>
            ))}
          </div>
        </div>
      )}

      {statusMessage && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMsg && <p className="text-xs text-rose-600 dark:text-rose-400">{errorMsg}</p>}

      {/* Confirmation Modal 1: Restore Workspace */}
      <ConfirmActionModal
        open={confirmOpen}
        lang={lang}
        title={lang === 'vi' ? 'Ghi đè dữ liệu từ bản sao lưu?' : 'Overwrite Workspace from Backup?'}
        description={
          lang === 'vi'
            ? 'Thao tác này sẽ thay thế các bảng dữ liệu vận hành hiện tại bằng nội dung trong bản sao lưu bạn đã chọn. Máy chủ sẽ tự động giữ 1 bản dự phòng trước khi ghi đè.'
            : 'This will replace existing operational stores with the selected snapshot. A safety snapshot will be kept automatically.'
        }
        details={previewSummary}
        confirmLabel={lang === 'vi' ? 'Đồng ý Khôi phục' : 'Confirm Restore'}
        busy={restoring}
        onConfirm={handleConfirmRestore}
        onCancel={() => setConfirmOpen(false)}
      />

      {/* Confirmation Modal 2: Upload Backup to Google Drive & Send Gmail Receipt */}
      <ConfirmActionModal
        open={confirmDriveUploadOpen}
        lang={lang}
        title={
          lang === 'vi'
            ? 'Xác nhận sao lưu toàn bộ NEXO lên Google Drive?'
            : 'Confirm Backup to Google Drive?'
        }
        description={
          lang === 'vi'
            ? sendGmailReceipt && receiptEmail.trim()
              ? `Hệ thống sẽ tạo tệp sao lưu toàn phần vào thư mục "NEXO Cloud Backup" trên Google Drive của bạn và gửi email biên nhận qua Gmail đến ${receiptEmail.trim()}.`
              : 'Hệ thống sẽ tạo tệp sao lưu toàn phần vào thư mục "NEXO Cloud Backup" trên Google Drive của bạn.'
            : 'This will upload a complete NEXO JSON backup to your Google Drive "NEXO Cloud Backup" folder.'
        }
        details={[
          lang === 'vi'
            ? 'Phạm vi: Toàn bộ 85+ nhóm dữ liệu (CRM, POS, Kho WMS 3PL, ERP, Tier-1, Frontier, Apex, Horizon)'
            : 'Scope: All 85+ operational data stores (CRM, POS, WMS, ERP, Tier-1, Frontier, Apex, Horizon)',
          backupTag
            ? `${lang === 'vi' ? 'Nhãn tệp' : 'Tag'}: ${backupTag}`
            : lang === 'vi'
              ? 'Tên tệp: NEXO-Cloud-Backup-YYYY-MM-DD.json'
              : 'File name: NEXO-Cloud-Backup-YYYY-MM-DD.json',
        ]}
        confirmLabel={lang === 'vi' ? 'Tạo bản sao lưu Cloud ngay' : 'Upload to Google Drive'}
        busy={driveBusy}
        onConfirm={handleConfirmDriveUpload}
        onCancel={() => setConfirmDriveUploadOpen(false)}
      />

      {/* Confirmation Modal 3: Delete Old Backup from Google Drive */}
      <ConfirmActionModal
        open={Boolean(deleteTargetFile)}
        lang={lang}
        title={
          lang === 'vi' ? 'Xóa bản sao lưu trên Google Drive?' : 'Delete Google Drive Backup?'
        }
        description={
          lang === 'vi'
            ? `Bạn chắc chắn muốn xóa vĩnh viễn tệp "${deleteTargetFile?.name || ''}" khỏi thư mục NEXO Cloud Backup trên Google Drive? Thao tác này không thể hoàn tác.`
            : `Are you sure you want to permanently delete "${deleteTargetFile?.name || ''}" from Google Drive? This action cannot be undone.`
        }
        confirmLabel={lang === 'vi' ? 'Xác nhận Xóa' : 'Delete Permanently'}
        busy={driveBusy}
        onConfirm={handleConfirmDeleteDriveFile}
        onCancel={() => setDeleteTargetFile(null)}
      />

      {/* Confirmation Modal 4: Reset Production Workspace to 0 */}
      <ConfirmActionModal
        open={confirmProdZeroOpen}
        lang={lang}
        title={
          lang === 'vi'
            ? 'Đưa toàn bộ dữ liệu Production về 0?'
            : 'Reset All Production Data to Zero?'
        }
        description={
          lang === 'vi'
            ? 'Thao tác này sẽ xóa sạch toàn bộ dữ liệu nghiệp vụ trên bản Production (CRM, Đơn hàng, Kho, Sổ quỹ, ERP và bản đồng bộ đám mây) về 0 để bắt đầu vận hành mới. Tài khoản đăng nhập, phân quyền và bản Demo (/demo) được giữ nguyên.'
            : 'This wipes all operational Production data back to 0 while preserving accounts, permissions, and the Demo sandbox (/demo).'
        }
        confirmLabel={lang === 'vi' ? 'Xác nhận đưa về 0' : 'Confirm Reset to 0'}
        busy={zeroingProd}
        onConfirm={handleConfirmProductionZero}
        onCancel={() => setConfirmProdZeroOpen(false)}
      />
    </section>
  );
};
