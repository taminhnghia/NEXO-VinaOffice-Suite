import { sanitizeDocumentHtml } from '../utils/sanitizeHtml';
import React, { useMemo, useState } from 'react';
import { localWordToSlides } from '../utils/localOfficeEngine';
import {
  BookOpen,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  KeyRound,
  LayoutTemplate,
  ListOrdered,
  Loader2,
  Lock,
  MessageSquarePlus,
  Plus,
  Presentation,
  Puzzle,
  Send,
  ShieldCheck,
  Sigma,
  Sparkles,
  Table2,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  PptPayload,
  SlideElement,
  SlideItem,
  SlideThemeId,
  WordInlineComment,
  WordProtectionConfig,
  WordQuickPart,
} from '../types';

// ===========================================================================
// Helper: SHA-256 password hash (Web Crypto with deterministic fallback)
// ===========================================================================
export async function hashPasswordSha256(pwd: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const data = new TextEncoder().encode(pwd);
      const buf = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // fallback below
  }
  let h = 2166136261;
  for (let i = 0; i < pwd.length; i++) {
    h ^= pwd.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fb_${(h >>> 0).toString(16)}`;
}

// ===========================================================================
// A1. Visual Equation Editor Modal (Math / Physics / Chemistry)
// ===========================================================================
const EQUATION_PRESETS = [
  {
    id: 'quadratic',
    label: 'Nghiệm phương trình bậc 2',
    tex: 'x = (-b ± √(b^2 - 4ac)) / (2a)',
    html: `<span class="word-equation" data-equation="quadratic"><i>x</i> = <span style="display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;margin:0 3px;line-height:1.1;"><span style="border-bottom:1px solid #0f172a;padding:0 4px;">−<i>b</i> ± √(<i>b</i><sup>2</sup> − 4<i>ac</i>)</span><span style="padding:0 4px;">2<i>a</i></span></span></span>`,
  },
  {
    id: 'integral',
    label: 'Tích phân xác định',
    tex: '∫_a^b f(x) dx = F(b) - F(a)',
    html: `<span class="word-equation" data-equation="integral"><span style="font-size:1.35em;vertical-align:middle;">∫</span><sub><i>a</i></sub><sup><i>b</i></sup> <i>f</i>(<i>x</i>) d<i>x</i> = <i>F</i>(<i>b</i>) − <i>F</i>(<i>a</i>)</span>`,
  },
  {
    id: 'sigma',
    label: 'Tổng chuỗi Sigma',
    tex: '∑_{i=1}^{n} x_i / n = x̄',
    html: `<span class="word-equation" data-equation="sigma"><span style="font-size:1.3em;vertical-align:middle;">∑</span><sub><i>i</i>=1</sub><sup><i>n</i></sup> <i>x</i><sub><i>i</i></sub> / <i>n</i> = <i>x̄</i></span>`,
  },
  {
    id: 'npv',
    label: 'Công thức Tài chính NPV',
    tex: 'NPV = ∑_{t=1}^{n} CF_t / (1 + r)^t - C_0',
    html: `<span class="word-equation" data-equation="npv"><b>NPV</b> = <span style="font-size:1.25em;vertical-align:middle;">∑</span><sub><i>t</i>=1</sub><sup><i>n</i></sup> <span style="display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;margin:0 3px;line-height:1.1;"><span style="border-bottom:1px solid #0f172a;padding:0 4px;"><i>CF</i><sub><i>t</i></sub></span><span style="padding:0 4px;">(1 + <i>r</i>)<sup><i>t</i></sup></span></span> − <i>C</i><sub>0</sub></span>`,
  },
  {
    id: 'pythagoras',
    label: 'Định lý Pytago / Năng lượng',
    tex: 'a^2 + b^2 = c^2  |  E = mc^2',
    html: `<span class="word-equation" data-equation="pythagoras"><i>a</i><sup>2</sup> + <i>b</i><sup>2</sup> = <i>c</i><sup>2</sup></span>`,
  },
  {
    id: 'chemistry',
    label: 'Phản ứng Hóa học',
    tex: '2H_2 + O_2 → 2H_2O + Q',
    html: `<span class="word-equation" data-equation="chemistry">2H<sub>2</sub> + O<sub>2</sub> → 2H<sub>2</sub>O + Δ<i>H</i></span>`,
  },
];

const MATH_SYMBOLS = [
  '±', '×', '÷', '≠', '≤', '≥', '≈', '∞', '√', '∛', '∑', '∏', '∫', '∂', 'Δ', '∇',
  'α', 'β', 'γ', 'θ', 'λ', 'μ', 'π', 'σ', 'Ω', '→', '⇒', '⇔', '∈', '∉', '∀', '∃',
];

function renderFormulaExpressionToHtml(raw: string): string {
  const escaped = raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const formatted = escaped
    .replace(/\^\{([^}]+)\}/g, '<sup>$1</sup>')
    .replace(/_\{([^}]+)\}/g, '<sub>$1</sub>')
    .replace(/\^([A-Za-z0-9+\-]+)/g, '<sup>$1</sup>')
    .replace(/_([A-Za-z0-9+\-]+)/g, '<sub>$1</sub>')
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '<span style="display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;margin:0 3px;line-height:1.1;"><span style="border-bottom:1px solid #0f172a;padding:0 4px;">$1</span><span style="padding:0 4px;">$2</span></span>')
    .replace(/\\sqrt\{([^}]+)\}/g, '√($1)');
  return `<span class="word-equation" data-equation="custom">${formatted || 'E = mc<sup>2</sup>'}</span>&nbsp;`;
}

export const EquationEditorModal: React.FC<{
  lang: AppLanguage;
  onInsertHtml: (html: string) => void;
  onClose: () => void;
}> = ({ lang, onInsertHtml, onClose }) => {
  const [expr, setExpr] = useState('\\frac{-b ± √(b^2 - 4ac)}{2a}');
  const [selectedPresetHtml, setSelectedPresetHtml] = useState<string | null>(null);

  const previewHtml = useMemo(
    () => selectedPresetHtml || renderFormulaExpressionToHtml(expr),
    [expr, selectedPresetHtml]
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
            <Sigma className="w-4 h-4 text-blue-600" />
            <span>{lang === 'vi' ? 'Trình soạn Công thức Toán / Vật lý / Hóa học (Equation)' : 'Equation Editor'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          <div>
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
              {lang === 'vi' ? 'Mẫu công thức phổ biến (bấm để chọn nhanh):' : 'Popular Presets:'}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {EQUATION_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setExpr(p.tex);
                    setSelectedPresetHtml(p.html);
                  }}
                  className="text-left p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-blue-500 hover:bg-blue-50/50 dark:hover:bg-blue-950/30 transition-colors"
                >
                  <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-100">{p.label}</div>
                  <div className="text-[11px] font-mono text-blue-600 dark:text-blue-400 truncate mt-0.5">{p.tex}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {lang === 'vi' ? 'Nhập biểu thức (hỗ trợ ^mũ, _chỉ số, \\frac{tử}{mẫu}, \\sqrt{x}):' : 'Expression (supports ^sup, _sub, \\frac{a}{b}, \\sqrt{x}):'}
              </label>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPresetHtml(null);
                    setExpr((v) => `${v} \\frac{a}{b}`);
                  }}
                  className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-mono hover:bg-blue-100"
                >
                  Phân số a/b
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPresetHtml(null);
                    setExpr((v) => `${v} x^{2}`);
                  }}
                  className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-mono hover:bg-blue-100"
                >
                  Số mũ x²
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPresetHtml(null);
                    setExpr((v) => `${v} H_{2}O`);
                  }}
                  className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-mono hover:bg-blue-100"
                >
                  Chỉ số dưới
                </button>
              </div>
            </div>
            <textarea
              rows={2}
              value={expr}
              onChange={(e) => {
                setSelectedPresetHtml(null);
                setExpr(e.target.value);
              }}
              className="w-full p-2.5 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <div className="text-[11px] font-medium text-slate-500 mb-1.5">
              {lang === 'vi' ? 'Bàn phím ký hiệu Toán & Hy Lạp:' : 'Math & Greek Symbols:'}
            </div>
            <div className="grid grid-cols-8 sm:grid-cols-16 gap-1">
              {MATH_SYMBOLS.map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => {
                    setSelectedPresetHtml(null);
                    setExpr((v) => `${v}${sym}`);
                  }}
                  className="h-7 rounded border border-slate-200 dark:border-slate-700 hover:bg-blue-50 dark:hover:bg-slate-800 text-sm font-serif"
                >
                  {sym}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/40 dark:bg-slate-950 text-center">
            <div className="text-[11px] text-slate-500 mb-2">{lang === 'vi' ? 'Xem trước hiển thị trong Word:' : 'Live Preview:'}</div>
            <div className="text-lg text-slate-900 dark:text-slate-100" dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(previewHtml) }} />
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2 bg-slate-50 dark:bg-slate-900">
          <button type="button" onClick={onClose} className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium">
            {lang === 'vi' ? 'Hủy' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={() => {
              onInsertHtml(`${previewHtml}&nbsp;`);
              onClose();
            }}
            className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
          >
            {lang === 'vi' ? 'Chèn công thức vào Word' : 'Insert Equation'}
          </button>
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// A3. Inline Comments & @Mention Sidebar Drawer
// ===========================================================================
const MENTION_SUGGESTIONS = ['@GiamDoc', '@KeToanTruong', '@PhapChe', '@TruongNhom', '@NhanSu'];

export const InlineCommentsDrawer: React.FC<{
  lang: AppLanguage;
  comments: WordInlineComment[];
  selectedQuote: string;
  onAddComment: (text: string, quote: string) => void;
  onReply: (commentId: string, replyText: string) => void;
  onToggleResolve: (commentId: string) => void;
  onDelete: (commentId: string) => void;
  onFocusComment: (commentId: string) => void;
  onClose: () => void;
}> = ({
  lang,
  comments,
  selectedQuote,
  onAddComment,
  onReply,
  onToggleResolve,
  onDelete,
  onFocusComment,
  onClose,
}) => {
  const [draft, setDraft] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<'all' | 'open' | 'resolved'>('all');

  const filtered = comments.filter((c) => {
    if (filter === 'open') return !c.resolved;
    if (filter === 'resolved') return c.resolved;
    return true;
  });

  return (
    <aside className="no-print w-full sm:w-88 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col shrink-0 z-20">
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageSquarePlus className="w-4 h-4 text-amber-500" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            {lang === 'vi' ? `Bình luận trực tiếp (${comments.length})` : `Inline Comments (${comments.length})`}
          </h3>
        </div>
        <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* New Comment Composer */}
      <div className="p-3 border-b border-slate-200 dark:border-slate-800 bg-amber-50/40 dark:bg-amber-950/20 space-y-2">
        {selectedQuote ? (
          <div className="text-[11px] px-2 py-1 rounded bg-amber-100/80 dark:bg-amber-900/40 text-amber-900 dark:text-amber-200 border-l-2 border-amber-500 truncate">
            “{selectedQuote}”
          </div>
        ) : (
          <div className="text-[11px] text-slate-500">
            {lang === 'vi'
              ? 'Bôi đen đoạn chữ trên trang rồi ghi bình luận (hỗ trợ @tag đồng nghiệp):'
              : 'Select text in the document to anchor your comment:'}
          </div>
        )}
        <textarea
          rows={2}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={lang === 'vi' ? 'Nhập góp ý... VD: @PhapChe kiểm tra điều khoản này' : 'Write a comment...'}
          className="w-full p-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
        />
        <div className="flex flex-wrap items-center gap-1">
          {MENTION_SUGGESTIONS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setDraft((v) => `${v}${v && !v.endsWith(' ') ? ' ' : ''}${m} `)}
              className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-blue-100 text-[10px] font-semibold text-blue-700 dark:text-blue-300"
            >
              {m}
            </button>
          ))}
        </div>
        <button
          type="button"
          disabled={!draft.trim()}
          onClick={() => {
            onAddComment(draft.trim(), selectedQuote || (lang === 'vi' ? 'Vị trí con trỏ' : 'Cursor anchor'));
            setDraft('');
          }}
          className="w-full py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
        >
          <Send className="w-3.5 h-3.5" />
          <span>{lang === 'vi' ? 'Gắn Bình luận & Tô vàng đoạn chữ' : 'Add Anchored Comment'}</span>
        </button>
      </div>

      {/* Filter tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 px-3 pt-2 gap-1 text-[11px]">
        {(
          [
            { id: 'all', label: lang === 'vi' ? 'Tất cả' : 'All' },
            { id: 'open', label: lang === 'vi' ? 'Đang mở' : 'Open' },
            { id: 'resolved', label: lang === 'vi' ? 'Đã xử lý' : 'Resolved' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className={`px-2.5 py-1.5 font-semibold border-b-2 ${
              filter === t.id ? 'border-amber-500 text-amber-700 dark:text-amber-300' : 'border-transparent text-slate-500'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {filtered.length === 0 ? (
          <div className="text-center py-8 text-xs text-slate-400">
            {lang === 'vi' ? 'Chưa có bình luận nào.' : 'No inline comments yet.'}
          </div>
        ) : (
          filtered.map((c) => (
            <div
              key={c.id}
              className={`p-3 rounded-xl border space-y-2 transition-colors ${
                c.resolved
                  ? 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 opacity-75'
                  : 'border-amber-200 dark:border-amber-900 bg-white dark:bg-slate-800/70'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onFocusComment(c.id)}
                  className="text-left text-[11px] font-medium text-amber-800 dark:text-amber-300 bg-amber-100/70 dark:bg-amber-950/60 px-2 py-0.5 rounded truncate max-w-[190px]"
                  title="Bấm để nhảy tới vị trí đoạn chữ"
                >
                  “{c.quote}”
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleResolve(c.id)}
                    className={`p-1 rounded ${
                      c.resolved ? 'text-emerald-600 bg-emerald-50' : 'text-slate-400 hover:text-emerald-600'
                    }`}
                    title={c.resolved ? 'Mở lại' : 'Đánh dấu Đã xử lý (Resolve)'}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(c.id)}
                    className="p-1 rounded text-slate-400 hover:text-red-600"
                    title="Xóa bình luận"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="text-xs text-slate-800 dark:text-slate-100 leading-relaxed whitespace-pre-wrap">
                {c.text}
              </div>
              <div className="text-[10px] text-slate-400 flex justify-between">
                <span>{c.author}</span>
                <span>{new Date(c.timestamp).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</span>
              </div>

              {c.replies.length > 0 && (
                <div className="pl-2.5 border-l-2 border-slate-200 dark:border-slate-700 space-y-1.5 pt-1">
                  {c.replies.map((r) => (
                    <div key={r.id} className="text-[11px] bg-slate-50 dark:bg-slate-900 rounded p-1.5">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">{r.author}: </span>
                      <span className="text-slate-600 dark:text-slate-300">{r.text}</span>
                    </div>
                  ))}
                </div>
              )}

              {!c.resolved && (
                <div className="flex gap-1 pt-1">
                  <input
                    value={replyDrafts[c.id] || ''}
                    onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (replyDrafts[c.id] || '').trim()) {
                        onReply(c.id, replyDrafts[c.id].trim());
                        setReplyDrafts((prev) => ({ ...prev, [c.id]: '' }));
                      }
                    }}
                    placeholder={lang === 'vi' ? 'Trả lời...' : 'Reply...'}
                    className="flex-1 px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = (replyDrafts[c.id] || '').trim();
                      if (!val) return;
                      onReply(c.id, val);
                      setReplyDrafts((prev) => ({ ...prev, [c.id]: '' }));
                    }}
                    className="px-2 py-1 rounded bg-blue-600 text-white text-[11px] font-medium"
                  >
                    Gửi
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </aside>
  );
};

// ===========================================================================
// A5. Captions & Automatic List of Figures / Tables Modal
// ===========================================================================
export const CaptionListModal: React.FC<{
  lang: AppLanguage;
  docHtml: string;
  onInsertHtml: (html: string) => void;
  onClose: () => void;
}> = ({ lang, docHtml, onInsertHtml, onClose }) => {
  const [captionType, setCaptionType] = useState<'figure' | 'table'>('figure');
  const [captionTitle, setCaptionTitle] = useState('');

  const scanned = useMemo(() => {
    if (typeof window === 'undefined') return { figures: [] as string[], tables: [] as string[] };
    const parser = new DOMParser();
    const doc = parser.parseFromString(docHtml, 'text/html');
    const figures: string[] = [];
    const tables: string[] = [];
    doc.querySelectorAll('.word-caption').forEach((el) => {
      const text = (el.textContent || '').trim();
      if (!text) return;
      if (el.getAttribute('data-caption-type') === 'table' || /^Bảng\s+\d/i.test(text)) {
        tables.push(text);
      } else {
        figures.push(text);
      }
    });
    return { figures, tables };
  }, [docHtml]);

  const nextNum = captionType === 'figure' ? scanned.figures.length + 1 : scanned.tables.length + 1;
  const prefix = captionType === 'figure' ? (lang === 'vi' ? 'Hình' : 'Figure') : lang === 'vi' ? 'Bảng' : 'Table';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <BookOpen className="w-4 h-4 text-blue-600" />
            <span>{lang === 'vi' ? 'Chú thích Hình/Bảng & Danh mục Tự động' : 'Captions & List of Figures/Tables'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
              1. {lang === 'vi' ? 'Chèn chú thích tự đánh số' : 'Insert Numbered Caption'}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCaptionType('figure')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg border ${
                  captionType === 'figure' ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                Hình ảnh ({scanned.figures.length} hiện có)
              </button>
              <button
                type="button"
                onClick={() => setCaptionType('table')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg border ${
                  captionType === 'table' ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                Bảng biểu ({scanned.tables.length} hiện có)
              </button>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-blue-700 dark:text-blue-300 whitespace-nowrap">
                {prefix} {nextNum}:
              </span>
              <input
                value={captionTitle}
                onChange={(e) => setCaptionTitle(e.target.value)}
                placeholder="VD: Biểu đồ tăng trưởng doanh thu Quý 1/2026"
                className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                const label = `${prefix} ${nextNum}: ${captionTitle.trim() || 'Mô tả nội dung'}`;
                onInsertHtml(`<p class="word-caption" data-caption-type="${captionType}"><strong>${prefix} ${nextNum}:</strong> ${label.replace(`${prefix} ${nextNum}: `, '')}</p><p></p>`);
                onClose();
              }}
              className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              Chèn chú thích “{prefix} {nextNum}”
            </button>
          </div>

          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
              2. {lang === 'vi' ? 'Chèn Danh mục Hình ảnh / Bảng biểu tự động' : 'Insert Automatic Lists'}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  const items = scanned.figures.length
                    ? scanned.figures.map((f) => `<li>${f}</li>`).join('')
                    : '<li><em>(Chưa có chú thích Hình nào trong tài liệu)</em></li>';
                  onInsertHtml(`<div class="word-callout"><strong>DANH MỤC HÌNH ẢNH</strong><ol style="margin-top:6px;">${items}</ol></div><p></p>`);
                  onClose();
                }}
                className="py-2 px-3 rounded-lg border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-blue-700 text-xs font-semibold"
              >
                + Chèn Danh mục Hình ({scanned.figures.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  const items = scanned.tables.length
                    ? scanned.tables.map((tb) => `<li>${tb}</li>`).join('')
                    : '<li><em>(Chưa có chú thích Bảng nào trong tài liệu)</em></li>';
                  onInsertHtml(`<div class="word-callout"><strong>DANH MỤC BẢNG BIỂU</strong><ol style="margin-top:6px;">${items}</ol></div><p></p>`);
                  onClose();
                }}
                className="py-2 px-3 rounded-lg border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold"
              >
                + Chèn Danh mục Bảng ({scanned.tables.length})
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// A6. Document Protection / Restrict Editing Modal
// ===========================================================================
export const DocumentProtectModal: React.FC<{
  lang: AppLanguage;
  protection?: WordProtectionConfig;
  onUpdateProtection: (next: WordProtectionConfig) => void;
  onClose: () => void;
}> = ({ lang, protection, onUpdateProtection, onClose }) => {
  const isLocked = protection && protection.mode !== 'none';
  const [mode, setMode] = useState<'readonly' | 'comment_only'>(
    protection?.mode === 'comment_only' ? 'comment_only' : 'readonly'
  );
  const [pwd, setPwd] = useState('');
  const [err, setErr] = useState('');

  const handleLock = async () => {
    const hash = pwd.trim() ? await hashPasswordSha256(pwd.trim()) : undefined;
    onUpdateProtection({ mode, passwordHash: hash, lockedBy: 'Chủ sở hữu tài liệu' });
    onClose();
  };

  const handleUnlock = async () => {
    if (protection?.passwordHash) {
      const h = await hashPasswordSha256(pwd.trim());
      if (h !== protection.passwordHash) {
        setErr(lang === 'vi' ? 'Mật khẩu mở khóa không đúng!' : 'Incorrect password!');
        return;
      }
    }
    onUpdateProtection({ mode: 'none' });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <ShieldCheck className="w-4 h-4 text-rose-600" />
            <span>{lang === 'vi' ? 'Bảo vệ Tài liệu & Khóa Chỉnh sửa' : 'Restrict Editing & Password Lock'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {isLocked ? (
            <div className="space-y-3">
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
                <Lock className="w-4 h-4 shrink-0" />
                <span>
                  Tài liệu đang bật chế độ:{' '}
                  <strong>{protection.mode === 'readonly' ? 'Chỉ xem (Read-Only)' : 'Chỉ bình luận (Comment-Only)'}</strong>
                </span>
              </div>
              {protection.passwordHash && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Nhập mật khẩu để mở khóa:</label>
                  <input
                    type="password"
                    value={pwd}
                    onChange={(e) => {
                      setPwd(e.target.value);
                      setErr('');
                    }}
                    placeholder="Nhập mật khẩu..."
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
              )}
              {err && <div className="text-xs text-red-600 font-medium">{err}</div>}
              <button
                type="button"
                onClick={handleUnlock}
                className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>Mở khóa chỉnh sửa ngay</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="text-xs text-slate-600 dark:text-slate-300">
                Chọn quyền giới hạn cho người xem tài liệu (chống sửa nhầm hợp đồng / văn bản đã chốt):
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMode('readonly')}
                  className={`p-3 rounded-xl border text-left ${
                    mode === 'readonly' ? 'border-rose-500 bg-rose-50/60 dark:bg-rose-950/40' : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div className="text-xs font-bold text-slate-900 dark:text-white">Chỉ xem (Read-Only)</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Khóa toàn bộ gõ chữ và sửa bảng.</div>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('comment_only')}
                  className={`p-3 rounded-xl border text-left ${
                    mode === 'comment_only' ? 'border-amber-500 bg-amber-50/60 dark:bg-amber-950/40' : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div className="text-xs font-bold text-slate-900 dark:text-white">Chỉ Bình luận</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Khóa nội dung, vẫn cho góp ý @mention.</div>
                </button>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1 flex items-center gap-1">
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Mật khẩu bảo vệ (tùy chọn — mã hóa SHA-256):</span>
                </label>
                <input
                  type="password"
                  value={pwd}
                  onChange={(e) => setPwd(e.target.value)}
                  placeholder="Để trống nếu chỉ muốn khóa nhanh không mật khẩu..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <button
                type="button"
                onClick={handleLock}
                className="w-full py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Kích hoạt Bảo vệ Tài liệu</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// A7. Quick Parts / Building Blocks Library Modal
// ===========================================================================
const BUILTIN_QUICK_PARTS: WordQuickPart[] = [
  {
    id: 'qp_bank',
    title: 'Thông tin Chuyển khoản Thanh toán',
    category: 'Tài chính',
    html: `<div class="word-callout"><strong>THÔNG TIN CHUYỂN KHOẢN THANH TOÁN</strong><br/>Đơn vị thụ hưởng: <strong>CÔNG TY CỔ PHẦN VINAOFFICE VIỆT NAM</strong><br/>Số tài khoản: <strong>1903 8888 9999 01</strong> — Ngân hàng TMCP Kỹ Thương (Techcombank) - CN TP.HCM<br/>Nội dung CK: <em>[Mã Hợp đồng] - [Tên Công ty] thanh toán đợt ...</em></div><p></p>`,
  },
  {
    id: 'qp_nda',
    title: 'Điều khoản Bảo mật Thông tin (NDA)',
    category: 'Pháp lý',
    html: `<h3>ĐIỀU KHOẢN BẢO MẬT THÔNG TIN (NDA)</h3><p>Hai Bên cam kết giữ bí mật tuyệt đối mọi thông tin kỹ thuật, dữ liệu khách hàng, báo giá và bí mật kinh doanh được trao đổi trong quá trình thực hiện Hợp đồng này theo quy định của Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân. Nghĩa vụ bảo mật có hiệu lực trong suốt thời hạn Hợp đồng và kéo dài <strong>03 (ba) năm</strong> sau khi chấm dứt Hợp đồng.</p>`,
  },
  {
    id: 'qp_payment',
    title: 'Điều khoản Thanh toán 3 đợt',
    category: 'Hợp đồng',
    html: `<h3>PHƯƠNG THỨC &amp; TIẾN ĐỘ THANH TOÁN</h3><table><thead><tr><th>Đợt</th><th>Mốc nghiệm thu</th><th>Tỷ lệ</th><th>Thời hạn</th></tr></thead><tbody><tr><td>Đợt 1</td><td>Ngay sau khi ký Hợp đồng</td><td>30%</td><td>Trong 05 ngày làm việc</td></tr><tr><td>Đợt 2</td><td>Hoàn thành bàn giao giai đoạn 1</td><td>40%</td><td>Trong 07 ngày làm việc</td></tr><tr><td>Đợt 3</td><td>Nghiệm thu tổng thể &amp; xuất hóa đơn VAT</td><td>30%</td><td>Trong 10 ngày làm việc</td></tr></tbody></table><p></p>`,
  },
  {
    id: 'qp_sign2',
    title: 'Khối Đại diện Bên A & Bên B ký tên',
    category: 'Hợp đồng',
    html: `<table><tbody><tr><td style="border:none;text-align:center;width:50%"><strong>ĐẠI DIỆN BÊN A</strong><br/><em>(Ký, ghi rõ họ tên và đóng dấu)</em><br/><br/><br/><br/><strong>............................................</strong></td><td style="border:none;text-align:center;width:50%"><strong>ĐẠI DIỆN BÊN B</strong><br/><em>(Ký, ghi rõ họ tên và đóng dấu)</em><br/><br/><br/><br/><strong>............................................</strong></td></tr></tbody></table><p></p>`,
  },
];

export const QuickPartsModal: React.FC<{
  lang: AppLanguage;
  customParts: WordQuickPart[];
  selectedText: string;
  onInsertHtml: (html: string) => void;
  onSaveCustomPart: (part: WordQuickPart) => void;
  onDeleteCustomPart: (id: string) => void;
  onClose: () => void;
}> = ({ lang, customParts, selectedText, onInsertHtml, onSaveCustomPart, onDeleteCustomPart, onClose }) => {
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Cá nhân');
  const [newBody, setNewBody] = useState(selectedText || '');

  const allParts = [...customParts, ...BUILTIN_QUICK_PARTS];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <Puzzle className="w-4 h-4 text-indigo-600" />
            <span>{lang === 'vi' ? 'Thư viện Quick Parts (Đoạn mẫu tái sử dụng)' : 'Quick Parts Building Blocks'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          <div className="p-3.5 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900 space-y-2">
            <div className="text-xs font-semibold text-indigo-800 dark:text-indigo-200 flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              <span>Lưu đoạn văn bản mới vào kho Quick Parts</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Tên khối mẫu (VD: Địa chỉ công ty)..."
                className="sm:col-span-2 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
              <input
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder="Danh mục..."
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <textarea
              rows={2}
              value={newBody}
              onChange={(e) => setNewBody(e.target.value)}
              placeholder="Nội dung đoạn mẫu (tự điền từ đoạn bạn đang bôi đen)..."
              className="w-full p-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <button
              type="button"
              disabled={!newTitle.trim() || !newBody.trim()}
              onClick={() => {
                onSaveCustomPart({
                  id: `qp_custom_${Date.now()}`,
                  title: newTitle.trim(),
                  category: newCategory.trim() || 'Cá nhân',
                  html: `<p>${newBody.trim().replace(/\n/g, '<br/>')}</p>`,
                });
                setNewTitle('');
                setNewBody('');
              }}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold"
            >
              Lưu vào Kho Quick Parts
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {allParts.map((part) => {
              const isCustom = part.id.startsWith('qp_custom_');
              return (
                <div
                  key={part.id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-400 flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">{part.title}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                        {part.category}
                      </span>
                    </div>
                    <div
                      className="mt-1.5 text-[11px] text-slate-500 line-clamp-3"
                      dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(part.html) }}
                    />
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        onInsertHtml(part.html);
                        onClose();
                      }}
                      className="px-3 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold"
                    >
                      Chèn ngay
                    </button>
                    {isCustom && (
                      <button
                        type="button"
                        onClick={() => onDeleteCustomPart(part.id)}
                        className="p-1 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// A8. Cover Page Gallery Modal (6 Professional Printable Templates)
// ===========================================================================
const COVER_TEMPLATES = [
  { id: 'modern_corp', name: 'Báo cáo Doanh nghiệp Hiện đại', accent: '#1d4ed8', bg: '#eff6ff' },
  { id: 'academic_thesis', name: 'Luận văn / Báo cáo Học thuật', accent: '#0f172a', bg: '#ffffff' },
  { id: 'legal_contract', name: 'Hợp đồng Pháp lý Trang trọng', accent: '#991b1b', bg: '#fef2f2' },
  { id: 'creative_proposal', name: 'Đề xuất Dự án Sáng tạo', accent: '#7c3aed', bg: '#f5f3ff' },
  { id: 'finance_report', name: 'Báo cáo Tài chính Quý / Năm', accent: '#047857', bg: '#ecfdf5' },
  { id: 'company_profile', name: 'Hồ sơ Năng lực (Company Profile)', accent: '#c2410c', bg: '#fff7ed' },
] as const;

type CoverId = (typeof COVER_TEMPLATES)[number]['id'];

function buildCoverPageHtml(
  tpl: CoverId,
  meta: { title: string; subtitle: string; org: string; author: string; date: string }
): string {
  const t = COVER_TEMPLATES.find((x) => x.id === tpl) || COVER_TEMPLATES[0];
  if (tpl === 'academic_thesis') {
    return `<div class="word-cover-page" style="border:3px double #1e293b;padding:42px 32px;text-align:center;min-height:760px;">
      <p style="font-size:13px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#334155;">${meta.org}</p>
      <div style="width:120px;height:2px;background:#0f172a;margin:14px auto 70px;"></div>
      <p style="font-size:13px;letter-spacing:2px;color:#475569;text-transform:uppercase;">BÁO CÁO CHUYÊN ĐỀ / LUẬN VĂN</p>
      <h1 style="font-size:28px;color:#0f172a;margin:20px 0 14px;text-transform:uppercase;">${meta.title}</h1>
      <p style="font-size:15px;color:#475569;font-style:italic;margin-bottom:90px;">${meta.subtitle}</p>
      <div style="text-align:left;max-width:360px;margin:0 auto 80px;font-size:14px;line-height:1.9;">
        <div><strong>Người thực hiện:</strong> ${meta.author}</div>
        <div><strong>Đơn vị công tác:</strong> ${meta.org}</div>
      </div>
      <p style="font-size:13px;font-weight:600;color:#334155;">${meta.date}</p>
    </div><div class="word-page-break"></div><p></p>`;
  }

  return `<div class="word-cover-page" style="border-left:10px solid ${t.accent};background:${t.bg};padding:52px 36px;min-height:760px;">
    <div style="font-size:12px;font-weight:700;letter-spacing:2px;color:${t.accent};text-transform:uppercase;margin-bottom:40px;">${meta.org}</div>
    <h1 style="font-size:32px;font-weight:800;color:#0f172a;line-height:1.2;margin-bottom:16px;">${meta.title}</h1>
    <p style="font-size:16px;color:#475569;line-height:1.6;margin-bottom:48px;">${meta.subtitle}</p>
    <div style="width:90px;height:4px;background:${t.accent};margin-bottom:140px;"></div>
    <table style="border:none;"><tbody><tr>
      <td style="border:none;padding:4px 0;color:#334155;font-size:13px;"><strong>Người lập:</strong> ${meta.author}</td>
      <td style="border:none;padding:4px 0;text-align:right;color:#334155;font-size:13px;"><strong>Ngày ban hành:</strong> ${meta.date}</td>
    </tr></tbody></table>
  </div><div class="word-page-break"></div><p></p>`;
}

export const CoverPageGalleryModal: React.FC<{
  lang: AppLanguage;
  docTitle: string;
  onInsertCover: (html: string) => void;
  onClose: () => void;
}> = ({ lang, docTitle, onInsertCover, onClose }) => {
  const [selected, setSelected] = useState<CoverId>('modern_corp');
  const [title, setTitle] = useState(docTitle || 'BÁO CÁO CHIẾN LƯỢC KINH DOANH 2026');
  const [subtitle, setSubtitle] = useState('Phân tích kết quả vận hành, chỉ số tăng trưởng và kế hoạch chuyển đổi số');
  const [org, setOrg] = useState('CÔNG TY CỔ PHẦN VINAOFFICE VIỆT NAM');
  const [author, setAuthor] = useState('Ban Điều hành & Phòng Kế hoạch');
  const [date, setDate] = useState(`TP. Hồ Chí Minh, ${new Date().toLocaleDateString('vi-VN')}`);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-3xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <LayoutTemplate className="w-4 h-4 text-blue-600" />
            <span>{lang === 'vi' ? 'Thư viện Trang bìa Chuyên nghiệp (6 Mẫu)' : 'Cover Page Gallery (6 Templates)'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5 max-h-[75vh] overflow-y-auto">
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">Chọn phong cách trang bìa:</div>
            <div className="grid grid-cols-2 gap-2">
              {COVER_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelected(tpl.id)}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    selected === tpl.id
                      ? 'border-blue-600 ring-2 ring-blue-500/20 bg-blue-50/40 dark:bg-blue-950/30'
                      : 'border-slate-200 dark:border-slate-700 hover:border-slate-400'
                  }`}
                >
                  <div className="h-2.5 w-12 rounded-full mb-2" style={{ backgroundColor: tpl.accent }} />
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-snug">{tpl.name}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">Tùy chỉnh nội dung trang bìa:</div>
            <input value={org} onChange={(e) => setOrg(e.target.value)} placeholder="Tên tổ chức / Công ty" className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Tiêu đề chính" className="w-full px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <textarea rows={2} value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder="Tiêu đề phụ / Tóm tắt" className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <input value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="Tác giả / Phòng ban" className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <input value={date} onChange={(e) => setDate(e.target.value)} placeholder="Địa danh, ngày tháng" className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2 bg-slate-50 dark:bg-slate-900">
          <button type="button" onClick={onClose} className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium">
            Hủy
          </button>
          <button
            type="button"
            onClick={() => {
              onInsertCover(buildCoverPageHtml(selected, { title, subtitle, org, author, date }));
              onClose();
            }}
            className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
          >
            Chèn Trang bìa lên đầu tài liệu
          </button>
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// A9. Convert Text -> Editable Table Modal
// ===========================================================================
export const TextToTableModal: React.FC<{
  lang: AppLanguage;
  initialText: string;
  onInsertTableHtml: (html: string) => void;
  onClose: () => void;
}> = ({ lang, initialText, onInsertTableHtml, onClose }) => {
  const [rawText, setRawText] = useState(
    initialText.trim() ||
      'Hạng mục, Số lượng, Đơn giá, Thành tiền\nThiết kế giao diện, 1, 15000000, 15000000\nPhát triển tính năng, 2, 20000000, 40000000'
  );
  const [delimiter, setDelimiter] = useState<',' | '\t' | ';' | '|'>(',');
  const [hasHeader, setHasHeader] = useState(true);

  const parsedRows = useMemo(() => {
    return rawText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => line.split(delimiter).map((c) => c.trim()));
  }, [rawText, delimiter]);

  const maxCols = Math.max(1, ...parsedRows.map((r) => r.length));

  const buildHtml = () => {
    if (parsedRows.length === 0) return '';
    const headRow = hasHeader ? parsedRows[0] : null;
    const bodyRows = hasHeader ? parsedRows.slice(1) : parsedRows;
    const thead = headRow
      ? `<thead><tr>${Array.from({ length: maxCols }, (_, i) => `<th>${(headRow[i] || `Cột ${i + 1}`).replace(/</g, '&lt;')}</th>`).join('')}</tr></thead>`
      : '';
    const tbody = `<tbody>${bodyRows
      .map(
        (r) =>
          `<tr>${Array.from({ length: maxCols }, (_, i) => `<td>${(r[i] || '&nbsp;').replace(/</g, '&lt;')}</td>`).join('')}</tr>`
      )
      .join('')}</tbody>`;
    return `<table>${thead}${tbody}</table><p><br/></p>`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <Table2 className="w-4 h-4 text-blue-600" />
            <span>{lang === 'vi' ? 'Chuyển Văn bản thành Bảng chỉnh sửa được' : 'Convert Text to Editable Table'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium text-slate-600">Ký tự tách cột:</span>
            {(
              [
                { k: ',', label: 'Dấu phẩy (,)' },
                { k: '\t', label: 'Tab' },
                { k: ';', label: 'Chấm phẩy (;)' },
                { k: '|', label: 'Dấu gạch (|)' },
              ] as const
            ).map((d) => (
              <button
                key={d.k}
                type="button"
                onClick={() => setDelimiter(d.k)}
                className={`px-2.5 py-1 rounded border font-medium ${
                  delimiter === d.k ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                {d.label}
              </button>
            ))}
            <label className="ml-auto flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={hasHeader} onChange={(e) => setHasHeader(e.target.checked)} className="accent-blue-600" />
              <span>Dòng 1 là tiêu đề</span>
            </label>
          </div>

          <textarea
            rows={5}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            className="w-full p-2.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />

          <div className="text-[11px] text-slate-500">
            Sẽ tạo bảng <strong>{parsedRows.length} hàng × {maxCols} cột</strong> có thể bấm trực tiếp vào từng ô để chỉnh sửa.
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2 bg-slate-50 dark:bg-slate-900">
          <button type="button" onClick={onClose} className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium">
            Hủy
          </button>
          <button
            type="button"
            disabled={parsedRows.length === 0}
            onClick={() => {
              onInsertTableHtml(buildHtml());
              onClose();
            }}
            className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold"
          >
            Chuyển thành Bảng ngay
          </button>
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// A10. AI 1-Click Word -> PowerPoint Slide Deck Modal
// ===========================================================================
interface AiGeneratedSlide {
  layout: 'title' | 'bullets' | 'two-column' | 'kpi' | 'quote';
  title: string;
  subtitle?: string;
  bullets: string[];
  rightColumnTitle?: string;
  rightColumnBullets?: string[];
  kpiValue?: string;
  kpiLabel?: string;
  speakerNotes: string;
}

function buildPptPayloadFromAi(
  slidesData: AiGeneratedSlide[],
  theme: SlideThemeId
): PptPayload {
  const slides: SlideItem[] = slidesData.map((s, idx) => {
    const id = `sl_${Date.now()}_${idx}`;
    const elements: SlideElement[] = [];

    if (s.layout === 'title') {
      elements.push(
        { id: `${id}_h`, type: 'heading', x: 8, y: 26, w: 84, h: 24, content: s.title, fontSize: 38, bold: true, align: 'center' },
        { id: `${id}_s`, type: 'text', x: 14, y: 54, w: 72, h: 18, content: s.subtitle || s.bullets.join(' · '), fontSize: 18, align: 'center' }
      );
    } else if (s.layout === 'kpi') {
      elements.push(
        { id: `${id}_h`, type: 'heading', x: 6, y: 8, w: 88, h: 14, content: s.title, fontSize: 28, bold: true },
        { id: `${id}_k`, type: 'kpi', x: 8, y: 28, w: 36, h: 46, content: s.kpiValue || '100%', subContent: s.kpiLabel || 'Chỉ số trọng tâm', fontSize: 40, bold: true, align: 'center' },
        { id: `${id}_b`, type: 'bullets', x: 48, y: 28, w: 46, h: 58, content: (s.bullets || []).join('\n'), fontSize: 17 }
      );
    } else if (s.layout === 'two-column') {
      elements.push(
        { id: `${id}_h`, type: 'heading', x: 6, y: 8, w: 88, h: 14, content: s.title, fontSize: 28, bold: true },
        { id: `${id}_l`, type: 'bullets', x: 6, y: 26, w: 42, h: 60, content: (s.bullets || []).join('\n'), fontSize: 16 },
        { id: `${id}_r`, type: 'bullets', x: 52, y: 26, w: 42, h: 60, content: [s.rightColumnTitle, ...(s.rightColumnBullets || [])].filter(Boolean).join('\n'), fontSize: 16 }
      );
    } else if (s.layout === 'quote') {
      elements.push(
        { id: `${id}_q`, type: 'heading', x: 10, y: 28, w: 80, h: 32, content: `“${s.title}”`, fontSize: 28, bold: true, align: 'center' },
        { id: `${id}_a`, type: 'text', x: 16, y: 64, w: 68, h: 14, content: s.subtitle || (s.bullets[0] || ''), fontSize: 16, align: 'center' }
      );
    } else {
      elements.push(
        { id: `${id}_h`, type: 'heading', x: 6, y: 8, w: 88, h: 14, content: s.title, fontSize: 28, bold: true },
        { id: `${id}_b`, type: 'bullets', x: 8, y: 26, w: 84, h: 62, content: (s.bullets || []).join('\n'), fontSize: 18 }
      );
    }

    return {
      id,
      title: s.title,
      layout: s.layout,
      speakerNotes: s.speakerNotes || '',
      elements,
    };
  });

  return {
    theme,
    transition: 'fade',
    slides,
    activeSlideIndex: 0,
  };
}

export const WordToSlidesModal: React.FC<{
  lang: AppLanguage;
  docTitle: string;
  docHtml: string;
  onCreatePptDeck: (deckTitle: string, payload: PptPayload) => void;
  onClose: () => void;
}> = ({ lang, docTitle, docHtml, onCreatePptDeck, onClose }) => {
  const [slideCount, setSlideCount] = useState(6);
  const [theme, setTheme] = useState<SlideThemeId>('navy');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<{ deckTitle: string; slides: AiGeneratedSlide[] } | null>(null);

  const handleGenerate = async () => {
    setLoading(true);
    setError('');
    try {
      const data = localWordToSlides(docTitle, docHtml, slideCount, lang === 'en' ? 'en' : 'vi');
      setPreview(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Lỗi chuyển đổi sang VinaSlide');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <Presentation className="w-4 h-4 text-orange-600" />
            <span>{lang === 'vi' ? 'AI Chuyển VinaDoc → Bộ Slide VinaSlide (1-Click)' : 'AI VinaDoc to VinaSlide Deck'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Số lượng Slide (4–8):</label>
              <input
                type="number"
                min={4}
                max={8}
                value={slideCount}
                onChange={(e) => setSlideCount(Math.min(8, Math.max(4, Number(e.target.value) || 6)))}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Chủ đề thiết kế Slide:</label>
              <select
                value={theme}
                onChange={(e) => setTheme(e.target.value as SlideThemeId)}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="navy">Xanh Doanh nghiệp (Navy)</option>
                <option value="emerald">Xanh Tài chính (Emerald)</option>
                <option value="minimal">Tối giản Trắng (Minimal)</option>
                <option value="midnight">Đêm Công nghệ (Midnight)</option>
                <option value="terracotta">Đất nung Sáng tạo (Terracotta)</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleGenerate}
            className="w-full py-2.5 rounded-lg bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-2"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{loading ? 'AI đang tóm tắt tài liệu & thiết kế Slide...' : 'Tạo bộ Slide từ tài liệu Word này'}</span>
          </button>

          {error && <div className="p-2.5 rounded-lg bg-red-50 text-red-700 text-xs">{error}</div>}

          {preview && (
            <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                Bản xem trước: {preview.deckTitle} ({preview.slides.length} slide)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {preview.slides.map((s, i) => (
                  <div key={i} className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60">
                    <div className="text-[10px] font-bold uppercase text-orange-600 mb-0.5">
                      Slide {i + 1} · {s.layout}
                    </div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">{s.title}</div>
                    <ul className="mt-1 space-y-0.5 text-[11px] text-slate-600 dark:text-slate-300 list-disc pl-4">
                      {(s.bullets || []).slice(0, 3).map((b, bi) => (
                        <li key={bi}>{b}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2 bg-slate-50 dark:bg-slate-900">
          <button type="button" onClick={onClose} className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium">
            Đóng
          </button>
          {preview && (
            <button
              type="button"
              onClick={() => {
                const payload = buildPptPayloadFromAi(preview.slides, theme);
                onCreatePptDeck(preview.deckTitle || `${docTitle} - Slides`, payload);
                onClose();
              }}
              className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Mở ngay trong VinaOffice PowerPoint</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// Keep unused icon imports clean if needed
export const WORD_PRO_ICONS = { FileSpreadsheet, ListOrdered };
