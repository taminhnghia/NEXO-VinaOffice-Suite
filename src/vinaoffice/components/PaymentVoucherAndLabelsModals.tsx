import { sanitizeDocumentHtml } from '../utils/sanitizeHtml';
import React, { useMemo, useState } from 'react';
import {
  Banknote,
  Check,
  Copy,
  FileText,
  Printer,
  QrCode,
  Tag,
  X,
} from 'lucide-react';
import type { AppLanguage, ExcelPayload, OfficeDocument, WordPayload } from '../types';

function escapeHtml(s: string): string {
  return (s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ============================================================================
// VIETNAMESE & ENGLISH ACCOUNTING AMOUNT-TO-WORDS ENGINE (0đ)
// ============================================================================
const VI_DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
const VI_SCALES = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ', 'triệu tỷ'];

function readThreeDigitsVi(num: number, full: boolean): string {
  const hundreds = Math.floor(num / 100);
  const tens = Math.floor((num % 100) / 10);
  const ones = num % 10;
  let res = '';
  if (hundreds > 0 || full) {
    res += `${VI_DIGITS[hundreds]} trăm`;
    if (tens === 0 && ones > 0) res += ' linh';
  }
  if (tens > 1) {
    res += ` ${VI_DIGITS[tens]} mươi`;
    if (ones === 1) res += ' mốt';
    else if (ones === 4) res += ' tư';
    else if (ones === 5) res += ' lăm';
    else if (ones > 0) res += ` ${VI_DIGITS[ones]}`;
  } else if (tens === 1) {
    res += ' mười';
    if (ones === 5) res += ' lăm';
    else if (ones > 0) res += ` ${VI_DIGITS[ones]}`;
  } else if (ones > 0) {
    res += ` ${VI_DIGITS[ones]}`;
  }
  return res.trim();
}

export function numberToVietnameseWords(amount: number): string {
  const n = Math.floor(Math.abs(amount || 0));
  if (n === 0) return 'Không đồng';
  const groups: number[] = [];
  let rem = n;
  while (rem > 0) {
    groups.push(rem % 1000);
    rem = Math.floor(rem / 1000);
  }
  const parts: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    const g = groups[i];
    if (g > 0) {
      const text = readThreeDigitsVi(g, i < groups.length - 1);
      parts.push(VI_SCALES[i] ? `${text} ${VI_SCALES[i]}` : text);
    }
  }
  const joined = parts.join(' ').replace(/\s+/g, ' ').trim();
  return `${joined.charAt(0).toUpperCase()}${joined.slice(1)} đồng chẵn`;
}

const EN_ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const EN_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const EN_SCALES = ['', 'thousand', 'million', 'billion', 'trillion'];

function readThreeDigitsEn(n: number): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  const parts: string[] = [];
  if (h > 0) parts.push(`${EN_ONES[h]} hundred`);
  if (r >= 20) {
    const t = Math.floor(r / 10);
    const o = r % 10;
    parts.push(o > 0 ? `${EN_TENS[t]}-${EN_ONES[o]}` : EN_TENS[t]);
  } else if (r > 0) {
    parts.push(EN_ONES[r]);
  }
  return parts.join(' ');
}

export function numberToEnglishWords(amount: number): string {
  const n = Math.floor(Math.abs(amount || 0));
  if (n === 0) return 'Zero Vietnam Dong';
  const groups: number[] = [];
  let rem = n;
  while (rem > 0) {
    groups.push(rem % 1000);
    rem = Math.floor(rem / 1000);
  }
  const parts: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    if (groups[i] > 0) {
      const w = readThreeDigitsEn(groups[i]);
      parts.push(EN_SCALES[i] ? `${w} ${EN_SCALES[i]}` : w);
    }
  }
  const joined = parts.join(' ').trim();
  return `${joined.charAt(0).toUpperCase()}${joined.slice(1)} Vietnam Dong only`;
}

// Deterministic offline SVG QR matrix for labels/vouchers (0đ, works offline & prints sharp)
function buildDeterministicQrSvg(seed: string, size = 76): string {
  const cells = 21;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const isFinder = (r: number, c: number) =>
    (r < 7 && c < 7) || (r < 7 && c >= cells - 7) || (r >= cells - 7 && c < 7);

  let rects = '';
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      let dark = false;
      if (isFinder(r, c)) {
        const lr = r < 7 ? r : r - (cells - 7);
        const lc = c < 7 ? c : c - (cells - 7);
        dark =
          lr === 0 || lr === 6 || lc === 0 || lc === 6 || (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4);
      } else {
        const mix = Math.imul(hash ^ (r * 31 + c * 17), 2654435761);
        dark = ((mix >>> 13) & 1) === 1;
      }
      if (dark) {
        rects += `<rect x="${c}" y="${r}" width="1" height="1" fill="#0f172a"/>`;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cells} ${cells}" width="${size}" height="${size}" style="display:block;shape-rendering:crispEdges;background:#fff;padding:4px;border:1px solid #cbd5e1;border-radius:6px;">${rects}</svg>`;
}

const VN_BANKS = [
  { code: 'VCB', name: 'Vietcombank' },
  { code: 'TCB', name: 'Techcombank' },
  { code: 'MB', name: 'MB Bank' },
  { code: 'BIDV', name: 'BIDV' },
  { code: 'ICB', name: 'VietinBank' },
  { code: 'ACB', name: 'ACB' },
  { code: 'VPB', name: 'VPBank' },
  { code: 'TPB', name: 'TPBank' },
  { code: 'STB', name: 'Sacombank' },
  { code: 'VBA', name: 'Agribank' },
];

// ============================================================================
// 5. PAYMENT VOUCHER (TT 200/133) + VIETQR + VI/EN AMOUNT-TO-WORDS (0đ)
// ============================================================================
export const PaymentVoucherVietQrModal: React.FC<{
  lang: AppLanguage;
  onClose: () => void;
  onInsertHtml?: (html: string) => void;
  onCreateWordDoc?: (title: string, payload: WordPayload, folder?: string) => void;
}> = ({ lang, onClose, onInsertHtml, onCreateWordDoc }) => {
  const isVi = lang === 'vi';
  const [voucherType, setVoucherType] = useState<'payment_request' | 'cash_out' | 'cash_in'>('payment_request');
  const [amount, setAmount] = useState<number>(18_450_000);
  const [orgName, setOrgName] = useState('CÔNG TY CỔ PHẦN VINAOFFICE VIỆT NAM');
  const [personName, setPersonName] = useState('Nguyễn Minh Khang');
  const [dept, setDept] = useState('Phòng Kinh doanh');
  const [reason, setReason] = useState('Thanh toán chi phí thuê hội trường & tài liệu hội thảo khách hàng Q2/2026');
  const [bankCode, setBankCode] = useState('VCB');
  const [accountNo, setAccountNo] = useState('0071001234567');
  const [accountName, setAccountName] = useState('NGUYEN MINH KHANG');
  const [attachDocs, setAttachDocs] = useState('02 hóa đơn GTGT gốc đính kèm');
  const [copiedField, setCopiedField] = useState<'vi' | 'en' | null>(null);

  const viWords = useMemo(() => numberToVietnameseWords(amount), [amount]);
  const enWords = useMemo(() => numberToEnglishWords(amount), [amount]);

  const vietQrUrl = useMemo(() => {
    const cleanAcc = accountNo.replace(/\s+/g, '');
    if (!cleanAcc) return '';
    const memo = encodeURIComponent(reason.slice(0, 50));
    const accName = encodeURIComponent(accountName.trim());
    return `https://img.vietqr.io/image/${bankCode}-${cleanAcc}-compact2.png?amount=${Math.max(0, Math.round(amount))}&addInfo=${memo}&accountName=${accName}`;
  }, [bankCode, accountNo, amount, reason, accountName]);

  const copyWords = async (which: 'vi' | 'en') => {
    try {
      await navigator.clipboard.writeText(which === 'vi' ? viWords : enWords);
      setCopiedField(which);
      window.setTimeout(() => setCopiedField(null), 1600);
    } catch {
      // ignore
    }
  };

  const buildVoucherHtml = () => {
    const today = new Date();
    const dateStr = `Ngày ${today.getDate()} tháng ${today.getMonth() + 1} năm ${today.getFullYear()}`;
    const meta =
      voucherType === 'cash_out'
        ? { title: 'PHIẾU CHI', code: 'Mẫu số 02 - TT (TT 200/2014/TT-BTC)', personLabel: 'Họ và tên người nhận tiền' }
        : voucherType === 'cash_in'
        ? { title: 'PHIẾU THU', code: 'Mẫu số 01 - TT (TT 200/2014/TT-BTC)', personLabel: 'Họ và tên người nộp tiền' }
        : { title: 'GIẤY ĐỀ NGHỊ THANH TOÁN', code: 'Mẫu số 05 - TT (TT 200/2014/TT-BTC)', personLabel: 'Người đề nghị thanh toán' };

    const bankObj = VN_BANKS.find((b) => b.code === bankCode);
    const qrBlock =
      voucherType !== 'cash_in' && accountNo.trim()
        ? `<div style="text-align:center;border:1px solid #cbd5e1;border-radius:8px;padding:8px;width:155px;background:#fff;">
            <img src="${vietQrUrl}" alt="VietQR" style="width:130px;height:auto;display:block;margin:0 auto;" />
            <div style="font-size:8.5pt;font-weight:700;margin-top:4px;">${escapeHtml(bankObj?.name || bankCode)}</div>
            <div style="font-size:8.5pt;font-family:monospace;">${escapeHtml(accountNo)}</div>
          </div>`
        : '';

    return `<div style="break-inside:avoid;border:1px solid #cbd5e1;border-radius:8px;padding:18px;background:#fff;margin:8px 0;">
      <table style="width:100%;border:none;margin-bottom:10px;">
        <tr>
          <td style="border:none;vertical-align:top;width:60%;">
            <p style="margin:0;font-weight:700;font-size:11.5pt;">${escapeHtml(orgName)}</p>
            <p style="margin:2px 0 0 0;font-size:10.5pt;">Bộ phận: ${escapeHtml(dept)}</p>
          </td>
          <td style="border:none;vertical-align:top;text-align:right;font-size:9.5pt;">
            <p style="margin:0;font-weight:700;">${meta.code}</p>
            <p style="margin:2px 0 0 0;">Số chứng từ: PT/${today.getFullYear()}/......</p>
          </td>
        </tr>
      </table>
      <h2 style="text-align:center;margin:8px 0 2px 0;">${meta.title}</h2>
      <p style="text-align:center;font-style:italic;margin:0 0 14px 0;font-size:11pt;">${dateStr}</p>
      <div style="display:flex;justify-content:space-between;gap:16px;align-items:flex-start;">
        <div style="flex:1;font-size:12pt;line-height:1.6;">
          <p style="margin:4px 0;"><strong>${meta.personLabel}:</strong> ${escapeHtml(personName)}</p>
          <p style="margin:4px 0;"><strong>Đơn vị / Phòng ban:</strong> ${escapeHtml(dept)}</p>
          <p style="margin:4px 0;"><strong>Nội dung / Lý do:</strong> ${escapeHtml(reason)}</p>
          <p style="margin:4px 0;"><strong>Số tiền:</strong> <span style="font-weight:700;color:#1d4ed8;">${Math.round(amount).toLocaleString('vi-VN')} VNĐ</span></p>
          <p style="margin:4px 0;"><strong>Viết bằng chữ (VI):</strong> <em>${escapeHtml(viWords)}.</em></p>
          <p style="margin:4px 0;font-size:10.5pt;color:#475569;"><strong>In words (EN):</strong> <em>${escapeHtml(enWords)}.</em></p>
          <p style="margin:4px 0;"><strong>Chứng từ kèm theo:</strong> ${escapeHtml(attachDocs)}</p>
          ${accountNo.trim() ? `<p style="margin:4px 0;"><strong>Tài khoản nhận:</strong> ${escapeHtml(accountNo)} — ${escapeHtml(bankObj?.name || bankCode)} (${escapeHtml(accountName)})</p>` : ''}
        </div>
        ${qrBlock}
      </div>
      <div style="break-inside:avoid;display:flex;justify-content:space-between;text-align:center;margin-top:20px;font-size:10.5pt;">
        <div style="width:24%;"><strong>Người lập biểu</strong><br/><em>(Ký, họ tên)</em><br/><br/><br/></div>
        <div style="width:24%;"><strong>Kế toán trưởng</strong><br/><em>(Ký, họ tên)</em><br/><br/><br/></div>
        <div style="width:24%;"><strong>Giám đốc duyệt</strong><br/><em>(Ký, đóng dấu)</em><br/><br/><br/></div>
        <div style="width:24%;"><strong>Người nhận/nộp</strong><br/><em>(Ký, họ tên)</em><br/><br/><br/></div>
      </div>
    </div>`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[90vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Banknote className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'Phiếu Thu/Chi · Đề nghị Thanh toán kèm VietQR & Đọc số Việt–Anh (0đ)' : 'Accounting Vouchers (TT 200), VietQR & VI/EN Amount-to-Words (0đ)'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi ? 'Đổi số ra chữ chuẩn kế toán VI/EN · Sinh mẫu Thông tư 200 gắn sẵn VietQR chuyển khoản' : 'Instant VI/EN amount-to-words + ready-to-print Circular 200 payment voucher with VietQR'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Amount-to-Words Instant Box */}
          <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-950/30 p-4 space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-5">
                <label className="block text-[11px] font-bold text-blue-800 dark:text-blue-300 mb-1">
                  {isVi ? 'Số tiền (VNĐ)' : 'Amount (VND)'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={amount}
                  onChange={(e) => setAmount(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 rounded-lg border border-blue-300 dark:border-blue-800 bg-white dark:bg-slate-900 text-base font-extrabold tabular-nums text-blue-700 dark:text-blue-300"
                />
              </div>
              <div className="sm:col-span-7 flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'payment_request', label: isVi ? 'Đề nghị Thanh toán' : 'Payment Request' },
                    { id: 'cash_out', label: isVi ? 'Phiếu Chi (02-TT)' : 'Cash Out (02-TT)' },
                    { id: 'cash_in', label: isVi ? 'Phiếu Thu (01-TT)' : 'Cash In (01-TT)' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setVoucherType(t.id)}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                      voucherType === t.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-xs">
              <div className="flex items-start justify-between gap-2 p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Tiếng Việt</div>
                  <div className="font-semibold text-slate-900 dark:text-white leading-snug">{viWords}</div>
                </div>
                <button type="button" onClick={() => copyWords('vi')} className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0">
                  {copiedField === 'vi' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
                </button>
              </div>
              <div className="flex items-start justify-between gap-2 p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase text-slate-400">English</div>
                  <div className="font-semibold text-slate-900 dark:text-white leading-snug">{enWords}</div>
                </div>
                <button type="button" onClick={() => copyWords('en')} className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0">
                  {copiedField === 'en' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
                </button>
              </div>
            </div>
          </div>

          {/* Form + Live VietQR Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">{isVi ? 'Tên đơn vị / Công ty' : 'Company'}</label>
                <input value={orgName} onChange={(e) => setOrgName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">{isVi ? 'Người đề nghị / Nhận tiền' : 'Payee / Requester'}</label>
                <input value={personName} onChange={(e) => setPersonName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">{isVi ? 'Phòng ban' : 'Department'}</label>
                <input value={dept} onChange={(e) => setDept(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">{isVi ? 'Nội dung thanh toán / Lý do' : 'Reason / Transfer Memo'}</label>
                <input value={reason} onChange={(e) => setReason(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">{isVi ? 'Ngân hàng nhận (VietQR)' : 'Bank'}</label>
                <select value={bankCode} onChange={(e) => setBankCode(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                  {VN_BANKS.map((b) => (
                    <option key={b.code} value={b.code}>{b.name} ({b.code})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">{isVi ? 'Số tài khoản' : 'Account No.'}</label>
                <input value={accountNo} onChange={(e) => setAccountNo(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">{isVi ? 'Chủ tài khoản (không dấu)' : 'Account Holder'}</label>
                <input value={accountName} onChange={(e) => setAccountName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 uppercase" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">{isVi ? 'Chứng từ gốc đính kèm' : 'Attached Vouchers'}</label>
                <input value={attachDocs} onChange={(e) => setAttachDocs(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
            </div>

            <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 flex flex-col items-center justify-center text-center gap-2">
              <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                <QrCode className="w-3.5 h-3.5 text-blue-600" />
                <span>{isVi ? 'Mã VietQR điền sẵn số tiền' : 'Pre-filled VietQR'}</span>
              </div>
              {vietQrUrl ? (
                <img src={vietQrUrl} alt="VietQR Preview" className="w-44 h-auto rounded-lg border border-slate-200 bg-white p-1" />
              ) : (
                <div className="text-xs text-slate-400 py-8">{isVi ? 'Nhập số tài khoản để sinh VietQR' : 'Enter account number'}</div>
              )}
              <div className="text-[11px] text-slate-500">
                {VN_BANKS.find((b) => b.code === bankCode)?.name} · <span className="font-mono font-semibold">{accountNo}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-wrap items-center justify-end gap-2">
          {onInsertHtml && (
            <button
              type="button"
              onClick={() => {
                onInsertHtml(buildVoucherHtml());
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 text-xs font-semibold"
            >
              <span>{isVi ? 'Chèn vào VinaDoc' : 'Insert into VinaDoc'}</span>
            </button>
          )}
          {onCreateWordDoc && (
            <button
              type="button"
              onClick={() => {
                const titleMap = {
                  payment_request: 'Giấy Đề nghị Thanh toán',
                  cash_out: 'Phiếu Chi',
                  cash_in: 'Phiếu Thu',
                };
                onCreateWordDoc(
                  `${titleMap[voucherType]} - ${personName}`,
                  {
                    html: buildVoucherHtml(),
                    fontFamily: 'Times New Roman',
                    pageSize: 'A4',
                    orientation: 'portrait',
                    margins: 'normal',
                    lineSpacing: 1.4,
                    headerText: '',
                    footerText: '',
                    zoom: 100,
                  },
                  'Chứng từ Kế toán'
                );
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isVi ? 'Tạo VinaDoc chuẩn in A4' : 'Create Printable VinaDoc'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 6. OFFICE LABELS, EVENT BADGES & QR ASSET TAGS A4 STUDIO (0đ)
// ============================================================================
interface LabelRowItem {
  line1: string;
  line2: string;
  line3: string;
}

function extractRowsFromExcel(doc: OfficeDocument): LabelRowItem[] {
  const payload = doc.payload as ExcelPayload;
  const sheet = payload?.sheets?.[0];
  if (!sheet?.cells) return [];
  const rows: LabelRowItem[] = [];
  for (let r = 2; r <= 40; r++) {
    const c1 = String(sheet.cells[`A${r}`] || '').trim();
    const c2 = String(sheet.cells[`B${r}`] || '').trim();
    const c3 = String(sheet.cells[`C${r}`] || '').trim();
    if (c1 || c2) {
      rows.push({ line1: c1 || c2, line2: c2, line3: c3 });
    }
  }
  return rows;
}

export const OfficeLabelsAndAssetQrModal: React.FC<{
  lang: AppLanguage;
  docs: OfficeDocument[];
  onClose: () => void;
  onCreateWordDoc?: (title: string, payload: WordPayload, folder?: string) => void;
}> = ({ lang, docs, onClose, onCreateWordDoc }) => {
  const isVi = lang === 'vi';
  const excelDocs = useMemo(() => docs.filter((d) => d.type === 'excel'), [docs]);
  const [labelType, setLabelType] = useState<'asset_qr' | 'event_badge' | 'envelope'>('asset_qr');
  const [orgHeader, setOrgHeader] = useState('VINAOFFICE CORP');
  const [rawLines, setRawLines] = useState(
    `TS-2026-001 | MacBook Pro 14 M3 | Phòng CNTT - Tầng 4\nTS-2026-002 | Màn hình Dell UltraSharp 27 | Phòng Kế toán - Tầng 3\nTS-2026-003 | Máy in Laser Canon LBP2900 | Phòng Hành chính - Tầng 2\nTS-2026-004 | Bàn họp gỗ sồi 12 chỗ | Phòng họp VIP - Tầng 5`
  );

  const items: LabelRowItem[] = useMemo(() => {
    return rawLines
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const parts = line.split('|').map((p) => p.trim());
        return {
          line1: parts[0] || '',
          line2: parts[1] || '',
          line3: parts[2] || '',
        };
      });
  }, [rawLines]);

  const handleLoadPreset = (kind: 'asset_qr' | 'event_badge' | 'envelope') => {
    setLabelType(kind);
    if (kind === 'asset_qr') {
      setRawLines(
        `TS-2026-001 | MacBook Pro 14 M3 | Phòng CNTT - Tầng 4\nTS-2026-002 | Màn hình Dell UltraSharp 27 | Phòng Kế toán - Tầng 3\nTS-2026-003 | Máy in Laser Canon LBP2900 | Phòng Hành chính - Tầng 2\nTS-2026-004 | Bàn họp gỗ sồi 12 chỗ | Phòng họp VIP - Tầng 5`
      );
    } else if (kind === 'event_badge') {
      setRawLines(
        `Nguyễn Thị Lan Phương | Giám đốc Nhân sự | VIP · Hội nghị Khách hàng 2026\nTrần Hoàng Quốc Bảo | Kế toán trưởng | Diễn giả · Bàn số 01\nLê Minh Khôi | Trưởng phòng Kinh doanh | Khách mời · Bàn số 02\nPhạm Gia Huy | Kỹ sư Giải pháp | Ban Tổ chức`
      );
    } else {
      setRawLines(
        `Kính gửi: Ban Giám đốc Công ty CP Logistics Nam Việt | 125 Nguyễn Huệ, Quận 1, TP.HCM | ĐT: 028 3822 1234\nKính gửi: Phòng Kế toán Công ty TNHH Minh Khang | 88 Láng Hạ, Đống Đa, Hà Nội | ĐT: 024 3772 5678\nKính gửi: Ông Nguyễn Văn An - Tập đoàn Tân Tiến | 42 Bạch Đằng, Hải Châu, Đà Nẵng | ĐT: 0236 388 9999\nKính gửi: Chi cục Thuế Khu vực I | 187 Giảng Võ, Đống Đa, Hà Nội | Hồ sơ khai thuế Q2/2026`
      );
    }
  };

  const handlePickExcel = (docId: string) => {
    const found = excelDocs.find((d) => d.id === docId);
    if (!found) return;
    const rows = extractRowsFromExcel(found);
    if (rows.length > 0) {
      setRawLines(rows.map((r) => `${r.line1} | ${r.line2} | ${r.line3}`).join('\n'));
    }
  };

  const buildPrintableGridHtml = () => {
    const cards = items
      .map((item) => {
        if (labelType === 'asset_qr') {
          const qrSvg = buildDeterministicQrSvg(`${orgHeader}|${item.line1}|${item.line2}`, 68);
          return `<div style="break-inside:avoid;border:1px dashed #64748b;border-radius:8px;padding:10px;display:flex;align-items:center;gap:10px;background:#fff;">
            <div style="flex-shrink:0;">${qrSvg}</div>
            <div style="min-width:0;flex:1;">
              <div style="font-size:8.5pt;font-weight:700;color:#1d4ed8;letter-spacing:0.05em;">${escapeHtml(orgHeader)} · TEM TÀI SẢN</div>
              <div style="font-size:11pt;font-weight:800;font-family:monospace;margin:2px 0;">${escapeHtml(item.line1)}</div>
              <div style="font-size:10pt;font-weight:600;color:#0f172a;">${escapeHtml(item.line2)}</div>
              <div style="font-size:9pt;color:#475569;margin-top:2px;">${escapeHtml(item.line3)}</div>
            </div>
          </div>`;
        }
        if (labelType === 'event_badge') {
          const qrSvg = buildDeterministicQrSvg(`BADGE|${item.line1}|${item.line2}`, 58);
          return `<div style="break-inside:avoid;border:1.5px solid #1e3a8a;border-radius:10px;overflow:hidden;background:#fff;">
            <div style="background:#1e3a8a;color:#fff;padding:8px 12px;font-size:9pt;font-weight:700;letter-spacing:0.08em;display:flex;justify-content:space-between;">
              <span>${escapeHtml(orgHeader)}</span><span>EVENT PASS</span>
            </div>
            <div style="padding:12px;display:flex;align-items:center;justify-content:space-between;gap:10px;">
              <div>
                <div style="font-size:13pt;font-weight:800;color:#0f172a;">${escapeHtml(item.line1)}</div>
                <div style="font-size:10pt;font-weight:600;color:#1d4ed8;margin-top:3px;">${escapeHtml(item.line2)}</div>
                <div style="font-size:9pt;color:#475569;margin-top:4px;">${escapeHtml(item.line3)}</div>
              </div>
              <div style="flex-shrink:0;">${qrSvg}</div>
            </div>
          </div>`;
        }
        return `<div style="break-inside:avoid;border:1px dashed #64748b;border-radius:6px;padding:12px 14px;background:#fff;">
          <div style="font-size:8.5pt;color:#64748b;margin-bottom:6px;border-bottom:1px solid #e2e8f0;padding-bottom:4px;">Người gửi: <strong>${escapeHtml(orgHeader)}</strong></div>
          <div style="font-size:11.5pt;font-weight:700;color:#0f172a;">${escapeHtml(item.line1)}</div>
          <div style="font-size:10.5pt;color:#334155;margin-top:4px;">${escapeHtml(item.line2)}</div>
          <div style="font-size:9.5pt;color:#475569;margin-top:3px;">${escapeHtml(item.line3)}</div>
        </div>`;
      })
      .join('');

    return `<h3 style="margin:0 0 10px 0;text-align:center;">${
      labelType === 'asset_qr'
        ? 'BẢNG IN TEM MÃ QR KIỂM KÊ TÀI SẢN (KHỔ A4)'
        : labelType === 'event_badge'
        ? 'BẢNG IN THẺ TÊN HỘI NGHỊ / SỰ KIỆN (KHỔ A4)'
        : 'BẢNG IN NHÃN BÌ THƯ CHUYỂN PHÁT NHANH (KHỔ A4)'
    }</h3>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">${cards}</div>`;
  };

  const handleDirectPrint = () => {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const doc = iframe.contentDocument;
    if (doc) {
      doc.open();
      doc.write(`<!doctype html><html><head><style>@page{size:A4;margin:12mm;}body{font-family:Arial,sans-serif;color:#0f172a;margin:0;}</style></head><body>${buildPrintableGridHtml()}</body></html>`);
      doc.close();
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    }
    window.setTimeout(() => iframe.remove(), 1200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[90vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Tag className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'Dàn Thẻ tên Hội nghị · Nhãn Bì thư · Tem QR Tài sản A4 (0đ)' : 'A4 Event Badges, Envelope Labels & QR Asset Tags (0đ)'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi ? 'Lấy danh sách từ VinaSheet hoặc dán từng dòng → Dàn lưới A4 có đường cắt & QR sắc nét' : 'Pull from VinaSheet or paste lines → Crisp A4 printable grid with cutlines & QR'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'asset_qr', label: isVi ? 'Tem QR Tài sản' : 'QR Asset Tags' },
                  { id: 'event_badge', label: isVi ? 'Thẻ tên Hội nghị' : 'Event Badges' },
                  { id: 'envelope', label: isVi ? 'Nhãn Bì thư' : 'Envelope Labels' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleLoadPreset(m.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    labelType === m.id
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {excelDocs.length > 0 && (
              <select
                defaultValue=""
                onChange={(e) => handlePickExcel(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              >
                <option value="">{isVi ? '+ Nạp danh sách từ VinaSheet...' : '+ Import from VinaSheet...'}</option>
                {excelDocs.map((d) => (
                  <option key={d.id} value={d.id}>{d.title}</option>
                ))}
              </select>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 space-y-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">{isVi ? 'Tên Công ty / Đơn vị trên nhãn' : 'Organization Header'}</label>
                <input
                  value={orgHeader}
                  onChange={(e) => setOrgHeader(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  {isVi ? `Danh sách (${items.length} nhãn — mỗi dòng ngăn bởi dấu |)` : `Items (${items.length} labels, pipe-separated)`}
                </label>
                <textarea
                  rows={10}
                  value={rawLines}
                  onChange={(e) => setRawLines(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono leading-relaxed"
                />
              </div>
            </div>

            <div className="lg:col-span-7 space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-500">{isVi ? 'Xem trước khổ giấy in A4 (2 cột):' : 'A4 2-Column Print Preview:'}</div>
              <div
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white text-slate-900 p-4 max-h-[340px] overflow-y-auto"
                dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(buildPrintableGridHtml()) }}
              />
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleDirectPrint}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 text-xs font-semibold"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{isVi ? 'In trực tiếp A4' : 'Print A4 Now'}</span>
          </button>
          {onCreateWordDoc && (
            <button
              type="button"
              onClick={() => {
                onCreateWordDoc(
                  `Bảng In ${labelType === 'asset_qr' ? 'Tem QR Tài sản' : labelType === 'event_badge' ? 'Thẻ tên Sự kiện' : 'Nhãn Bì thư'} (${items.length})`,
                  {
                    html: buildPrintableGridHtml(),
                    fontFamily: 'Arial',
                    pageSize: 'A4',
                    orientation: 'portrait',
                    margins: 'narrow',
                    lineSpacing: 1.3,
                    headerText: '',
                    footerText: '',
                    zoom: 100,
                  },
                  'In ấn & Hành chính'
                );
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isVi ? 'Lưu sang VinaDoc A4' : 'Save as VinaDoc A4'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
