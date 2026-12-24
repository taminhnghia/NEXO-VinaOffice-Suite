import { memberAuthFetch } from '../../utils/memberAuth';
import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  GitCompare,
  Loader2,
  Plus,
  Scale,
  Sparkles,
  Trash2,
  Variable,
  X,
} from 'lucide-react';
import type { AppLanguage, OfficeDocument, WordPayload } from '../types';
import { numberToVietnameseWords } from '../utils/vietnameseTextUtils';

interface VinaDocProMaxModalProps {
  lang: AppLanguage;
  docTitle: string;
  currentHtml: string;
  allWordDocs: OfficeDocument[];
  onInsertHtml: (html: string) => void;
  onReplaceHtml: (nextHtml: string, toastMessage: string) => void;
  onClose: () => void;
}

type DocProTab = 'radar' | 'fields' | 'clauses' | 'redline';

interface RiskFinding {
  id: string;
  title: string;
  severity: 'high' | 'medium' | 'low';
  explanation: string;
  safeClauseHtml: string;
}

interface ClauseItem {
  id: string;
  category: string;
  title: string;
  html: string;
  custom?: boolean;
}

const CUSTOM_CLAUSES_KEY = 'vinaoffice_custom_clauses_v1';

const DEFAULT_VN_CLAUSES: ClauseItem[] = [
  {
    id: 'cl_payment_3step',
    category: 'Thanh toán',
    title: 'Điều khoản Thanh toán 3 đợt an toàn (30% - 40% - 30%)',
    html: `<p><strong>Điều …: Phương thức và tiến độ thanh toán</strong></p><ul><li><strong>Đợt 1 (30%):</strong> Bên A tạm ứng trong vòng 05 ngày làm việc kể từ ngày ký Hợp đồng.</li><li><strong>Đợt 2 (40%):</strong> Thanh toán trong vòng 07 ngày làm việc sau khi hai bên ký Biên bản bàn giao giai đoạn 1.</li><li><strong>Đợt 3 (30%):</strong> Quyết toán trong vòng 10 ngày làm việc sau khi ký Biên bản nghiệm thu hoàn thành và nhận đủ hóa đơn GTGT hợp lệ.</li></ul>`,
  },
  {
    id: 'cl_penalty_8pct',
    category: 'Phạt vi phạm',
    title: 'Phạt vi phạm chuẩn Luật Thương mại 2005 (Tối đa 8%)',
    html: `<p><strong>Điều …: Phạt vi phạm và Bồi thường thiệt hại</strong></p><p>Trường hợp một bên vi phạm nghĩa vụ theo Hợp đồng mà không khắc phục trong thời hạn 10 ngày kể từ ngày nhận thông báo bằng văn bản, bên vi phạm chịu mức phạt tối đa không quá <strong>8% giá trị phần nghĩa vụ hợp đồng bị vi phạm</strong> theo Điều 301 Luật Thương mại 2005, kèm trách nhiệm bồi thường thiệt hại thực tế phát sinh.</p>`,
  },
  {
    id: 'cl_nda_3yr',
    category: 'Bảo mật',
    title: 'Điều khoản Bảo mật Thông tin (NDA 03 năm)',
    html: `<p><strong>Điều …: Bảo mật thông tin (Confidentiality)</strong></p><p>Mỗi bên cam kết bảo mật tuyệt đối toàn bộ thông tin tài chính, dữ liệu khách hàng, bí quyết kỹ thuật và đơn giá của bên kia trong suốt thời hạn Hợp đồng và kéo dài thêm <strong>03 (ba) năm</strong> kể từ ngày Hợp đồng chấm dứt, trừ trường hợp phải cung cấp theo yêu cầu bằng văn bản của cơ quan nhà nước có thẩm quyền.</p>`,
  },
  {
    id: 'cl_force_majeure',
    category: 'Bất khả kháng',
    title: 'Sự kiện Bất khả kháng chuẩn Bộ luật Dân sự 2015',
    html: `<p><strong>Điều …: Sự kiện bất khả kháng</strong></p><p>Sự kiện bất khả kháng là sự kiện xảy ra một cách khách quan, không thể lường trước được và không thể khắc phục được mặc dù đã áp dụng mọi biện pháp cần thiết (thiên tai, dịch bệnh, hỏa hoạn, thay đổi chính sách pháp luật bắt buộc). Bên bị ảnh hưởng phải thông báo bằng văn bản cho bên kia trong vòng <strong>05 ngày làm việc</strong> để hai bên thống nhất gia hạn tiến độ mà không bị phạt vi phạm.</p>`,
  },
  {
    id: 'cl_dispute_viac',
    category: 'Tranh chấp',
    title: 'Giải quyết tranh chấp (Thương lượng → Trọng tài VIAC / Tòa án)',
    html: `<p><strong>Điều …: Giải quyết tranh chấp</strong></p><p>Mọi tranh chấp phát sinh từ hoặc liên quan đến Hợp đồng này trước hết được giải quyết thông qua thương lượng thiện chí trong thời hạn <strong>30 ngày</strong>. Nếu không đạt được thỏa thuận, tranh chấp sẽ được giải quyết chung thẩm tại <strong>Trung tâm Trọng tài Quốc tế Việt Nam (VIAC)</strong> hoặc Tòa án nhân dân có thẩm quyền theo pháp luật Việt Nam.</p>`,
  },
];

function stripHtmlText(html: string): string {
  const div = document.createElement('div');
  div.innerHTML = html || '';
  return (div.innerText || div.textContent || '').replace(/\s+/g, ' ').trim();
}

function numberToEnglishWords(numInput: number): string {
  if (!Number.isFinite(numInput) || numInput === 0) return 'Zero VND';
  const n = Math.floor(Math.abs(numInput));
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const scales = ['', 'Thousand', 'Million', 'Billion', 'Trillion'];

  const chunkToWords = (x: number): string => {
    let out = '';
    if (x >= 100) {
      out += `${ones[Math.floor(x / 100)]} Hundred`;
      x %= 100;
      if (x > 0) out += ' ';
    }
    if (x >= 20) {
      out += tens[Math.floor(x / 10)];
      if (x % 10 > 0) out += `-${ones[x % 10]}`;
    } else if (x > 0) {
      out += ones[x];
    }
    return out;
  };

  let remaining = n;
  let scaleIdx = 0;
  const parts: string[] = [];
  while (remaining > 0) {
    const chunk = remaining % 1000;
    if (chunk > 0) {
      const w = chunkToWords(chunk);
      parts.unshift(scales[scaleIdx] ? `${w} ${scales[scaleIdx]}` : w);
    }
    remaining = Math.floor(remaining / 1000);
    scaleIdx++;
  }
  return `${parts.join(' ')} Vietnamese Dong Only`;
}

function splitParagraphs(html: string): string[] {
  const div = document.createElement('div');
  div.innerHTML = html || '';
  const blocks = Array.from(div.querySelectorAll('h1,h2,h3,h4,p,li,tr'))
    .map((el) => (el.textContent || '').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  if (blocks.length > 0) return blocks;
  return (div.innerText || div.textContent || '')
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export const VinaDocProMaxModal: React.FC<VinaDocProMaxModalProps> = ({
  lang,
  docTitle,
  currentHtml,
  allWordDocs,
  onInsertHtml,
  onReplaceHtml,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const [tab, setTab] = useState<DocProTab>('radar');
  const [toastMsg, setToastMsg] = useState('');

  const notify = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3200);
  };

  const plainText = useMemo(() => stripHtmlText(currentHtml), [currentHtml]);

  // ==================== TAB 1: LEGAL RISK RADAR ====================
  const [aiRadarBusy, setAiRadarBusy] = useState(false);
  const [aiRadarSummary, setAiRadarSummary] = useState('');
  const [aiRadarFindings, setAiRadarFindings] = useState<RiskFinding[]>([]);
  const [aiRadarError, setAiRadarError] = useState('');

  const instantFindings = useMemo<RiskFinding[]>(() => {
    const list: RiskFinding[] = [];
    const lower = plainText.toLowerCase();

    const penaltyMatch = plainText.match(/phạt[^\d]{0,25}(\d{1,2})\s*%/i);
    if (penaltyMatch && Number(penaltyMatch[1]) > 8) {
      list.push({
        id: 'rk_pen_over',
        title: `Mức phạt vi phạm ${penaltyMatch[1]}% vượt trần 8% của Luật Thương mại`,
        severity: 'high',
        explanation:
          'Điều 301 Luật Thương mại 2005 quy định mức phạt vi phạm không vượt quá 8% giá trị phần nghĩa vụ hợp đồng bị vi phạm. Phần vượt quá có thể bị Tòa án/Trọng tài tuyên vô hiệu.',
        safeClauseHtml: DEFAULT_VN_CLAUSES[1].html,
      });
    } else if (!/phạt vi phạm|bồi thường thiệt hại/i.test(lower)) {
      list.push({
        id: 'rk_pen_missing',
        title: 'Thiếu điều khoản Phạt vi phạm & Bồi thường thiệt hại',
        severity: 'medium',
        explanation: 'Nên bổ sung rõ mức phạt tối đa 8% và thời hạn khắc phục để bảo vệ quyền lợi khi đối tác chậm tiến độ/thanh toán.',
        safeClauseHtml: DEFAULT_VN_CLAUSES[1].html,
      });
    }

    if (!/bảo mật|nda|confidential/i.test(lower)) {
      list.push({
        id: 'rk_nda',
        title: 'Chưa có điều khoản Bảo mật thông tin (NDA)',
        severity: 'high',
        explanation: 'Thiếu cam kết bảo mật giá bán, dữ liệu khách hàng và tài liệu kỹ thuật trong và sau khi thực hiện hợp đồng.',
        safeClauseHtml: DEFAULT_VN_CLAUSES[2].html,
      });
    }

    if (!/bất khả kháng|force majeure/i.test(lower)) {
      list.push({
        id: 'rk_fm',
        title: 'Thiếu điều khoản Sự kiện Bất khả kháng',
        severity: 'medium',
        explanation: 'Cần quy định rõ phạm vi miễn trừ trách nhiệm và thời hạn thông báo khi xảy ra thiên tai, dịch bệnh hoặc thay đổi chính sách.',
        safeClauseHtml: DEFAULT_VN_CLAUSES[3].html,
      });
    }

    if (!/tranh chấp|tòa án|trọng tài|viac/i.test(lower)) {
      list.push({
        id: 'rk_dispute',
        title: 'Chưa chỉ định Cơ quan Giải quyết Tranh chấp',
        severity: 'medium',
        explanation: 'Nên ghi rõ thời hạn thương lượng (30 ngày) và cơ quan tài phán (VIAC hoặc TAND có thẩm quyền).',
        safeClauseHtml: DEFAULT_VN_CLAUSES[4].html,
      });
    }

    if (!/thanh toán|chuyển khoản|hóa đơn/i.test(lower)) {
      list.push({
        id: 'rk_pay',
        title: 'Thiếu mốc thanh toán & chứng từ nghiệm thu rõ ràng',
        severity: 'low',
        explanation: 'Bổ sung tiến độ thanh toán theo đợt gắn với Biên bản nghiệm thu và hóa đơn GTGT hợp lệ.',
        safeClauseHtml: DEFAULT_VN_CLAUSES[0].html,
      });
    }

    return list;
  }, [plainText]);

  const runAiLegalRadar = async () => {
    setAiRadarBusy(true);
    setAiRadarError('');
    try {
      const resp = await memberAuthFetch('/api/ai/word-redline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: currentHtml, language: lang }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error || 'Không thể phân tích AI pháp lý.');
      setAiRadarSummary(data.summary || '');
      const mapped: RiskFinding[] = (data.findings || []).map((f: any, idx: number) => ({
        id: `ai_rk_${idx}`,
        title: f.title || 'Rủi ro pháp lý',
        severity: f.severity === 'high' || f.severity === 'low' ? f.severity : 'medium',
        explanation: `${f.riskExplanation || ''}${f.originalQuote ? ` (Trích dẫn: "${f.originalQuote}")` : ''}`,
        safeClauseHtml: `<p><strong>[Đề xuất chỉnh sửa pháp lý]:</strong> ${f.suggestedRewrite || ''}</p>`,
      }));
      setAiRadarFindings(mapped);
      notify(isVi ? `AI Pháp chế đã phát hiện ${mapped.length} điểm cần lưu ý!` : `Found ${mapped.length} legal findings!`);
    } catch (err) {
      setAiRadarError(err instanceof Error ? err.message : 'Lỗi kết nối AI Pháp chế.');
    } finally {
      setAiRadarBusy(false);
    }
  };

  // ==================== TAB 2: SMART FIELDS + MONEY TO WORDS ====================
  const [fieldPartnerA, setFieldPartnerA] = useState('CÔNG TY CỔ PHẦN VINAOFFICE');
  const [fieldPartnerB, setFieldPartnerB] = useState('CÔNG TY TNHH ĐỐI TÁC CHIẾN LƯỢC');
  const [fieldTaxB, setFieldTaxB] = useState('0316894210');
  const [fieldRepB, setFieldRepB] = useState('Ông Trần Minh Hoàng');
  const [fieldDate, setFieldDate] = useState(() => new Date().toLocaleDateString('vi-VN'));
  const [fieldAmountRaw, setFieldAmountRaw] = useState('250000000');

  const amountNum = useMemo(() => {
    const n = parseFloat(fieldAmountRaw.replace(/[^0-9.]/g, ''));
    return Number.isNaN(n) ? 0 : n;
  }, [fieldAmountRaw]);

  const amountFormatted = useMemo(
    () => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(amountNum),
    [amountNum]
  );
  const amountViWords = useMemo(() => numberToVietnameseWords(amountNum, 'vnd'), [amountNum]);
  const amountEnWords = useMemo(() => numberToEnglishWords(amountNum), [amountNum]);

  const smartFieldEntries = [
    { token: '{{BEN_A}}', label: 'Bên A (Đơn vị mình)', value: fieldPartnerA },
    { token: '{{BEN_B}}', label: 'Bên B (Đối tác)', value: fieldPartnerB },
    { token: '{{MST_B}}', label: 'Mã số thuế Bên B', value: fieldTaxB },
    { token: '{{NGUOI_DAI_DIEN}}', label: 'Người đại diện Bên B', value: fieldRepB },
    { token: '{{NGAY_HIEU_LUC}}', label: 'Ngày hiệu lực', value: fieldDate },
    { token: '{{GIA_TRI_HD}}', label: 'Giá trị hợp đồng (Số)', value: `${amountFormatted} VNĐ` },
    { token: '{{BANG_CHU_VI}}', label: 'Bằng chữ Tiếng Việt', value: amountViWords },
    { token: '{{BANG_CHU_EN}}', label: 'Bằng chữ Tiếng Anh', value: amountEnWords },
  ];

  const handleApplySmartFields = () => {
    let nextHtml = currentHtml;
    let replacedCount = 0;
    smartFieldEntries.forEach((f) => {
      if (nextHtml.includes(f.token)) {
        nextHtml = nextHtml.split(f.token).join(f.value);
        replacedCount++;
      }
      const spanRe = new RegExp(`<span[^>]*data-smart-field="${f.token.replace(/[{}]/g, '')}"[^>]*>[\\s\\S]*?<\\/span>`, 'gi');
      if (spanRe.test(nextHtml)) {
        nextHtml = nextHtml.replace(
          spanRe,
          `<span data-smart-field="${f.token.replace(/[{}]/g, '')}" style="background:#eff6ff;padding:0 3px;border-radius:3px;font-weight:600;">${f.value}</span>`
        );
        replacedCount++;
      }
    });

    if (replacedCount === 0) {
      // Insert a clean executive contract metadata + dual-language amount block directly at cursor
      const summaryBlock = `
        <div style="border:1px solid #cbd5e1;border-radius:8px;padding:12px 14px;background:#f8fafc;margin:12px 0;font-size:10.5pt;">
          <div><strong>Bên A:</strong> <span data-smart-field="BEN_A">${fieldPartnerA}</span></div>
          <div><strong>Bên B:</strong> <span data-smart-field="BEN_B">${fieldPartnerB}</span> · <strong>MST:</strong> <span data-smart-field="MST_B">${fieldTaxB}</span> · <strong>Đại diện:</strong> <span data-smart-field="NGUOI_DAI_DIEN">${fieldRepB}</span></div>
          <div><strong>Giá trị Hợp đồng:</strong> <span data-smart-field="GIA_TRI_HD" style="font-weight:700;color:#1e3a8a;">${amountFormatted} VNĐ</span> (<em>Bằng chữ: <span data-smart-field="BANG_CHU_VI">${amountViWords}</span> / In words: <span data-smart-field="BANG_CHU_EN">${amountEnWords}</span></em>)</div>
          <div><strong>Ngày hiệu lực:</strong> <span data-smart-field="NGAY_HIEU_LUC">${fieldDate}</span></div>
        </div>
      `;
      onInsertHtml(summaryBlock);
      notify(isVi ? 'Đã chèn khối Biến Thông minh (kèm đọc tiền Việt–Anh) vào văn bản!' : 'Inserted Smart Fields summary block!');
    } else {
      onReplaceHtml(
        nextHtml,
        isVi ? `Đã đồng bộ tự động ${replacedCount} biến thông minh trên toàn văn bản!` : `Synced ${replacedCount} smart fields!`
      );
      notify(isVi ? `Đã cập nhật đồng bộ ${replacedCount} vị trí trong văn bản!` : `Updated ${replacedCount} smart field occurrences!`);
    }
  };

  // ==================== TAB 3: CLAUSE LIBRARY ====================
  const [customClauses, setCustomClauses] = useState<ClauseItem[]>(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_CLAUSES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [newClauseTitle, setNewClauseTitle] = useState('');
  const [newClauseCategory, setNewClauseCategory] = useState('Điều khoản riêng');
  const [newClauseBody, setNewClauseBody] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_CLAUSES_KEY, JSON.stringify(customClauses));
    } catch {
      // ignore
    }
  }, [customClauses]);

  const allClauses = useMemo(() => [...customClauses, ...DEFAULT_VN_CLAUSES], [customClauses]);

  // ==================== TAB 4: SIDE-BY-SIDE REDLINE DIFF ====================
  const [compareDocId, setCompareDocId] = useState<string>(allWordDocs[0]?.id || '');
  const [customCompareText, setCustomCompareText] = useState('');
  const [useCustomText, setUseCustomText] = useState(allWordDocs.length === 0);
  const [acceptedIdx, setAcceptedIdx] = useState<Record<number, 'current' | 'other'>>({});

  const otherParagraphs = useMemo(() => {
    if (useCustomText) {
      return customCompareText
        .split(/\n+/)
        .map((s) => s.trim())
        .filter(Boolean);
    }
    const other = allWordDocs.find((d) => d.id === compareDocId);
    if (!other) return [];
    return splitParagraphs((other.payload as WordPayload)?.html || '');
  }, [useCustomText, customCompareText, allWordDocs, compareDocId]);

  const currentParagraphs = useMemo(() => splitParagraphs(currentHtml), [currentHtml]);

  const diffRows = useMemo(() => {
    const maxLen = Math.max(currentParagraphs.length, otherParagraphs.length);
    const rows: { idx: number; left: string; right: string; changed: boolean }[] = [];
    for (let i = 0; i < maxLen; i++) {
      const l = currentParagraphs[i] || '';
      const r = otherParagraphs[i] || '';
      rows.push({ idx: i, left: l, right: r, changed: l !== r });
    }
    return rows;
  }, [currentParagraphs, otherParagraphs]);

  const handleApplyMergedRedline = () => {
    const mergedHtml = diffRows
      .map((row) => {
        const pick = acceptedIdx[row.idx] || 'current';
        const chosen = pick === 'other' ? row.right : row.left;
        return chosen ? `<p>${chosen}</p>` : '';
      })
      .filter(Boolean)
      .join('\n');
    if (mergedHtml) {
      onReplaceHtml(mergedHtml, isVi ? 'Đã áp dụng bản hợp nhất Redline vào tài liệu!' : 'Applied merged Redline draft!');
      notify(isVi ? 'Đã áp dụng các thay đổi đã duyệt vào VinaDoc!' : 'Applied accepted Redline changes!');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[90vh] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold text-blue-700 dark:text-blue-400">
              VinaDoc Pro Max · {docTitle}
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {isVi ? 'Radar Pháp chế, Biến Thông minh, Kho Điều khoản & So sánh Redline' : 'Legal Risk Radar, Smart Fields, Clause Library & Redline Diff'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex flex-wrap items-center gap-1.5">
          {[
            { id: 'radar' as const, icon: Scale, label: isVi ? `Radar Pháp chế (${instantFindings.length})` : `Legal Radar (${instantFindings.length})` },
            { id: 'fields' as const, icon: Variable, label: isVi ? 'Biến Thông minh & Đọc số' : 'Smart Fields' },
            { id: 'clauses' as const, icon: BookOpen, label: isVi ? `Kho Điều khoản (${allClauses.length})` : `Clause Library` },
            { id: 'redline' as const, icon: GitCompare, label: isVi ? 'So sánh Redline Song song' : 'Redline Diff' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === item.id
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              <item.icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {toastMsg && (
            <div className="px-3.5 py-2 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{toastMsg}</span>
            </div>
          )}

          {tab === 'radar' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/30 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-700 dark:text-slate-300">
                  <div className="font-bold text-slate-900 dark:text-white">
                    {isVi ? 'Rà soát Pháp lý Chuẩn Bộ luật Dân sự 2015 & Luật Thương mại' : 'Vietnam Commercial & Civil Code Risk Audit'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {isVi
                      ? 'Kiểm tra tức thì 0đ các điều khoản trọng yếu hoặc chạy quét AI chuyên sâu từng câu chữ.'
                      : 'Instant local clause audit plus deep AI sentence-level redline scan.'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={runAiLegalRadar}
                  disabled={aiRadarBusy}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap"
                >
                  {aiRadarBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>{aiRadarBusy ? (isVi ? 'Đang thẩm định...' : 'Scanning...') : isVi ? 'Quét AI Pháp chế chuyên sâu' : 'Run Deep AI Audit'}</span>
                </button>
              </div>

              {aiRadarError && (
                <div className="px-3.5 py-2 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-700 dark:text-rose-300">
                  {aiRadarError}
                </div>
              )}

              {aiRadarSummary && (
                <div className="p-3.5 rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50/60 dark:bg-blue-950/30 text-xs text-blue-900 dark:text-blue-200">
                  <strong>{isVi ? 'Nhận định AI Pháp chế:' : 'AI Legal Summary:'}</strong> {aiRadarSummary}
                </div>
              )}

              <div className="space-y-2.5">
                {[...aiRadarFindings, ...instantFindings].map((f) => (
                  <div
                    key={f.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                        <AlertTriangle
                          className={`w-4 h-4 shrink-0 ${
                            f.severity === 'high' ? 'text-rose-600' : f.severity === 'medium' ? 'text-amber-600' : 'text-blue-600'
                          }`}
                        />
                        <span>{f.title}</span>
                        <span
                          className={`text-[10.5px] font-semibold ${
                            f.severity === 'high' ? 'text-rose-600' : f.severity === 'medium' ? 'text-amber-600' : 'text-blue-600'
                          }`}
                        >
                          · {f.severity === 'high' ? 'Rủi ro Cao' : f.severity === 'medium' ? 'Cần bổ sung' : 'Khuyến nghị'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{f.explanation}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onInsertHtml(f.safeClauseHtml);
                        notify(isVi ? `Đã chèn điều khoản an toàn "${f.title.slice(0, 40)}..."` : 'Inserted safe clause!');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold whitespace-nowrap shrink-0"
                    >
                      + {isVi ? 'Chèn điều khoản chuẩn' : 'Insert Safe Clause'}
                    </button>
                  </div>
                ))}
                {instantFindings.length === 0 && aiRadarFindings.length === 0 && (
                  <div className="p-6 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/20 text-center text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                    {isVi ? 'Tuyệt vời! Văn bản đã có đủ 5 nhóm điều khoản trọng yếu cơ bản.' : 'All core legal clauses detected!'}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'fields' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Bên A (<code>{'{{BEN_A}}'}</code>)</label>
                  <input value={fieldPartnerA} onChange={(e) => setFieldPartnerA(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Bên B / Đối tác (<code>{'{{BEN_B}}'}</code>)</label>
                  <input value={fieldPartnerB} onChange={(e) => setFieldPartnerB(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Mã số thuế Bên B (<code>{'{{MST_B}}'}</code>)</label>
                  <input value={fieldTaxB} onChange={(e) => setFieldTaxB(e.target.value)} className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Người đại diện Bên B (<code>{'{{NGUOI_DAI_DIEN}}'}</code>)</label>
                  <input value={fieldRepB} onChange={(e) => setFieldRepB(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Giá trị Hợp đồng VNĐ (<code>{'{{GIA_TRI_HD}}'}</code>)</label>
                  <input value={fieldAmountRaw} onChange={(e) => setFieldAmountRaw(e.target.value)} className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Ngày hiệu lực (<code>{'{{NGAY_HIEU_LUC}}'}</code>)</label>
                  <input value={fieldDate} onChange={(e) => setFieldDate(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white" />
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/30 space-y-1.5 text-xs">
                <div className="font-bold text-slate-900 dark:text-white">
                  {isVi ? 'Tự động đọc số tiền thành chữ Song ngữ (Việt – Anh):' : 'Auto Bilingual Money-to-Words:'}
                </div>
                <div className="text-blue-700 dark:text-blue-400 font-semibold">VI: {amountViWords}</div>
                <div className="text-emerald-700 dark:text-emerald-400 font-semibold">EN: {amountEnWords}</div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {smartFieldEntries.slice(0, 6).map((f) => (
                    <button
                      key={f.token}
                      type="button"
                      onClick={() => {
                        onInsertHtml(
                          `<span data-smart-field="${f.token.replace(/[{}]/g, '')}" style="background:#eff6ff;padding:0 3px;border-radius:3px;font-weight:600;">${f.value}</span>`
                        );
                        notify(`Đã chèn biến ${f.label}!`);
                      }}
                      className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 hover:border-blue-500 text-[11px] font-mono text-slate-700 dark:text-slate-300"
                    >
                      + {f.token}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleApplySmartFields}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap"
                >
                  {isVi ? 'Đồng bộ toàn bộ Biến vào Tài liệu' : 'Sync All Fields into Document'}
                </button>
              </div>
            </div>
          )}

          {tab === 'clauses' && (
            <div className="space-y-4">
              {/* Save new custom company clause */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/30 space-y-2.5">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  {isVi ? 'Lưu Điều khoản Mẫu riêng của Công ty' : 'Save Custom Company Clause'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    value={newClauseTitle}
                    onChange={(e) => setNewClauseTitle(e.target.value)}
                    placeholder={isVi ? 'Tên điều khoản...' : 'Clause title...'}
                    className="sm:col-span-2 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                  <input
                    value={newClauseCategory}
                    onChange={(e) => setNewClauseCategory(e.target.value)}
                    placeholder={isVi ? 'Nhóm (VD: Bảo hành)' : 'Category'}
                    className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
                <textarea
                  rows={2}
                  value={newClauseBody}
                  onChange={(e) => setNewClauseBody(e.target.value)}
                  placeholder={isVi ? 'Nội dung điều khoản chuẩn...' : 'Clause text...'}
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!newClauseTitle.trim() || !newClauseBody.trim()}
                    onClick={() => {
                      const item: ClauseItem = {
                        id: `ccl_${Date.now()}`,
                        category: newClauseCategory.trim() || 'Riêng',
                        title: newClauseTitle.trim(),
                        html: `<p><strong>${newClauseTitle.trim()}</strong></p><p>${newClauseBody.trim().replace(/\n/g, '<br/>')}</p>`,
                        custom: true,
                      };
                      setCustomClauses((prev) => [item, ...prev]);
                      setNewClauseTitle('');
                      setNewClauseBody('');
                      notify(isVi ? 'Đã lưu vào Kho Điều khoản công ty!' : 'Saved to Clause Library!');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 disabled:opacity-40 text-xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isVi ? 'Lưu vào kho' : 'Save Clause'}</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {allClauses.map((cl) => (
                  <div key={cl.id} className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                        {cl.category}{cl.custom ? ' · Mẫu công ty' : ' · Chuẩn VN'}
                      </div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">{cl.title}</div>
                      <div className="text-[11px] text-slate-500 line-clamp-2">{stripHtmlText(cl.html)}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onInsertHtml(cl.html);
                          notify(isVi ? `Đã chèn "${cl.title}" vào văn bản!` : `Inserted "${cl.title}"!`);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap"
                      >
                        {isVi ? 'Chèn' : 'Insert'}
                      </button>
                      {cl.custom && (
                        <button
                          type="button"
                          onClick={() => setCustomClauses((prev) => prev.filter((x) => x.id !== cl.id))}
                          className="p-1.5 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'redline' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/30">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setUseCustomText(false)}
                    className={`px-2.5 py-1 rounded-md font-semibold ${!useCustomText ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}
                  >
                    {isVi ? 'So với tài liệu VinaDoc khác' : 'Compare Workspace Doc'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setUseCustomText(true)}
                    className={`px-2.5 py-1 rounded-md font-semibold ${useCustomText ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}
                  >
                    {isVi ? 'Dán bản đối chiếu từ ngoài' : 'Paste External Draft'}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleApplyMergedRedline}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
                >
                  {isVi ? 'Áp dụng bản đã duyệt vào VinaDoc' : 'Apply Approved Merge'}
                </button>
              </div>

              {!useCustomText ? (
                <select
                  value={compareDocId}
                  onChange={(e) => setCompareDocId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                >
                  {allWordDocs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
              ) : (
                <textarea
                  rows={4}
                  value={customCompareText}
                  onChange={(e) => setCustomCompareText(e.target.value)}
                  placeholder={isVi ? 'Dán nội dung bản hợp đồng / văn bản sửa đổi từ đối tác để so sánh từng đoạn...' : 'Paste comparison draft text...'}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              )}

              <div className="space-y-2 max-h-[340px] overflow-y-auto">
                {diffRows.map((row) => {
                  const picked = acceptedIdx[row.idx] || 'current';
                  return (
                    <div
                      key={row.idx}
                      className={`grid grid-cols-1 md:grid-cols-2 gap-2.5 p-3 rounded-lg border text-xs ${
                        row.changed
                          ? 'border-amber-300 dark:border-amber-800 bg-amber-50/30 dark:bg-amber-950/20'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[10.5px] font-semibold text-slate-500">
                          <span>{isVi ? `Bản hiện tại · Đoạn ${row.idx + 1}` : `Current · #${row.idx + 1}`}</span>
                          {row.changed && (
                            <button
                              type="button"
                              onClick={() => setAcceptedIdx((prev) => ({ ...prev, [row.idx]: 'current' }))}
                              className={`px-2 py-0.5 rounded ${
                                picked === 'current' ? 'bg-blue-600 text-white' : 'border border-slate-300 text-slate-600'
                              }`}
                            >
                              {isVi ? 'Giữ bản này' : 'Keep'}
                            </button>
                          )}
                        </div>
                        <div className="text-slate-800 dark:text-slate-200 leading-relaxed">{row.left || <em className="text-slate-400">(Trống)</em>}</div>
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[10.5px] font-semibold text-slate-500">
                          <span>{isVi ? 'Bản đối chiếu' : 'Comparison Draft'}</span>
                          {row.changed && (
                            <button
                              type="button"
                              onClick={() => setAcceptedIdx((prev) => ({ ...prev, [row.idx]: 'other' }))}
                              className={`px-2 py-0.5 rounded ${
                                picked === 'other' ? 'bg-emerald-600 text-white' : 'border border-slate-300 text-slate-600'
                              }`}
                            >
                              {isVi ? 'Chấp nhận sửa' : 'Accept'}
                            </button>
                          )}
                        </div>
                        <div className={`${row.changed ? 'text-emerald-800 dark:text-emerald-300 font-medium' : 'text-slate-600 dark:text-slate-400'} leading-relaxed`}>
                          {row.right || <em className="text-slate-400">(Đã xóa)</em>}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
