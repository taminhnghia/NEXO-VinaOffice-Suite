import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Calculator,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Filter,
  Sparkles,
  X,
} from 'lucide-react';
import type { AppLanguage, CellStyle, ExcelPayload, OfficeDocument, WordPayload } from '../types';

function escapeHtml(s: string): string {
  return (s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtVnd(n: number): string {
  return `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;
}

function buildExcelPayload(sheetName: string, rows: string[][]): ExcelPayload {
  const cells: Record<string, string> = {};
  const styles: Record<string, CellStyle> = {};
  const colLetter = (idx: number) => {
    let n = idx;
    let out = '';
    while (n >= 0) {
      out = String.fromCharCode(65 + (n % 26)) + out;
      n = Math.floor(n / 26) - 1;
    }
    return out;
  };
  rows.forEach((row, rIdx) => {
    row.forEach((val, cIdx) => {
      const ref = `${colLetter(cIdx)}${rIdx + 1}`;
      cells[ref] = val;
      styles[ref] = {
        bold: rIdx === 0,
        bg: rIdx === 0 ? '#e2e8f0' : undefined,
        align: rIdx === 0 ? 'center' : 'left',
      };
    });
  });
  return {
    activeSheetId: 'sheet_1',
    sheets: [
      {
        id: 'sheet_1',
        name: sheetName.slice(0, 28) || 'DuLieuSach',
        colCount: Math.max(8, (rows[0]?.length || 6) + 2),
        cells,
        styles,
        colWidths: { A: 140, B: 100, C: 130, D: 210, E: 135, F: 145 },
        rowHeights: {},
        freezeRow1: true,
      },
    ],
  };
}

// ============================================================================
// 5. SHEET DATA CLEANER: DEDUPE, VN PHONE, EMAIL/MST/CCCD, NAME SPLIT (0đ)
// ============================================================================
function titleCaseVi(str: string): string {
  return str
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : ''))
    .join(' ');
}

function normalizeVnPhone(raw: string, format: '0x' | '+84'): string {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return raw.trim();
  let core = digits;
  if (core.startsWith('84') && core.length >= 11) {
    core = '0' + core.slice(2);
  }
  if (core.length === 9 && /^[35789]/.test(core)) {
    core = '0' + core;
  }
  if (core.length === 10 && core.startsWith('0')) {
    return format === '+84' ? `+84 ${core.slice(1, 4)} ${core.slice(4, 7)} ${core.slice(7)}` : `${core.slice(0, 4)} ${core.slice(4, 7)} ${core.slice(7)}`;
  }
  return raw.trim();
}

const SAMPLE_MESSY_LIST = `Họ và tên | SĐT | Email | CCCD / MST
nguyễn   minh tuấn | +84 908.123.456 | Tuan.NM@VinaOffice.VN | 079092001234
TRẦN THỊ MAI ANH | 84912345678 | maianh@congty.vn | 0317889922
nguyễn minh tuấn | 0908123456 | tuan.nm@vinaoffice.vn | 079092001234
lê hoàng nam | 987654321 | nam.lh@invalid-email | 07909500999
Phạm   thu HÀ | 0938-555-888 | ha.pham@doitac.com.vn | 0312345678-001`;

export const SheetDataCleanerModal: React.FC<{
  lang: AppLanguage;
  docs: OfficeDocument[];
  onClose: () => void;
  onInsertHtml?: (html: string) => void;
  onCreateExcelDoc?: (title: string, payload: ExcelPayload, folder?: string) => void;
}> = ({ lang, docs, onClose, onInsertHtml, onCreateExcelDoc }) => {
  const isVi = lang === 'vi';
  const excelDocs = useMemo(() => docs.filter((d) => d.type === 'excel'), [docs]);
  const [rawInput, setRawInput] = useState(SAMPLE_MESSY_LIST);
  const [removeDuplicates, setRemoveDuplicates] = useState(true);
  const [phoneFormat, setPhoneFormat] = useState<'0x' | '+84'>('0x');
  const [normalizeNames, setNormalizeNames] = useState(true);
  const [splitFullName, setSplitFullName] = useState(true);
  const [lowercaseEmail, setLowercaseEmail] = useState(true);

  const loadFromVinaSheet = (docId: string) => {
    const doc = excelDocs.find((d) => d.id === docId);
    if (!doc) return;
    const sheet = (doc.payload as ExcelPayload)?.sheets?.[0];
    if (!sheet?.cells) return;
    const lines: string[] = [];
    for (let r = 1; r <= 60; r++) {
      const vals = ['A', 'B', 'C', 'D', 'E'].map((col) => String(sheet.cells[`${col}${r}`] || '').trim());
      if (vals.some(Boolean)) {
        lines.push(vals.filter((v, i) => v || i < 4).join(' | '));
      }
    }
    if (lines.length) setRawInput(lines.join('\n'));
  };

  const cleanedResult = useMemo(() => {
    const rawLines = rawInput
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (rawLines.length === 0) {
      return { headers: [] as string[], rows: [] as string[][], duplicateCount: 0, warningCount: 0 };
    }
    const splitRow = (line: string) => {
      if (line.includes('\t')) return line.split('\t').map((c) => c.trim());
      if (line.includes('|')) return line.split('|').map((c) => c.trim());
      if (line.includes(';')) return line.split(';').map((c) => c.trim());
      return line.split(',').map((c) => c.trim());
    };

    const parsed = rawLines.map(splitRow);
    const hasHeader = /họ|tên|name|email|sđt|phone|cccd|mst/i.test(parsed[0].join(' '));
    const dataRows = hasHeader ? parsed.slice(1) : parsed;

    const seenKeys = new Set<string>();
    let duplicateCount = 0;
    let warningCount = 0;
    const outRows: string[][] = [];

    for (const cols of dataRows) {
      const nameRaw = cols[0] || '';
      const phoneRaw = cols[1] || '';
      const emailRaw = cols[2] || '';
      const idRaw = cols[3] || '';

      const cleanName = normalizeNames ? titleCaseVi(nameRaw) : nameRaw.trim().replace(/\s+/g, ' ');
      const cleanPhone = normalizeVnPhone(phoneRaw, phoneFormat);
      const cleanEmail = lowercaseEmail ? emailRaw.trim().toLowerCase() : emailRaw.trim();
      const cleanId = idRaw.trim().replace(/\s+/g, '');

      const dedupeKey = `${cleanEmail || ''}|${cleanPhone.replace(/[^\d]/g, '')}|${cleanName.toLowerCase()}`;
      if (removeDuplicates && seenKeys.has(dedupeKey)) {
        duplicateCount++;
        continue;
      }
      seenKeys.add(dedupeKey);

      const flags: string[] = [];
      if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
        flags.push('Email lỗi');
      }
      const phoneDigits = cleanPhone.replace(/[^\d]/g, '');
      if (phoneRaw && !(phoneDigits.length === 10 || (phoneDigits.startsWith('84') && phoneDigits.length === 11))) {
        flags.push('SĐT lạ');
      }
      if (cleanId && !(/^(\d{12}|\d{9}|\d{10}(-\d{3})?)$/.test(cleanId))) {
        flags.push('CCCD/MST chưa chuẩn');
      }
      if (flags.length > 0) warningCount++;

      const nameParts = cleanName.split(' ').filter(Boolean);
      const firstName = nameParts.length > 0 ? nameParts[nameParts.length - 1] : '';
      const lastMiddle = nameParts.length > 1 ? nameParts.slice(0, -1).join(' ') : '';

      const statusText = flags.length ? `Cần kiểm tra: ${flags.join(', ')}` : 'Hợp lệ';
      if (splitFullName) {
        outRows.push([lastMiddle, firstName, cleanPhone, cleanEmail, cleanId, statusText]);
      } else {
        outRows.push([cleanName, cleanPhone, cleanEmail, cleanId, statusText]);
      }
    }

    const headers = splitFullName
      ? ['Họ và đệm', 'Tên', 'Số điện thoại', 'Email', 'CCCD / MST', 'Kiểm tra']
      : ['Họ và tên', 'Số điện thoại', 'Email', 'CCCD / MST', 'Kiểm tra'];

    return { headers, rows: outRows, duplicateCount, warningCount };
  }, [rawInput, removeDuplicates, phoneFormat, normalizeNames, splitFullName, lowercaseEmail]);

  const buildCleanedHtml = () => {
    const ths = cleanedResult.headers
      .map((h) => `<th style="border:1px solid #cbd5e1;padding:6px;background:#f1f5f9;">${escapeHtml(h)}</th>`)
      .join('');
    const trs = cleanedResult.rows
      .map(
        (r) =>
          `<tr>${r
            .map((c) => `<td style="border:1px solid #cbd5e1;padding:6px;">${escapeHtml(c)}</td>`)
            .join('')}</tr>`
      )
      .join('');
    return `
      <h3 style="margin-bottom:6px;">DANH SÁCH DỮ LIỆU ĐÃ CHUẨN HÓA (${cleanedResult.rows.length} dòng)</h3>
      <table style="width:100%;border-collapse:collapse;font-size:10.5pt;">
        <thead><tr>${ths}</tr></thead>
        <tbody>${trs}</tbody>
      </table>
    `;
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
              <Filter className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Làm sạch & Chuẩn hóa Dữ liệu Danh sách — Data Cleaner (0đ)' : 'Spreadsheet Data Cleaner & Normalizer (0đ)'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isVi ? 'Lọc trùng lặp, chuẩn hóa SĐT VN (09xx/+84), kiểm tra Email/MST/CCCD & tách Họ đệm + Tên.' : 'Deduplicate rows, normalize VN phones, validate emails/tax IDs & split full names.'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={removeDuplicates} onChange={(e) => setRemoveDuplicates(e.target.checked)} className="rounded" />
                <span>{isVi ? 'Lọc trùng lặp' : 'Deduplicate'}</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={normalizeNames} onChange={(e) => setNormalizeNames(e.target.checked)} className="rounded" />
                <span>{isVi ? 'Viết hoa Họ Tên' : 'Title-case Names'}</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={splitFullName} onChange={(e) => setSplitFullName(e.target.checked)} className="rounded" />
                <span>{isVi ? 'Tách Họ đệm + Tên' : 'Split Last/First Name'}</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={lowercaseEmail} onChange={(e) => setLowercaseEmail(e.target.checked)} className="rounded" />
                <span>{isVi ? 'Email chữ thường' : 'Lowercase Emails'}</span>
              </label>
              <select value={phoneFormat} onChange={(e) => setPhoneFormat(e.target.value as '0x' | '+84')} className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs">
                <option value="0x">{isVi ? 'SĐT: 09xx xxx xxx' : 'Phone: 09xx'}</option>
                <option value="+84">{isVi ? 'SĐT: +84 9xx xxx xxx' : 'Phone: +84'}</option>
              </select>
            </div>

            {excelDocs.length > 0 && (
              <select
                defaultValue=""
                onChange={(e) => e.target.value && loadFromVinaSheet(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-xs font-semibold text-emerald-800 dark:text-emerald-300"
              >
                <option value="">{isVi ? 'Lấy dữ liệu từ VinaSheet...' : 'Import from VinaSheet...'}</option>
                {excelDocs.map((d) => (
                  <option key={d.id} value={d.id}>{d.title}</option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {isVi ? 'Dán danh sách (ngăn cách bằng dấu | , ; hoặc Tab từ Excel/VinaSheet):' : 'Paste rows (separated by |, comma, semicolon, or Tab):'}
            </label>
            <textarea
              rows={5}
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {cleanedResult.rows.length} {isVi ? 'dòng sạch' : 'clean rows'}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-semibold">
              {isVi ? `Đã loại ${cleanedResult.duplicateCount} dòng trùng` : `Removed ${cleanedResult.duplicateCount} duplicates`}
            </span>
            {cleanedResult.warningCount > 0 && (
              <span className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 font-semibold">
                {isVi ? `${cleanedResult.warningCount} dòng có Email/SĐT/CCCD cần kiểm tra` : `${cleanedResult.warningCount} row(s) flagged`}
              </span>
            )}
          </div>

          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800">
                  {cleanedResult.headers.map((h) => (
                    <th key={h} className="p-2 text-left font-semibold text-slate-700 dark:text-slate-200">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {cleanedResult.rows.map((r, i) => (
                  <tr key={i}>
                    {r.map((cell, ci) => (
                      <td
                        key={ci}
                        className={`p-2 ${
                          ci === r.length - 1
                            ? cell.startsWith('Cần')
                              ? 'text-amber-700 dark:text-amber-400 font-semibold'
                              : 'text-emerald-700 dark:text-emerald-400 font-semibold'
                            : 'text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {cell || '—'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex flex-wrap items-center justify-end gap-2">
          {onInsertHtml && (
            <button
              type="button"
              onClick={() => {
                onInsertHtml(buildCleanedHtml());
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isVi ? 'Chèn bảng vào VinaDoc' : 'Insert into VinaDoc'}</span>
            </button>
          )}
          {onCreateExcelDoc && (
            <button
              type="button"
              onClick={() => {
                onCreateExcelDoc(
                  `Danh sách Đã Làm sạch (${cleanedResult.rows.length} dòng)`,
                  buildExcelPayload('DanhSachSach', [cleanedResult.headers, ...cleanedResult.rows]),
                  'Dữ liệu Chuẩn hóa'
                );
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{isVi ? 'Xuất sang VinaSheet sạch' : 'Export Clean VinaSheet'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 6. FOREIGN CONTRACTOR TAX (FCT), STACKED DISCOUNTS & UNIT CONVERTER (0đ)
// ============================================================================
const FCT_SECTORS = [
  { id: 'services', label: 'Dịch vụ chung / Quảng cáo / SaaS phần mềm', vat: 5, cit: 5 },
  { id: 'trading', label: 'Thương mại / Phân phối hàng hóa kèm dịch vụ', vat: 0, cit: 1 },
  { id: 'construction_no_mat', label: 'Xây dựng, lắp đặt không bao thầu NVL', vat: 5, cit: 2 },
  { id: 'construction_mat', label: 'Xây dựng, lắp đặt có bao thầu NVL', vat: 3, cit: 2 },
  { id: 'royalty', label: 'Bản quyền / Chuyển giao công nghệ', vat: 0, cit: 10 },
];

const FX_RATES: Record<string, number> = {
  VND: 1,
  USD: 25450,
  EUR: 27600,
  JPY: 168,
  KRW: 18.5,
  CNY: 3520,
};

export const FctDiscountUnitCalcModal: React.FC<{
  lang: AppLanguage;
  onClose: () => void;
  onInsertHtml?: (html: string) => void;
  onCreateWordDoc?: (title: string, payload: WordPayload, folder?: string) => void;
  onCreateExcelDoc?: (title: string, payload: ExcelPayload, folder?: string) => void;
}> = ({ lang, onClose, onInsertHtml, onCreateWordDoc, onCreateExcelDoc }) => {
  const isVi = lang === 'vi';
  const [tab, setTab] = useState<'fct' | 'discount' | 'unit'>('fct');

  // FCT State (Thông tư 103/2014/TT-BTC)
  const [sectorId, setSectorId] = useState('services');
  const [contractMode, setContractMode] = useState<'net' | 'gross'>('net');
  const [contractAmount, setContractAmount] = useState(100_000_000);

  // Stacked Discount State
  const [basePrice, setBasePrice] = useState(50_000_000);
  const [disc1, setDisc1] = useState(10);
  const [disc2, setDisc2] = useState(5);
  const [discVat, setDiscVat] = useState(8);

  // Unit & FX State
  const [fxAmount, setFxAmount] = useState(1000);
  const [fxFrom, setFxFrom] = useState('USD');
  const [fxTo, setFxTo] = useState('VND');
  const [unitGroup, setUnitGroup] = useState<'length' | 'area' | 'weight'>('area');
  const [unitVal, setUnitVal] = useState(100);

  const fct = useMemo(() => {
    const sec = FCT_SECTORS.find((s) => s.id === sectorId) || FCT_SECTORS[0];
    const vatRate = sec.vat / 100;
    const citRate = sec.cit / 100;
    const amt = Math.max(0, contractAmount);

    if (contractMode === 'net') {
      // Net amount received by foreign contractor -> gross up CIT first, then VAT (TT 103)
      const citBase = amt / (1 - citRate);
      const citTax = citBase * citRate;
      const vatBase = citBase / (1 - vatRate);
      const vatTax = vatBase * vatRate;
      const totalFct = citTax + vatTax;
      const totalCost = amt + totalFct;
      return { sec, citBase, citTax, vatBase, vatTax, totalFct, netVendor: amt, totalCost };
    } else {
      // Gross contract includes VAT & CIT
      const vatTax = amt * vatRate;
      const citBase = amt - vatTax;
      const citTax = citBase * citRate;
      const totalFct = vatTax + citTax;
      const netVendor = amt - totalFct;
      return { sec, citBase, citTax, vatBase: amt, vatTax, totalFct, netVendor, totalCost: amt };
    }
  }, [sectorId, contractMode, contractAmount]);

  const discCalc = useMemo(() => {
    const after1 = basePrice * (1 - disc1 / 100);
    const after2 = after1 * (1 - disc2 / 100);
    const totalSaved = basePrice - after2;
    const effectivePct = basePrice > 0 ? (totalSaved / basePrice) * 100 : 0;
    const vatAmt = after2 * (discVat / 100);
    const finalPayable = after2 + vatAmt;
    return { after1, after2, totalSaved, effectivePct, vatAmt, finalPayable };
  }, [basePrice, disc1, disc2, discVat]);

  const fxConverted = useMemo(() => {
    const inVnd = fxAmount * (FX_RATES[fxFrom] || 1);
    return inVnd / (FX_RATES[fxTo] || 1);
  }, [fxAmount, fxFrom, fxTo]);

  const unitConversions = useMemo(() => {
    if (unitGroup === 'area') {
      return [
        { label: 'm² (mét vuông)', val: `${unitVal.toLocaleString('vi-VN')} m²` },
        { label: 'Hecta (ha)', val: `${(unitVal / 10000).toFixed(4)} ha` },
        { label: 'Sào Bắc Bộ (360 m²)', val: `${(unitVal / 360).toFixed(3)} sào` },
        { label: 'Sào Trung Bộ (500 m²)', val: `${(unitVal / 500).toFixed(3)} sào` },
        { label: 'Square Feet (ft²)', val: `${(unitVal * 10.7639).toFixed(2)} ft²` },
      ];
    }
    if (unitGroup === 'weight') {
      return [
        { label: 'Kilogram (kg)', val: `${unitVal.toLocaleString('vi-VN')} kg` },
        { label: 'Tấn (metric ton)', val: `${(unitVal / 1000).toFixed(4)} tấn` },
        { label: 'Tạ (100 kg)', val: `${(unitVal / 100).toFixed(2)} tạ` },
        { label: 'Pound (lb)', val: `${(unitVal * 2.20462).toFixed(2)} lb` },
        { label: 'Gram (g)', val: `${(unitVal * 1000).toLocaleString('vi-VN')} g` },
      ];
    }
    return [
      { label: 'Centimet (cm)', val: `${unitVal.toLocaleString('vi-VN')} cm` },
      { label: 'Milimet (mm)', val: `${(unitVal * 10).toLocaleString('vi-VN')} mm` },
      { label: 'Mét (m)', val: `${(unitVal / 100).toFixed(3)} m` },
      { label: 'Inch (in)', val: `${(unitVal / 2.54).toFixed(3)} in` },
      { label: 'Feet (ft)', val: `${(unitVal / 30.48).toFixed(3)} ft` },
    ];
  }, [unitGroup, unitVal]);

  const buildSummaryHtml = () => {
    if (tab === 'fct') {
      return `
        <h3 style="margin-bottom:6px;">BẢNG TÍNH THUẾ NHÀ THẦU NƯỚC NGOÀI (FCT – TT 103/2014/TT-BTC)</h3>
        <p style="font-size:10.5pt;margin:4px 0;">Ngành nghề: <strong>${escapeHtml(fct.sec.label)}</strong> · Hình thức giá hợp đồng: <strong>${contractMode.toUpperCase()}</strong></p>
        <table style="width:100%;border-collapse:collapse;font-size:10.5pt;margin-top:8px;">
          <thead><tr style="background:#f1f5f9;"><th style="border:1px solid #94a3b8;padding:6px;text-align:left;">Chỉ tiêu</th><th style="border:1px solid #94a3b8;padding:6px;text-align:right;">Giá trị (VNĐ)</th></tr></thead>
          <tbody>
            <tr><td style="border:1px solid #94a3b8;padding:6px;">Giá trị Hợp đồng nhập vào (${contractMode.toUpperCase()})</td><td style="border:1px solid #94a3b8;padding:6px;text-align:right;">${fmtVnd(contractAmount)}</td></tr>
            <tr><td style="border:1px solid #94a3b8;padding:6px;">Thuế TNDN nhà thầu (${fct.sec.cit}%)</td><td style="border:1px solid #94a3b8;padding:6px;text-align:right;">${fmtVnd(fct.citTax)}</td></tr>
            <tr><td style="border:1px solid #94a3b8;padding:6px;">Thuế GTGT nhà thầu (${fct.sec.vat}%)</td><td style="border:1px solid #94a3b8;padding:6px;text-align:right;">${fmtVnd(fct.vatTax)}</td></tr>
            <tr style="background:#fef3c7;font-weight:700;"><td style="border:1px solid #94a3b8;padding:6px;">Tổng Thuế Nhà thầu phải nộp NSNN</td><td style="border:1px solid #94a3b8;padding:6px;text-align:right;">${fmtVnd(fct.totalFct)}</td></tr>
            <tr><td style="border:1px solid #94a3b8;padding:6px;">Thực trả cho Nhà thầu nước ngoài (Net)</td><td style="border:1px solid #94a3b8;padding:6px;text-align:right;">${fmtVnd(fct.netVendor)}</td></tr>
            <tr style="background:#eff6ff;font-weight:700;"><td style="border:1px solid #94a3b8;padding:6px;">Tổng Chi phí Bên Việt Nam chi ra (Gross)</td><td style="border:1px solid #94a3b8;padding:6px;text-align:right;color:#1d4ed8;">${fmtVnd(fct.totalCost)}</td></tr>
          </tbody>
        </table>
      `;
    }
    if (tab === 'discount') {
      return `
        <h3 style="margin-bottom:6px;">BẢNG GIẢI TRÌNH CHIẾT KHẤU THƯƠNG MẠI KÉP &amp; VAT</h3>
        <table style="width:100%;border-collapse:collapse;font-size:10.5pt;">
          <tbody>
            <tr><td style="border:1px solid #94a3b8;padding:6px;">Giá niêm yết ban đầu</td><td style="border:1px solid #94a3b8;padding:6px;text-align:right;">${fmtVnd(basePrice)}</td></tr>
            <tr><td style="border:1px solid #94a3b8;padding:6px;">Sau chiết khấu đợt 1 (${disc1}%)</td><td style="border:1px solid #94a3b8;padding:6px;text-align:right;">${fmtVnd(discCalc.after1)}</td></tr>
            <tr><td style="border:1px solid #94a3b8;padding:6px;">Sau chiết khấu đợt 2 (${disc2}%) — Tổng giảm thực tế ${discCalc.effectivePct.toFixed(2)}%</td><td style="border:1px solid #94a3b8;padding:6px;text-align:right;">${fmtVnd(discCalc.after2)}</td></tr>
            <tr><td style="border:1px solid #94a3b8;padding:6px;">Thuế GTGT (${discVat}%)</td><td style="border:1px solid #94a3b8;padding:6px;text-align:right;">${fmtVnd(discCalc.vatAmt)}</td></tr>
            <tr style="background:#eff6ff;font-weight:700;"><td style="border:1px solid #94a3b8;padding:6px;">GIÁ THANH TOÁN CUỐI CÙNG</td><td style="border:1px solid #94a3b8;padding:6px;text-align:right;color:#1d4ed8;">${fmtVnd(discCalc.finalPayable)}</td></tr>
          </tbody>
        </table>
      `;
    }
    return `
      <h3 style="margin-bottom:6px;">BẢNG QUY ĐỔI TỶ GIÁ &amp; ĐƠN VỊ THAM CHIẾU</h3>
      <p style="font-size:10.5pt;">Quy đổi ngoại tệ tham chiếu: <strong>${fxAmount.toLocaleString('vi-VN')} ${fxFrom} ≈ ${fxConverted.toLocaleString('vi-VN', { maximumFractionDigits: 2 })} ${fxTo}</strong></p>
      <table style="width:100%;border-collapse:collapse;font-size:10.5pt;margin-top:6px;">
        <tbody>${unitConversions.map((u) => `<tr><td style="border:1px solid #cbd5e1;padding:6px;">${u.label}</td><td style="border:1px solid #cbd5e1;padding:6px;text-align:right;font-weight:600;">${u.val}</td></tr>`).join('')}</tbody>
      </table>
    `;
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-3xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center">
              <Calculator className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Thuế Nhà thầu (FCT), Chiết khấu Kép & Quy đổi Đơn vị (0đ)' : 'FCT Tax, Stacked Discounts & Unit/FX Converter (0đ)'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isVi ? 'Chuẩn Thông tư 103/2014/TT-BTC, tính giá sau giảm kép & quy đổi tỷ giá/đơn vị tức thì.' : 'Vietnam FCT Gross/Net calculator, double-discount pricing & instant unit/FX reference.'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pt-3 pb-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap gap-2">
          <button type="button" onClick={() => setTab('fct')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${tab === 'fct' ? 'bg-amber-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}`}>
            {isVi ? '1. Thuế Nhà thầu (FCT)' : '1. FCT Tax'}
          </button>
          <button type="button" onClick={() => setTab('discount')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${tab === 'discount' ? 'bg-amber-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}`}>
            {isVi ? '2. Chiết khấu Thương mại Kép' : '2. Stacked Discounts'}
          </button>
          <button type="button" onClick={() => setTab('unit')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${tab === 'unit' ? 'bg-amber-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}`}>
            {isVi ? '3. Quy đổi Tỷ giá & Đơn vị' : '3. FX & Unit Converter'}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {tab === 'fct' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Nhóm ngành nghề (TT 103)' : 'Sector (Circular 103)'}</label>
                  <select value={sectorId} onChange={(e) => setSectorId(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs">
                    {FCT_SECTORS.map((s) => (
                      <option key={s.id} value={s.id}>{s.label} (VAT {s.vat}% · TNDN {s.cit}%)</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Loại giá Hợp đồng' : 'Contract Price Basis'}</label>
                  <select value={contractMode} onChange={(e) => setContractMode(e.target.value as 'net' | 'gross')} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs">
                    <option value="net">{isVi ? 'Giá NET (Bên VN chịu thuế)' : 'NET (Buyer bears tax)'}</option>
                    <option value="gross">{isVi ? 'Giá GROSS (Đã gồm thuế)' : 'GROSS (Tax inclusive)'}</option>
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Giá trị Hợp đồng (VNĐ)' : 'Contract Amount (VND)'}</label>
                  <input type="number" step={1000000} value={contractAmount} onChange={(e) => setContractAmount(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-bold" />
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <div className="text-[11px] text-slate-500">Thuế TNDN ({fct.sec.cit}%)</div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">{fmtVnd(fct.citTax)}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <div className="text-[11px] text-slate-500">Thuế GTGT ({fct.sec.vat}%)</div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">{fmtVnd(fct.vatTax)}</div>
                </div>
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800">
                  <div className="text-[11px] text-amber-700 dark:text-amber-300">Tổng Thuế FCT nộp</div>
                  <div className="text-sm font-extrabold text-amber-800 dark:text-amber-300 mt-0.5">{fmtVnd(fct.totalFct)}</div>
                </div>
                <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800">
                  <div className="text-[11px] text-blue-700 dark:text-blue-300">Tổng Chi phí Gross</div>
                  <div className="text-sm font-extrabold text-blue-700 dark:text-blue-300 mt-0.5">{fmtVnd(fct.totalCost)}</div>
                </div>
              </div>
            </>
          )}

          {tab === 'discount' && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="col-span-2 sm:col-span-4">
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Giá gốc niêm yết (VNĐ)' : 'Original List Price (VND)'}</label>
                  <input type="number" step={500000} value={basePrice} onChange={(e) => setBasePrice(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-bold" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Chiết khấu 1 (%)' : 'Discount 1 (%)'}</label>
                  <input type="number" min={0} max={100} value={disc1} onChange={(e) => setDisc1(Number(e.target.value) || 0)} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Chiết khấu thêm 2 (%)' : 'Extra Disc 2 (%)'}</label>
                  <input type="number" min={0} max={100} value={disc2} onChange={(e) => setDisc2(Number(e.target.value) || 0)} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">VAT (%)</label>
                  <select value={discVat} onChange={(e) => setDiscVat(Number(e.target.value))} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs">
                    <option value={0}>0%</option>
                    <option value={8}>8%</option>
                    <option value={10}>10%</option>
                  </select>
                </div>
                <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex flex-col justify-center">
                  <div className="text-[10px] text-emerald-700 dark:text-emerald-300">{isVi ? 'Giảm thực tế' : 'Effective Off'}</div>
                  <div className="text-sm font-extrabold text-emerald-700 dark:text-emerald-300">{discCalc.effectivePct.toFixed(2)}%</div>
                </div>
              </div>
              <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900 space-y-1.5 text-xs">
                <div className="flex justify-between"><span>{isVi ? 'Tiền tiết kiệm được:' : 'Total Discount Saved:'}</span><strong className="text-emerald-600">- {fmtVnd(discCalc.totalSaved)}</strong></div>
                <div className="flex justify-between"><span>{isVi ? 'Giá trước VAT sau giảm kép:' : 'Net before VAT:'}</span><strong>{fmtVnd(discCalc.after2)}</strong></div>
                <div className="flex justify-between"><span>{isVi ? `Thuế VAT (${discVat}%):` : `VAT (${discVat}%):`}</span><strong>{fmtVnd(discCalc.vatAmt)}</strong></div>
                <div className="flex justify-between pt-2 border-t border-blue-200 dark:border-blue-800 text-sm font-extrabold text-blue-700 dark:text-blue-400">
                  <span>{isVi ? 'THÀNH TIỀN PHẢI TRẢ:' : 'FINAL PAYABLE:'}</span>
                  <span>{fmtVnd(discCalc.finalPayable)}</span>
                </div>
              </div>
            </>
          )}

          {tab === 'unit' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                  <ArrowLeftRight className="w-3.5 h-3.5 text-blue-600" />
                  <span>{isVi ? 'Quy đổi Tỷ giá Tham chiếu nhanh (0đ)' : 'Quick Reference FX Converter'}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-center">
                  <input type="number" value={fxAmount} onChange={(e) => setFxAmount(Number(e.target.value) || 0)} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold" />
                  <div className="flex items-center gap-2">
                    <select value={fxFrom} onChange={(e) => setFxFrom(e.target.value)} className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs">
                      {Object.keys(FX_RATES).map((k) => <option key={k} value={k}>{k}</option>)}
                    </select>
                    <span className="text-xs text-slate-400">→</span>
                    <select value={fxTo} onChange={(e) => setFxTo(e.target.value)} className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs">
                      {Object.keys(FX_RATES).map((k) => <option key={k} value={k}>{k}</option>)}
                    </select>
                  </div>
                  <div className="px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-sm font-extrabold text-right">
                    {fxConverted.toLocaleString('vi-VN', { maximumFractionDigits: 2 })} {fxTo}
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <select value={unitGroup} onChange={(e) => setUnitGroup(e.target.value as 'length' | 'area' | 'weight')} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold">
                    <option value="area">{isVi ? 'Diện tích (từ m²)' : 'Area (from m²)'}</option>
                    <option value="weight">{isVi ? 'Khối lượng (từ kg)' : 'Weight (from kg)'}</option>
                    <option value="length">{isVi ? 'Chiều dài (từ cm)' : 'Length (from cm)'}</option>
                  </select>
                  <input type="number" value={unitVal} onChange={(e) => setUnitVal(Number(e.target.value) || 0)} className="w-36 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {unitConversions.map((u) => (
                    <div key={u.label} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                      <span className="text-slate-500">{u.label}</span>
                      <strong className="text-slate-900 dark:text-white">{u.val}</strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex flex-wrap items-center justify-end gap-2">
          {onCreateExcelDoc && tab === 'fct' && (
            <button
              type="button"
              onClick={() => {
                onCreateExcelDoc(
                  'Bảng tính Thuế Nhà thầu FCT',
                  buildExcelPayload('ThueNhaThauFCT', [
                    ['Chỉ tiêu', 'Giá trị (VNĐ)'],
                    ['Ngành nghề', fct.sec.label],
                    ['Giá trị hợp đồng (' + contractMode.toUpperCase() + ')', String(contractAmount)],
                    ['Thuế TNDN (' + fct.sec.cit + '%)', String(Math.round(fct.citTax))],
                    ['Thuế GTGT (' + fct.sec.vat + '%)', String(Math.round(fct.vatTax))],
                    ['Tổng Thuế FCT phải nộp', String(Math.round(fct.totalFct))],
                    ['Thực trả nhà thầu (Net)', String(Math.round(fct.netVendor))],
                    ['Tổng chi phí (Gross)', String(Math.round(fct.totalCost))],
                  ]),
                  'Kế toán Thuế'
                );
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{isVi ? 'Xuất VinaSheet' : 'Export VinaSheet'}</span>
            </button>
          )}
          {onInsertHtml && (
            <button
              type="button"
              onClick={() => {
                onInsertHtml(buildSummaryHtml());
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isVi ? 'Chèn bảng giải trình vào VinaDoc' : 'Insert into VinaDoc'}</span>
            </button>
          )}
          {onCreateWordDoc && (
            <button
              type="button"
              onClick={() => {
                onCreateWordDoc(
                  tab === 'fct' ? 'Bảng tính Thuế Nhà thầu FCT' : tab === 'discount' ? 'Bảng Chiết khấu Thương mại' : 'Bảng Quy đổi Đơn vị & Tỷ giá',
                  {
                    html: buildSummaryHtml(),
                    fontFamily: 'Times New Roman',
                    pageSize: 'A4',
                    orientation: 'portrait',
                    margins: 'normal',
                    lineSpacing: 1.4,
                    headerText: '',
                    footerText: '',
                    zoom: 100,
                  },
                  'Tính toán Văn phòng'
                );
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isVi ? 'Tạo VinaDoc giải trình' : 'Create VinaDoc'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
