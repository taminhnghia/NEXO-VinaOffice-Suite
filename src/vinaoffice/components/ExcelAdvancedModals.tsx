import React, { useMemo, useState } from 'react';
import {
  Check,
  Columns,
  FolderMinus,
  Sparkles,
  Target,
  TrendingUp,
  Wand2,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  CellStyle,
  ExcelRowGroup,
  ExcelSheet,
  ExcelSparklineConfig,
} from '../types';
import { colIndexToLetter, evaluateCell } from '../utils/formulaEngine';

// ---------------------------------------------------------------------------
// 1. Vietnamese Enterprise Excel Templates (Payroll BHXH/TNCN, Depreciation, Invoice)
// ---------------------------------------------------------------------------
export function buildVnExcelTemplate(templateId: string): ExcelSheet {
  const id = `sheet_tpl_${Date.now()}`;

  if (templateId === 'vn_payroll') {
    const cells: Record<string, string> = {
      A1: 'Họ và tên',
      B1: 'Chức vụ',
      C1: 'Lương Gross',
      D1: 'BHXH (10.5%)',
      E1: 'Người phụ thuộc',
      F1: 'TN Tính thuế',
      G1: 'Thuế TNCN (7 bậc)',
      H1: 'Thực lĩnh (Net)',
      A2: 'Nguyễn Văn An',
      B2: 'Giám đốc Kinh doanh',
      C2: '45000000',
      D2: '=ROUND(MIN(C2,46800000)*0.105,0)',
      E2: '2',
      F2: '=MAX(0,C2-D2-11000000-E2*4400000)',
      G2: '=THUETNCN(F2)',
      H2: '=C2-D2-G2',
      A3: 'Trần Thị Minh Châu',
      B3: 'Kế toán trưởng',
      C3: '32000000',
      D3: '=ROUND(MIN(C3,46800000)*0.105,0)',
      E3: '1',
      F3: '=MAX(0,C3-D3-11000000-E3*4400000)',
      G3: '=THUETNCN(F3)',
      H3: '=C3-D3-G3',
      A4: 'Lê Hoàng Khôi',
      B4: 'Kỹ sư AI',
      C4: '38000000',
      D4: '=ROUND(MIN(C4,46800000)*0.105,0)',
      E4: '0',
      F4: '=MAX(0,C4-D4-11000000-E4*4400000)',
      G4: '=THUETNCN(F4)',
      H4: '=C4-D4-G4',
      A5: 'Phạm Thu Hà',
      B5: 'Chuyên viên Nhân sự',
      C5: '18000000',
      D5: '=ROUND(MIN(C5,46800000)*0.105,0)',
      E5: '1',
      F5: '=MAX(0,C5-D5-11000000-E5*4400000)',
      G5: '=THUETNCN(F5)',
      H5: '=C5-D5-G5',
      A6: 'TỔNG QUỸ LƯƠNG',
      C6: '=SUM(C2:C5)',
      D6: '=SUM(D2:D5)',
      F6: '=SUM(F2:F5)',
      G6: '=SUM(G2:G5)',
      H6: '=SUM(H2:H5)',
      A8: 'Bằng chữ tổng thực lĩnh:',
      B8: '=DOCSO(H6)',
    };
    const styles: Record<string, CellStyle> = {};
    ['A1', 'B1', 'C1', 'D1', 'E1', 'F1', 'G1', 'H1'].forEach((k) => {
      styles[k] = { bold: true, bg: '#ecfdf5', color: '#065f46', align: 'center' };
    });
    for (let r = 2; r <= 6; r++) {
      ['C', 'D', 'F', 'G', 'H'].forEach((col) => {
        styles[`${col}${r}`] = { format: 'vnd', align: 'right', bold: r === 6, bg: r === 6 ? '#f1f5f9' : undefined };
      });
    }
    styles['A6'] = { bold: true, bg: '#f1f5f9' };
    styles['A8'] = { bold: true, color: '#1d4ed8' };
    styles['B8'] = { italic: true, bold: true, color: '#1d4ed8' };
    return {
      id,
      name: 'Bảng lương BHXH-TNCN',
      cells,
      styles,
      merges: [{ start: 'B8', end: 'H8' }],
      freezeRow1: true,
      colWidths: { A: 170, B: 165, C: 130, D: 125, E: 110, F: 130, G: 130, H: 140 },
    };
  }

  if (templateId === 'vn_depreciation') {
    const cells: Record<string, string> = {
      A1: 'Tài sản cố định',
      B1: 'Nguyên giá (VNĐ)',
      C1: 'Số năm KH',
      D1: 'KH Hàng tháng',
      E1: 'Đã trích (tháng)',
      F1: 'Lũy kế KH',
      G1: 'Giá trị còn lại',
      A2: 'Hệ thống Máy chủ AI',
      B2: '480000000',
      C2: '5',
      D2: '=ROUND(B2/(C2*12),0)',
      E2: '14',
      F2: '=D2*E2',
      G2: '=B2-F2',
      A3: 'Xe ô tô công vụ 7 chỗ',
      B3: '960000000',
      C3: '8',
      D3: '=ROUND(B3/(C3*12),0)',
      E3: '20',
      F3: '=D3*E3',
      G3: '=B3-F3',
      A4: 'Dàn Laptop nhân sự (20 máy)',
      B4: '360000000',
      C4: '3',
      D4: '=ROUND(B4/(C4*12),0)',
      E4: '10',
      F4: '=D4*E4',
      G4: '=B4-F4',
      A5: 'TỔNG CỘNG',
      B5: '=SUM(B2:B4)',
      D5: '=SUM(D2:D4)',
      F5: '=SUM(F2:F4)',
      G5: '=SUM(G2:G4)',
      A7: 'Bằng chữ giá trị còn lại:',
      B7: '=DOCSO(G5)',
    };
    const styles: Record<string, CellStyle> = {};
    ['A1', 'B1', 'C1', 'D1', 'E1', 'F1', 'G1'].forEach((k) => {
      styles[k] = { bold: true, bg: '#eff6ff', color: '#1e3a8a', align: 'center' };
    });
    for (let r = 2; r <= 5; r++) {
      ['B', 'D', 'F', 'G'].forEach((c) => {
        styles[`${c}${r}`] = { format: 'vnd', align: 'right', bold: r === 5, bg: r === 5 ? '#f1f5f9' : undefined };
      });
    }
    return {
      id,
      name: 'Khấu hao TSCĐ (TT45)',
      cells,
      styles,
      merges: [{ start: 'B7', end: 'G7' }],
      freezeRow1: true,
    };
  }

  if (templateId === 'vn_cashflow') {
    const cells: Record<string, string> = {
      A1: 'Khoản mục P&L',
      B1: 'Quý 1',
      C1: 'Quý 2',
      D1: 'Quý 3',
      E1: 'Quý 4',
      F1: 'Cả năm',
      A2: 'Doanh thu thuần',
      B2: '1250000000',
      C2: '1480000000',
      D2: '1620000000',
      E2: '1950000000',
      F2: '=SUM(B2:E2)',
      A3: 'Giá vốn hàng bán (COGS)',
      B3: '520000000',
      C3: '610000000',
      D3: '650000000',
      E3: '760000000',
      F3: '=SUM(B3:E3)',
      A4: 'Lợi nhuận gộp',
      B4: '=B2-B3',
      C4: '=C2-C3',
      D4: '=D2-D3',
      E4: '=E2-E3',
      F4: '=SUM(B4:E4)',
      A5: 'Chi phí Marketing & Bán hàng',
      B5: '210000000',
      C5: '240000000',
      D5: '260000000',
      E5: '310000000',
      F5: '=SUM(B5:E5)',
      A6: 'Chi phí Quản lý & Nhân sự',
      B6: '280000000',
      C6: '295000000',
      D6: '310000000',
      E6: '330000000',
      F6: '=SUM(B6:E6)',
      A7: 'LỢI NHUẬN TRƯỚC THUẾ (EBT)',
      B7: '=B4-B5-B6',
      C7: '=C4-C5-C6',
      D7: '=D4-D5-D6',
      E7: '=E4-E5-E6',
      F7: '=SUM(B7:E7)',
      A8: 'Biên lợi nhuận (%)',
      B8: '=B7/B2',
      C8: '=C7/C2',
      D8: '=D7/D2',
      E8: '=E7/E2',
      F8: '=F7/F2',
    };
    const styles: Record<string, CellStyle> = {};
    ['A1', 'B1', 'C1', 'D1', 'E1', 'F1'].forEach((k) => {
      styles[k] = { bold: true, bg: '#ecfdf5', color: '#065f46', align: 'center' };
    });
    for (let r = 2; r <= 8; r++) {
      ['B', 'C', 'D', 'E', 'F'].forEach((col) => {
        styles[`${col}${r}`] = {
          format: r === 8 ? 'percent' : 'vnd',
          align: 'right',
          bold: r === 4 || r === 7 || col === 'F',
          bg: r === 7 ? '#d1fae5' : r === 4 ? '#f8fafc' : undefined,
        };
      });
    }
    styles['A7'] = { bold: true, bg: '#d1fae5', color: '#065f46' };
    return {
      id,
      name: 'Dòng tiền & P&L Quý',
      cells,
      styles,
      freezeRow1: true,
      colWidths: { A: 210, B: 125, C: 125, D: 125, E: 125, F: 145 },
    };
  }

  if (templateId === 'vn_inventory') {
    const cells: Record<string, string> = {
      A1: 'Mã SKU',
      B1: 'Tên hàng hóa',
      C1: 'Tồn đầu kỳ',
      D1: 'Nhập kho',
      E1: 'Xuất kho',
      F1: 'Tồn cuối kỳ',
      G1: 'Định mức tối thiểu',
      H1: 'Trạng thái Kho',
      A2: 'SP-001',
      B2: 'Giấy in A4 Double A 80gsm',
      C2: '120',
      D2: '200',
      E2: '185',
      F2: '=C2+D2-E2',
      G2: '80',
      H2: '=IF(F2<G2,"Cần nhập gấp","An toàn")',
      A3: 'SP-002',
      B3: 'Mực in Laser HP 85A',
      C3: '35',
      D3: '20',
      E3: '42',
      F3: '=C3+D3-E3',
      G3: '20',
      H3: '=IF(F3<G3,"Cần nhập gấp","An toàn")',
      A4: 'SP-003',
      B4: 'Laptop Dell Latitude 5440',
      C4: '18',
      D4: '10',
      E4: '12',
      F4: '=C4+D4-E4',
      G4: '10',
      H4: '=IF(F4<G4,"Cần nhập gấp","An toàn")',
      A5: 'TỔNG SỐ LƯỢNG',
      C5: '=SUM(C2:C4)',
      D5: '=SUM(D2:D4)',
      E5: '=SUM(E2:E4)',
      F5: '=SUM(F2:F4)',
    };
    const styles: Record<string, CellStyle> = {};
    ['A1', 'B1', 'C1', 'D1', 'E1', 'F1', 'G1', 'H1'].forEach((k) => {
      styles[k] = { bold: true, bg: '#eff6ff', color: '#1e3a8a', align: 'center' };
    });
    styles['A5'] = { bold: true, bg: '#f1f5f9' };
    ['C5', 'D5', 'E5', 'F5'].forEach((k) => {
      styles[k] = { bold: true, bg: '#f1f5f9', align: 'right' };
    });
    return {
      id,
      name: 'Quản lý Xuất-Nhập-Tồn',
      cells,
      styles,
      freezeRow1: true,
      colWidths: { A: 90, B: 220, C: 95, D: 95, E: 95, F: 100, G: 130, H: 125 },
    };
  }

  if (templateId === 'vn_student_budget') {
    const cells: Record<string, string> = {
      A1: 'Nhóm chi tiêu',
      B1: 'Hạng mục',
      C1: 'Dự kiến (VNĐ)',
      D1: 'Thực chi (VNĐ)',
      E1: 'Chênh lệch',
      F1: 'Đánh giá',
      A2: 'Thiết yếu (50%)',
      B2: 'Tiền trọ + Điện nước',
      C2: '2800000',
      D2: '2750000',
      E2: '=C2-D2',
      F2: '=IF(E2>=0,"Trong hạn mức","Vượt ngân sách")',
      A3: 'Thiết yếu (50%)',
      B3: 'Ăn uống & đi lại',
      C3: '2200000',
      D3: '2350000',
      E3: '=C3-D3',
      F3: '=IF(E3>=0,"Trong hạn mức","Vượt ngân sách")',
      A4: 'Học tập & Cá nhân (30%)',
      B4: 'Sách, tài liệu, khóa học',
      C4: '800000',
      D4: '650000',
      E4: '=C4-D4',
      F4: '=IF(E4>=0,"Trong hạn mức","Vượt ngân sách")',
      A5: 'Tiết kiệm (20%)',
      B5: 'Quỹ dự phòng cá nhân',
      C5: '1200000',
      D5: '1200000',
      E5: '=C5-D5',
      F5: '=IF(E5>=0,"Đạt mục tiêu","Cần bù")',
      A6: 'TỔNG CỘNG THÁNG',
      C6: '=SUM(C2:C5)',
      D6: '=SUM(D2:D5)',
      E6: '=SUM(E2:E5)',
    };
    const styles: Record<string, CellStyle> = {};
    ['A1', 'B1', 'C1', 'D1', 'E1', 'F1'].forEach((k) => {
      styles[k] = { bold: true, bg: '#fef3c7', color: '#92400e', align: 'center' };
    });
    for (let r = 2; r <= 6; r++) {
      ['C', 'D', 'E'].forEach((col) => {
        styles[`${col}${r}`] = { format: 'vnd', align: 'right', bold: r === 6, bg: r === 6 ? '#f1f5f9' : undefined };
      });
    }
    return {
      id,
      name: 'Chi tiêu Sinh viên 50-30-20',
      cells,
      styles,
      freezeRow1: true,
      colWidths: { A: 160, B: 185, C: 125, D: 125, E: 120, F: 135 },
    };
  }

  if (templateId === 'vn_student_gpa') {
    const cells: Record<string, string> = {
      A1: 'Học phần',
      B1: 'Số tín chỉ',
      C1: 'Điểm hệ 10',
      D1: 'Điểm hệ 4',
      E1: 'Tích phân (TC × Hệ 4)',
      F1: 'Xếp loại môn',
      A2: 'Kinh tế lượng ứng dụng',
      B2: '3',
      C2: '8.7',
      D2: '=IF(C2>=8.5,4,IF(C2>=7.8,3.5,IF(C2>=7,3,IF(C2>=6.3,2.5,IF(C2>=5.5,2,1)))))',
      E2: '=B2*D2',
      F2: '=IF(D2>=3.5,"Giỏi/Xuất sắc",IF(D2>=3,"Khá","Trung bình"))',
      A3: 'Quản trị Dự án CNTT',
      B3: '3',
      C3: '8.2',
      D3: '=IF(C3>=8.5,4,IF(C3>=7.8,3.5,IF(C3>=7,3,IF(C3>=6.3,2.5,IF(C3>=5.5,2,1)))))',
      E3: '=B3*D3',
      F3: '=IF(D3>=3.5,"Giỏi/Xuất sắc",IF(D3>=3,"Khá","Trung bình"))',
      A4: 'Tiếng Anh Thương mại',
      B4: '4',
      C4: '9.0',
      D4: '=IF(C4>=8.5,4,IF(C4>=7.8,3.5,IF(C4>=7,3,IF(C4>=6.3,2.5,IF(C4>=5.5,2,1)))))',
      E4: '=B4*D4',
      F4: '=IF(D4>=3.5,"Giỏi/Xuất sắc",IF(D4>=3,"Khá","Trung bình"))',
      A5: 'Phân tích Dữ liệu Kinh doanh',
      B5: '3',
      C5: '7.6',
      D5: '=IF(C5>=8.5,4,IF(C5>=7.8,3.5,IF(C5>=7,3,IF(C5>=6.3,2.5,IF(C5>=5.5,2,1)))))',
      E5: '=B5*D5',
      F5: '=IF(D5>=3.5,"Giỏi/Xuất sắc",IF(D5>=3,"Khá","Trung bình"))',
      A6: 'TỔNG TÍN CHỈ & GPA HỆ 4',
      B6: '=SUM(B2:B5)',
      C6: '=ROUND(AVERAGE(C2:C5),2)',
      D6: '=ROUND(SUM(E2:E5)/B6,2)',
      E6: '=SUM(E2:E5)',
      F6: '=IF(D6>=3.6,"Xuất sắc",IF(D6>=3.2,"Giỏi",IF(D6>=2.5,"Khá","Trung bình")))',
    };
    const styles: Record<string, CellStyle> = {};
    ['A1', 'B1', 'C1', 'D1', 'E1', 'F1'].forEach((k) => {
      styles[k] = { bold: true, bg: '#e0e7ff', color: '#1e3a8a', align: 'center' };
    });
    ['A6', 'B6', 'C6', 'D6', 'E6', 'F6'].forEach((k) => {
      styles[k] = { bold: true, bg: '#eef2ff', color: '#1e3a8a' };
    });
    return {
      id,
      name: 'Tính điểm GPA Đại học',
      cells,
      styles,
      freezeRow1: true,
      colWidths: { A: 215, B: 90, C: 95, D: 95, E: 145, F: 130 },
    };
  }

  if (templateId === 'vn_kpi_sales') {
    const cells: Record<string, string> = {
      A1: 'Nhân viên Kinh doanh',
      B1: 'Chỉ tiêu (VNĐ)',
      C1: 'Doanh số thực đạt',
      D1: '% Hoàn thành',
      E1: 'Hoa hồng (3%–5%)',
      F1: 'Xếp hạng KPI',
      A2: 'Nguyễn Minh Quân',
      B2: '500000000',
      C2: '620000000',
      D2: '=C2/B2',
      E2: '=IF(D2>=1.2,ROUND(C2*0.05,0),IF(D2>=1,ROUND(C2*0.035,0),ROUND(C2*0.02,0)))',
      F2: '=IF(D2>=1.1,"Vượt xuất sắc",IF(D2>=1,"Đạt KPI","Cần hỗ trợ"))',
      A3: 'Lê Ngọc Lan',
      B3: '450000000',
      C3: '480000000',
      D3: '=C3/B3',
      E3: '=IF(D3>=1.2,ROUND(C3*0.05,0),IF(D3>=1,ROUND(C3*0.035,0),ROUND(C3*0.02,0)))',
      F3: '=IF(D3>=1.1,"Vượt xuất sắc",IF(D3>=1,"Đạt KPI","Cần hỗ trợ"))',
      A4: 'Trần Quốc Bảo',
      B4: '400000000',
      C4: '370000000',
      D4: '=C4/B4',
      E4: '=IF(D4>=1.2,ROUND(C4*0.05,0),IF(D4>=1,ROUND(C4*0.035,0),ROUND(C4*0.02,0)))',
      F4: '=IF(D4>=1.1,"Vượt xuất sắc",IF(D4>=1,"Đạt KPI","Cần hỗ trợ"))',
      A5: 'TỔNG ĐỘI KINH DOANH',
      B5: '=SUM(B2:B4)',
      C5: '=SUM(C2:C4)',
      D5: '=C5/B5',
      E5: '=SUM(E2:E4)',
    };
    const styles: Record<string, CellStyle> = {};
    ['A1', 'B1', 'C1', 'D1', 'E1', 'F1'].forEach((k) => {
      styles[k] = { bold: true, bg: '#ecfdf5', color: '#065f46', align: 'center' };
    });
    for (let r = 2; r <= 5; r++) {
      styles[`B${r}`] = { format: 'vnd', align: 'right', bold: r === 5 };
      styles[`C${r}`] = { format: 'vnd', align: 'right', bold: r === 5 };
      styles[`D${r}`] = { format: 'percent', align: 'right', bold: r === 5 };
      styles[`E${r}`] = { format: 'vnd', align: 'right', bold: true, bg: r === 5 ? '#d1fae5' : undefined };
    }
    return {
      id,
      name: 'KPI & Hoa hồng Sales',
      cells,
      styles,
      freezeRow1: true,
      colWidths: { A: 175, B: 135, C: 145, D: 110, E: 145, F: 125 },
    };
  }

  // Default: vn_invoice
  const cells: Record<string, string> = {
    A1: 'STT',
    B1: 'Tên hàng hóa / Dịch vụ',
    C1: 'ĐVT',
    D1: 'Số lượng',
    E1: 'Đơn giá',
    F1: 'Thành tiền',
    A2: '1',
    B2: 'Bản quyền VinaOffice AI Enterprise (Năm)',
    C2: 'Gói',
    D2: '25',
    E2: '1200000',
    F2: '=D2*E2',
    A3: '2',
    B3: 'Triển khai & Đào tạo bảo mật nội bộ',
    C3: 'Buổi',
    D3: '2',
    E3: '4500000',
    F3: '=D3*E3',
    A4: '3',
    B4: 'Lưu trữ Cloud mở rộng 2TB',
    C4: 'Năm',
    D4: '1',
    E4: '6800000',
    F4: '=D4*E4',
    E5: 'Cộng tiền hàng:',
    F5: '=SUM(F2:F4)',
    E6: 'Thuế GTGT (10%):',
    F6: '=ROUND(F5*0.1,0)',
    E7: 'TỔNG THANH TOÁN:',
    F7: '=F5+F6',
    A9: 'Số tiền viết bằng chữ:',
    B9: '=DOCSO(F7)',
  };
  const styles: Record<string, CellStyle> = {};
  ['A1', 'B1', 'C1', 'D1', 'E1', 'F1'].forEach((k) => {
    styles[k] = { bold: true, bg: '#f1f5f9', align: 'center' };
  });
  for (let r = 2; r <= 7; r++) {
    styles[`E${r}`] = { format: r <= 4 ? 'vnd' : 'general', align: 'right', bold: r >= 5 };
    styles[`F${r}`] = { format: 'vnd', align: 'right', bold: r >= 5, bg: r === 7 ? '#ecfdf5' : undefined };
  }
  styles['B9'] = { italic: true, bold: true, color: '#1d4ed8' };
  return {
    id,
    name: 'Hóa đơn & DOCSO',
    cells,
    styles,
    merges: [{ start: 'B9', end: 'F9' }],
    freezeRow1: true,
    colWidths: { A: 60, B: 260, C: 75, D: 90, E: 135, F: 150 },
  };
}

// ---------------------------------------------------------------------------
// 2. Goal Seek & What-If Scenario Solver Modal
// ---------------------------------------------------------------------------
interface GoalSeekModalProps {
  lang: AppLanguage;
  sheet: ExcelSheet;
  defaultTargetCell: string;
  onApplyValue: (cell: string, value: string) => void;
  onClose: () => void;
}

export const GoalSeekModal: React.FC<GoalSeekModalProps> = ({
  lang,
  sheet,
  defaultTargetCell,
  onApplyValue,
  onClose,
}) => {
  const [targetCell, setTargetCell] = useState(defaultTargetCell || 'F7');
  const [targetVal, setTargetVal] = useState('1000000000');
  const [changingCell, setChangingCell] = useState('B2');
  const [solved, setSolved] = useState<{ input: number; achieved: number; converged: boolean } | null>(null);
  const [error, setError] = useState('');

  const runGoalSeek = () => {
    setError('');
    const tKey = targetCell.trim().toUpperCase();
    const cKey = changingCell.trim().toUpperCase();
    const goal = Number(targetVal.replace(/,/g, ''));
    if (!Number.isFinite(goal)) {
      setError('Giá trị mục tiêu phải là số hợp lệ.');
      return;
    }
    if (!sheet.cells[tKey]?.startsWith('=')) {
      setError(`Ô đích ${tKey} phải chứa một công thức bắt đầu bằng dấu "=" (ví dụ =SUM(B2:B6)).`);
      return;
    }
    if (sheet.cells[cKey]?.startsWith('=')) {
      setError(`Ô thay đổi ${cKey} phải là ô số đầu vào (không phải ô công thức).`);
      return;
    }

    const evalAt = (x: number) => {
      const nextCells = { ...sheet.cells, [cKey]: String(x) };
      const v = evaluateCell(tKey, nextCells);
      return typeof v === 'number' && Number.isFinite(v) ? v : NaN;
    };

    let x0 = Number(sheet.cells[cKey]) || 0;
    let x1 = x0 === 0 ? 1000 : x0 * 1.15;
    let f0 = evalAt(x0) - goal;
    let f1 = evalAt(x1) - goal;

    if (Number.isNaN(f0) || Number.isNaN(f1)) {
      setError('Không thể tính toán công thức tại ô đích.');
      return;
    }

    let converged = false;
    for (let iter = 0; iter < 60; iter++) {
      if (Math.abs(f1) < 0.01) {
        converged = true;
        break;
      }
      const denom = f1 - f0;
      if (Math.abs(denom) < 1e-12) break;
      const x2 = x1 - (f1 * (x1 - x0)) / denom;
      if (!Number.isFinite(x2)) break;
      x0 = x1;
      f0 = f1;
      x1 = x2;
      f1 = evalAt(x1) - goal;
    }

    if (Math.abs(f1) < 1) converged = true;
    const rounded = Math.round(x1 * 100) / 100;
    const achieved = evalAt(rounded);
    setSolved({ input: rounded, achieved, converged });
  };

  // What-If 3 Scenarios (-15%, Current, +20%)
  const scenarios = useMemo(() => {
    const tKey = targetCell.trim().toUpperCase();
    const cKey = changingCell.trim().toUpperCase();
    const base = Number(sheet.cells[cKey]) || 0;
    return [
      { label: 'Thận trọng (-15%)', val: Math.round(base * 0.85) },
      { label: 'Hiện tại (Cơ sở)', val: base },
      { label: 'Tăng trưởng (+20%)', val: Math.round(base * 1.2) },
    ].map((sc) => {
      const out = evaluateCell(tKey, { ...sheet.cells, [cKey]: String(sc.val) });
      return { ...sc, out };
    });
  }, [sheet.cells, targetCell, changingCell]);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <Target className="w-4 h-4 text-emerald-600" />
            <span>{lang === 'vi' ? 'Goal Seek & Phân tích Kịch bản (What-If)' : 'Goal Seek & What-If Analysis'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block font-semibold mb-1">Ô công thức đích</label>
              <input value={targetCell} onChange={(e) => setTargetCell(e.target.value.toUpperCase())} className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Giá trị mục tiêu</label>
              <input value={targetVal} onChange={(e) => setTargetVal(e.target.value)} className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Bằng cách đổi ô</label>
              <input value={changingCell} onChange={(e) => setChangingCell(e.target.value.toUpperCase())} className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
          </div>

          <button
            type="button"
            onClick={runGoalSeek}
            className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
          >
            Tìm lời giải Goal Seek ngay
          </button>

          {error && <div className="p-3 rounded-lg bg-red-50 text-red-700">{error}</div>}

          {solved && (
            <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-2">
              <div className="font-bold text-emerald-800 dark:text-emerald-200">
                {solved.converged ? 'Đã tìm thấy lời giải chính xác!' : 'Kết quả xấp xỉ gần nhất:'}
              </div>
              <div className="flex justify-between">
                <span>Giá trị cần nhập vào <strong>{changingCell}</strong>:</span>
                <span className="font-mono font-bold text-emerald-700">{solved.input.toLocaleString('vi-VN')}</span>
              </div>
              <div className="flex justify-between">
                <span>Kết quả đạt được tại <strong>{targetCell}</strong>:</span>
                <span className="font-mono font-bold">{solved.achieved.toLocaleString('vi-VN')}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onApplyValue(changingCell.trim().toUpperCase(), String(solved.input));
                  onClose();
                }}
                className="w-full mt-1 py-2 rounded-lg bg-emerald-600 text-white font-semibold flex items-center justify-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Áp dụng giá trị vào ô {changingCell}</span>
              </button>
            </div>
          )}

          {/* What-If 3-Scenario Comparison */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-3 py-2 bg-slate-50 dark:bg-slate-800/70 font-semibold text-[11px]">
              So sánh nhanh 3 kịch bản What-If (thay đổi ô {changingCell} → kết quả {targetCell})
            </div>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="px-3 py-1.5 text-left">Kịch bản</th>
                  <th className="px-3 py-1.5 text-right">{changingCell}</th>
                  <th className="px-3 py-1.5 text-right">{targetCell}</th>
                </tr>
              </thead>
              <tbody>
                {scenarios.map((sc) => (
                  <tr key={sc.label} className="border-b border-slate-100 dark:border-slate-800/60">
                    <td className="px-3 py-1.5 font-medium">{sc.label}</td>
                    <td className="px-3 py-1.5 text-right font-mono">{sc.val.toLocaleString('vi-VN')}</td>
                    <td className="px-3 py-1.5 text-right font-mono font-semibold text-blue-600">
                      {typeof sc.out === 'number' ? sc.out.toLocaleString('vi-VN') : String(sc.out)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 3. Excel Data Tools Modal (Text to Columns, Flash Fill, Remove Duplicates)
// ---------------------------------------------------------------------------
interface ExcelDataToolsModalProps {
  lang: AppLanguage;
  sheet: ExcelSheet;
  defaultCol: string;
  onApplyCells: (nextCells: Record<string, string>, message: string) => void;
  onClose: () => void;
}

export const ExcelDataToolsModal: React.FC<ExcelDataToolsModalProps> = ({
  lang,
  sheet,
  defaultCol,
  onApplyCells,
  onClose,
}) => {
  const [tab, setTab] = useState<'split' | 'flash' | 'dedup'>('split');
  const [col, setCol] = useState(defaultCol || 'A');
  const [splitMode, setSplitMode] = useState<'vn_name' | 'comma' | 'dash' | 'space'>('vn_name');
  const [flashAction, setFlashAction] = useState<'proper' | 'upper' | 'phone' | 'email_domain' | 'trim'>('proper');

  const cols = Array.from({ length: 14 }, (_, i) => colIndexToLetter(i));

  const runSplitColumns = () => {
    const cIdx = cols.indexOf(col);
    if (cIdx < 0 || cIdx > 11) return;
    const next = { ...sheet.cells };
    let count = 0;

    if (splitMode === 'vn_name') {
      next[`${colIndexToLetter(cIdx + 1)}1`] = 'Họ';
      next[`${colIndexToLetter(cIdx + 2)}1`] = 'Tên đệm';
      if (cIdx + 3 < 14) next[`${colIndexToLetter(cIdx + 3)}1`] = 'Tên';
    }

    for (let r = 2; r <= 60; r++) {
      const raw = String(sheet.cells[`${col}${r}`] || '').trim();
      if (!raw) continue;
      count++;
      if (splitMode === 'vn_name') {
        const parts = raw.split(/\s+/);
        const ho = parts[0] || '';
        const ten = parts.length > 1 ? parts[parts.length - 1] : '';
        const dem = parts.length > 2 ? parts.slice(1, -1).join(' ') : '';
        next[`${colIndexToLetter(cIdx + 1)}${r}`] = ho;
        next[`${colIndexToLetter(cIdx + 2)}${r}`] = dem;
        if (cIdx + 3 < 14) next[`${colIndexToLetter(cIdx + 3)}${r}`] = ten;
      } else {
        const sep = splitMode === 'comma' ? ',' : splitMode === 'dash' ? '-' : ' ';
        raw.split(sep).forEach((seg, idx) => {
          if (cIdx + 1 + idx < 14) {
            next[`${colIndexToLetter(cIdx + 1 + idx)}${r}`] = seg.trim();
          }
        });
      }
    }
    onApplyCells(next, `Đã tách ${count} dòng từ cột ${col}!`);
    onClose();
  };

  const runFlashFill = () => {
    const next = { ...sheet.cells };
    let count = 0;
    for (let r = 2; r <= 60; r++) {
      const key = `${col}${r}`;
      const raw = String(sheet.cells[key] || '');
      if (!raw.trim() || raw.startsWith('=')) continue;
      count++;
      if (flashAction === 'proper') {
        next[key] = raw.trim().replace(/\S+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
      } else if (flashAction === 'upper') {
        next[key] = raw.trim().toUpperCase();
      } else if (flashAction === 'trim') {
        next[key] = raw.trim().replace(/\s+/g, ' ');
      } else if (flashAction === 'phone') {
        const digits = raw.replace(/\D/g, '').replace(/^84/, '0');
        next[key] = digits.length === 10 ? `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}` : digits;
      } else if (flashAction === 'email_domain') {
        const at = raw.indexOf('@');
        const targetCol = colIndexToLetter(Math.min(13, cols.indexOf(col) + 1));
        next[`${targetCol}${r}`] = at > -1 ? raw.slice(at + 1).trim() : '';
      }
    }
    onApplyCells(next, `Flash Fill đã chuẩn hóa ${count} ô trong cột ${col}!`);
    onClose();
  };

  const runRemoveDuplicates = () => {
    const seen = new Set<string>();
    const keptRows: Record<string, string>[] = [];
    let removed = 0;

    for (let r = 2; r <= 60; r++) {
      const rowData: Record<string, string> = {};
      let hasAny = false;
      for (const c of cols) {
        const v = sheet.cells[`${c}${r}`];
        if (v !== undefined && v !== '') {
          rowData[c] = v;
          hasAny = true;
        }
      }
      if (!hasAny) continue;
      const keyVal = String(rowData[col] || '').trim().toLowerCase();
      if (keyVal && seen.has(keyVal)) {
        removed++;
        continue;
      }
      if (keyVal) seen.add(keyVal);
      keptRows.push(rowData);
    }

    const next: Record<string, string> = {};
    for (const c of cols) {
      if (sheet.cells[`${c}1`]) next[`${c}1`] = sheet.cells[`${c}1`];
    }
    keptRows.forEach((rowObj, idx) => {
      const r = idx + 2;
      for (const [c, v] of Object.entries(rowObj)) {
        next[`${c}${r}`] = v;
      }
    });

    onApplyCells(next, `Đã lọc bỏ ${removed} dòng trùng lặp theo cột ${col}!`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <Wand2 className="w-4 h-4 text-emerald-600" />
            <span>{lang === 'vi' ? 'Công cụ Dữ liệu thông minh (Flash Fill / Tách cột / Lọc trùng)' : 'Smart Data Tools'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex border-b border-slate-200 dark:border-slate-800 px-4 pt-2 gap-2 text-xs">
          <button type="button" onClick={() => setTab('split')} className={`px-3 py-2 font-semibold border-b-2 ${tab === 'split' ? 'border-emerald-600 text-emerald-600' : 'border-transparent text-slate-500'}`}>
            Tách cột (Text to Columns)
          </button>
          <button type="button" onClick={() => setTab('flash')} className={`px-3 py-2 font-semibold border-b-2 ${tab === 'flash' ? 'border-emerald-600 text-emerald-600' : 'border-transparent text-slate-500'}`}>
            Flash Fill
          </button>
          <button type="button" onClick={() => setTab('dedup')} className={`px-3 py-2 font-semibold border-b-2 ${tab === 'dedup' ? 'border-emerald-600 text-emerald-600' : 'border-transparent text-slate-500'}`}>
            Xóa trùng lặp
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div>
            <label className="block font-semibold mb-1">Chọn cột xử lý</label>
            <select value={col} onChange={(e) => setCol(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              {cols.map((c) => (
                <option key={c} value={c}>Cột {c} ({sheet.cells[`${c}1`] || 'Trống'})</option>
              ))}
            </select>
          </div>

          {tab === 'split' && (
            <div className="space-y-2">
              <label className="block font-semibold">Kiểu tách cột</label>
              <select value={splitMode} onChange={(e) => setSplitMode(e.target.value as any)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="vn_name">Tách Họ – Tên đệm – Tên tiếng Việt (Nguyễn Văn An → Nguyễn | Văn | An)</option>
                <option value="comma">Tách theo dấu phẩy (,)</option>
                <option value="dash">Tách theo dấu gạch ngang (-)</option>
                <option value="space">Tách theo khoảng trắng</option>
              </select>
              <button type="button" onClick={runSplitColumns} className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center justify-center gap-1.5">
                <Columns className="w-4 h-4" />
                <span>Thực hiện Tách cột ngay</span>
              </button>
            </div>
          )}

          {tab === 'flash' && (
            <div className="space-y-2">
              <label className="block font-semibold">Quy tắc chuẩn hóa Flash Fill</label>
              <select value={flashAction} onChange={(e) => setFlashAction(e.target.value as any)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="proper">Viết Hoa Chữ Cái Đầu Mỗi Từ (Tên riêng VN)</option>
                <option value="upper">CHUYỂN TẤT CẢ SANG CHỮ IN HOA</option>
                <option value="phone">Chuẩn hóa số điện thoại VN (0912 345 678)</option>
                <option value="trim">Xóa khoảng trắng thừa đầu/cuối/giữa</option>
                <option value="email_domain">Trích tên miền Email sang cột kế tiếp</option>
              </select>
              <button type="button" onClick={runFlashFill} className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center justify-center gap-1.5">
                <Sparkles className="w-4 h-4" />
                <span>Chạy Flash Fill tự động</span>
              </button>
            </div>
          )}

          {tab === 'dedup' && (
            <div className="space-y-3">
              <p className="text-slate-600 dark:text-slate-300">
                Tự động quét từ hàng 2 trở đi và xóa các dòng có giá trị trùng lặp ở <strong>Cột {col}</strong> (giữ lại dòng xuất hiện đầu tiên).
              </p>
              <button type="button" onClick={runRemoveDuplicates} className="w-full py-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold">
                Xóa các dòng trùng lặp theo Cột {col}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 4. Sparkline & Row Group Modal
// ---------------------------------------------------------------------------
interface SparklineGroupModalProps {
  lang: AppLanguage;
  targetCell: string;
  existingGroups: ExcelRowGroup[];
  onSaveSparkline: (cell: string, cfg: ExcelSparklineConfig | null) => void;
  onAddRowGroup: (group: ExcelRowGroup) => void;
  onToggleRowGroup: (id: string) => void;
  onDeleteRowGroup: (id: string) => void;
  onClose: () => void;
}

export const SparklineGroupModal: React.FC<SparklineGroupModalProps> = ({
  lang,
  targetCell,
  existingGroups,
  onSaveSparkline,
  onAddRowGroup,
  onToggleRowGroup,
  onDeleteRowGroup,
  onClose,
}) => {
  const [tab, setTab] = useState<'sparkline' | 'group'>('sparkline');
  const [range, setRange] = useState('B2:E2');
  const [sparkType, setSparkType] = useState<ExcelSparklineConfig['type']>('line');
  const [groupLabel, setGroupLabel] = useState('Nhóm chi phí vận hành');
  const [startRow, setStartRow] = useState(2);
  const [endRow, setEndRow] = useState(5);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            {tab === 'sparkline' ? <TrendingUp className="w-4 h-4 text-blue-600" /> : <FolderMinus className="w-4 h-4 text-emerald-600" />}
            <span>{lang === 'vi' ? 'Biểu đồ Mini trong ô (Sparklines) & Nhóm dòng' : 'Sparklines & Row Groups'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex border-b border-slate-200 dark:border-slate-800 px-4 pt-2 gap-2 text-xs">
          <button type="button" onClick={() => setTab('sparkline')} className={`px-3 py-2 font-semibold border-b-2 ${tab === 'sparkline' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500'}`}>
            Sparkline trong ô {targetCell}
          </button>
          <button type="button" onClick={() => setTab('group')} className={`px-3 py-2 font-semibold border-b-2 ${tab === 'group' ? 'border-emerald-600 text-emerald-600' : 'border-transparent text-slate-500'}`}>
            Nhóm dòng (Outline)
          </button>
        </div>

        {tab === 'sparkline' ? (
          <div className="p-5 space-y-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">Vùng số liệu tham chiếu (VD: B2:E2)</label>
              <input value={range} onChange={(e) => setRange(e.target.value.toUpperCase())} className="w-full px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'line', label: 'Đường (Line)' },
                  { id: 'bar', label: 'Cột (Column)' },
                  { id: 'winloss', label: 'Âm/Dương' },
                ] as const
              ).map((k) => (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setSparkType(k.id)}
                  className={`py-2 rounded-lg border font-semibold ${sparkType === k.id ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200 dark:border-slate-700'}`}
                >
                  {k.label}
                </button>
              ))}
            </div>
            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => {
                  onSaveSparkline(targetCell, null);
                  onClose();
                }}
                className="px-3 py-2 rounded-lg text-red-600 hover:bg-red-50 font-medium"
              >
                Xóa Sparkline ô này
              </button>
              <button
                type="button"
                onClick={() => {
                  onSaveSparkline(targetCell, { range: range.trim() || 'B2:E2', type: sparkType });
                  onClose();
                }}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
              >
                Chèn Sparkline vào {targetCell}
              </button>
            </div>
          </div>
        ) : (
          <div className="p-5 space-y-3 text-xs">
            <input value={groupLabel} onChange={(e) => setGroupLabel(e.target.value)} placeholder="Tên nhóm dòng..." className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <div className="grid grid-cols-2 gap-2">
              <label>
                <span className="block text-[11px] text-slate-500 mb-1">Từ hàng</span>
                <input type="number" min={2} max={50} value={startRow} onChange={(e) => setStartRow(Number(e.target.value) || 2)} className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </label>
              <label>
                <span className="block text-[11px] text-slate-500 mb-1">Đến hàng</span>
                <input type="number" min={2} max={50} value={endRow} onChange={(e) => setEndRow(Number(e.target.value) || 5)} className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </label>
            </div>
            <button
              type="button"
              onClick={() => {
                onAddRowGroup({
                  id: `grp_${Date.now()}`,
                  label: groupLabel.trim() || `Hàng ${startRow}-${endRow}`,
                  startRow: Math.min(startRow, endRow),
                  endRow: Math.max(startRow, endRow),
                  collapsed: false,
                });
              }}
              className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
            >
              Tạo nhóm hàng ({startRow}–{endRow})
            </button>

            {existingGroups.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                {existingGroups.map((g) => (
                  <div key={g.id} className="flex items-center justify-between p-2 rounded bg-slate-50 dark:bg-slate-800">
                    <span className="font-medium">{g.label} (Hàng {g.startRow}–{g.endRow})</span>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => onToggleRowGroup(g.id)} className="px-2 py-0.5 rounded bg-blue-600 text-white text-[11px]">
                        {g.collapsed ? 'Mở rộng' : 'Thu gọn'}
                      </button>
                      <button type="button" onClick={() => onDeleteRowGroup(g.id)} className="px-2 py-0.5 rounded bg-red-100 text-red-700 text-[11px]">Xóa</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
