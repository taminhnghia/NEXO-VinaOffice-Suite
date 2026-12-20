export type WikiRoleTag = 'all' | 'manager' | 'sales' | 'warehouse' | 'finance';

export interface WikiSection {
  id: string;
  heading: string;
  body: string[];
  steps?: Array<{
    title: string;
    detail: string;
  }>;
  callout?: {
    type: 'tip' | 'warning' | 'example';
    title: string;
    content: string;
  };
  table?: {
    headers: string[];
    rows: string[][];
  };
}

export interface WikiArticle {
  slug: string;
  categoryId: string;
  title: string;
  summary: string;
  readMinutes: number;
  roles: Array<Exclude<WikiRoleTag, 'all'>>;
  roleLabel: string;
  modulePath: string;
  keywords: string[];
  sections: WikiSection[];
  checklist?: string[];
}

export interface WikiCategory {
  id: string;
  index: string;
  title: string;
  description: string;
}

export const WIKI_CATEGORIES: WikiCategory[] = [
  {
    id: 'getting-started',
    index: '01',
    title: 'Bắt đầu nhanh',
    description: 'Khởi tạo tài khoản, phân quyền 3 cấp, phím tắt và cài đặt ứng dụng PWA.',
  },
  {
    id: 'crm-sales',
    index: '02',
    title: 'CRM & Bán hàng Đa kênh',
    description: 'Khách hàng 360°, chia số, hộp thư Zalo/Facebook, VoIP, báo giá ký số và RFM.',
  },
  {
    id: 'dms-b2b',
    index: '03',
    title: 'DMS Thị trường & Đại lý B2B',
    description: 'Check-in GPS, chụp trưng bày kệ hàng, tuyến giao vận, ký gửi và cổng sỉ.',
  },
  {
    id: 'pos-inventory',
    index: '04',
    title: 'POS Bán lẻ & Chuỗi Kho',
    description: 'Thu ngân quét camera, màn hình phụ, đa chi nhánh, lô hạn, seri và đóng gói.',
  },
  {
    id: 'internal-hrm',
    index: '05',
    title: 'Vận hành Nội bộ & Nhân sự',
    description: 'OKR, dự án, tách việc biên bản họp, phê duyệt đa cấp, SOP, chấm công QR và lương.',
  },
  {
    id: 'finance-tax',
    index: '06',
    title: 'Tài chính & Thuế ND123',
    description: 'Báo cáo lãi lỗ P&L, quét chứng từ, duyệt chi tiền mặt, công nợ và hóa đơn điện tử.',
  },
  {
    id: 'service-portals',
    index: '07',
    title: 'Dịch vụ & 10 Cổng Công khai',
    description: 'Thẻ liệu trình, điều phối KTV, bảo hành, bảo dưỡng định kỳ và 10 cổng trực tuyến.',
  },
  {
    id: 'utilities-ops',
    index: '08',
    title: 'Tiện ích Thực chiến & Bảo mật',
    description: 'Tạo đơn giọng nói, TV War-Room, chốt ngày, sao lưu, hiệu năng và nâng cấp phiên bản.',
  },
  {
    id: 'erp-master-ops',
    index: '09',
    title: 'NEXO ERP 37+ Phân hệ & Tác vụ 1 chạm',
    description: 'Trung tâm điều hành Alt+D, tra cứu 14 miền Alt+L, nhập Excel, Setup 5 phút và Production Zero.',
  },
  {
    id: 'vinaoffice-suite',
    index: '10',
    title: 'VinaOffice v1.9.0 & Đồng bộ 2 chiều',
    description: '73 công cụ 0đ, 4 Studio SME, Today Cockpit, Hợp đồng thông minh, Báo cáo 3-trong-1 và SSoT.',
  },
];

export const WIKI_ARTICLES: WikiArticle[] = [
  // 01. GETTING STARTED
  {
    slug: 'khoi-tao-he-thong',
    categoryId: 'getting-started',
    title: 'Khởi tạo hệ thống, Tài khoản Thành viên & Phân quyền 3 cấp',
    summary:
      'Hướng dẫn thiết lập tài khoản Quản trị viên lần đầu, cấp tài khoản cho nhân viên theo chi nhánh và bật chế độ giao diện theo vai trò.',
    readMinutes: 4,
    roles: ['manager'],
    roleLabel: 'Chủ doanh nghiệp · Quản trị viên',
    modulePath: 'Cài đặt → Tài khoản Thành viên & Phân quyền',
    keywords: ['đăng nhập', 'khởi tạo', 'phân quyền', 'admin', 'tài khoản nhân viên', 'vai trò'],
    sections: [
      {
        id: 'dang-nhap-lan-dau',
        heading: '1. Đăng nhập và khởi tạo Quản trị viên lần đầu',
        body: [
          'NEXO hỗ trợ hai phương thức đăng nhập song song: Tài khoản Thành viên nội bộ (hoạt động trên mọi tên miền và thiết bị) và đăng nhập nhanh bằng tài khoản Google.',
          'Khi mới khởi tạo doanh nghiệp, người đầu tiên tạo tài khoản Quản trị viên sẽ có toàn quyền thiết lập chi nhánh, cấp tài khoản cho nhân sự và cấu hình chính sách bảo mật.',
        ],
        steps: [
          {
            title: 'Mở màn hình Đăng nhập',
            detail: 'Từ trang giới thiệu NEXO, bấm nút "Đăng nhập" ở góc trên bên phải.',
          },
          {
            title: 'Chọn thẻ Thành viên NEXO hoặc Google',
            detail:
              'Nhập tên đăng nhập và mật khẩu đã cấp. Nếu là lần thiết lập đầu tiên, điền họ tên, tên đăng nhập và mật khẩu quản trị.',
          },
          {
            title: 'Thiết lập thông tin doanh nghiệp trong Cài đặt',
            detail:
              'Vào phân hệ Cài đặt để cập nhật tên công ty, mã số thuế, thông tin tài khoản ngân hàng tạo mã VietQR và danh sách chi nhánh.',
          },
        ],
      },
      {
        id: 'phan-quyen-3-cap',
        heading: '2. Cơ chế phân quyền 3 cấp và chế độ hiển thị theo vai trò',
        body: [
          'Để tránh nhân sự mới bị choáng ngợp bởi quá nhiều phân hệ và bảo vệ số liệu nhạy cảm như giá vốn hay báo cáo tổng, NEXO áp dụng phân quyền 3 cấp kết hợp bộ lọc chế độ làm việc ngay trên thanh bên trái.',
        ],
        table: {
          headers: ['Cấp độ quyền', 'Phạm vi truy cập', 'Ứng dụng thực tế'],
          rows: [
            [
              'Quản trị viên (Admin)',
              'Toàn bộ 6 trụ cột, cấu hình thuế ND123, sao lưu, nhật ký kiểm toán & cấp tài khoản',
              'Chủ doanh nghiệp, Giám đốc điều hành',
            ],
            [
              'Quản lý (Manager)',
              'Báo cáo doanh thu, phê duyệt đề xuất chi, phân bổ tuyến, chia số & chuyển chế độ xem thử Nhân viên',
              'Trưởng phòng kinh doanh, Quản lý chi nhánh, Kế toán trưởng',
            ],
            [
              'Nhân viên (Staff)',
              'Chỉ thấy khách hàng, tuyến DMS, đơn hàng và lịch nhắc thuộc phạm vi được giao; ẩn giá vốn nhập',
              'Sales tư vấn, Sales đi tuyến, Thu ngân, Thủ kho, Kỹ thuật viên',
            ],
          ],
        },
        callout: {
          type: 'tip',
          title: 'Mẹo gọn giao diện cho từng phòng ban',
          content:
            'Ở góc trên thanh bên trái có 4 chế độ nhanh: Tất cả · Bán hàng · Kho · Kế toán. Hãy chọn đúng chế độ của phòng ban mình để ẩn bớt các phân hệ không dùng tới.',
        },
      },
    ],
    checklist: [
      'Đã cập nhật tên công ty, hotline và số tài khoản ngân hàng nhận VietQR trong Cài đặt.',
      'Đã tạo danh sách tài khoản nhân viên và gán đúng cấp Quản lý hoặc Nhân viên.',
      'Đã bật xác thực 2 lớp (2FA) cho tài khoản Quản trị viên nếu cần bảo mật nâng cao.',
    ],
  },
  {
    slug: 'phim-tat-va-pwa',
    categoryId: 'getting-started',
    title: 'Phím tắt Ctrl+K, Cài ứng dụng PWA, Ngoại tuyến & Ẩn số liệu',
    summary:
      'Làm chủ các thao tác nhanh trên máy tính và điện thoại giúp nhân viên vận hành mượt mà ngay cả khi mạng cửa hàng chập chờn.',
    readMinutes: 3,
    roles: ['manager', 'sales', 'warehouse', 'finance'],
    roleLabel: 'Tất cả nhân sự',
    modulePath: 'Thanh công cụ trên cùng · Trình đơn di động',
    keywords: ['phím tắt', 'ctrl k', 'pwa', 'cài app', 'ngoại tuyến', 'offline', 'ẩn số liệu', 'khóa màn hình'],
    sections: [
      {
        id: 'phim-tat-nhanh',
        heading: '1. Bảng điều khiển lệnh nhanh (Ctrl + K)',
        body: [
          'Ở bất kỳ màn hình nào trong NEXO, bạn có thể nhấn tổ hợp phím Ctrl + K (hoặc Cmd + K trên macOS) để mở bảng tìm kiếm và điều hướng tức thì mà không cần rê chuột.',
        ],
        table: {
          headers: ['Thao tác / Nút', 'Chức năng', 'Khi nào nên dùng'],
          rows: [
            ['Ctrl + K (hoặc Cmd + K)', 'Mở bảng tìm nhanh phân hệ, khách hàng & tác vụ', 'Chuyển nhanh giữa POS, Đơn hàng, Kho, Báo cáo'],
            ['Nút Ẩn số liệu (Biểu tượng Mắt)', 'Làm mờ toàn bộ con số doanh thu, lãi lỗ & công nợ', 'Khi ngồi quán cà phê, gặp đối tác hoặc chia sẻ màn hình'],
            ['Nút Khóa màn hình', 'Khóa nhanh phiên làm việc trên quầy thu ngân/văn phòng', 'Khi rời khỏi bàn máy tính trong giây lát'],
            ['Bản tin Chốt ngày', 'Tổng hợp nhanh doanh thu, đơn mới, tồn quỹ cuối ca', 'Xem nhanh lúc 20:00 — 21:00 mỗi tối'],
          ],
        },
      },
      {
        id: 'cai-dat-pwa',
        heading: '2. Cài đặt NEXO như ứng dụng di động (PWA) & Chế độ Ngoại tuyến',
        body: [
          'NEXO được tối ưu để cài đặt trực tiếp lên màn hình chính điện thoại Android, iPhone và máy tính bảng POS mà không cần qua kho ứng dụng.',
        ],
        steps: [
          {
            title: 'Trên iPhone / iPad (Safari)',
            detail: 'Mở địa chỉ NEXO → bấm biểu tượng Chia sẻ ở cạnh dưới → chọn "Thêm vào Màn hình chính" → bấm Thêm.',
          },
          {
            title: 'Trên Android / Máy tính (Chrome, Edge)',
            detail: 'Bấm nút "Cài đặt ứng dụng" hiển thị trên thanh công cụ NEXO hoặc chọn "Cài đặt ứng dụng" trong trình đơn trình duyệt.',
          },
          {
            title: 'Sử dụng khi mất mạng Wi-Fi',
            detail:
              'Khi đường truyền bị gián đoạn, dải thông báo ngoại tuyến sẽ hiển thị rõ ràng. Các thao tác xem dữ liệu đệm và ghi nhận tác vụ vẫn tiếp tục và tự đồng bộ khi có mạng trở lại.',
          },
        ],
      },
    ],
  },

  // 02. CRM & SALES
  {
    slug: 'khach-hang-360-va-chia-so',
    categoryId: 'crm-sales',
    title: 'Quản lý Khách hàng 360°, Chấm điểm, Chống trùng & Chia số tự động',
    summary:
      'Chuẩn hóa phễu bán hàng, ngăn chặn trùng số điện thoại và phân bổ khách tiềm năng công bằng cho từng nhân viên kinh doanh.',
    readMinutes: 5,
    roles: ['manager', 'sales'],
    roleLabel: 'Kinh doanh · Trưởng phòng Sales',
    modulePath: 'Khách hàng (Leads) → Chấm điểm & Chia số · Lọc trùng',
    keywords: ['crm', 'khách hàng', 'lead', 'chia số', 'chống trùng', 'chấm điểm', '360'],
    sections: [
      {
        id: 'ho-so-360',
        heading: '1. Xem Hồ sơ Khách hàng 360°',
        body: [
          'Bấm vào bất kỳ tên khách hàng nào trong danh sách để mở ngăn kéo Hồ sơ 360°. Tại đây bạn nắm trọn lịch sử mua hàng, tổng chi tiêu, hạng thành viên, công nợ hiện tại, ghi chú tư vấn và lịch nhắc sắp tới mà không phải chuyển nhiều trang.',
        ],
      },
      {
        id: 'loc-trung-va-chia-so',
        heading: '2. Quy trình lọc trùng số & chia số tự động',
        body: [
          'Hệ thống tự động chuẩn hóa đầu số di động Việt Nam (nhận diện nhà mạng và loại bỏ khoảng trắng/ký tự lạ) để phát hiện ngay khách đã có nhân viên chăm sóc.',
        ],
        steps: [
          {
            title: 'Chạy công cụ Gộp trùng khách hàng',
            detail: 'Tại màn hình Khách hàng, bấm "Lọc trùng" để rà soát các hồ sơ cùng số điện thoại và gộp lịch sử về một hồ sơ gốc.',
          },
          {
            title: 'Thiết lập luật Chia số (Routing)',
            detail: 'Mở mục Chấm điểm & Chia số, chọn phương thức chia xoay vòng theo đội ngũ hoặc chia theo nguồn kênh (Zalo, Facebook, Form Web).',
          },
          {
            title: 'Cập nhật trạng thái phễu & lý do từ chối',
            detail: 'Mỗi lần gọi tư vấn, cập nhật ngay trạng thái phễu để Quản lý nhìn rõ tỷ lệ chuyển đổi theo từng bước.',
          },
        ],
        callout: {
          type: 'example',
          title: 'Quy tắc chấm điểm tiềm năng (Lead Scoring)',
          content:
            'Khách để lại nhu cầu cụ thể + có số điện thoại hợp lệ + tương tác lại trong 24 giờ sẽ tự động đạt mức điểm cao (từ 80 điểm trở lên) để đội Sales ưu tiên gọi trước.',
        },
      },
    ],
    checklist: [
      'Luôn chuẩn hóa số điện thoại khi nhập danh sách khách từ Excel.',
      'Gắn nguồn kênh rõ ràng (Facebook, Zalo, Giới thiệu, DMS) để cuối tháng đo hiệu quả quảng cáo chính xác.',
    ],
  },
  {
    slug: 'hop-thu-da-kenh-va-voip',
    categoryId: 'crm-sales',
    title: 'Hộp thư Đa kênh Zalo/Facebook, Livestream & Tổng đài VoIP QA',
    summary:
      'Gom toàn bộ hội thoại tư vấn về một màn hình chung, chốt đơn nhanh trong phiên livestream và kiểm soát chất lượng cuộc gọi bán hàng.',
    readMinutes: 4,
    roles: ['sales', 'manager'],
    roleLabel: 'Tư vấn đa kênh · Quản lý Sales',
    modulePath: 'Hộp thư Đa kênh · Chiến dịch → Livestream & VoIP QA',
    keywords: ['zalo', 'facebook', 'inbox', 'hộp thư', 'livestream', 'voip', 'tổng đài', 'cuộc gọi'],
    sections: [
      {
        id: 'hop-thu-hop-nhat',
        heading: '1. Xử lý hội thoại & tạo đơn trực tiếp trong Hộp thư Đa kênh',
        body: [
          'Thay vì chuyển qua lại giữa nhiều điện thoại và tài khoản cá nhân, đội ngũ CSKH xử lý toàn bộ tin nhắn đến tại màn hình Hộp thư Đa kênh, dùng sẵn mẫu câu trả lời nhanh (Smart Snippets) và tạo đơn hàng ngay ở cột bên phải.',
        ],
        steps: [
          {
            title: 'Lọc hội thoại chưa phản hồi',
            detail: 'Chọn bộ lọc "Chưa đọc" hoặc lọc theo kênh Zalo / Facebook để ưu tiên trả lời dưới 2 phút.',
          },
          {
            title: 'Dùng thư viện Kịch bản xử lý từ chối',
            detail: 'Khi khách chê giá cao hoặc phân vân, mở hộp Kịch bản tư vấn để chọn mẫu phản hồi đã được kiểm chứng tỷ lệ chốt cao.',
          },
          {
            title: 'Tạo đơn & gửi mã VietQR ngay trong khung chat',
            detail: 'Bấm "Tạo đơn nhanh", chọn sản phẩm và gửi liên kết xác nhận kèm mã VietQR để khách chuyển khoản ngay.',
          },
        ],
      },
      {
        id: 'livestream-va-voip',
        heading: '2. Phiên chốt đơn Livestream & Kiểm soát cuộc gọi VoIP',
        body: [
          'Trong khung giờ phát trực tiếp, mở phân hệ Phiên Livestream để ghi nhận mã sản phẩm, bình luận đặt hàng và tự gom nhiều món cùng một khách thành một đơn duy nhất.',
          'Với đội telesale, phân hệ VoIP QA lưu lại thời lượng, lịch sử cuộc gọi và chấm điểm chất lượng tư vấn giúp trưởng nhóm huấn luyện sát thực tế.',
        ],
      },
    ],
  },
  {
    slug: 'bao-gia-ky-so-va-rfm',
    categoryId: 'crm-sales',
    title: 'Báo giá Ký số, Automation RFM, Voucher & Hoa hồng Cộng tác viên',
    summary:
      'Tăng tốc tỷ lệ ký đơn B2B bằng báo giá ký số online, khai thác lại tệp khách cũ theo mô hình RFM và mở rộng kênh bán qua đội ngũ CTV.',
    readMinutes: 5,
    roles: ['sales', 'manager'],
    roleLabel: 'Kinh doanh · Marketing · Quản lý',
    modulePath: 'Đơn hàng → Báo giá · Chiến dịch → Automation & CTV',
    keywords: ['báo giá', 'ký số', 'hợp đồng', 'rfm', 'voucher', 'cộng tác viên', 'hoa hồng', 'roas'],
    sections: [
      {
        id: 'tao-bao-gia-ky-so',
        heading: '1. Gửi Báo giá & Hợp đồng Ký số trực tuyến',
        body: [
          'Thay vì xuất file PDF rồi chờ khách in ra ký đóng dấu, NEXO tạo một liên kết báo giá riêng có thể ký tay trực tiếp trên màn hình điện thoại.',
        ],
        steps: [
          {
            title: 'Lập báo giá từ hồ sơ khách hoặc phân hệ Báo giá',
            detail: 'Chọn danh sách sản phẩm, thuế VAT, điều khoản giao hàng và thời hạn hiệu lực báo giá.',
          },
          {
            title: 'Chép liên kết gửi khách qua Zalo / Email',
            detail: 'Khách mở link, xem rõ từng hạng mục, nhập tên người xác nhận và ký trực tiếp bằng ngón tay.',
          },
          {
            title: 'Tự động chuyển sang Đơn hàng',
            detail: 'Ngay khi khách hoàn tất ký, hệ thống thông báo về NEXO và cho phép chuyển sang đơn chính thức chỉ với 1 chạm.',
          },
        ],
      },
      {
        id: 'rfm-va-ctv',
        heading: '2. Radar giữ chân RFM, Tạo ảnh Voucher & Tính hoa hồng CTV',
        body: [
          'Phân hệ RFM tự động phân nhóm khách thành: Khách VIP, Khách có nguy cơ rời bỏ, Khách ngủ đông và Khách sắp sinh nhật để gửi ưu đãi đúng thời điểm.',
          'Bạn có thể dùng Studio Tạo ảnh Voucher để xuất nhanh ảnh mã giảm giá gửi khách, đồng thời cấp mã giới thiệu riêng cho từng Cộng tác viên — mỗi đơn phát sinh qua mã sẽ tự tính hoa hồng minh bạch.',
        ],
      },
    ],
  },

  // 03. DMS & B2B
  {
    slug: 'dms-check-in-gps',
    categoryId: 'dms-b2b',
    title: 'DMS Thị trường: Check-in GPS Điểm bán, Chụp trưng bày & Quét kệ',
    summary:
      'Hướng dẫn nhân viên kinh doanh thị trường thực hiện quy trình viếng thăm đại lý chuẩn trên điện thoại và cách quản lý giám sát tuyến.',
    readMinutes: 5,
    roles: ['sales', 'manager'],
    roleLabel: 'Sales thị trường DMS · Giám sát tuyến',
    modulePath: 'Vận hành & DMS → Viếng thăm GPS · Camera Quét kệ',
    keywords: ['dms', 'gps', 'check-in', 'viếng thăm', 'điểm bán', 'trưng bày', 'quét kệ', 'thị trường'],
    sections: [
      {
        id: 'quy-trinh-vieng-tham',
        heading: '1. Quy trình 4 bước viếng thăm điểm bán chuẩn trên di động',
        body: [
          'Nhân viên kinh doanh ngoài tuyến chỉ cần mở NEXO trên điện thoại (hoặc ứng dụng PWA đã cài) để thực hiện trọn vẹn ca đi tuyến mà không cần sổ ghi chép.',
        ],
        steps: [
          {
            title: 'Bước 1: Check-in tọa độ GPS tại điểm bán',
            detail: 'Mở danh sách đại lý thuộc tuyến hôm nay, bấm "Check-in GPS". Hệ thống ghi nhận tọa độ thực tế và khoảng cách lệch so với địa chỉ điểm bán.',
          },
          {
            title: 'Bước 2: Chụp ảnh trưng bày & Quét kiểm kệ hàng',
            detail: 'Chụp ảnh kệ trưng bày POSM có đóng dấu thời gian thực, hoặc dùng Camera Quét kệ để ghi nhận nhanh mã hàng đang thiếu tại đại lý.',
          },
          {
            title: 'Bước 3: Lên đơn sỉ bổ sung ngay tại chỗ',
            detail: 'Chọn sản phẩm đặt thêm theo đúng bảng giá chiết khấu của đại lý. Đơn hàng lập tức truyền về kho tổng xử lý.',
          },
          {
            title: 'Bước 4: Ghi chú & Check-out chuyển sang điểm tiếp theo',
            detail: 'Cập nhật ghi chú phản hồi của chủ cửa hàng hoặc lịch thu công nợ, sau đó bấm Check-out để hệ thống tính thời lượng viếng thăm.',
          },
        ],
        callout: {
          type: 'warning',
          title: 'Lưu ý cấp quyền Vị trí (GPS) và Máy ảnh',
          content:
            'Lần đầu mở tính năng Check-in GPS trên điện thoại, hãy bấm "Cho phép" quyền truy cập vị trí và camera để hệ thống xác thực đúng tọa độ điểm bán.',
        },
      },
    ],
    checklist: [
      'Đã gán đúng tọa độ địa chỉ cho từng đại lý / điểm bán trong danh mục đối tác.',
      'Nhân viên đi tuyến đã cài NEXO ra màn hình chính điện thoại để thao tác nhanh một tay.',
    ],
  },
  {
    slug: 'tuyen-giao-va-dai-ly-b2b',
    categoryId: 'dms-b2b',
    title: 'Lộ trình Giao hàng, Hàng Ký gửi & Cổng Đặt sỉ Đại lý B2B',
    summary:
      'Quản lý bảng giá sỉ đa cấp, mô phỏng biên lợi nhuận đại lý, kiểm soát hàng ký gửi và cấp đường link cho đại lý tự đặt hàng 24/7.',
    readMinutes: 4,
    roles: ['manager', 'sales', 'warehouse'],
    roleLabel: 'Quản lý phân phối · Kho vận · Sales B2B',
    modulePath: 'Vận hành & DMS → Tuyến giao hàng · Đại lý B2B · Ký gửi',
    keywords: ['đại lý', 'npp', 'b2b', 'cổng sỉ', 'ký gửi', 'lộ trình giao hàng', 'chiết khấu'],
    sections: [
      {
        id: 'bang-gia-va-cong-b2b',
        heading: '1. Thiết lập Bảng giá Sỉ & Cổng Tự đặt hàng cho Đại lý',
        body: [
          'Doanh nghiệp có nhiều cấp đại lý (Cấp 1, Cấp 2, Siêu thị, Cộng tác viên) có thể tạo bảng giá chiết khấu riêng và dùng Công cụ mô phỏng biên lợi nhuận để kiểm tra lãi ròng trước khi ban hành chính sách.',
        ],
        steps: [
          {
            title: 'Tạo hồ sơ Đại lý & gán mức chiết khấu',
            detail: 'Vào mục Đối tác sỉ B2B, tạo mã đại lý (ví dụ: DL-HOANGGIA), thiết lập hạn mức công nợ tối đa và bảng giá áp dụng.',
          },
          {
            title: 'Gửi liên kết Cổng đặt sỉ riêng cho đại lý',
            detail: 'Chép đường dẫn ?b2b=MA_DAI_LY gửi cho chủ đại lý. Khi mở link, đại lý thấy đúng giá sỉ riêng và có thể tự lên đơn cả buổi tối hoặc cuối tuần.',
          },
          {
            title: 'Phân tuyến giao hàng & theo dõi hàng ký gửi',
            detail: 'Gom các đơn đã duyệt vào Lộ trình giao hàng theo khu vực; các mặt hàng giao ký gửi được theo dõi riêng số lượng đã bán — còn tồn tại điểm đại lý.',
          },
        ],
      },
    ],
  },

  // 04. POS & INVENTORY
  {
    slug: 'pos-camera-va-man-hinh-phu',
    categoryId: 'pos-inventory',
    title: 'Bán hàng Quầy POS 15 giây, Quét Camera, Đổi trả & Màn hình Phụ',
    summary:
      'Hướng dẫn thu ngân bán hàng nhanh tại quầy, quét mã vạch không cần máy quét rời, tạo mã VietQR tự động và bật màn hình phụ quay ra phía khách.',
    readMinutes: 4,
    roles: ['sales', 'warehouse'],
    roleLabel: 'Thu ngân · Nhân viên cửa hàng',
    modulePath: 'Quầy POS Bán lẻ',
    keywords: ['pos', 'bán tại quầy', 'quét mã vạch', 'camera', 'vietqr', 'đổi trả', 'màn hình phụ', 'kết ca'],
    sections: [
      {
        id: 'ban-nhanh-tai-quay',
        heading: '1. Quy trình tính tiền nhanh 4 bước tại quầy POS',
        body: [
          'Màn hình POS của NEXO được tối ưu cho cả máy tính để bàn, máy tính bảng cảm ứng và điện thoại di động.',
        ],
        steps: [
          {
            title: 'Thêm sản phẩm vào giỏ',
            detail: 'Gõ tên/mã SKU, bấm chọn nhanh trên lưới sản phẩm hoặc bấm biểu tượng Camera để quét trực tiếp mã vạch trên bao bì.',
          },
          {
            title: 'Gắn khách hàng & áp dụng ưu đãi',
            detail: 'Nhập số điện thoại khách để tự cộng điểm thành viên, áp dụng voucher hoặc chọn thu cọc cho đơn đặt trước.',
          },
          {
            title: 'Thanh toán tiền mặt hoặc VietQR động',
            detail: 'Chọn phương thức thanh toán. Nếu chọn chuyển khoản, NEXO tự tạo mã VietQR chuẩn xác số tiền và mã đơn để khách quét trong 3 giây.',
          },
          {
            title: 'In hóa đơn nhiệt & kết ca cuối ngày',
            detail: 'Bấm hoàn tất để tự động trừ tồn kho chi nhánh. Cuối ca, mở "Kết ca thu ngân" để đối chiếu tiền mặt thực đếm với sổ quỹ.',
          },
        ],
      },
      {
        id: 'man-hinh-phu-va-doi-tra',
        heading: '2. Mở Màn hình Phụ cho Khách & Xử lý Đổi trả hàng',
        body: [
          'Để tăng tính minh bạch tại quầy, hãy mở đường dẫn ?display=customer trên một máy tính bảng phụ quay về phía khách hàng. Mọi sản phẩm thu ngân quét sẽ hiện trực tiếp kèm tổng tiền và mã VietQR.',
          'Khi khách cần đổi cỡ/đổi mẫu hoặc trả hàng, bấm nút "Đổi trả POS" ngay tại quầy để hoàn tồn kho tự động và bù trừ chênh lệch tiền chính xác.',
        ],
      },
    ],
  },
  {
    slug: 'da-chi-nhanh-va-luan-chuyen-kho',
    categoryId: 'pos-inventory',
    title: 'Quản lý Đa chi nhánh, Luân chuyển Kho, Lô hạn & Số Seri',
    summary:
      'Điều hành tồn kho nhiều cửa hàng, lập phiếu chuyển kho hai đầu, kiểm soát cận hạn sử dụng và lên kế hoạch xả hàng tồn chậm.',
    readMinutes: 5,
    roles: ['warehouse', 'manager'],
    roleLabel: 'Thủ kho · Quản lý chuỗi',
    modulePath: 'Kho hàng (Inventory) · Vận hành → Đa chi nhánh',
    keywords: ['kho', 'đa chi nhánh', 'luân chuyển kho', 'lô hạn', 'hsd', 'seri', 'imei', 'tồn chậm', 'kiểm kê'],
    sections: [
      {
        id: 'luan-chuyen-kho',
        heading: '1. Lập phiếu Luân chuyển hàng giữa các Chi nhánh',
        body: [
          'Khi một cửa hàng bán chạy bị hết mẫu trong khi kho tổng hoặc chi nhánh khác còn dư, hãy dùng phiếu Luân chuyển kho hai đầu thay vì tự chỉnh tay số tồn.',
        ],
        steps: [
          {
            title: 'Tạo phiếu chuyển kho tại phân hệ Đa chi nhánh',
            detail: 'Chọn Kho xuất, Kho nhận, danh sách sản phẩm và số lượng điều chuyển.',
          },
          {
            title: 'Xác nhận xuất hàng (Đang vận chuyển)',
            detail: 'Kho xuất kiểm đếm và xác nhận giao cho xe vận chuyển; số lượng tồn tạm thời chuyển sang trạng thái đang đi đường.',
          },
          {
            title: 'Kho nhận xác nhận nhập kho',
            detail: 'Khi hàng đến nơi, thủ kho chi nhánh nhận đối chiếu thực tế và bấm "Đã nhận đủ" để tự động cộng tồn vào kho nhận.',
          },
        ],
      },
      {
        id: 'lo-han-seri-va-ton-cham',
        heading: '2. Kiểm soát Lô hạn sử dụng, Số Seri & Giải phóng vốn tồn chậm',
        body: [
          'Ngành mỹ phẩm, thực phẩm chức năng theo dõi chặt theo Lô/HSD để tự động cảnh báo hàng còn dưới 60 ngày hết hạn. Ngành điện tử, máy móc gắn Số Seri/IMEI cho từng máy khi xuất bán để tra cứu bảo hành chính xác.',
          'Định kỳ hằng tháng, mở mục "Hàng tồn chậm" để hệ thống chỉ ra các mã hàng nằm kho lâu ngày, số vốn đang bị đọng và tạo nhanh Combo xả hàng.',
        ],
      },
    ],
  },
  {
    slug: 'dong-goi-van-don-va-nha-cung-cap',
    categoryId: 'pos-inventory',
    title: 'Đóng gói Vận đơn, Biên bản Bàn giao & Đơn mua Nhà cung cấp (PO)',
    summary:
      'Giảm nhầm lẫn khi đóng đơn giao đi tỉnh, tạo biên bản bàn giao có chữ ký bưu tá và chủ động đặt nhập hàng trước khi đứt kho.',
    readMinutes: 4,
    roles: ['warehouse', 'manager'],
    roleLabel: 'Đóng gói · Kho vận · Mua hàng',
    modulePath: 'Kho hàng → Đóng gói & Bàn giao · Nhà cung cấp & PO',
    keywords: ['đóng gói', 'vận đơn', 'bàn giao', 'bưu tá', 'nhà cung cấp', 'po', 'nhập hàng', 'dự báo hết hàng'],
    sections: [
      {
        id: 'dong-goi-ban-giao',
        heading: '1. Kiểm đếm Đóng gói & Bàn giao Đơn vị Vận chuyển',
        body: [
          'Bộ phận đóng hàng mở Phiên đóng gói, quét mã từng sản phẩm vào kiện để đảm bảo không thiếu hàng hay nhầm phân loại, sau đó in phiếu giao vận.',
          'Cuối buổi khi bưu tá tới lấy hàng, gom toàn bộ mã vận đơn thành một Biên bản bàn giao (Handover Manifest) để hai bên ký xác nhận làm căn cứ đối soát khiếu nại vận chuyển.',
        ],
      },
      {
        id: 'du-bao-va-po',
        heading: '2. Dự báo hết hàng & Lập đơn đặt mua Nhà cung cấp (PO)',
        body: [
          'Dựa trên tốc độ bán ra 30 ngày gần nhất, mục Dự báo hết hàng (Stockout Forecast) tính rõ từng sản phẩm còn đủ bán bao nhiêu ngày. Khi sắp chạm ngưỡng an toàn, lập ngay Đơn đặt mua (PO) gửi nhà cung cấp và tự động ghi nhận công nợ phải trả khi hàng về kho.',
        ],
      },
    ],
  },

  // 05. INTERNAL OPERATIONS & HRM
  {
    slug: 'okr-du-an-va-sop',
    categoryId: 'internal-hrm',
    title: 'Cây mục tiêu OKR, Quản lý Dự án, Tách việc Biên bản họp & SOP',
    summary:
      'Thiết lập mục tiêu thống nhất từ lãnh đạo tới từng cá nhân, biến biên bản họp thành đầu việc cụ thể và chuẩn hóa quy trình phòng ban.',
    readMinutes: 5,
    roles: ['manager', 'sales', 'warehouse', 'finance'],
    roleLabel: 'Toàn bộ doanh nghiệp · Quản lý phòng ban',
    modulePath: 'Công việc & Nhắc lịch · Vận hành → OKR, Dự án & SOP',
    keywords: ['okr', 'kpi', 'dự án', 'công việc', 'biên bản họp', 'sop', 'quy trình', 'nhắc giọng nói'],
    sections: [
      {
        id: 'cay-muc-tieu-okr',
        heading: '1. Triển khai Cây mục tiêu OKR theo quý',
        body: [
          'Ban giám đốc thiết lập mục tiêu cấp công ty (ví dụ: Đạt doanh thu 5 tỷ trong Quý 3 và mở thêm 30 đại lý mới), sau đó phân rã xuống mục tiêu của từng phòng ban và nhân sự. Thanh tiến độ tự động cập nhật để mọi người thấy rõ đóng góp của mình mỗi tuần.',
        ],
      },
      {
        id: 'tach-viec-bien-ban-hop',
        heading: '2. Tách đầu việc tự động từ Biên bản họp & Đọc nhắc giọng nói',
        body: [
          'Sau mỗi buổi họp giao ban hoặc trao đổi nhóm, bạn không cần ngồi nhập tay từng đầu việc một.',
        ],
        steps: [
          {
            title: 'Mở khung Tách đầu việc từ Biên bản họp',
            detail: 'Tại phân hệ Lịch nhắc & Công việc, dán toàn bộ nội dung tóm tắt cuộc họp hoặc đoạn tin nhắn giao việc.',
          },
          {
            title: 'Kiểm tra danh sách việc được rút trích',
            detail: 'Hệ thống tự bóc tách từng đầu việc, người phụ trách và hạn hoàn thành để bạn rà soát và lưu đồng loạt vào lịch.',
          },
          {
            title: 'Bật nhắc việc bằng giọng nói tiếng Việt',
            detail: 'Bấm "Đọc các việc sắp tới" để hệ thống phát giọng nói nhắc những việc ưu tiên cần xử lý ngay trong ngày.',
          },
        ],
      },
      {
        id: 'thu-vien-sop',
        heading: '3. Xây dựng Thư viện Quy trình chuẩn SOP',
        body: [
          'Mọi quy trình lặp lại (Quy trình mở ca cửa hàng, Quy trình tiếp nhận bảo hành, Quy trình duyệt xuất kho) nên được lưu thành danh sách kiểm tra trong phân hệ SOP để nhân sự mới làm đúng chuẩn ngay từ ngày đầu.',
        ],
      },
    ],
  },
  {
    slug: 'phe-duyet-noi-bo-va-tai-san',
    categoryId: 'internal-hrm',
    title: 'Đề xuất Phê duyệt đa cấp, Truyền thông Nội bộ & Tài sản cố định',
    summary:
      'Số hóa toàn bộ giấy tờ xin nghỉ phép, tạm ứng, mua sắm trang thiết bị và theo dõi lịch sử bàn giao tài sản công ty.',
    readMinutes: 4,
    roles: ['manager', 'finance', 'sales'],
    roleLabel: 'Tất cả nhân sự · Hành chính nhân sự',
    modulePath: 'Vận hành Nội bộ → Đề xuất & Phê duyệt · Tài sản',
    keywords: ['phê duyệt', 'đề xuất', 'nghỉ phép', 'tạm ứng', 'tài sản', 'nội bộ', 'truyền thông'],
    sections: [
      {
        id: 'luong-phe-duyet',
        heading: '1. Gửi Đề xuất & Phê duyệt đa cấp không giấy tờ',
        body: [
          'Nhân sự tạo đơn đề xuất (xin nghỉ phép, đề nghị mua sắm, đề nghị tăng ca, thanh toán công tác phí) kèm hình ảnh chứng từ trực tiếp trên điện thoại. Quản lý trực tiếp và Kế toán nhận thông báo và bấm Duyệt hoặc Từ chối (kèm lý do) trong 1 chạm.',
        ],
      },
      {
        id: 'tai-san-va-truyen-thong',
        heading: '2. Quản lý Tài sản cố định & Bảng tin Nội bộ',
        body: [
          'Ghi nhận rõ từng máy tính, máy in bill, xe giao hàng đang bàn giao cho ai, ngày mua, giá trị khấu hao và lịch bảo trì định kỳ. Mọi thông báo chính sách mới được đăng tập trung trên Bảng tin nội bộ để không bị trôi như trên nhóm chat.',
        ],
      },
    ],
  },
  {
    slug: 'cham-cong-qr-va-bang-luong',
    categoryId: 'internal-hrm',
    title: 'Chấm công mã QR đổi liên tục, Phân ca & Động cơ Tính lương',
    summary:
      'Ngăn chặn chấm công hộ bằng mã QR động và tự động tổng hợp công, phụ cấp, tạm ứng, hoa hồng thành bảng lương cuối tháng.',
    readMinutes: 4,
    roles: ['manager', 'finance'],
    roleLabel: 'Quản lý · Hành chính Nhân sự · Kế toán',
    modulePath: 'Vận hành → Chấm công QR · Bảng lương',
    keywords: ['chấm công', 'qr', 'bảng lương', 'phân ca', 'hoa hồng', 'tạm ứng lương'],
    sections: [
      {
        id: 'cham-cong-qr-dong',
        heading: '1. Thiết lập Chấm công bằng Mã QR Đổi liên tục',
        body: [
          'Tại quầy lễ tân hoặc văn phòng, mở màn hình Mã QR chấm công của ngày hôm đó. Mã QR có mã xác thực thay đổi theo phiên giúp loại bỏ hoàn toàn tình trạng chụp ảnh mã gửi cho nhau chấm công hộ.',
        ],
        steps: [
          {
            title: 'Mở mã QR tại điểm làm việc',
            detail: 'Quản lý mở phân hệ Chấm công QR và hiển thị mã trên màn hình máy tính quầy hoặc máy tính bảng.',
          },
          {
            title: 'Nhân viên quét mã bằng camera điện thoại',
            detail: 'Đưa camera quét mã để mở trang điểm danh ?checkin=..., xác nhận vào ca / ra ca chỉ mất 3 giây.',
          },
          {
            title: 'Tổng hợp bảng lương cuối kỳ',
            detail: 'Mở Động cơ Tính lương, hệ thống tự kéo số ngày công thực tế, đơn nghỉ phép đã duyệt, khoản tạm ứng nhân viên và hoa hồng doanh số để xuất phiếu lương chi tiết.',
          },
        ],
      },
    ],
  },

  // 06. FINANCE & TAX
  {
    slug: 'pnl-duyet-chi-va-quet-chung-tu',
    categoryId: 'finance-tax',
    title: 'Báo cáo Lãi/Lỗ P&L, Quét chứng từ bằng Camera & Duyệt chi tiền mặt',
    summary:
      'Kiểm soát chặt từng khoản chi vận hành bằng ảnh chứng từ đính kèm và theo dõi biên lợi nhuận thực theo từng ngày.',
    readMinutes: 5,
    roles: ['finance', 'manager'],
    roleLabel: 'Chủ doanh nghiệp · Kế toán · Quản lý chi nhánh',
    modulePath: 'Báo cáo → P&L & Dòng tiền · Vận hành → Duyệt chi tiền mặt',
    keywords: ['tài chính', 'lãi lỗ', 'pnl', 'dòng tiền', 'duyệt chi', 'quét hóa đơn', 'chứng từ', 'sổ quỹ'],
    sections: [
      {
        id: 'duyet-chi-va-quet-chung-tu',
        heading: '1. Quy trình Duyệt chi Tiền mặt kèm ảnh hóa đơn',
        body: [
          'Mọi khoản chi phát sinh tại cửa hàng (tiền ship ngoài, mua vật tư, tiếp khách, điện nước) đều được ghi nhận minh bạch thay vì cuối tháng gom xấp hóa đơn giấy.',
        ],
        steps: [
          {
            title: 'Chụp ảnh hóa đơn giấy bằng Camera',
            detail: 'Mở mục Duyệt chi tiền mặt hoặc Quét chứng từ, chụp ảnh phiếu chi/hóa đơn để hệ thống hỗ trợ trích xuất số tiền và nội dung.',
          },
          {
            title: 'Chọn danh mục chi & gửi duyệt',
            detail: 'Chọn đúng danh mục (Vận chuyển, Marketing, Vận hành cửa hàng...) để báo cáo P&L phân bổ chính xác.',
          },
          {
            title: 'Quản lý phê duyệt & tự động trừ sổ quỹ',
            detail: 'Sau khi Quản lý bấm Duyệt, khoản chi lập tức cập nhật vào Sổ quỹ tiền mặt và trừ vào lợi nhuận ròng trong ngày.',
          },
        ],
      },
      {
        id: 'doc-bao-cao-pnl',
        heading: '2. Đọc nhanh Báo cáo Lãi/Lỗ (P&L) theo thời gian thực',
        body: [
          'Báo cáo P&L tự động tính theo công thức minh bạch: Doanh thu thực thu − Giá vốn hàng bán − Chi phí quảng cáo − Chi phí vận hành & hoa hồng = Lợi nhuận ròng. Bạn có thể lọc theo tuần, tháng hoặc so sánh giữa các chi nhánh.',
        ],
      },
    ],
  },
  {
    slug: 'hoa-don-nd123-va-cong-no',
    categoryId: 'finance-tax',
    title: 'Hóa đơn điện tử ND123, Đối soát Ngân hàng VAT & Tuổi nợ 2 chiều',
    summary:
      'Phát hành hóa đơn điện tử chuẩn Nghị định 123 trực tiếp từ đơn bán hàng, đối soát sao kê ngân hàng và quản trị tuổi nợ khách hàng — nhà cung cấp.',
    readMinutes: 5,
    roles: ['finance', 'manager'],
    roleLabel: 'Kế toán · Giám đốc tài chính',
    modulePath: 'Đơn hàng → Hóa đơn ND123 · Báo cáo → Công nợ & Đối soát VAT',
    keywords: ['hóa đơn điện tử', 'nd123', 'thuế', 'vat', 'công nợ', 'tuổi nợ', 'sao kê ngân hàng'],
    sections: [
      {
        id: 'xuat-hddt-nd123',
        heading: '1. Cấu hình & Xuất Hóa đơn điện tử chuẩn Nghị định 123',
        body: [
          'Trước khi phát hành hóa đơn đầu tiên, vào mục Cấu hình Thuế ND123 để nhập đầy đủ Mã số thuế doanh nghiệp, ký hiệu mẫu số hóa đơn và thuế suất mặc định (8% hoặc 10%).',
        ],
        steps: [
          {
            title: 'Chọn đơn hàng cần xuất hóa đơn',
            detail: 'Tại danh sách Đơn hàng hoặc phân hệ Hóa đơn điện tử, chọn đơn bán lẻ hoặc đơn sỉ đã xác nhận.',
          },
          {
            title: 'Kiểm tra thông tin pháp nhân người mua',
            detail: 'Nhập hoặc đối chiếu Tên công ty, Mã số thuế, Địa chỉ và Email nhận hóa đơn của khách hàng.',
          },
          {
            title: 'Phát hành & lưu trữ đồng bộ',
            detail: 'Bấm phát hành để gắn số hóa đơn vào đơn hàng gốc, tránh xuất trùng hai lần và tự đưa vào bảng kê đầu ra.',
          },
        ],
      },
      {
        id: 'tuoi-no-va-doi-soat',
        heading: '2. Quản trị Tuổi nợ 2 chiều & Hợp đồng tái gia hạn định kỳ',
        body: [
          'Bảng Tuổi nợ phân loại tự động các khoản công nợ theo mốc quá hạn: 0–15 ngày, 16–30 ngày, 31–60 ngày và trên 60 ngày. Bấm "Xuất bảng sao kê công nợ" để gửi đối chiếu trực tiếp cho khách hàng hoặc nhà cung cấp.',
        ],
      },
    ],
  },

  // 07. SERVICE & PUBLIC PORTALS
  {
    slug: 'the-lieu-trinh-va-bao-duong',
    categoryId: 'service-portals',
    title: 'Thẻ gói Liệu trình, Điều phối KTV, Bảo hành & Bảo dưỡng Định kỳ',
    summary:
      'Vận hành chuyên nghiệp cho chuỗi Spa, Thẩm mỹ, Sửa chữa thiết bị và Bảo trì kỹ thuật với quy trình khép kín từ check-in đến nhắc lịch quay lại.',
    readMinutes: 5,
    roles: ['sales', 'manager'],
    roleLabel: 'Lễ tân · Kỹ thuật viên · Quản lý dịch vụ',
    modulePath: 'Vận hành → Thẻ gói dịch vụ · Điều phối KTV · Bảo dưỡng & Sửa chữa',
    keywords: ['thẻ liệu trình', 'trừ buổi', 'điều phối', 'kỹ thuật viên', 'spa', 'bảo hành', 'sửa chữa', 'bảo dưỡng'],
    sections: [
      {
        id: 'the-goi-va-dieu-phoi',
        heading: '1. Cấp Thẻ gói Dịch vụ & Khấu trừ buổi tự động',
        body: [
          'Khi khách mua gói dịch vụ nhiều buổi (ví dụ: Liệu trình 10 buổi hoặc Gói bảo trì năm), tạo thẻ gói gắn với số điện thoại khách. Mỗi lần khách tới sử dụng, lễ tân bấm "Trừ 1 buổi" và chọn kỹ thuật viên thực hiện — hệ thống tự ghi lịch sử ngày giờ và số buổi còn lại.',
          'Kết hợp cùng Bảng điều phối Nhân sự & Phòng dịch vụ theo khung giờ để tránh xếp trùng lịch kỹ thuật viên vào giờ cao điểm.',
        ],
      },
      {
        id: 'sua-chua-va-bao-duong',
        heading: '2. Phiếu tiếp nhận Sửa chữa & Chu kỳ nhắc Bảo dưỡng định kỳ',
        body: [
          'Khi nhận thiết bị bảo hành/sửa chữa, lập phiếu tiếp nhận gắn mã theo dõi (ví dụ: RP-240801) và gửi liên kết ?repair=RP-240801 cho khách tự xem tiến độ.',
          'Với thiết bị cần thay lõi, vệ sinh hoặc bảo dưỡng theo chu kỳ 30 — 90 — 180 ngày, tạo lịch Bảo dưỡng định kỳ để NEXO tự nhắc đội ngũ liên hệ mời khách quay lại đúng hạn.',
        ],
      },
    ],
  },
  {
    slug: 'muoi-cong-cong-khai',
    categoryId: 'service-portals',
    title: 'Hướng dẫn sử dụng trọn bộ 10 Cổng Trực tuyến Công khai cho Khách & Đại lý',
    summary:
      'Danh sách đầy đủ 10 đường dẫn tự phục vụ tích hợp sẵn trong NEXO giúp khách hàng và đối tác tương tác 24/7 mà không cần cài ứng dụng.',
    readMinutes: 5,
    roles: ['manager', 'sales'],
    roleLabel: 'Chủ doanh nghiệp · Kinh doanh · CSKH',
    modulePath: 'Các nút "Chép liên kết công khai" trong từng phân hệ',
    keywords: ['cổng công khai', 'link đặt hàng', 'portal', 'đặt lịch', 'ecard', 'deal room', 'csat', 'opt-in'],
    sections: [
      {
        id: 'bang-10-cong',
        heading: '1. Danh sách 10 Cổng Trực tuyến & Cách chia sẻ hiệu quả',
        body: [
          'Mỗi cổng trực tuyến đều tự động đồng bộ dữ liệu hai chiều với hệ thống quản trị NEXO. Bạn chỉ cần sao chép đường link từ phân hệ tương ứng và gửi qua Zalo, gắn lên trang Facebook hoặc in mã QR đặt tại quầy.',
        ],
        table: {
          headers: ['STT', 'Tên Cổng Trực tuyến', 'Đường dẫn mẫu', 'Mục đích sử dụng'],
          rows: [
            ['01', 'Trang Đặt hàng Nhanh & VietQR', '/?public=order', 'Khách tự chọn món, lên đơn và quét QR chuyển khoản'],
            ['02', 'Cổng Khách hàng Tự phục vụ', '/?portal=SO_DIEN_THOAI', 'Khách xem lịch sử đơn, điểm tích lũy & thẻ liệu trình'],
            ['03', 'Trang Ký Báo giá Trực tuyến', '/?quote=MA_BAO_GIA', 'Khách xem chi tiết & ký xác nhận báo giá trên điện thoại'],
            ['04', 'Trang Ký Hợp đồng Điện tử', '/?econtract=MA_HOP_DONG', 'Ký hợp đồng dịch vụ/B2B từ xa nhanh chóng'],
            ['05', 'Trang Đặt lịch hẹn Dịch vụ', '/?book=1', 'Khách tự chọn khung giờ trống & chi nhánh muốn đến'],
            ['06', 'Tra cứu Tiến độ Sửa chữa', '/?repair=MA_PHIEU', 'Khách tự kiểm tra trạng thái bảo hành, sửa chữa'],
            ['07', 'Cổng Đặt hàng Sỉ B2B', '/?b2b=MA_DAI_LY', 'Đại lý tự lên đơn theo bảng giá chiết khấu riêng 24/7'],
            ['08', 'Phòng Giao dịch & Tài liệu số', '/?deal=MA_DEAL hoặc /?doc=MA_TL', 'Chia sẻ hồ sơ dự án & biết ngay khi khách mở xem'],
            ['09', 'Danh thiếp Điện tử NFC/QR', '/?card=MA_NHAN_VIEN', 'Hồ sơ số cá nhân của từng nhân viên kèm sản phẩm'],
            ['10', 'Form thu khách & Khảo sát CSAT', '/?form=MA_FORM hoặc /?rate=MA_DON', 'Nhúng website thu khách mới & đo điểm hài lòng sau mua'],
          ],
        },
        callout: {
          type: 'tip',
          title: 'Mẹo gắn mã cộng tác viên vào Link đặt hàng',
          content:
            'Khi gửi link đặt hàng nhanh cho cộng tác viên, chỉ cần thêm &ref=MA_CTV (ví dụ: /?public=order&ref=CTV01) để hệ thống tự động ghi nhận hoa hồng cho đúng người giới thiệu.',
        },
      },
    ],
  },

  // 08. PRACTICAL UTILITIES & TROUBLESHOOTING
  {
    slug: 'giong-noi-war-room-va-sao-luu',
    categoryId: 'utilities-ops',
    title: 'Tạo đơn Giọng nói, TV War-Room, Sao lưu Dữ liệu & Xử lý sự cố',
    summary:
      'Khai thác tối đa các công cụ tăng năng suất đặc trưng của NEXO và hướng dẫn xử lý nhanh các tình huống thường gặp.',
    readMinutes: 4,
    roles: ['manager', 'sales', 'warehouse', 'finance'],
    roleLabel: 'Tất cả nhân sự · Quản trị viên',
    modulePath: 'Thanh công cụ trên cùng · Cài đặt → Sao lưu & Nhật ký kiểm toán',
    keywords: ['giọng nói', 'voice', 'war-room', 'tv', 'sao lưu', 'backup', 'lỗi', 'xử lý sự cố', 'đấu trường'],
    sections: [
      {
        id: 'tao-don-giong-noi-va-war-room',
        heading: '1. Tạo đơn bằng Giọng nói & Màn hình Điều hành TV War-Room',
        body: [
          'Bấm biểu tượng Micro trên thanh công cụ để đọc tự nhiên bằng tiếng Việt (ví dụ: "Tạo đơn cho chị Hương 0912345678 mua 2 bộ tinh chất phục hồi giao quận 1"). Hệ thống tự phân tích điền sẵn biểu mẫu để bạn kiểm tra và lưu trong vài giây.',
          'Tại văn phòng kinh doanh, bấm biểu tượng TV War-Room để phóng toàn màn hình bảng xếp hạng doanh số, mục tiêu ngày và tiến độ đội nhóm lên màn hình lớn.',
        ],
      },
      {
        id: 'sao-luu-va-xu-ly-su-co',
        heading: '2. Sao lưu định kỳ & Xử lý nhanh các tình huống thường gặp',
        body: [
          'Định kỳ hằng tuần, Quản trị viên nên vào Cài đặt → Sao lưu dữ liệu để tải bản sao lưu an toàn hoặc kiểm tra Nhật ký kiểm toán (Audit Log) khi cần tra soát ai đã chỉnh sửa đơn hàng hay tồn kho.',
        ],
        table: {
          headers: ['Tình huống thường gặp', 'Nguyên nhân phổ biến', 'Cách xử lý nhanh'],
          rows: [
            [
              'Không bật được Camera quét mã hoặc GPS',
              'Trình duyệt chưa được cấp quyền truy cập Máy ảnh / Vị trí',
              'Bấm biểu tượng ổ khóa cạnh thanh địa chỉ → Cho phép Camera & Vị trí → Tải lại trang',
            ],
            [
              'Nhân viên không thấy mục Báo cáo lãi lỗ hoặc Giá vốn',
              'Tài khoản đang ở quyền Nhân viên (Staff) hoặc Quản lý đang bật xem thử Nhân viên',
              'Kiểm tra vai trò trong Cài đặt → Tài khoản Thành viên hoặc tắt chế độ xem thử ở chân thanh bên trái',
            ],
            [
              'Không thấy mã VietQR trên đơn hàng',
              'Chưa khai báo Ngân hàng & Số tài khoản nhận tiền của công ty',
              'Vào Cài đặt → Cấu hình Thanh toán để lưu tên ngân hàng, số tài khoản và tên chủ tài khoản',
            ],
            [
              'Mạng cửa hàng bị mất tạm thời lúc đang bán hàng',
              'Đứt kết nối Wi-Fi cục bộ',
              'Tiếp tục thao tác trên chế độ ngoại tuyến PWA; dữ liệu sẽ tự đồng bộ ngay khi có mạng lại',
            ],
          ],
        },
      },
    ],
    checklist: [
      'Đã thử thao tác tạo đơn bằng giọng nói và quét mã vạch bằng camera trên điện thoại.',
      'Đã cấu hình đúng thông tin tài khoản ngân hàng để mã VietQR hoạt động trên mọi đơn hàng và cổng công khai.',
    ],
  },

  {
    slug: 'hieu-nang-pwa-va-cap-nhat-phien-ban',
    categoryId: 'utilities-ops',
    title: 'Phiên bản v2.9.4, Hiệu năng Siêu mượt, PWA & Tự động Nâng cấp GitHub',
    summary:
      'Hướng dẫn kiểm tra phiên bản ở chân trang, cập nhật bản mới 1 chạm, cài đặt bộ cài đa nền tảng và các cơ chế tăng tốc hệ thống.',
    readMinutes: 3,
    roles: ['manager', 'sales', 'warehouse', 'finance'],
    roleLabel: 'Tất cả nhân sự · Quản trị viên',
    modulePath: 'Chân trang (Footer) → Trung tâm Phiên bản',
    keywords: ['phiên bản', 'version', 'cập nhật', 'update', 'github', 'pwa', 'hiệu năng', 'tốc độ', 'etag', 'cache', 'bộ cài'],
    sections: [
      {
        id: 'kiem-tra-va-nang-cap-phien-ban',
        heading: '1. Trung tâm Phiên bản dưới Footer & Tự phát hiện bản mới',
        body: [
          'Mọi màn hình NEXO ERP đều hiển thị mã phiên bản hiện tại (ví dụ: v2.9.4 · Build #294) ở chân trang (Footer). Bấm vào nhãn phiên bản để mở Trung tâm Phiên bản xem lịch sử thay đổi chi tiết và kiểm tra bản cập nhật mới nhất.',
          'Khi đẩy mã nguồn mới lên GitHub, quy trình tự động hóa GitHub Actions sẽ kiểm tra TypeScript, biên dịch sản xuất, tăng phiên bản, gắn thẻ release và xuất sẵn bộ cài cho Windows (.exe), macOS (.dmg/.zip), Android (.apk/.aab) và iOS (.mobileconfig/.ipa).',
        ],
      },
      {
        id: 'co-che-sieu-muot',
        heading: '2. Các cơ chế tối ưu tốc độ tích hợp sẵn',
        body: [
          'Từ phiên bản v2.9.1 trở đi, NEXO ERP áp dụng đồng bộ các tối ưu ở cả giao diện lẫn máy chủ để chạy mượt trên máy văn phòng lẫn điện thoại 4G.',
        ],
        table: {
          headers: ['Cơ chế tối ưu', 'Lợi ích thực tế cho người dùng'],
          rows: [
            ['Tải lười (Lazy-load) modal & phân hệ nặng', 'Mở ứng dụng lần đầu nhanh hơn, chỉ nạp công cụ khi bạn bấm dùng'],
            ['Nén bất đồng bộ & ETag / 304 Not Modified', 'Giảm mạnh dung lượng truyền tải khi làm mới trạng thái ERP'],
            ['Bộ nhớ đệm tệp LRU (180 mục) & JSON gọn', 'API phản hồi tức thì, giảm áp lực RAM/ổ đĩa trên máy chủ'],
            ['Prefetch thông minh & tạm dừng polling ẩn tab', 'Tiết kiệm pin và 4G khi thu nhỏ hoặc chuyển tab trình duyệt'],
            ['Phân trang đám mây VinaBook (20 → 120 bài)', 'Giảm tới 3 lần lượng dữ liệu tải ban đầu khi mở bảng tin nội bộ'],
          ],
        },
      },
    ],
    checklist: [
      'Đã biết cách mở Trung tâm Phiên bản từ chân trang để xem lịch sử nâng cấp và cập nhật bản mới.',
      'Đã cài đặt ứng dụng PWA ra màn hình chính điện thoại hoặc máy tính để mở nhanh toàn màn hình.',
    ],
  },

  // 09. NEXO ERP 37+ MODULES & 1-CLICK OPS
  {
    slug: 'trung-tam-dieu-hanh-va-tra-cuu-14-mien',
    categoryId: 'erp-master-ops',
    title: 'Trung tâm Điều hành 1 chạm (Alt+D), 6 Luồng Tác vụ & Tra cứu 14 miền (Alt+L)',
    summary:
      'Làm chủ toàn bộ 37+ phân hệ NEXO ERP chỉ với vài phím tắt: gom duyệt phiếu, xác nhận nộp quỹ, cảnh báo FEFO và tìm kiếm tiếng Việt không dấu.',
    readMinutes: 5,
    roles: ['manager', 'sales', 'warehouse', 'finance'],
    roleLabel: 'Toàn bộ nhân sự · Ban điều hành',
    modulePath: 'NEXO ERP Suite → Thanh công cụ trên cùng & Menu Tiện ích',
    keywords: ['alt+d', 'alt+l', 'alt+b', 'ctrl+k', 'phím tắt', 'tra cứu', '14 miền', 'điều hành', 'duyệt hàng loạt', 'luồng tác vụ', 'chế độ đơn giản'],
    sections: [
      {
        id: 'trung-tam-dieu-hanh-1-cham',
        heading: '1. Trung tâm Điều hành & Phê duyệt 1 chạm (Alt+D)',
        body: [
          'Thay vì đi qua từng phân hệ rời rạc mỗi sáng, bấm Alt+D để mở bảng điều hành gom toàn bộ việc chờ xử lý về một nơi duy nhất: phiếu chờ duyệt, nộp quỹ cửa hàng chờ xác nhận, tài liệu chờ ký số, lệnh xuất/nhập kho, công nợ quá hạn 131/331, lô cận hạn FEFO và SKU sắp hết hàng.',
          'Quản lý có thể chọn nhiều dòng để Duyệt / Xác nhận nộp quỹ hàng loạt hoặc bấm Nhân bản 1 chạm đối với Đơn bán (SO), Đơn mua (PO/RFQ), Phiếu duyệt và Bút toán.',
        ],
      },
      {
        id: 'tra-cuu-va-phim-tat',
        heading: '2. Tra cứu ERP không dấu 14 miền (Alt+L) & Bảng phím tắt chuẩn',
        body: [
          'Bấm Alt+L để tìm tiếng Việt không dấu xuyên suốt 14 miền dữ liệu (SO, PO, SKU, Lô FEFO, Nhân sự, Sổ quỹ, Công nợ, Hợp đồng, Ký số, Nhật ký...). Hỗ trợ sao chép mã 1 chạm và xuất CSV chuẩn UTF-8.',
          'Nhân sự mới có thể bật Chế độ Đơn giản để tập trung vào 8 phân hệ cốt lõi, sau đó chuyển sang Chế độ Chuyên sâu khi cần đủ 37+ phân hệ.',
        ],
        table: {
          headers: ['Phím tắt', 'Chức năng mở nhanh', 'Phạm vi'],
          rows: [
            ['Ctrl+K', 'Bảng lệnh toàn hệ thống (tìm nhanh mọi phân hệ & thao tác)', 'Toàn hệ thống'],
            ['Alt+D', 'Trung tâm Điều hành & Phê duyệt 1 chạm', 'NEXO ERP'],
            ['Alt+L', 'Ngăn Tra cứu ERP không dấu 14 miền dữ liệu', 'NEXO ERP'],
            ['Alt+B', 'Thu gọn / Mở rộng thanh điều hướng trái (ghim mục ★)', 'NEXO ERP'],
            ['Ctrl+O', 'Mở tệp Word / Excel / PowerPoint / CSV từ máy tính', 'VinaOffice'],
          ],
        },
      },
      {
        id: 'sau-luong-tac-vu',
        heading: '3. 6 Luồng Tác vụ Hướng dẫn từng bước cho nhân sự mới',
        body: [
          'Ngay trong NEXO ERP có sẵn 6 quy trình tương tác từng bước: (1) Bán hàng → Xuất kho → Thu tiền, (2) Mua hàng → Nhập kho → Công nợ, (3) Kiểm kê FEFO, (4) Chốt ca Quỹ, (5) Duyệt & Ký số, và (6) Chấm công QR/GPS.',
        ],
        callout: {
          type: 'tip',
          title: 'Chống đè nút trên mọi kích thước màn hình',
          content: 'Thanh công cụ ERP tự động xuống dòng và gom các tiện ích phụ vào menu "Tiện ích" trên laptop nhỏ hoặc màn hình chia đôi.',
        },
      },
    ],
    checklist: [
      'Đã thử mở Trung tâm Điều hành (Alt+D) và Tra cứu 14 miền (Alt+L).',
      'Đã ghim (★) các phân hệ hay dùng nhất trên thanh điều hướng trái.',
    ],
  },

  {
    slug: 'setup-5-phut-nhap-excel-va-production-zero',
    categoryId: 'erp-master-ops',
    title: 'Setup 5 phút, Nhập Excel/CSV Hàng loạt, VietQR & Chuẩn Production Zero',
    summary:
      'Triển khai doanh nghiệp mới từ con số 0 sạch dữ liệu, nhập danh mục hàng loạt từ Excel/Google Sheets, nhắc nợ VietQR tự động và quản lý Snapshot an toàn.',
    readMinutes: 4,
    roles: ['manager', 'warehouse', 'finance'],
    roleLabel: 'Chủ doanh nghiệp · Kế toán · Thủ kho',
    modulePath: 'NEXO ERP → Setup Wizard · Nhập Excel/CSV · An toàn Dữ liệu',
    keywords: ['setup 5 phút', 'production zero', 'bản 0', 'demo', 'nhập excel', 'csv', 'import', 'vietqr', 'snapshot', 'khóa kỳ', 'rfq'],
    sections: [
      {
        id: 'production-zero-vs-demo',
        heading: '1. Phân biệt Bản Production Zero & Bản Demo độc lập',
        body: [
          'Bản Production khởi tạo chuẩn 0 tuyệt đối: mọi biểu đồ dự báo (+90N), dòng tiền 13 tuần, mô phỏng What-If, chỉ tiêu KPI và bảng dữ liệu đều hiển thị đúng 0 khi chưa phát sinh chứng từ thật — không lẫn bất kỳ số liệu sàn hay dòng mẫu giả lập nào.',
          'Bản Demo chạy hoàn toàn độc lập để trình bày tính năng hoặc đào tạo nhân sự mới mà không ảnh hưởng dữ liệu vận hành thật.',
        ],
        callout: {
          type: 'warning',
          title: 'Kiểm tra kỹ môi trường trước khi nhập dữ liệu',
          content: 'Khi mở hệ thống, luôn kiểm tra thanh thông báo chế độ Demo nếu bạn đang thử nghiệm; mọi chứng từ thật của công ty chỉ nhập ở bản Production.',
        },
      },
      {
        id: 'nhap-excel-va-tu-dong-hoa',
        heading: '2. Nhập Excel/CSV hàng loạt & Trung tâm Tự động hóa',
        body: [
          'Trong Khởi tạo 5 phút (Setup Wizard), bạn có thể tải tệp .xlsx/.csv hoặc dán trực tiếp từ Excel/Google Sheets để nạp hàng loạt: Sản phẩm SKU, Tồn đầu kỳ FEFO, Kho/Chi nhánh và Hồ sơ Nhân sự HRM.',
          'Trung tâm Tự động hóa & An toàn Dữ liệu hỗ trợ sinh mã VietQR động kèm mẫu tin nhắn nhắc nợ Zalo/Email, đề xuất đặt hàng thông minh tự tạo RFQ, Checklist chốt tháng khóa kỳ kế toán và Bảng Snapshot khôi phục 1 chạm.',
        ],
        steps: [
          {
            title: 'Bước 1: Chuẩn bị bảng danh mục',
            detail: 'Tải file mẫu từ công cụ Nhập Excel hoặc sao chép trực tiếp vùng ô từ Google Sheets.',
          },
          {
            title: 'Bước 2: Kiểm tra trước & Nạp dữ liệu',
            detail: 'Hệ thống hiển thị bản xem trước từng cột/dòng và cảnh báo các ô thiếu trước khi ghi vào hệ thống.',
          },
          {
            title: 'Bước 3: Tạo Snapshot an toàn',
            detail: 'Chụp bản Snapshot trước các đợt chốt sổ cuối tháng hoặc cập nhật giá hàng loạt để có thể hoàn tác 1 chạm.',
          },
        ],
      },
    ],
    checklist: [
      'Đã xác nhận bản Production sạch 0 trước khi nhập danh mục gốc.',
      'Đã hoàn tất nạp SKU, kho/chi nhánh và tạo Snapshot sao lưu đầu kỳ.',
    ],
  },

  // 10. VINAOFFICE V1.9.0 & 2-WAY ERP SYNC
  {
    slug: 'vinaoffice-v190-73-cong-cu',
    categoryId: 'vinaoffice-suite',
    title: 'Tổng quan VinaOffice v1.9.0: 73 Công cụ 0đ, Today Cockpit & 4 Studio SME',
    summary:
      'Khai thác trọn bộ văn phòng số tích hợp ngay trong NEXO ERP: VinaDoc NĐ 30, VinaSheet cổ điển, VinaSlide Pro, 4 Studio SME mới và bảng tin VinaBook.',
    readMinutes: 6,
    roles: ['manager', 'sales', 'warehouse', 'finance'],
    roleLabel: 'Toàn bộ nhân sự · Học sinh – SV',
    modulePath: 'Menu trái → VinaOffice (v1.9.0)',
    keywords: ['vinaoffice', 'v1.9.0', 'today cockpit', 'pomodoro', 'vinaboard', 'vinacrm mini', 'tính lương', 'net gross', 'vinacashflow', 'vinadoc', 'vinasheet', 'vinaslide', 'vinapdf', 'vinasign', 'vinavault', 'vinabook', '73 công cụ'],
    sections: [
      {
        id: 'today-cockpit-va-goc-tap-trung',
        heading: '1. Bảng điều khiển "Hôm nay" (Today Cockpit) & Góc Tập trung toàn trang',
        body: [
          'Ngay tại trang chủ VinaOffice, dải Tổng hợp "Hôm nay" tự động gom việc đến hạn (VinaTask), cảnh báo hợp đồng/công nợ sắp tới, lịch Âm–Dương và tỷ giá Vietcombank trực tiếp (/api/vn/vcb-rates).',
          'Thanh công cụ phía trên hỗ trợ 5 chế độ theo nghề nghiệp (Học sinh–SV, Văn phòng–HR, Kế toán–Tài chính, Kinh doanh–Sales, Quản lý–Điều hành) cùng Góc Tập trung gồm đồng hồ Pomodoro âm thanh nền 0đ, Két dán nhanh (MST/STK/mẫu câu) và Sổ tay nổi đẩy 1 chạm thành VinaDoc.',
        ],
      },
      {
        id: 'bo-4-studio-sme-va-office-chinh',
        heading: '2. 4 Studio SME mới & Bộ 4 ứng dụng Văn phòng cốt lõi (73 công cụ 0đ)',
        body: [
          'Toàn bộ 73 tiện ích đều xử lý mượt ngay trên trình duyệt mà không tốn thêm phí bản quyền bên ngoài.',
        ],
        table: {
          headers: ['Phân hệ / Studio', 'Tính năng nổi bật nhất'],
          rows: [
            ['VinaBoard', 'Bảng trắng tư duy & Mindmap kéo-thả, xuất PNG HD, đẩy sang VinaSlide hoặc VinaTask'],
            ['VinaCRM Mini', 'Sổ khách hàng 360°, Pipeline Kanban, tự tra MST Việt Nam sinh Báo giá & Hợp đồng'],
            ['Studio Tính Lương Net↔Gross', 'Tính BHXH/BHYT/BHTN 4 vùng, thuế TNCN 7 bậc, nạp nhân sự từ HRM & xuất Phiếu lương ZIP'],
            ['VinaCashflow SME', 'Sổ quỹ Thu–Chi kèm biểu đồ dòng tiền, đồng bộ từ Sổ quỹ ERP & xuất VinaSheet có công thức'],
            ['VinaDoc & Nghị định 30', 'Soạn thảo lệnh /, chấm điểm thể thức chuẩn NĐ 30/2020/NĐ-CP & xuất Word/PDF'],
            ['VinaSheet (Thanh cổ điển)', 'Thanh công cụ Excel cổ điển đầy đủ, ẩn sheet, ngắt trang in, ảo hóa 5.000 dòng, Kanban & Gantt'],
            ['VinaSlide Pro Max', '16 hiệu ứng chuyển cảnh, sơ đồ SVG, màn hình diễn giả 2 màn hình & ghi hình .webm'],
            ['VinaPDF & VinaSign ZIP', 'Đóng dấu giáp lai chia mép, ký số & đóng dấu hàng loạt xuất tệp ZIP'],
            ['VinaVault · VinaMeet · Ảnh 0đ', 'Tra cứu toàn văn tức thì, biên bản họp tách người nói đẩy đầu việc, Xưởng Ảnh văn phòng 0đ'],
            ['VinaBook & VinaSnap/Mood', 'Bảng tin nội bộ phân trang đám mây (20 → 120 bài), nén ảnh tự động (448 KB), check-in streak'],
          ],
        },
      },
    ],
    checklist: [
      'Đã chọn đúng chế độ vai trò (1 trong 5 preset) trên Trang chủ VinaOffice.',
      'Đã ghim các công cụ dùng hàng ngày từ Trung tâm Tiện ích (73 công cụ) để mở 1 chạm.',
    ],
  },

  {
    slug: 'dong-bo-nexo-erp-vinaoffice',
    categoryId: 'vinaoffice-suite',
    title: 'Đồng bộ 2 chiều NEXO ERP ↔ VinaOffice, Hợp đồng Thông minh & Chốt kỳ 3-trong-1',
    summary:
      'Hướng dẫn sử dụng trọn bộ 6 tab của Trung tâm Đồng bộ NEXO ERP × VinaOffice: liên thông HRM/Sổ quỹ/CRM/Công nợ, sinh hợp đồng trình ký SHA-256, báo cáo chốt kỳ 3 tệp và Hồ sơ Pháp nhân SSoT.',
    readMinutes: 5,
    roles: ['manager', 'sales', 'finance'],
    roleLabel: 'Ban Giám đốc · Kế toán · Kinh doanh · HR',
    modulePath: 'VinaOffice → Nút "Đồng bộ NEXO ERP"',
    keywords: ['đồng bộ', 'nexo erp', 'ssot', 'hồ sơ pháp nhân', 'vietqr', 'hợp đồng thông minh', 'chốt kỳ', '3 trong 1', 'ký số sha-256', 'nhật ký đồng bộ', 'phiếu lương zip'],
    sections: [
      {
        id: 'sau-tab-trung-tam-dong-bo',
        heading: '1. Tổng quan 6 tab trong Trung tâm Đồng bộ NEXO ERP × VinaOffice',
        body: [
          'Mở VinaOffice từ menu trái NEXO ERP rồi bấm nút "Đồng bộ NEXO ERP" trên thanh công cụ để làm việc xuyên suốt giữa dữ liệu vận hành ERP và bộ tài liệu văn phòng.',
        ],
        table: {
          headers: ['Tab chức năng', 'Tác vụ chính & Dữ liệu thật liên thông'],
          rows: [
            ['Kéo ERP → Tài liệu', 'Trích xuất Đơn hàng, CRM Leads, Tồn kho WMS, Sổ cái GL, Nhân sự HRM sang VinaSheet (=SUM), VinaSlide & VinaDoc (chuẩn Production Zero, không chèn dòng mẫu giả)'],
            ['Liên thông Studio v1.9', 'Đẩy dữ liệu thật sang Studio Lương Net↔Gross (nút "Nạp từ HRM NEXO"), VinaCashflow SME, VinaCRM Mini và Công nợ 131/331 → Today Cockpit (tự chống trùng theo mã gốc)'],
            ['Hợp đồng & Báo cáo Kỳ', 'Sinh Hợp đồng/Báo giá gắn Đơn bán (SO) tự gửi Ký số SHA-256 + nhắc hạn; và 1 chạm tạo Bộ Báo cáo Chốt kỳ 3-trong-1'],
            ['Hồ sơ Pháp nhân (SSoT)', 'Lưu 1 bộ thông tin duy nhất (Tên, MST, Địa chỉ, Người đại diện, BIN VietQR, STK, điều khoản mặc định) kèm xem trước QR dùng chung toàn hệ thống'],
            ['Đẩy → ERP', 'Gửi tài liệu VinaOffice đang mở sang Kho Tài liệu, Kho Bảng tính, Phiếu Trình duyệt, Ký số SHA-256 hoặc Kho Tri thức nội bộ ERP'],
            ['Nhật ký đồng bộ', 'Lưu vết ai đã kéo/đẩy dữ liệu gì, vào thời điểm nào để kiểm toán nội bộ'],
          ],
        },
      },
      {
        id: 'quy-trinh-hop-dong-va-chot-ky',
        heading: '2. Quy trình chuẩn: Hợp đồng Thông minh & Bộ Chốt kỳ 3-trong-1',
        body: [
          'Trước khi tạo chứng từ lần đầu, hãy vào tab "Hồ sơ Pháp nhân" để lưu thông tin công ty và tài khoản VietQR. Từ lúc đó, mọi biểu mẫu sinh ra sẽ tự điền đúng pháp nhân.',
        ],
        steps: [
          {
            title: 'Tạo Hợp đồng / Báo giá nối tiếp từ Đơn SO',
            detail: 'Vào tab "Hợp đồng & Báo cáo Kỳ" → chọn Đơn bán (SO) → chọn HĐMB hoặc Báo giá → giữ tùy chọn "Tự động gửi Ký số SHA-256 ERP" và "Đẩy hạn thanh toán về Today Cockpit" → bấm "Tạo Hợp đồng Liên kết".',
          },
          {
            title: 'Chốt báo cáo cuối tháng/quý trong 1 chạm',
            detail: 'Nhập nhãn kỳ (ví dụ: 12/2026) → bấm "Tạo Bộ 3 Tệp". Hệ thống tự tạo thư mục "Chốt kỳ 12/2026" chứa đầy đủ: VinaSheet (=SUM), VinaSlide (KPI) và VinaDoc (biên bản chuẩn NĐ 30).',
          },
          {
            title: 'Chốt lương hàng tháng không cần gõ lại',
            detail: 'Ở tab "Liên thông Studio v1.9" bấm "Đẩy HRM sang Studio Lương", sau đó mở Studio Lương Net↔Gross → chuyển tab Bảng lương → bấm "Nạp từ HRM NEXO" và xuất Phiếu lương ZIP.',
          },
        ],
      },
    ],
    checklist: [
      'Đã khai báo đầy đủ Hồ sơ Pháp nhân (SSoT) kèm ngân hàng và số tài khoản VietQR.',
      'Đã thử đẩy nhân sự HRM sang Studio Lương và kiểm tra tệp ZIP phiếu lương.',
      'Đã tạo thử Bộ Báo cáo Chốt kỳ 3-trong-1 cho tháng hiện tại.',
    ],
  },

  {
    slug: 'duyet-cap-phep-tai-app-va-nang-cap-v295',
    categoryId: 'erp-master-ops',
    title: 'Duyệt & Cấp phép Tải App, Hoàn tác Kiểm toán, Ủy nhiệm chi & Tín hiệu Live v2.9.5',
    summary:
      'Quy trình xin phép và cấp mã giấy phép tải ứng dụng Windows/macOS/iOS/Desktop/Mobile, cùng 5 nâng cấp vận hành: Đối soát ngân hàng, Tự động hóa Sự kiện → Hành động, Today Cockpit thời gian thực, Lương từ Chấm công QR/GPS kèm Ủy nhiệm chi CSV và Hoàn tác kiểm toán từng dòng.',
    readMinutes: 5,
    roles: ['manager', 'finance', 'warehouse', 'sales'],
    roleLabel: 'Ban Giám đốc · Quản trị viên · Kế toán · Nhân sự',
    modulePath: 'Tải Ứng dụng (/tai-ung-dung) · NEXO ERP → Kiểm toán / Tự động hóa · VinaOffice',
    keywords: [
      'tải app',
      'duyệt tải app',
      'cấp phép',
      'license',
      'nexo-lic',
      'ủy nhiệm chi',
      'chấm công tính lương',
      'hoàn tác',
      'rollback',
      'audit diff',
      'today cockpit',
      'đối soát ngân hàng',
      'workflow',
      'no-code',
      'v2.9.5',
    ],
    sections: [
      {
        id: 'duyet-va-cap-phep-tai-app',
        heading: '1. Cơ chế Duyệt & Cấp phép Tải Ứng dụng (5 nền tảng)',
        body: [
          'Tất cả 5 gói cài đặt (Windows, macOS, Hồ sơ iOS, Bộ nguồn Desktop Electron và Bộ nguồn Di động) đều được khóa bảo vệ ở máy chủ. Người dùng chưa được cấp phép không thể tải trực tiếp qua đường dẫn cũ.',
          'Mã giấy phép chỉ được hiển thị duy nhất một lần khi Quản lý duyệt hoặc cấp trực tiếp. Máy chủ chỉ lưu bản băm bảo mật một chiều và tự sinh mã tải tạm thời có hiệu lực 10 phút cho từng lượt tải.',
        ],
        steps: [
          {
            title: 'Bước 1: Nhân sự gửi yêu cầu tải app',
            detail: 'Mở trang Tải Ứng dụng (/tai-ung-dung) → tab "Xin phép / Nhập mã" → nhập họ tên, email, chọn nền tảng cần cài và lý do sử dụng rồi bấm gửi yêu cầu.',
          },
          {
            title: 'Bước 2: Quản lý / Admin duyệt & cấp mã',
            detail: 'Vào tab "Duyệt & Cấp phép" → duyệt yêu cầu (tùy chỉnh số ngày hiệu lực, số lượt tải tối đa, nền tảng được phép) hoặc cấp thẳng giấy phép mới → sao chép mã NEXO-LIC-... gửi cho người dùng.',
          },
          {
            title: 'Bước 3: Kích hoạt & Tải an toàn',
            detail: 'Người dùng dán mã NEXO-LIC-... để xác thực. Mỗi lượt bấm tải sẽ tự cấp phiên tải 10 phút và trừ 1 lượt vào hạn mức đã duyệt.',
          },
        ],
        callout: {
          type: 'warning',
          title: 'Thu hồi quyền tải tức thì',
          content: 'Khi nhân sự nghỉ việc hoặc đổi thiết bị, Quản lý bấm "Thu hồi" trong tab Duyệt & Cấp phép để vô hiệu hóa mã giấy phép ngay lập tức.',
        },
      },
      {
        id: 'nam-nang-cap-dot-pha-v295',
        heading: '2. 5 Nâng cấp Vận hành Vượt trội NEXO ERP × VinaOffice (v2.9.5)',
        body: [
          'Bản v2.9.5 kết nối sâu dữ liệu vận hành thật từ NEXO ERP sang VinaOffice mà vẫn giữ nguyên chuẩn Production Zero sạch 0 khi chưa có chứng từ.',
        ],
        table: {
          headers: ['Nâng cấp', 'Cách dùng nhanh & Giá trị vận hành'],
          rows: [
            ['Đối soát Ngân hàng tự động', 'Nhập/dán sao kê CSV tại Tài chính & Vận hành Doanh nghiệp để tự khớp giao dịch VietQR với đơn hàng và công nợ 131'],
            ['Quy tắc Tự động "Sự kiện → Hành động"', 'Thiết lập điều kiện tự động không cần code (hỗ trợ chạy thử khô trước khi kích hoạt thật) tại tab Tự động hóa Quy trình'],
            ['Today Cockpit Tín hiệu Thời gian thực', 'Thanh điều hành buổi sáng trong VinaOffice tự hiển thị nợ 131 quá hạn, phiếu chờ duyệt, văn bản chờ ký số, lô cận hạn FEFO và yêu cầu tải app chờ duyệt; bấm trực tiếp để nhảy đúng phân hệ'],
            ['Chấm công QR/GPS → Lương & Ủy nhiệm chi CSV', 'Khi đồng bộ HRM sang Studio Lương Net↔Gross, hệ thống tự cộng hợp ngày công thực tế, giờ OT, số phút đi trễ và tài khoản ngân hàng; nút "Ủy nhiệm chi NH (CSV)" xuất file chuẩn UTF-8 BOM dùng chuyển lương hàng loạt'],
            ['Hoàn tác Kiểm toán Từng dòng (Time-Travel Rollback)', 'Quản lý có thể bấm nút "Hoàn tác" ngay trên bảng Nhật ký Thay đổi Kiểm toán để khôi phục an toàn hạn mức ngân sách, phạm vi chi nhánh, quyền vai trò hoặc trạng thái quy tắc tự động'],
          ],
        },
      },
      {
        id: 'nang-cap-van-hanh-v296',
        heading: '3. Nâng cấp v2.9.6: Chống dò mã, Nhật ký tải CSV, Bản tin điều hành & Hạch toán lương 1 chạm',
        body: [
          'Cổng cấp phép tải app nay tự giới hạn tần suất thử sai và gửi yêu cầu, ghi nhật ký chi tiết mọi lượt tải (người tải, nền tảng, thiết bị, IP ẩn) kèm nút Xuất CSV kiểm toán và cảnh báo giấy phép sắp hết hạn trước 7 ngày.',
          'Mỗi khi có yêu cầu xin tải app mới, máy chủ tự đẩy thông báo qua các kênh Telegram / Zalo / Webhook / nội bộ đã bật. Quản lý cũng có thể bấm nút "Gửi bản tin" ngay trên Today Cockpit để gửi tức thì tóm tắt công nợ, phiếu duyệt, ký số, lô FEFO và yêu cầu tải app.',
          'Trong Studio Tính Lương Net↔Gross, Kế toán có thể dán dòng sao kê ngân hàng để tự đánh dấu "Đã chi lương", đồng thời bấm "Hạch toán Sổ cái ERP" để tự sinh bút toán cân đối (Nợ 642 / Có 334, 338, 3335 và tùy chọn chi ngân hàng Nợ 334 / Có 112) kèm khóa kỳ chống ghi trùng.',
        ],
      },
      {
        id: 'nang-cap-toan-dien-erp-v2100',
        heading: '4. Nâng cấp Toàn bộ Phân hệ ERP v2.10.0: Trung tâm Ngoại lệ, 6 Chặng SO, Đối chiếu 3 bên & Drill-Down Sổ cái',
        body: [
          'Ngay trong Phân hệ Điều hành Cấp cao (Enterprise Suite → tab "Ngoại lệ/3 bên"), hệ thống gom toàn bộ bất thường xuyên suốt ERP về một bảng duy nhất: đơn SO kẹt chặng, chiết khấu cao bất thường, lệch đối chiếu 3 bên PO–GRN–Hóa đơn NCC, lô cận hạn FEFO, nợ 131/331 quá hạn, bút toán GL mất cân đối, sao kê chưa khớp và ca quỹ mở quá lâu.',
          'Mọi bảng dữ liệu mới đều dùng cơ chế cuộn ảo hóa 60fps kèm thanh "Chế độ xem" (Saved Views) cho phép lưu bộ lọc cá nhân dùng lại tức thì.',
          'Bổ sung kiểm tra phiên bản dữ liệu đồng thời (chống 2 người cùng sửa ghi đè nhầm) khi Quản lý xác nhận khớp chênh lệch đối chiếu 3 bên, đồng thời hỗ trợ xuất CSV Đường ống SO (đã khử ký tự công thức bảng tính) và tra cứu Sổ cái GL 1 chạm theo từng tài khoản (111, 112, 131, 156, 331, 334, 511, 632, 642...).',
        ],
      },
    ],
    checklist: [
      'Đã mở tab "Ngoại lệ/3 bên" trong Enterprise Suite để kiểm tra cảnh báo và trạng thái cân đối Nợ = Có.',
      'Đã thử lọc "Chỉ hiển thị đơn đang bị kẹt chặng" trong Đường ống SO (6 chặng) và lưu 1 bộ lọc cá nhân (Saved View).',
      'Đã kiểm tra tra cứu Sổ cái GL 1 chạm theo mã tài khoản và đối chiếu 3 bên PO – GRN – Hóa đơn.',
    ],
  },
];

