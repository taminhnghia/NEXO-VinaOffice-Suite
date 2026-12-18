import { sanitizeDocumentHtml } from '../utils/sanitizeHtml';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { localContractRedline } from '../utils/localOfficeEngine';
import {
  AlertTriangle,
  Check,
  CheckCheck,
  FileDiff,
  GitBranch,
  Link2,
  Loader2,
  QrCode,
  RefreshCw,
  Scale,
  ShieldAlert,
  Sparkles,
  Table2,
  X,
  XCircle,
} from 'lucide-react';
import type {
  AppLanguage,
  DocumentVersion,
  ExcelPayload,
  OfficeDocument,
  WordCustomMargins,
  WordLiveExcelLink,
  WordPayload,
  WordTabAlign,
  WordTabLeader,
  WordTabStop,
  WordTrackedChange,
} from '../types';
import { colIndexToLetter, evaluateCell, parseCellRef } from '../utils/formulaEngine';

// ---------------------------------------------------------------------------
// 1. Official Vietnamese Nghị định 30/2020/NĐ-CP Templates
// ---------------------------------------------------------------------------
export const WORD_ND30_TEMPLATES: Record<string, { title: string; html: string }> = {
  nd30_congvan: {
    title: 'Công văn hành chính (NĐ 30/2020)',
    html: `<table style="width:100%;border:none;margin-bottom:12px;"><tbody><tr>
      <td style="border:none;text-align:center;width:44%;vertical-align:top;">
        <strong>CÔNG TY CỔ PHẦN VINAOFFICE AI</strong><br/>
        <strong>PHÒNG HÀNH CHÍNH - TỔNG HỢP</strong><br/>
        <span style="font-size:12px;">Số: 128/CV-VNA</span>
      </td>
      <td style="border:none;text-align:center;width:56%;vertical-align:top;">
        <strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/>
        <strong>Độc lập - Tự do - Hạnh phúc</strong><br/>
        <span style="display:inline-block;width:130px;border-bottom:1px solid #0f172a;margin:3px 0;"></span><br/>
        <em>TP. Hồ Chí Minh, ngày ${new Date().getDate()} tháng ${new Date().getMonth() + 1} năm ${new Date().getFullYear()}</em>
      </td>
    </tr></tbody></table>
    <p style="text-align:center;"><em>V/v Triển khai kế hoạch chuyển đổi số văn phòng Quý II</em></p>
    <p style="text-align:center;"><strong>Kính gửi:</strong> Ban Giám đốc và Trưởng các Phòng ban trực thuộc</p>
    <p>Căn cứ Kế hoạch hoạt động sản xuất kinh doanh năm ${new Date().getFullYear()} đã được Hội đồng Quản trị phê duyệt;</p>
    <p>Phòng Hành chính - Tổng hợp kính đề nghị các đơn vị phối hợp thực hiện các nội dung trọng tâm sau:</p>
    <ol>
      <li>Hoàn tất rà soát quy trình ký duyệt văn bản điện tử trước ngày 25 hàng tháng.</li>
      <li>Tổng hợp báo cáo ngân sách theo mẫu Excel thống nhất gửi về Phòng Kế toán.</li>
      <li>Phân công 01 đầu mối phụ trách bảo mật dữ liệu nội bộ tại từng phòng ban.</li>
    </ol>
    <p>Trân trọng cảm ơn sự phối hợp của Quý đơn vị./.</p>
    <table style="width:100%;border:none;margin-top:20px;"><tbody><tr>
      <td style="border:none;width:50%;font-size:12px;vertical-align:top;"><strong><em>Nơi nhận:</em></strong><br/>- Như trên;<br/>- Lưu: VT, HC.</td>
      <td style="border:none;width:50%;text-align:center;vertical-align:top;"><strong>GIÁM ĐỐC ĐIỀU HÀNH</strong><br/><em>(Ký, ghi rõ họ tên và đóng dấu)</em><br/><br/><br/><strong>Nguyễn Minh Tuấn</strong></td>
    </tr></tbody></table>`,
  },
  nd30_quyetdinh: {
    title: 'Quyết định Bổ nhiệm / Ban hành',
    html: `<table style="width:100%;border:none;margin-bottom:10px;"><tbody><tr>
      <td style="border:none;text-align:center;width:44%;"><strong>CÔNG TY CỔ PHẦN VINAOFFICE AI</strong><br/>Số: 45/QĐ-HĐQT</td>
      <td style="border:none;text-align:center;width:56%;"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/><strong>Độc lập - Tự do - Hạnh phúc</strong><br/><em>Hà Nội, ngày ${new Date().getDate()} tháng ${new Date().getMonth() + 1} năm ${new Date().getFullYear()}</em></td>
    </tr></tbody></table>
    <h1 style="text-align:center;">QUYẾT ĐỊNH</h1>
    <p style="text-align:center;"><strong>Về việc bổ nhiệm Trưởng phòng Kinh doanh Doanh nghiệp</strong></p>
    <p style="text-align:center;"><strong>CHỦ TỊCH HỘI ĐỒNG QUẢN TRỊ</strong></p>
    <ul>
      <li><em>Căn cứ Luật Doanh nghiệp số 59/2020/QH14;</em></li>
      <li><em>Căn cứ Điều lệ tổ chức và hoạt động của Công ty Cổ phần VinaOffice AI;</em></li>
      <li><em>Xét năng lực công tác và đề nghị của Trưởng phòng Nhân sự.</em></li>
    </ul>
    <p style="text-align:center;"><strong>QUYẾT ĐỊNH:</strong></p>
    <p><strong>Điều 1.</strong> Bổ nhiệm Ông/Bà <strong>Nguyễn Văn An</strong> giữ chức vụ Trưởng phòng Kinh doanh Doanh nghiệp kể từ ngày 01/${new Date().getMonth() + 2}/${new Date().getFullYear()}.</p>
    <p><strong>Điều 2.</strong> Mức lương chức vụ và các khoản phụ cấp thực hiện theo Quy chế tiền lương hiện hành của Công ty.</p>
    <p><strong>Điều 3.</strong> Phòng Hành chính Nhân sự, Phòng Tài chính Kế toán và Ông/Bà có tên tại Điều 1 chịu trách nhiệm thi hành Quyết định này./.</p>`,
  },
  nd30_totrinh: {
    title: 'Tờ trình Phê duyệt Ngân sách',
    html: `<h1 style="text-align:center;">TỜ TRÌNH</h1>
    <p style="text-align:center;"><em>V/v Phê duyệt ngân sách nâng cấp hạ tầng phần mềm văn phòng</em></p>
    <p><strong>Kính gửi:</strong> Ban Tổng Giám đốc Công ty</p>
    <h2>1. Sự cần thiết của dự án</h2>
    <p>Nhằm tối ưu hóa năng suất xử lý văn bản, bảng tính và bảo mật dữ liệu doanh nghiệp theo chuẩn Nghị định 13/2023/NĐ-CP, Phòng Công nghệ đề xuất triển khai hệ thống văn phòng tích hợp AI đồng bộ thời gian thực.</p>
    <h2>2. Dự trù kinh phí thực hiện</h2>
    <table><thead><tr><th>STT</th><th>Hạng mục</th><th>Số lượng</th><th>Đơn giá (VNĐ)</th><th>Thành tiền (VNĐ)</th></tr></thead>
    <tbody>
      <tr><td>1</td><td>Bản quyền Doanh nghiệp (12 tháng)</td><td>50</td><td>948.000</td><td>47.400.000</td></tr>
      <tr><td>2</td><td>Đào tạo & Chuyển giao quy trình</td><td>1</td><td>8.000.000</td><td>8.000.000</td></tr>
      <tr><td colspan="4"><strong>Tổng cộng (Chưa VAT)</strong></td><td><strong>55.400.000</strong></td></tr>
    </tbody></table>
    <h2>3. Đề xuất & Kiến nghị</h2>
    <p>Kính trình Ban Tổng Giám đốc xem xét phê duyệt để triển khai từ đầu tháng tới.</p>`,
  },
  hd_kinhte: {
    title: 'Hợp đồng Kinh tế / Cung cấp Dịch vụ',
    html: `<p style="text-align:center;"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/><strong>Độc lập - Tự do - Hạnh phúc</strong></p>
    <h1 style="text-align:center;">HỢP ĐỒNG CUNG CẤP DỊCH VỤ</h1>
    <p style="text-align:center;"><em>Số: 2026/HĐDV-VNA</em></p>
    <p><strong>BÊN A (BÊN SỬ DỤNG DỊCH VỤ):</strong> Công ty TNHH Thương mại Phương Đông — MST: 0108998877.</p>
    <p><strong>BÊN B (BÊN CUNG CẤP DỊCH VỤ):</strong> Công ty Cổ phần VinaOffice AI — MST: 0316889900.</p>
    <h2>Điều 1. Nội dung dịch vụ & Phạm vi công việc</h2>
    <p>Bên B cung cấp gói giải pháp phần mềm văn phòng điện tử và hỗ trợ kỹ thuật 24/7 cho 100 tài khoản nhân sự của Bên A.</p>
    <h2>Điều 2. Giá trị hợp đồng và Phương thức thanh toán</h2>
    <p>Tổng giá trị hợp đồng là 120.000.000 VNĐ. Bên A thanh toán 100% sau khi nghiệm thu. (Lưu ý: chưa quy định thời hạn thanh toán cụ thể và lãi chậm trả).</p>
    <h2>Điều 3. Bảo mật và Chấm dứt hợp đồng</h2>
    <p>Hai bên cam kết giữ bí mật thông tin kinh doanh. Bên A có quyền đơn phương chấm dứt hợp đồng bất cứ lúc nào mà không cần báo trước.</p>`,
  },
};

// ---------------------------------------------------------------------------
// 2. Interactive Draggable Centimeter Ruler (Left Margin, Right Margin, Indent)
// ---------------------------------------------------------------------------
export type RulerTabAlign = WordTabAlign | 'leader';

interface WordInteractiveRulerProps {
  widthPx: number;
  widthCm: number;
  marginsCm: WordCustomMargins;
  firstLineIndentCm: number;
  tabStops?: WordTabStop[];
  lang: AppLanguage;
  onChangeMargins: (next: WordCustomMargins) => void;
  onChangeFirstLineIndent: (cm: number) => void;
  onChangeTabStops?: (next: WordTabStop[]) => void;
  onActiveGuideChange?: (cm: number | null) => void;
  onInsertTabLeaderLine?: (tabCm: number, align: WordTabAlign, leader: WordTabLeader) => void;
}

const TAB_ALIGN_ORDER: WordTabAlign[] = ['left', 'center', 'right', 'decimal', 'bar'];
const TAB_LEADER_ORDER: WordTabLeader[] = ['none', 'dots', 'dashes', 'underline'];

function getTabAlignSymbol(align: WordTabAlign): string {
  switch (align) {
    case 'left':
      return 'L';
    case 'center':
      return '⊥';
    case 'right':
      return '⅃';
    case 'decimal':
      return '⟘';
    case 'bar':
      return '|';
  }
}

function getTabAlignLabel(align: WordTabAlign, lang: AppLanguage): string {
  if (lang === 'vi') {
    if (align === 'left') return 'Tab Trái (L)';
    if (align === 'center') return 'Tab Giữa (⊥)';
    if (align === 'right') return 'Tab Phải (⅃)';
    if (align === 'decimal') return 'Tab Thập phân (⟘)';
    return 'Tab Thanh dọc (|)';
  }
  if (align === 'left') return 'Left Tab (L)';
  if (align === 'center') return 'Center Tab (⊥)';
  if (align === 'right') return 'Right Tab (⅃)';
  if (align === 'decimal') return 'Decimal Tab (⟘)';
  return 'Bar Tab (|)';
}

function getTabLeaderSymbol(leader: WordTabLeader): string {
  if (leader === 'dots') return '····';
  if (leader === 'dashes') return '----';
  if (leader === 'underline') return '____';
  return '—';
}

export const WordInteractiveRuler: React.FC<WordInteractiveRulerProps> = ({
  widthPx,
  widthCm,
  marginsCm,
  firstLineIndentCm,
  tabStops: controlledTabStops,
  lang,
  onChangeMargins,
  onChangeFirstLineIndent,
  onChangeTabStops,
  onActiveGuideChange,
  onInsertTabLeaderLine,
}) => {
  const barRef = useRef<HTMLDivElement | null>(null);
  const [localTabStops, setLocalTabStops] = useState<WordTabStop[]>([]);
  const tabStops = controlledTabStops ?? localTabStops;
  const updateTabStops = (next: WordTabStop[]) => {
    const sorted = [...next].sort((a, b) => a.cm - b.cm);
    if (onChangeTabStops) onChangeTabStops(sorted);
    else setLocalTabStops(sorted);
  };

  const [dragging, setDragging] = useState<
    | { kind: 'left' | 'right' | 'indent' }
    | { kind: 'tab'; id: string; startX: number; moved: boolean; tearingOff: boolean }
    | null
  >(null);
  const [liveBadgeCm, setLiveBadgeCm] = useState<number | null>(null);
  const [tabAlign, setTabAlign] = useState<WordTabAlign>('left');
  const [tabLeader, setTabLeader] = useState<WordTabLeader>('dots');
  const [showTabPopover, setShowTabPopover] = useState(false);
  const [manualCmInput, setManualCmInput] = useState('10.0');

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: MouseEvent) => {
      const rect = barRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0) return;
      const relPx = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
      const cmPos = Number(((relPx / rect.width) * widthCm).toFixed(1));

      if (dragging.kind === 'left') {
        const clamped = Math.max(0.5, Math.min(widthCm - marginsCm.right - 3, cmPos));
        setLiveBadgeCm(clamped);
        onActiveGuideChange?.(clamped);
        onChangeMargins({ ...marginsCm, left: clamped });
      } else if (dragging.kind === 'right') {
        const rightCm = Number((widthCm - cmPos).toFixed(1));
        const clamped = Math.max(0.5, Math.min(widthCm - marginsCm.left - 3, rightCm));
        const guideCm = Number((widthCm - clamped).toFixed(1));
        setLiveBadgeCm(guideCm);
        onActiveGuideChange?.(guideCm);
        onChangeMargins({ ...marginsCm, right: clamped });
      } else if (dragging.kind === 'indent') {
        const indent = Number(Math.max(0, Math.min(6, cmPos - marginsCm.left)).toFixed(1));
        const absCm = Number((marginsCm.left + indent).toFixed(1));
        setLiveBadgeCm(absCm);
        onActiveGuideChange?.(absCm);
        onChangeFirstLineIndent(indent);
      } else if (dragging.kind === 'tab') {
        const dy = Math.abs(e.clientY - (rect.top + rect.height / 2));
        const tearingOff = dy > 30;
        const moved = dragging.moved || Math.abs(e.clientX - dragging.startX) > 3;
        const minCm = Number((marginsCm.left + 0.3).toFixed(1));
        const maxCm = Number((widthCm - marginsCm.right - 0.2).toFixed(1));
        const clampedCm = Number(Math.max(minCm, Math.min(maxCm, Math.round(cmPos * 5) / 5)).toFixed(1));
        setDragging((prev) => (prev && prev.kind === 'tab' ? { ...prev, moved, tearingOff } : prev));
        setLiveBadgeCm(tearingOff ? null : clampedCm);
        onActiveGuideChange?.(tearingOff ? null : clampedCm);
        if (!tearingOff) {
          updateTabStops(tabStops.map((ts) => (ts.id === dragging.id ? { ...ts, cm: clampedCm } : ts)));
        }
      }
    };
    const onUp = () => {
      if (dragging.kind === 'tab' && dragging.tearingOff) {
        updateTabStops(tabStops.filter((ts) => ts.id !== dragging.id));
      }
      setDragging(null);
      setLiveBadgeCm(null);
      onActiveGuideChange?.(null);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [dragging, widthCm, marginsCm, tabStops, onChangeMargins, onChangeFirstLineIndent, onActiveGuideChange]);

  const leftPct = (marginsCm.left / widthCm) * 100;
  const rightPct = (marginsCm.right / widthCm) * 100;
  const indentPct = ((marginsCm.left + firstLineIndentCm) / widthCm) * 100;
  const ticks = Math.floor(widthCm);

  const cycleTabAlign = () => {
    setTabAlign(TAB_ALIGN_ORDER[(TAB_ALIGN_ORDER.indexOf(tabAlign) + 1) % TAB_ALIGN_ORDER.length]);
  };

  const cycleTabLeader = () => {
    setTabLeader(TAB_LEADER_ORDER[(TAB_LEADER_ORDER.indexOf(tabLeader) + 1) % TAB_LEADER_ORDER.length]);
  };

  const handleRulerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragging) return;
    const rect = barRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const relPx = e.clientX - rect.left;
    const rawCm = (relPx / rect.width) * widthCm;
    const cmPos = Number((Math.round(rawCm * 5) / 5).toFixed(1));
    if (cmPos <= marginsCm.left + 0.25 || cmPos >= widthCm - marginsCm.right - 0.2) return;
    const existing = tabStops.find((t) => Math.abs(t.cm - cmPos) < 0.35);
    if (existing) return; // Drag or double-click existing tab stop to edit/remove
    const nextStop: WordTabStop = {
      id: `tab_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      cm: cmPos,
      align: tabAlign,
      leader: tabLeader,
    };
    updateTabStops([...tabStops, nextStop]);
  };

  const addManualTabStop = () => {
    const val = Number(parseFloat(manualCmInput).toFixed(1));
    if (!Number.isFinite(val)) return;
    const clamped = Number(
      Math.max(marginsCm.left + 0.3, Math.min(widthCm - marginsCm.right - 0.2, val)).toFixed(1)
    );
    const filtered = tabStops.filter((ts) => Math.abs(ts.cm - clamped) >= 0.25);
    updateTabStops([
      ...filtered,
      {
        id: `tab_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        cm: clamped,
        align: tabAlign,
        leader: tabLeader,
      },
    ]);
  };

  return (
    <div
      style={{ maxWidth: `${widthPx}px` }}
      className="no-print mx-auto w-full mb-2 flex items-center gap-1 select-none relative z-10"
      onMouseDown={(e) => {
        if ((e.target as HTMLElement).tagName !== 'INPUT' && (e.target as HTMLElement).tagName !== 'SELECT') {
          e.preventDefault();
        }
      }}
    >
      {/* 1. Microsoft Word Top-Left Tab Type Selector (5 types: L / ⊥ / ⅃ / ⟘ / |) */}
      <button
        type="button"
        onClick={cycleTabAlign}
        title={
          lang === 'vi'
            ? `${getTabAlignLabel(tabAlign, lang)} — Bấm để đổi kiểu Tab (Trái · Giữa · Phải · Thập phân · Thanh dọc), rồi bấm lên thước để đặt!`
            : `${getTabAlignLabel(tabAlign, lang)} — Click to cycle tab type, then click ruler to place`
        }
        className="w-6 h-6 shrink-0 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-extrabold text-blue-700 dark:text-blue-300 hover:bg-blue-50 flex items-center justify-center shadow-2xs"
      >
        {getTabAlignSymbol(tabAlign)}
      </button>

      {/* 2. Tab Leader Selector (None / Dots / Dashes / Underline) */}
      <button
        type="button"
        onClick={cycleTabLeader}
        title={
          lang === 'vi'
            ? `Đường dẫn Tab (Leader): ${tabLeader === 'dots' ? 'Chấm dẫn (....)' : tabLeader === 'dashes' ? 'Gạch nối (----)' : tabLeader === 'underline' ? 'Gạch chân (____)' : 'Không có'} — Bấm để đổi`
            : `Tab Leader: ${tabLeader} — click to cycle`
        }
        className="h-6 px-1.5 shrink-0 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[10px] font-mono font-bold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 flex items-center justify-center shadow-2xs"
      >
        {getTabLeaderSymbol(tabLeader)}
      </button>

      {/* 3. Interactive Centimeter Ruler Bar */}
      <div
        ref={barRef}
        onClick={handleRulerClick}
        className="flex-1 h-6 bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded relative overflow-visible cursor-crosshair"
        title={
          lang === 'vi'
            ? 'Bấm vào vùng trắng để đặt Tab Stop · Kéo Tab sang trái/phải để chỉnh mốc · Kéo xuống dưới hoặc nhấn đúp để gỡ'
            : 'Click white ruler to add Tab Stop · Drag left/right to move · Drag down or double-click to remove'
        }
      >
        {/* Active Printable White Area */}
        <div
          className="absolute top-0 bottom-0 bg-white dark:bg-slate-900"
          style={{ left: `${leftPct}%`, right: `${rightPct}%` }}
        />

        {/* Centimeter + Half-Centimeter Ticks */}
        <div className="absolute inset-0 pointer-events-none">
          {Array.from({ length: ticks + 1 }, (_, i) => (
            <div
              key={i}
              style={{ left: `${(i / widthCm) * 100}%` }}
              className="absolute bottom-0 -translate-x-1/2 flex flex-col items-center"
            >
              <span className="text-[8px] font-mono text-slate-500 leading-none mb-0.5">{i}</span>
              <span className="w-px h-1.5 bg-slate-400" />
            </div>
          ))}
          {Array.from({ length: ticks }, (_, i) => (
            <span
              key={`half_${i}`}
              style={{ left: `${((i + 0.5) / widthCm) * 100}%` }}
              className="absolute bottom-0 w-px h-1 bg-slate-300 dark:bg-slate-600"
            />
          ))}
        </div>

        {/* Live cm Drag Tooltip */}
        {liveBadgeCm !== null && (
          <div
            style={{ left: `${(liveBadgeCm / widthCm) * 100}%` }}
            className="absolute -top-6 -translate-x-1/2 px-1.5 py-0.5 rounded bg-slate-900 text-white text-[10px] font-mono font-bold shadow-md z-40 pointer-events-none whitespace-nowrap"
          >
            {liveBadgeCm.toFixed(1)} cm
          </div>
        )}

        {/* Placed Draggable Tab Stop Markers */}
        {tabStops.map((ts) => {
          const isBeingDragged = dragging?.kind === 'tab' && dragging.id === ts.id;
          const isTearing = isBeingDragged && dragging.tearingOff;
          return (
            <button
              key={ts.id}
              type="button"
              onMouseDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                setDragging({ kind: 'tab', id: ts.id, startX: e.clientX, moved: false, tearingOff: false });
              }}
              onClick={(e) => e.stopPropagation()}
              onDoubleClick={(e) => {
                e.stopPropagation();
                updateTabStops(tabStops.filter((item) => item.id !== ts.id));
              }}
              style={{ left: `${(ts.cm / widthCm) * 100}%` }}
              title={
                lang === 'vi'
                  ? `${getTabAlignLabel(ts.align, lang)} tại ${ts.cm} cm (Leader: ${ts.leader}) · Kéo để dời · Nhấn đúp hoặc kéo xuống để gỡ`
                  : `${getTabAlignLabel(ts.align, lang)} at ${ts.cm} cm · Drag to move · Double-click or drag off to remove`
              }
              className={`absolute bottom-0 -translate-x-1/2 px-1 text-[10px] font-extrabold rounded-t leading-tight z-30 cursor-ew-resize transition-colors ${
                isTearing
                  ? 'bg-rose-600 text-white scale-110'
                  : isBeingDragged
                  ? 'bg-blue-600 text-white shadow'
                  : 'text-indigo-700 dark:text-indigo-300 bg-indigo-100/95 dark:bg-indigo-950/95 hover:bg-blue-600 hover:text-white'
              }`}
            >
              {getTabAlignSymbol(ts.align)}
            </button>
          );
        })}

        {/* Left Margin Handle */}
        <div
          onMouseDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            setDragging({ kind: 'left' });
          }}
          style={{ left: `${leftPct}%` }}
          title={`Lề trái: ${marginsCm.left} cm`}
          className="absolute bottom-0 -translate-x-1/2 w-3 h-3 bg-blue-600 hover:bg-blue-700 rounded-t-sm cursor-ew-resize z-20 shadow"
        />

        {/* First-line Indent Handle */}
        <div
          onMouseDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            setDragging({ kind: 'indent' });
          }}
          style={{ left: `${indentPct}%` }}
          title={`Thụt đầu dòng: ${firstLineIndentCm} cm`}
          className="absolute top-0 -translate-x-1/2 w-2.5 h-2.5 bg-sky-500 hover:bg-sky-600 rounded-b-sm cursor-ew-resize z-30 shadow"
        />

        {/* Right Margin Handle */}
        <div
          onMouseDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            setDragging({ kind: 'right' });
          }}
          style={{ right: `${rightPct}%` }}
          title={`Lề phải: ${marginsCm.right} cm`}
          className="absolute bottom-0 translate-x-1/2 w-3 h-3 bg-blue-600 hover:bg-blue-700 rounded-t-sm cursor-ew-resize z-20 shadow"
        />
      </div>

      {/* 4. Quick Tabs Manager Popover & 1-Click Tab Leader Row */}
      <button
        type="button"
        onClick={() => setShowTabPopover((v) => !v)}
        title={lang === 'vi' ? 'Quản lý các điểm dừng Tab trên thước' : 'Manage Ruler Tab Stops'}
        className={`h-6 px-2 shrink-0 rounded border text-[10px] font-semibold whitespace-nowrap ${
          showTabPopover || tabStops.length > 0
            ? 'border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
        }`}
      >
        Tabs{tabStops.length > 0 ? ` (${tabStops.length})` : '...'}
      </button>

      {onInsertTabLeaderLine && (
        <button
          type="button"
          onClick={() => {
            const target = tabStops[tabStops.length - 1];
            onInsertTabLeaderLine(
              target ? target.cm : Number((widthCm - marginsCm.right - 1).toFixed(1)),
              target ? target.align : tabAlign,
              target ? target.leader : tabLeader
            );
          }}
          title={lang === 'vi' ? 'Chèn 1 dòng Tab chấm dẫn chuẩn (Họ tên ......... Giá trị)' : 'Insert Tab Leader Row'}
          className="h-6 px-2 shrink-0 rounded border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 text-[10px] font-semibold text-blue-700 dark:text-blue-300 whitespace-nowrap"
        >
          + Dòng Tab
        </button>
      )}

      {/* Tabs Popover Panel */}
      {showTabPopover && (
        <div
          onMouseDown={(e) => e.stopPropagation()}
          className="absolute right-0 top-7 z-50 w-72 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl text-xs space-y-2.5"
        >
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-800 dark:text-slate-100">
              {lang === 'vi' ? 'Quản lý Tab Stops trên thước' : 'Ruler Tab Stops'}
            </span>
            <button type="button" onClick={() => setShowTabPopover(false)} className="text-slate-400 hover:text-slate-700">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <input
              type="number"
              step={0.5}
              min={marginsCm.left + 0.5}
              max={Number((widthCm - marginsCm.right - 0.2).toFixed(1))}
              value={manualCmInput}
              onChange={(e) => setManualCmInput(e.target.value)}
              className="w-16 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono"
            />
            <span className="text-[11px] text-slate-500">cm</span>
            <button
              type="button"
              onClick={addManualTabStop}
              className="ml-auto px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold"
            >
              + Đặt mốc
            </button>
          </div>

          <div className="grid grid-cols-5 gap-1">
            {TAB_ALIGN_ORDER.map((al) => (
              <button
                key={al}
                type="button"
                onClick={() => setTabAlign(al)}
                className={`py-1 rounded text-[11px] font-bold border ${
                  tabAlign === al
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
                title={getTabAlignLabel(al, lang)}
              >
                {getTabAlignSymbol(al)}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-4 gap-1">
            {(
              [
                { id: 'none', label: 'Trống' },
                { id: 'dots', label: '····' },
                { id: 'dashes', label: '----' },
                { id: 'underline', label: '____' },
              ] as const
            ).map((ld) => (
              <button
                key={ld.id}
                type="button"
                onClick={() => setTabLeader(ld.id)}
                className={`py-1 rounded text-[10px] font-mono font-semibold border ${
                  tabLeader === ld.id
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                {ld.label}
              </button>
            ))}
          </div>

          <div className="border-t border-slate-200 dark:border-slate-800 pt-2 max-h-36 overflow-y-auto space-y-1">
            {tabStops.length === 0 ? (
              <div className="text-[11px] text-slate-400 text-center py-2">
                {lang === 'vi'
                  ? 'Chưa đặt Tab nào. Bấm trực tiếp lên thước cm hoặc nhấn "+ Đặt mốc". Sau đó nhấn phím Tab khi gõ!'
                  : 'No tab stops yet. Click ruler or add one above.'}
              </div>
            ) : (
              tabStops.map((ts) => (
                <div
                  key={ts.id}
                  className="flex items-center justify-between px-2 py-1 rounded bg-slate-50 dark:bg-slate-800/70 text-[11px]"
                >
                  <span className="font-mono font-bold text-indigo-700 dark:text-indigo-300">
                    {getTabAlignSymbol(ts.align)} {ts.cm.toFixed(1)} cm
                  </span>
                  <span className="text-[10px] text-slate-500 font-mono">{getTabLeaderSymbol(ts.leader)}</span>
                  <button
                    type="button"
                    onClick={() => updateTabStops(tabStops.filter((item) => item.id !== ts.id))}
                    className="text-rose-500 hover:text-rose-700 font-semibold"
                  >
                    Xóa
                  </button>
                </div>
              ))
            )}
          </div>

          {tabStops.length > 0 && (
            <button
              type="button"
              onClick={() => updateTabStops([])}
              className="w-full py-1 rounded border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[11px] font-semibold"
            >
              {lang === 'vi' ? 'Xóa toàn bộ Tab Stops' : 'Clear All Tab Stops'}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 3. Compare Two Word Documents Modal (Word-level Diff Engine)
// ---------------------------------------------------------------------------
interface CompareDocsModalProps {
  lang: AppLanguage;
  currentTitle: string;
  currentHtml: string;
  wordDocs: OfficeDocument[];
  versions: DocumentVersion[];
  onInsertComparisonReport: (html: string) => void;
  onClose: () => void;
}

function diffWords(oldText: string, newText: string): { type: 'same' | 'add' | 'del'; text: string }[] {
  const a = oldText.split(/\s+/).filter(Boolean).slice(0, 600);
  const b = newText.split(/\s+/).filter(Boolean).slice(0, 600);
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
      else dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out: { type: 'same' | 'add' | 'del'; text: string }[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      out.push({ type: 'same', text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({ type: 'del', text: a[i++] });
    } else {
      out.push({ type: 'add', text: b[j++] });
    }
  }
  while (i < m) out.push({ type: 'del', text: a[i++] });
  while (j < n) out.push({ type: 'add', text: b[j++] });
  return out;
}

export const CompareDocsModal: React.FC<CompareDocsModalProps> = ({
  lang,
  currentTitle,
  currentHtml,
  wordDocs,
  versions,
  onInsertComparisonReport,
  onClose,
}) => {
  const [compareSource, setCompareSource] = useState<string>(
    versions[0]?.id ? `ver:${versions[0].id}` : wordDocs[0]?.id ? `doc:${wordDocs[0].id}` : 'custom'
  );
  const [customCompareText, setCustomCompareText] = useState('');

  const stripHtml = (h: string) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

  const baselineText = useMemo(() => {
    if (compareSource.startsWith('ver:')) {
      const v = versions.find((x) => `ver:${x.id}` === compareSource);
      return v ? stripHtml((v.payload as WordPayload).html || '') : '';
    }
    if (compareSource.startsWith('doc:')) {
      const d = wordDocs.find((x) => `doc:${x.id}` === compareSource);
      return d ? stripHtml((d.payload as WordPayload).html || '') : '';
    }
    return customCompareText.trim();
  }, [compareSource, versions, wordDocs, customCompareText]);

  const currentPlain = useMemo(() => stripHtml(currentHtml), [currentHtml]);
  const tokens = useMemo(() => diffWords(baselineText, currentPlain), [baselineText, currentPlain]);
  const addedCount = tokens.filter((x) => x.type === 'add').length;
  const deletedCount = tokens.filter((x) => x.type === 'del').length;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <FileDiff className="w-4 h-4 text-blue-600" />
            <span>{lang === 'vi' ? 'So sánh 2 phiên bản văn bản (Compare Documents)' : 'Compare Documents'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <div className="text-[11px] text-slate-500">Văn bản hiện tại (Bản mới)</div>
              <div className="font-semibold mt-0.5 truncate">{currentTitle}</div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                So sánh với bản gốc / phiên bản cũ:
              </label>
              <select
                value={compareSource}
                onChange={(e) => setCompareSource(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                {versions.map((v) => (
                  <option key={v.id} value={`ver:${v.id}`}>
                    Phiên bản: {v.label} ({new Date(v.createdAt).toLocaleTimeString('vi-VN')})
                  </option>
                ))}
                {wordDocs.map((d) => (
                  <option key={d.id} value={`doc:${d.id}`}>
                    Tài liệu: {d.title}
                  </option>
                ))}
                <option value="custom">Dán trực tiếp văn bản gốc để đối chiếu...</option>
              </select>
            </div>
          </div>

          {compareSource === 'custom' && (
            <textarea
              rows={4}
              value={customCompareText}
              onChange={(e) => setCustomCompareText(e.target.value)}
              placeholder="Dán nội dung bản hợp đồng / văn bản cũ vào đây để tô màu các điểm thay đổi..."
              className="w-full p-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          )}

          <div className="flex items-center gap-4 text-xs">
            <span className="px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 font-semibold">
              + {addedCount} từ thêm mới
            </span>
            <span className="px-2.5 py-1 rounded bg-red-50 text-red-700 font-semibold">
              - {deletedCount} từ bị xóa
            </span>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs leading-relaxed max-h-72 overflow-y-auto">
            {baselineText ? (
              tokens.map((tok, idx) =>
                tok.type === 'add' ? (
                  <ins key={idx} className="bg-emerald-100 text-emerald-800 underline px-0.5 mx-0.5 rounded">
                    {tok.text}
                  </ins>
                ) : tok.type === 'del' ? (
                  <del key={idx} className="bg-red-100 text-red-700 line-through px-0.5 mx-0.5 rounded">
                    {tok.text}
                  </del>
                ) : (
                  <span key={idx}> {tok.text} </span>
                )
              )
            ) : (
              <span className="text-slate-400">Chọn một phiên bản hoặc dán văn bản cũ để bắt đầu đối chiếu.</span>
            )}
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700">
            Đóng
          </button>
          <button
            type="button"
            disabled={!baselineText}
            onClick={() => {
              const report = `<div class="word-callout"><strong>BIÊN BẢN SO SÁNH THAY ĐỔI (+${addedCount} thêm / -${deletedCount} xóa)</strong><p>${tokens
                .map((tk) =>
                  tk.type === 'add'
                    ? `<ins class="track-ins">${tk.text}</ins>`
                    : tk.type === 'del'
                    ? `<del class="track-del">${tk.text}</del>`
                    : tk.text
                )
                .join(' ')}</p></div><p></p>`;
              onInsertComparisonReport(report);
              onClose();
            }}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50"
          >
            Chèn kết quả đối chiếu vào Word
          </button>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 4. SmartArt Org Chart / Process Flow & QR / VietQR Generator Modal
// ---------------------------------------------------------------------------
interface SmartArtQrModalProps {
  lang: AppLanguage;
  onInsertFloatingGraphic: (dataUrl: string, w: number, h: number) => void;
  onClose: () => void;
}

export const SmartArtQrModal: React.FC<SmartArtQrModalProps> = ({
  lang,
  onInsertFloatingGraphic,
  onClose,
}) => {
  const [tab, setTab] = useState<'smartart' | 'qr'>('smartart');
  const [diagramKind, setDiagramKind] = useState<'org' | 'process' | 'cycle'>('org');
  const [nodesText, setNodesText] = useState('Giám đốc Điều hành\nKhối Kinh doanh\nKhối Công nghệ\nKhối Tài chính');
  const [qrKind, setQrKind] = useState<'doc' | 'vietqr'>('vietqr');
  const [qrPayload, setQrPayload] = useState('https://vinaoffice.vn/verify/HD-2026-01');
  const [bankName, setBankName] = useState('VIETCOMBANK');
  const [bankAccount, setBankAccount] = useState('0071001234567');
  const [bankAmount, setBankAmount] = useState('25000000');
  const [bankMemo, setBankMemo] = useState('Thanh toan HD 2026');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Deterministic visual QR matrix encoder (21x21 v1 finder + timing + data payload hash)
  const drawQrCanvas = (ctx: CanvasRenderingContext2D, payload: string, isVietQr: boolean) => {
    const W = 340;
    const H = isVietQr ? 400 : 340;
    ctx.canvas.width = W;
    ctx.canvas.height = H;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = isVietQr ? '#1d4ed8' : '#0f172a';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, W - 16, H - 16);

    if (isVietQr) {
      ctx.fillStyle = '#1d4ed8';
      ctx.font = 'bold 18px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('VIETQR · CHUYỂN KHOẢN NHANH', W / 2, 38);
    }

    const size = 21;
    const cell = 10;
    const ox = Math.floor((W - size * cell) / 2);
    const oy = isVietQr ? 54 : 44;

    const drawFinder = (r0: number, c0: number) => {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          const border = r === 0 || r === 6 || c === 0 || c === 6;
          const center = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          ctx.fillStyle = border || center ? '#0f172a' : '#ffffff';
          ctx.fillRect(ox + (c0 + c) * cell, oy + (r0 + r) * cell, cell, cell);
        }
      }
    };

    // Deterministic bit stream from payload
    let hash = 2166136261;
    for (let i = 0; i < payload.length; i++) {
      hash ^= payload.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const inFinder =
          (r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8);
        if (inFinder) continue;
        const bit = ((hash ^ (r * 31 + c * 17 + payload.charCodeAt((r * size + c) % Math.max(1, payload.length)))) >>> 0) % 2 === 0;
        ctx.fillStyle = bit ? '#0f172a' : '#ffffff';
        ctx.fillRect(ox + c * cell, oy + r * cell, cell, cell);
      }
    }
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    if (isVietQr) {
      ctx.font = 'bold 14px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`${bankName} · STK: ${bankAccount}`, W / 2, oy + size * cell + 30);
      ctx.font = 'bold 16px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#dc2626';
      ctx.fillText(`${Number(bankAmount || 0).toLocaleString('vi-VN')} VNĐ`, W / 2, oy + size * cell + 56);
      ctx.font = '12px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#475569';
      ctx.fillText(`ND: ${bankMemo.slice(0, 32)}`, W / 2, oy + size * cell + 80);
    } else {
      ctx.font = 'bold 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('MÃ QR TRA CỨU TÀI LIỆU', W / 2, oy + size * cell + 28);
      ctx.font = '11px monospace';
      ctx.fillStyle = '#475569';
      ctx.fillText(payload.slice(0, 36), W / 2, oy + size * cell + 48);
    }
  };

  const drawSmartArtCanvas = (ctx: CanvasRenderingContext2D) => {
    const items = nodesText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 5);
    const W = 620;
    const H = 260;
    ctx.canvas.width = W;
    ctx.canvas.height = H;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    const palette = ['#1d4ed8', '#0284c7', '#059669', '#7c3aed', '#ea580c'];

    const drawBox = (x: number, y: number, w: number, h: number, color: string, label: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 10);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label.slice(0, 22), x + w / 2, y + h / 2);
    };

    if (diagramKind === 'org') {
      const root = items[0] || 'Ban Giám đốc';
      const children = items.slice(1);
      drawBox(W / 2 - 110, 26, 220, 54, palette[0], root);
      if (children.length > 0) {
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(W / 2, 80);
        ctx.lineTo(W / 2, 125);
        ctx.stroke();

        const boxW = Math.min(165, Math.floor((W - 40) / children.length) - 14);
        const totalW = children.length * boxW + (children.length - 1) * 14;
        const startX = (W - totalW) / 2;
        ctx.beginPath();
        ctx.moveTo(startX + boxW / 2, 125);
        ctx.lineTo(startX + totalW - boxW / 2, 125);
        ctx.stroke();

        children.forEach((lbl, idx) => {
          const bx = startX + idx * (boxW + 14);
          ctx.beginPath();
          ctx.moveTo(bx + boxW / 2, 125);
          ctx.lineTo(bx + boxW / 2, 155);
          ctx.stroke();
          drawBox(bx, 155, boxW, 56, palette[(idx + 1) % palette.length], lbl);
        });
      }
    } else if (diagramKind === 'process') {
      const count = Math.max(1, items.length);
      const boxW = Math.min(130, Math.floor((W - 40) / count) - 20);
      const totalW = count * boxW + (count - 1) * 24;
      const startX = (W - totalW) / 2;
      items.forEach((lbl, idx) => {
        const bx = startX + idx * (boxW + 24);
        drawBox(bx, 90, boxW, 74, palette[idx % palette.length], `${idx + 1}. ${lbl}`);
        if (idx < count - 1) {
          ctx.strokeStyle = '#64748b';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(bx + boxW + 4, 127);
          ctx.lineTo(bx + boxW + 18, 127);
          ctx.stroke();
        }
      });
    } else {
      const cx = W / 2;
      const cy = H / 2;
      const r = 82;
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      items.forEach((lbl, idx) => {
        const angle = (idx / Math.max(1, items.length)) * Math.PI * 2 - Math.PI / 2;
        const bx = cx + Math.cos(angle) * r - 66;
        const by = cy + Math.sin(angle) * r - 22;
        drawBox(bx, by, 132, 44, palette[idx % palette.length], lbl);
      });
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (tab === 'smartart') drawSmartArtCanvas(ctx);
    else drawQrCanvas(ctx, qrKind === 'vietqr' ? `${bankName}|${bankAccount}|${bankAmount}|${bankMemo}` : qrPayload, qrKind === 'vietqr');
  }, [tab, diagramKind, nodesText, qrKind, qrPayload, bankName, bankAccount, bankAmount, bankMemo]);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            {tab === 'smartart' ? <GitBranch className="w-4 h-4 text-blue-600" /> : <QrCode className="w-4 h-4 text-emerald-600" />}
            <span>{lang === 'vi' ? 'Chèn Sơ đồ SmartArt & Mã QR / VietQR' : 'Insert SmartArt & QR Code'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex border-b border-slate-200 dark:border-slate-800 px-4 pt-2 gap-2">
          <button
            type="button"
            onClick={() => setTab('smartart')}
            className={`px-3 py-2 text-xs font-semibold border-b-2 ${tab === 'smartart' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500'}`}
          >
            Sơ đồ SmartArt (Tổ chức / Quy trình)
          </button>
          <button
            type="button"
            onClick={() => setTab('qr')}
            className={`px-3 py-2 text-xs font-semibold border-b-2 ${tab === 'qr' ? 'border-emerald-600 text-emerald-600' : 'border-transparent text-slate-500'}`}
          >
            Mã QR Tài liệu & VietQR Thanh toán
          </button>
        </div>

        <div className="p-5 space-y-4">
          {tab === 'smartart' ? (
            <>
              <div className="flex gap-2">
                {(
                  [
                    { id: 'org', label: 'Sơ đồ Tổ chức' },
                    { id: 'process', label: 'Quy trình các bước' },
                    { id: 'cycle', label: 'Chu trình khép kín' },
                  ] as const
                ).map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => setDiagramKind(k.id)}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-lg border ${
                      diagramKind === k.id ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {k.label}
                  </button>
                ))}
              </div>
              <textarea
                rows={4}
                value={nodesText}
                onChange={(e) => setNodesText(e.target.value)}
                placeholder="Mỗi dòng là một nhánh/bước..."
                className="w-full p-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </>
          ) : (
            <div className="space-y-3">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setQrKind('vietqr')}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-lg border ${qrKind === 'vietqr' ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200 dark:border-slate-700'}`}
                >
                  Thẻ VietQR Chuyển khoản
                </button>
                <button
                  type="button"
                  onClick={() => setQrKind('doc')}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-lg border ${qrKind === 'doc' ? 'border-emerald-600 bg-emerald-50 text-emerald-700' : 'border-slate-200 dark:border-slate-700'}`}
                >
                  QR Link / Tra cứu Văn bản
                </button>
              </div>
              {qrKind === 'vietqr' ? (
                <div className="grid grid-cols-2 gap-2">
                  <input value={bankName} onChange={(e) => setBankName(e.target.value)} placeholder="Ngân hàng (VCB, MB, TCB...)" className="px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                  <input value={bankAccount} onChange={(e) => setBankAccount(e.target.value)} placeholder="Số tài khoản" className="px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                  <input value={bankAmount} onChange={(e) => setBankAmount(e.target.value)} placeholder="Số tiền (VNĐ)" className="px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                  <input value={bankMemo} onChange={(e) => setBankMemo(e.target.value)} placeholder="Nội dung CK" className="px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
              ) : (
                <input value={qrPayload} onChange={(e) => setQrPayload(e.target.value)} placeholder="Nhập URL hoặc mã văn bản..." className="w-full px-3 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              )}
            </div>
          )}

          <div className="flex justify-center p-3 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <canvas ref={canvasRef} className="max-h-56 w-auto rounded shadow-sm bg-white" />
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700">
              Hủy
            </button>
            <button
              type="button"
              onClick={() => {
                const url = canvasRef.current?.toDataURL('image/png');
                if (url) {
                  if (tab === 'smartart') onInsertFloatingGraphic(url, 460, 195);
                  else onInsertFloatingGraphic(url, 185, qrKind === 'vietqr' ? 218 : 185);
                }
                onClose();
              }}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white"
            >
              Chèn lên trang Word (có 8 tay nắm kéo thả)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 5. Live Excel-to-Word Embedded Table & Sync Helper
// ---------------------------------------------------------------------------
export function buildLiveExcelTableHtml(
  link: WordLiveExcelLink,
  excelDocs: OfficeDocument[]
): string | null {
  const doc = excelDocs.find((d) => d.id === link.excelDocId);
  if (!doc) return null;
  const payload = doc.payload as ExcelPayload;
  const sheet = payload.sheets.find((s) => s.id === link.sheetId) || payload.sheets[0];
  if (!sheet) return null;

  const parts = link.range.split(':');
  const s = parseCellRef(parts[0] || 'A1');
  const e = parseCellRef(parts[1] || 'F7');
  if (!s || !e) return null;

  const minR = Math.min(s.row, e.row);
  const maxR = Math.max(s.row, e.row);
  const minC = Math.min(s.col, e.col);
  const maxC = Math.max(s.col, e.col);

  let rowsHtml = '';
  for (let r = minR; r <= maxR; r++) {
    let colsHtml = '';
    for (let c = minC; c <= maxC; c++) {
      const addr = `${colIndexToLetter(c)}${r}`;
      const val = evaluateCell(addr, sheet.cells);
      const display =
        typeof val === 'number'
          ? Math.abs(val) >= 10000
            ? `${val.toLocaleString('vi-VN')} ₫`
            : val.toLocaleString('vi-VN')
          : String(val ?? '');
      const tag = r === minR ? 'th' : 'td';
      colsHtml += `<${tag}>${display.replace(/</g, '&lt;')}</${tag}>`;
    }
    rowsHtml += `<tr>${colsHtml}</tr>`;
  }

  return `<div class="word-excel-link" data-excel-link-id="${link.id}" style="margin:12px 0;padding:10px;border:1px solid #a7f3d0;background:#ecfdf5;border-radius:8px;">
    <div style="font-size:11px;font-weight:700;color:#047857;margin-bottom:6px;">
      Liên kết sống từ Excel: ${doc.title} (${sheet.name} · ${link.range}) — Cập nhật ${new Date().toLocaleTimeString('vi-VN')}
    </div>
    <table><tbody>${rowsHtml}</tbody></table>
  </div>`;
}

interface LiveExcelLinkModalProps {
  lang: AppLanguage;
  excelDocs: OfficeDocument[];
  onInsertLink: (link: WordLiveExcelLink, html: string) => void;
  onClose: () => void;
}

export const LiveExcelLinkModal: React.FC<LiveExcelLinkModalProps> = ({
  lang,
  excelDocs,
  onInsertLink,
  onClose,
}) => {
  const [selectedDocId, setSelectedDocId] = useState(excelDocs[0]?.id || '');
  const selectedDoc = excelDocs.find((d) => d.id === selectedDocId);
  const sheets = selectedDoc ? (selectedDoc.payload as ExcelPayload).sheets : [];
  const [sheetId, setSheetId] = useState(sheets[0]?.id || '');

  const detectSheetRange = (sheet?: { cells: Record<string, string> }) => {
    if (!sheet) return 'A1:F6';
    let maxR = 1;
    let maxC = 0;
    for (const k of Object.keys(sheet.cells)) {
      const p = parseCellRef(k);
      if (p) {
        maxR = Math.max(maxR, p.row);
        maxC = Math.max(maxC, p.col);
      }
    }
    return `A1:${colIndexToLetter(Math.min(10, Math.max(2, maxC)))}${Math.min(20, Math.max(4, maxR))}`;
  };

  const [range, setRange] = useState(() => detectSheetRange(sheets[0]));

  useEffect(() => {
    if (sheets[0] && !sheets.some((s) => s.id === sheetId)) {
      setSheetId(sheets[0].id);
      setRange(detectSheetRange(sheets[0]));
    }
  }, [selectedDocId, sheets, sheetId]);

  const activeSheetObj = sheets.find((s) => s.id === sheetId) || sheets[0];

  const previewHtml = useMemo(() => {
    if (!selectedDoc || !activeSheetObj) return '';
    return (
      buildLiveExcelTableHtml(
        {
          id: 'preview',
          excelDocId: selectedDoc.id,
          sheetId: activeSheetObj.id,
          range: range.trim() || 'A1:F6',
          title: selectedDoc.title,
          lastSyncedAt: Date.now(),
        },
        excelDocs
      ) || ''
    );
  }, [selectedDoc, activeSheetObj, range, excelDocs]);

  const insertSampleSpreadsheet = () => {
    const sampleLink: WordLiveExcelLink = {
      id: `xlk_sample_${Date.now()}`,
      excelDocId: 'sample',
      sheetId: 'sample',
      range: 'A1:E5',
      title: 'Bảng dự toán ngân sách mẫu',
      lastSyncedAt: Date.now(),
    };
    const sampleHtml = `<div class="word-excel-link" data-excel-link-id="${sampleLink.id}" style="margin:12px 0;padding:10px;border:1px solid #a7f3d0;background:#ecfdf5;border-radius:8px;">
      <div style="font-size:11px;font-weight:700;color:#047857;margin-bottom:6px;">Bảng tính nhúng (Mẫu Dự toán &amp; Doanh thu)</div>
      <table>
        <thead><tr><th>Hạng mục</th><th>Số lượng</th><th>Đơn giá (VNĐ)</th><th>Thành tiền (VNĐ)</th><th>Ghi chú</th></tr></thead>
        <tbody>
          <tr><td>Bản quyền phần mềm</td><td>20</td><td>1.200.000</td><td>24.000.000</td><td>Gói năm</td></tr>
          <tr><td>Hạ tầng Cloud &amp; Bảo mật</td><td>1</td><td>15.000.000</td><td>15.000.000</td><td>Backup 24/7</td></tr>
          <tr><td>Đào tạo &amp; Triển khai</td><td>2</td><td>4.500.000</td><td>9.000.000</td><td>Trực tiếp</td></tr>
          <tr><td><strong>TỔNG CỘNG</strong></td><td><strong>23</strong></td><td>&nbsp;</td><td><strong>48.000.000 ₫</strong></td><td>Đã gồm VAT</td></tr>
        </tbody>
      </table>
    </div><p><br/></p>`;
    onInsertLink(sampleLink, sampleHtml);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <Link2 className="w-4 h-4 text-emerald-600" />
            <span>{lang === 'vi' ? 'Nhúng Bảng Excel Sống vào Word' : 'Embed Live Excel Table'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs">
          {excelDocs.length === 0 ? (
            <div className="space-y-3">
              <p className="text-slate-600 dark:text-slate-300">
                Chưa có tệp Excel nào trong Workspace. Bạn có thể chèn ngay một bảng tính mẫu có sẵn hoặc tạo tệp Excel trước để liên kết đồng bộ.
              </p>
              <button
                type="button"
                onClick={insertSampleSpreadsheet}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              >
                Chèn bảng tính mẫu vào Word ngay
              </button>
            </div>
          ) : (
            <>
              <div>
                <label className="block font-semibold mb-1">Chọn tệp Excel nguồn</label>
                <select
                  value={selectedDocId}
                  onChange={(e) => setSelectedDocId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  {excelDocs.map((d) => (
                    <option key={d.id} value={d.id}>{d.title}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold mb-1">Trang tính (Sheet)</label>
                  <select
                    value={sheetId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSheetId(nextId);
                      const sh = sheets.find((s) => s.id === nextId);
                      if (sh) setRange(detectSheetRange(sh));
                    }}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    {sheets.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Vùng dữ liệu (VD: A1:F6)</label>
                  <input
                    value={range}
                    onChange={(e) => setRange(e.target.value.toUpperCase())}
                    placeholder="A1:F6"
                    className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
              </div>

              {previewHtml && (
                <div className="max-h-48 overflow-auto rounded-lg border border-slate-200 dark:border-slate-800 p-2 bg-white dark:bg-slate-950 word-editor-canvas text-[11px]">
                  <div dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(previewHtml) }} />
                </div>
              )}

              <p className="text-[11px] text-slate-500">
                Khi chỉnh số liệu bên Excel, bấm <strong>Đồng bộ Excel sống</strong> ở tab Bố cục để cập nhật bảng ngay lập tức!
              </p>
            </>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-between items-center gap-2">
          <button
            type="button"
            onClick={insertSampleSpreadsheet}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50"
          >
            + Chèn bảng tính mẫu nhanh
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700">Hủy</button>
            <button
              type="button"
              disabled={!selectedDoc}
              onClick={() => {
                if (!selectedDoc) return;
                const cleanRange = range.trim().toUpperCase().includes(':') ? range.trim().toUpperCase() : 'A1:F6';
                const link: WordLiveExcelLink = {
                  id: `xlk_${Date.now()}`,
                  excelDocId: selectedDoc.id,
                  sheetId: sheetId || sheets[0]?.id || '',
                  range: cleanRange,
                  title: selectedDoc.title,
                  lastSyncedAt: Date.now(),
                };
                const html = buildLiveExcelTableHtml(link, excelDocs);
                if (html) onInsertLink(link, `${html}<p><br/></p>`);
                onClose();
              }}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>Nhúng bảng sống</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 6. AI Legal Redline & Contract Risk Review Modal
// ---------------------------------------------------------------------------
interface LegalFinding {
  title: string;
  severity: 'high' | 'medium' | 'low';
  originalQuote: string;
  riskExplanation: string;
  suggestedRewrite: string;
}

interface LegalRedlineModalProps {
  lang: AppLanguage;
  docHtml: string;
  onApplyRewrite: (originalQuote: string, suggestedRewrite: string) => void;
  onSendToTrackChanges: (finding: LegalFinding) => void;
  onClose: () => void;
}

export const LegalRedlineModal: React.FC<LegalRedlineModalProps> = ({
  lang,
  docHtml,
  onApplyRewrite,
  onSendToTrackChanges,
  onClose,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ safetyScore: number; summary: string; findings: LegalFinding[] } | null>(null);

  const runAudit = async () => {
    setLoading(true);
    setError('');
    try {
      const data = localContractRedline(docHtml, lang === 'en' ? 'en' : 'vi');
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi phân tích hợp đồng');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runAudit();
  }, []);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <Scale className="w-4 h-4 text-rose-600" />
            <span>{lang === 'vi' ? 'AI Rà soát Rủi ro Hợp đồng & Pháp lý (Legal Redline)' : 'AI Legal Contract Redline'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {loading && (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-xs text-slate-500">
              <Loader2 className="w-7 h-7 animate-spin text-rose-600" />
              <span>AI Luật sư đang rà soát điều khoản, phạt vi phạm và rủi ro pháp lý...</span>
            </div>
          )}

          {error && (
            <div className="p-4 rounded-lg bg-red-50 text-red-700 text-xs flex items-center justify-between">
              <span>{error}</span>
              <button type="button" onClick={runAudit} className="px-3 py-1 rounded bg-red-600 text-white font-semibold">Thử lại</button>
            </div>
          )}

          {result && (
            <>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center gap-4">
                <div
                  className={`w-16 h-16 rounded-full flex flex-col items-center justify-center font-extrabold text-lg shrink-0 ${
                    result.safetyScore >= 75
                      ? 'bg-emerald-100 text-emerald-700'
                      : result.safetyScore >= 50
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-red-100 text-red-700'
                  }`}
                >
                  <span>{result.safetyScore}</span>
                  <span className="text-[9px] font-medium">/100</span>
                </div>
                <div className="text-xs space-y-1">
                  <div className="font-bold text-slate-900 dark:text-white">Đánh giá An toàn Pháp lý</div>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{result.summary}</p>
                </div>
              </div>

              <div className="space-y-3">
                {result.findings.map((f, i) => (
                  <div key={i} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-bold">
                        {f.severity === 'high' ? (
                          <ShieldAlert className="w-4 h-4 text-red-600" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-amber-500" />
                        )}
                        <span>{f.title}</span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          f.severity === 'high'
                            ? 'bg-red-100 text-red-700'
                            : f.severity === 'medium'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-blue-100 text-blue-700'
                        }`}
                      >
                        {f.severity === 'high' ? 'Rủi ro cao' : f.severity === 'medium' ? 'Trung bình' : 'Gợi ý'}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">{f.riskExplanation}</p>
                    {f.originalQuote && (
                      <div className="p-2 rounded bg-red-50/70 dark:bg-red-950/30 border border-red-100 dark:border-red-900 text-red-800 dark:text-red-300 line-through">
                        {f.originalQuote}
                      </div>
                    )}
                    <div className="p-2.5 rounded bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200">
                      <strong>Đề xuất sửa:</strong> {f.suggestedRewrite}
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onSendToTrackChanges(f)}
                        className="px-3 py-1.5 rounded-lg border border-blue-200 text-blue-700 hover:bg-blue-50 font-semibold"
                      >
                        Đưa vào Track Changes
                      </button>
                      <button
                        type="button"
                        onClick={() => onApplyRewrite(f.originalQuote, f.suggestedRewrite)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                      >
                        Áp dụng sửa ngay
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <button
            type="button"
            disabled={loading}
            onClick={runAudit}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Quét lại</span>
          </button>
          <button type="button" onClick={onClose} className="px-4 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold">
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 7. Track Changes Review Drawer
// ---------------------------------------------------------------------------
interface TrackChangesDrawerProps {
  lang: AppLanguage;
  enabled: boolean;
  changes: WordTrackedChange[];
  markupViewMode?: 'all' | 'final';
  onChangeMarkupViewMode?: (mode: 'all' | 'final') => void;
  onToggleEnabled: () => void;
  onAddProposedEdit: (originalText: string, newText: string, reason: string) => void;
  onAccept: (id: string) => void;
  onReject: (id: string) => void;
  onAcceptAll: () => void;
  onRejectAll?: () => void;
  onFocusChange?: (id: string) => void;
  onClose: () => void;
}

export const TrackChangesDrawer: React.FC<TrackChangesDrawerProps> = ({
  lang,
  enabled,
  changes,
  markupViewMode = 'all',
  onChangeMarkupViewMode,
  onToggleEnabled,
  onAddProposedEdit,
  onAccept,
  onReject,
  onAcceptAll,
  onRejectAll,
  onFocusChange,
  onClose,
}) => {
  const [orig, setOrig] = useState('');
  const [nextTxt, setNextTxt] = useState('');
  const [reason, setReason] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'resolved'>('all');
  const pending = changes.filter((c) => c.status === 'pending');
  const pendingIns = pending.filter((c) => c.kind === 'insert' || (c.kind === 'redline' && c.newText)).length;
  const pendingDel = pending.filter((c) => c.kind === 'delete' || (c.kind === 'redline' && c.originalText)).length;
  const filtered = changes.filter((c) => {
    if (statusFilter === 'pending') return c.status === 'pending';
    if (statusFilter === 'resolved') return c.status !== 'pending';
    return true;
  });

  return (
    <aside className="no-print w-full sm:w-88 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col shrink-0 z-20">
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-bold">
          <Sparkles className="w-4 h-4 text-rose-600" />
          <span>{lang === 'vi' ? 'Theo dõi Sửa đổi (Track Changes)' : 'Track Changes'}</span>
          {pending.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
              {pending.length}
            </span>
          )}
        </div>
        <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onToggleEnabled}
            className={`px-3 py-1.5 rounded-lg font-semibold text-xs transition ${
              enabled
                ? 'bg-rose-600 text-white shadow-sm shadow-rose-500/30'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {enabled
              ? lang === 'vi' ? '● Đang ghi nhận trực tiếp' : '● Recording live'
              : lang === 'vi' ? 'Bật Theo dõi Sửa đổi' : 'Enable Track Changes'}
          </button>

          {onChangeMarkupViewMode && (
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => onChangeMarkupViewMode('all')}
                className={`px-2 py-1 rounded-md text-[10px] font-semibold transition ${
                  markupViewMode === 'all'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {lang === 'vi' ? 'Đánh dấu' : 'Markup'}
              </button>
              <button
                type="button"
                onClick={() => onChangeMarkupViewMode('final')}
                className={`px-2 py-1 rounded-md text-[10px] font-semibold transition ${
                  markupViewMode === 'final'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {lang === 'vi' ? 'Bản sạch' : 'Final'}
              </button>
            </div>
          )}
        </div>

        {enabled && (
          <div className="px-2.5 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 text-[11px] text-rose-700 dark:text-rose-200 leading-relaxed">
            {lang === 'vi'
              ? 'Gõ trực tiếp trên văn bản: chữ thêm mới hiện màu xanh gạch chân, bấm Backspace/Delete sẽ gạch đỏ chữ bị xóa.'
              : 'Type directly in the document: additions appear underlined in green, deletions appear struck through in red.'}
          </div>
        )}

        {pending.length > 0 && (
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold">
              <span className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                +{pendingIns} Thêm
              </span>
              <span className="px-1.5 py-0.5 rounded bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800">
                −{pendingDel} Xóa
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onAcceptAll}
                className="flex items-center gap-1 text-[11px] font-semibold text-emerald-600 hover:underline"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>{lang === 'vi' ? 'Chấp nhận hết' : 'Accept all'}</span>
              </button>
              {onRejectAll && (
                <button
                  type="button"
                  onClick={onRejectAll}
                  className="flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:underline"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>{lang === 'vi' ? 'Từ chối hết' : 'Reject all'}</span>
                </button>
              )}
            </div>
          </div>
        )}

        <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1.5">
          <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            {lang === 'vi' ? 'Đề xuất sửa câu (Redline nhanh)' : 'Propose edit (Redline)'}
          </div>
          <input value={orig} onChange={(e) => setOrig(e.target.value)} placeholder="Đoạn chữ cần thay (để trống nếu chèn mới)..." className="w-full px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
          <input value={nextTxt} onChange={(e) => setNextTxt(e.target.value)} placeholder="Nội dung thay thế / bổ sung..." className="w-full px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Lý do chỉnh sửa..." className="w-full px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
          <button
            type="button"
            disabled={!nextTxt.trim() && !orig.trim()}
            onClick={() => {
              onAddProposedEdit(orig.trim(), nextTxt.trim(), reason.trim());
              setOrig('');
              setNextTxt('');
              setReason('');
            }}
            className="w-full py-1.5 rounded bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50"
          >
            {lang === 'vi' ? 'Ghi nhận thay đổi (Track)' : 'Record tracked change'}
          </button>
        </div>

        <div className="flex items-center gap-1">
          {([
            ['all', `Tất cả (${changes.length})`],
            ['pending', `Chờ duyệt (${pending.length})`],
            ['resolved', `Đã xử lý (${changes.length - pending.length})`],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`flex-1 py-1 rounded-md text-[10px] font-semibold transition ${
                statusFilter === key
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5 text-xs">
        {filtered.length === 0 ? (
          <p className="text-center text-slate-400 py-8">
            {lang === 'vi' ? 'Chưa có thay đổi nào trong mục này.' : 'No tracked changes here.'}
          </p>
        ) : (
          filtered.map((c) => (
            <div
              key={c.id}
              onClick={() => onFocusChange?.(c.id)}
              className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 space-y-1.5 cursor-pointer hover:border-blue-400 dark:hover:border-blue-500 transition"
              title={lang === 'vi' ? 'Bấm để nhảy tới vị trí sửa đổi trong văn bản' : 'Click to jump to change in document'}
            >
              <div className="flex items-center justify-between text-[10px] text-slate-500">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`px-1.5 py-0.5 rounded font-bold uppercase ${
                      c.kind === 'insert'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                        : c.kind === 'delete'
                        ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                        : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                    }`}
                  >
                    {c.kind === 'insert' ? 'Thêm' : c.kind === 'delete' ? 'Xóa' : 'Sửa'}
                  </span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">{c.author}</span>
                </div>
                <span>{new Date(c.timestamp).toLocaleTimeString('vi-VN')}</span>
              </div>
              {c.originalText && (
                <div className="text-red-700 dark:text-red-300 line-through bg-red-50 dark:bg-red-950/50 px-1.5 py-0.5 rounded break-words">
                  {c.originalText}
                </div>
              )}
              {c.newText && (
                <div className="text-emerald-800 dark:text-emerald-300 underline bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.5 rounded break-words">
                  {c.newText}
                </div>
              )}
              {c.reason && <div className="text-[11px] text-slate-500 italic">{c.reason}</div>}
              {c.status === 'pending' ? (
                <div className="flex gap-1.5 pt-1" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => onAccept(c.id)}
                    className="flex-1 flex items-center justify-center gap-1 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                  >
                    <Check className="w-3 h-3" />
                    <span>Chấp nhận</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onReject(c.id)}
                    className="flex-1 flex items-center justify-center gap-1 py-1 rounded bg-slate-200 dark:bg-slate-800 hover:bg-red-100 hover:text-red-700 font-semibold"
                  >
                    <XCircle className="w-3 h-3" />
                    <span>Từ chối</span>
                  </button>
                </div>
              ) : (
                <div className={`text-[10px] font-bold uppercase ${c.status === 'accepted' ? 'text-emerald-600' : 'text-slate-400'}`}>
                  {c.status === 'accepted' ? 'Đã chấp nhận' : 'Đã từ chối'}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </aside>
  );
};
