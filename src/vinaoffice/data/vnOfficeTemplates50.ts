import { numberToVietnameseWords } from '../utils/vietnameseTextUtils';

export type VnTemplateCategory =
  | 'admin'
  | 'hr'
  | 'accounting'
  | 'business'
  | 'personal'
  | 'student'
  | 'startup_mkt'
  | 'legal_property';

export interface VnOfficeTemplateItem {
  id: string;
  category: VnTemplateCategory;
  title: string;
  subtitle: string;
  codePrefix: string;
  docTypeLabel: string;
  buildBody: (f: VnTemplateFillFields) => string;
}

export interface VnTemplateFillFields {
  company: string;
  docNumber: string;
  city: string;
  dateStr: string;
  signerTitle: string;
  signerName: string;
  counterparty: string;
  subject: string;
  amount: string;
}

export const VN_TEMPLATE_CATEGORIES: { id: VnTemplateCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'Tất cả (80 mẫu)' },
  { id: 'admin', label: 'Hành chính – NĐ 30 (12)' },
  { id: 'hr', label: 'Nhân sự – Lao động (11)' },
  { id: 'accounting', label: 'Kế toán – Tài chính (11)' },
  { id: 'business', label: 'Kinh doanh – Hợp đồng (10)' },
  { id: 'student', label: 'Sinh viên – Luận văn (10)' },
  { id: 'startup_mkt', label: 'Marketing – Startup (9)' },
  { id: 'legal_property', label: 'Pháp lý – BĐS (9)' },
  { id: 'personal', label: 'Đơn từ – Cá nhân (8)' },
];

function nd30Header(f: VnTemplateFillFields, codePrefix: string): string {
  return `
<table style="width:100%;border-collapse:collapse;margin-bottom:14px;">
  <tbody>
    <tr>
      <td style="border:none;width:44%;text-align:center;vertical-align:top;padding:2px 4px;">
        <strong>${f.company.toUpperCase()}</strong><br/>
        <span>Số: ${f.docNumber}/${codePrefix}</span>
      </td>
      <td style="border:none;width:56%;text-align:center;vertical-align:top;padding:2px 4px;">
        <strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/>
        <strong><u>Độc lập - Tự do - Hạnh phúc</u></strong><br/>
        <em>${f.city}, ${f.dateStr}</em>
      </td>
    </tr>
  </tbody>
</table>`;
}

function nd30SignBlock(f: VnTemplateFillFields, leftExtra = '- Như trên;<br/>- Ban Giám đốc (để b/c);<br/>- Lưu: VT, HCNS.'): string {
  return `
<table style="width:100%;border-collapse:collapse;margin-top:20px;">
  <tbody>
    <tr>
      <td style="border:none;width:50%;vertical-align:top;padding:4px;">
        <strong><em>Nơi nhận:</em></strong><br/>${leftExtra}
      </td>
      <td style="border:none;width:50%;text-align:center;vertical-align:top;padding:4px;">
        <strong>${f.signerTitle.toUpperCase()}</strong><br/>
        <em>(Ký, ghi rõ họ tên và đóng dấu)</em><br/><br/><br/>
        <strong>${f.signerName}</strong>
      </td>
    </tr>
  </tbody>
</table>`;
}

function dualSignBlock(leftTitle: string, leftName: string, rightTitle: string, rightName: string): string {
  return `
<table style="width:100%;border-collapse:collapse;margin-top:20px;">
  <tbody>
    <tr>
      <td style="border:none;width:50%;text-align:center;vertical-align:top;padding:6px;">
        <strong>${leftTitle.toUpperCase()}</strong><br/>
        <em>(Ký, ghi rõ họ tên)</em><br/><br/><br/>
        <strong>${leftName}</strong>
      </td>
      <td style="border:none;width:50%;text-align:center;vertical-align:top;padding:6px;">
        <strong>${rightTitle.toUpperCase()}</strong><br/>
        <em>(Ký, ghi rõ họ tên và đóng dấu)</em><br/><br/><br/>
        <strong>${rightName}</strong>
      </td>
    </tr>
  </tbody>
</table>`;
}

function makeStandardAdminDoc(
  titleHeading: string,
  subLine: string,
  paragraphs: string[],
  codePrefix: string
) {
  return (f: VnTemplateFillFields) => `
${nd30Header(f, codePrefix)}
<h2 style="text-align:center;margin:10px 0 4px;">${titleHeading}</h2>
<p style="text-align:center;"><em>${subLine.replace(/\{\{SUBJECT\}\}/g, f.subject).replace(/\{\{COUNTERPARTY\}\}/g, f.counterparty)}</em></p>
${paragraphs
  .map((p) =>
    `<p>${p
      .replace(/\{\{COMPANY\}\}/g, f.company)
      .replace(/\{\{COUNTERPARTY\}\}/g, f.counterparty)
      .replace(/\{\{SUBJECT\}\}/g, f.subject)
      .replace(/\{\{AMOUNT\}\}/g, f.amount)
      .replace(/\{\{AMOUNT_WORDS\}\}/g, numberToVietnameseWords(f.amount, 'vnd'))
      .replace(/\{\{DATE\}\}/g, f.dateStr)}</p>`
  )
  .join('')}
${nd30SignBlock(f)}`;
}

export const VN_OFFICE_TEMPLATES_52: VnOfficeTemplateItem[] = [
  // ==================== 1. HÀNH CHÍNH – CÔNG VĂN (12) ====================
  {
    id: 'adm_congvan',
    category: 'admin',
    title: 'Công văn đề nghị / trao đổi công việc',
    subtitle: 'Chuẩn Nghị định 30/2020/NĐ-CP',
    codePrefix: 'CV',
    docTypeLabel: 'CÔNG VĂN',
    buildBody: makeStandardAdminDoc(
      'CÔNG VĂN',
      'V/v: {{SUBJECT}}',
      [
        '<strong>Kính gửi:</strong> {{COUNTERPARTY}}',
        'Lời đầu tiên, {{COMPANY}} xin gửi tới Quý Cơ quan/Đơn vị lời chào trân trọng và lời chúc hợp tác thành công.',
        'Căn cứ nhu cầu phối hợp triển khai công việc thực tế, {{COMPANY}} trân trọng đề nghị Quý Đơn vị xem xét, hỗ trợ nội dung: <strong>{{SUBJECT}}</strong>.',
        'Rất mong nhận được sự phản hồi sớm từ Quý Đơn vị để hai bên phối hợp thực hiện đúng tiến độ. Trân trọng cảm ơn!',
      ],
      'CV'
    ),
  },
  {
    id: 'adm_qd_bonhiem',
    category: 'admin',
    title: 'Quyết định bổ nhiệm nhân sự',
    subtitle: 'Bổ nhiệm Trưởng phòng / Quản lý',
    codePrefix: 'QĐ-BN',
    docTypeLabel: 'QUYẾT ĐỊNH',
    buildBody: makeStandardAdminDoc(
      'QUYẾT ĐỊNH',
      'Về việc bổ nhiệm chức vụ quản lý đối với Ông/Bà {{COUNTERPARTY}}',
      [
        '- Căn cứ Điều lệ tổ chức và hoạt động của {{COMPANY}};',
        '- Xét năng lực chuyên môn và nhu cầu phát triển của đơn vị,',
        '<strong>QUYẾT ĐỊNH:</strong>',
        '<strong>Điều 1.</strong> Bổ nhiệm Ông/Bà <strong>{{COUNTERPARTY}}</strong> giữ chức vụ: <strong>{{SUBJECT}}</strong> kể từ {{DATE}}.',
        '<strong>Điều 2.</strong> Ông/Bà {{COUNTERPARTY}} được hưởng mức lương, phụ cấp chức vụ theo quy chế hiện hành ({{AMOUNT}} — <em>Bằng chữ: {{AMOUNT_WORDS}}</em>).',
        '<strong>Điều 3.</strong> Phòng Hành chính Nhân sự, Phòng Kế toán và Ông/Bà {{COUNTERPARTY}} chịu trách nhiệm thi hành Quyết định này.',
      ],
      'QĐ-BN'
    ),
  },
  {
    id: 'adm_qd_khenthuong',
    category: 'admin',
    title: 'Quyết định khen thưởng cá nhân / tập thể',
    subtitle: 'Thưởng thành tích xuất sắc',
    codePrefix: 'QĐ-KT',
    docTypeLabel: 'QUYẾT ĐỊNH',
    buildBody: makeStandardAdminDoc(
      'QUYẾT ĐỊNH',
      'Về việc khen thưởng thành tích xuất sắc',
      [
        '- Căn cứ Quy chế thi đua khen thưởng của {{COMPANY}};',
        '- Theo đề nghị của Hội đồng Thi đua Khen thưởng,',
        '<strong>Điều 1.</strong> Tặng Giấy khen và tiền thưởng cho Ông/Bà (Tập thể): <strong>{{COUNTERPARTY}}</strong> vì thành tích xuất sắc trong: {{SUBJECT}}.',
        '<strong>Điều 2.</strong> Mức thưởng: <strong>{{AMOUNT}}</strong> (<em>Bằng chữ: {{AMOUNT_WORDS}}</em>), trích từ Quỹ khen thưởng của Công ty.',
        '<strong>Điều 3.</strong> Quyết định có hiệu lực kể từ ngày ký.',
      ],
      'QĐ-KT'
    ),
  },
  {
    id: 'adm_qd_kyluat',
    category: 'admin',
    title: 'Quyết định xử lý kỷ luật lao động',
    subtitle: 'Theo Bộ luật Lao động 2019',
    codePrefix: 'QĐ-KL',
    docTypeLabel: 'QUYẾT ĐỊNH',
    buildBody: makeStandardAdminDoc(
      'QUYẾT ĐỊNH',
      'Về việc xử lý kỷ luật lao động đối với Ông/Bà {{COUNTERPARTY}}',
      [
        '- Căn cứ Bộ luật Lao động năm 2019 và Nội quy lao động của {{COMPANY}};',
        '- Căn cứ Biên bản họp xử lý kỷ luật lao động lập {{DATE}},',
        '<strong>Điều 1.</strong> Áp dụng hình thức kỷ luật khiển trách/cảnh cáo đối với Ông/Bà <strong>{{COUNTERPARTY}}</strong> do vi phạm: {{SUBJECT}}.',
        '<strong>Điều 2.</strong> Ông/Bà {{COUNTERPARTY}} có trách nhiệm nghiêm túc kiểm điểm, khắc phục sai sót và tuân thủ nội quy Công ty.',
      ],
      'QĐ-KL'
    ),
  },
  {
    id: 'adm_thongbao',
    category: 'admin',
    title: 'Thông báo nghỉ lễ / thay đổi lịch làm việc',
    subtitle: 'Thông báo nội bộ & gửi khách hàng',
    codePrefix: 'TB',
    docTypeLabel: 'THÔNG BÁO',
    buildBody: makeStandardAdminDoc(
      'THÔNG BÁO',
      'V/v: {{SUBJECT}}',
      [
        '<strong>Kính gửi:</strong> Toàn thể CBNV và Quý Khách hàng, Đối tác ({{COUNTERPARTY}})',
        '{{COMPANY}} trân trọng thông báo kế hoạch thực hiện nội dung: <strong>{{SUBJECT}}</strong>.',
        '1. Thời gian áp dụng: Từ ngày .../.../2026 đến hết ngày .../.../2026.',
        '2. Đầu mối hỗ trợ khẩn cấp trong thời gian này: Phòng Hành chính – Hotline 1900.xxxx.',
        'Đề nghị các bộ phận chủ động sắp xếp công việc bàn giao đầy đủ. Trân trọng thông báo!',
      ],
      'TB'
    ),
  },
  {
    id: 'adm_bienban_hop',
    category: 'admin',
    title: 'Biên bản cuộc họp giao ban / Ban Giám đốc',
    subtitle: 'Có bảng phân công hành động & hạn hoàn thành',
    codePrefix: 'BBH',
    docTypeLabel: 'BIÊN BẢN HỌP',
    buildBody: (f) => `
${nd30Header(f, 'BBH')}
<h2 style="text-align:center;">BIÊN BẢN CUỘC HỌP</h2>
<p style="text-align:center;"><em>Chủ đề: ${f.subject}</em></p>
<p><strong>1. Thời gian & Địa điểm:</strong> Hồi 09h00, ${f.dateStr} tại Phòng họp ${f.company}.</p>
<p><strong>2. Thành phần tham dự:</strong> Chủ trì: ${f.signerName} (${f.signerTitle}); Thư ký & Đại diện bộ phận: ${f.counterparty}.</p>
<p><strong>3. Nội dung thảo luận & Kết luận:</strong></p>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:8%"/><col style="width:42%"/><col style="width:25%"/><col style="width:25%"/></colgroup>
  <thead><tr><th>STT</th><th>Hạng mục công việc / Kết luận</th><th>Người phụ trách</th><th>Hạn hoàn thành</th></tr></thead>
  <tbody>
    <tr><td>1</td><td>Rà soát tiến độ ${f.subject}</td><td>${f.counterparty}</td><td>.../.../2026</td></tr>
    <tr><td>2</td><td>Tổng hợp báo cáo ngân sách (${f.amount})</td><td>Phòng Kế toán</td><td>.../.../2026</td></tr>
  </tbody>
</table>
<p>Cuộc họp kết thúc hồi 11h00 cùng ngày. Biên bản đã được thông qua trước các thành viên.</p>
${dualSignBlock('Thư ký cuộc họp', f.counterparty, 'Chủ trì cuộc họp', f.signerName)}`,
  },
  {
    id: 'adm_giay_gioithieu',
    category: 'admin',
    title: 'Giấy giới thiệu công tác',
    subtitle: 'Giới thiệu cán bộ liên hệ cơ quan nhà nước / đối tác',
    codePrefix: 'GGT',
    docTypeLabel: 'GIẤY GIỚI THIỆU',
    buildBody: makeStandardAdminDoc(
      'GIẤY GIỚI THIỆU',
      'Có giá trị đến hết ngày .../.../2026',
      [
        '<strong>Kính gửi:</strong> Quý Cơ quan / Đơn vị liên quan',
        '{{COMPANY}} trân trọng giới thiệu Ông/Bà: <strong>{{COUNTERPARTY}}</strong> — CCCD số: .........................',
        'Được cử đến liên hệ công tác về việc: <strong>{{SUBJECT}}</strong>.',
        'Kính đề nghị Quý Cơ quan tạo điều kiện giúp đỡ Ông/Bà hoàn thành nhiệm vụ được giao. Trân trọng cảm ơn!',
      ],
      'GGT'
    ),
  },
  {
    id: 'adm_giay_uyquyen',
    category: 'admin',
    title: 'Giấy ủy quyền ký kết / giao dịch',
    subtitle: 'Ủy quyền đại diện pháp lý & hành chính',
    codePrefix: 'GUQ',
    docTypeLabel: 'GIẤY ỦY QUYỀN',
    buildBody: (f) => `
${nd30Header(f, 'GUQ')}
<h2 style="text-align:center;">GIẤY ỦY QUYỀN</h2>
<p><strong>1. BÊN ỦY QUYỀN:</strong> ${f.company} — Đại diện: ${f.signerName} (${f.signerTitle}).</p>
<p><strong>2. BÊN ĐƯỢC ỦY QUYỀN:</strong> Ông/Bà ${f.counterparty} — CCCD số: .........................</p>
<p><strong>3. PHẠM VI ỦY QUYỀN:</strong> Thay mặt Bên ủy quyền thực hiện giao dịch, ký kết hồ sơ liên quan đến: <strong>${f.subject}</strong> với hạn mức tối đa ${f.amount} (${numberToVietnameseWords(f.amount, 'vnd')}).</p>
<p><strong>4. THỜI HẠN ỦY QUYỀN:</strong> Kể từ ${f.dateStr} cho đến khi hoàn thành công việc được ủy quyền.</p>
${dualSignBlock('Bên được ủy quyền', f.counterparty, 'Bên ủy quyền', f.signerName)}`,
  },
  {
    id: 'adm_to_trinh',
    category: 'admin',
    title: 'Tờ trình phê duyệt chủ trương / kinh phí',
    subtitle: 'Trình Ban Giám đốc phê duyệt dự toán',
    codePrefix: 'TTr',
    docTypeLabel: 'TỜ TRÌNH',
    buildBody: makeStandardAdminDoc(
      'TỜ TRÌNH',
      'V/v: Phê duyệt {{SUBJECT}}',
      [
        '<strong>Kính gửi:</strong> Ban Giám đốc {{COMPANY}}',
        '1. <strong>Sự cần thiết:</strong> Nhằm nâng cao hiệu quả vận hành, bộ phận {{COUNTERPARTY}} kính trình Ban Giám đốc phương án triển khai: <strong>{{SUBJECT}}</strong>.',
        '2. <strong>Tổng kinh phí dự kiến:</strong> <strong>{{AMOUNT}}</strong> (<em>Bằng chữ: {{AMOUNT_WORDS}}</em>).',
        '3. <strong>Kiến nghị:</strong> Kính mong Ban Giám đốc xem xét, phê duyệt để bộ phận kịp thời tổ chức thực hiện.',
      ],
      'TTr'
    ),
  },
  {
    id: 'adm_giay_moi',
    category: 'admin',
    title: 'Giấy mời họp / tham dự hội nghị',
    subtitle: 'Trang trọng gửi đối tác & khách mời',
    codePrefix: 'GM',
    docTypeLabel: 'GIẤY MỜI',
    buildBody: makeStandardAdminDoc(
      'GIẤY MỜI',
      'Tham dự: {{SUBJECT}}',
      [
        '<strong>Trân trọng kính mời:</strong> {{COUNTERPARTY}}',
        '{{COMPANY}} trân trọng kính mời Quý vị tới tham dự chương trình: <strong>{{SUBJECT}}</strong>.',
        '- <strong>Thời gian:</strong> 08h30, {{DATE}}.',
        '- <strong>Địa điểm:</strong> Hội trường tầng 5, Trụ sở {{COMPANY}}.',
        'Sự hiện diện của Quý vị là niềm vinh hạnh lớn của chúng tôi. Trân trọng kính mời!',
      ],
      'GM'
    ),
  },
  {
    id: 'adm_baocao_thang',
    category: 'admin',
    title: 'Báo cáo tổng kết công tác tháng / quý',
    subtitle: 'Có bảng KPI kết quả thực hiện & kế hoạch kỳ tới',
    codePrefix: 'BC',
    docTypeLabel: 'BÁO CÁO',
    buildBody: (f) => `
${nd30Header(f, 'BC')}
<h2 style="text-align:center;">BÁO CÁO KẾT QUẢ CÔNG TÁC</h2>
<p style="text-align:center;"><em>Nội dung: ${f.subject}</em></p>
<p><strong>I. KẾT QUẢ THỰC HIỆN CHÍNH:</strong></p>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:10%"/><col style="width:45%"/><col style="width:20%"/><col style="width:25%"/></colgroup>
  <thead><tr><th>STT</th><th>Chỉ tiêu / Hạng mục</th><th>Đạt được</th><th>Ghi chú</th></tr></thead>
  <tbody>
    <tr><td>1</td><td>${f.subject}</td><td>100%</td><td>Đúng tiến độ</td></tr>
    <tr><td>2</td><td>Giá trị thực hiện / Ngân sách</td><td>${f.amount}</td><td>${numberToVietnameseWords(f.amount, 'vnd')}</td></tr>
  </tbody>
</table>
<p><strong>II. TỒN TẠI &amp; KIẾN NGHỊ KỲ TỚI:</strong> Tiếp tục tối ưu quy trình phối hợp cùng ${f.counterparty} và chuẩn hóa báo cáo định kỳ.</p>
${nd30SignBlock(f)}`,
  },
  {
    id: 'adm_kehoach_sukien',
    category: 'admin',
    title: 'Kế hoạch tổ chức sự kiện / hội thảo',
    subtitle: 'Mục tiêu, tiến độ & ngân sách chi tiết',
    codePrefix: 'KH',
    docTypeLabel: 'KẾ HOẠCH',
    buildBody: makeStandardAdminDoc(
      'KẾ HOẠCH TỔ CHỨC',
      'Chương trình: {{SUBJECT}}',
      [
        '<strong>1. Mục đích & Yêu cầu:</strong> Tổ chức thành công chương trình {{SUBJECT}}, đảm bảo trang trọng, tiết kiệm và lan tỏa thương hiệu {{COMPANY}}.',
        '<strong>2. Thời gian & Đơn vị phối hợp:</strong> Dự kiến triển khai {{DATE}}, phối hợp cùng {{COUNTERPARTY}}.',
        '<strong>3. Dự trù kinh phí:</strong> <strong>{{AMOUNT}}</strong> (<em>Bằng chữ: {{AMOUNT_WORDS}}</em>).',
      ],
      'KH'
    ),
  },

  // ==================== 2. NHÂN SỰ – LAO ĐỘNG (11) ====================
  {
    id: 'hr_hdld',
    category: 'hr',
    title: 'Hợp đồng lao động xác định thời hạn',
    subtitle: 'Chuẩn Bộ luật Lao động 2019 đầy đủ điều khoản',
    codePrefix: 'HĐLĐ',
    docTypeLabel: 'HỢP ĐỒNG LAO ĐỘNG',
    buildBody: (f) => `
${nd30Header(f, 'HĐLĐ')}
<h2 style="text-align:center;">HỢP ĐỒNG LAO ĐỘNG</h2>
<p><strong>BÊN A (Người sử dụng lao động):</strong> ${f.company} — Đại diện: ${f.signerName} (${f.signerTitle}).</p>
<p><strong>BÊN B (Người lao động):</strong> Ông/Bà ${f.counterparty} — CCCD: .........................</p>
<p><strong>Điều 1. Công việc và địa điểm làm việc:</strong> Vị trí chuyên môn: <strong>${f.subject}</strong>; Thời hạn hợp đồng: 12 tháng kể từ ${f.dateStr}.</p>
<p><strong>Điều 2. Mức lương và phụ cấp:</strong> Lương cơ bản: <strong>${f.amount}/tháng</strong> (<em>Bằng chữ: ${numberToVietnameseWords(f.amount, 'vnd')}</em>), thanh toán vào ngày 05 hàng tháng qua chuyển khoản.</p>
<p><strong>Điều 3. BHXH, BHYT, BHTN và Nghỉ phép:</strong> Đóng đầy đủ theo quy định pháp luật hiện hành; nghỉ phép năm 12 ngày hưởng nguyên lương.</p>
${dualSignBlock('Người lao động (Bên B)', f.counterparty, 'Người sử dụng lao động (Bên A)', f.signerName)}`,
  },
  {
    id: 'hr_hd_thuviec',
    category: 'hr',
    title: 'Hợp đồng thử việc (60 ngày)',
    subtitle: 'Mức lương 85% lương chính thức',
    codePrefix: 'HĐTV',
    docTypeLabel: 'HỢP ĐỒNG THỬ VIỆC',
    buildBody: (f) => `
${nd30Header(f, 'HĐTV')}
<h2 style="text-align:center;">HỢP ĐỒNG THỬ VIỆC</h2>
<p><strong>Bên A:</strong> ${f.company} — Đại diện: ${f.signerName}.</p>
<p><strong>Bên B:</strong> Ông/Bà ${f.counterparty}.</p>
<p><strong>Điều 1. Thời gian &amp; Vị trí thử việc:</strong> Thử việc 60 ngày kể từ ${f.dateStr} cho vị trí: <strong>${f.subject}</strong>.</p>
<p><strong>Điều 2. Lương thử việc:</strong> 85% mức lương chính thức — tương đương <strong>${f.amount}/tháng</strong> (<em>${numberToVietnameseWords(f.amount, 'vnd')}</em>).</p>
${dualSignBlock('Người lao động', f.counterparty, 'Đại diện Công ty', f.signerName)}`,
  },
  {
    id: 'hr_phuluc_luong',
    category: 'hr',
    title: 'Phụ lục hợp đồng điều chỉnh lương',
    subtitle: 'Tăng lương định kỳ / thăng chức',
    codePrefix: 'PLHĐ',
    docTypeLabel: 'PHỤ LỤC HỢP ĐỒNG',
    buildBody: (f) => `
${nd30Header(f, 'PLHĐ')}
<h2 style="text-align:center;">PHỤ LỤC HỢP ĐỒNG LAO ĐỘNG</h2>
<p>Căn cứ HĐLĐ đã ký giữa ${f.company} và Ông/Bà ${f.counterparty}, hai bên thống nhất điều chỉnh:</p>
<p><strong>Điều 1.</strong> Điều chỉnh mức thu nhập cho vị trí ${f.subject} thành <strong>${f.amount}/tháng</strong> (<em>Bằng chữ: ${numberToVietnameseWords(f.amount, 'vnd')}</em>) áp dụng từ ${f.dateStr}.</p>
<p><strong>Điều 2.</strong> Các điều khoản khác của Hợp đồng lao động gốc giữ nguyên hiệu lực.</p>
${dualSignBlock('Người lao động', f.counterparty, 'Đại diện Công ty', f.signerName)}`,
  },
  {
    id: 'hr_don_nghiphep',
    category: 'hr',
    title: 'Đơn xin nghỉ phép năm / việc riêng',
    subtitle: 'Gọn đẹp kèm phần bàn giao & phê duyệt',
    codePrefix: 'ĐNP',
    docTypeLabel: 'ĐƠN XIN NGHỈ PHÉP',
    buildBody: (f) => `
<p style="text-align:center;"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/><strong><u>Độc lập - Tự do - Hạnh phúc</u></strong></p>
<h2 style="text-align:center;">ĐƠN XIN NGHỈ PHÉP</h2>
<p><strong>Kính gửi:</strong> Ban Giám đốc &amp; Phòng Hành chính Nhân sự ${f.company}</p>
<p>Tôi tên là: <strong>${f.counterparty}</strong> — Bộ phận công tác: Phòng Nghiệp vụ.</p>
<p>Nay tôi viết đơn này kính đề nghị Ban Giám đốc cho phép tôi được nghỉ phép từ ngày .../.../2026 đến hết ngày .../.../2026 vì lý do: <strong>${f.subject}</strong>.</p>
<p>Trong thời gian nghỉ, công việc của tôi đã được bàn giao đầy đủ. Kính mong Ban Giám đốc xem xét chấp thuận!</p>
${dualSignBlock('Phê duyệt của Quản lý', f.signerName, 'Người làm đơn', f.counterparty)}`,
  },
  {
    id: 'hr_don_thoiviec',
    category: 'hr',
    title: 'Đơn xin thôi việc / chấm dứt HĐLĐ',
    subtitle: 'Báo trước đúng luật kèm cam kết bàn giao',
    codePrefix: 'ĐTV',
    docTypeLabel: 'ĐƠN XIN THÔI VIỆC',
    buildBody: (f) => `
<p style="text-align:center;"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/><strong><u>Độc lập - Tự do - Hạnh phúc</u></strong></p>
<h2 style="text-align:center;">ĐƠN XIN THÔI VIỆC</h2>
<p><strong>Kính gửi:</strong> Ban Giám đốc ${f.company}</p>
<p>Tôi tên là: <strong>${f.counterparty}</strong>. Nay tôi làm đơn này đề nghị được chấm dứt Hợp đồng lao động kể từ ngày .../.../2026 vì lý do: ${f.subject}.</p>
<p>Tôi cam kết hoàn tất đầy đủ hồ sơ bàn giao công việc, tài sản trước ngày nghỉ. Xin chân thành cảm ơn Quý Công ty đã đồng hành và tạo điều kiện cho tôi trong thời gian qua.</p>
${dualSignBlock('Xác nhận của Công ty', f.signerName, 'Người làm đơn', f.counterparty)}`,
  },
  {
    id: 'hr_offer_letter',
    category: 'hr',
    title: 'Thư mời nhận việc (Offer Letter)',
    subtitle: 'Chuyên nghiệp, rõ lương thưởng & ngày nhận việc',
    codePrefix: 'OFL',
    docTypeLabel: 'THƯ MỜI NHẬN VIỆC',
    buildBody: makeStandardAdminDoc(
      'THƯ MỜI NHẬN VIỆC (OFFER LETTER)',
      'Chào mừng Ông/Bà {{COUNTERPARTY}} gia nhập {{COMPANY}}',
      [
        '<strong>Thân gửi Ông/Bà {{COUNTERPARTY}},</strong>',
        'Chúc mừng Anh/Chị đã xuất sắc vượt qua các vòng phỏng vấn và chính thức nhận được lời mời làm việc tại <strong>{{COMPANY}}</strong> ở vị trí: <strong>{{SUBJECT}}</strong>.',
        '- <strong>Thu nhập đề xuất:</strong> {{AMOUNT}}/tháng (<em>{{AMOUNT_WORDS}}</em>) + Thưởng KPI & tháng 13.',
        '- <strong>Ngày dự kiến nhận việc:</strong> {{DATE}}.',
        'Vui lòng xác nhận đồng ý Thư mời nhận việc này trong vòng 03 ngày làm việc. Rất mong sớm chào đón Anh/Chị!',
      ],
      'OFL'
    ),
  },
  {
    id: 'hr_danhgia_thuviec',
    category: 'hr',
    title: 'Phiếu đánh giá kết quả thử việc',
    subtitle: 'Bảng tiêu chí chấm điểm năng lực & thái độ',
    codePrefix: 'ĐGTV',
    docTypeLabel: 'PHIẾU ĐÁNH GIÁ',
    buildBody: (f) => `
${nd30Header(f, 'ĐGTV')}
<h2 style="text-align:center;">PHIẾU ĐÁNH GIÁ KẾT QUẢ THỬ VIỆC</h2>
<p><strong>Nhân sự:</strong> ${f.counterparty} &nbsp;|&nbsp; <strong>Vị trí:</strong> ${f.subject} &nbsp;|&nbsp; <strong>Ngày đánh giá:</strong> ${f.dateStr}</p>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:45%"/><col style="width:18%"/><col style="width:37%"/></colgroup>
  <thead><tr><th>Tiêu chí đánh giá</th><th>Điểm (1-10)</th><th>Nhận xét của Quản lý</th></tr></thead>
  <tbody>
    <tr><td>Năng lực chuyên môn &amp; tiến độ công việc</td><td>9/10</td><td>Hoàn thành tốt mục tiêu</td></tr>
    <tr><td>Kỹ năng phối hợp &amp; kỷ luật làm việc</td><td>9/10</td><td>Chủ động, hòa nhập nhanh</td></tr>
    <tr><td>Đề xuất kết luận</td><td colspan="2"><strong>Đạt yêu cầu — Ký HĐLĐ chính thức (Mức lương ${f.amount})</strong></td></tr>
  </tbody>
</table>
${dualSignBlock('Nhân sự tự đánh giá', f.counterparty, 'Quản lý trực tiếp', f.signerName)}`,
  },
  {
    id: 'hr_bangiao_cv',
    category: 'hr',
    title: 'Biên bản bàn giao công việc & tài sản',
    subtitle: 'Checklist bàn giao tài liệu, thiết bị & tài khoản',
    codePrefix: 'BBBG',
    docTypeLabel: 'BIÊN BẢN BÀN GIAO',
    buildBody: (f) => `
${nd30Header(f, 'BBBG')}
<h2 style="text-align:center;">BIÊN BẢN BÀN GIAO CÔNG VIỆC</h2>
<p><strong>Bên giao:</strong> ${f.counterparty} &nbsp;|&nbsp; <strong>Bên nhận:</strong> Đại diện ${f.company} (${f.signerName})</p>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:10%"/><col style="width:45%"/><col style="width:20%"/><col style="width:25%"/></colgroup>
  <thead><tr><th>STT</th><th>Hạng mục hồ sơ / Tài sản</th><th>Tình trạng</th><th>Ghi chú</th></tr></thead>
  <tbody>
    <tr><td>1</td><td>Hồ sơ công việc: ${f.subject}</td><td>Đầy đủ</td><td>Đã chuyển file mềm</td></tr>
    <tr><td>2</td><td>Máy tính xách tay &amp; Thẻ nhân viên</td><td>Nguyên vẹn</td><td>Hoạt động bình thường</td></tr>
  </tbody>
</table>
${dualSignBlock('Bên giao', f.counterparty, 'Bên nhận & Xác nhận', f.signerName)}`,
  },
  {
    id: 'hr_jd',
    category: 'hr',
    title: 'Bảng mô tả công việc (Job Description)',
    subtitle: 'Trách nhiệm, KPI & yêu cầu ứng viên',
    codePrefix: 'JD',
    docTypeLabel: 'MÔ TẢ CÔNG VIỆC',
    buildBody: makeStandardAdminDoc(
      'BẢNG MÔ TẢ CÔNG VIỆC (JD)',
      'Vị trí: {{SUBJECT}} — {{COMPANY}}',
      [
        '<strong>1. Mục tiêu vị trí:</strong> Đảm bảo triển khai hiệu quả nhiệm vụ chuyên môn thuộc phạm vi {{SUBJECT}}.',
        '<strong>2. Nhiệm vụ chính:</strong> Lập kế hoạch, phối hợp cùng {{COUNTERPARTY}}, báo cáo định kỳ cho Ban Giám đốc.',
        '<strong>3. Quyền lợi & Thu nhập:</strong> Mức lương cạnh tranh từ <strong>{{AMOUNT}}</strong> (<em>{{AMOUNT_WORDS}}</em>) + thưởng hiệu suất.',
      ],
      'JD'
    ),
  },
  {
    id: 'hr_nda',
    category: 'hr',
    title: 'Thỏa thuận bảo mật thông tin (NDA)',
    subtitle: 'Bảo vệ bí mật kinh doanh, dữ liệu khách hàng & mã nguồn',
    codePrefix: 'NDA',
    docTypeLabel: 'CAM KẾT BẢO MẬT',
    buildBody: (f) => `
${nd30Header(f, 'NDA')}
<h2 style="text-align:center;">THỎA THUẬN BẢO MẬT THÔNG TIN (NDA)</h2>
<p>Giữa <strong>${f.company}</strong> (Bên Tiết lộ) và <strong>${f.counterparty}</strong> (Bên Tiếp nhận) liên quan đến: <strong>${f.subject}</strong>.</p>
<p><strong>Điều 1.</strong> Mọi dữ liệu kỹ thuật, bảng giá, danh sách khách hàng, tài liệu nội bộ đều là Thông tin Mật.</p>
<p><strong>Điều 2.</strong> Bên Tiếp nhận cam kết không sao chép, tiết lộ cho bên thứ ba trong thời gian hợp tác và 03 năm sau khi kết thúc. Mức bồi thường tối thiểu khi vi phạm: <strong>${f.amount}</strong> (${numberToVietnameseWords(f.amount, 'vnd')}).</p>
${dualSignBlock('Bên Tiếp nhận', f.counterparty, 'Bên Tiết lộ', f.signerName)}`,
  },
  {
    id: 'hr_qd_chamdut',
    category: 'hr',
    title: 'Quyết định chấm dứt hợp đồng lao động',
    subtitle: 'Chốt sổ BHXH & thanh toán đầy đủ quyền lợi',
    codePrefix: 'QĐ-NV',
    docTypeLabel: 'QUYẾT ĐỊNH',
    buildBody: makeStandardAdminDoc(
      'QUYẾT ĐỊNH CHẤM DỨT HỢP ĐỒNG LAO ĐỘNG',
      'Đối với Ông/Bà {{COUNTERPARTY}}',
      [
        '<strong>Điều 1.</strong> Chấm dứt Hợp đồng lao động đối với Ông/Bà <strong>{{COUNTERPARTY}}</strong> kể từ {{DATE}} theo nguyện vọng cá nhân ({{SUBJECT}}).',
        '<strong>Điều 2.</strong> Phòng Kế toán có trách nhiệm thanh toán đầy đủ lương, phép năm còn lại (nếu có) và chốt sổ BHXH theo đúng luật định.',
      ],
      'QĐ-NV'
    ),
  },

  // ==================== 3. KẾ TOÁN – TÀI CHÍNH (11) ====================
  {
    id: 'acc_denghi_tt',
    category: 'accounting',
    title: 'Giấy đề nghị thanh toán (Mẫu 05-TT)',
    subtitle: 'Có tự động đọc tổng tiền thành chữ tiếng Việt',
    codePrefix: 'ĐNTT',
    docTypeLabel: 'ĐỀ NGHỊ THANH TOÁN',
    buildBody: (f) => `
${nd30Header(f, 'ĐNTT')}
<h2 style="text-align:center;">GIẤY ĐỀ NGHỊ THANH TOÁN</h2>
<p><strong>Kính gửi:</strong> Ban Giám đốc &amp; Phòng Kế toán ${f.company}</p>
<p><strong>Người đề nghị:</strong> ${f.counterparty} &nbsp;|&nbsp; <strong>Nội dung thanh toán:</strong> ${f.subject}</p>
<p><strong>Số tiền đề nghị thanh toán:</strong> <strong>${f.amount}</strong></p>
<p><strong>Bằng chữ:</strong> <em>${numberToVietnameseWords(f.amount, 'vnd')}</em></p>
<p><strong>Kèm theo:</strong> Hóa đơn GTGT, hợp đồng / biên bản nghiệm thu bản gốc.</p>
${dualSignBlock('Người đề nghị thanh toán', f.counterparty, 'Kế toán trưởng & Giám đốc duyệt', f.signerName)}`,
  },
  {
    id: 'acc_tam_ung',
    category: 'accounting',
    title: 'Giấy đề nghị tạm ứng (Mẫu 03-TT)',
    subtitle: 'Chuẩn Thông tư 200 kèm cam kết hoàn ứng',
    codePrefix: 'ĐNTU',
    docTypeLabel: 'ĐỀ NGHỊ TẠM ỨNG',
    buildBody: (f) => `
${nd30Header(f, 'ĐNTU')}
<h2 style="text-align:center;">GIẤY ĐỀ NGHỊ TẠM ỨNG</h2>
<p><strong>Họ và tên người đề nghị:</strong> ${f.counterparty}</p>
<p><strong>Lý do tạm ứng:</strong> ${f.subject}</p>
<p><strong>Số tiền tạm ứng:</strong> <strong>${f.amount}</strong> (<em>Bằng chữ: ${numberToVietnameseWords(f.amount, 'vnd')}</em>)</p>
<p><strong>Thời hạn hoàn ứng:</strong> Trong vòng 07 ngày làm việc sau khi hoàn thành công việc.</p>
${dualSignBlock('Người đề nghị tạm ứng', f.counterparty, 'Giám đốc duyệt chi', f.signerName)}`,
  },
  {
    id: 'acc_phieu_thuchi',
    category: 'accounting',
    title: 'Phiếu Thu / Phiếu Chi tiền mặt',
    subtitle: 'Chuẩn kế toán Việt Nam đầy đủ chữ ký 4 bên',
    codePrefix: 'PC',
    docTypeLabel: 'PHIẾU CHI',
    buildBody: (f) => `
${nd30Header(f, 'PC')}
<h2 style="text-align:center;">PHIẾU CHI TIỀN MẶT</h2>
<p><strong>Họ tên người nhận tiền:</strong> ${f.counterparty}</p>
<p><strong>Lý do chi:</strong> ${f.subject}</p>
<p><strong>Số tiền:</strong> <strong>${f.amount}</strong> &nbsp;—&nbsp; <strong>Bằng chữ:</strong> <em>${numberToVietnameseWords(f.amount, 'vnd')}</em></p>
<p>Đã nhận đủ số tiền (viết bằng chữ): <em>${numberToVietnameseWords(f.amount, 'vnd')}</em>.</p>
${dualSignBlock('Người nhận tiền & Thủ quỹ', f.counterparty, 'Giám đốc & Kế toán trưởng', f.signerName)}`,
  },
  {
    id: 'acc_congtacphi',
    category: 'accounting',
    title: 'Bảng kê thanh toán công tác phí',
    subtitle: 'Vé máy bay, khách sạn, lưu trú & phụ cấp',
    codePrefix: 'CTP',
    docTypeLabel: 'BẢNG KÊ CÔNG TÁC PHÍ',
    buildBody: (f) => `
${nd30Header(f, 'CTP')}
<h2 style="text-align:center;">BẢNG KÊ THANH TOÁN CÔNG TÁC PHÍ</h2>
<p><strong>Cán bộ công tác:</strong> ${f.counterparty} &nbsp;|&nbsp; <strong>Đợt công tác:</strong> ${f.subject}</p>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:10%"/><col style="width:45%"/><col style="width:20%"/><col style="width:25%"/></colgroup>
  <thead><tr><th>STT</th><th>Khoản mục chi phí</th><th>Chứng từ</th><th>Thành tiền</th></tr></thead>
  <tbody>
    <tr><td>1</td><td>Chi phí đi lại (Vé tàu/xe/máy bay)</td><td>HĐ điện tử</td><td>3.200.000</td></tr>
    <tr><td>2</td><td>Chi phí lưu trú &amp; phụ cấp công tác</td><td>HĐ GTGT</td><td>2.800.000</td></tr>
    <tr><td colspan="3"><strong>TỔNG CỘNG ĐỀ NGHỊ THANH TOÁN</strong></td><td><strong>${f.amount}</strong></td></tr>
  </tbody>
</table>
<p><strong>Bằng chữ:</strong> <em>${numberToVietnameseWords(f.amount, 'vnd')}</em></p>
${dualSignBlock('Người lập bảng', f.counterparty, 'Phê duyệt thanh toán', f.signerName)}`,
  },
  {
    id: 'acc_bang_luong',
    category: 'accounting',
    title: 'Bảng thanh toán tiền lương tháng',
    subtitle: 'Ngày công, phụ cấp, BHXH & thực lĩnh',
    codePrefix: 'BL',
    docTypeLabel: 'BẢNG LƯƠNG',
    buildBody: (f) => `
${nd30Header(f, 'BL')}
<h2 style="text-align:center;">BẢNG THANH TOÁN TIỀN LƯƠNG THÁNG</h2>
<p style="text-align:center;"><em>Đơn vị: ${f.company} — Kỳ lương: ${f.dateStr}</em></p>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:8%"/><col style="width:28%"/><col style="width:16%"/><col style="width:16%"/><col style="width:14%"/><col style="width:18%"/></colgroup>
  <thead><tr><th>STT</th><th>Họ và tên</th><th>Lương CB</th><th>Phụ cấp</th><th>BHXH</th><th>Thực lĩnh</th></tr></thead>
  <tbody>
    <tr><td>1</td><td>${f.counterparty}</td><td>20.000.000</td><td>3.000.000</td><td>2.100.000</td><td><strong>20.900.000</strong></td></tr>
    <tr><td colspan="5"><strong>TỔNG QUỸ LƯƠNG CHI TRẢ</strong></td><td><strong>${f.amount}</strong></td></tr>
  </tbody>
</table>
<p><strong>Bằng chữ:</strong> <em>${numberToVietnameseWords(f.amount, 'vnd')}</em></p>
${dualSignBlock('Kế toán lập biểu', f.counterparty, 'Giám đốc phê duyệt', f.signerName)}`,
  },
  {
    id: 'acc_doichieu_congno',
    category: 'accounting',
    title: 'Biên bản đối chiếu công nợ',
    subtitle: 'Xác nhận số dư đầu kỳ, phát sinh & cuối kỳ',
    codePrefix: 'BBĐCCN',
    docTypeLabel: 'ĐỐI CHIẾU CÔNG NỢ',
    buildBody: (f) => `
${nd30Header(f, 'BBĐCCN')}
<h2 style="text-align:center;">BIÊN BẢN ĐỐI CHIẾU CÔNG NỢ</h2>
<p>Hôm nay, ${f.dateStr}, đại diện <strong>${f.company}</strong> và <strong>${f.counterparty}</strong> cùng đối chiếu công nợ nội dung: ${f.subject}.</p>
<p><strong>Tổng số dư công nợ xác nhận còn phải thanh toán:</strong> <strong>${f.amount}</strong> (<em>Bằng chữ: ${numberToVietnameseWords(f.amount, 'vnd')}</em>).</p>
<p>Hai bên xác nhận số liệu trên là hoàn toàn chính xác và thống nhất thanh toán đúng hạn.</p>
${dualSignBlock('Đại diện Bên đối chiếu', f.counterparty, 'Đại diện ' + f.company, f.signerName)}`,
  },
  {
    id: 'acc_nhac_no',
    category: 'accounting',
    title: 'Thư nhắc thanh toán công nợ lịch sự',
    subtitle: 'Chuyên nghiệp, rõ số hóa đơn & tài khoản nhận',
    codePrefix: 'TNTT',
    docTypeLabel: 'THƯ NHẮC THANH TOÁN',
    buildBody: makeStandardAdminDoc(
      'THƯ ĐỀ NGHỊ THANH TOÁN CÔNG NỢ',
      'V/v: Thanh toán khoản công nợ đến hạn — {{SUBJECT}}',
      [
        '<strong>Kính gửi:</strong> Quý Khách hàng {{COUNTERPARTY}}',
        'Theo sổ sách kế toán của {{COMPANY}} tính đến {{DATE}}, khoản công nợ liên quan đến <strong>{{SUBJECT}}</strong> với số tiền <strong>{{AMOUNT}}</strong> (<em>{{AMOUNT_WORDS}}</em>) đã đến hạn thanh toán.',
        'Kính đề nghị Quý Khách hàng sắp xếp chuyển khoản trong vòng 05 ngày làm việc. Nếu Quý vị đã thanh toán, vui lòng bỏ qua thông báo này. Trân trọng cảm ơn!',
      ],
      'TNTT'
    ),
  },
  {
    id: 'acc_kiemke_taisan',
    category: 'accounting',
    title: 'Biên bản kiểm kê tài sản cố định',
    subtitle: 'Theo sổ sách, thực tế & chênh lệch',
    codePrefix: 'BBKK',
    docTypeLabel: 'BIÊN BẢN KIỂM KÊ',
    buildBody: (f) => `
${nd30Header(f, 'BBKK')}
<h2 style="text-align:center;">BIÊN BẢN KIỂM KÊ TÀI SẢN CỐ ĐỊNH</h2>
<p>Ban kiểm kê ${f.company} tiến hành kiểm kê thực tế tài sản bộ phận ${f.counterparty} vào ${f.dateStr}:</p>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:10%"/><col style="width:40%"/><col style="width:16%"/><col style="width:16%"/><col style="width:18%"/></colgroup>
  <thead><tr><th>STT</th><th>Tên tài sản / Thiết bị</th><th>Sổ sách</th><th>Thực tế</th><th>Giá trị</th></tr></thead>
  <tbody>
    <tr><td>1</td><td>${f.subject}</td><td>01</td><td>01</td><td>${f.amount}</td></tr>
  </tbody>
</table>
${dualSignBlock('Trưởng bộ phận quản lý', f.counterparty, 'Trưởng ban kiểm kê', f.signerName)}`,
  },
  {
    id: 'acc_thanhly_ts',
    category: 'accounting',
    title: 'Biên bản thanh lý tài sản / công cụ dụng cụ',
    subtitle: 'Hết khấu hao / hư hỏng không thể sửa chữa',
    codePrefix: 'BBTLTS',
    docTypeLabel: 'THANH LÝ TÀI SẢN',
    buildBody: makeStandardAdminDoc(
      'BIÊN BẢN THANH LÝ TÀI SẢN',
      'Tài sản: {{SUBJECT}}',
      [
        'Hội đồng thanh lý tài sản {{COMPANY}} cùng đại diện {{COUNTERPARTY}} xác nhận thanh lý hạng mục: <strong>{{SUBJECT}}</strong>.',
        'Giá trị thu hồi dự kiến: <strong>{{AMOUNT}}</strong> (<em>{{AMOUNT_WORDS}}</em>). Tài sản đã được ghi giảm khỏi sổ theo dõi kế toán kể từ {{DATE}}.',
      ],
      'BBTLTS'
    ),
  },
  {
    id: 'acc_baocao_taichinh',
    category: 'accounting',
    title: 'Báo cáo doanh thu – chi phí – lợi nhuận tháng',
    subtitle: 'Tóm tắt P&L nhanh cho Ban Giám đốc',
    codePrefix: 'BCTC',
    docTypeLabel: 'BÁO CÁO TÀI CHÍNH',
    buildBody: (f) => `
${nd30Header(f, 'BCTC')}
<h2 style="text-align:center;">BÁO CÁO DOANH THU &amp; CHI PHÍ</h2>
<p style="text-align:center;"><em>Kỳ báo cáo: ${f.subject} — ${f.dateStr}</em></p>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:55%"/><col style="width:25%"/><col style="width:20%"/></colgroup>
  <thead><tr><th>Chỉ tiêu tài chính</th><th>Thực hiện (VNĐ)</th><th>% Kế hoạch</th></tr></thead>
  <tbody>
    <tr><td>Tổng doanh thu thuần</td><td>${f.amount}</td><td>106%</td></tr>
    <tr><td>Tổng chi phí vận hành</td><td>65% doanh thu</td><td>98%</td></tr>
    <tr><td><strong>Lợi nhuận trước thuế ước tính</strong></td><td><strong>35% doanh thu</strong></td><td><strong>112%</strong></td></tr>
  </tbody>
</table>
${nd30SignBlock(f)}`,
  },
  {
    id: 'acc_dutoan_ngansach',
    category: 'accounting',
    title: 'Bảng dự toán ngân sách dự án',
    subtitle: 'Phân bổ hạng mục, dự phòng 10% & tổng mức đầu tư',
    codePrefix: 'DTNS',
    docTypeLabel: 'DỰ TOÁN NGÂN SÁCH',
    buildBody: makeStandardAdminDoc(
      'BẢNG DỰ TOÁN NGÂN SÁCH DỰ ÁN',
      'Dự án: {{SUBJECT}}',
      [
        'Đơn vị lập dự toán: {{COUNTERPARTY}} — Tổng hạn mức đề xuất: <strong>{{AMOUNT}}</strong> (<em>Bằng chữ: {{AMOUNT_WORDS}}</em>).',
        'Bao gồm: Chi phí triển khai trực tiếp (75%), Nhân sự & vận hành (15%), Dự phòng phát sinh (10%).',
      ],
      'DTNS'
    ),
  },

  // ==================== 4. KINH DOANH – HỢP ĐỒNG (10) ====================
  {
    id: 'biz_baogia',
    category: 'business',
    title: 'Bảng báo giá sản phẩm / dịch vụ',
    subtitle: 'Kèm hiệu lực báo giá & tổng tiền bằng chữ',
    codePrefix: 'BG',
    docTypeLabel: 'BẢNG BÁO GIÁ',
    buildBody: (f) => `
${nd30Header(f, 'BG')}
<h2 style="text-align:center;">BẢNG BÁO GIÁ</h2>
<p><strong>Kính gửi:</strong> ${f.counterparty}</p>
<p>${f.company} trân trọng gửi tới Quý Khách hàng báo giá cho hạng mục: <strong>${f.subject}</strong>:</p>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:8%"/><col style="width:42%"/><col style="width:12%"/><col style="width:18%"/><col style="width:20%"/></colgroup>
  <thead><tr><th>STT</th><th>Tên hàng hóa / Dịch vụ</th><th>SL</th><th>Đơn giá</th><th>Thành tiền</th></tr></thead>
  <tbody>
    <tr><td>1</td><td>${f.subject}</td><td>01</td><td>${f.amount}</td><td><strong>${f.amount}</strong></td></tr>
    <tr><td colspan="4"><strong>TỔNG GIÁ TRỊ THANH TOÁN (ĐÃ GỒM VAT)</strong></td><td><strong>${f.amount}</strong></td></tr>
  </tbody>
</table>
<p><strong>Bằng chữ:</strong> <em>${numberToVietnameseWords(f.amount, 'vnd')}</em></p>
<p><em>Báo giá có hiệu lực trong vòng 15 ngày kể từ ${f.dateStr}.</em></p>
${nd30SignBlock(f)}`,
  },
  {
    id: 'biz_hd_muaban',
    category: 'business',
    title: 'Hợp đồng mua bán hàng hóa',
    subtitle: 'Chuẩn Luật Thương mại 2005',
    codePrefix: 'HĐMB',
    docTypeLabel: 'HỢP ĐỒNG MUA BÁN',
    buildBody: (f) => `
${nd30Header(f, 'HĐMB')}
<h2 style="text-align:center;">HỢP ĐỒNG MUA BÁN HÀNG HÓA</h2>
<p><strong>BÊN BÁN (Bên A):</strong> ${f.company} — Đại diện: ${f.signerName} (${f.signerTitle}).</p>
<p><strong>BÊN MUA (Bên B):</strong> ${f.counterparty}.</p>
<p><strong>Điều 1. Đối tượng hợp đồng:</strong> Bên A bán cho Bên B lô hàng: <strong>${f.subject}</strong> đảm bảo đúng tiêu chuẩn chất lượng, xuất xứ rõ ràng.</p>
<p><strong>Điều 2. Tổng giá trị &amp; Thanh toán:</strong> <strong>${f.amount}</strong> (<em>Bằng chữ: ${numberToVietnameseWords(f.amount, 'vnd')}</em>). Thanh toán 50% khi ký hợp đồng, 50% khi bàn giao nghiệm thu.</p>
<p><strong>Điều 3. Bảo hành &amp; Phạt vi phạm:</strong> Bảo hành 12 tháng; phạt chậm giao/chậm thanh toán 0,05%/ngày, tối đa 8% phần nghĩa vụ vi phạm.</p>
${dualSignBlock('Đại diện Bên Mua (Bên B)', f.counterparty, 'Đại diện Bên Bán (Bên A)', f.signerName)}`,
  },
  {
    id: 'biz_hd_dichvu',
    category: 'business',
    title: 'Hợp đồng cung cấp dịch vụ',
    subtitle: 'SLA, nghiệm thu & bảo mật thông tin',
    codePrefix: 'HĐDV',
    docTypeLabel: 'HỢP ĐỒNG DỊCH VỤ',
    buildBody: (f) => `
${nd30Header(f, 'HĐDV')}
<h2 style="text-align:center;">HỢP ĐỒNG CUNG CẤP DỊCH VỤ</h2>
<p>Giữa <strong>${f.company}</strong> và <strong>${f.counterparty}</strong> về việc triển khai dịch vụ: <strong>${f.subject}</strong>.</p>
<p><strong>Phí dịch vụ trọn gói:</strong> <strong>${f.amount}</strong> (<em>Bằng chữ: ${numberToVietnameseWords(f.amount, 'vnd')}</em>).</p>
<p>Hai bên cam kết tuân thủ tiến độ, tiêu chuẩn chất lượng SLA và nghĩa vụ bảo mật dữ liệu tuyệt đối.</p>
${dualSignBlock('Đại diện Khách hàng', f.counterparty, 'Đại diện Nhà cung cấp', f.signerName)}`,
  },
  {
    id: 'biz_hd_thue_vp',
    category: 'business',
    title: 'Hợp đồng thuê văn phòng / mặt bằng',
    subtitle: 'Tiền đặt cọc, thanh toán & bàn giao mặt bằng',
    codePrefix: 'HĐTVP',
    docTypeLabel: 'HỢP ĐỒNG THUÊ',
    buildBody: (f) => `
${nd30Header(f, 'HĐTVP')}
<h2 style="text-align:center;">HỢP ĐỒNG THUÊ VĂN PHÒNG</h2>
<p><strong>Bên cho thuê:</strong> ${f.counterparty} &nbsp;|&nbsp; <strong>Bên thuê:</strong> ${f.company} (${f.signerName}).</p>
<p><strong>Địa điểm thuê:</strong> ${f.subject}. <strong>Giá thuê hàng tháng:</strong> <strong>${f.amount}</strong> (<em>${numberToVietnameseWords(f.amount, 'vnd')}</em>). Tiền cọc bằng 02 tháng tiền thuê.</p>
${dualSignBlock('Bên cho thuê', f.counterparty, 'Bên thuê', f.signerName)}`,
  },
  {
    id: 'biz_bb_nghiemthu',
    category: 'business',
    title: 'Biên bản nghiệm thu & bàn giao',
    subtitle: 'Căn cứ xuất hóa đơn GTGT và thanh toán',
    codePrefix: 'BBNT',
    docTypeLabel: 'BIÊN BẢN NGHIỆM THU',
    buildBody: (f) => `
${nd30Header(f, 'BBNT')}
<h2 style="text-align:center;">BIÊN BẢN NGHIỆM THU VÀ BÀN GIAO</h2>
<p>Hôm nay, ${f.dateStr}, đại diện <strong>${f.company}</strong> và <strong>${f.counterparty}</strong> thống nhất nghiệm thu hoàn thành 100% hạng mục: <strong>${f.subject}</strong>.</p>
<p><strong>Giá trị nghiệm thu làm căn cứ thanh toán:</strong> <strong>${f.amount}</strong> (<em>Bằng chữ: ${numberToVietnameseWords(f.amount, 'vnd')}</em>).</p>
${dualSignBlock('Đại diện Bên B', f.counterparty, 'Đại diện Bên A', f.signerName)}`,
  },
  {
    id: 'biz_bb_thanhly',
    category: 'business',
    title: 'Biên bản thanh lý hợp đồng',
    subtitle: 'Xác nhận hoàn tất mọi nghĩa vụ hai bên',
    codePrefix: 'BBTL',
    docTypeLabel: 'THANH LÝ HỢP ĐỒNG',
    buildBody: (f) => `
${nd30Header(f, 'BBTL')}
<h2 style="text-align:center;">BIÊN BẢN THANH LÝ HỢP ĐỒNG</h2>
<p>Hai bên <strong>${f.company}</strong> và <strong>${f.counterparty}</strong> xác nhận đã hoàn thành đầy đủ nghĩa vụ bàn giao và thanh toán tổng giá trị <strong>${f.amount}</strong> (<em>${numberToVietnameseWords(f.amount, 'vnd')}</em>) đối với nội dung: ${f.subject}. Hợp đồng chính thức chấm dứt kể từ ${f.dateStr}.</p>
${dualSignBlock('Đại diện Bên B', f.counterparty, 'Đại diện Bên A', f.signerName)}`,
  },
  {
    id: 'biz_thu_chaohang',
    category: 'business',
    title: 'Thư chào hàng & giới thiệu giải pháp',
    subtitle: 'Thuyết phục B2B kèm ưu đãi khách hàng mới',
    codePrefix: 'TCH',
    docTypeLabel: 'THƯ CHÀO HÀNG',
    buildBody: makeStandardAdminDoc(
      'THƯ CHÀO HÀNG & ĐỀ XUẤT HỢP TÁC',
      'Kính gửi Quý Đối tác {{COUNTERPARTY}}',
      [
        '{{COMPANY}} trân trọng giới thiệu đến Quý Đối tác giải pháp chuyên biệt: <strong>{{SUBJECT}}</strong> với chi phí tối ưu chỉ từ <strong>{{AMOUNT}}</strong>.',
        'Chúng tôi cam kết chất lượng chuẩn mực, hỗ trợ kỹ thuật 24/7 và chính sách chiết khấu hấp dẫn cho đơn hàng ký kết trong tháng này.',
      ],
      'TCH'
    ),
  },
  {
    id: 'biz_proposal',
    category: 'business',
    title: 'Hồ sơ đề xuất dự án (Project Proposal)',
    subtitle: 'Bối cảnh, giải pháp, lộ trình & đầu tư',
    codePrefix: 'PRJ',
    docTypeLabel: 'ĐỀ XUẤT DỰ ÁN',
    buildBody: makeStandardAdminDoc(
      'HỒ SƠ ĐỀ XUẤT DỰ ÁN (PROPOSAL)',
      'Dự án: {{SUBJECT}} — Khách hàng: {{COUNTERPARTY}}',
      [
        '<strong>1. Tóm tắt điều hành:</strong> {{COMPANY}} đề xuất giải pháp tổng thể giúp {{COUNTERPARTY}} triển khai nhanh {{SUBJECT}} trong 6 tuần.',
        '<strong>2. Lộ trình 3 giai đoạn:</strong> Khảo sát & Thiết kế (Tuần 1-2) → Triển khai & Kiểm thử (Tuần 3-5) → Bàn giao & Đào tạo (Tuần 6).',
        '<strong>3. Tổng mức đầu tư đề xuất:</strong> <strong>{{AMOUNT}}</strong> (<em>{{AMOUNT_WORDS}}</em>).',
      ],
      'PRJ'
    ),
  },
  {
    id: 'biz_mou',
    category: 'business',
    title: 'Biên bản ghi nhớ hợp tác chiến lược (MOU)',
    subtitle: 'Khung hợp tác song phương giữa hai doanh nghiệp',
    codePrefix: 'MOU',
    docTypeLabel: 'BIÊN BẢN GHI NHỚ',
    buildBody: (f) => `
${nd30Header(f, 'MOU')}
<h2 style="text-align:center;">BIÊN BẢN GHI NHỚ HỢP TÁC (MOU)</h2>
<p><strong>${f.company}</strong> và <strong>${f.counterparty}</strong> thống nhất thiết lập quan hệ đối tác chiến lược trong lĩnh vực: <strong>${f.subject}</strong> kể từ ${f.dateStr}.</p>
<p>Hai bên ưu tiên chia sẻ nguồn lực, phối hợp phát triển sản phẩm chung và ký kết hợp đồng chi tiết cho từng dự án cụ thể.</p>
${dualSignBlock('Đại diện Đối tác', f.counterparty, 'Đại diện ' + f.company, f.signerName)}`,
  },
  {
    id: 'biz_po',
    category: 'business',
    title: 'Phiếu đặt hàng (Purchase Order - PO)',
    subtitle: 'Chuẩn mua hàng doanh nghiệp',
    codePrefix: 'PO',
    docTypeLabel: 'PHIẾU ĐẶT HÀNG',
    buildBody: (f) => `
${nd30Header(f, 'PO')}
<h2 style="text-align:center;">PHIẾU ĐẶT HÀNG (PURCHASE ORDER)</h2>
<p><strong>Nhà cung cấp:</strong> ${f.counterparty} &nbsp;|&nbsp; <strong>Đơn vị đặt hàng:</strong> ${f.company}</p>
<p><strong>Nội dung đặt hàng:</strong> ${f.subject} — <strong>Tổng giá trị đơn hàng:</strong> <strong>${f.amount}</strong> (<em>${numberToVietnameseWords(f.amount, 'vnd')}</em>).</p>
<p><strong>Thời hạn giao hàng:</strong> Trong vòng 05 ngày làm việc kể từ ngày xác nhận PO.</p>
${nd30SignBlock(f)}`,
  },

  // ==================== 5. ĐƠN TỪ – CÁ NHÂN – HỌC THUẬT (8) ====================
  {
    id: 'per_xacnhan_ct',
    category: 'personal',
    title: 'Giấy xác nhận công tác & thu nhập',
    subtitle: 'Dùng làm hồ sơ ngân hàng / visa',
    codePrefix: 'GXN',
    docTypeLabel: 'GIẤY XÁC NHẬN',
    buildBody: makeStandardAdminDoc(
      'GIẤY XÁC NHẬN CÔNG TÁC & THU NHẬP',
      'Xác nhận cho Ông/Bà {{COUNTERPARTY}}',
      [
        '<strong>{{COMPANY}}</strong> xác nhận Ông/Bà <strong>{{COUNTERPARTY}}</strong> hiện đang công tác chính thức tại Công ty với chức danh: {{SUBJECT}}.',
        'Mức thu nhập bình quân hàng tháng: <strong>{{AMOUNT}}</strong> (<em>Bằng chữ: {{AMOUNT_WORDS}}</em>). Giấy này cấp theo đề nghị của cá nhân để hoàn thiện hồ sơ hành chính.',
      ],
      'GXN'
    ),
  },
  {
    id: 'per_cv',
    category: 'personal',
    title: 'Hồ sơ năng lực cá nhân (CV Chuyên nghiệp)',
    subtitle: 'Bố cục hiện đại, rõ mục tiêu & kinh nghiệm',
    codePrefix: 'CV',
    docTypeLabel: 'CURRICULUM VITAE',
    buildBody: (f) => `
<h1 style="margin-bottom:4px;">${f.counterparty.toUpperCase()}</h1>
<p><strong>Vị trí ứng tuyển:</strong> ${f.subject} &nbsp;|&nbsp; <strong>Thành phố:</strong> ${f.city}</p>
<hr/>
<h3>1. MỤC TIÊU NGHỀ NGHIỆP</h3>
<p>Ứng dụng kinh nghiệm chuyên môn và tư duy giải quyết vấn đề để đóng góp trực tiếp vào mục tiêu tăng trưởng của ${f.company}.</p>
<h3>2. KINH NGHIỆM LÀM VIỆC</h3>
<p><strong>Chuyên viên cao cấp (2023 – Nay):</strong> Phụ trách triển khai ${f.subject}, tối ưu hiệu suất công việc tăng 35%.</p>
<h3>3. HỌC VẤN &amp; KỸ NĂNG</h3>
<p>Cử nhân Kinh tế / Công nghệ Thông tin — Thành thạo Microsoft Office 365, quản trị dự án &amp; tiếng Anh giao tiếp.</p>`,
  },
  {
    id: 'per_cover_letter',
    category: 'personal',
    title: 'Thư xin việc (Cover Letter)',
    subtitle: 'Ấn tượng gửi nhà tuyển dụng',
    codePrefix: 'CL',
    docTypeLabel: 'THƯ ỨNG TUYỂN',
    buildBody: (f) => `
<p><strong>Kính gửi:</strong> Bộ phận Tuyển dụng — ${f.company}</p>
<h2 style="text-align:center;">THƯ ỨNG TUYỂN VỊ TRÍ ${f.subject.toUpperCase()}</h2>
<p>Tôi tên là <strong>${f.counterparty}</strong>. Qua thông tin tuyển dụng của Quý Công ty, tôi rất ấn tượng với tầm nhìn phát triển và xin ứng tuyển vào vị trí <strong>${f.subject}</strong>.</p>
<p>Với kinh nghiệm thực tiễn cùng tinh thần trách nhiệm cao, tôi tin mình có thể nhanh chóng hòa nhập và tạo giá trị thực chất cho đội ngũ. Rất mong có cơ hội trao đổi trực tiếp tại buổi phỏng vấn. Trân trọng cảm ơn!</p>
<p style="text-align:right;"><em>${f.city}, ${f.dateStr}</em><br/><strong>${f.counterparty}</strong></p>`,
  },
  {
    id: 'per_don_kiennghi',
    category: 'personal',
    title: 'Đơn kiến nghị / đề xuất cải tiến',
    subtitle: 'Trình bày vấn đề & giải pháp rõ ràng',
    codePrefix: 'ĐKN',
    docTypeLabel: 'ĐƠN KIẾN NGHỊ',
    buildBody: (f) => `
<p style="text-align:center;"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/><strong><u>Độc lập - Tự do - Hạnh phúc</u></strong></p>
<h2 style="text-align:center;">ĐƠN KIẾN NGHỊ &amp; ĐỀ XUẤT</h2>
<p><strong>Kính gửi:</strong> ${f.company}</p>
<p>Tôi tên là: <strong>${f.counterparty}</strong>. Nay tôi làm đơn này kính đề nghị Quý Cơ quan xem xét, giải quyết nội dung: <strong>${f.subject}</strong>.</p>
<p>Rất mong nhận được sự quan tâm và phản hồi sớm. Xin chân thành cảm ơn!</p>
<p style="text-align:right;"><em>${f.city}, ${f.dateStr}</em><br/><strong>${f.counterparty}</strong></p>`,
  },
  {
    id: 'per_thoathuan_ds',
    category: 'personal',
    title: 'Biên bản thỏa thuận dân sự / vay mượn',
    subtitle: 'Đầy đủ số tiền bằng chữ, thời hạn & cam kết',
    codePrefix: 'BBTT',
    docTypeLabel: 'THỎA THUẬN DÂN SỰ',
    buildBody: (f) => `
<p style="text-align:center;"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/><strong><u>Độc lập - Tự do - Hạnh phúc</u></strong></p>
<h2 style="text-align:center;">BIÊN BẢN THỎA THUẬN</h2>
<p>Hôm nay, ${f.dateStr}, tại ${f.city}, giữa <strong>${f.signerName}</strong> (Bên A) và <strong>${f.counterparty}</strong> (Bên B) tự nguyện lập thỏa thuận về việc: <strong>${f.subject}</strong>.</p>
<p><strong>Giá trị thỏa thuận:</strong> <strong>${f.amount}</strong> (<em>Bằng chữ: ${numberToVietnameseWords(f.amount, 'vnd')}</em>). Hai bên hoàn toàn minh mẫn và cam kết thực hiện đúng nội dung đã ký.</p>
${dualSignBlock('Bên B', f.counterparty, 'Bên A', f.signerName)}`,
  },
  {
    id: 'per_decuong_lv',
    category: 'personal',
    title: 'Đề cương luận văn / báo cáo thực tập',
    subtitle: 'Cấu trúc chuẩn 3 chương học thuật',
    codePrefix: 'LV',
    docTypeLabel: 'ĐỀ CƯƠNG LUẬN VĂN',
    buildBody: (f) => `
<h1 style="text-align:center;">ĐỀ CƯƠNG CHI TIẾT LUẬN VĂN TỐT NGHIỆP</h1>
<p style="text-align:center;"><strong>Đề tài:</strong> ${f.subject}</p>
<p style="text-align:center;"><strong>Sinh viên thực hiện:</strong> ${f.counterparty} &nbsp;|&nbsp; <strong>Đơn vị nghiên cứu:</strong> ${f.company}</p>
<h2>CHƯƠNG 1. CƠ SỞ LÝ LUẬN VÀ TỔNG QUAN NGHIÊN CỨU</h2>
<p>1.1. Khái niệm và vai trò của vấn đề nghiên cứu.<br/>1.2. Tổng quan tình hình nghiên cứu trong và ngoài nước.</p>
<h2>CHƯƠNG 2. THỰC TRẠNG TẠI ${f.company.toUpperCase()}</h2>
<p>2.1. Giới thiệu tổng quan đơn vị.<br/>2.2. Phân tích số liệu thực trạng và các điểm nghẽn.</p>
<h2>CHƯƠNG 3. GIẢI PHÁP VÀ KIẾN NGHỊ HOÀN THIỆN</h2>
<p>3.1. Nhóm giải pháp trọng tâm.<br/>3.2. Lộ trình triển khai và kiến nghị.</p>`,
  },
  {
    id: 'per_nhatky_tt',
    category: 'personal',
    title: 'Nhật ký thực tập doanh nghiệp theo tuần',
    subtitle: 'Bảng theo dõi công việc & xác nhận hướng dẫn',
    codePrefix: 'NKTT',
    docTypeLabel: 'NHẬT KÝ THỰC TẬP',
    buildBody: (f) => `
<h2 style="text-align:center;">NHẬT KÝ THỰC TẬP DOANH NGHIỆP</h2>
<p><strong>Sinh viên:</strong> ${f.counterparty} &nbsp;|&nbsp; <strong>Đơn vị tiếp nhận:</strong> ${f.company} &nbsp;|&nbsp; <strong>Chủ đề:</strong> ${f.subject}</p>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:16%"/><col style="width:44%"/><col style="width:40%"/></colgroup>
  <thead><tr><th>Tuần</th><th>Công việc thực hiện</th><th>Kết quả &amp; Bài học kinh nghiệm</th></tr></thead>
  <tbody>
    <tr><td>Tuần 1</td><td>Làm quen quy trình &amp; tài liệu nội bộ</td><td>Hiểu rõ cơ cấu vận hành đơn vị</td></tr>
    <tr><td>Tuần 2</td><td>Tham gia hỗ trợ ${f.subject}</td><td>Hoàn thành báo cáo phân tích đầu tiên</td></tr>
  </tbody>
</table>
${dualSignBlock('Sinh viên thực tập', f.counterparty, 'Cán bộ hướng dẫn', f.signerName)}`,
  },
  {
    id: 'per_xacnhan_luong',
    category: 'personal',
    title: 'Đơn xin xác nhận bảng lương 3 tháng gần nhất',
    subtitle: 'Kèm bảng kê thu nhập rõ ràng',
    codePrefix: 'XNBL',
    docTypeLabel: 'XÁC NHẬN BẢNG LƯƠNG',
    buildBody: (f) => `
${nd30Header(f, 'XNBL')}
<h2 style="text-align:center;">BẢNG XÁC NHẬN THU NHẬP 03 THÁNG</h2>
<p>Xác nhận thu nhập thực lĩnh của Ông/Bà <strong>${f.counterparty}</strong> (Bộ phận: ${f.subject}):</p>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:30%"/><col style="width:35%"/><col style="width:35%"/></colgroup>
  <thead><tr><th>Tháng</th><th>Hình thức chi trả</th><th>Thu nhập thực lĩnh</th></tr></thead>
  <tbody>
    <tr><td>Tháng gần nhất 1</td><td>Chuyển khoản ngân hàng</td><td>${f.amount}</td></tr>
    <tr><td>Tháng gần nhất 2</td><td>Chuyển khoản ngân hàng</td><td>${f.amount}</td></tr>
    <tr><td>Tháng gần nhất 3</td><td>Chuyển khoản ngân hàng</td><td>${f.amount}</td></tr>
  </tbody>
</table>
<p><strong>Thu nhập trung bình bằng chữ:</strong> <em>${numberToVietnameseWords(f.amount, 'vnd')}</em></p>
${nd30SignBlock(f)}`,
  },

  // ==================== 6. SINH VIÊN – HỌC THUẬT – LUẬN VĂN (10) ====================
  {
    id: 'stu_khoaluan_full',
    category: 'student',
    title: 'Khung Khóa luận / Luận văn Tốt nghiệp chuẩn ĐH',
    subtitle: 'Trang bìa, Lời cam đoan, Lời cảm ơn, Mục lục & 3 Chương',
    codePrefix: 'KLTN',
    docTypeLabel: 'KHÓA LUẬN TỐT NGHIỆP',
    buildBody: (f) => `
<p style="text-align:center;"><strong>BỘ GIÁO DỤC VÀ ĐÀO TẠO</strong><br/><strong>${f.company.toUpperCase()}</strong></p>
<p style="text-align:center;margin-top:28px;"><strong>KHÓA LUẬN TỐT NGHIỆP ĐẠI HỌC</strong></p>
<h1 style="text-align:center;margin-top:16px;">${f.subject.toUpperCase()}</h1>
<table style="width:82%;margin:24px auto;border-collapse:collapse;">
  <tbody>
    <tr><td style="border:none;padding:4px;width:42%;"><strong>Sinh viên thực hiện:</strong></td><td style="border:none;padding:4px;">${f.counterparty}</td></tr>
    <tr><td style="border:none;padding:4px;"><strong>Mã số sinh viên:</strong></td><td style="border:none;padding:4px;">SV${f.docNumber.replace(/\D/g, '') || '2026001'}</td></tr>
    <tr><td style="border:none;padding:4px;"><strong>Giảng viên hướng dẫn:</strong></td><td style="border:none;padding:4px;">${f.signerName} (${f.signerTitle})</td></tr>
  </tbody>
</table>
<p style="text-align:center;margin-top:32px;"><em>${f.city}, ${f.dateStr}</em></p>
<div class="word-page-break" contenteditable="false"></div>
<h2>LỜI CAM ĐOAN</h2>
<p>Tôi xin cam đoan khóa luận tốt nghiệp với đề tài "<strong>${f.subject}</strong>" là công trình nghiên cứu độc lập của bản thân dưới sự hướng dẫn của ${f.signerName}. Các số liệu, kết quả trình bày là trung thực và chưa từng công bố trước đây.</p>
<h2>LỜI CẢM ƠN</h2>
<p>Em xin gửi lời cảm ơn chân thành tới quý Thầy/Cô ${f.company} và đặc biệt là ${f.signerName} đã tận tình định hướng trong suốt quá trình nghiên cứu.</p>
<div class="word-page-break" contenteditable="false"></div>
<h1>CHƯƠNG 1. TỔNG QUAN NGHIÊN CỨU</h1>
<h2>1.1. Tính cấp thiết của đề tài</h2>
<p>Trình bày bối cảnh thực tiễn, lý do chọn đề tài và khoảng trống nghiên cứu hiện nay.</p>
<h2>1.2. Mục tiêu, đối tượng và phạm vi nghiên cứu</h2>
<ul><li><strong>Mục tiêu:</strong> Phân tích thực trạng và đề xuất giải pháp nâng cao hiệu quả cho ${f.subject}.</li><li><strong>Phương pháp:</strong> Định tính kết hợp khảo sát định lượng &amp; phân tích số liệu.</li></ul>
<h1>CHƯƠNG 2. CƠ SỞ LÝ LUẬN VÀ PHÂN TÍCH THỰC TRẠNG</h1>
<p>Hệ thống hóa khái niệm nền tảng, mô hình nghiên cứu và tổng hợp bảng số liệu khảo sát thực tế.</p>
<h1>CHƯƠNG 3. GIẢI PHÁP VÀ KIẾN NGHỊ</h1>
<p>Đề xuất lộ trình triển khai, đánh giá tác động và hướng nghiên cứu tiếp theo.</p>
<h2>TÀI LIỆU THAM KHẢO</h2>
<p>[1] Nguyễn Văn A (2025). <em>Phương pháp Nghiên cứu Khoa học trong Kinh tế &amp; Công nghệ</em>. NXB Đại học Quốc gia.</p>`,
  },
  {
    id: 'stu_tieuluan_apa',
    category: 'student',
    title: 'Tiểu luận Môn học chuẩn APA / IEEE',
    subtitle: 'Tóm tắt (Abstract), Từ khóa, Nội dung & Tài liệu tham khảo',
    codePrefix: 'TL',
    docTypeLabel: 'TIỂU LUẬN MÔN HỌC',
    buildBody: (f) => `
<p style="text-align:center;"><strong>${f.company.toUpperCase()}</strong><br/><em>BÀI TIỂU LUẬN KẾT THÚC HỌC PHẦN</em></p>
<h1 style="text-align:center;">${f.subject}</h1>
<p style="text-align:center;"><strong>Sinh viên:</strong> ${f.counterparty} &nbsp;|&nbsp; <strong>GVHD:</strong> ${f.signerName} &nbsp;|&nbsp; ${f.dateStr}</p>
<div class="word-callout"><strong>Tóm tắt (Abstract):</strong> Bài tiểu luận phân tích chuyên sâu chủ đề ${f.subject}, tổng hợp dữ liệu thực nghiệm và đưa ra khuyến nghị ứng dụng thực tiễn.<br/><strong>Từ khóa:</strong> Nghiên cứu, Phân tích, Đổi mới, ${f.city}.</div>
<h2>1. Đặt vấn đề</h2>
<p>Nêu bối cảnh và câu hỏi nghiên cứu trọng tâm của học phần.</p>
<h2>2. Phân tích &amp; Thảo luận</h2>
<p>Trình bày lập luận khoa học, dẫn chứng thực tế và so sánh các quan điểm học thuật.</p>
<h2>3. Kết luận</h2>
<p>Tổng kết phát hiện chính và bài học ứng dụng.</p>
<h2>Tài liệu tham khảo (Chuẩn APA 7th)</h2>
<p>Trần, M. H. (2025). <em>Chuyển đổi số và quản trị hiện đại</em>. NXB Khoa học &amp; Kỹ thuật.</p>`,
  },
  {
    id: 'stu_baocao_thuctap',
    category: 'student',
    title: 'Báo cáo Thực tập Doanh nghiệp cuối khóa',
    subtitle: 'Kèm phiếu nhận xét của Đơn vị thực tập & Giảng viên',
    codePrefix: 'BCTT',
    docTypeLabel: 'BÁO CÁO THỰC TẬP',
    buildBody: (f) => `
<h1 style="text-align:center;">BÁO CÁO THỰC TẬP TỐT NGHIỆP</h1>
<p style="text-align:center;"><strong>Đề tài:</strong> ${f.subject}</p>
<p><strong>Sinh viên thực tập:</strong> ${f.counterparty} &nbsp;|&nbsp; <strong>Đơn vị tiếp nhận:</strong> ${f.company}</p>
<h2>PHẦN 1. GIỚI THIỆU TỔNG QUAN ĐƠN VỊ THỰC TẬP</h2>
<p>Lịch sử hình thành, cơ cấu tổ chức phòng ban, lĩnh vực hoạt động và thành tựu nổi bật của ${f.company}.</p>
<h2>PHẦN 2. NỘI DUNG CÔNG VIỆC THỰC TẬP</h2>
<p>Mô tả chi tiết quy trình nghiệp vụ đã tham gia liên quan đến <strong>${f.subject}</strong>, công cụ sử dụng và kết quả định lượng đạt được.</p>
<h2>PHẦN 3. NHẬN XÉT &amp; KIẾN NGHỊ HOÀN THIỆN</h2>
<p>Đánh giá ưu điểm, hạn chế quan sát được và đề xuất giải pháp cải tiến cho doanh nghiệp.</p>
<h2>PHIẾU NHẬN XÉT CỦA ĐƠN VỊ THỰC TẬP</h2>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:45%"/><col style="width:20%"/><col style="width:35%"/></colgroup>
  <thead><tr><th>Tiêu chí đánh giá</th><th>Điểm (/10)</th><th>Nhận xét chi tiết</th></tr></thead>
  <tbody>
    <tr><td>Ý thức kỷ luật &amp; tác phong công sở</td><td>9.5</td><td>Đi làm đúng giờ, chủ động phối hợp</td></tr>
    <tr><td>Năng lực chuyên môn &amp; hoàn thành nhiệm vụ</td><td>9.0</td><td>Nắm bắt nhanh quy trình nghiệp vụ</td></tr>
  </tbody>
</table>
${dualSignBlock('Sinh viên thực tập', f.counterparty, 'Xác nhận của Đơn vị thực tập', f.signerName)}`,
  },
  {
    id: 'stu_don_thuctap',
    category: 'student',
    title: 'Đơn xin Thực tập tại Doanh nghiệp',
    subtitle: 'Trình bày mục tiêu, thời gian & cam kết bảo mật',
    codePrefix: 'ĐXTT',
    docTypeLabel: 'ĐƠN XIN THỰC TẬP',
    buildBody: (f) => `
<p style="text-align:center;"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/><strong><u>Độc lập - Tự do - Hạnh phúc</u></strong></p>
<h2 style="text-align:center;">ĐƠN XIN THỰC TẬP TỐT NGHIỆP</h2>
<p><strong>Kính gửi:</strong> Ban Giám đốc &amp; Phòng Nhân sự — ${f.company}</p>
<p>Em tên là: <strong>${f.counterparty}</strong>, hiện là sinh viên năm cuối chuyên ngành liên quan đến <strong>${f.subject}</strong>.</p>
<p>Với mong muốn được trải nghiệm môi trường làm việc thực tế và vận dụng kiến thức đã học, em làm đơn này kính đề nghị Quý Công ty xem xét tiếp nhận em vào thực tập trong thời gian 03 tháng kể từ ${f.dateStr}.</p>
<p>Em cam kết chấp hành nghiêm nội quy lao động, bảo mật tuyệt đối thông tin nội bộ và hoàn thành tốt mọi nhiệm vụ được giao.</p>
<p style="text-align:right;"><em>${f.city}, ${f.dateStr}</em><br/><strong>Người làm đơn</strong><br/><br/><strong>${f.counterparty}</strong></p>`,
  },
  {
    id: 'stu_don_baoluu',
    category: 'student',
    title: 'Đơn xin Bảo lưu kết quả / Gia hạn học phí',
    subtitle: 'Gửi Phòng Đào tạo / Ban Giám hiệu nhà trường',
    codePrefix: 'ĐBL',
    docTypeLabel: 'ĐƠN XIN BẢO LƯU',
    buildBody: (f) => `
<p style="text-align:center;"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/><strong><u>Độc lập - Tự do - Hạnh phúc</u></strong></p>
<h2 style="text-align:center;">ĐƠN XIN BẢO LƯU KẾT QUẢ HỌC TẬP</h2>
<p><strong>Kính gửi:</strong> Ban Giám hiệu &amp; Phòng Công tác Sinh viên — ${f.company}</p>
<p>Em tên là: <strong>${f.counterparty}</strong>. Lý do đề nghị: <strong>${f.subject}</strong>.</p>
<p>Kính mong Quý Nhà trường xem xét chấp thuận cho em được bảo lưu kết quả học tập 01 học kỳ để ổn định điều kiện cá nhân và quay lại hoàn thành chương trình đúng quy chế.</p>
${dualSignBlock('Ý kiến Phụ huynh / Cố vấn học tập', f.signerName, 'Sinh viên làm đơn', f.counterparty)}`,
  },
  {
    id: 'stu_don_phuckhao',
    category: 'student',
    title: 'Đơn xin Phúc khảo bài thi kết thúc học phần',
    subtitle: 'Chuẩn Phòng Khảo thí đại học',
    codePrefix: 'ĐPK',
    docTypeLabel: 'ĐƠN PHÚC KHẢO',
    buildBody: (f) => `
<p style="text-align:center;"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/><strong><u>Độc lập - Tự do - Hạnh phúc</u></strong></p>
<h2 style="text-align:center;">ĐƠN ĐỀ NGHỊ PHÚC KHẢO BÀI THI</h2>
<p><strong>Kính gửi:</strong> Phòng Khảo thí &amp; Đảm bảo Chất lượng — ${f.company}</p>
<p><strong>Họ tên sinh viên:</strong> ${f.counterparty} &nbsp;|&nbsp; <strong>Học phần đề nghị phúc khảo:</strong> ${f.subject}</p>
<p>Sau khi xem kết quả điểm công bố, em nhận thấy điểm số chưa phản ánh đúng phần bài làm của mình. Kính đề nghị Quý Phòng xem xét chấm phúc khảo theo quy định hiện hành.</p>
<p style="text-align:right;"><em>${f.city}, ${f.dateStr}</em><br/><strong>${f.counterparty}</strong></p>`,
  },
  {
    id: 'stu_nckh',
    category: 'student',
    title: 'Thuyết minh Đề tài Nghiên cứu Khoa học Sinh viên',
    subtitle: 'Mục tiêu, tiến độ thực hiện & dự trù kinh phí',
    codePrefix: 'NCKH',
    docTypeLabel: 'THUYẾT MINH NCKH',
    buildBody: (f) => `
<h1 style="text-align:center;">THUYẾT MINH ĐỀ TÀI NGHIÊN CỨU KHOA HỌC SINH VIÊN</h1>
<p><strong>Tên đề tài:</strong> ${f.subject}</p>
<p><strong>Chủ nhiệm đề tài:</strong> ${f.counterparty} &nbsp;|&nbsp; <strong>GV Hướng dẫn:</strong> ${f.signerName} &nbsp;|&nbsp; <strong>Đơn vị:</strong> ${f.company}</p>
<h3>1. Tính mới và Mục tiêu nghiên cứu</h3>
<p>Giải quyết bài toán thực tiễn với phương pháp tiếp cận định lượng hiện đại và khả năng nhân rộng cao.</p>
<h3>2. Tiến độ thực hiện (06 tháng)</h3>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:20%"/><col style="width:50%"/><col style="width:30%"/></colgroup>
  <thead><tr><th>Giai đoạn</th><th>Nội dung công việc</th><th>Sản phẩm đầu ra</th></tr></thead>
  <tbody>
    <tr><td>Tháng 1–2</td><td>Tổng quan tài liệu &amp; thiết kế bảng hỏi</td><td>Đề cương &amp; Bộ công cụ</td></tr>
    <tr><td>Tháng 3–4</td><td>Thu thập dữ liệu &amp; phân tích mô hình</td><td>Bộ dữ liệu &amp; Kết quả xử lý</td></tr>
    <tr><td>Tháng 5–6</td><td>Viết báo cáo tổng kết &amp; nghiệm thu</td><td>Báo cáo toàn văn &amp; Slide</td></tr>
  </tbody>
</table>
<p><strong>Kinh phí dự trù:</strong> <strong>${f.amount}</strong> (<em>${numberToVietnameseWords(f.amount, 'vnd')}</em>).</p>`,
  },
  {
    id: 'stu_cv_fresher',
    category: 'student',
    title: 'CV Sinh viên Mới ra trường / Thực tập sinh (ATS)',
    subtitle: 'Bố cục tối ưu hệ thống lọc CV, nhấn mạnh GPA & Đồ án',
    codePrefix: 'CV-SV',
    docTypeLabel: 'CV SINH VIÊN',
    buildBody: (f) => `
<h1 style="margin-bottom:2px;">${f.counterparty.toUpperCase()}</h1>
<p><strong>Ứng tuyển:</strong> Thực tập sinh / Fresher ${f.subject} &nbsp;|&nbsp; <strong>Khu vực:</strong> ${f.city} &nbsp;|&nbsp; <strong>Email:</strong> sinhvien@email.edu.vn</p>
<hr/>
<h3>HỌC VẤN</h3>
<p><strong>${f.company}</strong> — GPA: 3.65/4.0 (Loại Giỏi) · Chứng chỉ IELTS 7.0 &amp; MOS Excel Expert.</p>
<h3>ĐỒ ÁN &amp; HOẠT ĐỘNG NỔI BẬT</h3>
<ul>
  <li><strong>Nhóm trưởng Đồ án ${f.subject}:</strong> Phân tích dữ liệu và trình bày giải pháp đạt điểm 9.5/10.</li>
  <li><strong>CLB Học thuật &amp; Tình nguyện:</strong> Điều phối sự kiện quy mô 300 sinh viên, quản lý ngân sách ${f.amount}.</li>
</ul>
<h3>KỸ NĂNG CHUYÊN MÔN</h3>
<p>Microsoft Word chuẩn NĐ 30, Excel nâng cao (Pivot, VLOOKUP, Dashboard), PowerPoint thuyết trình &amp; tư duy làm việc nhóm.</p>`,
  },
  {
    id: 'stu_thu_gioithieu',
    category: 'student',
    title: 'Thư giới thiệu Học bổng / Du học (Recommendation)',
    subtitle: 'Thư xác nhận năng lực từ Giảng viên / Quản lý',
    codePrefix: 'LOR',
    docTypeLabel: 'THƯ GIỚI THIỆU',
    buildBody: (f) => `
<p><strong>${f.company.toUpperCase()}</strong><br/><em>${f.city}, ${f.dateStr}</em></p>
<h2 style="text-align:center;">THƯ GIỚI THIỆU (LETTER OF RECOMMENDATION)</h2>
<p><strong>Kính gửi:</strong> Hội đồng Xét tuyển Học bổng &amp; Tuyển sinh</p>
<p>Tôi là <strong>${f.signerName}</strong> (${f.signerTitle} tại ${f.company}). Tôi rất hân hạnh viết thư này để trân trọng giới thiệu ứng viên <strong>${f.counterparty}</strong> cho chương trình <strong>${f.subject}</strong>.</p>
<p>Trong quá trình học tập và nghiên cứu, ${f.counterparty} luôn thể hiện tư duy phân tích sắc bén, tinh thần chủ động và phẩm chất lãnh đạo nổi bật trong top 5% sinh viên xuất sắc nhất.</p>
<p>Tôi hoàn toàn tin tưởng ứng viên sẽ gặt hái nhiều thành công và đóng góp giá trị tích cực cho chương trình.</p>
<p style="text-align:right;"><strong>Trân trọng,</strong><br/><strong>${f.signerName}</strong><br/><em>${f.signerTitle}</em></p>`,
  },
  {
    id: 'stu_hop_nhom',
    category: 'student',
    title: 'Biên bản Họp nhóm & Đánh giá % Đóng góp Bài tập lớn',
    subtitle: 'Bảng phân công deadline & chấm điểm chéo thành viên',
    codePrefix: 'BBN',
    docTypeLabel: 'BIÊN BẢN NHÓM',
    buildBody: (f) => `
<h2 style="text-align:center;">BIÊN BẢN PHÂN CÔNG &amp; ĐÁNH GIÁ NHÓM BÀI TẬP LỚN</h2>
<p><strong>Học phần / Đề tài:</strong> ${f.subject} &nbsp;|&nbsp; <strong>Nhóm trưởng:</strong> ${f.counterparty} &nbsp;|&nbsp; <strong>Ngày họp:</strong> ${f.dateStr}</p>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:26%"/><col style="width:36%"/><col style="width:18%"/><col style="width:20%"/></colgroup>
  <thead><tr><th>Thành viên</th><th>Nhiệm vụ phụ trách</th><th>Deadline</th><th>% Hoàn thành</th></tr></thead>
  <tbody>
    <tr><td>${f.counterparty} (Nhóm trưởng)</td><td>Tổng hợp khung đề tài, biên tập Word &amp; rà soát</td><td>Thứ 6</td><td>100%</td></tr>
    <tr><td>Thành viên 2</td><td>Thu thập số liệu thực tế &amp; xử lý bảng Excel</td><td>Thứ 5</td><td>100%</td></tr>
    <tr><td>Thành viên 3</td><td>Thiết kế Slide PowerPoint &amp; thuyết trình</td><td>Thứ 7</td><td>100%</td></tr>
  </tbody>
</table>
<p>Tất cả thành viên thống nhất mức phân chia điểm đóng góp và ký xác nhận bên dưới.</p>`,
  },

  // ==================== 7. MARKETING – STARTUP – QUẢN TRỊ DỰ ÁN (9) ====================
  {
    id: 'mkt_imc_plan',
    category: 'startup_mkt',
    title: 'Kế hoạch Chiến dịch Marketing Tổng thể (IMC Plan)',
    subtitle: 'Mục tiêu, Chân dung KH, Thông điệp, Kênh & Ngân sách KPI',
    codePrefix: 'IMC',
    docTypeLabel: 'KẾ HOẠCH MARKETING',
    buildBody: (f) => `
<h1 style="text-align:center;">KẾ HOẠCH CHIẾN DỊCH MARKETING (IMC PLAN)</h1>
<p style="text-align:center;"><strong>Chiến dịch:</strong> ${f.subject} &nbsp;|&nbsp; <strong>Đơn vị:</strong> ${f.company} &nbsp;|&nbsp; <strong>Ngân sách:</strong> ${f.amount}</p>
<h2>1. Mục tiêu chiến dịch (SMART)</h2>
<ul><li>Tăng độ nhận diện thương hiệu đạt 500.000 lượt tiếp cận tự nhiên &amp; trả phí.</li><li>Chuyển đổi tối thiểu 1.500 khách hàng tiềm năng (MQL) với ROAS &ge; 4.0x.</li></ul>
<h2>2. Phân bổ Kênh &amp; Ngân sách</h2>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:28%"/><col style="width:22%"/><col style="width:25%"/><col style="width:25%"/></colgroup>
  <thead><tr><th>Kênh triển khai</th><th>Tỷ trọng</th><th>Nội dung chủ đạo</th><th>KPI cam kết</th></tr></thead>
  <tbody>
    <tr><td>Facebook / TikTok Ads</td><td>45%</td><td>Video ngắn case-study &amp; ưu đãi</td><td>1.000 Leads</td></tr>
    <tr><td>SEO / Content / PR</td><td>30%</td><td>Bài chuyên sâu &amp; Landing Page</td><td>20.000 Traffic</td></tr>
    <tr><td>Email / CRM / Sự kiện</td><td>25%</td><td>Webinar &amp; chăm sóc giữ chân</td><td>Tỷ lệ chốt 18%</td></tr>
  </tbody>
</table>
${dualSignBlock('Trưởng nhóm Marketing', f.counterparty, 'Phê duyệt ngân sách', f.signerName)}`,
  },
  {
    id: 'mkt_okr_quarter',
    category: 'startup_mkt',
    title: 'Bảng Mục tiêu & Kết quả then chốt (OKR Quý)',
    subtitle: 'Căn chỉnh Objective – Key Results – Tỷ lệ hoàn thành',
    codePrefix: 'OKR',
    docTypeLabel: 'BẢNG OKR QUÝ',
    buildBody: (f) => `
<h1 style="text-align:center;">BẢNG QUẢN TRỊ MỤC TIÊU OKR QUÝ</h1>
<p><strong>Đơn vị / Team:</strong> ${f.company} &nbsp;|&nbsp; <strong>Phụ trách:</strong> ${f.counterparty} &nbsp;|&nbsp; <strong>Trọng tâm:</strong> ${f.subject}</p>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:28%"/><col style="width:42%"/><col style="width:15%"/><col style="width:15%"/></colgroup>
  <thead><tr><th>Objective (Mục tiêu)</th><th>Key Results (Kết quả đo lường)</th><th>Mục tiêu</th><th>Tiến độ</th></tr></thead>
  <tbody>
    <tr><td rowspan="2"><strong>O1:</strong> Tăng trưởng đột phá ${f.subject}</td><td>KR1: Doanh thu mới đạt ${f.amount}</td><td>100%</td><td>75%</td></tr>
    <tr><td>KR2: Chỉ số hài lòng NPS khách hàng &ge; 65</td><td>65 điểm</td><td>82%</td></tr>
    <tr><td><strong>O2:</strong> Tối ưu hiệu suất vận hành</td><td>KR1: Giảm 30% thời gian xử lý quy trình nội bộ</td><td>-30%</td><td>90%</td></tr>
  </tbody>
</table>`,
  },
  {
    id: 'mkt_prd_spec',
    category: 'startup_mkt',
    title: 'Tài liệu Đặc tả Sản phẩm (PRD – Product Spec)',
    subtitle: 'Bối cảnh, User Stories, Tiêu chí nghiệm thu & Lộ trình',
    codePrefix: 'PRD',
    docTypeLabel: 'ĐẶC TẢ SẢN PHẨM',
    buildBody: (f) => `
<h1>PRODUCT REQUIREMENTS DOCUMENT (PRD)</h1>
<p><strong>Tính năng / Sản phẩm:</strong> ${f.subject} &nbsp;|&nbsp; <strong>Product Owner:</strong> ${f.counterparty} &nbsp;|&nbsp; <strong>Ngày cập nhật:</strong> ${f.dateStr}</p>
<h2>1. Vấn đề cần giải quyết (Problem Statement)</h2>
<p>Người dùng gặp khó khăn trong việc đồng bộ quy trình và tốn thời gian thao tác thủ công. Phiên bản này tự động hóa luồng cốt lõi.</p>
<h2>2. User Stories &amp; Tiêu chí nghiệm thu (Acceptance Criteria)</h2>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:15%"/><col style="width:45%"/><col style="width:40%"/></colgroup>
  <thead><tr><th>Mã</th><th>User Story</th><th>Tiêu chí nghiệm thu (AC)</th></tr></thead>
  <tbody>
    <tr><td>US-01</td><td>Là người dùng, tôi muốn tạo mẫu nhanh trong 1 chạm</td><td>Phản hồi &lt; 300ms, hoạt động mượt trên cả Desktop &amp; Mobile</td></tr>
    <tr><td>US-02</td><td>Là quản trị viên, tôi muốn xuất báo cáo PDF/DOCX</td><td>Giữ nguyên bố cục chuẩn A4, không lỗi font tiếng Việt</td></tr>
  </tbody>
</table>
<h2>3. Chỉ số đo lường thành công (Success Metrics)</h2>
<p>Tỷ lệ kích hoạt tính năng đạt &ge; 60% người dùng hoạt động trong 30 ngày đầu ra mắt.</p>`,
  },
  {
    id: 'mkt_sop_process',
    category: 'startup_mkt',
    title: 'Quy trình Vận hành Chuẩn (SOP Doanh nghiệp)',
    subtitle: 'Phạm vi áp dụng, Lưu đồ 5 bước & Trách nhiệm RACI',
    codePrefix: 'SOP',
    docTypeLabel: 'QUY TRÌNH CHUẨN SOP',
    buildBody: (f) => `
${nd30Header(f, 'SOP')}
<h2 style="text-align:center;">QUY TRÌNH VẬN HÀNH CHUẨN (SOP)</h2>
<p style="text-align:center;"><strong>Tên quy trình:</strong> ${f.subject}</p>
<p><strong>1. Mục đích &amp; Phạm vi:</strong> Chuẩn hóa thao tác nghiệp vụ, giảm sai sót dưới 1% trên toàn bộ bộ phận thuộc ${f.company}.</p>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:14%"/><col style="width:36%"/><col style="width:25%"/><col style="width:25%"/></colgroup>
  <thead><tr><th>Bước</th><th>Nội dung thực hiện</th><th>Người phụ trách</th><th>SLA thời gian</th></tr></thead>
  <tbody>
    <tr><td>Bước 1</td><td>Tiếp nhận yêu cầu &amp; phân loại hồ sơ</td><td>${f.counterparty}</td><td>Trong 02 giờ</td></tr>
    <tr><td>Bước 2</td><td>Thẩm định chuyên môn &amp; kiểm tra chéo</td><td>Trưởng nhóm</td><td>Trong 04 giờ</td></tr>
    <tr><td>Bước 3</td><td>Phê duyệt ban hành &amp; lưu trữ hệ thống</td><td>${f.signerName}</td><td>Trong 01 ngày</td></tr>
  </tbody>
</table>
${nd30SignBlock(f)}`,
  },
  {
    id: 'mkt_press_release',
    category: 'startup_mkt',
    title: 'Thông cáo Báo chí (Press Release)',
    subtitle: 'Cấu trúc chuẩn PR, Trích dẫn Lãnh đạo & Liên hệ Truyền thông',
    codePrefix: 'PR',
    docTypeLabel: 'THÔNG CÁO BÁO CHÍ',
    buildBody: (f) => `
<p style="text-align:right;"><strong>THÔNG CÁO BÁO CHÍ · PHÁT HÀNH NGAY</strong></p>
<h1>${f.company.toUpperCase()} CHÍNH THỨC RA MẮT ${f.subject.toUpperCase()}</h1>
<p><em>${f.city}, ${f.dateStr}</em> — Hôm nay, <strong>${f.company}</strong> công bố cột mốc quan trọng với việc triển khai <strong>${f.subject}</strong>, hướng tới tối ưu trải nghiệm khách hàng và nâng cao năng suất doanh nghiệp Việt Nam.</p>
<blockquote>"Sứ mệnh của chúng tôi là mang đến giải pháp đột phá, đơn giản nhưng mạnh mẽ, đồng hành cùng sự phát triển bền vững của đối tác." — <strong>${f.signerName}</strong>, ${f.signerTitle} ${f.company} chia sẻ.</blockquote>
<h3>Về ${f.company}</h3>
<p>${f.company} là đơn vị tiên phong trong lĩnh vực công nghệ và dịch vụ doanh nghiệp. <strong>Liên hệ truyền thông:</strong> ${f.counterparty}.</p>`,
  },
  {
    id: 'mkt_agile_sprint',
    category: 'startup_mkt',
    title: 'Biên bản Họp Agile Sprint Review & Retrospective',
    subtitle: 'What Went Well · What to Improve · Action Items',
    codePrefix: 'SPR',
    docTypeLabel: 'SPRINT RETROSPECTIVE',
    buildBody: (f) => `
<h2 style="text-align:center;">BIÊN BẢN SPRINT REVIEW &amp; RETROSPECTIVE</h2>
<p><strong>Dự án / Sprint:</strong> ${f.subject} &nbsp;|&nbsp; <strong>Scrum Master:</strong> ${f.counterparty} &nbsp;|&nbsp; <strong>Ngày:</strong> ${f.dateStr}</p>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:33%"/><col style="width:33%"/><col style="width:34%"/></colgroup>
  <thead><tr><th>Điểm làm tốt (Start/Keep)</th><th>Cần cải thiện (Stop/Fix)</th><th>Hành động Sprint tới (Action)</th></tr></thead>
  <tbody>
    <tr><td>Hoàn thành 95% story points đúng hạn</td><td>Kiểm thử giao diện mobile cần sớm hơn</td><td>Tự động chạy checklist QA trước khi merge</td></tr>
  </tbody>
</table>`,
  },
  {
    id: 'mkt_event_brief',
    category: 'startup_mkt',
    title: 'Kế hoạch Tổ chức Sự kiện / Hội thảo (Event Brief)',
    subtitle: 'Timeline chương trình, Checklist hậu cần & Ngân sách',
    codePrefix: 'EVT',
    docTypeLabel: 'KẾ HOẠCH SỰ KIỆN',
    buildBody: (f) => `
<h1 style="text-align:center;">KẾ HOẠCH TỔ CHỨC SỰ KIỆN / HỘI THẢO</h1>
<p><strong>Tên sự kiện:</strong> ${f.subject} &nbsp;|&nbsp; <strong>Đơn vị tổ chức:</strong> ${f.company} &nbsp;|&nbsp; <strong>Dự toán:</strong> ${f.amount}</p>
<h3>Kịch bản Timeline Chương trình</h3>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:20%"/><col style="width:50%"/><col style="width:30%"/></colgroup>
  <thead><tr><th>Khung giờ</th><th>Hạng mục nội dung</th><th>Phụ trách</th></tr></thead>
  <tbody>
    <tr><td>08:00 – 08:30</td><td>Đón tiếp khách mời, Check-in &amp; Teabreak</td><td>Lễ tân &amp; Hậu cần</td></tr>
    <tr><td>08:30 – 09:00</td><td>Phát biểu khai mạc của ${f.signerName}</td><td>Ban Tổ chức</td></tr>
    <tr><td>09:00 – 11:00</td><td>Tọa đàm chuyên sâu &amp; Hỏi đáp Q&amp;A</td><td>${f.counterparty}</td></tr>
  </tbody>
</table>`,
  },
  {
    id: 'mkt_swot_analysis',
    category: 'startup_mkt',
    title: 'Báo cáo Phân tích Chiến lược SWOT & Đối thủ',
    subtitle: 'Ma trận 4 góc Điểm mạnh – Điểm yếu – Cơ hội – Thách thức',
    codePrefix: 'SWOT',
    docTypeLabel: 'PHÂN TÍCH SWOT',
    buildBody: (f) => `
<h1 style="text-align:center;">PHÂN TÍCH CHIẾN LƯỢC SWOT</h1>
<p style="text-align:center;"><strong>Đối tượng phân tích:</strong> ${f.subject} — ${f.company} (${f.dateStr})</p>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:50%"/><col style="width:50%"/></colgroup>
  <thead><tr><th>ĐIỂM MẠNH (STRENGTHS)</th><th>ĐIỂM YẾU (WEAKNESSES)</th></tr></thead>
  <tbody>
    <tr><td>Sản phẩm tối ưu riêng cho người dùng Việt, chi phí linh hoạt, tốc độ phản hồi nhanh.</td><td>Độ phủ thương hiệu ở phân khúc mới cần tiếp tục mở rộng.</td></tr>
    <tr><th>CƠ HỘI (OPPORTUNITIES)</th><th>THÁCH THỨC (THREATS)</th></tr>
    <tr><td>Xu hướng chuyển đổi số mạnh mẽ ở khối doanh nghiệp SME và sinh viên.</td><td>Cạnh tranh gay gắt về giá và tốc độ cập nhật công nghệ.</td></tr>
  </tbody>
</table>`,
  },
  {
    id: 'mkt_company_profile',
    category: 'startup_mkt',
    title: 'Hồ sơ Giới thiệu Năng lực Doanh nghiệp (Profile)',
    subtitle: 'Tầm nhìn, Sứ mệnh, Dịch vụ lõi & Khách hàng tiêu biểu',
    codePrefix: 'PRO',
    docTypeLabel: 'HỒ SƠ NĂNG LỰC',
    buildBody: (f) => `
<h1 style="text-align:center;">HỒ SƠ NĂNG LỰC DOANH NGHIỆP</h1>
<p style="text-align:center;"><strong>${f.company.toUpperCase()}</strong> · <em>${f.city}</em></p>
<h2>1. Giới thiệu chung</h2>
<p>${f.company} cung cấp giải pháp toàn diện trong lĩnh vực <strong>${f.subject}</strong> với đội ngũ chuyên gia giàu kinh nghiệm và quy trình đạt chuẩn quốc tế.</p>
<h2>2. Tầm nhìn – Sứ mệnh – Giá trị cốt lõi</h2>
<ul><li><strong>Tầm nhìn:</strong> Trở thành đối tác công nghệ &amp; dịch vụ tin cậy hàng đầu khu vực.</li><li><strong>Giá trị cốt lõi:</strong> Tận tâm · Minh bạch · Đổi mới liên tục.</li></ul>
<p><strong>Đại diện liên hệ hợp tác:</strong> ${f.signerName} (${f.signerTitle}).</p>`,
  },

  // ==================== 8. PHÁP LÝ – BẤT ĐỘNG SẢN – GIAO DỊCH (9) ====================
  {
    id: 'leg_thue_nha',
    category: 'legal_property',
    title: 'Hợp đồng Thuê nhà ở / Căn hộ chung cư',
    subtitle: 'Đầy đủ điều khoản đặt cọc, điện nước, sửa chữa & chấm dứt',
    codePrefix: 'HĐTN',
    docTypeLabel: 'HỢP ĐỒNG THUÊ NHÀ',
    buildBody: (f) => `
<p style="text-align:center;"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/><strong><u>Độc lập - Tự do - Hạnh phúc</u></strong></p>
<h2 style="text-align:center;">HỢP ĐỒNG THUÊ NHÀ Ở / CĂN HỘ</h2>
<p>Hôm nay, ${f.dateStr}, tại ${f.city}, chúng tôi gồm:</p>
<p><strong>BÊN CHO THUÊ (Bên A):</strong> Ông/Bà ${f.signerName} — Chủ sở hữu hợp pháp căn hộ/nhà tại: ${f.subject}.</p>
<p><strong>BÊN THUÊ (Bên B):</strong> Ông/Bà ${f.counterparty}.</p>
<p><strong>Điều 1. Giá thuê &amp; Tiền đặt cọc:</strong> Giá thuê hàng tháng là <strong>${f.amount}</strong> (<em>Bằng chữ: ${numberToVietnameseWords(f.amount, 'vnd')}</em>), thanh toán vào ngày 05 hàng tháng. Bên B đặt cọc 02 tháng tiền thuê để đảm bảo thực hiện hợp đồng.</p>
<p><strong>Điều 2. Quyền &amp; Nghĩa vụ hai bên:</strong> Bên A bàn giao nhà và trang thiết bị đúng hiện trạng; Bên B sử dụng đúng mục đích để ở, thanh toán chi phí điện, nước, internet theo thực tế và giữ gìn vệ sinh, an ninh trật tự.</p>
${dualSignBlock('Bên Thuê (Bên B)', f.counterparty, 'Bên Cho Thuê (Bên A)', f.signerName)}`,
  },
  {
    id: 'leg_datcoc_bds',
    category: 'legal_property',
    title: 'Hợp đồng Đặt cọc Mua bán Nhà đất / Bất động sản',
    subtitle: 'Quy định rõ phạt cọc, thời hạn công chứng & nghĩa vụ thuế',
    codePrefix: 'HĐĐC',
    docTypeLabel: 'HỢP ĐỒNG ĐẶT CỌC',
    buildBody: (f) => `
<p style="text-align:center;"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/><strong><u>Độc lập - Tự do - Hạnh phúc</u></strong></p>
<h2 style="text-align:center;">HỢP ĐỒNG ĐẶT CỌC CHUYỂN NHƯỢNG BẤT ĐỘNG SẢN</h2>
<p><strong>Bên Nhận Đặt Cọc (Bên A):</strong> ${f.signerName} &nbsp;|&nbsp; <strong>Bên Đặt Cọc (Bên B):</strong> ${f.counterparty}</p>
<p><strong>Điều 1. Tài sản giao dịch:</strong> Bất động sản tọa lạc tại <strong>${f.subject}</strong> đảm bảo pháp lý sạch, không tranh chấp, không kê biên.</p>
<p><strong>Điều 2. Số tiền đặt cọc:</strong> <strong>${f.amount}</strong> (<em>Bằng chữ: ${numberToVietnameseWords(f.amount, 'vnd')}</em>). Thời hạn ký hợp đồng công chứng mua bán trong vòng 30 ngày kể từ ${f.dateStr}.</p>
<p><strong>Điều 3. Xử lý tiền cọc:</strong> Nếu Bên B từ chối mua sẽ mất tiền cọc; nếu Bên A từ chối bán sẽ hoàn trả tiền cọc và bồi thường số tiền tương đương tiền cọc theo Bộ luật Dân sự 2015.</p>
${dualSignBlock('Bên Đặt Cọc (Bên B)', f.counterparty, 'Bên Nhận Cọc (Bên A)', f.signerName)}`,
  },
  {
    id: 'leg_muaban_xe',
    category: 'legal_property',
    title: 'Hợp đồng Mua bán Xe máy / Ô tô cá nhân',
    subtitle: 'Ghi rõ biển số, số khung/máy, cam kết nguồn gốc hợp pháp',
    codePrefix: 'HĐMBX',
    docTypeLabel: 'MUA BÁN PHƯƠNG TIỆN',
    buildBody: (f) => `
<p style="text-align:center;"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/><strong><u>Độc lập - Tự do - Hạnh phúc</u></strong></p>
<h2 style="text-align:center;">HỢP ĐỒNG MUA BÁN PHƯƠNG TIỆN GIAO THÔNG</h2>
<p><strong>Bên Bán:</strong> ${f.signerName} &nbsp;|&nbsp; <strong>Bên Mua:</strong> ${f.counterparty}</p>
<p><strong>Thông tin phương tiện:</strong> ${f.subject} (Giấy đăng ký xe chính chủ, đầy đủ hồ sơ sang tên).</p>
<p><strong>Giá chuyển nhượng:</strong> <strong>${f.amount}</strong> (<em>Bằng chữ: ${numberToVietnameseWords(f.amount, 'vnd')}</em>).</p>
<p>Bên Bán cam kết xe thuộc quyền sở hữu hợp pháp, không cầm cố thế chấp và chịu trách nhiệm mọi vi phạm phát sinh trước thời điểm bàn giao (${f.dateStr}).</p>
${dualSignBlock('Bên Mua', f.counterparty, 'Bên Bán', f.signerName)}`,
  },
  {
    id: 'leg_uy_quyen',
    category: 'legal_property',
    title: 'Giấy Ủy quyền Cá nhân / Doanh nghiệp',
    subtitle: 'Phạm vi ủy quyền, thời hạn & trách nhiệm pháp lý rõ ràng',
    codePrefix: 'GUQ',
    docTypeLabel: 'GIẤY ỦY QUYỀN',
    buildBody: (f) => `
${nd30Header(f, 'GUQ')}
<h2 style="text-align:center;">GIẤY ỦY QUYỀN</h2>
<p><strong>Bên Ủy quyền:</strong> ${f.signerName} (${f.signerTitle} — ${f.company}).</p>
<p><strong>Bên Được Ủy quyền:</strong> Ông/Bà <strong>${f.counterparty}</strong>.</p>
<p><strong>Nội dung &amp; Phạm vi ủy quyền:</strong> Thay mặt Bên Ủy quyền thực hiện các thủ tục, ký nhận hồ sơ liên quan đến: <strong>${f.subject}</strong> theo đúng quy định pháp luật.</p>
<p><strong>Thời hạn ủy quyền:</strong> Có hiệu lực kể từ ${f.dateStr} cho đến khi hoàn tất công việc được ủy quyền.</p>
${dualSignBlock('Bên Được Ủy quyền', f.counterparty, 'Bên Ủy quyền', f.signerName)}`,
  },
  {
    id: 'leg_nda_bilingual',
    category: 'legal_property',
    title: 'Thỏa thuận Bảo mật Thông tin Song ngữ (NDA)',
    subtitle: 'Bảo vệ bí mật kinh doanh, mã nguồn & dữ liệu khách hàng',
    codePrefix: 'NDA',
    docTypeLabel: 'THỎA THUẬN BẢO MẬT',
    buildBody: (f) => `
<h2 style="text-align:center;">THỎA THUẬN BẢO MẬT THÔNG TIN (NON-DISCLOSURE AGREEMENT)</h2>
<p>Hôm nay, ${f.dateStr}, giữa <strong>${f.company}</strong> (Bên Tiết lộ / Disclosing Party) và <strong>${f.counterparty}</strong> (Bên Tiếp nhận / Receiving Party) cùng thỏa thuận bảo mật đối với dự án: <strong>${f.subject}</strong>.</p>
<p><strong>1. Thông tin mật (Confidential Information):</strong> Bao gồm toàn bộ tài liệu kỹ thuật, mã nguồn, danh sách khách hàng, báo giá và chiến lược kinh doanh được trao đổi dưới mọi hình thức.</p>
<p><strong>2. Nghĩa vụ bảo mật (Confidentiality Obligations):</strong> Bên Tiếp nhận cam kết không sao chép, tiết lộ hoặc sử dụng Thông tin mật cho bên thứ ba trong suốt thời gian hợp tác và tối thiểu 03 năm sau khi kết thúc.</p>
${dualSignBlock('Bên Tiếp nhận (Receiving Party)', f.counterparty, 'Bên Tiết lộ (Disclosing Party)', f.signerName)}`,
  },
  {
    id: 'leg_bcc_hoptac',
    category: 'legal_property',
    title: 'Hợp đồng Hợp tác Kinh doanh & Chia lợi nhuận (BCC)',
    subtitle: 'Tỷ lệ góp vốn, cơ chế quản trị & phân chia doanh thu',
    codePrefix: 'BCC',
    docTypeLabel: 'HỢP TÁC KINH DOANH',
    buildBody: (f) => `
${nd30Header(f, 'BCC')}
<h2 style="text-align:center;">HỢP ĐỒNG HỢP TÁC KINH DOANH (BCC)</h2>
<p>Giữa <strong>${f.company}</strong> (Bên A) và <strong>${f.counterparty}</strong> (Bên B) cùng hợp tác đầu tư và vận hành dự án: <strong>${f.subject}</strong>.</p>
<p><strong>Tổng vốn góp hợp tác:</strong> <strong>${f.amount}</strong> (<em>Bằng chữ: ${numberToVietnameseWords(f.amount, 'vnd')}</em>). Lợi nhuận sau thuế được quyết toán định kỳ hàng quý và phân chia theo đúng tỷ lệ vốn góp thực tế của mỗi bên.</p>
${dualSignBlock('Đại diện Bên B', f.counterparty, 'Đại diện Bên A', f.signerName)}`,
  },
  {
    id: 'leg_bangiao_canho',
    category: 'legal_property',
    title: 'Biên bản Bàn giao Căn hộ & Danh mục Nội thất',
    subtitle: 'Ghi chỉ số điện nước, chìa khóa, thẻ từ & tình trạng thiết bị',
    codePrefix: 'BBBG-CH',
    docTypeLabel: 'BÀN GIAO CĂN HỘ',
    buildBody: (f) => `
<h2 style="text-align:center;">BIÊN BẢN BÀN GIAO CĂN HỘ &amp; TRANG THIẾT BỊ</h2>
<p>Hôm nay, ${f.dateStr}, <strong>${f.signerName}</strong> tiến hành bàn giao căn hộ tại <strong>${f.subject}</strong> cho Ông/Bà <strong>${f.counterparty}</strong>:</p>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:12%"/><col style="width:44%"/><col style="width:16%"/><col style="width:28%"/></colgroup>
  <thead><tr><th>STT</th><th>Hạng mục bàn giao</th><th>Số lượng</th><th>Tình trạng hiện tại</th></tr></thead>
  <tbody>
    <tr><td>1</td><td>Chìa khóa cửa chính &amp; Thẻ từ thang máy</td><td>02 bộ</td><td>Hoạt động tốt</td></tr>
    <tr><td>2</td><td>Điều hòa, Máy giặt, Tủ lạnh, Bếp từ</td><td>04 máy</td><td>Nguyên vẹn, chạy ổn định</td></tr>
    <tr><td>3</td><td>Chỉ số công tơ Điện / Nước bàn giao</td><td>Chốt số</td><td>Điện: _____ kWh · Nước: _____ m³</td></tr>
  </tbody>
</table>
${dualSignBlock('Bên Nhận bàn giao', f.counterparty, 'Bên Bàn giao', f.signerName)}`,
  },
  {
    id: 'leg_khieunai_baohanh',
    category: 'legal_property',
    title: 'Đơn Khiếu nại / Yêu cầu Bảo hành & Đổi trả',
    subtitle: 'Bảo vệ quyền lợi người tiêu dùng & đối tác dịch vụ',
    codePrefix: 'ĐKN-BH',
    docTypeLabel: 'YÊU CẦU BẢO HÀNH',
    buildBody: (f) => `
<p style="text-align:center;"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/><strong><u>Độc lập - Tự do - Hạnh phúc</u></strong></p>
<h2 style="text-align:center;">ĐƠN YÊU CẦU BẢO HÀNH &amp; GIẢI QUYẾT KHIẾU NẠI</h2>
<p><strong>Kính gửi:</strong> Bộ phận Chăm sóc Khách hàng — ${f.company}</p>
<p>Tôi tên là: <strong>${f.counterparty}</strong>. Tôi đã mua/sử dụng sản phẩm dịch vụ: <strong>${f.subject}</strong> với giá trị <strong>${f.amount}</strong>.</p>
<p>Hiện sản phẩm gặp lỗi kỹ thuật không đúng cam kết. Tôi đề nghị Quý Công ty kiểm tra, tiến hành bảo hành hoặc đổi mới trong vòng 05 ngày làm việc kể từ ${f.dateStr}.</p>
<p style="text-align:right;"><em>${f.city}, ${f.dateStr}</em><br/><strong>${f.counterparty}</strong></p>`,
  },
  {
    id: 'leg_camket_ip',
    category: 'legal_property',
    title: 'Cam kết Sở hữu Trí tuệ & Không cạnh tranh (IP/NC)',
    subtitle: 'Dành cho nhân sự chủ chốt, lập trình viên & nhà thiết kế',
    codePrefix: 'CK-IP',
    docTypeLabel: 'CAM KẾT SỞ HỮU TRÍ TUỆ',
    buildBody: (f) => `
${nd30Header(f, 'CK-IP')}
<h2 style="text-align:center;">BẢN CAM KẾT SỞ HỮU TRÍ TUỆ &amp; BẢO MẬT</h2>
<p>Tôi là <strong>${f.counterparty}</strong>, nhân sự thực hiện dự án <strong>${f.subject}</strong> tại <strong>${f.company}</strong>, tự nguyện cam kết:</p>
<ol>
  <li>Toàn bộ sản phẩm trí tuệ, thiết kế, tài liệu và mã nguồn phát sinh trong quá trình thực hiện công việc thuộc quyền sở hữu hợp pháp của ${f.company}.</li>
  <li>Không sao chép, chuyển giao tài liệu mật hoặc lôi kéo khách hàng của Công ty trong thời gian 12 tháng sau khi kết thúc hợp tác.</li>
</ol>
${dualSignBlock('Người cam kết', f.counterparty, 'Xác nhận của Công ty', f.signerName)}`,
  },
];
