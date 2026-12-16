import type { ExcelPayload, OfficeDocument, PptPayload, WordPayload } from '../types';
import { buildExecutiveDemoDeck, RICH_SLIDE_IMAGES } from './richSlideTemplates';

export const SKYLINE_IMAGE = RICH_SLIDE_IMAGES.skyline;
export const STRATEGY_IMAGE = RICH_SLIDE_IMAGES.strategy;

export const LEGACY_BLANK_WORD_HTML =
  '<h1>Tiêu đề tài liệu mới</h1><p>Bắt đầu nhập nội dung tại đây hoặc sử dụng <strong>Trợ lý AI</strong> ở thanh bên phải để soạn thảo nhanh bằng tiếng Việt và tiếng Anh.</p>';

export function isBlankOrPlaceholderWordHtml(html?: string | null): boolean {
  if (!html) return true;
  const trimmed = html.trim();
  if (!trimmed) return true;
  if (trimmed.replace(/\s+/g, ' ') === LEGACY_BLANK_WORD_HTML) return true;
  if (/<(img|table|svg|hr|iframe|canvas|video|audio)\b/i.test(trimmed)) return false;
  const textOnly = trimmed
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\u200B/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!textOnly) return true;
  const legacyPlain =
    'Tiêu đề tài liệu mới Bắt đầu nhập nội dung tại đây hoặc sử dụng Trợ lý AI ở thanh bên phải để soạn thảo nhanh bằng tiếng Việt và tiếng Anh.';
  return textOnly === legacyPlain;
}

export function createBlankWordPayload(): WordPayload {
  return {
    html: '',
    fontFamily: 'sans',
    pageSize: 'A4',
    margins: 'normal',
    zoom: 100,
  };
}

export function createBlankExcelPayload(): ExcelPayload {
  return {
    activeSheetId: 'sheet_1',
    sheets: [
      {
        id: 'sheet_1',
        name: 'Sheet 1',
        cells: {},
        styles: {},
      },
    ],
  };
}

export function createBlankPptPayload(): PptPayload {
  return {
    theme: 'navy',
    transition: 'none',
    activeSlideIndex: 0,
    slides: [
      {
        id: 'slide_1',
        title: 'Trang chiếu 1',
        layout: 'blank',
        speakerNotes: '',
        elements: [],
      },
    ],
  };
}

export function getStarterDocuments(ownerId: string, ownerName: string): OfficeDocument[] {
  const now = Date.now();
  return [
    {
      id: 'demo_word_q4_report',
      ownerId,
      ownerName,
      title: 'Báo cáo Kết quả Kinh doanh Q4 & Kế hoạch 2027',
      type: 'word',
      folder: 'Ban Giám đốc',
      starred: true,
      confidential: true,
      shareMode: 'team_edit',
      collaboratorEmails: [],
      lastEditedBy: ownerName,
      createdAt: now - 86400000 * 2,
      updatedAt: now - 3600000 * 2,
      payload: {
        fontFamily: 'sans',
        pageSize: 'A4',
        margins: 'normal',
        zoom: 100,
        watermarkText: 'NỘI BỘ DOANH NGHIỆP',
        html: `
          <h1>BÁO CÁO KẾT QUẢ KINH DOANH QUÝ IV &amp; ĐỊNH HƯỚNG 2027</h1>
          <p><strong>Đơn vị lập:</strong> Phòng Kế hoạch &amp; Chuyển đổi số &nbsp;|&nbsp; <strong>Ngày ban hành:</strong> 09/12/2026</p>
          <h2>1. Tổng quan hiệu quả vận hành</h2>
          <p>Trong Quý IV/2026, doanh thu hợp nhất đạt <strong>18,45 tỷ VND</strong>, vượt 14,2% so với kế hoạch đề ra nhờ tốc độ mở rộng khối khách hàng doanh nghiệp vừa và nhỏ (SME) tại TP. Hồ Chí Minh, Hà Nội và Đà Nẵng.</p>
          <ul>
            <li>Tỷ lệ giữ chân khách hàng doanh nghiệp (NRR) đạt <strong>118%</strong>.</li>
            <li>Thời gian xử lý tài liệu và báo cáo nội bộ rút ngắn <strong>42%</strong> sau khi triển khai trợ lý AI song ngữ Việt - Anh.</li>
            <li>Hệ thống duy trì độ sẵn sàng 99,98% và đáp ứng đầy đủ Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân.</li>
          </ul>
          <h2>2. Bảng tổng hợp chỉ tiêu trọng yếu</h2>
          <table>
            <thead>
              <tr>
                <th>Chỉ tiêu</th>
                <th>Kế hoạch Q4</th>
                <th>Thực hiện Q4</th>
                <th>Tỷ lệ hoàn thành</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Doanh thu phần mềm (VND)</td>
                <td>16.150.000.000</td>
                <td>18.450.000.000</td>
                <td>114,2%</td>
              </tr>
              <tr>
                <td>Khách hàng doanh nghiệp mới</td>
                <td>320</td>
                <td>385</td>
                <td>120,3%</td>
              </tr>
              <tr>
                <td>Chỉ số hài lòng hỗ trợ 24/7 (CSAT)</td>
                <td>94,0%</td>
                <td>97,6%</td>
                <td>103,8%</td>
              </tr>
            </tbody>
          </table>
          <h2>3. Trọng tâm chiến lược năm 2027</h2>
          <blockquote>Mục tiêu năm 2027 là chuẩn hóa quy trình cộng tác thời gian thực trên đa thiết bị và tự động hóa 70% báo cáo tài chính định kỳ bằng AI.</blockquote>
          <p>Đề xuất Ban Giám đốc phê duyệt ngân sách mở rộng hạ tầng lưu trữ đám mây tại Việt Nam và chương trình đào tạo nội bộ ngay trong tháng 01/2027.</p>
        `,
      },
    },
    {
      id: 'demo_excel_revenue_2026',
      ownerId,
      ownerName,
      title: 'Phân tích Doanh thu & Ngân sách Theo Khu vực 2026',
      type: 'excel',
      folder: 'Tài chính',
      starred: true,
      confidential: false,
      shareMode: 'team_edit',
      collaboratorEmails: [],
      lastEditedBy: ownerName,
      createdAt: now - 86400000 * 3,
      updatedAt: now - 1800000,
      payload: {
        activeSheetId: 'sheet_rev',
        sheets: [
          {
            id: 'sheet_rev',
            name: 'Doanh thu Q1-Q4',
            cells: {
              A1: 'Khu vực / Khối',
              B1: 'Quý 1 (VND)',
              C1: 'Quý 2 (VND)',
              D1: 'Quý 3 (VND)',
              E1: 'Quý 4 (VND)',
              F1: 'Tổng năm 2026',
              G1: 'Tăng trưởng Q4/Q1',
              H1: 'Đánh giá',
              A2: 'TP. Hồ Chí Minh',
              B2: '3200000000',
              C2: '3650000000',
              D2: '4120000000',
              E2: '4850000000',
              F2: '=SUM(B2:E2)',
              G2: '=(E2-B2)/B2',
              H2: '=IF(G2>0.3,"Vượt mục tiêu","Đạt chuẩn")',
              A3: 'Hà Nội & Miền Bắc',
              B3: '2650000000',
              C3: '2890000000',
              D3: '3210000000',
              E3: '3920000000',
              F3: '=SUM(B3:E3)',
              G3: '=(E3-B3)/B3',
              H3: '=IF(G3>0.3,"Vượt mục tiêu","Đạt chuẩn")',
              A4: 'Đà Nẵng & Miền Trung',
              B4: '1150000000',
              C4: '1280000000',
              D4: '1490000000',
              E4: '1760000000',
              F4: '=SUM(B4:E4)',
              G4: '=(E4-B4)/B4',
              H4: '=IF(G4>0.3,"Vượt mục tiêu","Đạt chuẩn")',
              A5: 'Cần Thơ & ĐBSCL',
              B5: '840000000',
              C5: '910000000',
              D5: '990000000',
              E5: '1080000000',
              F5: '=SUM(B5:E5)',
              G5: '=(E5-B5)/B5',
              H5: '=IF(G5>0.3,"Vượt mục tiêu","Đạt chuẩn")',
              A6: 'Khối FDI & Quốc tế',
              B6: '1420000000',
              C6: '1690000000',
              D6: '2150000000',
              E6: '2640000000',
              F6: '=SUM(B6:E6)',
              G6: '=(E6-B6)/B6',
              H6: '=IF(G6>0.3,"Vượt mục tiêu","Đạt chuẩn")',
              A7: 'TỔNG HỢP TOÀN QUỐC',
              B7: '=SUM(B2:B6)',
              C7: '=SUM(C2:C6)',
              D7: '=SUM(D2:D6)',
              E7: '=SUM(E2:E6)',
              F7: '=SUM(F2:F6)',
              G7: '=AVERAGE(G2:G6)',
              H7: '=COUNTIF(H2:H6,"Vượt mục tiêu")',
              A8: 'Trung bình khu vực',
              B8: '=AVERAGE(B2:B6)',
              C8: '=AVERAGE(C2:C6)',
              D8: '=AVERAGE(D2:D6)',
              E8: '=AVERAGE(E2:E6)',
              F8: '=AVERAGE(F2:F6)',
              G8: '=MAX(G2:G6)',
              H8: 'Cao nhất',
            },
            styles: {
              A1: { bold: true, bg: '#f1f5f9' },
              B1: { bold: true, bg: '#f1f5f9', align: 'right' },
              C1: { bold: true, bg: '#f1f5f9', align: 'right' },
              D1: { bold: true, bg: '#f1f5f9', align: 'right' },
              E1: { bold: true, bg: '#f1f5f9', align: 'right' },
              F1: { bold: true, bg: '#ecfdf5', align: 'right' },
              G1: { bold: true, bg: '#f1f5f9', align: 'right' },
              H1: { bold: true, bg: '#f1f5f9', align: 'center' },
              B2: { format: 'vnd', align: 'right' },
              C2: { format: 'vnd', align: 'right' },
              D2: { format: 'vnd', align: 'right' },
              E2: { format: 'vnd', align: 'right' },
              F2: { format: 'vnd', align: 'right', bold: true },
              G2: { format: 'percent', align: 'right' },
              H2: { align: 'center', color: '#059669', bold: true },
              B3: { format: 'vnd', align: 'right' },
              C3: { format: 'vnd', align: 'right' },
              D3: { format: 'vnd', align: 'right' },
              E3: { format: 'vnd', align: 'right' },
              F3: { format: 'vnd', align: 'right', bold: true },
              G3: { format: 'percent', align: 'right' },
              H3: { align: 'center', color: '#059669', bold: true },
              B4: { format: 'vnd', align: 'right' },
              C4: { format: 'vnd', align: 'right' },
              D4: { format: 'vnd', align: 'right' },
              E4: { format: 'vnd', align: 'right' },
              F4: { format: 'vnd', align: 'right', bold: true },
              G4: { format: 'percent', align: 'right' },
              H4: { align: 'center', color: '#059669', bold: true },
              B5: { format: 'vnd', align: 'right' },
              C5: { format: 'vnd', align: 'right' },
              D5: { format: 'vnd', align: 'right' },
              E5: { format: 'vnd', align: 'right' },
              F5: { format: 'vnd', align: 'right', bold: true },
              G5: { format: 'percent', align: 'right' },
              H5: { align: 'center', color: '#d97706', bold: true },
              B6: { format: 'vnd', align: 'right' },
              C6: { format: 'vnd', align: 'right' },
              D6: { format: 'vnd', align: 'right' },
              E6: { format: 'vnd', align: 'right' },
              F6: { format: 'vnd', align: 'right', bold: true },
              G6: { format: 'percent', align: 'right' },
              H6: { align: 'center', color: '#059669', bold: true },
              A7: { bold: true, bg: '#ecfdf5' },
              B7: { bold: true, bg: '#ecfdf5', format: 'vnd', align: 'right' },
              C7: { bold: true, bg: '#ecfdf5', format: 'vnd', align: 'right' },
              D7: { bold: true, bg: '#ecfdf5', format: 'vnd', align: 'right' },
              E7: { bold: true, bg: '#ecfdf5', format: 'vnd', align: 'right' },
              F7: { bold: true, bg: '#d1fae5', format: 'vnd', align: 'right', color: '#065f46' },
              G7: { bold: true, bg: '#ecfdf5', format: 'percent', align: 'right' },
              H7: { bold: true, bg: '#ecfdf5', align: 'center' },
              B8: { format: 'vnd', align: 'right', italic: true },
              C8: { format: 'vnd', align: 'right', italic: true },
              D8: { format: 'vnd', align: 'right', italic: true },
              E8: { format: 'vnd', align: 'right', italic: true },
              F8: { format: 'vnd', align: 'right', italic: true },
              G8: { format: 'percent', align: 'right', italic: true },
            },
          },
          {
            id: 'sheet_budget',
            name: 'Ngân sách 2027',
            cells: {
              A1: 'Khoản mục chi phí',
              B1: 'Dự toán Q1',
              C1: 'Dự toán Q2',
              D1: 'Tổng 6 tháng',
              A2: 'Hạ tầng Cloud & Bảo mật',
              B2: '420000000',
              C2: '460000000',
              D2: '=B2+C2',
              A3: 'Nghiên cứu & Phát triển AI',
              B3: '850000000',
              C3: '920000000',
              D3: '=B3+C3',
              A4: 'Marketing & Phát triển SME',
              B4: '510000000',
              C4: '640000000',
              D4: '=B4+C4',
              A5: 'Tổng ngân sách',
              B5: '=SUM(B2:B4)',
              C5: '=SUM(C2:C4)',
              D5: '=SUM(D2:D4)',
            },
            styles: {
              A1: { bold: true, bg: '#f1f5f9' },
              B1: { bold: true, bg: '#f1f5f9', align: 'right' },
              C1: { bold: true, bg: '#f1f5f9', align: 'right' },
              D1: { bold: true, bg: '#f1f5f9', align: 'right' },
              B2: { format: 'vnd', align: 'right' },
              C2: { format: 'vnd', align: 'right' },
              D2: { format: 'vnd', align: 'right', bold: true },
              B3: { format: 'vnd', align: 'right' },
              C3: { format: 'vnd', align: 'right' },
              D3: { format: 'vnd', align: 'right', bold: true },
              B4: { format: 'vnd', align: 'right' },
              C4: { format: 'vnd', align: 'right' },
              D4: { format: 'vnd', align: 'right', bold: true },
              A5: { bold: true, bg: '#ecfdf5' },
              B5: { bold: true, bg: '#ecfdf5', format: 'vnd', align: 'right' },
              C5: { bold: true, bg: '#ecfdf5', format: 'vnd', align: 'right' },
              D5: { bold: true, bg: '#d1fae5', format: 'vnd', align: 'right' },
            },
          },
        ],
        chartConfig: {
          type: 'bar',
          labelCol: 'A',
          valueCol: 'F',
          startRow: 2,
          endRow: 6,
          title: 'Doanh thu cả năm 2026 theo Khu vực (VND)',
        },
      },
    },
    {
      id: 'demo_ppt_strategy_2027',
      ownerId,
      ownerName,
      title: 'Chiến lược Chuyển đổi số Doanh nghiệp Việt Nam 2027',
      type: 'ppt',
      folder: 'Chiến lược',
      starred: true,
      confidential: false,
      shareMode: 'team_edit',
      collaboratorEmails: [],
      lastEditedBy: ownerName,
      createdAt: now - 86400000,
      updatedAt: now - 900000,
      payload: buildExecutiveDemoDeck(),
    },
  ];
}
