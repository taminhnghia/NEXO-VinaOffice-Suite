import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Columns2,
  Download,
  FileDiff,
  Focus,
  Pause,
  Pin,
  Play,
  Plus,
  QrCode,
  RotateCcw,
  ShieldCheck,
  StickyNote,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import type { AppLanguage, OfficeDocument, WordPayload, WordStickyNote } from '../types';
import { buildVerificationQrDataUrl } from '../utils/vietnameseTextUtils';

// ---------------------------------------------------------------------------
// 1. Digital Signature + Official Company Stamp + Verification QR -> PDF Modal
// ---------------------------------------------------------------------------
interface DigitalSignQrPdfModalProps {
  lang: AppLanguage;
  docTitle: string;
  docHtml: string;
  onAttachSignQrBlock: (blockHtml: string, alsoExportPdf: boolean) => void;
  onClose: () => void;
}

export const DigitalSignQrPdfModal: React.FC<DigitalSignQrPdfModalProps> = ({
  lang,
  docTitle,
  docHtml,
  onAttachSignQrBlock,
  onClose,
}) => {
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [hasStroke, setHasStroke] = useState(false);
  const [signerName, setSignerName] = useState('Nguyễn Minh Tuấn');
  const [signerTitle, setSignerTitle] = useState('GIÁM ĐỐC ĐIỀU HÀNH');
  const [orgName, setOrgName] = useState('CÔNG TY CỔ PHẦN VINAOFFICE');
  const [docCode, setDocCode] = useState(`CV-${new Date().getFullYear()}-018`);
  const [stampStyle, setStampStyle] = useState<'round' | 'rect' | 'none'>('round');

  const nowStamp = useMemo(() => new Date().toLocaleString('vi-VN'), []);
  const qr = useMemo(
    () => buildVerificationQrDataUrl(`${docTitle}|${docCode}|${signerName}|${orgName}|${docHtml.slice(0, 300)}`),
    [docTitle, docCode, signerName, orgName, docHtml]
  );

  const startDraw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    drawingRef.current = true;
    setHasStroke(true);
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
  };

  const drawMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !sigCanvasRef.current) return;
    const ctx = sigCanvasRef.current.getContext('2d');
    if (!ctx) return;
    const rect = sigCanvasRef.current.getBoundingClientRect();
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  };

  const stopDraw = () => {
    drawingRef.current = false;
  };

  const clearCanvas = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
  };

  const buildStampSvgDataUrl = () => {
    if (stampStyle === 'none') return '';
    if (stampStyle === 'round') {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
        <circle cx="64" cy="64" r="58" fill="none" stroke="#dc2626" stroke-width="3.5"/>
        <circle cx="64" cy="64" r="50" fill="none" stroke="#dc2626" stroke-width="1.2" stroke-dasharray="3 2"/>
        <text x="64" y="44" text-anchor="middle" fill="#dc2626" font-size="9" font-weight="700" font-family="Arial">${orgName.slice(0, 22)}</text>
        <text x="64" y="67" text-anchor="middle" fill="#dc2626" font-size="11" font-weight="800" font-family="Arial">ĐÃ KÝ SỐ</text>
        <text x="64" y="84" text-anchor="middle" fill="#dc2626" font-size="8.5" font-weight="700" font-family="Arial">${docCode}</text>
      </svg>`;
      return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="170" height="68" viewBox="0 0 170 68">
      <rect x="3" y="3" width="164" height="62" rx="6" fill="none" stroke="#dc2626" stroke-width="3"/>
      <text x="85" y="25" text-anchor="middle" fill="#dc2626" font-size="11" font-weight="800" font-family="Arial">XÁC THỰC KÝ SỐ</text>
      <text x="85" y="42" text-anchor="middle" fill="#dc2626" font-size="8.5" font-weight="700" font-family="Arial">${orgName.slice(0, 26)}</text>
      <text x="85" y="56" text-anchor="middle" fill="#dc2626" font-size="8" font-family="Arial">${nowStamp}</text>
    </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  };

  const handleConfirm = (alsoExportPdf: boolean) => {
    const sigImg = hasStroke && sigCanvasRef.current ? sigCanvasRef.current.toDataURL('image/png') : '';
    const stampImg = buildStampSvgDataUrl();

    const blockHtml = `
<table style="width:100%;table-layout:fixed;margin-top:18px;border:1px solid #cbd5e1;background:#f8fafc;">
  <colgroup><col style="width:52%"/><col style="width:48%"/></colgroup>
  <tbody>
    <tr>
      <td style="border:none;padding:12px;vertical-align:middle;">
        <div style="display:flex;align-items:center;gap:10px;">
          <img src="${qr.dataUrl}" alt="QR Xác thực" style="width:82px;height:82px;border:1px solid #e2e8f0;background:#fff;padding:2px;"/>
          <div style="font-size:11px;line-height:1.45;color:#1e293b;">
            <strong style="color:#0f172a;font-size:12px;">CHỨNG THỰC KÝ SỐ CÔNG VĂN</strong><br/>
            Mã xác thực: <strong>${qr.verifyCode}</strong><br/>
            Số hiệu: <strong>${docCode}</strong><br/>
            Đơn vị: ${orgName}<br/>
            Thời gian ký: ${nowStamp}
          </div>
        </div>
      </td>
      <td style="border:none;padding:12px;text-align:center;vertical-align:middle;">
        <strong style="font-size:12px;color:#0f172a;">${signerTitle.toUpperCase()}</strong><br/>
        <div style="display:flex;align-items:center;justify-content:center;gap:8px;min-height:70px;margin:4px 0;">
          ${stampImg ? `<img src="${stampImg}" alt="Mộc dấu" style="height:68px;width:auto;opacity:0.92;"/>` : ''}
          ${sigImg ? `<img src="${sigImg}" alt="Chữ ký số" style="height:56px;width:auto;"/>` : '<span style="font-style:italic;color:#1d4ed8;">(Đã ký điện tử)</span>'}
        </div>
        <strong style="font-size:12px;color:#0f172a;">${signerName}</strong>
      </td>
    </tr>
  </tbody>
</table>
<p></p>`;

    onAttachSignQrBlock(blockHtml, alsoExportPdf);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>{lang === 'vi' ? 'Trình Ký số, Đóng mộc & Mã QR Xác thực Công văn (Xuất PDF)' : 'Digital Sign, Stamp & QR Verification'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">Đơn vị phát hành</label>
              <input value={orgName} onChange={(e) => setOrgName(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">Số hiệu văn bản</label>
              <input value={docCode} onChange={(e) => setDocCode(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono" />
            </div>
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">Họ tên người ký</label>
              <input value={signerName} onChange={(e) => setSignerName(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">Chức danh</label>
              <input value={signerTitle} onChange={(e) => setSignerTitle(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
            <div className="sm:col-span-2 space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="font-medium text-slate-600 dark:text-slate-300">Ký tên trực tiếp bằng chuột / cảm ứng:</label>
                <button type="button" onClick={clearCanvas} className="text-[11px] text-rose-600 hover:underline">
                  Xóa nét ký
                </button>
              </div>
              <canvas
                ref={sigCanvasRef}
                width={380}
                height={110}
                onMouseDown={startDraw}
                onMouseMove={drawMove}
                onMouseUp={stopDraw}
                onMouseLeave={stopDraw}
                className="w-full h-[110px] rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-700 bg-white cursor-crosshair"
              />
              <div className="flex items-center gap-2 pt-1">
                <span className="font-medium text-slate-600 dark:text-slate-300">Kiểu mộc dấu:</span>
                {[
                  { id: 'round', label: 'Dấu tròn đỏ' },
                  { id: 'rect', label: 'Dấu vuông Ký số' },
                  { id: 'none', label: 'Không đóng dấu' },
                ].map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStampStyle(s.id as 'round' | 'rect' | 'none')}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] ${
                      stampStyle === s.id
                        ? 'bg-red-600 text-white border-red-600'
                        : 'border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 flex flex-col items-center text-center gap-1.5">
              <QrCode className="w-3.5 h-3.5 text-blue-600" />
              <img src={qr.dataUrl} alt="QR preview" className="w-24 h-24 rounded border border-slate-200 bg-white p-1" />
              <div className="font-mono font-bold text-slate-800 dark:text-slate-200">{qr.verifyCode}</div>
              <div className="text-[10px] text-slate-500">Mã xác thực tự động theo nội dung</div>
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={() => handleConfirm(false)}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
            <span>Gắn Khối Ký số + QR vào văn bản</span>
          </button>
          <button
            type="button"
            onClick={() => handleConfirm(true)}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Gắn Ký số + QR &amp; Xuất PDF ngay</span>
          </button>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 2. Side-by-Side Sync-Scroll Document Compare Modal
// ---------------------------------------------------------------------------
interface SideBySideSyncCompareModalProps {
  lang: AppLanguage;
  currentTitle: string;
  currentHtml: string;
  otherWordDocs: OfficeDocument[];
  onClose: () => void;
}

export const SideBySideSyncCompareModal: React.FC<SideBySideSyncCompareModalProps> = ({
  lang,
  currentTitle,
  currentHtml,
  otherWordDocs,
  onClose,
}) => {
  const htmlToLines = (html: string) => {
    const tmp = document.createElement('div');
    tmp.innerHTML = html
      .replace(/<\/(p|div|h1|h2|h3|h4|li|tr)>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n');
    return (tmp.textContent || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
  };

  const leftLines = useMemo(() => htmlToLines(currentHtml), [currentHtml]);
  const [rightSourceId, setRightSourceId] = useState<string>(otherWordDocs[0]?.id || 'paste');
  const [pastedRight, setPastedRight] = useState('');
  const [onlyDiffs, setOnlyDiffs] = useState(false);
  const [syncScroll, setSyncScroll] = useState(true);

  const leftPaneRef = useRef<HTMLDivElement | null>(null);
  const rightPaneRef = useRef<HTMLDivElement | null>(null);
  const syncingRef = useRef(false);

  const rightLines = useMemo(() => {
    if (rightSourceId === 'paste') {
      return pastedRight
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
    }
    const found = otherWordDocs.find((d) => d.id === rightSourceId);
    if (!found) return [];
    return htmlToLines((found.payload as WordPayload).html || '');
  }, [rightSourceId, pastedRight, otherWordDocs]);

  const diffRows = useMemo(() => {
    const maxLen = Math.max(leftLines.length, rightLines.length);
    const rightSet = new Set(rightLines);
    const leftSet = new Set(leftLines);
    const rows: {
      idx: number;
      left: string;
      right: string;
      status: 'same' | 'modified' | 'added' | 'removed';
    }[] = [];
    for (let i = 0; i < maxLen; i++) {
      const l = leftLines[i] || '';
      const r = rightLines[i] || '';
      if (l === r) {
        rows.push({ idx: i + 1, left: l, right: r, status: 'same' });
      } else if (!l && r) {
        rows.push({ idx: i + 1, left: '', right: r, status: 'added' });
      } else if (l && !r) {
        rows.push({ idx: i + 1, left: l, right: '', status: 'removed' });
      } else if (!rightSet.has(l) && !leftSet.has(r)) {
        rows.push({ idx: i + 1, left: l, right: r, status: 'modified' });
      } else {
        rows.push({ idx: i + 1, left: l, right: r, status: 'modified' });
      }
    }
    return rows;
  }, [leftLines, rightLines]);

  const visibleRows = onlyDiffs ? diffRows.filter((r) => r.status !== 'same') : diffRows;
  const diffCount = diffRows.filter((r) => r.status !== 'same').length;

  const handleScroll = (source: 'left' | 'right') => {
    if (!syncScroll || syncingRef.current) return;
    const srcEl = source === 'left' ? leftPaneRef.current : rightPaneRef.current;
    const dstEl = source === 'left' ? rightPaneRef.current : leftPaneRef.current;
    if (!srcEl || !dstEl) return;
    syncingRef.current = true;
    dstEl.scrollTop = srcEl.scrollTop;
    requestAnimationFrame(() => {
      syncingRef.current = false;
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-6xl h-[88vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
            <Columns2 className="w-4 h-4 text-blue-600" />
            <span>{lang === 'vi' ? 'So sánh 2 Văn bản Song song (Side-by-Side Sync Scroll)' : 'Side-by-Side Sync Compare'}</span>
            <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[11px] font-mono">
              {diffCount} dòng khác biệt
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={rightSourceId}
              onChange={(e) => setRightSourceId(e.target.value)}
              className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              {otherWordDocs.map((d) => (
                <option key={d.id} value={d.id}>
                  Đối chiếu với: {d.title}
                </option>
              ))}
              <option value="paste">Dán văn bản đối chiếu thủ công...</option>
            </select>
            <label className="flex items-center gap-1 cursor-pointer">
              <input type="checkbox" checked={syncScroll} onChange={(e) => setSyncScroll(e.target.checked)} />
              <span>Cuộn đồng bộ</span>
            </label>
            <label className="flex items-center gap-1 cursor-pointer">
              <input type="checkbox" checked={onlyDiffs} onChange={(e) => setOnlyDiffs(e.target.checked)} />
              <span>Chỉ hiện dòng khác</span>
            </label>
            <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {rightSourceId === 'paste' && (
          <div className="px-4 py-2 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800">
            <textarea
              rows={3}
              value={pastedRight}
              onChange={(e) => setPastedRight(e.target.value)}
              placeholder="Dán nội dung phiên bản văn bản thứ 2 vào đây để đối chiếu song song từng dòng..."
              className="w-full p-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
        )}

        <div className="flex-1 min-h-0 grid grid-cols-2 divide-x divide-slate-200 dark:divide-slate-800 overflow-hidden text-xs">
          {/* Left Pane */}
          <div className="flex flex-col min-h-0">
            <div className="px-3 py-2 bg-slate-100 dark:bg-slate-800 font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <FileDiff className="w-3.5 h-3.5 text-rose-600" /> Bản gốc đang mở: {currentTitle}
            </div>
            <div
              ref={leftPaneRef}
              onScroll={() => handleScroll('left')}
              className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60"
            >
              {visibleRows.map((r) => (
                <div
                  key={`l-${r.idx}`}
                  className={`px-3 py-2 flex gap-2 min-h-[34px] ${
                    r.status === 'removed' || r.status === 'modified'
                      ? 'bg-rose-50 dark:bg-rose-950/35 text-rose-900 dark:text-rose-200'
                      : ''
                  }`}
                >
                  <span className="w-7 text-right font-mono text-[10px] text-slate-400 shrink-0">{r.idx}</span>
                  <span className={r.status === 'removed' ? 'line-through' : ''}>{r.left || '—'}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right Pane */}
          <div className="flex flex-col min-h-0">
            <div className="px-3 py-2 bg-slate-100 dark:bg-slate-800 font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <FileDiff className="w-3.5 h-3.5 text-emerald-600" /> Văn bản đối chiếu
            </div>
            <div
              ref={rightPaneRef}
              onScroll={() => handleScroll('right')}
              className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60"
            >
              {visibleRows.map((r) => (
                <div
                  key={`r-${r.idx}`}
                  className={`px-3 py-2 flex gap-2 min-h-[34px] ${
                    r.status === 'added' || r.status === 'modified'
                      ? 'bg-emerald-50 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-200'
                      : ''
                  }`}
                >
                  <span className="w-7 text-right font-mono text-[10px] text-slate-400 shrink-0">{r.idx}</span>
                  <span>{r.right || '—'}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 3. Sticky Notes Drawer (4-color margin notes saved with document)
// ---------------------------------------------------------------------------
interface StickyNotesDrawerProps {
  lang: AppLanguage;
  notes: WordStickyNote[];
  onChangeNotes: (next: WordStickyNote[]) => void;
  onClose: () => void;
}

const NOTE_BG: Record<WordStickyNote['color'], string> = {
  yellow: 'bg-amber-100/90 border-amber-300 text-amber-950',
  pink: 'bg-rose-100/90 border-rose-300 text-rose-950',
  blue: 'bg-sky-100/90 border-sky-300 text-sky-950',
  green: 'bg-emerald-100/90 border-emerald-300 text-emerald-950',
};

export const StickyNotesDrawer: React.FC<StickyNotesDrawerProps> = ({
  lang,
  notes,
  onChangeNotes,
  onClose,
}) => {
  const [draft, setDraft] = useState('');
  const [color, setColor] = useState<WordStickyNote['color']>('yellow');

  const addNote = () => {
    if (!draft.trim()) return;
    const item: WordStickyNote = {
      id: `sn_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      text: draft.trim(),
      color,
      pinned: false,
      createdAt: Date.now(),
    };
    onChangeNotes([item, ...notes]);
    setDraft('');
  };

  const sorted = [...notes].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));

  return (
    <div className="no-print w-72 shrink-0 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col h-full">
      <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
          <StickyNote className="w-3.5 h-3.5 text-amber-500" />
          {lang === 'vi' ? `Ghi chú dán (${notes.length})` : `Sticky Notes (${notes.length})`}
        </span>
        <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2 text-xs">
        <textarea
          rows={3}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Ghi nhanh ý tưởng, việc cần kiểm tra lại..."
          className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
        />
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            {(['yellow', 'pink', 'blue', 'green'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={`w-4 h-4 rounded-full border-2 ${
                  color === c ? 'border-slate-900 dark:border-white scale-110' : 'border-transparent'
                } ${
                  c === 'yellow' ? 'bg-amber-300' : c === 'pink' ? 'bg-rose-300' : c === 'blue' ? 'bg-sky-300' : 'bg-emerald-300'
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={addNote}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-semibold"
          >
            <Plus className="w-3 h-3" /> Dán ghi chú
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5 text-xs">
        {sorted.length === 0 ? (
          <div className="text-center py-8 text-slate-400">Chưa có ghi chú dán nào cho tài liệu này.</div>
        ) : (
          sorted.map((n) => (
            <div key={n.id} className={`p-2.5 rounded-lg border shadow-xs space-y-1.5 ${NOTE_BG[n.color]}`}>
              <div className="flex items-center justify-between text-[10px] opacity-75">
                <span>{new Date(n.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeNotes(notes.map((it) => (it.id === n.id ? { ...it, pinned: !it.pinned } : it)))
                    }
                    title="Ghim lên đầu"
                    className={`p-0.5 rounded ${n.pinned ? 'bg-black/15 font-bold' : 'hover:bg-black/10'}`}
                  >
                    <Pin className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeNotes(notes.filter((it) => it.id !== n.id))}
                    className="p-0.5 rounded hover:bg-black/10"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <textarea
                rows={3}
                value={n.text}
                onChange={(e) =>
                  onChangeNotes(notes.map((it) => (it.id === n.id ? { ...it, text: e.target.value } : it)))
                }
                className="w-full bg-transparent outline-none resize-none text-xs leading-relaxed"
              />
            </div>
          ))
        )}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 4. Pomodoro Focus Timer + Deep Writing Focus Mode Floating Bar
// ---------------------------------------------------------------------------
interface PomodoroFocusBarProps {
  lang: AppLanguage;
  focusMode: boolean;
  onToggleFocusMode: () => void;
  onClose: () => void;
}

export const PomodoroFocusBar: React.FC<PomodoroFocusBarProps> = ({
  lang,
  focusMode,
  onToggleFocusMode,
  onClose,
}) => {
  const [phase, setPhase] = useState<'work' | 'break'>('work');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          const nextPhase = phase === 'work' ? 'break' : 'work';
          setPhase(nextPhase);
          return nextPhase === 'work' ? 25 * 60 : 5 * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, phase]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="no-print fixed bottom-12 right-5 z-40 flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-900/95 text-white border border-slate-700 shadow-2xl text-xs">
      <Timer className={`w-4 h-4 ${phase === 'work' ? 'text-rose-400' : 'text-emerald-400'}`} />
      <span className="font-mono font-bold text-sm tracking-wider">{mins}:{secs}</span>
      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
        {phase === 'work' ? 'Tập trung' : 'Nghỉ 5p'}
      </span>
      <button
        type="button"
        onClick={() => setRunning((v) => !v)}
        className="p-1 rounded bg-blue-600 hover:bg-blue-700"
        title={running ? 'Tạm dừng' : 'Bắt đầu'}
      >
        {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
      </button>
      <button
        type="button"
        onClick={() => {
          setRunning(false);
          setSecondsLeft(phase === 'work' ? 25 * 60 : 5 * 60);
        }}
        className="p-1 rounded bg-slate-800 hover:bg-slate-700"
        title="Đặt lại"
      >
        <RotateCcw className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => {
          setRunning(false);
          const next = phase === 'work' ? 'break' : 'work';
          setPhase(next);
          setSecondsLeft(next === 'work' ? 25 * 60 : 5 * 60);
        }}
        className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[10px]"
      >
        {phase === 'work' ? '5p nghỉ' : '25p viết'}
      </button>
      <button
        type="button"
        onClick={onToggleFocusMode}
        className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium ${
          focusMode ? 'bg-emerald-600 text-white' : 'bg-slate-800 hover:bg-slate-700'
        }`}
      >
        <Focus className="w-3 h-3" />
        <span>{focusMode ? (lang === 'vi' ? 'Thoát Focus' : 'Exit Focus') : 'Focus Mode'}</span>
      </button>
      <button type="button" onClick={onClose} className="p-0.5 text-slate-400 hover:text-white">
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
