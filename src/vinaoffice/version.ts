export interface AppReleaseEntry {
  version: string;
  date: string;
  titleVi: string;
  titleEn: string;
  highlightsVi: string[];
  highlightsEn: string[];
}

export const APP_VERSION = '1.9.0';
export const APP_VERSION_TAG = `v${APP_VERSION}`;
export const APP_BUILD_DATE = '2026-12-18';

export const APP_RELEASE_HISTORY: AppReleaseEntry[] = [
  {
    version: '1.9.0',
    date: '18/12/2026',
    titleVi: 'Gói Vượt trội Toàn trang: Bảng điều khiển Hôm nay, Tập trung 0đ, VinaBoard, VinaCRM, Lương Net/Gross & Sổ Thu Chi',
    titleEn: 'All-in-One Workspace Leap: Today Cockpit, Focus Dock, VinaBoard, VinaCRM, Payroll ZIP & SME Cashflow',
    highlightsVi: [
      'Dải Tổng hợp "Hôm nay" ngay Trang chủ: Tự tổng hợp việc đến hạn (VinaTask), hạn HĐ/công nợ sắp tới, Lịch Âm–Dương, tỷ giá Vietcombank trực tiếp & nâng cấp 5 Chế độ theo Nghề nghiệp.',
      'Góc Tập trung & Dán nhanh toàn trang: Đồng hồ Pomodoro kèm âm thanh nền ngoại tuyến 0đ, Két Dán nhanh (MST, STK, mẫu trả lời) & Sổ Tay Nổi chuyển thành VinaDoc / VinaTask 1 chạm.',
      'VinaBoard (Bảng trắng Tư duy & Mindmap kéo-thả) xuất PNG HD / VinaSlide / VinaTask & VinaCRM Mini (Sổ Khách hàng 360°, Pipeline Kanban, tự tra MST sinh Báo giá/Hợp đồng).',
      'Studio Tính Lương Net ↔ Gross · Thuế TNCN · BHXH 4 vùng xuất Phiếu lương ZIP & Sổ Quỹ Thu – Chi Dòng tiền SME xuất VinaSheet chuẩn công thức.',
    ],
    highlightsEn: [
      'Today Command Cockpit on Hub with live task/deadline counts, Lunar/Solar date, VCB FX rate & 5 profession presets.',
      'Global Focus Pomodoro + offline Web Audio ambient sounds, Quick Snippets drawer & Floating Scratchpad.',
      'VinaBoard drag-and-drop whiteboard/mindmap and VinaCRM Mini with Kanban pipeline & VN Tax ID lookup.',
      'VN Payroll Net/Gross studio with batch ZIP payslips and SME Cashflow tracker with formula-ready VinaSheet export.',
    ],
  },
  {
    version: '1.8.0',
    date: '18/12/2026',
    titleVi: '6 Studio Nâng cấp Toàn diện: VinaSign ZIP, VinaVault, VinaMeet Notes, Cảnh báo Hạn, Slide Tài chính & Xưởng Ảnh 0đ',
    titleEn: '6 New Productivity Studios: Batch VinaSign ZIP, VinaVault, VinaMeet Notes, Expiry Alerts, Financial Slide & Photo Lab',
    highlightsVi: [
      'VinaSign Hàng loạt & Đóng gói ZIP: Trộn danh sách từ VinaSheet/CSV kèm con dấu đỏ, mã QR xác thực & Brand Kit rồi xuất trọn bộ ZIP sẵn sàng in PDF.',
      'VinaVault (Ctrl+Shift+F): Tra cứu toàn văn tiếng Việt không dấu xuyên suốt VinaDoc, ô bảng tính VinaSheet & VinaSlide kèm gắn nhãn lưu trữ.',
      'VinaMeet Notes: Ghi âm cuộc họp trực tiếp hoặc tải tệp audio, tự tách người nói, quyết định & đẩy thẳng đầu việc sang bảng Kanban VinaTask.',
      'Cảnh báo Hạn Hợp đồng · Bảo hành · Công nợ tự quét mốc hạn toàn không gian làm việc, Báo cáo Tài chính → VinaSlide 1 chạm & Xưởng Ảnh Văn phòng 0đ (tách nền chữ ký, căn thẳng scan, nén ảnh ZIP).',
    ],
    highlightsEn: [
      'VinaSign Batch Stamp & ZIP Packager with red company seal, verification QR codes & Brand Kit letterhead.',
      'VinaVault (Ctrl+Shift+F) diacritic-insensitive full-text search across VinaDoc, VinaSheet & VinaSlide with custom tags.',
      'VinaMeet Notes live recording/audio upload with speaker & action-item extraction pushed straight into VinaTask Kanban.',
      'Auto-scanning Contract/Warranty/Receivable Expiry Alerts, 1-Click Financial KPI to VinaSlide, and 0đ Office Photo Lab.',
    ],
  },
  {
    version: '1.7.0',
    date: '18/12/2026',
    titleVi: 'Hiệu suất 60fps (Ảo hóa + Web Worker + Delta Sync) & 4 Studio Xử lý Công việc Mới',
    titleEn: '60fps Virtualization, Web Worker, Delta Sync & 4 New Productivity Studios',
    highlightsVi: [
      'Ảo hóa danh sách & phân trang tự động: VinaSheet mượt mà tới 5.000 dòng, Bảng tin VinaBook tự nạp khi cuộn và VinaDrive hiển thị phân trang siêu nhẹ.',
      'Động cơ Web Worker & Đồng bộ chênh lệch (Delta Sync): Đẩy tách bảng/quét đầu việc sang nền và bỏ qua các lần ghi Cloud trùng lặp kèm lưu dự phòng IndexedDB khi mất mạng.',
      'VinaAutomate (Quy trình không cần code): Nhập dữ liệu 1 lần tự sinh đồng bộ Hợp đồng/Báo giá/Biên bản VinaDoc và Bảng tính VinaSheet có công thức =SUM().',
      'VinaOCR Bảng biểu, VinaTask (Kanban + Lịch biểu + Tự quét việc từ VinaDoc) & Brand Kit thương hiệu dùng chung 1 chạm cho VinaDoc và VinaSlide.',
    ],
    highlightsEn: [
      'Viewport virtualization & progressive pagination across VinaSheet (up to 5,000 rows), VinaBook Feed & VinaDrive Cloud.',
      'Background Web Worker offloading plus Delta Sync content fingerprinting and IndexedDB offline backup queue.',
      'VinaAutomate no-code workflow builder generating linked VinaDoc + VinaSheet documents in one run.',
      'VinaOCR Smart Table Extractor, VinaTask Sprint & Calendar Hub, and Shared Brand Kit for 1-click branded VinaDoc & VinaSlide.',
    ],
  },
  {
    version: '1.6.0',
    date: '18/12/2026',
    titleVi: 'Nâng cấp VinaBook & VinaChat: Ra mắt VinaSnap và VinaMood trực tiếp',
    titleEn: 'VinaBook & VinaChat Upgrade: Live VinaSnap Moments & VinaMood Status Hub',
    highlightsVi: [
      'VinaSnap: Chụp ảnh 1:1 trực tiếp bằng Camera (đổi cam trước/sau) hoặc tải ảnh, gắn thẻ chú thích 4 phong cách, nhãn cảm xúc, thả reaction bay nổi & trả lời thẳng vào VinaChat.',
      'VinaMood: Check-in tâm trạng, việc đang làm, địa điểm, nhạc đang nghe kèm hẹn giờ tự ẩn (4g/8g/24g/Ghim), chuỗi check-in (Streak), cổ vũ bạn bè & đồng bộ nhãn trạng thái trực tiếp lên danh bạ VinaChat.',
      'Thanh truy cập nhanh 1 dòng gọn gàng trên Bảng tin VinaBook cùng lối tắt VinaSnap & VinaMood ngay trên Menu trái và Trung tâm Tiện ích.',
      'Cải tiến VinaBook & VinaChat: Thanh điều hướng siêu gọn, tìm kiếm & sắp xếp bài viết (Mới nhất / Nổi bật), chip trả lời nhanh 1 chạm & lối tắt VinaSnap / VinaMood ngay khung chat.',
    ],
    highlightsEn: [
      'VinaSnap: Live 1:1 camera capture (front/rear toggle) & photo upload, 4 floating caption themes, mood/location tags, animated emoji reactions, history grid & 1-click reply directly into VinaChat.',
      'VinaMood: Mood, activity, location & music check-ins with expiry timers, daily check-in streak, activity timeline, cheers & live status badges synced into VinaChat contacts & DM headers.',
      'Compact single-row VinaSnap & VinaMood launcher bar in the VinaBook Feed plus direct shortcuts in the Sidebar Menu and Utilities Hub.',
      'VinaBook & VinaChat polish: Compact zero-clipping top bar, Feed instant search + Latest/Popular sort, 1-tap Quick-Reply chips & direct VinaSnap/VinaMood shortcuts in the chat composer.',
    ],
  },
  {
    version: '1.5.0',
    date: '17/12/2026',
    titleVi: 'Khởi động Siêu tốc, Tải dữ liệu tức thì (SWR) & Nâng cấp Trung tâm Tiện ích',
    titleEn: 'Turbo Fast Startup, Instant SWR Data Hydration & Upgraded Utilities Hub',
    highlightsVi: [
      'Tách gói tải lười (Code-Splitting & Lazy Load) cho 45+ hộp thoại, thư viện đọc/ghi Office & PDF giúp giảm mạnh dung lượng tải ban đầu và khởi động gần như tức thì.',
      'Tối ưu phông chữ không chặn hiển thị, bật nén Gzip + bộ nhớ đệm bất biến (Immutable Cache) cho tài nguyên tĩnh và rút gọn màn hình khởi động.',
      'Tải nhanh dữ liệu theo cơ chế SWR (Stale-While-Revalidate): hiện ngay hồ sơ, hạn gói, dung lượng VinaDrive & tài liệu gần đây ở khung hình đầu tiên trong khi đồng bộ ngầm với Cloud.',
      'Nâng cấp Trung tâm Tiện ích: tìm kiếm tiếng Việt không dấu siêu nhanh (phím /), thanh Dùng gần đây (Recently Used), lọc 0đ/AI và nạp trước thông minh khi di chuột.',
    ],
    highlightsEn: [
      'Deep code-splitting & lazy loading across 45+ modals, secondary views, and Office/PDF parsers for dramatically faster cold & warm startup.',
      'Non-blocking secondary fonts, Firebase preconnect hints, Gzip compression, immutable asset caching, and instant repeat-session startup.',
      'Stale-While-Revalidate (SWR) local hydration displays profile, plan quota, CMS banners & recent docs instantly while Firestore syncs silently.',
      'Upgraded Utilities Hub with diacritic-insensitive instant search (/ shortcut), Recently Used bar, 0đ/AI filter chips & hover prefetching.',
    ],
  },
  {
    version: '1.4.0',
    date: '17/12/2026',
    titleVi: 'Nâng cấp toàn diện 4 bộ Office & Kho mẫu Giáo án – Đề án – Tham luận',
    titleEn: 'Major 4-App Office Upgrade & Vivid Academic/Proposal Templates',
    highlightsVi: [
      'VinaDoc: Lệnh gõ nhanh / nâng cao (/callout, /checklist, /ky2ben, /baogia, /swot, /nd30) & Chấm điểm chuẩn hóa 1 chạm Nghị định 30/2020/NĐ-CP.',
      'VinaSheet: Chế độ Bảng Kanban kéo-thả đồng bộ 2 chiều với bảng tính & Biểu mẫu nhập liệu (Sheet-to-Form).',
      'VinaSlide: Studio Sơ đồ Doanh nghiệp SVG (Phễu, OrgChart, SWOT, Lộ trình, Lưu đồ) & Màn hình Diễn giả 2 màn hình kèm đồng hồ đếm ngược.',
      'VinaPDF: Đóng dấu Giáp lai chia mép tự động, Watermark cá nhân hóa hàng loạt xuất ZIP & So sánh điểm ảnh trực quan.',
      'Kho mẫu mới: 6 mẫu Giáo án CV 5512, Kế hoạch Dự án, Đề án Chuyển đổi số, Bài Tham luận Hội nghị & Slide tương tác 5E + Executive.',
    ],
    highlightsEn: [
      'VinaDoc: Enhanced / slash blocks & 1-click Decree 30/2020/ND-CP Compliance Grader.',
      'VinaSheet: Drag-and-drop Kanban board & auto-generated Sheet-to-Form data entry.',
      'VinaSlide: Editable SVG Business Diagrams & Dual-Screen Presenter Console with countdown timer.',
      'VinaPDF: Split-edge red seal, personalized batch watermark ZIP exporter & pixel visual diff.',
      'Templates: 6 rich Vietnamese templates for Lesson Plans, Project Plans, Proposals & Conferences.',
    ],
  },
  {
    version: '1.3.0',
    date: '16/12/2026',
    titleVi: 'Đăng nhập Google an toàn trên Windows/macOS & Tự động nâng cấp qua GitHub',
    titleEn: 'RFC 8252 System-Browser Google Auth & Auto-Update Desktop Installers',
    highlightsVi: [
      'Chuyển luồng đăng nhập Google trên ứng dụng Windows/macOS sang trình duyệt hệ thống chuẩn RFC 8252, khắc phục triệt để chặn bảo mật.',
      'Tự động biên dịch & phát hành bộ cài .exe / .dmg qua GitHub Actions kèm tự động cập nhật phần mềm.',
    ],
    highlightsEn: [
      'System-browser loopback Google OAuth handoff for Windows/macOS desktop apps.',
      'Automated GitHub Actions desktop installer releases & seamless auto-updates.',
    ],
  },
  {
    version: '1.2.0',
    date: '15/12/2026',
    titleVi: 'Menu trái ẩn/hiện kiểu thanh icon & Bộ công cụ VinaSlide/VinaSheet Ultimate',
    titleEn: 'Collapsible Icon-Rail Sidebar & VinaSlide/VinaSheet Ultimate Studios',
    highlightsVi: [
      'Bổ sung nút thu gọn / mở rộng menu bên trái sang thanh icon gọn gàng kèm phím chuyển nhanh.',
      'VinaSlide Morph mượt mà, ghi hình bài thuyết trình .webm & VinaSheet Dashboard, Gantt, Đối soát 2 bảng.',
    ],
    highlightsEn: [
      'Collapsible desktop sidebar with compact icon rail and instant expand controls.',
      'VinaSlide Morph + live .webm recording and VinaSheet Dashboard, Gantt & 2-Way Reconcile.',
    ],
  },
];
