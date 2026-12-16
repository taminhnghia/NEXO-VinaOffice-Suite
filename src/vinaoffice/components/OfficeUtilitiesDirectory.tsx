import React, { useMemo, useState } from 'react';
import {
  AlarmClock,
  AlertTriangle,
  Banknote,
  BookMarked,
  BookOpenCheck,
  Building2,
  Calculator,
  CalendarRange,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  ClipboardList,
  Command,
  Database,
  Eraser,
  FileDiff,
  FilePenLine,
  FileStack,
  Filter,
  FolderArchive,
  GraduationCap,
  IdCard,
  Landmark,
  Languages,
  Layers,
  LayoutDashboard,
  Mail,
  MessageSquareText,
  Mic,
  Network,
  PenTool,
  Plane,
  Presentation,
  QrCode,
  Receipt,
  ReceiptText,
  Scale,
  Scissors,
  Search,
  Shield,
  ShieldCheck,
  Stamp,
  Star,
  Tag,
  X,
  Globe,
  Link2,
} from 'lucide-react';
import type { AppLanguage } from '../types';

export type UnifiedOfficeToolId =
  | 'command_palette'
  | 'auto_meeting'
  | 'auto_invoices'
  | 'auto_profile'
  | 'mail_merge'
  | 'approval'
  | 'diff'
  | 'id_ocr'
  | 'email'
  | 'command_hub'
  | 'vat_ledger'
  | 'legal_audit'
  | 'doc_to_slide'
  | 'industry_bundles'
  | 'approval_share'
  | 'student_study'
  | 'voice_form'
  | 'bilingual_contract'
  | 'pdf_binder'
  | 'vn_calculators'
  | 'dispatch_ledger'
  | 'text_cleaner'
  | 'vendor_quote'
  | 'pdf_toolkit'
  | 'payment_voucher'
  | 'office_labels'
  | 'mini_form'
  | 'chat_to_action'
  | 'sales_quote'
  | 'business_trip'
  | 'handover_protocol'
  | 'org_raci'
  | 'data_cleaner'
  | 'fct_calc'
  | 'weekly_report'
  | 'vn_encoding'
  | 'clause_library'
  | 'gantt_pro'
  | 'debt_reminder'
  | 'money_loan_pro'
  | 'reminder_notes'
  | 'wps_pdf_studio'
  | 'backup_vault'
  | 'fillable_form'
  | 'master_doc'
  | 'live_vars_ssot'
  | 'vina_invoice'
  | 'batch_stamp_seal'
  | 'client_esign_portal'
  | 'contract_crosscheck'
  | 'batch_file_lab'
  | 'mini_wiki_publish';

export type UtilityCategoryKey =
  | 'featured'
  | 'drafting'
  | 'finance'
  | 'legal'
  | 'pdf_data'
  | 'team'
  | 'all';

interface UtilityCardDef {
  id: UnifiedOfficeToolId;
  category: Exclude<UtilityCategoryKey, 'featured' | 'all'>;
  featured?: boolean;
  pricing: '0đ' | '0đ+AI' | 'AI';
  icon: React.ComponentType<{ className?: string }>;
  iconStyle: string;
  titleVi: string;
  titleEn: string;
  descVi: string;
  descEn: string;
  keywords: string;
}

export const ALL_UTILITIES: UtilityCardDef[] = [
  {
    id: 'vina_invoice',
    category: 'finance',
    featured: true,
    pricing: '0đ',
    icon: QrCode,
    iconStyle: 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400',
    titleVi: 'VinaInvoice Studio · Hóa đơn & Báo giá VietQR',
    titleEn: 'VinaInvoice Studio · VietQR Quotes & Invoices',
    descVi: 'Lập hóa đơn & báo giá 1-chạm có VAT 0/8/10%, tự đọc tiền chữ và gắn mã VietQR tự điền số tiền, xuất ra VinaDoc/VinaSheet.',
    descEn: '1-click invoices & quotes with VAT 0/8/10%, amount-in-words & pre-filled VietQR payment code.',
    keywords: 'hoa don bao gia vietqr qr thanh toan vat 8 10 doc tien bang chu invoice',
  },
  {
    id: 'batch_stamp_seal',
    category: 'legal',
    featured: true,
    pricing: '0đ',
    icon: Stamp,
    iconStyle: 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400',
    titleVi: 'Đóng dấu Mộc đỏ & Giáp lai PDF Hàng loạt',
    titleEn: 'Batch Red Stamp & Cross-Page PDF Seal',
    descVi: 'Tải PDF nhiều trang, khắc mộc tròn chuẩn 3.6cm, ký tay trực tiếp và tự động cắt lát đóng dấu giáp lai dọc mép phải xuyên mọi trang.',
    descEn: 'Load multi-page PDFs, engrave a 3.6cm circular seal, sign & auto-slice cross-page seals along every page.',
    keywords: 'dong dau moc do giap lai pdf hang loat ky tay dau tron 3.6cm',
  },
  {
    id: 'client_esign_portal',
    category: 'legal',
    featured: true,
    pricing: '0đ',
    icon: PenTool,
    iconStyle: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400',
    titleVi: 'Cổng Ký Hợp đồng Bảo mật Mã PIN (eSign)',
    titleEn: 'PIN-Protected Client eSign Portal',
    descVi: 'Tạo phiên ký hợp đồng có mã PIN cho đối tác rà soát, ký tay trực tiếp và gắn chứng thư mã băm SHA-256 kèm dấu thời gian.',
    descEn: 'PIN-gated client review & handwritten signing portal with immutable SHA-256 timestamp certificate.',
    keywords: 'cong ky hop dong esign ma pin chu ky tay sha256 chung thu xac thuc',
  },
  {
    id: 'contract_crosscheck',
    category: 'legal',
    featured: true,
    pricing: '0đ',
    icon: Scale,
    iconStyle: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400',
    titleVi: 'Kiểm tra Chéo Hợp đồng & Pháp lý Việt Nam',
    titleEn: 'Vietnamese Contract Cross-Check Audit',
    descVi: 'Tự động đối chiếu tiền số với tiền bằng chữ, kiểm tra trình tự ngày hiệu lực, độ dài MST/CCCD, đủ điều khoản pháp lý & xuất biên bản.',
    descEn: 'Auto-verify numeric vs written amounts, date chronology, Tax ID/Citizen ID lengths & mandatory clauses.',
    keywords: 'kiem tra cheo hop dong phap ly tien so tien chu mst cccd rui ro bien ban',
  },
  {
    id: 'batch_file_lab',
    category: 'pdf_data',
    featured: true,
    pricing: '0đ',
    icon: FileStack,
    iconStyle: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400',
    titleVi: 'Xử lý Tệp Hàng loạt 0đ (Ghép · Tách · Watermark)',
    titleEn: 'Local Batch File Lab (Merge · Split · Watermark)',
    descVi: 'Ghép nhiều tệp PDF & ảnh PNG/JPG thành 1 hồ sơ, tách trang theo phạm vi và đóng Watermark bảo mật hoàn toàn tại trình duyệt.',
    descEn: 'Merge multiple PDFs & PNG/JPG images, extract page ranges & apply security watermarks locally.',
    keywords: 'ghep pdf tach trang pdf dong watermark anh sang pdf xu ly tep hang loat 0d',
  },
  {
    id: 'mini_wiki_publish',
    category: 'drafting',
    featured: true,
    pricing: '0đ',
    icon: Globe,
    iconStyle: 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-400',
    titleVi: 'Xuất bản Tài liệu thành Trang Web & Mini Wiki',
    titleEn: 'Publish Document to Standalone Mini Wiki',
    descVi: 'Biến tài liệu VinaDoc nhiều Sub-Tab thành tệp trang Web .HTML độc lập có mục lục bên trái, ô tìm kiếm nhanh & tùy chọn khóa mật khẩu.',
    descEn: 'Turn multi-tab VinaDoc files into searchable standalone .HTML mini-wiki sites with optional password lock.',
    keywords: 'xuat ban trang web mini wiki html sop so tay chia se mat khau muc luc',
  },
  {
    id: 'reminder_notes',
    category: 'team',
    featured: true,
    pricing: '0đ',
    icon: AlarmClock,
    iconStyle: 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400',
    titleVi: 'Nhắc lịch & Ghi chú thông minh',
    titleEn: 'Schedule Reminders & Quick Notes',
    descVi: 'Hẹn giờ báo chuông, lặp lịch ngày/tuần, ghim ghi chú màu & xuất nhanh ra VinaDoc.',
    descEn: 'Timed chime reminders, recurring schedules, pinned sticky notes & VinaDoc export.',
    keywords: 'nhac lich hen gio bao thuc ghi chu note keep lich hop deadline thong bao',
  },
  {
    id: 'wps_pdf_studio',
    category: 'pdf_data',
    featured: true,
    pricing: '0đ',
    icon: FilePenLine,
    iconStyle: 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400',
    titleVi: 'VinaPDF Studio Pro · Ký số · Nén · Chuyển đổi',
    titleEn: 'VinaPDF Studio Pro · Annotate · Sign · Compress',
    descVi: 'Tô sáng highlight, ghi chú, ký tay, đóng mộc đỏ trực tiếp trên PDF, nén nhẹ & chuyển sang Doc/Sheet.',
    descEn: 'Highlight, add notes, sign & stamp PDFs directly, compress size & convert to VinaDoc/VinaSheet.',
    keywords: 'pdf studio sua pdf ky so dong dau nen pdf chuyen doi pdf sang word excel highlight',
  },
  {
    id: 'backup_vault',
    category: 'pdf_data',
    featured: true,
    pricing: '0đ',
    icon: ShieldCheck,
    iconStyle: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400',
    titleVi: 'Két Sao lưu Tự động & Khôi phục (Backup Vault)',
    titleEn: 'Auto-Backup & Recovery Vault',
    descVi: 'Tự chụp bản nháp khôi phục cục bộ mỗi 90 giây chống mất bài khi cúp điện, tải .JSON khôi phục.',
    descEn: 'Automatic local recovery snapshots every 90s against power/network loss with 1-click restore.',
    keywords: 'sao luu tu dong khoi phuc backup vault chong mat du lieu lich su ban nhap',
  },
  {
    id: 'fillable_form',
    category: 'drafting',
    featured: true,
    pricing: '0đ',
    icon: ClipboardCheck,
    iconStyle: 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400',
    titleVi: 'Biểu Mẫu Khóa Khung Điền Liệu (.oform)',
    titleEn: 'Locked Fillable Forms Studio (.oform)',
    descVi: 'Khóa bố cục NĐ 30 chỉ cho nhập vào ô trống, tự kiểm tra MST/CCCD/SĐT, đọc tiền bằng chữ & gắn VietQR.',
    descEn: 'Strict fill mode with Tax ID/ID card validation, VND words & live VietQR generation.',
    keywords: 'bieu mau khoa khung dien lieu form oform nd30 cccd mst vietqr de nghi tam ung',
  },
  {
    id: 'master_doc',
    category: 'drafting',
    featured: true,
    pricing: '0đ',
    icon: FileStack,
    iconStyle: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400',
    titleVi: 'Master Document — Ghép Hồ Sơ Nhiều Chương',
    titleEn: 'Master Document Compiler',
    descVi: 'Gộp nhiều tài liệu VinaDoc thành 1 hồ sơ đồng bộ, tự tạo Trang bìa, Mục lục & Danh mục Bảng/Hình.',
    descEn: 'Compile multiple VinaDocs into one master dossier with Auto-TOC and Table/Figure indexes.',
    keywords: 'master document ghep chuong tong hop ho so muc luc danh muc bang hinh',
  },
  {
    id: 'live_vars_ssot',
    category: 'team',
    featured: true,
    pricing: '0đ',
    icon: Database,
    iconStyle: 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-400',
    titleVi: 'Kho Biến Dữ Liệu Sống Xuyên Ứng Dụng (SSoT)',
    titleEn: 'Live Cross-App Variables Hub (SSoT)',
    descVi: 'Định nghĩa {{TEN_KHACH_HANG}}, {{GIA_TRI_HOP_DONG}} (liên kết ô VinaSheet) → đồng bộ cả Doc/Sheet/Slide 1 chạm.',
    descEn: 'Define shared {{VARIABLES}} linked to VinaSheet cells and sync all Docs, Sheets & Slides in 1 click.',
    keywords: 'bien du lieu song single source of truth ssot dong bo xuyen ung dung variable hub',
  },
  // ---- 1. SOẠN THẢO & VĂN THƯ NĐ 30 ----
  {
    id: 'voice_form',
    category: 'drafting',
    featured: true,
    pricing: '0đ+AI',
    icon: Mic,
    iconStyle: 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400',
    titleVi: 'Điền Biểu mẫu bằng Giọng nói (NĐ 30)',
    titleEn: 'Voice-to-Form Instant Drafter',
    descVi: 'Nói 1 câu → tự tách số tiền, lý do, phòng ban ra giấy tạm ứng, nghỉ phép, đề nghị.',
    descEn: 'Speak 1 sentence → extract fields into formal Vietnam Decree 30 forms.',
    keywords: 'giong noi voice mic tam ung nghi phep nd30 soan nhanh',
  },
  {
    id: 'dispatch_ledger',
    category: 'drafting',
    featured: true,
    pricing: '0đ',
    icon: BookOpenCheck,
    iconStyle: 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400',
    titleVi: 'Sổ Công văn & Cấp số Hiệu NĐ 30',
    titleEn: 'Dispatch Ledger & Auto Codes',
    descVi: 'Tự tăng số hiệu CV/QĐ/TB/TTr, chèn quốc hiệu đầu trang & xuất sổ ra VinaSheet.',
    descEn: 'Auto-increment official codes, insert Decree 30 headers & export VinaSheet.',
    keywords: 'so cong van di den cap so ky hieu van thu nd30',
  },
  {
    id: 'text_cleaner',
    category: 'drafting',
    featured: true,
    pricing: '0đ',
    icon: Eraser,
    iconStyle: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400',
    titleVi: 'Làm sạch Văn bản Dán PDF / Zalo',
    titleEn: 'Smart Paste Text Cleaner',
    descVi: 'Nối dòng gãy, xóa khoảng trắng thừa, sửa dấu câu tiếng Việt chỉ với 1 bấm.',
    descEn: 'Fix broken PDF/Zalo line breaks, double spaces & Vietnamese punctuation.',
    keywords: 'lam sach dan paste pdf zalo gay dong dau cau',
  },
  {
    id: 'business_trip',
    category: 'drafting',
    pricing: '0đ',
    icon: Plane,
    iconStyle: 'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400',
    titleVi: 'Dự toán & Quyết định Cử đi Công tác',
    titleEn: 'Business Trip Order & Budget',
    descVi: 'Tính vé, khách sạn, per-diem & sinh trọn bộ Quyết định NĐ 30 + bảng dự toán.',
    descEn: 'Calculate travel, hotel & per-diem into formal travel order & sheet.',
    keywords: 'cong tac quyet dinh cu di du toan per diem khach san ve may bay',
  },
  {
    id: 'handover_protocol',
    category: 'drafting',
    pricing: '0đ',
    icon: ClipboardCheck,
    iconStyle: 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400',
    titleVi: 'Biên bản Bàn giao Công việc & Tài sản',
    titleEn: '3-Party Handover Protocol',
    descVi: 'Đủ 3 bảng Công việc · Tài khoản · Thiết bị kèm chữ ký 3 bên khi nghỉ việc/chuyển vị trí.',
    descEn: 'Structured handover covering tasks, digital accounts & company assets.',
    keywords: 'ban giao cong viec tai san nghi viec chuyen vi tri hcns 3 ben',
  },
  {
    id: 'industry_bundles',
    category: 'drafting',
    pricing: '0đ',
    icon: FileStack,
    iconStyle: 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400',
    titleVi: 'Kho Mẫu Ngành nghề & NĐ 30 Liên kết',
    titleEn: 'Smart Industry Bundles (Decree 30)',
    descVi: 'Điền 1 form sinh trọn bộ Tờ trình + Quyết định + Hợp đồng + Nghiệm thu cho 6 ngành.',
    descEn: 'Fill 1 form to generate 3–4 cross-referenced official docs across 6 industries.',
    keywords: 'mau nganh nghe nd30 to trinh quyet dinh nghiem thu bo ho so',
  },
  {
    id: 'mail_merge',
    category: 'drafting',
    pricing: '0đ',
    icon: Layers,
    iconStyle: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400',
    titleVi: 'Trộn thư & Hợp đồng Hàng loạt',
    titleEn: 'Smart Mail Merge',
    descVi: 'Trộn bảng VinaSheet vào mẫu Hợp đồng, Phiếu lương & xuất PDF tách trang A4.',
    descEn: 'Merge VinaSheet rows into contracts & payslips with clean A4 pagination.',
    keywords: 'tron thu mail merge hang loat hop dong phieu luong',
  },
  {
    id: 'auto_profile',
    category: 'drafting',
    pricing: '0đ',
    icon: Building2,
    iconStyle: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300',
    titleVi: 'Hồ sơ Công ty Tự điền',
    titleEn: 'Company Auto-Fill Profile',
    descVi: 'Lưu MST, Địa chỉ, Người đại diện 1 lần → Tự điền vào mọi hợp đồng, báo cáo mới.',
    descEn: 'Save Tax ID, address & signer once to auto-fill all new documents.',
    keywords: 'ho so cong ty tu dien mst dia chi nguoi ky',
  },

  // ---- 2. BÁO GIÁ, KẾ TOÁN & TÍNH TOÁN ----
  {
    id: 'sales_quote',
    category: 'finance',
    featured: true,
    pricing: '0đ',
    icon: ReceiptText,
    iconStyle: 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400',
    titleVi: 'Tạo Báo giá Bán hàng & VietQR',
    titleEn: 'Sales Quotation & Deposit VietQR',
    descVi: 'Chiết khấu dòng/đơn, VAT 8%/10%, đọc tiền bằng chữ, gắn VietQR đặt cọc & in PDF.',
    descEn: 'Line/order discounts, VAT, amount-to-words & live deposit VietQR.',
    keywords: 'bao gia ban hang chiet khau vat vietqr in pdf don hang',
  },
  {
    id: 'payment_voucher',
    category: 'finance',
    featured: true,
    pricing: '0đ',
    icon: Banknote,
    iconStyle: 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400',
    titleVi: 'Phiếu Thu/Chi TT200 & VietQR',
    titleEn: 'TT200 Payment Voucher & VietQR',
    descVi: 'Tự đọc số tiền Việt–Anh chính xác, gắn VietQR chuyển khoản & xuất VinaDoc A4.',
    descEn: 'Auto VI/EN amount-to-words, live VietQR & ready-to-print vouchers.',
    keywords: 'phieu thu phieu chi de nghi thanh toan vietqr tt200 doc so',
  },
  {
    id: 'vendor_quote',
    category: 'finance',
    pricing: '0đ',
    icon: Scale,
    iconStyle: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400',
    titleVi: 'So sánh Báo giá 3 NCC & Chọn thầu',
    titleEn: '3-Vendor Quote Matrix & Proposal',
    descVi: 'Chấm điểm trọng số giá–tiến độ–bảo hành, xuất Tờ trình chọn thầu VinaDoc & VinaSheet.',
    descEn: 'Weighted vendor scoring exported directly to VinaDoc & VinaSheet.',
    keywords: 'so sanh bao gia 3 nha cung cap chon thau mua sam to trinh',
  },
  {
    id: 'vn_calculators',
    category: 'finance',
    featured: true,
    pricing: '0đ',
    icon: Calculator,
    iconStyle: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400',
    titleVi: 'Tính Lương Gross/Net, OT & Ngày công',
    titleEn: 'VN Salary Gross/Net, OT & Workdays',
    descVi: 'Tính BHXH, thuế TNCN, tăng ca BLLĐ 2019, lãi chậm trả & xuất VinaDoc/VinaSheet.',
    descEn: 'Vietnam payroll, overtime, late interest & holiday workdays.',
    keywords: 'luong gross net bhxh tncn ot tang ca ngay cong lai cham tra',
  },
  {
    id: 'fct_calc',
    category: 'finance',
    pricing: '0đ',
    icon: Calculator,
    iconStyle: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400',
    titleVi: 'Thuế Nhà thầu (FCT), Chiết khấu & Quy đổi',
    titleEn: 'FCT Tax, Stacked Discounts & FX/Units',
    descVi: 'Tính thuế FCT Gross/Net (TT 103), chiết khấu kép & quy đổi tỷ giá/đơn vị tức thì.',
    descEn: 'Vietnam FCT tax calculator, double discounts & quick FX/unit reference.',
    keywords: 'thue nha thau fct tt103 chiet khau kep ty gia quy doi don vi',
  },
  {
    id: 'vat_ledger',
    category: 'finance',
    pricing: '0đ+AI',
    icon: Receipt,
    iconStyle: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400',
    titleVi: 'Quét Hóa đơn VAT XML/PDF → VinaSheet',
    titleEn: 'Batch VAT XML/PDF → VinaSheet',
    descVi: 'Bóc tách MST, thuế GTGT, cảnh báo lệch/trùng số hóa đơn & xuất bảng kê VinaSheet.',
    descEn: 'Parse XML/PDF VAT invoices, flag discrepancies & export VinaSheet.',
    keywords: 'hoa don vat xml pdf ke toan bang ke mst',
  },
  {
    id: 'auto_invoices',
    category: 'finance',
    pricing: 'AI',
    icon: Receipt,
    iconStyle: 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-400',
    titleVi: 'Quét Ảnh Hóa đơn Hàng loạt (OCR)',
    titleEn: 'Batch Receipt Photo OCR',
    descVi: 'Chọn 1–12 ảnh chứng từ giấy → tự lập Bảng kê Kế toán VinaSheet kèm =SUM().',
    descEn: 'Upload 1–12 receipt photos into a structured VinaSheet expense ledger.',
    keywords: 'quet anh hoa don ocr chung tu bang ke vinasheet',
  },

  // ---- 3. HỢP ĐỒNG, PHÁP LÝ & DUYỆT KÝ ----
  {
    id: 'legal_audit',
    category: 'legal',
    pricing: 'AI',
    icon: Scale,
    iconStyle: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400',
    titleVi: 'Trợ lý Pháp lý & Soát Hợp đồng VN',
    titleEn: 'Vietnam Legal Contract Auditor',
    descVi: 'Rà soát rủi ro phạt vi phạm, thanh toán, bất khả kháng theo Luật VN & gợi ý sửa.',
    descEn: 'Audit clauses against Vietnam Commercial/Civil Law & suggest rewrites.',
    keywords: 'phap ly hop dong rui ro luat vn kiem tra',
  },
  {
    id: 'bilingual_contract',
    category: 'legal',
    pricing: '0đ+AI',
    icon: Languages,
    iconStyle: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400',
    titleVi: 'Dịch & Dàn Hợp đồng Song ngữ 2 cột',
    titleEn: 'Bilingual 2-Column Contract Studio',
    descVi: 'Đối chiếu từng điều khoản Việt ⇄ Anh/Nhật/Hàn/Trung & xuất bảng 2 cột A4 chuẩn in.',
    descEn: 'Clause-by-clause VI ⇄ EN/JA/KO/ZH legal translation in 2-column A4.',
    keywords: 'song ngu 2 cot hop dong dich bilingual anh nhat han trung',
  },
  {
    id: 'diff',
    category: 'legal',
    pricing: '0đ',
    icon: FileDiff,
    iconStyle: 'bg-orange-50 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400',
    titleVi: 'So sánh 2 bản Hợp đồng (Redline)',
    titleEn: 'Contract Redline Diff',
    descVi: 'Tô đỏ điều khoản bị xóa, tô xanh nội dung thêm & xuất báo cáo đối chiếu chi tiết.',
    descEn: 'Highlight every clause insertion/deletion and export a redline report.',
    keywords: 'so sanh hop dong redline diff doi chieu',
  },
  {
    id: 'approval',
    category: 'legal',
    pricing: '0đ',
    icon: Stamp,
    iconStyle: 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400',
    titleVi: 'Ký duyệt Nội bộ & Đóng dấu QR',
    titleEn: 'Digital Approval & QR Seal',
    descVi: 'Ký tay, tạo con dấu tròn đỏ công ty, bảng duyệt 3 cấp & mã QR xác thực văn bản.',
    descEn: 'Hand signature, red company seal, 3-level approvals & QR verification.',
    keywords: 'ky duyet con dau do qr xac thuc chu ky',
  },
  {
    id: 'approval_share',
    category: 'legal',
    pricing: '0đ',
    icon: Shield,
    iconStyle: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400',
    titleVi: 'Duyệt Nhiều cấp & Link Mật Watermark',
    titleEn: 'Multi-Level Approval & Protected Links',
    descVi: 'Luồng duyệt tuần tự, chia sẻ đối tác có mật khẩu/hết hạn, watermark & nhật ký xem.',
    descEn: 'Sequential approvals + password/expiry share links with watermark.',
    keywords: 'duyet nhieu cap link mat khau watermark bao mat',
  },

  // ---- 4. PDF, IN ẤN & DỮ LIỆU VINASHEET ----
  {
    id: 'pdf_binder',
    category: 'pdf_data',
    featured: true,
    pricing: '0đ',
    icon: FolderArchive,
    iconStyle: 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400',
    titleVi: 'Đóng gói Hồ sơ PDF (PDF Binder)',
    titleEn: 'PDF Dossier Binder',
    descVi: 'Gộp nhiều PDF + ảnh hóa đơn + VinaDoc thành 1 tập, tự tạo bìa mục lục & đánh số trang.',
    descEn: 'Merge PDFs, receipt photos & VinaDocs with auto cover TOC & page numbers.',
    keywords: 'ghep pdf binder dong goi ho so thanh toan muc luc danh so trang',
  },
  {
    id: 'pdf_toolkit',
    category: 'pdf_data',
    pricing: '0đ',
    icon: Scissors,
    iconStyle: 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400',
    titleVi: 'Xử lý PDF Nhanh: Tách · Xoay · Đóng dấu',
    titleEn: 'Quick PDF Toolkit: Split · Rotate · Mark',
    descVi: 'Tách/trích trang, xoay 90°/180°, xóa trang & đóng dấu chìm ngay tại trình duyệt.',
    descEn: 'Split, extract, rotate, remove pages & batch watermark locally.',
    keywords: 'tach pdf xoay pdf xoa trang dong dau chim watermark',
  },
  {
    id: 'data_cleaner',
    category: 'pdf_data',
    featured: true,
    pricing: '0đ',
    icon: Filter,
    iconStyle: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400',
    titleVi: 'Làm sạch Dữ liệu Danh sách (Data Cleaner)',
    titleEn: 'List & Sheet Data Cleaner',
    descVi: 'Lọc trùng lặp, chuẩn hóa SĐT VN, kiểm tra Email/MST/CCCD & tách Họ đệm + Tên.',
    descEn: 'Deduplicate rows, normalize VN phones, validate IDs & split full names.',
    keywords: 'lam sach du lieu trung lap sdt email mst cccd tach ho ten data cleaner',
  },
  {
    id: 'office_labels',
    category: 'pdf_data',
    pricing: '0đ',
    icon: Tag,
    iconStyle: 'bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-400',
    titleVi: 'Thẻ tên · Nhãn Bì thư · Tem QR Tài sản A4',
    titleEn: 'A4 Event Badges, Labels & Asset QR',
    descVi: 'Kéo danh sách từ VinaSheet ra lưới A4 thẻ hội nghị, nhãn bì thư & tem QR kiểm kê.',
    descEn: 'Pull VinaSheet lists into print-ready A4 asset QR tags & badges.',
    keywords: 'the ten hoi nghi nhan bi thu tem qr tai san in a4',
  },
  {
    id: 'mini_form',
    category: 'pdf_data',
    pricing: '0đ',
    icon: ClipboardList,
    iconStyle: 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-400',
    titleVi: 'Biểu mẫu Đăng ký / Khảo sát → VinaSheet',
    titleEn: 'Internal Registration / Survey Form',
    descVi: 'Tạo phiếu đăng ký tăng ca/sự kiện, thống kê biểu đồ trực quan & xuất VinaSheet.',
    descEn: 'Build internal forms, collect responses & export to VinaSheet.',
    keywords: 'bieu mau dang ky khao sat noi bo tang ca vinasheet',
  },
  {
    id: 'id_ocr',
    category: 'pdf_data',
    pricing: '0đ',
    icon: IdCard,
    iconStyle: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400',
    titleVi: 'Quét CCCD gắn chip & GPKD (OCR)',
    titleEn: 'CCCD Chip QR & Business License OCR',
    descVi: 'Đọc mã QR CCCD gắn chip chính xác 100% & OCR tiếng Việt ngay tại máy.',
    descEn: 'Free on-device CCCD chip QR reader & local Vietnamese OCR.',
    keywords: 'quet cccd cmnd chip qr gpkd ocr',
  },

  // ---- 5. HỌP, QUẢN TRỊ & TRÌNH CHIẾU ----
  {
    id: 'chat_to_action',
    category: 'team',
    pricing: '0đ+AI',
    icon: MessageSquareText,
    iconStyle: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400',
    titleVi: 'Chuỗi Chat Zalo / Email → Chốt việc',
    titleEn: 'Zalo / Email Thread → Action Brief',
    descVi: 'Tách nhanh quyết định, người phụ trách & hạn chót ra Biên bản VinaDoc/VinaSheet.',
    descEn: 'Extract decisions, owners & deadlines from long chat threads.',
    keywords: 'chat zalo email bien ban chot viec dau viec deadline',
  },
  {
    id: 'weekly_report',
    category: 'team',
    pricing: '0đ+AI',
    icon: CalendarRange,
    iconStyle: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400',
    titleVi: 'Báo cáo Tuần & 1-1 → Tổng hợp Tháng',
    titleEn: 'Weekly & 1-1 Log → Monthly Report',
    descVi: 'Ghi nhanh 3 mục mỗi tuần & gộp 4 tuần thành Báo cáo Tổng kết Tháng chuẩn sếp duyệt.',
    descEn: 'Log weekly wins & 1-1 notes and roll up into an executive monthly report.',
    keywords: 'bao cao tuan bao cao thang 1-1 okr check in tong hop',
  },
  {
    id: 'org_raci',
    category: 'team',
    pricing: '0đ',
    icon: Network,
    iconStyle: 'bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400',
    titleVi: 'Sơ đồ Tổ chức (SVG) & Ma trận RACI',
    titleEn: 'Org Chart SVG & RACI Matrix',
    descVi: 'Dựng sơ đồ phòng ban vector sắc nét & bảng RACI phân công vai trò chèn VinaDoc/VinaSlide.',
    descEn: 'Build vector org charts & color-coded RACI responsibility matrices.',
    keywords: 'so do to chuc org chart raci phan cong vai tro svg',
  },
  {
    id: 'auto_meeting',
    category: 'team',
    pricing: 'AI',
    icon: Mic,
    iconStyle: 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400',
    titleVi: 'Trợ lý Biên bản Họp AI',
    titleEn: 'AI Meeting Minutes Assistant',
    descVi: 'Ghi âm hoặc dán ghi chú cuộc họp → Biên bản VinaDoc có sơ đồ & Bảng giao việc VinaSheet.',
    descEn: 'Record or paste meeting notes into structured VinaDoc & VinaSheet tasks.',
    keywords: 'bien ban hop ai ghi am giao viec cuoc hop',
  },
  {
    id: 'doc_to_slide',
    category: 'team',
    pricing: '0đ+AI',
    icon: Presentation,
    iconStyle: 'bg-orange-50 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400',
    titleVi: 'Biến VinaDoc / VinaSheet → VinaSlide',
    titleEn: '1-Click Doc/Sheet → VinaSlide',
    descVi: 'Chuyển báo cáo hoặc bảng số liệu thành bộ slide thuyết trình kèm KPI & ghi chú diễn giả.',
    descEn: 'Turn reports or spreadsheets into slides with KPI blocks & speaker notes.',
    keywords: 'vinaslide slide thuyet trinh pitch deck chuyen doi',
  },
  {
    id: 'email',
    category: 'team',
    pricing: '0đ+AI',
    icon: Mail,
    iconStyle: 'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400',
    titleVi: 'Trợ lý Email Công việc 1 chạm',
    titleEn: '1-Click Executive Email Composer',
    descVi: 'Chuyển báo cáo VinaDoc/VinaSheet thành email gửi sếp, đối tác hoặc song ngữ lịch sự.',
    descEn: 'Turn reports or sheets into executive, partner, or bilingual emails.',
    keywords: 'email cong viec gui sep doi tac song ngu',
  },
  {
    id: 'command_hub',
    category: 'team',
    pricing: '0đ',
    icon: LayoutDashboard,
    iconStyle: 'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400',
    titleVi: 'Trung tâm KPI & Nhắc việc Hạn chót',
    titleEn: 'KPI & Deadline Command Hub',
    descVi: 'Theo dõi KPI phòng ban, tiến độ công việc & hạn chót tự động quét từ tài liệu.',
    descEn: 'Track team KPIs, progress bars & auto-detected doc deadlines.',
    keywords: 'kpi nhac viec han chot tien do quan ly',
  },
  {
    id: 'student_study',
    category: 'team',
    pricing: '0đ',
    icon: GraduationCap,
    iconStyle: 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-400',
    titleVi: 'Học tập, Khóa luận & Flashcard',
    titleEn: 'Student Thesis & Flashcards',
    descVi: 'Căn lề khóa luận chuẩn đại học + APA/IEEE, tóm tắt bài giảng & thẻ ôn thi Flashcard.',
    descEn: 'University thesis formatter, APA/IEEE bibliography & study flashcards.',
    keywords: 'sinh vien hoc tap khoa luan luan van apa ieee flashcard',
  },
  {
    id: 'vn_encoding',
    category: 'drafting',
    featured: true,
    pricing: '0đ',
    icon: Languages,
    iconStyle: 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400',
    titleVi: 'Chuyển Bảng mã & Cứu lỗi Font VN (TCVN3/VNI)',
    titleEn: 'VN Font Encoding Converter (TCVN3/VNI)',
    descVi: 'Cứu 100% văn bản cũ lỗi phông .VnTime / VNI-Times sang Unicode chuẩn tức thì.',
    descEn: 'Fix broken legacy .VnTime / VNI-Times Vietnamese text to Unicode instantly.',
    keywords: 'chuyen ma tcvn3 vni vntime unicode sua loi font chu viet',
  },
  {
    id: 'clause_library',
    category: 'drafting',
    featured: true,
    pricing: '0đ',
    icon: BookMarked,
    iconStyle: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400',
    titleVi: 'Kho Điều khoản Mẫu & Khối Chữ nhanh (Snippet)',
    titleEn: 'Contract Clause & Quick Snippet Library',
    descVi: 'Lưu sẵn điều khoản Bất khả kháng, Phạt 8%, NDA, Thông tin TK & Chữ ký — chèn 1 chạm.',
    descEn: 'Save reusable legal clauses, bank details & signatures for 1-click insertion.',
    keywords: 'dieu khoan mau hop dong snippet bat kha khang phat 8% nda chu ky',
  },
  {
    id: 'debt_reminder',
    category: 'finance',
    featured: true,
    pricing: '0đ',
    icon: AlertTriangle,
    iconStyle: 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400',
    titleVi: 'Công nợ Quá hạn, Lãi phạt & Nhắc nợ VietQR',
    titleEn: 'Overdue Debt, Late Penalty & VietQR Notice',
    descVi: 'Tính ngày quá hạn, lãi chậm trả & xuất Thư/Công văn nhắc nợ 3 cấp độ kèm mã VietQR.',
    descEn: 'Calculate late payment penalties & generate 3-tier reminder notices with VietQR.',
    keywords: 'cong no qua han lai phat cham tra thu nhac no vietqr',
  },
  {
    id: 'money_loan_pro',
    category: 'finance',
    pricing: '0đ',
    icon: Landmark,
    iconStyle: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400',
    titleVi: 'Đọc số Tiền Việt–Anh & Tính Lãi vay Trả góp',
    titleEn: 'Bilingual Money-to-Words & Loan Schedule',
    descVi: 'Đọc số tiền ra chữ Việt/Anh chuẩn chứng từ & lập lịch trả góp dư nợ giảm dần ra VinaSheet.',
    descEn: 'Exact VI/EN currency wording & full loan amortization schedules to VinaSheet.',
    keywords: 'doc so tien bang chu viet anh tinh lai vay tra gop du no giam dan',
  },
  {
    id: 'gantt_pro',
    category: 'team',
    featured: true,
    pricing: '0đ',
    icon: CalendarRange,
    iconStyle: 'bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400',
    titleVi: 'Biểu đồ Gantt & Tiến độ Dự án (Trừ T7/CN)',
    titleEn: 'Gantt Chart & Project Timeline Pro',
    descVi: 'Tự tính ngày làm việc trừ cuối tuần, vẽ biểu đồ Gantt SVG sắc nét & xuất VinaDoc/VinaSheet.',
    descEn: 'Auto-calculates working days, draws crisp SVG Gantt charts & exports to Doc/Sheet.',
    keywords: 'bieu do gantt tien do du an timeline ke hoach svg',
  },
];

const CATEGORIES: { key: UtilityCategoryKey; labelVi: string; labelEn: string }[] = [
  { key: 'featured', labelVi: 'Phổ biến', labelEn: 'Popular' },
  { key: 'drafting', labelVi: 'Soạn thảo & NĐ 30', labelEn: 'Drafting & NĐ30' },
  { key: 'finance', labelVi: 'Báo giá & Tài chính', labelEn: 'Quotes & Finance' },
  { key: 'legal', labelVi: 'Hợp đồng & Duyệt ký', labelEn: 'Contracts & Sign' },
  { key: 'pdf_data', labelVi: 'PDF, In & Dữ liệu', labelEn: 'PDF, Print & Data' },
  { key: 'team', labelVi: 'Họp, Sơ đồ & Báo cáo', labelEn: 'Team & Reports' },
  { key: 'all', labelVi: 'Tất cả', labelEn: 'All Tools' },
];

export const OfficeUtilitiesDirectory: React.FC<{
  lang: AppLanguage;
  disabledToolIds?: string[];
  pinnedToolIds?: string[];
  onTogglePinTool?: (toolId: UnifiedOfficeToolId) => void;
  onShareTool?: (toolId: UnifiedOfficeToolId, title: string) => void;
  onLaunchTool: (toolId: UnifiedOfficeToolId) => void;
}> = ({
  lang,
  disabledToolIds = [],
  pinnedToolIds = [],
  onTogglePinTool,
  onShareTool,
  onLaunchTool,
}) => {
  const isVi = lang === 'vi';
  const [activeCat, setActiveCat] = useState<UtilityCategoryKey>('featured');
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(false);

  const availableUtilities = useMemo(() => {
    if (!disabledToolIds || disabledToolIds.length === 0) return ALL_UTILITIES;
    const blocked = new Set(disabledToolIds);
    return ALL_UTILITIES.filter((u) => !blocked.has(u.id));
  }, [disabledToolIds]);

  const counts = useMemo(() => {
    const map: Record<UtilityCategoryKey, number> = {
      featured: availableUtilities.filter((u) => u.featured).length,
      drafting: availableUtilities.filter((u) => u.category === 'drafting').length,
      finance: availableUtilities.filter((u) => u.category === 'finance').length,
      legal: availableUtilities.filter((u) => u.category === 'legal').length,
      pdf_data: availableUtilities.filter((u) => u.category === 'pdf_data').length,
      team: availableUtilities.filter((u) => u.category === 'team').length,
      all: availableUtilities.length,
    };
    return map;
  }, [availableUtilities]);

  const filteredTools = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q) {
      return availableUtilities.filter(
        (u) =>
          u.titleVi.toLowerCase().includes(q) ||
          u.titleEn.toLowerCase().includes(q) ||
          u.descVi.toLowerCase().includes(q) ||
          u.keywords.toLowerCase().includes(q)
      );
    }
    if (activeCat === 'featured') return availableUtilities.filter((u) => u.featured);
    if (activeCat === 'all') return availableUtilities;
    return availableUtilities.filter((u) => u.category === activeCat);
  }, [activeCat, query, availableUtilities]);

  const hasSearch = query.trim().length > 0;
  const shouldClamp = !hasSearch && !expanded && filteredTools.length > 9;
  const visibleTools = shouldClamp ? filteredTools.slice(0, 9) : filteredTools;
  const hiddenCount = filteredTools.length - visibleTools.length;

  return (
    <section className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-4 space-y-3 shadow-2xs">
      {/* Header + Search + Ctrl+K */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            {isVi
              ? `Trung tâm Tiện ích Văn phòng (${availableUtilities.length})`
              : `Office Utilities Hub (${availableUtilities.length})`}
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {isVi ? 'Chú thích đầy đủ · Đa số chạy 0đ trực tiếp tại máy' : 'Full descriptions · Mostly 0đ on-device'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isVi ? 'Tìm: VietQR, giáp lai, ký số, wiki...' : 'Search: VietQR, seal, eSign, wiki...'}
              className="w-full pl-8 pr-6 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => onLaunchTool('command_palette')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-blue-500 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0"
            title={isVi ? 'Mở Thanh lệnh nhanh toàn cục (Ctrl + K)' : 'Open Global Command Palette (Ctrl + K)'}
          >
            <Command className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span className="hidden md:inline">Ctrl+K</span>
          </button>
        </div>
      </div>

      {/* Category Filter Tabs + Expand Toggle */}
      {!hasSearch && (
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 -mx-0.5 px-0.5">
            {CATEGORIES.map((cat) => {
              const active = activeCat === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => {
                    setActiveCat(cat.key);
                    setExpanded(false);
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                  }`}
                >
                  <span>{isVi ? cat.labelVi : cat.labelEn}</span>
                  <span
                    className={`text-[10.5px] font-mono tabular-nums ${
                      active ? 'text-blue-100' : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {counts[cat.key]}
                  </span>
                </button>
              );
            })}
          </div>

          {filteredTools.length > 9 && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              {expanded ? (
                <>
                  <span>{isVi ? 'Thu gọn' : 'Show less'}</span>
                  <ChevronUp className="w-3.5 h-3.5" />
                </>
              ) : (
                <>
                  <span>{isVi ? `Xem tất cả (+${hiddenCount})` : `View all (+${hiddenCount})`}</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          )}
        </div>
      )}

      {/* Clear, Readable 3-Column Tool Grid — Zero Ellipsis Truncation */}
      {filteredTools.length === 0 ? (
        <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
          {isVi
            ? `Không tìm thấy tiện ích phù hợp với "${query}". Thử từ khóa khác hoặc bấm Ctrl+K.`
            : `No tools matched "${query}". Try another keyword or press Ctrl+K.`}
        </div>
      ) : (
        <>
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 ${
              expanded || hasSearch ? 'max-h-[560px] overflow-y-auto pr-1' : ''
            }`}
          >
            {visibleTools.map((tool) => {
              const IconComp = tool.icon;
              const isPinned = pinnedToolIds.includes(tool.id);
              return (
                <div
                  key={tool.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onLaunchTool(tool.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onLaunchTool(tool.id);
                    }
                  }}
                  className="group text-left p-3 rounded-xl bg-slate-50/70 dark:bg-slate-950/60 border border-slate-200/90 dark:border-slate-800 hover:border-blue-500 hover:bg-white dark:hover:bg-slate-900 transition-colors flex items-start gap-2.5 min-w-0 cursor-pointer"
                >
                  <div className={`w-8 h-8 rounded-lg ${tool.iconStyle} flex items-center justify-center shrink-0 mt-0.5`}>
                    <IconComp className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-1.5">
                      <span className="text-xs font-bold text-slate-900 dark:text-white leading-snug group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                        {isVi ? tool.titleVi : tool.titleEn}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <span
                          className={`text-[10.5px] font-bold font-mono ${
                            tool.pricing === '0đ'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-indigo-600 dark:text-indigo-400'
                          }`}
                        >
                          {tool.pricing}
                        </span>
                        {onTogglePinTool && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onTogglePinTool(tool.id);
                            }}
                            className={`p-1 rounded-md transition-colors ${
                              isPinned
                                ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/40'
                                : 'text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                            title={isPinned ? 'Bỏ ghim khỏi Top 5 Hub' : 'Ghim vào Top 5 Hub'}
                          >
                            <Star className={`w-3.5 h-3.5 ${isPinned ? 'fill-current' : ''}`} />
                          </button>
                        )}
                        {onShareTool && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onShareTool(tool.id, isVi ? tool.titleVi : tool.titleEn);
                            }}
                            className="p-1 rounded-md text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
                            title="Sao chép đường dẫn chia sẻ tiện ích này"
                          >
                            <Link2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-[11.5px] text-slate-600 dark:text-slate-400 leading-relaxed">
                      {isVi ? tool.descVi : tool.descEn}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {filteredTools.length > 9 && !hasSearch && (
            <div className="sm:hidden flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400"
              >
                {expanded ? (
                  <>
                    <span>{isVi ? 'Thu gọn' : 'Show less'}</span>
                    <ChevronUp className="w-3.5 h-3.5" />
                  </>
                ) : (
                  <>
                    <span>{isVi ? `Xem tất cả (+${hiddenCount})` : `View all (+${hiddenCount})`}</span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
};
