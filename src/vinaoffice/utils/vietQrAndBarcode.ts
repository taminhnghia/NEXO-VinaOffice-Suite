import QRCode from 'qrcode';
import { removeVietnameseDiacritics } from './vietnameseTextUtils';

// ---------------------------------------------------------------------------
// 1. Official Napas 247 VietQR (EMVCo QR Specification + CRC16-CCITT)
// ---------------------------------------------------------------------------
export interface VnBankInfo {
  bin: string;
  shortName: string;
  name: string;
}

export const VN_BANKS: VnBankInfo[] = [
  { bin: '970436', shortName: 'Vietcombank', name: 'NH TMCP Ngoại Thương Việt Nam (VCB)' },
  { bin: '970407', shortName: 'Techcombank', name: 'NH TMCP Kỹ Thương Việt Nam (TCB)' },
  { bin: '970418', shortName: 'BIDV', name: 'NH TMCP Đầu tư và Phát triển VN' },
  { bin: '970415', shortName: 'VietinBank', name: 'NH TMCP Công Thương Việt Nam' },
  { bin: '970422', shortName: 'MB Bank', name: 'NH TMCP Quân Đội (MB)' },
  { bin: '970416', shortName: 'ACB', name: 'NH TMCP Á Châu' },
  { bin: '970432', shortName: 'VPBank', name: 'NH TMCP Việt Nam Thịnh Vượng' },
  { bin: '970423', shortName: 'TPBank', name: 'NH TMCP Tiên Phong' },
  { bin: '970403', shortName: 'Sacombank', name: 'NH TMCP Sài Gòn Thương Tín' },
  { bin: '970405', shortName: 'Agribank', name: 'NH Nông nghiệp & PTNT Việt Nam' },
  { bin: '970441', shortName: 'VIB', name: 'NH TMCP Quốc Tế Việt Nam' },
  { bin: '970437', shortName: 'HDBank', name: 'NH TMCP Phát triển TP.HCM' },
  { bin: '970443', shortName: 'SHB', name: 'NH TMCP Sài Gòn - Hà Nội' },
  { bin: '970448', shortName: 'OCB', name: 'NH TMCP Phương Đông' },
  { bin: '970426', shortName: 'MSB', name: 'NH TMCP Hàng Hải Việt Nam' },
  { bin: '970431', shortName: 'Eximbank', name: 'NH TMCP Xuất Nhập Khẩu VN' },
  { bin: '970440', shortName: 'SeABank', name: 'NH TMCP Đông Nam Á' },
  { bin: '970449', shortName: 'LPBank', name: 'NH TMCP Lộc Phát Việt Nam' },
];

function tlv(id: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${id}${len}${value}`;
}

function crc16Ccitt(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function buildVietQrPayload(params: {
  bankBin: string;
  accountNo: string;
  amount?: number;
  description?: string;
}): string {
  const bin = params.bankBin.replace(/\D/g, '').slice(0, 6);
  const acc = params.accountNo.replace(/\s+/g, '').slice(0, 25);
  const amt = params.amount && params.amount > 0 ? String(Math.round(params.amount)) : '';
  const memo = removeVietnameseDiacritics(params.description || '')
    .replace(/[^A-Za-z0-9 .\-_/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 50);

  const bankBeneficiary = tlv('00', bin) + tlv('01', acc);
  const napasInfo =
    tlv('00', 'A000000727') +
    tlv('01', bankBeneficiary) +
    tlv('02', 'QRIBFTTA');

  let payload =
    tlv('00', '01') +
    tlv('01', amt ? '12' : '11') +
    tlv('38', napasInfo) +
    tlv('53', '704');

  if (amt) payload += tlv('54', amt);
  payload += tlv('58', 'VN');
  if (memo) payload += tlv('62', tlv('08', memo));

  const toSign = `${payload}6304`;
  return `${toSign}${crc16Ccitt(toSign)}`;
}

export async function renderQrPngDataUrl(text: string, size = 240): Promise<string> {
  return QRCode.toDataURL(text, {
    width: size,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: { dark: '#0f172a', light: '#ffffff' },
  });
}

// ---------------------------------------------------------------------------
// 2. Real Scannable 1D Code 39 Barcode SVG -> Data URL
// ---------------------------------------------------------------------------
const CODE39_MAP: Record<string, string> = {
  '0': 'nnnwwnwnn', '1': 'wnnwnnnnw', '2': 'nnwwnnnnw', '3': 'wnwwnnnnn',
  '4': 'nnnwwnnnw', '5': 'wnnwwnnnn', '6': 'nnwwwnnnn', '7': 'nnnwnnwnw',
  '8': 'wnnwnnwnn', '9': 'nnwwnnwnn', A: 'wnnnnwnnw', B: 'nnwnnwnnw',
  C: 'wnwnnwnnn', D: 'nnnnwwnnw', E: 'wnnnwwnnn', F: 'nnwnwwnnn',
  G: 'nnnnnwwnw', H: 'wnnnnwwnn', I: 'nnwnnwwnn', J: 'nnnnwwwnn',
  K: 'wnnnnnnww', L: 'nnwnnnnww', M: 'wnwnnnnwn', N: 'nnnnwnnww',
  O: 'wnnnwnnwn', P: 'nnwnwnnwn', Q: 'nnnnnnwww', R: 'wnnnnnwwn',
  S: 'nnwnnnwwn', T: 'nnnnwnwwn', U: 'wwnnnnnnw', V: 'nwwnnnnnw',
  W: 'wwwnnnnnn', X: 'nwnnwnnnw', Y: 'wwnnwnnnn', Z: 'nwwnwnnnn',
  '-': 'nwnnnnwnw', '.': 'wwnnnnwnn', ' ': 'nwwnnnwnn', $: 'nwnwnwnnn',
  '/': 'nwnwnnnwn', '+': 'nwnnnwnwn', '%': 'nnnwnwnwn', '*': 'nwnnwnwnn',
};

export function renderCode39BarcodeDataUrl(rawCode: string, height = 64): { svgDataUrl: string; encoded: string } {
  const clean = removeVietnameseDiacritics(rawCode || 'VO-2026')
    .toUpperCase()
    .replace(/[^0-9A-Z\-. $/+%]/g, '-')
    .slice(0, 28) || 'VO-2026';

  const full = `*${clean}*`;
  const narrow = 2;
  const wide = 5;
  let x = 14;
  const rects: string[] = [];

  for (let i = 0; i < full.length; i++) {
    const pattern = CODE39_MAP[full[i]] || CODE39_MAP['-'];
    for (let j = 0; j < pattern.length; j++) {
      const w = pattern[j] === 'w' ? wide : narrow;
      if (j % 2 === 0) {
        rects.push(`<rect x="${x}" y="8" width="${w}" height="${height}" fill="#0f172a"/>`);
      }
      x += w;
    }
    x += narrow;
  }

  const totalWidth = x + 14;
  const totalHeight = height + 30;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="${totalHeight}" viewBox="0 0 ${totalWidth} ${totalHeight}"><rect width="100%" height="100%" fill="#ffffff"/>${rects.join('')}<text x="${totalWidth / 2}" y="${height + 24}" text-anchor="middle" font-family="monospace" font-size="13" font-weight="700" fill="#0f172a" letter-spacing="2">${clean}</text></svg>`;

  return {
    svgDataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    encoded: clean,
  };
}

// ---------------------------------------------------------------------------
// 3. Vietnam Payroll Gross <-> Net Calculator (BHXH 8%, BHYT 1.5%, BHTN 1%, PIT 7 tiers)
// ---------------------------------------------------------------------------
export interface VnPayrollBreakdown {
  gross: number;
  bhxh: number;
  bhyt: number;
  bhtn: number;
  totalInsurance: number;
  incomeBeforeTax: number;
  personalDeduction: number;
  dependentDeduction: number;
  taxableIncome: number;
  pitTax: number;
  net: number;
  employerCost: number;
}

export const REGION_MIN_WAGE: Record<number, number> = {
  1: 4960000,
  2: 4410000,
  3: 3860000,
  4: 3450000,
};

const BASE_SALARY_CAP = 46800000; // 20 x 2,340,000 VND (current statutory base cap for BHXH/BHYT)

export function computeVnPit(taxableIncome: number): number {
  if (taxableIncome <= 0) return 0;
  const brackets: Array<[number, number]> = [
    [5_000_000, 0.05],
    [5_000_000, 0.1],
    [8_000_000, 0.15],
    [14_000_000, 0.2],
    [20_000_000, 0.25],
    [28_000_000, 0.3],
    [Infinity, 0.35],
  ];
  let rem = taxableIncome;
  let tax = 0;
  for (const [band, rate] of brackets) {
    if (rem <= 0) break;
    const chunk = Math.min(rem, band);
    tax += chunk * rate;
    rem -= chunk;
  }
  return Math.round(tax);
}

export function calculateVnGrossToNet(gross: number, dependents = 0, region = 1): VnPayrollBreakdown {
  const safeGross = Math.max(0, Math.round(gross));
  const regionCap = (REGION_MIN_WAGE[region] || REGION_MIN_WAGE[1]) * 20;
  const bhxhBase = Math.min(safeGross, BASE_SALARY_CAP);
  const bhtnBase = Math.min(safeGross, regionCap);

  const bhxh = Math.round(bhxhBase * 0.08);
  const bhyt = Math.round(bhxhBase * 0.015);
  const bhtn = Math.round(bhtnBase * 0.01);
  const totalInsurance = bhxh + bhyt + bhtn;

  const incomeBeforeTax = Math.max(0, safeGross - totalInsurance);
  const personalDeduction = 11_000_000;
  const dependentDeduction = Math.max(0, dependents) * 4_400_000;
  const taxableIncome = Math.max(0, incomeBeforeTax - personalDeduction - dependentDeduction);
  const pitTax = computeVnPit(taxableIncome);
  const net = Math.max(0, incomeBeforeTax - pitTax);

  // Employer contributions: BHXH 17.5% + BHYT 3% + BHTN 1%
  const employerCost = Math.round(safeGross + bhxhBase * 0.205 + bhtnBase * 0.01);

  return {
    gross: safeGross,
    bhxh,
    bhyt,
    bhtn,
    totalInsurance,
    incomeBeforeTax,
    personalDeduction,
    dependentDeduction,
    taxableIncome,
    pitTax,
    net,
    employerCost,
  };
}

export function calculateVnNetToGross(targetNet: number, dependents = 0, region = 1): VnPayrollBreakdown {
  const safeNet = Math.max(0, Math.round(targetNet));
  let lo = safeNet;
  let hi = Math.max(safeNet * 1.8, safeNet + 20_000_000);
  for (let i = 0; i < 40; i++) {
    const mid = Math.round((lo + hi) / 2);
    const res = calculateVnGrossToNet(mid, dependents, region);
    if (res.net < safeNet) lo = mid + 1;
    else hi = mid;
  }
  return calculateVnGrossToNet(lo, dependents, region);
}

// ---------------------------------------------------------------------------
// 4. Vietnam Workdays & Leave Calculator
// ---------------------------------------------------------------------------
const FIXED_VN_HOLIDAYS = new Set(['01-01', '04-30', '05-01', '09-02', '09-03']);

export function calculateVnWorkdays(
  startIso: string,
  endIso: string,
  excludeSaturday = true,
  excludeSunday = true,
  excludeHolidays = true
): { totalDays: number; workdays: number; weekends: number; holidays: number } {
  const start = new Date(`${startIso}T00:00:00`);
  const end = new Date(`${endIso}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return { totalDays: 0, workdays: 0, weekends: 0, holidays: 0 };
  }
  let totalDays = 0;
  let workdays = 0;
  let weekends = 0;
  let holidays = 0;
  const cursor = new Date(start);
  while (cursor <= end && totalDays < 2000) {
    totalDays++;
    const dow = cursor.getDay();
    const mmdd = `${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`;
    const isWeekend = (excludeSaturday && dow === 6) || (excludeSunday && dow === 0);
    const isHoliday = excludeHolidays && FIXED_VN_HOLIDAYS.has(mmdd);
    if (isWeekend) weekends++;
    else if (isHoliday) holidays++;
    else workdays++;
    cursor.setDate(cursor.getDate() + 1);
  }
  return { totalDays, workdays, weekends, holidays };
}

// ---------------------------------------------------------------------------
// 5. Loan Amortization & Fixed-Asset Depreciation Schedules
// ---------------------------------------------------------------------------
export interface LoanScheduleRow {
  month: number;
  principal: number;
  interest: number;
  payment: number;
  remaining: number;
}

export function buildLoanSchedule(
  principalAmount: number,
  annualRatePct: number,
  months: number,
  method: 'declining' | 'annuity' = 'declining'
): { rows: LoanScheduleRow[]; totalInterest: number; totalPayment: number } {
  const n = Math.max(1, Math.min(360, Math.round(months)));
  const r = Math.max(0, annualRatePct) / 100 / 12;
  const rows: LoanScheduleRow[] = [];
  let remaining = Math.max(0, principalAmount);
  let totalInterest = 0;
  let totalPayment = 0;

  const fixedAnnuity =
    r === 0 ? remaining / n : (remaining * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
  const fixedPrincipal = remaining / n;

  for (let m = 1; m <= n; m++) {
    const interest = Math.round(remaining * r);
    let principal =
      method === 'annuity' ? Math.round(fixedAnnuity - interest) : Math.round(fixedPrincipal);
    if (m === n || principal > remaining) principal = Math.round(remaining);
    const payment = principal + interest;
    remaining = Math.max(0, remaining - principal);
    totalInterest += interest;
    totalPayment += payment;
    rows.push({ month: m, principal, interest, payment, remaining });
  }
  return { rows, totalInterest, totalPayment };
}

export function buildDepreciationSchedule(cost: number, salvage: number, years: number) {
  const y = Math.max(1, Math.min(30, Math.round(years)));
  const depreciable = Math.max(0, cost - salvage);
  const annual = Math.round(depreciable / y);
  const rows: Array<{ year: number; annual: number; accumulated: number; bookValue: number }> = [];
  let acc = 0;
  for (let i = 1; i <= y; i++) {
    const cur = i === y ? depreciable - acc : annual;
    acc += cur;
    rows.push({ year: i, annual: cur, accumulated: acc, bookValue: Math.max(salvage, cost - acc) });
  }
  return rows;
}

// ---------------------------------------------------------------------------
// 6. Safe HTML Sensitive Data Redaction Engine (Preserves all HTML tags!)
// ---------------------------------------------------------------------------
export interface RedactionOptions {
  cccd: boolean;
  phones: boolean;
  emails: boolean;
  bankAccounts: boolean;
  money: boolean;
  customTerms: string;
  maskStyle: 'block' | 'stars';
}

export function scanAndRedactHtml(
  html: string,
  options: RedactionOptions
): { redactedHtml: string; counts: Record<string, number>; totalMasked: number } {
  const counts: Record<string, number> = {
    cccd: 0,
    phones: 0,
    emails: 0,
    bankAccounts: 0,
    money: 0,
    custom: 0,
  };

  const makeMask = (raw: string) =>
    options.maskStyle === 'block'
      ? `<span style="background:#0f172a;color:#0f172a;border-radius:3px;padding:0 3px;user-select:none;">${'█'.repeat(Math.min(12, Math.max(4, raw.length)))}</span>`
      : `<span style="background:#fef2f2;color:#b91c1c;font-weight:700;padding:0 3px;border-radius:3px;">[ĐÃ CHE ***]</span>`;

  // Split by HTML tags so we NEVER corrupt tag attributes or styles!
  const parts = html.split(/(<[^>]+>)/g);
  const customList = options.customTerms
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);

  const processed = parts.map((segment) => {
    if (segment.startsWith('<') && segment.endsWith('>')) return segment;
    let out = segment;

    if (options.emails) {
      out = out.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, (m) => {
        counts.emails++;
        return makeMask(m);
      });
    }
    if (options.cccd) {
      out = out.replace(/\b0\d{11}\b/g, (m) => {
        counts.cccd++;
        return makeMask(m);
      });
    }
    if (options.phones) {
      out = out.replace(/(?:\+?84|0)(?:3|5|7|8|9)(?:[\s.-]?\d){8}\b/g, (m) => {
        counts.phones++;
        return makeMask(m);
      });
    }
    if (options.bankAccounts) {
      out = out.replace(/\b(?:\d{4}[\s-]?){2,4}\d{1,4}\b/g, (m) => {
        const digits = m.replace(/\D/g, '');
        if (digits.length < 9 || digits.length > 16) return m;
        counts.bankAccounts++;
        return makeMask(m);
      });
    }
    if (options.money) {
      out = out.replace(/\b\d{1,3}(?:[.,]\d{3})+(?:\s*(?:đ|₫|VNĐ|VND|USD|\$))\b/gi, (m) => {
        counts.money++;
        return makeMask(m);
      });
    }
    if (customList.length > 0) {
      for (const term of customList) {
        const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        out = out.replace(new RegExp(escaped, 'gi'), (m) => {
          counts.custom++;
          return makeMask(m);
        });
      }
    }
    return out;
  });

  const totalMasked = Object.values(counts).reduce((a, b) => a + b, 0);
  return { redactedHtml: processed.join(''), counts, totalMasked };
}
