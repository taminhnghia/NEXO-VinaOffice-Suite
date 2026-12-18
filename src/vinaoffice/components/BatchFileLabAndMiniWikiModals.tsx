import { sanitizeDocumentHtml } from '../utils/sanitizeHtml';
import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileStack,
  Globe,
  Layers,
  Lock,
  Scissors,
  Shield,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { degrees, PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { AppLanguage, OfficeDocument, WordPayload } from '../types';

function downloadBytes(bytes: Uint8Array, filename: string, mime = 'application/pdf') {
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function downloadTextFile(text: string, filename: string, mime = 'text/html;charset=utf-8') {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

// ---------------------------------------------------------------------------
// 1. Batch File Lab Modal — Xử lý Tệp Hàng loạt 0đ tại máy (Ghép / Tách / Watermark)
// ---------------------------------------------------------------------------
interface QueuedBatchFile {
  id: string;
  file: File;
  kind: 'pdf' | 'image';
  sizeKb: number;
}

function parsePageRanges(expr: string, totalPages: number): number[] {
  const result: number[] = [];
  const parts = expr
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const part of parts) {
    if (part.includes('-')) {
      const [aStr, bStr] = part.split('-');
      const a = Math.max(1, Number(aStr) || 1);
      const b = Math.min(totalPages, Number(bStr) || totalPages);
      for (let i = a; i <= b; i++) result.push(i - 1);
    } else {
      const idx = Number(part);
      if (idx >= 1 && idx <= totalPages) result.push(idx - 1);
    }
  }
  return Array.from(new Set(result));
}

export const BatchFileLabModal: React.FC<{
  lang: AppLanguage;
  onClose: () => void;
}> = ({ lang, onClose }) => {
  const isVi = lang === 'vi';
  const [tab, setTab] = useState<'merge' | 'split' | 'watermark'>('merge');
  const [files, setFiles] = useState<QueuedBatchFile[]>([]);
  const [splitRange, setSplitRange] = useState('1-3');
  const [watermarkText, setWatermarkText] = useState('BAO MAT · CHI XEM · VINAOFFICE');
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.18);
  const [outputPrefix, setOutputPrefix] = useState('HoSo_VinaOffice');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const addFiles = (fileList: FileList | null) => {
    if (!fileList) return;
    const incoming: QueuedBatchFile[] = [];
    Array.from(fileList).forEach((f) => {
      const isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
      const isImg = /^image\/(png|jpeg|jpg|webp)$/i.test(f.type) || /\.(png|jpe?g|webp)$/i.test(f.name);
      if (isPdf || isImg) {
        incoming.push({
          id: `bf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          file: f,
          kind: isPdf ? 'pdf' : 'image',
          sizeKb: Math.max(1, Math.round(f.size / 1024)),
        });
      }
    });
    if (incoming.length > 0) {
      setFiles((prev) => [...prev, ...incoming]);
      setStatusMsg(isVi ? `Đã thêm ${incoming.length} tệp vào hàng đợi xử lý.` : `Added ${incoming.length} files.`);
    }
  };

  const moveFile = (index: number, delta: -1 | 1) => {
    setFiles((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  };

  const handleRunBatch = async () => {
    if (files.length === 0) return;
    setBusy(true);
    setStatusMsg('');
    try {
      if (tab === 'merge') {
        const merged = await PDFDocument.create();
        for (const item of files) {
          const buf = await item.file.arrayBuffer();
          if (item.kind === 'pdf') {
            const src = await PDFDocument.load(buf);
            const copied = await merged.copyPages(src, src.getPageIndices());
            copied.forEach((p) => merged.addPage(p));
          } else {
            const isPng = item.file.type.includes('png') || /\.png$/i.test(item.file.name);
            const img = isPng ? await merged.embedPng(buf) : await merged.embedJpg(buf);
            const page = merged.addPage([595.28, 841.89]);
            const scale = Math.min(535 / img.width, 780 / img.height, 1);
            const w = img.width * scale;
            const h = img.height * scale;
            page.drawImage(img, {
              x: (595.28 - w) / 2,
              y: (841.89 - h) / 2,
              width: w,
              height: h,
            });
          }
        }
        const out = await merged.save({ useObjectStreams: true });
        downloadBytes(out, `${outputPrefix || 'VinaOffice_Merged'}_${files.length}files.pdf`);
        setStatusMsg(
          isVi
            ? `Đã ghép thành công ${files.length} tệp thành 1 tệp PDF (${merged.getPageCount()} trang)!`
            : `Merged ${files.length} files into 1 PDF (${merged.getPageCount()} pages)!`
        );
      } else if (tab === 'split') {
        const firstPdf = files.find((f) => f.kind === 'pdf');
        if (!firstPdf) {
          setStatusMsg('Vui lòng nạp ít nhất 1 tệp PDF để tách trang.');
          return;
        }
        const src = await PDFDocument.load(await firstPdf.file.arrayBuffer());
        const total = src.getPageCount();
        const indices = parsePageRanges(splitRange, total);
        if (indices.length === 0) {
          setStatusMsg(`Phạm vi trang không hợp lệ (tệp có ${total} trang). Ví dụ: 1-3, 5`);
          return;
        }
        const outDoc = await PDFDocument.create();
        const copied = await outDoc.copyPages(src, indices);
        copied.forEach((p) => outDoc.addPage(p));
        const out = await outDoc.save({ useObjectStreams: true });
        downloadBytes(out, `${outputPrefix || 'TachTrang'}_${splitRange.replace(/\s+/g, '')}.pdf`);
        setStatusMsg(`Đã tách thành công ${indices.length}/${total} trang và tải xuống PDF!`);
      } else if (tab === 'watermark') {
        const pdfItems = files.filter((f) => f.kind === 'pdf');
        if (pdfItems.length === 0) {
          setStatusMsg('Vui lòng nạp ít nhất 1 tệp PDF để đóng Watermark bảo mật.');
          return;
        }
        const safeAsciiText = watermarkText
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/đ/g, 'd')
          .replace(/Đ/g, 'D')
          .replace(/[^\x20-\x7E]/g, ' ');
        for (const item of pdfItems) {
          const doc = await PDFDocument.load(await item.file.arrayBuffer());
          const font = await doc.embedFont(StandardFonts.HelveticaBold);
          for (const page of doc.getPages()) {
            const { width, height } = page.getSize();
            page.drawText(safeAsciiText || 'CONFIDENTIAL', {
              x: width * 0.14,
              y: height * 0.42,
              size: 32,
              font,
              color: rgb(0.82, 0.12, 0.18),
              opacity: watermarkOpacity,
              rotate: degrees(34),
            });
          }
          const out = await doc.save({ useObjectStreams: true });
          const base = item.file.name.replace(/\.pdf$/i, '');
          downloadBytes(out, `${base}_Watermark.pdf`);
        }
        setStatusMsg(`Đã đóng Watermark bảo mật hàng loạt cho ${pdfItems.length} tệp PDF!`);
      }
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Lỗi xử lý hàng loạt.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[90vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Layers className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Xử lý Tệp Hàng loạt (Ghép · Tách · Watermark PDF · 0đ)' : 'Batch File Lab (Merge · Split · Watermark)'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isVi
                  ? 'Nạp cùng lúc nhiều PDF & ảnh PNG/JPG — chạy hoàn toàn cục bộ tại trình duyệt, không tải tài liệu mật lên máy chủ'
                  : 'Process multiple PDFs and images locally on-device with zero cloud upload'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800">
            {(
              [
                { id: 'merge', label: 'Ghép nhiều PDF & Ảnh', icon: FileStack },
                { id: 'split', label: 'Tách trang PDF', icon: Scissors },
                { id: 'watermark', label: 'Watermark hàng loạt', icon: Shield },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  tab === t.id
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <t.icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500">Tên tệp xuất:</span>
            <input
              value={outputPrefix}
              onChange={(e) => setOutputPrefix(e.target.value)}
              className="w-40 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          <label className="block p-5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-500 bg-slate-50/60 dark:bg-slate-950 cursor-pointer text-center space-y-1.5 transition-colors">
            <Upload className="w-6 h-6 text-indigo-600 mx-auto" />
            <div className="font-semibold text-slate-800 dark:text-slate-200">
              Chọn nhiều tệp PDF, PNG hoặc JPG cùng lúc
            </div>
            <div className="text-[11px] text-slate-500">Có thể sắp xếp thứ tự trên/dưới trước khi ghép hoặc đóng dấu</div>
            <input
              type="file"
              multiple
              accept="application/pdf,image/png,image/jpeg,.pdf,.png,.jpg,.jpeg"
              onChange={(e) => addFiles(e.target.files)}
              className="hidden"
            />
          </label>

          {tab === 'split' && (
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-3">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Nhập các trang cần tách ra:</span>
              <input
                value={splitRange}
                onChange={(e) => setSplitRange(e.target.value)}
                placeholder="Ví dụ: 1-3, 5, 8-10"
                className="w-56 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
              <span className="text-[11px] text-slate-500">Áp dụng cho tệp PDF đầu tiên trong danh sách bên dưới</span>
            </div>
          )}

          {tab === 'watermark' && (
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
              <div className="sm:col-span-2 space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">Nội dung Watermark chéo trang</label>
                <input
                  value={watermarkText}
                  onChange={(e) => setWatermarkText(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-semibold"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">Độ đậm ({Math.round(watermarkOpacity * 100)}%)</label>
                <input
                  type="range"
                  min={0.08}
                  max={0.45}
                  step={0.02}
                  value={watermarkOpacity}
                  onChange={(e) => setWatermarkOpacity(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>
            </div>
          )}

          {files.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Hàng đợi xử lý ({files.length} tệp)
                </span>
                <button type="button" onClick={() => setFiles([])} className="text-[11px] text-red-600 hover:underline">
                  Xóa tất cả
                </button>
              </div>
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {files.map((item, idx) => (
                  <div key={item.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white dark:bg-slate-900">
                    <div className="min-w-0 flex items-center gap-2.5">
                      <span className="font-mono text-slate-400 w-5">{idx + 1}.</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">{item.file.name}</span>
                      <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                        {item.kind.toUpperCase()} · {item.sizeKb} KB
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveFile(idx, -1)}
                        disabled={idx === 0}
                        className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveFile(idx, 1)}
                        disabled={idx === files.length - 1}
                        className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setFiles((prev) => prev.filter((f) => f.id !== item.id))}
                        className="p-1 rounded text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {statusMsg && (
            <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-950">
          <span className="text-xs text-slate-500">Tốc độ xử lý tức thì · Miễn phí 0đ không giới hạn số tệp</span>
          <button
            type="button"
            disabled={files.length === 0 || busy}
            onClick={handleRunBatch}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>
              {busy
                ? 'Đang xử lý...'
                : tab === 'merge'
                ? 'Ghép & Tải PDF ngay'
                : tab === 'split'
                ? 'Tách trang & Tải PDF'
                : 'Đóng Watermark & Tải tất cả'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 2. Mini Wiki & Publish to Web Modal — Xuất bản Tài liệu thành Trang Web Độc lập
// ---------------------------------------------------------------------------
export const MiniWikiPublishModal: React.FC<{
  lang: AppLanguage;
  allDocs: OfficeDocument[];
  onClose: () => void;
}> = ({ lang, allDocs, onClose }) => {
  const isVi = lang === 'vi';
  const wordDocs = useMemo(() => allDocs.filter((d) => d.type === 'word'), [allDocs]);
  const [selectedDocId, setSelectedDocId] = useState(wordDocs[0]?.id || '');
  const [siteTitle, setSiteTitle] = useState('');
  const [subtitle, setSubtitle] = useState('Cẩm nang tài liệu nội bộ · Xuất bản bởi VinaOffice');
  const [theme, setTheme] = useState<'corporate' | 'minimal' | 'dark_docs'>('corporate');
  const [passwordGate, setPasswordGate] = useState('');
  const [copiedMsg, setCopiedMsg] = useState('');

  const selectedDoc = wordDocs.find((d) => d.id === selectedDocId);
  const resolvedTitle = siteTitle.trim() || selectedDoc?.title || 'Cẩm nang Doanh nghiệp VinaOffice';

  const pages = useMemo(() => {
    if (!selectedDoc) {
      return [{ id: 'p1', title: 'Giới thiệu chung', html: '<h1>Tài liệu xuất bản</h1><p>Chọn một tài liệu VinaDoc để tạo trang Web Mini Wiki.</p>' }];
    }
    const wp = selectedDoc.payload as WordPayload;
    if (wp.docTabs && wp.docTabs.length > 0) {
      return wp.docTabs.map((tb) => ({
        id: tb.id,
        title: tb.title,
        html: tb.html || '<p></p>',
      }));
    }
    return [{ id: 'main', title: selectedDoc.title, html: wp.html || '<p></p>' }];
  }, [selectedDoc]);

  const [previewIdx, setPreviewIdx] = useState(0);

  const buildStandaloneHtml = () => {
    const isDark = theme === 'dark_docs';
    const accent = theme === 'corporate' ? '#2563eb' : theme === 'minimal' ? '#0f172a' : '#38bdf8';
    const bg = isDark ? '#0f172a' : '#ffffff';
    const surface = isDark ? '#1e293b' : '#f8fafc';
    const fg = isDark ? '#f1f5f9' : '#0f172a';
    const border = isDark ? '#334155' : '#e2e8f0';
    const pagesJson = JSON.stringify(pages).replace(/<\/script>/gi, '<\\/script>');
    const safePwd = passwordGate.trim();

    return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${resolvedTitle.replace(/</g, '&lt;')}</title>
<style>
  *{box-sizing:border-box} body{margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:${bg};color:${fg};line-height:1.7}
  .shell{display:grid;grid-template-columns:260px 1fr;min-height:100vh}
  aside{background:${surface};border-right:1px solid ${border};padding:22px 16px;position:sticky;top:0;height:100vh;overflow:auto}
  .brand{font-weight:800;font-size:15px;margin-bottom:4px;color:${accent}}
  .sub{font-size:12px;opacity:.7;margin-bottom:16px}
  .search{width:100%;padding:8px 10px;border-radius:8px;border:1px solid ${border};background:${bg};color:${fg};font-size:12.5px;margin-bottom:14px}
  .nav-btn{display:block;width:100%;text-align:left;padding:8px 10px;margin-bottom:4px;border:none;border-radius:8px;background:transparent;color:${fg};cursor:pointer;font-size:13px;font-weight:500}
  .nav-btn.active,.nav-btn:hover{background:${accent};color:#fff}
  main{max-width:860px;margin:0 auto;padding:40px 32px 80px;width:100%}
  main h1,main h2,main h3{line-height:1.3;margin-top:1.4em}
  main table{width:100%;border-collapse:collapse;margin:16px 0}
  main td,main th{border:1px solid ${border};padding:8px}
  .gate{position:fixed;inset:0;background:${bg};display:flex;align-items:center;justify-content:center;z-index:50;padding:20px}
  .gate-card{max-width:360px;width:100%;padding:28px;border-radius:16px;border:1px solid ${border};background:${surface};text-align:center}
  .gate input{width:100%;padding:10px;border-radius:8px;border:1px solid ${border};margin:12px 0;font-size:14px}
  .gate button{width:100%;padding:10px;border-radius:8px;border:none;background:${accent};color:#fff;font-weight:700;cursor:pointer}
  @media(max-width:820px){.shell{grid-template-columns:1fr}aside{position:static;height:auto;border-right:none;border-bottom:1px solid ${border}}main{padding:24px 18px}}
</style>
</head>
<body>
${
  safePwd
    ? `<div id="gate" class="gate"><div class="gate-card"><h3>Tài liệu được bảo vệ mật khẩu</h3><p style="font-size:13px;opacity:.75">${resolvedTitle.replace(/</g, '&lt;')}</p><input id="pwd" type="password" placeholder="Nhập mật khẩu để xem"/><button onclick="unlock()">Mở tài liệu</button><div id="err" style="color:#dc2626;font-size:12px;margin-top:8px"></div></div></div>`
    : ''
}
<div class="shell">
  <aside>
    <div class="brand">${resolvedTitle.replace(/</g, '&lt;')}</div>
    <div class="sub">${subtitle.replace(/</g, '&lt;')}</div>
    <input id="q" class="search" placeholder="Tìm nhanh trong tài liệu..." oninput="renderNav()"/>
    <div id="nav"></div>
  </aside>
  <main id="content"></main>
</div>
<script>
const PAGES=${pagesJson};
let active=0;
function renderNav(){
  const q=(document.getElementById('q').value||'').toLowerCase();
  const nav=document.getElementById('nav');
  nav.innerHTML='';
  PAGES.forEach((p,i)=>{
    if(q && !p.title.toLowerCase().includes(q) && !p.html.toLowerCase().includes(q)) return;
    const b=document.createElement('button');
    b.className='nav-btn'+(i===active?' active':'');
    b.textContent=p.title;
    b.onclick=()=>{active=i;renderNav();renderPage();};
    nav.appendChild(b);
  });
}
function renderPage(){
  document.getElementById('content').innerHTML=PAGES[active]?PAGES[active].html:'';
}
function unlock(){
  const v=document.getElementById('pwd').value;
  if(v===${JSON.stringify(safePwd)}){document.getElementById('gate').remove();}
  else{document.getElementById('err').textContent='Mật khẩu chưa đúng!';}
}
renderNav();renderPage();
</script>
</body>
</html>`;
  };

  const handleDownloadWikiHtml = () => {
    const html = buildStandaloneHtml();
    const safeName = resolvedTitle.replace(/[^a-zA-Z0-9\u00C0-\u024F\u1E00-\u1EFF_-]+/g, '_').slice(0, 48);
    downloadTextFile(html, `${safeName}_MiniWiki.html`);
    setCopiedMsg('Đã xuất bản tệp Trang Web Mini Wiki (.html) độc lập — mở ngay trên mọi trình duyệt!');
    setTimeout(() => setCopiedMsg(''), 4000);
  };

  const handleCopyEmbedHtml = () => {
    navigator.clipboard?.writeText(buildStandaloneHtml()).catch(() => {});
    setCopiedMsg('Đã sao chép toàn bộ mã HTML Trang Web vào bộ nhớ tạm!');
    setTimeout(() => setCopiedMsg(''), 3500);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-5xl max-h-[92vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-cyan-50 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
              <Globe className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Xuất bản Tài liệu thành Trang Web & Mini Wiki Độc lập' : 'Publish Document to Standalone Mini Wiki'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isVi
                  ? 'Biến VinaDoc nhiều Sub-Tab thành trang cẩm nang, hồ sơ năng lực hoặc báo giá Web có mục lục, tìm kiếm & mật khẩu bảo vệ'
                  : 'Turn multi-tab VinaDocs into an interactive searchable HTML mini wiki with optional password protection'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
          {/* Config (5 cols) */}
          <div className="lg:col-span-5 space-y-3.5">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-500">Chọn tài liệu VinaDoc nguồn</label>
              <select
                value={selectedDocId}
                onChange={(e) => {
                  setSelectedDocId(e.target.value);
                  setPreviewIdx(0);
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {wordDocs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-500">Tiêu đề Trang Web / Mini Wiki</label>
              <input
                value={siteTitle}
                onChange={(e) => setSiteTitle(e.target.value)}
                placeholder={selectedDoc?.title || 'Cẩm nang Doanh nghiệp'}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-500">Dòng mô tả ngắn dưới tiêu đề</label>
              <input
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-slate-500">Phong cách giao diện trang Web</label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'corporate', label: 'Doanh nghiệp' },
                    { id: 'minimal', label: 'Tối giản' },
                    { id: 'dark_docs', label: 'Nền tối Tech' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTheme(t.id)}
                    className={`py-2 rounded-lg border text-xs font-semibold ${
                      theme === t.id
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                <Lock className="w-3 h-3" />
                <span>Đặt mật khẩu xem trang (Để trống nếu công khai)</span>
              </label>
              <input
                value={passwordGate}
                onChange={(e) => setPasswordGate(e.target.value)}
                placeholder="Ví dụ: vina2026"
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>

            {copiedMsg && (
              <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{copiedMsg}</span>
              </div>
            )}
          </div>

          {/* Live Web Preview (7 cols) */}
          <div className="lg:col-span-7 flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden min-h-[340px]">
            <div className="px-3.5 py-2 bg-slate-100 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <Eye className="w-3.5 h-3.5 text-cyan-600" />
                <span>Xem trước trực tiếp Mini Wiki ({pages.length} trang/tab)</span>
              </div>
              {passwordGate.trim() && (
                <span className="text-[11px] font-semibold text-amber-600">Có khóa mật khẩu</span>
              )}
            </div>
            <div
              className={`flex-1 grid grid-cols-12 ${
                theme === 'dark_docs' ? 'bg-slate-900 text-slate-100' : 'bg-white text-slate-900'
              }`}
            >
              <div
                className={`col-span-4 p-3 border-r space-y-1.5 ${
                  theme === 'dark_docs' ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="font-bold text-xs text-blue-600 dark:text-sky-400 leading-snug">{resolvedTitle}</div>
                <div className="text-[10.5px] opacity-70 pb-2">{subtitle}</div>
                {pages.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPreviewIdx(idx)}
                    className={`w-full text-left px-2 py-1.5 rounded text-[11px] font-medium truncate ${
                      previewIdx === idx
                        ? 'bg-blue-600 text-white'
                        : 'hover:bg-slate-200/60 dark:hover:bg-slate-800'
                    }`}
                  >
                    {p.title}
                  </button>
                ))}
              </div>
              <div
                className="col-span-8 p-4 overflow-y-auto max-h-[340px] prose prose-sm max-w-none"
                dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(pages[previewIdx]?.html || '') }}
              />
            </div>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-950">
          <span className="text-xs text-slate-500">Tệp .HTML duy nhất gọn nhẹ — gửi qua Zalo/Email là mở xem được ngay</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyEmbedHtml}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 text-xs font-semibold"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Chép mã HTML</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadWikiHtml}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Tải Trang Web Mini Wiki (.html)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
