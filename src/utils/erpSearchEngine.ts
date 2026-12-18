import type { ErpSubModuleId, ErpSuiteState } from '../types/erpTypes';
import type { ErpDetailTarget } from '../components/erp/ErpRecordDetailDrawer';

export type ErpSearchDomain =
  | 'all'
  | 'orders'
  | 'inventory'
  | 'finance'
  | 'hr'
  | 'governance'
  | 'ops';

export interface ErpUniversalSearchHit {
  key: string;
  domain: Exclude<ErpSearchDomain, 'all'>;
  typeLabel: string;
  code: string;
  title: string;
  subtitle: string;
  amountVnd?: number;
  statusLabel?: string;
  dateLabel?: string;
  moduleId: ErpSubModuleId;
  moduleLabel: string;
  detail?: ErpDetailTarget;
  employeeCode?: string;
  score: number;
}

const PINNED_STORAGE_KEY = 'nexo_erp_pinned_modules_v1';
const PINNED_CHANGE_EVENT = 'nexo:erp-pinned-modules-changed';
const SIDEBAR_STORAGE_KEY = 'nexo_erp_quick_sidebar_open_v1';

export const DEFAULT_PINNED_ERP_MODULES: ErpSubModuleId[] = [
  'reports_360',
  'sales_fmcg',
  'warehouse_wms',
  'cash_treasury',
  'accounting_gl',
  'hrm_suite',
  'approvals',
];

/**
 * Normalize Vietnamese text (accent-insensitive + đ/Đ -> d + collapsed spaces)
 * so typing "nhan su", "phieu chi", "don ban" matches "Nhân sự", "Phiếu chi", "Đơn bán".
 */
export function normalizeViSearch(input: string | undefined | null): string {
  if (!input) return '';
  return String(input)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Multi-token accent-free match with relevance score (0 = no match).
 */
export function matchViQuery(query: string, ...fields: Array<string | number | undefined | null>): number {
  const normQuery = normalizeViSearch(query);
  if (!normQuery) return 1;
  const tokens = normQuery.split(' ').filter(Boolean);
  if (tokens.length === 0) return 1;

  const haystack = normalizeViSearch(fields.filter((f) => f !== undefined && f !== null).join(' '));
  if (!haystack) return 0;

  for (const token of tokens) {
    if (!haystack.includes(token)) return 0;
  }

  // Higher score when exact code/first field starts with or equals query
  const primary = normalizeViSearch(fields[0] != null ? String(fields[0]) : '');
  if (primary === normQuery) return 100;
  if (primary.startsWith(normQuery)) return 80;
  if (haystack.includes(normQuery)) return 60;
  return 40;
}

export function readPinnedErpModules(): ErpSubModuleId[] {
  if (typeof window === 'undefined') return [...DEFAULT_PINNED_ERP_MODULES];
  try {
    const raw = window.localStorage.getItem(PINNED_STORAGE_KEY);
    if (!raw) return [...DEFAULT_PINNED_ERP_MODULES];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((x): x is ErpSubModuleId => typeof x === 'string');
    }
  } catch {
    // ignore storage errors
  }
  return [...DEFAULT_PINNED_ERP_MODULES];
}

export function writePinnedErpModules(ids: ErpSubModuleId[]): ErpSubModuleId[] {
  const unique = Array.from(new Set(ids)).slice(0, 12);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(unique));
      window.dispatchEvent(new CustomEvent(PINNED_CHANGE_EVENT, { detail: unique }));
    } catch {
      // ignore storage errors
    }
  }
  return unique;
}

export function togglePinnedErpModule(id: ErpSubModuleId): ErpSubModuleId[] {
  const cur = readPinnedErpModules();
  const next = cur.includes(id) ? cur.filter((x) => x !== id) : [id, ...cur];
  return writePinnedErpModules(next);
}

export function subscribePinnedErpModules(cb: (ids: ErpSubModuleId[]) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => cb(readPinnedErpModules());
  window.addEventListener(PINNED_CHANGE_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(PINNED_CHANGE_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}

const SIMPLE_MODE_STORAGE_KEY = 'nexo_erp_simple_mode_v1';

export const SIMPLE_MODE_MODULE_IDS: ErpSubModuleId[] = [
  'reports_360',
  'sales_fmcg',
  'warehouse_wms',
  'cash_treasury',
  'procurement_rfq',
  'accounting_gl',
  'approvals',
  'hrm_suite',
];

export function readErpSimpleMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SIMPLE_MODE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeErpSimpleMode(simple: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SIMPLE_MODE_STORAGE_KEY, simple ? '1' : '0');
  } catch {
    // ignore
  }
}

export function readErpQuickSidebarOpen(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
    if (saved === '0') return false;
    if (saved === '1') return true;
  } catch {
    // ignore
  }
  return window.innerWidth >= 1280;
}

export function writeErpQuickSidebarOpen(open: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, open ? '1' : '0');
  } catch {
    // ignore
  }
}

export function formatErpMoneyShort(vnd?: number): string {
  if (typeof vnd !== 'number' || !Number.isFinite(vnd) || vnd === 0) return '';
  return `${Math.round(vnd).toLocaleString('vi-VN')} đ`;
}

/**
 * Search across all 14 operational domains inside ErpSuiteState with accent-insensitive Vietnamese matching.
 */
export function searchErpUniversal(
  state: ErpSuiteState | null,
  query: string,
  options?: {
    domain?: ErpSearchDomain;
    limit?: number;
  }
): ErpUniversalSearchHit[] {
  if (!state) return [];
  const domain = options?.domain || 'all';
  const limit = options?.limit ?? 80;
  const q = query.trim();
  const hits: ErpUniversalSearchHit[] = [];

  const allow = (d: Exclude<ErpSearchDomain, 'all'>) => domain === 'all' || domain === d;

  // 1. Sales Orders (SO)
  if (allow('orders')) {
    for (const so of state.salesOrders || []) {
      const score = matchViQuery(q, so.code, so.customerName, so.warehouseName, so.status, so.channel);
      if (score > 0) {
        hits.push({
          key: `so-${so.id}`,
          domain: 'orders',
          typeLabel: 'Đơn bán SO',
          code: so.code,
          title: so.customerName || 'Khách hàng',
          subtitle: `${so.lines?.length || 0} SKU · Kho ${so.warehouseName || '—'}`,
          amountVnd: so.totalVnd,
          statusLabel: so.status,
          dateLabel: so.expectedDeliveryDate || so.createdAt?.slice(0, 10),
          moduleId: 'sales_fmcg',
          moduleLabel: 'Bán hàng SO',
          detail: { type: 'so', id: so.id },
          score: score + 6,
        });
      }
    }

    // 2. Purchase Orders / RFQs
    for (const r of state.rfqs || []) {
      const score = matchViQuery(q, r.code, r.itemName, r.vendorName, r.status);
      if (score > 0) {
        hits.push({
          key: `rfq-${r.id}`,
          domain: 'orders',
          typeLabel: 'Đơn mua PO/RFQ',
          code: r.code,
          title: r.itemName || 'Yêu cầu mua hàng',
          subtitle: `NCC ${r.vendorName || 'Chưa chốt'} · ${r.quotes?.length || 0} báo giá`,
          amountVnd: r.totalVnd,
          statusLabel: r.status,
          dateLabel: r.expectedDate,
          moduleId: 'procurement_rfq',
          moduleLabel: 'Mua hàng PO',
          detail: { type: 'rfq', id: r.id },
          score: score + 5,
        });
      }
    }

    // 3. Delivery Orders
    for (const d of state.deliveryOrders || []) {
      const score = matchViQuery(
        q,
        d.code,
        d.externalOrderCode,
        d.customerName,
        d.customerPhone,
        d.channel,
        d.branchName,
        d.driverName,
        d.status
      );
      if (score > 0) {
        hits.push({
          key: `del-${d.id}`,
          domain: 'orders',
          typeLabel: 'Vận đơn giao hàng',
          code: d.code,
          title: d.customerName || 'Đơn giao vận',
          subtitle: `${d.channel.toUpperCase()}${d.externalOrderCode ? ` · ${d.externalOrderCode}` : ''}${d.driverName ? ` · ${d.driverName}` : ''}`,
          amountVnd: d.grossTotalVnd,
          statusLabel: d.status,
          dateLabel: d.createdAt?.slice(0, 10),
          moduleId: 'omnichannel_tax',
          moduleLabel: 'Đa kênh & Giao vận',
          score: score + 2,
        });
      }
    }
  }

  // 4. Product Catalog & Stock Lots & Warehouse Transfers
  if (allow('inventory')) {
    for (const p of state.productCatalog || []) {
      const score = matchViQuery(q, p.sku, p.barcode, p.name, p.brand, p.subCategory, p.defaultVendor);
      if (score > 0) {
        hits.push({
          key: `prod-${p.id}`,
          domain: 'inventory',
          typeLabel: 'Sản phẩm SKU',
          code: p.sku,
          title: p.name,
          subtitle: `ĐVT ${p.unit}${p.barcode ? ` · Barcode ${p.barcode}` : ''}${p.brand ? ` · ${p.brand}` : ''}`,
          amountVnd: p.baseListPriceVnd,
          statusLabel: p.active ? 'Đang bán' : 'Ngưng bán',
          moduleId: 'warehouse_wms',
          moduleLabel: 'Danh mục & Kho WMS',
          score: score + 5,
        });
      }
    }

    for (const lot of state.stockLots || []) {
      const score = matchViQuery(q, lot.lotNumber, lot.sku, lot.productName, lot.warehouseName);
      if (score > 0) {
        hits.push({
          key: `lot-${lot.id}`,
          domain: 'inventory',
          typeLabel: 'Lô tồn kho FEFO',
          code: lot.lotNumber,
          title: `${lot.sku} — ${lot.productName}`,
          subtitle: `Tồn ${lot.qtyOnHand} ${lot.unit} · ${lot.warehouseName}${lot.expiryDate ? ` · HSD ${lot.expiryDate}` : ''}`,
          moduleId: 'warehouse_wms',
          moduleLabel: 'Kho WMS',
          score: score + 3,
        });
      }
    }

    for (const tr of state.warehouseTransfers || []) {
      const score = matchViQuery(q, tr.code, tr.sourceDocCode, tr.partnerName, tr.warehouseName, tr.status);
      if (score > 0) {
        hits.push({
          key: `tr-${tr.id}`,
          domain: 'inventory',
          typeLabel: 'Phiếu kho WMS',
          code: tr.code,
          title: `${tr.partnerName || 'Điều chuyển'} · ${tr.sourceDocCode || ''}`,
          subtitle: `Kho ${tr.warehouseName} · Ngày DK ${tr.scheduledDate || '—'}`,
          statusLabel: tr.status,
          dateLabel: tr.scheduledDate,
          moduleId: 'warehouse_wms',
          moduleLabel: 'Kho WMS',
          detail: { type: 'transfer', id: tr.id },
          score: score + 5,
        });
      }
    }
  }

  // 5. Finance: Cash Transactions, Debts, Journals, Store Remittances, VAT Invoices
  if (allow('finance')) {
    for (const tx of state.cashTransactions || []) {
      const score = matchViQuery(q, tx.code, tx.counterpartyName, tx.description, tx.direction === 'in' ? 'phieu thu' : 'phieu chi');
      if (score > 0) {
        hits.push({
          key: `cash-${tx.id}`,
          domain: 'finance',
          typeLabel: tx.direction === 'in' ? 'Phiếu Thu' : 'Phiếu Chi',
          code: tx.code,
          title: tx.counterpartyName || tx.description,
          subtitle: tx.description,
          amountVnd: tx.amountVnd,
          dateLabel: tx.date,
          moduleId: 'cash_treasury',
          moduleLabel: 'Két & Sổ quỹ',
          detail: { type: 'cash', id: tx.id },
          score: score + 5,
        });
      }
    }

    for (const d of state.debtEntries || []) {
      const isAr = d.type === 'receivable';
      const score = matchViQuery(q, d.code, d.partnerName, d.sourceDocCode, isAr ? 'phai thu 131' : 'phai tra 331');
      if (score > 0) {
        hits.push({
          key: `debt-${d.id}`,
          domain: 'finance',
          typeLabel: isAr ? 'Công nợ 131' : 'Công nợ 331',
          code: d.code,
          title: d.partnerName,
          subtitle: `Chứng từ ${d.sourceDocCode} · Hạn ${d.dueDate || '—'}`,
          amountVnd: d.remainingAmountVnd,
          statusLabel: d.status,
          dateLabel: d.dueDate,
          moduleId: 'accounting_gl',
          moduleLabel: 'Kế toán & Công nợ',
          detail: { type: 'debt', id: d.id },
          score: score + 5,
        });
      }
    }

    for (const j of state.journalEntries || []) {
      const score = matchViQuery(q, j.code, j.description, j.reference, j.date);
      if (score > 0) {
        hits.push({
          key: `gl-${j.id}`,
          domain: 'finance',
          typeLabel: 'Bút toán GL',
          code: j.code,
          title: j.description,
          subtitle: j.reference ? `Tham chiếu ${j.reference}` : 'Sổ cái kế toán',
          dateLabel: j.date,
          moduleId: 'accounting_gl',
          moduleLabel: 'Kế toán Sổ cái',
          detail: { type: 'journal', id: j.id },
          score: score + 4,
        });
      }
    }

    for (const rem of state.storeRemittances || []) {
      const score = matchViQuery(q, rem.code, rem.fromVaultName, rem.toVaultName, rem.submittedBy);
      if (score > 0) {
        hits.push({
          key: `rem-${rem.id}`,
          domain: 'finance',
          typeLabel: 'Nộp tiền CH',
          code: rem.code,
          title: `${rem.fromVaultName} → ${rem.toVaultName}`,
          subtitle: `Người nộp: ${rem.submittedBy}`,
          amountVnd: rem.amountVnd,
          statusLabel: rem.status,
          moduleId: 'cash_treasury',
          moduleLabel: 'Két & Nộp tiền',
          score: score + 3,
        });
      }
    }
  }

  // 6. HR Employees
  if (allow('hr')) {
    for (const emp of state.employeeProfiles || []) {
      const score = matchViQuery(
        q,
        emp.employeeCode,
        emp.fullName,
        emp.jobTitle,
        emp.departmentName,
        emp.workPhone,
        emp.workEmail
      );
      if (score > 0) {
        hits.push({
          key: `emp-${emp.id}`,
          domain: 'hr',
          typeLabel: 'Nhân sự HRM',
          code: emp.employeeCode,
          title: emp.fullName,
          subtitle: `${emp.jobTitle} · ${emp.departmentName}${emp.workPhone ? ` · ${emp.workPhone}` : ''}`,
          statusLabel: emp.employmentStatus,
          moduleId: 'hrm_suite',
          moduleLabel: 'Nhân sự HRM',
          employeeCode: emp.employeeCode,
          score: score + 6,
        });
      }
    }
  }

  // 7. Governance: Approvals & E-Sign
  if (allow('governance')) {
    for (const ap of state.approvals || []) {
      const score = matchViQuery(q, ap.code, ap.title, ap.department, ap.requesterName, ap.status);
      if (score > 0) {
        hits.push({
          key: `apr-${ap.id}`,
          domain: 'governance',
          typeLabel: 'Phê duyệt',
          code: ap.code,
          title: ap.title,
          subtitle: `${ap.requesterName} · ${ap.department}`,
          amountVnd: ap.amountVnd,
          statusLabel: ap.status,
          moduleId: 'approvals',
          moduleLabel: 'Phê duyệt',
          detail: { type: 'approval', id: ap.id },
          score: score + 6,
        });
      }
    }

    for (const doc of state.esignDocs || []) {
      const score = matchViQuery(q, doc.code, doc.title, doc.counterpartyName, doc.status);
      if (score > 0) {
        hits.push({
          key: `esg-${doc.id}`,
          domain: 'governance',
          typeLabel: 'Ký điện tử',
          code: doc.code,
          title: doc.title,
          subtitle: `Đối tác: ${doc.counterpartyName}`,
          statusLabel: doc.status,
          moduleId: 'esign',
          moduleLabel: 'Ký số điện tử',
          detail: { type: 'esign', id: doc.id },
          score: score + 5,
        });
      }
    }
  }

  // 8. Ops: Manufacturing Orders, Maintenance, Workspace Docs
  if (allow('ops')) {
    for (const mo of state.manufacturingOrders || []) {
      const score = matchViQuery(q, mo.code, mo.productName, mo.assignee, mo.status);
      if (score > 0) {
        hits.push({
          key: `mo-${mo.id}`,
          domain: 'ops',
          typeLabel: 'Lệnh SX MRP',
          code: mo.code,
          title: mo.productName,
          subtitle: `Phụ trách: ${mo.assignee}`,
          statusLabel: mo.status,
          moduleId: 'mrp_qc',
          moduleLabel: 'Sản xuất MRP',
          detail: { type: 'mo', id: mo.id },
          score: score + 4,
        });
      }
    }

    for (const mr of state.maintenanceRequests || []) {
      const score = matchViQuery(q, mr.code, mr.equipmentName, mr.issueSummary, mr.technician, mr.stage);
      if (score > 0) {
        hits.push({
          key: `mr-${mr.id}`,
          domain: 'ops',
          typeLabel: 'Bảo dưỡng',
          code: mr.code,
          title: mr.equipmentName,
          subtitle: mr.issueSummary,
          statusLabel: mr.stage,
          dateLabel: mr.scheduledDate,
          moduleId: 'maintenance',
          moduleLabel: 'Bảo dưỡng',
          detail: { type: 'maintenance', id: mr.id },
          score: score + 3,
        });
      }
    }

    for (const wd of state.workspaceDocs || []) {
      const score = matchViQuery(q, wd.title, wd.folder, wd.fileType);
      if (score > 0) {
        hits.push({
          key: `doc-${wd.id}`,
          domain: 'ops',
          typeLabel: 'Tài liệu',
          code: (wd.fileType || 'DOC').toUpperCase(),
          title: wd.title,
          subtitle: wd.folder || 'Kho tài liệu số',
          moduleId: 'docs_sheets_esg',
          moduleLabel: 'Tài liệu & ESG',
          score: score + 2,
        });
      }
    }
  }

  hits.sort((a, b) => b.score - a.score);
  return hits.slice(0, limit);
}

/**
 * Export Universal Search results as a UTF-8 BOM CSV file (opens Vietnamese cleanly in Excel).
 */
export function exportErpSearchHitsCsv(hits: ErpUniversalSearchHit[], queryLabel: string): void {
  const esc = (v: unknown) => {
    const s = String(v ?? '').replace(/"/g, '""');
    return `"${s}"`;
  };
  const header = ['Loại chứng từ', 'Mã', 'Tiêu đề', 'Chi tiết', 'Giá trị (VNĐ)', 'Trạng thái', 'Phân hệ'];
  const rows = hits.map((h) =>
    [
      h.typeLabel,
      h.code,
      h.title,
      h.subtitle,
      typeof h.amountVnd === 'number' ? Math.round(h.amountVnd) : '',
      h.statusLabel || '',
      h.moduleLabel,
    ]
      .map(esc)
      .join(',')
  );
  const csv = '\uFEFF' + [header.map(esc).join(','), ...rows].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = normalizeViSearch(queryLabel || 'tat-ca').replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'tat-ca';
  a.href = url;
  a.download = `NEXO-ERP-TraCuu-${slug}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
