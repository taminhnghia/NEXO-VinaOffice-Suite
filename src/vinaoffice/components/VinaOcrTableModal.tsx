import { memberAuthFetch } from '../../utils/memberAuth';
import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  ImagePlus,
  Loader2,
  Plus,
  ScanLine,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import type { AppLanguage, ExcelPayload, WordPayload } from '../types';
import { parseTableTextInWorker } from '../utils/officeWorker';

interface VinaOcrTableModalProps {
  lang: AppLanguage;
  onCreateExcelDoc: (title: string, payload: ExcelPayload, folder?: string) => void;
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
  onClose: () => void;
}

function colIdxToLetter(idx: number): string {
  let n = idx;
  let out = '';
  while (n >= 0) {
    out = String.fromCharCode((n % 26) + 65) + out;
    n = Math.floor(n / 26) - 1;
  }
  return out;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export const VinaOcrTableModal: React.FC<VinaOcrTableModalProps> = ({
  lang,
  onCreateExcelDoc,
  onCreateWordDoc,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const [mode, setMode] = useState<'image' | 'text'>('image');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [imageMime, setImageMime] = useState<string>('image/jpeg');
  const [hint, setHint] = useState<string>('');
  const [rawTableText, setRawTableText] = useState<string>(
    'STT\tHạng mục\tĐơn vị\tSố lượng\tĐơn giá\n1\tGiấy in A4 Double A\tRam\t20\t78000\n2\tMực in laser HP 107A\tHộp\t4\t420000\n3\tBìa còng 7cm Thiên Long\tChiếc\t15\t35000'
  );
  const [sheetTitle, setSheetTitle] = useState<string>(isVi ? 'Bảng trích xuất VinaOCR' : 'VinaOCR Extracted Table');
  const [summary, setSummary] = useState<string>('');
  const [rows, setRows] = useState<string[][]>([
    ['STT', 'Tên hàng hóa / Nội dung', 'Số lượng', 'Đơn giá', 'Thành tiền'],
    ['1', 'Mẫu dữ liệu — tải ảnh hoặc dán bảng để trích xuất', '2', '250000', '=C2*D2'],
  ]);
  const [autoSumRow, setAutoSumRow] = useState<boolean>(true);
  const [busy, setBusy] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [doneMsg, setDoneMsg] = useState<string>('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const loadImageFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMsg(isVi ? 'Vui lòng chọn tệp ảnh (JPG, PNG, WebP).' : 'Please select an image file.');
      return;
    }
    setErrorMsg('');
    setImageMime(file.type || 'image/jpeg');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreviewUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePasteImage = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.type.startsWith('image/')) {
        const f = it.getAsFile();
        if (f) {
          e.preventDefault();
          setMode('image');
          loadImageFile(f);
          break;
        }
      }
    }
  };

  const handleRunImageOcr = async () => {
    if (!previewUrl) {
      setErrorMsg(isVi ? 'Hãy tải lên hoặc dán (Ctrl+V) ảnh bảng biểu / hóa đơn trước.' : 'Upload or paste a table image first.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    setDoneMsg('');
    try {
      const res = await memberAuthFetch('/api/ai/excel-ocr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: previewUrl,
          mimeType: imageMime,
          language: lang,
          hint,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || (isVi ? 'Không thể nhận diện ảnh bảng biểu.' : 'OCR extraction failed.'));
      }
      if (Array.isArray(data.rows) && data.rows.length > 0) {
        const maxCols = data.rows.reduce((m: number, r: unknown) => (Array.isArray(r) ? Math.max(m, r.length) : m), 1);
        const normalized: string[][] = data.rows.map((r: unknown) => {
          const arr = Array.isArray(r) ? r.map((c) => String(c ?? '')) : [];
          while (arr.length < maxCols) arr.push('');
          return arr;
        });
        setRows(normalized);
        if (data.sheetTitle) setSheetTitle(String(data.sheetTitle));
        if (data.summary) setSummary(String(data.summary));
        setDoneMsg(isVi ? `Đã bóc tách ${normalized.length} dòng × ${maxCols} cột từ ảnh!` : `Extracted ${normalized.length} rows × ${maxCols} cols!`);
      } else {
        throw new Error(isVi ? 'Không tìm thấy bảng dữ liệu rõ ràng trong ảnh.' : 'No table detected in the image.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRunWorkerTextParse = async () => {
    if (!rawTableText.trim()) return;
    setBusy(true);
    setErrorMsg('');
    setDoneMsg('');
    try {
      const parsed = await parseTableTextInWorker(rawTableText);
      if (parsed.rows.length === 0) {
        setErrorMsg(isVi ? 'Không nhận diện được dòng dữ liệu nào.' : 'No rows detected.');
        return;
      }
      const nextRows = parsed.rows.map((r) => [...r]);
      if (autoSumRow && nextRows.length >= 2 && parsed.numericColIndices.length > 0) {
        const lastDataRow = nextRows.length;
        const sumRow = new Array(parsed.colCount).fill('');
        sumRow[0] = isVi ? 'TỔNG CỘNG' : 'TOTAL';
        for (const colIdx of parsed.numericColIndices) {
          if (colIdx === 0) continue;
          const colL = colIdxToLetter(colIdx);
          sumRow[colIdx] = `=SUM(${colL}2:${colL}${lastDataRow})`;
        }
        nextRows.push(sumRow);
      }
      setRows(nextRows);
      setSummary(
        isVi
          ? `Xử lý tại máy bằng Web Worker (${parsed.rowCount} dòng × ${parsed.colCount} cột · 0đ ngoại tuyến)`
          : `Parsed locally via Web Worker (${parsed.rowCount} rows × ${parsed.colCount} cols)`
      );
      setDoneMsg(isVi ? 'Đã tách bảng sạch sẵn sàng xuất sang VinaSheet / VinaDoc!' : 'Table parsed cleanly!');
    } finally {
      setBusy(false);
    }
  };

  const handleCellChange = (rIdx: number, cIdx: number, val: string) => {
    setRows((prev) => prev.map((row, ri) => (ri === rIdx ? row.map((c, ci) => (ci === cIdx ? val : c)) : row)));
  };

  const handleAddRow = () => {
    const colCount = rows[0]?.length || 4;
    setRows((prev) => [...prev, new Array(colCount).fill('')]);
  };

  const handleRemoveRow = (rIdx: number) => {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((_, i) => i !== rIdx));
  };

  const handleExportVinaSheet = () => {
    const cells: Record<string, string> = {};
    const styles: ExcelPayload['sheets'][0]['styles'] = {};
    rows.forEach((row, rIdx) => {
      const excelRow = rIdx + 1;
      const isHeader = rIdx === 0;
      const isTotal = rIdx === rows.length - 1 && /tổng|total/i.test(row.join(' '));
      row.forEach((val, cIdx) => {
        const key = `${colIdxToLetter(cIdx)}${excelRow}`;
        cells[key] = val;
        if (isHeader) {
          styles[key] = { bold: true, bg: '#1e3a8a', color: '#ffffff', align: 'center' };
        } else if (isTotal) {
          styles[key] = { bold: true, bg: '#eff6ff', color: '#1d4ed8' };
        } else if (/^-?\d+(\.\d+)?$/.test(val.trim()) || val.trim().startsWith('=')) {
          styles[key] = { align: 'right' };
        }
      });
    });

    const payload: ExcelPayload = {
      activeSheetId: 'ocr_sheet_1',
      sheets: [
        {
          id: 'ocr_sheet_1',
          name: 'Dữ liệu VinaOCR',
          cells,
          styles,
          freezeRow1: true,
        },
      ],
    };
    onCreateExcelDoc(sheetTitle.trim() || 'Bảng VinaOCR', payload, 'VinaOCR · Trích xuất');
    setDoneMsg(isVi ? 'Đã xuất thành bảng tính VinaSheet có sẵn công thức!' : 'Exported to VinaSheet!');
  };

  const handleExportVinaDoc = () => {
    const headerRow = rows[0] || [];
    const bodyRows = rows.slice(1);
    const html = `
      <h1 style="font-size:15pt;color:#1d4ed8;margin-bottom:6px;">${escapeHtml(sheetTitle)}</h1>
      ${summary ? `<p style="color:#475569;font-size:10.5pt;margin-bottom:12px;">${escapeHtml(summary)}</p>` : ''}
      <table style="width:100%;border-collapse:collapse;">
        <thead>
          <tr style="background:#1e3a8a;color:#ffffff;">
            ${headerRow.map((h) => `<th style="border:1px solid #cbd5e1;padding:7px;text-align:left;">${escapeHtml(h)}</th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${bodyRows
            .map(
              (r) =>
                `<tr>${r.map((c) => `<td style="border:1px solid #cbd5e1;padding:7px;">${escapeHtml(c)}</td>`).join('')}</tr>`
            )
            .join('')}
        </tbody>
      </table>
    `;
    const payload: WordPayload = {
      html,
      fontFamily: 'Be Vietnam Pro',
      pageSize: 'A4',
      margins: 'normal',
      zoom: 100,
    };
    onCreateWordDoc(sheetTitle.trim() || 'Tài liệu VinaOCR', payload, 'VinaOCR · Trích xuất');
    setDoneMsg(isVi ? 'Đã xuất bảng sang tài liệu VinaDoc A4!' : 'Exported to VinaDoc!');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
      onPaste={handlePasteImage}
    >
      <div
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <ScanLine className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'VinaOCR · Trích xuất Bảng biểu & Tài liệu thông minh' : 'VinaOCR · Smart Table & Document Extractor'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi
                  ? 'Quét ảnh bảng giá/hóa đơn giấy bằng AI hoặc tách bảng văn bản 0đ qua Web Worker'
                  : 'Scan printed tables via AI Vision or parse raw text tables locally in Web Worker'}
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
          {/* Left: Source Input */}
          <div className="lg:col-span-5 space-y-3.5">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setMode('image')}
                className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition-colors ${
                  mode === 'image'
                    ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {isVi ? 'Ảnh chụp / PDF Scan (AI)' : 'Image / Scan (AI)'}
              </button>
              <button
                type="button"
                onClick={() => setMode('text')}
                className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition-colors ${
                  mode === 'text'
                    ? 'bg-white dark:bg-slate-700 text-blue-700 dark:text-blue-300 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {isVi ? 'Dán bảng CSV / Text (0đ)' : 'Paste CSV / Text (Local)'}
              </button>
            </div>

            {mode === 'image' ? (
              <div className="space-y-3">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) loadImageFile(f);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="w-full min-h-[180px] rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 bg-slate-50/70 dark:bg-slate-800/40 p-4 flex flex-col items-center justify-center gap-2 transition-colors overflow-hidden"
                >
                  {previewUrl ? (
                    <img src={previewUrl} alt="OCR Preview" className="max-h-[210px] rounded-lg object-contain" />
                  ) : (
                    <>
                      <ImagePlus className="w-7 h-7 text-emerald-600" />
                      <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        {isVi ? 'Chọn ảnh bảng biểu hoặc nhấn Ctrl+V để dán' : 'Upload table image or press Ctrl+V'}
                      </div>
                      <span className="text-[11px] text-slate-400">JPG, PNG, WebP · Hóa đơn, báo giá, bảng điểm</span>
                    </>
                  )}
                </button>
                <input
                  type="text"
                  value={hint}
                  onChange={(e) => setHint(e.target.value)}
                  placeholder={isVi ? 'Gợi ý thêm (VD: lấy cột mã hàng, số lượng, thành tiền)...' : 'Optional extraction hint...'}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  disabled={busy || !previewUrl}
                  onClick={() => void handleRunImageOcr()}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ScanLine className="w-4 h-4" />}
                  <span>{busy ? (isVi ? 'Đang nhận diện bảng biểu...' : 'Extracting table...') : isVi ? 'Trích xuất Bảng từ Ảnh' : 'Extract Table from Image'}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <textarea
                  rows={8}
                  value={rawTableText}
                  onChange={(e) => setRawTableText(e.target.value)}
                  placeholder={isVi ? 'Dán bảng từ PDF, Zalo, Email, CSV hoặc Markdown...' : 'Paste CSV, TSV, Markdown or raw table text...'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                />
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoSumRow}
                    onChange={(e) => setAutoSumRow(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  <span>{isVi ? 'Tự động thêm dòng TỔNG CỘNG (=SUM) cho cột số' : 'Auto-append =SUM() total row for numeric columns'}</span>
                </label>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleRunWorkerTextParse()}
                  className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Table2 className="w-4 h-4" />}
                  <span>{isVi ? 'Tách bảng siêu tốc (Web Worker 0đ)' : 'Parse Table in Web Worker'}</span>
                </button>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
                {errorMsg}
              </div>
            )}
            {doneMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{doneMsg}</span>
              </div>
            )}
          </div>

          {/* Right: Interactive Editable Extracted Table */}
          <div className="lg:col-span-7 flex flex-col gap-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <input
                type="text"
                value={sheetTitle}
                onChange={(e) => setSheetTitle(e.target.value)}
                className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
              />
              <button
                type="button"
                onClick={handleAddRow}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isVi ? 'Thêm dòng' : 'Add row'}</span>
              </button>
            </div>

            {summary && <p className="text-[11.5px] text-slate-500 dark:text-slate-400">{summary}</p>}

            <div className="flex-1 overflow-auto rounded-xl border border-slate-200 dark:border-slate-800 max-h-[360px]">
              <table className="w-full text-xs border-collapse">
                <tbody>
                  {rows.map((row, rIdx) => (
                    <tr
                      key={rIdx}
                      className={
                        rIdx === 0
                          ? 'bg-slate-100 dark:bg-slate-800 font-bold'
                          : 'border-t border-slate-200/80 dark:border-slate-800'
                      }
                    >
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="border-r border-slate-200/80 dark:border-slate-800 p-0">
                          <input
                            type="text"
                            value={cell}
                            onChange={(e) => handleCellChange(rIdx, cIdx, e.target.value)}
                            className="w-full min-w-[84px] px-2 py-1.5 bg-transparent text-slate-800 dark:text-slate-100 focus:outline-none focus:bg-blue-50/50 dark:focus:bg-blue-950/30"
                          />
                        </td>
                      ))}
                      <td className="w-8 text-center p-1">
                        {rIdx > 0 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(rIdx)}
                            className="text-slate-400 hover:text-rose-500 p-0.5"
                            title="Xóa dòng"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={handleExportVinaDoc}
                className="px-3.5 py-2 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 hover:bg-blue-100 text-blue-700 dark:text-blue-300 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{isVi ? 'Xuất sang VinaDoc A4' : 'Export to VinaDoc'}</span>
              </button>
              <button
                type="button"
                onClick={handleExportVinaSheet}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-colors"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>{isVi ? 'Mở trong VinaSheet (=SUM)' : 'Open in VinaSheet'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
