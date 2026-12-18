import React, { useMemo } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  FileCheck2,
  ShieldCheck,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import type { AppLanguage, WordPayload } from '../types';
import { loadCompanyProfile } from '../utils/automationEngine';

interface VinaDocNd30CheckerModalProps {
  open: boolean;
  lang: AppLanguage;
  title: string;
  payload: WordPayload;
  onApplyPayload: (nextPayload: WordPayload, toast: string) => void;
  onInsertBlock: (html: string, toast: string) => void;
  onClose: () => void;
}

interface Nd30Criterion {
  id: string;
  label: string;
  ref: string;
  weight: number;
  passed: boolean;
  detail: string;
  fixLabel?: string;
}

function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildNd30HeaderBlockHtml(subjectTitle = 'TRÍCH YẾU NỘI DUNG VĂN BẢN'): string {
  const profile = loadCompanyProfile();
  const now = new Date();
  const dateLine = `${profile.city || 'Hà Nội'}, ngày ${String(now.getDate()).padStart(2, '0')} tháng ${String(now.getMonth() + 1).padStart(2, '0')} năm ${now.getFullYear()}`;
  const orgName = (profile.companyName || 'CƠ QUAN / ĐƠN VỊ BAN HÀNH').toUpperCase();

  return `
<table style="width:100%;border-collapse:collapse;border:none;margin-bottom:14px;font-family:'Times New Roman',serif;">
  <tr>
    <td style="width:44%;border:none;text-align:center;vertical-align:top;padding:2px 6px;">
      <div style="font-size:12pt;font-weight:bold;line-height:1.3;">${orgName}</div>
      <div style="width:42%;height:1px;background:#0f172a;margin:4px auto 6px;"></div>
      <div style="font-size:12pt;">Số: ....../${now.getFullYear()}/CV-VP</div>
    </td>
    <td style="width:56%;border:none;text-align:center;vertical-align:top;padding:2px 6px;">
      <div style="font-size:12pt;font-weight:bold;line-height:1.3;">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
      <div style="font-size:13pt;font-weight:bold;line-height:1.35;">Độc lập - Tự do - Hạnh phúc</div>
      <div style="width:58%;height:1px;background:#0f172a;margin:4px auto 8px;"></div>
      <div style="font-size:12.5pt;font-style:italic;">${dateLine}</div>
    </td>
  </tr>
</table>
<p style="text-align:center;font-family:'Times New Roman',serif;font-size:14pt;font-weight:bold;margin:10px 0 4px;">${subjectTitle.toUpperCase()}</p>
<p style="text-align:center;font-family:'Times New Roman',serif;font-size:13pt;font-style:italic;margin:0 0 14px;">V/v: ........................................................................</p>
`;
}

export function buildNd30FooterSignatureHtml(): string {
  const profile = loadCompanyProfile();
  const signerTitle = (profile.representativeTitle || 'GIÁM ĐỐC').toUpperCase();
  const signerName = profile.representative || 'Nguyễn Minh Tuấn';
  return `
<table style="width:100%;border-collapse:collapse;border:none;margin-top:20px;font-family:'Times New Roman',serif;">
  <tr>
    <td style="width:50%;border:none;vertical-align:top;padding:4px 8px;font-size:11.5pt;line-height:1.45;">
      <div style="font-weight:bold;font-style:italic;">Nơi nhận:</div>
      <div>- Như trên;</div>
      <div>- Ban Lãnh đạo (để báo cáo);</div>
      <div>- Các phòng/ban liên quan (để thực hiện);</div>
      <div>- Lưu: VT, HC.</div>
    </td>
    <td style="width:50%;border:none;text-align:center;vertical-align:top;padding:4px 8px;font-size:13pt;">
      <div style="font-weight:bold;">TM. BAN LÃNH ĐẠO</div>
      <div style="font-weight:bold;">${signerTitle}</div>
      <div style="font-style:italic;font-size:11.5pt;color:#475569;margin-top:2px;">(Ký, ghi rõ họ tên và đóng dấu)</div>
      <div style="height:66px;"></div>
      <div style="font-weight:bold;">${signerName}</div>
    </td>
  </tr>
</table>
`;
}

export const VinaDocNd30CheckerModal: React.FC<VinaDocNd30CheckerModalProps> = ({
  open,
  lang,
  title,
  payload,
  onApplyPayload,
  onInsertBlock,
  onClose,
}) => {
  const isVi = lang === 'vi';

  const audit = useMemo(() => {
    const plain = stripHtml(payload.html || '');
    const lower = plain.toLowerCase();

    const hasA4 = (payload.pageSize || 'A4') === 'A4';
    const hasMargins = payload.margins === 'vn_official';
    const hasTimesFont = (payload.fontFamily || '').toLowerCase().includes('times');
    const spacing = Number(payload.lineSpacing || 1.3);
    const hasLineSpacing = spacing >= 1.1 && spacing <= 1.38;
    const hasQuocHieu =
      lower.includes('cộng hòa xã hội chủ nghĩa việt nam') &&
      (lower.includes('độc lập - tự do - hạnh phúc') || lower.includes('độc lập – tự do – hạnh phúc'));
    const hasDateNumber =
      /ngày\s+\d{1,2}\s+tháng\s+\d{1,2}\s+năm\s+\d{4}/i.test(plain) ||
      /số\s*[:.]/i.test(plain);
    const hasRecipientAndSign =
      lower.includes('nơi nhận') ||
      lower.includes('ký, ghi rõ họ tên') ||
      lower.includes('giám đốc') ||
      lower.includes('thủ trưởng') ||
      lower.includes('tm.');

    const criteria: Nd30Criterion[] = [
      {
        id: 'page_size',
        label: isVi ? 'Khổ giấy chuẩn A4 (210 × 297 mm)' : 'A4 Paper Size (210 × 297 mm)',
        ref: 'Mục I.1 · Phụ lục I',
        weight: 10,
        passed: hasA4,
        detail: hasA4
          ? isVi
            ? 'Đang thiết lập khổ giấy A4 chuẩn hành chính.'
            : 'Currently configured as A4.'
          : isVi
            ? `Đang dùng khổ ${payload.pageSize}. Cần chuyển sang A4.`
            : `Currently ${payload.pageSize}. Switch to A4.`,
        fixLabel: isVi ? 'Đặt A4' : 'Set A4',
      },
      {
        id: 'margins',
        label: isVi ? 'Căn lề NĐ30 (Trái 30mm · Phải 15mm · Trên/Dưới 20mm)' : 'Decree 30 Margins (L30/R15/T20/B20mm)',
        ref: 'Mục I.2 · Phụ lục I',
        weight: 15,
        passed: hasMargins,
        detail: hasMargins
          ? isVi
            ? 'Đã áp dụng bộ lề chuẩn Nghị định 30/2020/NĐ-CP.'
            : 'Decree 30 official margins active.'
          : isVi
            ? 'Lề hiện tại chưa theo chuẩn văn bản hành chính Việt Nam.'
            : 'Margins are not set to VN official layout.',
        fixLabel: isVi ? 'Căn lề NĐ30' : 'Apply NĐ30 Margins',
      },
      {
        id: 'font',
        label: isVi ? 'Phông chữ tiếng Việt Times New Roman (Unicode)' : 'Times New Roman Unicode Font',
        ref: 'Điều 8 · NĐ 30/2020',
        weight: 15,
        passed: hasTimesFont,
        detail: hasTimesFont
          ? isVi
            ? 'Đang dùng phông chữ chuẩn Times New Roman.'
            : 'Using Times New Roman.'
          : isVi
            ? `Phông hiện tại là "${payload.fontFamily || 'Mặc định'}". Chuẩn NĐ30 yêu cầu Times New Roman.`
            : `Current font is "${payload.fontFamily}". Should be Times New Roman.`,
        fixLabel: isVi ? 'Đổi Times New Roman' : 'Set Times New Roman',
      },
      {
        id: 'spacing',
        label: isVi ? 'Khoảng cách dòng chuẩn (1.15 – 1.35)' : 'Line Spacing (1.15 – 1.35)',
        ref: 'Mục I.4 · Phụ lục I',
        weight: 10,
        passed: hasLineSpacing,
        detail: hasLineSpacing
          ? isVi
            ? `Giãn dòng hiện tại ${spacing.toFixed(2)} nằm trong ngưỡng chuẩn.`
            : `Line spacing ${spacing.toFixed(2)} is compliant.`
          : isVi
            ? `Giãn dòng hiện tại ${spacing.toFixed(2)} hơi rộng/hẹp, nên đặt 1.25.`
            : `Line spacing ${spacing.toFixed(2)} should be set to 1.25.`,
        fixLabel: isVi ? 'Đặt giãn dòng 1.25' : 'Set 1.25 spacing',
      },
      {
        id: 'quochieu',
        label: isVi ? 'Quốc hiệu & Tiêu ngữ đầy đủ' : 'National Motto & Header',
        ref: 'Mục II.1 · Phụ lục I',
        weight: 20,
        passed: hasQuocHieu,
        detail: hasQuocHieu
          ? isVi
            ? 'Đã phát hiện đầy đủ Quốc hiệu & Tiêu ngữ chuẩn.'
            : 'National header & motto detected.'
          : isVi
            ? 'Chưa thấy Quốc hiệu "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM" & Tiêu ngữ ở đầu trang.'
            : 'Missing official national header and motto.',
        fixLabel: isVi ? 'Chèn đầu trang NĐ30' : 'Insert Header',
      },
      {
        id: 'date_num',
        label: isVi ? 'Số, ký hiệu & Địa danh, ngày tháng năm' : 'Document No. & Date Line',
        ref: 'Mục II.3–4 · Phụ lục I',
        weight: 15,
        passed: hasDateNumber,
        detail: hasDateNumber
          ? isVi
            ? 'Đã có thông tin Số ký hiệu hoặc Địa danh – ngày tháng năm.'
            : 'Numbering/date metadata found.'
          : isVi
            ? 'Thiếu dòng "Số: .../..." hoặc "ngày ... tháng ... năm ...".'
            : 'Missing document number or Vietnamese date line.',
        fixLabel: isVi ? 'Bổ sung Số & Ngày' : 'Add No. & Date',
      },
      {
        id: 'sign_footer',
        label: isVi ? 'Khối Nơi nhận & Thẩm quyền ký đóng dấu' : 'Recipients & Signature Authority Block',
        ref: 'Mục II.7–9 · Phụ lục I',
        weight: 15,
        passed: hasRecipientAndSign,
        detail: hasRecipientAndSign
          ? isVi
            ? 'Đã có phần Nơi nhận / Khối chức danh người ký.'
            : 'Recipients/signature block present.'
          : isVi
            ? 'Thiếu bảng 2 cột Nơi nhận (trái) & Chức danh ký tên đóng dấu (phải).'
            : 'Missing recipients & signature authority block.',
        fixLabel: isVi ? 'Chèn Nơi nhận & Chữ ký' : 'Insert Signature Block',
      },
    ];

    const score = criteria.reduce((sum, item) => sum + (item.passed ? item.weight : 0), 0);
    const passedCount = criteria.filter((c) => c.passed).length;
    return { criteria, score, passedCount };
  }, [payload, isVi]);

  if (!open) return null;

  const handleFixSingle = (criterionId: string) => {
    const next: WordPayload = { ...payload };
    let toast = '';
    if (criterionId === 'page_size') {
      next.pageSize = 'A4';
      next.orientation = 'portrait';
      toast = isVi ? 'Đã chuyển khổ giấy sang A4 dọc chuẩn NĐ30.' : 'Switched page size to A4 Portrait.';
    } else if (criterionId === 'margins') {
      next.margins = 'vn_official';
      toast = isVi ? 'Đã căn lề chuẩn NĐ30 (Trái 30mm · Phải 15mm · Trên/Dưới 20mm).' : 'Applied Decree 30 margins.';
    } else if (criterionId === 'font') {
      next.fontFamily = 'Times New Roman';
      toast = isVi ? 'Đã chuyển phông chữ văn bản sang Times New Roman.' : 'Switched font to Times New Roman.';
    } else if (criterionId === 'spacing') {
      next.lineSpacing = 1.25;
      toast = isVi ? 'Đã đặt giãn dòng chuẩn 1.25.' : 'Set line spacing to 1.25.';
    } else if (criterionId === 'quochieu' || criterionId === 'date_num') {
      next.html = `${buildNd30HeaderBlockHtml(title || 'VĂN BẢN HÀNH CHÍNH')}${payload.html || ''}`;
      toast = isVi ? 'Đã chèn Quốc hiệu, Tiêu ngữ, Số ký hiệu & Ngày tháng ở đầu trang.' : 'Inserted Decree 30 header.';
    } else if (criterionId === 'sign_footer') {
      next.html = `${payload.html || ''}${buildNd30FooterSignatureHtml()}`;
      toast = isVi ? 'Đã bổ sung khối Nơi nhận & Thẩm quyền ký cuối văn bản.' : 'Appended Recipients & Signature block.';
    }
    onApplyPayload(next, toast);
  };

  const handleAutoFormatAll = () => {
    const plain = stripHtml(payload.html || '').toLowerCase();
    const needsHeader = !plain.includes('cộng hòa xã hội chủ nghĩa việt nam');
    const needsFooter = !plain.includes('nơi nhận') && !plain.includes('ký, ghi rõ họ tên');

    let nextHtml = payload.html || '';
    if (needsHeader) {
      nextHtml = `${buildNd30HeaderBlockHtml(title || 'VĂN BẢN HÀNH CHÍNH')}${nextHtml}`;
    }
    if (needsFooter) {
      nextHtml = `${nextHtml}${buildNd30FooterSignatureHtml()}`;
    }

    onApplyPayload(
      {
        ...payload,
        pageSize: 'A4',
        orientation: 'portrait',
        margins: 'vn_official',
        fontFamily: 'Times New Roman',
        lineSpacing: 1.25,
        showPageNumbers: true,
        pageNumberPosition: 'header_center',
        pageNumberFormat: 'arabic',
        differentFirstPage: true,
        html: nextHtml,
      },
      isVi
        ? 'Đã chuẩn hóa toàn bộ văn bản đạt 100/100 chuẩn Nghị định 30/2020/NĐ-CP!'
        : 'Formatted document to 100/100 Decree 30/2020/NĐ-CP compliance!'
    );
  };

  const scoreColor =
    audit.score >= 85
      ? 'text-emerald-600 dark:text-emerald-400'
      : audit.score >= 60
        ? 'text-amber-600 dark:text-amber-400'
        : 'text-rose-600 dark:text-rose-400';

  const scoreRingStroke =
    audit.score >= 85 ? '#10b981' : audit.score >= 60 ? '#f59e0b' : '#f43f5e';

  const circumference = 2 * Math.PI * 38;
  const dashOffset = circumference - (audit.score / 100) * circumference;

  return (
    <div className="fixed inset-0 z-[120] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-3xl max-h-[90vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-red-700 via-rose-700 to-amber-600 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-xs flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold truncate">
                {isVi
                  ? 'Kiểm định & Chuẩn hóa Thể thức Nghị định 30/2020/NĐ-CP'
                  : 'Decree 30/2020/NĐ-CP Compliance Grader & Auto-Formatter'}
              </h2>
              <p className="text-xs text-rose-100 truncate">
                {isVi
                  ? 'Chấm điểm 7 tiêu chí thể thức hành chính Việt Nam và chuẩn hóa toàn bộ chỉ với 1 chạm'
                  : 'Audit 7 Vietnamese administrative formatting standards and auto-fix in 1 click'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition-colors shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Score Card */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
                <svg className="w-24 h-24 -rotate-90" viewBox="0 0 92 92">
                  <circle
                    cx="46"
                    cy="46"
                    r="38"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="8"
                    className="text-slate-200 dark:text-slate-700"
                  />
                  <circle
                    cx="46"
                    cy="46"
                    r="38"
                    fill="none"
                    stroke={scoreRingStroke}
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                    className="transition-all duration-500"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className={`text-2xl font-extrabold tabular-nums ${scoreColor}`}>
                    {audit.score}
                  </span>
                  <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                    / 100 điểm
                  </span>
                </div>
              </div>
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                  <Award className="w-4 h-4 text-amber-500" />
                  <span>
                    {audit.score >= 85
                      ? isVi
                        ? 'Đạt chuẩn thể thức NĐ30/2020/NĐ-CP'
                        : 'Decree 30 Compliant'
                      : audit.score >= 60
                        ? isVi
                          ? 'Khá tốt — Cần hoàn thiện vài mục thể thức'
                          : 'Partially Compliant — Minor fixes needed'
                        : isVi
                          ? 'Chưa đạt chuẩn hành chính — Nên chuẩn hóa 1 chạm'
                          : 'Not Compliant — Recommended 1-click format'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {isVi
                    ? `Đạt ${audit.passedCount}/${audit.criteria.length} tiêu chí kỹ thuật trình bày văn bản hành chính.`
                    : `Passed ${audit.passedCount}/${audit.criteria.length} administrative criteria.`}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleAutoFormatAll}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white text-xs font-bold shadow-md transition-all shrink-0"
            >
              <Wand2 className="w-4 h-4" />
              <span>{isVi ? 'Chuẩn hóa 1 chạm (100 điểm)' : '1-Click Auto-Format (100%)'}</span>
            </button>
          </div>

          {/* Criteria List */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {isVi ? 'Chi tiết 7 tiêu chí kiểm định' : '7-Point Compliance Checklist'}
            </h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              {audit.criteria.map((c) => (
                <div
                  key={c.id}
                  className="px-4 py-3 flex items-start justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    {c.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {c.label}
                        </span>
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                          {c.ref} · {c.weight}đ
                        </span>
                      </div>
                      <p className="text-[11.5px] text-slate-600 dark:text-slate-400 mt-0.5">
                        {c.detail}
                      </p>
                    </div>
                  </div>
                  {!c.passed && c.fixLabel && (
                    <button
                      type="button"
                      onClick={() => handleFixSingle(c.id)}
                      className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 text-[11px] font-bold whitespace-nowrap shrink-0"
                    >
                      {c.fixLabel}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Quick Official Blocks */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {isVi ? 'Chèn nhanh Khối thể thức tại vị trí con trỏ' : 'Quick Insert Administrative Blocks'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onInsertBlock(
                    buildNd30HeaderBlockHtml(title || 'QUYẾT ĐỊNH / KẾ HOẠCH'),
                    isVi ? 'Đã chèn Quốc hiệu & Tiêu ngữ NĐ30.' : 'Inserted Decree 30 Header.'
                  );
                  onClose();
                }}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:border-rose-400 text-left transition-all"
              >
                <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <FileCheck2 className="w-3.5 h-3.5 text-rose-600" />
                  <span>{isVi ? 'Quốc hiệu & Tiêu ngữ' : 'Official Header'}</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  {isVi ? 'Bảng 2 cột Tên cơ quan, Số hiệu & Địa danh ngày tháng' : '2-col header with agency & date'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  onInsertBlock(
                    `<div style="font-family:'Times New Roman',serif;font-size:13pt;line-height:1.35;margin:10px 0;"><p style="font-style:italic;margin:4px 0;">Căn cứ Luật Tổ chức chính quyền / Điều lệ tổ chức hoạt động của đơn vị;</p><p style="font-style:italic;margin:4px 0;">Căn cứ kế hoạch công tác năm ${new Date().getFullYear()} và tình hình thực tế;</p><p style="font-style:italic;margin:4px 0;">Theo đề nghị của Trưởng phòng Hành chính – Tổng hợp,</p></div>`,
                    isVi ? 'Đã chèn Khối Căn cứ pháp lý in nghiêng.' : 'Inserted legal grounds block.'
                  );
                  onClose();
                }}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:border-rose-400 text-left transition-all"
              >
                <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                  <span>{isVi ? 'Khối Căn cứ pháp lý' : 'Legal Grounds Block'}</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  {isVi ? 'Các đoạn "Căn cứ..." in nghiêng chuẩn Quyết định / Kế hoạch' : 'Italicized legal grounds lines'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  onInsertBlock(
                    buildNd30FooterSignatureHtml(),
                    isVi ? 'Đã chèn Nơi nhận & Khối chữ ký 2 cột.' : 'Inserted Recipients & Signature block.'
                  );
                  onClose();
                }}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:border-rose-400 text-left transition-all"
              >
                <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{isVi ? 'Nơi nhận & Chữ ký' : 'Recipients & Sign'}</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  {isVi ? 'Trái: Nơi nhận + Lưu VT · Phải: TM. Ban Lãnh đạo ký đóng dấu' : '2-column recipients & authority'}
                </p>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
