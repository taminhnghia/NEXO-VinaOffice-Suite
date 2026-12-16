import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  CheckSquare,
  Crop,
  Download,
  FileCheck2,
  GraduationCap,
  Image as ImageIcon,
  ListTree,
  Sigma,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type { AppLanguage, WordPayload } from '../types';

interface WordStudentPackModalProps {
  lang: AppLanguage;
  currentHtml: string;
  onApplyPresetFormat: (patch: Partial<WordPayload>, cleanText: boolean, label: string) => void;
  onInsertHtml: (html: string, label: string) => void;
  onClose: () => void;
}

type ModalTab = 'format_templates' | 'symbols_math' | 'image_crop';

const OFFICE_SYMBOLS = [
  '☑', '☐', '☒', '✓', '✗', '★', '☆', '•', '‣', '➔', '⇒', '→', '↔',
  '©', '®', '™', '§', '¶', '№', '₫', '€', '£', '¥', '°C', '‰', '…', '—', '«', '»', '☎', '✉',
];

const MATH_SYMBOLS = [
  '±', '×', '÷', '≠', '≈', '≡', '≤', '≥', '∞', '√', '∛', '∑', '∏', '∫', '∂', '∆',
  'π', 'α', 'β', 'γ', 'δ', 'θ', 'λ', 'μ', 'σ', 'φ', 'Ω', '∈', '∉', '⊂', '∪', '∩', '∀', '∃',
  'x²', 'x³', 'xⁿ', 'H₂O', 'CO₂', 'H₂SO₄', 'NaCl', '°',
];

const MATH_BLOCKS: { label: string; preview: string; html: string }[] = [
  {
    label: 'Phân số (a / b)',
    preview: 'a / b',
    html: `<span style="display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;margin:0 4px;font-family:'Times New Roman',serif;font-style:italic;line-height:1.1;"><span style="border-bottom:1px solid #0f172a;padding:0 4px;">a + b</span><span style="padding:0 4px;">2c</span></span>&nbsp;`,
  },
  {
    label: 'Nghiệm PT bậc 2',
    preview: 'x = (-b ± √Δ) / 2a',
    html: `<p style="text-align:center;font-family:'Times New Roman',serif;font-size:14pt;margin:8px 0;"><em>x</em><sub>1,2</sub> = <span style="display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;line-height:1.1;"><span style="border-bottom:1px solid #0f172a;padding:0 6px;">−<em>b</em> ± √(<em>b</em><sup>2</sup> − 4<em>ac</em>)</span><span>2<em>a</em></span></span></p>`,
  },
  {
    label: 'Tích phân xác định',
    preview: '∫₀¹ f(x)dx',
    html: `<p style="text-align:center;font-family:'Times New Roman',serif;font-size:15pt;margin:8px 0;"><em>I</em> = <span style="font-size:20pt;vertical-align:middle;">∫</span><sub><em>a</em></sub><sup><em>b</em></sup> <em>f</em>(<em>x</em>) d<em>x</em> = <em>F</em>(<em>b</em>) − <em>F</em>(<em>a</em>)</p>`,
  },
  {
    label: 'Tổng Sigma (∑)',
    preview: '∑(i=1..n) xᵢ',
    html: `<p style="text-align:center;font-family:'Times New Roman',serif;font-size:14pt;margin:8px 0;"><em>x̄</em> = <span style="display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;line-height:1.1;"><span style="border-bottom:1px solid #0f172a;padding:0 4px;">1</span><span><em>n</em></span></span> ∑<sub><em>i</em>=1</sub><sup><em>n</em></sup> <em>x<sub>i</sub></em></p>`,
  },
  {
    label: 'Ma trận 2×2',
    preview: '[ a  b ; c  d ]',
    html: `<table style="display:inline-table;border-collapse:collapse;border-left:2px solid #0f172a;border-right:2px solid #0f172a;margin:6px 8px;vertical-align:middle;"><tr><td style="border:none;padding:2px 8px;text-align:center;">a<sub>11</sub></td><td style="border:none;padding:2px 8px;text-align:center;">a<sub>12</sub></td></tr><tr><td style="border:none;padding:2px 8px;text-align:center;">a<sub>21</sub></td><td style="border:none;padding:2px 8px;text-align:center;">a<sub>22</sub></td></tr></table>`,
  },
  {
    label: 'Checklist công việc',
    preview: '☑ Mục 1 · ☐ Mục 2',
    html: `<ul style="list-style:none;padding-left:4px;margin:8px 0;"><li>☑ Hoàn thành đề cương chi tiết</li><li>☐ Thu thập số liệu &amp; phân tích bảng biểu</li><li>☐ Chỉnh sửa định dạng chuẩn &amp; nộp bài</li></ul>`,
  },
];

export const WordStudentPackModal: React.FC<WordStudentPackModalProps> = ({
  lang,
  currentHtml,
  onApplyPresetFormat,
  onInsertHtml,
  onClose,
}) => {
  const [tab, setTab] = useState<ModalTab>('format_templates');

  // Student cover page quick fields
  const [schoolName, setSchoolName] = useState('TRƯỜNG ĐẠI HỌC QUỐC GIA TP. HỒ CHÍ MINH');
  const [facultyName, setFacultyName] = useState('KHOA KINH TẾ — CÔNG NGHỆ THÔNG TIN');
  const [thesisTitle, setThesisTitle] = useState('BÁO CÁO TIỂU LUẬN CHUYÊN ĐỀ HỌC PHẦN');
  const [studentName, setStudentName] = useState('Nguyễn Văn A — MSSV: 21520001');
  const [advisorName, setAdvisorName] = useState('TS. Trần Minh B');

  // Image Crop & Frame Studio state
  const [imgSrc, setImgSrc] = useState<string>('');
  const [aspectPreset, setAspectPreset] = useState<'free' | '16:9' | '4:3' | '1:1' | '3:4' | '2:3'>('4:3');
  const [brightness, setBrightness] = useState<number>(100);
  const [contrast, setContrast] = useState<number>(100);
  const [borderRadius, setBorderRadius] = useState<number>(8);
  const [borderStyle, setBorderStyle] = useState<'none' | 'thin' | 'polaroid' | 'shadow'>('shadow');
  const [imgWidthPx, setImgWidthPx] = useState<number>(360);
  const [croppedDataUrl, setCroppedDataUrl] = useState<string>('');
  const imgElRef = useRef<HTMLImageElement | null>(null);

  // Re-render cropped preview canvas whenever image/settings change
  useEffect(() => {
    if (!imgSrc) {
      setCroppedDataUrl('');
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imgElRef.current = img;
      const sw = img.naturalWidth;
      const sh = img.naturalHeight;
      let targetRatio = sw / sh;
      if (aspectPreset === '16:9') targetRatio = 16 / 9;
      else if (aspectPreset === '4:3') targetRatio = 4 / 3;
      else if (aspectPreset === '1:1') targetRatio = 1;
      else if (aspectPreset === '3:4') targetRatio = 3 / 4; // Ảnh thẻ 3x4
      else if (aspectPreset === '2:3') targetRatio = 2 / 3; // Ảnh thẻ 4x6

      let cropW = sw;
      let cropH = sh;
      if (sw / sh > targetRatio) {
        cropW = Math.round(sh * targetRatio);
      } else {
        cropH = Math.round(sw / targetRatio);
      }
      const sx = Math.round((sw - cropW) / 2);
      const sy = Math.round((sh - cropH) / 2);

      const maxOut = 900;
      const scale = Math.min(1, maxOut / Math.max(cropW, cropH));
      const outW = Math.max(60, Math.round(cropW * scale));
      const outH = Math.max(60, Math.round(cropH * scale));

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.filter = `brightness(${brightness}%) contrast(${contrast}%)`;
      ctx.drawImage(img, sx, sy, cropW, cropH, 0, 0, outW, outH);
      setCroppedDataUrl(canvas.toDataURL('image/jpeg', 0.9));
    };
    img.src = imgSrc;
  }, [imgSrc, aspectPreset, brightness, contrast]);

  const buildAutoTocHtml = (): string => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(currentHtml || '', 'text/html');
    const headings = Array.from(doc.querySelectorAll('h1, h2, h3'));
    if (headings.length === 0) {
      return `<div style="border:1px solid #cbd5e1;border-radius:8px;padding:14px 18px;margin:12px 0;background:#f8fafc;"><p style="font-weight:700;text-align:center;margin:0 0 8px 0;font-size:13pt;">MỤC LỤC</p><p style="margin:4px 0;font-size:12pt;">1. Mở đầu ......................................................................................... Trang 1</p><p style="margin:4px 0;font-size:12pt;">2. Nội dung nghiên cứu .................................................................. Trang 2</p><p style="margin:4px 0;font-size:12pt;">3. Kết luận &amp; Kiến nghị ................................................................. Trang 5</p></div>`;
    }
    const items = headings
      .map((h, idx) => {
        const level = Number(h.tagName.slice(1));
        const pad = level === 1 ? 0 : level === 2 ? 18 : 34;
        const weight = level === 1 ? '700' : '400';
        const text = (h.textContent || `Mục ${idx + 1}`).trim();
        const estPage = Math.max(1, Math.floor(idx / 2) + 1);
        return `<div style="display:flex;justify-content:space-between;padding-left:${pad}px;margin:4px 0;font-weight:${weight};font-size:12pt;"><span>${text}</span><span style="color:#64748b;">Trang ${estPage}</span></div>`;
      })
      .join('');
    return `<div style="border:1px solid #cbd5e1;border-radius:8px;padding:16px 20px;margin:14px 0;background:#f8fafc;"><p style="font-weight:700;text-align:center;margin:0 0 10px 0;font-size:14pt;letter-spacing:0.5px;">MỤC LỤC TỰ ĐỘNG</p>${items}</div><p></p>`;
  };

  const buildStudentCoverHtml = () => `
    <div style="border:3px double #1e293b;padding:28px 24px;margin:12px 0 24px 0;text-align:center;font-family:'Times New Roman',serif;">
      <p style="font-size:13pt;font-weight:700;margin:0;">BỘ GIÁO DỤC VÀ ĐÀO TẠO</p>
      <p style="font-size:13pt;font-weight:700;margin:4px 0;">${schoolName}</p>
      <p style="font-size:12pt;font-weight:700;margin:4px 0 28px 0;text-decoration:underline;">${facultyName}</p>
      <p style="font-size:16pt;font-weight:700;margin:24px 0 12px 0;color:#0f172a;">${thesisTitle}</p>
      <p style="font-size:13pt;font-style:italic;margin:0 0 36px 0;">Tên đề tài: Ứng dụng chuyển đổi số trong quản trị văn phòng và phân tích dữ liệu</p>
      <table style="width:82%;margin:24px auto;border-collapse:collapse;text-align:left;font-size:12.5pt;">
        <tr><td style="border:none;padding:5px;width:42%;font-weight:700;">Giảng viên hướng dẫn:</td><td style="border:none;padding:5px;">${advisorName}</td></tr>
        <tr><td style="border:none;padding:5px;font-weight:700;">Sinh viên thực hiện:</td><td style="border:none;padding:5px;">${studentName}</td></tr>
        <tr><td style="border:none;padding:5px;font-weight:700;">Lớp / Khóa:</td><td style="border:none;padding:5px;">CQ-2025 · Học kỳ I</td></tr>
      </table>
      <p style="margin-top:42px;font-size:12pt;font-weight:700;">TP. HỒ CHÍ MINH — NĂM ${new Date().getFullYear()}</p>
    </div><p></p>`;

  const buildStudentCvHtml = () => `
    <table style="width:100%;border-collapse:collapse;font-family:Arial,sans-serif;margin:10px 0;">
      <tr>
        <td style="width:34%;background:#1e3a8a;color:#ffffff;padding:18px;vertical-align:top;border:none;">
          <h2 style="margin:0 0 4px 0;font-size:16pt;color:#ffffff;">NGUYỄN VĂN A</h2>
          <p style="margin:0 0 14px 0;font-size:10pt;color:#bfdbfe;">Thực tập sinh Phân tích Kinh doanh / Hành chính</p>
          <p style="font-weight:700;border-bottom:1px solid #60a5fa;padding-bottom:3px;font-size:10.5pt;">LIÊN HỆ</p>
          <p style="font-size:9.5pt;line-height:1.6;">☎ 0901 234 567<br/>✉ nguyenvana@student.edu.vn<br/>📍 Quận 1, TP. Hồ Chí Minh</p>
          <p style="font-weight:700;border-bottom:1px solid #60a5fa;padding-bottom:3px;font-size:10.5pt;margin-top:14px;">KỸ NĂNG</p>
          <ul style="font-size:9.5pt;padding-left:16px;line-height:1.6;">
            <li>Excel Pro (Pivot, VLOOKUP, Dashboard)</li>
            <li>Soạn thảo văn bản NĐ 30, PowerPoint</li>
            <li>Tiếng Anh TOEIC 750+</li>
          </ul>
        </td>
        <td style="width:66%;padding:18px;vertical-align:top;border:1px solid #e2e8f0;">
          <h3 style="margin:0 0 6px 0;color:#1e3a8a;border-bottom:2px solid #1e3a8a;padding-bottom:3px;font-size:11.5pt;">MỤC TIÊU NGHỀ NGHIỆP</h3>
          <p style="font-size:10.5pt;line-height:1.5;">Sinh viên năm cuối đạt GPA 3.55/4.0, mong muốn ứng dụng kỹ năng phân tích số liệu và tổ chức công việc văn phòng tại môi trường chuyên nghiệp.</p>
          <h3 style="margin:14px 0 6px 0;color:#1e3a8a;border-bottom:2px solid #1e3a8a;padding-bottom:3px;font-size:11.5pt;">HỌC VẤN</h3>
          <p style="font-size:10.5pt;margin:0;"><strong>Đại học Kinh tế — Chuyên ngành Quản trị Kinh doanh</strong> (2022 – 2026)</p>
          <p style="font-size:10pt;color:#475569;margin:2px 0 10px 0;">GPA tích lũy: 3.55 / 4.0 · Học bổng Khuyến khích học tập 3 học kỳ liên tiếp.</p>
          <h3 style="margin:14px 0 6px 0;color:#1e3a8a;border-bottom:2px solid #1e3a8a;padding-bottom:3px;font-size:11.5pt;">DỰ ÁN &amp; HOẠT ĐỘNG</h3>
          <ul style="font-size:10pt;padding-left:18px;line-height:1.55;">
            <li><strong>Trưởng nhóm Nghiên cứu Khoa học SV:</strong> Xây dựng mô hình dự báo doanh thu bán lẻ trên Excel đạt Giải Nhì cấp Khoa.</li>
            <li><strong>CLB Sinh viên Tình nguyện:</strong> Điều phối hậu cần và lập bảng ngân sách cho sự kiện 300 sinh viên.</li>
          </ul>
        </td>
      </tr>
    </table><p></p>`;

  const buildMeetingMinutesHtml = () => `
    <div style="font-family:'Times New Roman',serif;font-size:13pt;line-height:1.5;">
      <p style="text-align:center;font-weight:700;margin:0;">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</p>
      <p style="text-align:center;font-weight:700;text-decoration:underline;margin:2px 0 14px 0;">Độc lập - Tự do - Hạnh phúc</p>
      <h2 style="text-align:center;margin:8px 0;">BIÊN BẢN HỌP NHÓM &amp; PHÂN CÔNG CÔNG VIỆC</h2>
      <p><strong>Thời gian:</strong> ${new Date().toLocaleDateString('vi-VN')} &nbsp;|&nbsp; <strong>Địa điểm:</strong> Phòng họp / Online</p>
      <p><strong>Thành phần tham dự:</strong> Chủ trì, Thư ký và các thành viên nhóm.</p>
      <table style="width:100%;border-collapse:collapse;margin:10px 0;">
        <tr style="background:#f1f5f9;">
          <th style="border:1px solid #94a3b8;padding:6px;">STT</th>
          <th style="border:1px solid #94a3b8;padding:6px;">Hạng mục công việc</th>
          <th style="border:1px solid #94a3b8;padding:6px;">Người phụ trách</th>
          <th style="border:1px solid #94a3b8;padding:6px;">Hạn hoàn thành</th>
          <th style="border:1px solid #94a3b8;padding:6px;">Trạng thái</th>
        </tr>
        <tr><td style="border:1px solid #94a3b8;padding:6px;text-align:center;">1</td><td style="border:1px solid #94a3b8;padding:6px;">Tổng hợp tài liệu &amp; đề cương</td><td style="border:1px solid #94a3b8;padding:6px;">Nguyễn Văn A</td><td style="border:1px solid #94a3b8;padding:6px;text-align:center;">15/12</td><td style="border:1px solid #94a3b8;padding:6px;">☑ Đang làm</td></tr>
        <tr><td style="border:1px solid #94a3b8;padding:6px;text-align:center;">2</td><td style="border:1px solid #94a3b8;padding:6px;">Xử lý số liệu Excel &amp; biểu đồ</td><td style="border:1px solid #94a3b8;padding:6px;">Trần Thị B</td><td style="border:1px solid #94a3b8;padding:6px;text-align:center;">18/12</td><td style="border:1px solid #94a3b8;padding:6px;">☐ Chưa bắt đầu</td></tr>
      </table>
      <p style="margin-top:16px;"><em>Biên bản kết thúc cùng ngày và đã được các thành viên thống nhất thông qua.</em></p>
    </div><p></p>`;

  const handleInsertCroppedImage = () => {
    if (!croppedDataUrl) return;
    const frameCss =
      borderStyle === 'thin'
        ? 'border:2px solid #cbd5e1;padding:4px;background:#fff;'
        : borderStyle === 'polaroid'
        ? 'border:1px solid #cbd5e1;padding:10px 10px 28px 10px;background:#fff;box-shadow:0 4px 14px rgba(15,23,42,0.12);'
        : borderStyle === 'shadow'
        ? 'box-shadow:0 8px 20px rgba(15,23,42,0.18);'
        : '';
    const html = `<p style="text-align:center;margin:12px 0;"><img src="${croppedDataUrl}" alt="Edited Photo" style="width:${imgWidthPx}px;max-width:100%;height:auto;border-radius:${borderRadius}px;${frameCss}" /></p><p></p>`;
    onInsertHtml(html, lang === 'vi' ? 'Đã chèn ảnh đã cắt & tạo khung vào Word!' : 'Inserted cropped image!');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-4">
      <div className="w-full max-w-3xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-blue-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {lang === 'vi'
                  ? 'Bộ Tiện ích Văn phòng & Sinh viên Pro (Word)'
                  : 'Office & Student Word Pro Pack'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {lang === 'vi'
                  ? 'Chuẩn NĐ 30 / Luận văn 1-Click · Bìa Tiểu luận · CV · Ký hiệu Toán · Cắt Ảnh & Ảnh thẻ 3×4'
                  : '1-Click Formatting · Thesis Cover · CV · Math & Symbols · Image Crop & ID Photo'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap gap-1.5">
          {[
            { id: 'format_templates' as const, icon: FileCheck2, label: lang === 'vi' ? 'Chuẩn 1-Click & Mẫu Sinh viên' : '1-Click Format & Templates' },
            { id: 'symbols_math' as const, icon: Sigma, label: lang === 'vi' ? 'Ký tự Đặc biệt & Toán học' : 'Symbols & Math Blocks' },
            { id: 'image_crop' as const, icon: Crop, label: lang === 'vi' ? 'Cắt Ảnh, Khung & Ảnh thẻ 3×4' : 'Image Crop & ID Photo' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-t-lg border-b-2 transition-colors ${
                tab === t.id
                  ? 'border-blue-600 text-blue-700 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/30'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <t.icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-5 text-xs">
          {/* TAB 1: 1-CLICK STANDARDIZE & STUDENT TEMPLATES */}
          {tab === 'format_templates' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onApplyPresetFormat(
                      {
                        fontFamily: 'Times New Roman',
                        pageSize: 'A4',
                        orientation: 'portrait',
                        margins: 'custom',
                        customMargins: { top: 2, bottom: 2, left: 3, right: 1.5 },
                        lineSpacing: 1.3,
                        showPageNumbers: true,
                        pageNumberFormat: 'arabic',
                      },
                      true,
                      'Đã chuẩn hóa văn bản theo Nghị định 30/2020/NĐ-CP (Times New Roman, Lề 3-1.5-2-2cm)!'
                    );
                    onClose();
                  }}
                  className="p-4 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/60 dark:bg-blue-950/30 hover:border-blue-400 text-left space-y-1.5 transition-colors"
                >
                  <div className="font-bold text-blue-800 dark:text-blue-300 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    <span>1-Click Chuẩn Hành chính NĐ 30/2020</span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    Times New Roman · A4 dọc · Lề Trái 3cm, Phải 1.5cm, Trên/Dưới 2cm · Dọn khoảng trắng thừa &amp; bật số trang.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onApplyPresetFormat(
                      {
                        fontFamily: 'Times New Roman',
                        pageSize: 'A4',
                        orientation: 'portrait',
                        margins: 'custom',
                        customMargins: { top: 2.5, bottom: 2.5, left: 3.5, right: 2 },
                        lineSpacing: 1.5,
                        showPageNumbers: true,
                        pageNumberFormat: 'page_of_total',
                      },
                      true,
                      'Đã chuẩn hóa định dạng Luận văn / Tiểu luận Đại học (Lề 3.5-2-2.5-2.5cm, giãn dòng 1.5)!'
                    );
                    onClose();
                  }}
                  className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/30 hover:border-emerald-400 text-left space-y-1.5 transition-colors"
                >
                  <div className="font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                    <GraduationCap className="w-4 h-4" />
                    <span>1-Click Chuẩn Tiểu luận / Khóa luận ĐH</span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    Times New Roman · Lề đóng gáy 3.5cm trái / 2cm phải / 2.5cm trên-dưới · Giãn dòng 1.5 · Số trang Trang X/Y.
                  </p>
                </button>
              </div>

              {/* Quick Insert Auto-TOC & Templates */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onInsertHtml(buildAutoTocHtml(), 'Đã tạo Mục lục tự động từ các tiêu đề H1–H3!');
                    onClose();
                  }}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-blue-400 text-left space-y-1 bg-slate-50 dark:bg-slate-800/60"
                >
                  <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <ListTree className="w-3.5 h-3.5 text-blue-600" />
                    <span>Mục lục Tự động (TOC)</span>
                  </div>
                  <div className="text-[11px] text-slate-500">Quét H1/H2/H3 trong bài &amp; tạo mục lục ngay</div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onInsertHtml(buildStudentCvHtml(), 'Đã chèn mẫu CV Sinh viên / Thực tập sinh 2 cột!');
                    onClose();
                  }}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-blue-400 text-left space-y-1 bg-slate-50 dark:bg-slate-800/60"
                >
                  <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Mẫu CV Sinh viên 2 Cột</span>
                  </div>
                  <div className="text-[11px] text-slate-500">Bố cục hiện đại xin thực tập &amp; việc làm</div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onInsertHtml(buildMeetingMinutesHtml(), 'Đã chèn mẫu Biên bản họp nhóm & phân công!');
                    onClose();
                  }}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-blue-400 text-left space-y-1 bg-slate-50 dark:bg-slate-800/60"
                >
                  <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <CheckSquare className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Biên bản Họp &amp; Phân công</span>
                  </div>
                  <div className="text-[11px] text-slate-500">Chuẩn quốc hiệu + bảng phân việc deadline</div>
                </button>
              </div>

              {/* Customizable Thesis / Assignment Cover Page */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="font-bold text-slate-900 dark:text-white">
                  Tạo Trang Bìa Tiểu luận / Đồ án Sinh viên (Khung viền kép chuẩn)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    placeholder="Tên Trường Đại học"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                  <input
                    value={facultyName}
                    onChange={(e) => setFacultyName(e.target.value)}
                    placeholder="Tên Khoa / Viện"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                  <input
                    value={thesisTitle}
                    onChange={(e) => setThesisTitle(e.target.value)}
                    placeholder="Tiêu đề Tiểu luận / Đồ án"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 sm:col-span-2"
                  />
                  <input
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="Sinh viên thực hiện & MSSV"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                  <input
                    value={advisorName}
                    onChange={(e) => setAdvisorName(e.target.value)}
                    placeholder="Giảng viên hướng dẫn"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onInsertHtml(buildStudentCoverHtml(), 'Đã chèn Trang bìa Tiểu luận / Đồ án!');
                    onClose();
                  }}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                >
                  Chèn Trang Bìa vào Word
                </button>
              </div>
            </>
          )}

          {/* TAB 2: SYMBOLS, CHECKBOXES & MATH BLOCKS */}
          {tab === 'symbols_math' && (
            <div className="space-y-4">
              <div>
                <div className="font-semibold text-slate-700 dark:text-slate-200 mb-2">
                  Ký tự Văn phòng, Pháp lý &amp; Ô Đánh dấu (Nhấn để chèn)
                </div>
                <div className="grid grid-cols-8 sm:grid-cols-11 gap-1.5">
                  {OFFICE_SYMBOLS.map((sym) => (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => onInsertHtml(sym, `Đã chèn ký tự ${sym}`)}
                      className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-blue-500 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-base font-medium flex items-center justify-center"
                    >
                      {sym}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="font-semibold text-slate-700 dark:text-slate-200 mb-2">
                  Ký hiệu Toán học, Hy Lạp &amp; Công thức Hóa học
                </div>
                <div className="grid grid-cols-7 sm:grid-cols-10 gap-1.5">
                  {MATH_SYMBOLS.map((sym) => (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => onInsertHtml(sym, `Đã chèn ký hiệu ${sym}`)}
                      className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 text-sm font-serif font-semibold flex items-center justify-center"
                    >
                      {sym}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="font-semibold text-slate-700 dark:text-slate-200 mb-2">
                  Khối Công thức Toán đẹp &amp; Checklist nhanh
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {MATH_BLOCKS.map((blk) => (
                    <button
                      key={blk.label}
                      type="button"
                      onClick={() => {
                        onInsertHtml(blk.html, `Đã chèn ${blk.label}!`);
                        onClose();
                      }}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-blue-500 text-left flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/60"
                    >
                      <span className="font-semibold text-slate-800 dark:text-slate-100">{blk.label}</span>
                      <span className="font-serif text-slate-500 italic">{blk.preview}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: IMAGE CROP, FRAME & 3x4 ID PHOTO STUDIO */}
          {tab === 'image_crop' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Chọn ảnh từ máy tính</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const reader = new FileReader();
                      reader.onload = () => setImgSrc(String(reader.result || ''));
                      reader.readAsDataURL(f);
                    }}
                  />
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['free', 'Gốc'],
                      ['16:9', '16:9'],
                      ['4:3', '4:3'],
                      ['1:1', 'Vuông 1:1'],
                      ['3:4', 'Ảnh thẻ 3×4'],
                      ['2:3', 'Ảnh thẻ 4×6'],
                    ] as const
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setAspectPreset(val)}
                      className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold ${
                        aspectPreset === val
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              {croppedDataUrl ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                  <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-800/70 flex items-center justify-center min-h-[220px]">
                    <img
                      src={croppedDataUrl}
                      alt="Cropped preview"
                      style={{
                        borderRadius: `${borderRadius}px`,
                        maxHeight: '240px',
                        boxShadow: borderStyle === 'shadow' || borderStyle === 'polaroid' ? '0 8px 20px rgba(0,0,0,0.18)' : undefined,
                        border: borderStyle === 'thin' ? '2px solid #94a3b8' : undefined,
                        padding: borderStyle === 'polaroid' ? '8px 8px 22px 8px' : undefined,
                        backgroundColor: borderStyle === 'polaroid' ? '#fff' : undefined,
                      }}
                      className="max-w-full object-contain"
                    />
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="flex justify-between font-medium mb-1">
                        <span>Độ sáng</span>
                        <span className="font-mono">{brightness}%</span>
                      </label>
                      <input type="range" min={60} max={150} value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} className="w-full accent-blue-600" />
                    </div>
                    <div>
                      <label className="flex justify-between font-medium mb-1">
                        <span>Độ tương phản</span>
                        <span className="font-mono">{contrast}%</span>
                      </label>
                      <input type="range" min={60} max={160} value={contrast} onChange={(e) => setContrast(Number(e.target.value))} className="w-full accent-blue-600" />
                    </div>
                    <div>
                      <label className="flex justify-between font-medium mb-1">
                        <span>Bo góc</span>
                        <span className="font-mono">{borderRadius}px</span>
                      </label>
                      <input type="range" min={0} max={48} value={borderRadius} onChange={(e) => setBorderRadius(Number(e.target.value))} className="w-full accent-blue-600" />
                    </div>
                    <div>
                      <label className="flex justify-between font-medium mb-1">
                        <span>Chiều rộng chèn vào Word</span>
                        <span className="font-mono">{imgWidthPx}px</span>
                      </label>
                      <input type="range" min={110} max={640} step={10} value={imgWidthPx} onChange={(e) => setImgWidthPx(Number(e.target.value))} className="w-full accent-blue-600" />
                    </div>
                    <div>
                      <label className="block font-medium mb-1">Kiểu khung ảnh</label>
                      <select
                        value={borderStyle}
                        onChange={(e) => setBorderStyle(e.target.value as typeof borderStyle)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      >
                        <option value="shadow">Đổ bóng hiện đại</option>
                        <option value="thin">Viền mảnh tiêu chuẩn</option>
                        <option value="polaroid">Khung ảnh Polaroid</option>
                        <option value="none">Không khung</option>
                      </select>
                    </div>
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleInsertCroppedImage}
                        className="flex-1 py-2 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                      >
                        Chèn vào Word
                      </button>
                      <a
                        href={croppedDataUrl}
                        download={`anh_${aspectPreset.replace(':', 'x')}.jpg`}
                        className="inline-flex items-center gap-1 py-2 px-3 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Tải ảnh</span>
                      </a>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-10 rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-700 text-center text-slate-400 space-y-2">
                  <ImageIcon className="w-8 h-8 mx-auto opacity-50" />
                  <p>Tải ảnh lên để cắt tỉ lệ 16:9 / 4:3 / Vuông / Ảnh thẻ 3×4, 4×6, chỉnh sáng &amp; tạo khung chèn vào Word.</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
