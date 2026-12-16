import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileSpreadsheet,
  FileText,
  Percent,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import type { AppLanguage, ExcelPayload, WordPayload } from '../types';

function fmtVnd(n: number): string {
  return new Intl.NumberFormat('vi-VN').format(Math.round(n || 0));
}

// ============================================================================
// 5. VN OFFICE & HR CALCULATORS HUB (0đ: GROSS/NET, OT, LATE INTEREST, WORKDAYS)
// ============================================================================
function calcPitTax(taxableIncome: number): number {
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
  let remain = taxableIncome;
  let tax = 0;
  for (const [span, rate] of brackets) {
    if (remain <= 0) break;
    const chunk = Math.min(remain, span);
    tax += chunk * rate;
    remain -= chunk;
  }
  return Math.round(tax);
}

function calcGrossToNet(gross: number, dependents: number, capBhxh = 46_800_000) {
  const insBase = Math.min(gross, capBhxh);
  const bhxh = Math.round(insBase * 0.08);
  const bhyt = Math.round(insBase * 0.015);
  const bhtn = Math.round(Math.min(gross, 99_200_000) * 0.01);
  const totalIns = bhxh + bhyt + bhtn;
  const preTax = Math.max(0, gross - totalIns);
  const personalDed = 11_000_000;
  const depDed = Math.max(0, dependents) * 4_400_000;
  const taxable = Math.max(0, preTax - personalDed - depDed);
  const pit = calcPitTax(taxable);
  const net = Math.max(0, preTax - pit);
  const employerIns = Math.round(insBase * 0.205 + Math.min(gross, 99_200_000) * 0.01);
  const employerCost = gross + employerIns;
  return { gross, bhxh, bhyt, bhtn, totalIns, preTax, personalDed, depDed, taxable, pit, net, employerIns, employerCost };
}

function solveNetToGross(targetNet: number, dependents: number): number {
  let lo = targetNet;
  let hi = Math.max(targetNet * 1.8, targetNet + 50_000_000);
  for (let i = 0; i < 45; i++) {
    const mid = (lo + hi) / 2;
    const res = calcGrossToNet(mid, dependents);
    if (res.net < targetNet) lo = mid;
    else hi = mid;
  }
  return Math.round((lo + hi) / 2);
}

// Fixed Vietnam solar public holidays (MM-DD)
const VN_SOLAR_HOLIDAYS = new Set(['01-01', '04-30', '05-01', '09-02', '09-03']);

function countVnWorkdays(startIso: string, endIso: string, includeSatMorning: boolean): {
  calendarDays: number;
  workdays: number;
  weekends: number;
  holidays: number;
} {
  const s = new Date(`${startIso}T00:00:00`);
  const e = new Date(`${endIso}T00:00:00`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) {
    return { calendarDays: 0, workdays: 0, weekends: 0, holidays: 0 };
  }
  let calendarDays = 0;
  let workdays = 0;
  let weekends = 0;
  let holidays = 0;
  const cur = new Date(s);
  while (cur <= e && calendarDays < 2000) {
    calendarDays += 1;
    const dow = cur.getDay();
    const mm = String(cur.getMonth() + 1).padStart(2, '0');
    const dd = String(cur.getDate()).padStart(2, '0');
    const isHol = VN_SOLAR_HOLIDAYS.has(`${mm}-${dd}`);
    if (isHol) {
      holidays += 1;
    } else if (dow === 0) {
      weekends += 1;
    } else if (dow === 6) {
      if (includeSatMorning) workdays += 0.5;
      else weekends += 1;
    } else {
      workdays += 1;
    }
    cur.setDate(cur.getDate() + 1);
  }
  return { calendarDays, workdays, weekends, holidays };
}

export const VnOfficeCalculatorsHubModal: React.FC<{
  lang: AppLanguage;
  onClose: () => void;
  onInsertHtml?: (html: string) => void;
  onCreateWordDoc?: (title: string, payload: WordPayload, folder?: string) => void;
  onCreateExcelDoc?: (title: string, payload: ExcelPayload, folder?: string) => void;
}> = ({ lang, onClose, onInsertHtml, onCreateWordDoc, onCreateExcelDoc }) => {
  const isVi = lang === 'vi';
  const [tab, setTab] = useState<'salary' | 'ot' | 'interest' | 'workdays'>('salary');

  // Salary state
  const [salaryDir, setSalaryDir] = useState<'gross_to_net' | 'net_to_gross'>('gross_to_net');
  const [salaryInput, setSalaryInput] = useState<number>(25_000_000);
  const [dependents, setDependents] = useState<number>(1);

  // OT state
  const [otBaseSalary, setOtBaseSalary] = useState<number>(18_000_000);
  const [stdWorkdays, setStdWorkdays] = useState<number>(22);
  const [otWeekdayHrs, setOtWeekdayHrs] = useState<number>(8);
  const [otWeekendHrs, setOtWeekendHrs] = useState<number>(6);
  const [otHolidayHrs, setOtHolidayHrs] = useState<number>(0);
  const [otNightExtraHrs, setOtNightExtraHrs] = useState<number>(2);

  // Late interest state
  const [principalVnd, setPrincipalVnd] = useState<number>(350_000_000);
  const [annualRatePct, setAnnualRatePct] = useState<number>(10);
  const [dueDateIso, setDueDateIso] = useState<string>('2026-03-01');
  const [paidDateIso, setPaidDateIso] = useState<string>('2026-04-15');

  // Workdays state
  const [wdStart, setWdStart] = useState<string>('2026-04-20');
  const [wdEnd, setWdEnd] = useState<string>('2026-05-15');
  const [satHalf, setSatHalf] = useState<boolean>(false);

  const salaryCalc = useMemo(() => {
    const gross = salaryDir === 'gross_to_net' ? salaryInput : solveNetToGross(salaryInput, dependents);
    return calcGrossToNet(gross, dependents);
  }, [salaryDir, salaryInput, dependents]);

  const otCalc = useMemo(() => {
    const hourly = otBaseSalary / Math.max(1, stdWorkdays * 8);
    const weekdayPay = Math.round(hourly * 1.5 * otWeekdayHrs);
    const weekendPay = Math.round(hourly * 2.0 * otWeekendHrs);
    const holidayPay = Math.round(hourly * 3.0 * otHolidayHrs);
    const nightBonus = Math.round(hourly * 0.3 * otNightExtraHrs);
    const total = weekdayPay + weekendPay + holidayPay + nightBonus;
    return { hourly: Math.round(hourly), weekdayPay, weekendPay, holidayPay, nightBonus, total };
  }, [otBaseSalary, stdWorkdays, otWeekdayHrs, otWeekendHrs, otHolidayHrs, otNightExtraHrs]);

  const interestCalc = useMemo(() => {
    const d1 = new Date(`${dueDateIso}T00:00:00`).getTime();
    const d2 = new Date(`${paidDateIso}T00:00:00`).getTime();
    const overdueDays = Number.isNaN(d1) || Number.isNaN(d2) ? 0 : Math.max(0, Math.round((d2 - d1) / 86400_000));
    const dailyRate = annualRatePct / 100 / 365;
    const interest = Math.round(principalVnd * dailyRate * overdueDays);
    return { overdueDays, interest, totalDue: principalVnd + interest };
  }, [principalVnd, annualRatePct, dueDateIso, paidDateIso]);

  const wdCalc = useMemo(() => countVnWorkdays(wdStart, wdEnd, satHalf), [wdStart, wdEnd, satHalf]);

  const buildActiveTableHtml = (): { title: string; html: string } => {
    if (tab === 'salary') {
      return {
        title: `Bảng diễn giải Lương Gross-Net (${fmtVnd(salaryCalc.gross)}đ)`,
        html: `<h3>BẢNG DIỄN GIẢI LƯƠNG GROSS ⇄ NET (VNĐ)</h3>
<table style="width:100%;border-collapse:collapse;font-size:13px;">
  <thead><tr style="background:#1e293b;color:#fff;"><th style="padding:7px;border:1px solid #cbd5e1;text-align:left;">Khoản mục</th><th style="padding:7px;border:1px solid #cbd5e1;text-align:right;">Số tiền (VNĐ)</th></tr></thead>
  <tbody>
    <tr><td style="padding:7px;border:1px solid #cbd5e1;"><strong>Lương Gross</strong></td><td style="padding:7px;border:1px solid #cbd5e1;text-align:right;"><strong>${fmtVnd(salaryCalc.gross)}</strong></td></tr>
    <tr><td style="padding:7px;border:1px solid #cbd5e1;">BHXH (8%) + BHYT (1.5%) + BHTN (1%)</td><td style="padding:7px;border:1px solid #cbd5e1;text-align:right;">-${fmtVnd(salaryCalc.totalIns)}</td></tr>
    <tr><td style="padding:7px;border:1px solid #cbd5e1;">Giảm trừ gia cảnh (Bản thân + ${dependents} NPT)</td><td style="padding:7px;border:1px solid #cbd5e1;text-align:right;">-${fmtVnd(salaryCalc.personalDed + salaryCalc.depDed)}</td></tr>
    <tr><td style="padding:7px;border:1px solid #cbd5e1;">Thuế TNCN lũy tiến</td><td style="padding:7px;border:1px solid #cbd5e1;text-align:right;">-${fmtVnd(salaryCalc.pit)}</td></tr>
    <tr style="background:#ecfdf5;"><td style="padding:7px;border:1px solid #cbd5e1;"><strong>Lương Thực lĩnh (NET)</strong></td><td style="padding:7px;border:1px solid #cbd5e1;text-align:right;"><strong>${fmtVnd(salaryCalc.net)}</strong></td></tr>
    <tr><td style="padding:7px;border:1px solid #cbd5e1;">Tổng chi phí Doanh nghiệp (gồm 21.5% BH DN)</td><td style="padding:7px;border:1px solid #cbd5e1;text-align:right;">${fmtVnd(salaryCalc.employerCost)}</td></tr>
  </tbody>
</table>`,
      };
    }
    if (tab === 'ot') {
      return {
        title: `Bảng tính Lương Tăng ca OT (${fmtVnd(otCalc.total)}đ)`,
        html: `<h3>BẢNG TÍNH LƯƠNG TĂNG CA (ĐIỀU 98 BLLĐ 2019)</h3>
<table style="width:100%;border-collapse:collapse;font-size:13px;">
  <thead><tr style="background:#1e293b;color:#fff;"><th style="padding:7px;border:1px solid #cbd5e1;text-align:left;">Loại giờ tăng ca</th><th style="padding:7px;border:1px solid #cbd5e1;text-align:center;">Số giờ</th><th style="padding:7px;border:1px solid #cbd5e1;text-align:right;">Thành tiền (VNĐ)</th></tr></thead>
  <tbody>
    <tr><td style="padding:7px;border:1px solid #cbd5e1;">Ngày thường (150%)</td><td style="padding:7px;border:1px solid #cbd5e1;text-align:center;">${otWeekdayHrs}</td><td style="padding:7px;border:1px solid #cbd5e1;text-align:right;">${fmtVnd(otCalc.weekdayPay)}</td></tr>
    <tr><td style="padding:7px;border:1px solid #cbd5e1;">Ngày nghỉ hàng tuần (200%)</td><td style="padding:7px;border:1px solid #cbd5e1;text-align:center;">${otWeekendHrs}</td><td style="padding:7px;border:1px solid #cbd5e1;text-align:right;">${fmtVnd(otCalc.weekendPay)}</td></tr>
    <tr><td style="padding:7px;border:1px solid #cbd5e1;">Ngày Lễ / Tết (300%)</td><td style="padding:7px;border:1px solid #cbd5e1;text-align:center;">${otHolidayHrs}</td><td style="padding:7px;border:1px solid #cbd5e1;text-align:right;">${fmtVnd(otCalc.holidayPay)}</td></tr>
    <tr><td style="padding:7px;border:1px solid #cbd5e1;">Phụ cấp làm ban đêm (+30%)</td><td style="padding:7px;border:1px solid #cbd5e1;text-align:center;">${otNightExtraHrs}</td><td style="padding:7px;border:1px solid #cbd5e1;text-align:right;">${fmtVnd(otCalc.nightBonus)}</td></tr>
    <tr style="background:#ecfdf5;"><td colspan="2" style="padding:7px;border:1px solid #cbd5e1;"><strong>TỔNG TIỀN TĂNG CA (Đơn giá chuẩn: ${fmtVnd(otCalc.hourly)}đ/giờ)</strong></td><td style="padding:7px;border:1px solid #cbd5e1;text-align:right;"><strong>${fmtVnd(otCalc.total)}</strong></td></tr>
  </tbody>
</table>`,
      };
    }
    if (tab === 'interest') {
      return {
        title: `Bảng tính Lãi chậm thanh toán (${interestCalc.overdueDays} ngày)`,
        html: `<h3>BẢNG TÍNH LÃI CHẬM THANH TOÁN HỢP ĐỒNG</h3>
<table style="width:100%;border-collapse:collapse;font-size:13px;">
  <tbody>
    <tr><td style="padding:7px;border:1px solid #cbd5e1;"><strong>Nợ gốc quá hạn</strong></td><td style="padding:7px;border:1px solid #cbd5e1;text-align:right;">${fmtVnd(principalVnd)} VNĐ</td></tr>
    <tr><td style="padding:7px;border:1px solid #cbd5e1;">Thời gian chậm (${dueDateIso} → ${paidDateIso})</td><td style="padding:7px;border:1px solid #cbd5e1;text-align:right;">${interestCalc.overdueDays} ngày</td></tr>
    <tr><td style="padding:7px;border:1px solid #cbd5e1;">Lãi suất áp dụng</td><td style="padding:7px;border:1px solid #cbd5e1;text-align:right;">${annualRatePct}% / năm</td></tr>
    <tr><td style="padding:7px;border:1px solid #cbd5e1;">Tiền lãi chậm thanh toán</td><td style="padding:7px;border:1px solid #cbd5e1;text-align:right;">${fmtVnd(interestCalc.interest)} VNĐ</td></tr>
    <tr style="background:#fef2f2;"><td style="padding:7px;border:1px solid #cbd5e1;"><strong>TỔNG NGHĨA VỤ THANH TOÁN</strong></td><td style="padding:7px;border:1px solid #cbd5e1;text-align:right;"><strong>${fmtVnd(interestCalc.totalDue)} VNĐ</strong></td></tr>
  </tbody>
</table>`,
      };
    }
    return {
      title: `Bảng tính Ngày làm việc (${wdStart} - ${wdEnd})`,
      html: `<h3>THỐNG KÊ NGÀY LÀM VIỆC THỰC TẾ (TRỪ CUỐI TUẦN & LỄ VN)</h3>
<p>Từ ngày <strong>${wdStart}</strong> đến ngày <strong>${wdEnd}</strong>: Tổng <strong>${wdCalc.calendarDays}</strong> ngày lịch · <strong>${wdCalc.workdays} ngày làm việc thực tế</strong> (đã trừ ${wdCalc.weekends} ngày cuối tuần và ${wdCalc.holidays} ngày lễ Việt Nam).</p>`,
    };
  };

  const handleInsertOrCreateWord = () => {
    const { title, html } = buildActiveTableHtml();
    if (onInsertHtml) {
      onInsertHtml(html);
      onClose();
    } else if (onCreateWordDoc) {
      onCreateWordDoc(
        title,
        { html, fontFamily: 'Times New Roman', pageSize: 'A4', margins: 'normal', zoom: 100 },
        'Tính toán Văn phòng'
      );
      onClose();
    }
  };

  const handleExportSalarySheet = () => {
    if (!onCreateExcelDoc) return;
    const payload: ExcelPayload = {
      activeSheetId: 'sh_sal',
      sheets: [
        {
          id: 'sh_sal',
          name: 'Tính Lương Gross-Net',
          cells: {
            A1: 'BẢNG TÍNH LƯƠNG GROSS ⇄ NET - VINAOFFICE AI',
            A3: 'Khoản mục',
            B3: 'Giá trị (VNĐ)',
            A4: 'Lương Gross',
            B4: String(salaryCalc.gross),
            A5: 'BHXH (8%)',
            B5: String(-salaryCalc.bhxh),
            A6: 'BHYT (1.5%)',
            B6: String(-salaryCalc.bhyt),
            A7: 'BHTN (1%)',
            B7: String(-salaryCalc.bhtn),
            A8: 'Thuế TNCN',
            B8: String(-salaryCalc.pit),
            A9: 'Lương Thực lĩnh (NET)',
            B9: '=SUM(B4:B8)',
            A10: 'Tổng chi phí Doanh nghiệp',
            B10: String(salaryCalc.employerCost),
          },
          styles: {
            A1: { bold: true, fontSize: 13 },
            A3: { bold: true, bg: '#1e293b', color: '#ffffff' },
            B3: { bold: true, bg: '#1e293b', color: '#ffffff', align: 'right' },
            B4: { format: 'vnd', align: 'right', bold: true },
            B5: { format: 'vnd', align: 'right' },
            B6: { format: 'vnd', align: 'right' },
            B7: { format: 'vnd', align: 'right' },
            B8: { format: 'vnd', align: 'right' },
            A9: { bold: true, bg: '#ecfdf5', color: '#065f46' },
            B9: { format: 'vnd', align: 'right', bold: true, bg: '#ecfdf5', color: '#065f46' },
            B10: { format: 'vnd', align: 'right' },
          },
          colWidths: { A: 260, B: 170 },
        },
      ],
    };
    onCreateExcelDoc(`Tính Lương Gross-Net ${fmtVnd(salaryCalc.gross)}đ`, payload, 'Nhân sự & Lương');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
              <Calculator className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'Bộ Tính nhanh Văn phòng & Nhân sự Việt Nam (0đ)' : 'Vietnam Office & HR Quick Calculators (Free)'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi
                  ? 'Gross ⇄ Net, Lương tăng ca OT (BLLĐ 2019), Lãi chậm thanh toán & Ngày làm việc trừ Lễ VN — chèn thẳng vào VinaDoc.'
                  : 'Gross/Net salary, OT pay, late payment interest & VN workdays calculator.'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="px-5 pt-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap gap-1">
          {[
            { id: 'salary' as const, icon: Calculator, label: isVi ? 'Lương Gross ⇄ Net' : 'Gross / Net' },
            { id: 'ot' as const, icon: Clock, label: isVi ? 'Lương Tăng ca OT' : 'Overtime (OT)' },
            { id: 'interest' as const, icon: Percent, label: isVi ? 'Lãi chậm thanh toán' : 'Late Interest' },
            { id: 'workdays' as const, icon: CalendarDays, label: isVi ? 'Đếm Ngày làm việc VN' : 'VN Workdays' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-2 text-xs font-semibold border-b-2 flex items-center gap-1.5 whitespace-nowrap ${
                tab === item.id
                  ? 'border-teal-600 text-teal-700 dark:text-teal-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <item.icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          ))}
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4 text-xs">
          {tab === 'salary' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              <div className="md:col-span-5 space-y-3">
                <div className="flex gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setSalaryDir('gross_to_net')}
                    className={`flex-1 py-1.5 rounded-lg font-semibold ${salaryDir === 'gross_to_net' ? 'bg-white dark:bg-slate-900 shadow-2xs' : 'text-slate-500'}`}
                  >
                    Gross → Net
                  </button>
                  <button
                    type="button"
                    onClick={() => setSalaryDir('net_to_gross')}
                    className={`flex-1 py-1.5 rounded-lg font-semibold ${salaryDir === 'net_to_gross' ? 'bg-white dark:bg-slate-900 shadow-2xs' : 'text-slate-500'}`}
                  >
                    Net → Gross
                  </button>
                </div>
                <label className="space-y-1 block">
                  <span className="font-semibold text-slate-600 dark:text-slate-400">
                    {salaryDir === 'gross_to_net' ? 'Thu nhập Gross (VNĐ/tháng)' : 'Lương Net mong muốn (VNĐ/tháng)'}
                  </span>
                  <input
                    type="number"
                    step={500000}
                    value={salaryInput}
                    onChange={(e) => setSalaryInput(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums text-sm font-bold"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="font-semibold text-slate-600 dark:text-slate-400">Số người phụ thuộc (4,4 tr/người)</span>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    value={dependents}
                    onChange={(e) => setDependents(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums"
                  />
                </label>
              </div>
              <div className="md:col-span-7 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-2">
                {[
                  ['Lương Gross', `${fmtVnd(salaryCalc.gross)} đ`, true],
                  ['BHXH (8%)', `-${fmtVnd(salaryCalc.bhxh)} đ`, false],
                  ['BHYT (1.5%) + BHTN (1%)', `-${fmtVnd(salaryCalc.bhyt + salaryCalc.bhtn)} đ`, false],
                  ['Giảm trừ gia cảnh', `-${fmtVnd(salaryCalc.personalDed + salaryCalc.depDed)} đ`, false],
                  ['Thu nhập tính thuế', `${fmtVnd(salaryCalc.taxable)} đ`, false],
                  ['Thuế TNCN (7 bậc lũy tiến)', `-${fmtVnd(salaryCalc.pit)} đ`, false],
                ].map(([k, v, bold]) => (
                  <div key={String(k)} className="flex items-center justify-between py-1 border-b border-slate-200/60 dark:border-slate-700/60">
                    <span className={bold ? 'font-bold text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300'}>{k}</span>
                    <span className={`font-mono tabular-nums ${bold ? 'font-bold text-slate-900 dark:text-white' : ''}`}>{v}</span>
                  </div>
                ))}
                <div className="flex items-center justify-between pt-2 text-sm font-bold text-emerald-700 dark:text-emerald-400">
                  <span>Lương Thực lĩnh (NET)</span>
                  <span className="font-mono tabular-nums">{fmtVnd(salaryCalc.net)} đ</span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>Tổng chi phí Doanh nghiệp (gồm 21.5% BH DN)</span>
                  <span className="font-mono tabular-nums font-semibold">{fmtVnd(salaryCalc.employerCost)} đ</span>
                </div>
              </div>
            </div>
          )}

          {tab === 'ot' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              <div className="md:col-span-6 grid grid-cols-2 gap-3">
                <label className="space-y-1 col-span-2">
                  <span className="font-semibold text-slate-600 dark:text-slate-400">Lương tháng cơ sở (VNĐ)</span>
                  <input type="number" value={otBaseSalary} onChange={(e) => setOtBaseSalary(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-400">Ngày công chuẩn/tháng</span>
                  <input type="number" value={stdWorkdays} onChange={(e) => setStdWorkdays(Number(e.target.value) || 22)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-400">Giờ OT Ngày thường (150%)</span>
                  <input type="number" value={otWeekdayHrs} onChange={(e) => setOtWeekdayHrs(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-400">Giờ OT Cuối tuần (200%)</span>
                  <input type="number" value={otWeekendHrs} onChange={(e) => setOtWeekendHrs(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-400">Giờ OT Lễ Tết (300%)</span>
                  <input type="number" value={otHolidayHrs} onChange={(e) => setOtHolidayHrs(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono" />
                </label>
                <label className="space-y-1 col-span-2">
                  <span className="font-semibold text-slate-600 dark:text-slate-400">Số giờ làm ban đêm cộng thêm (+30%)</span>
                  <input type="number" value={otNightExtraHrs} onChange={(e) => setOtNightExtraHrs(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono" />
                </label>
              </div>
              <div className="md:col-span-6 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="flex justify-between"><span>Đơn giá lương giờ chuẩn</span><span className="font-mono tabular-nums font-semibold">{fmtVnd(otCalc.hourly)} đ/giờ</span></div>
                <div className="flex justify-between"><span>OT Ngày thường (150%)</span><span className="font-mono tabular-nums">{fmtVnd(otCalc.weekdayPay)} đ</span></div>
                <div className="flex justify-between"><span>OT Cuối tuần (200%)</span><span className="font-mono tabular-nums">{fmtVnd(otCalc.weekendPay)} đ</span></div>
                <div className="flex justify-between"><span>OT Lễ Tết (300%)</span><span className="font-mono tabular-nums">{fmtVnd(otCalc.holidayPay)} đ</span></div>
                <div className="flex justify-between"><span>Phụ cấp làm đêm (+30%)</span><span className="font-mono tabular-nums">{fmtVnd(otCalc.nightBonus)} đ</span></div>
                <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between text-sm font-bold text-teal-700 dark:text-teal-400">
                  <span>TỔNG TIỀN TĂNG CA</span>
                  <span className="font-mono tabular-nums">{fmtVnd(otCalc.total)} đ</span>
                </div>
              </div>
            </div>
          )}

          {tab === 'interest' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              <div className="md:col-span-6 grid grid-cols-2 gap-3">
                <label className="space-y-1 col-span-2">
                  <span className="font-semibold text-slate-600 dark:text-slate-400">Số tiền chậm thanh toán (VNĐ)</span>
                  <input type="number" value={principalVnd} onChange={(e) => setPrincipalVnd(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-400">Ngày đến hạn</span>
                  <input type="date" value={dueDateIso} onChange={(e) => setDueDateIso(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-400">Ngày thanh toán thực tế</span>
                  <input type="date" value={paidDateIso} onChange={(e) => setPaidDateIso(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono" />
                </label>
                <label className="space-y-1 col-span-2">
                  <span className="font-semibold text-slate-600 dark:text-slate-400">Lãi suất quá hạn (%/năm — mặc định 10% theo Điều 468 BLDS)</span>
                  <input type="number" step={0.5} value={annualRatePct} onChange={(e) => setAnnualRatePct(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono" />
                </label>
              </div>
              <div className="md:col-span-6 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="flex justify-between"><span>Số ngày quá hạn</span><span className="font-mono tabular-nums font-bold text-rose-600">{interestCalc.overdueDays} ngày</span></div>
                <div className="flex justify-between"><span>Tiền lãi phát sinh</span><span className="font-mono tabular-nums font-bold text-amber-700 dark:text-amber-400">{fmtVnd(interestCalc.interest)} đ</span></div>
                <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between text-sm font-bold text-slate-900 dark:text-white">
                  <span>Tổng gốc + lãi phải trả</span>
                  <span className="font-mono tabular-nums">{fmtVnd(interestCalc.totalDue)} đ</span>
                </div>
              </div>
            </div>
          )}

          {tab === 'workdays' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              <div className="md:col-span-6 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-600 dark:text-slate-400">Từ ngày</span>
                    <input type="date" value={wdStart} onChange={(e) => setWdStart(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono" />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-600 dark:text-slate-400">Đến ngày</span>
                    <input type="date" value={wdEnd} onChange={(e) => setWdEnd(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono" />
                  </label>
                </div>
                <label className="flex items-center gap-2 cursor-pointer font-medium">
                  <input type="checkbox" checked={satHalf} onChange={(e) => setSatHalf(e.target.checked)} />
                  <span>Tính sáng Thứ 7 là 0.5 ngày công</span>
                </label>
              </div>
              <div className="md:col-span-6 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex justify-between"><span>Tổng số ngày lịch</span><span className="font-mono tabular-nums">{wdCalc.calendarDays} ngày</span></div>
                <div className="flex justify-between"><span>Ngày nghỉ cuối tuần</span><span className="font-mono tabular-nums">{wdCalc.weekends} ngày</span></div>
                <div className="flex justify-between"><span>Ngày Lễ cố định VN (1/1, 30/4, 1/5, 2/9)</span><span className="font-mono tabular-nums">{wdCalc.holidays} ngày</span></div>
                <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between text-sm font-bold text-teal-700 dark:text-teal-400">
                  <span>Số ngày làm việc thực tế</span>
                  <span className="font-mono tabular-nums">{wdCalc.workdays} ngày</span>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-slate-500">{isVi ? 'Tính tức thì 0đ ngay trên máy.' : 'Instant 0đ on-device math.'}</span>
          <div className="flex items-center gap-2">
            {tab === 'salary' && onCreateExcelDoc && (
              <button
                type="button"
                onClick={handleExportSalarySheet}
                className="px-3.5 py-2 rounded-lg border border-emerald-500 text-emerald-700 dark:text-emerald-400 text-xs font-semibold flex items-center gap-1.5"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                {isVi ? 'Xuất ra VinaSheet' : 'Export VinaSheet'}
              </button>
            )}
            <button
              type="button"
              onClick={handleInsertOrCreateWord}
              className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <FileText className="w-4 h-4" />
              {onInsertHtml
                ? isVi
                  ? 'Chèn bảng diễn giải vào VinaDoc'
                  : 'Insert into VinaDoc'
                : isVi
                  ? 'Tạo bảng diễn giải trong VinaDoc'
                  : 'Create in VinaDoc'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 6. PRE-FLIGHT DOCUMENT CHECKER (0đ BEFORE SEND / PRINT AUDIT + 1-CLICK FIX)
// ============================================================================
interface PreFlightIssue {
  id: string;
  severity: 'high' | 'medium' | 'info';
  category: string;
  description: string;
  autoFixable: boolean;
}

export const PreFlightCheckModal: React.FC<{
  lang: AppLanguage;
  docTitle: string;
  html: string;
  onApplyCleanedHtml: (nextHtml: string) => void;
  onClose: () => void;
}> = ({ lang, docTitle, html, onApplyCleanedHtml, onClose }) => {
  const isVi = lang === 'vi';
  const [fixedNotice, setFixedNotice] = useState('');

  const analysis = useMemo(() => {
    const plain = (html || '')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<\/(p|div|h1|h2|h3|h4|li|tr)>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ');

    const issues: PreFlightIssue[] = [];

    // 1. Unfilled placeholders: [...], {{...}}, ......, ____
    const placeholders = plain.match(/(\[[^\]]{2,40}\]|\{\{[^}]{1,40}\}\}|\.{4,}|_{4,})/g) || [];
    if (placeholders.length > 0) {
      issues.push({
        id: 'placeholders',
        severity: 'high',
        category: isVi ? 'Còn sót chỗ trống mẫu chưa điền' : 'Unfilled Placeholders',
        description: isVi
          ? `Phát hiện ${placeholders.length} vị trí chưa điền (${placeholders.slice(0, 4).join(', ')}...).`
          : `Found ${placeholders.length} unfilled placeholders (${placeholders.slice(0, 4).join(', ')}...).`,
        autoFixable: false,
      });
    }

    // 2. Punctuation spacing mistakes (space before comma/period/semicolon/colon)
    const punctBad = plain.match(/\s+[,.;:!?]/g) || [];
    if (punctBad.length > 0) {
      issues.push({
        id: 'punct_space',
        severity: 'medium',
        category: isVi ? 'Lỗi dư khoảng trắng trước dấu câu' : 'Extra Spaces Before Punctuation',
        description: isVi
          ? `Có ${punctBad.length} chỗ dư dấu cách trước dấu phẩy/chấm/hai chấm (VD: " , " hoặc " .").`
          : `Found ${punctBad.length} spaces preceding punctuation marks.`,
        autoFixable: true,
      });
    }

    // 3. Double spaces
    const doubleSpaces = plain.match(/ {2,}/g) || [];
    if (doubleSpaces.length > 3) {
      issues.push({
        id: 'double_space',
        severity: 'medium',
        category: isVi ? 'Dư nhiều khoảng trắng liên tiếp' : 'Consecutive Extra Spaces',
        description: isVi
          ? `Phát hiện ${doubleSpaces.length} cụm khoảng trắng thừa làm lệch căn đều 2 biên (Justify).`
          : `Found ${doubleSpaces.length} runs of redundant spaces.`,
        autoFixable: true,
      });
    }

    // 4. Empty paragraphs clutter
    const emptyParas = (html.match(/<p[^>]*>\s*(?:&nbsp;|<br\s*\/?>)?\s*<\/p>/gi) || []).length;
    if (emptyParas >= 3) {
      issues.push({
        id: 'empty_paras',
        severity: 'medium',
        category: isVi ? 'Dư nhiều dòng trống thừa' : 'Excessive Empty Lines',
        description: isVi
          ? `Có ${emptyParas} đoạn trống liên tiếp dễ gây nhảy trang xấu khi in A4.`
          : `Found ${emptyParas} empty paragraphs that may cause awkward page breaks.`,
        autoFixable: true,
      });
    }

    // 5. Missing signature check for official docs
    const looksOfficial = /hợp đồng|tờ trình|quyết định|công văn|đề nghị|biên bản/i.test(`${docTitle} ${plain}`);
    const hasSignBlock = /ký.*tên|đại diện|giám đốc|người lập|phê duyệt/i.test(plain);
    if (looksOfficial && !hasSignBlock) {
      issues.push({
        id: 'missing_sig',
        severity: 'info',
        category: isVi ? 'Chưa thấy cụm Chữ ký / Phê duyệt' : 'Missing Signature Block',
        description: isVi
          ? 'Văn bản hành chính/hợp đồng nên có khối Đại diện ký tên & đóng dấu ở cuối trang.'
          : 'Official/contract documents should include a signature block at the end.',
        autoFixable: false,
      });
    }

    return {
      issues,
      autoFixCount: issues.filter((i) => i.autoFixable).length,
      wordCount: plain.trim().split(/\s+/).filter(Boolean).length,
    };
  }, [html, docTitle, isVi]);

  const handleAutoFix = () => {
    // Fix text nodes safely without touching HTML attributes
    const container = document.createElement('div');
    container.innerHTML = html;
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    const textNodes: Text[] = [];
    while (walker.nextNode()) {
      textNodes.push(walker.currentNode as Text);
    }
    textNodes.forEach((node) => {
      if (!node.nodeValue) return;
      node.nodeValue = node.nodeValue
        .replace(/[ \t]+([,.;:!?])/g, '$1')
        .replace(/[ \t]{2,}/g, ' ');
    });

    // Collapse consecutive empty <p> tags (keep max 1)
    let prevEmpty = false;
    Array.from(container.children).forEach((child) => {
      const isEmptyP =
        child.tagName === 'P' &&
        (child.textContent || '').replace(/\u00a0/g, '').trim() === '' &&
        !child.querySelector('img, svg, table');
      if (isEmptyP && prevEmpty) {
        child.remove();
      } else {
        prevEmpty = isEmptyP;
      }
    });

    onApplyCleanedHtml(container.innerHTML);
    setFixedNotice(
      isVi
        ? 'Đã tự động làm sạch khoảng trắng dấu câu, khoảng trắng thừa & dòng trống dư (0đ)!'
        : 'Auto-cleaned punctuation spacing, extra spaces, and redundant blank lines!'
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <ClipboardCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'Kiểm tra Văn bản trước khi Gửi / In (Pre-Flight 0đ)' : 'Pre-Flight Document Check (Free)'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {docTitle} · {analysis.wordCount} {isVi ? 'từ' : 'words'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-3">
          {fixedNotice && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{fixedNotice}</span>
            </div>
          )}

          {analysis.issues.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <CheckCircle2 className="w-11 h-11 text-emerald-600 mx-auto" />
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Tuyệt vời! Văn bản đã sạch chuẩn, sẵn sàng in hoặc gửi đi.' : 'Document is clean and ready to send or print!'}
              </div>
              <p className="text-xs text-slate-500">
                {isVi ? 'Không phát hiện chỗ trống sót, lỗi dấu câu hay dòng trống thừa.' : 'Zero unfilled placeholders or spacing issues detected.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {analysis.issues.map((iss) => (
                <div
                  key={iss.id}
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 flex items-start gap-3"
                >
                  {iss.severity === 'high' ? (
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  ) : iss.severity === 'medium' ? (
                    <Sparkles className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  ) : (
                    <ClipboardCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center justify-between gap-2">
                      <span>{iss.category}</span>
                      <span className="text-[11px] font-medium text-slate-500">
                        {iss.autoFixable ? (isVi ? 'Sửa tự động được' : 'Auto-fixable') : isVi ? 'Cần xem thủ công' : 'Manual check'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">{iss.description}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500">
            {isVi ? `Phát hiện ${analysis.issues.length} lưu ý (${analysis.autoFixCount} sửa tự động 1 chạm).` : `${analysis.issues.length} findings.`}
          </span>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300">
              {isVi ? 'Đóng' : 'Close'}
            </button>
            {analysis.autoFixCount > 0 && (
              <button
                type="button"
                onClick={handleAutoFix}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <Wand2 className="w-4 h-4" />
                {isVi ? 'Sửa tự động toàn bộ (0đ)' : 'Auto-Fix All (0đ)'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
