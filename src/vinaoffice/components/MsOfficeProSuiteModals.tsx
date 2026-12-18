import { sanitizeDocumentHtml } from '../utils/sanitizeHtml';
import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  BookMarked,
  Calculator,
  CalendarRange,
  Check,
  Copy,
  Download,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  Landmark,
  Languages,
  Plus,
  QrCode,
  Search,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import type { AppLanguage } from '../types';
import { numberToVietnameseWords } from '../utils/formulaEngine';

function formatVnd(n: number): string {
  return Math.round(Number(n) || 0).toLocaleString('vi-VN');
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ============================================================================
// 1. VIETNAMESE ENCODING CONVERTER (TCVN3 .VnTime / VNI-Windows <-> UNICODE)
// ============================================================================

const TCVN3_CHARS =
  'µ¸¶·¹¨»¾¼½Æ©ÇÊÈÉË®ÌÐÎÏÑªÒÕÓÔÖ×ÝØÜÞßãáâä«åèæçé¬êíëìîïóñòô­õøö÷ùúýûüþ¡¢§£¤¥¦';
const UNICODE_FOR_TCVN3 = [
  'à', 'á', 'ả', 'ã', 'ạ', 'ă', 'ằ', 'ắ', 'ẳ', 'ẵ', 'ặ', 'â', 'ầ', 'ấ', 'ẩ', 'ẫ', 'ậ',
  'đ', 'è', 'é', 'ẻ', 'ẽ', 'ẹ', 'ê', 'ề', 'ế', 'ể', 'ễ', 'ệ',
  'ì', 'í', 'ỉ', 'ĩ', 'ị',
  'ò', 'ó', 'ỏ', 'õ', 'ọ', 'ô', 'ồ', 'ố', 'ổ', 'ỗ', 'ộ', 'ơ', 'ờ', 'ớ', 'ở', 'ỡ', 'ợ',
  'ù', 'ú', 'ủ', 'ũ', 'ụ', 'ư', 'ừ', 'ứ', 'ử', 'ữ', 'ự',
  'ỳ', 'ý', 'ỷ', 'ỹ', 'ỵ',
  'Ă', 'Â', 'Đ', 'Ê', 'Ô', 'Ơ', 'Ư',
];

const VNI_PAIRS: [string, string][] = [
  // Multi-char sequences must come first (longest match)
  ['AÄ', 'Ặ'], ['aä', 'ặ'], ['AÉ', 'Ắ'], ['aé', 'ắ'], ['AÈ', 'Ằ'], ['aè', 'ằ'],
  ['AÚ', 'Ẳ'], ['aú', 'ẳ'], ['AÜ', 'Ẵ'], ['aü', 'ẵ'],
  ['AÄ', 'Ặ'], ['AÊ', 'Ă'], ['aê', 'ă'],
  ['AÁ', 'Ấ'], ['aá', 'ấ'], ['AÀ', 'Ầ'], ['aà', 'ầ'], ['AÅ', 'Ẩ'], ['aå', 'ẩ'],
  ['AÃ', 'Ẫ'], ['aã', 'ẫ'], ['AÄ', 'Ậ'], ['aä', 'ậ'], ['AÂ', 'Â'], ['aâ', 'â'],
  ['EÁ', 'Ế'], ['eá', 'ế'], ['EÀ', 'Ề'], ['eà', 'ề'], ['EÅ', 'Ể'], ['eå', 'ể'],
  ['EÃ', 'Ễ'], ['eã', 'ễ'], ['EÄ', 'Ệ'], ['eä', 'ệ'], ['EÂ', 'Ê'], ['eâ', 'ê'],
  ['OÁ', 'Ố'], ['oá', 'ố'], ['OÀ', 'Ồ'], ['oà', 'ồ'], ['OÅ', 'Ổ'], ['oå', 'ổ'],
  ['OÃ', 'Ỗ'], ['oã', 'ỗ'], ['OÄ', 'Ộ'], ['oä', 'ộ'], ['OÂ', 'Ô'], ['oâ', 'ô'],
  ['ÔÙ', 'Ớ'], ['ôù', 'ớ'], ['ÔØ', 'Ờ'], ['ôø', 'ờ'], ['ÔÛ', 'Ở'], ['ôû', 'ở'],
  ['ÔÕ', 'Ỡ'], ['ôõ', 'ỡ'], ['ÔÏ', 'Ợ'], ['ôï', 'ợ'],
  ['ÖÙ', 'Ứ'], ['öù', 'ứ'], ['ÖØ', 'Ừ'], ['öø', 'ừ'], ['ÖÛ', 'Ử'], ['öû', 'ử'],
  ['ÖÕ', 'Ữ'], ['öõ', 'ữ'], ['ÖÏ', 'Ự'], ['öï', 'ự'],
  ['AÙ', 'Á'], ['aù', 'á'], ['AØ', 'À'], ['aø', 'à'], ['AÛ', 'Ả'], ['aû', 'ả'],
  ['AÕ', 'Ã'], ['aõ', 'ã'], ['AÏ', 'Ạ'], ['aï', 'ạ'],
  ['EÙ', 'É'], ['eù', 'é'], ['EØ', 'È'], ['eø', 'è'], ['EÛ', 'Ẻ'], ['eû', 'ẻ'],
  ['EÕ', 'Ẽ'], ['eõ', 'ẽ'], ['EÏ', 'Ẹ'], ['eï', 'ẹ'],
  ['OÙ', 'Ó'], ['où', 'ó'], ['OØ', 'Ò'], ['oø', 'ò'], ['OÛ', 'Ỏ'], ['oû', 'ỏ'],
  ['OÕ', 'Õ'], ['oõ', 'õ'], ['OÏ', 'Ọ'], ['oï', 'ọ'],
  ['UÙ', 'Ú'], ['uù', 'ú'], ['UØ', 'Ù'], ['uø', 'ù'], ['UÛ', 'Ủ'], ['uû', 'ủ'],
  ['UÕ', 'Ũ'], ['uõ', 'ũ'], ['UÏ', 'Ụ'], ['uï', 'ụ'],
  ['YÙ', 'Ý'], ['yù', 'ý'], ['YØ', 'Ỳ'], ['yø', 'ỳ'], ['YÛ', 'Ỷ'], ['yû', 'ỷ'],
  ['YÕ', 'Ỹ'], ['yõ', 'ỹ'], ['YÏ', 'Ỵ'], ['yï', 'ỵ'],
  ['Í', 'Í'], ['í', 'í'], ['Ì', 'Ì'], ['ì', 'ì'], ['Æ', 'Ỉ'], ['æ', 'ỉ'],
  ['Ó', 'Ĩ'], ['ó', 'ĩ'], ['Ò', 'Ị'], ['ò', 'ị'],
  ['Ñ', 'Đ'], ['ñ', 'đ'], ['Ô', 'Ơ'], ['ô', 'ơ'], ['Ö', 'Ư'], ['ö', 'ư'],
];

export type VnEncodingMode = 'auto_to_unicode' | 'tcvn3_to_unicode' | 'vni_to_unicode' | 'unicode_to_tcvn3' | 'unicode_to_vni';

export function detectVnEncoding(text: string): 'tcvn3' | 'vni' | 'unicode' {
  if (!text.trim()) return 'unicode';
  let tcvnHits = 0;
  let vniHits = 0;
  let uniHits = 0;

  for (const ch of text) {
    if (/[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬĐÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴ]/.test(ch)) {
      uniHits++;
    }
    if (/[µ¸¶·¹¨»¾¼½Æ©ÇÊÈÉË®ÌÐÎÏÑªÒÕÓÔÖ×ÝØÜÞßãáâä«åèæçé¬êíëìîïóñòô­õøö÷ùúýûüþ]/.test(ch)) {
      tcvnHits++;
    }
  }
  const vniRegex = /(aù|aø|aû|aõ|aï|aâ|aê|eá|eà|eå|eã|eä|oá|oà|oå|oã|oä|ôù|ôø|ôû|öù|öø|öû|ñ|Ñ)/g;
  const vniMatches = text.match(vniRegex);
  vniHits = vniMatches ? vniMatches.length * 2 : 0;

  if (uniHits > tcvnHits && uniHits > vniHits) return 'unicode';
  if (vniHits > tcvnHits && vniHits >= 2) return 'vni';
  if (tcvnHits >= 2) return 'tcvn3';
  return 'unicode';
}

export function convertVnEncoding(text: string, mode: VnEncodingMode): { output: string; detected: 'tcvn3' | 'vni' | 'unicode' } {
  const detected = detectVnEncoding(text);
  const resolvedMode: Exclude<VnEncodingMode, 'auto_to_unicode'> =
    mode === 'auto_to_unicode'
      ? detected === 'vni'
        ? 'vni_to_unicode'
        : 'tcvn3_to_unicode'
      : mode;

  if (resolvedMode === 'tcvn3_to_unicode') {
    let out = '';
    for (let i = 0; i < text.length; i++) {
      const idx = TCVN3_CHARS.indexOf(text[i]);
      out += idx >= 0 ? UNICODE_FOR_TCVN3[idx] : text[i];
    }
    return { output: out, detected };
  }

  if (resolvedMode === 'vni_to_unicode') {
    let out = text;
    for (const [vni, uni] of VNI_PAIRS) {
      if (vni.length === 2) {
        out = out.split(vni).join(uni);
      }
    }
    for (const [vni, uni] of VNI_PAIRS) {
      if (vni.length === 1 && vni !== uni) {
        out = out.split(vni).join(uni);
      }
    }
    return { output: out, detected };
  }

  if (resolvedMode === 'unicode_to_tcvn3') {
    let out = '';
    for (let i = 0; i < text.length; i++) {
      const idx = UNICODE_FOR_TCVN3.indexOf(text[i]);
      out += idx >= 0 ? TCVN3_CHARS[idx] : text[i];
    }
    return { output: out, detected };
  }

  // unicode_to_vni
  let out = text;
  const reverseMap = new Map<string, string>();
  for (const [vni, uni] of VNI_PAIRS) {
    if (!reverseMap.has(uni)) reverseMap.set(uni, vni);
  }
  let built = '';
  for (let i = 0; i < out.length; i++) {
    built += reverseMap.get(out[i]) || out[i];
  }
  return { output: built, detected };
}

const SAMPLE_TCVN3 = 'Céng hßa x· héi chñ nghÜa ViÖt Nam\n§éc lËp - Tù do - H¹nh phóc\n\nB¸o c¸o tæng kÕt c«ng t¸c quý IV vµ kÕ ho¹ch triÓn khai dù ¸n n¨m 2026.';
const SAMPLE_VNI = 'Coäng hoøa xaõ hoäi chuû nghóa Vieät Nam\nÑoäc laäp - Töï do - Haïnh phuùc\n\nHôïp ñoàng cung caáp dòch vuï vaø baøn giao thieát bò vaên phoøng.';

export const VnEncodingConverterModal: React.FC<{
  lang: AppLanguage;
  onClose: () => void;
  onInsertHtml?: (html: string, title?: string) => void;
  onConvertCurrentDoc?: (mode: VnEncodingMode) => void;
}> = ({ lang, onClose, onInsertHtml, onConvertCurrentDoc }) => {
  const isVi = lang === 'vi';
  const [input, setInput] = useState(SAMPLE_TCVN3);
  const [mode, setMode] = useState<VnEncodingMode>('auto_to_unicode');
  const [copied, setCopied] = useState(false);

  const { output, detected } = useMemo(() => convertVnEncoding(input, mode), [input, mode]);

  const handleCopy = () => {
    navigator.clipboard?.writeText(output).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleInsert = () => {
    if (!onInsertHtml || !output.trim()) return;
    const html = output
      .split(/\n+/)
      .filter((l) => l.trim())
      .map((l) => `<p>${escapeHtml(l.trim())}</p>`)
      .join('\n');
    onInsertHtml(html, isVi ? 'Văn bản đã chuyển mã Unicode' : 'Converted Unicode Document');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Languages className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'Chuyển Bảng mã & Cứu lỗi Phông chữ Việt (TCVN3 · VNI ↔ Unicode)' : 'Vietnamese Font Encoding Converter (TCVN3 · VNI ↔ Unicode)'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isVi ? 'Cứu 100% file cũ .VnTime / VNI-Times bị lỗi chữ · Chạy 0đ tức thì trên máy' : 'Fix legacy .VnTime / VNI-Times broken text · 0 VND local engine'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              {(
                [
                  { id: 'auto_to_unicode', label: isVi ? 'Tự nhận diện → Unicode' : 'Auto → Unicode' },
                  { id: 'tcvn3_to_unicode', label: 'TCVN3 (.VnTime) → Unicode' },
                  { id: 'vni_to_unicode', label: 'VNI-Windows → Unicode' },
                  { id: 'unicode_to_tcvn3', label: 'Unicode → TCVN3' },
                  { id: 'unicode_to_vni', label: 'Unicode → VNI' },
                ] as { id: VnEncodingMode; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    mode === m.id
                      ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-500">
              <button
                type="button"
                onClick={() => setInput(SAMPLE_TCVN3)}
                className="underline hover:text-blue-600"
              >
                {isVi ? 'Thử mẫu TCVN3' : 'TCVN3 sample'}
              </button>
              <span>·</span>
              <button
                type="button"
                onClick={() => setInput(SAMPLE_VNI)}
                className="underline hover:text-blue-600"
              >
                {isVi ? 'Thử mẫu VNI' : 'VNI sample'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {isVi ? 'Văn bản nguồn (dán đoạn bị lỗi chữ vào đây)' : 'Source text'}
                </span>
                <span className="text-slate-500">
                  {isVi ? 'Nhận diện:' : 'Detected:'}{' '}
                  <strong className="text-blue-600 dark:text-blue-400 uppercase">{detected}</strong>
                </span>
              </div>
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                rows={9}
                placeholder={isVi ? 'Dán văn bản lỗi phông .VnTime hoặc VNI-Times...' : 'Paste TCVN3 or VNI text...'}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  {isVi ? 'Kết quả sạch chuẩn' : 'Converted clean output'}
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline font-medium"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? (isVi ? 'Đã chép' : 'Copied') : isVi ? 'Sao chép kết quả' : 'Copy output'}</span>
                </button>
              </div>
              <textarea
                readOnly
                value={output}
                rows={9}
                className="w-full p-3 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/20 text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
              />
            </div>
          </div>

          {onConvertCurrentDoc && (
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <div className="text-xs text-slate-600 dark:text-slate-300">
                <strong className="text-slate-900 dark:text-white">
                  {isVi ? 'Chuyển mã trực tiếp toàn bộ tài liệu đang mở:' : 'Convert entire active document directly:'}
                </strong>{' '}
                {isVi ? 'Quét toàn bộ chữ trên trang VinaDoc hiện tại và sửa lỗi TCVN3 / VNI sang Unicode giữ nguyên định dạng.' : 'Converts all text nodes in the active document while keeping formatting intact.'}
              </div>
              <button
                type="button"
                onClick={() => {
                  onConvertCurrentDoc(mode);
                  onClose();
                }}
                className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 whitespace-nowrap"
              >
                {isVi ? 'Chuyển mã cả tài liệu này' : 'Convert entire document'}
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
          <button type="button" onClick={onClose} className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800">
            {isVi ? 'Đóng' : 'Close'}
          </button>
          {onInsertHtml && (
            <button
              type="button"
              onClick={handleInsert}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>{isVi ? 'Chèn vào VinaDoc' : 'Insert into VinaDoc'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. CLAUSE & SNIPPET LIBRARY MODAL (Kho Điều khoản Mẫu & Khối Chữ nhanh)
// ============================================================================

export interface SavedClauseItem {
  id: string;
  title: string;
  category: 'contract' | 'payment' | 'admin' | 'email';
  body: string;
}

const CLAUSE_STORAGE_KEY = 'vinaoffice_clause_snippet_library_v1';

const DEFAULT_CLAUSES: SavedClauseItem[] = [
  {
    id: 'cl_force_majeure',
    title: 'Điều khoản Bất khả kháng (Chuẩn BLDS 2015)',
    category: 'contract',
    body: 'Sự kiện bất khả kháng là sự kiện xảy ra một cách khách quan không thể lường trước được và không thể khắc phục được mặc dù đã áp dụng mọi biện pháp cần thiết và khả năng cho phép (bao gồm thiên tai, dịch bệnh, hỏa hoạn, chiến tranh, thay đổi chính sách pháp luật của cơ quan Nhà nước). Bên bị ảnh hưởng phải thông báo bằng văn bản cho Bên kia trong vòng 05 ngày làm việc kể từ ngày phát sinh sự kiện.',
  },
  {
    id: 'cl_penalty_8pct',
    title: 'Phạt vi phạm 8% & Bồi thường thiệt hại (Luật TM 2005)',
    category: 'contract',
    body: 'Trường hợp một Bên vi phạm nghĩa vụ hợp đồng (chậm tiến độ, chậm thanh toán hoặc không đảm bảo chất lượng cam kết), Bên vi phạm chịu mức phạt 8% giá trị phần nghĩa vụ hợp đồng bị vi phạm theo Điều 301 Luật Thương mại 2005 và bồi thường toàn bộ thiệt hại thực tế phát sinh cho Bên bị vi phạm.',
  },
  {
    id: 'cl_nda',
    title: 'Điều khoản Bảo mật Thông tin (NDA 3 năm)',
    category: 'contract',
    body: 'Hai Bên cam kết giữ bí mật tuyệt đối toàn bộ thông tin kỹ thuật, báo giá, danh sách khách hàng, dữ liệu tài chính và nội dung Hợp đồng này; không tiết lộ cho bên thứ ba nếu chưa có sự đồng ý bằng văn bản của Bên còn lại. Nghĩa vụ bảo mật có hiệu lực trong suốt thời hạn Hợp đồng và duy trì 03 (ba) năm sau khi chấm dứt.',
  },
  {
    id: 'cl_dispute_viac',
    title: 'Giải quyết Tranh chấp (Thương lượng → Tòa án / VIAC)',
    category: 'contract',
    body: 'Mọi tranh chấp phát sinh từ hoặc liên quan đến Hợp đồng này trước hết được giải quyết thông qua thương lượng thiện chí trong vòng 15 ngày. Nếu thương lượng không thành, tranh chấp sẽ được đưa ra giải quyết tại Tòa án nhân dân có thẩm quyền (hoặc Trung tâm Trọng tài Quốc tế Việt Nam - VIAC). Phán quyết có giá trị chung thẩm và ràng buộc hai Bên.',
  },
  {
    id: 'cl_payment_30_70',
    title: 'Thanh toán 2 đợt (Tạm ứng 30% – Nghiệm thu 70%)',
    category: 'payment',
    body: 'Phương thức thanh toán: Chuyển khoản ngân hàng bằng Đồng Việt Nam (VNĐ).\n- Đợt 1: Tạm ứng 30% tổng giá trị Hợp đồng trong vòng 05 ngày làm việc kể từ ngày ký.\n- Đợt 2: Thanh toán 70% giá trị còn lại trong vòng 07 ngày làm việc kể từ ngày hai Bên ký Biên bản nghiệm thu bàn giao và Bên B xuất hóa đơn GTGT hợp lệ.',
  },
  {
    id: 'cl_bank_block',
    title: 'Khối Thông tin Chuyển khoản Công ty',
    category: 'payment',
    body: 'THÔNG TIN CHUYỂN KHOẢN:\n- Đơn vị thụ hưởng: CÔNG TY TNHH [TÊN CÔNG TY]\n- Số tài khoản: [0123456789]\n- Ngân hàng: TMCP Ngoại thương Việt Nam (Vietcombank) – Chi nhánh TP.HCM\n- Nội dung: [Thanh toán HĐ số ... / Mã khách hàng]',
  },
  {
    id: 'cl_nd30_end',
    title: 'Khối Nơi nhận & Ký tên Chuẩn Nghị định 30/2020',
    category: 'admin',
    body: 'Nơi nhận:\n- Như trên;\n- Ban Giám đốc (để b/c);\n- Phòng HCNS, Kế toán;\n- Lưu: VT, [Ký hiệu đơn vị].',
  },
  {
    id: 'cl_email_sign',
    title: 'Chữ ký Email Doanh nghiệp Chuyên nghiệp',
    category: 'email',
    body: 'Trân trọng,\n[Họ và Tên] | [Chức vụ – Phòng ban]\nCÔNG TY [TÊN CÔNG TY]\nĐiện thoại / Zalo: 09xx.xxx.xxx | Email: email@congty.vn\nĐịa chỉ: [Số nhà, đường, quận/huyện, tỉnh/thành phố]',
  },
];

function loadClauses(): SavedClauseItem[] {
  try {
    const raw = localStorage.getItem(CLAUSE_STORAGE_KEY);
    if (!raw) return DEFAULT_CLAUSES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_CLAUSES;
  } catch {
    return DEFAULT_CLAUSES;
  }
}

export const ClauseSnippetLibraryModal: React.FC<{
  lang: AppLanguage;
  onClose: () => void;
  onInsertHtml: (html: string, title?: string) => void;
}> = ({ lang, onClose, onInsertHtml }) => {
  const isVi = lang === 'vi';
  const [items, setItems] = useState<SavedClauseItem[]>(loadClauses);
  const [cat, setCat] = useState<'all' | SavedClauseItem['category']>('all');
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCat, setNewCat] = useState<SavedClauseItem['category']>('contract');
  const [newBody, setNewBody] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const persist = (next: SavedClauseItem[]) => {
    setItems(next);
    try {
      localStorage.setItem(CLAUSE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (cat !== 'all' && item.category !== cat) return false;
      if (!q) return true;
      return item.title.toLowerCase().includes(q) || item.body.toLowerCase().includes(q);
    });
  }, [items, cat, query]);

  const handleSaveNew = () => {
    if (!newTitle.trim() || !newBody.trim()) return;
    const created: SavedClauseItem = {
      id: `cl_${Date.now()}`,
      title: newTitle.trim(),
      category: newCat,
      body: newBody.trim(),
    };
    persist([created, ...items]);
    setNewTitle('');
    setNewBody('');
    setAdding(false);
  };

  const handleInsertItem = (item: SavedClauseItem) => {
    const paragraphs = item.body
      .split(/\n+/)
      .filter((l) => l.trim())
      .map((l) => `<p>${escapeHtml(l.trim())}</p>`)
      .join('\n');
    const html = `<p><strong>${escapeHtml(item.title)}</strong></p>\n${paragraphs}`;
    onInsertHtml(html, item.title);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <BookMarked className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'Kho Điều khoản Hợp đồng & Khối Chữ nhanh (Snippet Library)' : 'Contract Clause & Quick Snippet Library'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isVi ? 'Lưu sẵn điều khoản chuẩn pháp lý, thông tin TK, chữ ký · Bấm 1 chạm chèn vào văn bản' : 'Save reusable legal clauses, bank blocks & signatures · 1-click insert'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-950/40">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800">
            {(
              [
                { id: 'all', label: isVi ? 'Tất cả' : 'All' },
                { id: 'contract', label: isVi ? 'Hợp đồng' : 'Contracts' },
                { id: 'payment', label: isVi ? 'Thanh toán' : 'Payment' },
                { id: 'admin', label: isVi ? 'Hành chính' : 'Admin' },
                { id: 'email', label: 'Email' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCat(tab.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  cat === tab.id ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-400 shadow-2xs' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-1 sm:flex-initial">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isVi ? 'Tìm điều khoản...' : 'Search clauses...'}
                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </div>
            <button
              type="button"
              onClick={() => setAdding((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isVi ? 'Thêm mẫu mới' : 'New snippet'}</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {adding && (
            <div className="p-4 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/40 dark:bg-indigo-950/20 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder={isVi ? 'Tên điều khoản / khối chữ...' : 'Clause title...'}
                  className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
                <select
                  value={newCat}
                  onChange={(e) => setNewCat(e.target.value as SavedClauseItem['category'])}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                >
                  <option value="contract">{isVi ? 'Hợp đồng & Pháp lý' : 'Contracts'}</option>
                  <option value="payment">{isVi ? 'Thanh toán & TK' : 'Payment'}</option>
                  <option value="admin">{isVi ? 'Hành chính NĐ 30' : 'Admin'}</option>
                  <option value="email">{isVi ? 'Email & Chữ ký' : 'Email'}</option>
                </select>
              </div>
              <textarea
                value={newBody}
                onChange={(e) => setNewBody(e.target.value)}
                rows={4}
                placeholder={isVi ? 'Nhập nội dung điều khoản muốn lưu dùng lại nhiều lần...' : 'Enter reusable snippet content...'}
                className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
              <div className="flex items-center justify-end gap-2">
                <button type="button" onClick={() => setAdding(false)} className="px-3 py-1.5 rounded-lg text-xs text-slate-600 hover:bg-slate-200/70">
                  {isVi ? 'Hủy' : 'Cancel'}
                </button>
                <button type="button" onClick={handleSaveNew} className="px-3.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700">
                  {isVi ? 'Lưu vào kho' : 'Save snippet'}
                </button>
              </div>
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              {isVi ? 'Không tìm thấy điều khoản nào phù hợp.' : 'No matching clauses found.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filtered.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors gap-2.5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white leading-snug">{item.title}</h4>
                      <button
                        type="button"
                        onClick={() => persist(items.filter((x) => x.id !== item.id))}
                        className="p-1 text-slate-400 hover:text-rose-600 shrink-0"
                        title={isVi ? 'Xóa mẫu này' : 'Delete snippet'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 whitespace-pre-line line-clamp-4 leading-relaxed">
                      {item.body}
                    </p>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(item.body).catch(() => {});
                        setCopiedId(item.id);
                        setTimeout(() => setCopiedId(null), 1600);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      {copiedId === item.id ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedId === item.id ? (isVi ? 'Đã chép' : 'Copied') : isVi ? 'Chép' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleInsertItem(item)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                    >
                      <FilePlus2 className="w-3 h-3" />
                      <span>{isVi ? 'Chèn 1 chạm' : 'Insert'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 3. GANTT TIMELINE PRO MODAL (Biểu đồ Gantt & Tiến độ Dự án trừ T7/CN)
// ============================================================================

interface GanttTask {
  id: string;
  name: string;
  owner: string;
  startDate: string; // YYYY-MM-DD
  workDays: number;
  progress: number; // 0-100
  color: string;
}

function addWorkDays(startIso: string, workDays: number, skipWeekends: boolean): string {
  const d = new Date(`${startIso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return startIso;
  let remaining = Math.max(1, Math.round(workDays)) - 1;
  while (remaining > 0) {
    d.setDate(d.getDate() + 1);
    const dow = d.getDay();
    if (!skipWeekends || (dow !== 0 && dow !== 6)) {
      remaining--;
    }
  }
  return d.toISOString().slice(0, 10);
}

function diffCalendarDays(aIso: string, bIso: string): number {
  const a = new Date(`${aIso}T00:00:00`).getTime();
  const b = new Date(`${bIso}T00:00:00`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((b - a) / 86400000);
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export const GanttTimelineProModal: React.FC<{
  lang: AppLanguage;
  onClose: () => void;
  onInsertHtml: (html: string, title?: string) => void;
  onExportSheet?: (title: string, headers: string[], rows: string[][]) => void;
}> = ({ lang, onClose, onInsertHtml, onExportSheet }) => {
  const isVi = lang === 'vi';
  const baseDate = useMemo(() => todayIso(), []);
  const [projectName, setProjectName] = useState(isVi ? 'Kế hoạch Triển khai Dự án Quý tới' : 'Next Quarter Project Rollout');
  const [skipWeekends, setSkipWeekends] = useState(true);
  const [tasks, setTasks] = useState<GanttTask[]>(() => {
    const d1 = baseDate;
    const d2 = addWorkDays(d1, 4, true);
    const d3 = addWorkDays(d2, 5, true);
    const d4 = addWorkDays(d3, 6, true);
    return [
      { id: 't1', name: isVi ? 'Khảo sát & Chốt phạm vi' : 'Discovery & Scope', owner: 'PM / BA', startDate: d1, workDays: 4, progress: 100, color: '#2563eb' },
      { id: 't2', name: isVi ? 'Thiết kế & Duyệt mẫu' : 'Design & Sign-off', owner: 'Thiết kế', startDate: d2, workDays: 5, progress: 70, color: '#0891b2' },
      { id: 't3', name: isVi ? 'Triển khai & Kiểm thử' : 'Build & QA Testing', owner: 'Kỹ thuật', startDate: d3, workDays: 7, progress: 35, color: '#059669' },
      { id: 't4', name: isVi ? 'Nghiệm thu & Bàn giao' : 'UAT & Handover', owner: 'Ban GĐ', startDate: d4, workDays: 3, progress: 0, color: '#d97706' },
    ];
  });

  const computed = useMemo(() => {
    const enriched = tasks.map((t) => ({
      ...t,
      endDate: addWorkDays(t.startDate, t.workDays, skipWeekends),
    }));
    const minDate = enriched.reduce((min, t) => (t.startDate < min ? t.startDate : min), enriched[0]?.startDate || baseDate);
    const maxDate = enriched.reduce((max, t) => (t.endDate > max ? t.endDate : max), enriched[0]?.endDate || baseDate);
    const totalSpan = Math.max(7, diffCalendarDays(minDate, maxDate) + 2);
    return { enriched, minDate, maxDate, totalSpan };
  }, [tasks, skipWeekends, baseDate]);

  const buildGanttSvg = (): string => {
    const leftW = 210;
    const chartW = 540;
    const width = leftW + chartW + 24;
    const rowH = 34;
    const headerH = 44;
    const height = headerH + computed.enriched.length * rowH + 20;

    const tickCount = Math.min(7, computed.totalSpan);
    const ticks: string[] = [];
    for (let i = 0; i <= tickCount; i++) {
      const dayOff = Math.round((i / tickCount) * computed.totalSpan);
      const d = new Date(`${computed.minDate}T00:00:00`);
      d.setDate(d.getDate() + dayOff);
      const label = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
      const x = leftW + (dayOff / computed.totalSpan) * chartW;
      ticks.push(
        `<line x1="${x.toFixed(1)}" y1="${headerH - 6}" x2="${x.toFixed(1)}" y2="${height - 10}" stroke="#e2e8f0" stroke-dasharray="3,3" />` +
          `<text x="${x.toFixed(1)}" y="${headerH - 14}" font-size="10" fill="#64748b" text-anchor="middle" font-family="sans-serif">${label}</text>`
      );
    }

    const rowsSvg = computed.enriched
      .map((t, idx) => {
        const y = headerH + idx * rowH;
        const startOff = Math.max(0, diffCalendarDays(computed.minDate, t.startDate));
        const durDays = Math.max(1, diffCalendarDays(t.startDate, t.endDate) + 1);
        const barX = leftW + (startOff / computed.totalSpan) * chartW;
        const barW = Math.max(18, (durDays / computed.totalSpan) * chartW);
        const progW = (barW * Math.max(0, Math.min(100, t.progress))) / 100;
        const safeName = escapeHtml(t.name.length > 26 ? `${t.name.slice(0, 25)}…` : t.name);
        return `
          <rect x="0" y="${y}" width="${width}" height="${rowH}" fill="${idx % 2 === 0 ? '#ffffff' : '#f8fafc'}" />
          <text x="10" y="${y + 16}" font-size="11" font-weight="600" fill="#0f172a" font-family="sans-serif">${safeName}</text>
          <text x="10" y="${y + 28}" font-size="9.5" fill="#64748b" font-family="sans-serif">${escapeHtml(t.owner)} · ${t.workDays}d</text>
          <rect x="${barX.toFixed(1)}" y="${y + 8}" width="${barW.toFixed(1)}" height="18" rx="4" fill="${t.color}" fill-opacity="0.22" stroke="${t.color}" stroke-width="1" />
          <rect x="${barX.toFixed(1)}" y="${y + 8}" width="${progW.toFixed(1)}" height="18" rx="4" fill="${t.color}" />
          <text x="${(barX + barW + 5).toFixed(1)}" y="${y + 21}" font-size="10" font-weight="600" fill="#334155" font-family="sans-serif">${t.progress}%</text>
        `;
      })
      .join('');

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" style="max-width:780px;border:1px solid #e2e8f0;border-radius:8px;background:#fff">
      <rect x="0" y="0" width="${width}" height="${headerH}" fill="#f1f5f9" />
      <text x="10" y="26" font-size="12" font-weight="700" fill="#0f172a" font-family="sans-serif">${escapeHtml(projectName)}</text>
      ${ticks.join('')}
      ${rowsSvg}
    </svg>`;
  };

  const svgMarkup = useMemo(() => buildGanttSvg(), [computed, projectName]);

  const handleInsertDoc = () => {
    const rowsHtml = computed.enriched
      .map(
        (t, idx) =>
          `<tr><td style="text-align:center">${idx + 1}</td><td>${escapeHtml(t.name)}</td><td>${escapeHtml(t.owner)}</td><td style="text-align:center">${t.startDate}</td><td style="text-align:center">${t.endDate}</td><td style="text-align:center">${t.workDays} ngày</td><td style="text-align:center"><strong>${t.progress}%</strong></td></tr>`
      )
      .join('');
    const html = `
      <h2>BIỂU ĐỒ TIẾN ĐỘ DỰ ÁN (GANTT): ${escapeHtml(projectName.toUpperCase())}</h2>
      <p><em>Thời gian dự kiến: ${computed.minDate} → ${computed.maxDate} (${skipWeekends ? 'Đã trừ Thứ 7 & Chủ nhật' : 'Tính theo ngày lịch'}).</em></p>
      <div style="margin:12px 0">${svgMarkup}</div>
      <table style="width:100%;border-collapse:collapse" border="1">
        <thead><tr style="background:#f1f5f9"><th>STT</th><th>Hạng mục công việc</th><th>Phụ trách</th><th>Bắt đầu</th><th>Kết thúc</th><th>Thời lượng</th><th>Tiến độ</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;
    onInsertHtml(html, `Tiến độ Gantt - ${projectName}`);
    onClose();
  };

  const handleExportExcel = () => {
    if (!onExportSheet) return;
    onExportSheet(
      `Gantt - ${projectName}`,
      ['STT', 'Hạng mục công việc', 'Phụ trách', 'Ngày bắt đầu', 'Ngày kết thúc', 'Số ngày làm việc', 'Tiến độ (%)'],
      computed.enriched.map((t, i) => [String(i + 1), t.name, t.owner, t.startDate, t.endDate, String(t.workDays), `${t.progress}%`])
    );
    onClose();
  };

  const handleDownloadSvg = () => {
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gantt-${projectName.replace(/[^a-z0-9]/gi, '_').slice(0, 30)}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const updateTask = (id: string, patch: Partial<GanttTask>) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4">
      <div className="w-full max-w-5xl max-h-[92vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
              <CalendarRange className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'Biểu đồ Gantt & Lập Tiến độ Dự án Pro (0đ)' : 'Gantt Chart & Project Timeline Pro (0 VND)'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isVi ? 'Tự tính ngày kết thúc trừ cuối tuần, vẽ biểu đồ SVG sắc nét & chèn thẳng vào VinaDoc / VinaSheet' : 'Auto-calculates working days, renders crisp SVG Gantt chart & exports directly'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              className="flex-1 min-w-[220px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-semibold"
              placeholder={isVi ? 'Tên dự án / kế hoạch...' : 'Project title...'}
            />
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={skipWeekends}
                onChange={(e) => setSkipWeekends(e.target.checked)}
                className="rounded border-slate-300 text-teal-600"
              />
              <span>{isVi ? 'Trừ Thứ 7 & Chủ nhật' : 'Skip weekends (Sat/Sun)'}</span>
            </label>
            <button
              type="button"
              onClick={() => {
                const last = computed.enriched[computed.enriched.length - 1];
                setTasks((prev) => [
                  ...prev,
                  {
                    id: `t_${Date.now()}`,
                    name: isVi ? `Hạng mục ${prev.length + 1}` : `Task ${prev.length + 1}`,
                    owner: 'Nhóm dự án',
                    startDate: last ? last.endDate : baseDate,
                    workDays: 4,
                    progress: 0,
                    color: ['#2563eb', '#0891b2', '#059669', '#d97706', '#7c3aed'][prev.length % 5],
                  },
                ]);
              }}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isVi ? 'Thêm đầu việc' : 'Add task'}</span>
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="px-2.5 py-2 text-left">{isVi ? 'Hạng mục' : 'Task'}</th>
                  <th className="px-2 py-2 text-left w-28">{isVi ? 'Phụ trách' : 'Owner'}</th>
                  <th className="px-2 py-2 text-left w-36">{isVi ? 'Bắt đầu' : 'Start'}</th>
                  <th className="px-2 py-2 text-center w-20">{isVi ? 'Ngày LV' : 'Days'}</th>
                  <th className="px-2 py-2 text-center w-28">{isVi ? 'Kết thúc' : 'End'}</th>
                  <th className="px-2 py-2 text-center w-20">%</th>
                  <th className="px-2 py-2 w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {computed.enriched.map((t) => (
                  <tr key={t.id}>
                    <td className="px-2 py-1.5">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={t.color}
                          onChange={(e) => updateTask(t.id, { color: e.target.value })}
                          className="w-5 h-5 rounded border-0 cursor-pointer shrink-0"
                        />
                        <input
                          type="text"
                          value={t.name}
                          onChange={(e) => updateTask(t.id, { name: e.target.value })}
                          className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </div>
                    </td>
                    <td className="px-2 py-1.5">
                      <input
                        type="text"
                        value={t.owner}
                        onChange={(e) => updateTask(t.id, { owner: e.target.value })}
                        className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <input
                        type="date"
                        value={t.startDate}
                        onChange={(e) => updateTask(t.id, { startDate: e.target.value })}
                        className="w-full px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <input
                        type="number"
                        min={1}
                        max={120}
                        value={t.workDays}
                        onChange={(e) => updateTask(t.id, { workDays: Math.max(1, Number(e.target.value) || 1) })}
                        className="w-full px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-center font-mono tabular-nums"
                      />
                    </td>
                    <td className="px-2 py-1.5 text-center font-mono text-slate-600 dark:text-slate-300 tabular-nums">{t.endDate}</td>
                    <td className="px-2 py-1.5">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={t.progress}
                        onChange={(e) => updateTask(t.id, { progress: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })}
                        className="w-full px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-center font-mono tabular-nums"
                      />
                    </td>
                    <td className="px-2 py-1.5 text-center">
                      <button
                        type="button"
                        disabled={tasks.length <= 1}
                        onClick={() => setTasks((prev) => prev.filter((x) => x.id !== t.id))}
                        className="p-1 text-slate-400 hover:text-rose-600 disabled:opacity-30"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {isVi ? 'Xem trước Biểu đồ Gantt trực quan' : 'Live Gantt Chart Preview'}
              </span>
              <span className="font-mono tabular-nums">
                {computed.minDate} → {computed.maxDate}
              </span>
            </div>
            <div
              className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 overflow-x-auto"
              dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(svgMarkup) }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
          <button
            type="button"
            onClick={handleDownloadSvg}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isVi ? 'Tải ảnh SVG' : 'Download SVG'}</span>
          </button>
          <div className="flex items-center gap-2">
            {onExportSheet && (
              <button
                type="button"
                onClick={handleExportExcel}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>{isVi ? 'Xuất VinaSheet' : 'Export VinaSheet'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleInsertDoc}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>{isVi ? 'Chèn Biểu đồ + Bảng vào VinaDoc' : 'Insert Gantt into VinaDoc'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 4. OVERDUE DEBT & PENALTY CALCULATOR + 3-TIER REMINDER & VIETQR
// ============================================================================

export const DebtReminderVietQrModal: React.FC<{
  lang: AppLanguage;
  onClose: () => void;
  onInsertHtml: (html: string, title?: string) => void;
}> = ({ lang, onClose, onInsertHtml }) => {
  const isVi = lang === 'vi';
  const [partnerName, setPartnerName] = useState('Công ty TNHH Thương mại Minh Phát');
  const [invoiceCode, setInvoiceCode] = useState('HĐ-2026/089');
  const [principal, setPrincipal] = useState(125000000);
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 18);
    return d.toISOString().slice(0, 10);
  });
  const [penaltyRatePctDay, setPenaltyRatePctDay] = useState(0.05); // 0.05%/ngày (~18%/năm)
  const [tone, setTone] = useState<'gentle' | 'firm' | 'legal'>('gentle');
  const [bankId, setBankId] = useState('VCB');
  const [accountNo, setAccountNo] = useState('0071001234567');
  const [accountName, setAccountName] = useState('CONG TY TNHH VINAOFFICE');
  const [copied, setCopied] = useState(false);

  const calc = useMemo(() => {
    const overdueDays = Math.max(0, diffCalendarDays(dueDate, todayIso()));
    const penalty = Math.round(principal * (penaltyRatePctDay / 100) * overdueDays);
    const total = principal + penalty;
    const transferMemo = `TT ${invoiceCode.replace(/[^A-Za-z0-9]/g, '')}`.slice(0, 25);
    const qrUrl = accountNo.trim()
      ? `https://img.vietqr.io/image/${encodeURIComponent(bankId)}-${encodeURIComponent(accountNo.trim())}-compact2.png?amount=${total}&addInfo=${encodeURIComponent(transferMemo)}&accountName=${encodeURIComponent(accountName)}`
      : '';
    return { overdueDays, penalty, total, transferMemo, qrUrl };
  }, [principal, dueDate, penaltyRatePctDay, bankId, accountNo, accountName, invoiceCode]);

  const draftText = useMemo(() => {
    const subjectMap = {
      gentle: `Thư nhắc thanh toán công nợ đến hạn – ${invoiceCode}`,
      firm: `ĐỀ NGHỊ THANH TOÁN KHẨN CÔNG NỢ QUÁ HẠN ${calc.overdueDays} NGÀY – ${invoiceCode}`,
      legal: `THÔNG BÁO CHÍNH THỨC VỀ VIỆC CHẬM THANH TOÁN & BẢO LƯU QUYỀN PHÁP LÝ – ${invoiceCode}`,
    };
    const introMap = {
      gentle: `Trước hết, chúng tôi xin trân trọng cảm ơn Quý Công ty đã tin tưởng hợp tác. Qua rà soát sổ công nợ, khoản thanh toán theo chứng từ ${invoiceCode} đã quá hạn ${calc.overdueDays} ngày (hạn thanh toán: ${dueDate}). Có thể do sơ suất trong quá trình đối chiếu nên Quý Công ty chưa hoàn tất chuyển khoản.`,
      firm: `Chúng tôi đã gửi thông báo trước đó về khoản công nợ theo chứng từ ${invoiceCode} đã quá hạn ${calc.overdueDays} ngày (kể từ ngày ${dueDate}). Đề nghị Quý Công ty ưu tiên sắp xếp thanh toán dứt điểm trong vòng 03 (ba) ngày làm việc kể từ ngày nhận thông báo này để tránh phát sinh thêm lãi chậm trả.`,
      legal: `Mặc dù chúng tôi đã nhiều lần liên hệ nhắc nhở, đến nay Quý Công ty vẫn chưa thực hiện nghĩa vụ thanh toán theo chứng từ ${invoiceCode} (đã quá hạn ${calc.overdueDays} ngày). Nếu quá 05 (năm) ngày làm việc kể từ ngày ký văn bản này chúng tôi chưa nhận được khoản thanh toán, chúng tôi buộc phải áp dụng các biện pháp pháp lý theo Hợp đồng và pháp luật Việt Nam hiện hành.`,
    };
    return {
      subject: subjectMap[tone],
      body: `Kính gửi: ${partnerName}\n\n${introMap[tone]}\n\nCHI TIẾT CÔNG NỢ TẠM TÍNH ĐẾN NGÀY ${todayIso()}:\n- Số chứng từ / Hợp đồng: ${invoiceCode}\n- Số tiền gốc chưa thanh toán: ${formatVnd(principal)} VNĐ\n- Số ngày quá hạn: ${calc.overdueDays} ngày (lãi chậm trả ${penaltyRatePctDay}%/ngày)\n- Tiền lãi chậm trả tạm tính: ${formatVnd(calc.penalty)} VNĐ\n- TỔNG SỐ TIỀN CẦN THANH TOÁN: ${formatVnd(calc.total)} VNĐ\n  (Bằng chữ: ${numberToVietnameseWords(calc.total)})\n\nTHÔNG TIN CHUYỂN KHOẢN:\n- Ngân hàng: ${bankId} · Số TK: ${accountNo}\n- Chủ tài khoản: ${accountName}\n- Nội dung: ${calc.transferMemo}\n\nTrân trọng cảm ơn sự hợp tác của Quý Công ty.`,
    };
  }, [tone, partnerName, invoiceCode, principal, dueDate, penaltyRatePctDay, calc, bankId, accountNo, accountName]);

  const handleInsertDoc = () => {
    const qrBlock = calc.qrUrl
      ? `<p style="text-align:center;margin:14px 0"><img src="${calc.qrUrl}" alt="VietQR" style="width:210px;border:1px solid #e2e8f0;border-radius:8px" /><br/><em>Quét mã VietQR để chuyển khoản nhanh đúng số tiền ${formatVnd(calc.total)} VNĐ</em></p>`
      : '';
    const html = `
      <h2 style="text-align:center">${escapeHtml(draftText.subject)}</h2>
      ${draftText.body
        .split('\n')
        .map((line) => (line.trim() ? `<p>${escapeHtml(line)}</p>` : ''))
        .join('\n')}
      ${qrBlock}
    `;
    onInsertHtml(html, draftText.subject);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4">
      <div className="w-full max-w-5xl max-h-[92vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'Tính Công nợ Quá hạn, Lãi phạt & Xuất Thư Nhắc nợ VietQR' : 'Overdue Debt, Late Penalty & 3-Tier VietQR Reminder'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isVi ? 'Tự tính số ngày quá hạn, lãi chậm trả, soạn công văn 3 cấp độ & gắn sẵn mã VietQR' : 'Auto-calculates overdue penalty & generates 3-tier notice with VietQR'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <label className="col-span-2 text-xs space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">{isVi ? 'Khách hàng / Đối tác' : 'Customer / Partner'}</span>
                <input
                  type="text"
                  value={partnerName}
                  onChange={(e) => setPartnerName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>
              <label className="text-xs space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">{isVi ? 'Số HĐ / Hóa đơn' : 'Invoice / Contract'}</span>
                <input
                  type="text"
                  value={invoiceCode}
                  onChange={(e) => setInvoiceCode(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                />
              </label>
              <label className="text-xs space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">{isVi ? 'Hạn thanh toán' : 'Due date'}</span>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                />
              </label>
              <label className="text-xs space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">{isVi ? 'Nợ gốc (VNĐ)' : 'Principal (VND)'}</span>
                <input
                  type="number"
                  min={0}
                  step={100000}
                  value={principal}
                  onChange={(e) => setPrincipal(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono tabular-nums"
                />
              </label>
              <label className="text-xs space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">{isVi ? 'Lãi phạt (%/ngày)' : 'Penalty (%/day)'}</span>
                <input
                  type="number"
                  min={0}
                  max={1}
                  step={0.01}
                  value={penaltyRatePctDay}
                  onChange={(e) => setPenaltyRatePctDay(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono tabular-nums"
                />
              </label>
            </div>

            <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-300">{isVi ? 'Quá hạn:' : 'Overdue:'}</span>
                <strong className="font-mono tabular-nums text-rose-600">{calc.overdueDays} {isVi ? 'ngày' : 'days'}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-300">{isVi ? 'Lãi chậm trả:' : 'Penalty interest:'}</span>
                <strong className="font-mono tabular-nums text-amber-700 dark:text-amber-300">{formatVnd(calc.penalty)} đ</strong>
              </div>
              <div className="flex justify-between pt-1.5 border-t border-amber-200 dark:border-amber-800 text-sm">
                <span className="font-bold text-slate-900 dark:text-white">{isVi ? 'Tổng cần thu:' : 'Total due:'}</span>
                <strong className="font-mono tabular-nums text-slate-900 dark:text-white">{formatVnd(calc.total)} đ</strong>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <label className="space-y-1">
                <span className="text-slate-500">{isVi ? 'Ngân hàng' : 'Bank'}</span>
                <select value={bankId} onChange={(e) => setBankId(e.target.value)} className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                  {['VCB', 'TCB', 'MB', 'ACB', 'BIDV', 'ICB', 'VPB', 'TPB'].map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </label>
              <label className="col-span-2 space-y-1">
                <span className="text-slate-500">{isVi ? 'Số tài khoản nhận' : 'Account No.'}</span>
                <input type="text" value={accountNo} onChange={(e) => setAccountNo(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" />
              </label>
              <label className="col-span-3 space-y-1">
                <span className="text-slate-500">{isVi ? 'Tên chủ tài khoản (không dấu)' : 'Account Name'}</span>
                <input type="text" value={accountName} onChange={(e) => setAccountName(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </label>
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                {(
                  [
                    { id: 'gentle', label: isVi ? 'Mức 1: Nhắc nhẹ' : 'Tier 1: Gentle' },
                    { id: 'firm', label: isVi ? 'Mức 2: Đề nghị khẩn' : 'Tier 2: Urgent' },
                    { id: 'legal', label: isVi ? 'Mức 3: Pháp lý' : 'Tier 3: Legal' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTone(t.id)}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                      tone === t.id ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-400 shadow-2xs' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(`${draftText.subject}\n\n${draftText.body}`).catch(() => {});
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1600);
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? (isVi ? 'Đã chép nội dung' : 'Copied') : isVi ? 'Chép gửi Zalo / Email' : 'Copy Email/Chat'}</span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 flex-1">
              <textarea
                readOnly
                value={`${draftText.subject}\n\n${draftText.body}`}
                rows={13}
                className="flex-1 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs leading-relaxed text-slate-800 dark:text-slate-200"
              />
              {calc.qrUrl && (
                <div className="sm:w-44 shrink-0 flex flex-col items-center justify-center p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-center gap-2">
                  <div className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 dark:text-blue-400">
                    <QrCode className="w-3.5 h-3.5" />
                    <span>VietQR Tự động</span>
                  </div>
                  <img
                    src={calc.qrUrl}
                    alt="VietQR"
                    referrerPolicy="no-referrer"
                    className="w-36 h-36 object-contain rounded-lg border border-slate-100"
                  />
                  <span className="text-[11px] font-mono tabular-nums font-bold text-slate-800 dark:text-slate-200">
                    {formatVnd(calc.total)} đ
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
          <button type="button" onClick={onClose} className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800">
            {isVi ? 'Đóng' : 'Close'}
          </button>
          <button
            type="button"
            onClick={handleInsertDoc}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{isVi ? 'Xuất Công văn Nhắc nợ + QR vào VinaDoc' : 'Create Notice + VietQR in VinaDoc'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 5. MONEY TO WORDS (VI/EN) & LOAN AMORTIZATION CALCULATOR PRO
// ============================================================================

const EN_ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const EN_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const EN_SCALES = ['', 'thousand', 'million', 'billion', 'trillion'];

function chunkToEnglish(n: number): string {
  const parts: string[] = [];
  if (n >= 100) {
    parts.push(`${EN_ONES[Math.floor(n / 100)]} hundred`);
    n %= 100;
  }
  if (n >= 20) {
    const t = Math.floor(n / 10);
    const r = n % 10;
    parts.push(r > 0 ? `${EN_TENS[t]}-${EN_ONES[r]}` : EN_TENS[t]);
  } else if (n > 0) {
    parts.push(EN_ONES[n]);
  }
  return parts.join(' ');
}

export function numberToEnglishCurrency(amount: number, currency: 'VND' | 'USD' | 'EUR'): string {
  const rounded = Math.round(Math.abs(amount));
  if (!Number.isFinite(rounded) || rounded === 0) {
    return currency === 'VND' ? 'Zero Vietnamese Dong only' : currency === 'USD' ? 'Zero US Dollars only' : 'Zero Euros only';
  }
  let n = rounded;
  let scaleIdx = 0;
  const groups: string[] = [];
  while (n > 0 && scaleIdx < EN_SCALES.length) {
    const chunk = n % 1000;
    if (chunk > 0) {
      const words = chunkToEnglish(chunk);
      groups.unshift(EN_SCALES[scaleIdx] ? `${words} ${EN_SCALES[scaleIdx]}` : words);
    }
    n = Math.floor(n / 1000);
    scaleIdx++;
  }
  const joined = groups.join(' ');
  const cap = joined.charAt(0).toUpperCase() + joined.slice(1);
  const unit = currency === 'VND' ? 'Vietnamese Dong only' : currency === 'USD' ? 'US Dollars only' : 'Euros only';
  return `${amount < 0 ? 'Minus ' : ''}${cap} ${unit}`;
}

export const MoneyWordsAndLoanProModal: React.FC<{
  lang: AppLanguage;
  onClose: () => void;
  onInsertHtml: (html: string, title?: string) => void;
  onExportSheet?: (title: string, headers: string[], rows: string[][]) => void;
}> = ({ lang, onClose, onInsertHtml, onExportSheet }) => {
  const isVi = lang === 'vi';
  const [tab, setTab] = useState<'words' | 'loan'>('words');
  const [amount, setAmount] = useState(1250500000);
  const [currency, setCurrency] = useState<'VND' | 'USD' | 'EUR'>('VND');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Loan calculator state
  const [loanPrincipal, setLoanPrincipal] = useState(1500000000);
  const [annualRate, setAnnualRate] = useState(8.5);
  const [months, setMonths] = useState(60);
  const [loanMethod, setLoanMethod] = useState<'declining' | 'annuity'>('declining');

  const viWords = useMemo(() => {
    if (currency === 'VND') return numberToVietnameseWords(amount);
    const base = numberToVietnameseWords(amount).replace(/đồng chẵn$/i, '').replace(/đồng$/i, '').trim();
    return `${base} ${currency === 'USD' ? 'đô la Mỹ' : 'Euro'}`;
  }, [amount, currency]);

  const enWords = useMemo(() => numberToEnglishCurrency(amount, currency), [amount, currency]);

  const loanSchedule = useMemo(() => {
    const P = Math.max(0, loanPrincipal);
    const r = Math.max(0, annualRate) / 100 / 12;
    const n = Math.max(1, Math.min(360, Math.round(months)));
    const rows: { month: number; begin: number; principalPay: number; interestPay: number; totalPay: number; end: number }[] = [];
    let balance = P;
    let totalInterest = 0;

    const fixedAnnuity = r > 0 ? (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1) : P / n;
    const fixedPrincipal = P / n;

    for (let m = 1; m <= n; m++) {
      const interestPay = Math.round(balance * r);
      let principalPay = loanMethod === 'declining' ? Math.round(fixedPrincipal) : Math.round(fixedAnnuity - interestPay);
      if (m === n || principalPay > balance) principalPay = Math.round(balance);
      const totalPay = principalPay + interestPay;
      const end = Math.max(0, Math.round(balance - principalPay));
      totalInterest += interestPay;
      rows.push({ month: m, begin: Math.round(balance), principalPay, interestPay, totalPay, end });
      balance = end;
    }
    return {
      rows,
      totalInterest,
      totalPaid: P + totalInterest,
      firstMonthPay: rows[0]?.totalPay || 0,
      lastMonthPay: rows[rows.length - 1]?.totalPay || 0,
    };
  }, [loanPrincipal, annualRate, months, loanMethod]);

  const copyText = (key: string, txt: string) => {
    navigator.clipboard?.writeText(txt).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleInsertWords = () => {
    const html = `<p><strong>Số tiền:</strong> ${formatVnd(amount)} ${currency}</p><p><strong>Bằng chữ (Tiếng Việt):</strong> <em>${escapeHtml(viWords)}</em></p><p><strong>In words (English):</strong> <em>${escapeHtml(enWords)}</em></p>`;
    onInsertHtml(html, 'Đọc số tiền Việt - Anh');
    onClose();
  };

  const handleInsertLoanDoc = () => {
    const previewRows = loanSchedule.rows.slice(0, 24);
    const tbody = previewRows
      .map(
        (r) =>
          `<tr><td style="text-align:center">${r.month}</td><td style="text-align:right">${formatVnd(r.begin)}</td><td style="text-align:right">${formatVnd(r.principalPay)}</td><td style="text-align:right">${formatVnd(r.interestPay)}</td><td style="text-align:right"><strong>${formatVnd(r.totalPay)}</strong></td><td style="text-align:right">${formatVnd(r.end)}</td></tr>`
      )
      .join('');
    const html = `
      <h2>BẢNG DỰ TÍNH LỊCH TRẢ NỢ VAY (${loanMethod === 'declining' ? 'DƯ NỢ GIẢM DẦN' : 'TRẢ GÓP ĐỀU'})</h2>
      <p>Khoản vay: <strong>${formatVnd(loanPrincipal)} VNĐ</strong> · Lãi suất: <strong>${annualRate}%/năm</strong> · Kỳ hạn: <strong>${months} tháng</strong> · Tổng lãi dự kiến: <strong>${formatVnd(loanSchedule.totalInterest)} VNĐ</strong>.</p>
      <table style="width:100%;border-collapse:collapse" border="1">
        <thead><tr style="background:#f1f5f9"><th>Kỳ</th><th>Dư nợ đầu kỳ</th><th>Trả gốc</th><th>Trả lãi</th><th>Tổng trả tháng</th><th>Dư nợ cuối kỳ</th></tr></thead>
        <tbody>${tbody}</tbody>
      </table>
      ${loanSchedule.rows.length > 24 ? `<p><em>(Hiển thị 24 kỳ đầu / ${loanSchedule.rows.length} kỳ — xuất VinaSheet để xem đầy đủ toàn bộ bảng.)</em></p>` : ''}
    `;
    onInsertHtml(html, 'Lịch trả nợ vay vốn');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Landmark className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'Đọc số Tiền Việt–Anh Chuẩn Chứng từ & Tính Lãi vay Trả góp' : 'Bilingual Currency-to-Words & Loan Amortization Calculator'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isVi ? 'Chuyển số tiền ra chữ chuẩn hợp đồng/ngân hàng & lập bảng trả nợ vay xuất thẳng VinaSheet' : 'Exact Vietnamese/English contract wording & full loan repayment schedules'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pt-3 flex items-center gap-1 border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setTab('words')}
            className={`px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors ${
              tab === 'words' ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {isVi ? '1. Đọc số tiền Việt – Anh' : '1. Amount to Words (VI/EN)'}
          </button>
          <button
            type="button"
            onClick={() => setTab('loan')}
            className={`px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors ${
              tab === 'loan' ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {isVi ? '2. Tính Lãi vay & Lịch Trả góp' : '2. Loan Amortization Schedule'}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'words' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <label className="sm:col-span-3 text-xs space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">{isVi ? 'Nhập số tiền' : 'Enter amount'}</span>
                  <input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value) || 0)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-base font-bold font-mono tabular-nums"
                  />
                </label>
                <label className="text-xs space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">{isVi ? 'Loại tiền' : 'Currency'}</span>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as 'VND' | 'USD' | 'EUR')}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-semibold"
                  >
                    <option value="VND">VNĐ (Việt Nam Đồng)</option>
                    <option value="USD">USD (Đô la Mỹ)</option>
                    <option value="EUR">EUR (Euro)</option>
                  </select>
                </label>
              </div>

              <div className="space-y-3">
                <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      {isVi ? 'Bằng chữ Tiếng Việt (Chuẩn chứng từ kế toán / hợp đồng)' : 'Vietnamese Contract Wording'}
                    </span>
                    <button type="button" onClick={() => copyText('vi', viWords)} className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline">
                      {copiedKey === 'vi' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'vi' ? 'Đã chép' : 'Chép'}</span>
                    </button>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white leading-relaxed">{viWords}</p>
                </div>

                <div className="p-4 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/40 dark:bg-blue-950/20 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                      {isVi ? 'Bằng chữ Tiếng Anh (Chuẩn Hợp đồng Quốc tế / L/C)' : 'English Banking Wording'}
                    </span>
                    <button type="button" onClick={() => copyText('en', enWords)} className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline">
                      {copiedKey === 'en' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'en' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white leading-relaxed">{enWords}</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">{isVi ? 'Số tiền vay (VNĐ)' : 'Loan Amount'}</span>
                  <input
                    type="number"
                    step={10000000}
                    value={loanPrincipal}
                    onChange={(e) => setLoanPrincipal(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono tabular-nums"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">{isVi ? 'Lãi suất (%/năm)' : 'Annual Rate %'}</span>
                  <input
                    type="number"
                    step={0.1}
                    value={annualRate}
                    onChange={(e) => setAnnualRate(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono tabular-nums"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">{isVi ? 'Kỳ hạn (tháng)' : 'Term (months)'}</span>
                  <input
                    type="number"
                    min={1}
                    max={360}
                    value={months}
                    onChange={(e) => setMonths(Math.max(1, Math.min(360, Number(e.target.value) || 1)))}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono tabular-nums"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">{isVi ? 'Cách tính lãi' : 'Method'}</span>
                  <select
                    value={loanMethod}
                    onChange={(e) => setLoanMethod(e.target.value as 'declining' | 'annuity')}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="declining">{isVi ? 'Dư nợ giảm dần' : 'Declining balance'}</option>
                    <option value="annuity">{isVi ? 'Trả góp cố định (EMI)' : 'Fixed monthly (EMI)'}</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500">{isVi ? 'Trả tháng đầu' : 'Month 1 payment'}</div>
                  <div className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">{formatVnd(loanSchedule.firstMonthPay)} đ</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500">{isVi ? 'Tổng tiền lãi' : 'Total interest'}</div>
                  <div className="text-sm font-bold font-mono tabular-nums text-amber-600 mt-0.5">{formatVnd(loanSchedule.totalInterest)} đ</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500">{isVi ? 'Tổng gốc + lãi' : 'Total repayment'}</div>
                  <div className="text-sm font-bold font-mono tabular-nums text-emerald-600 mt-0.5">{formatVnd(loanSchedule.totalPaid)} đ</div>
                </div>
              </div>

              <div className="max-h-60 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    <tr>
                      <th className="px-2.5 py-2 text-center">Kỳ</th>
                      <th className="px-2.5 py-2 text-right">Dư nợ đầu kỳ</th>
                      <th className="px-2.5 py-2 text-right">Trả gốc</th>
                      <th className="px-2.5 py-2 text-right">Trả lãi</th>
                      <th className="px-2.5 py-2 text-right">Tổng tháng</th>
                      <th className="px-2.5 py-2 text-right">Dư nợ cuối</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                    {loanSchedule.rows.slice(0, 60).map((r) => (
                      <tr key={r.month}>
                        <td className="px-2.5 py-1.5 text-center">{r.month}</td>
                        <td className="px-2.5 py-1.5 text-right">{formatVnd(r.begin)}</td>
                        <td className="px-2.5 py-1.5 text-right">{formatVnd(r.principalPay)}</td>
                        <td className="px-2.5 py-1.5 text-right text-amber-700 dark:text-amber-400">{formatVnd(r.interestPay)}</td>
                        <td className="px-2.5 py-1.5 text-right font-bold">{formatVnd(r.totalPay)}</td>
                        <td className="px-2.5 py-1.5 text-right text-slate-500">{formatVnd(r.end)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
          <button type="button" onClick={onClose} className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800">
            {isVi ? 'Đóng' : 'Close'}
          </button>
          {tab === 'words' ? (
            <button
              type="button"
              onClick={handleInsertWords}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>{isVi ? 'Chèn song ngữ vào VinaDoc' : 'Insert into VinaDoc'}</span>
            </button>
          ) : (
            <>
              {onExportSheet && (
                <button
                  type="button"
                  onClick={() => {
                    onExportSheet(
                      `Lịch trả vay ${months} tháng`,
                      ['Kỳ', 'Dư nợ đầu kỳ', 'Trả gốc', 'Trả lãi', 'Tổng trả tháng', 'Dư nợ cuối kỳ'],
                      loanSchedule.rows.map((r) => [
                        String(r.month),
                        String(r.begin),
                        String(r.principalPay),
                        String(r.interestPay),
                        String(r.totalPay),
                        String(r.end),
                      ])
                    );
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Xuất full ra VinaSheet' : 'Export to VinaSheet'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleInsertLoanDoc}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                <span>{isVi ? 'Chèn bảng vào VinaDoc' : 'Insert into VinaDoc'}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

// Re-export icons used externally if needed
export { ArrowRightLeft, Calculator, Sparkles, Wand2 };
