import { memberAuthFetch } from '../../utils/memberAuth';
import React, { useMemo, useRef, useState } from 'react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  FilePlus2,
  FileText,
  FolderArchive,
  Languages,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AppLanguage, OfficeDocument, WordPayload } from '../types';

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function stripHtml(html: string): string {
  return (html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/(p|div|h1|h2|h3|h4|li|tr)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function toAsciiSafePdfText(input: string): string {
  return String(input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// ============================================================================
// 3. BILINGUAL 2-COLUMN LEGAL CONTRACT TRANSLATOR & FORMATTER
// ============================================================================
interface BilingualClauseRow {
  clauseNo: string;
  leftText: string;
  rightText: string;
}

const SAMPLE_VI_CONTRACT = `HỢP ĐỒNG CUNG CẤP DỊCH VỤ PHẦN MỀM
Điều 1. Phạm vi dịch vụ: Bên B cung cấp giải pháp phần mềm quản trị văn phòng VinaOffice cho Bên A trong thời hạn 12 tháng kể từ ngày ký.
Điều 2. Phí dịch vụ & Thanh toán: Tổng phí dịch vụ là 240.000.000 VNĐ (chưa bao gồm VAT). Bên A thanh toán 50% trong vòng 05 ngày làm việc kể từ ngày ký và 50% còn lại sau khi ký Biên bản nghiệm thu.
Điều 3. Bảo mật thông tin: Hai bên cam kết bảo mật tuyệt đối mọi dữ liệu kỹ thuật, tài chính và thông tin khách hàng trong suốt thời hạn hợp đồng và 03 năm sau khi chấm dứt.
Điều 4. Giải quyết tranh chấp: Mọi tranh chấp ưu tiên giải quyết bằng thương lượng. Trường hợp không thỏa thuận được, tranh chấp sẽ được đưa ra Trung tâm Trọng tài Quốc tế Việt Nam (VIAC) giải quyết.`;

export const BilingualContractModal: React.FC<{
  lang: AppLanguage;
  docs: OfficeDocument[];
  initialTitle?: string;
  initialContent?: string;
  onClose: () => void;
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
}> = ({ lang, docs, initialTitle, initialContent, onClose, onCreateWordDoc }) => {
  const isVi = lang === 'vi';
  const wordDocs = useMemo(() => docs.filter((d) => d.type === 'word'), [docs]);

  const [selectedDocId, setSelectedDocId] = useState('');
  const [title, setTitle] = useState(initialTitle || 'Hợp đồng Cung cấp Dịch vụ Song ngữ');
  const [content, setContent] = useState(initialContent?.trim() || SAMPLE_VI_CONTRACT);
  const [sourceLang, setSourceLang] = useState<'vi' | 'en'>('vi');
  const [targetLang, setTargetLang] = useState<'en' | 'vi' | 'ja' | 'ko' | 'zh'>('en');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [leftTitle, setLeftTitle] = useState('HỢP ĐỒNG CUNG CẤP DỊCH VỤ');
  const [rightTitle, setRightTitle] = useState('SERVICE SUPPLY AGREEMENT');
  const [clauses, setClauses] = useState<BilingualClauseRow[]>([]);

  const [translateInfo, setTranslateInfo] = useState<string>('');

  const parseContractLines = (raw: string) => {
    const paragraphs = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 1);
    let secCount = 0;
    return paragraphs.map((p, i) => {
      const m = p.match(/^(Điều\s+\d+|Article\s+\d+|Section\s+\d+|Mục\s+\d+|Chương\s+[IVX\d]+|\d+\.\d*\.?)/i);
      const clauseNo =
        i === 0 && !m && p.length < 140
          ? 'Tiêu đề / Title'
          : m
          ? m[1].replace(/\.$/, '')
          : `Điều ${++secCount} / Art. ${secCount}`;
      return { clauseNo, leftText: p };
    });
  };

  const translateBrowserBatch = async (texts: string[], sl: string, tl: string): Promise<string[]> => {
    if (texts.length === 0) return [];
    if (sl === tl) return texts;
    const mapCode = (c: string) => (c === 'zh' ? 'zh-CN' : c);
    const singleGtx = async (s: string): Promise<string> => {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(
        mapCode(sl)
      )}&tl=${encodeURIComponent(mapCode(tl))}&dt=t&q=${encodeURIComponent(s)}`;
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const payload = (await resp.json()) as unknown[];
      if (!Array.isArray(payload) || !Array.isArray(payload[0])) return s;
      return (payload[0] as unknown[])
        .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
        .join('')
        .trim();
    };

    const SEP = '\n[[[SEG]]]\n';
    const batches: { indices: number[]; joined: string }[] = [];
    let curIdx: number[] = [];
    let curParts: string[] = [];
    let curLen = 0;
    for (let i = 0; i < texts.length; i += 1) {
      const t = texts[i].slice(0, 2600);
      if (curParts.length > 0 && curLen + t.length + SEP.length > 3000) {
        batches.push({ indices: curIdx, joined: curParts.join(SEP) });
        curIdx = [];
        curParts = [];
        curLen = 0;
      }
      curIdx.push(i);
      curParts.push(t);
      curLen += t.length + SEP.length;
    }
    if (curParts.length > 0) batches.push({ indices: curIdx, joined: curParts.join(SEP) });

    const out = new Array<string>(texts.length).fill('');
    await Promise.all(
      batches.map(async (b) => {
        try {
          const translated = await singleGtx(b.joined);
          const parts = translated.split(/\s*\[\[\[\s*SEG\s*\]\]\]\s*/i);
          if (parts.length === b.indices.length) {
            b.indices.forEach((origI, j) => {
              out[origI] = (parts[j] || '').trim() || texts[origI];
            });
            return;
          }
        } catch {
          // fallback parallel per item
        }
        await Promise.all(
          b.indices.map(async (origI) => {
            try {
              out[origI] = await singleGtx(texts[origI].slice(0, 2600));
            } catch {
              out[origI] = texts[origI];
            }
          })
        );
      })
    );
    return out;
  };

  const handleSelectDoc = (id: string) => {
    setSelectedDocId(id);
    const found = wordDocs.find((d) => d.id === id);
    if (found) {
      setTitle(found.title);
      setContent(stripHtml((found.payload as WordPayload).html));
    }
  };

  const handleTranslateAi = async (fastMode = false) => {
    if (!content.trim()) return;
    const t0 = performance.now();
    setLoading(true);
    setError(null);
    setTranslateInfo('');
    try {
      // Fast mode: try direct browser batch first (~0.5-1s), fallback to API
      if (fastMode) {
        const parsed = parseContractLines(content);
        const allInputs = [title || 'Hợp đồng', ...parsed.map((p) => p.leftText)];
        const translatedAll = await translateBrowserBatch(allInputs, sourceLang, targetLang);
        const sec = ((performance.now() - t0) / 1000).toFixed(1);
        setLeftTitle((title || 'HỢP ĐỒNG').toUpperCase());
        setRightTitle((translatedAll[0] || `${title} (${targetLang.toUpperCase()})`).toUpperCase());
        setClauses(
          parsed.map((item, idx) => ({
            clauseNo: item.clauseNo,
            leftText: item.leftText,
            rightText: translatedAll[idx + 1] || item.leftText,
          }))
        );
        setTranslateInfo(
          isVi
            ? `Dịch nhanh xong ${parsed.length} điều khoản trong ${sec} giây.`
            : `Fast-translated ${parsed.length} clauses in ${sec}s.`
        );
        return;
      }

      const controller = new AbortController();
      const abortTimer = window.setTimeout(() => controller.abort(), 8500);
      let res: Response | null = null;
      let data: {
        error?: string;
        engine?: string;
        bilingual?: { leftTitle: string; rightTitle: string; clauses: BilingualClauseRow[] };
      } = {};
      try {
        res = await memberAuthFetch('/api/ai/bilingual-contract', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title, content, sourceLang, targetLang }),
          signal: controller.signal,
        });
        const raw = await res.text();
        try {
          data = JSON.parse(raw);
        } catch {
          data = {};
        }
      } catch {
        res = null;
      } finally {
        window.clearTimeout(abortTimer);
      }

      if (res && res.ok && data.bilingual && Array.isArray(data.bilingual.clauses) && data.bilingual.clauses.length > 0) {
        const sec = ((performance.now() - t0) / 1000).toFixed(1);
        setLeftTitle(data.bilingual.leftTitle);
        setRightTitle(data.bilingual.rightTitle);
        setClauses(data.bilingual.clauses);
        setTranslateInfo(
          data.engine === 'cloud_translate_fast' || data.engine === 'cloud_translate_free'
            ? isVi
              ? `Đã dịch song ngữ nhanh ${data.bilingual.clauses.length} điều khoản trong ${sec} giây.`
              : `Translated ${data.bilingual.clauses.length} clauses in ${sec}s.`
            : isVi
            ? `Đã dịch pháp lý AI ${data.bilingual.clauses.length} điều khoản trong ${sec} giây.`
            : `Legal AI translated ${data.bilingual.clauses.length} clauses in ${sec}s.`
        );
        return;
      }

      // Batched parallel fallback (~0.5-1s total) if API timed out or unavailable
      const parsed = parseContractLines(content);
      const allInputs = [title || 'Hợp đồng', ...parsed.map((p) => p.leftText)];
      const translatedAll = await translateBrowserBatch(allInputs, sourceLang, targetLang);
      const sec = ((performance.now() - t0) / 1000).toFixed(1);
      setLeftTitle((title || 'HỢP ĐỒNG').toUpperCase());
      setRightTitle((translatedAll[0] || `${title} (${targetLang.toUpperCase()})`).toUpperCase());
      setClauses(
        parsed.map((item, idx) => ({
          clauseNo: item.clauseNo,
          leftText: item.leftText,
          rightText: translatedAll[idx + 1] || item.leftText,
        }))
      );
      setTranslateInfo(
        isVi
          ? `Đã dịch song ngữ nhanh ${parsed.length} điều khoản trong ${sec} giây.`
          : `Translated ${parsed.length} clauses in ${sec}s.`
      );
    } catch (err) {
      const parsed = parseContractLines(content);
      setLeftTitle((title || 'HỢP ĐỒNG').toUpperCase());
      setRightTitle(`${(title || 'CONTRACT').toUpperCase()} (${targetLang.toUpperCase()})`);
      setClauses(
        parsed.map((item, i) => ({
          clauseNo: item.clauseNo,
          leftText: item.leftText,
          rightText: `[Nhập bản dịch ${targetLang.toUpperCase()} cho mục ${i + 1}]`,
        }))
      );
      setError(
        err instanceof Error
          ? `${err.message} — Đã tự chia khung 2 cột để bạn chỉnh trực tiếp.`
          : 'Không thể dịch trực tuyến — đã tự chia khung 2 cột.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleBuildLocal2Col = () => {
    setError(null);
    setTranslateInfo(isVi ? 'Đã chia khung 2 cột 0đ tại máy.' : 'Split into 2 local columns.');
    const parsed = parseContractLines(content);
    setLeftTitle((title || 'HỢP ĐỒNG').toUpperCase());
    setRightTitle(`${(title || 'CONTRACT').toUpperCase()} (${targetLang.toUpperCase()})`);
    setClauses(
      parsed.map((item, i) => ({
        clauseNo: item.clauseNo,
        leftText: item.leftText,
        rightText: `[Nhập bản dịch ${targetLang.toUpperCase()} cho mục ${i + 1}]`,
      }))
    );
  };

  const handleExportVinaDoc = () => {
    if (clauses.length === 0) return;
    const rowsHtml = clauses
      .map(
        (c) => `
      <tr>
        <td style="width:50%;padding:8px 10px;border:1px solid #cbd5e1;vertical-align:top;line-height:1.55;">
          <div style="font-weight:bold;color:#0f172a;margin-bottom:3px;">${escapeHtml(c.clauseNo)}</div>
          <div>${escapeHtml(c.leftText)}</div>
        </td>
        <td style="width:50%;padding:8px 10px;border:1px solid #cbd5e1;vertical-align:top;line-height:1.55;">
          <div style="font-weight:bold;color:#1e3a8a;margin-bottom:3px;">${escapeHtml(c.clauseNo)}</div>
          <div>${escapeHtml(c.rightText)}</div>
        </td>
      </tr>`
      )
      .join('');

    const html = `
      <table style="width:100%;border-collapse:collapse;margin-bottom:14px;">
        <thead>
          <tr style="background:#0f172a;color:#ffffff;">
            <th style="width:50%;padding:10px;border:1px solid #334155;text-align:center;">${escapeHtml(leftTitle)}</th>
            <th style="width:50%;padding:10px;border:1px solid #334155;text-align:center;">${escapeHtml(rightTitle)}</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <table style="width:100%;border-collapse:collapse;margin-top:24px;page-break-inside:avoid;break-inside:avoid;">
        <tr>
          <td style="width:50%;text-align:center;vertical-align:top;">
            <strong>ĐẠI DIỆN BÊN A / FOR PARTY A</strong><br/>
            <em>(Ký, ghi rõ họ tên, đóng dấu / Signature &amp; Seal)</em><br/><br/><br/><br/>
          </td>
          <td style="width:50%;text-align:center;vertical-align:top;">
            <strong>ĐẠI DIỆN BÊN B / FOR PARTY B</strong><br/>
            <em>(Ký, ghi rõ họ tên, đóng dấu / Signature &amp; Seal)</em><br/><br/><br/><br/>
          </td>
        </tr>
      </table>
    `;

    onCreateWordDoc(
      `Song ngữ (${sourceLang.toUpperCase()}-${targetLang.toUpperCase()}) - ${title}`,
      { html, fontFamily: 'Times New Roman', pageSize: 'A4', margins: 'narrow', zoom: 100 },
      'Hợp đồng Song ngữ'
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Languages className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'Dịch & Dàn Hợp đồng Song ngữ 2 cột (Việt ⇄ Anh / Nhật / Hàn / Trung)' : 'Bilingual 2-Column Contract Translator & Layout'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi
                  ? 'Đối chiếu từng điều khoản trái–phải chuẩn ký kết quốc tế, chỉnh trực tiếp từng ô và xuất thẳng VinaDoc A4.'
                  : 'Side-by-side clause alignment preserving numbering and dual-language signature blocks.'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0 overflow-hidden">
          {/* Left input */}
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 p-4 space-y-3 overflow-y-auto">
            <select
              value={selectedDocId}
              onChange={(e) => handleSelectDoc(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
            >
              <option value="">{isVi ? '— Chọn từ VinaDoc hoặc dán nội dung —' : '— Select VinaDoc or paste —'}</option>
              {wordDocs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-500">Ngôn ngữ gốc</span>
                <select
                  value={sourceLang}
                  onChange={(e) => setSourceLang(e.target.value as 'vi' | 'en')}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="vi">Tiếng Việt</option>
                  <option value="en">English</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-500">Dịch sang</span>
                <select
                  value={targetLang}
                  onChange={(e) => setTargetLang(e.target.value as 'en' | 'vi' | 'ja' | 'ko' | 'zh')}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="en">English (Anh)</option>
                  <option value="ja">日本語 (Nhật)</option>
                  <option value="ko">한국어 (Hàn)</option>
                  <option value="zh">中文 (Trung)</option>
                  <option value="vi">Tiếng Việt</option>
                </select>
              </label>
            </div>

            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={11}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-xs leading-relaxed resize-none"
            />

            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={loading || !content.trim()}
                  onClick={() => handleTranslateAi(false)}
                  className="py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  {loading ? (isVi ? 'Đang dịch...' : 'Translating...') : isVi ? 'Dịch pháp lý AI' : 'Legal AI'}
                </button>
                <button
                  type="button"
                  disabled={loading || !content.trim()}
                  onClick={() => handleTranslateAi(true)}
                  className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Languages className="w-4 h-4" />
                  {isVi ? 'Dịch siêu tốc (~1s)' : 'Fast (~1s)'}
                </button>
              </div>
              <button
                type="button"
                disabled={!content.trim()}
                onClick={handleBuildLocal2Col}
                className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold"
              >
                {isVi ? 'Chia khung 2 cột 0đ (Tự điền bản dịch)' : 'Split 2-Col (0đ Manual)'}
              </button>
            </div>

            {translateInfo && !error && (
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{translateInfo}</span>
              </div>
            )}

            {error && (
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          {/* Right: 2-Column Editable Bilingual Table */}
          <div className="lg:col-span-8 p-4 overflow-y-auto bg-slate-50/50 dark:bg-slate-950/30 space-y-3">
            {clauses.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12 px-6">
                <Languages className="w-10 h-10 text-blue-500/70 mb-3" />
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  {isVi ? 'Xem trước Bảng Hợp đồng Song ngữ 2 cột' : '2-Column Bilingual Preview'}
                </h4>
                <p className="text-xs text-slate-500 max-w-sm mt-1">
                  {isVi
                    ? 'Bấm "Dịch 2 cột AI" để dịch pháp lý chuẩn quốc tế, hoặc bấm "Chia khung 2 cột 0đ" để tự dàn khung song ngữ tức thì.'
                    : 'Click AI Translate or 0đ Split 2-Column to preview and edit every clause side-by-side.'}
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={leftTitle}
                    onChange={(e) => setLeftTitle(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                  />
                  <input
                    value={rightTitle}
                    onChange={(e) => setRightTitle(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-blue-700 dark:text-blue-300"
                  />
                </div>
                <div className="space-y-2">
                  {clauses.map((row, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">{row.clauseNo}</span>
                        <button
                          type="button"
                          onClick={() => setClauses((p) => p.filter((_, i) => i !== idx))}
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <textarea
                          value={row.leftText}
                          onChange={(e) =>
                            setClauses((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, leftText: e.target.value } : item))
                            )
                          }
                          rows={3}
                          className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs leading-relaxed"
                        />
                        <textarea
                          value={row.rightText}
                          onChange={(e) =>
                            setClauses((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, rightText: e.target.value } : item))
                            )
                          }
                          rows={3}
                          className="w-full p-2 rounded-lg border border-blue-200/80 dark:border-blue-900 bg-blue-50/30 dark:bg-blue-950/20 text-xs leading-relaxed"
                        />
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setClauses((prev) => [
                        ...prev,
                        {
                          clauseNo: `Điều ${prev.length + 1} / Art. ${prev.length + 1}`,
                          leftText: '',
                          rightText: '',
                        },
                      ])
                    }
                    className="w-full py-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-blue-500 hover:text-blue-600 flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isVi ? 'Thêm hàng điều khoản song ngữ' : 'Add bilingual clause row'}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500">
            {clauses.length > 0 ? `${clauses.length} điều khoản song ngữ sẵn sàng xuất.` : 'Hỗ trợ Anh · Nhật · Hàn · Trung.'}
          </span>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300">
              {isVi ? 'Đóng' : 'Close'}
            </button>
            <button
              type="button"
              disabled={clauses.length === 0}
              onClick={handleExportVinaDoc}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <FileText className="w-4 h-4" />
              {isVi ? 'Xuất Hợp đồng Song ngữ ra VinaDoc' : 'Export Bilingual VinaDoc'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 4. PDF BINDER (0đ CLIENT-SIDE MERGE PDF + IMAGES + VINADOC COVER/TOC)
// ============================================================================
interface BinderItem {
  id: string;
  title: string;
  kind: 'pdf' | 'image' | 'vinadoc';
  bytes?: Uint8Array;
  mimeType?: string;
  plainText?: string;
  sizeLabel: string;
}

export const PdfBinderModal: React.FC<{
  lang: AppLanguage;
  docs: OfficeDocument[];
  onClose: () => void;
}> = ({ lang, docs, onClose }) => {
  const isVi = lang === 'vi';
  const fileRef = useRef<HTMLInputElement | null>(null);
  const wordDocs = useMemo(() => docs.filter((d) => d.type === 'word'), [docs]);

  const [binderTitle, setBinderTitle] = useState('BO HO SO THANH TOAN & HOP DONG Q2-2026');
  const [orgSubtitle, setOrgSubtitle] = useState('VinaOffice AI — Bo Ho So Doanh Nghiep');
  const [includeCoverToc, setIncludeCoverToc] = useState(true);
  const [includePageNumbers, setIncludePageNumbers] = useState(true);
  const [items, setItems] = useState<BinderItem[]>([]);
  const [pickDocId, setPickDocId] = useState(wordDocs[0]?.id || '');
  const [building, setBuilding] = useState(false);
  const [doneMsg, setDoneMsg] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleUploadFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    const added: BinderItem[] = [];
    for (const file of Array.from(fileList)) {
      const buf = new Uint8Array(await file.arrayBuffer());
      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      const isImg = file.type.startsWith('image/');
      if (!isPdf && !isImg) continue;
      added.push({
        id: `b_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: file.name.replace(/\.[^.]+$/, ''),
        kind: isPdf ? 'pdf' : 'image',
        bytes: buf,
        mimeType: file.type,
        sizeLabel: `${(file.size / 1024).toFixed(0)} KB`,
      });
    }
    setItems((prev) => [...prev, ...added]);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleAddWorkspaceDoc = () => {
    const found = wordDocs.find((d) => d.id === pickDocId);
    if (!found) return;
    const plain = stripHtml((found.payload as WordPayload).html);
    setItems((prev) => [
      ...prev,
      {
        id: `b_doc_${Date.now()}`,
        title: found.title,
        kind: 'vinadoc',
        plainText: plain,
        sizeLabel: 'VinaDoc',
      },
    ]);
  };

  const moveItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    setItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleMergeAndDownload = async () => {
    if (items.length === 0) return;
    setBuilding(true);
    setError(null);
    setDoneMsg('');
    try {
      const outPdf = await PDFDocument.create();
      const fontBold = await outPdf.embedFont(StandardFonts.HelveticaBold);
      const fontReg = await outPdf.embedFont(StandardFonts.Helvetica);

      // Track start page index of each item for TOC
      const tocEntries: Array<{ title: string; startPage: number }> = [];
      let coverPageRef = includeCoverToc ? outPdf.addPage([595.28, 841.89]) : null;

      for (const item of items) {
        const startPage = outPdf.getPageCount() + 1;
        tocEntries.push({ title: item.title, startPage });

        if (item.kind === 'pdf' && item.bytes) {
          const srcPdf = await PDFDocument.load(item.bytes, { ignoreEncryption: true });
          const copied = await outPdf.copyPages(srcPdf, srcPdf.getPageIndices());
          copied.forEach((p) => outPdf.addPage(p));
        } else if (item.kind === 'image' && item.bytes) {
          const page = outPdf.addPage([595.28, 841.89]);
          const embedded =
            item.mimeType === 'image/png'
              ? await outPdf.embedPng(item.bytes)
              : await outPdf.embedJpg(item.bytes);
          const maxW = 515;
          const maxH = 740;
          const scale = Math.min(maxW / embedded.width, maxH / embedded.height, 1);
          const drawW = embedded.width * scale;
          const drawH = embedded.height * scale;
          page.drawImage(embedded, {
            x: (595.28 - drawW) / 2,
            y: (841.89 - drawH) / 2,
            width: drawW,
            height: drawH,
          });
        } else if (item.kind === 'vinadoc') {
          const page = outPdf.addPage([595.28, 841.89]);
          const safeTitle = toAsciiSafePdfText(item.title);
          page.drawText(safeTitle.slice(0, 75), {
            x: 50,
            y: 785,
            size: 14,
            font: fontBold,
            color: rgb(0.06, 0.09, 0.16),
          });
          const rawLines = (item.plainText || '').split(/\r?\n/).filter(Boolean);
          let cursorY = 755;
          let curPage = page;
          for (const line of rawLines) {
            const safeLine = toAsciiSafePdfText(line);
            const wrapped = safeLine.match(/.{1,82}(\s|$)/g) || [safeLine];
            for (const wLine of wrapped) {
              if (cursorY < 60) {
                curPage = outPdf.addPage([595.28, 841.89]);
                cursorY = 785;
              }
              curPage.drawText(wLine.trim(), {
                x: 50,
                y: cursorY,
                size: 10,
                font: fontReg,
                color: rgb(0.15, 0.2, 0.28),
              });
              cursorY -= 15;
            }
          }
        }
      }

      // Render Cover & Table of Contents on Page 1
      if (coverPageRef) {
        coverPageRef.drawRectangle({
          x: 42,
          y: 42,
          width: 511,
          height: 757,
          borderColor: rgb(0.12, 0.25, 0.68),
          borderWidth: 1.5,
        });
        coverPageRef.drawText(toAsciiSafePdfText(orgSubtitle).toUpperCase().slice(0, 68), {
          x: 64,
          y: 745,
          size: 11,
          font: fontBold,
          color: rgb(0.35, 0.42, 0.52),
        });
        coverPageRef.drawText(toAsciiSafePdfText(binderTitle).slice(0, 52), {
          x: 64,
          y: 705,
          size: 19,
          font: fontBold,
          color: rgb(0.06, 0.09, 0.16),
        });
        coverPageRef.drawText(
          `Date: ${new Date().toLocaleDateString('vi-VN')}  |  Total Documents: ${items.length}  |  Total Pages: ${outPdf.getPageCount()}`,
          { x: 64, y: 678, size: 10, font: fontReg, color: rgb(0.35, 0.42, 0.52) }
        );
        coverPageRef.drawText('MUC LUC HO SO / TABLE OF CONTENTS', {
          x: 64,
          y: 632,
          size: 12,
          font: fontBold,
          color: rgb(0.12, 0.25, 0.68),
        });
        let ty = 604;
        tocEntries.slice(0, 26).forEach((entry, i) => {
          coverPageRef!.drawText(`${i + 1}. ${toAsciiSafePdfText(entry.title).slice(0, 56)}`, {
            x: 64,
            y: ty,
            size: 10.5,
            font: fontReg,
            color: rgb(0.1, 0.14, 0.2),
          });
          coverPageRef!.drawText(`Page ${entry.startPage}`, {
            x: 475,
            y: ty,
            size: 10.5,
            font: fontBold,
            color: rgb(0.12, 0.25, 0.68),
          });
          ty -= 20;
        });
      }

      // Stamp continuous page numbers across every page
      if (includePageNumbers) {
        const allPages = outPdf.getPages();
        const total = allPages.length;
        allPages.forEach((p, idx) => {
          const { width } = p.getSize();
          p.drawText(`Page ${idx + 1} / ${total}`, {
            x: width - 92,
            y: 22,
            size: 9,
            font: fontReg,
            color: rgb(0.4, 0.45, 0.52),
          });
        });
      }

      const finalBytes = await outPdf.save();
      const blob = new Blob([finalBytes as unknown as BlobPart], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${toAsciiSafePdfText(binderTitle).replace(/\s+/g, '_') || 'VinaOffice_Binder'}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setDoneMsg(
        isVi
          ? `Đã đóng gói thành công 1 bộ hồ sơ PDF (${outPdf.getPageCount()} trang) hoàn toàn 0đ tại máy!`
          : `Successfully built ${outPdf.getPageCount()}-page PDF Binder locally (0đ)!`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể ghép hồ sơ PDF (kiểm tra định dạng ảnh JPG/PNG hoặc PDF).');
    } finally {
      setBuilding(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <FolderArchive className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'Bộ Đóng gói Hồ sơ PDF — PDF Binder (0đ tại máy)' : 'PDF Document Binder (Free On-Device Merge)'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi
                  ? 'Gộp nhiều file PDF, ảnh scan CCCD/Hóa đơn & tài liệu VinaDoc thành 1 bộ hồ sơ có Trang bìa Mục lục & số trang liên tục.'
                  : 'Combine PDFs, scanned images & VinaDocs into 1 numbered PDF binder with Cover & TOC locally.'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Settings + Add Sources */}
          <div className="lg:col-span-5 space-y-3 text-xs">
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-600 dark:text-slate-400">Tên Bộ Hồ sơ (Trang bìa)</span>
              <input
                value={binderTitle}
                onChange={(e) => setBinderTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-600 dark:text-slate-400">Đơn vị phát hành</span>
              <input
                value={orgSubtitle}
                onChange={(e) => setOrgSubtitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </label>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-2">
              <label className="flex items-center gap-2 cursor-pointer font-medium">
                <input type="checkbox" checked={includeCoverToc} onChange={(e) => setIncludeCoverToc(e.target.checked)} />
                <span>{isVi ? 'Tự chèn Trang bìa & Mục lục (TOC)' : 'Auto-insert Cover Page & TOC'}</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer font-medium">
                <input type="checkbox" checked={includePageNumbers} onChange={(e) => setIncludePageNumbers(e.target.checked)} />
                <span>{isVi ? 'Đánh số trang liên tục (Page X / Y)' : 'Stamp Continuous Page Numbers'}</span>
              </label>
            </div>

            <div
              onClick={() => fileRef.current?.click()}
              className="p-4 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-500 cursor-pointer flex items-center gap-3 bg-slate-50 dark:bg-slate-800/40"
            >
              <input
                ref={fileRef}
                type="file"
                multiple
                accept=".pdf,image/jpeg,image/png"
                onChange={(e) => handleUploadFiles(e.target.files)}
                className="hidden"
              />
              <Upload className="w-5 h-5 text-indigo-600 shrink-0" />
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  {isVi ? 'Thêm nhiều file PDF, Ảnh JPG/PNG' : 'Add PDF, JPG or PNG files'}
                </div>
                <div className="text-[11px] text-slate-500">Xử lý 100% trên trình duyệt — không tải lên server</div>
              </div>
            </div>

            {wordDocs.length > 0 && (
              <div className="flex gap-1.5">
                <select
                  value={pickDocId}
                  onChange={(e) => setPickDocId(e.target.value)}
                  className="flex-1 min-w-0 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                >
                  {wordDocs.map((d) => (
                    <option key={d.id} value={d.id}>
                      [VinaDoc] {d.title}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAddWorkspaceDoc}
                  className="px-3 py-2 rounded-lg bg-slate-900 dark:bg-indigo-600 text-white font-semibold flex items-center gap-1 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" /> Thêm
                </button>
              </div>
            )}

            {error && (
              <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {doneMsg && (
              <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{doneMsg}</span>
              </div>
            )}
          </div>

          {/* Right: Ordered Binder Queue */}
          <div className="lg:col-span-7 p-4 rounded-xl bg-slate-50/70 dark:bg-slate-950/30 border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white">
              <span>{isVi ? `Thứ tự tài liệu trong Bộ Hồ sơ (${items.length} mục)` : `Binder Queue (${items.length} items)`}</span>
              {items.length > 0 && (
                <button type="button" onClick={() => setItems([])} className="text-[11px] font-medium text-rose-600 hover:underline">
                  Xóa hết
                </button>
              )}
            </div>

            {items.length === 0 ? (
              <div className="py-16 text-center text-xs text-slate-500">
                <FilePlus2 className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                {isVi
                  ? 'Hãy thêm file PDF, ảnh scan hoặc tài liệu VinaDoc ở cột trái để đóng gói thành 1 file PDF duy nhất.'
                  : 'Add PDFs, scanned images, or VinaDoc files from the left panel.'}
              </div>
            ) : (
              <div className="space-y-2">
                {items.map((it, idx) => (
                  <div
                    key={it.id}
                    className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-2.5"
                  >
                    <div className="w-6 h-6 rounded-md bg-indigo-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </div>
                    <input
                      value={it.title}
                      onChange={(e) =>
                        setItems((prev) => prev.map((x) => (x.id === it.id ? { ...x, title: e.target.value } : x)))
                      }
                      className="flex-1 min-w-0 text-xs font-semibold bg-transparent border-b border-transparent focus:border-indigo-500 outline-none"
                    />
                    <span className="text-[11px] font-mono text-slate-400 shrink-0">
                      {it.kind.toUpperCase()} · {it.sizeLabel}
                    </span>
                    <div className="flex items-center gap-0.5">
                      <button type="button" onClick={() => moveItem(idx, -1)} className="p-1 text-slate-400 hover:text-slate-800">
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => moveItem(idx, 1)} className="p-1 text-slate-400 hover:text-slate-800">
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((x) => x.id !== it.id))}
                        className="p-1 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500">
            {isVi ? 'Chạy 100% miễn phí 0đ bằng pdf-lib trên trình duyệt.' : '100% free on-device PDF merging.'}
          </span>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300">
              {isVi ? 'Đóng' : 'Close'}
            </button>
            <button
              type="button"
              disabled={building || items.length === 0}
              onClick={handleMergeAndDownload}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              {building ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              {isVi ? 'Gộp & Tải Bộ Hồ sơ PDF' : 'Merge & Download PDF Binder'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
