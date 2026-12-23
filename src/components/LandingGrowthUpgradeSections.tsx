import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Cloud,
  Cpu,
  Database,
  FileText,
  Globe,
  Layers,
  Loader2,
  Lock,
  Mail,
  Server,
  ShieldCheck,
  Store,
  Truck,
  Warehouse,
} from 'lucide-react';
import type { Language } from '../types';

type IndustryId = 'retail_fnb' | 'fmcg_dms' | 'wms_3pl' | 'enterprise_finance' | 'vinaoffice_suite';

interface BlueprintModule {
  id: string;
  nameVi: string;
  nameEn: string;
  outcomeVi: string;
  outcomeEn: string;
  tierWeight: 'starter' | 'growth' | 'enterprise';
}

interface IndustryBlueprint {
  id: IndustryId;
  tabVi: string;
  tabEn: string;
  icon: React.FC<{ className?: string }>;
  headlineVi: string;
  headlineEn: string;
  summaryVi: string;
  summaryEn: string;
  metrics: Array<{ value: string; labelVi: string; labelEn: string }>;
  modules: BlueprintModule[];
}

const INDUSTRY_BLUEPRINTS: IndustryBlueprint[] = [
  {
    id: 'retail_fnb',
    tabVi: 'Chuỗi Bán lẻ & F&B',
    tabEn: 'Retail & F&B Chains',
    icon: Store,
    headlineVi: 'Đồng bộ từ quầy thu ngân, bếp đa trạm đến kiểm soát thất thoát toàn chuỗi.',
    headlineEn: 'Synchronize checkout counters, multi-station kitchens, and chain-wide margin control.',
    summaryVi:
      'Thiết kế riêng cho chuỗi cửa hàng thời trang, siêu thị mini, quán cà phê và nhà hàng cần tốc độ xử lý cao giờ cao điểm cùng tồn kho chính xác từng chi nhánh.',
    summaryEn:
      'Purpose-built for multi-branch apparel stores, mini-marts, cafés, and restaurants requiring rush-hour checkout speed and real-time branch inventory accuracy.',
    metrics: [
      { value: '< 2s', labelVi: 'Đồng bộ tồn kho POS – Kho', labelEn: 'POS-to-Warehouse Sync' },
      { value: '100%', labelVi: 'Khóa món 86’d tức thời đa kênh', labelEn: 'Instant 86’d Menu Sync' },
      { value: '3 lớp', labelVi: 'Chống thất thoát PIN & Chốt ca Mù', labelEn: 'Loss-Prevention Controls' },
    ],
    modules: [
      {
        id: 'rf_endless_aisle',
        nameVi: 'Ma trận Size/Màu & Endless Aisle đa chi nhánh',
        nameEn: 'Size/Color Matrix & Multi-Branch Endless Aisle',
        outcomeVi: 'Tra cứu tồn toàn chuỗi ngay tại quầy và chốt giao từ chi nhánh còn hàng trong 1 chạm.',
        outcomeEn: 'Check chain-wide stock at checkout and fulfill from nearby branches in one tap.',
        tierWeight: 'growth',
      },
      {
        id: 'rf_kds_86d',
        nameVi: 'Sơ đồ bàn kéo-thả, Đa trạm KDS & Khóa món 86’d',
        nameEn: 'Drag-Drop Floor Plan, Multi-Station KDS & 86’d',
        outcomeVi: 'Tự tách đơn về đúng màn hình Bếp/Bar, gọi món theo đợt và khóa món hết nguyên liệu đồng bộ.',
        outcomeEn: 'Route tickets to Kitchen/Bar screens, fire courses on cue, and lock sold-out items instantly.',
        tierWeight: 'growth',
      },
      {
        id: 'rf_kiosk_qr',
        nameVi: 'Self-Order Kiosk & QR Đặt món tại bàn',
        nameEn: 'Self-Order Kiosk & Table QR Ordering',
        outcomeVi: 'Khách tự chọn topping/size và quét VietQR thanh toán, giảm tải thu ngân giờ cao điểm.',
        outcomeEn: 'Self-service modifiers and VietQR checkout cut rush-hour counter queues.',
        tierWeight: 'growth',
      },
      {
        id: 'rf_blind_close',
        nameVi: 'Chốt ca Mù (Blind Cash Count) & PIN Quản lý',
        nameEn: 'Blind Cash Count & Manager PIN Audit',
        outcomeVi: 'Ẩn số hệ thống trước khi đếm két và yêu cầu mã PIN quản lý khi hủy món hoặc giảm giá sâu.',
        outcomeEn: 'Hide expected cash totals before counting and enforce Manager PIN on voids or deep discounts.',
        tierWeight: 'growth',
      },
      {
        id: 'rf_weight_split',
        nameVi: 'Mã vạch Cân ký EAN-13 & Thanh toán Đa phương thức',
        nameEn: 'EAN-13 Weight Barcodes & Split Tender',
        outcomeVi: 'Tự đọc trọng lượng thực phẩm tươi sống và tách hóa đơn linh hoạt tiền mặt + thẻ + VietQR.',
        outcomeEn: 'Auto-parse fresh produce weight barcodes and split payments across cash, card, and QR.',
        tierWeight: 'starter',
      },
      {
        id: 'rf_menu_bcg',
        nameVi: 'Phân tích Ma trận BCG & Công thức Định lượng (BOM)',
        nameEn: 'Menu BCG Matrix & Recipe Costing (BOM)',
        outcomeVi: 'Tự trừ nguyên liệu theo công thức món ăn và xếp hạng món sinh lời cao nhất theo chi nhánh.',
        outcomeEn: 'Auto-deduct ingredients by recipe and rank high-margin menu stars per location.',
        tierWeight: 'enterprise',
      },
    ],
  },
  {
    id: 'fmcg_dms',
    tabVi: 'Phân phối FMCG & DMS',
    tabEn: 'FMCG & Field DMS',
    icon: Truck,
    headlineVi: 'Quản trị tuyến bán hàng thị trường, cổng đặt sỉ đại lý và công nợ hai chiều.',
    headlineEn: 'Command field sales routes, 24/7 B2B dealer ordering, and two-way credit limits.',
    summaryVi:
      'Kết nối đội ngũ trình dược viên, sales thị trường, nhà phân phối và kế toán công nợ trên một luồng dữ liệu minh bạch theo từng tuyến quận/huyện.',
    summaryEn:
      'Unite field sales reps, wholesale distributors, and AR accounting on one transparent territorial data stream.',
    metrics: [
      { value: 'GPS', labelVi: 'Xác thực viếng thăm & chụp kệ trưng bày', labelEn: 'Verified Store Visits' },
      { value: '24/7', labelVi: 'Cổng B2B đại lý tự đặt hàng theo bảng giá', labelEn: 'B2B Self-Service Portal' },
      { value: '-70%', labelVi: 'Thời gian đối soát công nợ & chiết khấu', labelEn: 'Faster AR Reconciliation' },
    ],
    modules: [
      {
        id: 'dms_routes',
        nameVi: 'Tuyến viếng thăm GPS & Chấm công Thị trường',
        nameEn: 'GPS Route Planning & Field Check-In',
        outcomeVi: 'Theo dõi độ phủ điểm bán, thời gian ghé thăm và hình ảnh trưng bày theo thời gian thực.',
        outcomeEn: 'Track outlet coverage, visit duration, and shelf display photos in real time.',
        tierWeight: 'growth',
      },
      {
        id: 'dms_b2b_portal',
        nameVi: 'Cổng Đặt sỉ B2B 24/7 theo Hạn mức Đại lý',
        nameEn: '24/7 B2B Wholesale Ordering Portal',
        outcomeVi: 'Đại lý tự đăng nhập xem đúng bảng giá chiết khấu bậc thang, tồn kho và hạn mức công nợ.',
        outcomeEn: 'Dealers log in to see tiered wholesale pricing, live availability, and credit headroom.',
        tierWeight: 'growth',
      },
      {
        id: 'dms_promo',
        nameVi: 'Chính sách Chiết khấu, Trả thưởng & Hàng tặng',
        nameEn: 'Tiered Rebates, Bundles & Trade Promotions',
        outcomeVi: 'Tự động áp dụng khuyến mãi mua X tặng Y và tính thưởng doanh số theo nhóm đại lý.',
        outcomeEn: 'Automate buy-X-get-Y trade offers and quarterly volume rebate calculations.',
        tierWeight: 'growth',
      },
      {
        id: 'dms_ar_aging',
        nameVi: 'Kiểm soát Tuổi nợ AR & Nhắc nợ VietQR Tự động',
        nameEn: 'AR Aging Control & Automated VietQR Reminders',
        outcomeVi: 'Cảnh báo vượt hạn mức tín dụng ngay khi tạo đơn và gửi bảng đối chiếu công nợ kèm mã QR.',
        outcomeEn: 'Flag credit limit breaches at order entry and send statements with auto-reconciling QR.',
        tierWeight: 'growth',
      },
      {
        id: 'dms_commission',
        nameVi: 'Tính Hoa hồng Sales & KPI Thực thu Tự động',
        nameEn: 'Automated Sales Commission & Collection KPIs',
        outcomeVi: 'Gắn hoa hồng theo doanh số thực thu thay vì chỉ ghi nhận đơn, minh bạch bảng lương cuối tháng.',
        outcomeEn: 'Tie sales commissions to collected cash rather than booked invoices for clean payroll.',
        tierWeight: 'starter',
      },
      {
        id: 'dms_multi_branch',
        nameVi: 'Điều phối Giao vận & Liên kết Kho Vùng',
        nameEn: 'Regional Warehouse Dispatch & Fleet Routing',
        outcomeVi: 'Tự chọn kho gần đại lý nhất để xuất giao, tối ưu chi phí vận tải và thời gian giao nhận.',
        outcomeEn: 'Assign orders to the nearest regional depot to trim freight cost and lead time.',
        tierWeight: 'enterprise',
      },
    ],
  },
  {
    id: 'wms_3pl',
    tabVi: 'Kho vận 3PL & FEFO',
    tabEn: '3PL WMS & FEFO',
    icon: Warehouse,
    headlineVi: 'Quản trị kho chuẩn vị trí ô kệ, nhặt hàng Wave FEFO và tách biệt đa chủ hàng 3PL.',
    headlineEn: 'Bin-level warehouse precision, FEFO wave picking, and isolated multi-owner 3PL billing.',
    summaryVi:
      'Nâng cấp kho hàng thành trung tâm điều phối chính xác: kiểm soát đến từng lô hạn sử dụng, gợi ý vị trí cất hàng tối ưu và tự tính cước lưu kho cuối tháng.',
    summaryEn:
      'Turn warehouses into precision fulfillment hubs with lot-expiry discipline, smart putaway bins, and automated 3PL month-end invoicing.',
    metrics: [
      { value: 'FEFO', labelVi: 'Ưu tiên xuất lô cận hạn tự động', labelEn: 'Automated Expiry-First Picking' },
      { value: '3PL', labelVi: 'Tách biệt tồn kho & cước từng chủ hàng', labelEn: 'Owner-Isolated 3PL Ledger' },
      { value: '1 chạm', labelVi: 'Tạo PO / Điều chuyển từ Days of Cover', labelEn: '1-Tap Replenishment PO' },
    ],
    modules: [
      {
        id: 'wms_wave_fefo',
        nameVi: 'Wave Picking theo Lộ trình Kệ ngắn nhất & FEFO',
        nameEn: 'Shortest-Path Wave Picking & FEFO Enforcement',
        outcomeVi: 'Gom nhiều đơn thành 1 đợt nhặt theo thứ tự kệ A→B→C và quét mã vạch xác nhận từng dòng.',
        outcomeEn: 'Batch orders into aisle-ordered pick waves with barcode scan confirmation per line.',
        tierWeight: 'growth',
      },
      {
        id: 'wms_multi_owner',
        nameVi: 'Kho Dịch vụ 3PL Đa chủ hàng & Cước Lưu kho Tự động',
        nameEn: 'Multi-Owner 3PL Stock & Automated Billing',
        outcomeVi: 'Quản lý tồn kho độc lập nhiều khách gửi hàng trên cùng mặt bằng kho và tự xuất bảng kê phí pallet/bốc xếp.',
        outcomeEn: 'Isolate inventory by 3PL client on one floor and auto-generate monthly storage/handling invoices.',
        tierWeight: 'enterprise',
      },
      {
        id: 'wms_putaway_bin',
        nameVi: 'Sơ đồ Kệ / Ô kho (Bin) & Gợi ý Cất hàng Putaway',
        nameEn: 'Bin Location Mapping & Guided Putaway',
        outcomeVi: 'Phân loại vùng Kho mát, Kho thường, Kho hàng nhanh và định vị chính xác từng thùng hàng.',
        outcomeEn: 'Segment ambient, cold, and fast-mover zones with exact pallet/carton coordinates.',
        tierWeight: 'growth',
      },
      {
        id: 'wms_days_cover',
        nameVi: 'Dự báo Số ngày Tồn kho (Days of Cover) & Đặt hàng 1 chạm',
        nameEn: 'Days-of-Cover Forecasting & 1-Tap Reorder',
        outcomeVi: 'Tính tốc độ tiêu thụ hằng ngày từng chi nhánh, cảnh báo sớm đứt hàng để phát hành PO ngay.',
        outcomeEn: 'Track daily burn rate per branch and launch purchase or transfer orders before stockouts.',
        tierWeight: 'growth',
      },
      {
        id: 'wms_uom_lot',
        nameVi: 'Đa Đơn vị tính (Thùng/Hộp/Lẻ) & Truy vết 2 chiều',
        nameEn: 'Multi-UOM Conversion & Two-Way Lot Traceability',
        outcomeVi: 'Nhập theo thùng, bán lẻ theo chai/gói và truy ngược lịch sử nhập–xuất–khách nhận trong 3 giây.',
        outcomeEn: 'Receive in cases, sell in units, and trace any lot forward to customers or back to suppliers.',
        tierWeight: 'starter',
      },
      {
        id: 'wms_landed_mrp',
        nameVi: 'Phân bổ Chi phí Nhập khẩu (Landed Cost) & Sản xuất BOM',
        nameEn: 'Landed Cost Allocation & Light MRP / BOM',
        outcomeVi: 'Cộng cước tàu, thuế nhập khẩu vào đúng giá vốn lô hàng và theo dõi lệnh lắp ráp/gia công.',
        outcomeEn: 'Allocate freight and customs duties into lot unit cost alongside assembly work orders.',
        tierWeight: 'enterprise',
      },
    ],
  },
  {
    id: 'enterprise_finance',
    tabVi: 'Tài chính TT200 & Quản trị',
    tabEn: 'TT200 Finance & Governance',
    icon: Building2,
    headlineVi: 'Hợp nhất sổ cái chuẩn TT200, hóa đơn điện tử ND123 và phê duyệt hạn mức đa phòng ban.',
    headlineEn: 'Unify TT200 general ledger, Decree 123 e-invoicing, and multi-department approval governance.',
    summaryVi:
      'Giúp Ban Giám đốc và Kế toán trưởng kiểm soát lãi lỗ P&L thực tế theo từng chi nhánh, dòng tiền theo ngày và tuân thủ thuế hoàn chỉnh.',
    summaryEn:
      'Equip executives and chief accountants with branch-level P&L visibility, daily cash treasury control, and full statutory compliance.',
    metrics: [
      { value: 'ND123', labelVi: 'Chuẩn HĐĐT & kê khai VAT đầu ra/vào', labelEn: 'Decree 123 VAT Ready' },
      { value: 'TT200', labelVi: 'Sổ cái, cân đối phát sinh & khóa kỳ', labelEn: 'Statutory GL & Period Lock' },
      { value: '360°', labelVi: 'Đối chiếu chéo Doanh thu – Kho – Quỹ', labelEn: 'Cross-Module Audit Sync' },
    ],
    modules: [
      {
        id: 'ef_ledger_tt200',
        nameVi: 'Hạch toán Tự động Chuẩn TT200 & Khóa sổ kỳ',
        nameEn: 'Automated TT200 Ledger & Period Locking',
        outcomeVi: 'Phiếu POS, nhập kho, thu chi tự sinh bút toán định khoản và khóa kỳ kế toán chống sửa lùi.',
        outcomeEn: 'Auto-post journal entries from POS, warehouse, and treasury with period-close locks.',
        tierWeight: 'growth',
      },
      {
        id: 'ef_einvoice_nd123',
        nameVi: 'Hóa đơn Điện tử Nghị định 123 & Đối soát Ngân hàng',
        nameEn: 'Decree 123 e-Invoice & Bank Reconciliation',
        outcomeVi: 'Phát hành HĐĐT trực tiếp từ đơn bán lẻ/sỉ và khớp sao kê chuyển khoản VietQR tự động.',
        outcomeEn: 'Issue statutory e-invoices from retail/wholesale orders and auto-match VietQR bank feeds.',
        tierWeight: 'growth',
      },
      {
        id: 'ef_branch_pnl',
        nameVi: 'Báo cáo Lãi lỗ (P&L) theo Chi nhánh, Kênh & Sản phẩm',
        nameEn: 'Branch, Channel & SKU P&L Reporting',
        outcomeVi: 'Nhìn rõ biên lợi nhuận gộp, chi phí mặt bằng/quảng cáo và lãi ròng thực tế từng điểm bán.',
        outcomeEn: 'Compare gross margin, operating overhead, and net profit across every store and channel.',
        tierWeight: 'growth',
      },
      {
        id: 'ef_approval_flow',
        nameVi: 'Luồng Phê duyệt theo Hạn mức & Nhật ký Kiểm toán',
        nameEn: 'Threshold Approval Workflows & Audit Trail',
        outcomeVi: 'Tự định tuyến duyệt chi, duyệt PO, giảm giá theo cấp bậc và lưu vết toàn bộ thao tác.',
        outcomeEn: 'Route expense claims, POs, and overrides by limit with immutable audit logs.',
        tierWeight: 'enterprise',
      },
      {
        id: 'ef_hrm_okr',
        nameVi: 'Chấm công, Bảng lương, OKR & Quản trị Công việc',
        nameEn: 'Attendance, Payroll, OKRs & Internal Tasks',
        outcomeVi: 'Liên thông chấm công ca làm việc, thưởng hoa hồng và tiến độ mục tiêu từng phòng ban.',
        outcomeEn: 'Connect shift attendance, commissions, and departmental OKRs in one internal hub.',
        tierWeight: 'starter',
      },
      {
        id: 'ef_multi_entity',
        nameVi: 'Hợp nhất Đa pháp nhân & Quyền sở hữu Hạ tầng riêng',
        nameEn: 'Multi-Entity Consolidation & Dedicated Hosting',
        outcomeVi: 'Quản trị nhiều công ty con, giao dịch nội bộ và tách biệt hạ tầng dữ liệu theo chuẩn tập đoàn.',
        outcomeEn: 'Consolidate subsidiaries, inter-company eliminations, and dedicated enterprise infrastructure.',
        tierWeight: 'enterprise',
      },
    ],
  },
  {
    id: 'vinaoffice_suite',
    tabVi: 'Văn phòng số VinaOffice',
    tabEn: 'VinaOffice Digital Suite',
    icon: FileText,
    headlineVi: 'Bộ văn phòng thuần web Word, Excel, Slide, PDF, OCR & Bộ gõ NétViệt đồng bộ thẳng ERP.',
    headlineEn: 'All-in-one web Word, Excel, Slide, PDF, local OCR & NétViệt IME synchronized natively with ERP.',
    summaryVi:
      'Thay thế hoàn toàn phần mềm văn phòng rời rạc và gõ ngoài: soạn thảo hợp đồng, báo cáo bảng tính, ký số SHA-256 và kéo trực tiếp dữ liệu Nhân sự, Kế toán, Công nợ từ NEXO ERP vào tài liệu trong 1 chạm.',
    summaryEn:
      'Replace fragmented desktop suites with unified document authoring, spreadsheets, SHA-256 e-signing, local Vietnamese OCR, and 1-click two-way ERP data sync.',
    metrics: [
      { value: 'All-in-1', labelVi: 'Word · Excel · Slide · PDF · OCR', labelEn: 'Word · Excel · Slide · PDF · OCR' },
      { value: '2 chiều', labelVi: 'Đồng bộ dữ liệu ERP – Tài liệu tức thì', labelEn: 'Two-Way Live ERP Doc Sync' },
      { value: 'NétViệt', labelVi: 'Bộ gõ Telex/VNI, chính tả & gõ tắt sẵn có', labelEn: 'Built-in Vietnamese IME & Macros' },
    ],
    modules: [
      {
        id: 'vo_word_excel_slide',
        nameVi: 'Soạn thảo Word, Bảng tính Excel & Slide (DOCX/XLSX/PPTX)',
        nameEn: 'Web Word, Spreadsheet & Presentation Suite',
        outcomeVi: 'Mở, chỉnh sửa và xuất file chuẩn Office ngay trên trình duyệt không cần cài đặt phần mềm nặng.',
        outcomeEn: 'Edit and export native DOCX, XLSX, and PPTX files right in the browser with zero desktop install.',
        tierWeight: 'starter',
      },
      {
        id: 'vo_erp_bridge',
        nameVi: 'Đồng bộ 2 chiều Dữ liệu NEXO ERP ↔ VinaOffice',
        nameEn: 'Two-Way NEXO ERP ↔ VinaOffice Data Bridge',
        outcomeVi: 'Đổ trực tiếp danh sách nhân sự, bút toán kế toán, hợp đồng & báo cáo từ ERP sang văn bản và lưu ngược về kho số.',
        outcomeEn: 'Pull live HR profiles, accounting journals, and orders into docs and push finalized files back to ERP.',
        tierWeight: 'growth',
      },
      {
        id: 'vo_pdf_esign_ocr',
        nameVi: 'Xử lý PDF, Ký số SHA-256 & Quét OCR Tiếng Việt tại máy',
        nameEn: 'PDF Studio, SHA-256 E-Sign & Local Vietnamese OCR',
        outcomeVi: 'Gộp/tách/đóng dấu PDF, ký điện tử xác thực toàn vẹn và nhận dạng chữ tiếng Việt từ ảnh chụp ngay trên trình duyệt.',
        outcomeEn: 'Merge/watermark PDFs, apply verifiable SHA-256 e-signatures, and extract Vietnamese text locally via OCR.',
        tierWeight: 'growth',
      },
      {
        id: 'vo_netviet_ime',
        nameVi: 'Bộ gõ tiếng Việt NétViệt tích hợp toàn trang',
        nameEn: 'Built-in NétViệt Vietnamese IME Engine',
        outcomeVi: 'Hỗ trợ Telex/VNI/Simple Telex/VIQR, kiểm tra chính tả sửa 1 chạm, khôi phục từ tiếng Anh, gõ tắt văn phòng & chuyển mã.',
        outcomeEn: 'Pure-client Telex/VNI/VIQR typing, 1-click spellcheck, English auto-restore, office macros & encoding converter.',
        tierWeight: 'starter',
      },
      {
        id: 'vo_collab_templates',
        nameVi: 'Kho Biểu mẫu Hành chính – Kế toán Việt & Họp WebRTC',
        nameEn: 'Vietnamese Business Templates & WebRTC Rooms',
        outcomeVi: 'Hàng chục mẫu hợp đồng, quyết định, biên bản nghiệm thu chuẩn Việt kèm phòng họp trực tuyến tích hợp sẵn.',
        outcomeEn: 'Ready-to-use contracts, resolutions, and handover templates paired with built-in WebRTC video rooms.',
        tierWeight: 'growth',
      },
      {
        id: 'vo_cloud_offline',
        nameVi: 'Kho tài liệu Bảo mật, Gắn sao & Chế độ Ngoại tuyến PWA',
        nameEn: 'Confidential Vault, Starred Docs & Offline PWA',
        outcomeVi: 'Phân loại văn bản mật theo phân quyền, lưu vết phiên bản chỉnh sửa và tiếp tục soạn thảo kể cả khi mất mạng.',
        outcomeEn: 'Role-scoped confidential document tagging, revision tracking, and seamless offline editing.',
        tierWeight: 'enterprise',
      },
    ],
  },
];

interface ControlTowerConsole {
  id: 'wms' | 'pos' | 'dms' | 'finance' | 'vinaoffice';
  tabVi: string;
  tabEn: string;
  moduleTagVi: string;
  moduleTagEn: string;
  kpis: Array<{ labelVi: string; labelEn: string; value: string; tone: 'indigo' | 'emerald' | 'amber' }>;
  alertTitleVi: string;
  alertTitleEn: string;
  alertDetailVi: string;
  alertDetailEn: string;
  primaryActionVi: string;
  primaryActionEn: string;
  secondaryActionVi: string;
  secondaryActionEn: string;
  feedbackVi: string;
  feedbackEn: string;
}

const CONTROL_TOWER_CONSOLES: ControlTowerConsole[] = [
  {
    id: 'wms',
    tabVi: 'Kho 3PL & FEFO',
    tabEn: '3PL WMS & FEFO',
    moduleTagVi: 'NEXO WMS · Điều phối Kho & Chuỗi cung ứng',
    moduleTagEn: 'NEXO WMS · Warehouse & Supply Control',
    kpis: [
      { labelVi: 'Độ khớp tồn theo Bin', labelEn: 'Bin Accuracy', value: '99,8%', tone: 'emerald' },
      { labelVi: 'Đợt Wave đang nhặt', labelEn: 'Active Pick Waves', value: '14 đợt', tone: 'indigo' },
      { labelVi: 'SKU dưới 7 ngày tồn', labelEn: 'SKUs < 7d Cover', value: '3 mã', tone: 'amber' },
    ],
    alertTitleVi: 'Cảnh báo Days of Cover & Lô cận hạn FEFO tại Kho Tổng HCM',
    alertTitleEn: 'Days-of-Cover & FEFO Lot Priority Alert — HCM Central Hub',
    alertDetailVi:
      'Mã SKU-TRA-DAO-24 còn 4,2 ngày bán tại Chi nhánh Quận 1 trong khi Kho Tổng còn 480 thùng (lô L26-0412 hạn 38 ngày). Đề xuất tạo lệnh điều chuyển FEFO 120 thùng.',
    alertDetailEn:
      'SKU-TRA-DAO-24 has 4.2 days of cover at District 1 Store while Central Hub holds 480 cases (Lot L26-0412, 38d remaining). Recommended: transfer 120 FEFO cases.',
    primaryActionVi: 'Phát hành Lệnh Điều chuyển FEFO (120 thùng)',
    primaryActionEn: 'Dispatch FEFO Transfer (120 Cases)',
    secondaryActionVi: 'Mở bảng Cước 3PL cuối tháng',
    secondaryActionEn: 'Open 3PL Month-End Billing',
    feedbackVi: 'Đã tạo phiếu điều chuyển nội bộ #CK-2612-094 ưu tiên lô L26-0412 và đẩy sang hàng đợi Wave Picking.',
    feedbackEn: 'Created internal transfer #CK-2612-094 prioritizing Lot L26-0412 and queued it for Wave Picking.',
  },
  {
    id: 'pos',
    tabVi: 'POS & Bếp KDS',
    tabEn: 'POS & Multi-KDS',
    moduleTagVi: 'NEXO POS Pro · Chuỗi Bán lẻ & F&B',
    moduleTagEn: 'NEXO POS Pro · Retail & F&B Chain',
    kpis: [
      { labelVi: 'Doanh thu ca hiện tại', labelEn: 'Current Shift Sales', value: '186,4 triệu', tone: 'indigo' },
      { labelVi: 'Thời gian ra món KDS', labelEn: 'Avg KDS Ticket Time', value: '4p 18s', tone: 'emerald' },
      { labelVi: 'Cảnh báo PIN hủy món', labelEn: 'Manager PIN Overrides', value: '0 bất thường', tone: 'emerald' },
    ],
    alertTitleVi: 'Tự động phát hiện nguyên liệu Bò Wagyu đạt ngưỡng 86’d tại Cơ sở 02',
    alertTitleEn: 'Auto-Detected Low Wagyu Stock Triggering 86’d at Branch 02',
    alertDetailVi:
      'Định lượng BOM ghi nhận còn đúng 2 phần trước khi hết nguyên liệu. Kích hoạt 86’d sẽ đồng bộ khóa món trên POS thu ngân, QR đặt món tại bàn và Kiosk sảnh ngay lập tức.',
    alertDetailEn:
      'Recipe BOM shows 2 portions remaining. Activating 86’d immediately locks the item across POS registers, table QR menus, and lobby kiosks.',
    primaryActionVi: 'Kích hoạt Khóa món 86’d Đồng bộ 3 Kênh',
    primaryActionEn: 'Trigger 86’d Lock Across All 3 Channels',
    secondaryActionVi: 'Xem Biên lợi nhuận Ma trận BCG',
    secondaryActionEn: 'Inspect Menu BCG Margins',
    feedbackVi: 'Đã khóa món 86’d đồng bộ trên POS Quầy, QR Bàn & Self-Order Kiosk của Cơ sở 02 trong 0,4 giây.',
    feedbackEn: 'Synced 86’d out-of-stock lock across Counter POS, Table QR, and Self-Order Kiosk in 0.4s.',
  },
  {
    id: 'dms',
    tabVi: 'Thị trường DMS',
    tabEn: 'Field DMS & B2B',
    moduleTagVi: 'NEXO DMS · Kênh Phân phối & Đại lý',
    moduleTagEn: 'NEXO DMS · Distribution & Dealers',
    kpis: [
      { labelVi: 'Điểm bán đã ghé hôm nay', labelEn: 'Outlets Visited Today', value: '142 / 160', tone: 'emerald' },
      { labelVi: 'Đơn từ Cổng sỉ B2B', labelEn: 'B2B Portal Orders', value: '38 đơn', tone: 'indigo' },
      { labelVi: 'Đại lý sắp chạm hạn mức', labelEn: 'Near Credit Limit', value: '2 đại lý', tone: 'amber' },
    ],
    alertTitleVi: 'Tối ưu Độ phủ Tuyến & Duyệt đơn Sỉ Đại lý Miền Đông',
    alertTitleEn: 'Route Coverage & Wholesale Order Approval — Eastern Region',
    alertDetailVi:
      'NPP Minh Phát vừa đặt đơn B2B trị giá 94,5 triệu trên cổng nexoerp.asia (đủ điều kiện chiết khấu bậc 2: 6%). Tồn kho vùng sẵn sàng giao trong 24 giờ.',
    alertDetailEn:
      'Minh Phat Distributor submitted a 94.5M VND B2B order via nexoerp.asia (qualifies for Tier-2 6% rebate). Regional depot stock is ready for 24h dispatch.',
    primaryActionVi: 'Duyệt Đơn Sỉ & Đẩy Lệnh Xuất Kho Vùng',
    primaryActionEn: 'Approve B2B Order & Release to Depot',
    secondaryActionVi: 'Xem Bản đồ Tuyến GPS',
    secondaryActionEn: 'Open Live GPS Route Map',
    feedbackVi: 'Đã duyệt đơn #B2B-2612-318, áp chiết khấu 6% và tự động chuyển phiếu xuất sang Kho Vùng Đồng Nai.',
    feedbackEn: 'Approved #B2B-2612-318 with 6% tier rebate and routed picking ticket to Dong Nai Depot.',
  },
  {
    id: 'finance',
    tabVi: 'Tài chính TT200',
    tabEn: 'TT200 Finance',
    moduleTagVi: 'NEXO Finance · Sổ cái TT200 & Hóa đơn ND123',
    moduleTagEn: 'NEXO Finance · Statutory Ledger & Cashflow',
    kpis: [
      { labelVi: 'Dòng tiền thực thu tuần', labelEn: 'Weekly Cash Inflow', value: '2,48 tỷ', tone: 'emerald' },
      { labelVi: 'HĐĐT ND123 đã phát hành', labelEn: 'Decree 123 e-Invoices', value: '1.284 tờ', tone: 'indigo' },
      { labelVi: 'Công nợ quá hạn > 30 ngày', labelEn: 'AR Overdue > 30d', value: '4 hồ sơ', tone: 'amber' },
    ],
    alertTitleVi: 'Đối soát Tự động VietQR & Đề xuất Thu hồi Công nợ Đến hạn',
    alertTitleEn: 'Automated VietQR Reconciliation & Due AR Collection',
    alertDetailVi:
      '4 khách hàng B2B có tổng công nợ đến hạn 618 triệu đồng. Gửi bảng đối chiếu điện tử kèm mã VietQR định danh giúp tự động gạch nợ ngay khi tiền về tài khoản.',
    alertDetailEn:
      '4 B2B accounts total 618M VND due this week. Dispatching digital statements with order-coded VietQR auto-clears AR the moment funds arrive.',
    primaryActionVi: 'Gửi Đối chiếu Công nợ Kèm VietQR Tự động',
    primaryActionEn: 'Send Statements with Auto-VietQR',
    secondaryActionVi: 'Xem Báo cáo P&L theo Chi nhánh',
    secondaryActionEn: 'Inspect Branch P&L Report',
    feedbackVi: 'Đã gửi 4 bộ bảng đối chiếu công nợ có đính kèm mã VietQR định danh qua Email & Zalo OA.',
    feedbackEn: 'Dispatched 4 digital AR statements with auto-reconciling VietQR codes via Email & Zalo.',
  },
  {
    id: 'vinaoffice',
    tabVi: 'Văn phòng VinaOffice',
    tabEn: 'VinaOffice Suite',
    moduleTagVi: 'VinaOffice × NEXO · Tài liệu Đồng bộ ERP & NétViệt',
    moduleTagEn: 'VinaOffice × NEXO · ERP-Synced Docs & NétViệt IME',
    kpis: [
      { labelVi: 'Tài liệu đồng bộ ERP', labelEn: 'ERP-Synced Docs', value: '128 hồ sơ', tone: 'indigo' },
      { labelVi: 'Hợp đồng ký số SHA-256', labelEn: 'SHA-256 E-Signed', value: '42 bản', tone: 'emerald' },
      { labelVi: 'Bộ gõ & Chính tả NétViệt', labelEn: 'NétViệt IME Engine', value: '0ms · Client', tone: 'emerald' },
    ],
    alertTitleVi: 'Đồng bộ Sổ nhật ký Kế toán & Bảng lương Tháng sang Báo cáo VinaOffice',
    alertTitleEn: 'Sync Accounting Journals & Monthly Payroll Straight into VinaOffice',
    alertDetailVi:
      'Kế toán trưởng vừa chốt kỳ tháng 12 với 284 bút toán TT200 và 48 hồ sơ nhân sự. Xuất thẳng sang mẫu Bảng tính Excel & Biên bản trình ký Ban Giám đốc trong VinaOffice chỉ với 1 chạm.',
    alertDetailEn:
      'Chief accountant closed December with 284 TT200 journal entries and 48 HR profiles. Push directly into VinaOffice Spreadsheet & Executive Sign-Off Packet in one click.',
    primaryActionVi: 'Đồng bộ Dữ liệu ERP sang VinaOffice & Trình ký',
    primaryActionEn: 'Sync Live ERP Data to VinaOffice & Route Sign-Off',
    secondaryActionVi: 'Khám phá Bộ gõ NétViệt & OCR PDF',
    secondaryActionEn: 'Explore NétViệt IME & Local PDF OCR',
    feedbackVi: 'Đã đồng bộ 284 bút toán & bảng tổng hợp nhân sự sang VinaOffice (#VO-2612-08) và gửi luồng ký số SHA-256.',
    feedbackEn: 'Synced 284 journals & HR summary into VinaOffice (#VO-2612-08) and triggered SHA-256 sign-off.',
  },
];

interface LandingGrowthUpgradeSectionsProps {
  lang: Language;
  onSelectPlanAndScroll: (planId: 'starter' | 'growth' | 'enterprise', deployment?: 'saas' | 'tailored') => void;
  onTrialProvisioned?: (info: {
    code: string;
    email: string;
    planId: 'starter' | 'growth' | 'enterprise';
    deploymentModel?: 'saas' | 'tailored';
    modules?: string[];
    alreadyRegistered?: boolean;
  }) => void;
}

export const LandingTrustStrip: React.FC<{ lang: Language }> = ({ lang }) => {
  const isEn = lang === 'en';
  const items = isEn
    ? [
        'nexoerp.asia · Multi-Region APAC Cloud',
        'Statutory TT200 Ledger & Decree 123 e-Invoice',
        'Built-in VinaOffice Suite & NétViệt IME',
        'Offline-First POS & Multi-Branch Sync',
        '3-Level Role Security & Immutable Audit Trail',
      ]
    : [
        'nexoerp.asia · Hạ tầng Cloud Đa vùng Châu Á',
        'Chuẩn Kế toán TT200 & HĐĐT Nghị định 123',
        'Tích hợp Văn phòng số VinaOffice & Bộ gõ NétViệt',
        'POS Ngoại tuyến & Đồng bộ Đa chi nhánh',
        'Phân quyền 3 cấp & Nhật ký Kiểm toán Toàn trình',
      ];

  return (
    <div className="border-y border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
        {items.map((label) => (
          <div key={label} className="inline-flex items-center gap-2 whitespace-nowrap">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const LandingGrowthUpgradeSections: React.FC<LandingGrowthUpgradeSectionsProps> = ({
  lang,
  onSelectPlanAndScroll,
  onTrialProvisioned,
}) => {
  const isEn = lang === 'en';

  // Section 1: Industry Blueprint & Modular Workspace Builder
  const [activeIndustryId, setActiveIndustryId] = useState<IndustryId>('retail_fnb');
  const [selectedModuleIds, setSelectedModuleIds] = useState<string[]>([
    'rf_endless_aisle',
    'rf_kds_86d',
    'rf_blind_close',
  ]);
  const [builderEmail, setBuilderEmail] = useState('');
  const [builderSubmitting, setBuilderSubmitting] = useState(false);
  const [builderSuccessCode, setBuilderSuccessCode] = useState('');
  const [builderError, setBuilderError] = useState('');

  // Section 2: NEXO Command Center Control Tower
  const [activeConsoleId, setActiveConsoleId] = useState<ControlTowerConsole['id']>('wms');
  const [consoleFeedback, setConsoleFeedback] = useState('');

  const activeBlueprint =
    INDUSTRY_BLUEPRINTS.find((b) => b.id === activeIndustryId) || INDUSTRY_BLUEPRINTS[0];

  const handleSelectIndustry = (id: IndustryId) => {
    setActiveIndustryId(id);
    const bp = INDUSTRY_BLUEPRINTS.find((b) => b.id === id);
    if (bp) {
      setSelectedModuleIds((prev) => {
        const currentBpIds = bp.modules.map((m) => m.id);
        const alreadyHasFromBp = prev.some((x) => currentBpIds.includes(x));
        if (alreadyHasFromBp) return prev;
        return [...prev, bp.modules[0].id, bp.modules[1].id];
      });
    }
  };

  const toggleModule = (modId: string) => {
    setSelectedModuleIds((prev) =>
      prev.includes(modId) ? prev.filter((x) => x !== modId) : [...prev, modId]
    );
  };

  const blueprintRecommendation = useMemo(() => {
    const allModules = INDUSTRY_BLUEPRINTS.flatMap((bp) => bp.modules);
    const picked = allModules.filter((m) => selectedModuleIds.includes(m.id));
    const hasEnterprise = picked.some((m) => m.tierWeight === 'enterprise') || picked.length >= 6;
    const planId: 'starter' | 'growth' | 'enterprise' = hasEnterprise
      ? 'enterprise'
      : picked.length >= 2
      ? 'growth'
      : 'starter';
    const planLabel =
      planId === 'enterprise'
        ? 'NEXO Enterprise'
        : planId === 'growth'
        ? 'NEXO Growth'
        : 'NEXO Starter';
    const goLiveDays =
      planId === 'enterprise' ? (isEn ? '10–14 days' : '10–14 ngày') : planId === 'growth' ? (isEn ? '5–7 days' : '5–7 ngày') : isEn ? '3–5 days' : '3–5 ngày';
    const moduleNames = picked.map((m) => (isEn ? m.nameEn : m.nameVi));
    return { picked, planId, planLabel, goLiveDays, moduleNames };
  }, [selectedModuleIds, isEn]);

  const handleBlueprintTrialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = builderEmail.trim().toLowerCase();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setBuilderError(
        isEn
          ? 'Please enter a valid work email address.'
          : 'Vui lòng nhập email doanh nghiệp hợp lệ để khởi tạo không gian mẫu.'
      );
      return;
    }
    setBuilderSubmitting(true);
    setBuilderError('');
    try {
      const depModel = blueprintRecommendation.planId === 'enterprise' ? 'tailored' : 'saas';
      const res = await fetch('/api/public/trial-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleaned,
          planId: blueprintRecommendation.planId,
          billingCycle: 'annual',
          industry: isEn ? activeBlueprint.tabEn : activeBlueprint.tabVi,
          sourceLang: lang,
          sourceChannel: 'pain_diagnostic',
          deploymentModel: depModel,
          painPoints: blueprintRecommendation.moduleNames,
          needs: blueprintRecommendation.moduleNames.join(' | ').slice(0, 580),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBuilderError(data.error || (isEn ? 'Could not submit request.' : 'Không thể khởi tạo lúc này.'));
        return;
      }
      const createdCode = data.request?.code || 'NX-TRIAL-1001';
      setBuilderSuccessCode(createdCode);
      setBuilderEmail('');
      onTrialProvisioned?.({
        code: createdCode,
        email: cleaned,
        planId: blueprintRecommendation.planId,
        deploymentModel: depModel,
        modules: blueprintRecommendation.moduleNames,
        alreadyRegistered: Boolean(data.alreadyRegistered),
      });
    } catch {
      setBuilderError(isEn ? 'Network error. Please retry.' : 'Kết nối máy chủ bị gián đoạn.');
    } finally {
      setBuilderSubmitting(false);
    }
  };

  const activeConsole =
    CONTROL_TOWER_CONSOLES.find((c) => c.id === activeConsoleId) || CONTROL_TOWER_CONSOLES[0];

  return (
    <>
      {/* SECTION 1: NEXO INDUSTRY BLUEPRINTS & MODULAR WORKSPACE BUILDER */}
      <section
        id="kien-truc-nganh"
        className="scroll-mt-24 py-16 lg:py-24 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="max-w-3xl space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-[0.14em] text-indigo-600 dark:text-indigo-400">
                {isEn ? 'NEXO Industry Architecture · nexoerp.asia' : 'Bản thiết kế Vận hành theo Ngành · nexoerp.asia'}
              </div>
              <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
                {isEn
                  ? 'Select your industry blueprint and assemble the exact Day-1 modules you need.'
                  : 'Chọn mô hình kinh doanh và lắp ghép đúng bộ phân hệ NEXO cần kích hoạt ngay ngày đầu.'}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
                {isEn
                  ? 'Every NEXO workspace starts clean and focused on your sector—activate only the capabilities your team uses today and expand seamlessly as branches grow.'
                  : 'Mỗi không gian NEXO được cấu hình gọn gàng đúng đặc thù ngành nghề — chỉ bật những phân hệ đội ngũ sử dụng ngay hôm nay và mở rộng tức thời khi tăng chi nhánh.'}
              </p>
            </div>
          </div>

          {/* 5 Industry Selector Tabs */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
            {INDUSTRY_BLUEPRINTS.map((bp) => {
              const Icon = bp.icon;
              const isActive = bp.id === activeIndustryId;
              return (
                <button
                  key={bp.id}
                  type="button"
                  onClick={() => handleSelectIndustry(bp.id)}
                  className={`text-left rounded-xl border p-4 transition-all cursor-pointer flex items-center gap-3 ${
                    isActive
                      ? 'border-indigo-600 bg-slate-900 text-white dark:bg-indigo-600 dark:border-indigo-500 shadow-sm'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <span
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      isActive
                        ? 'bg-white/15 text-white'
                        : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-indigo-600 dark:text-indigo-400'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="font-display text-xs sm:text-sm font-bold leading-snug">
                    {isEn ? bp.tabEn : bp.tabVi}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Blueprint Banner + Interactive Module Grid + Sticky Configurator */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 space-y-5">
              {/* Industry Overview & Benchmarks */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-5 sm:p-6 space-y-4">
                <div className="space-y-1.5">
                  <h3 className="font-display text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                    {isEn ? activeBlueprint.headlineEn : activeBlueprint.headlineVi}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {isEn ? activeBlueprint.summaryEn : activeBlueprint.summaryVi}
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-200/80 dark:border-slate-800">
                  {activeBlueprint.metrics.map((m) => (
                    <div key={m.value}>
                      <div className="font-display font-mono-num tabular-nums text-lg sm:text-2xl font-extrabold text-indigo-600 dark:text-indigo-400">
                        {m.value}
                      </div>
                      <div className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
                        {isEn ? m.labelEn : m.labelVi}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Selectable Capability Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {activeBlueprint.modules.map((mod) => {
                  const active = selectedModuleIds.includes(mod.id);
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => toggleModule(mod.id)}
                      className={`text-left rounded-2xl border p-4 transition-all cursor-pointer space-y-2 ${
                        active
                          ? 'border-indigo-500 bg-indigo-50/45 dark:bg-indigo-950/30'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <span className="font-display text-sm font-bold text-slate-900 dark:text-white leading-snug">
                          {isEn ? mod.nameEn : mod.nameVi}
                        </span>
                        <span
                          className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                            active
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-slate-300 dark:border-slate-700'
                          }`}
                        >
                          {active && <Check className="w-3.5 h-3.5" />}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {isEn ? mod.outcomeEn : mod.outcomeVi}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right: Live NEXO Workspace Configurator */}
            <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900 p-5 space-y-4 lg:sticky lg:top-24">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  {isEn ? 'Workspace Blueprint' : 'Cấu hình Không gian NEXO'}
                </span>
                <span className="font-mono-num text-xs font-bold text-slate-500">
                  {blueprintRecommendation.picked.length} {isEn ? 'modules' : 'phân hệ'}
                </span>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-4 space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <div className="text-[11px] text-slate-500">
                      {isEn ? 'Recommended edition' : 'Phiên bản khuyến nghị'}
                    </div>
                    <div className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                      {blueprintRecommendation.planLabel}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-slate-500">
                      {isEn ? 'Est. Go-Live' : 'Triển khai dự kiến'}
                    </div>
                    <div className="font-mono-num text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      {blueprintRecommendation.goLiveDays}
                    </div>
                  </div>
                </div>

                {blueprintRecommendation.moduleNames.length > 0 ? (
                  <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                    {blueprintRecommendation.moduleNames.slice(0, 5).map((name) => (
                      <div
                        key={name}
                        className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span className="leading-snug">{name}</span>
                      </div>
                    ))}
                    {blueprintRecommendation.moduleNames.length > 5 && (
                      <div className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 pl-5">
                        +{blueprintRecommendation.moduleNames.length - 5}{' '}
                        {isEn ? 'more modules included' : 'phân hệ khác đã chọn'}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 pt-1">
                    {isEn
                      ? 'Select one or more modules on the left to tailor your NEXO trial.'
                      : 'Chọn ít nhất 1 phân hệ bên trái để dựng sẵn không gian mẫu NEXO.'}
                  </p>
                )}
              </div>

              {builderSuccessCode ? (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 p-4 text-xs text-emerald-800 dark:text-emerald-200 space-y-1">
                  <div className="font-bold">
                    {isEn
                      ? `NEXO Sandbox ${builderSuccessCode} initialized!`
                      : `Đã khởi tạo không gian NEXO ${builderSuccessCode}!`}
                  </div>
                  <p>
                    {isEn
                      ? 'Your selected industry modules are saved on nexoerp.asia for 14-day evaluation.'
                      : 'Cấu hình ngành nghề và các phân hệ bạn chọn đã được lưu sẵn cho 14 ngày dùng thử.'}
                  </p>
                </div>
              ) : (
                <form onSubmit={handleBlueprintTrialSubmit} className="space-y-2.5">
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      required
                      value={builderEmail}
                      onChange={(e) => setBuilderEmail(e.target.value)}
                      placeholder={
                        isEn
                          ? 'Work email to launch NEXO trial...'
                          : 'Nhập email doanh nghiệp để mở bản dùng thử...'
                      }
                      className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  {builderError && <div className="text-xs text-rose-600">{builderError}</div>}
                  <button
                    type="submit"
                    disabled={builderSubmitting}
                    className="w-full h-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {builderSubmitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ArrowRight className="w-4 h-4" />
                    )}
                    <span>
                      {isEn
                        ? `Launch ${blueprintRecommendation.planLabel} Sandbox`
                        : `Dựng không gian ${blueprintRecommendation.planLabel}`}
                    </span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: NEXO COMMAND CENTER — LIVE OPERATIONAL CONTROL TOWER */}
      <section className="py-16 lg:py-24 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="max-w-3xl space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-[0.14em] text-indigo-600 dark:text-indigo-400">
              {isEn ? 'NEXO Command Center' : 'Tháp Điều hành Tức thời · NEXO Command'}
            </div>
            <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
              {isEn
                ? 'From live branch anomalies to approved execution in a single control tower.'
                : 'Phát hiện sớm biến động toàn chuỗi — ra quyết định và thực thi lệnh ngay trên một màn hình.'}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              {isEn
                ? 'NEXO connects bin inventory, POS terminals, B2B dealer orders, and TT200 ledgers into one live operational board so directors can act immediately instead of waiting for month-end reports.'
                : 'NEXO liên thông tồn kho từng ô kệ, quầy thu ngân POS, đơn sỉ đại lý và sổ cái TT200 vào một bảng điều phối trung tâm, giúp quản lý xử lý sự vụ ngay trong ngày thay vì đợi báo cáo cuối tháng.'}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            {/* Control Tower Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
              <div className="flex flex-wrap items-center gap-1">
                {CONTROL_TOWER_CONSOLES.map((cs) => (
                  <button
                    key={cs.id}
                    type="button"
                    onClick={() => {
                      setActiveConsoleId(cs.id);
                      setConsoleFeedback('');
                    }}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      activeConsoleId === cs.id
                        ? 'bg-slate-900 dark:bg-indigo-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                    }`}
                  >
                    {isEn ? cs.tabEn : cs.tabVi}
                  </button>
                ))}
              </div>
              <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-mono-num text-slate-500 px-2">
                <Activity className="w-3.5 h-3.5 text-emerald-500" />
                <span>{isEn ? activeConsole.moduleTagEn : activeConsole.moduleTagVi}</span>
              </span>
            </div>

            <div className="p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left 8 cols: Live KPI Strip + Actionable Exception Card */}
              <div className="lg:col-span-8 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {activeConsole.kpis.map((kpi) => (
                    <div
                      key={kpi.value}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 px-4 py-3"
                    >
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {isEn ? kpi.labelEn : kpi.labelVi}
                      </div>
                      <div
                        className={`mt-1 font-display font-mono-num tabular-nums text-xl font-extrabold ${
                          kpi.tone === 'emerald'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : kpi.tone === 'amber'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-indigo-600 dark:text-indigo-400'
                        }`}
                      >
                        {kpi.value}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-indigo-200/90 dark:border-indigo-900/70 bg-indigo-50/40 dark:bg-indigo-950/25 p-5 space-y-4">
                  <div className="space-y-1.5">
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {isEn ? activeConsole.alertTitleEn : activeConsole.alertTitleVi}
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      {isEn ? activeConsole.alertDetailEn : activeConsole.alertDetailVi}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        setConsoleFeedback(
                          isEn ? activeConsole.feedbackEn : activeConsole.feedbackVi
                        )
                      }
                      className="h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                      <span>
                        {isEn ? activeConsole.primaryActionEn : activeConsole.primaryActionVi}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectPlanAndScroll('growth', 'saas')}
                      className="h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {isEn ? activeConsole.secondaryActionEn : activeConsole.secondaryActionVi}
                    </button>
                  </div>

                  {consoleFeedback && (
                    <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{consoleFeedback}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Right 4 cols: 3 NEXO Architecture Pillars */}
              <div className="lg:col-span-4 space-y-4 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 pt-5 lg:pt-0 lg:pl-6 text-xs">
                {[
                  {
                    icon: Database,
                    tVi: 'Một lõi dữ liệu hợp nhất (Single Source)',
                    tEn: 'Single Source of Operational Truth',
                    dVi: 'Mọi phiếu POS, Wave kho, đơn B2B và bút toán kế toán ghi chung một trục dữ liệu, triệt tiêu sai lệch đối chiếu.',
                    dEn: 'POS tickets, warehouse waves, B2B orders, and GL entries share one unified ledger.',
                  },
                  {
                    icon: Lock,
                    tVi: 'Kiểm soát theo hạn mức & Nhật ký Audit',
                    tEn: 'Threshold Governance & Audit Logs',
                    dVi: 'Mọi lệnh phê duyệt, khóa món 86’d hay xuất kho đều lưu vết người thực hiện và thời gian chính xác.',
                    dEn: 'Every approval, 86’d override, and stock dispatch is logged with user and timestamp.',
                  },
                  {
                    icon: Cpu,
                    tVi: 'Mở rộng liền mạch theo quy mô chuỗi',
                    tEn: 'Built to Scale Across Branches',
                    dVi: 'Thêm chi nhánh, kho vùng hoặc chủ hàng 3PL mới chỉ trong vài phút mà không cần dựng lại hệ thống.',
                    dEn: 'Onboard new stores, depots, or 3PL owners in minutes without re-architecting.',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.tVi} className="flex items-start gap-2.5">
                      <Icon className="w-4 h-4 text-indigo-600 dark:text-indigo-400 mt-0.5 shrink-0" />
                      <div>
                        <div className="font-bold text-slate-900 dark:text-white">
                          {isEn ? item.tEn : item.tVi}
                        </div>
                        <p className="text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                          {isEn ? item.dEn : item.dVi}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: 14-DAY GO-LIVE PLAYBOOK & 3-TIER NEXO INFRASTRUCTURE */}
      <section className="py-16 lg:py-24 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
          {/* Part A: 14-Day Guided Rollout */}
          <div className="space-y-6">
            <div className="max-w-3xl space-y-2">
              <div className="text-xs font-bold uppercase tracking-[0.14em] text-indigo-600 dark:text-indigo-400">
                {isEn ? 'Structured 14-Day Rollout' : 'Lộ trình Đưa vào Vận hành chuẩn 14 Ngày'}
              </div>
              <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
                {isEn
                  ? 'Go live cleanly without disrupting daily store or warehouse operations.'
                  : 'Chuyển đổi êm mượt từ Excel & phần mềm rời rạc mà không làm gián đoạn bán hàng.'}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {(isEn
                ? [
                    {
                      step: '01',
                      days: 'Days 1 – 3',
                      title: 'Master Data & Role Architecture',
                      desc: 'Import product SKUs, UOM rules, FEFO lot balances, customer/supplier lists, and configure 3-level branch permissions.',
                    },
                    {
                      step: '02',
                      days: 'Days 4 – 9',
                      title: 'Departmental Parallel Operations',
                      desc: 'Roll out POS/KDS at counters, Wave/Bin scanning at warehouses, and GPS routes for field sales with role-focused 30-minute training.',
                    },
                    {
                      step: '03',
                      days: 'Days 10 – 14',
                      title: 'Ledger Reconciliation & Executive Go-Live',
                      desc: 'Verify Decree 123 e-invoices, VietQR settlement, branch P&L dashboards, and hand over standard operating playbooks.',
                    },
                  ]
                : [
                    {
                      step: '01',
                      days: 'Ngày 1 – 3',
                      title: 'Chuẩn hóa Dữ liệu gốc & Phân quyền',
                      desc: 'Nạp danh mục SKU, quy đổi ĐVT, tồn đầu kỳ theo lô hạn FEFO, danh sách khách hàng/đại lý và cấu hình phân quyền 3 cấp theo chi nhánh.',
                    },
                    {
                      step: '02',
                      days: 'Ngày 4 – 9',
                      title: 'Vận hành Thực tế theo Phòng ban',
                      desc: 'Kích hoạt POS/KDS tại quầy, quét kệ Wave tại kho và tuyến GPS cho đội thị trường kèm hướng dẫn ngắn 30 phút cho từng vai trò.',
                    },
                    {
                      step: '03',
                      days: 'Ngày 10 – 14',
                      title: 'Đối soát Sổ cái & Bàn giao Toàn diện',
                      desc: 'Kiểm chứng hóa đơn điện tử ND123, đối soát VietQR, mở báo cáo Lãi lỗ P&L từng chi nhánh và bàn giao quy trình vận hành chuẩn.',
                    },
                  ]
              ).map((phase) => (
                <div
                  key={phase.step}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 p-6 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display font-mono-num text-2xl font-extrabold text-indigo-600 dark:text-indigo-400">
                      {phase.step}
                    </span>
                    <span className="px-2.5 py-1 rounded-md bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      {phase.days}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                    {phase.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {phase.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Part B: 3-Tier NEXO Deployment Infrastructure */}
          <div className="space-y-6">
            <div className="max-w-3xl space-y-2">
              <div className="text-xs font-bold uppercase tracking-[0.14em] text-indigo-600 dark:text-indigo-400">
                {isEn ? 'NEXO Infrastructure Editions' : '3 Tầng Hạ tầng Triển khai trên nexoerp.asia'}
              </div>
              <h3 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {isEn
                  ? 'Choose the hosting architecture that matches your scale and compliance policy.'
                  : 'Chọn mô hình hạ tầng tương thích hoàn hảo với quy mô chuỗi và chính sách dữ liệu.'}
              </h3>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Tier 1: Cloud Standard */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-2 text-indigo-600 dark:text-indigo-400 text-xs font-bold">
                    <Cloud className="w-4 h-4" />
                    <span>NEXO Cloud Standard</span>
                  </div>
                  <h4 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                    {isEn ? 'Instant multi-branch SaaS' : 'Khởi chạy nhanh toàn chuỗi'}
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {isEn
                      ? 'Ready in minutes on nexoerp.asia with zero server overhead, automatic feature releases, daily backups, and 99.9% target SLA (Dedicated contract).'
                      : 'Sẵn sàng ngay trên nexoerp.asia không cần đội IT vận hành máy chủ, tự động cập nhật tính năng, sao lưu định kỳ và mục tiêu SLA 99,9% (theo hợp đồng Cloud riêng).'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectPlanAndScroll('growth', 'saas')}
                  className="h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer self-start"
                >
                  <span>{isEn ? 'Start 14-Day Cloud Trial' : 'Dùng thử Cloud 14 ngày'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Tier 2: Dedicated Private Cloud */}
              <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900/80 bg-indigo-50/40 dark:bg-indigo-950/25 p-6 flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-2 text-indigo-700 dark:text-indigo-300 text-xs font-bold">
                    <Layers className="w-4 h-4" />
                    <span>NEXO Dedicated Cloud</span>
                  </div>
                  <h4 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                    {isEn ? 'Isolated cluster for large chains & 3PL' : 'Cụm máy chủ riêng cho chuỗi lớn & 3PL'}
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {isEn
                      ? 'Dedicated database & compute cluster with custom domain routing, ERP/bank/logistics API connectors, and 99.95% target SLA (signed contract).'
                      : 'Tách biệt hoàn toàn cơ sở dữ liệu và tài nguyên xử lý, gắn tên miền nội bộ, tích hợp API kế toán/ngân hàng/vận chuyển và mục tiêu SLA 99,95% (theo hợp đồng ký kết).'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectPlanAndScroll('enterprise', 'tailored')}
                  className="h-10 px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer self-start"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Request Dedicated Spec' : 'Nhận đề xuất Dedicated Cloud'}</span>
                </button>
              </div>

              {/* Tier 3: Enterprise On-Premise */}
              <div className="rounded-2xl border border-slate-900 dark:border-slate-700 bg-slate-900 text-white p-6 flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-2 text-emerald-400 text-xs font-bold">
                    <Server className="w-4 h-4" />
                    <span>NEXO Enterprise On-Premise</span>
                  </div>
                  <h4 className="font-display text-lg font-extrabold text-white">
                    {isEn ? 'Full data sovereignty & custom workflows' : 'Toàn quyền hạ tầng nội bộ & tùy biến sâu'}
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    {isEn
                      ? 'Deploy inside your corporate data center with bespoke approval workflows, multi-entity consolidation, and dedicated PDA/scale hardware bridges.'
                      : 'Triển khai trực tiếp trên trung tâm dữ liệu nội bộ của tập đoàn, tùy chỉnh quy trình phê duyệt, hợp nhất đa pháp nhân và tích hợp phần cứng chuyên dụng.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectPlanAndScroll('enterprise', 'tailored')}
                  className="h-10 px-4 rounded-xl bg-white text-slate-900 hover:bg-slate-100 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer self-start"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Schedule Architecture Review' : 'Đặt lịch Tư vấn Kiến trúc'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};

export default LandingGrowthUpgradeSections;
