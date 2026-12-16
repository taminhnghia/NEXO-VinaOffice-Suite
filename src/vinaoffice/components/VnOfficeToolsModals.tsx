import React, { useMemo, useRef, useState } from 'react';
import {
  Building2,
  Calculator,
  CalendarDays,
  Check,
  Eraser,
  EyeOff,
  Hash,
  Landmark,
  PenTool,
  Plus,
  ShieldAlert,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type { AppLanguage } from '../types';
import { numberToVietnameseWords } from '../utils/vietnameseTextUtils';
import {
  buildDepreciationSchedule,
  buildLoanSchedule,
  calculateVnGrossToNet,
  calculateVnNetToGross,
  calculateVnWorkdays,
  scanAndRedactHtml,
  type RedactionOptions,
} from '../utils/vietQrAndBarcode';

const fmtVnd = (n: number) => `${Math.round(n).toLocaleString('vi-VN')} ₫`;

// ===========================================================================
// 1. Vietnam HR / Accounting / Admin Calculators (Gross-Net · Workdays · Loan/Asset)
// ===========================================================================
export const VnCalculatorsModal: React.FC<{
  lang: AppLanguage;
  onInsertHtml?: (html: string) => void;
  onCreateExcelSheet?: (sheetTitle: string, rows: string[][]) => void;
  onClose: () => void;
}> = ({ lang, onInsertHtml, onCreateExcelSheet, onClose }) => {
  const [tab, setTab] = useState<'payroll' | 'workdays' | 'finance'>('payroll');

  // Payroll state
  const [direction, setDirection] = useState<'gross_to_net' | 'net_to_gross'>('gross_to_net');
  const [salaryInput, setSalaryInput] = useState('25000000');
  const [dependents, setDependents] = useState(1);
  const [region, setRegion] = useState(1);

  const payroll = useMemo(() => {
    const val = Number(salaryInput.replace(/[^\d]/g, '')) || 0;
    return direction === 'gross_to_net'
      ? calculateVnGrossToNet(val, dependents, region)
      : calculateVnNetToGross(val, dependents, region);
  }, [direction, salaryInput, dependents, region]);

  // Workdays state
  const today = new Date().toISOString().slice(0, 10);
  const endMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).toISOString().slice(0, 10);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(endMonth);
  const [exSat, setExSat] = useState(true);
  const [exSun, setExSun] = useState(true);
  const [exHol, setExHol] = useState(true);

  const workdayRes = useMemo(
    () => calculateVnWorkdays(startDate, endDate, exSat, exSun, exHol),
    [startDate, endDate, exSat, exSun, exHol]
  );

  // Loan & Depreciation state
  const [finMode, setFinMode] = useState<'loan' | 'depreciation'>('loan');
  const [loanPrincipal, setLoanPrincipal] = useState('500000000');
  const [loanRate, setLoanRate] = useState('9.5');
  const [loanMonths, setLoanMonths] = useState('12');
  const [loanMethod, setLoanMethod] = useState<'declining' | 'annuity'>('declining');

  const [assetCost, setAssetCost] = useState('120000000');
  const [assetSalvage, setAssetSalvage] = useState('10000000');
  const [assetYears, setAssetYears] = useState('5');

  const loanRes = useMemo(
    () =>
      buildLoanSchedule(
        Number(loanPrincipal.replace(/[^\d]/g, '')) || 0,
        Number(loanRate) || 0,
        Number(loanMonths) || 12,
        loanMethod
      ),
    [loanPrincipal, loanRate, loanMonths, loanMethod]
  );

  const depRows = useMemo(
    () =>
      buildDepreciationSchedule(
        Number(assetCost.replace(/[^\d]/g, '')) || 0,
        Number(assetSalvage.replace(/[^\d]/g, '')) || 0,
        Number(assetYears) || 5
      ),
    [assetCost, assetSalvage, assetYears]
  );

  const exportPayrollToWord = () => {
    if (!onInsertHtml) return;
    const html = `
<h3>BẢNG TÍNH LƯƠNG GROSS ↔ NET (QUY ĐỊNH VIỆT NAM)</h3>
<table style="width:100%;table-layout:fixed;"><colgroup><col style="width:60%;"/><col style="width:40%;"/></colgroup>
<thead><tr><th>Khoản mục thu nhập &amp; khấu trừ</th><th style="text-align:right;">Số tiền (VNĐ)</th></tr></thead>
<tbody>
  <tr><td><strong>Lương Gross</strong></td><td style="text-align:right;"><strong>${fmtVnd(payroll.gross)}</strong></td></tr>
  <tr><td>BHXH (8%)</td><td style="text-align:right;">-${fmtVnd(payroll.bhxh)}</td></tr>
  <tr><td>BHYT (1.5%)</td><td style="text-align:right;">-${fmtVnd(payroll.bhyt)}</td></tr>
  <tr><td>BHTN (1% - Vùng ${region})</td><td style="text-align:right;">-${fmtVnd(payroll.bhtn)}</td></tr>
  <tr><td>Thu nhập trước thuế</td><td style="text-align:right;">${fmtVnd(payroll.incomeBeforeTax)}</td></tr>
  <tr><td>Giảm trừ bản thân + ${dependents} người phụ thuộc</td><td style="text-align:right;">-${fmtVnd(payroll.personalDeduction + payroll.dependentDeduction)}</td></tr>
  <tr><td>Thu nhập tính thuế</td><td style="text-align:right;">${fmtVnd(payroll.taxableIncome)}</td></tr>
  <tr><td>Thuế TNCN (Biểu lũy tiến 7 bậc)</td><td style="text-align:right;">-${fmtVnd(payroll.pitTax)}</td></tr>
  <tr style="background:#ecfdf5;"><td><strong>LƯƠNG THỰC LĨNH (NET)</strong></td><td style="text-align:right;"><strong>${fmtVnd(payroll.net)}</strong></td></tr>
  <tr><td><em>Tổng chi phí Doanh nghiệp (gồm 21.5% BH)</em></td><td style="text-align:right;"><em>${fmtVnd(payroll.employerCost)}</em></td></tr>
</tbody></table>
<p><em>Thực lĩnh bằng chữ: ${numberToVietnameseWords(payroll.net, 'vnd')}</em></p><p></p>`;
    onInsertHtml(html);
    onClose();
  };

  const exportPayrollToExcel = () => {
    if (!onCreateExcelSheet) return;
    onCreateExcelSheet('TinhLuong_GrossNet', [
      ['Khoản mục', 'Số tiền (VNĐ)', 'Ghi chú'],
      ['Lương Gross', String(payroll.gross), 'Thu nhập gộp'],
      ['BHXH (8%)', String(-payroll.bhxh), 'Mức đóng NLĐ'],
      ['BHYT (1.5%)', String(-payroll.bhyt), 'Mức đóng NLĐ'],
      ['BHTN (1%)', String(-payroll.bhtn), `Vùng ${region}`],
      ['Thu nhập trước thuế', '=SUM(B2:B5)', 'Gross - Bảo hiểm'],
      ['Giảm trừ gia cảnh', String(-(payroll.personalDeduction + payroll.dependentDeduction)), `11tr + ${dependents} NPT`],
      ['Thuế TNCN', String(-payroll.pitTax), 'Biểu lũy tiến 7 bậc'],
      ['LƯƠNG NET THỰC LĨNH', '=B6+B8', `=DOCSO(B9)`],
    ]);
    onClose();
  };

  const exportFinanceToWord = () => {
    if (!onInsertHtml) return;
    if (finMode === 'loan') {
      const preview = loanRes.rows.slice(0, 24);
      const html = `
<h3>BẢNG LỊCH TRẢ NỢ VAY (${loanMethod === 'declining' ? 'Dư nợ giảm dần' : 'Trả góp đều'})</h3>
<p>Số tiền vay: <strong>${fmtVnd(Number(loanPrincipal) || 0)}</strong> | Lãi suất: <strong>${loanRate}%/năm</strong> | Thời hạn: <strong>${loanMonths} tháng</strong> | Tổng lãi: <strong>${fmtVnd(loanRes.totalInterest)}</strong></p>
<table style="width:100%;table-layout:fixed;"><colgroup><col style="width:12%;"/><col style="width:22%;"/><col style="width:22%;"/><col style="width:22%;"/><col style="width:22%;"/></colgroup>
<thead><tr><th>Kỳ</th><th>Gốc trả</th><th>Lãi tháng</th><th>Tổng phải trả</th><th>Dư nợ còn lại</th></tr></thead>
<tbody>${preview
        .map(
          (r) =>
            `<tr><td>Tháng ${r.month}</td><td style="text-align:right;">${fmtVnd(r.principal)}</td><td style="text-align:right;">${fmtVnd(r.interest)}</td><td style="text-align:right;"><strong>${fmtVnd(r.payment)}</strong></td><td style="text-align:right;">${fmtVnd(r.remaining)}</td></tr>`
        )
        .join('')}</tbody></table><p></p>`;
      onInsertHtml(html);
      onClose();
    } else {
      const html = `
<h3>BẢNG KHẤU HAO TÀI SẢN CỐ ĐỊNH (ĐƯỜNG THẲNG)</h3>
<p>Nguyên giá: <strong>${fmtVnd(Number(assetCost) || 0)}</strong> | Giá trị thu hồi: <strong>${fmtVnd(Number(assetSalvage) || 0)}</strong> | Thời gian: <strong>${assetYears} năm</strong></p>
<table style="width:100%;table-layout:fixed;"><colgroup><col style="width:16%;"/><col style="width:28%;"/><col style="width:28%;"/><col style="width:28%;"/></colgroup>
<thead><tr><th>Năm</th><th>Khấu hao năm</th><th>Khấu hao lũy kế</th><th>Giá trị còn lại</th></tr></thead>
<tbody>${depRows
        .map(
          (r) =>
            `<tr><td>Năm ${r.year}</td><td style="text-align:right;">${fmtVnd(r.annual)}</td><td style="text-align:right;">${fmtVnd(r.accumulated)}</td><td style="text-align:right;"><strong>${fmtVnd(r.bookValue)}</strong></td></tr>`
        )
        .join('')}</tbody></table><p></p>`;
      onInsertHtml(html);
      onClose();
    }
  };

  const exportFinanceToExcel = () => {
    if (!onCreateExcelSheet) return;
    if (finMode === 'loan') {
      const rows = [
        ['Kỳ (Tháng)', 'Trả gốc', 'Trả lãi', 'Tổng thanh toán', 'Dư nợ còn lại'],
        ...loanRes.rows.map((r) => [String(r.month), String(r.principal), String(r.interest), `=B${r.month + 1}+C${r.month + 1}`, String(r.remaining)]),
        ['TỔNG CỘNG', `=SUM(B2:B${loanRes.rows.length + 1})`, `=SUM(C2:C${loanRes.rows.length + 1})`, `=SUM(D2:D${loanRes.rows.length + 1})`, '0'],
      ];
      onCreateExcelSheet('LichTraNo_Vay', rows);
      onClose();
    } else {
      const rows = [
        ['Năm', 'Khấu hao năm', 'Khấu hao lũy kế', 'Giá trị còn lại'],
        ...depRows.map((r) => [String(r.year), String(r.annual), String(r.accumulated), String(r.bookValue)]),
        ['TỔNG', `=SUM(B2:B${depRows.length + 1})`, '', ''],
      ];
      onCreateExcelSheet('KhauHao_TSCD', rows);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
            <Calculator className="w-4 h-4 text-emerald-600" />
            <span>{lang === 'vi' ? 'Bộ Tính toán Hành chính · Nhân sự · Kế toán Việt Nam' : 'Vietnam HR, Payroll & Finance Calculators'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-2 border-b border-slate-200 dark:border-slate-800 flex flex-wrap gap-1.5 text-xs">
          {[
            { id: 'payroll', label: 'Lương Gross ↔ Net (BHXH & TNCN)', icon: Calculator },
            { id: 'workdays', label: 'Đếm Ngày công / Phép năm', icon: CalendarDays },
            { id: 'finance', label: 'Lãi vay Trả góp & Khấu hao', icon: Landmark },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as typeof tab)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold ${
                  tab === t.id ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {t.label}
              </button>
            );
          })}
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4 text-xs">
          {tab === 'payroll' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block font-semibold mb-1">Chiều quy đổi:</label>
                  <select
                    value={direction}
                    onChange={(e) => setDirection(e.target.value as typeof direction)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="gross_to_net">Gross → Net</option>
                    <option value="net_to_gross">Net → Gross</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Mức lương (VNĐ):</label>
                  <input
                    value={salaryInput}
                    onChange={(e) => setSalaryInput(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Người phụ thuộc:</label>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    value={dependents}
                    onChange={(e) => setDependents(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Vùng lương tối thiểu:</label>
                  <select
                    value={region}
                    onChange={(e) => setRegion(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value={1}>Vùng I (4.96tr)</option>
                    <option value={2}>Vùng II (4.41tr)</option>
                    <option value={3}>Vùng III (3.86tr)</option>
                    <option value={4}>Vùng IV (3.45tr)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-center">
                  <div className="text-[11px] text-slate-500">Lương GROSS</div>
                  <div className="text-base font-bold text-blue-700 dark:text-blue-300">{fmtVnd(payroll.gross)}</div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-center">
                  <div className="text-[11px] text-slate-500">Thực lĩnh NET</div>
                  <div className="text-base font-bold text-emerald-700 dark:text-emerald-300">{fmtVnd(payroll.net)}</div>
                </div>
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-center">
                  <div className="text-[11px] text-slate-500">Thuế TNCN + BH</div>
                  <div className="text-base font-bold text-amber-700 dark:text-amber-300">{fmtVnd(payroll.pitTax + payroll.totalInsurance)}</div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                <table className="w-full text-xs">
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    <tr><td className="px-3 py-1.5">BHXH (8%) / BHYT (1.5%) / BHTN (1%)</td><td className="px-3 py-1.5 text-right font-mono text-red-600">-{fmtVnd(payroll.totalInsurance)}</td></tr>
                    <tr><td className="px-3 py-1.5">Giảm trừ gia cảnh (11tr + {dependents} × 4.4tr)</td><td className="px-3 py-1.5 text-right font-mono">-{fmtVnd(payroll.personalDeduction + payroll.dependentDeduction)}</td></tr>
                    <tr><td className="px-3 py-1.5">Thu nhập tính thuế → Thuế TNCN (7 bậc)</td><td className="px-3 py-1.5 text-right font-mono text-amber-700">-{fmtVnd(payroll.pitTax)}</td></tr>
                    <tr className="bg-slate-50 dark:bg-slate-800/60"><td className="px-3 py-1.5 font-semibold">Tổng chi phí Doanh nghiệp trả</td><td className="px-3 py-1.5 text-right font-mono font-bold">{fmtVnd(payroll.employerCost)}</td></tr>
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap justify-end gap-2">
                {onInsertHtml && (
                  <button type="button" onClick={exportPayrollToWord} className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold">
                    Chèn Phiếu lương vào Word
                  </button>
                )}
                {onCreateExcelSheet && (
                  <button type="button" onClick={exportPayrollToExcel} className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold">
                    Tạo Sheet tính lương Excel
                  </button>
                )}
              </div>
            </div>
          )}

          {tab === 'workdays' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Từ ngày:</label>
                  <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Đến ngày:</label>
                  <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
                </div>
              </div>
              <div className="flex flex-wrap gap-4">
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={exSat} onChange={(e) => setExSat(e.target.checked)} /> Trừ Thứ 7</label>
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={exSun} onChange={(e) => setExSun(e.target.checked)} /> Trừ Chủ nhật</label>
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={exHol} onChange={(e) => setExHol(e.target.checked)} /> Trừ Ngày lễ cố định VN (1/1, 30/4, 1/5, 2/9)</label>
              </div>
              <div className="grid grid-cols-4 gap-2.5 text-center">
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200"><div className="text-xl font-bold text-emerald-700">{workdayRes.workdays}</div><div className="text-[11px]">Ngày công</div></div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border"><div className="text-xl font-bold">{workdayRes.totalDays}</div><div className="text-[11px]">Tổng ngày lịch</div></div>
                <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200"><div className="text-xl font-bold text-blue-700">{workdayRes.weekends}</div><div className="text-[11px]">Cuối tuần</div></div>
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200"><div className="text-xl font-bold text-rose-700">{workdayRes.holidays}</div><div className="text-[11px]">Ngày lễ</div></div>
              </div>
              {onInsertHtml && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      onInsertHtml(
                        `<p><strong>Thống kê ngày công (${startDate} → ${endDate}):</strong> Tổng <strong>${workdayRes.workdays} ngày làm việc</strong> (trong tổng số ${workdayRes.totalDays} ngày lịch, đã trừ ${workdayRes.weekends} ngày cuối tuần và ${workdayRes.holidays} ngày lễ).</p>`
                      );
                      onClose();
                    }}
                    className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                  >
                    Chèn kết quả vào Word
                  </button>
                </div>
              )}
            </div>
          )}

          {tab === 'finance' && (
            <div className="space-y-4">
              <div className="flex gap-2">
                <button type="button" onClick={() => setFinMode('loan')} className={`px-3 py-1.5 rounded-lg font-semibold ${finMode === 'loan' ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>Lịch trả góp Lãi vay</button>
                <button type="button" onClick={() => setFinMode('depreciation')} className={`px-3 py-1.5 rounded-lg font-semibold ${finMode === 'depreciation' ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>Khấu hao Tài sản Cố định</button>
              </div>

              {finMode === 'loan' ? (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div><label className="block font-semibold mb-1">Số tiền vay:</label><input value={loanPrincipal} onChange={(e) => setLoanPrincipal(e.target.value)} className="w-full px-2.5 py-1.5 rounded border dark:bg-slate-800 font-mono" /></div>
                    <div><label className="block font-semibold mb-1">Lãi suất (%/năm):</label><input value={loanRate} onChange={(e) => setLoanRate(e.target.value)} className="w-full px-2.5 py-1.5 rounded border dark:bg-slate-800 font-mono" /></div>
                    <div><label className="block font-semibold mb-1">Số tháng vay:</label><input value={loanMonths} onChange={(e) => setLoanMonths(e.target.value)} className="w-full px-2.5 py-1.5 rounded border dark:bg-slate-800 font-mono" /></div>
                    <div>
                      <label className="block font-semibold mb-1">Phương pháp:</label>
                      <select value={loanMethod} onChange={(e) => setLoanMethod(e.target.value as 'declining' | 'annuity')} className="w-full px-2 py-1.5 rounded border dark:bg-slate-800">
                        <option value="declining">Dư nợ giảm dần</option>
                        <option value="annuity">Trả góp đều</option>
                      </select>
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/30 flex flex-wrap justify-between gap-2 font-semibold">
                    <span>Kỳ đầu phải trả: <strong className="text-blue-700">{fmtVnd(loanRes.rows[0]?.payment || 0)}</strong></span>
                    <span>Tổng tiền lãi: <strong className="text-rose-600">{fmtVnd(loanRes.totalInterest)}</strong></span>
                    <span>Tổng gốc + lãi: <strong className="text-emerald-700">{fmtVnd(loanRes.totalPayment)}</strong></span>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    <div><label className="block font-semibold mb-1">Nguyên giá TSCĐ:</label><input value={assetCost} onChange={(e) => setAssetCost(e.target.value)} className="w-full px-2.5 py-1.5 rounded border dark:bg-slate-800 font-mono" /></div>
                    <div><label className="block font-semibold mb-1">Giá trị thu hồi:</label><input value={assetSalvage} onChange={(e) => setAssetSalvage(e.target.value)} className="w-full px-2.5 py-1.5 rounded border dark:bg-slate-800 font-mono" /></div>
                    <div><label className="block font-semibold mb-1">Số năm sử dụng:</label><input value={assetYears} onChange={(e) => setAssetYears(e.target.value)} className="w-full px-2.5 py-1.5 rounded border dark:bg-slate-800 font-mono" /></div>
                  </div>
                  <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 font-semibold">
                    Mức khấu hao đều mỗi năm: <strong className="text-emerald-700">{fmtVnd(depRows[0]?.annual || 0)}/năm</strong> ({fmtVnd((depRows[0]?.annual || 0) / 12)}/tháng)
                  </div>
                </>
              )}

              <div className="flex flex-wrap justify-end gap-2">
                {onInsertHtml && (
                  <button type="button" onClick={exportFinanceToWord} className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold">
                    Chèn Bảng chi tiết vào Word
                  </button>
                )}
                {onCreateExcelSheet && (
                  <button type="button" onClick={exportFinanceToExcel} className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold">
                    Xuất thành Sheet Excel
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// 2. CRM Mini Partner Directory & 1-Click Contract Auto-Fill
// ===========================================================================
export interface CrmPartner {
  id: string;
  companyName: string;
  taxCode: string;
  address: string;
  representative: string;
  position: string;
  phone: string;
  email: string;
  bankAccount: string;
}

const CRM_STORAGE_KEY = 'vinaoffice_crm_partners_v1';

const DEFAULT_PARTNERS: CrmPartner[] = [
  {
    id: 'p1',
    companyName: 'CÔNG TY TNHH CÔNG NGHỆ ĐẠI VIỆT',
    taxCode: '0316889922',
    address: 'Số 125 Nguyễn Thị Minh Khai, Quận 1, TP. Hồ Chí Minh',
    representative: 'Ông Trần Quốc Bảo',
    position: 'Giám đốc',
    phone: '0909 888 666',
    email: 'ketoan@daiviettech.vn',
    bankAccount: '0071 0009 88668 — Vietcombank CN TP.HCM',
  },
  {
    id: 'p2',
    companyName: 'CÔNG TY CỔ PHẦN THƯƠNG MẠI MINH PHÁT',
    taxCode: '0108234567',
    address: 'Tầng 8, Tòa nhà Lotte, Ba Đình, Hà Nội',
    representative: 'Bà Lê Thu Hương',
    position: 'Tổng Giám đốc',
    phone: '0912 345 789',
    email: 'lienhe@minhphatcorp.vn',
    bankAccount: '1903 5566 778801 — Techcombank CN Hà Nội',
  },
];

function loadPartners(): CrmPartner[] {
  try {
    const raw = localStorage.getItem(CRM_STORAGE_KEY);
    if (!raw) return DEFAULT_PARTNERS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_PARTNERS;
  } catch {
    return DEFAULT_PARTNERS;
  }
}

export const PartnerCrmModal: React.FC<{
  lang: AppLanguage;
  currentHtml: string;
  onReplaceAllHtml: (nextHtml: string) => void;
  onInsertHtml: (html: string) => void;
  onClose: () => void;
}> = ({ lang, currentHtml, onReplaceAllHtml, onInsertHtml, onClose }) => {
  const [partners, setPartners] = useState<CrmPartner[]>(() => loadPartners());
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState<Omit<CrmPartner, 'id'>>({
    companyName: '',
    taxCode: '',
    address: '',
    representative: '',
    position: 'Giám đốc',
    phone: '',
    email: '',
    bankAccount: '',
  });
  const [notice, setNotice] = useState('');

  const persist = (next: CrmPartner[]) => {
    setPartners(next);
    try {
      localStorage.setItem(CRM_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota
    }
  };

  const handleSavePartner = () => {
    if (!form.companyName.trim()) return;
    const next = [{ id: `p_${Date.now()}`, ...form }, ...partners];
    persist(next);
    setAdding(false);
    setForm({ companyName: '', taxCode: '', address: '', representative: '', position: 'Giám đốc', phone: '', email: '', bankAccount: '' });
  };

  const handleAutoFill = (p: CrmPartner) => {
    let next = currentHtml;
    const pairs: Array<[RegExp, string]> = [
      [/\{\{\s*(TEN_CONG_TY|CONG_TY|BEN_B|DOANH_NGHIEP)\s*\}\}|\[Tên công ty\]/gi, p.companyName],
      [/\{\{\s*(MST|MA_SO_THUE)\s*\}\}|\[Mã số thuế\]|\[MST\]/gi, p.taxCode],
      [/\{\{\s*(DIA_CHI|ADDRESS)\s*\}\}|\[Địa chỉ\]/gi, p.address],
      [/\{\{\s*(DAI_DIEN|NGUOI_DAI_DIEN)\s*\}\}|\[Người đại diện\]/gi, p.representative],
      [/\{\{\s*(CHUC_VU)\s*\}\}|\[Chức vụ\]/gi, p.position],
      [/\{\{\s*(SDT|DIEN_THOAI|PHONE)\s*\}\}|\[Số điện thoại\]/gi, p.phone],
      [/\{\{\s*(EMAIL)\s*\}\}|\[Email\]/gi, p.email],
      [/\{\{\s*(STK|TAI_KHOAN)\s*\}\}|\[Số tài khoản\]/gi, p.bankAccount],
    ];
    let replaced = 0;
    for (const [rx, val] of pairs) {
      if (rx.test(next)) {
        next = next.replace(rx, val);
        replaced++;
      }
    }
    if (replaced > 0) {
      onReplaceAllHtml(next);
      onClose();
    } else {
      setNotice('Văn bản hiện chưa có thẻ {{TEN_CONG_TY}} / {{MST}} — bạn hãy bấm "Chèn khối Bên B" để chèn đầy đủ thông tin đối tác.');
    }
  };

  const handleInsertBlock = (p: CrmPartner) => {
    const html = `
<div class="word-callout">
  <p style="margin:0 0 4px 0;"><strong>THÔNG TIN ĐỐI TÁC / BÊN B: ${p.companyName}</strong></p>
  <p style="margin:2px 0;">- Mã số thuế: <strong>${p.taxCode}</strong></p>
  <p style="margin:2px 0;">- Địa chỉ trụ sở: ${p.address}</p>
  <p style="margin:2px 0;">- Đại diện: <strong>${p.representative}</strong> — Chức vụ: ${p.position}</p>
  <p style="margin:2px 0;">- Điện thoại: ${p.phone} | Email: ${p.email}</p>
  <p style="margin:2px 0;">- Tài khoản ngân hàng: ${p.bankAccount}</p>
</div><p></p>`;
    onInsertHtml(html);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <Building2 className="w-4 h-4 text-blue-600" />
            <span>{lang === 'vi' ? 'Sổ Danh bạ Đối tác / Khách hàng (CRM Mini & Auto-Fill Hợp đồng)' : 'CRM Partner Directory & Auto-Fill'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Lưu sẵn thông tin công ty, MST, STK để tự điền vào hợp đồng, báo giá chỉ với 1 bấm.</span>
            <button
              type="button"
              onClick={() => setAdding((v) => !v)}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Thêm Đối tác
            </button>
          </div>

          {adding && (
            <div className="p-3.5 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/40 dark:bg-blue-950/20 grid grid-cols-2 gap-2.5">
              <input placeholder="Tên công ty / Khách hàng *" value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} className="col-span-2 px-2.5 py-1.5 rounded border dark:bg-slate-800" />
              <input placeholder="Mã số thuế" value={form.taxCode} onChange={(e) => setForm({ ...form, taxCode: e.target.value })} className="px-2.5 py-1.5 rounded border dark:bg-slate-800" />
              <input placeholder="Người đại diện" value={form.representative} onChange={(e) => setForm({ ...form, representative: e.target.value })} className="px-2.5 py-1.5 rounded border dark:bg-slate-800" />
              <input placeholder="Chức vụ" value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} className="px-2.5 py-1.5 rounded border dark:bg-slate-800" />
              <input placeholder="Số điện thoại" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="px-2.5 py-1.5 rounded border dark:bg-slate-800" />
              <input placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="px-2.5 py-1.5 rounded border dark:bg-slate-800" />
              <input placeholder="Số tài khoản ngân hàng" value={form.bankAccount} onChange={(e) => setForm({ ...form, bankAccount: e.target.value })} className="px-2.5 py-1.5 rounded border dark:bg-slate-800" />
              <input placeholder="Địa chỉ trụ sở" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="col-span-2 px-2.5 py-1.5 rounded border dark:bg-slate-800" />
              <div className="col-span-2 flex justify-end gap-2">
                <button type="button" onClick={() => setAdding(false)} className="px-3 py-1.5 rounded border">Hủy</button>
                <button type="button" onClick={handleSavePartner} className="px-3.5 py-1.5 rounded bg-blue-600 text-white font-semibold">Lưu vào Danh bạ</button>
              </div>
            </div>
          )}

          {notice && <div className="p-2.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">{notice}</div>}

          <div className="space-y-2.5">
            {partners.map((p) => (
              <div key={p.id} className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="font-bold text-slate-900 dark:text-white">{p.companyName}</div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    MST: <strong>{p.taxCode}</strong> • ĐD: {p.representative} ({p.position}) • SĐT: {p.phone}
                  </div>
                  <div className="text-[11px] text-slate-500">{p.address} | STK: {p.bankAccount}</div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleAutoFill(p)}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                  >
                    <UserCheck className="w-3.5 h-3.5" /> Auto-Fill thẻ
                  </button>
                  <button
                    type="button"
                    onClick={() => handleInsertBlock(p)}
                    className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                  >
                    Chèn khối Bên B
                  </button>
                  <button
                    type="button"
                    onClick={() => persist(partners.filter((x) => x.id !== p.id))}
                    className="p-1.5 text-red-500 hover:bg-red-50 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// 3. Sensitive Data Redaction Modal (Mask CCCD, Phone, Email, Bank, Salary)
// ===========================================================================
export const RedactionModal: React.FC<{
  lang: AppLanguage;
  currentHtml: string;
  onApplyRedactedHtml: (html: string) => void;
  onClose: () => void;
}> = ({ lang, currentHtml, onApplyRedactedHtml, onClose }) => {
  const [opts, setOpts] = useState<RedactionOptions>({
    cccd: true,
    phones: true,
    emails: true,
    bankAccounts: true,
    money: false,
    customTerms: '',
    maskStyle: 'block',
  });

  const scanResult = useMemo(() => scanAndRedactHtml(currentHtml, opts), [currentHtml, opts]);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <EyeOff className="w-4 h-4 text-slate-800 dark:text-white" />
            <span>{lang === 'vi' ? 'Che mờ & Ẩn thông tin Nhạy cảm (Redaction theo NĐ 13/2023)' : 'Sensitive Data Redaction'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {[
              { key: 'cccd', label: `Số CCCD (12 số) (${scanResult.counts.cccd})` },
              { key: 'phones', label: `Số điện thoại (${scanResult.counts.phones})` },
              { key: 'emails', label: `Email (${scanResult.counts.emails})` },
              { key: 'bankAccounts', label: `Số tài khoản (${scanResult.counts.bankAccounts})` },
              { key: 'money', label: `Số tiền / Lương (${scanResult.counts.money})` },
            ].map((item) => (
              <label key={item.key} className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={opts[item.key as keyof RedactionOptions] as boolean}
                  onChange={(e) => setOpts({ ...opts, [item.key]: e.target.checked })}
                />
                <span className="font-medium">{item.label}</span>
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-semibold mb-1">Từ khóa nhạy cảm bổ sung (cách nhau bởi dấu phẩy):</label>
              <input
                value={opts.customTerms}
                onChange={(e) => setOpts({ ...opts, customTerms: e.target.value })}
                placeholder="VD: Nguyễn Văn A, Dự án X, Mật khẩu..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Kiểu che mờ:</label>
              <select
                value={opts.maskStyle}
                onChange={(e) => setOpts({ ...opts, maskStyle: e.target.value as 'block' | 'stars' })}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                <option value="block">Bôi đen đặc ██████</option>
                <option value="stars">Gắn nhãn [ĐÃ CHE ***]</option>
              </select>
            </div>
          </div>

          <div className="p-3 rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 flex items-center gap-2 text-amber-800 dark:text-amber-300 font-semibold">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>
              Tìm thấy <strong>{scanResult.totalMasked}</strong> vị trí dữ liệu nhạy cảm sẽ được che mờ an toàn (hỗ trợ Ctrl+Z hoàn tác).
            </span>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700">
              Hủy
            </button>
            <button
              type="button"
              disabled={scanResult.totalMasked === 0}
              onClick={() => {
                onApplyRedactedHtml(scanResult.redactedHtml);
                onClose();
              }}
              className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 text-white font-semibold disabled:opacity-40"
            >
              Che mờ {scanResult.totalMasked} vị trí ngay
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// 4. Initial Signature (Ký nháy từng trang) & Auto Dispatch Numbering Log
// ===========================================================================
const DISPATCH_COUNTER_KEY = 'vinaoffice_dispatch_counter_v1';

interface DispatchRecord {
  code: string;
  docType: string;
  issuedAt: string;
}

export const InitialSignAndNumberingModal: React.FC<{
  lang: AppLanguage;
  onSetFooterText: (footer: string) => void;
  onInsertHtml: (html: string) => void;
  onClose: () => void;
}> = ({ lang, onSetFooterText, onInsertHtml, onClose }) => {
  const [tab, setTab] = useState<'initials' | 'numbering'>('initials');

  // Initials state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [initialsText, setInitialsText] = useState('Ký nháy: N.V.A');
  const [corner, setCorner] = useState<'right' | 'left'>('right');

  // Auto Dispatch Numbering state
  const year = new Date().getFullYear();
  const [docType, setDocType] = useState('CV');
  const [orgCode, setOrgCode] = useState('VNA');
  const [seqData, setSeqData] = useState<{ nextNum: number; history: DispatchRecord[] }>(() => {
    try {
      const raw = localStorage.getItem(DISPATCH_COUNTER_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return { nextNum: 1, history: [] };
  });

  const nextDispatchCode = `${String(seqData.nextNum).padStart(2, '0')}/${year}/${docType}-${orgCode}`;

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const rect = c.getBoundingClientRect();
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
    setDrawing(true);
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const rect = canvasRef.current.getBoundingClientRect();
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  };

  const clearCanvas = () => {
    const c = canvasRef.current;
    if (!c) return;
    c.getContext('2d')?.clearRect(0, 0, c.width, c.height);
  };

  const applyInitialsToDoc = () => {
    const c = canvasRef.current;
    const dataUrl = c ? c.toDataURL('image/png') : '';
    onSetFooterText(`${initialsText}  |  Xác nhận từng trang văn bản`);
    onInsertHtml(
      `<div style="text-align:${corner};margin:10px 0;"><div style="display:inline-block;border:1px dashed #94a3b8;border-radius:6px;padding:4px 10px;background:#f8fafc;text-align:center;">${
        dataUrl ? `<img src="${dataUrl}" alt="Ký nháy" style="height:34px;display:block;margin:0 auto;" />` : ''
      }<span style="font-size:9pt;color:#1e3a8a;font-weight:700;">${initialsText}</span></div></div><p></p>`
    );
    onClose();
  };

  const issueAndInsertDispatchNumber = () => {
    const nowStr = new Date().toLocaleString('vi-VN');
    const updated = {
      nextNum: seqData.nextNum + 1,
      history: [{ code: nextDispatchCode, docType, issuedAt: nowStr }, ...seqData.history].slice(0, 15),
    };
    setSeqData(updated);
    try {
      localStorage.setItem(DISPATCH_COUNTER_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
    onInsertHtml(`<p><strong>Số: ${nextDispatchCode}</strong></p>`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <PenTool className="w-4 h-4 text-blue-600" />
            <span>{lang === 'vi' ? 'Chữ ký Nháy từng trang & Sổ Cấp số Công văn Tự tăng' : 'Page Initials & Auto Dispatch Numbering'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-2 border-b border-slate-200 dark:border-slate-800 flex gap-2 text-xs">
          <button type="button" onClick={() => setTab('initials')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold ${tab === 'initials' ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>
            <PenTool className="w-3.5 h-3.5" /> Ký nháy góc trang
          </button>
          <button type="button" onClick={() => setTab('numbering')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold ${tab === 'numbering' ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>
            <Hash className="w-3.5 h-3.5" /> Cấp số Công văn tự động
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4 text-xs">
          {tab === 'initials' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Vẽ chữ ký nháy nhỏ gọn (mực xanh chuẩn văn phòng):</span>
                <button type="button" onClick={clearCanvas} className="flex items-center gap-1 text-slate-500 hover:text-red-600">
                  <Eraser className="w-3.5 h-3.5" /> Xóa vẽ lại
                </button>
              </div>
              <canvas
                ref={canvasRef}
                width={320}
                height={90}
                onPointerDown={startDraw}
                onPointerMove={moveDraw}
                onPointerUp={() => setDrawing(false)}
                onPointerLeave={() => setDrawing(false)}
                className="w-full h-24 rounded-xl border-2 border-dashed border-slate-300 bg-white touch-none cursor-crosshair"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold mb-1">Nhãn chân trang / ký nháy:</label>
                  <input value={initialsText} onChange={(e) => setInitialsText(e.target.value)} className="w-full px-2.5 py-1.5 rounded border dark:bg-slate-800" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Vị trí góc trang:</label>
                  <select value={corner} onChange={(e) => setCorner(e.target.value as 'right' | 'left')} className="w-full px-2.5 py-1.5 rounded border dark:bg-slate-800">
                    <option value="right">Góc dưới bên phải</option>
                    <option value="left">Góc dưới bên trái</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end">
                <button type="button" onClick={applyInitialsToDoc} className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold">
                  <Check className="w-3.5 h-3.5" /> Gắn Ký nháy vào Footer &amp; Chèn dấu nháy
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-semibold mb-1">Loại văn bản:</label>
                  <select value={docType} onChange={(e) => setDocType(e.target.value)} className="w-full px-2.5 py-2 rounded border dark:bg-slate-800">
                    <option value="CV">CV (Công văn)</option>
                    <option value="QĐ">QĐ (Quyết định)</option>
                    <option value="TB">TB (Thông báo)</option>
                    <option value="TTr">TTr (Tờ trình)</option>
                    <option value="HĐ">HĐ (Hợp đồng)</option>
                    <option value="BB">BB (Biên bản)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Ký hiệu đơn vị:</label>
                  <input value={orgCode} onChange={(e) => setOrgCode(e.target.value.toUpperCase())} className="w-full px-2.5 py-2 rounded border dark:bg-slate-800 font-mono" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Số thứ tự kế tiếp:</label>
                  <input
                    type="number"
                    min={1}
                    value={seqData.nextNum}
                    onChange={(e) => setSeqData({ ...seqData, nextNum: Math.max(1, Number(e.target.value) || 1) })}
                    className="w-full px-2.5 py-2 rounded border dark:bg-slate-800 font-mono"
                  />
                </div>
              </div>

              <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-center">
                <div className="text-[11px] text-slate-500">Số văn bản chuẩn NĐ 30 sẽ cấp:</div>
                <div className="text-xl font-bold font-mono text-blue-700 dark:text-blue-300 mt-0.5">Số: {nextDispatchCode}</div>
              </div>

              <button
                type="button"
                onClick={issueAndInsertDispatchNumber}
                className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
              >
                Cấp số {nextDispatchCode} &amp; Chèn vào Văn bản (Tự tăng bộ đếm)
              </button>

              {seqData.history.length > 0 && (
                <div className="space-y-1">
                  <div className="font-semibold text-slate-600 dark:text-slate-400">Sổ theo dõi số đã cấp gần đây:</div>
                  <div className="max-h-36 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                    {seqData.history.map((h, i) => (
                      <div key={i} className="px-3 py-1.5 flex justify-between text-[11px]">
                        <span className="font-mono font-bold text-blue-700 dark:text-blue-300">{h.code}</span>
                        <span className="text-slate-400">{h.issuedAt}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
