import { sanitizeDocumentHtml } from '../utils/sanitizeHtml';
import React, { useMemo, useState } from 'react';
import {
  BarChart2,
  Calculator,
  Check,
  Copy,
  FileSearch,
  FileText,
  FolderOpen,
  Languages,
  Loader2,
  Plus,
  ScanText,
  Search,
  Sparkles,
  Trash2,
  Type,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import type { AppLanguage } from '../types';
import { colIndexToLetter, evaluateCell } from '../utils/formulaEngine';
import { runLocalOcrExtract, type LocalOcrProgress } from '../utils/localOcrEngine';
import {
  computeWordFrequency,
  extractDocumentEntities,
  normalizeVietnameseTypography,
  numberToVietnameseWords,
  removeVietnameseDiacritics,
  tcvn3ToUnicode,
  toSentenceCaseVi,
  toTitleCaseVi,
  toggleCaseVi,
  unicodeToTcvn3,
  vniToUnicode,
} from '../utils/vietnameseTextUtils';
import {
  VN_OFFICE_TEMPLATES_52,
  VN_TEMPLATE_CATEGORIES,
  type VnTemplateCategory,
  type VnTemplateFillFields,
} from '../data/vnOfficeTemplates50';

// ---------------------------------------------------------------------------
// 1. Vietnamese Office & Everyday Text Utilities Modal (6 Tabs)
// ---------------------------------------------------------------------------
export type VnUtilityTab = 'number_words' | 'font_convert' | 'text_tools' | 'extract' | 'analytics' | 'quick_snippets';

interface VnTextUtilitiesModalProps {
  lang: AppLanguage;
  initialTab?: VnUtilityTab;
  selectedText: string;
  docHtml: string;
  onInsertHtml: (html: string) => void;
  onReplaceDocTextTransform: (transformFn: (text: string) => string, label: string) => void;
  onClose: () => void;
}

export const VnTextUtilitiesModal: React.FC<VnTextUtilitiesModalProps> = ({
  lang,
  initialTab = 'number_words',
  selectedText,
  docHtml,
  onInsertHtml,
  onReplaceDocTextTransform,
  onClose,
}) => {
  const [tab, setTab] = useState<VnUtilityTab>(initialTab);
  const [amountInput, setAmountInput] = useState(() => {
    const numMatch = selectedText.match(/\d[\d.,\s]*/);
    return numMatch ? numMatch[0].trim() : '125.000.000';
  });
  const [unit, setUnit] = useState<'vnd' | 'usd' | 'none'>('vnd');
  const [fontSource, setFontSource] = useState<'tcvn3' | 'vni' | 'unicode_to_tcvn3'>('tcvn3');
  const [fontInput, setFontInput] = useState('');
  const [scratchText, setScratchText] = useState(
    selectedText ||
      'cộng hòa xã hội chủ nghĩa việt nam   .\nđộc lập - tự do - hạnh phúc  !\n  báo cáo kế hoạch công tác năm 2026  '
  );
  const [copiedKey, setCopiedKey] = useState('');

  const plainDocText = useMemo(() => {
    const tmp = document.createElement('div');
    tmp.innerHTML = docHtml || '';
    return (tmp.textContent || '').replace(/\u00A0/g, ' ').trim();
  }, [docHtml]);

  const wordsResult = useMemo(() => numberToVietnameseWords(amountInput, unit), [amountInput, unit]);

  const fontOutput = useMemo(() => {
    if (!fontInput) return '';
    if (fontSource === 'tcvn3') return tcvn3ToUnicode(fontInput);
    if (fontSource === 'vni') return vniToUnicode(fontInput);
    return unicodeToTcvn3(fontInput);
  }, [fontInput, fontSource]);

  const entities = useMemo(() => extractDocumentEntities(plainDocText), [plainDocText]);
  const analytics = useMemo(() => computeWordFrequency(plainDocText), [plainDocText]);

  const copyText = (txt: string, key: string) => {
    navigator.clipboard?.writeText(txt).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1500);
  };

  const applyScratchTransform = (fn: (s: string) => string) => {
    setScratchText((prev) => fn(prev));
  };

  const todayFormatted = () => {
    const d = new Date();
    return `ngày ${String(d.getDate()).padStart(2, '0')} tháng ${String(d.getMonth() + 1).padStart(2, '0')} năm ${d.getFullYear()}`;
  };

  const tabs: { id: VnUtilityTab; label: string; icon: React.ReactNode }[] = [
    { id: 'number_words', label: 'Đọc số → Chữ', icon: <Calculator className="w-3.5 h-3.5" /> },
    { id: 'font_convert', label: 'Đổi mã Font', icon: <Languages className="w-3.5 h-3.5" /> },
    { id: 'text_tools', label: 'Tiện ích Văn bản', icon: <Wand2 className="w-3.5 h-3.5" /> },
    { id: 'extract', label: 'Trích Email/SĐT', icon: <FileSearch className="w-3.5 h-3.5" /> },
    { id: 'analytics', label: 'Phân tích Từ', icon: <BarChart2 className="w-3.5 h-3.5" /> },
    { id: 'quick_snippets', label: 'Chèn nhanh VP', icon: <Sparkles className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
            <Wand2 className="w-4 h-4 text-blue-600" />
            <span>{lang === 'vi' ? 'Bộ Tiện ích Văn phòng & Xử lý Văn bản Thông minh' : 'Smart Text & Vietnamese Office Utilities'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="px-4 py-2 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex flex-wrap gap-1.5">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                tab === item.id
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4 text-xs">
          {/* TAB 1: Number to Vietnamese Words */}
          {tab === 'number_words' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Nhập số tiền / con số (hỗ trợ đến hàng tỷ tỷ)
                  </label>
                  <input
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    placeholder="Ví dụ: 125.000.000 hoặc 1850500"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">Đơn vị đọc</label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as 'vnd' | 'usd' | 'none')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="vnd">VNĐ (đồng chẵn)</option>
                    <option value="usd">USD (đô la Mỹ)</option>
                    <option value="none">Chỉ đọc số thuần</option>
                  </select>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-300">
                  Kết quả bằng chữ Tiếng Việt chuẩn kế toán:
                </div>
                <div className="text-base font-bold text-slate-900 dark:text-white leading-relaxed">
                  {wordsResult || 'Nhập một số để xem kết quả...'}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!wordsResult}
                  onClick={() => {
                    onInsertHtml(`<em>${wordsResult}</em>`);
                    onClose();
                  }}
                  className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50"
                >
                  Chèn chữ vào con trỏ
                </button>
                <button
                  type="button"
                  disabled={!wordsResult}
                  onClick={() => {
                    const unitSymbol = unit === 'vnd' ? ' đ' : unit === 'usd' ? ' USD' : '';
                    onInsertHtml(`<strong>${amountInput}${unitSymbol}</strong> (<em>Bằng chữ: ${wordsResult}</em>)`);
                    onClose();
                  }}
                  className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-50"
                >
                  Chèn cả Số + (Bằng chữ: ...)
                </button>
                <button
                  type="button"
                  disabled={!wordsResult}
                  onClick={() => copyText(wordsResult, 'numwords')}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {copiedKey === 'numwords' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'numwords' ? 'Đã chép!' : 'Sao chép'}</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: TCVN3 / VNI <-> Unicode Converter */}
          {tab === 'font_convert' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'tcvn3', label: 'TCVN3 (.VnTime) → Unicode' },
                    { id: 'vni', label: 'VNI-Windows → Unicode' },
                    { id: 'unicode_to_tcvn3', label: 'Unicode → TCVN3' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setFontSource(m.id as 'tcvn3' | 'vni' | 'unicode_to_tcvn3')}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium ${
                        fontSource === m.id
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const fn =
                      fontSource === 'tcvn3'
                        ? tcvn3ToUnicode
                        : fontSource === 'vni'
                        ? vniToUnicode
                        : unicodeToTcvn3;
                    onReplaceDocTextTransform(fn, `Chuyển mã ${fontSource.toUpperCase()}`);
                    onClose();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                >
                  Chuyển toàn bộ tài liệu Word ngay
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">Dán đoạn văn bản gốc bị lỗi font</label>
                  <textarea
                    rows={7}
                    value={fontInput}
                    onChange={(e) => setFontInput(e.target.value)}
                    placeholder="Dán văn bản TCVN3 (.VnTime) hoặc VNI-Windows tại đây..."
                    className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">Kết quả sau khi chuyển mã</label>
                  <textarea
                    rows={7}
                    readOnly
                    value={fontOutput}
                    placeholder="Kết quả Unicode hiển thị tự động..."
                    className="w-full p-2.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!fontOutput}
                  onClick={() => {
                    const html = fontOutput
                      .split(/\r?\n/)
                      .map((l) => `<p>${l.replace(/</g, '&lt;') || '<br/>'}</p>`)
                      .join('');
                    onInsertHtml(html);
                    onClose();
                  }}
                  className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50"
                >
                  Chèn kết quả vào Word
                </button>
                <button
                  type="button"
                  disabled={!fontOutput}
                  onClick={() => copyText(fontOutput, 'font')}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100"
                >
                  {copiedKey === 'font' ? 'Đã chép!' : 'Sao chép kết quả'}
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: Everyday Text Utilities (Both Whole-Document 1-Click & Scratchpad) */}
          {tab === 'text_tools' && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="font-semibold text-slate-800 dark:text-slate-100">
                  Áp dụng 1-bấm cho toàn bộ tài liệu Word hiện tại:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onReplaceDocTextTransform(normalizeVietnameseTypography, 'Chuẩn hóa dấu câu & khoảng trắng');
                      onClose();
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium"
                  >
                    Chuẩn hóa dấu câu &amp; xóa cách thừa
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onReplaceDocTextTransform(removeVietnameseDiacritics, 'Bỏ dấu tiếng Việt');
                      onClose();
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white font-medium"
                  >
                    Bỏ dấu tiếng Việt toàn bài
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onReplaceDocTextTransform(toSentenceCaseVi, 'Viết hoa đầu câu');
                      onClose();
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100"
                  >
                    Viết hoa đầu câu
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onReplaceDocTextTransform(toTitleCaseVi, 'Viết Hoa Từng Từ');
                      onClose();
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100"
                  >
                    Viết Hoa Từng Từ
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-700 dark:text-slate-200">
                    Hộp xử lý nhanh đoạn văn bản (bôi đen trong Word hoặc dán vào đây):
                  </label>
                  <span className="text-[11px] text-slate-400">
                    {scratchText.split(/\r?\n/).filter(Boolean).length} dòng · {scratchText.trim() ? scratchText.trim().split(/\s+/).length : 0} từ
                  </span>
                </div>
                <textarea
                  rows={6}
                  value={scratchText}
                  onChange={(e) => setScratchText(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => applyScratchTransform(normalizeVietnameseTypography)} className="px-2.5 py-1 rounded bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-100">Chuẩn hóa khoảng trắng</button>
                  <button type="button" onClick={() => applyScratchTransform(removeVietnameseDiacritics)} className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200">Bỏ dấu TV</button>
                  <button type="button" onClick={() => applyScratchTransform((s) => s.toUpperCase())} className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200">IN HOA</button>
                  <button type="button" onClick={() => applyScratchTransform((s) => s.toLowerCase())} className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200">chữ thường</button>
                  <button type="button" onClick={() => applyScratchTransform(toSentenceCaseVi)} className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200">Hoa đầu câu</button>
                  <button type="button" onClick={() => applyScratchTransform(toTitleCaseVi)} className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200">Hoa Từng Từ</button>
                  <button type="button" onClick={() => applyScratchTransform(toggleCaseVi)} className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200">Đảo Hoa/Thường</button>
                  <button type="button" onClick={() => applyScratchTransform((s) => s.split(/\r?\n/).sort((a, b) => a.localeCompare(b, 'vi')).join('\n'))} className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200">Xếp dòng A→Z</button>
                  <button type="button" onClick={() => applyScratchTransform((s) => s.split(/\r?\n/).sort((a, b) => b.localeCompare(a, 'vi')).join('\n'))} className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200">Xếp dòng Z→A</button>
                  <button type="button" onClick={() => applyScratchTransform((s) => Array.from(new Set(s.split(/\r?\n/).map((l) => l.trim()))).join('\n'))} className="px-2.5 py-1 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">Xóa dòng trùng</button>
                  <button type="button" onClick={() => applyScratchTransform((s) => s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).join('\n'))} className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200">Xóa dòng trống</button>
                  <button type="button" onClick={() => applyScratchTransform((s) => s.split(/\r?\n/).filter(Boolean).map((l, i) => `${i + 1}. ${l.replace(/^\d+\.\s*/, '')}`).join('\n'))} className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200">Đánh số 1. 2. 3.</button>
                  <button type="button" onClick={() => applyScratchTransform((s) => s.split(/\r?\n/).filter(Boolean).map((l) => `- ${l.replace(/^[-•*]\s*/, '')}`).join('\n'))} className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200">Gắn gạch đầu dòng</button>
                  <button type="button" onClick={() => applyScratchTransform((s) => s.split(/\r?\n/).map((l) => (l.trim() ? `“${l.trim().replace(/^["“]|["”]$/g, '')}”` : '')).join('\n'))} className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200">Bọc “ngoặc kép”</button>
                </div>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      const html = scratchText
                        .split(/\r?\n/)
                        .map((l) => `<p>${l.replace(/</g, '&lt;') || '<br/>'}</p>`)
                        .join('');
                      onInsertHtml(html);
                      onClose();
                    }}
                    className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                  >
                    Chèn vào văn bản Word
                  </button>
                  <button
                    type="button"
                    onClick={() => copyText(scratchText, 'scratch')}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100"
                  >
                    {copiedKey === 'scratch' ? 'Đã chép!' : 'Sao chép'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: Auto Entity Extractor (Email / Phone / URL / Money / Dates) */}
          {tab === 'extract' && (
            <div className="space-y-3">
              <div className="text-slate-600 dark:text-slate-300">
                Tự động quét toàn bộ tài liệu hiện tại để trích xuất nhanh thông tin liên hệ, số tiền và mốc ngày:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { title: `Email (${entities.emails.length})`, items: entities.emails, key: 'emails' },
                  { title: `Số điện thoại (${entities.phones.length})`, items: entities.phones, key: 'phones' },
                  { title: `Số tiền / Con số lớn (${entities.amounts.length})`, items: entities.amounts, key: 'amounts' },
                  { title: `Mốc ngày tháng (${entities.dates.length})`, items: entities.dates, key: 'dates' },
                  { title: `Đường link URL (${entities.urls.length})`, items: entities.urls, key: 'urls' },
                ].map((group) => (
                  <div key={group.key} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800 dark:text-slate-200">{group.title}</span>
                      {group.items.length > 0 && (
                        <button
                          type="button"
                          onClick={() => copyText(group.items.join('\n'), group.key)}
                          className="text-[11px] text-blue-600 hover:underline"
                        >
                          {copiedKey === group.key ? 'Đã chép!' : 'Chép tất cả'}
                        </button>
                      )}
                    </div>
                    {group.items.length === 0 ? (
                      <div className="text-slate-400 italic">Không tìm thấy trong tài liệu.</div>
                    ) : (
                      <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
                        {group.items.map((v) => (
                          <span key={v} className="px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[11px]">
                            {v}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  const rows = [
                    ['Email', entities.emails.join(', ') || '—'],
                    ['Số điện thoại', entities.phones.join(', ') || '—'],
                    ['Số tiền ghi nhận', entities.amounts.join(', ') || '—'],
                    ['Mốc ngày tháng', entities.dates.join(', ') || '—'],
                    ['Liên kết URL', entities.urls.join(', ') || '—'],
                  ];
                  const html = `<table style="width:100%;table-layout:fixed;"><colgroup><col style="width:28%"/><col style="width:72%"/></colgroup><thead><tr><th>Nhóm thông tin trích xuất</th><th>Giá trị tìm thấy trong tài liệu</th></tr></thead><tbody>${rows
                    .map(([k, v]) => `<tr><td><strong>${k}</strong></td><td>${v}</td></tr>`)
                    .join('')}</tbody></table><p></p>`;
                  onInsertHtml(html);
                  onClose();
                }}
                className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
              >
                Chèn bảng tổng hợp thông tin trích xuất vào Word
              </button>
            </div>
          )}

          {/* TAB 5: Word Frequency & Readability Analytics */}
          {tab === 'analytics' && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-center">
                  <div className="text-xl font-bold text-blue-700 dark:text-blue-300">{analytics.readMinutes} phút</div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400">Thời gian đọc thầm (~220 từ/p)</div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-center">
                  <div className="text-xl font-bold text-emerald-700 dark:text-emerald-300">{analytics.speakMinutes} phút</div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400">Thời gian thuyết trình (~135 từ/p)</div>
                </div>
                <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-center">
                  <div className="text-xl font-bold text-indigo-700 dark:text-indigo-300">{analytics.avgSentenceWords} từ/câu</div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400">Độ dài câu trung bình</div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="font-semibold text-slate-800 dark:text-slate-200">Top 10 từ khóa lặp lại nhiều nhất (đã lọc từ nối):</div>
                {analytics.topWords.length === 0 ? (
                  <div className="text-slate-400">Tài liệu chưa đủ nội dung để phân tích tần suất từ.</div>
                ) : (
                  <div className="space-y-1.5">
                    {analytics.topWords.map((item) => {
                      const max = analytics.topWords[0].count || 1;
                      const pct = Math.max(8, Math.round((item.count / max) * 100));
                      return (
                        <div key={item.word} className="flex items-center gap-2">
                          <span className="w-28 font-medium truncate text-slate-700 dark:text-slate-300">{item.word}</span>
                          <div className="flex-1 h-4 bg-slate-100 dark:bg-slate-800 rounded overflow-hidden">
                            <div className="h-full bg-blue-600 rounded" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="w-10 text-right font-mono font-bold text-slate-700 dark:text-slate-200">{item.count}×</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 6: Quick Everyday Office Snippets */}
          {tab === 'quick_snippets' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[
                {
                  title: 'Ngày tháng chuẩn Hành chính NĐ 30',
                  desc: `TP. Hồ Chí Minh, ${todayFormatted()}`,
                  html: `<p style="text-align:right;"><em>TP. Hồ Chí Minh, ${todayFormatted()}</em></p>`,
                },
                {
                  title: 'Tiêu ngữ Quốc hiệu chuẩn Việt Nam',
                  desc: 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM / Độc lập - Tự do - Hạnh phúc',
                  html: `<p style="text-align:center;"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/><strong><u>Độc lập - Tự do - Hạnh phúc</u></strong></p>`,
                },
                {
                  title: 'Danh sách Kiểm tra (Checklist ☐)',
                  desc: '4 đầu việc có ô vuông tick chuẩn văn phòng',
                  html: `<p><strong>DANH SÁCH HẠNG MỤC KIỂM TRA:</strong></p><p>☐ Hạng mục 1: Rà soát nội dung và số liệu báo cáo</p><p>☐ Hạng mục 2: Đính kèm phụ lục và chứng từ gốc</p><p>☐ Hạng mục 3: Trình Trưởng bộ phận &amp; Ban Giám đốc duyệt</p><p>☑ Hạng mục 4: Hoàn tất lưu trữ hồ sơ</p>`,
                },
                {
                  title: 'Khung Lưu ý / Ghi chú Quan trọng',
                  desc: 'Hộp nhấn mạnh nền xanh nổi bật trong báo cáo',
                  html: `<div class="word-callout"><strong>LƯU Ý QUAN TRỌNG:</strong> Nội dung này cần được các bộ phận liên quan xác nhận trước 17h00 ${todayFormatted()}.</div><p></p>`,
                },
                {
                  title: 'Hộp Cảnh báo / Điều khoản Rủi ro',
                  desc: 'Khung viền đỏ nhạt dùng cho hợp đồng & quy định',
                  html: `<div style="padding:10px 14px;border-left:4px solid #dc2626;background:#fef2f2;color:#7f1d1d;border-radius:6px;margin:10px 0;"><strong>CẢNH BÁO / ĐIỀU KHOẢN LƯU Ý:</strong> Mọi thay đổi điều khoản chỉ có hiệu lực khi được hai bên ký Phụ lục bằng văn bản.</div><p></p>`,
                },
                {
                  title: 'Khối Thông tin Ngân hàng Thanh toán',
                  desc: 'STK, Chủ tài khoản, Chi nhánh chuẩn hóa đơn/báo giá',
                  html: `<div class="word-callout"><strong>THÔNG TIN CHUYỂN KHOẢN THANH TOÁN:</strong><br/>- Đơn vị thụ hưởng: CÔNG TY CỔ PHẦN VINAOFFICE<br/>- Số tài khoản: <strong>0011 0045 88999</strong> — Ngân hàng Vietcombank (CN TP.HCM)<br/>- Nội dung CK: <em>[Tên khách hàng] - Thanh toán theo HĐ/Báo giá số ...</em></div><p></p>`,
                },
              ].map((s) => (
                <button
                  key={s.title}
                  type="button"
                  onClick={() => {
                    onInsertHtml(s.html);
                    onClose();
                  }}
                  className="text-left p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-blue-500 hover:bg-blue-50/50 dark:hover:bg-slate-800 transition-colors"
                >
                  <div className="font-bold text-slate-900 dark:text-white mb-0.5">{s.title}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">{s.desc}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 2. OCR Extract Modal (Image / Scanned PDF -> Clean Word HTML via Gemini Vision)
// ---------------------------------------------------------------------------
interface OcrExtractModalProps {
  lang: AppLanguage;
  onInsertHtml: (html: string, replaceAll?: boolean) => void;
  onClose: () => void;
}

export const OcrExtractModal: React.FC<OcrExtractModalProps> = ({ lang, onInsertHtml, onClose }) => {
  const [fileName, setFileName] = useState('');
  const [mimeType, setMimeType] = useState('');
  const [base64Data, setBase64Data] = useState('');
  const [mode, setMode] = useState<'preserve_layout' | 'table_only' | 'plain_text'>('preserve_layout');
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<LocalOcrProgress | null>(null);
  const [sourceNote, setSourceNote] = useState('');
  const [error, setError] = useState('');
  const [resultHtml, setResultHtml] = useState('');

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    setError('');
    setResultHtml('');
    setSourceNote('');
    setProgress(null);
    if (file.size > 20 * 1024 * 1024) {
      setError('Tệp vượt quá 20 MB. Vui lòng chọn ảnh hoặc PDF dung lượng nhỏ hơn 20 MB.');
      return;
    }
    setFileName(file.name);
    setMimeType(file.type || 'image/png');
    const reader = new FileReader();
    reader.onload = () => {
      setBase64Data(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  };

  const runOcr = async () => {
    if (!base64Data) return;
    setLoading(true);
    setError('');
    setSourceNote('');
    setProgress({ stage: 'Đang khởi động bộ đọc OCR nội bộ...', percent: 5 });
    try {
      const res = await runLocalOcrExtract(
        base64Data,
        mimeType,
        mode,
        lang === 'en' ? 'en' : 'vi',
        (p) => setProgress(p)
      );
      setResultHtml(res.html || '<p></p>');
      const badge =
        res.sourceType === 'pdf_text'
          ? `Đã trích xuất trực tiếp từ lớp chữ PDF (${res.pageCount} trang) — siêu nhanh, không cần API key.`
          : res.sourceType === 'pdf_ocr'
          ? `Đã quét OCR nội bộ ${res.pageCount} trang PDF scan (Tesseract Việt + Anh, không cần API key).`
          : 'Đã nhận dạng chữ & bảng trực tiếp trên trình duyệt (Tesseract Việt + Anh, không cần API key).';
      setSourceNote(badge);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Lỗi OCR nội bộ');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
            <ScanText className="w-4 h-4 text-blue-600" />
            <span>
              {lang === 'vi'
                ? 'OCR Nội bộ — Trích xuất Ảnh & PDF sang Word (Không cần API Key)'
                : 'Offline OCR — Image & PDF to Word (No API Key)'}
            </span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <label className="sm:col-span-2 flex items-center justify-center gap-2 px-4 py-4 rounded-xl border-2 border-dashed border-blue-300 dark:border-blue-800 bg-blue-50/40 dark:bg-blue-950/20 hover:bg-blue-50 cursor-pointer">
              <Upload className="w-4 h-4 text-blue-600" />
              <span className="font-medium text-blue-700 dark:text-blue-300">
                {fileName ? `Đã chọn: ${fileName}` : 'Chọn Ảnh chụp văn bản (.PNG, .JPG) hoặc file .PDF'}
              </span>
              <input
                type="file"
                accept="image/*,application/pdf"
                className="hidden"
                onChange={(e) => handleFile(e.target.files?.[0])}
              />
            </label>
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">Chế độ nhận dạng</label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as 'preserve_layout' | 'table_only' | 'plain_text')}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="preserve_layout">Giữ nguyên bố cục + Bảng</option>
                <option value="table_only">Chỉ trích xuất Bảng biểu</option>
                <option value="plain_text">Chỉ lấy Văn bản thuần</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={!base64Data || loading}
              onClick={runOcr}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ScanText className="w-3.5 h-3.5" />}
              <span>{loading ? 'Đang nhận dạng trực tiếp trên máy...' : 'Bắt đầu nhận dạng OCR (Miễn phí 100%)'}</span>
            </button>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Chạy cục bộ bằng Tesseract Tiếng Việt + PDF.js, bảo mật tuyệt đối dữ liệu.
            </span>
          </div>

          {loading && progress && (
            <div className="p-3 rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50/60 dark:bg-blue-950/30 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-medium text-blue-700 dark:text-blue-300">
                <span>{progress.stage}</span>
                <span>{progress.percent}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-blue-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-blue-600 transition-all duration-200"
                  style={{ width: `${Math.max(6, progress.percent)}%` }}
                />
              </div>
            </div>
          )}

          {sourceNote && !loading && (
            <div className="p-2.5 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 text-[11px] font-medium">
              {sourceNote}
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 font-medium leading-relaxed">
              {error}
            </div>
          )}

          {base64Data && mimeType.startsWith('image/') && !resultHtml && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-2 bg-slate-50 dark:bg-slate-950 max-h-56 overflow-auto flex justify-center">
              <img src={base64Data} alt="OCR preview" className="max-h-52 object-contain rounded" />
            </div>
          )}

          {resultHtml && (
            <div className="space-y-2">
              <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                Kết quả trích xuất (có thể chỉnh sửa ngay sau khi chèn vào Word):
              </div>
              <div
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 max-h-64 overflow-y-auto word-editor-canvas text-xs"
                dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(resultHtml) }}
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onInsertHtml(resultHtml, false);
                    onClose();
                  }}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                >
                  Chèn vào vị trí con trỏ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onInsertHtml(resultHtml, true);
                    onClose();
                  }}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                >
                  Thay thế toàn bộ nội dung Word
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 3. Mini Formula Table Builder (Real Excel Formulas inside Word!)
// ---------------------------------------------------------------------------
interface MiniFormulaTableModalProps {
  lang: AppLanguage;
  onInsertHtml: (html: string) => void;
  onClose: () => void;
}

type MiniGridPreset = 'quote' | 'payroll' | 'budget';

const MINI_PRESETS: Record<MiniGridPreset, { label: string; rows: string[][] }> = {
  quote: {
    label: 'Báo giá (SL × Đơn giá + VAT 10%)',
    rows: [
      ['Hạng mục / Sản phẩm', 'Số lượng', 'Đơn giá', 'Thành tiền'],
      ['Gói triển khai phần mềm quản trị', '1', '25000000', '=B2*C2'],
      ['Đào tạo & chuyển giao nhân sự', '3', '4500000', '=B3*C3'],
      ['Bảo trì & hỗ trợ kỹ thuật năm đầu', '1', '8000000', '=B4*C4'],
      ['Tạm tính trước thuế', '', '', '=SUM(D2:D4)'],
      ['Thuế GTGT (10%)', '', '', '=D5*0.1'],
      ['TỔNG CỘNG THANH TOÁN', '', '', '=D5+D6'],
    ],
  },
  payroll: {
    label: 'Bảng lương Mini',
    rows: [
      ['Họ và tên', 'Lương cơ bản', 'Phụ cấp', 'Thực lĩnh'],
      ['Nguyễn Văn An', '22000000', '3500000', '=B2+C2'],
      ['Trần Minh Châu', '18500000', '2500000', '=B3+C3'],
      ['Lê Hoàng Khôi', '28000000', '4000000', '=B4+C4'],
      ['TỔNG QUỸ LƯƠNG', '=SUM(B2:B4)', '=SUM(C2:C4)', '=SUM(D2:D4)'],
    ],
  },
  budget: {
    label: 'Dự toán Chi phí Dự án',
    rows: [
      ['Khoản mục chi phí', 'Kế hoạch', 'Thực tế', 'Chênh lệch'],
      ['Thiết kế & Khảo sát', '15000000', '14200000', '=B2-C2'],
      ['Thiết bị & Bản quyền', '42000000', '40500000', '=B3-C3'],
      ['Truyền thông & Sự kiện', '28000000', '29000000', '=B4-C4'],
      ['TỔNG CỘNG', '=SUM(B2:B4)', '=SUM(C2:C4)', '=SUM(D2:D4)'],
    ],
  },
};

export const MiniFormulaTableModal: React.FC<MiniFormulaTableModalProps> = ({ lang, onInsertHtml, onClose }) => {
  const [grid, setGrid] = useState<string[][]>(() => MINI_PRESETS.quote.rows.map((r) => [...r]));
  const [appendMoneyWords, setAppendMoneyWords] = useState(true);

  const cellMap = useMemo(() => {
    const map: Record<string, string> = {};
    grid.forEach((row, rIdx) => {
      row.forEach((val, cIdx) => {
        map[`${colIndexToLetter(cIdx)}${rIdx + 1}`] = val;
      });
    });
    return map;
  }, [grid]);

  const evaluatedGrid = useMemo(() => {
    return grid.map((row, rIdx) =>
      row.map((val, cIdx) => {
        if (!val.startsWith('=')) return val;
        const addr = `${colIndexToLetter(cIdx)}${rIdx + 1}`;
        const res = evaluateCell(addr, cellMap);
        return typeof res === 'number' && Number.isFinite(res) ? String(Math.round(res)) : String(res ?? '');
      })
    );
  }, [grid, cellMap]);

  const formatDisplay = (v: string) => {
    if (/^-?\d+(\.\d+)?$/.test(v.trim()) && Math.abs(Number(v)) >= 1000) {
      return Number(v).toLocaleString('vi-VN');
    }
    return v;
  };

  const lastNumericTotal = useMemo(() => {
    for (let r = evaluatedGrid.length - 1; r >= 0; r--) {
      for (let c = evaluatedGrid[r].length - 1; c >= 0; c--) {
        const v = evaluatedGrid[r][c].trim();
        if (/^\d+(\.\d+)?$/.test(v) && Number(v) > 0) return Number(v);
      }
    }
    return 0;
  }, [evaluatedGrid]);

  const updateCell = (r: number, c: number, val: string) => {
    setGrid((prev) => prev.map((row, ri) => (ri === r ? row.map((cell, ci) => (ci === c ? val : cell)) : row)));
  };

  const insertFormulaTable = () => {
    const cols = grid[0]?.length || 4;
    const colPct = Number((100 / cols).toFixed(2));
    const colgroup = `<colgroup>${Array.from({ length: cols }, () => `<col style="width:${colPct}%"/>`).join('')}</colgroup>`;
    const head = `<thead><tr>${evaluatedGrid[0]
      .map((h) => `<th style="background:#1d4ed8;color:#ffffff;font-weight:700;">${h.replace(/</g, '&lt;')}</th>`)
      .join('')}</tr></thead>`;
    const body = `<tbody>${evaluatedGrid
      .slice(1)
      .map((row, idx) => {
        const isLast = idx === evaluatedGrid.length - 2;
        return `<tr>${row
          .map((cell, ci) => {
            const formatted = formatDisplay(cell).replace(/</g, '&lt;');
            const isNum = /^-?\d+(\.\d+)?$/.test(cell.trim());
            const align = isNum ? 'text-align:right;' : '';
            const style = isLast
              ? `font-weight:700;background:#eff6ff;${align}`
              : `${align}${idx % 2 === 1 ? 'background:#f8fafc;' : ''}`;
            return `<td style="${style}">${formatted || '&nbsp;'}</td>`;
          })
          .join('')}</tr>`;
      })
      .join('')}</tbody>`;
    const wordsLine =
      appendMoneyWords && lastNumericTotal > 0
        ? `<p><strong>Tổng cộng bằng chữ:</strong> <em>${numberToVietnameseWords(lastNumericTotal, 'vnd')}</em></p>`
        : '';
    onInsertHtml(`<table style="width:100%;table-layout:fixed;">${colgroup}${head}${body}</table>${wordsLine}<p></p>`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
            <Calculator className="w-4 h-4 text-emerald-600" />
            <span>{lang === 'vi' ? 'Bảng tính Mini tự tính công thức trong Word (=SUM, =AVERAGE, =B2*C2, =IF)' : 'Mini Formula Table Builder'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(MINI_PRESETS) as MiniGridPreset[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setGrid(MINI_PRESETS[k].rows.map((r) => [...r]))}
                  className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-blue-50 dark:hover:bg-slate-800 font-medium"
                >
                  Mẫu: {MINI_PRESETS[k].label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setGrid((prev) => [...prev, Array(prev[0]?.length || 4).fill('')])}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 text-white"
              >
                <Plus className="w-3 h-3" /> Thêm hàng
              </button>
              <button
                type="button"
                onClick={() => setGrid((prev) => prev.map((r, i) => [...r, i === 0 ? `Cột ${r.length + 1}` : '']))}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-700 text-white"
              >
                <Plus className="w-3 h-3" /> Thêm cột
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-lg">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-800 text-slate-500">
                  <th className="w-8 p-1.5 border border-slate-200 dark:border-slate-700 text-center">#</th>
                  {grid[0]?.map((_, ci) => (
                    <th key={ci} className="p-1.5 border border-slate-200 dark:border-slate-700 font-mono text-center">
                      {colIndexToLetter(ci)}
                    </th>
                  ))}
                  <th className="w-8 p-1.5 border border-slate-200 dark:border-slate-700" />
                </tr>
              </thead>
              <tbody>
                {grid.map((row, ri) => (
                  <tr key={ri}>
                    <td className="p-1.5 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-center font-mono text-slate-400">
                      {ri + 1}
                    </td>
                    {row.map((val, ci) => {
                      const evalVal = evaluatedGrid[ri][ci];
                      const isFormula = val.startsWith('=');
                      return (
                        <td key={ci} className="p-1 border border-slate-200 dark:border-slate-700 align-top">
                          <input
                            value={val}
                            onChange={(e) => updateCell(ri, ci, e.target.value)}
                            className={`w-full px-1.5 py-1 rounded bg-transparent focus:bg-blue-50 dark:focus:bg-slate-800 outline-none ${
                              ri === 0 ? 'font-bold' : ''
                            } ${isFormula ? 'font-mono text-emerald-700 dark:text-emerald-400' : ''}`}
                          />
                          {isFormula && (
                            <div className="px-1.5 text-[10px] font-bold text-blue-600 dark:text-blue-400">
                              = {formatDisplay(evalVal)}
                            </div>
                          )}
                        </td>
                      );
                    })}
                    <td className="p-1 border border-slate-200 dark:border-slate-700 text-center">
                      {grid.length > 2 && (
                        <button
                          type="button"
                          onClick={() => setGrid((prev) => prev.filter((_, idx) => idx !== ri))}
                          className="p-1 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={appendMoneyWords}
                onChange={(e) => setAppendMoneyWords(e.target.checked)}
              />
              <span>
                Tự thêm dòng đọc tổng tiền bằng chữ tiếng Việt
                {lastNumericTotal > 0 ? `: "${numberToVietnameseWords(lastNumericTotal, 'vnd')}"` : ''}
              </span>
            </label>
            <button
              type="button"
              onClick={insertFormulaTable}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
            >
              Chèn bảng đã tính vào Word
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 4. 52 Vietnamese Office Templates Library Modal (Admin / HR / Accounting / Business / Personal)
// ---------------------------------------------------------------------------
interface TemplateLibrary50ModalProps {
  lang: AppLanguage;
  onApplyTemplate: (html: string, title: string, applyNd30Margins: boolean) => void;
  onClose: () => void;
}

export const TemplateLibrary50Modal: React.FC<TemplateLibrary50ModalProps> = ({
  lang,
  onApplyTemplate,
  onClose,
}) => {
  const [category, setCategory] = useState<VnTemplateCategory | 'all'>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(VN_OFFICE_TEMPLATES_52[0].id);

  const now = new Date();
  const [fields, setFields] = useState<VnTemplateFillFields>({
    company: 'CÔNG TY CỔ PHẦN VINAOFFICE',
    docNumber: '2026/01',
    city: 'TP. Hồ Chí Minh',
    dateStr: `ngày ${String(now.getDate()).padStart(2, '0')} tháng ${String(now.getMonth() + 1).padStart(2, '0')} năm ${now.getFullYear()}`,
    signerTitle: 'Giám đốc Điều hành',
    signerName: 'Nguyễn Minh Tuấn',
    counterparty: 'Ông/Bà Trần Văn Bình',
    subject: 'Triển khai kế hoạch công tác Quý II/2026',
    amount: '35.000.000 đ',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return VN_OFFICE_TEMPLATES_52.filter((t) => {
      if (category !== 'all' && t.category !== category) return false;
      if (!q) return true;
      return `${t.title} ${t.subtitle} ${t.docTypeLabel}`.toLowerCase().includes(q);
    });
  }, [category, search]);

  const activeTemplate = useMemo(
    () => VN_OFFICE_TEMPLATES_52.find((t) => t.id === selectedId) || filtered[0] || VN_OFFICE_TEMPLATES_52[0],
    [selectedId, filtered]
  );

  const previewHtml = useMemo(() => activeTemplate.buildBody(fields), [activeTemplate, fields]);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-6xl h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
            <FolderOpen className="w-4 h-4 text-blue-600" />
            <span>
              {lang === 'vi'
                ? 'Kho 80 Biểu mẫu Đa ngành (Hành chính NĐ 30 · Sinh viên · Startup · Pháp lý · Kế toán)'
                : '80 Multi-Domain Office Templates Library'}
            </span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter & Search Row */}
        <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2 shrink-0">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm nhanh 80 mẫu: luận văn, CV, thuê nhà, đặt cọc, OKR, IMC, NDA, công văn, bảng lương..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {VN_TEMPLATE_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium ${
                  category === c.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {/* 3-Column Layout: Template List | Quick Fill Fields | Live Preview */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Col 1: List */}
          <div className="lg:col-span-4 border-r border-slate-200 dark:border-slate-800 overflow-y-auto p-2.5 space-y-1.5">
            {filtered.map((tpl, idx) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setSelectedId(tpl.id)}
                className={`w-full text-left p-2.5 rounded-lg border transition-colors ${
                  activeTemplate.id === tpl.id
                    ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-500'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">{idx + 1}. {tpl.title}</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 shrink-0">
                    {tpl.codePrefix}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{tpl.subtitle}</div>
              </button>
            ))}
            {filtered.length === 0 && (
              <div className="p-6 text-center text-xs text-slate-400">Không tìm thấy biểu mẫu phù hợp.</div>
            )}
          </div>

          {/* Col 2: Quick Fill Form */}
          <div className="lg:col-span-3 border-r border-slate-200 dark:border-slate-800 overflow-y-auto p-3.5 space-y-2.5 text-xs bg-slate-50/60 dark:bg-slate-950/40">
            <div className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <Type className="w-3.5 h-3.5 text-blue-600" /> Điền nhanh thông tin tự động:
            </div>
            {[
              { k: 'company', label: 'Tên đơn vị / Công ty' },
              { k: 'docNumber', label: 'Số văn bản' },
              { k: 'city', label: 'Địa danh' },
              { k: 'dateStr', label: 'Ngày ký' },
              { k: 'counterparty', label: 'Nhân sự / Khách hàng / Đối tác' },
              { k: 'subject', label: 'Nội dung / Vị trí / Hạng mục' },
              { k: 'amount', label: 'Số tiền (tự đọc bằng chữ)' },
              { k: 'signerTitle', label: 'Chức danh người ký' },
              { k: 'signerName', label: 'Họ tên người ký' },
            ].map((f) => (
              <div key={f.k}>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">{f.label}</label>
                <input
                  value={fields[f.k as keyof VnTemplateFillFields]}
                  onChange={(e) => setFields((prev) => ({ ...prev, [f.k]: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </div>
            ))}
          </div>

          {/* Col 3: Live Document Preview */}
          <div className="lg:col-span-5 flex flex-col min-h-0 bg-slate-100 dark:bg-slate-950">
            <div className="px-4 py-2 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-blue-600" /> Xem trước: {activeTemplate.title}
              </span>
              <button
                type="button"
                onClick={() => {
                  onApplyTemplate(previewHtml, activeTemplate.title, true);
                  onClose();
                }}
                className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
              >
                Dùng mẫu này (Chuẩn NĐ 30)
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              <div
                className="bg-white text-slate-900 p-6 rounded shadow border border-slate-200 word-editor-canvas text-[13px]"
                style={{ fontFamily: '"Times New Roman", Georgia, serif', lineHeight: 1.5 }}
                dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(previewHtml) }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
