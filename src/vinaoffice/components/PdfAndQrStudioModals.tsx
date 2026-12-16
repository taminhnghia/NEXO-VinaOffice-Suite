import React, { useEffect, useState } from 'react';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  ArrowDown,
  ArrowUp,
  Barcode,
  Download,
  FileStack,
  Image as ImageIcon,
  Loader2,
  QrCode,
  RotateCw,
  Scissors,
  Stamp,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AppLanguage } from '../types';
import { numberToVietnameseWords, removeVietnameseDiacritics } from '../utils/vietnameseTextUtils';
import {
  VN_BANKS,
  buildVietQrPayload,
  renderCode39BarcodeDataUrl,
  renderQrPngDataUrl,
} from '../utils/vietQrAndBarcode';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function parsePageRanges(spec: string, maxPages: number): number[] {
  const result: number[] = [];
  const parts = spec.split(/[,;]+/).map((p) => p.trim()).filter(Boolean);
  for (const part of parts) {
    const dash = part.match(/^(\d+)\s*-\s*(\d+)$/);
    if (dash) {
      const a = Math.max(1, Math.min(maxPages, Number(dash[1])));
      const b = Math.max(1, Math.min(maxPages, Number(dash[2])));
      const step = a <= b ? 1 : -1;
      for (let i = a; step > 0 ? i <= b : i >= b; i += step) {
        result.push(i - 1);
      }
    } else if (/^\d+$/.test(part)) {
      const idx = Number(part);
      if (idx >= 1 && idx <= maxPages) result.push(idx - 1);
    }
  }
  return Array.from(new Set(result));
}

// ===========================================================================
// 1. All-in-One PDF Studio (Merge · Split/Rotate · Watermark · PDF -> PNG/Word)
// ===========================================================================
export const PdfStudioModal: React.FC<{
  lang: AppLanguage;
  onInsertHtml?: (html: string) => void;
  onClose: () => void;
}> = ({ lang, onInsertHtml, onClose }) => {
  const [tab, setTab] = useState<'merge' | 'split' | 'watermark' | 'to_png'>('merge');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  // Merge state
  const [mergeFiles, setMergeFiles] = useState<Array<{ id: string; name: string; bytes: Uint8Array; pages: number }>>([]);

  // Single PDF state (for Split, Watermark, PDF->PNG)
  const [singleName, setSingleName] = useState('');
  const [singleBytes, setSingleBytes] = useState<Uint8Array | null>(null);
  const [singlePages, setSinglePages] = useState(0);

  // Split & Rotate
  const [pageRange, setPageRange] = useState('1-2');
  const [rotateDeg, setRotateDeg] = useState<0 | 90 | 180 | 270>(0);

  // Watermark
  const [wmText, setWmText] = useState('BAN NHAP - NOI BO');
  const [wmOpacity, setWmOpacity] = useState(0.22);
  const [wmSize, setWmSize] = useState(44);

  // PDF -> PNG previews
  const [renderedPngs, setRenderedPngs] = useState<Array<{ page: number; dataUrl: string }>>([]);

  const handleAddMergeFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError('');
    setBusy(true);
    try {
      const added: Array<{ id: string; name: string; bytes: Uint8Array; pages: number }> = [];
      for (const file of Array.from(fileList)) {
        const buf = await file.arrayBuffer();
        const bytes = new Uint8Array(buf);
        const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
        added.push({
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          bytes,
          pages: doc.getPageCount(),
        });
      }
      setMergeFiles((prev) => [...prev, ...added]);
    } catch {
      setError('Không thể đọc một trong các tệp PDF tải lên.');
    } finally {
      setBusy(false);
    }
  };

  const handleSelectSinglePdf = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setStatus('');
    setRenderedPngs([]);
    setBusy(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const count = doc.getPageCount();
      setSingleName(file.name);
      setSingleBytes(bytes);
      setSinglePages(count);
      setPageRange(count > 1 ? `1-${Math.min(count, 3)}` : '1');
    } catch {
      setError('Không thể đọc tệp PDF này. Vui lòng chọn PDF hợp lệ.');
    } finally {
      setBusy(false);
    }
  };

  const runMerge = async () => {
    if (mergeFiles.length < 2) return;
    setBusy(true);
    setError('');
    try {
      const out = await PDFDocument.create();
      for (const item of mergeFiles) {
        const src = await PDFDocument.load(item.bytes, { ignoreEncryption: true });
        const copied = await out.copyPages(src, src.getPageIndices());
        copied.forEach((p) => out.addPage(p));
      }
      const outBytes = await out.save();
      triggerDownload(new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' }), `Gop_${mergeFiles.length}_PDF.pdf`);
      setStatus(`Đã gộp ${mergeFiles.length} tệp PDF (${out.getPageCount()} trang) và tải xuống thành công!`);
    } catch {
      setError('Lỗi khi gộp tệp PDF.');
    } finally {
      setBusy(false);
    }
  };

  const runSplitRotate = async () => {
    if (!singleBytes) return;
    setBusy(true);
    setError('');
    try {
      const src = await PDFDocument.load(singleBytes, { ignoreEncryption: true });
      const indices = parsePageRanges(pageRange, src.getPageCount());
      if (indices.length === 0) {
        setError('Khoảng trang không hợp lệ (ví dụ: 1-3, 5).');
        setBusy(false);
        return;
      }
      const out = await PDFDocument.create();
      const pages = await out.copyPages(src, indices);
      pages.forEach((p) => {
        if (rotateDeg !== 0) {
          p.setRotation(degrees((p.getRotation().angle + rotateDeg) % 360));
        }
        out.addPage(p);
      });
      const outBytes = await out.save();
      triggerDownload(
        new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' }),
        `${singleName.replace(/\.pdf$/i, '')}_tach_${indices.length}trang.pdf`
      );
      setStatus(`Đã tách ${indices.length} trang${rotateDeg ? ` (xoay ${rotateDeg}°)` : ''} và tải xuống!`);
    } catch {
      setError('Lỗi khi tách / xoay trang PDF.');
    } finally {
      setBusy(false);
    }
  };

  const runWatermark = async () => {
    if (!singleBytes) return;
    setBusy(true);
    setError('');
    try {
      const doc = await PDFDocument.load(singleBytes, { ignoreEncryption: true });
      const font = await doc.embedFont(StandardFonts.HelveticaBold);
      const safeLabel = removeVietnameseDiacritics(wmText || 'NOI BO').toUpperCase();
      for (const page of doc.getPages()) {
        const { width, height } = page.getSize();
        const textWidth = font.widthOfTextAtSize(safeLabel, wmSize);
        page.drawText(safeLabel, {
          x: Math.max(24, (width - textWidth * 0.7) / 2),
          y: height * 0.42,
          size: wmSize,
          font,
          color: rgb(0.82, 0.14, 0.14),
          opacity: wmOpacity,
          rotate: degrees(38),
        });
      }
      const outBytes = await doc.save();
      triggerDownload(
        new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' }),
        `${singleName.replace(/\.pdf$/i, '')}_watermark.pdf`
      );
      setStatus(`Đã đóng dấu "${safeLabel}" lên toàn bộ ${doc.getPageCount()} trang PDF!`);
    } catch {
      setError('Lỗi khi đóng dấu Watermark PDF.');
    } finally {
      setBusy(false);
    }
  };

  const runPdfToPng = async () => {
    if (!singleBytes) return;
    setBusy(true);
    setError('');
    setRenderedPngs([]);
    try {
      const pdf = await pdfjsLib.getDocument({ data: singleBytes.slice() }).promise;
      const limit = Math.min(pdf.numPages, 6);
      const imgs: Array<{ page: number; dataUrl: string }> = [];
      for (let i = 1; i <= limit; i++) {
        const page = await pdf.getPage(i);
        const vp = page.getViewport({ scale: 1.5 });
        const canvas = document.createElement('canvas');
        canvas.width = vp.width;
        canvas.height = vp.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
          imgs.push({ page: i, dataUrl: canvas.toDataURL('image/png') });
        }
      }
      setRenderedPngs(imgs);
      setStatus(`Đã chuyển ${imgs.length}/${pdf.numPages} trang PDF thành ảnh PNG sắc nét!`);
    } catch {
      setError('Không thể render trang PDF thành ảnh PNG.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
            <FileStack className="w-4 h-4 text-rose-600" />
            <span>{lang === 'vi' ? 'PDF Studio Đa năng — Gộp · Tách · Xoay · Đóng dấu · PDF → Ảnh (100% Nội bộ)' : 'Offline PDF Studio'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 flex flex-wrap gap-1.5 text-xs">
          {[
            { id: 'merge', label: 'Gộp nhiều PDF', icon: FileStack },
            { id: 'split', label: 'Tách & Xoay trang', icon: Scissors },
            { id: 'watermark', label: 'Đóng dấu Watermark', icon: Stamp },
            { id: 'to_png', label: 'PDF → Ảnh PNG / Word', icon: ImageIcon },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id as typeof tab);
                  setStatus('');
                  setError('');
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold ${
                  tab === t.id
                    ? 'bg-rose-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4 text-xs">
          {tab === 'merge' && (
            <div className="space-y-3">
              <label className="flex items-center justify-center gap-2 p-5 rounded-xl border-2 border-dashed border-rose-300 dark:border-rose-900 bg-rose-50/40 dark:bg-rose-950/20 cursor-pointer hover:bg-rose-50">
                <Upload className="w-4 h-4 text-rose-600" />
                <span className="font-semibold text-rose-700 dark:text-rose-300">Chọn nhiều tệp .PDF để gộp thành 1 tệp duy nhất</span>
                <input type="file" accept="application/pdf" multiple className="hidden" onChange={(e) => handleAddMergeFiles(e.target.files)} />
              </label>

              {mergeFiles.length > 0 && (
                <div className="space-y-1.5">
                  {mergeFiles.map((f, idx) => (
                    <div key={f.id} className="flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                      <span className="font-medium truncate">
                        {idx + 1}. {f.name} <span className="text-slate-400">({f.pages} trang)</span>
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() =>
                            setMergeFiles((prev) => {
                              const copy = [...prev];
                              [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                              return copy;
                            })
                          }
                          className="p-1 hover:bg-slate-200 rounded disabled:opacity-30"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === mergeFiles.length - 1}
                          onClick={() =>
                            setMergeFiles((prev) => {
                              const copy = [...prev];
                              [copy[idx + 1], copy[idx]] = [copy[idx], copy[idx + 1]];
                              return copy;
                            })
                          }
                          className="p-1 hover:bg-slate-200 rounded disabled:opacity-30"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setMergeFiles((prev) => prev.filter((x) => x.id !== f.id))}
                          className="p-1 text-red-500 hover:bg-red-50 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    disabled={mergeFiles.length < 2 || busy}
                    onClick={runMerge}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold disabled:opacity-50"
                  >
                    {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                    Gộp {mergeFiles.length} file PDF &amp; Tải xuống
                  </button>
                </div>
              )}
            </div>
          )}

          {tab !== 'merge' && (
            <div className="space-y-4">
              <label className="flex items-center justify-center gap-2 p-4 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-rose-500 bg-slate-50 dark:bg-slate-950 cursor-pointer">
                <Upload className="w-4 h-4 text-rose-600" />
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {singleName ? `Đã chọn: ${singleName} (${singlePages} trang)` : 'Chọn tệp .PDF cần xử lý'}
                </span>
                <input type="file" accept="application/pdf" className="hidden" onChange={(e) => handleSelectSinglePdf(e.target.files?.[0])} />
              </label>

              {tab === 'split' && singleBytes && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Chọn khoảng trang muốn trích (1–{singlePages}):</label>
                    <input
                      value={pageRange}
                      onChange={(e) => setPageRange(e.target.value)}
                      placeholder="VD: 1-3, 5"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Xoay trang thêm:</label>
                    <div className="flex gap-1.5">
                      {([0, 90, 180, 270] as const).map((deg) => (
                        <button
                          key={deg}
                          type="button"
                          onClick={() => setRotateDeg(deg)}
                          className={`flex items-center gap-1 px-2.5 py-2 rounded-lg border font-medium ${
                            rotateDeg === deg ? 'bg-rose-600 text-white border-rose-600' : 'border-slate-300 dark:border-slate-700'
                          }`}
                        >
                          <RotateCw className="w-3 h-3" /> {deg}°
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={runSplitRotate}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold"
                    >
                      {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Scissors className="w-3.5 h-3.5" />}
                      Tách &amp; Tải file PDF mới
                    </button>
                  </div>
                </div>
              )}

              {tab === 'watermark' && singleBytes && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block font-semibold mb-1">Chữ Watermark chéo (tự chuyển không dấu chuẩn PDF):</label>
                      <input
                        value={wmText}
                        onChange={(e) => setWmText(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Cỡ chữ: {wmSize}pt | Mờ: {Math.round(wmOpacity * 100)}%</label>
                      <input type="range" min={20} max={72} value={wmSize} onChange={(e) => setWmSize(Number(e.target.value))} className="w-full" />
                      <input type="range" min={0.08} max={0.5} step={0.02} value={wmOpacity} onChange={(e) => setWmOpacity(Number(e.target.value))} className="w-full" />
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={runWatermark}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold"
                  >
                    {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Stamp className="w-3.5 h-3.5" />}
                    Đóng dấu Watermark lên {singlePages} trang &amp; Tải về
                  </button>
                </div>
              )}

              {tab === 'to_png' && singleBytes && (
                <div className="space-y-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={runPdfToPng}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold"
                  >
                    {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImageIcon className="w-3.5 h-3.5" />}
                    Chuyển tối đa 6 trang đầu thành Ảnh PNG
                  </button>

                  {renderedPngs.length > 0 && (
                    <div className="space-y-3">
                      {onInsertHtml && (
                        <button
                          type="button"
                          onClick={() => {
                            const html = renderedPngs
                              .map(
                                (p) =>
                                  `<p style="text-align:center;"><img src="${p.dataUrl}" alt="Trang ${p.page}" style="max-width:100%;height:auto;border:1px solid #e2e8f0;" /></p>`
                              )
                              .join('');
                            onInsertHtml(html + '<p></p>');
                            onClose();
                          }}
                          className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                        >
                          Chèn toàn bộ {renderedPngs.length} trang ảnh vào Word
                        </button>
                      )}
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {renderedPngs.map((p) => (
                          <div key={p.page} className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 space-y-1.5">
                            <img src={p.dataUrl} alt={`Page ${p.page}`} className="w-full h-36 object-contain bg-slate-50 rounded" />
                            <div className="flex items-center justify-between">
                              <span className="font-semibold">Trang {p.page}</span>
                              <a
                                href={p.dataUrl}
                                download={`Trang_${p.page}.png`}
                                className="text-blue-600 hover:underline font-semibold"
                              >
                                Tải PNG
                              </a>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {status && <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-medium">{status}</div>}
          {error && <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 font-medium">{error}</div>}
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// 2. VietQR Napas Payment QR & 1D Code39 Barcode Studio
// ===========================================================================
export const VietQrBarcodeModal: React.FC<{
  lang: AppLanguage;
  onInsertHtml?: (html: string) => void;
  onClose: () => void;
}> = ({ lang, onInsertHtml, onClose }) => {
  const [tab, setTab] = useState<'vietqr' | 'barcode'>('vietqr');

  // VietQR state
  const [bankBin, setBankBin] = useState(VN_BANKS[0].bin);
  const [accountNo, setAccountNo] = useState('0011004588999');
  const [accountName, setAccountName] = useState('CONG TY CP VINAOFFICE');
  const [amount, setAmount] = useState('15000000');
  const [description, setDescription] = useState('Thanh toan HD 01/2026');
  const [qrUrl, setQrUrl] = useState('');

  // Barcode state
  const [barcodeText, setBarcodeText] = useState('HD-2026-0088');

  const selectedBank = VN_BANKS.find((b) => b.bin === bankBin) || VN_BANKS[0];
  const numericAmount = Number(amount.replace(/[^\d]/g, '')) || 0;

  useEffect(() => {
    let active = true;
    const payload = buildVietQrPayload({
      bankBin,
      accountNo: accountNo || '0000000000',
      amount: numericAmount,
      description,
    });
    renderQrPngDataUrl(payload, 240).then((url) => {
      if (active) setQrUrl(url);
    });
    return () => {
      active = false;
    };
  }, [bankBin, accountNo, numericAmount, description]);

  const barcode = renderCode39BarcodeDataUrl(barcodeText, 64);

  const insertVietQrCard = () => {
    if (!onInsertHtml || !qrUrl) return;
    const amtText = numericAmount > 0 ? `${numericAmount.toLocaleString('vi-VN')} VNĐ` : 'Tùy chọn';
    const words = numericAmount > 0 ? numberToVietnameseWords(numericAmount, 'vnd') : '';
    const html = `
<table style="width:100%;border-collapse:collapse;border:1px solid #cbd5e1;background:#f8fafc;margin:12px 0;">
  <colgroup><col style="width:32%;"/><col style="width:68%;"/></colgroup>
  <tbody>
    <tr>
      <td style="text-align:center;vertical-align:middle;padding:12px;border-right:1px solid #e2e8f0;background:#ffffff;">
        <img src="${qrUrl}" alt="VietQR" style="width:148px;height:148px;display:inline-block;" />
        <p style="margin:4px 0 0 0;font-size:10pt;font-weight:700;color:#1d4ed8;">QUÉT VIETQR THANH TOÁN</p>
      </td>
      <td style="vertical-align:middle;padding:12px 16px;">
        <p style="margin:0 0 6px 0;font-size:12pt;font-weight:700;color:#0f172a;">THÔNG TIN CHUYỂN KHOẢN (NAPAS 247)</p>
        <p style="margin:2px 0;"><strong>Ngân hàng:</strong> ${selectedBank.shortName} (${selectedBank.name})</p>
        <p style="margin:2px 0;"><strong>Số tài khoản:</strong> <span style="font-weight:700;color:#1d4ed8;">${accountNo}</span></p>
        <p style="margin:2px 0;"><strong>Chủ tài khoản:</strong> ${accountName}</p>
        <p style="margin:2px 0;"><strong>Số tiền:</strong> <span style="font-weight:700;color:#b91c1c;">${amtText}</span>${words ? `<br/><em>(Bằng chữ: ${words})</em>` : ''}</p>
        <p style="margin:2px 0;"><strong>Nội dung CK:</strong> ${description}</p>
      </td>
    </tr>
  </tbody>
</table><p></p>`;
    onInsertHtml(html);
    onClose();
  };

  const insertBarcode = () => {
    if (!onInsertHtml) return;
    onInsertHtml(
      `<p style="text-align:center;margin:10px 0;"><img src="${barcode.svgDataUrl}" alt="Barcode ${barcode.encoded}" style="max-width:360px;height:auto;display:inline-block;" /></p><p></p>`
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
            <QrCode className="w-4 h-4 text-blue-600" />
            <span>{lang === 'vi' ? 'Tạo Mã QR Thanh toán VietQR (Napas) & Mã Vạch Barcode' : 'VietQR Payment & Barcode Studio'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-2 border-b border-slate-200 dark:border-slate-800 flex gap-2 text-xs">
          <button
            type="button"
            onClick={() => setTab('vietqr')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold ${
              tab === 'vietqr' ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" /> Mã QR Chuyển khoản VietQR
          </button>
          <button
            type="button"
            onClick={() => setTab('barcode')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold ${
              tab === 'barcode' ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            <Barcode className="w-3.5 h-3.5" /> Mã vạch 1D Barcode (Code 39)
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 text-xs space-y-4">
          {tab === 'vietqr' ? (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
              <div className="sm:col-span-7 space-y-2.5">
                <div>
                  <label className="block font-semibold mb-1">Ngân hàng thụ hưởng (18 ngân hàng VN):</label>
                  <select
                    value={bankBin}
                    onChange={(e) => setBankBin(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    {VN_BANKS.map((b) => (
                      <option key={b.bin} value={b.bin}>
                        {b.shortName} — {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold mb-1">Số tài khoản:</label>
                    <input
                      value={accountNo}
                      onChange={(e) => setAccountNo(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Số tiền (VNĐ):</label>
                    <input
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="Để trống nếu khách tự nhập"
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Tên chủ tài khoản:</label>
                  <input
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Nội dung chuyển khoản:</label>
                  <input
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                {numericAmount > 0 && (
                  <div className="p-2 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-[11px]">
                    <strong>Bằng chữ:</strong> {numberToVietnameseWords(numericAmount, 'vnd')}
                  </div>
                )}
              </div>

              <div className="sm:col-span-5 flex flex-col items-center p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 space-y-2">
                {qrUrl && <img src={qrUrl} alt="VietQR" className="w-44 h-44 rounded-lg border bg-white p-1" />}
                <div className="text-center font-bold text-blue-700 dark:text-blue-300">{selectedBank.shortName}</div>
                <div className="text-center text-[11px] font-mono text-slate-600 dark:text-slate-300">{accountNo}</div>
                <div className="flex flex-wrap gap-1.5 justify-center pt-1">
                  {qrUrl && (
                    <a
                      href={qrUrl}
                      download={`VietQR_${selectedBank.shortName}_${accountNo}.png`}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold hover:bg-slate-100"
                    >
                      Tải PNG
                    </a>
                  )}
                  {onInsertHtml && (
                    <button
                      type="button"
                      onClick={insertVietQrCard}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                    >
                      Chèn khung thanh toán vào Word
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block font-semibold mb-1">Mã hóa đơn / Mã vật tư / Số hồ sơ (A-Z, 0-9, -, /):</label>
                <input
                  value={barcodeText}
                  onChange={(e) => setBarcodeText(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-sm"
                />
              </div>
              <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-700 bg-white flex flex-col items-center gap-3">
                <img src={barcode.svgDataUrl} alt="Barcode" className="max-w-full h-24 object-contain" />
                <span className="text-[11px] text-slate-500">Chuẩn Code 39 quét được bằng mọi đầu đọc mã vạch</span>
              </div>
              <div className="flex justify-end gap-2">
                <a
                  href={barcode.svgDataUrl}
                  download={`Barcode_${barcode.encoded}.svg`}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold"
                >
                  Tải SVG
                </a>
                {onInsertHtml && (
                  <button
                    type="button"
                    onClick={insertBarcode}
                    className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                  >
                    Chèn Mã vạch vào Word
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
