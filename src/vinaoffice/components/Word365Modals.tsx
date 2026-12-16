import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  GitBranch,
  Link2,
  ListEnd,
  Network,
  Plus,
  ShieldAlert,
  Sliders,
  Sparkles,
  Trash2,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import type {
  AppLanguage,
  WordAutoCorrectRule,
  WordEndnote,
  WordInlineComment,
  WordPayload,
  WordTrackedChange,
} from '../types';

// ===========================================================================
// 1 & 2. Word 365 SmartArt Pro & Native Word Charts Modal
// ===========================================================================
type SmartArtKind = 'org' | 'process' | 'cycle' | 'matrix' | 'pyramid';
type WordChartKind = 'bar' | 'line' | 'pie';

const CHART_THEMES: Record<string, string[]> = {
  corporate: ['#1d4ed8', '#059669', '#d97706', '#7c3aed', '#0891b2', '#dc2626'],
  emerald: ['#047857', '#10b981', '#0d9488', '#0284c7', '#6366f1', '#f59e0b'],
  warm: ['#dc2626', '#ea580c', '#d97706', '#ca8a04', '#65a30d', '#2563eb'],
};

function renderChartToPngDataUrl(
  kind: WordChartKind,
  title: string,
  rows: { label: string; value: number }[],
  palette: string[]
): string {
  const canvas = document.createElement('canvas');
  const dpr = 2;
  const W = 680;
  const H = 340;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.scale(dpr, dpr);

  // Background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, W - 1, H - 1);

  // Title
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 16px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title || 'Biểu đồ số liệu', W / 2, 30);

  const safeRows = rows.filter((r) => r.label.trim() && Number.isFinite(r.value));
  if (safeRows.length === 0) return canvas.toDataURL('image/png');

  if (kind === 'pie') {
    const total = safeRows.reduce((s, r) => s + Math.max(0, r.value), 0) || 1;
    const cx = 230;
    const cy = 190;
    const radius = 105;
    let start = -Math.PI / 2;
    safeRows.forEach((r, i) => {
      const val = Math.max(0, r.value);
      const angle = (val / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, start, start + angle);
      ctx.closePath();
      ctx.fillStyle = palette[i % palette.length];
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Legend
      const ly = 85 + i * 28;
      ctx.fillStyle = palette[i % palette.length];
      ctx.fillRect(390, ly - 10, 14, 14);
      ctx.fillStyle = '#1e293b';
      ctx.font = '600 12px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.textAlign = 'left';
      const pct = ((val / total) * 100).toFixed(1);
      ctx.fillText(`${r.label.slice(0, 22)} (${pct}%)`, 412, ly + 1);
      start += angle;
    });
    return canvas.toDataURL('image/png');
  }

  // Bar / Line chart area
  const padL = 68;
  const padR = 28;
  const padT = 56;
  const padB = 56;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;
  const maxVal = Math.max(...safeRows.map((r) => r.value), 1) * 1.15;

  // Gridlines + Y labels
  ctx.font = '11px "JetBrains Mono", Arial, sans-serif';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
    const y = padT + chartH - (chartH * i) / 4;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(W - padR, y);
    ctx.stroke();
    const tickVal = Math.round((maxVal * i) / 4);
    ctx.fillStyle = '#64748b';
    ctx.fillText(tickVal.toLocaleString('vi-VN'), padL - 8, y + 4);
  }

  // Axes
  ctx.strokeStyle = '#94a3b8';
  ctx.beginPath();
  ctx.moveTo(padL, padT);
  ctx.lineTo(padL, padT + chartH);
  ctx.lineTo(W - padR, padT + chartH);
  ctx.stroke();

  const step = chartW / safeRows.length;

  if (kind === 'bar') {
    const barW = Math.min(54, step * 0.56);
    safeRows.forEach((r, i) => {
      const x = padL + i * step + (step - barW) / 2;
      const bh = (Math.max(0, r.value) / maxVal) * chartH;
      const y = padT + chartH - bh;
      ctx.fillStyle = palette[i % palette.length];
      ctx.fillRect(x, y, barW, bh);

      ctx.fillStyle = '#0f172a';
      ctx.font = '600 11px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(r.value.toLocaleString('vi-VN'), x + barW / 2, y - 6);

      ctx.fillStyle = '#334155';
      ctx.font = '500 11px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillText(r.label.slice(0, 14), x + barW / 2, padT + chartH + 20);
    });
  } else {
    // Line chart
    ctx.beginPath();
    ctx.strokeStyle = palette[0];
    ctx.lineWidth = 3;
    safeRows.forEach((r, i) => {
      const x = padL + i * step + step / 2;
      const y = padT + chartH - (Math.max(0, r.value) / maxVal) * chartH;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    safeRows.forEach((r, i) => {
      const x = padL + i * step + step / 2;
      const y = padT + chartH - (Math.max(0, r.value) / maxVal) * chartH;
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = palette[0];
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.font = '600 11px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(r.value.toLocaleString('vi-VN'), x, y - 10);

      ctx.fillStyle = '#334155';
      ctx.font = '500 11px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillText(r.label.slice(0, 14), x, padT + chartH + 20);
    });
  }

  return canvas.toDataURL('image/png');
}

export const Word365SmartArtChartModal: React.FC<{
  lang: AppLanguage;
  initialTab?: 'smartart' | 'chart';
  onInsertHtml: (html: string) => void;
  onClose: () => void;
}> = ({ lang, initialTab = 'smartart', onInsertHtml, onClose }) => {
  const [tab, setTab] = useState<'smartart' | 'chart'>(initialTab);

  // SmartArt state
  const [artKind, setArtKind] = useState<SmartArtKind>('org');
  const [artColor, setArtColor] = useState<'blue' | 'emerald' | 'indigo'>('blue');
  const [nodes, setNodes] = useState<string[]>([
    'Tổng Giám đốc',
    'Khối Kinh doanh',
    'Khối Công nghệ',
    'Khối Tài chính',
  ]);

  // Chart state
  const [chartKind, setChartKind] = useState<WordChartKind>('bar');
  const [chartTitle, setChartTitle] = useState('Doanh thu theo Quý năm 2026 (Tỷ VNĐ)');
  const [chartTheme, setChartTheme] = useState<keyof typeof CHART_THEMES>('corporate');
  const [chartRows, setChartRows] = useState([
    { label: 'Quý 1', value: 12.5 },
    { label: 'Quý 2', value: 16.8 },
    { label: 'Quý 3', value: 21.4 },
    { label: 'Quý 4', value: 28.9 },
  ]);

  const colorMap = {
    blue: { bg: '#eff6ff', border: '#2563eb', headBg: '#1d4ed8', text: '#1e3a8a' },
    emerald: { bg: '#ecfdf5', border: '#059669', headBg: '#047857', text: '#065f46' },
    indigo: { bg: '#eef2ff', border: '#4f46e5', headBg: '#4338ca', text: '#312e81' },
  }[artColor];

  const buildSmartArtHtml = () => {
    const clean = nodes.map((n) => n.replace(/</g, '&lt;').trim() || 'Mục mới');
    if (artKind === 'org') {
      const [root, ...subs] = clean;
      return `<div class="word-smartart" style="margin:16px 0;padding:16px;border:1px solid #e2e8f0;border-radius:10px;background:#f8fafc;">
        <div style="text-align:center;margin-bottom:14px;">
          <span style="display:inline-block;padding:10px 22px;background:${colorMap.headBg};color:#ffffff;font-weight:700;border-radius:8px;">${root}</span>
        </div>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
          ${subs
            .map(
              (s) =>
                `<div style="flex:1;min-width:120px;text-align:center;padding:10px 12px;background:${colorMap.bg};border:1.5px solid ${colorMap.border};color:${colorMap.text};font-weight:600;border-radius:8px;">${s}</div>`
            )
            .join('')}
        </div>
      </div><p></p>`;
    }
    if (artKind === 'process') {
      return `<div class="word-smartart" style="margin:16px 0;padding:14px;border:1px solid #e2e8f0;border-radius:10px;background:#ffffff;display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        ${clean
          .map(
            (s, i) =>
              `<div style="flex:1;min-width:110px;padding:10px 12px;background:${colorMap.bg};border-left:4px solid ${colorMap.border};border-radius:6px;color:${colorMap.text};"><div style="font-size:10px;font-weight:700;opacity:0.7;">BƯỚC ${i + 1}</div><div style="font-weight:700;margin-top:2px;">${s}</div></div>${
                i < clean.length - 1 ? '<span style="font-weight:700;color:#64748b;">➜</span>' : ''
              }`
          )
          .join('')}
      </div><p></p>`;
    }
    if (artKind === 'cycle') {
      return `<div class="word-smartart" style="margin:16px 0;padding:16px;border:1px dashed ${colorMap.border};border-radius:14px;background:${colorMap.bg};text-align:center;">
        <div style="font-size:11px;font-weight:700;color:${colorMap.text};margin-bottom:10px;">🔄 CHU TRÌNH VÒNG LẶP LIÊN TỤC</div>
        <div style="display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;">
          ${clean
            .map(
              (s, i) =>
                `<span style="padding:8px 14px;border-radius:999px;background:#ffffff;border:2px solid ${colorMap.border};color:${colorMap.text};font-weight:700;">${i + 1}. ${s}</span>${
                  i < clean.length - 1 ? `<span style="color:${colorMap.border};font-weight:700;">↻</span>` : ''
                }`
            )
            .join('')}
        </div>
      </div><p></p>`;
    }
    if (artKind === 'matrix') {
      const cells = [clean[0] || 'Điểm mạnh (S)', clean[1] || 'Điểm yếu (W)', clean[2] || 'Cơ hội (O)', clean[3] || 'Thách thức (T)'];
      const bgs = ['#ecfdf5', '#fef3c7', '#eff6ff', '#fee2e2'];
      const bds = ['#059669', '#d97706', '#2563eb', '#dc2626'];
      return `<table class="word-smartart" style="width:100%;border-collapse:separate;border-spacing:8px;margin:14px 0;">
        <tbody>
          <tr>
            <td style="width:50%;padding:14px;background:${bgs[0]};border:2px solid ${bds[0]};border-radius:8px;"><strong>1. ${cells[0]}</strong><p style="margin:6px 0 0;font-size:12px;">Nhập phân tích chi tiết...</p></td>
            <td style="width:50%;padding:14px;background:${bgs[1]};border:2px solid ${bds[1]};border-radius:8px;"><strong>2. ${cells[1]}</strong><p style="margin:6px 0 0;font-size:12px;">Nhập phân tích chi tiết...</p></td>
          </tr>
          <tr>
            <td style="width:50%;padding:14px;background:${bgs[2]};border:2px solid ${bds[2]};border-radius:8px;"><strong>3. ${cells[2]}</strong><p style="margin:6px 0 0;font-size:12px;">Nhập phân tích chi tiết...</p></td>
            <td style="width:50%;padding:14px;background:${bgs[3]};border:2px solid ${bds[3]};border-radius:8px;"><strong>4. ${cells[3]}</strong><p style="margin:6px 0 0;font-size:12px;">Nhập phân tích chi tiết...</p></td>
          </tr>
        </tbody>
      </table><p></p>`;
    }
    // Pyramid
    return `<div class="word-smartart" style="margin:16px 0;padding:16px;border:1px solid #e2e8f0;border-radius:10px;background:#f8fafc;text-align:center;">
      ${clean
        .map((s, i) => {
          const wPct = Math.min(96, 36 + i * 18);
          return `<div style="width:${wPct}%;margin:6px auto;padding:9px 12px;background:${
            i === 0 ? colorMap.headBg : colorMap.bg
          };color:${i === 0 ? '#ffffff' : colorMap.text};border:1.5px solid ${colorMap.border};border-radius:6px;font-weight:700;">${s}</div>`;
        })
        .join('')}
    </div><p></p>`;
  };

  const chartPreviewUrl = useMemo(() => {
    if (tab !== 'chart') return '';
    return renderChartToPngDataUrl(chartKind, chartTitle, chartRows, CHART_THEMES[chartTheme]);
  }, [tab, chartKind, chartTitle, chartRows, chartTheme]);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            {tab === 'smartart' ? (
              <Network className="w-4 h-4 text-blue-600" />
            ) : (
              <BarChart3 className="w-4 h-4 text-emerald-600" />
            )}
            <span>{lang === 'vi' ? 'SmartArt Pro & Biểu đồ Gốc' : 'SmartArt Pro & Native Charts'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex border-b border-slate-200 dark:border-slate-800 px-4 pt-2 gap-2 text-xs">
          <button
            type="button"
            onClick={() => setTab('smartart')}
            className={`px-3 py-2 font-semibold border-b-2 ${
              tab === 'smartart' ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500'
            }`}
          >
            Sơ đồ SmartArt (Sửa chữ trực tiếp)
          </button>
          <button
            type="button"
            onClick={() => setTab('chart')}
            className={`px-3 py-2 font-semibold border-b-2 ${
              tab === 'chart' ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-slate-500'
            }`}
          >
            Biểu đồ Gốc Word (Cột · Đường · Tròn)
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {tab === 'smartart' ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                {(
                  [
                    { id: 'org', label: 'Sơ đồ Tổ chức' },
                    { id: 'process', label: 'Quy trình ➜' },
                    { id: 'cycle', label: 'Vòng lặp ↻' },
                    { id: 'matrix', label: 'Ma trận 2×2' },
                    { id: 'pyramid', label: 'Kim tự tháp' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setArtKind(item.id)}
                    className={`py-2 px-2 rounded-lg border font-semibold ${
                      artKind === item.id
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-slate-500">Bảng màu:</span>
                {(['blue', 'emerald', 'indigo'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setArtColor(c)}
                    className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold ${
                      artColor === c ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {c === 'blue' ? 'Xanh Doanh nghiệp' : c === 'emerald' ? 'Xanh Ngọc' : 'Tím Chàm'}
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">Nội dung các khối ({nodes.length}):</span>
                  {nodes.length < 6 && (
                    <button
                      type="button"
                      onClick={() => setNodes((prev) => [...prev, `Khối ${prev.length + 1}`])}
                      className="text-blue-600 font-semibold hover:underline flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Thêm khối
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {nodes.map((val, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <input
                        value={val}
                        onChange={(e) =>
                          setNodes((prev) => prev.map((item, i) => (i === idx ? e.target.value : item)))
                        }
                        className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                      {nodes.length > 2 && (
                        <button
                          type="button"
                          onClick={() => setNodes((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1 text-slate-400 hover:text-red-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onInsertHtml(buildSmartArtHtml());
                  onClose();
                }}
                className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                Chèn Sơ đồ SmartArt vào trang Word
              </button>
            </>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Tiêu đề Biểu đồ:</label>
                  <input
                    value={chartTitle}
                    onChange={(e) => setChartTitle(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Loại biểu đồ:</label>
                  <select
                    value={chartKind}
                    onChange={(e) => setChartKind(e.target.value as WordChartKind)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="bar">Biểu đồ Cột (Bar)</option>
                    <option value="line">Biểu đồ Đường (Line)</option>
                    <option value="pie">Biểu đồ Tròn (Pie)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-500 font-semibold">Phối màu:</span>
                {(['corporate', 'emerald', 'warm'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setChartTheme(t)}
                    className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold ${
                      chartTheme === t ? 'border-emerald-600 bg-emerald-50 text-emerald-700' : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {t === 'corporate' ? 'Doanh nghiệp' : t === 'emerald' ? 'Tài chính Xanh' : 'Nổi bật Ấm'}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">Bảng số liệu mini:</span>
                  <button
                    type="button"
                    onClick={() => setChartRows((prev) => [...prev, { label: `Mục ${prev.length + 1}`, value: 10 }])}
                    className="text-emerald-600 font-semibold hover:underline flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Thêm dòng
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {chartRows.map((row, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <input
                        value={row.label}
                        onChange={(e) =>
                          setChartRows((prev) => prev.map((r, i) => (i === idx ? { ...r, label: e.target.value } : r)))
                        }
                        placeholder="Nhãn"
                        className="flex-1 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                      <input
                        type="number"
                        value={row.value}
                        onChange={(e) =>
                          setChartRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, value: Number(e.target.value) || 0 } : r))
                          )
                        }
                        className="w-24 px-2 py-1 text-xs font-mono text-right rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                      {chartRows.length > 2 && (
                        <button
                          type="button"
                          onClick={() => setChartRows((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1 text-slate-400 hover:text-red-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {chartPreviewUrl && (
                <div className="border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden bg-white p-2 flex justify-center">
                  <img src={chartPreviewUrl} alt={chartTitle} className="max-h-52 object-contain" />
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  if (!chartPreviewUrl) return;
                  const safeTitle = chartTitle.replace(/</g, '&lt;').replace(/"/g, '&quot;');
                  onInsertHtml(
                    `<figure class="word-chart-figure" style="margin:14px 0;text-align:center;"><img src="${chartPreviewUrl}" alt="${safeTitle}" style="max-width:100%;height:auto;border-radius:8px;border:1px solid #e2e8f0;" /><figcaption class="word-caption" data-caption-type="figure">${safeTitle}</figcaption></figure><p></p>`
                  );
                  onClose();
                }}
                className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
              >
                Chèn Biểu đồ Sắc nét vào tài liệu Word
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// 3. Paragraph Dialog & Tab Leader Dots Modal (Chuẩn Word 365 + NĐ 30)
// ===========================================================================
export const ParagraphTabDialogModal: React.FC<{
  lang: AppLanguage;
  payload: WordPayload;
  onApplyParagraph: (patch: Partial<WordPayload>) => void;
  onInsertTabLeaderHtml: (html: string) => void;
  onClose: () => void;
}> = ({ lang, payload, onApplyParagraph, onInsertTabLeaderHtml, onClose }) => {
  const [spaceBefore, setSpaceBefore] = useState(payload.paragraphSpaceBeforePt ?? 0);
  const [spaceAfter, setSpaceAfter] = useState(payload.paragraphSpaceAfterPt ?? 6);
  const [firstLine, setFirstLine] = useState(payload.firstLineIndentCm ?? 0);
  const [hanging, setHanging] = useState(payload.hangingIndentCm ?? 0);
  const [lineSpacing, setLineSpacing] = useState(payload.lineSpacing ?? 1.5);

  // Tab leader dot inserter
  const [leaderLabel, setLeaderLabel] = useState('Họ và tên');
  const [leaderRight, setLeaderRight] = useState('');
  const [leaderStyle, setLeaderStyle] = useState<'dotted' | 'dashed' | 'solid'>('dotted');

  const insertLeaderLine = (label: string, rightText: string) => {
    const safeL = label.replace(/</g, '&lt;');
    const safeR = rightText.replace(/</g, '&lt;');
    const html = `<div class="word-tab-leader"><span style="white-space:nowrap;">${safeL}:</span><span style="flex:1;border-bottom:1.5px ${leaderStyle} #475569;min-width:60px;margin:0 4px;"></span>${
      safeR ? `<span style="white-space:nowrap;">${safeR}</span>` : ''
    }</div><p></p>`;
    onInsertTabLeaderHtml(html);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <Sliders className="w-4 h-4 text-blue-600" />
            <span>{lang === 'vi' ? 'Đoạn văn Chuyên sâu (Paragraph) & Tab Chấm dẫn' : 'Paragraph Settings & Tab Leaders'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto text-xs">
          {/* Quick Presets */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setFirstLine(1.27);
                setHanging(0);
                setSpaceBefore(0);
                setSpaceAfter(6);
                setLineSpacing(1.3);
              }}
              className="px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 font-semibold"
            >
              Chuẩn Hành chính NĐ 30 (Thụt 1.27cm · After 6pt · Dòng 1.3)
            </button>
            <button
              type="button"
              onClick={() => {
                setFirstLine(0);
                setHanging(1.27);
                setSpaceBefore(0);
                setSpaceAfter(8);
                setLineSpacing(1.5);
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-medium"
            >
              Thụt treo (Hanging 1.27cm - Tài liệu tham khảo)
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Khoảng cách Trước (Before pt):</label>
              <input
                type="number"
                min={0}
                max={36}
                value={spaceBefore}
                onChange={(e) => setSpaceBefore(Number(e.target.value) || 0)}
                className="w-full px-2.5 py-1.5 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Khoảng cách Sau (After pt):</label>
              <input
                type="number"
                min={0}
                max={36}
                value={spaceAfter}
                onChange={(e) => setSpaceAfter(Number(e.target.value) || 0)}
                className="w-full px-2.5 py-1.5 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Giãn dòng (Line Spacing):</label>
              <input
                type="number"
                step={0.1}
                min={1}
                max={3}
                value={lineSpacing}
                onChange={(e) => setLineSpacing(Number(e.target.value) || 1.5)}
                className="w-full px-2.5 py-1.5 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Thụt đầu dòng (First-line cm):</label>
              <input
                type="number"
                step={0.1}
                min={0}
                max={4}
                value={firstLine}
                onChange={(e) => {
                  setFirstLine(Number(e.target.value) || 0);
                  if (Number(e.target.value) > 0) setHanging(0);
                }}
                className="w-full px-2.5 py-1.5 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Thụt treo (Hanging cm):</label>
              <input
                type="number"
                step={0.1}
                min={0}
                max={4}
                value={hanging}
                onChange={(e) => {
                  setHanging(Number(e.target.value) || 0);
                  if (Number(e.target.value) > 0) setFirstLine(0);
                }}
                className="w-full px-2.5 py-1.5 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onApplyParagraph({
                paragraphSpaceBeforePt: spaceBefore,
                paragraphSpaceAfterPt: spaceAfter,
                firstLineIndentCm: firstLine,
                hangingIndentCm: hanging,
                lineSpacing,
              });
              onClose();
            }}
            className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
          >
            Áp dụng Định dạng Đoạn văn
          </button>

          {/* Tab Stops / Dot Leaders Section */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="font-bold text-slate-800 dark:text-slate-100">
              Chèn dòng Tab Chấm dẫn (Làm Đơn từ, Sơ yếu lý lịch, Mục lục)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                value={leaderLabel}
                onChange={(e) => setLeaderLabel(e.target.value)}
                placeholder="Nhãn trái (VD: Họ và tên)"
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <input
                value={leaderRight}
                onChange={(e) => setLeaderRight(e.target.value)}
                placeholder="Vế phải (tùy chọn, VD: Trang 5)"
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <select
                value={leaderStyle}
                onChange={(e) => setLeaderStyle(e.target.value as 'dotted' | 'dashed' | 'solid')}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="dotted">Chấm tròn (........)</option>
                <option value="dashed">Gạch đứt (- - - - -)</option>
                <option value="solid">Đường liền (_______)</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  insertLeaderLine(leaderLabel, leaderRight);
                  onClose();
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              >
                + Chèn dòng chấm dẫn này
              </button>
              <button
                type="button"
                onClick={() => {
                  const fields = ['Họ và tên', 'Ngày tháng năm sinh', 'Số CCCD / CMND', 'Địa chỉ thường trú', 'Chức vụ / Đơn vị công tác', 'Số điện thoại liên hệ'];
                  const block = fields
                    .map(
                      (f) =>
                        `<div class="word-tab-leader"><span style="white-space:nowrap;">${f}:</span><span style="flex:1;border-bottom:1.5px ${leaderStyle} #475569;min-width:60px;margin:0 4px;"></span></div>`
                    )
                    .join('');
                  onInsertTabLeaderHtml(`${block}<p></p>`);
                  onClose();
                }}
                className="px-3 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-800 font-semibold"
              >
                Chèn nhanh 6 dòng Biểu mẫu Thông tin cá nhân
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// 8. AutoCorrect & Smart Text Expander Modal
// ===========================================================================
export const DEFAULT_VN_AUTOCORRECT_RULES: WordAutoCorrectRule[] = [
  { id: 'ac_1', trigger: '/chxh', replacement: 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', enabled: true },
  { id: 'ac_2', trigger: '/dltdhp', replacement: 'Độc lập - Tự do - Hạnh phúc', enabled: true },
  { id: 'ac_3', trigger: '/ngay', replacement: '{{TODAY_VN}}', enabled: true },
  { id: 'ac_4', trigger: '/kyten', replacement: 'NGƯỜI LẬP BIỂU (Ký, ghi rõ họ tên)', enabled: true },
  { id: 'ac_5', trigger: '-->', replacement: '→', enabled: true },
  { id: 'ac_6', trigger: '<--', replacement: '←', enabled: true },
  { id: 'ac_7', trigger: '(c)', replacement: '©', enabled: true },
  { id: 'ac_8', trigger: '!=', replacement: '≠', enabled: true },
];

export const AutoCorrectModal: React.FC<{
  lang: AppLanguage;
  rules: WordAutoCorrectRule[];
  onSaveRules: (next: WordAutoCorrectRule[]) => void;
  onClose: () => void;
}> = ({ lang, rules, onSaveRules, onClose }) => {
  const [trigger, setTrigger] = useState('');
  const [replacement, setReplacement] = useState('');

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <Zap className="w-4 h-4 text-amber-500" />
            <span>{lang === 'vi' ? 'Gõ tắt Thông minh & AutoCorrect (Bấm phím Space để bung)' : 'AutoCorrect & Text Expander'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
          <p className="text-slate-500">
            Khi soạn thảo trong Word, chỉ cần gõ phím tắt (VD: <code>/chxh</code>, <code>/ngay</code>, <code>--&gt;</code>) rồi nhấn <strong>Space</strong> là chữ tự động bung ra! Dùng <code>{'{{TODAY_VN}}'}</code> để chèn ngày hiện tại.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              value={trigger}
              onChange={(e) => setTrigger(e.target.value)}
              placeholder="Từ viết tắt (VD: /cty)"
              className="px-2.5 py-1.5 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
            <input
              value={replacement}
              onChange={(e) => setReplacement(e.target.value)}
              placeholder="Nội dung đầy đủ..."
              className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <button
            type="button"
            disabled={!trigger.trim() || !replacement.trim()}
            onClick={() => {
              onSaveRules([
                {
                  id: `ac_${Date.now()}`,
                  trigger: trigger.trim(),
                  replacement: replacement.trim(),
                  enabled: true,
                },
                ...rules,
              ]);
              setTrigger('');
              setReplacement('');
            }}
            className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold"
          >
            + Thêm quy tắc Gõ tắt mới
          </button>

          <div className="space-y-1.5">
            {rules.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60"
              >
                <label className="flex items-center gap-2 min-w-0 cursor-pointer flex-1">
                  <input
                    type="checkbox"
                    checked={r.enabled}
                    onChange={() =>
                      onSaveRules(rules.map((item) => (item.id === r.id ? { ...item, enabled: !item.enabled } : item)))
                    }
                    className="accent-blue-600"
                  />
                  <code className="px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold shrink-0">
                    {r.trigger}
                  </code>
                  <span className="text-slate-400">→</span>
                  <span className="truncate text-slate-800 dark:text-slate-100">{r.replacement}</span>
                </label>
                <button
                  type="button"
                  onClick={() => onSaveRules(rules.filter((item) => item.id !== r.id))}
                  className="p-1 text-slate-400 hover:text-red-500"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// 9. Cross-Reference, Index & Endnotes Modal
// ===========================================================================
function toLowerRoman(num: number): string {
  const map: [number, string][] = [
    [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i'],
  ];
  let n = num;
  let out = '';
  for (const [v, s] of map) {
    while (n >= v) {
      out += s;
      n -= v;
    }
  }
  return out || String(num);
}

export const CrossRefIndexModal: React.FC<{
  lang: AppLanguage;
  html: string;
  indexTerms: string[];
  endnotes: WordEndnote[];
  onInsertHtml: (html: string) => void;
  onUpdateIndexTerms: (terms: string[]) => void;
  onUpdateEndnotes: (notes: WordEndnote[]) => void;
  onClose: () => void;
}> = ({ lang, html, indexTerms, endnotes, onInsertHtml, onUpdateIndexTerms, onUpdateEndnotes, onClose }) => {
  const [tab, setTab] = useState<'xref' | 'index' | 'endnotes'>('xref');
  const [newTerm, setNewTerm] = useState('');
  const [newEndnote, setNewEndnote] = useState('');

  const targets = useMemo(() => {
    if (typeof window === 'undefined') return [];
    const doc = new DOMParser().parseFromString(html || '', 'text/html');
    const items: { id: string; kind: string; label: string }[] = [];
    doc.querySelectorAll('h1, h2, h3').forEach((el, i) => {
      const txt = el.textContent?.trim();
      if (txt) items.push({ id: `heading-${i}`, kind: el.tagName, label: txt });
    });
    doc.querySelectorAll('.word-caption').forEach((el, i) => {
      const txt = el.textContent?.trim();
      if (txt) items.push({ id: `caption-${i}`, kind: 'Chú thích', label: txt });
    });
    return items;
  }, [html]);

  const plainText = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return new DOMParser().parseFromString(html || '', 'text/html').body.textContent || '';
  }, [html]);

  const insertIndexTable = () => {
    const sorted = [...indexTerms].sort((a, b) => a.localeCompare(b, 'vi'));
    const rows = sorted
      .map((term) => {
        const regex = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
        const matches = plainText.match(regex)?.length || 0;
        return `<li><strong>${term.replace(/</g, '&lt;')}</strong> — <em>xuất hiện ${matches} lần trong tài liệu</em></li>`;
      })
      .join('');
    onInsertHtml(
      `<div class="word-index-block" style="margin-top:20px;padding:14px 16px;border-top:2px solid #0f172a;background:#f8fafc;"><h3>BẢNG CHỈ MỤC TỪ KHÓA (INDEX)</h3><ul style="columns:2;column-gap:24px;">${rows}</ul></div><p></p>`
    );
    onClose();
  };

  const insertEndnoteRef = () => {
    if (!newEndnote.trim()) return;
    const nextNum = endnotes.length + 1;
    const roman = toLowerRoman(nextNum);
    const created: WordEndnote = { id: `en_${Date.now()}`, num: nextNum, text: newEndnote.trim() };
    onUpdateEndnotes([...endnotes, created]);
    onInsertHtml(`<sup class="word-endnote-ref" data-endnote-id="${created.id}" style="color:#1d4ed8;font-weight:700;">[${roman}]</sup>`);
    setNewEndnote('');
  };

  const insertEndnotesBlock = () => {
    if (endnotes.length === 0) return;
    const list = endnotes
      .map((en) => `<li><strong>[${toLowerRoman(en.num)}]</strong> ${en.text.replace(/</g, '&lt;')}</li>`)
      .join('');
    onInsertHtml(
      `<div class="word-endnotes-block" style="margin-top:24px;padding:14px 16px;border-top:2px solid #334155;"><h3>CHÚ THÍCH CUỐI TÀI LIỆU (ENDNOTES)</h3><ul style="list-style:none;padding-left:0;">${list}</ul></div><p></p>`
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <BookOpen className="w-4 h-4 text-blue-600" />
            <span>{lang === 'vi' ? 'Tham chiếu chéo · Chỉ mục (Index) · Endnotes' : 'Cross-Reference · Index · Endnotes'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex border-b border-slate-200 dark:border-slate-800 px-4 pt-2 gap-2 text-xs">
          <button type="button" onClick={() => setTab('xref')} className={`px-3 py-2 font-semibold border-b-2 flex items-center gap-1 ${tab === 'xref' ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500'}`}>
            <Link2 className="w-3.5 h-3.5" /> Tham chiếu chéo ({targets.length})
          </button>
          <button type="button" onClick={() => setTab('index')} className={`px-3 py-2 font-semibold border-b-2 flex items-center gap-1 ${tab === 'index' ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-slate-500'}`}>
            <GitBranch className="w-3.5 h-3.5" /> Chỉ mục Index ({indexTerms.length})
          </button>
          <button type="button" onClick={() => setTab('endnotes')} className={`px-3 py-2 font-semibold border-b-2 flex items-center gap-1 ${tab === 'endnotes' ? 'border-violet-600 text-violet-700' : 'border-transparent text-slate-500'}`}>
            <ListEnd className="w-3.5 h-3.5" /> Endnotes ({endnotes.length})
          </button>
        </div>

        <div className="p-5 space-y-3 max-h-[72vh] overflow-y-auto text-xs">
          {tab === 'xref' && (
            <>
              <p className="text-slate-500">Chọn một Đề mục, Hình ảnh hoặc Bảng biểu bên dưới để chèn liên kết tham chiếu chéo (bấm vào sẽ cuộn thẳng tới mục đích).</p>
              {targets.length === 0 ? (
                <div className="py-6 text-center text-slate-400">Chưa có Đề mục (H1–H3) hoặc Chú thích Hình/Bảng nào trong tài liệu.</div>
              ) : (
                <div className="space-y-1.5">
                  {targets.map((tg) => (
                    <div key={tg.id} className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                      <div className="min-w-0">
                        <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 font-bold text-[10px] mr-2">{tg.kind}</span>
                        <span className="truncate font-medium">{tg.label}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onInsertHtml(
                            `<span class="word-xref" data-xref-target="${tg.label.replace(/"/g, '&quot;')}">(Xem: ${tg.label.replace(/</g, '&lt;')})</span> `
                          );
                          onClose();
                        }}
                        className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white font-semibold shrink-0"
                      >
                        Chèn liên kết
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {tab === 'index' && (
            <>
              <div className="flex gap-2">
                <input
                  value={newTerm}
                  onChange={(e) => setNewTerm(e.target.value)}
                  placeholder="Nhập từ khóa chuyên ngành cần lập Chỉ mục..."
                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <button
                  type="button"
                  disabled={!newTerm.trim()}
                  onClick={() => {
                    if (!indexTerms.includes(newTerm.trim())) {
                      onUpdateIndexTerms([...indexTerms, newTerm.trim()]);
                    }
                    setNewTerm('');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold disabled:opacity-50"
                >
                  + Đánh dấu
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {indexTerms.map((t) => (
                  <span key={t} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-medium">
                    <span>{t}</span>
                    <button type="button" onClick={() => onUpdateIndexTerms(indexTerms.filter((x) => x !== t))}>
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
              <button
                type="button"
                disabled={indexTerms.length === 0}
                onClick={insertIndexTable}
                className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold"
              >
                Chèn Bảng Chỉ mục Từ khóa (A–Z) vào cuối văn bản
              </button>
            </>
          )}

          {tab === 'endnotes' && (
            <>
              <div className="flex gap-2">
                <input
                  value={newEndnote}
                  onChange={(e) => setNewEndnote(e.target.value)}
                  placeholder="Nhập nội dung Chú thích cuối tài liệu (Endnote)..."
                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <button
                  type="button"
                  disabled={!newEndnote.trim()}
                  onClick={insertEndnoteRef}
                  className="px-3 py-1.5 rounded-lg bg-violet-600 text-white font-semibold disabled:opacity-50"
                >
                  + Chèn [{toLowerRoman(endnotes.length + 1)}]
                </button>
              </div>
              <div className="space-y-1.5">
                {endnotes.map((en) => (
                  <div key={en.id} className="flex items-center justify-between p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                    <div>
                      <strong className="text-violet-700 mr-1.5">[{toLowerRoman(en.num)}]</strong>
                      <span>{en.text}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onUpdateEndnotes(endnotes.filter((x) => x.id !== en.id))}
                      className="text-slate-400 hover:text-red-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                disabled={endnotes.length === 0}
                onClick={insertEndnotesBlock}
                className="w-full py-2 rounded-lg bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white font-semibold"
              >
                Chèn Khối Tổng hợp Endnotes vào cuối tài liệu
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// 10. Document Inspector & Accessibility Checker Modal
// ===========================================================================
export const DocumentInspectorModal: React.FC<{
  lang: AppLanguage;
  html: string;
  inlineComments: WordInlineComment[];
  trackedChanges: WordTrackedChange[];
  showPageNumbers?: boolean;
  onCleanupWhitespace: () => void;
  onFixAllMissingAlt: () => void;
  onEnablePageNumbers: () => void;
  onClose: () => void;
}> = ({
  lang,
  html,
  inlineComments,
  trackedChanges,
  showPageNumbers,
  onCleanupWhitespace,
  onFixAllMissingAlt,
  onEnablePageNumbers,
  onClose,
}) => {
  const audit = useMemo(() => {
    if (typeof window === 'undefined') {
      return { missingAltCount: 0, skippedHeadings: 0, doubleSpaces: 0, emptyParas: 0, piiHits: 0 };
    }
    const doc = new DOMParser().parseFromString(html || '', 'text/html');
    const imgs = Array.from(doc.querySelectorAll('img'));
    const missingAltCount = imgs.filter((img) => !img.getAttribute('alt')?.trim()).length;

    let skippedHeadings = 0;
    let prevLevel = 0;
    doc.querySelectorAll('h1, h2, h3, h4').forEach((h) => {
      const lv = Number(h.tagName.slice(1));
      if (prevLevel > 0 && lv - prevLevel > 1) skippedHeadings++;
      prevLevel = lv;
    });

    const text = doc.body.textContent || '';
    const doubleSpaces = (text.match(/ {2,}/g) || []).length;
    const emptyParas = Array.from(doc.querySelectorAll('p')).filter((p) => !p.textContent?.trim() && !p.querySelector('img')).length;
    const piiMatches = text.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}|\b0\d{9}\b|\b\d{12}\b)/g) || [];

    return { missingAltCount, skippedHeadings, doubleSpaces, emptyParas, piiHits: piiMatches.length };
  }, [html]);

  const openComments = inlineComments.filter((c) => !c.resolved).length;
  const pendingChanges = trackedChanges.filter((c) => c.status === 'pending').length;

  const totalIssues =
    (audit.missingAltCount > 0 ? 1 : 0) +
    (audit.skippedHeadings > 0 ? 1 : 0) +
    (openComments > 0 ? 1 : 0) +
    (pendingChanges > 0 ? 1 : 0) +
    (audit.doubleSpaces + audit.emptyParas > 2 ? 1 : 0) +
    (!showPageNumbers ? 1 : 0);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <ShieldAlert className="w-4 h-4 text-blue-600" />
            <span>{lang === 'vi' ? 'Kiểm tra Chuẩn tài liệu & Trợ năng (Document Inspector)' : 'Document Inspector & Accessibility Checker'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 max-h-[75vh] overflow-y-auto text-xs">
          <div className={`p-3 rounded-xl border flex items-center gap-3 ${totalIssues === 0 ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
            {totalIssues === 0 ? <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" /> : <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />}
            <div>
              <div className="font-bold">
                {totalIssues === 0 ? 'Tài liệu đạt chuẩn sẵn sàng gửi & in ấn!' : `Phát hiện ${totalIssues} hạng mục nên tối ưu trước khi gửi`}
              </div>
              <div className="text-[11px] opacity-80">Quét tự động chuẩn Trợ năng, Bảo mật & Dữ liệu ẩn của VinaOffice.</div>
            </div>
          </div>

          <div className="space-y-2">
            {/* Alt text */}
            <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
              <div>
                <div className="font-semibold">Ảnh thiếu mô tả trợ năng (Alt-Text)</div>
                <div className="text-[11px] text-slate-500">
                  {audit.missingAltCount === 0 ? 'Tất cả hình ảnh đều có mô tả chuẩn.' : `Có ${audit.missingAltCount} hình ảnh chưa có thuộc tính alt.`}
                </div>
              </div>
              {audit.missingAltCount > 0 ? (
                <button type="button" onClick={onFixAllMissingAlt} className="px-2.5 py-1 rounded bg-blue-600 text-white font-semibold shrink-0 flex items-center gap-1">
                  <Wand2 className="w-3 h-3" /> Tự thêm Alt
                </button>
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              )}
            </div>

            {/* Whitespace & empty lines */}
            <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
              <div>
                <div className="font-semibold">Khoảng trắng kép & Dòng trống thừa</div>
                <div className="text-[11px] text-slate-500">
                  Phát hiện {audit.doubleSpaces} cụm dấu cách kép và {audit.emptyParas} đoạn trống.
                </div>
              </div>
              {audit.doubleSpaces > 0 || audit.emptyParas > 2 ? (
                <button type="button" onClick={onCleanupWhitespace} className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold shrink-0 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Dọn sạch 1 chạm
                </button>
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              )}
            </div>

            {/* Heading hierarchy */}
            <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
              <div>
                <div className="font-semibold">Cấu trúc cấp độ Đề mục (Heading Hierarchy)</div>
                <div className="text-[11px] text-slate-500">
                  {audit.skippedHeadings === 0 ? 'Thứ tự H1 → H2 → H3 liền mạch, chuẩn mục lục.' : `Có ${audit.skippedHeadings} vị trí nhảy cóc cấp độ (VD: H1 nhảy thẳng sang H3).`}
                </div>
              </div>
              {audit.skippedHeadings === 0 ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />}
            </div>

            {/* Comments & Tracked Changes */}
            <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
              <div>
                <div className="font-semibold">Bình luận & Track Changes chưa chốt</div>
                <div className="text-[11px] text-slate-500">
                  {openComments} bình luận đang mở · {pendingChanges} sửa đổi Track Changes đang chờ duyệt.
                </div>
              </div>
              {openComments + pendingChanges === 0 ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />}
            </div>

            {/* Page Numbers */}
            <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
              <div>
                <div className="font-semibold">Đánh số trang chân trang</div>
                <div className="text-[11px] text-slate-500">
                  {showPageNumbers ? 'Đã bật đánh số trang.' : 'Đang tắt số trang (khuyên bật với văn bản từ 2 trang trở lên).'}
                </div>
              </div>
              {!showPageNumbers ? (
                <button type="button" onClick={onEnablePageNumbers} className="px-2.5 py-1 rounded bg-blue-600 text-white font-semibold shrink-0">
                  Bật số trang
                </button>
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              )}
            </div>

            {/* Privacy / PII Scan */}
            <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
              <div>
                <div className="font-semibold">Quét dữ liệu cá nhân (Email · SĐT · CCCD 12 số)</div>
                <div className="text-[11px] text-slate-500">
                  {audit.piiHits === 0 ? 'Không thấy dữ liệu cá nhân nhạy cảm.' : `Phát hiện ${audit.piiHits} thông tin liên hệ/CCCD — lưu ý kiểm tra quyền bảo mật trước khi chia sẻ ngoài.`}
                </div>
              </div>
              {audit.piiHits === 0 ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <AlertTriangle className="w-4 h-4 text-blue-500 shrink-0" />}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
