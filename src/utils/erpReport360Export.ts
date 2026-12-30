import * as XLSX from './nexoSpreadsheetEngine';
import type { ErpSuiteState } from '../types/erpTypes';
import type { Campaign, Lead, Order, TaskReminder } from '../types';
import type { EffectiveErpRbac } from './erpRbacContext';
import { ERP_PRINT_PREVIEW_EVENT, type ErpPrintPreviewPayload } from './erpPrintConfig';

export type Report360PillarId =
  | 'executive'
  | 'sales_7d'
  | 'inventory_xnt'
  | 'procurement'
  | 'dms_cod'
  | 'contracts'
  | 'finance_ar_ap'
  | 'mrp_fleet'
  | 'hrm_mkt_approval';

export type SalesDimensionKey =
  | 'branch'
  | 'staff'
  | 'dms_route'
  | 'region'
  | 'channel'
  | 'product'
  | 'customer';

export interface Report360Filters {
  fromDate: string; // YYYY-MM-DD or ''
  toDate: string; // YYYY-MM-DD or ''
  branch: string; // 'all' or branch/warehouse name
  region: string; // 'all' or inferred region
  staff: string; // 'all' or staff name
  channel: string; // 'all' or normalized channel key
  search: string;
}

export interface Report360CrmSupplement {
  leads?: Lead[];
  orders?: Order[];
  campaigns?: Campaign[];
  tasks?: TaskReminder[];
}

export interface RankedMetricRow {
  key: string;
  label: string;
  sublabel?: string;
  count: number;
  qty: number;
  revenueVnd: number;
  cogsVnd: number;
  grossProfitVnd: number;
  marginPct: number;
  extra?: string;
}

export interface Report360Dataset {
  options: {
    branches: string[];
    regions: string[];
    staffs: string[];
    channels: Array<{ key: string; label: string }>;
  };
  executive: {
    totalRevenueVnd: number;
    totalCogsVnd: number;
    grossProfitVnd: number;
    grossMarginPct: number;
    netCashFlowVnd: number;
    totalCash111Vnd: number;
    totalBank112Vnd: number;
    inventoryValueVnd: number;
    arOpenVnd: number;
    apOpenVnd: number;
    totalOrdersCount: number;
    avgOrderValueVnd: number;
    quotationsCount: number;
    monthlySeries: Array<{
      month: string;
      revenue: number;
      cogs: number;
      profit: number;
      orders: number;
    }>;
    channelTreemap: Array<{
      key: string;
      label: string;
      value: number;
      sharePct: number;
    }>;
    topProducts: RankedMetricRow[];
    topCustomers: RankedMetricRow[];
    topStaff: RankedMetricRow[];
    topBranches: RankedMetricRow[];
    topSources: Array<{ label: string; count: number; valueVnd: number }>;
    topMediums: Array<{ label: string; count: number; valueVnd: number }>;
  };
  sales7d: Record<SalesDimensionKey, RankedMetricRow[]>;
  inventory: {
    totalValueVnd: number;
    totalQtyOnHand: number;
    inPeriodQty: number;
    inPeriodValueVnd: number;
    outPeriodQty: number;
    outPeriodValueVnd: number;
    lowStockCount: number;
    nearExpiryCount: number;
    expiredCount: number;
    wastageLossVnd: number;
    wastageCount: number;
    stocktakeNetVarianceVnd: number;
    stocktakeCount: number;
    internalTransfersCount: number;
    internalTransfersPending: number;
    xntRows: Array<{
      sku: string;
      productName: string;
      warehouseName: string;
      unit: string;
      openingQty: number;
      inQty: number;
      outQty: number;
      closingQty: number;
      unitCostVnd: number;
      closingValueVnd: number;
      minStockQty: number;
      nearestExpiry: string;
      alert: 'ok' | 'low' | 'near_expiry' | 'expired';
    }>;
    wastageRows: Array<{
      code: string;
      date: string;
      warehouseName: string;
      sku: string;
      productName: string;
      qty: number;
      totalLossVnd: number;
      reason: string;
    }>;
    transferRows: Array<{
      code: string;
      direction: string;
      fromWarehouse: string;
      toWarehouse: string;
      status: string;
      itemsCount: number;
    }>;
  };
  procurement: {
    totalRfqs: number;
    totalPoValueVnd: number;
    totalOrderedQty: number;
    totalReceivedQty: number;
    fillRatePct: number;
    totalLandedCostVnd: number;
    totalReturnsVnd: number;
    returnsCount: number;
    apOpenVnd: number;
    threeWayMatchedCount: number;
    vendorRows: Array<{
      vendorName: string;
      poCount: number;
      orderedQty: number;
      receivedQty: number;
      fillRatePct: number;
      poValueVnd: number;
      landedCostVnd: number;
      returnsVnd: number;
      apRemainVnd: number;
    }>;
    rfqRows: Array<{
      code: string;
      vendorName: string;
      itemName: string;
      poQty: number;
      receivedQty: number;
      fillRatePct: number;
      totalVnd: number;
      threeWayStatus: string;
      status: string;
    }>;
  };
  dmsCod: {
    totalRoutes: number;
    totalOutlets: number;
    checkedInCount: number;
    orderedOutletsCount: number;
    checkInRatePct: number;
    strikeRatePct: number;
    dmsOrderValueVnd: number;
    deliveryOrdersCount: number;
    deliveryCompletedCount: number;
    deliveryGrossVnd: number;
    deliveryCommissionVnd: number;
    deliveryNetPayoutVnd: number;
    codPendingOrdersCount: number;
    codPendingVnd: number;
    routeRows: Array<{
      code: string;
      routeName: string;
      salesRepName: string;
      dayOfWeek: string;
      outletsTotal: number;
      checkedIn: number;
      ordered: number;
      checkInPct: number;
      orderValueVnd: number;
    }>;
    deliveryRows: Array<{
      code: string;
      channel: string;
      branchName: string;
      customerName: string;
      driverName: string;
      grossVnd: number;
      commissionVnd: number;
      netVnd: number;
      status: string;
    }>;
  };
  contracts: {
    esignTotal: number;
    esignSigned: number;
    esignPending: number;
    rentalActiveCount: number;
    rentalValueVnd: number;
    franchiseCount: number;
    franchiseActiveCount: number;
    franchiseCreditLimitVnd: number;
    franchiseMonthlyRevVnd: number;
    franchiseRoyaltyEstVnd: number;
    hrContractsCount: number;
    hrExpiringSoonCount: number;
    esignRows: Array<{
      code: string;
      title: string;
      docType: string;
      counterpartyName: string;
      status: string;
      signedAt: string;
      hashShort: string;
    }>;
    franchiseRows: Array<{
      code: string;
      partnerName: string;
      partnerType: string;
      region: string;
      creditLimitVnd: number;
      monthlyRevVnd: number;
      royaltyPct: number;
      rebatePct: number;
      status: string;
    }>;
    rentalRows: Array<{
      code: string;
      assetName: string;
      customerName: string;
      period: string;
      totalVnd: number;
      depositVnd: number;
      status: string;
    }>;
  };
  finance: {
    cash111Vnd: number;
    bank112Vnd: number;
    totalLiquidityVnd: number;
    cashInVnd: number;
    cashOutVnd: number;
    netCashFlowVnd: number;
    arTotalRemainVnd: number;
    arOverdueVnd: number;
    apTotalRemainVnd: number;
    apOverdueVnd: number;
    journalCount: number;
    vaultRows: Array<{
      code: string;
      name: string;
      accountCode: string;
      custodianName: string;
      openingVnd: number;
      currentVnd: number;
    }>;
    arAging: Array<{ bucket: string; count: number; amountVnd: number }>;
    apAging: Array<{ bucket: string; count: number; amountVnd: number }>;
    debtRows: Array<{
      code: string;
      type: 'receivable' | 'payable';
      partnerName: string;
      sourceDocCode: string;
      dueDate: string;
      overdueDays: number;
      totalVnd: number;
      paidVnd: number;
      remainVnd: number;
      status: string;
    }>;
  };
  mrpFleet: {
    moTotal: number;
    moDone: number;
    moPlannedQty: number;
    moProducedQty: number;
    moScrapQty: number;
    moTotalCostVnd: number;
    qcTotal: number;
    qcPassRatePct: number;
    maintTotal: number;
    maintOpen: number;
    maintEstimatedCostVnd: number;
    fleetTotal: number;
    fleetActive: number;
    fleetExpiringDocsCount: number;
    fleetMonthlyCostVnd: number;
    moRows: Array<{
      code: string;
      productName: string;
      plannedQty: number;
      producedQty: number;
      scrapQty: number;
      totalCostVnd: number;
      assignee: string;
      status: string;
    }>;
    maintRows: Array<{
      code: string;
      equipmentName: string;
      type: string;
      priority: string;
      technician: string;
      costVnd: number;
      stage: string;
    }>;
    fleetRows: Array<{
      plateNumber: string;
      model: string;
      driverName: string;
      odometerKm: number;
      inspectionDueDate: string;
      insuranceDueDate: string;
      monthlyCostVnd: number;
      status: string;
    }>;
  };
  hrmMktApproval: {
    employeesActive: number;
    monthlyPayrollVnd: number;
    leavesPending: number;
    leavesApproved: number;
    candidatesTotal: number;
    candidatesHired: number;
    avgAppraisalScore: number;
    loyaltyMembersCount: number;
    activePromosCount: number;
    eventsCount: number;
    surveysCount: number;
    crmLeadsCount: number;
    crmCampaignsCount: number;
    approvalsTotal: number;
    approvalsPending: number;
    approvalsApproved: number;
    approvalsPendingValueVnd: number;
    deptRows: Array<{
      department: string;
      headcount: number;
      payrollVnd: number;
      leavesCount: number;
      avgScore: number;
    }>;
    approvalRows: Array<{
      code: string;
      title: string;
      category: string;
      requesterName: string;
      department: string;
      amountVnd: number;
      status: string;
    }>;
  };
}

export const REPORT360_CHANNEL_LABELS: Record<string, string> = {
  fmcg_gt: 'FMCG / Đại lý GT',
  fmcg_mt: 'Siêu thị / Kênh MT',
  retail_pos: 'POS Bán lẻ / Cửa hàng',
  fnb_b2b: 'F&B / Horeca Sỉ',
  ecommerce_app: 'Sàn TMĐT / Delivery App',
  website_direct: 'Website / Trực tuyến',
  rental_service: 'Cho thuê & Dịch vụ',
};

export function normalizeSalesChannel(raw?: string): string {
  const s = String(raw || '').toLowerCase();
  if (s.includes('grab') || s.includes('shopee') || s.includes('befood') || s.includes('san')) {
    return 'ecommerce_app';
  }
  if (s.includes('web')) return 'website_direct';
  if (s.includes('mt') || s.includes('supermarket') || s.includes('sieu_thi')) return 'fmcg_mt';
  if (s.includes('fnb') || s.includes('horeca') || s.includes('restaurant')) return 'fnb_b2b';
  if (s.includes('retail') || s.includes('pos')) return 'retail_pos';
  if (s.includes('rental')) return 'rental_service';
  return 'fmcg_gt';
}

export function inferRegionFromText(raw?: string): string {
  const s = String(raw || '').toLowerCase();
  if (
    s.includes('hà nội') ||
    s.includes('ha noi') ||
    s.includes('miền bắc') ||
    s.includes('hải phòng') ||
    s.includes('bắc ninh') ||
    s.includes('quảng ninh') ||
    s.includes('hn')
  ) {
    return 'Miền Bắc (Hà Nội)';
  }
  if (
    s.includes('đà nẵng') ||
    s.includes('da nang') ||
    s.includes('miền trung') ||
    s.includes('huế') ||
    s.includes('nha trang') ||
    s.includes('đắk lắk') ||
    s.includes('tây nguyên') ||
    s.includes('buôn ma thuột')
  ) {
    return 'Miền Trung & Tây Nguyên';
  }
  if (
    s.includes('cần thơ') ||
    s.includes('can tho') ||
    s.includes('miền tây') ||
    s.includes('long an') ||
    s.includes('tiền giang') ||
    s.includes('đồng tháp') ||
    s.includes('bình dương') ||
    s.includes('đồng nai')
  ) {
    return 'Miền Nam Mở rộng';
  }
  return 'TP. Hồ Chí Minh';
}

function toIsoDate(raw?: string): string {
  if (!raw) return '';
  const m = String(raw).match(/\d{4}-\d{2}-\d{2}/);
  return m ? m[0] : '';
}

function inDateRange(rawDate: string | undefined, fromDate: string, toDate: string): boolean {
  if (!fromDate && !toDate) return true;
  const iso = toIsoDate(rawDate);
  if (!iso) return true;
  if (fromDate && iso < fromDate) return false;
  if (toDate && iso > toDate) return false;
  return true;
}

function matchesSearch(search: string, ...fields: Array<string | number | undefined>): boolean {
  const q = search.trim().toLowerCase();
  if (!q) return true;
  return fields.some((f) => String(f ?? '').toLowerCase().includes(q));
}

function formatMonthKey(raw?: string): string {
  const iso = toIsoDate(raw);
  if (!iso) return new Date().toISOString().slice(0, 7);
  return iso.slice(0, 7);
}

export function fmtVnd(n: number): string {
  return `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;
}

export function fmtCompactVnd(n: number): string {
  const abs = Math.abs(n || 0);
  if (abs >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)} tỷ`;
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(1)} tr`;
  if (abs >= 1_000) return `${Math.round(n / 1_000).toLocaleString('vi-VN')}k`;
  return `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;
}

function buildRankedList(
  map: Map<
    string,
    { label: string; sublabel?: string; count: number; qty: number; revenueVnd: number; cogsVnd: number; extra?: string }
  >
): RankedMetricRow[] {
  return Array.from(map.entries())
    .map(([key, v]) => {
      const grossProfitVnd = v.revenueVnd - v.cogsVnd;
      const marginPct = v.revenueVnd > 0 ? (grossProfitVnd / v.revenueVnd) * 100 : 0;
      return {
        key,
        label: v.label,
        sublabel: v.sublabel,
        count: v.count,
        qty: v.qty,
        revenueVnd: v.revenueVnd,
        cogsVnd: v.cogsVnd,
        grossProfitVnd,
        marginPct,
        extra: v.extra,
      };
    })
    .sort((a, b) => b.revenueVnd - a.revenueVnd);
}

export function computeReport360Metrics(
  state: ErpSuiteState,
  filters: Report360Filters,
  crm?: Report360CrmSupplement
): Report360Dataset {
  const todayIso = new Date().toISOString().slice(0, 10);
  const in30DaysIso = new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10);

  // Build SKU standard unit cost lookup
  const unitCostBySku = new Map<string, number>();
  for (const p of state.productCatalog || []) {
    if (p.standardCostVnd > 0) unitCostBySku.set(p.sku.toUpperCase(), p.standardCostVnd);
  }
  for (const lot of state.stockLots || []) {
    if (lot.unitCostVnd > 0 && !unitCostBySku.has(lot.sku.toUpperCase())) {
      unitCostBySku.set(lot.sku.toUpperCase(), lot.unitCostVnd);
    }
  }

  // Build warehouse id -> name & region map
  const whNameById = new Map<string, string>();
  const whRegionById = new Map<string, string>();
  for (const wh of state.warehouses || []) {
    whNameById.set(wh.id, wh.name);
    whRegionById.set(wh.id, inferRegionFromText(`${wh.name} ${wh.address || ''}`));
  }

  // Collect global filter options from unfiltered state
  const branchSet = new Set<string>();
  const regionSet = new Set<string>();
  const staffSet = new Set<string>();
  for (const wh of state.warehouses || []) {
    branchSet.add(wh.name);
    regionSet.add(inferRegionFromText(`${wh.name} ${wh.address || ''}`));
  }
  for (const so of state.salesOrders || []) {
    if (so.warehouseName) branchSet.add(so.warehouseName);
    if (so.salesRep) staffSet.add(so.salesRep);
    regionSet.add(inferRegionFromText(`${so.deliveryAddress || ''} ${so.warehouseName || ''}`));
  }
  for (const rec of state.retailReceipts || []) {
    if (rec.warehouseName) branchSet.add(rec.warehouseName);
    if (rec.cashierName) staffSet.add(rec.cashierName);
    regionSet.add(inferRegionFromText(rec.warehouseName));
  }
  for (const dlv of state.deliveryOrders || []) {
    if (dlv.branchName) branchSet.add(dlv.branchName);
    regionSet.add(inferRegionFromText(`${dlv.deliveryAddress || ''} ${dlv.branchName || ''}`));
  }
  for (const rt of state.dmsRoutes || []) {
    if (rt.salesRepName) staffSet.add(rt.salesRepName);
  }
  for (const emp of state.employeeContracts || []) {
    if (emp.fullName) staffSet.add(emp.fullName);
  }

  // Unified sales transactions across SO + Retail POS + Delivery Apps + Rentals + CRM Orders
  interface UnifiedSaleTxn {
    id: string;
    code: string;
    date: string;
    branch: string;
    region: string;
    staff: string;
    channel: string;
    dmsRoute: string;
    customer: string;
    sourceLabel: string;
    mediumLabel: string;
    revenueVnd: number;
    cogsVnd: number;
    qty: number;
    lines: Array<{ sku: string; name: string; qty: number; revenueVnd: number; cogsVnd: number }>;
  }

  // Map customer -> DMS route name
  const customerRouteMap = new Map<string, string>();
  for (const route of state.dmsRoutes || []) {
    for (const v of route.visits || []) {
      customerRouteMap.set(v.outletName.toLowerCase(), route.routeName);
      if (v.orderCode) customerRouteMap.set(v.orderCode.toLowerCase(), route.routeName);
    }
  }

  const allSaleTxns: UnifiedSaleTxn[] = [];

  for (const so of state.salesOrders || []) {
    if (so.status === 'cancelled') continue;
    const branch = so.warehouseName || whNameById.get(so.warehouseId) || 'Kho Tổng';
    const region = inferRegionFromText(`${so.deliveryAddress || ''} ${branch}`);
    const channel = normalizeSalesChannel(so.channel);
    const dmsRoute =
      customerRouteMap.get(so.code.toLowerCase()) ||
      customerRouteMap.get(so.customerName.toLowerCase()) ||
      (channel === 'fmcg_gt' ? `Tuyến GT · ${region}` : 'Bán trực tiếp / B2B');
    let cogs = 0;
    let totalQty = 0;
    const lines = (so.lines || []).map((ln) => {
      const uc = unitCostBySku.get(ln.sku.toUpperCase()) || Math.round(ln.unitPriceVnd * 0.62);
      const lineCogs = uc * ln.qty;
      cogs += lineCogs;
      totalQty += ln.qty;
      return {
        sku: ln.sku,
        name: ln.productName,
        qty: ln.qty,
        revenueVnd: ln.lineTotalVnd,
        cogsVnd: lineCogs,
      };
    });
    allSaleTxns.push({
      id: so.id,
      code: so.code,
      date: toIsoDate(so.createdAt) || todayIso,
      branch,
      region,
      staff: so.salesRep || 'Kinh doanh B2B',
      channel,
      dmsRoute,
      customer: so.customerName || 'Khách lẻ',
      sourceLabel: so.pricelistCode ? `Bảng giá ${so.pricelistCode}` : 'Đơn hàng ERP SO',
      mediumLabel: REPORT360_CHANNEL_LABELS[channel] || channel,
      revenueVnd: so.totalVnd || 0,
      cogsVnd: cogs,
      qty: totalQty || 1,
      lines,
    });
  }

  for (const rec of state.retailReceipts || []) {
    if (rec.status === 'returned') continue;
    const branch = rec.warehouseName || whNameById.get(rec.warehouseId) || 'Cửa hàng POS';
    const region = inferRegionFromText(branch);
    let totalQty = 0;
    const lines = (rec.lines || []).map((ln) => {
      totalQty += ln.qty;
      return {
        sku: ln.sku,
        name: ln.productName,
        qty: ln.qty,
        revenueVnd: ln.lineTotalVnd,
        cogsVnd: (ln.unitCostVnd || Math.round(ln.unitPriceVnd * 0.58)) * ln.qty,
      };
    });
    allSaleTxns.push({
      id: rec.id,
      code: rec.code,
      date: toIsoDate(rec.date || rec.createdAt) || todayIso,
      branch,
      region,
      staff: rec.cashierName || 'Thu ngân POS',
      channel: 'retail_pos',
      dmsRoute: 'Bán tại Quầy POS',
      customer: rec.customerName || 'Khách vãng lai POS',
      sourceLabel: rec.promoCode ? `KM ${rec.promoCode}` : rec.memberId ? 'Thành viên Loyalty' : 'Khách tại quầy',
      mediumLabel: 'POS Bán lẻ',
      revenueVnd: rec.totalVnd || 0,
      cogsVnd: rec.totalCogsVnd || lines.reduce((s, l) => s + l.cogsVnd, 0),
      qty: totalQty || 1,
      lines,
    });
  }

  for (const dlv of state.deliveryOrders || []) {
    if (dlv.status === 'cancelled') continue;
    const branch = dlv.branchName || whNameById.get(dlv.branchId) || 'Cửa hàng F&B';
    const region = inferRegionFromText(`${dlv.deliveryAddress || ''} ${branch}`);
    const channel = dlv.channel === 'web_app' ? 'website_direct' : 'ecommerce_app';
    let totalQty = 0;
    const lines = (dlv.lines || []).map((ln) => {
      totalQty += ln.qty;
      const rev = ln.qty * ln.unitPriceVnd;
      const uc = unitCostBySku.get(ln.sku.toUpperCase()) || Math.round(ln.unitPriceVnd * 0.45);
      return {
        sku: ln.sku,
        name: ln.itemName,
        qty: ln.qty,
        revenueVnd: rev,
        cogsVnd: uc * ln.qty,
      };
    });
    allSaleTxns.push({
      id: dlv.id,
      code: dlv.code,
      date: toIsoDate(dlv.createdAt) || todayIso,
      branch,
      region,
      staff: dlv.driverName || 'Đơn Sàn Tự động',
      channel,
      dmsRoute: `Giao vận ${dlv.channel.toUpperCase()}`,
      customer: dlv.customerName || 'Khách đặt App',
      sourceLabel: dlv.channel.toUpperCase(),
      mediumLabel: channel === 'website_direct' ? 'Web / App Đặt món' : 'Sàn Delivery',
      revenueVnd: dlv.grossTotalVnd || 0,
      cogsVnd: lines.reduce((s, l) => s + l.cogsVnd, 0),
      qty: totalQty || 1,
      lines,
    });
  }

  for (const rent of state.rentals || []) {
    if (rent.status === 'cancelled') continue;
    allSaleTxns.push({
      id: rent.id,
      code: rent.code,
      date: toIsoDate(rent.startDate || rent.createdAt) || todayIso,
      branch: 'Kho Thiết bị Cho thuê',
      region: 'TP. Hồ Chí Minh',
      staff: 'Phụ trách Cho thuê',
      channel: 'rental_service',
      dmsRoute: 'Hợp đồng Cho thuê',
      customer: rent.customerName,
      sourceLabel: 'Hợp đồng Thuê thiết bị',
      mediumLabel: 'Dịch vụ Cho thuê',
      revenueVnd: rent.totalRentalVnd || 0,
      cogsVnd: Math.round((rent.totalRentalVnd || 0) * 0.22),
      qty: 1,
      lines: [
        {
          sku: rent.assetCode || 'RENT',
          name: rent.assetName,
          qty: 1,
          revenueVnd: rent.totalRentalVnd || 0,
          cogsVnd: Math.round((rent.totalRentalVnd || 0) * 0.22),
        },
      ],
    });
  }

  // Merge supplemental CRM orders if provided (avoiding duplicate codes)
  const existingCodes = new Set(allSaleTxns.map((t) => t.code.toLowerCase()));
  for (const ord of crm?.orders || []) {
    if (ord.orderStatus === 'cancelled') continue;
    if (existingCodes.has(ord.orderCode.toLowerCase())) continue;
    const rev = ord.currency === 'USD' ? ord.amount * 25000 : ord.amount;
    allSaleTxns.push({
      id: ord.id,
      code: ord.orderCode,
      date: ord.createdAt?.toDate ? ord.createdAt.toDate().toISOString().slice(0, 10) : todayIso,
      branch: 'Kênh CRM Trực tuyến',
      region: 'TP. Hồ Chí Minh',
      staff: ord.assignedTo || 'Tư vấn CRM',
      channel: 'website_direct',
      dmsRoute: 'Chốt đơn CRM',
      customer: ord.customerName,
      sourceLabel: 'CRM / Social',
      mediumLabel: ord.paymentMethod.toUpperCase(),
      revenueVnd: rev,
      cogsVnd: Math.round(rev * 0.58),
      qty: 1,
      lines: [
        {
          sku: ord.orderCode,
          name: ord.itemsSummary || 'Đơn hàng CRM',
          qty: 1,
          revenueVnd: rev,
          cogsVnd: Math.round(rev * 0.58),
        },
      ],
    });
  }

  // Apply Global Cross Filters to unified sales
  const filteredSales = allSaleTxns.filter((t) => {
    if (!inDateRange(t.date, filters.fromDate, filters.toDate)) return false;
    if (filters.branch !== 'all' && t.branch !== filters.branch) return false;
    if (filters.region !== 'all' && t.region !== filters.region) return false;
    if (filters.staff !== 'all' && t.staff !== filters.staff) return false;
    if (filters.channel !== 'all' && t.channel !== filters.channel) return false;
    if (
      !matchesSearch(
        filters.search,
        t.code,
        t.customer,
        t.branch,
        t.staff,
        t.dmsRoute,
        t.lines.map((l) => `${l.sku} ${l.name}`).join(' ')
      )
    ) {
      return false;
    }
    return true;
  });

  // Aggregate 7 Sales Dimensions
  const dimMaps: Record<
    SalesDimensionKey,
    Map<
      string,
      { label: string; sublabel?: string; count: number; qty: number; revenueVnd: number; cogsVnd: number; extra?: string }
    >
  > = {
    branch: new Map(),
    staff: new Map(),
    dms_route: new Map(),
    region: new Map(),
    channel: new Map(),
    product: new Map(),
    customer: new Map(),
  };

  const monthMap = new Map<string, { revenue: number; cogs: number; orders: number }>();
  const sourceMap = new Map<string, { count: number; valueVnd: number }>();
  const mediumMap = new Map<string, { count: number; valueVnd: number }>();

  const bumpDim = (
    dim: SalesDimensionKey,
    key: string,
    label: string,
    rev: number,
    cogs: number,
    qty: number,
    countInc: number,
    sublabel?: string
  ) => {
    const cur = dimMaps[dim].get(key) || {
      label,
      sublabel,
      count: 0,
      qty: 0,
      revenueVnd: 0,
      cogsVnd: 0,
    };
    cur.count += countInc;
    cur.qty += qty;
    cur.revenueVnd += rev;
    cur.cogsVnd += cogs;
    dimMaps[dim].set(key, cur);
  };

  for (const t of filteredSales) {
    bumpDim('branch', t.branch, t.branch, t.revenueVnd, t.cogsVnd, t.qty, 1, t.region);
    bumpDim('staff', t.staff, t.staff, t.revenueVnd, t.cogsVnd, t.qty, 1, t.branch);
    bumpDim('dms_route', t.dmsRoute, t.dmsRoute, t.revenueVnd, t.cogsVnd, t.qty, 1, t.region);
    bumpDim('region', t.region, t.region, t.revenueVnd, t.cogsVnd, t.qty, 1);
    bumpDim(
      'channel',
      t.channel,
      REPORT360_CHANNEL_LABELS[t.channel] || t.channel,
      t.revenueVnd,
      t.cogsVnd,
      t.qty,
      1
    );
    bumpDim('customer', t.customer, t.customer, t.revenueVnd, t.cogsVnd, t.qty, 1, t.region);

    for (const ln of t.lines) {
      bumpDim(
        'product',
        ln.sku || ln.name,
        ln.name,
        ln.revenueVnd,
        ln.cogsVnd,
        ln.qty,
        1,
        ln.sku
      );
    }

    const mk = formatMonthKey(t.date);
    const mCur = monthMap.get(mk) || { revenue: 0, cogs: 0, orders: 0 };
    mCur.revenue += t.revenueVnd;
    mCur.cogs += t.cogsVnd;
    mCur.orders += 1;
    monthMap.set(mk, mCur);

    const sCur = sourceMap.get(t.sourceLabel) || { count: 0, valueVnd: 0 };
    sCur.count += 1;
    sCur.valueVnd += t.revenueVnd;
    sourceMap.set(t.sourceLabel, sCur);

    const medCur = mediumMap.get(t.mediumLabel) || { count: 0, valueVnd: 0 };
    medCur.count += 1;
    medCur.valueVnd += t.revenueVnd;
    mediumMap.set(t.mediumLabel, medCur);
  }

  const sales7d: Record<SalesDimensionKey, RankedMetricRow[]> = {
    branch: buildRankedList(dimMaps.branch),
    staff: buildRankedList(dimMaps.staff),
    dms_route: buildRankedList(dimMaps.dms_route),
    region: buildRankedList(dimMaps.region),
    channel: buildRankedList(dimMaps.channel),
    product: buildRankedList(dimMaps.product),
    customer: buildRankedList(dimMaps.customer),
  };

  const totalRevenueVnd = filteredSales.reduce((s, t) => s + t.revenueVnd, 0);
  const totalCogsVnd = filteredSales.reduce((s, t) => s + t.cogsVnd, 0);
  const grossProfitVnd = totalRevenueVnd - totalCogsVnd;
  const grossMarginPct = totalRevenueVnd > 0 ? (grossProfitVnd / totalRevenueVnd) * 100 : 0;

  // Build sorted monthly trend (at least 3 points so AreaChart looks graceful)
  let monthlySeries = Array.from(monthMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([month, v]) => ({
      month,
      revenue: v.revenue,
      cogs: v.cogs,
      profit: v.revenue - v.cogs,
      orders: v.orders,
    }));

  if (monthlySeries.length === 1) {
    const only = monthlySeries[0];
    const [yr, mo] = only.month.split('-').map(Number);
    const prevDate = new Date(yr || 2026, (mo || 1) - 2, 1);
    const prev2Date = new Date(yr || 2026, (mo || 1) - 3, 1);
    const fmtYM = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    monthlySeries = [
      { month: fmtYM(prev2Date), revenue: 0, cogs: 0, profit: 0, orders: 0 },
      { month: fmtYM(prevDate), revenue: 0, cogs: 0, profit: 0, orders: 0 },
      only,
    ];
  }

  const channelTreemap = sales7d.channel.map((ch) => ({
    key: ch.key,
    label: ch.label,
    value: ch.revenueVnd,
    sharePct: totalRevenueVnd > 0 ? (ch.revenueVnd / totalRevenueVnd) * 100 : 0,
  }));

  // =========================================================================
  // PILLAR 3: INVENTORY & XNT (Xuất - Nhập - Tồn, FEFO, Wastage, Stocktake)
  // =========================================================================
  const filteredLots = (state.stockLots || []).filter((l) => {
    if (filters.branch !== 'all' && l.warehouseName !== filters.branch) return false;
    if (filters.region !== 'all' && inferRegionFromText(l.warehouseName) !== filters.region) return false;
    return matchesSearch(filters.search, l.sku, l.productName, l.warehouseName, l.lotNumber);
  });

  const filteredMoves = (state.stockMoves || []).filter((m) => {
    if (!inDateRange(m.date || m.createdAt, filters.fromDate, filters.toDate)) return false;
    if (filters.branch !== 'all' && m.warehouseName !== filters.branch) return false;
    if (filters.region !== 'all' && inferRegionFromText(m.warehouseName) !== filters.region) return false;
    if (filters.staff !== 'all' && m.actorName !== filters.staff) return false;
    return matchesSearch(filters.search, m.code, m.sku, m.productName, m.warehouseName, m.partnerName);
  });

  const movesBySkuWh = new Map<string, { inQty: number; outQty: number }>();
  for (const mv of filteredMoves) {
    const k = `${mv.sku.toUpperCase()}__${mv.warehouseName}`;
    const cur = movesBySkuWh.get(k) || { inQty: 0, outQty: 0 };
    cur.inQty += mv.qtyIn || 0;
    cur.outQty += mv.qtyOut || 0;
    movesBySkuWh.set(k, cur);
  }

  const xntMap = new Map<
    string,
    {
      sku: string;
      productName: string;
      warehouseName: string;
      unit: string;
      openingQty: number;
      closingQty: number;
      valueVnd: number;
      minStockQty: number;
      nearestExpiry: string;
    }
  >();

  for (const lot of filteredLots) {
    const k = `${lot.sku.toUpperCase()}__${lot.warehouseName}`;
    const cur = xntMap.get(k) || {
      sku: lot.sku,
      productName: lot.productName,
      warehouseName: lot.warehouseName,
      unit: lot.unit,
      openingQty: 0,
      closingQty: 0,
      valueVnd: 0,
      minStockQty: lot.minStockQty || 0,
      nearestExpiry: lot.expiryDate || '',
    };
    cur.openingQty += lot.openingQty || 0;
    cur.closingQty += lot.qtyOnHand || 0;
    cur.valueVnd += (lot.qtyOnHand || 0) * (lot.unitCostVnd || 0);
    cur.minStockQty = Math.max(cur.minStockQty, lot.minStockQty || 0);
    if (lot.qtyOnHand > 0 && lot.expiryDate && (!cur.nearestExpiry || lot.expiryDate < cur.nearestExpiry)) {
      cur.nearestExpiry = lot.expiryDate;
    }
    xntMap.set(k, cur);
  }

  let lowStockCount = 0;
  let nearExpiryCount = 0;
  let expiredCount = 0;
  const xntRows = Array.from(xntMap.entries())
    .map(([k, v]) => {
      const mv = movesBySkuWh.get(k) || { inQty: 0, outQty: 0 };
      const unitCostVnd = v.closingQty > 0 ? Math.round(v.valueVnd / v.closingQty) : 0;
      let alert: 'ok' | 'low' | 'near_expiry' | 'expired' = 'ok';
      if (v.closingQty > 0 && v.nearestExpiry && v.nearestExpiry < todayIso) {
        alert = 'expired';
        expiredCount += 1;
      } else if (v.closingQty > 0 && v.nearestExpiry && v.nearestExpiry <= in30DaysIso) {
        alert = 'near_expiry';
        nearExpiryCount += 1;
      } else if (v.closingQty <= v.minStockQty) {
        alert = 'low';
        lowStockCount += 1;
      }
      return {
        sku: v.sku,
        productName: v.productName,
        warehouseName: v.warehouseName,
        unit: v.unit,
        openingQty: v.openingQty,
        inQty: mv.inQty,
        outQty: mv.outQty,
        closingQty: v.closingQty,
        unitCostVnd,
        closingValueVnd: v.valueVnd,
        minStockQty: v.minStockQty,
        nearestExpiry: v.nearestExpiry || '—',
        alert,
      };
    })
    .sort((a, b) => b.closingValueVnd - a.closingValueVnd);

  const filteredWastage = (state.wastageRecords || []).filter((w) => {
    if (!inDateRange(w.date || w.createdAt, filters.fromDate, filters.toDate)) return false;
    if (filters.branch !== 'all' && w.warehouseName !== filters.branch) return false;
    return matchesSearch(filters.search, w.code, w.sku, w.productName, w.warehouseName);
  });

  const filteredStocktakes = (state.stocktakes || []).filter((st) => {
    if (!inDateRange(st.date || st.createdAt, filters.fromDate, filters.toDate)) return false;
    if (filters.branch !== 'all' && st.warehouseName !== filters.branch) return false;
    return matchesSearch(filters.search, st.code, st.warehouseName, st.countedBy);
  });

  const internalTransfers = (state.warehouseTransfers || []).filter(
    (tr) =>
      tr.direction === 'internal_transfer' &&
      inDateRange(tr.createdAt, filters.fromDate, filters.toDate) &&
      (filters.branch === 'all' || tr.warehouseName === filters.branch) &&
      matchesSearch(filters.search, tr.code, tr.warehouseName, tr.partnerName)
  );

  const inventoryValueVnd = xntRows.reduce((s, r) => s + r.closingValueVnd, 0);
  const inPeriodQty = filteredMoves.reduce((s, m) => s + (m.qtyIn || 0), 0);
  const inPeriodValueVnd = filteredMoves
    .filter((m) => (m.qtyIn || 0) > 0)
    .reduce((s, m) => s + (m.totalCostVnd || 0), 0);
  const outPeriodQty = filteredMoves.reduce((s, m) => s + (m.qtyOut || 0), 0);
  const outPeriodValueVnd = filteredMoves
    .filter((m) => (m.qtyOut || 0) > 0)
    .reduce((s, m) => s + (m.totalCostVnd || 0), 0);

  // =========================================================================
  // PILLAR 4: PROCUREMENT & VENDORS (RFQ/PO, Fill Rate, Landed Cost, Returns, AP)
  // =========================================================================
  const filteredRfqs = (state.rfqs || []).filter((r) => {
    if (!inDateRange(r.createdAt, filters.fromDate, filters.toDate)) return false;
    if (filters.branch !== 'all' && r.warehouseName && r.warehouseName !== filters.branch) return false;
    if (filters.staff !== 'all' && r.buyerName && r.buyerName !== filters.staff) return false;
    return matchesSearch(filters.search, r.code, r.vendorName, r.itemName, r.sku);
  });

  const filteredLanded = (state.landedCosts || []).filter(
    (lc) =>
      inDateRange(lc.date || lc.createdAt, filters.fromDate, filters.toDate) &&
      matchesSearch(filters.search, lc.code, lc.poCode, lc.vendorName)
  );

  const filteredPoReturns = (state.purchaseReturns || []).filter(
    (pr) =>
      inDateRange(pr.date || pr.createdAt, filters.fromDate, filters.toDate) &&
      (filters.branch === 'all' || pr.warehouseName === filters.branch) &&
      matchesSearch(filters.search, pr.code, pr.poCode, pr.vendorName, pr.productName)
  );

  const allDebtsFiltered = (state.debtEntries || []).filter((d) => {
    if (!inDateRange(d.issueDate || d.createdAt, filters.fromDate, filters.toDate)) return false;
    return matchesSearch(filters.search, d.code, d.partnerName, d.sourceDocCode);
  });

  const apDebts = allDebtsFiltered.filter((d) => d.type === 'payable');
  const arDebts = allDebtsFiltered.filter((d) => d.type === 'receivable');

  const vendorMap = new Map<
    string,
    {
      poCount: number;
      orderedQty: number;
      receivedQty: number;
      poValueVnd: number;
      landedCostVnd: number;
      returnsVnd: number;
      apRemainVnd: number;
    }
  >();

  for (const r of filteredRfqs) {
    const vName = r.vendorName || r.quotes?.[0]?.vendorName || 'NCC Chưa định danh';
    const cur = vendorMap.get(vName) || {
      poCount: 0,
      orderedQty: 0,
      receivedQty: 0,
      poValueVnd: 0,
      landedCostVnd: 0,
      returnsVnd: 0,
      apRemainVnd: 0,
    };
    cur.poCount += 1;
    cur.orderedQty += r.poQty || r.requestedQty || 0;
    cur.receivedQty += r.receivedQty || 0;
    cur.poValueVnd += r.totalVnd || (r.poQty || 0) * (r.poUnitPriceVnd || 0);
    vendorMap.set(vName, cur);
  }
  for (const lc of filteredLanded) {
    const vName = lc.vendorName || 'Chi phí mua hàng';
    const cur = vendorMap.get(vName) || {
      poCount: 0,
      orderedQty: 0,
      receivedQty: 0,
      poValueVnd: 0,
      landedCostVnd: 0,
      returnsVnd: 0,
      apRemainVnd: 0,
    };
    cur.landedCostVnd += lc.totalCostVnd || 0;
    vendorMap.set(vName, cur);
  }
  for (const pr of filteredPoReturns) {
    const cur = vendorMap.get(pr.vendorName) || {
      poCount: 0,
      orderedQty: 0,
      receivedQty: 0,
      poValueVnd: 0,
      landedCostVnd: 0,
      returnsVnd: 0,
      apRemainVnd: 0,
    };
    cur.returnsVnd += pr.totalDebitNoteVnd || 0;
    vendorMap.set(pr.vendorName, cur);
  }
  for (const ap of apDebts) {
    const cur = vendorMap.get(ap.partnerName) || {
      poCount: 0,
      orderedQty: 0,
      receivedQty: 0,
      poValueVnd: 0,
      landedCostVnd: 0,
      returnsVnd: 0,
      apRemainVnd: 0,
    };
    cur.apRemainVnd += ap.remainingAmountVnd || 0;
    vendorMap.set(ap.partnerName, cur);
  }

  const totalOrderedQty = filteredRfqs.reduce((s, r) => s + (r.poQty || r.requestedQty || 0), 0);
  const totalReceivedQty = filteredRfqs.reduce((s, r) => s + (r.receivedQty || 0), 0);

  // =========================================================================
  // PILLAR 5: DMS ROUTES & COD DELIVERY
  // =========================================================================
  const filteredRoutes = (state.dmsRoutes || []).filter((rt) => {
    if (!inDateRange(rt.date || rt.createdAt, filters.fromDate, filters.toDate)) return false;
    if (filters.staff !== 'all' && rt.salesRepName !== filters.staff) return false;
    const whName = whNameById.get(rt.warehouseId) || '';
    if (filters.branch !== 'all' && whName && whName !== filters.branch) return false;
    return matchesSearch(filters.search, rt.code, rt.routeName, rt.salesRepName);
  });

  let totalOutlets = 0;
  let checkedInCount = 0;
  let orderedOutletsCount = 0;
  let dmsOrderValueVnd = 0;
  const routeRows = filteredRoutes.map((rt) => {
    const visits = rt.visits || [];
    const checked = visits.filter((v) => v.status === 'checked_in' || v.status === 'ordered').length;
    const ordered = visits.filter((v) => v.status === 'ordered').length;
    const val = visits.reduce((s, v) => s + (v.orderTotalVnd || 0), 0);
    totalOutlets += visits.length;
    checkedInCount += checked;
    orderedOutletsCount += ordered;
    dmsOrderValueVnd += val;
    return {
      code: rt.code,
      routeName: rt.routeName,
      salesRepName: rt.salesRepName,
      dayOfWeek: rt.dayOfWeek,
      outletsTotal: visits.length,
      checkedIn: checked,
      ordered,
      checkInPct: visits.length > 0 ? (checked / visits.length) * 100 : 0,
      orderValueVnd: val,
    };
  });

  const filteredDeliveries = (state.deliveryOrders || []).filter((d) => {
    if (!inDateRange(d.createdAt, filters.fromDate, filters.toDate)) return false;
    if (filters.branch !== 'all' && d.branchName !== filters.branch) return false;
    return matchesSearch(filters.search, d.code, d.customerName, d.branchName, d.driverName);
  });

  const codPendingSos = (state.salesOrders || []).filter(
    (so) =>
      so.status !== 'cancelled' &&
      so.paymentStatus !== 'paid' &&
      inDateRange(so.createdAt, filters.fromDate, filters.toDate) &&
      (filters.branch === 'all' || so.warehouseName === filters.branch) &&
      (filters.staff === 'all' || so.salesRep === filters.staff)
  );
  const codPendingVnd = codPendingSos.reduce(
    (s, o) => s + Math.max(0, (o.totalVnd || 0) - (o.depositPaidVnd || 0)),
    0
  );

  // =========================================================================
  // PILLAR 6: CONTRACTS (e-Sign, Recurring/Rentals, Franchise)
  // =========================================================================
  const filteredEsign = (state.esignDocs || []).filter(
    (doc) =>
      inDateRange(doc.createdAt, filters.fromDate, filters.toDate) &&
      matchesSearch(filters.search, doc.code, doc.title, doc.counterpartyName)
  );
  const filteredFranchise = (state.franchiseContracts || []).filter(
    (fc) =>
      (filters.region === 'all' || inferRegionFromText(fc.branchOrRegion) === filters.region) &&
      matchesSearch(filters.search, fc.code, fc.partnerName, fc.branchOrRegion)
  );
  const filteredRentals = (state.rentals || []).filter(
    (r) =>
      inDateRange(r.startDate || r.createdAt, filters.fromDate, filters.toDate) &&
      matchesSearch(filters.search, r.code, r.assetName, r.customerName)
  );

  // =========================================================================
  // PILLAR 7: FINANCE, CASH 111 / BANK 112 & AR/AP AGING
  // =========================================================================
  const vaults = state.cashVaults || [];
  const cash111Vnd = vaults
    .filter((v) => v.accountCode === '111' || v.branchType !== 'bank_account')
    .reduce((s, v) => s + (v.currentBalanceVnd || 0), 0);
  const bank112Vnd = vaults
    .filter((v) => v.accountCode === '112' || v.branchType === 'bank_account')
    .reduce((s, v) => s + (v.currentBalanceVnd || 0), 0);

  const filteredCashTxs = (state.cashTransactions || []).filter(
    (tx) =>
      inDateRange(tx.date || tx.createdAt, filters.fromDate, filters.toDate) &&
      (filters.staff === 'all' || tx.actorName === filters.staff) &&
      matchesSearch(filters.search, tx.code, tx.vaultName, tx.counterpartyName, tx.description)
  );
  const cashInVnd = filteredCashTxs
    .filter((t) => t.direction === 'in')
    .reduce((s, t) => s + (t.amountVnd || 0), 0);
  const cashOutVnd = filteredCashTxs
    .filter((t) => t.direction === 'out')
    .reduce((s, t) => s + (t.amountVnd || 0), 0);
  const netCashFlowVnd = cashInVnd - cashOutVnd;

  const computeAging = (list: typeof arDebts) => {
    const buckets = [
      { bucket: 'Trong hạn', count: 0, amountVnd: 0 },
      { bucket: 'Quá hạn 1–30 ngày', count: 0, amountVnd: 0 },
      { bucket: 'Quá hạn 31–60 ngày', count: 0, amountVnd: 0 },
      { bucket: 'Quá hạn > 60 ngày', count: 0, amountVnd: 0 },
    ];
    const nowMs = Date.now();
    for (const d of list) {
      if ((d.remainingAmountVnd || 0) <= 0) continue;
      const dueMs = d.dueDate ? Date.parse(d.dueDate) : nowMs;
      const diffDays = Number.isFinite(dueMs) ? Math.floor((nowMs - dueMs) / 86400_000) : 0;
      const idx = diffDays <= 0 ? 0 : diffDays <= 30 ? 1 : diffDays <= 60 ? 2 : 3;
      buckets[idx].count += 1;
      buckets[idx].amountVnd += d.remainingAmountVnd || 0;
    }
    return buckets;
  };

  const arOpenVnd = arDebts.reduce((s, d) => s + (d.remainingAmountVnd || 0), 0);
  const apOpenVnd = apDebts.reduce((s, d) => s + (d.remainingAmountVnd || 0), 0);

  // =========================================================================
  // PILLAR 8: MRP / QC, MAINTENANCE & FLEET
  // =========================================================================
  const filteredMos = (state.manufacturingOrders || []).filter(
    (m) =>
      inDateRange(m.createdAt, filters.fromDate, filters.toDate) &&
      (filters.staff === 'all' || m.assignee === filters.staff) &&
      matchesSearch(filters.search, m.code, m.productName, m.productSku, m.assignee)
  );
  const filteredQcs = (state.qcChecks || []).filter(
    (q) =>
      inDateRange(q.checkedAt, filters.fromDate, filters.toDate) &&
      matchesSearch(filters.search, q.code, q.itemName, q.referenceCode)
  );
  const filteredMaint = (state.maintenanceRequests || []).filter(
    (mr) =>
      inDateRange(mr.createdAt, filters.fromDate, filters.toDate) &&
      matchesSearch(filters.search, mr.code, mr.equipmentName, mr.technician)
  );
  const filteredFleet = (state.fleetVehicles || []).filter((v) =>
    matchesSearch(filters.search, v.plateNumber, v.model, v.driverName)
  );

  // =========================================================================
  // PILLAR 9: HRM, MARKETING/CRM & APPROVALS
  // =========================================================================
  const contracts = (state.employeeContracts || []).filter(
    (c) =>
      (filters.staff === 'all' || c.fullName === filters.staff) &&
      matchesSearch(filters.search, c.employeeCode, c.fullName, c.department, c.title)
  );
  const leaves = (state.leaveRequests || []).filter(
    (l) =>
      inDateRange(l.fromDate || l.createdAt, filters.fromDate, filters.toDate) &&
      (filters.staff === 'all' || l.employeeName === filters.staff) &&
      matchesSearch(filters.search, l.employeeName, l.department)
  );
  const appraisals = state.appraisals || [];
  const approvalsFiltered = (state.approvals || []).filter(
    (a) =>
      inDateRange(a.createdAt, filters.fromDate, filters.toDate) &&
      (filters.staff === 'all' || a.requesterName === filters.staff) &&
      matchesSearch(filters.search, a.code, a.title, a.requesterName, a.department)
  );

  const deptMap = new Map<
    string,
    { headcount: number; payrollVnd: number; leavesCount: number; scoreSum: number; scoreCount: number }
  >();
  for (const c of contracts) {
    const cur = deptMap.get(c.department) || {
      headcount: 0,
      payrollVnd: 0,
      leavesCount: 0,
      scoreSum: 0,
      scoreCount: 0,
    };
    cur.headcount += 1;
    cur.payrollVnd += c.baseSalaryVnd || 0;
    deptMap.set(c.department, cur);
  }
  for (const l of leaves) {
    const cur = deptMap.get(l.department) || {
      headcount: 0,
      payrollVnd: 0,
      leavesCount: 0,
      scoreSum: 0,
      scoreCount: 0,
    };
    cur.leavesCount += 1;
    deptMap.set(l.department, cur);
  }
  for (const a of appraisals) {
    const cur = deptMap.get(a.department) || {
      headcount: 0,
      payrollVnd: 0,
      leavesCount: 0,
      scoreSum: 0,
      scoreCount: 0,
    };
    cur.scoreSum += a.overallScore || 0;
    cur.scoreCount += 1;
    deptMap.set(a.department, cur);
  }

  const nowMs = Date.now();
  return {
    options: {
      branches: Array.from(branchSet).sort(),
      regions: Array.from(regionSet).sort(),
      staffs: Array.from(staffSet).sort(),
      channels: Object.entries(REPORT360_CHANNEL_LABELS).map(([key, label]) => ({ key, label })),
    },
    executive: {
      totalRevenueVnd,
      totalCogsVnd,
      grossProfitVnd,
      grossMarginPct,
      netCashFlowVnd,
      totalCash111Vnd: cash111Vnd,
      totalBank112Vnd: bank112Vnd,
      inventoryValueVnd,
      arOpenVnd,
      apOpenVnd,
      totalOrdersCount: filteredSales.length,
      avgOrderValueVnd: filteredSales.length > 0 ? Math.round(totalRevenueVnd / filteredSales.length) : 0,
      quotationsCount: (state.salesQuotations || []).length,
      monthlySeries,
      channelTreemap,
      topProducts: sales7d.product.slice(0, 10),
      topCustomers: sales7d.customer.slice(0, 10),
      topStaff: sales7d.staff.slice(0, 8),
      topBranches: sales7d.branch.slice(0, 8),
      topSources: Array.from(sourceMap.entries())
        .map(([label, v]) => ({ label, ...v }))
        .sort((a, b) => b.valueVnd - a.valueVnd)
        .slice(0, 6),
      topMediums: Array.from(mediumMap.entries())
        .map(([label, v]) => ({ label, ...v }))
        .sort((a, b) => b.valueVnd - a.valueVnd)
        .slice(0, 6),
    },
    sales7d,
    inventory: {
      totalValueVnd: inventoryValueVnd,
      totalQtyOnHand: xntRows.reduce((s, r) => s + r.closingQty, 0),
      inPeriodQty,
      inPeriodValueVnd,
      outPeriodQty,
      outPeriodValueVnd,
      lowStockCount,
      nearExpiryCount,
      expiredCount,
      wastageLossVnd: filteredWastage.reduce((s, w) => s + (w.totalLossVnd || 0), 0),
      wastageCount: filteredWastage.length,
      stocktakeNetVarianceVnd: filteredStocktakes.reduce((s, st) => s + (st.netVarianceVnd || 0), 0),
      stocktakeCount: filteredStocktakes.length,
      internalTransfersCount: internalTransfers.length + (state.branchTransfers || []).length,
      internalTransfersPending: internalTransfers.filter((t) => t.status === 'pending').length,
      xntRows,
      wastageRows: filteredWastage.map((w) => ({
        code: w.code,
        date: w.date,
        warehouseName: w.warehouseName,
        sku: w.sku,
        productName: w.productName,
        qty: w.qty,
        totalLossVnd: w.totalLossVnd,
        reason: w.reason,
      })),
      transferRows: [
        ...internalTransfers.map((tr) => ({
          code: tr.code,
          direction: 'Điều chuyển nội bộ WMS',
          fromWarehouse: tr.warehouseName,
          toWarehouse: tr.destWarehouseName || tr.partnerName || 'Kho đích',
          status: tr.status,
          itemsCount: tr.lines?.length || 0,
        })),
        ...(state.branchTransfers || []).map((bt) => ({
          code: bt.code,
          direction: 'Điều chuyển Chuỗi F&B',
          fromWarehouse: bt.fromWarehouseName,
          toWarehouse: bt.toWarehouseName,
          status: bt.status,
          itemsCount: bt.lines?.length || 0,
        })),
      ],
    },
    procurement: {
      totalRfqs: filteredRfqs.length,
      totalPoValueVnd: filteredRfqs.reduce(
        (s, r) => s + (r.totalVnd || (r.poQty || 0) * (r.poUnitPriceVnd || 0)),
        0
      ),
      totalOrderedQty,
      totalReceivedQty,
      fillRatePct: totalOrderedQty > 0 ? Math.min(100, (totalReceivedQty / totalOrderedQty) * 100) : 0,
      totalLandedCostVnd: filteredLanded.reduce((s, lc) => s + (lc.totalCostVnd || 0), 0),
      totalReturnsVnd: filteredPoReturns.reduce((s, pr) => s + (pr.totalDebitNoteVnd || 0), 0),
      returnsCount: filteredPoReturns.length,
      apOpenVnd,
      threeWayMatchedCount: filteredRfqs.filter((r) => r.threeWayStatus === 'matched').length,
      vendorRows: Array.from(vendorMap.entries())
        .map(([vendorName, v]) => ({
          vendorName,
          ...v,
          fillRatePct: v.orderedQty > 0 ? Math.min(100, (v.receivedQty / v.orderedQty) * 100) : 0,
        }))
        .sort((a, b) => b.poValueVnd - a.poValueVnd),
      rfqRows: filteredRfqs.map((r) => {
        const ord = r.poQty || r.requestedQty || 0;
        const rec = r.receivedQty || 0;
        return {
          code: r.code,
          vendorName: r.vendorName || r.quotes?.[0]?.vendorName || 'Đang so giá',
          itemName: r.itemName,
          poQty: ord,
          receivedQty: rec,
          fillRatePct: ord > 0 ? Math.min(100, (rec / ord) * 100) : 0,
          totalVnd: r.totalVnd || ord * (r.poUnitPriceVnd || 0),
          threeWayStatus: r.threeWayStatus,
          status: r.status,
        };
      }),
    },
    dmsCod: {
      totalRoutes: filteredRoutes.length,
      totalOutlets,
      checkedInCount,
      orderedOutletsCount,
      checkInRatePct: totalOutlets > 0 ? (checkedInCount / totalOutlets) * 100 : 0,
      strikeRatePct: checkedInCount > 0 ? (orderedOutletsCount / checkedInCount) * 100 : 0,
      dmsOrderValueVnd,
      deliveryOrdersCount: filteredDeliveries.length,
      deliveryCompletedCount: filteredDeliveries.filter((d) => d.status === 'completed').length,
      deliveryGrossVnd: filteredDeliveries.reduce((s, d) => s + (d.grossTotalVnd || 0), 0),
      deliveryCommissionVnd: filteredDeliveries.reduce((s, d) => s + (d.commissionFeeVnd || 0), 0),
      deliveryNetPayoutVnd: filteredDeliveries.reduce((s, d) => s + (d.netPayoutVnd || 0), 0),
      codPendingOrdersCount: codPendingSos.length,
      codPendingVnd,
      routeRows,
      deliveryRows: filteredDeliveries.map((d) => ({
        code: d.code,
        channel: d.channel.toUpperCase(),
        branchName: d.branchName,
        customerName: d.customerName,
        driverName: d.driverName || '—',
        grossVnd: d.grossTotalVnd,
        commissionVnd: d.commissionFeeVnd,
        netVnd: d.netPayoutVnd,
        status: d.status,
      })),
    },
    contracts: {
      esignTotal: filteredEsign.length,
      esignSigned: filteredEsign.filter((d) => d.status === 'signed').length,
      esignPending: filteredEsign.filter((d) => d.status === 'pending').length,
      rentalActiveCount: filteredRentals.filter((r) => r.status === 'checked_out' || r.status === 'reserved').length,
      rentalValueVnd: filteredRentals.reduce((s, r) => s + (r.totalRentalVnd || 0), 0),
      franchiseCount: filteredFranchise.length,
      franchiseActiveCount: filteredFranchise.filter((f) => f.status === 'active').length,
      franchiseCreditLimitVnd: filteredFranchise.reduce((s, f) => s + (f.creditLimitVnd || 0), 0),
      franchiseMonthlyRevVnd: filteredFranchise.reduce((s, f) => s + (f.monthlyReportedRevenueVnd || 0), 0),
      franchiseRoyaltyEstVnd: filteredFranchise.reduce(
        (s, f) => s + Math.round(((f.monthlyReportedRevenueVnd || 0) * (f.royaltyPct || 0)) / 100),
        0
      ),
      hrContractsCount: contracts.length,
      hrExpiringSoonCount: contracts.filter((c) => c.status === 'expiring_soon').length,
      esignRows: filteredEsign.map((d) => ({
        code: d.code,
        title: d.title,
        docType: d.docType,
        counterpartyName: d.counterpartyName,
        status: d.status,
        signedAt: d.signedAt ? toIsoDate(d.signedAt) : '—',
        hashShort: d.verificationHash ? d.verificationHash.slice(0, 12) : '—',
      })),
      franchiseRows: filteredFranchise.map((f) => ({
        code: f.code,
        partnerName: f.partnerName,
        partnerType: f.partnerType,
        region: f.branchOrRegion,
        creditLimitVnd: f.creditLimitVnd,
        monthlyRevVnd: f.monthlyReportedRevenueVnd,
        royaltyPct: f.royaltyPct,
        rebatePct: f.rebatePct,
        status: f.status,
      })),
      rentalRows: filteredRentals.map((r) => ({
        code: r.code,
        assetName: r.assetName,
        customerName: r.customerName,
        period: `${r.startDate} → ${r.endDate}`,
        totalVnd: r.totalRentalVnd,
        depositVnd: r.depositVnd,
        status: r.status,
      })),
    },
    finance: {
      cash111Vnd,
      bank112Vnd,
      totalLiquidityVnd: cash111Vnd + bank112Vnd,
      cashInVnd,
      cashOutVnd,
      netCashFlowVnd,
      arTotalRemainVnd: arOpenVnd,
      arOverdueVnd: arDebts
        .filter((d) => d.status === 'overdue' || (d.remainingAmountVnd > 0 && d.dueDate < todayIso))
        .reduce((s, d) => s + (d.remainingAmountVnd || 0), 0),
      apTotalRemainVnd: apOpenVnd,
      apOverdueVnd: apDebts
        .filter((d) => d.status === 'overdue' || (d.remainingAmountVnd > 0 && d.dueDate < todayIso))
        .reduce((s, d) => s + (d.remainingAmountVnd || 0), 0),
      journalCount: (state.journalEntries || []).length,
      vaultRows: vaults.map((v) => ({
        code: v.code,
        name: v.name,
        accountCode: v.accountCode,
        custodianName: v.custodianName,
        openingVnd: v.openingBalanceVnd,
        currentVnd: v.currentBalanceVnd,
      })),
      arAging: computeAging(arDebts),
      apAging: computeAging(apDebts),
      debtRows: allDebtsFiltered
        .map((d) => {
          const dueMs = d.dueDate ? Date.parse(d.dueDate) : nowMs;
          const overdueDays =
            d.remainingAmountVnd > 0 && Number.isFinite(dueMs)
              ? Math.max(0, Math.floor((nowMs - dueMs) / 86400_000))
              : 0;
          return {
            code: d.code,
            type: d.type,
            partnerName: d.partnerName,
            sourceDocCode: d.sourceDocCode,
            dueDate: d.dueDate,
            overdueDays,
            totalVnd: d.totalAmountVnd,
            paidVnd: d.paidAmountVnd,
            remainVnd: d.remainingAmountVnd,
            status: d.status,
          };
        })
        .sort((a, b) => b.remainVnd - a.remainVnd),
    },
    mrpFleet: {
      moTotal: filteredMos.length,
      moDone: filteredMos.filter((m) => m.status === 'done').length,
      moPlannedQty: filteredMos.reduce((s, m) => s + (m.plannedQty || 0), 0),
      moProducedQty: filteredMos.reduce((s, m) => s + (m.producedQty || 0), 0),
      moScrapQty: filteredMos.reduce((s, m) => s + (m.scrapQty || 0), 0),
      moTotalCostVnd: filteredMos.reduce((s, m) => s + (m.totalCostVnd || 0), 0),
      qcTotal: filteredQcs.length,
      qcPassRatePct:
        filteredQcs.length > 0
          ? (filteredQcs.filter((q) => q.result === 'pass').length / filteredQcs.length) * 100
          : 100,
      maintTotal: filteredMaint.length,
      maintOpen: filteredMaint.filter((m) => m.stage !== 'done').length,
      maintEstimatedCostVnd: filteredMaint.reduce((s, m) => s + (m.estimatedCostVnd || 0), 0),
      fleetTotal: filteredFleet.length,
      fleetActive: filteredFleet.filter((v) => v.status === 'active').length,
      fleetExpiringDocsCount: filteredFleet.filter(
        (v) =>
          (v.inspectionDueDate && v.inspectionDueDate <= in30DaysIso) ||
          (v.insuranceDueDate && v.insuranceDueDate <= in30DaysIso)
      ).length,
      fleetMonthlyCostVnd: filteredFleet.reduce(
        (s, v) => s + (v.fuelCostMonthVnd || 0) + (v.maintenanceCostMonthVnd || 0),
        0
      ),
      moRows: filteredMos.map((m) => ({
        code: m.code,
        productName: m.productName,
        plannedQty: m.plannedQty,
        producedQty: m.producedQty,
        scrapQty: m.scrapQty,
        totalCostVnd: m.totalCostVnd,
        assignee: m.assignee,
        status: m.status,
      })),
      maintRows: filteredMaint.map((mr) => ({
        code: mr.code,
        equipmentName: mr.equipmentName,
        type: mr.type,
        priority: mr.priority,
        technician: mr.technician,
        costVnd: mr.estimatedCostVnd,
        stage: mr.stage,
      })),
      fleetRows: filteredFleet.map((v) => ({
        plateNumber: v.plateNumber,
        model: v.model,
        driverName: v.driverName,
        odometerKm: v.odometerKm,
        inspectionDueDate: v.inspectionDueDate,
        insuranceDueDate: v.insuranceDueDate,
        monthlyCostVnd: (v.fuelCostMonthVnd || 0) + (v.maintenanceCostMonthVnd || 0),
        status: v.status,
      })),
    },
    hrmMktApproval: {
      employeesActive: contracts.filter((c) => c.status === 'active').length,
      monthlyPayrollVnd: contracts.reduce((s, c) => s + (c.baseSalaryVnd || 0), 0),
      leavesPending: leaves.filter((l) => l.status === 'pending').length,
      leavesApproved: leaves.filter((l) => l.status === 'approved').length,
      candidatesTotal: (state.candidates || []).length,
      candidatesHired: (state.candidates || []).filter((c) => c.stage === 'hired').length,
      avgAppraisalScore:
        appraisals.length > 0
          ? appraisals.reduce((s, a) => s + (a.overallScore || 0), 0) / appraisals.length
          : 0,
      loyaltyMembersCount: (state.loyaltyMembers || []).length,
      activePromosCount: (state.promoRules || []).filter((p) => p.active).length,
      eventsCount: (state.events || []).length,
      surveysCount: (state.surveys || []).length,
      crmLeadsCount: crm?.leads?.length || 0,
      crmCampaignsCount: crm?.campaigns?.length || 0,
      approvalsTotal: approvalsFiltered.length,
      approvalsPending: approvalsFiltered.filter((a) => a.status.startsWith('pending')).length,
      approvalsApproved: approvalsFiltered.filter((a) => a.status === 'approved').length,
      approvalsPendingValueVnd: approvalsFiltered
        .filter((a) => a.status.startsWith('pending'))
        .reduce((s, a) => s + (a.amountVnd || 0), 0),
      deptRows: Array.from(deptMap.entries()).map(([department, v]) => ({
        department,
        headcount: v.headcount,
        payrollVnd: v.payrollVnd,
        leavesCount: v.leavesCount,
        avgScore: v.scoreCount > 0 ? Number((v.scoreSum / v.scoreCount).toFixed(1)) : 0,
      })),
      approvalRows: approvalsFiltered.map((a) => ({
        code: a.code,
        title: a.title,
        category: a.category,
        requesterName: a.requesterName,
        department: a.department,
        amountVnd: a.amountVnd,
        status: a.status,
      })),
    },
  };
}

/**
 * 1-Click Export: Comprehensive 10-Sheet Excel Workbook (.xlsx) covering all 9 pillars + filter audit sheet
 */
export function exportReport360Excel10Sheets(
  dataset: Report360Dataset,
  filters: Report360Filters,
  rbac?: EffectiveErpRbac | null
): void {
  const canCost = rbac ? rbac.canViewCostAndMargin : true;
  const wb = XLSX.utils.book_new();

  // Sheet 1: 01_Tong_Quan_360
  const s1 = XLSX.utils.json_to_sheet([
    { 'Chỉ tiêu Điều hành 360°': 'Tổng Doanh thu hợp nhất (VND)', 'Giá trị': dataset.executive.totalRevenueVnd },
    {
      'Chỉ tiêu Điều hành 360°': 'Tổng Giá vốn COGS (VND)',
      'Giá trị': canCost ? dataset.executive.totalCogsVnd : 'Ẩn theo RBAC',
    },
    {
      'Chỉ tiêu Điều hành 360°': 'Lợi nhuận gộp (VND)',
      'Giá trị': canCost ? dataset.executive.grossProfitVnd : 'Ẩn theo RBAC',
    },
    {
      'Chỉ tiêu Điều hành 360°': 'Biên Lợi nhuận gộp (%)',
      'Giá trị': canCost ? Number(dataset.executive.grossMarginPct.toFixed(2)) : 'Ẩn theo RBAC',
    },
    { 'Chỉ tiêu Điều hành 360°': 'Dòng tiền Thuần trong kỳ (VND)', 'Giá trị': dataset.executive.netCashFlowVnd },
    { 'Chỉ tiêu Điều hành 360°': 'Tồn quỹ Tiền mặt TK 111 (VND)', 'Giá trị': dataset.executive.totalCash111Vnd },
    { 'Chỉ tiêu Điều hành 360°': 'Số dư Ngân hàng TK 112 (VND)', 'Giá trị': dataset.executive.totalBank112Vnd },
    { 'Chỉ tiêu Điều hành 360°': 'Giá trị Tồn kho cuối kỳ (VND)', 'Giá trị': dataset.executive.inventoryValueVnd },
    { 'Chỉ tiêu Điều hành 360°': 'Công nợ Phải thu AR 131 mở (VND)', 'Giá trị': dataset.executive.arOpenVnd },
    { 'Chỉ tiêu Điều hành 360°': 'Công nợ Phải trả AP 331 mở (VND)', 'Giá trị': dataset.executive.apOpenVnd },
    { 'Chỉ tiêu Điều hành 360°': 'Tổng số Đơn hàng / Giao dịch', 'Giá trị': dataset.executive.totalOrdersCount },
    { 'Chỉ tiêu Điều hành 360°': 'Giá trị Trung bình / Đơn (AOV)', 'Giá trị': dataset.executive.avgOrderValueVnd },
  ]);
  XLSX.utils.book_append_sheet(wb, s1, '01_Tong_Quan_360');

  // Sheet 2: 02_Ban_Hang_7_Chieu
  const dimLabel: Record<SalesDimensionKey, string> = {
    branch: 'Chi nhánh',
    staff: 'Nhân viên',
    dms_route: 'Tuyến DMS',
    region: 'Địa bàn/Khu vực',
    channel: 'Kênh bán',
    product: 'Sản phẩm/SKU',
    customer: 'Khách hàng',
  };
  const s2Rows: Array<Record<string, unknown>> = [];
  (Object.keys(dimLabel) as SalesDimensionKey[]).forEach((dim) => {
    dataset.sales7d[dim].forEach((r) => {
      s2Rows.push({
        'Tiêu chí phân tích': dimLabel[dim],
        'Đối tượng': r.label,
        'Mã / Khu vực': r.sublabel || '',
        'Số đơn': r.count,
        'Số lượng': r.qty,
        'Doanh thu (VND)': r.revenueVnd,
        'Giá vốn (VND)': canCost ? r.cogsVnd : 'Ẩn',
        'LN gộp (VND)': canCost ? r.grossProfitVnd : 'Ẩn',
        'Biên LN (%)': canCost ? Number(r.marginPct.toFixed(1)) : 'Ẩn',
      });
    });
  });
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(s2Rows.length ? s2Rows : [{ 'Ghi chú': 'Không có dữ liệu bán hàng phù hợp bộ lọc' }]),
    '02_Ban_Hang_7_Chieu'
  );

  // Sheet 3: 03_Kho_XNT_FEFO
  const s3Rows = dataset.inventory.xntRows.map((r) => ({
    'Mã SKU': r.sku,
    'Tên sản phẩm': r.productName,
    'Kho / Chi nhánh': r.warehouseName,
    'ĐVT': r.unit,
    'Tồn đầu': r.openingQty,
    'Nhập kỳ': r.inQty,
    'Xuất kỳ': r.outQty,
    'Tồn cuối': r.closingQty,
    'Đơn giá vốn': canCost ? r.unitCostVnd : 'Ẩn',
    'Giá trị tồn (VND)': canCost ? r.closingValueVnd : 'Ẩn',
    'Tồn tối thiểu': r.minStockQty,
    'HSD gần nhất': r.nearestExpiry,
    'Cảnh báo':
      r.alert === 'expired'
        ? 'Hết hạn'
        : r.alert === 'near_expiry'
          ? 'Cận date <=30n'
          : r.alert === 'low'
            ? 'Dưới định mức'
            : 'Bình thường',
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(s3Rows.length ? s3Rows : [{ 'Ghi chú': 'Chưa có dữ liệu tồn kho' }]),
    '03_Kho_XNT_FEFO'
  );

  // Sheet 4: 04_Mua_Hang_NCC
  const s4Rows = dataset.procurement.vendorRows.map((v) => ({
    'Nhà cung cấp': v.vendorName,
    'Số RFQ/PO': v.poCount,
    'SL Đặt': v.orderedQty,
    'SL Giao thực': v.receivedQty,
    'Fill Rate (%)': Number(v.fillRatePct.toFixed(1)),
    'Giá trị PO (VND)': v.poValueVnd,
    'Landed Cost (VND)': v.landedCostVnd,
    'Trả hàng NCC (VND)': v.returnsVnd,
    'Công nợ AP 331 (VND)': v.apRemainVnd,
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(s4Rows.length ? s4Rows : [{ 'Ghi chú': 'Chưa có dữ liệu mua hàng' }]),
    '04_Mua_Hang_NCC'
  );

  // Sheet 5: 05_DMS_Giao_Van_COD
  const s5Rows = [
    ...dataset.dmsCod.routeRows.map((rt) => ({
      'Loại': 'Tuyến DMS',
      'Mã': rt.code,
      'Tên tuyến / Khách': rt.routeName,
      'Phụ trách / Tài xế': rt.salesRepName,
      'Điểm bán / Kênh': `${rt.checkedIn}/${rt.outletsTotal} (${rt.checkInPct.toFixed(0)}%)`,
      'Chốt đơn': rt.ordered,
      'Doanh số (VND)': rt.orderValueVnd,
      'Trạng thái': rt.dayOfWeek,
    })),
    ...dataset.dmsCod.deliveryRows.map((d) => ({
      'Loại': 'Giao vận Sàn/App',
      'Mã': d.code,
      'Tên tuyến / Khách': d.customerName,
      'Phụ trách / Tài xế': d.driverName,
      'Điểm bán / Kênh': `${d.channel} · ${d.branchName}`,
      'Chốt đơn': 1,
      'Doanh số (VND)': d.grossVnd,
      'Trạng thái': d.status,
    })),
  ];
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(s5Rows.length ? s5Rows : [{ 'Ghi chú': 'Chưa có dữ liệu DMS / Giao vận' }]),
    '05_DMS_Giao_Van_COD'
  );

  // Sheet 6: 06_Hop_Dong_eSign
  const s6Rows = [
    ...dataset.contracts.esignRows.map((e) => ({
      'Phân loại': 'Ký số e-Sign',
      'Mã': e.code,
      'Tên hợp đồng / Đối tác': `${e.title} — ${e.counterpartyName}`,
      'Giá trị / Hạn mức': 0,
      'Trạng thái': e.status,
      'Ghi chú': `SHA-256: ${e.hashShort}`,
    })),
    ...dataset.contracts.franchiseRows.map((f) => ({
      'Phân loại': 'Nhượng quyền / Đại lý',
      'Mã': f.code,
      'Tên hợp đồng / Đối tác': `${f.partnerName} (${f.region})`,
      'Giá trị / Hạn mức': f.creditLimitVnd,
      'Trạng thái': f.status,
      'Ghi chú': `DT tháng: ${fmtVnd(f.monthlyRevVnd)} · Royalty ${f.royaltyPct}%`,
    })),
    ...dataset.contracts.rentalRows.map((r) => ({
      'Phân loại': 'Hợp đồng Cho thuê',
      'Mã': r.code,
      'Tên hợp đồng / Đối tác': `${r.assetName} — ${r.customerName}`,
      'Giá trị / Hạn mức': r.totalVnd,
      'Trạng thái': r.status,
      'Ghi chú': r.period,
    })),
  ];
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(s6Rows.length ? s6Rows : [{ 'Ghi chú': 'Chưa có dữ liệu hợp đồng' }]),
    '06_Hop_Dong_eSign'
  );

  // Sheet 7: 07_Thu_Chi_Tuoi_No
  const s7Rows = [
    ...dataset.finance.vaultRows.map((v) => ({
      'Nhóm': `Quỹ TK ${v.accountCode}`,
      'Mã': v.code,
      'Tên két / Đối tác': v.name,
      'Hạn thanh toán': '—',
      'Số ngày quá hạn': 0,
      'Tổng / Số dư đầu': v.openingVnd,
      'Đã thanh toán': 0,
      'Số dư / Còn lại (VND)': v.currentVnd,
      'Trạng thái': v.custodianName,
    })),
    ...dataset.finance.debtRows.map((d) => ({
      'Nhóm': d.type === 'receivable' ? 'Phải thu AR 131' : 'Phải trả AP 331',
      'Mã': d.code,
      'Tên két / Đối tác': d.partnerName,
      'Hạn thanh toán': d.dueDate,
      'Số ngày quá hạn': d.overdueDays,
      'Tổng / Số dư đầu': d.totalVnd,
      'Đã thanh toán': d.paidVnd,
      'Số dư / Còn lại (VND)': d.remainVnd,
      'Trạng thái': d.status,
    })),
  ];
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(s7Rows.length ? s7Rows : [{ 'Ghi chú': 'Chưa có dữ liệu quỹ & công nợ' }]),
    '07_Thu_Chi_Tuoi_No'
  );

  // Sheet 8: 08_MRP_QC_BaoTri_Xe
  const s8Rows = [
    ...dataset.mrpFleet.moRows.map((m) => ({
      'Phân hệ': 'Sản xuất MRP',
      'Mã / Biển số': m.code,
      'Đối tượng': m.productName,
      'Phụ trách': m.assignee,
      'Chỉ số': `SX ${m.producedQty}/${m.plannedQty} (Phế ${m.scrapQty})`,
      'Chi phí / Giá thành (VND)': m.totalCostVnd,
      'Trạng thái': m.status,
    })),
    ...dataset.mrpFleet.maintRows.map((mr) => ({
      'Phân hệ': 'Bảo trì Thiết bị',
      'Mã / Biển số': mr.code,
      'Đối tượng': mr.equipmentName,
      'Phụ trách': mr.technician,
      'Chỉ số': `${mr.type} (${mr.priority})`,
      'Chi phí / Giá thành (VND)': mr.costVnd,
      'Trạng thái': mr.stage,
    })),
    ...dataset.mrpFleet.fleetRows.map((f) => ({
      'Phân hệ': 'Đội xe Vận hành',
      'Mã / Biển số': f.plateNumber,
      'Đối tượng': f.model,
      'Phụ trách': f.driverName,
      'Chỉ số': `${f.odometerKm.toLocaleString('vi-VN')} km · ĐK: ${f.inspectionDueDate}`,
      'Chi phí / Giá thành (VND)': f.monthlyCostVnd,
      'Trạng thái': f.status,
    })),
  ];
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(s8Rows.length ? s8Rows : [{ 'Ghi chú': 'Chưa có dữ liệu MRP/Bảo trì/Đội xe' }]),
    '08_MRP_QC_BaoTri_Xe'
  );

  // Sheet 9: 09_HRM_MKT_PheDuyet
  const s9Rows = [
    ...dataset.hrmMktApproval.deptRows.map((d) => ({
      'Phân hệ': 'Nhân sự Phòng ban',
      'Mã': d.department,
      'Nội dung': `${d.headcount} nhân sự · ${d.leavesCount} đơn nghỉ · Điểm 360°: ${d.avgScore}`,
      'Giá trị / Quỹ lương (VND)': d.payrollVnd,
      'Trạng thái': 'Đang hoạt động',
    })),
    ...dataset.hrmMktApproval.approvalRows.map((a) => ({
      'Phân hệ': 'Luồng Phê duyệt',
      'Mã': a.code,
      'Nội dung': `${a.title} (${a.requesterName} · ${a.department})`,
      'Giá trị / Quỹ lương (VND)': a.amountVnd,
      'Trạng thái': a.status,
    })),
  ];
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(s9Rows.length ? s9Rows : [{ 'Ghi chú': 'Chưa có dữ liệu HRM/Phê duyệt' }]),
    '09_HRM_MKT_PheDuyet'
  );

  // Sheet 10: 10_Thong_Tin_Bo_Loc
  const s10 = XLSX.utils.json_to_sheet([
    { 'Tham số': 'Đơn vị phát hành', 'Giá trị': 'CIP ROAR COFFEE VIETNAM — Hệ thống NEXO ERP 360°' },
    { 'Tham số': 'Thời điểm xuất file', 'Giá trị': new Date().toLocaleString('vi-VN') },
    { 'Tham số': 'Vai trò RBAC xuất', 'Giá trị': rbac ? `${rbac.roleName} (${rbac.departmentName})` : 'Quản trị viên' },
    { 'Tham số': 'Từ ngày', 'Giá trị': filters.fromDate || 'Toàn thời gian' },
    { 'Tham số': 'Đến ngày', 'Giá trị': filters.toDate || 'Hiện tại' },
    { 'Tham số': 'Chi nhánh / Kho', 'Giá trị': filters.branch === 'all' ? 'Tất cả chi nhánh' : filters.branch },
    { 'Tham số': 'Khu vực / Địa bàn', 'Giá trị': filters.region === 'all' ? 'Toàn quốc' : filters.region },
    { 'Tham số': 'Nhân viên', 'Giá trị': filters.staff === 'all' ? 'Tất cả nhân sự' : filters.staff },
    {
      'Tham số': 'Kênh bán',
      'Giá trị': filters.channel === 'all' ? 'Tất cả kênh' : REPORT360_CHANNEL_LABELS[filters.channel] || filters.channel,
    },
    { 'Tham số': 'Từ khóa tìm kiếm', 'Giá trị': filters.search || '(Không có)' },
  ]);
  XLSX.utils.book_append_sheet(wb, s10, '10_Thong_Tin_Bo_Loc');

  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `CIP-ROAR-Coffee-Bao-Cao-Tong-Hop-360-${stamp}.xlsx`);
}

function esc(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * 1-Click Print / Export A4 PDF in CIP ROAR Coffee corporate identity
 */
export function openReport360PrintPreview(
  dataset: Report360Dataset,
  filters: Report360Filters,
  rbac?: EffectiveErpRbac | null
): void {
  const canCost = rbac ? rbac.canViewCostAndMargin : true;
  const periodLabel =
    filters.fromDate || filters.toDate
      ? `${filters.fromDate || 'Đầu kỳ'} → ${filters.toDate || 'Hiện tại'}`
      : 'Toàn kỳ hoạt động';

  const topProdHtml = dataset.executive.topProducts
    .slice(0, 8)
    .map(
      (p, i) => `
      <tr>
        <td style="text-align:center;">${i + 1}</td>
        <td><strong>${esc(p.label)}</strong><div style="font-size:10px;color:#64748b;">${esc(p.sublabel || '')}</div></td>
        <td style="text-align:right;font-variant-numeric:tabular-nums;">${p.qty.toLocaleString('vi-VN')}</td>
        <td style="text-align:right;font-variant-numeric:tabular-nums;font-weight:600;">${esc(fmtVnd(p.revenueVnd))}</td>
        <td style="text-align:right;font-variant-numeric:tabular-nums;">${canCost ? `${p.marginPct.toFixed(1)}%` : '—'}</td>
      </tr>`
    )
    .join('');

  const arAgingHtml = dataset.finance.arAging
    .map(
      (b, idx) => `
      <tr>
        <td>${esc(b.bucket)}</td>
        <td style="text-align:right;font-variant-numeric:tabular-nums;">${b.count}</td>
        <td style="text-align:right;font-variant-numeric:tabular-nums;font-weight:600;">${esc(fmtVnd(b.amountVnd))}</td>
        <td style="text-align:right;font-variant-numeric:tabular-nums;">${dataset.finance.apAging[idx]?.count || 0}</td>
        <td style="text-align:right;font-variant-numeric:tabular-nums;font-weight:600;">${esc(fmtVnd(dataset.finance.apAging[idx]?.amountVnd || 0))}</td>
      </tr>`
    )
    .join('');

  const bodyHtml = `
    <div style="border-top:4px solid #3B2314;padding-top:12px;margin-bottom:14px;">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
        <div>
          <div style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#0F766E;font-weight:700;">
            CIP ROAR COFFEE VIETNAM · EXECUTIVE BI 360°
          </div>
          <h2 style="margin:4px 0 2px;font-size:18px;color:#1E130C;font-weight:800;">
            BÁO CÁO TỔNG HỢP ĐIỀU HÀNH DOANH NGHIỆP 360°
          </h2>
          <div style="font-size:11px;color:#475569;">
            Kỳ báo cáo: <strong>${esc(periodLabel)}</strong> · Chi nhánh: <strong>${esc(filters.branch === 'all' ? 'Tất cả' : filters.branch)}</strong> · Khu vực: <strong>${esc(filters.region === 'all' ? 'Toàn quốc' : filters.region)}</strong> · Kênh: <strong>${esc(filters.channel === 'all' ? 'Tất cả' : REPORT360_CHANNEL_LABELS[filters.channel] || filters.channel)}</strong>
          </div>
        </div>
        <div style="text-align:right;font-size:11px;color:#64748b;">
          <div>Mẫu chuẩn CIP-ROAR-360</div>
          <div>Ngày lập: ${esc(new Date().toLocaleDateString('vi-VN'))}</div>
          <div>Người lập: ${esc(rbac?.roleName || 'Quản trị viên')}</div>
        </div>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:14px;">
      <div style="border:1px solid #cbd5e1;border-top:3px solid #0F766E;padding:8px 10px;border-radius:6px;">
        <div style="font-size:10px;color:#0F766E;font-weight:700;text-transform:uppercase;">Doanh thu hợp nhất</div>
        <div style="font-size:15px;font-weight:800;margin-top:4px;color:#0f172a;font-variant-numeric:tabular-nums;">${esc(fmtCompactVnd(dataset.executive.totalRevenueVnd))}</div>
        <div style="font-size:10px;color:#64748b;margin-top:2px;">${dataset.executive.totalOrdersCount} đơn · AOV ${esc(fmtCompactVnd(dataset.executive.avgOrderValueVnd))}</div>
      </div>
      <div style="border:1px solid #cbd5e1;border-top:3px solid #059669;padding:8px 10px;border-radius:6px;">
        <div style="font-size:10px;color:#059669;font-weight:700;text-transform:uppercase;">Lợi nhuận gộp</div>
        <div style="font-size:15px;font-weight:800;margin-top:4px;color:#065f46;font-variant-numeric:tabular-nums;">${canCost ? esc(fmtCompactVnd(dataset.executive.grossProfitVnd)) : 'Ẩn theo RBAC'}</div>
        <div style="font-size:10px;color:#64748b;margin-top:2px;">Biên LN: ${canCost ? `${dataset.executive.grossMarginPct.toFixed(1)}%` : '—'}</div>
      </div>
      <div style="border:1px solid #cbd5e1;border-top:3px solid #0284c7;padding:8px 10px;border-radius:6px;">
        <div style="font-size:10px;color:#0284c7;font-weight:700;text-transform:uppercase;">Thanh khoản (111 + 112)</div>
        <div style="font-size:15px;font-weight:800;margin-top:4px;color:#0f172a;font-variant-numeric:tabular-nums;">${esc(fmtCompactVnd(dataset.finance.totalLiquidityVnd))}</div>
        <div style="font-size:10px;color:#64748b;margin-top:2px;">Dòng tiền thuần: ${esc(fmtCompactVnd(dataset.finance.netCashFlowVnd))}</div>
      </div>
      <div style="border:1px solid #cbd5e1;border-top:3px solid #d97706;padding:8px 10px;border-radius:6px;">
        <div style="font-size:10px;color:#b45309;font-weight:700;text-transform:uppercase;">Tồn kho & AR/AP</div>
        <div style="font-size:15px;font-weight:800;margin-top:4px;color:#0f172a;font-variant-numeric:tabular-nums;">${esc(fmtCompactVnd(dataset.inventory.totalValueVnd))}</div>
        <div style="font-size:10px;color:#64748b;margin-top:2px;">AR ${esc(fmtCompactVnd(dataset.executive.arOpenVnd))} · AP ${esc(fmtCompactVnd(dataset.executive.apOpenVnd))}</div>
      </div>
    </div>

    <h3 style="font-size:12px;font-weight:700;color:#0F766E;text-transform:uppercase;margin:12px 0 6px;border-bottom:1px solid #e2e8f0;padding-bottom:4px;">
      I. Tổng hợp 9 Trụ cột Vận hành ERP
    </h3>
    <table style="width:100%;border-collapse:collapse;font-size:11px;margin-bottom:12px;">
      <thead>
        <tr style="background:#f8fafc;">
          <th style="text-align:left;padding:6px;border:1px solid #cbd5e1;">Trụ cột</th>
          <th style="text-align:left;padding:6px;border:1px solid #cbd5e1;">Chỉ số Trọng tâm</th>
          <th style="text-align:left;padding:6px;border:1px solid #cbd5e1;">Cảnh báo / Kiểm soát</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="padding:5px 6px;border:1px solid #e2e8f0;font-weight:600;">1. Tổng quan Điều hành</td>
          <td style="padding:5px 6px;border:1px solid #e2e8f0;">DT ${esc(fmtVnd(dataset.executive.totalRevenueVnd))} · ${dataset.executive.totalOrdersCount} đơn</td>
          <td style="padding:5px 6px;border:1px solid #e2e8f0;">Biên LN ${canCost ? `${dataset.executive.grossMarginPct.toFixed(1)}%` : 'Ẩn RBAC'}</td>
        </tr>
        <tr>
          <td style="padding:5px 6px;border:1px solid #e2e8f0;font-weight:600;">2. Bán hàng 7 Chiều</td>
          <td style="padding:5px 6px;border:1px solid #e2e8f0;">${dataset.sales7d.branch.length} chi nhánh · ${dataset.sales7d.channel.length} kênh · ${dataset.sales7d.customer.length} khách</td>
          <td style="padding:5px 6px;border:1px solid #e2e8f0;">Top kênh: ${esc(dataset.sales7d.channel[0]?.label || '—')}</td>
        </tr>
        <tr>
          <td style="padding:5px 6px;border:1px solid #e2e8f0;font-weight:600;">3. Kho vận & XNT FEFO</td>
          <td style="padding:5px 6px;border:1px solid #e2e8f0;">Tồn ${esc(fmtVnd(dataset.inventory.totalValueVnd))} · Nhập ${dataset.inventory.inPeriodQty} / Xuất ${dataset.inventory.outPeriodQty}</td>
          <td style="padding:5px 6px;border:1px solid #e2e8f0;">${dataset.inventory.lowStockCount} dưới min · ${dataset.inventory.nearExpiryCount} cận date · Hao hụt ${esc(fmtCompactVnd(dataset.inventory.wastageLossVnd))}</td>
        </tr>
        <tr>
          <td style="padding:5px 6px;border:1px solid #e2e8f0;font-weight:600;">4. Mua hàng & NCC</td>
          <td style="padding:5px 6px;border:1px solid #e2e8f0;">${dataset.procurement.totalRfqs} PO · ${esc(fmtVnd(dataset.procurement.totalPoValueVnd))} · Fill Rate ${dataset.procurement.fillRatePct.toFixed(1)}%</td>
          <td style="padding:5px 6px;border:1px solid #e2e8f0;">Landed Cost ${esc(fmtCompactVnd(dataset.procurement.totalLandedCostVnd))} · Trả NCC ${esc(fmtCompactVnd(dataset.procurement.totalReturnsVnd))}</td>
        </tr>
        <tr>
          <td style="padding:5px 6px;border:1px solid #e2e8f0;font-weight:600;">5. DMS & Giao vận COD</td>
          <td style="padding:5px 6px;border:1px solid #e2e8f0;">${dataset.dmsCod.totalRoutes} tuyến · Check-in ${dataset.dmsCod.checkInRatePct.toFixed(1)}% · Giao vận ${dataset.dmsCod.deliveryOrdersCount} đơn</td>
          <td style="padding:5px 6px;border:1px solid #e2e8f0;">COD chờ tất toán: ${esc(fmtVnd(dataset.dmsCod.codPendingVnd))}</td>
        </tr>
        <tr>
          <td style="padding:5px 6px;border:1px solid #e2e8f0;font-weight:600;">6. Quản lý Hợp đồng</td>
          <td style="padding:5px 6px;border:1px solid #e2e8f0;">e-Sign ${dataset.contracts.esignSigned}/${dataset.contracts.esignTotal} · Nhượng quyền ${dataset.contracts.franchiseCount} HĐ</td>
          <td style="padding:5px 6px;border:1px solid #e2e8f0;">Royalty dự kiến/tháng: ${esc(fmtVnd(dataset.contracts.franchiseRoyaltyEstVnd))}</td>
        </tr>
        <tr>
          <td style="padding:5px 6px;border:1px solid #e2e8f0;font-weight:600;">7. Tài chính, Quỹ & Tuổi nợ</td>
          <td style="padding:5px 6px;border:1px solid #e2e8f0;">111: ${esc(fmtCompactVnd(dataset.finance.cash111Vnd))} · 112: ${esc(fmtCompactVnd(dataset.finance.bank112Vnd))}</td>
          <td style="padding:5px 6px;border:1px solid #e2e8f0;">AR quá hạn ${esc(fmtCompactVnd(dataset.finance.arOverdueVnd))} · AP quá hạn ${esc(fmtCompactVnd(dataset.finance.apOverdueVnd))}</td>
        </tr>
        <tr>
          <td style="padding:5px 6px;border:1px solid #e2e8f0;font-weight:600;">8. Sản xuất MRP/QC, Bảo trì & Xe</td>
          <td style="padding:5px 6px;border:1px solid #e2e8f0;">${dataset.mrpFleet.moDone}/${dataset.mrpFleet.moTotal} lệnh SX · QC Đạt ${dataset.mrpFleet.qcPassRatePct.toFixed(1)}%</td>
          <td style="padding:5px 6px;border:1px solid #e2e8f0;">${dataset.mrpFleet.maintOpen} bảo trì mở · ${dataset.mrpFleet.fleetExpiringDocsCount} xe sắp hạn ĐK/BH</td>
        </tr>
        <tr>
          <td style="padding:5px 6px;border:1px solid #e2e8f0;font-weight:600;">9. HRM, Marketing & Phê duyệt</td>
          <td style="padding:5px 6px;border:1px solid #e2e8f0;">${dataset.hrmMktApproval.employeesActive} NS · Quỹ lương ${esc(fmtCompactVnd(dataset.hrmMktApproval.monthlyPayrollVnd))}</td>
          <td style="padding:5px 6px;border:1px solid #e2e8f0;">${dataset.hrmMktApproval.approvalsPending} phiếu chờ duyệt (${esc(fmtCompactVnd(dataset.hrmMktApproval.approvalsPendingValueVnd))})</td>
        </tr>
      </tbody>
    </table>

    <h3 style="font-size:12px;font-weight:700;color:#0F766E;text-transform:uppercase;margin:12px 0 6px;border-bottom:1px solid #e2e8f0;padding-bottom:4px;">
      II. Top Sản phẩm / SKU Doanh thu cao nhất
    </h3>
    <table style="width:100%;border-collapse:collapse;font-size:11px;margin-bottom:12px;">
      <thead>
        <tr style="background:#f8fafc;">
          <th style="padding:5px;border:1px solid #cbd5e1;width:32px;">#</th>
          <th style="text-align:left;padding:5px;border:1px solid #cbd5e1;">Sản phẩm / SKU</th>
          <th style="text-align:right;padding:5px;border:1px solid #cbd5e1;">SL</th>
          <th style="text-align:right;padding:5px;border:1px solid #cbd5e1;">Doanh thu</th>
          <th style="text-align:right;padding:5px;border:1px solid #cbd5e1;">Biên LN</th>
        </tr>
      </thead>
      <tbody>${topProdHtml || '<tr><td colspan="5" style="text-align:center;padding:8px;color:#94a3b8;">Chưa có phát sinh</td></tr>'}</tbody>
    </table>

    <h3 style="font-size:12px;font-weight:700;color:#0F766E;text-transform:uppercase;margin:12px 0 6px;border-bottom:1px solid #e2e8f0;padding-bottom:4px;">
      III. Phân tích Tuổi nợ Phải thu (AR 131) & Phải trả (AP 331)
    </h3>
    <table style="width:100%;border-collapse:collapse;font-size:11px;margin-bottom:18px;">
      <thead>
        <tr style="background:#f8fafc;">
          <th style="text-align:left;padding:5px;border:1px solid #cbd5e1;">Khung tuổi nợ</th>
          <th style="text-align:right;padding:5px;border:1px solid #cbd5e1;">Số khoản AR</th>
          <th style="text-align:right;padding:5px;border:1px solid #cbd5e1;">Phải thu AR 131</th>
          <th style="text-align:right;padding:5px;border:1px solid #cbd5e1;">Số khoản AP</th>
          <th style="text-align:right;padding:5px;border:1px solid #cbd5e1;">Phải trả AP 331</th>
        </tr>
      </thead>
      <tbody>${arAgingHtml}</tbody>
    </table>

    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px;text-align:center;margin-top:24px;font-size:11px;">
      <div>
        <strong>Người lập biểu</strong>
        <div style="color:#64748b;font-size:10px;margin-top:2px;">(Ký, ghi rõ họ tên)</div>
        <div style="height:56px;"></div>
      </div>
      <div>
        <strong>Kế toán trưởng</strong>
        <div style="color:#64748b;font-size:10px;margin-top:2px;">(Ký, đóng dấu xác nhận)</div>
        <div style="height:56px;"></div>
      </div>
      <div>
        <strong>Tổng Giám đốc · CIP ROAR Coffee</strong>
        <div style="color:#64748b;font-size:10px;margin-top:2px;">(Phê duyệt điều hành)</div>
        <div style="height:56px;"></div>
      </div>
    </div>
  `;

  const detail: ErpPrintPreviewPayload = {
    title: 'Báo cáo Tổng hợp 360° — CIP ROAR Coffee Vietnam',
    docCode: `BC360-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`,
    docType: 'report',
    bodyHtml,
    preferredSize: 'A4',
  };

  window.dispatchEvent(new CustomEvent(ERP_PRINT_PREVIEW_EVENT, { detail }));
}
