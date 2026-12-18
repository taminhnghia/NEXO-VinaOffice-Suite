/**
 * Live Vietnamese -> English UI Localization Engine for VinaOffice.
 *
 * Activated ONLY when `lang === 'en'`. Translates any remaining hardcoded
 * Vietnamese UI labels, headings, buttons, badges, tooltips, and placeholders
 * across all 115+ suite components and modals at 60fps while:
 *  - NEVER modifying user-editable document bodies (`[contenteditable]`,
 *    `[data-no-autotranslate]`, `<textarea>` / `<input>` values, `<code>`, `<pre>`).
 *  - Storing exact original Vietnamese text in WeakMaps so switching back to
 *    `lang === 'vi'` restores 100% original text instantaneously.
 */

const VI_DIACRITIC_RE =
  /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ]/;

/** Exact whole-string UI translations (trimmed) */
const EXACT_VI_TO_EN: Record<string, string> = {
  // Core Actions & Buttons
  'Đóng': 'Close',
  'Hủy': 'Cancel',
  'Hủy bỏ': 'Cancel',
  'Lưu': 'Save',
  'Lưu lại': 'Save',
  'Lưu thay đổi': 'Save Changes',
  'Lưu thành công': 'Saved successfully',
  'Lưu làm mẫu': 'Save as Template',
  'Đã lưu mẫu!': 'Template saved!',
  'Tạo mới': 'Create New',
  'Thêm': 'Add',
  'Thêm mới': 'Add New',
  'Xóa': 'Delete',
  'Xóa tất cả': 'Clear All',
  'Xóa đối tượng': 'Delete Object',
  'Sửa': 'Edit',
  'Chỉnh sửa': 'Edit',
  'Áp dụng': 'Apply',
  'Áp dụng tất cả': 'Apply All',
  'Xác nhận': 'Confirm',
  'Tiếp tục': 'Continue',
  'Quay lại': 'Back',
  'Hoàn tất': 'Finish',
  'Xong': 'Done',
  'Bắt đầu': 'Start',
  'Bắt đầu ngay': 'Get Started',
  'Dùng thử ngay': 'Try Now',
  'Dùng thử miễn phí': 'Try Free',
  'Mở ngay': 'Open Now',
  'Mở tệp': 'Open File',
  'Tải lên': 'Upload',
  'Tải xuống': 'Download',
  'Xuất file': 'Export File',
  'Xuất PDF': 'Export PDF',
  'Xuất DOCX': 'Export DOCX',
  'Xuất XLSX': 'Export XLSX',
  'Xuất VinaDoc': 'Export to VinaDoc',
  'Xuất VinaSheet': 'Export to VinaSheet',
  'Xuất VinaSlide': 'Export to VinaSlide',
  'Chèn vào VinaDoc': 'Insert into VinaDoc',
  'Chèn vào VinaSheet': 'Insert into VinaSheet',
  'Chèn vào VinaSlide': 'Insert into VinaSlide',
  'Chèn': 'Insert',
  'Sao chép': 'Copy',
  'Chép': 'Copy',
  'Đã chép': 'Copied',
  'Đã sao chép': 'Copied',
  'Dán': 'Paste',
  'Cắt': 'Cut',
  'Nhân bản': 'Duplicate',
  'Khôi phục': 'Restore',
  'Làm mới': 'Refresh',
  'Tìm kiếm': 'Search',
  'Lọc': 'Filter',
  'Tất cả': 'All',
  'Chia sẻ': 'Share',
  'Gửi': 'Send',
  'Gửi ngay': 'Send Now',
  'Đăng': 'Post',
  'Đăng bài': 'Publish Post',
  'Đăng nhập': 'Sign In',
  'Đăng ký': 'Sign Up',
  'Đăng xuất': 'Sign Out',
  'Xem trước': 'Preview',
  'Chạy thử': 'Test Run',
  'Chạy thử tại chỗ': 'Live Preview',
  'Trình chiếu': 'Present',
  'Thu gọn': 'Collapse',
  'Mở rộng': 'Expand',
  'Phóng to': 'Zoom In',
  'Thu nhỏ': 'Zoom Out',
  'Hoàn tác': 'Undo',
  'Làm lại': 'Redo',
  'Lên trên': 'Bring to Front',
  'Xuống dưới': 'Send to Back',
  'Trái': 'Left',
  'Giữa': 'Center',
  'Phải': 'Right',
  'Giữa H': 'Center H',
  'Giữa V': 'Center V',
  'Dàn H': 'Distribute H',
  'Dàn V': 'Distribute V',
  'BẬT': 'ON',
  'TẮT': 'OFF',
  'Bật': 'On',
  'Tắt': 'Off',
  'Có': 'Yes',
  'Không': 'None',
  'Khác': 'Other',
  '(Trống)': '(Empty)',
  '(trống)': '(empty)',
  'Miễn phí': 'Free',
  '0đ': 'Free',
  '0đ+AI': 'Free+AI',

  // Status & Roles
  'Trạng thái': 'Status',
  'Chờ duyệt': 'Pending Approval',
  'Đã duyệt': 'Approved',
  'Từ chối': 'Rejected',
  'Hoàn thành': 'Completed',
  'Đang xử lý': 'Processing',
  'Đang hoạt động': 'Active',
  'Nháp': 'Draft',
  'Công khai': 'Public',
  'Riêng tư': 'Private',
  'Nội bộ': 'Internal',
  'Mật': 'Confidential',
  'Bạn': 'You',
  'Bạn bè': 'Friends',
  'Thành viên': 'Member',
  'Thành viên VinaOffice': 'VinaOffice Member',
  'Người dùng': 'User',
  'Quản trị viên': 'Administrator',
  'Khách hàng': 'Customer',
  'Đối tác': 'Partner',
  'Nhà cung cấp': 'Supplier',
  'Cá nhân': 'Personal',
  'Doanh nghiệp': 'Enterprise',
  'Ưu tiên': 'Priority',
  'Cao': 'High',
  'Trung bình': 'Medium',
  'Thấp': 'Low',
  'Khá': 'Good',
  'Giỏi': 'Excellent',
  'Xuất sắc': 'Outstanding',

  // Home / Dashboard / Navigation
  'Chế độ dùng nhanh:': 'Quick Mode:',
  'Học sinh – Sinh viên (0đ)': 'Students (Free)',
  'Nhân viên Văn phòng': 'Office Staff',
  'Kế toán – Doanh nghiệp': 'Accounting & Business',
  'HS – SV': 'Students',
  'Kế toán': 'Accounting',
  'Văn phòng': 'Office',
  'Tính GPA 4.0': 'GPA 4.0 Calculator',
  'Tạo Slide thuyết trình': 'Create Presentation',
  'Luận văn & Pomodoro': 'Thesis & Pomodoro',
  'Hỏi đáp VinaChat': 'VinaChat Q&A',
  'Tỷ giá VCB Realtime': 'Live VCB FX Rates',
  'Hóa đơn & VietQR': 'Invoice & VietQR',
  'Bảng kê VAT': 'VAT Ledger',
  'Tra cứu MST VN': 'VN Tax ID Lookup',
  'Soạn Công văn NĐ 30': 'Decree 30 Official Letter',
  'Ký số & Dấu đỏ PDF': 'PDF E-Sign & Stamp',
  'Thời tiết & Giờ TG': 'Weather & World Clock',
  'Sao lưu Google Riêng': 'Private Google Backup',
  'Kho mẫu tài liệu': 'Document Templates',
  'Mẫu của tôi': 'My Templates',
  'Mẫu cá nhân': 'Personal Template',
  'Tài khoản & Điểm thưởng': 'Account & Rewards',
  'Góp ý & Cải thiện phần mềm': 'Feedback & Suggestions',
  'Quản trị Admin CMS': 'Admin CMS',
  'Chuyển đổi & Tiện ích': 'Converters & Utilities',
  '6 Công nghệ Vượt trội': '6 Breakthrough Engines',
  'Đóng tài liệu đang mở': 'Close open document',
  'Ghim cố định thanh điều hướng': 'Pin navigation sidebar',
  'Bỏ ghim (tự thu gọn ẩn khi rời chuột)': 'Unpin (auto-collapse on mouse leave)',
  'Ghim lên Truy cập nhanh': 'Pin to Quick Access',
  'Bỏ ghim khỏi Truy cập nhanh': 'Unpin from Quick Access',
  'Sao chép link tiện ích': 'Copy tool link',
  'Đổi giao diện Sáng/Tối': 'Toggle Light/Dark theme',
  'Mở trình đơn': 'Open menu',
  'Tài khoản & Trình đơn': 'Account & Menu',

  // Editor & VinaSlide Controls
  'Kính mờ': 'Glass',
  'Đổ bóng': 'Shadow',
  'Màu chữ': 'Text Color',
  'Màu nền': 'Fill Color',
  'Chữ': 'Text',
  'Nền': 'Fill',
  'Mờ': 'Opacity',
  'Bo': 'Radius',
  'Màn đen': 'Blackout',
  'Màn trắng': 'Whiteout',
  'Pháo giấy': 'Confetti',
  'Bút Laser đỏ': 'Red Laser',
  'Tự do': 'Free',
  'Đếm ngược:': 'Countdown:',
  'Dừng': 'Pause',
  'Chạy': 'Run',
  'Đồng bộ về điện thoại': 'Synced to mobile remote',
  'Điều khiển bằng Điện thoại': 'Mobile Phone Remote',
  'Sao chép link Remote': 'Copy Remote Link',
  '✓ Đã sao chép link Remote': '✓ Remote Link Copied',
  'Bìa mở đầu': 'Cover',
  'Quy trình': 'Process',
  'Phân tích': 'Analysis',
  'Báo cáo số': 'Metrics',
  'So sánh': 'Compare',
  'Bảng giá': 'Pricing',
  'Kết thúc': 'Closing',
  'Màu đơn sắc': 'Solid Color',
  'Mặc định Theme': 'Theme Default',
  'Navy Hiện đại': 'Modern Navy',
  'Cam Hoàng Hôn': 'Sunset Orange',
  'Xanh Ngọc': 'Emerald Teal',
  'Tím Indigo': 'Royal Indigo',
  'Đỏ San Hô': 'Rose Crimson',
  'Xanh Công Nghệ': 'Cyber Cyan',
  'Đen Sang Trọng': 'Obsidian Dark',
  'Navy Đêm': 'Midnight Navy',
  'Ngọc Lục Bảo': 'Emerald Pro',
  'Hoàng Gia Tím': 'Royal Violet',
  'Obsidian Vàng': 'Obsidian Gold',
  'Cực Quang Cyan': 'Aurora Cyan',
  'Hoàng Hôn Rực': 'Sunset Glow',
  'Kem Ấm Studio': 'Warm Studio',
  'Trắng Băng Sáng': 'Clean Ice',
  '1 chạm': '1-click',
  '18+ mục': '18+ checks',
  '3 kịch bản AI': '3 AI scenarios',
  'Laser · Ghi hình': 'Laser · Recording',

  // Common Business / Table Headers
  'Họ và tên': 'Full Name',
  'Họ tên': 'Full Name',
  'Phòng ban': 'Department',
  'Chức danh': 'Job Title',
  'Chức vụ': 'Position',
  'Chi nhánh': 'Branch',
  'Mã NV': 'Emp ID',
  'Mã ĐH': 'Order ID',
  'Mã hóa đơn': 'Invoice ID',
  'Mã số thuế': 'Tax ID',
  'Số điện thoại': 'Phone Number',
  'Điện thoại': 'Phone',
  'Địa chỉ': 'Address',
  'Phụ trách': 'Owner',
  'Người phụ trách': 'Assignee',
  'Hạn chót': 'Deadline',
  'Ngày tạo': 'Created Date',
  'Ngày GD': 'Trans. Date',
  'Hạng mục': 'Item',
  'Nội dung': 'Description',
  'Mô tả': 'Description',
  'ĐVT': 'Unit',
  'Số lượng': 'Quantity',
  'Đơn giá': 'Unit Price',
  'Thành tiền': 'Subtotal',
  'Tiền hàng': 'Subtotal',
  'Thuế VAT': 'VAT Tax',
  'Tổng cộng': 'Total',
  'TỔNG CỘNG': 'GRAND TOTAL',
  'Tổng': 'Total',
  'Tổng thanh toán': 'Grand Total',
  'Chênh lệch': 'Variance',
  'Số tiền (VNĐ)': 'Amount (VND)',
  'Số tiền phải thu': 'Receivable Amount',
  'Số tiền ghi có': 'Credit Amount',
  'Số tài khoản': 'Account Number',
  'Nội dung chuyển khoản': 'Transfer Memo',
  'Lương cơ bản': 'Base Salary',
  'Lương Gross': 'Gross Salary',
  'Lương thực nhận': 'Net Salary',
  'Thực lĩnh': 'Net Pay',
  'Phụ cấp': 'Allowance',
  'Ghi chú': 'Notes',
  'Thao tác': 'Actions',
  'Nguồn tệp': 'File Source',
  'Kỳ': 'Period',
  'Quý 1': 'Q1',
  'Quý 2': 'Q2',
  'Quý 3': 'Q3',
  'Quý 4': 'Q4',
  'Năm': 'Year',
  '1 tháng': '1 month',
  '3 tháng': '3 months',
  '6 tháng': '6 months',
  '12 tháng': '12 months',
  'Hợp đồng': 'Contract',
  'Hành chính': 'Administration',
  'Hành chính Nhân sự': 'HR & Admin',
  'Hành chính - NS': 'HR & Admin',
  'Pháp chế': 'Legal',
  'Kỹ thuật': 'Engineering',
  'Giám đốc': 'Director',
  'Giám đốc Điều hành': 'Chief Executive Officer',
  'Ban Giám đốc': 'Executive Board',
  'Phòng Kinh doanh': 'Sales Department',
  'Đầu việc': 'Tasks',
  'Công cụ': 'Tools',
  'Cột': 'Column',
  'Dòng': 'Row',
  'Khớp 100%': '100% Match',
  'Bắt đầu nói': 'Start Speaking',
  'Tính toán Văn phòng': 'Office Calculators',
  'Mua sắm & Báo giá': 'Procurement & Quotes',
  'Báo giá Bán hàng': 'Sales Quote',
  'Việt Nam': 'Vietnam',
  'Tiếng Việt': 'Vietnamese',
};

/** Multi-word Vietnamese phrases sorted longest-first for partial / sentence translation */
const PHRASE_PAIRS: [string, string][] = [
  // Multi-word UI phrases & module titles
  ['Bỏ ghim (tự thu gọn ẩn khi rời chuột)', 'Unpin (auto-collapse on mouse leave)'],
  ['Chia đôi màn hình để đối chiếu 2 tài liệu cùng lúc', 'Split screen to compare 2 documents side-by-side'],
  ['Đang BẬT Bảo vệ mắt — bấm để tắt ngay', 'Eye Care ON — click to turn off'],
  ['Bấm để BẬT nhanh Chế độ Bảo vệ mắt (giảm ánh sáng xanh)', 'Click to enable Eye Care mode (reduces blue light)'],
  ['Quy tắc 20-20-20: Hãy nhìn ra xa khoảng 6 mét trong 20 giây và chớp mắt nhẹ để chống khô mỏi mắt.', '20-20-20 Rule: Look 20 feet (6m) away for 20 seconds and blink gently to relieve eye strain.'],
  ['Gói dịch vụ của bạn đã hết hạn sử dụng. Gia hạn ngay để giữ liền mạch lưu trữ Cloud & tính năng Pro.', 'Your subscription has expired. Renew now to keep Cloud storage & Pro features active.'],
  ['Đăng nhập để quản trị Tài khoản, Hoa hồng & Điểm thưởng', 'Sign in to manage Account, Referrals & Reward Points'],
  ['Không gian đám mây của bạn đã sẵn sàng', 'Your cloud workspace is ready'],
  ['Chọn thẻ Showcase bên dưới để mở đúng khu vực cần dùng', 'Select a Showcase card below to open the workspace you need'],
  ['Quét mã QR bằng camera điện thoại để chuyển slide, xem ghi chú & bật tia Laser từ xa.', 'Scan the QR code with your phone camera to advance slides, view notes & use the remote laser.'],
  ['Màn hình Diễn giả: Đèn Laser ảo, Bút vẽ trực tiếp, Đồng hồ đếm ngược & Kịch bản', 'Presenter Studio: Virtual Laser, Live Pen, Countdown Timer & Script'],
  ['Gõ ghi chú lời nói cho trang này (tự hiện trên Remote điện thoại)...', 'Type speaker notes for this slide (auto-synced to mobile remote)...'],
  ['Thêm tên miền này vào Firebase Auth → Settings → Authorized domains:', 'Add this domain to Firebase Auth → Settings → Authorized domains:'],
  ['Không thể đọc dữ liệu mẫu này. Vui lòng thử mẫu khác!', 'Unable to read this template. Please try another template!'],
  ['Không thể gửi yêu cầu lúc này. Vui lòng thử lại.', 'Unable to submit request right now. Please try again.'],
  ['Vui lòng nhập họ tên và số điện thoại liên hệ.', 'Please enter your full name and contact phone number.'],
  ['Vui lòng nhập địa chỉ email hợp lệ.', 'Please enter a valid email address.'],
  ['Vui lòng nhập email hợp lệ', 'Please enter a valid email address'],
  ['VinaBook & VinaChat · Sao lưu Google Riêng', 'VinaBook & VinaChat · Private Google Backup'],
  ['VinaFlow · Trình ký & SHA-256', 'VinaFlow · E-Approval & SHA-256'],
  ['VinaHub · Dự án & Sync sống', 'VinaHub · Projects & Live Sync'],
  ['VinaData · Quét Hóa đơn & Biên bản', 'VinaData · Invoice & Minutes OCR'],
  ['VinaNext · 6 Công cụ AI', 'VinaNext · 6 AI Tools'],
  ['VinaUltra · 9 Siêu Công cụ', 'VinaUltra · 9 Super Tools'],
  ['6 Công nghệ Vượt trội', '6 Breakthrough Engines'],
  ['Học sinh – Sinh viên', 'Students'],
  ['Nhân viên Văn phòng', 'Office Staff'],
  ['Kế toán – Doanh nghiệp', 'Accounting & Business'],
  ['Chế độ dùng nhanh', 'Quick Mode'],
  ['Chế độ Bảo vệ mắt', 'Eye Care Mode'],
  ['Bảo vệ mắt', 'Eye Care'],
  ['Tự động chuyển slide khi trình chiếu (Chế độ Kiosk)', 'Auto-advance slides during presentation (Kiosk Mode)'],
  ['Mở danh sách nhảy nhanh Slide (Phím G)', 'Open Quick Slide Jump Strip (Press G)'],
  ['Đèn rọi tiêu điểm theo chuột (Phím S)', 'Cursor Spotlight Focus (Press S)'],
  ['Che màn hình đen (Phím B) / Màn trắng (Phím W)', 'Blackout Screen (Press B) / Whiteout (Press W)'],
  ['Bắn pháo giấy chúc mừng (Phím C)', 'Trigger Confetti Celebration (Press C)'],
  ['Chế độ Tự động chạy Kiosk', 'Auto-Play Kiosk Mode'],
  ['Hiệu ứng nhấn mạnh lặp liên tục', 'Continuous emphasis loop effect'],
  ['Hiệu ứng nhấn mạnh liên tục', 'Continuous emphasis effect'],
  ['Hiệu ứng kính mờ Glassmorphism', 'Glassmorphism frosted effect'],
  ['Bật/tắt đổ bóng chiều sâu', 'Toggle depth shadow'],
  ['Góc xoay đối tượng (độ)', 'Object rotation angle (deg)'],
  ['Kiểu hình khối Vector', 'Vector shape geometry'],
  ['Màu Gradient nhanh', 'Quick gradient fill'],
  ['Bộ lọc màu ảnh', 'Image color filter'],
  ['Tốc độ đối tượng', 'Element speed'],
  ['Đưa lên lớp trên cùng', 'Bring to front'],
  ['Đưa xuống lớp dưới cùng', 'Send to back'],
  ['Lên lớp trên cùng', 'Bring to front'],
  ['Xuống lớp dưới cùng', 'Send to back'],
  ['Nhân bản đối tượng', 'Duplicate object'],
  ['Xóa đối tượng', 'Delete object'],
  ['Căn mép trái Slide', 'Align slide left'],
  ['Căn giữa ngang Slide', 'Align slide center horizontally'],
  ['Căn mép phải Slide', 'Align slide right'],
  ['Căn giữa dọc Slide', 'Align slide middle vertically'],
  ['Dàn đều khoảng cách ngang', 'Distribute horizontally'],
  ['Dàn đều khoảng cách dọc', 'Distribute vertically'],
  ['Độ mờ (Opacity)', 'Opacity'],
  ['Bo góc (px)', 'Border radius (px)'],
  ['Đọc văn bản thành giọng nói', 'Text-to-speech reader'],
  ['Nói viết thành chữ', 'Voice dictation'],
  ['Soạn thảo văn bản', 'Document Editor'],
  ['Chuẩn Nghị định 30/2020/NĐ-CP', 'Decree 30/2020 Standard'],
  ['Chuẩn Nghị định 30', 'Decree 30 Standard'],
  ['Nghị định 30/2020', 'Decree 30/2020'],
  ['Nghị định 30', 'Decree 30'],
  ['Quốc hiệu & Tiêu ngữ', 'Official Header & Motto'],
  ['Quốc hiệu', 'Official Header'],
  ['Sổ Công văn', 'Official Dispatch Ledger'],
  ['Công văn', 'Official Letter'],
  ['Biên bản họp', 'Meeting Minutes'],
  ['Biên bản', 'Minutes'],
  ['Tờ trình', 'Proposal'],
  ['Quyết định', 'Decision'],
  ['Thông báo', 'Announcement'],
  ['Hợp đồng lao động', 'Employment Contract'],
  ['Hợp đồng thương mại', 'Commercial Contract'],
  ['Hợp đồng song ngữ', 'Bilingual Contract'],
  ['Hợp đồng mẫu', 'Contract Template'],
  ['Hợp đồng', 'Contract'],
  ['Phiếu thu chi', 'Receipts & Vouchers'],
  ['Phiếu thu', 'Cash Receipt'],
  ['Phiếu chi', 'Payment Voucher'],
  ['Báo giá bán hàng', 'Sales Quotation'],
  ['Báo giá', 'Quotation'],
  ['Hóa đơn điện tử', 'E-Invoice'],
  ['Hóa đơn VAT', 'VAT Invoice'],
  ['Hóa đơn', 'Invoice'],
  ['Bảng kê VAT', 'VAT Ledger'],
  ['Bảng lương', 'Payroll Sheet'],
  ['Tiền lương', 'Payroll'],
  ['Thuế TNCN', 'Personal Income Tax'],
  ['Bảo hiểm xã hội', 'Social Insurance'],
  ['Công nợ', 'Receivables / Payables'],
  ['Đối chiếu công nợ', 'Debt Reconciliation'],
  ['Đọc số tiền bằng chữ', 'Amount in Words'],
  ['Lịch trả nợ', 'Loan Amortization Schedule'],
  ['Dòng tiền', 'Cash Flow'],
  ['Báo cáo tài chính', 'Financial Report'],
  ['Báo cáo doanh thu', 'Revenue Report'],
  ['Báo cáo định kỳ', 'Periodic Report'],
  ['Báo cáo tổng kết', 'Summary Report'],
  ['Báo cáo', 'Report'],
  ['Chữ ký số', 'Digital Signature'],
  ['Dấu đỏ', 'Official Stamp'],
  ['Ký duyệt QR', 'QR Approval Sign'],
  ['Ký duyệt', 'Approval Sign'],
  ['Trình ký', 'Submit for Approval'],
  ['Phê duyệt', 'Approval'],
  ['Nhật ký phê duyệt', 'Approval Log'],
  ['Nhật ký hoạt động', 'Activity Log'],
  ['Lịch sử phiên bản', 'Version History'],
  ['So sánh tài liệu', 'Compare Documents'],
  ['Đối chiếu hợp đồng', 'Contract Comparison'],
  ['Radar Pháp lý', 'Legal Radar'],
  ['Thẩm định pháp lý', 'Legal Review'],
  ['Rà soát pháp chế', 'Legal Audit'],
  ['Thư viện điều khoản', 'Clause Library'],
  ['Điều khoản', 'Clause'],
  ['Trộn thư', 'Mail Merge'],
  ['Làm sạch dữ liệu', 'Data Cleaner'],
  ['Làm sạch văn bản', 'Text Cleaner'],
  ['Chuyển mã Font VN', 'VN Font Converter'],
  ['Chuyển đổi định dạng', 'Format Converter'],
  ['Chuyển đổi', 'Convert'],
  ['Tiện ích văn phòng', 'Office Utilities'],
  ['Kho tiện ích', 'Utilities Hub'],
  ['Kho mẫu tài liệu', 'Template Gallery'],
  ['Kho mẫu', 'Templates'],
  ['Lưu trữ đám mây', 'Cloud Storage'],
  ['Sao lưu tự động', 'Auto-Backup'],
  ['Két sao lưu', 'Backup Vault'],
  ['Nhắc lịch & Ghi chú', 'Schedule & Notes'],
  ['Nhắc lịch', 'Reminders'],
  ['Quản lý dự án', 'Project Management'],
  ['Tiến độ dự án', 'Project Progress'],
  ['Quản trị dự án', 'Project Management'],
  ['Đầu việc', 'Tasks'],
  ['Giao việc', 'Assign Tasks'],
  ['Tự động hóa', 'Automation'],
  ['Quy trình', 'Workflow'],
  ['Phòng Diễn giả', 'Presenter Studio'],
  ['Ghi chú diễn giả', 'Speaker Notes'],
  ['Tập thuyết trình', 'Rehearse Presentation'],
  ['Thuyết trình', 'Presentation'],
  ['Bài thuyết trình', 'Presentation Deck'],
  ['Bảng tính dữ liệu', 'Spreadsheet'],
  ['Bảng tính', 'Spreadsheet'],
  ['Trang tính', 'Sheet'],
  ['Công thức tự động', 'Auto Formulas'],
  ['Công thức', 'Formula'],
  ['Biểu đồ động', 'Dynamic Chart'],
  ['Biểu đồ sống', 'Live Chart'],
  ['Biểu đồ', 'Chart'],
  ['Tài liệu văn bản', 'Word Document'],
  ['Tài liệu đang mở', 'Open document'],
  ['Tài liệu mới', 'New Document'],
  ['Tài liệu', 'Document'],
  ['Thư mục', 'Folder'],
  ['Bảng tin', 'News Feed'],
  ['Tin nhắn', 'Messages'],
  ['Kênh chat', 'Chat Channels'],
  ['Trang cá nhân', 'Profile'],
  ['Bài viết mới', 'New Post'],
  ['Bài viết', 'Post'],
  ['Bình luận', 'Comment'],
  ['Lượt thích', 'Likes'],
  ['Đính kèm', 'Attach'],
  ['Cuộc gọi', 'Call'],
  ['Hỏi đáp khán giả', 'Audience Q&A'],
  ['Hỏi đáp', 'Q&A'],
  ['Điểm thưởng', 'Reward Points'],
  ['Hoa hồng', 'Commission'],
  ['Giới thiệu bạn bè', 'Refer Friends'],
  ['Gia hạn ngay', 'Renew Now'],
  ['Nhắc gia hạn', 'Renewal Reminder'],
  ['Thời hạn sử dụng', 'Subscription Period'],
  ['Gói dịch vụ', 'Plan'],
  ['Hướng dẫn sử dụng', 'User Guide'],
  ['Tạo từ mẫu', 'Create from Template'],
  ['Sử dụng mẫu này', 'Use This Template'],
  ['Đã ghim', 'Pinned'],
  ['Truy cập nhanh', 'Quick Access'],
  ['Tạm dừng', 'Paused'],
  ['Chế độ:', 'Mode:'],
  ['Tự chạy:', 'Auto:'],
  ['Thiết bị', 'Devices'],
  ['thiết bị', 'devices'],
  ['Slide tiếp theo', 'Next Slide'],
  ['Đây là slide cuối cùng', 'End of presentation'],
  ['Mặc định giao diện', 'Default UI Font'],
  ['Chưa cung cấp', 'Not provided'],
  ['Đang tải', 'Loading'],
  ['Không tìm thấy', 'Not found'],
  ['Chưa có dữ liệu', 'No data yet'],
  ['Chưa có', 'None yet'],
  ['Nhập từ khóa', 'Enter keywords'],
  ['Nhập nội dung', 'Enter content'],
  ['Nhập tiêu đề', 'Enter title'],
  ['Chọn tệp', 'Choose File'],
  ['Kéo thả tệp', 'Drag & drop files'],
  ['Kéo thả', 'Drag & drop'],
  ['Bấm để chọn', 'Click to select'],
  ['Bấm để mở', 'Click to open'],
  ['Xem chi tiết', 'View Details'],
  ['Cài đặt', 'Settings'],
  ['Tùy chọn', 'Options'],
  ['Nâng cao', 'Advanced'],
  ['Cơ bản', 'Basic'],
  ['Tổng quan', 'Overview'],
  ['Thống kê', 'Statistics'],
  ['Danh sách', 'List'],
  ['Lưới', 'Grid'],
  ['In ấn', 'Print'],
  ['Bản in', 'Printout'],
  ['Trợ giúp', 'Help'],
  ['Hỗ trợ', 'Support'],
  ['Liên hệ', 'Contact'],
  ['Tư vấn', 'Consultation'],
  ['Phiên bản', 'Version'],
  ['Bảo mật', 'Security'],
  ['Quyền truy cập', 'Access Permissions'],
  ['Mật khẩu', 'Password'],
  ['Tài khoản', 'Account'],
  ['Hồ sơ', 'Profile'],
  ['Doanh thu', 'Revenue'],
  ['Lợi nhuận', 'Profit'],
  ['Chi phí', 'Cost'],
  ['Tăng trưởng', 'Growth'],
  ['Hiệu suất', 'Performance'],
  ['Mục tiêu', 'Goal'],
  ['Kế hoạch', 'Plan'],
  ['Tiến độ', 'Progress'],
  ['Kết quả', 'Results'],
  ['Đề xuất', 'Proposal'],
  ['Nhận xét', 'Feedback'],
  ['Đánh giá', 'Evaluation'],
  ['Kiểm tra', 'Check'],
  ['Phân tích', 'Analyze'],
  ['Tối ưu', 'Optimize'],
  ['Đồng bộ', 'Sync'],
  ['Kết nối', 'Connect'],
  ['Ngắt kết nối', 'Disconnect'],
  ['Tải về', 'Download'],
  ['Mở rộng', 'Expand'],
  ['Thu nhỏ', 'Minimize'],
  ['Toàn màn hình', 'Fullscreen'],
  ['Màu sắc', 'Colors'],
  ['Phông chữ', 'Font'],
  ['Cỡ chữ', 'Font Size'],
  ['In đậm', 'Bold'],
  ['In nghiêng', 'Italic'],
  ['Gạch chân', 'Underline'],
  ['Căn trái', 'Align Left'],
  ['Căn giữa', 'Align Center'],
  ['Căn phải', 'Align Right'],
  ['Căn đều', 'Justify'],
  ['Hình ảnh', 'Image'],
  ['Hình khối', 'Shape'],
  ['Bảng biểu', 'Table'],
  ['Văn bản', 'Text'],
  ['Tiêu đề', 'Heading'],
  ['Phụ đề', 'Subtitle'],
  ['Danh mục', 'Category'],
  ['Từ khóa', 'Keywords'],
  ['Thời gian', 'Time'],
  ['Ngày', 'Date'],
  ['Tháng', 'Month'],
  ['Tuần', 'Week'],
  ['Giờ', 'Hour'],
  ['Phút', 'Min'],
  ['Giây', 'Sec'],
  ['Hôm nay', 'Today'],
  ['Hôm qua', 'Yesterday'],
  ['Tuần này', 'This week'],
  ['Tháng này', 'This month'],
  ['Năm nay', 'This year'],
  ['Miễn phí', 'Free'],
  ['Trọn đời', 'Lifetime'],
  ['Phổ biến', 'Popular'],
  ['Mới nhất', 'Latest'],
  ['Nổi bật', 'Featured'],
  ['Gợi ý', 'Suggested'],
  ['Nhanh', 'Fast'],
  ['Chuẩn', 'Standard'],
  ['Điện ảnh', 'Cinema'],
  ['Chuyên nghiệp', 'Professional'],
  ['Thông minh', 'Smart'],
  ['Trực tuyến', 'Online'],
  ['Ngoại tuyến', 'Offline'],
  ['tháng', 'month'],
  ['năm', 'year'],
  ['ngày', 'days'],
  ['trang', 'pages'],
  ['tệp', 'files'],
  ['mục', 'items'],
  ['bước', 'steps'],
  ['chạm', 'click'],
];

// Sort phrases longest-first once at module load for greedy multi-word replacement
const SORTED_PHRASES: [RegExp, string][] = [...PHRASE_PAIRS]
  .sort((a, b) => b[0].length - a[0].length)
  .map(([vi, en]) => [
    new RegExp(vi.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'),
    en,
  ]);

const CACHE = new Map<string, string>();

export function translateViUiToEn(raw: string): string {
  if (!raw || !VI_DIACRITIC_RE.test(raw)) return raw;
  const cached = CACHE.get(raw);
  if (cached !== undefined) return cached;

  const leading = raw.match(/^\s*/)?.[0] || '';
  const trailing = raw.match(/\s*$/)?.[0] || '';
  const trimmed = raw.trim();

  // 1. Exact whole-string match
  if (EXACT_VI_TO_EN[trimmed]) {
    const out = `${leading}${EXACT_VI_TO_EN[trimmed]}${trailing}`;
    CACHE.set(raw, out);
    return out;
  }

  // 2. Greedy multi-word phrase translation
  let next = trimmed;
  for (const [re, en] of SORTED_PHRASES) {
    if (!VI_DIACRITIC_RE.test(next)) break;
    next = next.replace(re, en);
  }

  // Clean up spacing artifacts
  next = next.replace(/\s{2,}/g, ' ');
  const out = `${leading}${next}${trailing}`;
  if (CACHE.size > 4000) CACHE.clear();
  CACHE.set(raw, out);
  return out;
}

const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'CODE',
  'PRE',
  'TEXTAREA',
  'INPUT',
  'OPTION',
]);

function isExcludedNode(node: Node | null): boolean {
  let cur: Node | null = node;
  while (cur && cur !== document.body) {
    if (cur.nodeType === Node.ELEMENT_NODE) {
      const el = cur as HTMLElement;
      if (
        el.hasAttribute('data-no-autotranslate') ||
        el.isContentEditable ||
        el.getAttribute('contenteditable') === 'true' ||
        el.classList.contains('vinadoc-editor-content') ||
        el.classList.contains('ProseMirror')
      ) {
        return true;
      }
      if (
        el.tagName === 'SCRIPT' ||
        el.tagName === 'STYLE' ||
        el.tagName === 'CODE' ||
        el.tagName === 'PRE'
      ) {
        return true;
      }
    }
    cur = cur.parentNode;
  }
  return false;
}

interface TextRecord {
  orig: string;
  translated: string;
}

const textOriginals = new WeakMap<Text, TextRecord>();
const attrOriginals = new WeakMap<Element, Record<string, TextRecord>>();
const trackedTextNodes = new Set<Text>();
const trackedElements = new Set<Element>();

const TRANSLATABLE_ATTRS = ['title', 'placeholder', 'aria-label'] as const;

function processTextNode(node: Text) {
  const parent = node.parentElement;
  if (!parent || SKIP_TAGS.has(parent.tagName)) {
    // Allow <option> text to be translated unless excluded
    if (!parent || parent.tagName !== 'OPTION') return;
  }
  if (isExcludedNode(parent)) return;

  const current = node.nodeValue || '';
  if (!current.trim()) return;

  const existing = textOriginals.get(node);
  if (existing && existing.translated === current) {
    return;
  }
  if (!VI_DIACRITIC_RE.test(current)) return;

  const translated = translateViUiToEn(current);
  if (translated !== current) {
    textOriginals.set(node, { orig: current, translated });
    trackedTextNodes.add(node);
    node.nodeValue = translated;
  }
}

function processElementAttrs(el: Element) {
  if (isExcludedNode(el)) return;
  let rec = attrOriginals.get(el);
  for (const attr of TRANSLATABLE_ATTRS) {
    const val = el.getAttribute(attr);
    if (!val || !VI_DIACRITIC_RE.test(val)) continue;
    if (rec && rec[attr]?.translated === val) continue;
    const translated = translateViUiToEn(val);
    if (translated !== val) {
      if (!rec) {
        rec = {};
        attrOriginals.set(el, rec);
      }
      rec[attr] = { orig: val, translated };
      trackedElements.add(el);
      el.setAttribute(attr, translated);
    }
  }
}

function translateSubtree(root: Node) {
  if (!root || isExcludedNode(root)) return;
  if (root.nodeType === Node.TEXT_NODE) {
    processTextNode(root as Text);
    return;
  }
  if (root.nodeType === Node.ELEMENT_NODE) {
    processElementAttrs(root as Element);
  }
  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT
  );
  let cur: Node | null = walker.nextNode();
  while (cur) {
    if (cur.nodeType === Node.TEXT_NODE) {
      processTextNode(cur as Text);
    } else if (cur.nodeType === Node.ELEMENT_NODE) {
      processElementAttrs(cur as Element);
    }
    cur = walker.nextNode();
  }
}

function restoreAllVietnamese() {
  for (const node of trackedTextNodes) {
    const rec = textOriginals.get(node);
    if (rec && node.nodeValue === rec.translated) {
      node.nodeValue = rec.orig;
    }
    textOriginals.delete(node);
  }
  trackedTextNodes.clear();

  for (const el of trackedElements) {
    const rec = attrOriginals.get(el);
    if (rec) {
      for (const [attr, pair] of Object.entries(rec)) {
        if (el.getAttribute(attr) === pair.translated) {
          el.setAttribute(attr, pair.orig);
        }
      }
    }
    attrOriginals.delete(el);
  }
  trackedElements.clear();
}

/**
 * Starts live Vietnamese -> English DOM UI translation when enabled.
 * Returns a cleanup function that disconnects the observer and restores
 * original Vietnamese strings when switching back to `lang === 'vi'`.
 */
export function startAutoEnUiTranslator(): () => void {
  if (typeof document === 'undefined' || !document.body) {
    return () => {};
  }

  let rafId = 0;
  const pendingRoots = new Set<Node>();
  let observer: MutationObserver | null = null;

  const flush = () => {
    rafId = 0;
    if (!observer) return;
    observer.disconnect();
    try {
      for (const root of pendingRoots) {
        if (document.body.contains(root)) {
          translateSubtree(root);
        }
      }
      pendingRoots.clear();
    } finally {
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['title', 'placeholder', 'aria-label'],
      });
    }
  };

  const schedule = (node: Node) => {
    pendingRoots.add(node);
    if (!rafId) {
      rafId = window.requestAnimationFrame(flush);
    }
  };

  observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === 'childList') {
        m.addedNodes.forEach((n) => schedule(n));
      } else if (m.type === 'characterData') {
        schedule(m.target);
      } else if (m.type === 'attributes') {
        schedule(m.target);
      }
    }
  });

  // Initial pass
  translateSubtree(document.body);
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['title', 'placeholder', 'aria-label'],
  });

  return () => {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    pendingRoots.clear();
    restoreAllVietnamese();
  };
}
