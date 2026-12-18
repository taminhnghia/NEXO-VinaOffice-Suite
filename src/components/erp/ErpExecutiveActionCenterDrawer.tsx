import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Compass,
  Download,
  ExternalLink,
  FileSignature,
  Keyboard,
  Loader2,
  Package,
  Search,
  ShieldAlert,
  TrendingUp,
  Users,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import type { ErpSubModuleId, ErpSuiteState } from '../../types/erpTypes';
import type { ErpDetailTarget } from './ErpRecordDetailDrawer';
import { matchViQuery } from '../../utils/erpSearchEngine';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';

interface ErpExecutiveActionCenterDrawerProps {
  open: boolean;
  onClose: () => void;
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  onOpenDetail: (target: ErpDetailTarget) => void;
  onNavigateModule: (sub: ErpSubModuleId) => void;
  isManager: boolean;
}

type DrawerTab = 'queue' | 'workflows';
type ActionCategory = 'all' | 'urgent' | 'finance_approval' | 'inventory' | 'ops';

interface ActionQueueItem {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  category: Exclude<ActionCategory, 'all' | 'urgent'>;
  severity: 'critical' | 'warning' | 'info';
  severityLabel: string;
  amountVnd?: number;
  dueLabel?: string;
  moduleId: ErpSubModuleId;
  moduleLabel: string;
  detail?: ErpDetailTarget;
  inlineAction?: {
    kind: 'approve_approval' | 'confirm_remittance';
    recordId: string;
    label: string;
  };
}

interface GuidedWorkflow {
  id: string;
  title: string;
  summary: string;
  steps: Array<{ label: string; moduleId: ErpSubModuleId }>;
}

const GUIDED_WORKFLOWS: GuidedWorkflow[] = [
  {
    id: 'o2c',
    title: '01. Bán hàng → Xuất kho → Thu tiền & Sổ cái',
    summary: 'Lên đơn bán SO, tự động đẩy phiếu xuất kho FEFO, ghi nhận công nợ TK 131 và hạch toán thu quỹ.',
    steps: [
      { label: 'Lập Đơn bán SO', moduleId: 'sales_fmcg' },
      { label: 'Xuất kho FEFO', moduleId: 'warehouse_wms' },
      { label: 'Thu quỹ / Ngân hàng', moduleId: 'cash_treasury' },
      { label: 'Đối soát Sổ cái', moduleId: 'accounting_gl' },
    ],
  },
  {
    id: 'p2p',
    title: '02. Mua hàng RFQ → Nhập kho → Công nợ NCC',
    summary: 'So sánh báo giá nhà cung cấp, chốt PO, nhập lô hàng kèm HSD và kiểm khớp 3 chiều trước thanh toán.',
    steps: [
      { label: 'Tạo RFQ / Chốt PO', moduleId: 'procurement_rfq' },
      { label: 'Nhập kho theo Lô', moduleId: 'warehouse_wms' },
      { label: 'Phê duyệt chi', moduleId: 'approvals' },
      { label: 'Thanh toán & Công nợ', moduleId: 'accounting_gl' },
    ],
  },
  {
    id: 'fefo',
    title: '03. Kiểm kê kho & Xử lý lô cận date FEFO',
    summary: 'Kiểm soát tồn kho theo hạn sử dụng, mở phiên kiểm kê định kỳ và điều chuyển hàng giữa chi nhánh.',
    steps: [
      { label: 'Rà soát Lô & HSD', moduleId: 'warehouse_wms' },
      { label: 'Mở phiên Kiểm kê', moduleId: 'store_ops' },
      { label: 'Điều chuyển chuỗi', moduleId: 'chain_ops' },
    ],
  },
  {
    id: 'cash_shift',
    title: '04. Chốt ca Thu ngân & Nộp tiền về Tổng công ty',
    summary: 'Kiểm đếm tiền mặt cuối ca theo mệnh giá, lập phiếu nộp quỹ và xác nhận ghi sổ tự động.',
    steps: [
      { label: 'Mở / Chốt ca Quỹ', moduleId: 'cash_treasury' },
      { label: 'Đối soát Sàn / NH', moduleId: 'chain_finance' },
      { label: 'Báo cáo 360°', moduleId: 'reports_360' },
    ],
  },
  {
    id: 'gov_sign',
    title: '05. Trình duyệt đa cấp & Ký số SHA-256',
    summary: 'Định tuyến phê duyệt theo hạn mức tiền và phát hành hợp đồng/biên bản ký điện tử có mã kiểm chứng.',
    steps: [
      { label: 'Lập Phiếu duyệt', moduleId: 'approvals' },
      { label: 'Phát hành Ký số', moduleId: 'esign' },
      { label: 'Lưu Kho Tài liệu', moduleId: 'docs_sheets_esg' },
    ],
  },
  {
    id: 'hrm_ops',
    title: '06. Chấm công QR/GPS, Xếp ca & Hồ sơ Nhân sự',
    summary: 'Quản lý sơ đồ tổ chức đa cấp, điểm danh QR định vị tại chi nhánh và xét duyệt đơn nghỉ phép.',
    steps: [
      { label: 'Hồ sơ & Chấm công QR', moduleId: 'hrm_suite' },
      { label: 'Xếp ca làm việc', moduleId: 'planning_referrals' },
      { label: 'Ghi nhận Giờ dự án', moduleId: 'timesheet_budget' },
    ],
  },
];

const SHORTCUT_GUIDE = [
  { keys: 'Ctrl + K', desc: 'Mở Bảng lệnh nhanh (chuyển phân hệ, tìm chứng từ, tạo mới)' },
  { keys: 'Alt + D', desc: 'Mở / Đóng Trung tâm Điều hành & Phê duyệt 1 chạm' },
  { keys: 'Alt + L', desc: 'Mở Ngăn Tra cứu không dấu toàn ERP & xuất CSV' },
  { keys: 'Alt + N', desc: 'Tạo nhanh chứng từ cho phân hệ đang mở' },
  { keys: 'Alt + H', desc: 'Quay về Bàn làm việc ERP theo vai trò' },
  { keys: 'Alt + B', desc: 'Thu gọn / Mở rộng thanh điều hướng phân hệ bên trái' },
];

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;
const fmtCompact = (n: number) => {
  const abs = Math.abs(n || 0);
  if (abs >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)} tỷ`;
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(1)} tr`;
  return `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;
};

const CATEGORIES: Array<{ id: ActionCategory; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'urgent', label: 'Khẩn cấp' },
  { id: 'finance_approval', label: 'Phê duyệt & Quỹ' },
  { id: 'inventory', label: 'Kho & FEFO' },
  { id: 'ops', label: 'Nhân sự & Vận hành' },
];

export const ErpExecutiveActionCenterDrawer: React.FC<ErpExecutiveActionCenterDrawerProps> = ({
  open,
  onClose,
  state,
  onStateChange,
  onOpenDetail,
  onNavigateModule,
  isManager,
}) => {
  const [activeTab, setActiveTab] = useState<DrawerTab>('queue');
  const [category, setCategory] = useState<ActionCategory>('all');
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [selectedApprovals, setSelectedApprovals] = useState<string[]>([]);
  const [selectedRemittances, setSelectedRemittances] = useState<string[]>([]);
  const [toast, setToast] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const { pillars, items, onboardingSteps, isZeroProduction } = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const in30DaysIso = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);

    const salesOrders = state.salesOrders || [];
    const rfqs = state.rfqs || [];
    const stockLots = state.stockLots || [];
    const transfers = state.warehouseTransfers || [];
    const debts = state.debtEntries || [];
    const vaults = state.cashVaults || [];
    const remittances = state.storeRemittances || [];
    const approvals = state.approvals || [];
    const esignDocs = state.esignDocs || [];
    const mos = state.manufacturingOrders || [];
    const leaves = state.leaveRequests || [];
    const maintenance = state.maintenanceRequests || [];
    const products = state.productCatalog || [];
    const warehouses = state.warehouses || [];

    const totalRevenueVnd = salesOrders
      .filter((s) => s.status !== 'cancelled')
      .reduce((sum, s) => sum + (s.totalVnd || 0), 0);
    const totalStockVnd = stockLots.reduce(
      (sum, l) => sum + Math.max(0, l.qtyOnHand || 0) * (l.unitCostVnd || 0),
      0
    );
    const totalCashVnd = vaults.reduce((sum, v) => sum + (v.currentBalanceVnd || 0), 0);
    const overdueDebts = debts.filter(
      (d) =>
        d.remainingAmountVnd > 0 &&
        (d.status === 'overdue' || (d.dueDate && d.dueDate < todayIso))
    );
    const overdueDebtVnd = overdueDebts.reduce((sum, d) => sum + (d.remainingAmountVnd || 0), 0);

    const pendingApprovals = approvals.filter(
      (a) => a.status === 'pending_l1' || a.status === 'pending_l2' || a.status === 'pending_l3'
    );
    const pendingEsign = esignDocs.filter((d) => d.status === 'pending');
    const pendingTransfers = transfers.filter((t) => t.status === 'pending');
    const pendingRemittances = remittances.filter((r) => r.status === 'pending_confirm');
    const expiringLots = stockLots.filter(
      (l) => l.qtyOnHand > 0 && l.expiryDate && l.expiryDate <= in30DaysIso
    );
    const lowStockLots = stockLots.filter(
      (l) => l.minStockQty > 0 && l.qtyOnHand <= l.minStockQty
    );
    const pendingLeaves = leaves.filter((l) => l.status === 'pending');
    const openMaintenance = maintenance.filter((m) => m.stage !== 'done');
    const activeMos = mos.filter((m) => m.status !== 'done');
    const openRfqs = rfqs.filter((r) => r.status !== 'matched_paid');

    const queue: ActionQueueItem[] = [];

    for (const a of pendingApprovals) {
      queue.push({
        id: `appr-${a.id}`,
        code: a.code,
        title: a.title,
        subtitle: `${a.requesterName} · ${a.department}`,
        category: 'finance_approval',
        severity: a.amountVnd >= 10_000_000 ? 'critical' : 'warning',
        severityLabel:
          a.status === 'pending_l1'
            ? 'Chờ duyệt cấp 1'
            : a.status === 'pending_l2'
              ? 'Chờ duyệt cấp 2'
              : 'Chờ duyệt cấp 3',
        amountVnd: a.amountVnd,
        dueLabel: a.neededByDate ? `Cần trước ${a.neededByDate}` : undefined,
        moduleId: 'approvals',
        moduleLabel: 'Phê duyệt',
        detail: { type: 'approval', id: a.id },
        inlineAction: isManager
          ? { kind: 'approve_approval', recordId: a.id, label: 'Duyệt ngay' }
          : undefined,
      });
    }

    for (const r of pendingRemittances) {
      queue.push({
        id: `rem-${r.id}`,
        code: r.code,
        title: `Nộp quỹ từ ${r.fromVaultName}`,
        subtitle: `Chuyển về ${r.toVaultName} · Người nộp: ${r.submittedBy}`,
        category: 'finance_approval',
        severity: 'warning',
        severityLabel: 'Chờ xác nhận quỹ',
        amountVnd: r.amountVnd,
        dueLabel: r.date,
        moduleId: 'cash_treasury',
        moduleLabel: 'Sổ quỹ',
        inlineAction: isManager
          ? { kind: 'confirm_remittance', recordId: r.id, label: 'Xác nhận nhận tiền' }
          : undefined,
      });
    }

    for (const d of overdueDebts) {
      queue.push({
        id: `debt-${d.id}`,
        code: d.code,
        title: `${d.type === 'receivable' ? 'Phải thu' : 'Phải trả'} quá hạn · ${d.partnerName}`,
        subtitle: `Chứng từ ${d.sourceDocCode} · TK ${d.accountCode}`,
        category: 'finance_approval',
        severity: 'critical',
        severityLabel: 'Công nợ quá hạn',
        amountVnd: d.remainingAmountVnd,
        dueLabel: `Hạn ${d.dueDate}`,
        moduleId: 'accounting_gl',
        moduleLabel: 'Công nợ & Sổ cái',
        detail: { type: 'debt', id: d.id },
      });
    }

    for (const e of pendingEsign) {
      queue.push({
        id: `es-${e.id}`,
        code: e.code,
        title: e.title,
        subtitle: `Đối tác: ${e.counterpartyName} · Tạo bởi ${e.createdBy}`,
        category: 'finance_approval',
        severity: 'info',
        severityLabel: 'Chờ ký số SHA-256',
        moduleId: 'esign',
        moduleLabel: 'Ký số',
        detail: { type: 'esign', id: e.id },
      });
    }

    for (const t of pendingTransfers) {
      const totalQty = (t.lines || []).reduce((s, l) => s + (l.demandQty || 0), 0);
      queue.push({
        id: `tr-${t.id}`,
        code: t.code,
        title: `${t.direction === 'inbound_po' ? 'Phiếu nhập kho' : t.direction === 'outbound_so' ? 'Phiếu xuất giao' : 'Điều chuyển'} · ${t.partnerName}`,
        subtitle: `Kho ${t.warehouseName} · ${totalQty} đơn vị · Nguồn ${t.sourceDocCode}`,
        category: 'inventory',
        severity: t.priority === 'urgent' ? 'critical' : 'warning',
        severityLabel: 'Chờ xác nhận kho',
        dueLabel: t.scheduledDate,
        moduleId: 'warehouse_wms',
        moduleLabel: 'Kho WMS',
        detail: { type: 'transfer', id: t.id },
      });
    }

    for (const lot of expiringLots) {
      const isExpired = lot.expiryDate < todayIso;
      queue.push({
        id: `exp-${lot.id}`,
        code: lot.lotNumber || lot.sku,
        title: `${lot.productName} (${lot.sku})`,
        subtitle: `Kho ${lot.warehouseName} · Tồn ${lot.qtyOnHand} ${lot.unit}`,
        category: 'inventory',
        severity: isExpired ? 'critical' : 'warning',
        severityLabel: isExpired ? 'Đã hết hạn HSD' : 'Cận date ≤ 30 ngày',
        amountVnd: lot.qtyOnHand * lot.unitCostVnd,
        dueLabel: `HSD ${lot.expiryDate}`,
        moduleId: 'warehouse_wms',
        moduleLabel: 'Kho FEFO',
      });
    }

    for (const lot of lowStockLots) {
      if (queue.some((q) => q.id === `exp-${lot.id}`)) continue;
      queue.push({
        id: `low-${lot.id}`,
        code: lot.sku,
        title: `Tồn kho thấp · ${lot.productName}`,
        subtitle: `Kho ${lot.warehouseName} · Hiện còn ${lot.qtyOnHand}/${lot.minStockQty} ${lot.unit}`,
        category: 'inventory',
        severity: lot.qtyOnHand === 0 ? 'critical' : 'warning',
        severityLabel: lot.qtyOnHand === 0 ? 'Hết hàng' : 'Dưới định mức Min',
        moduleId: 'warehouse_wms',
        moduleLabel: 'Tái đặt hàng',
      });
    }

    for (const lv of pendingLeaves) {
      queue.push({
        id: `lv-${lv.id}`,
        code: `NP-${lv.fromDate}`,
        title: `Đơn nghỉ phép · ${lv.employeeName}`,
        subtitle: `${lv.department} · ${lv.days} ngày (${lv.fromDate} → ${lv.toDate})`,
        category: 'ops',
        severity: 'info',
        severityLabel: 'Chờ duyệt phép',
        moduleId: 'hrm_suite',
        moduleLabel: 'Nhân sự HRM',
      });
    }

    for (const mr of openMaintenance) {
      queue.push({
        id: `mr-${mr.id}`,
        code: mr.code,
        title: `Bảo dưỡng · ${mr.equipmentName}`,
        subtitle: `${mr.issueSummary} · KTV: ${mr.technician}`,
        category: 'ops',
        severity: mr.priority === 'urgent' ? 'critical' : 'info',
        severityLabel: mr.priority === 'urgent' ? 'Sự cố khẩn' : 'Đang bảo trì',
        amountVnd: mr.estimatedCostVnd,
        dueLabel: mr.scheduledDate,
        moduleId: 'maintenance',
        moduleLabel: 'Bảo dưỡng',
        detail: { type: 'maintenance', id: mr.id },
      });
    }

    const severityRank = { critical: 0, warning: 1, info: 2 };
    queue.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);

    const totalOperationalRecords =
      salesOrders.length +
      rfqs.length +
      stockLots.length +
      transfers.length +
      debts.length +
      approvals.length +
      esignDocs.length;

    const onboarding = [
      {
        id: 'step_wh',
        label: '1. Thiết lập Kho hàng & Chi nhánh',
        done: warehouses.length > 0,
        countLabel: `${warehouses.length} kho`,
        moduleId: 'warehouse_wms' as ErpSubModuleId,
      },
      {
        id: 'step_prod',
        label: '2. Khai báo Danh mục SKU & Tồn đầu kỳ',
        done: products.length > 0 || stockLots.length > 0,
        countLabel: `${products.length} SKU`,
        moduleId: 'warehouse_wms' as ErpSubModuleId,
      },
      {
        id: 'step_cash',
        label: '3. Cấu hình Két quỹ & Tài khoản ngân hàng',
        done: vaults.length > 0,
        countLabel: `${vaults.length} quỹ`,
        moduleId: 'cash_treasury' as ErpSubModuleId,
      },
      {
        id: 'step_order',
        label: '4. Lập Đơn bán SO hoặc Đơn mua PO đầu tiên',
        done: salesOrders.length > 0 || rfqs.length > 0,
        countLabel: `${salesOrders.length} SO / ${rfqs.length} PO`,
        moduleId: 'sales_fmcg' as ErpSubModuleId,
      },
    ];

    return {
      pillars: [
        {
          id: 'sales',
          label: 'Bán hàng SO',
          value: fmtCompact(totalRevenueVnd),
          meta: `${salesOrders.length} đơn hàng`,
          moduleId: 'sales_fmcg' as ErpSubModuleId,
          icon: TrendingUp,
        },
        {
          id: 'wms',
          label: 'Kho & FEFO',
          value: fmtCompact(totalStockVnd),
          meta: `${pendingTransfers.length} phiếu chờ · ${expiringLots.length} cận date`,
          moduleId: 'warehouse_wms' as ErpSubModuleId,
          icon: Package,
        },
        {
          id: 'cash',
          label: 'Quỹ & Công nợ',
          value: fmtCompact(totalCashVnd),
          meta:
            overdueDebts.length > 0
              ? `${overdueDebts.length} nợ quá hạn (${fmtCompact(overdueDebtVnd)})`
              : `${debts.length} công nợ`,
          moduleId: 'cash_treasury' as ErpSubModuleId,
          icon: Wallet,
        },
        {
          id: 'supply',
          label: 'Mua hàng & SX',
          value: `${openRfqs.length} PO / ${activeMos.length} SX`,
          meta: `${rfqs.length} tổng RFQ · ${mos.length} lệnh SX`,
          moduleId: 'procurement_rfq' as ErpSubModuleId,
          icon: ClipboardCheck,
        },
        {
          id: 'gov',
          label: 'Duyệt & Ký số',
          value: `${pendingApprovals.length + pendingEsign.length} chờ`,
          meta: `${pendingApprovals.length} phê duyệt · ${pendingEsign.length} ký số`,
          moduleId: 'approvals' as ErpSubModuleId,
          icon: FileSignature,
        },
        {
          id: 'hrm',
          label: 'Nhân sự & Thiết bị',
          value: `${(state.employeeProfiles || []).length} NV`,
          meta: `${pendingLeaves.length} đơn phép · ${openMaintenance.length} bảo trì`,
          moduleId: 'hrm_suite' as ErpSubModuleId,
          icon: Users,
        },
      ],
      items: queue,
      onboardingSteps: onboarding,
      isZeroProduction: totalOperationalRecords === 0,
    };
  }, [state, isManager]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (category === 'urgent' && item.severity !== 'critical') return false;
      if (category !== 'all' && category !== 'urgent' && item.category !== category) {
        return false;
      }
      if (!query.trim()) return true;
      return (
        matchViQuery(
          query,
          item.code,
          item.title,
          item.subtitle,
          item.moduleLabel,
          item.severityLabel
        ) > 0
      );
    });
  }, [items, category, query]);

  const urgentCount = useMemo(
    () => items.filter((i) => i.severity === 'critical').length,
    [items]
  );

  const handleInlineAction = async (item: ActionQueueItem) => {
    if (!item.inlineAction) return;
    setBusyId(item.id);
    setToast(null);
    try {
      const isApproval = item.inlineAction.kind === 'approve_approval';
      const url = isApproval
        ? `/api/erp/approvals/${item.inlineAction.recordId}/decide`
        : `/api/erp/cash/remittances/${item.inlineAction.recordId}/confirm`;
      const res = await memberAuthFetch(url, {
        method: isApproval ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          isApproval
            ? { decision: 'approved', note: 'Phê duyệt nhanh 1 chạm từ Trung tâm Điều hành ERP.' }
            : {}
        ),
      });
      const parsed = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (!res.ok) {
        throw new Error(parsed.data?.error || 'Không thể thực hiện thao tác lúc này.');
      }
      if (parsed.data?.state) {
        onStateChange(parsed.data.state);
      }
      setToast({
        tone: 'ok',
        text: isApproval
          ? `Đã phê duyệt nhanh chứng từ ${item.code}.`
          : `Đã xác nhận thu quỹ ${item.code} và ghi sổ tự động.`,
      });
    } catch (err) {
      setToast({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Lỗi xử lý thao tác.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const toggleBulkSelect = (kind: 'approve_approval' | 'confirm_remittance', recordId: string) => {
    if (kind === 'approve_approval') {
      setSelectedApprovals((prev) =>
        prev.includes(recordId) ? prev.filter((x) => x !== recordId) : [...prev, recordId]
      );
    } else {
      setSelectedRemittances((prev) =>
        prev.includes(recordId) ? prev.filter((x) => x !== recordId) : [...prev, recordId]
      );
    }
  };

  const handleRunBulkAction = async (
    kind: 'approvals' | 'remittances',
    decision: 'approved' | 'rejected' = 'approved'
  ) => {
    const ids = kind === 'approvals' ? selectedApprovals : selectedRemittances;
    if (ids.length === 0) return;
    setBulkBusy(true);
    setToast(null);
    try {
      const res = await memberAuthFetch('/api/erp/productivity/bulk-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, ids, decision }),
      });
      const parsed = await safeReadApiJson<{ ok?: boolean; processed?: number; state?: ErpSuiteState; error?: string }>(res);
      if (!res.ok || !parsed.data?.ok) {
        throw new Error(parsed.data?.error || 'Không thể xử lý hàng loạt lúc này.');
      }
      if (parsed.data.state) {
        onStateChange(parsed.data.state);
      }
      if (kind === 'approvals') setSelectedApprovals([]);
      else setSelectedRemittances([]);
      setToast({
        tone: 'ok',
        text:
          kind === 'approvals'
            ? `Đã ${decision === 'rejected' ? 'từ chối' : 'phê duyệt'} hàng loạt ${parsed.data.processed ?? ids.length} phiếu duyệt.`
            : `Đã xác nhận thu quỹ hàng loạt ${parsed.data.processed ?? ids.length} phiếu nộp tiền.`,
      });
    } catch (err) {
      setToast({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Lỗi xử lý hàng loạt.',
      });
    } finally {
      setBulkBusy(false);
    }
  };

  const approvableInView = useMemo(
    () =>
      filteredItems
        .filter((i) => i.inlineAction?.kind === 'approve_approval')
        .map((i) => i.inlineAction!.recordId),
    [filteredItems]
  );

  const remittableInView = useMemo(
    () =>
      filteredItems
        .filter((i) => i.inlineAction?.kind === 'confirm_remittance')
        .map((i) => i.inlineAction!.recordId),
    [filteredItems]
  );

  const handleExportQueueCsv = () => {
    const headers = ['Mức độ', 'Mã chứng từ', 'Nội dung', 'Chi tiết', 'Phân hệ', 'Giá trị (VND)', 'Thời hạn'];
    const esc = (v: string | number | undefined) => {
      const s = String(v ?? '');
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows = filteredItems.map((it) =>
      [
        it.severityLabel,
        it.code,
        it.title,
        it.subtitle,
        it.moduleLabel,
        typeof it.amountVnd === 'number' ? Math.round(it.amountVnd) : '',
        it.dueLabel || '',
      ]
        .map(esc)
        .join(',')
    );
    const csv = `\uFEFF${headers.join(',')}\n${rows.join('\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexo-erp-dieu-hanh-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Trung tâm Điều hành và Phê duyệt 1 chạm ERP"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-4xl flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950"
      >
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
              Trung tâm Điều hành &amp; Phê duyệt 1 chạm
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                {items.length}
              </span>{' '}
              đầu việc tồn đọng xuyên phân hệ
              {urgentCount > 0 && (
                <>
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                    {urgentCount} khẩn cấp
                  </span>
                </>
              )}
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              <span>Phím tắt Alt+D</span>
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center rounded-lg bg-slate-100 p-0.5 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setActiveTab('queue')}
                className={`inline-flex h-7 items-center gap-1 rounded-md px-2.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  activeTab === 'queue'
                    ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <ClipboardCheck className="h-3.5 w-3.5" />
                <span>Hàng đợi ({items.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('workflows')}
                className={`inline-flex h-7 items-center gap-1 rounded-md px-2.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  activeTab === 'workflows'
                    ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <Compass className="h-3.5 w-3.5" />
                <span>Luồng tác vụ &amp; Phím tắt</span>
              </button>
            </div>

            {activeTab === 'queue' && filteredItems.length > 0 && (
              <button
                type="button"
                onClick={handleExportQueueCsv}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Xuất CSV</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng Trung tâm Điều hành"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {toast && (
            <div
              className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${
                toast.tone === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300'
              }`}
            >
              <span>{toast.text}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="text-current opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {activeTab === 'workflows' ? (
            <div className="space-y-6">
              {/* 6 Guided End-to-End Business Workflows */}
              <div className="space-y-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    6 Luồng Nghiệp vụ Chuẩn — Bấm từng bước để thao tác ngay
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Thiết kế sẵn theo quy trình vận hành thực tế giúp nhân sự mới thao tác chính xác ngay từ ngày đầu.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {GUIDED_WORKFLOWS.map((wf) => (
                    <div
                      key={wf.id}
                      className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/60 space-y-2.5"
                    >
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                          {wf.title}
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                          {wf.summary}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {wf.steps.map((st, idx) => (
                          <React.Fragment key={st.moduleId + idx}>
                            {idx > 0 && (
                              <ArrowRight className="h-3 w-3 text-slate-300 dark:text-slate-700 shrink-0" />
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                onNavigateModule(st.moduleId);
                                onClose();
                              }}
                              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:border-slate-400 hover:bg-white hover:text-slate-950 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-slate-500"
                            >
                              {st.label}
                            </button>
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Keyboard Shortcuts Reference */}
              <div className="space-y-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                  <Keyboard className="h-4 w-4 text-slate-500" />
                  <span>Bộ Phím tắt Thao tác Nhanh toàn ERP</span>
                </div>
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {SHORTCUT_GUIDE.map((sc) => (
                    <div
                      key={sc.keys}
                      className="flex items-center justify-between gap-3 px-3.5 py-2 text-xs"
                    >
                      <span className="text-slate-700 dark:text-slate-300">{sc.desc}</span>
                      <kbd className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-800 shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                        {sc.keys}
                      </kbd>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* 6 Core ERP Pillars Snapshot */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {pillars.map((pillar) => {
                  const Icon = pillar.icon;
                  return (
                    <button
                      key={pillar.id}
                      type="button"
                      onClick={() => {
                        onNavigateModule(pillar.moduleId);
                        onClose();
                      }}
                      className="group flex flex-col items-start rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-left transition-colors hover:border-slate-300 hover:bg-white cursor-pointer dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-slate-700 dark:hover:bg-slate-900"
                    >
                      <div className="flex w-full items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-medium truncate">{pillar.label}</span>
                        <Icon className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200" />
                      </div>
                      <div className="mt-1.5 font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
                        {pillar.value}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate w-full">
                        {pillar.meta}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Zero-Start Production Onboarding Guide */}
              {isZeroProduction && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/70 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        Lộ trình khởi tạo nhanh Bản Production sạch (4 bước)
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Hệ thống đang ở trạng thái 0 dữ liệu mẫu. Hoàn tất 4 bước sau để vận hành thực tế.
                      </p>
                    </div>
                    <span className="font-mono text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                      {onboardingSteps.filter((s) => s.done).length}/{onboardingSteps.length} hoàn tất
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {onboardingSteps.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          onNavigateModule(st.moduleId);
                          onClose();
                        }}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-left text-xs transition-colors hover:border-slate-300 cursor-pointer dark:border-slate-800 dark:bg-slate-950 dark:hover:border-slate-700"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <CheckCircle2
                            className={`h-4 w-4 shrink-0 ${
                              st.done
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-slate-300 dark:text-slate-700'
                            }`}
                          />
                          <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                            {st.label}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                          {st.countLabel}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Filter & Search Bar */}
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between border-t border-slate-200 pt-4 dark:border-slate-800">
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar rounded-lg bg-slate-100 p-1 dark:bg-slate-900">
                  {CATEGORIES.map((tab) => {
                    const active = category === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setCategory(tab.id)}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          active
                            ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-800 dark:text-white'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Lọc không dấu theo mã, đối tác..."
                    className="h-8.5 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      className="absolute right-2 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Bulk Selection & Multi-Approve Toolbar (Manager only) */}
              {isManager && (approvableInView.length > 0 || remittableInView.length > 0) && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2 text-xs dark:border-slate-800 dark:bg-slate-900/70">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Xử lý hàng loạt:
                    </span>
                    {approvableInView.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedApprovals((prev) =>
                            prev.length === approvableInView.length ? [] : [...approvableInView]
                          )
                        }
                        className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        {selectedApprovals.length === approvableInView.length
                          ? 'Bỏ chọn Phiếu duyệt'
                          : `Chọn ${approvableInView.length} Phiếu duyệt`}
                      </button>
                    )}
                    {remittableInView.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedRemittances((prev) =>
                            prev.length === remittableInView.length ? [] : [...remittableInView]
                          )
                        }
                        className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        {selectedRemittances.length === remittableInView.length
                          ? 'Bỏ chọn Nộp quỹ'
                          : `Chọn ${remittableInView.length} Phiếu nộp quỹ`}
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {selectedApprovals.length > 0 && (
                      <>
                        <button
                          type="button"
                          disabled={bulkBusy}
                          onClick={() => handleRunBulkAction('approvals', 'approved')}
                          className="inline-flex h-7 items-center gap-1 rounded-md bg-emerald-600 px-2.5 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                        >
                          {bulkBusy && <Loader2 className="h-3 w-3 animate-spin" />}
                          <span>Duyệt {selectedApprovals.length} phiếu</span>
                        </button>
                        <button
                          type="button"
                          disabled={bulkBusy}
                          onClick={() => handleRunBulkAction('approvals', 'rejected')}
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50 cursor-pointer dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
                        >
                          Từ chối ({selectedApprovals.length})
                        </button>
                      </>
                    )}
                    {selectedRemittances.length > 0 && (
                      <button
                        type="button"
                        disabled={bulkBusy}
                        onClick={() => handleRunBulkAction('remittances', 'approved')}
                        className="inline-flex h-7 items-center gap-1 rounded-md bg-indigo-600 px-2.5 text-[11px] font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                      >
                        {bulkBusy && <Loader2 className="h-3 w-3 animate-spin" />}
                        <span>Xác nhận {selectedRemittances.length} nộp quỹ</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Action Queue Table / List */}
              {filteredItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 py-12 px-4 text-center dark:border-slate-800">
                  <CheckCircle2 className="h-8 w-8 text-emerald-600 dark:text-emerald-400 mb-2" />
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Không có đầu việc tồn đọng trong nhóm này
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-md">
                    Mọi phiếu duyệt, xác nhận kho, công nợ và cảnh báo đều đã được xử lý sạch sẽ.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white dark:divide-slate-800/80 dark:border-slate-800 dark:bg-slate-900/50">
                  {filteredItems.map((item) => {
                    const isBusy = busyId === item.id;
                    const isChecked =
                      item.inlineAction?.kind === 'approve_approval'
                        ? selectedApprovals.includes(item.inlineAction.recordId)
                        : item.inlineAction?.kind === 'confirm_remittance'
                          ? selectedRemittances.includes(item.inlineAction.recordId)
                          : false;
                    const sevClass =
                      item.severity === 'critical'
                        ? 'text-rose-600 dark:text-rose-400'
                        : item.severity === 'warning'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-slate-600 dark:text-slate-400';

                    return (
                      <div
                        key={item.id}
                        className={`flex flex-col gap-2 px-3.5 py-3 hover:bg-slate-50/80 dark:hover:bg-slate-900 sm:flex-row sm:items-center sm:justify-between ${
                          isChecked ? 'bg-indigo-50/40 dark:bg-indigo-950/20' : ''
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          {item.inlineAction && (
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() =>
                                toggleBulkSelect(item.inlineAction!.kind, item.inlineAction!.recordId)
                              }
                              aria-label={`Chọn chứng từ ${item.code}`}
                              className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer dark:border-slate-600 dark:bg-slate-900"
                            />
                          )}
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className={`font-semibold ${sevClass}`}>
                                {item.severity === 'critical' ? (
                                  <ShieldAlert className="mr-1 inline h-3 w-3 align-text-top" />
                                ) : item.severity === 'warning' ? (
                                  <AlertTriangle className="mr-1 inline h-3 w-3 align-text-top" />
                                ) : (
                                  <Clock className="mr-1 inline h-3 w-3 align-text-top" />
                                )}
                                {item.severityLabel}
                              </span>
                            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                              ·
                            </span>
                            <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                              {item.code}
                            </span>
                            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-slate-500 dark:text-slate-400">
                              {item.moduleLabel}
                            </span>
                            {item.dueLabel && (
                              <>
                                <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                                  ·
                                </span>
                                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                  {item.dueLabel}
                                </span>
                              </>
                            )}
                          </div>
                          <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                            {item.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {item.subtitle}
                          </div>
                        </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 shrink-0">
                          {typeof item.amountVnd === 'number' && item.amountVnd > 0 && (
                            <span className="font-mono text-xs font-bold tabular-nums text-slate-900 dark:text-slate-100 mr-1">
                              {fmtVnd(item.amountVnd)}
                            </span>
                          )}

                          {item.inlineAction && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleInlineAction(item)}
                              className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                            >
                              {isBusy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              )}
                              <span>{item.inlineAction.label}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              if (item.detail) {
                                onOpenDetail(item.detail);
                              } else {
                                onNavigateModule(item.moduleId);
                              }
                              onClose();
                            }}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            <span>{item.detail ? 'Xem chi tiết' : 'Mở phân hệ'}</span>
                            {item.detail ? (
                              <ExternalLink className="h-3 w-3" />
                            ) : (
                              <ArrowRight className="h-3 w-3" />
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-5 py-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <Wrench className="h-3.5 w-3.5" />
            <span>Dữ liệu tổng hợp trực tiếp từ trạng thái thực tế của toàn bộ phân hệ ERP.</span>
          </div>
          <button
            type="button"
            onClick={() => {
              onNavigateModule('reports_360');
              onClose();
            }}
            className="font-semibold text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white cursor-pointer"
          >
            Mở Báo cáo 360° →
          </button>
        </div>
      </div>
    </div>
  );
};
