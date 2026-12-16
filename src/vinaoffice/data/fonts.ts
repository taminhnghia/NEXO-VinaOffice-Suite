export interface FontOption {
  id: string;
  label: string;
  cssFamily: string;
  category: 'sans' | 'serif' | 'mono' | 'script';
  noteVi: string;
}

export const OFFICE_FONTS: FontOption[] = [
  // Classic & Standard Vietnamese Administrative Fonts
  {
    id: 'Times New Roman',
    label: 'Times New Roman',
    cssFamily: '"Times New Roman", "Noto Serif", Georgia, serif',
    category: 'serif',
    noteVi: 'Chuẩn công văn NĐ 30',
  },
  {
    id: 'Be Vietnam Pro',
    label: 'Be Vietnam Pro',
    cssFamily: '"Be Vietnam Pro", sans-serif',
    category: 'sans',
    noteVi: 'Thiết kế riêng cho tiếng Việt',
  },
  {
    id: 'Plus Jakarta Sans',
    label: 'Plus Jakarta Sans',
    cssFamily: '"Plus Jakarta Sans", sans-serif',
    category: 'sans',
    noteVi: 'Hiện đại doanh nghiệp',
  },
  {
    id: 'Arial',
    label: 'Arial',
    cssFamily: 'Arial, Helvetica, sans-serif',
    category: 'sans',
    noteVi: 'Phổ biến văn phòng',
  },
  {
    id: 'Lexend',
    label: 'Lexend',
    cssFamily: '"Lexend", sans-serif',
    category: 'sans',
    noteVi: 'Tối ưu tốc độ đọc',
  },
  {
    id: 'IBM Plex Sans',
    label: 'IBM Plex Sans',
    cssFamily: '"IBM Plex Sans", sans-serif',
    category: 'sans',
    noteVi: 'Báo cáo tài chính & kỹ thuật',
  },
  {
    id: 'Open Sans',
    label: 'Open Sans',
    cssFamily: '"Open Sans", sans-serif',
    category: 'sans',
    noteVi: 'Dễ đọc đa nền tảng',
  },
  {
    id: 'Montserrat',
    label: 'Montserrat',
    cssFamily: '"Montserrat", sans-serif',
    category: 'sans',
    noteVi: 'Tiêu đề & Marketing',
  },
  {
    id: 'Nunito',
    label: 'Nunito',
    cssFamily: '"Nunito", sans-serif',
    category: 'sans',
    noteVi: 'Bo tròn thân thiện',
  },
  // Serif Editorial & Academic
  {
    id: 'Lora',
    label: 'Lora',
    cssFamily: '"Lora", Georgia, serif',
    category: 'serif',
    noteVi: 'Sách & Biên tập',
  },
  {
    id: 'Noto Serif',
    label: 'Noto Serif',
    cssFamily: '"Noto Serif", Georgia, serif',
    category: 'serif',
    noteVi: 'Học thuật chuẩn dấu',
  },
  {
    id: 'Merriweather',
    label: 'Merriweather',
    cssFamily: '"Merriweather", Georgia, serif',
    category: 'serif',
    noteVi: 'Báo chí & Văn bản dài',
  },
  {
    id: 'EB Garamond',
    label: 'EB Garamond',
    cssFamily: '"EB Garamond", Georgia, serif',
    category: 'serif',
    noteVi: 'Cổ điển sang trọng',
  },
  {
    id: 'Playfair Display',
    label: 'Playfair Display',
    cssFamily: '"Playfair Display", Georgia, serif',
    category: 'serif',
    noteVi: 'Tiêu đề trang trọng',
  },
  // Script / Display
  {
    id: 'Dancing Script',
    label: 'Dancing Script',
    cssFamily: '"Dancing Script", cursive',
    category: 'script',
    noteVi: 'Thư mời & Thiệp chúc',
  },
  // Monospace
  {
    id: 'JetBrains Mono',
    label: 'JetBrains Mono',
    cssFamily: '"JetBrains Mono", monospace',
    category: 'mono',
    noteVi: 'Số liệu & Mã nguồn',
  },
  {
    id: 'IBM Plex Mono',
    label: 'IBM Plex Mono',
    cssFamily: '"IBM Plex Mono", monospace',
    category: 'mono',
    noteVi: 'Bảng biểu kỹ thuật',
  },
];

export function resolveFontCss(fontId?: string): string {
  if (!fontId) return '"Plus Jakarta Sans", sans-serif';
  if (fontId === 'sans') return '"Plus Jakarta Sans", sans-serif';
  if (fontId === 'serif') return '"Lora", Georgia, serif';
  if (fontId === 'mono') return '"JetBrains Mono", monospace';
  const found = OFFICE_FONTS.find((f) => f.id === fontId);
  return found ? found.cssFamily : `"${fontId}", sans-serif`;
}
