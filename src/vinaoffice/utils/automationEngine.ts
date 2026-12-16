import type { ExcelPayload, OfficeDocument, PptPayload, WordPayload } from '../types';
import { evaluateCell } from './formulaEngine';

function evalCellDisplay(ref: string, cells: Record<string, string>): string {
  const val = evaluateCell(ref, cells);
  if (val === null || val === undefined) return '';
  return typeof val === 'number' ? val.toLocaleString('vi-VN') : String(val);
}

// Generated high-fidelity editorial visual assets for rich templates
export const TEMPLATE_VISUAL_ASSETS = {
  executiveReport: '/src/assets/images/tpl_executive_report_1796908543847.jpg',
  strategyMeeting: '/src/assets/images/tpl_strategy_meeting_1796908545732.jpg',
  techRoadmap: '/src/assets/images/tpl_tech_roadmap_1796908540004.jpg',
  marketingGrowth: '/src/assets/images/tpl_marketing_growth_1796908544873.jpg',
  financeAnalytics: '/src/assets/images/tpl_finance_analytics_1796908543231.jpg',
} as const;

export const WORD_PAGE_BREAK_HTML =
  '<div class="word-page-break" contenteditable="false" data-page-break="true"></div>';

// ============================================================================
// 1. RICH SVG CHART & DIAGRAM GENERATORS (Print-safe, Sanitizer-safe, Editable)
// ============================================================================

export interface BarChartDatum {
  label: string;
  value: number;
  color?: string;
}

export function buildBarChartSvgHtml(
  title: string,
  unit: string,
  data: BarChartDatum[],
  accentColor = '#1d4ed8'
): string {
  const safeData = data.length > 0 ? data : [{ label: 'Q1', value: 100 }];
  const maxVal = Math.max(...safeData.map((d) => Math.abs(d.value)), 1);
  const w = 640;
  const h = 230;
  const padL = 52;
  const padR = 24;
  const padT = 36;
  const padB = 42;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const step = plotW / safeData.length;
  const barW = Math.min(54, Math.max(22, step * 0.56));
  const palette = [accentColor, '#0f766e', '#2563eb', '#0284c7', '#4f46e5', '#059669'];

  const gridLines = [0, 0.25, 0.5, 0.75, 1]
    .map((pct) => {
      const y = padT + plotH * (1 - pct);
      const tickVal = Math.round(maxVal * pct);
      return `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-width="1" stroke-dasharray="3,3" />
      <text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10" fill="#64748b" font-family="Plus Jakarta Sans, Arial, sans-serif">${tickVal.toLocaleString('vi-VN')}</text>`;
    })
    .join('');

  const bars = safeData
    .map((d, i) => {
      const ratio = Math.max(0.04, Math.abs(d.value) / maxVal);
      const bh = ratio * plotH;
      const x = padL + i * step + (step - barW) / 2;
      const y = padT + (plotH - bh);
      const fill = d.color || palette[i % palette.length];
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="6" fill="${fill}" />
      <text x="${(x + barW / 2).toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a" font-family="Plus Jakarta Sans, Arial, sans-serif">${d.value.toLocaleString('vi-VN')}</text>
      <text x="${(x + barW / 2).toFixed(1)}" y="${h - 14}" text-anchor="middle" font-size="11" font-weight="600" fill="#334155" font-family="Plus Jakarta Sans, Arial, sans-serif">${escapeSvgText(d.label.slice(0, 12))}</text>`;
    })
    .join('');

  return `<figure class="word-chart-figure" style="margin:10px 0 12px 0;padding:10px 14px;border:1px solid #e2e8f0;border-radius:10px;background:#f8fafc;break-inside:avoid;page-break-inside:avoid;">
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="100%" style="display:block;max-width:100%;height:auto;">
      <text x="${padL}" y="20" font-size="13" font-weight="700" fill="#0f172a" font-family="Plus Jakarta Sans, Arial, sans-serif">${escapeSvgText(title)}</text>
      <text x="${w - padR}" y="20" text-anchor="end" font-size="10" fill="#64748b" font-family="Plus Jakarta Sans, Arial, sans-serif">Đơn vị: ${escapeSvgText(unit)}</text>
      ${gridLines}
      <line x1="${padL}" y1="${padT + plotH}" x2="${w - padR}" y2="${padT + plotH}" stroke="#94a3b8" stroke-width="1.2" />
      ${bars}
    </svg>
  </figure>`;
}

export interface DonutDatum {
  label: string;
  value: number;
  color: string;
}

export function buildDonutChartSvgHtml(title: string, centerLabel: string, data: DonutDatum[]): string {
  const total = Math.max(
    1,
    data.reduce((s, d) => s + Math.max(0, d.value), 0)
  );
  const cx = 125;
  const cy = 115;
  const r = 68;
  const circum = 2 * Math.PI * r;
  let offset = 0;

  const slices = data
    .map((d) => {
      const pct = Math.max(0, d.value) / total;
      const len = pct * circum;
      const seg = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${d.color}" stroke-width="26" stroke-dasharray="${len.toFixed(1)} ${(circum - len).toFixed(1)}" stroke-dashoffset="${(-offset).toFixed(1)}" transform="rotate(-90 ${cx} ${cy})" />`;
      offset += len;
      return seg;
    })
    .join('');

  const legend = data
    .map((d, idx) => {
      const pct = Math.round((Math.max(0, d.value) / total) * 100);
      const y = 52 + idx * 32;
      return `<rect x="250" y="${y - 10}" width="12" height="12" rx="3" fill="${d.color}" />
      <text x="270" y="${y}" font-size="12" font-weight="600" fill="#1e293b" font-family="Plus Jakarta Sans, Arial, sans-serif">${escapeSvgText(d.label)}</text>
      <text x="595" y="${y}" text-anchor="end" font-size="12" font-weight="700" fill="#0f172a" font-family="Plus Jakarta Sans, Arial, sans-serif">${pct}% (${d.value.toLocaleString('vi-VN')})</text>
      <line x1="250" y1="${y + 10}" x2="595" y2="${y + 10}" stroke="#e2e8f0" stroke-width="1" />`;
    })
    .join('');

  return `<figure class="word-chart-figure" style="margin:10px 0 12px 0;padding:10px 14px;border:1px solid #e2e8f0;border-radius:10px;background:#ffffff;break-inside:avoid;page-break-inside:avoid;">
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 620 220" width="100%" style="display:block;max-width:100%;height:auto;">
      <text x="16" y="22" font-size="13" font-weight="700" fill="#0f172a" font-family="Plus Jakarta Sans, Arial, sans-serif">${escapeSvgText(title)}</text>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#f1f5f9" stroke-width="26" />
      ${slices}
      <text x="${cx}" y="${cy - 3}" text-anchor="middle" font-size="16" font-weight="800" fill="#0f172a" font-family="Plus Jakarta Sans, Arial, sans-serif">${escapeSvgText(centerLabel)}</text>
      <text x="${cx}" y="${cy + 14}" text-anchor="middle" font-size="10" fill="#64748b" font-family="Plus Jakarta Sans, Arial, sans-serif">Tổng cơ cấu</text>
      ${legend}
    </svg>
  </figure>`;
}

export function buildProcessFlowSvgHtml(
  title: string,
  steps: { num: string; title: string; detail: string; color: string }[]
): string {
  const count = Math.max(1, steps.length);
  const w = 660;
  const boxW = Math.floor((w - 32 - (count - 1) * 24) / count);
  const nodes = steps
    .map((st, idx) => {
      const x = 16 + idx * (boxW + 24);
      const arrow =
        idx < count - 1
          ? `<line x1="${x + boxW + 3}" y1="92" x2="${x + boxW + 19}" y2="92" stroke="#64748b" stroke-width="2" />
             <polygon points="${x + boxW + 22},92 ${x + boxW + 15},87 ${x + boxW + 15},97" fill="#64748b" />`
          : '';
      return `<rect x="${x}" y="44" width="${boxW}" height="96" rx="10" fill="#ffffff" stroke="${st.color}" stroke-width="1.6" />
      <rect x="${x}" y="44" width="${boxW}" height="24" rx="10" fill="${st.color}" />
      <rect x="${x}" y="58" width="${boxW}" height="10" fill="${st.color}" />
      <text x="${x + boxW / 2}" y="60" text-anchor="middle" font-size="11" font-weight="700" fill="#ffffff" font-family="Plus Jakarta Sans, Arial, sans-serif">${escapeSvgText(st.num)}</text>
      <text x="${x + boxW / 2}" y="90" text-anchor="middle" font-size="12" font-weight="700" fill="#0f172a" font-family="Plus Jakarta Sans, Arial, sans-serif">${escapeSvgText(st.title)}</text>
      <text x="${x + boxW / 2}" y="112" text-anchor="middle" font-size="10" fill="#475569" font-family="Plus Jakarta Sans, Arial, sans-serif">${escapeSvgText(st.detail)}</text>
      ${arrow}`;
    })
    .join('');

  return `<figure class="word-diagram-block" style="margin:10px 0 12px 0;padding:10px 14px;border:1px solid #e2e8f0;border-radius:10px;background:#f8fafc;break-inside:avoid;page-break-inside:avoid;">
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 156" width="100%" style="display:block;max-width:100%;height:auto;">
      <text x="16" y="24" font-size="13" font-weight="700" fill="#0f172a" font-family="Plus Jakarta Sans, Arial, sans-serif">${escapeSvgText(title)}</text>
      ${nodes}
    </svg>
  </figure>`;
}

export function buildGanttRoadmapSvgHtml(
  title: string,
  tasks: { name: string; owner: string; startCol: number; spanCols: number; color: string }[],
  cols = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6']
): string {
  const w = 660;
  const leftW = 210;
  const chartW = w - leftW - 18;
  const colW = chartW / cols.length;
  const rowH = 34;
  const topY = 54;
  const h = topY + tasks.length * rowH + 16;

  const colHeaders = cols
    .map((c, idx) => {
      const x = leftW + idx * colW;
      return `<rect x="${x}" y="30" width="${colW}" height="22" fill="${idx % 2 === 0 ? '#f1f5f9' : '#f8fafc'}" stroke="#e2e8f0" stroke-width="1" />
      <text x="${x + colW / 2}" y="45" text-anchor="middle" font-size="10" font-weight="700" fill="#334155" font-family="Plus Jakarta Sans, Arial, sans-serif">${escapeSvgText(c)}</text>
      <line x1="${x}" y1="${topY}" x2="${x}" y2="${h - 10}" stroke="#e2e8f0" stroke-width="1" />`;
    })
    .join('');

  const rows = tasks
    .map((t, i) => {
      const y = topY + i * rowH;
      const barX = leftW + t.startCol * colW + 4;
      const barW = Math.max(24, t.spanCols * colW - 8);
      return `<line x1="12" y1="${y + rowH}" x2="${w - 18}" y2="${y + rowH}" stroke="#e2e8f0" stroke-width="1" />
      <text x="14" y="${y + 16}" font-size="11" font-weight="700" fill="#0f172a" font-family="Plus Jakarta Sans, Arial, sans-serif">${escapeSvgText(t.name)}</text>
      <text x="14" y="${y + 28}" font-size="9.5" fill="#64748b" font-family="Plus Jakarta Sans, Arial, sans-serif">${escapeSvgText(t.owner)}</text>
      <rect x="${barX.toFixed(1)}" y="${y + 7}" width="${barW.toFixed(1)}" height="18" rx="5" fill="${t.color}" />`;
    })
    .join('');

  return `<figure class="word-diagram-block" style="margin:10px 0 12px 0;padding:10px 14px;border:1px solid #e2e8f0;border-radius:10px;background:#ffffff;break-inside:avoid;page-break-inside:avoid;">
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="100%" style="display:block;max-width:100%;height:auto;">
      <text x="14" y="20" font-size="13" font-weight="700" fill="#0f172a" font-family="Plus Jakarta Sans, Arial, sans-serif">${escapeSvgText(title)}</text>
      <rect x="12" y="30" width="${leftW - 12}" height="22" fill="#e2e8f0" />
      <text x="18" y="45" font-size="10" font-weight="700" fill="#1e293b" font-family="Plus Jakarta Sans, Arial, sans-serif">Hạng mục &amp; Phụ trách</text>
      ${colHeaders}
      ${rows}
    </svg>
  </figure>`;
}

export function buildOrgChartSvgHtml(
  title: string,
  rootLabel: string,
  rootSub: string,
  branches: { role: string; lead: string; color: string }[]
): string {
  const w = 660;
  const count = Math.max(1, branches.length);
  const bw = Math.floor((w - 32 - (count - 1) * 16) / count);
  const rootX = w / 2 - 110;
  const branchSvg = branches
    .map((b, i) => {
      const x = 16 + i * (bw + 16);
      const cx = x + bw / 2;
      return `<line x1="${cx}" y1="106" x2="${cx}" y2="124" stroke="#94a3b8" stroke-width="1.6" />
      <rect x="${x}" y="124" width="${bw}" height="52" rx="8" fill="#ffffff" stroke="${b.color}" stroke-width="1.6" />
      <text x="${cx}" y="146" text-anchor="middle" font-size="11.5" font-weight="700" fill="#0f172a" font-family="Plus Jakarta Sans, Arial, sans-serif">${escapeSvgText(b.role)}</text>
      <text x="${cx}" y="164" text-anchor="middle" font-size="10" fill="#475569" font-family="Plus Jakarta Sans, Arial, sans-serif">${escapeSvgText(b.lead)}</text>`;
    })
    .join('');

  const firstCx = 16 + bw / 2;
  const lastCx = 16 + (count - 1) * (bw + 16) + bw / 2;

  return `<figure class="word-diagram-block" style="margin:10px 0 12px 0;padding:10px 14px;border:1px solid #e2e8f0;border-radius:10px;background:#f8fafc;break-inside:avoid;page-break-inside:avoid;">
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 190" width="100%" style="display:block;max-width:100%;height:auto;">
      <text x="16" y="22" font-size="13" font-weight="700" fill="#0f172a" font-family="Plus Jakarta Sans, Arial, sans-serif">${escapeSvgText(title)}</text>
      <rect x="${rootX}" y="38" width="220" height="50" rx="10" fill="#1e3a8a" />
      <text x="${w / 2}" y="60" text-anchor="middle" font-size="12.5" font-weight="700" fill="#ffffff" font-family="Plus Jakarta Sans, Arial, sans-serif">${escapeSvgText(rootLabel)}</text>
      <text x="${w / 2}" y="76" text-anchor="middle" font-size="10" fill="#bfdbfe" font-family="Plus Jakarta Sans, Arial, sans-serif">${escapeSvgText(rootSub)}</text>
      <line x1="${w / 2}" y1="88" x2="${w / 2}" y2="106" stroke="#94a3b8" stroke-width="1.6" />
      <line x1="${firstCx}" y1="106" x2="${lastCx}" y2="106" stroke="#94a3b8" stroke-width="1.6" />
      ${branchSvg}
    </svg>
  </figure>`;
}

export function buildVisualBannerHtml(imageUrl: string, caption: string): string {
  return `<figure class="word-visual-banner" style="margin:0 0 12px 0;padding:0;border-radius:10px;overflow:hidden;border:1px solid #e2e8f0;background:#f8fafc;break-inside:avoid;page-break-inside:avoid;">
    <img src="${imageUrl}" alt="${escapeSvgText(caption)}" referrerpolicy="no-referrer" style="width:100%;height:172px;object-fit:cover;display:block;" />
    <figcaption style="padding:6px 12px;font-size:11px;color:#475569;font-style:italic;border-top:1px solid #e2e8f0;">${escapeSvgText(caption)}</figcaption>
  </figure>`;
}

export function buildKpiStripHtml(items: { label: string; value: string; delta: string; color: string }[]): string {
  const cells = items
    .map(
      (it) => `<td style="width:${Math.floor(100 / Math.max(1, items.length))}%;padding:10px 12px;border:1px solid #e2e8f0;background:#f8fafc;vertical-align:top;">
        <div style="font-size:10.5px;color:#64748b;font-weight:600;margin-bottom:3px;">${escapeSvgText(it.label)}</div>
        <div style="font-size:18px;font-weight:800;color:${it.color};line-height:1.2;">${escapeSvgText(it.value)}</div>
        <div style="font-size:10.5px;color:#334155;margin-top:3px;">${escapeSvgText(it.delta)}</div>
      </td>`
    )
    .join('');
  return `<table class="word-kpi-grid" style="width:100%;border-collapse:separate;border-spacing:8px 0;margin:10px 0;break-inside:avoid;page-break-inside:avoid;"><tbody><tr>${cells}</tr></tbody></table>`;
}

function escapeSvgText(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ============================================================================
// 2. COMPANY AUTO-FILL PROFILE (1-Click Enterprise Identity Fill)
// ============================================================================

export interface CompanyAutoFillProfile {
  companyName: string;
  taxCode: string;
  address: string;
  city: string;
  representative: string;
  representativeTitle: string;
  phone: string;
  email: string;
  website: string;
  bankAccount: string;
  bankName: string;
  logoDataUrl?: string;
}

const COMPANY_PROFILE_KEY = 'vinaoffice_company_profile_v1';

export const DEFAULT_COMPANY_PROFILE: CompanyAutoFillProfile = {
  companyName: 'CÔNG TY CỔ PHẦN VINAOFFICE VIỆT NAM',
  taxCode: '0317889922',
  address: 'Tầng 12, Tòa nhà Viettel Complex, 285 Cách Mạng Tháng Tám, Quận 10, TP.HCM',
  city: 'TP. Hồ Chí Minh',
  representative: 'Nguyễn Minh Tuấn',
  representativeTitle: 'Giám đốc Điều hành',
  phone: '0908 886 622',
  email: 'lienhe@vinaoffice.vn',
  website: 'https://vinaoffice.vn',
  bankAccount: '1903 8888 9999 01',
  bankName: 'Ngân hàng TMCP Kỹ Thương Việt Nam (Techcombank) - CN TP.HCM',
  logoDataUrl: '',
};

export function loadCompanyProfile(): CompanyAutoFillProfile {
  if (typeof window === 'undefined') return DEFAULT_COMPANY_PROFILE;
  try {
    const raw = localStorage.getItem(COMPANY_PROFILE_KEY);
    if (!raw) return DEFAULT_COMPANY_PROFILE;
    return { ...DEFAULT_COMPANY_PROFILE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_COMPANY_PROFILE;
  }
}

export function saveCompanyProfile(profile: CompanyAutoFillProfile): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(COMPANY_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota
  }
}

export function applyCompanyProfileToHtml(html: string, profile: CompanyAutoFillProfile): { html: string; replacements: number } {
  let out = html || '';
  let replacements = 0;

  const replaceAll = (pattern: RegExp, value: string) => {
    if (!value) return;
    out = out.replace(pattern, () => {
      replacements += 1;
      return value;
    });
  };

  replaceAll(/CÔNG TY CỔ PHẦN VINAOFFICE(\s+VIỆT NAM)?/gi, profile.companyName);
  replaceAll(/\{\{\s*(ten_cong_ty|company|company_name)\s*\}\}|\[Tên Công ty\]/gi, profile.companyName);
  replaceAll(/\{\{\s*(mst|tax_code)\s*\}\}|\[Mã số thuế\]|\[MST\]|0317889922/gi, profile.taxCode);
  replaceAll(/\{\{\s*(dia_chi|address)\s*\}\}|\[Địa chỉ\]/gi, profile.address);
  replaceAll(/\{\{\s*(thanh_pho|city)\s*\}\}/gi, profile.city);
  replaceAll(/\{\{\s*(nguoi_dai_dien|representative|signer_name)\s*\}\}|\[Người đại diện\]|Nguyễn Minh Tuấn/gi, profile.representative);
  replaceAll(/\{\{\s*(chuc_vu|signer_title)\s*\}\}|\[Chức vụ\]/gi, profile.representativeTitle);
  replaceAll(/\{\{\s*(so_dien_thoai|phone)\s*\}\}|\[Số điện thoại\]/gi, profile.phone);
  replaceAll(/\{\{\s*(email)\s*\}\}|\[Email\]/gi, profile.email);
  replaceAll(/\{\{\s*(stk|bank_account)\s*\}\}|\[Số tài khoản\]|1903 8888 9999 01/gi, profile.bankAccount);
  replaceAll(/\{\{\s*(ngan_hang|bank_name)\s*\}\}|\[Tên ngân hàng\]/gi, profile.bankName);

  return { html: out, replacements };
}

export function buildCompanySignatureBlockHtml(profile: CompanyAutoFillProfile): string {
  const now = new Date();
  const dateStr = `ngày ${String(now.getDate()).padStart(2, '0')} tháng ${String(now.getMonth() + 1).padStart(2, '0')} năm ${now.getFullYear()}`;
  const logoHtml = profile.logoDataUrl
    ? `<img src="${profile.logoDataUrl}" alt="Logo" style="height:36px;width:auto;margin-bottom:6px;display:block;" />`
    : '';
  return `<div class="word-callout" style="margin:16px 0;padding:14px 16px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;">
    ${logoHtml}
    <p style="margin:0 0 4px 0;"><strong>${escapeSvgText(profile.companyName)}</strong></p>
    <p style="margin:0 0 2px 0;font-size:12px;">MST: <strong>${escapeSvgText(profile.taxCode)}</strong> · ĐT: ${escapeSvgText(profile.phone)} · Email: ${escapeSvgText(profile.email)}</p>
    <p style="margin:0 0 2px 0;font-size:12px;">Địa chỉ: ${escapeSvgText(profile.address)}</p>
    <p style="margin:0 0 10px 0;font-size:12px;">TK Ngân hàng: <strong>${escapeSvgText(profile.bankAccount)}</strong> — ${escapeSvgText(profile.bankName)}</p>
    <table style="width:100%;border:none;border-collapse:collapse;">
      <tbody><tr>
        <td style="width:50%;border:none;"></td>
        <td style="width:50%;border:none;text-align:center;">
          <p style="margin:0;font-style:italic;font-size:12px;">${escapeSvgText(profile.city)}, ${dateStr}</p>
          <p style="margin:4px 0 42px 0;font-weight:700;text-transform:uppercase;">${escapeSvgText(profile.representativeTitle)}</p>
          <p style="margin:0;font-weight:700;">${escapeSvgText(profile.representative)}</p>
        </td>
      </tr></tbody>
    </table>
  </div><p></p>`;
}

// ============================================================================
// 3. VIETNAMESE 1-CLICK AUTO-POLISH ENGINE
// ============================================================================

export interface AutoPolishResult {
  html: string;
  stats: {
    spacesFixed: number;
    capsFixed: number;
    currencyFixed: number;
    clausesRenumbered: number;
  };
}

export function autoPolishVietnameseHtml(rawHtml: string, renumberClauses = true): AutoPolishResult {
  const stats = { spacesFixed: 0, capsFixed: 0, currencyFixed: 0, clausesRenumbered: 0 };
  if (typeof window === 'undefined' || !rawHtml) return { html: rawHtml, stats };

  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, 'text/html');

  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  let current = walker.nextNode();
  while (current) {
    const parentTag = current.parentElement?.tagName?.toUpperCase() || '';
    if (!['SCRIPT', 'STYLE', 'SVG', 'TEXT', 'TSPAN', 'CODE', 'PRE'].includes(parentTag)) {
      textNodes.push(current as Text);
    }
    current = walker.nextNode();
  }

  for (const node of textNodes) {
    let val = node.nodeValue || '';
    if (!val.trim()) continue;

    // 1. Remove extra space before punctuation (, . ; : ? !) & collapse repeated spaces
    const cleanedSpaces = val
      .replace(/[ \t]+([,.;:?!])/g, (_, p1) => {
        stats.spacesFixed += 1;
        return p1;
      })
      .replace(/([,.;:?!])([^\s\d.,;:?!)"'\]»”])/g, (_, p1, p2) => {
        stats.spacesFixed += 1;
        return `${p1} ${p2}`;
      })
      .replace(/[ \t]{2,}/g, () => {
        stats.spacesFixed += 1;
        return ' ';
      });
    val = cleanedSpaces;

    // 2. Capitalize letter right after sentence end (. ! ?)
    val = val.replace(/([.!?]\s+)([a-zàáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ])/g, (_, sep, ch) => {
      stats.capsFixed += 1;
      return sep + ch.toUpperCase();
    });

    // 3. Normalize VNĐ currency strings (e.g. "1500000đ", "1,500,000 vnd" -> "1.500.000 VNĐ")
    val = val.replace(/\b(\d{1,3}(?:,\d{3})+|\d{5,})\s*(đ|vnd|vnđ)\b/gi, (_, numRaw) => {
      const digits = String(numRaw).replace(/[^\d]/g, '');
      const formatted = Number(digits).toLocaleString('vi-VN');
      stats.currencyFixed += 1;
      return `${formatted} VNĐ`;
    });

    node.nodeValue = val;
  }

  // 4. Auto-renumber legal clauses ("Điều 1.", "Điều 2.", ...) sequentially
  if (renumberClauses) {
    let clauseNum = 0;
    doc.body.querySelectorAll('h2, h3, h4, p, strong').forEach((el) => {
      if (el.children.length > 0 && el.tagName !== 'P') return;
      const txt = (el.textContent || '').trim();
      const match = txt.match(/^Điều\s+(\d+)\s*([.:–-])\s*(.+)$/i);
      if (match) {
        clauseNum += 1;
        const oldNum = Number(match[1]);
        if (oldNum !== clauseNum) {
          stats.clausesRenumbered += 1;
          el.textContent = `Điều ${clauseNum}${match[2]} ${match[3]}`;
        }
      }
    });
  }

  return { html: doc.body.innerHTML, stats };
}

// ============================================================================
// 4. NO-CODE 1-CLICK WORKFLOW MACROS
// ============================================================================

export type WorkflowStepId =
  | 'polish_vn'
  | 'autofill_company'
  | 'apply_nd30_margins'
  | 'insert_national_header'
  | 'insert_company_signature'
  | 'enable_page_numbers'
  | 'open_reader'
  | 'print_pdf';

export interface WorkflowPreset {
  id: string;
  name: string;
  description: string;
  steps: WorkflowStepId[];
}

const WORKFLOW_PRESETS_KEY = 'vinaoffice_workflow_presets_v1';

export const DEFAULT_WORKFLOW_PRESETS: WorkflowPreset[] = [
  {
    id: 'wf_nd30_complete',
    name: 'Chuẩn hóa Hành chính NĐ 30 (Trọn gói)',
    description: 'Dọn văn bản Việt → Điền hồ sơ công ty → Lề NĐ 30/2020 → Đánh số trang',
    steps: ['polish_vn', 'autofill_company', 'apply_nd30_margins', 'enable_page_numbers'],
  },
  {
    id: 'wf_contract_sign',
    name: 'Hoàn thiện Hợp đồng & Chèn Khối ký',
    description: 'Chuẩn hóa Điều/Khoản & tiền tệ VNĐ → Điền thông tin công ty → Chèn khối chữ ký cuối trang',
    steps: ['polish_vn', 'autofill_company', 'insert_company_signature', 'enable_page_numbers'],
  },
  {
    id: 'wf_clean_and_print',
    name: 'Làm sạch & Xuất bản PDF ngay',
    description: 'Chuẩn hóa lỗi đánh máy tiếng Việt → Điền công ty → Mở hộp thoại In / Xuất PDF',
    steps: ['polish_vn', 'autofill_company', 'print_pdf'],
  },
  {
    id: 'wf_polish_and_read',
    name: 'Chuẩn hóa & Mở Chế độ Đọc nghe âm thanh',
    description: 'Dọn câu chữ chuẩn dấu → Chuyển thẳng sang Chế độ đọc để nghe to',
    steps: ['polish_vn', 'open_reader'],
  },
];

export function loadWorkflowPresets(): WorkflowPreset[] {
  if (typeof window === 'undefined') return DEFAULT_WORKFLOW_PRESETS;
  try {
    const raw = localStorage.getItem(WORKFLOW_PRESETS_KEY);
    if (!raw) return DEFAULT_WORKFLOW_PRESETS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_WORKFLOW_PRESETS;
    return parsed;
  } catch {
    return DEFAULT_WORKFLOW_PRESETS;
  }
}

export function saveWorkflowPresets(presets: WorkflowPreset[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(WORKFLOW_PRESETS_KEY, JSON.stringify(presets));
  } catch {
    // ignore
  }
}

// ============================================================================
// 5. DOCUMENT DEADLINE & ACTION-ITEM EXTRACTOR (Dashboard Smart Hub)
// ============================================================================

export interface ExtractedDeadlineItem {
  id: string;
  docId: string;
  docTitle: string;
  docType: OfficeDocument['type'];
  dateIso: string; // YYYY-MM-DD
  dateLabel: string; // DD/MM/YYYY
  context: string;
  urgency: 'overdue' | 'soon' | 'upcoming';
  daysLeft: number;
}

const DEADLINE_DONE_KEY = 'vinaoffice_deadlines_done_v1';

export function loadDoneDeadlineIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(DEADLINE_DONE_KEY);
    if (!raw) return new Set();
    return new Set(JSON.parse(raw));
  } catch {
    return new Set();
  }
}

export function saveDoneDeadlineIds(ids: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(DEADLINE_DONE_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // ignore
  }
}

function extractPlainTextFromDoc(doc: OfficeDocument): string {
  if (doc.type === 'word') {
    const wp = doc.payload as WordPayload;
    return (wp.html || '')
      .replace(/<(tr|p|div|li|h[1-6]|br)[^>]*>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/[ \t]+/g, ' ');
  }
  if (doc.type === 'excel') {
    const ep = doc.payload as ExcelPayload;
    return (ep.sheets || [])
      .map((sh) => Object.values(sh.cells || {}).join(' '))
      .join('\n');
  }
  const pp = doc.payload as PptPayload;
  return (pp.slides || [])
    .map((s) => `${s.title} ${s.speakerNotes || ''} ${(s.elements || []).map((e) => e.content).join(' ')}`)
    .join('\n');
}

export function extractDeadlinesFromDocuments(docs: OfficeDocument[]): ExtractedDeadlineItem[] {
  const results: ExtractedDeadlineItem[] = [];
  const seen = new Set<string>();
  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const keywordRegex =
    /(hạn|deadline|due|trước ngày|đến ngày|hết hạn|thanh toán|bàn giao|nghiệm thu|nộp|hoàn thành|triển khai|tái ký|gia hạn|họp)/i;

  for (const doc of docs) {
    const text = extractPlainTextFromDoc(doc);
    const lines = text
      .split(/\n+/)
      .map((l) => l.trim())
      .filter((l) => l.length >= 6);

    for (const line of lines) {
      // Match DD/MM/YYYY or DD-MM-YYYY
      const slashMatches = Array.from(line.matchAll(/\b(0?[1-9]|[12]\d|3[01])[/-](0?[1-9]|1[0-2])[/-](202\d)\b/g));
      // Match "ngày DD tháng MM năm YYYY"
      const vnMatches = Array.from(
        line.matchAll(/ngày\s+(0?[1-9]|[12]\d|3[01])\s+tháng\s+(0?[1-9]|1[0-2])\s+năm\s+(202\d)/gi)
      );

      const candidates: { d: number; m: number; y: number }[] = [];
      for (const m of slashMatches) {
        candidates.push({ d: Number(m[1]), m: Number(m[2]), y: Number(m[3]) });
      }
      for (const m of vnMatches) {
        candidates.push({ d: Number(m[1]), m: Number(m[2]), y: Number(m[3]) });
      }
      if (candidates.length === 0) continue;
      // Only include lines that look like a deadline, action item, milestone, or payment schedule (avoid random dates like NĐ 30/2020)
      if (!keywordRegex.test(line) && slashMatches.every((m) => Number(m[3]) < now.getFullYear())) continue;

      for (const c of candidates) {
        if (c.y < 2025 || c.y > 2032) continue;
        const dt = new Date(c.y, c.m - 1, c.d);
        if (Number.isNaN(dt.getTime())) continue;
        const daysLeft = Math.round((dt.getTime() - todayMidnight) / 86_400_000);
        // Skip ancient dates > 180 days ago
        if (daysLeft < -180) continue;

        const dd = String(c.d).padStart(2, '0');
        const mm = String(c.m).padStart(2, '0');
        const dateIso = `${c.y}-${mm}-${dd}`;
        const dateLabel = `${dd}/${mm}/${c.y}`;
        const snippet = line.slice(0, 120);
        const dedupKey = `${doc.id}::${dateIso}::${snippet.slice(0, 36)}`;
        if (seen.has(dedupKey)) continue;
        seen.add(dedupKey);

        results.push({
          id: dedupKey,
          docId: doc.id,
          docTitle: doc.title,
          docType: doc.type,
          dateIso,
          dateLabel,
          context: snippet,
          urgency: daysLeft < 0 ? 'overdue' : daysLeft <= 7 ? 'soon' : 'upcoming',
          daysLeft,
        });
      }
    }
  }

  return results.sort((a, b) => a.daysLeft - b.daysLeft).slice(0, 40);
}

// ============================================================================
// 6. CROSS-APP EXCEL -> WORD REPORT & EXCEL -> POWERPOINT DECK BUILDERS
// ============================================================================

export interface ExtractedSheetSnapshot {
  sheetName: string;
  headers: string[];
  rows: string[][];
  chartData: BarChartDatum[];
  totalNumeric: number;
  numericColName: string;
}

export function extractExcelSheetSnapshot(payload: ExcelPayload): ExtractedSheetSnapshot {
  const sheet = payload.sheets.find((s) => s.id === payload.activeSheetId) || payload.sheets[0];
  if (!sheet) {
    return { sheetName: 'Bảng tính', headers: [], rows: [], chartData: [], totalNumeric: 0, numericColName: 'Giá trị' };
  }

  const colLetters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  let maxRow = 1;
  let maxColIdx = 0;
  for (const key of Object.keys(sheet.cells)) {
    const m = key.match(/^([A-Z]+)(\d+)$/);
    if (!m) continue;
    const cIdx = colLetters.indexOf(m[1]);
    const rNum = Number(m[2]);
    if (cIdx >= 0 && sheet.cells[key]?.trim()) {
      if (cIdx > maxColIdx) maxColIdx = cIdx;
      if (rNum > maxRow) maxRow = Math.min(rNum, 25);
    }
  }

  const headers: string[] = [];
  for (let c = 0; c <= maxColIdx; c++) {
    headers.push(evalCellDisplay(`${colLetters[c]}1`, sheet.cells) || `Cột ${colLetters[c]}`);
  }

  const rows: string[][] = [];
  for (let r = 2; r <= maxRow; r++) {
    const rowVals: string[] = [];
    let hasContent = false;
    for (let c = 0; c <= maxColIdx; c++) {
      const disp = evalCellDisplay(`${colLetters[c]}${r}`, sheet.cells);
      if (disp.trim()) hasContent = true;
      rowVals.push(disp);
    }
    if (hasContent) rows.push(rowVals);
  }

  // Pick best numeric column for chart
  let bestNumCol = -1;
  let bestCount = 0;
  for (let c = 1; c <= maxColIdx; c++) {
    let cnt = 0;
    for (const row of rows) {
      const cleaned = (row[c] || '').replace(/[^\d.-]/g, '');
      if (cleaned && !Number.isNaN(Number(cleaned))) cnt += 1;
    }
    if (cnt > bestCount) {
      bestCount = cnt;
      bestNumCol = c;
    }
  }

  const chartData: BarChartDatum[] = [];
  let totalNumeric = 0;
  if (bestNumCol >= 0) {
    for (const row of rows.slice(0, 8)) {
      const label = (row[0] || '').trim();
      if (!label || /tổng|total/i.test(label)) continue;
      const num = Number((row[bestNumCol] || '').replace(/[^\d.-]/g, ''));
      if (!Number.isNaN(num) && num !== 0) {
        totalNumeric += num;
        chartData.push({ label: label.slice(0, 14), value: Math.round(num) });
      }
    }
  }

  return {
    sheetName: sheet.name || 'Bảng tính 1',
    headers,
    rows,
    chartData,
    totalNumeric,
    numericColName: bestNumCol >= 0 ? headers[bestNumCol] : 'Giá trị',
  };
}

export function buildWordReportFromExcelSnapshot(
  docTitle: string,
  snap: ExtractedSheetSnapshot,
  aiAnalysisHtml?: string
): WordPayload {
  const now = new Date();
  const dateStr = `ngày ${String(now.getDate()).padStart(2, '0')} tháng ${String(now.getMonth() + 1).padStart(2, '0')} năm ${now.getFullYear()}`;
  const tableHead = snap.headers.map((h) => `<th>${escapeSvgText(h)}</th>`).join('');
  const tableBody = snap.rows
    .slice(0, 18)
    .map((r) => `<tr>${r.map((c) => `<td>${escapeSvgText(c)}</td>`).join('')}</tr>`)
    .join('');

  const topItem = [...snap.chartData].sort((a, b) => b.value - a.value)[0];
  const avgVal = snap.chartData.length > 0 ? Math.round(snap.totalNumeric / snap.chartData.length) : 0;

  const kpiHtml = buildKpiStripHtml([
    { label: `Tổng ${snap.numericColName}`, value: snap.totalNumeric.toLocaleString('vi-VN'), delta: `${snap.chartData.length} hạng mục phân tích`, color: '#1d4ed8' },
    { label: 'Mức trung bình', value: avgVal.toLocaleString('vi-VN'), delta: `Sheet: ${snap.sheetName}`, color: '#047857' },
    { label: 'Hạng mục nổi bật', value: topItem ? topItem.value.toLocaleString('vi-VN') : '—', delta: topItem ? topItem.label : 'Chưa có số liệu', color: '#b45309' },
  ]);

  const chartSvg =
    snap.chartData.length > 0
      ? buildBarChartSvgHtml(`Biểu đồ phân bổ ${snap.numericColName} — ${snap.sheetName}`, snap.numericColName, snap.chartData, '#1d4ed8')
      : '';

  const narrative =
    aiAnalysisHtml ||
    `<h2>1. Tóm tắt Nhận định Chính</h2>
    <ul>
      <li>Dữ liệu được tổng hợp tự động từ bảng tính <strong>${escapeSvgText(docTitle)}</strong> (Sheet <em>${escapeSvgText(snap.sheetName)}</em>) gồm <strong>${snap.rows.length} dòng dữ liệu</strong>.</li>
      <li>Tổng giá trị chỉ tiêu <strong>${escapeSvgText(snap.numericColName)}</strong> đạt <strong>${snap.totalNumeric.toLocaleString('vi-VN')}</strong>${topItem ? `, dẫn đầu là hạng mục <strong>${escapeSvgText(topItem.label)}</strong> (${topItem.value.toLocaleString('vi-VN')})` : ''}.</li>
      <li>Đề xuất Ban quản lý rà soát các hạng mục có tỷ trọng lớn và lập kế hoạch hành động trước ngày ${String(Math.min(28, now.getDate() + 7)).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}.</li>
    </ul>`;

  const html = `
    ${buildVisualBannerHtml(TEMPLATE_VISUAL_ASSETS.financeAnalytics, `Báo cáo phân tích tổng hợp từ Excel · ${dateStr}`)}
    <h1>BÁO CÁO PHÂN TÍCH DỮ LIỆU: ${escapeSvgText(docTitle.toUpperCase())}</h1>
    <p><em>Nguồn dữ liệu: Excel Pro (${escapeSvgText(snap.sheetName)}) · Lập tự động ${dateStr}</em></p>
    ${kpiHtml}
    ${chartSvg}
    ${WORD_PAGE_BREAK_HTML}
    ${narrative}
    <h2>2. Bảng Dữ liệu Chi tiết</h2>
    <table><thead><tr>${tableHead}</tr></thead><tbody>${tableBody}</tbody></table>
    ${buildCompanySignatureBlockHtml(loadCompanyProfile())}
  `;

  return {
    html,
    pageSize: 'A4',
    orientation: 'portrait',
    margins: 'normal',
    fontFamily: 'Plus Jakarta Sans',
    lineSpacing: 1.45,
    headerText: docTitle,
    footerText: 'Báo cáo tự động · VinaOffice AI',
    showPageNumbers: true,
    pageNumberPosition: 'footer_right',
    pageNumberFormat: 'page_of_total',
    pageNumberStartAt: 1,
    differentFirstPage: false,
    viewMode: 'print',
    zoom: 100,
  };
}

export function buildPptDeckFromExcelSnapshot(
  docTitle: string,
  snap: ExtractedSheetSnapshot,
  aiSlides?: PptPayload['slides']
): PptPayload {
  if (aiSlides && aiSlides.length >= 2) {
    return {
      theme: 'navy',
      transition: 'fade',
      activeSlideIndex: 0,
      slides: aiSlides,
    };
  }
  const top3 = [...snap.chartData].sort((a, b) => b.value - a.value).slice(0, 3);
  const bulletLines = snap.rows
    .slice(0, 6)
    .map((r) => `${r[0] || 'Hạng mục'}: ${r.slice(1, 4).filter(Boolean).join(' · ')}`)
    .join('\n');

  return {
    theme: 'navy',
    transition: 'fade',
    activeSlideIndex: 0,
    slides: [
      {
        id: 'ex_s1',
        title: 'Trang bìa Báo cáo',
        layout: 'title',
        speakerNotes: `Giới thiệu tổng quan số liệu trích xuất từ bảng tính ${docTitle}.`,
        elements: [
          {
            id: 'ex_s1_img',
            type: 'image',
            x: 56,
            y: 12,
            w: 38,
            h: 76,
            content: 'Ảnh minh họa phân tích tài chính',
            imageUrl: TEMPLATE_VISUAL_ASSETS.financeAnalytics,
            borderRadius: 12,
          },
          {
            id: 'ex_s1_h',
            type: 'heading',
            x: 6,
            y: 24,
            w: 46,
            h: 30,
            content: `BÁO CÁO ${docTitle.toUpperCase().slice(0, 34)}`,
            fontSize: 32,
            bold: true,
            align: 'left',
          },
          {
            id: 'ex_s1_sub',
            type: 'text',
            x: 6,
            y: 58,
            w: 46,
            h: 22,
            content: `Tổng hợp tự động từ Sheet "${snap.sheetName}" · ${snap.rows.length} dòng dữ liệu trọng yếu.`,
            fontSize: 16,
            align: 'left',
          },
        ],
      },
      {
        id: 'ex_s2',
        title: 'Chỉ số KPI Nổi bật',
        layout: 'kpi',
        speakerNotes: 'Nhấn mạnh 3 hạng mục đóng góp cao nhất từ bảng tính.',
        elements: [
          {
            id: 'ex_s2_h',
            type: 'heading',
            x: 6,
            y: 8,
            w: 88,
            h: 14,
            content: `Top 3 chỉ tiêu ${snap.numericColName}`,
            fontSize: 28,
            bold: true,
            align: 'left',
          },
          {
            id: 'ex_s2_k1',
            type: 'kpi',
            x: 6,
            y: 30,
            w: 27,
            h: 48,
            content: top3[0] ? top3[0].value.toLocaleString('vi-VN') : snap.totalNumeric.toLocaleString('vi-VN'),
            subContent: top3[0]?.label || `Tổng ${snap.numericColName}`,
            bg: '#1e3a8a',
            color: '#ffffff',
            borderRadius: 12,
          },
          {
            id: 'ex_s2_k2',
            type: 'kpi',
            x: 36.5,
            y: 30,
            w: 27,
            h: 48,
            content: top3[1] ? top3[1].value.toLocaleString('vi-VN') : `${snap.rows.length} dòng`,
            subContent: top3[1]?.label || 'Số bản ghi phân tích',
            bg: '#065f46',
            color: '#ffffff',
            borderRadius: 12,
          },
          {
            id: 'ex_s2_k3',
            type: 'kpi',
            x: 67,
            y: 30,
            w: 27,
            h: 48,
            content: top3[2] ? top3[2].value.toLocaleString('vi-VN') : '100%',
            subContent: top3[2]?.label || 'Tỷ lệ đồng bộ dữ liệu',
            bg: '#9a3412',
            color: '#ffffff',
            borderRadius: 12,
          },
        ],
      },
      {
        id: 'ex_s3',
        title: 'Chi tiết & Hành động',
        layout: 'bullets',
        speakerNotes: 'Đi qua từng dòng số liệu chính và thống nhất kế hoạch hành động.',
        elements: [
          {
            id: 'ex_s3_h',
            type: 'heading',
            x: 6,
            y: 8,
            w: 88,
            h: 14,
            content: 'Tổng hợp hạng mục chính từ bảng tính',
            fontSize: 28,
            bold: true,
            align: 'left',
          },
          {
            id: 'ex_s3_b',
            type: 'bullets',
            x: 6,
            y: 26,
            w: 88,
            h: 62,
            content: bulletLines || 'Dữ liệu đã sẵn sàng để cập nhật và thuyết trình.',
            fontSize: 16,
            align: 'left',
          },
        ],
      },
    ],
  };
}
