import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  FileText,
  Palette,
  Plus,
  Presentation,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AppLanguage, PptPayload, WordPayload } from '../types';
import {
  DEFAULT_BRAND_KIT,
  getActiveBrandKitId,
  loadBrandKits,
  saveBrandKits,
  setActiveBrandKitId,
  type VinaBrandKitProfile,
} from '../utils/brandKitStore';

interface VinaBrandKitModalProps {
  lang: AppLanguage;
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
  onCreatePptDoc: (title: string, payload: PptPayload, folder?: string) => void;
  onClose: () => void;
}

const FONT_OPTIONS = [
  'Be Vietnam Pro',
  'Plus Jakarta Sans',
  'IBM Plex Sans',
  'Montserrat',
  'Merriweather',
  'Times New Roman',
];

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export const VinaBrandKitModal: React.FC<VinaBrandKitModalProps> = ({
  lang,
  onCreateWordDoc,
  onCreatePptDoc,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const [kits, setKits] = useState<VinaBrandKitProfile[]>(() => loadBrandKits());
  const [activeId, setActiveId] = useState<string>(() => getActiveBrandKitId());
  const initialDraft = kits.find((k) => k.id === activeId) || kits[0] || DEFAULT_BRAND_KIT;
  const [draft, setDraft] = useState<VinaBrandKitProfile>(initialDraft);
  const [notice, setNotice] = useState('');
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const selectKit = (kit: VinaBrandKitProfile) => {
    setActiveId(kit.id);
    setActiveBrandKitId(kit.id);
    setDraft(kit);
    setNotice('');
  };

  const handleSaveKit = () => {
    const updated: VinaBrandKitProfile = { ...draft, updatedAt: Date.now() };
    const exists = kits.some((k) => k.id === updated.id);
    const next = exists ? kits.map((k) => (k.id === updated.id ? updated : k)) : [updated, ...kits];
    setKits(next);
    saveBrandKits(next);
    setActiveId(updated.id);
    setActiveBrandKitId(updated.id);
    setNotice(isVi ? `Đã lưu & kích hoạt bộ nhận diện "${updated.name}" cho toàn bộ VinaOffice!` : `Saved & activated "${updated.name}"!`);
  };

  const handleCreateNewKit = () => {
    const fresh: VinaBrandKitProfile = {
      ...DEFAULT_BRAND_KIT,
      id: `bk_${Date.now()}`,
      name: isVi ? `Bộ Thương hiệu ${kits.length + 1}` : `Brand Kit ${kits.length + 1}`,
      updatedAt: Date.now(),
    };
    const next = [fresh, ...kits];
    setKits(next);
    saveBrandKits(next);
    selectKit(fresh);
  };

  const handleDeleteKit = (id: string) => {
    if (kits.length <= 1) return;
    const next = kits.filter((k) => k.id !== id);
    setKits(next);
    saveBrandKits(next);
    selectKit(next[0]);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const img = new Image();
        img.onload = () => {
          const maxSide = 220;
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            setDraft((prev) => ({ ...prev, logoDataUrl: canvas.toDataURL('image/png') }));
          }
        };
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCreateBrandedVinaDoc = () => {
    handleSaveKit();
    const todayStr = new Date().toLocaleDateString('vi-VN');
    const logoTag = draft.logoDataUrl
      ? `<img src="${draft.logoDataUrl}" alt="Logo" style="height:46px;width:auto;object-fit:contain;margin-right:12px;" />`
      : '';
    const html = `
      <div style="display:flex;align-items:center;border-bottom:3px solid ${draft.primaryColor};padding-bottom:12px;margin-bottom:18px;">
        ${logoTag}
        <div>
          <div style="font-size:13pt;font-weight:700;color:${draft.primaryColor};">${escapeHtml(draft.companyName)}</div>
          <div style="font-size:9.5pt;color:#475569;">MST: ${escapeHtml(draft.taxCode)} · ${escapeHtml(draft.address)}</div>
          <div style="font-size:9pt;color:#64748b;">ĐT: ${escapeHtml(draft.phone)} · Email: ${escapeHtml(draft.email)} · ${escapeHtml(draft.website)}</div>
        </div>
      </div>
      <p style="text-align:right;font-style:italic;color:#475569;">Ngày ${todayStr}</p>
      <h1 style="text-align:center;color:${draft.primaryColor};font-size:16pt;margin:14px 0 10px;">VĂN BẢN / CÔNG VĂN CHUẨN THƯƠNG HIỆU</h1>
      <p><strong>Kính gửi:</strong> Quý Đối tác / Quý Khách hàng,</p>
      <p>Văn bản này được khởi tạo tự động theo bộ nhận diện thương hiệu <strong>${escapeHtml(draft.name)}</strong> (bảng màu, phông chữ, tiêu đề đầu/chân trang và thông tin pháp lý chuẩn của ${escapeHtml(draft.companyName)}).</p>
      <div style="border-left:4px solid ${draft.accentColor};background:${draft.surfaceColor};padding:10px 14px;margin:14px 0;">
        <strong>Ghi chú trọng tâm:</strong> Nội dung chính, điều khoản hoặc thông báo quan trọng đặt tại khung nhấn này.
      </div>
      <table style="width:100%;margin-top:30px;border:none;">
        <tr>
          <td style="width:55%;"></td>
          <td style="text-align:center;">
            <strong style="color:${draft.primaryColor};">TM. ${escapeHtml(draft.companyName)}</strong><br/>
            <span>${escapeHtml(draft.representativeTitle)}</span><br/><br/><br/>
            <strong>${escapeHtml(draft.representative)}</strong>
          </td>
        </tr>
      </table>
    `;
    const payload: WordPayload = {
      html,
      fontFamily: draft.fontFamily || 'Be Vietnam Pro',
      pageSize: 'A4',
      margins: 'vn_official',
      headerText: draft.headerText,
      footerText: draft.footerText,
      zoom: 100,
    };
    onCreateWordDoc(`Công văn Brand Kit - ${draft.name}`, payload, 'Brand Kit · Tài liệu');
    setNotice(isVi ? 'Đã tạo tài liệu VinaDoc áp dụng trọn bộ Brand Kit!' : 'Created branded VinaDoc!');
  };

  const handleCreateBrandedVinaSlide = () => {
    handleSaveKit();
    const pptPayload: PptPayload = {
      theme: 'minimal',
      transition: 'fade',
      activeSlideIndex: 0,
      master: {
        brandName: draft.companyName,
        logoUrl: draft.logoDataUrl,
        accentColor: draft.primaryColor,
        fontFamily: draft.fontFamily,
        footerText: draft.footerText,
        showSlideNumbers: true,
      },
      brandKit: {
        brandName: draft.name,
        primaryColor: draft.primaryColor,
        secondaryColor: draft.accentColor,
        accentColor: draft.accentColor,
        bgColor: '#ffffff',
        textColor: '#0f172a',
        fontFamily: draft.fontFamily,
        logoUrl: draft.logoDataUrl,
      },
      slides: [
        {
          id: `sl_bk_1_${Date.now()}`,
          title: draft.companyName,
          layout: 'title',
          bgOverride: draft.primaryColor,
          speakerNotes: `Slide mở đầu áp dụng bộ nhận diện ${draft.name}.`,
          elements: [
            {
              id: 'el_title_1',
              type: 'heading',
              x: 8,
              y: 26,
              w: 84,
              h: 22,
              content: draft.companyName,
              fontSize: 34,
              bold: true,
              color: '#ffffff',
            },
            {
              id: 'el_sub_1',
              type: 'text',
              x: 8,
              y: 52,
              w: 80,
              h: 16,
              content: `Hồ sơ năng lực & Báo cáo trình chiếu · ${draft.website}`,
              fontSize: 18,
              color: '#e2e8f0',
            },
          ],
        },
        {
          id: `sl_bk_2_${Date.now()}`,
          title: 'Tổng quan & Chỉ số nổi bật',
          layout: 'kpi',
          bgOverride: '#ffffff',
          speakerNotes: 'Điền 3 chỉ số KPI trọng tâm của kỳ báo cáo.',
          elements: [
            {
              id: 'el_h2',
              type: 'heading',
              x: 6,
              y: 8,
              w: 88,
              h: 14,
              content: 'TỔNG QUAN & CHỈ SỐ NỔI BẬT',
              fontSize: 24,
              bold: true,
              color: draft.primaryColor,
            },
            {
              id: 'el_kpi_1',
              type: 'kpi',
              x: 6,
              y: 30,
              w: 27,
              h: 34,
              content: '125%',
              subContent: 'Tăng trưởng mục tiêu',
              bg: draft.surfaceColor,
              color: draft.primaryColor,
              borderRadius: 12,
            },
            {
              id: 'el_kpi_2',
              type: 'kpi',
              x: 36.5,
              y: 30,
              w: 27,
              h: 34,
              content: '98.5%',
              subContent: 'Tỷ lệ đúng tiến độ',
              bg: draft.surfaceColor,
              color: draft.accentColor,
              borderRadius: 12,
            },
            {
              id: 'el_kpi_3',
              type: 'kpi',
              x: 67,
              y: 30,
              w: 27,
              h: 34,
              content: '24/7',
              subContent: 'Cam kết đồng hành',
              bg: draft.surfaceColor,
              color: draft.primaryColor,
              borderRadius: 12,
            },
          ],
        },
        {
          id: `sl_bk_3_${Date.now()}`,
          title: 'Liên hệ & Thông tin Pháp lý',
          layout: 'bullets',
          bgOverride: draft.surfaceColor,
          speakerNotes: 'Slide kết thúc với thông tin liên hệ chính thức.',
          elements: [
            {
              id: 'el_h3',
              type: 'heading',
              x: 8,
              y: 12,
              w: 84,
              h: 14,
              content: 'CẢM ƠN & THÔNG TIN LIÊN HỆ',
              fontSize: 26,
              bold: true,
              color: draft.primaryColor,
            },
            {
              id: 'el_b3',
              type: 'bullets',
              x: 8,
              y: 32,
              w: 84,
              h: 46,
              content: `${draft.companyName}\nMã số thuế: ${draft.taxCode}\nĐịa chỉ: ${draft.address}\nHotline: ${draft.phone} · Email: ${draft.email}\nWebsite: ${draft.website}`,
              fontSize: 16,
              color: '#1e293b',
            },
          ],
        },
      ],
    };
    onCreatePptDoc(`Bộ Slide Brand Kit - ${draft.name}`, pptPayload, 'Brand Kit · Trình chiếu');
    setNotice(isVi ? 'Đã tạo bộ trình chiếu VinaSlide chuẩn nhận diện thương hiệu!' : 'Created branded VinaSlide deck!');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-violet-600 text-white flex items-center justify-center shrink-0">
              <Palette className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'Brand Kit · Thư viện Tài sản Thương hiệu dùng chung' : 'Brand Kit · Shared Brand Assets'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi
                  ? 'Lưu logo, bảng màu, phông chữ, tiêu đề công văn & mộc công ty để áp dụng 1 chạm cho VinaDoc, VinaSlide, VinaAutomate'
                  : 'Store logo, palette, fonts & letterhead to apply across VinaDoc, VinaSlide and VinaAutomate in 1 click'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            title="Đóng"
            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 inline-flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Brand Kit Selector + Editor */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {kits.map((k) => (
                <div
                  key={k.id}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                    draft.id === k.id
                      ? 'border-violet-500 bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <button type="button" onClick={() => selectKit(k)} className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: k.primaryColor }} />
                    <span>{k.name}</span>
                  </button>
                  {kits.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteKit(k.id)}
                      className="text-slate-400 hover:text-rose-500 ml-1"
                      title="Xóa bộ này"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))}
              <button
                type="button"
                onClick={handleCreateNewKit}
                className="px-2.5 py-1.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 hover:border-violet-500 text-xs font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isVi ? 'Thêm bộ mới' : 'New Kit'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isVi ? 'Tên bộ nhận diện' : 'Brand Kit Name'}
                </label>
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isVi ? 'Phông chữ thương hiệu' : 'Brand Typography'}
                </label>
                <select
                  value={draft.fontFamily}
                  onChange={(e) => setDraft({ ...draft, fontFamily: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isVi ? 'Tên Công ty / Đơn vị' : 'Company / Organization Name'}
                </label>
                <input
                  type="text"
                  value={draft.companyName}
                  onChange={(e) => setDraft({ ...draft, companyName: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isVi ? 'Mã số thuế' : 'Tax ID'}
                </label>
                <input
                  type="text"
                  value={draft.taxCode}
                  onChange={(e) => setDraft({ ...draft, taxCode: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isVi ? 'Người đại diện' : 'Representative'}
                </label>
                <input
                  type="text"
                  value={draft.representative}
                  onChange={(e) => setDraft({ ...draft, representative: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isVi ? 'Địa chỉ trụ sở' : 'Address'}
                </label>
                <input
                  type="text"
                  value={draft.address}
                  onChange={(e) => setDraft({ ...draft, address: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isVi ? 'Hotline / Website' : 'Phone / Website'}
                </label>
                <input
                  type="text"
                  value={draft.website}
                  onChange={(e) => setDraft({ ...draft, website: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isVi ? 'Chân trang (Footer)' : 'Footer Text'}
                </label>
                <input
                  type="text"
                  value={draft.footerText}
                  onChange={(e) => setDraft({ ...draft, footerText: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {/* Colors + Logo */}
            <div className="flex flex-wrap items-center gap-4 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <input
                  type="color"
                  value={draft.primaryColor}
                  onChange={(e) => setDraft({ ...draft, primaryColor: e.target.value })}
                  className="w-7 h-7 rounded border-0 cursor-pointer bg-transparent"
                />
                <span>{isVi ? 'Màu chủ đạo' : 'Primary'}</span>
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <input
                  type="color"
                  value={draft.accentColor}
                  onChange={(e) => setDraft({ ...draft, accentColor: e.target.value })}
                  className="w-7 h-7 rounded border-0 cursor-pointer bg-transparent"
                />
                <span>{isVi ? 'Màu nhấn' : 'Accent'}</span>
              </label>
              <input ref={logoInputRef} type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="ml-auto px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{draft.logoDataUrl ? (isVi ? 'Đổi Logo' : 'Change Logo') : isVi ? 'Tải Logo lên' : 'Upload Logo'}</span>
              </button>
            </div>

            {notice && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{notice}</span>
              </div>
            )}
          </div>

          {/* Right: Live Preview + 1-Click Apply */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            {/* Live Letterhead Preview */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white p-4 space-y-3 shadow-xs">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">
                {isVi ? 'Xem trước Tiêu đề VinaDoc A4' : 'Live VinaDoc Letterhead'}
              </div>
              <div
                className="flex items-center gap-3 pb-2.5 border-b-2"
                style={{ borderColor: draft.primaryColor, fontFamily: draft.fontFamily }}
              >
                {draft.logoDataUrl ? (
                  <img src={draft.logoDataUrl} alt="Logo" className="w-10 h-10 object-contain shrink-0" />
                ) : (
                  <div
                    className="w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold text-sm shrink-0"
                    style={{ backgroundColor: draft.primaryColor }}
                  >
                    {draft.companyName.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate" style={{ color: draft.primaryColor }}>
                    {draft.companyName}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">
                    MST: {draft.taxCode} · {draft.website}
                  </div>
                </div>
              </div>
              <div
                className="p-2.5 rounded-lg text-[11px] text-slate-700 border-l-4"
                style={{ borderColor: draft.accentColor, backgroundColor: draft.surfaceColor }}
              >
                <div className="font-bold" style={{ color: draft.primaryColor }}>
                  {draft.representative}
                </div>
                <div className="text-[10px] text-slate-500 truncate">{draft.footerText}</div>
              </div>
            </div>

            {/* Live Slide Preview */}
            <div
              className="rounded-xl p-4 text-white space-y-2 shadow-sm"
              style={{ backgroundColor: draft.primaryColor, fontFamily: draft.fontFamily }}
            >
              <div className="text-[10px] opacity-80">{isVi ? 'Xem trước VinaSlide Master' : 'VinaSlide Master Preview'}</div>
              <div className="text-sm font-bold leading-snug">{draft.companyName}</div>
              <div className="h-1 w-14 rounded-full" style={{ backgroundColor: draft.accentColor }} />
              <div className="text-[11px] opacity-90">{draft.website} · {draft.representative}</div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2 mt-auto">
              <button
                type="button"
                onClick={handleSaveKit}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-opacity"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isVi ? 'Lưu & Dùng làm Brand Kit mặc định' : 'Save & Set Active Brand Kit'}</span>
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCreateBrandedVinaDoc}
                  className="py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Tạo VinaDoc' : 'New VinaDoc'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCreateBrandedVinaSlide}
                  className="py-2 px-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Presentation className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Tạo VinaSlide' : 'New VinaSlide'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
