import type { PptPayload, SlideElement, SlideItem, WordPayload } from '../types';
import {
  TEMPLATE_VISUAL_ASSETS,
  WORD_PAGE_BREAK_HTML,
  buildBarChartSvgHtml,
  buildCompanySignatureBlockHtml,
  buildDonutChartSvgHtml,
  buildGanttRoadmapSvgHtml,
  buildKpiStripHtml,
  buildOrgChartSvgHtml,
  buildProcessFlowSvgHtml,
  buildVisualBannerHtml,
  loadCompanyProfile,
} from '../utils/automationEngine';
import { RICH_SLIDE_IMAGES } from './richSlideTemplates';
import { buildBusinessDiagramSvg } from '../components/VinaSlideDiagramsAndDualViewModal';
import type { WorkspaceTemplateItem } from './workspaceTemplates';

function svgDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

function buildRichWordPayload(html: string, headerText: string, fontFamily = 'Plus Jakarta Sans'): WordPayload {
  const profile = loadCompanyProfile();
  return {
    html,
    pageSize: 'A4',
    orientation: 'portrait',
    margins: 'normal',
    fontFamily,
    lineSpacing: 1.45,
    headerText,
    footerText: profile.companyName || 'VinaOffice Suite',
    showPageNumbers: true,
    pageNumberPosition: 'footer_right',
    pageNumberFormat: 'page_of_total',
    pageNumberStartAt: 1,
    differentFirstPage: false,
    viewMode: 'print',
    zoom: 100,
  };
}

function buildMindmapLessonSvgHtml(): string {
  return `
<div style="margin:14px 0;padding:12px;border:1px solid #cbd5e1;border-radius:14px;background:#ffffff;">
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 320" style="width:100%;height:auto;display:block;">
    <defs>
      <linearGradient id="mmCenter" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#2563eb"/>
        <stop offset="100%" stop-color="#7c3aed"/>
      </linearGradient>
    </defs>
    <rect width="760" height="320" rx="14" fill="#f8fafc"/>
    <text x="380" y="28" text-anchor="middle" fill="#0f172a" font-family="Plus Jakarta Sans,Arial" font-size="14" font-weight="800">SƠ ĐỒ TƯ DUY BÀI HỌC — CẤU TRÚC 4 NHÁNH TRỌNG TÂM</text>
    <!-- Connectors -->
    <path d="M 300 155 C 245 155, 240 88, 195 88" stroke="#2563eb" stroke-width="3" fill="none"/>
    <path d="M 300 175 C 245 175, 240 242, 195 242" stroke="#10b981" stroke-width="3" fill="none"/>
    <path d="M 460 155 C 515 155, 520 88, 565 88" stroke="#f59e0b" stroke-width="3" fill="none"/>
    <path d="M 460 175 C 515 175, 520 242, 565 242" stroke="#e11d48" stroke-width="3" fill="none"/>
    <!-- Center Node -->
    <rect x="292" y="128" width="176" height="74" rx="20" fill="url(#mmCenter)"/>
    <text x="380" y="160" text-anchor="middle" fill="#ffffff" font-family="Plus Jakarta Sans,Arial" font-size="14" font-weight="800">CHỦ ĐỀ BÀI HỌC</text>
    <text x="380" y="182" text-anchor="middle" fill="#e0e7ff" font-family="Plus Jakarta Sans,Arial" font-size="11">Chuẩn CV 5512 · 45 Phút</text>
    <!-- Branch 1 -->
    <rect x="18" y="48" width="180" height="82" rx="14" fill="#eff6ff" stroke="#2563eb" stroke-width="2"/>
    <text x="108" y="74" text-anchor="middle" fill="#1d4ed8" font-family="Plus Jakarta Sans,Arial" font-size="12.5" font-weight="800">1. KHỞI ĐỘNG (5')</text>
    <text x="108" y="96" text-anchor="middle" fill="#334155" font-family="Plus Jakarta Sans,Arial" font-size="11">Tình huống thực tế</text>
    <text x="108" y="114" text-anchor="middle" fill="#334155" font-family="Plus Jakarta Sans,Arial" font-size="11">Gợi mở câu hỏi trung tâm</text>
    <!-- Branch 2 -->
    <rect x="18" y="200" width="180" height="82" rx="14" fill="#ecfdf5" stroke="#10b981" stroke-width="2"/>
    <text x="108" y="226" text-anchor="middle" fill="#047857" font-family="Plus Jakarta Sans,Arial" font-size="12.5" font-weight="800">2. KHÁM PHÁ (18')</text>
    <text x="108" y="248" text-anchor="middle" fill="#334155" font-family="Plus Jakarta Sans,Arial" font-size="11">Thảo luận nhóm 4 góc</text>
    <text x="108" y="266" text-anchor="middle" fill="#334155" font-family="Plus Jakarta Sans,Arial" font-size="11">Rút ra khái niệm &amp; quy luật</text>
    <!-- Branch 3 -->
    <rect x="562" y="48" width="180" height="82" rx="14" fill="#fffbeb" stroke="#f59e0b" stroke-width="2"/>
    <text x="652" y="74" text-anchor="middle" fill="#b45309" font-family="Plus Jakarta Sans,Arial" font-size="12.5" font-weight="800">3. LUYỆN TẬP (12')</text>
    <text x="652" y="96" text-anchor="middle" fill="#334155" font-family="Plus Jakarta Sans,Arial" font-size="11">Phiếu bài tập phân hóa</text>
    <text x="652" y="114" text-anchor="middle" fill="#334155" font-family="Plus Jakarta Sans,Arial" font-size="11">Chữa bài nhanh qua Quiz</text>
    <!-- Branch 4 -->
    <rect x="562" y="200" width="180" height="82" rx="14" fill="#fff1f2" stroke="#e11d48" stroke-width="2"/>
    <text x="652" y="226" text-anchor="middle" fill="#be123c" font-family="Plus Jakarta Sans,Arial" font-size="12.5" font-weight="800">4. VẬN DỤNG (10')</text>
    <text x="652" y="248" text-anchor="middle" fill="#334155" font-family="Plus Jakarta Sans,Arial" font-size="11">Dự án nhỏ gắn đời sống</text>
    <text x="652" y="266" text-anchor="middle" fill="#334155" font-family="Plus Jakarta Sans,Arial" font-size="11">Tự đánh giá theo Rubric</text>
  </svg>
</div>`;
}

function buildLessonPlanHtml(): string {
  const profile = loadCompanyProfile();
  return `
${buildVisualBannerHtml(TEMPLATE_VISUAL_ASSETS.techRoadmap, 'KẾ HOẠCH BÀI DẠY ĐIỆN TỬ · CHUẨN CÔNG VĂN 5512/BGDĐT')}
<h1 style="text-align:center;color:#1e3a8a;margin:8px 0 4px;">KẾ HOẠCH BÀI DẠY (GIÁO ÁN ĐIỆN TỬ TƯƠNG TÁC)</h1>
<p style="text-align:center;color:#475569;margin-top:0;"><strong>Tổ chuyên môn:</strong> Khoa học Tự nhiên / Tin học – Công nghệ · <strong>Thời lượng:</strong> 01 tiết (45 phút) · <strong>Năm học:</strong> ${new Date().getFullYear()} – ${new Date().getFullYear() + 1}</p>

${buildKpiStripHtml([
  { label: 'Thời lượng tiết học', value: '45 Phút', delta: '4 hoạt động tương tác', color: '#2563eb' },
  { label: 'Phương pháp cốt lõi', value: 'STEM · 5E', delta: 'Học qua dự án & thảo luận', color: '#059669' },
  { label: 'Đánh giá đầu ra', value: 'Rubric 4 Mức', delta: '100% HS có sản phẩm thực hành', color: '#7c3aed' },
])}

<h2>I. MỤC TIÊU BÀI HỌC (THEO PHÁT TRIỂN PHẨM CHẤT &amp; NĂNG LỰC)</h2>
<table style="width:100%;border-collapse:separate;border-spacing:8px;margin:10px 0;">
  <tr>
    <td style="width:33.3%;background:#eff6ff;border:1.5px solid #3b82f6;border-radius:10px;padding:12px;vertical-align:top;">
      <div style="font-weight:800;color:#1d4ed8;margin-bottom:6px;">1. Kiến thức trọng tâm</div>
      <div>• Trình bày được bản chất, cấu trúc và quy luật cốt lõi của bài học.<br/>• Liên hệ được ít nhất 02 ứng dụng thực tiễn trong đời sống hiện đại.</div>
    </td>
    <td style="width:33.3%;background:#ecfdf5;border:1.5px solid #10b981;border-radius:10px;padding:12px;vertical-align:top;">
      <div style="font-weight:800;color:#047857;margin-bottom:6px;">2. Năng lực cốt lõi</div>
      <div>• Tự chủ &amp; tự học thông qua phiếu nhiệm vụ số.<br/>• Giao tiếp, hợp tác nhóm 4 người &amp; giải quyết vấn đề sáng tạo.</div>
    </td>
    <td style="width:33.3%;background:#fffbeb;border:1.5px solid #f59e0b;border-radius:10px;padding:12px;vertical-align:top;">
      <div style="font-weight:800;color:#b45309;margin-bottom:6px;">3. Phẩm chất hình thành</div>
      <div>• Trung thực trong ghi nhận số liệu thực hành.<br/>• Chăm chỉ, trách nhiệm với phần việc chung của nhóm học tập.</div>
    </td>
  </tr>
</table>

<h2>II. SƠ ĐỒ TƯ DUY &amp; PHÂN BỔ THỜI LƯỢNG TIẾT HỌC</h2>
${buildMindmapLessonSvgHtml()}
${buildDonutChartSvgHtml('Cơ cấu phân bổ thời lượng 45 phút trên lớp', '45 Phút', [
  { label: 'Hoạt động 1: Khởi động (5p)', value: 5, color: '#2563eb' },
  { label: 'Hoạt động 2: Hình thành kiến thức (18p)', value: 18, color: '#10b981' },
  { label: 'Hoạt động 3: Luyện tập thực hành (12p)', value: 12, color: '#f59e0b' },
  { label: 'Hoạt động 4: Vận dụng & Đánh giá (10p)', value: 10, color: '#e11d48' },
])}

${WORD_PAGE_BREAK_HTML}
<h2>III. TIẾN TRÌNH TỔ CHỨC CÁC HOẠT ĐỘNG DẠY HỌC (CHI TIẾT)</h2>
<table style="width:100%;border-collapse:collapse;margin:10px 0;font-size:10.5pt;">
  <thead>
    <tr style="background:#1e3a8a;color:#ffffff;">
      <th style="border:1px solid #cbd5e1;padding:8px;width:16%;">Hoạt động &amp; Thời gian</th>
      <th style="border:1px solid #cbd5e1;padding:8px;width:30%;">Tổ chức của Giáo viên</th>
      <th style="border:1px solid #cbd5e1;padding:8px;width:30%;">Hoạt động của Học sinh</th>
      <th style="border:1px solid #cbd5e1;padding:8px;width:24%;">Sản phẩm &amp; Đánh giá</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td style="border:1px solid #cbd5e1;padding:8px;background:#eff6ff;font-weight:700;color:#1d4ed8;">1. Khởi động<br/>(05 phút)</td>
      <td style="border:1px solid #cbd5e1;padding:8px;">Chiếu video/hình ảnh tình huống thực tế dài 60 giây; đặt câu hỏi nêu vấn đề và tổ chức bình chọn nhanh.</td>
      <td style="border:1px solid #cbd5e1;padding:8px;">Quan sát, thảo luận cặp đôi trong 90 giây và nêu giả thuyết ban đầu của nhóm.</td>
      <td style="border:1px solid #cbd5e1;padding:8px;">Bảng ghi nhận 3–4 giả thuyết; khơi gợi hứng thú và xác định nhiệm vụ bài học.</td>
    </tr>
    <tr>
      <td style="border:1px solid #cbd5e1;padding:8px;background:#ecfdf5;font-weight:700;color:#047857;">2. Hình thành kiến thức<br/>(18 phút)</td>
      <td style="border:1px solid #cbd5e1;padding:8px;">Chia lớp thành 4 trạm chuyên gia; phát Phiếu học tập số 1; quan sát hỗ trợ các nhóm gặp vướng mắc và chuẩn hóa kiến thức lõi.</td>
      <td style="border:1px solid #cbd5e1;padding:8px;">Đọc tư liệu, phân tích mô hình, vẽ sơ đồ tóm tắt lên giấy A1/bảng tương tác và cử đại diện thuyết trình 2 phút.</td>
      <td style="border:1px solid #cbd5e1;padding:8px;">Bản đồ khái niệm của 4 nhóm + kết luận kiến thức trọng tâm được GV chốt chuẩn.</td>
    </tr>
    <tr>
      <td style="border:1px solid #cbd5e1;padding:8px;background:#fffbeb;font-weight:700;color:#b45309;">3. Luyện tập<br/>(12 phút)</td>
      <td style="border:1px solid #cbd5e1;padding:8px;">Tổ chức thử thách 5 câu hỏi trắc nghiệm nhanh + 01 bài tập vận dụng phân hóa theo 2 mức độ (Cơ bản &amp; Nâng cao).</td>
      <td style="border:1px solid #cbd5e1;padding:8px;">Hoàn thành cá nhân trong 7 phút, sau đó chấm chéo theo cặp và giải thích lý do lựa chọn đáp án.</td>
      <td style="border:1px solid #cbd5e1;padding:8px;">Tỷ lệ trả lời đúng đạt ≥ 85%; kịp thời khắc phục 2 lỗi sai phổ biến.</td>
    </tr>
    <tr>
      <td style="border:1px solid #cbd5e1;padding:8px;background:#fff1f2;font-weight:700;color:#be123c;">4. Vận dụng &amp; Mở rộng<br/>(10 phút)</td>
      <td style="border:1px solid #cbd5e1;padding:8px;">Giao nhiệm vụ mini-project thực tế tại nhà; hướng dẫn HS tự chấm điểm theo thang Rubric 4 mức và tổng kết tiết học.</td>
      <td style="border:1px solid #cbd5e1;padding:8px;">Ghi nhận yêu cầu dự án, phân vai trong nhóm và phản hồi 1 điều tâm đắc nhất sau tiết học.</td>
      <td style="border:1px solid #cbd5e1;padding:8px;">Kế hoạch thực hiện sản phẩm vận dụng nộp vào buổi học tiếp theo.</td>
    </tr>
  </tbody>
</table>

<h2>IV. THANG ĐÁNH GIÁ RUBRIC SẢN PHẨM NHÓM (10 ĐIỂM)</h2>
<table style="width:100%;border-collapse:collapse;margin:10px 0;font-size:10pt;">
  <thead>
    <tr style="background:#0f766e;color:#ffffff;">
      <th style="border:1px solid #cbd5e1;padding:7px;text-align:left;">Tiêu chí đánh giá</th>
      <th style="border:1px solid #cbd5e1;padding:7px;">Xuất sắc (9–10đ)</th>
      <th style="border:1px solid #cbd5e1;padding:7px;">Khá (7–8đ)</th>
      <th style="border:1px solid #cbd5e1;padding:7px;">Đạt (5–6đ)</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td style="border:1px solid #cbd5e1;padding:7px;font-weight:700;">1. Độ chính xác khoa học (40%)</td>
      <td style="border:1px solid #cbd5e1;padding:7px;">Đầy đủ, chính xác tuyệt đối, có dẫn chứng sáng tạo.</td>
      <td style="border:1px solid #cbd5e1;padding:7px;">Chính xác ý chính, còn thiếu 1 ví dụ minh họa nhỏ.</td>
      <td style="border:1px solid #cbd5e1;padding:7px;">Nắm được ý cơ bản nhưng diễn đạt chưa mạch lạc.</td>
    </tr>
    <tr>
      <td style="border:1px solid #cbd5e1;padding:7px;font-weight:700;">2. Trình bày &amp; Trực quan (30%)</td>
      <td style="border:1px solid #cbd5e1;padding:7px;">Sơ đồ đẹp, màu sắc hài hòa, dễ nhìn từ cuối lớp.</td>
      <td style="border:1px solid #cbd5e1;padding:7px;">Bố cục rõ ràng, có điểm nhấn màu sắc.</td>
      <td style="border:1px solid #cbd5e1;padding:7px;">Còn nhiều chữ, thiếu hình vẽ minh họa.</td>
    </tr>
    <tr>
      <td style="border:1px solid #cbd5e1;padding:7px;font-weight:700;">3. Hợp tác &amp; Thuyết trình (30%)</td>
      <td style="border:1px solid #cbd5e1;padding:7px;">100% thành viên tham gia, thuyết trình tự tin, đúng giờ.</td>
      <td style="border:1px solid #cbd5e1;padding:7px;">Phối hợp tốt, trả lời được đa số câu hỏi phản biện.</td>
      <td style="border:1px solid #cbd5e1;padding:7px;">Chỉ 1–2 bạn làm chính, trình bày còn phụ thuộc tài liệu.</td>
    </tr>
  </tbody>
</table>
<p style="text-align:right;font-style:italic;margin-top:16px;">Người soạn giảng: <strong>${profile.representative || 'Giáo viên Bộ môn'}</strong> · Duyệt Tổ chuyên môn: ............................</p>
`;
}

function buildMasterProjectPlanHtml(): string {
  const profile = loadCompanyProfile();
  return `
${buildVisualBannerHtml(TEMPLATE_VISUAL_ASSETS.strategyMeeting, `KẾ HOẠCH TRIỂN KHAI DỰ ÁN CHIẾN LƯỢC — ${profile.companyName}`)}
<h1 style="color:#0f172a;margin:8px 0 4px;">KẾ HOẠCH TRIỂN KHAI DỰ ÁN &amp; CHIẾN DỊCH TỔNG THỂ</h1>
<p style="color:#475569;margin-top:0;"><strong>Đơn vị chủ trì:</strong> ${profile.companyName} · <strong>Giám đốc Dự án:</strong> ${profile.representative} · <strong>Chu kỳ:</strong> 06 Tháng</p>

<div style="margin:12px 0;padding:12px 16px;border-left:4px solid #2563eb;background:#eff6ff;border-radius:10px;color:#1e3a8a;">
  <strong>🎯 Mục tiêu chiến lược (SMART):</strong> Triển khai đồng bộ giải pháp vận hành &amp; tăng trưởng trong 24 tuần, tối ưu 30% thời gian xử lý quy trình, nâng tỷ lệ hài lòng khách hàng lên ≥ 95% và kiểm soát ngân sách trong biên độ ±5%.
</div>

${buildKpiStripHtml([
  { label: 'Tổng ngân sách duyệt', value: '1,85 Tỷ đ', delta: 'Chia 3 đợt giải ngân', color: '#1d4ed8' },
  { label: 'Mục tiêu tăng trưởng', value: '+42% KPI', delta: 'Đo lường tự động hàng tuần', color: '#047857' },
  { label: 'Tiến độ cam kết', value: '24 Tuần', delta: '5 Cổng kiểm soát (Stage-Gate)', color: '#d97706' },
])}

<h2>1. LƯU ĐỒ QUY TRÌNH TRIỂN KHAI 5 GIAI ĐOẠN</h2>
${buildProcessFlowSvgHtml('Lưu đồ Chuẩn hóa Thực thi Dự án (5 Stage-Gate)', [
  { num: 'B1', title: 'Khởi động', detail: 'Chốt phạm vi & đội ngũ', color: '#2563eb' },
  { num: 'B2', title: 'Thiết kế', detail: 'Kịch bản & Kiến trúc', color: '#0ea5e9' },
  { num: 'B3', title: 'Thực thi', detail: 'Xây dựng & Tích hợp', color: '#10b981' },
  { num: 'B4', title: 'Kiểm thử', detail: 'UAT & Đào tạo nhân sự', color: '#f59e0b' },
  { num: 'B5', title: 'Nghiệm thu', detail: 'Go-live & Đo lường ROI', color: '#7c3aed' },
])}

<h2>2. BIỂU ĐỒ TIẾN ĐỘ GANTT 6 THÁNG</h2>
${buildGanttRoadmapSvgHtml(
  'Lộ trình Triển khai Dự án theo 6 Mốc Tháng',
  [
    { name: 'Khảo sát hiện trạng & Chốt yêu cầu', owner: 'PM / BA', startCol: 0, spanCols: 1, color: '#2563eb' },
    { name: 'Thiết kế giải pháp & Phê duyệt mẫu', owner: 'Design', startCol: 1, spanCols: 2, color: '#0ea5e9' },
    { name: 'Triển khai kỹ thuật & Chuẩn hóa dữ liệu', owner: 'Tech', startCol: 2, spanCols: 2, color: '#10b981' },
    { name: 'Chạy thử Pilot & Đào tạo toàn đơn vị', owner: 'QA / HR', startCol: 4, spanCols: 1, color: '#f59e0b' },
    { name: 'Go-live chính thức & Tổng kết KPI', owner: 'BGĐ', startCol: 5, spanCols: 1, color: '#7c3aed' },
  ],
  ['Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6']
)}

${WORD_PAGE_BREAK_HTML}
<h2>3. PHÂN BỔ NGÂN SÁCH DỰ ÁN THEO HẠNG MỤC</h2>
${buildBarChartSvgHtml('Dự toán Ngân sách Dự án (Triệu VNĐ)', 'Triệu đ', [
  { label: 'Hạ tầng & Công nghệ', value: 680, color: '#2563eb' },
  { label: 'Nhân sự chuyên gia', value: 490, color: '#0ea5e9' },
  { label: 'Truyền thông & Ra mắt', value: 360, color: '#10b981' },
  { label: 'Đào tạo & Chuyển giao', value: 190, color: '#f59e0b' },
  { label: 'Dự phòng rủi ro (7%)', value: 130, color: '#64748b' },
])}

<h2>4. MA TRẬN PHÂN CÔNG TRÁCH NHIỆM (RACI) &amp; QUẢN TRỊ RỦI RO</h2>
<table style="width:100%;border-collapse:collapse;margin:10px 0;font-size:10.5pt;">
  <thead>
    <tr style="background:#0f172a;color:#ffffff;">
      <th style="border:1px solid #cbd5e1;padding:8px;text-align:left;">Hạng mục trọng yếu</th>
      <th style="border:1px solid #cbd5e1;padding:8px;">Ban Giám đốc</th>
      <th style="border:1px solid #cbd5e1;padding:8px;">PM Dự án</th>
      <th style="border:1px solid #cbd5e1;padding:8px;">Khối Chuyên môn</th>
      <th style="border:1px solid #cbd5e1;padding:8px;">Tài chính / KT</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td style="border:1px solid #cbd5e1;padding:7px;font-weight:700;">Phê duyệt Phạm vi &amp; Ngân sách</td>
      <td style="border:1px solid #cbd5e1;padding:7px;text-align:center;background:#fef2f2;font-weight:800;color:#b91c1c;">A (Phê duyệt)</td>
      <td style="border:1px solid #cbd5e1;padding:7px;text-align:center;background:#eff6ff;font-weight:800;color:#1d4ed8;">R (Thực thi)</td>
      <td style="border:1px solid #cbd5e1;padding:7px;text-align:center;">C (Tham vấn)</td>
      <td style="border:1px solid #cbd5e1;padding:7px;text-align:center;">C (Thẩm định)</td>
    </tr>
    <tr>
      <td style="border:1px solid #cbd5e1;padding:7px;font-weight:700;">Triển khai &amp; Kiểm soát tiến độ tuần</td>
      <td style="border:1px solid #cbd5e1;padding:7px;text-align:center;">I (Báo cáo)</td>
      <td style="border:1px solid #cbd5e1;padding:7px;text-align:center;background:#fef2f2;font-weight:800;color:#b91c1c;">A (Chịu TN)</td>
      <td style="border:1px solid #cbd5e1;padding:7px;text-align:center;background:#eff6ff;font-weight:800;color:#1d4ed8;">R (Thực thi)</td>
      <td style="border:1px solid #cbd5e1;padding:7px;text-align:center;">I (Theo dõi)</td>
    </tr>
    <tr>
      <td style="border:1px solid #cbd5e1;padding:7px;font-weight:700;">Nghiệm thu &amp; Giải ngân theo mốc</td>
      <td style="border:1px solid #cbd5e1;padding:7px;text-align:center;background:#fef2f2;font-weight:800;color:#b91c1c;">A (Duyệt chi)</td>
      <td style="border:1px solid #cbd5e1;padding:7px;text-align:center;">C (Xác nhận)</td>
      <td style="border:1px solid #cbd5e1;padding:7px;text-align:center;">C (Bàn giao)</td>
      <td style="border:1px solid #cbd5e1;padding:7px;text-align:center;background:#eff6ff;font-weight:800;color:#1d4ed8;">R (Quyết toán)</td>
    </tr>
  </tbody>
</table>
${buildCompanySignatureBlockHtml(profile)}
`;
}

function buildDigitalTransformationProposalHtml(): string {
  const profile = loadCompanyProfile();
  return `
${buildVisualBannerHtml(TEMPLATE_VISUAL_ASSETS.executiveReport, `ĐỀ ÁN PHÁT TRIỂN & CHUYỂN ĐỔI SỐ GIAI ĐOẠN 2026–2029 — ${profile.companyName}`)}
<h1 style="text-align:center;color:#0f172a;margin:10px 0 4px;">ĐỀ ÁN PHÁT TRIỂN &amp; CHUYỂN ĐỔI SỐ TOÀN DIỆN</h1>
<p style="text-align:center;color:#475569;margin-top:0;"><strong>Cơ quan / Doanh nghiệp:</strong> ${profile.companyName} · <strong>Tầm nhìn:</strong> 03 Năm (2026 – 2029)</p>

${buildKpiStripHtml([
  { label: 'Tổng mức đầu tư', value: '6,5 Tỷ VNĐ', delta: 'Hoàn vốn sau 16 tháng', color: '#1d4ed8' },
  { label: 'ROI kỳ vọng (3 năm)', value: '285%', delta: 'Tiết kiệm 4,2 tỷ chi phí/năm', color: '#047857' },
  { label: 'Mức độ số hóa quy trình', value: '95% Online', delta: 'Không giấy tờ · Ký số 100%', color: '#7c3aed' },
])}

<h2>I. SỰ CẦN THIẾT &amp; PHÂN TÍCH HIỆN TRẠNG (MA TRẬN SWOT)</h2>
<p>Trong bối cảnh kinh tế số tăng tốc mạnh mẽ, việc chuyển đổi mô hình quản trị từ thủ công rời rạc sang vận hành dựa trên dữ liệu thời gian thực (Data-Driven) là yếu tố sống còn nhằm nâng cao năng lực cạnh tranh và chất lượng phục vụ.</p>
<table style="width:100%;border-collapse:separate;border-spacing:8px;margin:12px 0;">
  <tr>
    <td style="width:50%;background:#ecfdf5;border:1.5px solid #10b981;border-radius:12px;padding:12px;vertical-align:top;">
      <div style="font-weight:800;color:#047857;margin-bottom:6px;">S · ĐIỂM MẠNH (Strengths)</div>
      <div>• Ban Lãnh đạo quyết tâm cao, định hướng chiến lược rõ ràng.<br/>• Tệp khách hàng trung thành lớn cùng uy tín thương hiệu vững mạnh.</div>
    </td>
    <td style="width:50%;background:#fff1f2;border:1.5px solid #f43f5e;border-radius:12px;padding:12px;vertical-align:top;">
      <div style="font-weight:800;color:#be123c;margin-bottom:6px;">W · ĐIỂM YẾU (Weaknesses)</div>
      <div>• Dữ liệu giữa các bộ phận còn phân tán trên nhiều file rời rạc.<br/>• Tốn 25–30% quỹ thời gian cho báo cáo tổng hợp thủ công.</div>
    </td>
  </tr>
  <tr>
    <td style="width:50%;background:#eff6ff;border:1.5px solid #3b82f6;border-radius:12px;padding:12px;vertical-align:top;">
      <div style="font-weight:800;color:#1d4ed8;margin-bottom:6px;">O · CƠ HỘI (Opportunities)</div>
      <div>• Công nghệ AI &amp; Cloud giúp rút ngắn 60% chi phí đầu tư ban đầu.<br/>• Chính sách khuyến khích chuyển đổi số và hóa đơn/chứng từ điện tử.</div>
    </td>
    <td style="width:50%;background:#fffbeb;border:1.5px solid #f59e0b;border-radius:12px;padding:12px;vertical-align:top;">
      <div style="font-weight:800;color:#b45309;margin-bottom:6px;">T · THÁCH THỨC (Threats)</div>
      <div>• Đối thủ ứng dụng tự động hóa nhanh, rút ngắn thời gian phản hồi.<br/>• Nguy cơ mất an toàn dữ liệu nếu không chuẩn hóa phân quyền.</div>
    </td>
  </tr>
</table>

<h2>II. DỰ BÁO HIỆU QUẢ TÀI CHÍNH &amp; CƠ CẤU NGUỒN VỐN</h2>
${buildBarChartSvgHtml('Dự báo Doanh thu & Giá trị gia tăng sau Chuyển đổi số (Tỷ VNĐ)', 'Tỷ đ', [
  { label: '2025 (Hiện tại)', value: 28.5, color: '#94a3b8' },
  { label: '2026 (GĐ1)', value: 38.2, color: '#3b82f6' },
  { label: '2027 (GĐ2)', value: 52.6, color: '#2563eb' },
  { label: '2028 (GĐ3)', value: 71.4, color: '#059669' },
])}
${buildDonutChartSvgHtml('Cơ cấu Phân bổ Tổng vốn Đầu tư Đề án (6,5 Tỷ VNĐ)', '6,5 Tỷ', [
  { label: 'Nền tảng Số & AI lõi', value: 42, color: '#2563eb' },
  { label: 'Hạ tầng Cloud & Bảo mật', value: 24, color: '#0ea5e9' },
  { label: 'Đào tạo & Chuyển đổi văn hóa', value: 18, color: '#10b981' },
  { label: 'Tư vấn vận hành & Dự phòng', value: 16, color: '#f59e0b' },
])}

${WORD_PAGE_BREAK_HTML}
<h2>III. LỘ TRÌNH 3 GIAI ĐOẠN &amp; CƠ CẤU BAN CHỈ ĐẠO ĐỀ ÁN</h2>
${buildProcessFlowSvgHtml('Lộ trình Thực thi Đề án 3 Năm (2026 – 2029)', [
  { num: 'GĐ 1', title: 'Số hóa Lõi', detail: 'Văn phòng không giấy 100%', color: '#2563eb' },
  { num: 'GĐ 2', title: 'Liên thông', detail: 'Kho dữ liệu tập trung BI', color: '#0ea5e9' },
  { num: 'GĐ 3', title: 'Tự động AI', detail: 'Dự báo & Ra quyết định AI', color: '#10b981' },
  { num: 'GĐ 4', title: 'Hệ sinh thái', detail: 'Kết nối Đối tác & KH', color: '#7c3aed' },
])}
${buildOrgChartSvgHtml('Cơ cấu Ban Chỉ đạo Triển khai Đề án', profile.representativeTitle || 'Tổng Giám đốc', 'Trưởng Ban Chỉ đạo Đề án', [
  { role: 'Tiểu ban Công nghệ', lead: 'Giám đốc CNTT (CTO)', color: '#2563eb' },
  { role: 'Tiểu ban Nghiệp vụ', lead: 'Giám đốc Vận hành (COO)', color: '#10b981' },
  { role: 'Tiểu ban Tài chính', lead: 'Giám đốc Tài chính (CFO)', color: '#f59e0b' },
])}
${buildCompanySignatureBlockHtml(profile)}
`;
}

function buildConferencePaperHtml(): string {
  const profile = loadCompanyProfile();
  return `
${buildVisualBannerHtml(TEMPLATE_VISUAL_ASSETS.marketingGrowth, 'BÀI THAM LUẬN HỘI NGHỊ KHOA HỌC & CHUYÊN ĐỀ TOÀN QUỐC')}
<p style="text-align:center;font-weight:700;color:#1d4ed8;letter-spacing:0.06em;margin:8px 0 2px;">THAM LUẬN TẠI HỘI NGHỊ CHUYÊN ĐỀ NĂM ${new Date().getFullYear()}</p>
<h1 style="text-align:center;color:#0f172a;margin:4px 0 8px;">ĐỔI MỚI SÁNG TẠO &amp; ỨNG DỤNG CÔNG NGHỆ SỐ NHẰM NÂNG CAO HIỆU QUẢ QUẢN TRỊ TRONG KỶ NGUYÊN MỚI</h1>
<p style="text-align:center;color:#475569;margin-top:0;"><strong>Tác giả / Trình bày:</strong> ${profile.representative} — ${profile.representativeTitle}<br/><strong>Đơn vị:</strong> ${profile.companyName}</p>

<div style="margin:14px 0;padding:16px 20px;border-left:5px solid #0f766e;background:#f0fdfa;border-radius:10px;font-style:italic;color:#134e4a;font-size:11.5pt;">
  “Chuyển đổi số không bắt đầu từ những phần mềm đắt tiền, mà bắt đầu từ tư duy chuẩn hóa dữ liệu, tối ưu trải nghiệm con người và đo lường minh bạch mọi quyết định hành động.”
</div>

<h2>1. ĐẶT VẤN ĐỀ &amp; BỐI CẢNH THỰC TIỄN</h2>
<p>Kính thưa Đoàn Chủ tịch, kính thưa quý vị đại biểu và các nhà khoa học! Trong 05 năm gần đây, tốc độ dịch chuyển sang môi trường làm việc số đã tạo ra bước ngoặt căn bản về năng suất lao động. Tuy nhiên, thực tiễn triển khai tại nhiều cơ quan và doanh nghiệp vẫn còn khoảng cách lớn giữa kỳ vọng chiến lược và năng lực thực thi hằng ngày.</p>

<h2>2. SỐ LIỆU KHẢO SÁT THỰC TRẠNG (2022 – 2026)</h2>
${buildBarChartSvgHtml('Chỉ số Hiệu suất Vận hành Số qua 5 năm khảo sát (Thang 100 điểm)', 'Điểm', [
  { label: 'Năm 2022', value: 44, color: '#94a3b8' },
  { label: 'Năm 2023', value: 56, color: '#60a5fa' },
  { label: 'Năm 2024', value: 69, color: '#3b82f6' },
  { label: 'Năm 2025', value: 81, color: '#2563eb' },
  { label: 'Năm 2026 (Mục tiêu)', value: 93, color: '#059669' },
])}

<h2>3. SO SÁNH MÔ HÌNH QUẢN TRỊ TRUYỀN THỐNG VÀ MÔ HÌNH ĐỔI MỚI</h2>
<table style="width:100%;border-collapse:collapse;margin:10px 0;font-size:10.5pt;">
  <thead>
    <tr style="background:#1e293b;color:#ffffff;">
      <th style="border:1px solid #cbd5e1;padding:8px;text-align:left;">Tiêu chí so sánh</th>
      <th style="border:1px solid #cbd5e1;padding:8px;text-align:left;">Mô hình Truyền thống</th>
      <th style="border:1px solid #cbd5e1;padding:8px;text-align:left;background:#0f766e;">Mô hình Quản trị Số Đổi mới</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td style="border:1px solid #cbd5e1;padding:7px;font-weight:700;">Thời gian tổng hợp báo cáo</td>
      <td style="border:1px solid #cbd5e1;padding:7px;">3 – 5 ngày làm việc, dễ sai lệch công thức</td>
      <td style="border:1px solid #cbd5e1;padding:7px;background:#f0fdfa;font-weight:700;color:#0f766e;">Tức thì (Real-time Dashboard &amp; Cảnh báo tự động)</td>
    </tr>
    <tr>
      <td style="border:1px solid #cbd5e1;padding:7px;font-weight:700;">Quy trình trình ký văn bản</td>
      <td style="border:1px solid #cbd5e1;padding:7px;">In ấn giấy tờ, luân chuyển thủ công nhiều khâu</td>
      <td style="border:1px solid #cbd5e1;padding:7px;background:#f0fdfa;font-weight:700;color:#0f766e;">Phê duyệt số + Đóng dấu giáp lai &amp; Lưu trữ đám mây</td>
    </tr>
    <tr>
      <td style="border:1px solid #cbd5e1;padding:7px;font-weight:700;">Chi phí vận hành hàng năm</td>
      <td style="border:1px solid #cbd5e1;padding:7px;">Tăng tuyến tính theo quy mô nhân sự</td>
      <td style="border:1px solid #cbd5e1;padding:7px;background:#f0fdfa;font-weight:700;color:#0f766e;">Giảm 32–40% nhờ chuẩn hóa mẫu &amp; tự động hóa</td>
    </tr>
  </tbody>
</table>

${WORD_PAGE_BREAK_HTML}
<h2>4. NĂM NHÓM GIẢI PHÁP ĐỘT PHÁ ĐỀ XUẤT</h2>
${buildProcessFlowSvgHtml('Khung 5 Trụ cột Giải pháp Kiến nghị tại Hội nghị', [
  { num: '01', title: 'Thể chế số', detail: 'Chuẩn hóa quy trình NĐ30', color: '#2563eb' },
  { num: '02', title: 'Dữ liệu sạch', detail: '1 nguồn sự thật duy nhất', color: '#0ea5e9' },
  { num: '03', title: 'Nhân lực số', detail: 'Đào tạo kỹ năng AI thực chiến', color: '#10b981' },
  { num: '04', title: 'An toàn mạng', detail: 'Phân quyền & Watermark mật', color: '#f59e0b' },
  { num: '05', title: 'Đo lường KPI', detail: 'Minh bạch hiệu quả theo quý', color: '#7c3aed' },
])}

<h2>5. KẾT LUẬN &amp; KIẾN NGHỊ</h2>
<p>Trên đây là tham luận của <strong>${profile.companyName}</strong> đóng góp vào chủ đề chung của Hội nghị. Chúng tôi tin tưởng rằng với sự đồng hành chặt chẽ giữa cơ quan quản lý, cộng đồng chuyên gia và từng đơn vị thực thi, mục tiêu chuyển đổi số toàn diện sẽ sớm gặt hái những thành tựu đột phá và bền vững. Xin trân trọng cảm ơn và kính chúc Hội nghị thành công tốt đẹp!</p>
`;
}

function buildInteractiveLessonDeck6(): PptPayload {
  const mindmapSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 420" width="800" height="420">
    <rect width="800" height="420" rx="20" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
    <path d="M 310 210 C 245 210, 240 110, 195 110" stroke="#2563eb" stroke-width="4" fill="none"/>
    <path d="M 310 210 C 245 210, 240 310, 195 310" stroke="#10b981" stroke-width="4" fill="none"/>
    <path d="M 490 210 C 555 210, 560 110, 605 110" stroke="#f59e0b" stroke-width="4" fill="none"/>
    <path d="M 490 210 C 555 210, 560 310, 605 310" stroke="#e11d48" stroke-width="4" fill="none"/>
    <rect x="305" y="162" width="190" height="96" rx="22" fill="#2563eb"/>
    <text x="400" y="205" text-anchor="middle" fill="#ffffff" font-family="Plus Jakarta Sans,Arial" font-size="18" font-weight="800">TRỌNG TÂM</text>
    <text x="400" y="232" text-anchor="middle" fill="#dbeafe" font-family="Plus Jakarta Sans,Arial" font-size="13">BÀI GIẢNG 45 PHÚT</text>
    <rect x="24" y="60" width="175" height="100" rx="16" fill="#eff6ff" stroke="#2563eb" stroke-width="2.5"/>
    <text x="111" y="98" text-anchor="middle" fill="#1d4ed8" font-family="Plus Jakarta Sans,Arial" font-size="15" font-weight="800">1. KHỞI ĐỘNG</text>
    <text x="111" y="128" text-anchor="middle" fill="#334155" font-family="Plus Jakarta Sans,Arial" font-size="12.5">Tình huống mở · 5'</text>
    <rect x="24" y="260" width="175" height="100" rx="16" fill="#ecfdf5" stroke="#10b981" stroke-width="2.5"/>
    <text x="111" y="298" text-anchor="middle" fill="#047857" font-family="Plus Jakarta Sans,Arial" font-size="15" font-weight="800">2. KHÁM PHÁ</text>
    <text x="111" y="328" text-anchor="middle" fill="#334155" font-family="Plus Jakarta Sans,Arial" font-size="12.5">Nhóm 4 trạm · 18'</text>
    <rect x="601" y="60" width="175" height="100" rx="16" fill="#fffbeb" stroke="#f59e0b" stroke-width="2.5"/>
    <text x="688" y="98" text-anchor="middle" fill="#b45309" font-family="Plus Jakarta Sans,Arial" font-size="15" font-weight="800">3. LUYỆN TẬP</text>
    <text x="688" y="128" text-anchor="middle" fill="#334155" font-family="Plus Jakarta Sans,Arial" font-size="12.5">Quiz &amp; Phân hóa · 12'</text>
    <rect x="601" y="260" width="175" height="100" rx="16" fill="#fff1f2" stroke="#e11d48" stroke-width="2.5"/>
    <text x="688" y="298" text-anchor="middle" fill="#be123c" font-family="Plus Jakarta Sans,Arial" font-size="15" font-weight="800">4. VẬN DỤNG</text>
    <text x="688" y="328" text-anchor="middle" fill="#334155" font-family="Plus Jakarta Sans,Arial" font-size="12.5">Dự án thực tiễn · 10'</text>
  </svg>`;

  const flowSvg = buildBusinessDiagramSvg(
    'flowchart',
    'Tiến trình Tổ chức Giờ học Tích cực (Mô hình 5E)',
    [
      { label: 'Gắn kết', sub: 'Khơi gợi tò mò', metric: '5 phút' },
      { label: 'Khám phá', sub: 'Thí nghiệm nhóm', metric: '10 phút' },
      { label: 'Giải thích', sub: 'Chốt kiến thức', metric: '8 phút' },
      { label: 'Áp dụng', sub: 'Giải bài thực tế', metric: '12 phút' },
      { label: 'Đánh giá', sub: 'Quiz & Rubric', metric: '10 phút' },
    ],
    '#2563eb',
    false
  );

  const slides: SlideItem[] = [
    {
      id: 'edu_s1',
      title: 'Trang bìa Bài giảng Tương tác',
      layout: 'title',
      bgGradient: 'linear-gradient(135deg, #1e3a8a 0%, #312e81 55%, #0f766e 100%)',
      speakerNotes: 'Chào mừng các em đến với tiết học hôm nay! Nhấn phím mũi tên phải để mở từng mục tiêu bài học.',
      elements: [
        {
          id: 'edu_s1_img',
          type: 'image',
          x: 56,
          y: 12,
          w: 39,
          h: 76,
          content: RICH_SLIDE_IMAGES.teamCollab,
          borderRadius: 20,
          shadow: true,
          animation: { effect: 'zoom', order: 1 },
        },
        {
          id: 'edu_s1_badge',
          type: 'shape',
          shapeKind: 'rounded',
          x: 6,
          y: 14,
          w: 32,
          h: 8,
          content: 'BÀI GIẢNG ĐIỆN TỬ · CV 5512',
          bg: '#f59e0b',
          color: '#0f172a',
          fontSize: 12,
          bold: true,
          align: 'center',
          borderRadius: 99,
          animation: { effect: 'fade', order: 1 },
        },
        {
          id: 'edu_s1_h1',
          type: 'text',
          x: 6,
          y: 27,
          w: 47,
          h: 30,
          content: 'KHÁM PHÁ KIẾN THỨC &\nỨNG DỤNG THỰC TIỄN',
          fontSize: 32,
          bold: true,
          color: '#ffffff',
          animation: { effect: 'fly_left', order: 2 },
        },
        {
          id: 'edu_s1_sub',
          type: 'text',
          x: 6,
          y: 60,
          w: 46,
          h: 18,
          content: 'Môn học: Khoa học & Công nghệ · Lớp: ......\nGiáo viên giảng dạy: ..............................',
          fontSize: 16,
          color: '#e0e7ff',
          animation: { effect: 'fly_up', order: 3 },
        },
      ],
    },
    {
      id: 'edu_s2',
      title: 'Mục tiêu Bài học (3 Cột Năng lực)',
      layout: 'kpi',
      bgOverride: '#f8fafc',
      speakerNotes: 'Giới thiệu ngắn gọn 3 mục tiêu đầu ra để học sinh biết rõ mình sẽ đạt được gì sau 45 phút.',
      elements: [
        {
          id: 'edu_s2_h1',
          type: 'text',
          x: 6,
          y: 6,
          w: 88,
          h: 12,
          content: 'Mục tiêu Bài học · Sau 45 phút em sẽ đạt được',
          fontSize: 26,
          bold: true,
          color: '#0f172a',
          animation: { effect: 'fly_left', order: 1 },
        },
        {
          id: 'edu_s2_c1',
          type: 'shape',
          shapeKind: 'rounded',
          x: 6,
          y: 24,
          w: 27,
          h: 62,
          content: '🎯 KIẾN THỨC\n\nHiểu rõ khái niệm nền tảng, phân biệt được các thành phần và giải thích hiện tượng thực tế.',
          bg: '#eff6ff',
          color: '#1e3a8a',
          fontSize: 16,
          bold: true,
          borderRadius: 18,
          shadow: true,
          animation: { effect: 'fly_up', order: 2 },
        },
        {
          id: 'edu_s2_c2',
          type: 'shape',
          shapeKind: 'rounded',
          x: 36.5,
          y: 24,
          w: 27,
          h: 62,
          content: '🤝 NĂNG LỰC\n\nThảo luận nhóm hiệu quả, tự thiết kế sơ đồ tóm tắt và thuyết trình mạch lạc trước lớp.',
          bg: '#ecfdf5',
          color: '#065f46',
          fontSize: 16,
          bold: true,
          borderRadius: 18,
          shadow: true,
          animation: { effect: 'fly_up', order: 3 },
        },
        {
          id: 'edu_s2_c3',
          type: 'shape',
          shapeKind: 'rounded',
          x: 67,
          y: 24,
          w: 27,
          h: 62,
          content: '🌟 PHẨM CHẤT\n\nChủ động tìm tòi, trung thực trong thực hành và có trách nhiệm với sản phẩm chung của nhóm.',
          bg: '#fffbeb',
          color: '#92400e',
          fontSize: 16,
          bold: true,
          borderRadius: 18,
          shadow: true,
          animation: { effect: 'fly_up', order: 4 },
        },
      ],
    },
    {
      id: 'edu_s3',
      title: 'Sơ đồ Tư duy Toàn bài',
      layout: 'blank',
      bgOverride: '#f1f5f9',
      speakerNotes: 'Trình chiếu sơ đồ tư duy tổng thể 4 nhánh giúp học sinh hình dung mạch bài ngay từ đầu.',
      elements: [
        {
          id: 'edu_s3_h1',
          type: 'text',
          x: 6,
          y: 5,
          w: 88,
          h: 11,
          content: 'Bản đồ Kiến thức & 4 Hoạt động Chính',
          fontSize: 24,
          bold: true,
          color: '#0f172a',
          animation: { effect: 'fade', order: 1 },
        },
        {
          id: 'edu_s3_svg',
          type: 'image',
          x: 7,
          y: 17,
          w: 86,
          h: 77,
          content: svgDataUri(mindmapSvg),
          borderRadius: 16,
          shadow: true,
          animation: { effect: 'zoom', order: 2 },
        },
      ],
    },
    {
      id: 'edu_s4',
      title: 'Lưu đồ Tiến trình 5E',
      layout: 'blank',
      bgOverride: '#ffffff',
      speakerNotes: 'Hướng dẫn học sinh quy trình 5 bước làm việc nhóm tại lớp theo mô hình 5E.',
      elements: [
        {
          id: 'edu_s4_h1',
          type: 'text',
          x: 6,
          y: 5,
          w: 88,
          h: 11,
          content: 'Lưu đồ Thực hành Nhóm 5E Sôi nổi',
          fontSize: 24,
          bold: true,
          color: '#1e3a8a',
          animation: { effect: 'fly_left', order: 1 },
        },
        {
          id: 'edu_s4_svg',
          type: 'image',
          x: 6,
          y: 18,
          w: 88,
          h: 76,
          content: svgDataUri(flowSvg),
          borderRadius: 16,
          shadow: true,
          animation: { effect: 'zoom', order: 2 },
        },
      ],
    },
    {
      id: 'edu_s5',
      title: 'Trò chơi Trắc nghiệm Nhanh (Quiz)',
      layout: 'blank',
      bgGradient: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)',
      speakerNotes: 'Mời cả lớp giơ thẻ A/B/C/D trong 15 giây! Đáp án chính xác là C — giải thích ngay vì sao.',
      elements: [
        {
          id: 'edu_s5_badge',
          type: 'shape',
          shapeKind: 'rounded',
          x: 6,
          y: 7,
          w: 28,
          h: 8,
          content: '⚡ THỬ THÁCH QUIZ · 15 GIÂY',
          bg: '#f43f5e',
          color: '#ffffff',
          fontSize: 12,
          bold: true,
          align: 'center',
          borderRadius: 99,
          animation: { effect: 'bounce_in', order: 1 },
        },
        {
          id: 'edu_s5_q',
          type: 'text',
          x: 6,
          y: 18,
          w: 88,
          h: 16,
          content: 'Câu hỏi: Yếu tố nào quyết định hiệu quả cao nhất khi áp dụng phương pháp học tập theo dự án nhóm?',
          fontSize: 22,
          bold: true,
          color: '#ffffff',
          animation: { effect: 'fade', order: 2 },
        },
        {
          id: 'edu_s5_a',
          type: 'shape',
          shapeKind: 'rounded',
          x: 6,
          y: 40,
          w: 42,
          h: 18,
          content: 'A. Chỉ giao toàn bộ việc cho nhóm trưởng',
          bg: '#1e293b',
          color: '#f8fafc',
          fontSize: 15,
          bold: true,
          borderRadius: 14,
          animation: { effect: 'fly_left', order: 3 },
        },
        {
          id: 'edu_s5_b',
          type: 'shape',
          shapeKind: 'rounded',
          x: 52,
          y: 40,
          w: 42,
          h: 18,
          content: 'B. Sao chép nguyên văn từ sách giáo khoa',
          bg: '#1e293b',
          color: '#f8fafc',
          fontSize: 15,
          bold: true,
          borderRadius: 14,
          animation: { effect: 'fly_right', order: 4 },
        },
        {
          id: 'edu_s5_c',
          type: 'shape',
          shapeKind: 'rounded',
          x: 6,
          y: 64,
          w: 42,
          h: 18,
          content: 'C. Phân vai rõ ràng, phản biện & gắn thực tế ★',
          bg: '#059669',
          color: '#ffffff',
          fontSize: 15,
          bold: true,
          borderRadius: 14,
          shadow: true,
          animation: { effect: 'fly_left', order: 5 },
        },
        {
          id: 'edu_s5_d',
          type: 'shape',
          shapeKind: 'rounded',
          x: 52,
          y: 64,
          w: 42,
          h: 18,
          content: 'D. Làm việc độc lập không cần trao đổi',
          bg: '#1e293b',
          color: '#f8fafc',
          fontSize: 15,
          bold: true,
          borderRadius: 14,
          animation: { effect: 'fly_right', order: 6 },
        },
      ],
    },
    {
      id: 'edu_s6',
      title: 'Tổng kết & Nhiệm vụ Vận dụng tại nhà',
      layout: 'blank',
      bgGradient: 'linear-gradient(135deg, #065f46 0%, #0f766e 100%)',
      speakerNotes: 'Tóm tắt 3 ý ghi nhớ cuối bài và dặn dò nhóm chuẩn bị sản phẩm nộp vào tiết sau.',
      elements: [
        {
          id: 'edu_s6_h1',
          type: 'text',
          x: 8,
          y: 12,
          w: 84,
          h: 14,
          content: 'Ghi nhớ Trọng tâm & Nhiệm vụ Về nhà',
          fontSize: 28,
          bold: true,
          color: '#ffffff',
          align: 'center',
          animation: { effect: 'fly_up', order: 1 },
        },
        {
          id: 'edu_s6_box',
          type: 'shape',
          shapeKind: 'rounded',
          x: 10,
          y: 30,
          w: 80,
          h: 48,
          content: '1. Hoàn thiện bản đồ tư duy bài học vào vở ghi cá nhân.\n\n2. Thực hành dự án mini theo nhóm 4 bạn & chụp ảnh minh chứng.\n\n3. Tự đánh giá theo bảng Rubric 4 mức trước giờ học tuần tới.',
          bg: '#ffffff',
          color: '#0f172a',
          fontSize: 17,
          bold: true,
          borderRadius: 20,
          shadow: true,
          animation: { effect: 'zoom', order: 2 },
        },
        {
          id: 'edu_s6_ft',
          type: 'text',
          x: 10,
          y: 83,
          w: 80,
          h: 9,
          content: 'Cảm ơn các em đã tích cực xây dựng bài! Chúc các em học tập thật hứng khởi 🌟',
          fontSize: 15,
          bold: true,
          color: '#d1fae5',
          align: 'center',
          animation: { effect: 'fade', order: 3 },
        },
      ],
    },
  ];

  return {
    theme: 'navy',
    transition: 'slide',
    activeSlideIndex: 0,
    slides,
  };
}

function buildProposalConferenceDeck6(): PptPayload {
  const swotSvg = buildBusinessDiagramSvg(
    'swot',
    'Phân tích Chiến lược SWOT Toàn diện Đề án',
    [
      { label: 'Điểm mạnh (Strengths)', sub: 'Đội ngũ chuyên gia giàu kinh nghiệm thực chiến', metric: 'Hạ tầng số hóa sẵn sàng 80%' },
      { label: 'Điểm yếu (Weaknesses)', sub: 'Dữ liệu liên phòng ban chưa đồng bộ thời gian thực', metric: 'Cần nâng cấp quy trình báo cáo' },
      { label: 'Cơ hội (Opportunities)', sub: 'Chính sách thúc đẩy chuyển đổi số & ứng dụng AI', metric: 'Thị trường tăng trưởng +30%/năm' },
      { label: 'Thách thức (Threats)', sub: 'Áp lực cạnh tranh tốc độ & bảo mật thông tin', metric: 'Đòi hỏi chuẩn hóa tuân thủ NĐ30' },
    ],
    '#2563eb',
    true
  );

  const roadmapSvg = buildBusinessDiagramSvg(
    'roadmap',
    'Lộ trình Thực thi Đề án & Tham luận 4 Quý',
    [
      { label: 'Chuẩn hóa Lõi', sub: 'Rà soát quy trình & Khởi tạo nền tảng', metric: '100% Tài liệu số' },
      { label: 'Tích hợp Dữ liệu', sub: 'Kết nối Dashboard & Biểu mẫu tự động', metric: 'Giảm 40% thời gian' },
      { label: 'Mở rộng Quy mô', sub: 'Đào tạo toàn đơn vị & Vận hành đồng bộ', metric: '95% Hài lòng' },
      { label: 'Tối ưu & Đột phá', sub: 'Phân tích dự báo AI & Báo cáo ROI', metric: 'ROI đạt 285%' },
    ],
    '#38bdf8',
    true
  );

  const funnelSvg = buildBusinessDiagramSvg(
    'funnel',
    'Tác động & Giá trị Chuyển đổi Dự kiến sau Đề án',
    [
      { label: '100% Đơn vị áp dụng quy trình số', sub: 'Không còn luân chuyển giấy tờ thủ công', metric: 'Toàn hệ thống' },
      { label: 'Tiết kiệm 35% chi phí vận hành', sub: 'Tự động hóa đối soát, báo cáo & phê duyệt', metric: '4,2 Tỷ / năm' },
      { label: 'Rút ngắn 60% thời gian xử lý hồ sơ', sub: 'Trình ký điện tử & Đóng dấu giáp lai PDF', metric: 'Từ 3 ngày → 2 giờ' },
      { label: 'Tăng trưởng năng suất bền vững', sub: 'Ra quyết định dựa trên dữ liệu thời gian thực', metric: '+42% Hiệu suất' },
    ],
    '#10b981',
    true
  );

  const makeKpiEl = (id: string, x: number, title: string, value: string, sub: string, bg: string, order: number): SlideElement => ({
    id,
    type: 'shape',
    shapeKind: 'rounded',
    x,
    y: 30,
    w: 27,
    h: 52,
    content: `${title}\n\n${value}\n\n${sub}`,
    bg,
    color: '#ffffff',
    fontSize: 16,
    bold: true,
    align: 'center',
    borderRadius: 18,
    shadow: true,
    animation: { effect: 'fly_up', order },
  });

  const slides: SlideItem[] = [
    {
      id: 'prop_s1',
      title: 'Bìa Báo cáo Đề án & Tham luận',
      layout: 'title',
      bgGradient: 'linear-gradient(135deg, #020617 0%, #0f172a 55%, #1e3a8a 100%)',
      speakerNotes: 'Kính thưa Hội đồng thẩm định và quý vị đại biểu. Tôi xin trình bày tóm tắt Đề án & Tham luận chiến lược trong 10 phút với 4 nội dung trọng tâm.',
      elements: [
        {
          id: 'prop_s1_img',
          type: 'image',
          x: 56,
          y: 12,
          w: 39,
          h: 76,
          content: RICH_SLIDE_IMAGES.skyline,
          borderRadius: 18,
          shadow: true,
          animation: { effect: 'zoom', order: 1 },
        },
        {
          id: 'prop_s1_badge',
          type: 'shape',
          shapeKind: 'rounded',
          x: 6,
          y: 14,
          w: 34,
          h: 8,
          content: 'BÁO CÁO ĐỀ ÁN & THAM LUẬN 2026',
          bg: '#2563eb',
          color: '#ffffff',
          fontSize: 12,
          bold: true,
          align: 'center',
          borderRadius: 99,
          animation: { effect: 'fade', order: 1 },
        },
        {
          id: 'prop_s1_h1',
          type: 'text',
          x: 6,
          y: 27,
          w: 47,
          h: 34,
          content: 'ĐỔI MỚI QUẢN TRỊ &\nCHUYỂN ĐỔI SỐ\nTOÀN DIỆN',
          fontSize: 34,
          bold: true,
          color: '#ffffff',
          animation: { effect: 'fly_left', order: 2 },
        },
        {
          id: 'prop_s1_sub',
          type: 'text',
          x: 6,
          y: 65,
          w: 46,
          h: 16,
          content: 'Trình bày trước Hội đồng Thẩm định & Hội nghị Chuyên đề\nĐơn vị thực hiện: Ban Chiến lược & Chuyển đổi số',
          fontSize: 14,
          color: '#94a3b8',
          animation: { effect: 'fly_up', order: 3 },
        },
      ],
    },
    {
      id: 'prop_s2',
      title: 'Chỉ tiêu Cam kết & Hiệu quả Đầu tư',
      layout: 'kpi',
      bgGradient: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
      speakerNotes: 'Nhấn mạnh 3 con số định lượng rõ ràng nhất để thuyết phục Hội đồng ngay ở phút thứ 2.',
      elements: [
        {
          id: 'prop_s2_h1',
          type: 'text',
          x: 6,
          y: 7,
          w: 88,
          h: 13,
          content: '3 Chỉ số Cam kết Cốt lõi của Đề án',
          fontSize: 28,
          bold: true,
          color: '#ffffff',
          animation: { effect: 'fly_left', order: 1 },
        },
        makeKpiEl('prop_s2_k1', 6, 'HIỆU SUẤT XỬ LÝ', '+42%', 'Rút ngắn 60% thời gian luân chuyển văn bản', '#1d4ed8', 2),
        makeKpiEl('prop_s2_k2', 36.5, 'TỶ SUẤT HOÀN VỐN', '285% ROI', 'Hoàn vốn sau 16 tháng triển khai đồng bộ', '#047857', 3),
        makeKpiEl('prop_s2_k3', 67, 'SỐ HÓA QUY TRÌNH', '95% Online', 'Ký số, báo cáo Real-time & lưu trữ an toàn', '#7c3aed', 4),
      ],
    },
    {
      id: 'prop_s3',
      title: 'Phân tích SWOT Chiến lược',
      layout: 'blank',
      bgOverride: '#0f172a',
      speakerNotes: 'Phân tích cân bằng cả nội lực (S-W) và bối cảnh bên ngoài (O-T) để chứng minh tính khả thi.',
      elements: [
        {
          id: 'prop_s3_h1',
          type: 'text',
          x: 6,
          y: 4,
          w: 88,
          h: 10,
          content: 'Đánh giá Hiện trạng & Ma trận SWOT',
          fontSize: 24,
          bold: true,
          color: '#f8fafc',
          animation: { effect: 'fade', order: 1 },
        },
        {
          id: 'prop_s3_svg',
          type: 'image',
          x: 6,
          y: 16,
          w: 88,
          h: 79,
          content: svgDataUri(swotSvg),
          borderRadius: 16,
          shadow: true,
          animation: { effect: 'zoom', order: 2 },
        },
      ],
    },
    {
      id: 'prop_s4',
      title: 'Lộ trình Triển khai 4 Quý',
      layout: 'blank',
      bgOverride: '#0f172a',
      speakerNotes: 'Trình bày rõ 4 cột mốc kiểm soát (Stage-Gate) từng quý giúp Hội đồng dễ giám sát tiến độ.',
      elements: [
        {
          id: 'prop_s4_h1',
          type: 'text',
          x: 6,
          y: 4,
          w: 88,
          h: 10,
          content: 'Lộ trình Triển khai & Cột mốc Nghiệm thu',
          fontSize: 24,
          bold: true,
          color: '#f8fafc',
          animation: { effect: 'fly_left', order: 1 },
        },
        {
          id: 'prop_s4_svg',
          type: 'image',
          x: 6,
          y: 16,
          w: 88,
          h: 79,
          content: svgDataUri(roadmapSvg),
          borderRadius: 16,
          shadow: true,
          animation: { effect: 'zoom', order: 2 },
        },
      ],
    },
    {
      id: 'prop_s5',
      title: 'Phễu Tác động & Giá trị Chuyển đổi',
      layout: 'blank',
      bgOverride: '#0f172a',
      speakerNotes: 'Chứng minh tác động dây chuyền từ số hóa lõi đến tiết kiệm chi phí và tăng trưởng bền vững.',
      elements: [
        {
          id: 'prop_s5_h1',
          type: 'text',
          x: 6,
          y: 4,
          w: 88,
          h: 10,
          content: 'Chuỗi Giá trị & Tác động Định lượng',
          fontSize: 24,
          bold: true,
          color: '#f8fafc',
          animation: { effect: 'fade', order: 1 },
        },
        {
          id: 'prop_s5_svg',
          type: 'image',
          x: 6,
          y: 16,
          w: 88,
          h: 79,
          content: svgDataUri(funnelSvg),
          borderRadius: 16,
          shadow: true,
          animation: { effect: 'zoom', order: 2 },
        },
      ],
    },
    {
      id: 'prop_s6',
      title: 'Kiến nghị Phê duyệt & Thảo luận Q&A',
      layout: 'blank',
      bgGradient: 'linear-gradient(135deg, #1e3a8a 0%, #0f172a 100%)',
      speakerNotes: 'Đề xuất 3 kiến nghị cụ thể để Hội đồng bấm nút thông qua và mời quý vị đặt câu hỏi phản biện.',
      elements: [
        {
          id: 'prop_s6_h1',
          type: 'text',
          x: 8,
          y: 14,
          w: 84,
          h: 14,
          content: 'KIẾN NGHỊ PHÊ DUYỆT & THẢO LUẬN (Q&A)',
          fontSize: 28,
          bold: true,
          color: '#ffffff',
          align: 'center',
          animation: { effect: 'fly_up', order: 1 },
        },
        {
          id: 'prop_s6_card',
          type: 'shape',
          shapeKind: 'rounded',
          x: 10,
          y: 32,
          w: 80,
          h: 44,
          content: '1. Phê duyệt chủ trương & ngân sách triển khai Giai đoạn 1 ngay trong Quý tới.\n\n2. Thành lập Ban Chỉ đạo liên phòng ban và ban hành quy chế phối hợp dữ liệu.\n\n3. Áp dụng thí điểm trong 60 ngày tại 02 đơn vị nòng cốt trước khi nhân rộng.',
          bg: '#1e293b',
          color: '#f8fafc',
          fontSize: 16,
          bold: true,
          borderRadius: 20,
          shadow: true,
          animation: { effect: 'zoom', order: 2 },
        },
        {
          id: 'prop_s6_ft',
          type: 'text',
          x: 10,
          y: 82,
          w: 80,
          h: 10,
          content: 'Trân trọng cảm ơn Hội đồng & Quý đại biểu đã lắng nghe!',
          fontSize: 18,
          bold: true,
          color: '#38bdf8',
          align: 'center',
          animation: { effect: 'fade', order: 3 },
        },
      ],
    },
  ];

  return {
    theme: 'midnight',
    transition: 'fade',
    activeSlideIndex: 0,
    slides,
  };
}

export const RICH_VIETNAMESE_TEMPLATES: WorkspaceTemplateItem[] = [
  {
    id: 'ws_word_giao_an_cv5512',
    docType: 'word',
    category: 'student',
    categoryLabel: 'Giáo dục · Chuẩn CV 5512',
    title: 'Giáo án Điện tử Tương tác chuẩn CV 5512 (Sơ đồ tư duy + Rubric)',
    subtitle: 'Ảnh bìa, 3 cột mục tiêu Năng lực – Phẩm chất, Sơ đồ tư duy SVG, Biểu đồ thời lượng 45p, Tiến trình 4 hoạt động & Rubric 4 mức',
    previewImage: TEMPLATE_VISUAL_ASSETS.techRoadmap,
    visualHighlights: 'Sơ đồ tư duy SVG · Biểu đồ tròn · Rubric',
    buildPayload: () => buildRichWordPayload(buildLessonPlanHtml(), 'Kế hoạch Bài dạy · Chuẩn CV 5512'),
  },
  {
    id: 'ws_word_ke_hoach_du_an',
    docType: 'word',
    category: 'enterprise',
    categoryLabel: 'Kế hoạch · Lưu đồ + Gantt',
    title: 'Kế hoạch Triển khai Dự án & Chiến dịch Tổng thể 6 Tháng',
    subtitle: 'Mục tiêu SMART, dải KPI, Lưu đồ 5 bước SVG, Biểu đồ Gantt 6 tháng, Biểu đồ ngân sách & Ma trận phân công RACI',
    previewImage: TEMPLATE_VISUAL_ASSETS.strategyMeeting,
    visualHighlights: 'Lưu đồ 5 bước · Gantt SVG · RACI',
    buildPayload: () => buildRichWordPayload(buildMasterProjectPlanHtml(), 'Kế hoạch Triển khai Dự án'),
  },
  {
    id: 'ws_word_de_an_chuyen_doi_so',
    docType: 'word',
    category: 'enterprise',
    categoryLabel: 'Đề án · SWOT + ROI + OrgChart',
    title: 'Đề án Phát triển & Chuyển đổi số Doanh nghiệp 2026–2029',
    subtitle: 'Ma trận SWOT 4 màu, Biểu đồ doanh thu & ROI 3 năm, Donut cơ cấu vốn, Lộ trình 4 giai đoạn & Sơ đồ Ban Chỉ đạo SVG',
    previewImage: TEMPLATE_VISUAL_ASSETS.executiveReport,
    visualHighlights: 'SWOT 4 màu · 3 Biểu đồ SVG · OrgChart',
    buildPayload: () => buildRichWordPayload(buildDigitalTransformationProposalHtml(), 'Đề án Phát triển & Chuyển đổi số'),
  },
  {
    id: 'ws_word_tham_luan_hoi_nghi',
    docType: 'word',
    category: 'enterprise',
    categoryLabel: 'Tham luận · Hội nghị Khoa học',
    title: 'Bài Tham luận Hội nghị & Hội thảo Khoa học Chuyên đề',
    subtitle: 'Trích dẫn nổi bật, Biểu đồ số liệu khảo sát 5 năm SVG, Bảng so sánh mô hình & Lưu đồ 5 nhóm giải pháp đột phá',
    previewImage: TEMPLATE_VISUAL_ASSETS.marketingGrowth,
    visualHighlights: 'Biểu đồ 5 năm · Lưu đồ 5 trụ cột · Trích dẫn',
    buildPayload: () => buildRichWordPayload(buildConferencePaperHtml(), 'Bài Tham luận Hội nghị Khoa học'),
  },
  {
    id: 'ws_ppt_giao_an_tuong_tac',
    docType: 'ppt',
    category: 'student',
    categoryLabel: 'Slide Giáo án · 6 Trang Hiệu ứng',
    title: 'Slide Giáo án Giảng dạy Tương tác 5E + Quiz (6 trang)',
    subtitle: 'Ảnh minh họa sinh động, hiệu ứng đa tầng, Sơ đồ tư duy SVG, Lưu đồ 5E, Trò chơi Quiz A/B/C/D & Ghi chú giảng dạy',
    previewImage: RICH_SLIDE_IMAGES.teamCollab,
    visualHighlights: '6 Slides · Mindmap + Lưu đồ 5E · Quiz',
    buildPayload: buildInteractiveLessonDeck6,
  },
  {
    id: 'ws_ppt_de_an_tham_luan',
    docType: 'ppt',
    category: 'enterprise',
    categoryLabel: 'Slide Đề án & Tham luận · 6 Trang',
    title: 'Slide Báo cáo Đề án & Tham luận Hội nghị Executive (6 trang)',
    subtitle: 'Phong cách Keynote tối sang trọng, 3 thẻ KPI cam kết, SWOT SVG, Lộ trình 4 Quý, Phễu tác động & Lời dẫn diễn giả',
    previewImage: RICH_SLIDE_IMAGES.skyline,
    visualHighlights: '6 Slides · SWOT + Roadmap + Funnel SVG',
    buildPayload: buildProposalConferenceDeck6,
  },
];
