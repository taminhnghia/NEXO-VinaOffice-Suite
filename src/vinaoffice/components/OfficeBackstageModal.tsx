import { sanitizeDocumentHtml } from '../utils/sanitizeHtml';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  Download,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Loader2,
  Presentation,
  Printer,
  Save,
  Search,
  Sparkles,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  AppLanguage,
  DocType,
  OfficeDocument,
  WordCustomMargins,
  WordPayload,
} from '../types';
import {
  buildPdfBlobFromElement,
  downloadBlob,
  printDocumentReliable,
  resolveWordMarginsCm,
  sanitizeFilename,
} from '../utils/officeIO';

export type BackstageTab = 'new' | 'open' | 'save' | 'saveas' | 'print' | 'export';

export interface PrintPageSetup {
  pageSize: 'A4' | 'Letter' | 'A5';
  orientation: 'portrait' | 'landscape';
  marginsPreset: WordPayload['margins'];
  customMargins: WordCustomMargins;
  showPageNumbers?: boolean;
  differentFirstPage?: boolean;
  headerText?: string;
  footerText?: string;
}

export interface OfficeBackstageProps {
  docType: DocType;
  title: string;
  lang: AppLanguage;
  initialTab?: BackstageTab;
  allDocs: OfficeDocument[];
  // Print Preview Props
  printHtml: string;
  printFontCss?: string;
  pageSetup?: PrintPageSetup;
  onUpdatePageSetup?: (next: PrintPageSetup) => void;
  // Workspace File Operations
  onNewBlank: (type: DocType) => void;
  onApplyTemplate?: (templateId: string) => void;
  onOpenDoc: (docId: string) => void;
  onImportLocalFile?: (file: File) => void;
  onSaveNow: () => void;
  onSaveAs: (newTitle: string, folder: string) => void;
  onExportFormat: (format: string) => void;
  onClose: () => void;
}

const MARGIN_PRESETS: {
  id: Exclude<WordPayload['margins'], 'custom'>;
  vi: string;
  en: string;
  cm: WordCustomMargins;
}[] = [
  { id: 'normal', vi: 'Chuẩn Quốc tế (2.54 cm)', en: 'Normal (2.54 cm)', cm: { top: 2.54, bottom: 2.54, left: 2.54, right: 2.54 } },
  { id: 'vn_official', vi: 'Hành chính NĐ 30/2020 (T:2 D:2 Tr:3 Ph:1.5)', en: 'VN Official (3cm Left)', cm: { top: 2.0, bottom: 2.0, left: 3.0, right: 1.5 } },
  { id: 'narrow', vi: 'Lề hẹp (1.27 cm)', en: 'Narrow (1.27 cm)', cm: { top: 1.27, bottom: 1.27, left: 1.27, right: 1.27 } },
  { id: 'wide', vi: 'Lề rộng (Trái/Phải 4.5 cm)', en: 'Wide (4.5 cm)', cm: { top: 2.54, bottom: 2.54, left: 4.5, right: 4.5 } },
];

export const OfficeBackstageModal: React.FC<OfficeBackstageProps> = ({
  docType,
  title,
  lang,
  initialTab = 'print',
  allDocs,
  printHtml,
  printFontCss = '"Plus Jakarta Sans", sans-serif',
  pageSetup,
  onUpdatePageSetup,
  onNewBlank,
  onApplyTemplate,
  onOpenDoc,
  onImportLocalFile,
  onSaveNow,
  onSaveAs,
  onExportFormat,
  onClose,
}) => {
  const [tab, setTab] = useState<BackstageTab>(initialTab);
  const [openSearch, setOpenSearch] = useState('');
  const [saveAsName, setSaveAsName] = useState(`${title} (${lang === 'vi' ? 'Bản sao' : 'Copy'})`);
  const [saveAsFolder, setSaveAsFolder] = useState(lang === 'vi' ? 'Hồ sơ doanh nghiệp' : 'Enterprise Docs');
  const [savedNotice, setSavedNotice] = useState('');

  // Print Preview Local State (synced with pageSetup if Word, or standalone for Excel/PPT)
  const [localSetup, setLocalSetup] = useState<PrintPageSetup>(
    pageSetup || {
      pageSize: 'A4',
      orientation: docType === 'excel' || docType === 'ppt' ? 'landscape' : 'portrait',
      marginsPreset: 'vn_official',
      customMargins: { top: 2.0, bottom: 2.0, left: 2.5, right: 1.5 },
      showPageNumbers: true,
    }
  );
  const [copies, setCopies] = useState(1);
  const [previewZoom, setPreviewZoom] = useState(82);
  const [showMarginGuides, setShowMarginGuides] = useState(true);
  const [printModeNotice, setPrintModeNotice] = useState<'none' | 'sandbox_pdf' | 'printed'>('none');
  const [busyPdf, setBusyPdf] = useState(false);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [pdfBlobCache, setPdfBlobCache] = useState<Blob | null>(null);
  const paperPreviewRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (pageSetup) setLocalSetup(pageSetup);
  }, [pageSetup]);

  useEffect(() => {
    return () => {
      if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
    };
  }, [pdfPreviewUrl]);

  const activeMarginsCm = useMemo(
    () =>
      resolveWordMarginsCm({
        margins: localSetup.marginsPreset,
        customMargins: localSetup.customMargins,
      }),
    [localSetup]
  );

  const commitSetup = (next: PrintPageSetup) => {
    setLocalSetup(next);
    onUpdatePageSetup?.(next);
    if (pdfPreviewUrl) {
      URL.revokeObjectURL(pdfPreviewUrl);
      setPdfPreviewUrl(null);
      setPdfBlobCache(null);
    }
  };

  const accentBg =
    docType === 'excel' ? 'bg-[#1D6F42]' : docType === 'ppt' ? 'bg-[#B7472A]' : 'bg-[#2B579A]';
  const accentBtn =
    docType === 'excel'
      ? 'bg-emerald-600 hover:bg-emerald-700'
      : docType === 'ppt'
      ? 'bg-orange-600 hover:bg-orange-700'
      : 'bg-[#2B579A] hover:bg-[#204275]';

  // Exact CSS physical dimensions at 96 DPI (1 cm = 96 / 2.54 = 37.7952756 px) — 1:1 match with @page print
  const CM_TO_PX = 96 / 2.54;
  const rawW =
    localSetup.pageSize === 'A5' ? 14.8 : localSetup.pageSize === 'Letter' ? 21.59 : 21.0;
  const rawH =
    localSetup.pageSize === 'A5' ? 21.0 : localSetup.pageSize === 'Letter' ? 27.94 : 29.7;
  const paperWcm = localSetup.orientation === 'landscape' ? rawH : rawW;
  const paperHcm = localSetup.orientation === 'landscape' ? rawW : rawH;
  const paperWpx = Math.round(paperWcm * CM_TO_PX);
  const paperHpx = Math.round(paperHcm * CM_TO_PX);

  const generatePrintPdf = async (autoDownload = false) => {
    if (pdfBlobCache && pdfPreviewUrl) {
      if (autoDownload) {
        downloadBlob(pdfBlobCache, `${sanitizeFilename(title, 'VinaOffice_Print')}_Print.pdf`);
      }
      return { blob: pdfBlobCache, url: pdfPreviewUrl };
    }
    if (!paperPreviewRef.current) return null;
    setBusyPdf(true);
    const prevGuide = showMarginGuides;
    try {
      setShowMarginGuides(false);
      await new Promise((r) => setTimeout(r, 60));
      if (!paperPreviewRef.current) return null;
      const blob = await buildPdfBlobFromElement(
        paperPreviewRef.current,
        localSetup.orientation,
        localSetup.pageSize
      );

      if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
      const url = URL.createObjectURL(blob);
      setPdfBlobCache(blob);
      setPdfPreviewUrl(url);

      if (autoDownload) {
        downloadBlob(blob, `${sanitizeFilename(title, 'VinaOffice_Print')}_Print.pdf`);
      }
      return { blob, url };
    } catch (err) {
      console.error('PDF print generation failed:', err);
      return null;
    } finally {
      setShowMarginGuides(prevGuide);
      setBusyPdf(false);
    }
  };

  const handlePrintNow = async () => {
    const status = printDocumentReliable({
      title,
      bodyHtml: printHtml,
      pageSize: localSetup.pageSize,
      orientation: localSetup.orientation,
      marginsCm: activeMarginsCm,
      extraCss: `#vinaoffice-print-mount { font-family: ${printFontCss}; font-size: 11.25pt; line-height: 1.65; }`,
    });

    if (status === 'printed') {
      setPrintModeNotice('printed');
      return;
    }

    // Sandboxed preview iframe blocked native window.print() -> automatically render a crisp Print-Ready PDF!
    setPrintModeNotice('sandbox_pdf');
    await generatePrintPdf(false);
  };

  const filteredDocs = useMemo(() => {
    const q = openSearch.trim().toLowerCase();
    return allDocs.filter((d) => !q || d.title.toLowerCase().includes(q) || d.folder.toLowerCase().includes(q));
  }, [allDocs, openSearch]);

  const navItems: { id: BackstageTab; icon: React.ComponentType<{ className?: string }>; vi: string; en: string }[] = [
    { id: 'new', icon: FilePlus2, vi: 'Tài liệu mới', en: 'New' },
    { id: 'open', icon: FolderOpen, vi: 'Mở tài liệu', en: 'Open' },
    { id: 'save', icon: Save, vi: 'Lưu ngay', en: 'Save' },
    { id: 'saveas', icon: Copy, vi: 'Lưu thành (Save As)', en: 'Save As' },
    { id: 'print', icon: Printer, vi: 'Xem trước & In', en: 'Print' },
    { id: 'export', icon: Download, vi: 'Xuất tệp', en: 'Export' },
  ];

  const wordTemplates = [
    {
      id: 'nd30_congvan',
      title: 'Công văn hành chính (NĐ 30/2020)',
      desc: 'Quốc hiệu, tiêu ngữ, số ký hiệu, kính gửi & chữ ký chuẩn Nghị định 30.',
    },
    {
      id: 'nd30_quyetdinh',
      title: 'Quyết định Bổ nhiệm / Ban hành',
      desc: 'Thể thức Quyết định đầy đủ Căn cứ pháp lý, Điều 1–3 & Nơi nhận.',
    },
    {
      id: 'nd30_totrinh',
      title: 'Tờ trình Phê duyệt Ngân sách',
      desc: 'Bố cục Tờ trình gửi Ban Giám đốc kèm bảng dự trù chi phí.',
    },
    {
      id: 'hd_kinhte',
      title: 'Hợp đồng Kinh tế / Dịch vụ Song ngữ',
      desc: 'Các điều khoản thanh toán, phạt vi phạm, bảo mật sẵn sàng AI Redline.',
    },
  ];

  const excelTemplates = [
    {
      id: 'vn_payroll',
      title: 'Bảng lương BHXH & Thuế TNCN 7 bậc',
      desc: 'Công thức động trích nộp 10.5% BHXH, giảm trừ gia cảnh & =THUETNCN().',
    },
    {
      id: 'vn_cashflow',
      title: 'Báo cáo Dòng tiền & P&L 4 Quý',
      desc: 'Theo dõi doanh thu, giá vốn, chi phí vận hành, EBT & biên lợi nhuận %.',
    },
    {
      id: 'vn_inventory',
      title: 'Quản lý Xuất – Nhập – Tồn Kho',
      desc: 'Tự động tính tồn cuối kỳ & cảnh báo =IF() hàng dưới định mức.',
    },
    {
      id: 'vn_kpi_sales',
      title: 'Bảng Doanh số KPI & Hoa hồng Sales',
      desc: 'Tính % hoàn thành chỉ tiêu & bậc hoa hồng tự động theo doanh số.',
    },
    {
      id: 'vn_depreciation',
      title: 'Lịch Khấu hao Tài sản cố định',
      desc: 'Khấu hao đường thẳng theo TT 45/BTC kèm giá trị còn lại & =DOCSO().',
    },
    {
      id: 'vn_invoice',
      title: 'Hóa đơn Bán hàng & Đọc số tiền thành chữ',
      desc: 'Tự động tính VAT 10%, tổng thanh toán và hàm =DOCSO() bằng chữ tiếng Việt.',
    },
    {
      id: 'vn_student_budget',
      title: 'Quản lý Chi tiêu Sinh viên 50/30/20',
      desc: 'Phân bổ ngân sách thiết yếu – học tập – tiết kiệm kèm cảnh báo vượt mức.',
    },
    {
      id: 'vn_student_gpa',
      title: 'Bảng tính Điểm GPA Đại học (Hệ 4)',
      desc: 'Tự động quy đổi điểm hệ 10 sang hệ 4 theo tín chỉ và xếp loại học lực.',
    },
  ];

  return (
    <div className="no-print fixed inset-0 z-50 flex bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Authentic Microsoft Office Left Rail */}
      <aside className={`w-52 sm:w-60 ${accentBg} text-white flex flex-col shrink-0`}>
        <div className="p-4 border-b border-white/15">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-2 text-xs font-semibold text-white/90 hover:text-white px-2.5 py-2 rounded-lg hover:bg-white/10 w-full"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{lang === 'vi' ? 'Quay lại soạn thảo' : 'Back to Document'}</span>
          </button>
        </div>

        <nav className="flex-1 p-2 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id === 'save') {
                  onSaveNow();
                  setSavedNotice(
                    lang === 'vi'
                      ? `Đã lưu thành công lúc ${new Date().toLocaleTimeString('vi-VN')}`
                      : `Saved at ${new Date().toLocaleTimeString()}`
                  );
                }
                setTab(item.id);
              }}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors ${
                tab === item.id ? 'bg-white text-slate-900 shadow-sm' : 'text-white/90 hover:bg-white/15'
              }`}
            >
              <item.icon className="w-4 h-4 shrink-0" />
              <span>{lang === 'vi' ? item.vi : item.en}</span>
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-white/15 text-[11px] text-white/75 truncate">
          <div className="font-semibold text-white truncate">{title}</div>
          <div>VinaOffice AI Backstage</div>
        </div>
      </aside>

      {/* Main Backstage Stage */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-slate-50 dark:bg-slate-950">
        {tab === 'new' && (
          <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6 max-w-5xl">
            <div>
              <h2 className="text-xl font-bold">{lang === 'vi' ? 'Tạo tài liệu mới' : 'Create New Document'}</h2>
              <p className="text-xs text-slate-500 mt-1">
                {lang === 'vi'
                  ? 'Khởi tạo trang trắng hoặc dùng ngay mẫu chuẩn hành chính & tài chính Việt Nam.'
                  : 'Start blank or use ready-to-edit Vietnamese enterprise templates.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {(
                [
                  { type: 'word' as const, icon: FileText, color: 'text-blue-600', label: 'Tài liệu Word trắng' },
                  { type: 'excel' as const, icon: FileSpreadsheet, color: 'text-emerald-600', label: 'Bảng tính Excel trắng' },
                  { type: 'ppt' as const, icon: Presentation, color: 'text-orange-600', label: 'Bài thuyết trình trắng' },
                ] as const
              ).map((item) => (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => {
                    onNewBlank(item.type);
                    onClose();
                  }}
                  className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-left space-y-3 transition-all shadow-sm"
                >
                  <item.icon className={`w-7 h-7 ${item.color}`} />
                  <div className="font-semibold text-sm">{item.label}</div>
                </button>
              ))}
            </div>

            {onApplyTemplate && (docType === 'word' || docType === 'excel') && (
              <div className="space-y-3 pt-2">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-100">
                  <Sparkles className="w-4 h-4 text-blue-600" />
                  <span>
                    {docType === 'word'
                      ? 'Mẫu Hành chính chuẩn Nghị định 30/2020/NĐ-CP (Áp dụng vào tài liệu này)'
                      : 'Mẫu Tài chính & Kế toán Việt Nam (Công thức động nâng cao)'}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {(docType === 'word' ? wordTemplates : excelTemplates).map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        onApplyTemplate(tpl.id);
                        onClose();
                      }}
                      className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-left space-y-1 transition-colors"
                    >
                      <div className="text-xs font-bold text-slate-900 dark:text-white">{tpl.title}</div>
                      <p className="text-[11px] text-slate-500 leading-relaxed">{tpl.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'open' && (
          <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-5 max-w-4xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold">{lang === 'vi' ? 'Mở tài liệu' : 'Open Document'}</h2>
                <p className="text-xs text-slate-500 mt-1">
                  {lang === 'vi' ? 'Mở nhanh tài liệu trong không gian làm việc hoặc nhập tệp từ máy tính.' : 'Open a workspace document or upload from your device.'}
                </p>
              </div>
              {onImportLocalFile && (
                <label className={`flex items-center gap-2 px-4 py-2 rounded-lg text-white text-xs font-semibold cursor-pointer ${accentBtn}`}>
                  <Upload className="w-4 h-4" />
                  <span>
                    {docType === 'excel'
                      ? 'Tải lên .XLSX / .CSV từ máy tính'
                      : 'Tải lên .DOCX / .HTML / .TXT từ máy tính'}
                  </span>
                  <input
                    type="file"
                    accept={docType === 'excel' ? '.xlsx,.xls,.csv' : '.docx,.html,.htm,.txt,.md'}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        onImportLocalFile(f);
                        onClose();
                      }
                    }}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={openSearch}
                onChange={(e) => setOpenSearch(e.target.value)}
                placeholder={lang === 'vi' ? 'Tìm kiếm tài liệu gần đây...' : 'Search recent documents...'}
                className="w-full pl-9 pr-3 py-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
              />
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
              {filteredDocs.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    onOpenDoc(d.id);
                    onClose();
                  }}
                  className="w-full px-4 py-3 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/60 text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {d.type === 'word' ? (
                      <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                    ) : d.type === 'excel' ? (
                      <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : (
                      <Presentation className="w-4 h-4 text-orange-600 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{d.title}</div>
                      <div className="text-[11px] text-slate-400">
                        {d.folder} · {new Date(d.updatedAt).toLocaleString('vi-VN')}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] text-blue-600 font-medium shrink-0">
                    {lang === 'vi' ? 'Mở' : 'Open'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'save' && (
          <div className="flex-1 p-8 max-w-xl space-y-4">
            <h2 className="text-xl font-bold">{lang === 'vi' ? 'Lưu tài liệu' : 'Save Document'}</h2>
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center gap-3 text-emerald-800 dark:text-emerald-200 text-xs font-medium">
              <Check className="w-5 h-5 shrink-0" />
              <span>{savedNotice || (lang === 'vi' ? 'Tài liệu đã được đồng bộ an toàn.' : 'Document is safely synced.')}</span>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onSaveNow();
                  setSavedNotice(
                    lang === 'vi'
                      ? `Đã lưu thủ công lúc ${new Date().toLocaleTimeString('vi-VN')}`
                      : `Manually saved at ${new Date().toLocaleTimeString()}`
                  );
                }}
                className={`px-4 py-2 rounded-lg text-white text-xs font-semibold ${accentBtn}`}
              >
                {lang === 'vi' ? 'Lưu ngay bây giờ' : 'Save Now'}
              </button>
              <button
                type="button"
                onClick={() => setTab('saveas')}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                {lang === 'vi' ? 'Lưu thành bản sao mới...' : 'Save As Copy...'}
              </button>
            </div>
          </div>
        )}

        {tab === 'saveas' && (
          <div className="flex-1 overflow-y-auto p-6 sm:p-8 max-w-2xl space-y-5">
            <div>
              <h2 className="text-xl font-bold">{lang === 'vi' ? 'Lưu thành bản sao (Save As)' : 'Save As'}</h2>
              <p className="text-xs text-slate-500 mt-1">
                {lang === 'vi'
                  ? 'Tạo bản sao độc lập trên Đám mây / Máy cục bộ với tên mới hoặc tải về máy tính.'
                  : 'Create an independent copy in your workspace or save to your device.'}
              </p>
            </div>

            <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  {lang === 'vi' ? 'Tên tài liệu mới' : 'New Document Name'}
                </label>
                <input
                  value={saveAsName}
                  onChange={(e) => setSaveAsName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  {lang === 'vi' ? 'Thư mục lưu trữ' : 'Folder'}
                </label>
                <input
                  value={saveAsFolder}
                  onChange={(e) => setSaveAsFolder(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  onSaveAs(saveAsName.trim() || `${title} (Copy)`, saveAsFolder.trim() || 'Chung');
                  onClose();
                }}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-white text-xs font-semibold ${accentBtn}`}
              >
                <Copy className="w-4 h-4" />
                <span>{lang === 'vi' ? 'Lưu thành tài liệu mới trong Workspace' : 'Save Copy to Workspace'}</span>
              </button>
            </div>

            <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="text-xs font-semibold">{lang === 'vi' ? 'Hoặc lưu tệp về máy tính theo định dạng:' : 'Or download to computer as:'}</div>
              <div className="flex flex-wrap gap-2">
                {docType === 'word' && (
                  <>
                    <button type="button" onClick={() => onExportFormat('docx')} className="px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">Văn bản chuẩn (.docx)</button>
                    <button type="button" onClick={() => onExportFormat('pdf')} className="px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold">PDF chuẩn in (.pdf)</button>
                    <button type="button" onClick={() => onExportFormat('doc')} className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium">Văn bản cũ (.doc)</button>
                    <button type="button" onClick={() => onExportFormat('html')} className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium">Web (.html)</button>
                  </>
                )}
                {docType === 'excel' && (
                  <>
                    <button type="button" onClick={() => onExportFormat('xlsx')} className="px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold">Bảng tính chuẩn (.xlsx)</button>
                    <button type="button" onClick={() => onExportFormat('pdf')} className="px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">PDF (.pdf)</button>
                    <button type="button" onClick={() => onExportFormat('csv')} className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium">CSV (.csv)</button>
                  </>
                )}
                {docType === 'ppt' && (
                  <button type="button" onClick={() => onExportFormat('html')} className="px-3.5 py-2 rounded-lg bg-orange-600 text-white text-xs font-semibold">HTML Trình chiếu (.html)</button>
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'export' && (
          <div className="flex-1 overflow-y-auto p-6 sm:p-8 max-w-2xl space-y-4">
            <h2 className="text-xl font-bold">{lang === 'vi' ? 'Xuất tệp chuyên nghiệp' : 'Export Document'}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {docType === 'word' && (
                <>
                  <button type="button" onClick={() => onExportFormat('docx')} className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-left">
                    <div className="font-bold text-sm text-blue-600">Văn bản chuẩn (.docx)</div>
                    <p className="text-xs text-slate-500 mt-1">Giữ nguyên định dạng, bảng biểu, lề trang & hình ảnh tương thích mọi trình soạn thảo.</p>
                  </button>
                  <button type="button" onClick={() => onExportFormat('pdf')} className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500 text-left">
                    <div className="font-bold text-sm text-emerald-600">Tài liệu PDF (.pdf)</div>
                    <p className="text-xs text-slate-500 mt-1">Chuẩn gửi ký duyệt & in ấn, không bao giờ nhảy font hay lệch trang.</p>
                  </button>
                  <button type="button" onClick={() => onExportFormat('html')} className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-400 text-left">
                    <div className="font-bold text-sm">Trang Web (.html)</div>
                    <p className="text-xs text-slate-500 mt-1">Xem trên mọi trình duyệt và dễ dàng đăng lên cổng thông tin nội bộ.</p>
                  </button>
                  <button type="button" onClick={() => onExportFormat('md')} className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-400 text-left">
                    <div className="font-bold text-sm">Markdown / Plain Text</div>
                    <p className="text-xs text-slate-500 mt-1">Xuất văn bản thuần gọn nhẹ cho hệ thống tài liệu kỹ thuật.</p>
                  </button>
                </>
              )}
              {docType === 'excel' && (
                <>
                  <button type="button" onClick={() => onExportFormat('xlsx')} className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500 text-left">
                    <div className="font-bold text-sm text-emerald-600">Bảng tính chuẩn (.xlsx)</div>
                    <p className="text-xs text-slate-500 mt-1">Xuất toàn bộ các sheet kèm công thức thật, gộp ô & độ rộng cột.</p>
                  </button>
                  <button type="button" onClick={() => onExportFormat('pdf')} className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-left">
                    <div className="font-bold text-sm text-blue-600">Báo cáo PDF (.pdf)</div>
                    <p className="text-xs text-slate-500 mt-1">Xuất bảng tính sang PDF khổ ngang sắc nét sẵn sàng in.</p>
                  </button>
                  <button type="button" onClick={() => onExportFormat('csv')} className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-400 text-left">
                    <div className="font-bold text-sm">CSV chuẩn UTF-8 (.csv)</div>
                    <p className="text-xs text-slate-500 mt-1">Tương thích phần mềm kế toán MISA, ERP và Power BI.</p>
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* FULL MICROSOFT WORD / EXCEL PRINT PREVIEW & LIVE PAGE SETUP */}
        {tab === 'print' && (
          <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
            {/* Left Settings Column (Page Setup, Margins, Orientation, Copies, Print Triggers) */}
            <div className="w-full lg:w-80 xl:w-96 bg-white dark:bg-slate-900 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 p-5 overflow-y-auto shrink-0 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold">{lang === 'vi' ? 'Xem trước & Cài đặt In' : 'Print & Page Setup'}</h2>
                <span className="text-[11px] font-mono text-slate-400">
                  {localSetup.pageSize} · {localSetup.orientation === 'landscape' ? 'Ngang' : 'Dọc'}
                </span>
              </div>

              {/* Primary Print Actions */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busyPdf}
                  onClick={handlePrintNow}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-white text-xs font-bold shadow-sm ${accentBtn}`}
                >
                  {busyPdf ? <Loader2 className="w-4 h-4 animate-spin" /> : <Printer className="w-4 h-4" />}
                  <span>{lang === 'vi' ? 'In ngay' : 'Print Now'}</span>
                </button>
                <button
                  type="button"
                  disabled={busyPdf}
                  onClick={() => generatePrintPdf(true)}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm disabled:opacity-60"
                >
                  <Download className="w-4 h-4" />
                  <span>{busyPdf ? 'Đang tạo...' : 'Tải PDF để in'}</span>
                </button>
              </div>

              {/* Sandbox Detection Helper Banner */}
              {printModeNotice === 'sandbox_pdf' && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-200 space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <strong>Đã tự động chuyển sang Trình xem PDF chuẩn in!</strong> Trình duyệt xem trước nhúng đang khóa lệnh in trực tiếp — hãy bấm biểu tượng <strong>Máy in</strong> trên khung PDF bên phải hoặc bấm <strong>Tải PDF về máy để in ngay</strong>.
                    </div>
                  </div>
                  {pdfBlobCache && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => downloadBlob(pdfBlobCache, `${sanitizeFilename(title)}_Print.pdf`)}
                        className="px-2.5 py-1.5 rounded bg-amber-600 hover:bg-amber-700 text-white font-semibold"
                      >
                        Tải PDF để in ngay
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
                          setPdfPreviewUrl(null);
                          setPrintModeNotice('none');
                        }}
                        className="px-2.5 py-1.5 rounded border border-amber-300 dark:border-amber-700"
                      >
                        Chỉnh lại lề
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Copies & Paper Size */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    {lang === 'vi' ? 'Số bản in (Copies)' : 'Copies'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={copies}
                    onChange={(e) => setCopies(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    {lang === 'vi' ? 'Khổ giấy' : 'Paper Size'}
                  </label>
                  <select
                    value={localSetup.pageSize}
                    onChange={(e) => commitSetup({ ...localSetup, pageSize: e.target.value as PrintPageSetup['pageSize'] })}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="A4">A4 (21 × 29.7 cm)</option>
                    <option value="Letter">Letter (21.6 × 27.9 cm)</option>
                    <option value="A5">A5 (14.8 × 21 cm)</option>
                  </select>
                </div>
              </div>

              {/* Orientation */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  {lang === 'vi' ? 'Hướng giấy (Orientation)' : 'Orientation'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'portrait', label: lang === 'vi' ? 'Khổ Dọc (Portrait)' : 'Portrait' },
                      { id: 'landscape', label: lang === 'vi' ? 'Khổ Ngang (Landscape)' : 'Landscape' },
                    ] as const
                  ).map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => commitSetup({ ...localSetup, orientation: o.id })}
                      className={`py-2 px-2.5 rounded-lg text-xs font-medium border ${
                        localSetup.orientation === o.id
                          ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Margin Presets */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  {lang === 'vi' ? 'Canh lề chuẩn (Margins Preset)' : 'Margins Preset'}
                </label>
                <select
                  value={localSetup.marginsPreset}
                  onChange={(e) => {
                    const id = e.target.value as WordPayload['margins'];
                    const preset = MARGIN_PRESETS.find((p) => p.id === id);
                    commitSetup({
                      ...localSetup,
                      marginsPreset: id,
                      customMargins: preset ? preset.cm : activeMarginsCm,
                    });
                  }}
                  className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  {MARGIN_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {lang === 'vi' ? p.vi : p.en}
                    </option>
                  ))}
                  <option value="custom">{lang === 'vi' ? 'Lề tùy chỉnh (cm)' : 'Custom Margins (cm)'}</option>
                </select>
              </div>

              {/* 4 Live Custom Margins in cm */}
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                  {lang === 'vi' ? 'Canh lề chi tiết (đơn vị: cm)' : 'Custom Page Margins (cm)'}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { key: 'top', label: 'Lề Trên (Top)' },
                      { key: 'bottom', label: 'Lề Dưới (Bottom)' },
                      { key: 'left', label: 'Lề Trái (Left)' },
                      { key: 'right', label: 'Lề Phải (Right)' },
                    ] as const
                  ).map((m) => (
                    <label key={m.key} className="block">
                      <span className="block text-[10px] text-slate-500 mb-0.5">{m.label}</span>
                      <input
                        type="number"
                        step={0.1}
                        min={0.5}
                        max={6}
                        value={activeMarginsCm[m.key]}
                        onChange={(e) => {
                          const val = Math.max(0.5, Math.min(6, Number(e.target.value) || 0.5));
                          commitSetup({
                            ...localSetup,
                            marginsPreset: 'custom',
                            customMargins: { ...activeMarginsCm, [m.key]: val },
                          });
                        }}
                        className="w-full px-2 py-1 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </label>
                  ))}
                </div>
                <label className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={showMarginGuides}
                    onChange={(e) => setShowMarginGuides(e.target.checked)}
                    className="rounded accent-blue-600"
                  />
                  <span>{lang === 'vi' ? 'Hiện đường kẻ canh lề trên bản xem trước' : 'Show margin guide lines'}</span>
                </label>
              </div>

              {docType === 'word' && (
                <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(localSetup.differentFirstPage)}
                    onChange={(e) => commitSetup({ ...localSetup, differentFirstPage: e.target.checked })}
                    className="rounded accent-blue-600"
                  />
                  <span>{lang === 'vi' ? 'Trang bìa khác (không đánh số trang 1)' : 'Different First Page'}</span>
                </label>
              )}
            </div>

            {/* Right True-to-Scale Print Preview Canvas (or Embedded Print-Ready PDF Viewer) */}
            <div className="flex-1 flex flex-col min-w-0 bg-slate-200 dark:bg-slate-950 overflow-hidden">
              <div className="px-4 py-2 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs shrink-0">
                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <span className="font-semibold">
                    {pdfPreviewUrl
                      ? lang === 'vi'
                        ? 'Bản PDF Sẵn sàng In (Bấm nút Máy in trên thanh PDF)'
                        : 'Print-Ready PDF View'
                      : lang === 'vi'
                      ? `Xem trước khổ ${localSetup.pageSize} (${paperWcm} × ${paperHcm} cm)`
                      : `Live Paper Preview (${paperWcm} × ${paperHcm} cm)`}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {pdfPreviewUrl ? (
                    <button
                      type="button"
                      onClick={() => {
                        URL.revokeObjectURL(pdfPreviewUrl);
                        setPdfPreviewUrl(null);
                      }}
                      className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs font-medium"
                    >
                      Quay lại xem trước canh lề
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setPreviewZoom((z) => Math.max(45, z - 10))}
                        className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <ZoomOut className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-mono w-10 text-center">{previewZoom}%</span>
                      <button
                        type="button"
                        onClick={() => setPreviewZoom((z) => Math.min(130, z + 10))}
                        className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <ZoomIn className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {pdfPreviewUrl ? (
                <iframe
                  src={pdfPreviewUrl}
                  title="Print Ready PDF"
                  className="flex-1 w-full border-0 bg-slate-800"
                />
              ) : (
                <div className="flex-1 overflow-auto p-6 flex justify-center items-start">
                  <div
                    style={{
                      transform: `scale(${previewZoom / 100})`,
                      transformOrigin: 'top center',
                    }}
                  >
                    <div
                      ref={paperPreviewRef}
                      className="relative bg-white text-slate-900 shadow-xl box-border"
                      style={{
                        width: `${paperWpx}px`,
                        minHeight: `${paperHpx}px`,
                        paddingTop: `${(activeMarginsCm.top * CM_TO_PX).toFixed(2)}px`,
                        paddingBottom: `${(activeMarginsCm.bottom * CM_TO_PX).toFixed(2)}px`,
                        paddingLeft: `${(activeMarginsCm.left * CM_TO_PX).toFixed(2)}px`,
                        paddingRight: `${(activeMarginsCm.right * CM_TO_PX).toFixed(2)}px`,
                        fontFamily: printFontCss,
                        fontSize: '15px',
                        lineHeight: 1.65,
                      }}
                    >
                      {/* Visual Margin Guide Box */}
                      {showMarginGuides && (
                        <div
                          data-no-export="true"
                          className="pointer-events-none absolute border border-dashed border-blue-400/70"
                          style={{
                            top: `${(activeMarginsCm.top * CM_TO_PX).toFixed(2)}px`,
                            bottom: `${(activeMarginsCm.bottom * CM_TO_PX).toFixed(2)}px`,
                            left: `${(activeMarginsCm.left * CM_TO_PX).toFixed(2)}px`,
                            right: `${(activeMarginsCm.right * CM_TO_PX).toFixed(2)}px`,
                          }}
                        />
                      )}
                      <div
                        className="word-editor-canvas text-[15px] leading-[1.65]"
                        dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(printHtml) }}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
