import React, { useEffect, useState } from 'react';
import { Check, Download, Image as ImageIcon, Layers, Sparkles } from 'lucide-react';
import type { Language } from '../types';

export type KovaLogoVariantId =
  | 'icon_dark'
  | 'icon_transparent_light'
  | 'icon_transparent_dark'
  | 'horizontal_light'
  | 'horizontal_dark'
  | 'mono_receipt';

interface KovaLogoVariantSpec {
  id: KovaLogoVariantId;
  titleVi: string;
  titleEn: string;
  descVi: string;
  descEn: string;
  filename: string;
  aspect: 'square' | 'wide';
  previewBg: 'checker' | 'dark' | 'light';
}

const LOGO_VARIANTS: KovaLogoVariantSpec[] = [
  {
    id: 'icon_dark',
    titleVi: 'App Icon NEXO Chính thức (Nền Navy)',
    titleEn: 'Official NEXO App Icon (Dark Navy)',
    descVi: 'Biểu tượng vuông bo góc chuẩn App, Avatar mạng xã hội & Favicon',
    descEn: 'Rounded square app icon for mobile, social avatars & favicons',
    filename: 'nexo-logo-icon-dark',
    aspect: 'square',
    previewBg: 'checker',
  },
  {
    id: 'icon_transparent_light',
    titleVi: 'Biểu tượng N Nền Trong suốt (Cho nền sáng)',
    titleEn: 'Transparent N-Mark (For Light BG)',
    descVi: 'PNG không nền với trụ Navy đậm — chèn lên tài liệu, báo giá, slide sáng',
    descEn: 'Transparent PNG with deep navy pillars — ideal for light decks & docs',
    filename: 'nexo-logo-icon-transparent-light',
    aspect: 'square',
    previewBg: 'checker',
  },
  {
    id: 'icon_transparent_dark',
    titleVi: 'Biểu tượng N Nền Trong suốt (Cho nền tối)',
    titleEn: 'Transparent N-Mark (For Dark BG)',
    descVi: 'PNG không nền với trụ Trắng tinh — đặt lên banner, ảnh tối, video',
    descEn: 'Transparent PNG with crisp white pillars — for dark banners & video',
    filename: 'nexo-logo-icon-transparent-dark',
    aspect: 'square',
    previewBg: 'dark',
  },
  {
    id: 'horizontal_light',
    titleVi: 'Logo Ngang + Chữ NEXO (Nền Trong suốt)',
    titleEn: 'Horizontal NEXO Wordmark (Transparent)',
    descVi: 'Khóa logo ngang kèm chữ NEXO & tagline cho website, hợp đồng, letterhead',
    descEn: 'Horizontal lockup with NEXO wordmark & tagline for web & letterheads',
    filename: 'nexo-logo-horizontal-light',
    aspect: 'wide',
    previewBg: 'checker',
  },
  {
    id: 'horizontal_dark',
    titleVi: 'Logo Ngang + Chữ NEXO (Nền Tối Navy)',
    titleEn: 'Horizontal NEXO Wordmark (Dark Navy)',
    descVi: 'Bản ngang nền tối sang trọng cho trang bìa hồ sơ năng lực & pitch deck',
    descEn: 'Dark navy horizontal banner lockup for pitch decks & company profiles',
    filename: 'nexo-logo-horizontal-dark',
    aspect: 'wide',
    previewBg: 'dark',
  },
  {
    id: 'mono_receipt',
    titleVi: 'Logo Đơn sắc Đen (In bill nhiệt K80 / Khắc dấu)',
    titleEn: 'Monochrome Black (Thermal K80 / Print)',
    descVi: 'Độ tương phản tuyệt đối, tối ưu in hóa đơn POS nhiệt 58/80mm & bao bì 1 màu',
    descEn: 'High-contrast pure black transparent PNG for 58/80mm POS thermal printers',
    filename: 'nexo-logo-mono-black',
    aspect: 'square',
    previewBg: 'light',
  },
];

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Draws the NEXO geometric architectural N-mark inside a bounding box (ox, oy, size).
 */
function drawNexoMark(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  size: number,
  palette: {
    pillar: string;
    bridge: string;
    emeraldTop: string;
    emeraldFold: string;
  }
) {
  const s = size / 512;
  const px = (v: number) => ox + v * s;
  const py = (v: number) => oy + v * s;

  // 1. Left vertical pillar of N
  ctx.fillStyle = palette.pillar;
  drawRoundedRectPath(ctx, px(132), py(124), 54 * s, 264 * s, 8 * s);
  ctx.fill();

  // 2. Right vertical pillar of N (below emerald precision cap)
  ctx.fillStyle = palette.pillar;
  drawRoundedRectPath(ctx, px(326), py(176), 54 * s, 212 * s, 8 * s);
  ctx.fill();

  // 3. Royal-blue diagonal Nexus bridge connecting left top to right bottom
  ctx.fillStyle = palette.bridge;
  ctx.beginPath();
  ctx.moveTo(px(136), py(124));
  ctx.lineTo(px(190), py(124));
  ctx.lineTo(px(376), py(388));
  ctx.lineTo(px(322), py(388));
  ctx.closePath();
  ctx.fill();

  // 4. Emerald top-right faceted cap on right pillar
  ctx.fillStyle = palette.emeraldTop;
  ctx.beginPath();
  ctx.moveTo(px(326), py(132));
  ctx.quadraticCurveTo(px(326), py(124), px(334), py(124));
  ctx.lineTo(px(372), py(124));
  ctx.quadraticCurveTo(px(380), py(124), px(380), py(132));
  ctx.lineTo(px(380), py(166));
  ctx.lineTo(px(326), py(166));
  ctx.closePath();
  ctx.fill();

  // 5. Subtle emerald shaded bevel on right half of top cap
  ctx.fillStyle = palette.emeraldFold;
  ctx.beginPath();
  ctx.moveTo(px(358), py(124));
  ctx.lineTo(px(372), py(124));
  ctx.quadraticCurveTo(px(380), py(124), px(380), py(132));
  ctx.lineTo(px(380), py(166));
  ctx.lineTo(px(358), py(166));
  ctx.closePath();
  ctx.fill();
}

export function renderKovaLogoDataUrl(
  variant: KovaLogoVariantId,
  baseSize: number = 1024
): string {
  const isWide = variant === 'horizontal_light' || variant === 'horizontal_dark';
  const width = isWide ? Math.round(baseSize * 2.4) : baseSize;
  const height = isWide ? Math.round(baseSize * 0.72) : baseSize;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.clearRect(0, 0, width, height);

  if (variant === 'icon_dark') {
    drawRoundedRectPath(ctx, 0, 0, width, height, width * 0.22);
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, '#0D192B');
    bgGrad.addColorStop(1, '#09111F');
    ctx.fillStyle = bgGrad;
    ctx.fill();
    drawNexoMark(ctx, 0, 0, width, {
      pillar: '#FFFFFF',
      bridge: '#2563EB',
      emeraldTop: '#05A66B',
      emeraldFold: '#047857',
    });
  } else if (variant === 'icon_transparent_light') {
    drawNexoMark(ctx, 0, 0, width, {
      pillar: '#0F172A',
      bridge: '#1D63ED',
      emeraldTop: '#059669',
      emeraldFold: '#047857',
    });
  } else if (variant === 'icon_transparent_dark') {
    drawNexoMark(ctx, 0, 0, width, {
      pillar: '#FFFFFF',
      bridge: '#2563EB',
      emeraldTop: '#10B981',
      emeraldFold: '#059669',
    });
  } else if (variant === 'mono_receipt') {
    drawNexoMark(ctx, 0, 0, width, {
      pillar: '#000000',
      bridge: '#000000',
      emeraldTop: '#000000',
      emeraldFold: '#000000',
    });
  } else if (variant === 'horizontal_light' || variant === 'horizontal_dark') {
    const isDark = variant === 'horizontal_dark';
    if (isDark) {
      drawRoundedRectPath(ctx, 0, 0, width, height, height * 0.14);
      const bgGrad = ctx.createLinearGradient(0, 0, width, height);
      bgGrad.addColorStop(0, '#0D192B');
      bgGrad.addColorStop(1, '#08101D');
      ctx.fillStyle = bgGrad;
      ctx.fill();
    }

    // Left icon badge
    const iconSize = Math.round(height * 0.66);
    const iconX = Math.round(height * 0.22);
    const iconY = Math.round((height - iconSize) / 2);

    drawRoundedRectPath(ctx, iconX, iconY, iconSize, iconSize, iconSize * 0.22);
    ctx.fillStyle = isDark ? '#13233B' : '#0B1526';
    ctx.fill();
    if (isDark) {
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = Math.max(2, height * 0.004);
      ctx.stroke();
    }

    drawNexoMark(ctx, iconX, iconY, iconSize, {
      pillar: '#FFFFFF',
      bridge: '#2563EB',
      emeraldTop: '#05A66B',
      emeraldFold: '#047857',
    });

    // Typography lockup
    const textX = iconX + iconSize + Math.round(height * 0.16);
    const titleSize = Math.round(height * 0.36);
    ctx.font = `800 ${titleSize}px "Plus Jakarta Sans", "Manrope", system-ui, -apple-system, sans-serif`;
    ctx.fillStyle = isDark ? '#FFFFFF' : '#0F172A';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('NEXO', textX, Math.round(height * 0.56));

    const subSize = Math.round(height * 0.095);
    ctx.font = `600 ${subSize}px "Plus Jakarta Sans", "Manrope", system-ui, -apple-system, sans-serif`;
    ctx.fillStyle = isDark ? '#94A3B8' : '#475569';
    ctx.fillText('UNIFIED ENTERPRISE SUITE · CRM · POS · ERP', textX + 2, Math.round(height * 0.72));
  }

  return canvas.toDataURL('image/png');
}

function triggerPngDownload(dataUrl: string, filename: string) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

interface KovaLogoExportPanelProps {
  lang: Language;
}

export const KovaLogoExportPanel: React.FC<KovaLogoExportPanelProps> = ({ lang }) => {
  const isEn = lang === 'en';
  const [resolution, setResolution] = useState<512 | 1024 | 2048>(1024);
  const [previews, setPreviews] = useState<Partial<Record<KovaLogoVariantId, string>>>({});
  const [downloadedKey, setDownloadedKey] = useState<string>('');

  useEffect(() => {
    const next: Partial<Record<KovaLogoVariantId, string>> = {};
    for (const v of LOGO_VARIANTS) {
      next[v.id] = renderKovaLogoDataUrl(v.id, 512);
    }
    setPreviews(next);
  }, []);

  const handleDownloadOne = (spec: KovaLogoVariantSpec) => {
    const url = renderKovaLogoDataUrl(spec.id, resolution);
    const dimTag =
      spec.aspect === 'wide'
        ? `${Math.round(resolution * 2.4)}x${Math.round(resolution * 0.72)}`
        : `${resolution}x${resolution}`;
    triggerPngDownload(url, `${spec.filename}-${dimTag}.png`);
    setDownloadedKey(spec.id);
    window.setTimeout(() => setDownloadedKey(''), 2000);
  };

  const handleDownloadAll = () => {
    LOGO_VARIANTS.forEach((spec, idx) => {
      window.setTimeout(() => {
        handleDownloadOne(spec);
      }, idx * 220);
    });
    setDownloadedKey('all');
    window.setTimeout(() => setDownloadedKey(''), 2600);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4">
        <div className="space-y-0.5">
          <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>
              {isEn ? 'NEXO Brand Logo PNG Export Kit' : 'Bộ xuất File Logo NEXO chuẩn PNG độ phân giải cao'}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isEn
              ? 'Export crisp transparent, dark navy, horizontal wordmark, and K80 thermal receipt PNG files.'
              : 'Xuất ngay file PNG sắc nét (nền trong suốt, nền tối Navy, bản ngang có chữ NEXO, bản đen in bill K80).'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-0.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
            {([512, 1024, 2048] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setResolution(sz)}
                className={`px-2.5 py-1 rounded-md font-mono-num font-semibold cursor-pointer transition-colors ${
                  resolution === sz
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {sz}px
              </button>
            ))}
          </div>

          <a
            href="/nexo-logo.png"
            download="nexo-logo-original-512x512.png"
            className="h-8.5 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Layers className="w-3.5 h-3.5 text-slate-500" />
            <span>{isEn ? 'Original Icon PNG' : 'Tải file gốc PNG'}</span>
          </a>

          <button
            type="button"
            onClick={handleDownloadAll}
            className="h-8.5 px-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {downloadedKey === 'all' ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>
              {downloadedKey === 'all'
                ? isEn
                  ? 'Downloading 6 PNGs...'
                  : 'Đang tải trọn bộ 6 PNG...'
                : isEn
                ? 'Download All 6 PNGs'
                : 'Tải trọn bộ 6 file PNG'}
            </span>
          </button>
        </div>
      </div>

      {/* Variant Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {LOGO_VARIANTS.map((spec) => {
          const previewSrc = previews[spec.id];
          const dimLabel =
            spec.aspect === 'wide'
              ? `${Math.round(resolution * 2.4)} × ${Math.round(resolution * 0.72)} px`
              : `${resolution} × ${resolution} px`;

          return (
            <div
              key={spec.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col justify-between"
            >
              <div
                className={`h-40 flex items-center justify-center p-5 border-b border-slate-100 dark:border-slate-800 ${
                  spec.previewBg === 'dark'
                    ? 'bg-slate-950'
                    : spec.previewBg === 'light'
                    ? 'bg-white'
                    : 'bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] dark:bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:12px_12px] bg-slate-50 dark:bg-slate-950/80'
                }`}
              >
                {previewSrc ? (
                  <img
                    src={previewSrc}
                    alt={isEn ? spec.titleEn : spec.titleVi}
                    className={
                      spec.aspect === 'wide'
                        ? 'max-h-24 w-auto object-contain'
                        : 'h-28 w-28 object-contain'
                    }
                  />
                ) : (
                  <div className="text-xs text-slate-400">Rendering...</div>
                )}
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {isEn ? spec.titleEn : spec.titleVi}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    {isEn ? spec.descEn : spec.descVi}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                    PNG · {dimLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDownloadOne(spec)}
                    className="h-8 px-3 rounded-lg bg-slate-900 dark:bg-indigo-600 hover:opacity-90 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    {downloadedKey === spec.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{isEn ? 'Saved' : 'Đã tải'}</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Export PNG' : 'Xuất PNG'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default KovaLogoExportPanel;
