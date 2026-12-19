import type {
  ErpAttendanceRecord,
  ErpCashTransaction,
  ErpDebtEntry,
  ErpEmployeeProfile,
  ErpSalesOrder,
  ErpStockLot,
} from '../../types/erpTypes';
import type { ExcelPayload, PptPayload, WordPayload } from '../types';
import {
  type CompanyAutoFillProfile,
  loadCompanyProfile,
  saveCompanyProfile,
} from '../utils/automationEngine';

export interface CompanySsotProfile extends CompanyAutoFillProfile {
  bankBin: string;
  sealTitle: string;
  defaultPaymentTerms: string;
  updatedAt: number;
}

export interface SyncedPayrollEmployee {
  id: string;
  code: string;
  name: string;
  role: string;
  gross: number;
  dependents: number;
  region: 1 | 2 | 3 | 4;
  department?: string;
  workedDays?: number;
  standardDays?: number;
  lateCount?: number;
  lateMinutes?: number;
  otHours?: number;
  bankName?: string;
  bankAccountNo?: string;
  bankAccountHolder?: string;
}

export interface ContractDocumentLink {
  id: string;
  orderCode: string;
  customerName: string;
  amountVnd: number;
  dueDate: string;
  docTitle: string;
  docType: 'contract' | 'quotation';
  esignSubmitted: boolean;
  esignSigned?: boolean;
  esignHashPreview?: string;
  expiryAlertId?: string;
  createdAt: string;
}

export interface ErpLiveSnapshotSummary {
  ordersCount: number;
  revenueVnd: number;
  paidRevenueVnd: number;
  cashInVnd: number;
  cashOutVnd: number;
  cashNetVnd: number;
  arRemainingVnd: number;
  arOverdueCount: number;
  apRemainingVnd: number;
  stockLotCount: number;
  stockValueVnd: number;
  nearExpiryLotCount: number;
  employeeCount: number;
  payrollGrossVnd: number;
  journalsCount: number;
}

const SSOT_STORAGE_KEY = 'nexo_company_ssot_v1';
const PAYROLL_SYNC_KEY = 'nexo_vina_payroll_sync_v1';
const CONTRACT_LINKS_KEY = 'nexo_vina_contract_links_v1';
const CASHFLOW_STORAGE_KEY = 'vinaoffice_cashflow_v1';
const CRM_STORAGE_KEY = 'vinaoffice_vinacrm_v1';
const EXPIRY_STORAGE_KEY = 'vinaoffice_expiry_alerts_v1';

export const VIETQR_COMMON_BINS: Array<{ bin: string; shortName: string; name: string }> = [
  { bin: '970436', shortName: 'VCB', name: 'Vietcombank' },
  { bin: '970407', shortName: 'TCB', name: 'Techcombank' },
  { bin: '970415', shortName: 'CTG', name: 'VietinBank' },
  { bin: '970418', shortName: 'BID', name: 'BIDV' },
  { bin: '970422', shortName: 'MB', name: 'MB Bank' },
  { bin: '970416', shortName: 'ACB', name: 'ACB' },
  { bin: '970432', shortName: 'VPB', name: 'VPBank' },
  { bin: '970423', shortName: 'TPB', name: 'TPBank' },
  { bin: '970403', shortName: 'STB', name: 'Sacombank' },
  { bin: '970405', shortName: 'VBA', name: 'Agribank' },
];

export function loadCompanySsotProfile(): CompanySsotProfile {
  const base = loadCompanyProfile();
  if (typeof window === 'undefined') {
    return {
      ...base,
      bankBin: '970407',
      sealTitle: base.companyName,
      defaultPaymentTerms: 'Thanh toán 100% trong vòng 15 ngày kể từ ngày ký và nhận hóa đơn VAT.',
      updatedAt: 0,
    };
  }
  try {
    const raw = localStorage.getItem(SSOT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CompanySsotProfile>;
      return {
        ...base,
        ...parsed,
        bankBin: parsed.bankBin || '970407',
        sealTitle: parsed.sealTitle || parsed.companyName || base.companyName,
        defaultPaymentTerms:
          parsed.defaultPaymentTerms ||
          'Thanh toán 100% trong vòng 15 ngày kể từ ngày ký và nhận hóa đơn VAT.',
        updatedAt: Number(parsed.updatedAt || 0),
      };
    }
  } catch {
    // ignore corrupted storage
  }
  return {
    ...base,
    bankBin: '970407',
    sealTitle: base.companyName,
    defaultPaymentTerms: 'Thanh toán 100% trong vòng 15 ngày kể từ ngày ký và nhận hóa đơn VAT.',
    updatedAt: 0,
  };
}

export function saveCompanySsotProfile(profile: CompanySsotProfile): void {
  const normalized: CompanySsotProfile = {
    ...profile,
    sealTitle: profile.sealTitle.trim() || profile.companyName.trim(),
    updatedAt: Date.now(),
  };
  saveCompanyProfile({
    companyName: normalized.companyName,
    taxCode: normalized.taxCode,
    address: normalized.address,
    city: normalized.city,
    representative: normalized.representative,
    representativeTitle: normalized.representativeTitle,
    phone: normalized.phone,
    email: normalized.email,
    website: normalized.website,
    bankAccount: normalized.bankAccount,
    bankName: normalized.bankName,
    logoDataUrl: normalized.logoDataUrl || '',
  });
  try {
    localStorage.setItem(SSOT_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // ignore storage quota
  }
}

export function buildVietQrPreviewUrl(profile: CompanySsotProfile, amountVnd: number, memo: string): string {
  const cleanAcc = profile.bankAccount.replace(/[^0-9A-Za-z]/g, '');
  if (!profile.bankBin || !cleanAcc) return '';
  const safeMemo = encodeURIComponent(memo.slice(0, 50));
  const safeName = encodeURIComponent(profile.companyName.slice(0, 50));
  const safeAmt = Math.max(0, Math.round(amountVnd));
  return `https://img.vietqr.io/image/${profile.bankBin}-${cleanAcc}-compact2.png?amount=${safeAmt}&addInfo=${safeMemo}&accountName=${safeName}`;
}

export function saveSyncedPayrollEmployees(list: SyncedPayrollEmployee[]): void {
  try {
    localStorage.setItem(
      PAYROLL_SYNC_KEY,
      JSON.stringify({ updatedAt: Date.now(), items: list })
    );
  } catch {
    // ignore
  }
}

export function loadSyncedPayrollEmployees(): { updatedAt: number; items: SyncedPayrollEmployee[] } {
  try {
    const raw = localStorage.getItem(PAYROLL_SYNC_KEY);
    if (!raw) return { updatedAt: 0, items: [] };
    const parsed = JSON.parse(raw) as { updatedAt?: number; items?: SyncedPayrollEmployee[] };
    return {
      updatedAt: Number(parsed.updatedAt || 0),
      items: Array.isArray(parsed.items) ? parsed.items : [],
    };
  } catch {
    return { updatedAt: 0, items: [] };
  }
}

export function syncErpHrToPayrollBuffer(
  profiles: ErpEmployeeProfile[],
  attendanceRecords: ErpAttendanceRecord[] = [],
  periodYm?: string
): SyncedPayrollEmployee[] {
  const targetYm = periodYm || new Date().toISOString().slice(0, 7);
  const monthRecords = attendanceRecords.filter(
    (r) => r.date && r.date.startsWith(targetYm)
  );
  const attByCode = new Map<
    string,
    { days: Set<string>; lateCount: number; lateMinutes: number; otHours: number }
  >();
  for (const r of monthRecords) {
    const key = String(r.employeeCode || '').trim().toUpperCase();
    if (!key) continue;
    const cur = attByCode.get(key) || {
      days: new Set<string>(),
      lateCount: 0,
      lateMinutes: 0,
      otHours: 0,
    };
    cur.days.add(r.date);
    if (r.lateMinutes > 0 || r.status === 'late') {
      cur.lateCount += 1;
      cur.lateMinutes += Math.max(0, Number(r.lateMinutes || 0));
    }
    const hrs = Number(r.workedHours || 0);
    if (hrs > 8) {
      cur.otHours += Math.round((hrs - 8) * 10) / 10;
    }
    attByCode.set(key, cur);
  }

  const mapped: SyncedPayrollEmployee[] = profiles
    .filter((p) => p.employmentStatus !== 'resigned')
    .map((p, idx) => {
      const code = p.employeeCode || `NV-${String(idx + 1).padStart(3, '0')}`;
      const att = attByCode.get(code.trim().toUpperCase());
      const baseGross = Math.max(
        0,
        Math.round(
          Number(p.baseSalaryVnd || 0) +
            Number(p.positionAllowanceVnd || 0) +
            Number(p.mealAllowanceVnd || 0) +
            Number(p.transportPhoneAllowanceVnd || 0)
        )
      );
      return {
        id: p.id || `erp_emp_${idx}`,
        code,
        name: p.fullName || 'Nhân sự',
        role: p.jobTitle || p.departmentName || 'Chuyên viên',
        gross: baseGross,
        dependents: Math.max(0, Math.round(Number(p.dependentsCount || 0))),
        region: 1,
        department: p.departmentName,
        workedDays: att ? att.days.size : undefined,
        standardDays: 26,
        lateCount: att ? att.lateCount : 0,
        lateMinutes: att ? att.lateMinutes : 0,
        otHours: att ? Math.round(att.otHours * 10) / 10 : 0,
        bankName: p.bankName || '',
        bankAccountNo: p.bankAccountNo || '',
        bankAccountHolder: p.bankAccountHolder || p.fullName || '',
      };
    });
  saveSyncedPayrollEmployees(mapped);
  return mapped;
}

export function syncEsignStatusToContractLinks(
  esignDocs: Array<{ title?: string; status?: string; sha256Hash?: string; contentHash?: string }>
): ContractDocumentLink[] {
  const current = loadContractLinks();
  if (current.length === 0 || esignDocs.length === 0) return current;
  let changed = false;
  const next = current.map((link) => {
    const match = esignDocs.find(
      (e) =>
        e.title &&
        (e.title.includes(link.orderCode) || e.title.trim() === link.docTitle.trim())
    );
    if (!match) return link;
    const isSigned = String(match.status || '').toLowerCase() === 'signed';
    const hash = String(match.sha256Hash || match.contentHash || '').slice(0, 12);
    if (link.esignSigned !== isSigned || (hash && link.esignHashPreview !== hash)) {
      changed = true;
      return {
        ...link,
        esignSubmitted: true,
        esignSigned: isSigned,
        esignHashPreview: hash || link.esignHashPreview,
      };
    }
    return link;
  });
  if (changed) {
    try {
      localStorage.setItem(CONTRACT_LINKS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

export function syncErpCashflowToVinaCashflow(
  transactions: ErpCashTransaction[]
): { added: number; total: number } {
  let existing: Array<{
    id: string;
    date: string;
    type: 'in' | 'out';
    category: string;
    description: string;
    amount: number;
  }> = [];
  try {
    const raw = localStorage.getItem(CASHFLOW_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) existing = parsed;
    }
  } catch {
    // ignore
  }
  const byId = new Map(existing.map((item) => [item.id, item]));
  const categoryLabel: Record<string, string> = {
    receipt_sales: 'Doanh thu bán hàng',
    receipt_ar: 'Thu công nợ khách hàng',
    payment_ap: 'Nhập hàng / NCC',
    payment_expense: 'Chi vận hành khác',
    remittance_out: 'Nộp quỹ chi nhánh',
    remittance_in: 'Nhận nộp quỹ',
    shift_float: 'Tiền lẻ đầu ca',
    variance_adj: 'Điều chỉnh quỹ',
  };
  let added = 0;
  for (const tx of transactions) {
    const id = `erp_${tx.id}`;
    const nextItem = {
      id,
      date: (tx.date || new Date().toISOString()).slice(0, 10),
      type: tx.direction === 'in' ? ('in' as const) : ('out' as const),
      category: categoryLabel[tx.category] || (tx.direction === 'in' ? 'Thu khác' : 'Chi vận hành khác'),
      description: `[NEXO ${tx.code}] ${tx.counterpartyName || tx.vaultName}`,
      amount: Math.max(0, Math.round(Number(tx.amountVnd || 0))),
    };
    if (!byId.has(id)) added += 1;
    byId.set(id, nextItem);
  }
  const merged = Array.from(byId.values()).sort((a, b) => b.date.localeCompare(a.date));
  try {
    localStorage.setItem(CASHFLOW_STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // ignore
  }
  return { added, total: merged.length };
}

export function syncErpOrdersAndLeadsToVinaCrm(
  salesOrders: ErpSalesOrder[],
  leads: Array<{
    id?: string;
    name?: string;
    phone?: string;
    company?: string;
    channel?: string;
    status?: string;
    dealValue?: number;
  }>
): { added: number; total: number } {
  let existing: Array<{
    id: string;
    companyName: string;
    taxCode: string;
    address: string;
    contactName: string;
    phone: string;
    email: string;
    dealValueM: number;
    stage: 'lead' | 'quoted' | 'negotiation' | 'won';
    note: string;
    updatedAt: number;
  }> = [];
  try {
    const raw = localStorage.getItem(CRM_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) existing = parsed;
    }
  } catch {
    // ignore
  }
  const byId = new Map(existing.map((c) => [c.id, c]));
  let added = 0;

  for (const l of leads) {
    const id = `erp_lead_${l.id || l.phone || l.name}`;
    const stage: 'lead' | 'quoted' | 'negotiation' | 'won' =
      l.status === 'won' || l.status === 'closed_won'
        ? 'won'
        : l.status === 'negotiation' || l.status === 'qualified'
        ? 'negotiation'
        : l.status === 'quoted' || l.status === 'proposal'
        ? 'quoted'
        : 'lead';
    if (!byId.has(id)) added += 1;
    byId.set(id, {
      id,
      companyName: l.company || l.name || 'Khách hàng NEXO',
      taxCode: '',
      address: '',
      contactName: l.name || '',
      phone: l.phone || '',
      email: '',
      dealValueM: Math.round((Number(l.dealValue || 0) / 1_000_000) * 100) / 100,
      stage,
      note: `[NEXO CRM · ${l.channel || 'Đa kênh'}]`,
      updatedAt: Date.now(),
    });
  }

  for (const o of salesOrders) {
    const id = `erp_so_${o.id}`;
    if (!byId.has(id)) added += 1;
    byId.set(id, {
      id,
      companyName: o.customerName || 'Khách hàng SO',
      taxCode: '',
      address: o.deliveryAddress || '',
      contactName: o.customerName || '',
      phone: o.customerPhone || '',
      email: '',
      dealValueM: Math.round((Number(o.totalVnd || 0) / 1_000_000) * 100) / 100,
      stage: o.paymentStatus === 'paid' ? 'won' : 'negotiation',
      note: `[NEXO SO ${o.code}] Kênh ${o.channel}`,
      updatedAt: Date.now(),
    });
  }

  const merged = Array.from(byId.values()).sort((a, b) => b.updatedAt - a.updatedAt);
  try {
    localStorage.setItem(CRM_STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // ignore
  }
  return { added, total: merged.length };
}

export function syncErpDebtsToExpiryAlerts(
  debts: ErpDebtEntry[],
  extraAlerts?: Array<{
    id: string;
    title: string;
    partner: string;
    category: 'contract' | 'warranty' | 'debt' | 'license';
    dueDate: string;
    amountText: string;
    sourceDocTitle?: string;
  }>
): { added: number; total: number } {
  let existing: Array<{
    id: string;
    title: string;
    partner: string;
    category: 'contract' | 'warranty' | 'debt' | 'license';
    dueDate: string;
    amountText: string;
    sourceDocTitle?: string;
    resolved: boolean;
    createdAt: number;
  }> = [];
  try {
    const raw = localStorage.getItem(EXPIRY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) existing = parsed;
    }
  } catch {
    // ignore
  }
  const byId = new Map(existing.map((a) => [a.id, a]));
  let added = 0;

  for (const d of debts) {
    if (d.status === 'paid' || d.remainingAmountVnd <= 0) continue;
    const id = `erp_debt_${d.id}`;
    if (!byId.has(id)) added += 1;
    byId.set(id, {
      id,
      title: `${d.accountCode === '131' ? 'Thu công nợ' : 'Trả công nợ'} ${d.code} (${d.sourceDocCode})`,
      partner: d.partnerName,
      category: 'debt',
      dueDate: (d.dueDate || new Date().toISOString()).slice(0, 10),
      amountText: `${Math.round(d.remainingAmountVnd).toLocaleString('vi-VN')} VNĐ`,
      sourceDocTitle: d.sourceDocCode,
      resolved: false,
      createdAt: Date.now(),
    });
  }

  for (const extra of extraAlerts || []) {
    if (!byId.has(extra.id)) added += 1;
    byId.set(extra.id, {
      ...extra,
      resolved: false,
      createdAt: Date.now(),
    });
  }

  const merged = Array.from(byId.values()).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  try {
    localStorage.setItem(EXPIRY_STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // ignore
  }
  return { added, total: merged.length };
}

export function loadContractLinks(): ContractDocumentLink[] {
  try {
    const raw = localStorage.getItem(CONTRACT_LINKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveContractLink(entry: ContractDocumentLink): ContractDocumentLink[] {
  const current = loadContractLinks().filter((x) => x.id !== entry.id);
  const next = [entry, ...current].slice(0, 80);
  try {
    localStorage.setItem(CONTRACT_LINKS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function computeErpLiveSummary(params: {
  salesOrders: ErpSalesOrder[];
  fallbackOrdersCount: number;
  fallbackOrdersRevenue: number;
  cashTransactions: ErpCashTransaction[];
  debts: ErpDebtEntry[];
  stockLots: ErpStockLot[];
  employees: ErpEmployeeProfile[];
  journalsCount: number;
}): ErpLiveSnapshotSummary {
  const hasRichOrders = params.salesOrders.length > 0;
  const revenueVnd = hasRichOrders
    ? params.salesOrders.reduce((s, o) => s + Number(o.totalVnd || 0), 0)
    : params.fallbackOrdersRevenue;
  const paidRevenueVnd = hasRichOrders
    ? params.salesOrders
        .filter((o) => o.paymentStatus === 'paid')
        .reduce((s, o) => s + Number(o.totalVnd || 0), 0)
    : 0;

  let cashInVnd = 0;
  let cashOutVnd = 0;
  for (const tx of params.cashTransactions) {
    if (tx.direction === 'in') cashInVnd += Number(tx.amountVnd || 0);
    else cashOutVnd += Number(tx.amountVnd || 0);
  }

  let arRemainingVnd = 0;
  let arOverdueCount = 0;
  let apRemainingVnd = 0;
  for (const d of params.debts) {
    if (d.status === 'paid') continue;
    if (d.accountCode === '131') {
      arRemainingVnd += Number(d.remainingAmountVnd || 0);
      if (d.status === 'overdue') arOverdueCount += 1;
    } else {
      apRemainingVnd += Number(d.remainingAmountVnd || 0);
    }
  }

  const nowMs = Date.now();
  let stockValueVnd = 0;
  let nearExpiryLotCount = 0;
  for (const lot of params.stockLots) {
    stockValueVnd += Number(lot.qtyOnHand || 0) * Number(lot.unitCostVnd || 0);
    if (lot.expiryDate && lot.qtyOnHand > 0) {
      const daysLeft = Math.round((new Date(`${lot.expiryDate}T00:00:00`).getTime() - nowMs) / 86400_000);
      if (daysLeft <= (lot.nearExpiryDays || 30)) nearExpiryLotCount += 1;
    }
  }

  const activeEmployees = params.employees.filter((e) => e.employmentStatus !== 'resigned');
  const payrollGrossVnd = activeEmployees.reduce((s, e) => s + Number(e.baseSalaryVnd || 0), 0);

  return {
    ordersCount: hasRichOrders ? params.salesOrders.length : params.fallbackOrdersCount,
    revenueVnd,
    paidRevenueVnd,
    cashInVnd,
    cashOutVnd,
    cashNetVnd: cashInVnd - cashOutVnd,
    arRemainingVnd,
    arOverdueCount,
    apRemainingVnd,
    stockLotCount: params.stockLots.length,
    stockValueVnd,
    nearExpiryLotCount,
    employeeCount: activeEmployees.length,
    payrollGrossVnd,
    journalsCount: params.journalsCount,
  };
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtVnd(n: number): string {
  return Math.round(n).toLocaleString('vi-VN');
}

export function buildSmartContractWordPayload(
  order: ErpSalesOrder,
  ssot: CompanySsotProfile,
  docType: 'contract' | 'quotation'
): WordPayload {
  const today = new Date();
  const dateStr = `Ngày ${today.getDate()} tháng ${today.getMonth() + 1} năm ${today.getFullYear()}`;
  const titleText =
    docType === 'contract'
      ? `HỢP ĐỒNG MUA BÁN HÀNG HÓA / DỊCH VỤ`
      : `BÁO GIÁ CHÍNH THỨC (${order.code})`;
  const rowsHtml = (order.lines || [])
    .map(
      (ln, idx) => `
      <tr>
        <td style="text-align:center">${idx + 1}</td>
        <td>${escapeHtml(ln.productName || ln.sku)}</td>
        <td style="text-align:center">${escapeHtml(ln.unit || 'Đv')}</td>
        <td style="text-align:right">${Number(ln.qty || 0).toLocaleString('vi-VN')}</td>
        <td style="text-align:right">${fmtVnd(ln.unitPriceVnd || 0)}</td>
        <td style="text-align:right">${fmtVnd(ln.lineTotalVnd || Number(ln.qty || 0) * Number(ln.unitPriceVnd || 0))}</td>
      </tr>`
    )
    .join('');

  const html = `
    <table style="width:100%; border:none; margin-bottom:12px;">
      <tr>
        <td style="width:45%; border:none; text-align:center; vertical-align:top;">
          <strong>${escapeHtml(ssot.companyName)}</strong><br/>
          <span style="font-size:12px">MST: ${escapeHtml(ssot.taxCode || '—')}</span><br/>
          <span style="font-size:12px">Số: ${escapeHtml(order.code)}/${today.getFullYear()}/${docType === 'contract' ? 'HĐMB' : 'BG'}</span>
        </td>
        <td style="width:55%; border:none; text-align:center; vertical-align:top;">
          <strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/>
          <strong>Độc lập - Tự do - Hạnh phúc</strong><br/>
          <em style="font-size:12px">${escapeHtml(ssot.city || 'TP. Hồ Chí Minh')}, ${dateStr}</em>
        </td>
      </tr>
    </table>
    <h1 style="text-align:center">${titleText}</h1>
    <p style="text-align:center"><em>Liên kết trực tiếp đơn bán NEXO ERP: <strong>${escapeHtml(order.code)}</strong></em></p>
    <hr/>
    <h2>BÊN BÁN / BÊN CUNG CẤP (BÊN A)</h2>
    <ul>
      <li><strong>Tên pháp nhân:</strong> ${escapeHtml(ssot.companyName)}</li>
      <li><strong>Mã số thuế:</strong> ${escapeHtml(ssot.taxCode || '—')}</li>
      <li><strong>Địa chỉ:</strong> ${escapeHtml(ssot.address || '—')}</li>
      <li><strong>Đại diện:</strong> ${escapeHtml(ssot.representative || '—')} — Chức vụ: ${escapeHtml(ssot.representativeTitle || 'Giám đốc')}</li>
      <li><strong>Tài khoản ngân hàng:</strong> ${escapeHtml(ssot.bankAccount || '—')} (${escapeHtml(ssot.bankName || '—')})</li>
      <li><strong>Liên hệ:</strong> ${escapeHtml(ssot.phone || '—')} | ${escapeHtml(ssot.email || '—')}</li>
    </ul>
    <h2>BÊN MUA / KHÁCH HÀNG (BÊN B)</h2>
    <ul>
      <li><strong>Tên khách hàng:</strong> ${escapeHtml(order.customerName)}</li>
      <li><strong>Số điện thoại:</strong> ${escapeHtml(order.customerPhone || '—')}</li>
      <li><strong>Địa chỉ giao hàng:</strong> ${escapeHtml(order.deliveryAddress || 'Theo xác nhận đơn hàng')}</li>
      <li><strong>Hạn thanh toán:</strong> ${escapeHtml(order.dueDate || 'Theo thỏa thuận')} (${escapeHtml(order.paymentTerms)})</li>
    </ul>
    <h2>ĐIỀU 1. DANH MỤC HÀNG HÓA & GIÁ TRỊ</h2>
    <table border="1" style="width:100%; border-collapse:collapse;">
      <thead>
        <tr>
          <th>STT</th><th>Sản phẩm / Dịch vụ</th><th>ĐVT</th><th>SL</th><th>Đơn giá (VNĐ)</th><th>Thành tiền (VNĐ)</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml || `<tr><td colspan="6" style="text-align:center">Theo chi tiết đơn ${escapeHtml(order.code)}</td></tr>`}
      </tbody>
    </table>
    <p style="text-align:right; margin-top:8px;">
      Tạm tính: <strong>${fmtVnd(order.subtotalVnd)} ₫</strong><br/>
      Chiết khấu: <strong>${fmtVnd(order.discountVnd)} ₫</strong><br/>
      Thuế GTGT: <strong>${fmtVnd(order.taxVnd || 0)} ₫</strong><br/>
      <span style="font-size:16px"><strong>TỔNG CỘNG THANH TOÁN: ${fmtVnd(order.totalVnd)} ₫</strong></span>
    </p>
    <h2>ĐIỀU 2. ĐIỀU KHOẢN THANH TOÁN & HIỆU LỰC</h2>
    <p>${escapeHtml(ssot.defaultPaymentTerms)}</p>
    <p>Hợp đồng/báo giá này được khởi tạo tự động từ dữ liệu gốc NEXO ERP và có thể trình ký điện tử xác thực mã băm SHA-256.</p>
    <table style="width:100%; border:none; margin-top:24px;">
      <tr>
        <td style="width:50%; border:none; text-align:center;">
          <strong>ĐẠI DIỆN BÊN A</strong><br/><em>(Ký, ghi rõ họ tên và đóng dấu)</em><br/><br/><br/>
          <strong>${escapeHtml(ssot.representative || '……………………')}</strong>
        </td>
        <td style="width:50%; border:none; text-align:center;">
          <strong>ĐẠI DIỆN BÊN B</strong><br/><em>(Ký, ghi rõ họ tên)</em><br/><br/><br/>
          <strong>${escapeHtml(order.customerName)}</strong>
        </td>
      </tr>
    </table>
  `.trim();

  return {
    html,
    fontFamily: 'Plus Jakarta Sans',
    pageSize: 'A4',
    margins: 'normal',
    zoom: 100,
  };
}

export function buildPeriodClosingPack(
  periodLabel: string,
  summary: ErpLiveSnapshotSummary,
  ssot: CompanySsotProfile,
  actorName: string
): {
  sheetTitle: string;
  sheetPayload: ExcelPayload;
  slideTitle: string;
  slidePayload: PptPayload;
  docTitle: string;
  docPayload: WordPayload;
} {
  const today = new Date();
  const dateVi = today.toLocaleDateString('vi-VN');
  const folderDate = periodLabel.replace(/[^\w\d/-]/g, '_');

  const sheetCells: Record<string, string> = {
    A1: `${ssot.companyName} — BÁO CÁO TỔNG HỢP CUỐI KỲ ${periodLabel}`,
    A2: `MST: ${ssot.taxCode || '—'} | Ngày lập: ${dateVi} | Người lập: ${actorName}`,
    A4: 'STT',
    B4: 'Chỉ tiêu vận hành & tài chính',
    C4: 'Đơn vị',
    D4: 'Số liệu thực tế',
    E4: 'Ghi chú',
    A5: '1', B5: 'Tổng số đơn hàng bán (SO)', C5: 'Đơn', D5: String(summary.ordersCount), E5: 'Nguồn: NEXO Sales',
    A6: '2', B6: 'Tổng doanh thu ghi nhận', C6: 'VND', D6: String(Math.round(summary.revenueVnd)), E6: `Đã thu: ${fmtVnd(summary.paidRevenueVnd)} ₫`,
    A7: '3', B7: 'Tổng thu Sổ quỹ', C7: 'VND', D7: String(Math.round(summary.cashInVnd)), E7: 'Nguồn: Sổ quỹ ERP',
    A8: '4', B8: 'Tổng chi Sổ quỹ', C8: 'VND', D8: String(Math.round(summary.cashOutVnd)), E8: 'Nguồn: Sổ quỹ ERP',
    A9: '5', B9: 'Dòng tiền thuần (Thu - Chi)', C9: 'VND', D9: '=D7-D8', E9: 'Công thức tự động',
    A10: '6', B10: 'Công nợ phải thu (TK 131)', C10: 'VND', D10: String(Math.round(summary.arRemainingVnd)), E10: `${summary.arOverdueCount} khoản quá hạn`,
    A11: '7', B11: 'Công nợ phải trả (TK 331)', C11: 'VND', D11: String(Math.round(summary.apRemainingVnd)), E11: 'NCC chưa tất toán',
    A12: '8', B12: 'Giá trị tồn kho FEFO', C12: 'VND', D12: String(Math.round(summary.stockValueVnd)), E12: `${summary.stockLotCount} lô (${summary.nearExpiryLotCount} cận hạn)`,
    A13: '9', B13: 'Quỹ lương cơ bản HRM', C13: 'VND', D13: String(Math.round(summary.payrollGrossVnd)), E13: `${summary.employeeCount} nhân sự hoạt động`,
    A14: '10', B14: 'Chênh lệch AR - AP', C14: 'VND', D14: '=D10-D11', E14: 'Vị thế công nợ ròng',
    A15: '11', B15: 'Tổng bút toán Sổ cái GL', C15: 'Chứng từ', D15: String(summary.journalsCount), E15: 'TT200 / TT133',
  };

  const sheetPayload: ExcelPayload = {
    activeSheetId: 'closing_sheet_1',
    sheets: [
      {
        id: 'closing_sheet_1',
        name: `ChotKy_${folderDate}`.slice(0, 28),
        colCount: 8,
        cells: sheetCells,
        styles: {
          A1: { bold: true, bg: '#1e1b4b', color: '#ffffff' },
          A4: { bold: true, bg: '#eef2ff', align: 'center' },
          B4: { bold: true, bg: '#eef2ff', align: 'center' },
          C4: { bold: true, bg: '#eef2ff', align: 'center' },
          D4: { bold: true, bg: '#eef2ff', align: 'center' },
          E4: { bold: true, bg: '#eef2ff', align: 'center' },
          D9: { bold: true, bg: '#ecfdf5', color: '#065f46', align: 'right' },
          D14: { bold: true, bg: '#fef3c7', color: '#92400e', align: 'right' },
        },
      },
    ],
  };

  const slidePayload: PptPayload = {
    theme: 'navy',
    transition: 'fade',
    activeSlideIndex: 0,
    slides: [
      {
        id: 'close_s1',
        layout: 'title',
        title: `BÁO CÁO CHỐT KỲ ${periodLabel}`,
        speakerNotes: `Tổng hợp tự động từ NEXO ERP cho ${ssot.companyName}.`,
        elements: [
          {
            id: 'cs1_t',
            type: 'heading',
            x: 8, y: 15, w: 84, h: 18,
            content: `BÁO CÁO CHỐT KỲ ${periodLabel}`,
            fontSize: 30, bold: true, color: '#ffffff',
          },
          {
            id: 'cs1_s',
            type: 'text',
            x: 8, y: 34, w: 84, h: 10,
            content: `${ssot.companyName} · MST ${ssot.taxCode || '—'} · Ngày ${dateVi}`,
            fontSize: 15, color: '#cbd5e1',
          },
          {
            id: 'cs1_k1',
            type: 'kpi',
            x: 8, y: 54, w: 26, h: 25,
            content: `${fmtVnd(summary.revenueVnd)} ₫`,
            subContent: `Doanh thu (${summary.ordersCount} đơn)`,
            bg: '#1e293b', color: '#38bdf8', borderRadius: 12,
          },
          {
            id: 'cs1_k2',
            type: 'kpi',
            x: 37, y: 54, w: 26, h: 25,
            content: `${fmtVnd(summary.cashNetVnd)} ₫`,
            subContent: 'Dòng tiền thuần Sổ quỹ',
            bg: '#1e293b', color: '#34d399', borderRadius: 12,
          },
          {
            id: 'cs1_k3',
            type: 'kpi',
            x: 66, y: 54, w: 26, h: 25,
            content: `${fmtVnd(summary.stockValueVnd)} ₫`,
            subContent: `Tồn kho FEFO (${summary.nearExpiryLotCount} cận hạn)`,
            bg: '#1e293b', color: '#fbbf24', borderRadius: 12,
          },
        ],
      },
      {
        id: 'close_s2',
        layout: 'bullets',
        title: '1. Dòng tiền & Công nợ 131 / 331',
        speakerNotes: 'Theo dõi thu hồi công nợ quá hạn và cân đối chi phí.',
        elements: [
          { id: 'cs2_h', type: 'heading', x: 8, y: 10, w: 84, h: 12, content: '1. Dòng tiền & Công nợ 131 / 331', fontSize: 24, bold: true },
          {
            id: 'cs2_b',
            type: 'text',
            x: 8, y: 26, w: 84, h: 60,
            fontSize: 17,
            content: [
              `• Tổng thu Sổ quỹ: ${fmtVnd(summary.cashInVnd)} ₫`,
              `• Tổng chi Sổ quỹ: ${fmtVnd(summary.cashOutVnd)} ₫`,
              `• Dòng tiền thuần: ${fmtVnd(summary.cashNetVnd)} ₫`,
              `• Phải thu TK 131: ${fmtVnd(summary.arRemainingVnd)} ₫ (${summary.arOverdueCount} khoản quá hạn)`,
              `• Phải trả TK 331: ${fmtVnd(summary.apRemainingVnd)} ₫`,
            ].join('\n'),
          },
        ],
      },
      {
        id: 'close_s3',
        layout: 'bullets',
        title: '2. Kho vận FEFO, Kế toán GL & Nhân sự HRM',
        speakerNotes: 'Số liệu thực tế đồng bộ từ các phân hệ lõi NEXO ERP.',
        elements: [
          { id: 'cs3_h', type: 'heading', x: 8, y: 10, w: 84, h: 12, content: '2. Kho vận FEFO, Kế toán GL & Nhân sự HRM', fontSize: 24, bold: true },
          {
            id: 'cs3_b',
            type: 'text',
            x: 8, y: 26, w: 84, h: 60,
            fontSize: 17,
            content: [
              `• Tổng số lô hàng WMS FEFO: ${summary.stockLotCount} lô (${summary.nearExpiryLotCount} lô cận hạn)`,
              `• Giá trị tồn kho theo giá vốn: ${fmtVnd(summary.stockValueVnd)} ₫`,
              `• Nhân sự đang làm việc: ${summary.employeeCount} người — Quỹ lương CB: ${fmtVnd(summary.payrollGrossVnd)} ₫`,
              `• Chứng từ Sổ cái GL đã ghi nhận: ${summary.journalsCount} bút toán`,
            ].join('\n'),
          },
        ],
      },
    ],
  };

  const docHtml = `
    <table style="width:100%; border:none; margin-bottom:12px;">
      <tr>
        <td style="width:45%; border:none; text-align:center; vertical-align:top;">
          <strong>${escapeHtml(ssot.companyName)}</strong><br/>
          <span style="font-size:12px">MST: ${escapeHtml(ssot.taxCode || '—')}</span><br/>
          <span style="font-size:12px">Số: BC-${escapeHtml(folderDate)}/${today.getFullYear()}</span>
        </td>
        <td style="width:55%; border:none; text-align:center; vertical-align:top;">
          <strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/>
          <strong>Độc lập - Tự do - Hạnh phúc</strong><br/>
          <em style="font-size:12px">${escapeHtml(ssot.city || 'TP. Hồ Chí Minh')}, ngày ${today.getDate()} tháng ${today.getMonth() + 1} năm ${today.getFullYear()}</em>
        </td>
      </tr>
    </table>
    <h1 style="text-align:center">BIÊN BẢN & BÁO CÁO CHỐT KỲ ${escapeHtml(periodLabel)}</h1>
    <p><strong>Kính gửi:</strong> Ban Giám đốc ${escapeHtml(ssot.companyName)}</p>
    <p><strong>Người lập báo cáo:</strong> ${escapeHtml(actorName)}</p>
    <h2>I. Kết quả Kinh doanh & Dòng tiền</h2>
    <ul>
      <li><strong>Doanh thu ghi nhận:</strong> ${fmtVnd(summary.revenueVnd)} ₫ (${summary.ordersCount} đơn bán SO; đã thu ${fmtVnd(summary.paidRevenueVnd)} ₫)</li>
      <li><strong>Sổ quỹ thực tế:</strong> Thu ${fmtVnd(summary.cashInVnd)} ₫ — Chi ${fmtVnd(summary.cashOutVnd)} ₫ — Dòng tiền thuần <strong>${fmtVnd(summary.cashNetVnd)} ₫</strong></li>
      <li><strong>Công nợ:</strong> Phải thu (131) ${fmtVnd(summary.arRemainingVnd)} ₫ (${summary.arOverdueCount} khoản quá hạn) | Phải trả (331) ${fmtVnd(summary.apRemainingVnd)} ₫</li>
    </ul>
    <h2>II. Tình hình Kho vận FEFO, Nhân sự & Kế toán</h2>
    <ul>
      <li><strong>Tồn kho FEFO:</strong> ${summary.stockLotCount} lô, tổng giá trị vốn ${fmtVnd(summary.stockValueVnd)} ₫ (${summary.nearExpiryLotCount} lô cận hạn cần ưu tiên xuất/khuyến mãi).</li>
      <li><strong>Nhân sự HRM:</strong> ${summary.employeeCount} nhân sự hoạt động, tổng quỹ lương cơ bản ${fmtVnd(summary.payrollGrossVnd)} ₫.</li>
      <li><strong>Sổ cái Kế toán GL:</strong> ${summary.journalsCount} bút toán đã hạch toán.</li>
    </ul>
    <h2>III. Kiến nghị Kỳ tiếp theo</h2>
    <p>Đề nghị khóa kỳ kế toán sau khi đối soát xong bảng kê VinaSheet đính kèm, ưu tiên thu hồi các khoản công nợ 131 quá hạn và xử lý các lô hàng cận date FEFO.</p>
    <table style="width:100%; border:none; margin-top:24px;">
      <tr>
        <td style="width:50%; border:none; text-align:center;">
          <strong>NGƯỜI LẬP BÁO CÁO</strong><br/><br/><br/>
          <strong>${escapeHtml(actorName)}</strong>
        </td>
        <td style="width:50%; border:none; text-align:center;">
          <strong>${escapeHtml((ssot.representativeTitle || 'GIÁM ĐỐC').toUpperCase())}</strong><br/><em>(Ký, ghi rõ họ tên và đóng dấu)</em><br/><br/><br/>
          <strong>${escapeHtml(ssot.representative || '……………………')}</strong>
        </td>
      </tr>
    </table>
  `.trim();

  return {
    sheetTitle: `Bảng tổng hợp Chốt kỳ ${periodLabel}`,
    sheetPayload,
    slideTitle: `Slide Họp Ban Giám đốc — Chốt kỳ ${periodLabel}`,
    slidePayload,
    docTitle: `Báo cáo Chốt kỳ ${periodLabel} (NĐ 30)`,
    docPayload: {
      html: docHtml,
      fontFamily: 'Plus Jakarta Sans',
      pageSize: 'A4',
      margins: 'normal',
      zoom: 100,
    },
  };
}
