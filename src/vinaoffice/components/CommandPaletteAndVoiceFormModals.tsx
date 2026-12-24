import { memberAuthFetch } from '../../utils/memberAuth';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Command,
  FileSpreadsheet,
  FileText,
  Loader2,
  Mic,
  MicOff,
  Presentation,
  Search,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import type { AppLanguage, DocType, OfficeDocument, WordPayload } from '../types';

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function vndToWords(amount: number): string {
  const n = Math.floor(Math.abs(amount || 0));
  if (n === 0) return 'Không đồng';
  const digits = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
  const units = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ'];
  const readTriple = (num: number, full: boolean): string => {
    const h = Math.floor(num / 100);
    const t = Math.floor((num % 100) / 10);
    const o = num % 10;
    let out = '';
    if (h > 0 || full) {
      out += `${digits[h]} trăm `;
      if (t === 0 && o > 0) out += 'lẻ ';
    }
    if (t > 1) {
      out += `${digits[t]} mươi `;
      if (o === 1) out += 'mốt';
      else if (o === 5) out += 'lăm';
      else if (o > 0) out += digits[o];
    } else if (t === 1) {
      out += 'mười ';
      if (o === 5) out += 'lăm';
      else if (o > 0) out += digits[o];
    } else if (o > 0) {
      out += digits[o];
    }
    return out.trim();
  };
  const groups: number[] = [];
  let tmp = n;
  while (tmp > 0) {
    groups.push(tmp % 1000);
    tmp = Math.floor(tmp / 1000);
  }
  const parts: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    if (groups[i] > 0) parts.push(`${readTriple(groups[i], i < groups.length - 1)} ${units[i] || ''}`.trim());
  }
  const res = parts.join(' ').replace(/\s+/g, ' ').trim();
  return `${res.charAt(0).toUpperCase()}${res.slice(1)} đồng chẵn`;
}

// ============================================================================
// 1. GLOBAL COMMAND PALETTE (CTRL + K) — 0đ INSTANT KEYBOARD NAVIGATION
// ============================================================================
export interface CommandActionItem {
  id: string;
  group: 'create' | 'tools' | 'navigation' | 'settings';
  label: string;
  keywords: string;
  subtitle?: string;
  onRun: () => void;
}

export const GlobalCommandPaletteModal: React.FC<{
  lang: AppLanguage;
  docs: OfficeDocument[];
  actions: CommandActionItem[];
  onOpenDoc: (docId: string) => void;
  onClose: () => void;
}> = ({ lang, docs, actions, onOpenDoc, onClose }) => {
  const isVi = lang === 'vi';
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchedActions = actions
      .filter((a) => !q || `${a.label} ${a.keywords} ${a.subtitle || ''}`.toLowerCase().includes(q))
      .map((a) => ({
        kind: 'action' as const,
        id: a.id,
        title: a.label,
        subtitle: a.subtitle || '',
        group: a.group,
        docType: undefined as DocType | undefined,
        run: () => {
          onClose();
          a.onRun();
        },
      }));

    const findDeepSnippet = (doc: OfficeDocument, needle: string): string | null => {
      if (!needle || needle.length < 2) return null;
      try {
        if (doc.type === 'word') {
          const wp = doc.payload as WordPayload;
          const plain = (wp?.html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
          const idx = plain.toLowerCase().indexOf(needle);
          if (idx >= 0) {
            const start = Math.max(0, idx - 26);
            const end = Math.min(plain.length, idx + needle.length + 46);
            return `…${plain.slice(start, end)}…`;
          }
        } else if (doc.type === 'excel') {
          const ep = doc.payload as { sheets?: { name: string; cells: Record<string, string> }[] };
          for (const sh of ep?.sheets || []) {
            for (const [cellKey, val] of Object.entries(sh.cells || {})) {
              if (String(val || '').toLowerCase().includes(needle)) {
                return `${sh.name} · Ô ${cellKey}: ${String(val).slice(0, 48)}`;
              }
            }
          }
        } else if (doc.type === 'ppt') {
          const pp = doc.payload as {
            slides?: { title: string; speakerNotes?: string; elements?: { content?: string; subContent?: string }[] }[];
          };
          const slides = pp?.slides || [];
          for (let i = 0; i < slides.length; i++) {
            const sl = slides[i];
            const hay = `${sl.title || ''} ${sl.speakerNotes || ''} ${(sl.elements || [])
              .map((e) => `${e.content || ''} ${e.subContent || ''}`)
              .join(' ')}`;
            const idx = hay.toLowerCase().indexOf(needle);
            if (idx >= 0) {
              const start = Math.max(0, idx - 20);
              return `Slide ${i + 1}: …${hay.slice(start, start + 60).trim()}…`;
            }
          }
        }
      } catch {
        // ignore malformed payload
      }
      return null;
    };

    const matchedDocs = docs
      .map((d) => {
        const metaHit = !q || `${d.title} ${d.folder}`.toLowerCase().includes(q);
        const snippet = q ? findDeepSnippet(d, q) : null;
        if (!metaHit && !snippet) return null;
        const typeLabel = d.type === 'word' ? 'VinaDoc' : d.type === 'excel' ? 'VinaSheet' : 'VinaSlide';
        return {
          kind: 'doc' as const,
          id: `doc_${d.id}`,
          title: d.title,
          subtitle: snippet ? `${typeLabel} · Khớp nội dung: ${snippet}` : `${typeLabel} · ${d.folder}`,
          group: 'docs' as const,
          docType: d.type,
          run: () => {
            onClose();
            onOpenDoc(d.id);
          },
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .slice(0, 10);

    return [...matchedActions.slice(0, 12), ...matchedDocs];
  }, [actions, docs, query, onClose, onOpenDoc]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => (results.length > 0 ? (i + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => (results.length > 0 ? (i - 1 + results.length) % results.length : 0));
    } else if (e.key === 'Enter' && results[activeIdx]) {
      e.preventDefault();
      results[activeIdx].run();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/55 backdrop-blur-xs flex items-start justify-center pt-[10vh] p-3"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-4.5 h-4.5 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isVi
                ? 'Gõ tên tài liệu, công cụ (VD: CCCD, VAT, PDF, Lương, Song ngữ, Slide)...'
                : 'Search documents, tools (CCCD, VAT, PDF, Salary, Bilingual, Slide)...'
            }
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
          />
          <kbd className="px-1.5 py-0.5 text-[10px] font-mono text-slate-500 border border-slate-200 dark:border-slate-700 rounded">
            ESC
          </kbd>
        </div>

        <div className="max-h-[58vh] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
          {results.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              {isVi ? 'Không tìm thấy lệnh hoặc tài liệu khớp từ khóa.' : 'No matching commands or documents.'}
            </div>
          ) : (
            results.map((item, idx) => {
              const selected = idx === activeIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={item.run}
                  className={`w-full text-left px-4 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                    selected
                      ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-900 dark:text-blue-100'
                      : 'text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                      {item.docType === 'word' ? (
                        <FileText className="w-3.5 h-3.5 text-blue-600" />
                      ) : item.docType === 'excel' ? (
                        <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                      ) : item.docType === 'ppt' ? (
                        <Presentation className="w-3.5 h-3.5 text-orange-600" />
                      ) : (
                        <Command className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{item.title}</div>
                      {item.subtitle && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{item.subtitle}</div>
                      )}
                    </div>
                  </div>
                  <ArrowRight className={`w-3.5 h-3.5 shrink-0 ${selected ? 'text-blue-600' : 'text-slate-300'}`} />
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
          <span>↑↓ {isVi ? 'Di chuyển' : 'Navigate'} · Enter {isVi ? 'Thực thi' : 'Run'}</span>
          <span>{isVi ? 'Phím tắt toàn hệ thống: Ctrl + K (0đ)' : 'Global Shortcut: Ctrl + K'}</span>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. VOICE-TO-FORM STUDIO (NÓI 1 CÂU → RA NGUYÊN VĂN BẢN CHUẨN NĐ 30)
// ============================================================================
interface ParsedOfficeForm {
  formType: 'advance' | 'payment' | 'leave' | 'proposal' | 'dispatch';
  docTitle: string;
  requesterName: string;
  department: string;
  recipient: string;
  amountVnd: number;
  dateRangeOrDeadline: string;
  purpose: string;
}

function parseVietnameseMoney(text: string): number {
  const lower = text.toLowerCase();
  // e.g. "4 triệu 8" / "15 triệu 500" / "15 triệu"
  const trieuHalf = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:triệu|tr)\s*(\d{1,3})?/i);
  if (trieuHalf) {
    const base = parseFloat(trieuHalf[1].replace(',', '.')) * 1_000_000;
    let extra = 0;
    if (trieuHalf[2]) {
      const d = trieuHalf[2];
      if (d.length === 1) extra = Number(d) * 100_000;
      else if (d.length === 2) extra = Number(d) * 10_000;
      else extra = Number(d) * 1_000;
    }
    return Math.round(base + extra);
  }
  const tyMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*tỷ/i);
  if (tyMatch) return Math.round(parseFloat(tyMatch[1].replace(',', '.')) * 1_000_000_000);
  const nghinMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:nghìn|ngàn|k)\b/i);
  if (nghinMatch) return Math.round(parseFloat(nghinMatch[1].replace(',', '.')) * 1_000);
  const rawVnd = lower.match(/(\d{1,3}(?:[.,]\d{3})+)\s*(?:đồng|vnđ|vnd|đ)?/);
  if (rawVnd) return Number(rawVnd[1].replace(/[.,]/g, '')) || 0;
  return 0;
}

function parseVoiceToFormLocally(transcript: string): ParsedOfficeForm {
  const t = transcript.trim();
  const lower = t.toLowerCase();

  let formType: ParsedOfficeForm['formType'] = 'proposal';
  if (/tạm ứng/i.test(lower)) formType = 'advance';
  else if (/thanh toán|hoàn tiền|chi phí|vé máy bay/i.test(lower)) formType = 'payment';
  else if (/nghỉ phép|xin nghỉ|nghỉ việc riêng/i.test(lower)) formType = 'leave';
  else if (/công văn|thông báo/i.test(lower)) formType = 'dispatch';

  const deptMatch = t.match(/(phòng\s+[^,.;\n]{2,32}|bộ phận\s+[^,.;\n]{2,32}|ban\s+[^,.;\n]{2,32})/i);
  const dateMatch = t.match(/(?:trước|ngày|từ ngày|đến ngày|hạn)\s+[^,.;\n]{3,32}/i);
  const amountVnd = parseVietnameseMoney(t);

  const titleMap: Record<ParsedOfficeForm['formType'], string> = {
    advance: 'Giấy đề nghị tạm ứng',
    payment: 'Giấy đề nghị thanh toán',
    leave: 'Đơn xin nghỉ phép',
    proposal: 'Tờ trình đề xuất công việc',
    dispatch: 'Công văn thông báo',
  };

  return {
    formType,
    docTitle: titleMap[formType],
    requesterName: 'Nguyễn Minh Tuấn',
    department: deptMatch ? deptMatch[1].trim() : 'Phòng Kinh doanh',
    recipient: formType === 'leave' ? 'Ban Giám đốc & Phòng Nhân sự' : 'Ban Giám đốc & Phòng Kế toán',
    amountVnd,
    dateRangeOrDeadline: dateMatch ? dateMatch[0].trim() : `Ngày ${new Date().toLocaleDateString('vi-VN')}`,
    purpose: t,
  };
}

export const VoiceToFormModal: React.FC<{
  lang: AppLanguage;
  onClose: () => void;
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
}> = ({ lang, onClose, onCreateWordDoc }) => {
  const isVi = lang === 'vi';
  const [transcript, setTranscript] = useState(
    'Lập giấy đề nghị tạm ứng 15 triệu cho chuyến công tác khảo sát khách hàng tại Đà Nẵng, phòng Kinh doanh, hoàn ứng trước ngày 30/05/2026.'
  );
  const [listening, setListening] = useState(false);
  const [loadingAi, setLoadingAi] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<ParsedOfficeForm>(() =>
    parseVoiceToFormLocally(
      'Lập giấy đề nghị tạm ứng 15 triệu cho chuyến công tác khảo sát khách hàng tại Đà Nẵng, phòng Kinh doanh, hoàn ứng trước ngày 30/05/2026.'
    )
  );
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const toggleMic = async () => {
    if (listening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setListening(false);
      return;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setError(
        isVi
          ? 'Trình duyệt hiện tại không hỗ trợ Micro Web Speech API. Bạn hãy gõ trực tiếp 1 câu yêu cầu bên dưới nhé!'
          : 'Browser SpeechRecognition not supported. Type your request below.'
      );
      return;
    }
    setError(null);
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: true });
        s.getTracks().forEach((t) => t.stop());
      } catch {
        setError(
          isVi
            ? 'Vui lòng cấp quyền Microphone cho trình duyệt rồi bấm lại nút Micro nhé!'
            : 'Please allow Microphone access in your browser and try again.'
        );
        return;
      }
    }
    try {
      const rec = new SpeechRec();
      rec.lang = isVi ? 'vi-VN' : 'en-US';
      rec.continuous = true;
      rec.interimResults = true;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      rec.onresult = (event: any) => {
        let full = '';
        for (let i = 0; i < event.results.length; i++) {
          full += event.results[i][0].transcript;
        }
        setTranscript(full.trim());
        setForm(parseVoiceToFormLocally(full.trim()));
      };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      rec.onerror = (ev: any) => {
        const code = String(ev?.error || '');
        if (code === 'no-speech' || code === 'aborted') return;
        setListening(false);
        setError(
          isVi
            ? `Micro bị gián đoạn (${code}). Kiểm tra quyền Micro hoặc nhập tay bên dưới.`
            : `Microphone interrupted (${code}).`
        );
      };
      rec.onend = () => setListening(false);
      recognitionRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
      setError(isVi ? 'Không thể khởi động Micro trên trình duyệt này.' : 'Could not start microphone.');
    }
  };

  const handleInstantLocalParse = () => {
    setError(null);
    setForm(parseVoiceToFormLocally(transcript));
  };

  const handleAiParse = async () => {
    if (!transcript.trim()) return;
    setLoadingAi(true);
    setError(null);
    try {
      const res = await memberAuthFetch('/api/ai/voice-to-form', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript, formType: 'auto', language: lang }),
      });
      const raw = await res.text();
      let data: { error?: string; form?: Partial<ParsedOfficeForm> } = {};
      try {
        data = JSON.parse(raw);
      } catch {
        throw new Error('Máy chủ đang bận — bạn dùng nút "Bóc tách nhanh 0đ tại máy" nhé.');
      }
      if (!res.ok) throw new Error(data.error || 'Lỗi bóc tách biểu mẫu AI');
      if (data.form) {
        setForm((prev) => ({
          ...prev,
          ...data.form,
          formType: (['advance', 'payment', 'leave', 'proposal', 'dispatch'].includes(String(data.form?.formType))
            ? data.form?.formType
            : prev.formType) as ParsedOfficeForm['formType'],
        }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi phân tích AI');
    } finally {
      setLoadingAi(false);
    }
  };

  const handleGenerateDoc = () => {
    const now = new Date();
    const dateLine = `ngày ${now.getDate()} tháng ${now.getMonth() + 1} năm ${now.getFullYear()}`;
    const headingMap: Record<ParsedOfficeForm['formType'], string> = {
      advance: 'GIẤY ĐỀ NGHỊ TẠM ỨNG',
      payment: 'GIẤY ĐỀ NGHỊ THANH TOÁN',
      leave: 'ĐƠN XIN NGHỈ PHÉP',
      proposal: 'TỜ TRÌNH ĐỀ XUẤT',
      dispatch: 'CÔNG VĂN THÔNG BÁO',
    };
    const moneyRow =
      form.amountVnd > 0
        ? `<p><strong>Số tiền đề nghị:</strong> ${new Intl.NumberFormat('vi-VN').format(form.amountVnd)} VNĐ <em>(Bằng chữ: ${escapeHtml(vndToWords(form.amountVnd))})</em></p>`
        : '';

    const html = `
      <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
        <tr>
          <td style="width:45%;text-align:center;vertical-align:top;">
            <strong>${escapeHtml(form.department.toUpperCase())}</strong><br/>
            <span>Số: ....../${now.getFullYear()}</span>
          </td>
          <td style="width:55%;text-align:center;vertical-align:top;">
            <strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/>
            <strong style="text-decoration:underline;">Độc lập - Tự do - Hạnh phúc</strong><br/>
            <em>TP. Hồ Chí Minh, ${dateLine}</em>
          </td>
        </tr>
      </table>
      <h1 style="text-align:center;">${headingMap[form.formType]}</h1>
      <p><strong>Kính gửi:</strong> ${escapeHtml(form.recipient)}</p>
      <p><strong>Người đề nghị:</strong> ${escapeHtml(form.requesterName)} — <strong>Đơn vị:</strong> ${escapeHtml(form.department)}</p>
      <p><strong>Nội dung / Lý do:</strong> ${escapeHtml(form.purpose)}</p>
      ${moneyRow}
      <p><strong>Thời hạn / Mốc thời gian:</strong> ${escapeHtml(form.dateRangeOrDeadline)}</p>
      <p>Kính trình Ban Lãnh đạo xem xét phê duyệt để triển khai thực hiện.</p>
      <table style="width:100%;border-collapse:collapse;margin-top:28px;">
        <tr>
          <td style="width:33%;text-align:center;"><strong>NGƯỜI ĐỀ NGHỊ</strong><br/><em>(Ký, ghi rõ họ tên)</em><br/><br/><br/><strong>${escapeHtml(form.requesterName)}</strong></td>
          <td style="width:33%;text-align:center;"><strong>TRƯỞNG BỘ PHẬN</strong><br/><em>(Ký xác nhận)</em><br/><br/><br/>&nbsp;</td>
          <td style="width:34%;text-align:center;"><strong>BAN GIÁM ĐỐC DUYỆT</strong><br/><em>(Ký, đóng dấu)</em><br/><br/><br/>&nbsp;</td>
        </tr>
      </table>
    `;

    onCreateWordDoc(
      form.docTitle || headingMap[form.formType],
      { html, fontFamily: 'Times New Roman', pageSize: 'A4', margins: 'vn_official', zoom: 100 },
      'Biểu mẫu Hành chính'
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <Mic className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'Điền Biểu mẫu bằng Giọng nói (Nói 1 câu → ra văn bản NĐ 30)' : 'Voice-to-Form Instant Document Generator'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi
                  ? 'Bấm micro nói tự nhiên hoặc gõ 1 câu — tự tách số tiền thành chữ, phòng ban, thời hạn và điền vào mẫu chuẩn.'
                  : 'Speak or type a single sentence to populate a formatted office document automatically.'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0 overflow-hidden">
          {/* Left: Voice / Sentence Input */}
          <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3 overflow-y-auto">
            <button
              type="button"
              onClick={toggleMic}
              className={`w-full py-3.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors ${
                listening
                  ? 'bg-rose-600 text-white'
                  : 'bg-slate-900 dark:bg-rose-600 hover:bg-slate-800 dark:hover:bg-rose-700 text-white'
              }`}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              {listening
                ? isVi
                  ? 'Đang nghe giọng nói... (Bấm để dừng)'
                  : 'Listening... (Click to stop)'
                : isVi
                  ? 'Bấm Micro nói yêu cầu (0đ — Tiếng Việt)'
                  : 'Start Voice Dictation (Free)'}
            </button>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-600 dark:text-slate-400">
                  {isVi ? 'Nội dung nói / yêu cầu 1 câu' : 'Spoken / Typed Request'}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const s = 'Làm giấy đề nghị thanh toán 4 triệu 8 tiền vé máy bay đi Hà Nội cho phòng Hành chính ngày 20/05/2026.';
                      setTranscript(s);
                      setForm(parseVoiceToFormLocally(s));
                    }}
                    className="text-blue-600 hover:underline font-semibold"
                  >
                    Mẫu Thanh toán
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const s = 'Viết đơn xin nghỉ phép 2 ngày từ 22/05 đến 23/05/2026 vì lý do việc gia đình, phòng Kỹ thuật.';
                      setTranscript(s);
                      setForm(parseVoiceToFormLocally(s));
                    }}
                    className="text-blue-600 hover:underline font-semibold"
                  >
                    Mẫu Nghỉ phép
                  </button>
                </div>
              </div>
              <textarea
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                rows={6}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-xs leading-relaxed resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleInstantLocalParse}
                className="py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Wand2 className="w-3.5 h-3.5" />
                {isVi ? 'Bóc tách nhanh 0đ' : 'Instant Parse (0đ)'}
              </button>
              <button
                type="button"
                disabled={loadingAi}
                onClick={handleAiParse}
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                {loadingAi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-blue-600" />}
                {isVi ? 'Chuẩn hóa bằng AI' : 'Refine with AI'}
              </button>
            </div>

            {error && (
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          {/* Right: Structured Form Preview */}
          <div className="lg:col-span-7 p-4 sm:p-5 overflow-y-auto space-y-3 text-xs">
            <div className="font-bold text-slate-900 dark:text-white">
              {isVi ? 'Trường biểu mẫu đã điền tự động (có thể chỉnh sửa)' : 'Auto-Populated Form Fields'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-400">Loại văn bản</span>
                <select
                  value={form.formType}
                  onChange={(e) => setForm((p) => ({ ...p, formType: e.target.value as ParsedOfficeForm['formType'] }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="advance">Giấy đề nghị tạm ứng</option>
                  <option value="payment">Giấy đề nghị thanh toán</option>
                  <option value="leave">Đơn xin nghỉ phép</option>
                  <option value="proposal">Tờ trình đề xuất</option>
                  <option value="dispatch">Công văn thông báo</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-400">Tên file VinaDoc</span>
                <input
                  value={form.docTitle}
                  onChange={(e) => setForm((p) => ({ ...p, docTitle: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-400">Người đề nghị</span>
                <input
                  value={form.requesterName}
                  onChange={(e) => setForm((p) => ({ ...p, requesterName: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-400">Phòng ban</span>
                <input
                  value={form.department}
                  onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-400">Số tiền (VNĐ)</span>
                <input
                  type="number"
                  value={form.amountVnd}
                  onChange={(e) => setForm((p) => ({ ...p, amountVnd: Number(e.target.value) || 0 }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums"
                />
                {form.amountVnd > 0 && (
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                    Bằng chữ: {vndToWords(form.amountVnd)}
                  </div>
                )}
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-400">Thời hạn / Ngày thực hiện</span>
                <input
                  value={form.dateRangeOrDeadline}
                  onChange={(e) => setForm((p) => ({ ...p, dateRangeOrDeadline: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold text-slate-600 dark:text-slate-400">Kính gửi</span>
                <input
                  value={form.recipient}
                  onChange={(e) => setForm((p) => ({ ...p, recipient: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold text-slate-600 dark:text-slate-400">Nội dung / Lý do chi tiết</span>
                <textarea
                  value={form.purpose}
                  onChange={(e) => setForm((p) => ({ ...p, purpose: e.target.value }))}
                  rows={3}
                  className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </label>
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500">
            {isVi ? 'Chế độ Micro + Bóc tách cục bộ miễn phí 0đ · Xuất chuẩn NĐ 30.' : 'Free local voice + parser · Decree 30 output.'}
          </span>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300">
              {isVi ? 'Đóng' : 'Close'}
            </button>
            <button
              type="button"
              onClick={handleGenerateDoc}
              className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <FileText className="w-4 h-4" />
              {isVi ? 'Sinh văn bản ngay trong VinaDoc' : 'Create VinaDoc Now'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
