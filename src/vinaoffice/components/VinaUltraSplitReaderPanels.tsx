import React, { useMemo, useRef, useState } from 'react';
import * as XLSX from '../../utils/nexoSpreadsheetEngine';
import {
  BookOpen,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  GitFork,
  Highlighter,
  Layers,
  Merge,
  Plus,
  Presentation,
  Scissors,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AppLanguage,
  ExcelPayload,
  OfficeDocument,
  PptPayload,
  WordPayload,
} from '../types';

function colLetter(idx: number): string {
  let n = idx;
  let res = '';
  while (n >= 0) {
    res = String.fromCharCode((n % 26) + 65) + res;
    n = Math.floor(n / 26) - 1;
  }
  return res;
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* ============================================================================
 * 7. SHEET SPLIT & MERGE (TÁCH SHEET THEO CỘT & GỘP NHIỀU FILE EXCEL — WPS STYLE)
 * ========================================================================== */

interface SplitMergeRow {
  [col: string]: string;
}

const DEMO_SPLIT_ROWS: SplitMergeRow[] = [
  { 'Mã NV': 'NV001', 'Họ và tên': 'Nguyễn Minh Anh', 'Phòng ban': 'Kinh doanh', 'Lương thực nhận': '24500000' },
  { 'Mã NV': 'NV002', 'Họ và tên': 'Trần Hoàng Nam', 'Phòng ban': 'Kỹ thuật AI', 'Lương thực nhận': '31000000' },
  { 'Mã NV': 'NV003', 'Họ và tên': 'Lê Phương Linh', 'Phòng ban': 'Kinh doanh', 'Lương thực nhận': '22800000' },
  { 'Mã NV': 'NV004', 'Họ và tên': 'Phạm Quốc Bảo', 'Phòng ban': 'Kế toán', 'Lương thực nhận': '19500000' },
  { 'Mã NV': 'NV005', 'Họ và tên': 'Vũ Thanh Thảo', 'Phòng ban': 'Kỹ thuật AI', 'Lương thực nhận': '28900000' },
  { 'Mã NV': 'NV006', 'Họ và tên': 'Đỗ Đức Hải', 'Phòng ban': 'Kế toán', 'Lương thực nhận': '21200000' },
];

export interface SheetSplitMergePanelProps {
  lang: AppLanguage;
  allDocs: OfficeDocument[];
  onCreateExcelDoc: (title: string, payload: ExcelPayload, folder?: string) => void;
}

export const SheetSplitMergePanel: React.FC<SheetSplitMergePanelProps> = ({
  lang,
  allDocs,
  onCreateExcelDoc,
}) => {
  const isVi = lang === 'vi';
  const [mode, setMode] = useState<'split' | 'merge'>('split');
  const splitFileRef = useRef<HTMLInputElement>(null);
  const mergeFileRef = useRef<HTMLInputElement>(null);

  const excelDocs = useMemo(() => allDocs.filter((d) => d.type === 'excel'), [allDocs]);
  const [sourceLabel, setSourceLabel] = useState('BangLuong_ToanCongTy_T12.xlsx (Mẫu)');
  const [splitRows, setSplitRows] = useState<SplitMergeRow[]>(DEMO_SPLIT_ROWS);
  const columns = useMemo(() => {
    const keys = new Set<string>();
    splitRows.forEach((r) => Object.keys(r).forEach((k) => keys.add(k)));
    return Array.from(keys);
  }, [splitRows]);
  const [splitCol, setSplitCol] = useState<string>('Phòng ban');

  const [mergeFiles, setMergeFiles] = useState<{ id: string; name: string; rows: SplitMergeRow[] }[]>([
    {
      id: 'm1',
      name: 'ChiNhanh_HaNoi.xlsx',
      rows: [
        { 'Chi nhánh': 'Hà Nội', 'Sản phẩm': 'VinaOffice Pro', 'Doanh số': '125000000' },
        { 'Chi nhánh': 'Hà Nội', 'Sản phẩm': 'VinaFlow Doanh nghiệp', 'Doanh số': '94000000' },
      ],
    },
    {
      id: 'm2',
      name: 'ChiNhanh_TPHCM.xlsx',
      rows: [
        { 'Chi nhánh': 'TP.HCM', 'Sản phẩm': 'VinaOffice Pro', 'Doanh số': '168000000' },
        { 'Chi nhánh': 'TP.HCM', 'Sản phẩm': 'VinaFlow Doanh nghiệp', 'Doanh số': '112000000' },
      ],
    },
  ]);

  const [toast, setToast] = useState('');
  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3800);
  };

  const effectiveSplitCol = columns.includes(splitCol) ? splitCol : columns[0] || '';

  const groupedByCol = useMemo(() => {
    const map = new Map<string, SplitMergeRow[]>();
    for (const r of splitRows) {
      const key = String(r[effectiveSplitCol] || 'Khác').trim() || 'Khác';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(r);
    }
    return Array.from(map.entries());
  }, [splitRows, effectiveSplitCol]);

  const loadFromVinaSheetDoc = (docId: string) => {
    const doc = excelDocs.find((d) => d.id === docId);
    if (!doc) return;
    const ep = doc.payload as ExcelPayload;
    const sh = ep.sheets[0];
    if (!sh) return;
    // Parse simple grid rows 1..60
    const rowMap = new Map<number, Record<number, string>>();
    let maxC = 0;
    Object.entries(sh.cells || {}).forEach(([cellKey, val]) => {
      const m = cellKey.match(/^([A-Z]+)(\d+)$/);
      if (!m) return;
      let colIdx = 0;
      for (let i = 0; i < m[1].length; i += 1) {
        colIdx = colIdx * 26 + (m[1].charCodeAt(i) - 64);
      }
      colIdx -= 1;
      const rNum = parseInt(m[2], 10);
      maxC = Math.max(maxC, colIdx);
      if (!rowMap.has(rNum)) rowMap.set(rNum, {});
      rowMap.get(rNum)![colIdx] = String(val ?? '');
    });
    const sortedRows = Array.from(rowMap.entries()).sort((a, b) => a[0] - b[0]);
    if (sortedRows.length < 2) {
      notify(isVi ? 'Tài liệu này cần ít nhất 1 dòng tiêu đề và 1 dòng dữ liệu.' : 'Need at least 2 rows.');
      return;
    }
    // Find first row with >= 2 filled columns as header
    const headerEntry = sortedRows.find(([, obj]) => Object.keys(obj).length >= 2) || sortedRows[0];
    const headerRowNum = headerEntry[0];
    const headers: string[] = [];
    for (let c = 0; c <= maxC; c += 1) {
      headers.push(headerEntry[1][c]?.trim() || `Cột ${colLetter(c)}`);
    }
    const parsed: SplitMergeRow[] = sortedRows
      .filter(([rNum]) => rNum > headerRowNum)
      .map(([, obj]) => {
        const rec: SplitMergeRow = {};
        headers.forEach((h, c) => {
          rec[h] = obj[c] || '';
        });
        return rec;
      })
      .filter((r) => Object.values(r).some((v) => v.trim().length > 0));
    if (parsed.length > 0) {
      setSplitRows(parsed);
      setSourceLabel(doc.title);
      setSplitCol(headers[Math.min(2, headers.length - 1)] || headers[0]);
      notify(isVi ? `Đã nạp ${parsed.length} dòng từ "${doc.title}"!` : `Loaded ${parsed.length} rows!`);
    }
  };

  const handleUploadSplitFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = await XLSX.readAsync(buf, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' }).map((r) => {
        const o: SplitMergeRow = {};
        Object.entries(r).forEach(([k, v]) => {
          o[String(k).trim()] = String(v ?? '');
        });
        return o;
      });
      if (rows.length > 0) {
        setSplitRows(rows);
        setSourceLabel(file.name);
        notify(isVi ? `Đã đọc ${rows.length} dòng từ ${file.name}` : `Loaded ${rows.length} rows from ${file.name}`);
      }
    } catch {
      notify(isVi ? 'Không đọc được tệp bảng tính.' : 'Failed to parse workbook.');
    }
  };

  const handleExportSplitWorkbook = () => {
    const wb = XLSX.utils.book_new();
    groupedByCol.forEach(([groupName, rows]) => {
      const safeName = groupName.replace(/[\\/?*[\]:]/g, '_').slice(0, 28) || 'Sheet';
      const ws = XLSX.utils.json_to_sheet(rows);
      XLSX.utils.book_append_sheet(wb, ws, safeName);
    });
    XLSX.writeFile(wb, `TachSheet_${effectiveSplitCol}_${Date.now()}.xlsx`);
    notify(
      isVi
        ? `Đã tải file Excel gồm ${groupedByCol.length} sheet tách riêng theo "${effectiveSplitCol}"!`
        : `Downloaded multi-tab workbook with ${groupedByCol.length} sheets!`
    );
  };

  const handleCreateSplitVinaSheet = () => {
    const sheets: ExcelPayload['sheets'] = groupedByCol.map(([groupName, rows], idx) => {
      const cells: Record<string, string> = {};
      const styles: ExcelPayload['sheets'][0]['styles'] = {};
      columns.forEach((c, cIdx) => {
        const ref = `${colLetter(cIdx)}1`;
        cells[ref] = c;
        styles[ref] = { bold: true, bg: '#ecfdf5', color: '#064e3b', border: 'all' };
      });
      rows.forEach((row, rIdx) => {
        columns.forEach((c, cIdx) => {
          const ref = `${colLetter(cIdx)}${rIdx + 2}`;
          cells[ref] = row[c] || '';
          styles[ref] = { border: 'all' };
        });
      });
      return {
        id: `split_${idx}_${Date.now().toString(36)}`,
        name: groupName.slice(0, 24),
        cells,
        styles,
        freezeRows: 1,
      };
    });
    if (sheets.length === 0) return;
    onCreateExcelDoc(
      `Tách theo ${effectiveSplitCol} · ${sourceLabel.replace(/\.\w+$/, '')}`,
      { activeSheetId: sheets[0].id, sheets },
      'Tách & Gộp Sheet'
    );
    notify(
      isVi
        ? `Đã tạo VinaSheet mới với ${sheets.length} tab phân tách sẵn!`
        : `Created VinaSheet with ${sheets.length} split tabs!`
    );
  };

  const handleUploadMergeFiles = async (fileList: FileList | null) => {
    if (!fileList?.length) return;
    const added: { id: string; name: string; rows: SplitMergeRow[] }[] = [];
    for (const file of Array.from(fileList)) {
      try {
        const buf = await file.arrayBuffer();
        const wb = await XLSX.readAsync(buf, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' }).map((r) => {
          const o: SplitMergeRow = {};
          Object.entries(r).forEach(([k, v]) => {
            o[String(k).trim()] = String(v ?? '');
          });
          return o;
        });
        added.push({ id: `mf_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, name: file.name, rows });
      } catch {
        // skip
      }
    }
    if (added.length > 0) {
      setMergeFiles((prev) => [...prev, ...added]);
      notify(isVi ? `Đã thêm ${added.length} tệp để gộp!` : `Added ${added.length} files to merge!`);
    }
  };

  const handleRunMerge = (mergeIntoSingleSheet: boolean) => {
    if (mergeFiles.length === 0) return;
    if (mergeIntoSingleSheet) {
      const colSet = new Set<string>(['Nguồn tệp']);
      const allRows: SplitMergeRow[] = [];
      mergeFiles.forEach((f) => {
        f.rows.forEach((r) => {
          const out: SplitMergeRow = { 'Nguồn tệp': f.name };
          Object.entries(r).forEach(([k, v]) => {
            colSet.add(k);
            out[k] = v;
          });
          allRows.push(out);
        });
      });
      const cols = Array.from(colSet);
      const cells: Record<string, string> = {};
      const styles: ExcelPayload['sheets'][0]['styles'] = {};
      cols.forEach((c, cIdx) => {
        const ref = `${colLetter(cIdx)}1`;
        cells[ref] = c;
        styles[ref] = { bold: true, bg: '#ecfdf5', color: '#064e3b', border: 'all' };
      });
      allRows.forEach((r, rIdx) => {
        cols.forEach((c, cIdx) => {
          const ref = `${colLetter(cIdx)}${rIdx + 2}`;
          cells[ref] = r[c] || '';
          styles[ref] = { border: 'all' };
        });
      });
      onCreateExcelDoc(
        `Gộp Tổng hợp (${mergeFiles.length} tệp)`,
        {
          activeSheetId: 'merged_all',
          sheets: [{ id: 'merged_all', name: 'Tổng hợp Gộp', cells, styles, freezeRows: 1 }],
        },
        'Tách & Gộp Sheet'
      );
      notify(isVi ? `Đã gộp ${allRows.length} dòng từ ${mergeFiles.length} tệp vào 1 VinaSheet!` : 'Merged into 1 VinaSheet!');
    } else {
      const sheets: ExcelPayload['sheets'] = mergeFiles.map((f, idx) => {
        const cols = Array.from(new Set(f.rows.flatMap((r) => Object.keys(r))));
        const cells: Record<string, string> = {};
        const styles: ExcelPayload['sheets'][0]['styles'] = {};
        cols.forEach((c, cIdx) => {
          const ref = `${colLetter(cIdx)}1`;
          cells[ref] = c;
          styles[ref] = { bold: true, bg: '#eff6ff', color: '#1e3a8a', border: 'all' };
        });
        f.rows.forEach((r, rIdx) => {
          cols.forEach((c, cIdx) => {
            const ref = `${colLetter(cIdx)}${rIdx + 2}`;
            cells[ref] = r[c] || '';
            styles[ref] = { border: 'all' };
          });
        });
        return {
          id: `tab_${idx}_${Date.now().toString(36)}`,
          name: f.name.replace(/\.\w+$/, '').slice(0, 24),
          cells,
          styles,
          freezeRows: 1,
        };
      });
      onCreateExcelDoc(
        `Sổ Gộp Đa Tab (${mergeFiles.length} Sheet)`,
        { activeSheetId: sheets[0].id, sheets },
        'Tách & Gộp Sheet'
      );
      notify(isVi ? `Đã tạo Sổ VinaSheet gồm ${sheets.length} tab riêng biệt!` : 'Created multi-tab VinaSheet!');
    }
  };

  return (
    <div className="space-y-5">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {isVi ? 'Tách Sheet theo Cột & Gộp Nhiều File Excel 1-Chạm' : '1-Click Sheet Split by Column & Multi-File Merge'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isVi
              ? 'Tách nhanh bảng lương/doanh số theo Phòng ban hoặc Chi nhánh thành từng tab riêng, hoặc gộp hàng loạt báo cáo .XLSX/.CSV.'
              : 'Split large tables by department/branch into separate tabs, or merge multiple Excel/CSV files cleanly.'}
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 self-start">
          <button
            type="button"
            onClick={() => setMode('split')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold ${
              mode === 'split'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-500'
            }`}
          >
            <Scissors className="w-3.5 h-3.5" />
            <span>{isVi ? 'Tách Sheet theo cột' : 'Split by Column'}</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('merge')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold ${
              mode === 'merge'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-500'
            }`}
          >
            <Merge className="w-3.5 h-3.5" />
            <span>{isVi ? 'Gộp nhiều file' : 'Merge Files'}</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {mode === 'split' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                {isVi ? '1. Chọn nguồn bảng tính' : '1. Select Spreadsheet Source'}
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                Đang nạp: <strong className="text-slate-800 dark:text-slate-200">{sourceLabel}</strong> ({splitRows.length} dòng)
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <input
                  ref={splitFileRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => {
                    void handleUploadSplitFile(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => splitFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Upload className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Tải file .XLSX / .CSV</span>
                </button>
                {excelDocs.length > 0 && (
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) loadFromVinaSheetDoc(e.target.value);
                    }}
                    className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs max-w-[200px]"
                  >
                    <option value="">Hoặc chọn từ VinaSheet...</option>
                    {excelDocs.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.title}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-900 dark:text-white">
                {isVi ? '2. Chọn cột dùng để tách nhóm' : '2. Split by Column'}
              </label>
              <select
                value={effectiveSplitCol}
                onChange={(e) => setSplitCol(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
              >
                {columns.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="pt-2 space-y-2">
              <button
                type="button"
                onClick={handleCreateSplitVinaSheet}
                className="w-full h-10 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center justify-center gap-2"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Mở ngay trên VinaSheet ({groupedByCol.length} tab)</span>
              </button>
              <button
                type="button"
                onClick={handleExportSplitWorkbook}
                className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-xs font-semibold inline-flex items-center justify-center gap-2"
              >
                <Download className="w-3.5 h-3.5 text-emerald-700" />
                <span>Tải xuống .XLSX đa Sheet ({groupedByCol.length} tab)</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white">
              <span>Xem trước {groupedByCol.length} nhóm sẽ tách theo "{effectiveSplitCol}"</span>
              <span className="text-slate-400 tabular-nums">{splitRows.length} dòng tổng</span>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[340px] overflow-y-auto">
              {groupedByCol.map(([groupName, rows]) => (
                <div key={groupName} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      Tab: {groupName}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5">
                      Mẫu dòng đầu: {Object.values(rows[0] || {}).slice(0, 3).join(' · ')}
                    </div>
                  </div>
                  <span className="text-xs font-bold tabular-nums text-emerald-700 dark:text-emerald-400 shrink-0">
                    {rows.length} dòng
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                Danh sách tệp chờ gộp ({mergeFiles.length} tệp ·{' '}
                <span className="tabular-nums">
                  {mergeFiles.reduce((acc, f) => acc + f.rows.length, 0)} dòng
                </span>
                )
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Tải thêm file từ các chi nhánh/phòng ban rồi chọn gộp thành 1 bảng tổng hoặc giữ thành nhiều tab trong 1 sổ.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                ref={mergeFileRef}
                type="file"
                multiple
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => {
                  void handleUploadMergeFiles(e.target.files);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => mergeFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Upload className="w-3.5 h-3.5 text-emerald-700" />
                <span>Thêm nhiều file .XLSX/.CSV</span>
              </button>
              <button
                type="button"
                onClick={() => handleRunMerge(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold"
              >
                <Merge className="w-3.5 h-3.5" />
                <span>Gộp vào 1 bảng tổng</span>
              </button>
              <button
                type="button"
                onClick={() => handleRunMerge(false)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Gộp thành nhiều Tab</span>
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
            {mergeFiles.map((f) => (
              <div key={f.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span className="font-semibold text-slate-900 dark:text-white truncate">{f.name}</span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-slate-500 tabular-nums">{f.rows.length} dòng</span>
                  <button
                    type="button"
                    onClick={() => setMergeFiles((prev) => prev.filter((x) => x.id !== f.id))}
                    className="p-1 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 8. FOCUS READER & 4-COLOR HIGHLIGHTER + 1-CLICK SUMMARY EXPORT
 * ========================================================================== */

interface HighlightExcerpt {
  id: string;
  text: string;
  color: 'yellow' | 'emerald' | 'sky' | 'rose';
  note: string;
  createdAt: number;
}

const HL_STYLES: Record<HighlightExcerpt['color'], { label: string; bg: string; dot: string }> = {
  yellow: { label: 'Ý chính (Vàng)', bg: 'bg-amber-100/80 dark:bg-amber-900/40 text-amber-950 dark:text-amber-100', dot: '#f59e0b' },
  emerald: { label: 'Điều khoản Đạt (Xanh ngọc)', bg: 'bg-emerald-100/80 dark:bg-emerald-900/40 text-emerald-950 dark:text-emerald-100', dot: '#10b981' },
  sky: { label: 'Số liệu / Mốc (Xanh dương)', bg: 'bg-sky-100/80 dark:bg-sky-900/40 text-sky-950 dark:text-sky-100', dot: '#0284c7' },
  rose: { label: 'Rủi ro / Cần sửa (Hồng)', bg: 'bg-rose-100/80 dark:bg-rose-900/40 text-rose-950 dark:text-rose-100', dot: '#e11d48' },
};

const DEFAULT_READER_PARAGRAPHS = [
  'ĐIỀU 1. PHẠM VI HỢP ĐỒNG & CAM KẾT DỊCH VỤ: Bên A đồng ý triển khai hệ sinh thái VinaOffice AI cho toàn bộ 150 nhân sự của Bên B trong thời hạn 12 tháng kể từ ngày ký kết biên bản bàn giao.',
  'ĐIỀU 2. GIÁ TRỊ & TIẾN ĐỘ THANH TOÁN: Tổng giá trị hợp đồng là 180.000.000 VNĐ (đã bao gồm thuế GTGT 8%). Bên B thanh toán 50% ngay sau khi ký và 50% còn lại trong vòng 07 ngày làm việc sau khi nghiệm thu đào tạo.',
  'ĐIỀU 3. BẢO MẬT DỮ LIỆU & CHỮ KÝ SỐ: Toàn bộ tài liệu nội bộ, hợp đồng và chứng từ được mã hóa AES-256 trên máy chủ an toàn, hỗ trợ kiểm chứng toàn vẹn mã băm SHA-256 cho từng văn bản phát hành.',
  'ĐIỀU 4. ĐIỀU KHOẢN PHẠT VI PHẠM: Trường hợp một trong hai bên chậm thực hiện nghĩa vụ quá 15 ngày làm việc mà không có lý do bất khả kháng, bên vi phạm chịu mức phạt 0,05%/ngày trên phần giá trị chậm thực hiện.',
];

export interface FocusReaderHighlighterPanelProps {
  lang: AppLanguage;
  allDocs: OfficeDocument[];
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
}

export const FocusReaderHighlighterPanel: React.FC<FocusReaderHighlighterPanelProps> = ({
  lang,
  allDocs,
  onCreateWordDoc,
}) => {
  const isVi = lang === 'vi';
  const wordDocs = useMemo(() => allDocs.filter((d) => d.type === 'word'), [allDocs]);
  const [selectedDocId, setSelectedDocId] = useState<string>(wordDocs[0]?.id || '__sample__');
  const [paperTheme, setPaperTheme] = useState<'sepia' | 'light' | 'dark'>('sepia');
  const [fontSize, setFontSize] = useState<number>(16);
  const [activeColor, setActiveColor] = useState<HighlightExcerpt['color']>('yellow');
  const [highlights, setHighlights] = useState<HighlightExcerpt[]>([]);
  const [toast, setToast] = useState('');

  const { docTitle, paragraphs } = useMemo(() => {
    const found = wordDocs.find((d) => d.id === selectedDocId);
    if (!found) {
      return { docTitle: 'Hợp đồng Triển khai Chuyển đổi số (Mẫu đọc rà soát)', paragraphs: DEFAULT_READER_PARAGRAPHS };
    }
    const html = (found.payload as WordPayload).html || '';
    const rawText = html
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<\/(p|div|h1|h2|h3|h4|li|tr)>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/[ \t]+/g, ' ');
    const list = rawText
      .split('\n')
      .map((s) => s.trim())
      .filter((s) => s.length >= 4);
    return {
      docTitle: found.title,
      paragraphs: list.length > 0 ? list : DEFAULT_READER_PARAGRAPHS,
    };
  }, [wordDocs, selectedDocId]);

  const handleCaptureSelection = () => {
    const sel = window.getSelection()?.toString().trim() || '';
    if (sel.length < 3) {
      setToast(isVi ? 'Hãy bôi đen 1 đoạn chữ trong bài đọc rồi bấm "Tô sáng đoạn chọn"!' : 'Highlight text first!');
      setTimeout(() => setToast(''), 2800);
      return;
    }
    setHighlights((prev) => [
      {
        id: `hl_${Date.now()}`,
        text: sel,
        color: activeColor,
        note: '',
        createdAt: Date.now(),
      },
      ...prev,
    ]);
    window.getSelection()?.removeAllRanges();
  };

  const handleQuickHighlightPara = (para: string) => {
    setHighlights((prev) => [
      {
        id: `hl_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        text: para,
        color: activeColor,
        note: '',
        createdAt: Date.now(),
      },
      ...prev,
    ]);
  };

  const handleExportSummaryDoc = () => {
    if (highlights.length === 0) return;
    const html = `
      <h2 style="color:#065f46;">BẢN TÓM TẮT ĐOẠN ĐÁNH DẤU — ${escapeHtml(docTitle)}</h2>
      <p style="color:#64748b;font-size:11pt;">Trích xuất từ Chế độ Đọc tập trung VinaOffice · Tổng cộng ${highlights.length} trích đoạn quan trọng.</p>
      <hr />
      ${highlights
        .map(
          (h, i) => `
          <div style="margin:10px 0;padding:10px 14px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;">
            <p style="margin:0 0 4px;font-size:10.5pt;font-weight:700;color:#0f172a;">#${i + 1} · ${HL_STYLES[h.color].label}</p>
            <p style="margin:0;font-size:12pt;">“${escapeHtml(h.text)}”</p>
            ${h.note ? `<p style="margin:6px 0 0;font-size:11pt;color:#047857;"><strong>Ghi chú:</strong> ${escapeHtml(h.note)}</p>` : ''}
          </div>`
        )
        .join('')}`;
    onCreateWordDoc(
      `Tóm tắt Rà soát · ${docTitle}`,
      { html, fontFamily: 'Times New Roman', pageSize: 'A4', margins: 'vn_official', zoom: 100 },
      'Tóm tắt Đọc sâu'
    );
    setToast(isVi ? 'Đã gom toàn bộ đoạn tô sáng sang tệp VinaDoc Tóm tắt mới!' : 'Exported highlights to VinaDoc!');
    setTimeout(() => setToast(''), 3500);
  };

  const paperClass =
    paperTheme === 'sepia'
      ? 'bg-[#fbf6ea] text-[#2c251b] border-[#e7dcc4]'
      : paperTheme === 'dark'
      ? 'bg-slate-900 text-slate-100 border-slate-700'
      : 'bg-white text-slate-900 border-slate-200';

  return (
    <div className="space-y-5">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {isVi ? 'Chế độ Đọc Tập trung & Bút Tô sáng 4 Màu' : 'Focus Reader & 4-Color Highlighter'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isVi
              ? 'Đọc hợp đồng/báo cáo dài không xao nhãng, đánh dấu 4 màu ý chính hoặc rủi ro và gom thành bản Tóm tắt VinaDoc chỉ với 1 chạm.'
              : 'Read long contracts distraction-free, mark key excerpts with 4 colors, and export a 1-click summary.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedDocId}
            onChange={(e) => setSelectedDocId(e.target.value)}
            className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs max-w-[230px]"
          >
            <option value="__sample__">Mẫu Hợp đồng Triển khai (4 Điều)</option>
            {wordDocs.map((d) => (
              <option key={d.id} value={d.id}>
                VinaDoc: {d.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={highlights.length === 0}
            onClick={handleExportSummaryDoc}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 text-white text-xs font-bold"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Gom {highlights.length} đoạn → VinaDoc</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Reader Controls Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-slate-500">Màu bút:</span>
          {(Object.keys(HL_STYLES) as HighlightExcerpt['color'][]).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setActiveColor(c)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                activeColor === c
                  ? 'border-slate-900 dark:border-white bg-slate-100 dark:bg-slate-800'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: HL_STYLES[c].dot }} />
              <span>{HL_STYLES[c].label.split(' ')[0]}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={handleCaptureSelection}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[11px] font-bold"
          >
            <Highlighter className="w-3.5 h-3.5" />
            <span>Tô sáng đoạn đang bôi đen</span>
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setFontSize((s) => Math.max(13, s - 1))}
            className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 font-semibold"
          >
            A-
          </button>
          <span className="tabular-nums text-[11px] text-slate-500">{fontSize}px</span>
          <button
            type="button"
            onClick={() => setFontSize((s) => Math.min(22, s + 1))}
            className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 font-semibold"
          >
            A+
          </button>
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden ml-1">
            {(['sepia', 'light', 'dark'] as const).map((th) => (
              <button
                key={th}
                type="button"
                onClick={() => setPaperTheme(th)}
                className={`px-2 py-1 text-[11px] font-semibold ${
                  paperTheme === th ? 'bg-emerald-700 text-white' : 'text-slate-500'
                }`}
              >
                {th === 'sepia' ? 'Kem' : th === 'light' ? 'Trắng' : 'Tối'}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Reading Paper */}
        <div className={`lg:col-span-7 rounded-2xl border p-6 sm:p-8 space-y-4 leading-relaxed ${paperClass}`}>
          <div className="flex items-center gap-2 text-xs font-semibold opacity-70">
            <BookOpen className="w-4 h-4" />
            <span>{docTitle}</span>
          </div>
          {paragraphs.map((p, idx) => (
            <div key={idx} className="group relative pr-8">
              <p style={{ fontSize: `${fontSize}px`, lineHeight: 1.75 }}>{p}</p>
              <button
                type="button"
                onClick={() => handleQuickHighlightPara(p)}
                title="Đánh dấu nhanh cả đoạn này"
                className="opacity-0 group-hover:opacity-100 absolute top-1 right-0 p-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 text-amber-700 dark:text-amber-300 transition-opacity"
              >
                <Highlighter className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        {/* Highlights Sidebar */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 dark:text-white">
              Trích đoạn đã đánh dấu ({highlights.length})
            </span>
            {highlights.length > 0 && (
              <button
                type="button"
                onClick={() => setHighlights([])}
                className="text-[11px] text-rose-600 hover:underline"
              >
                Xóa tất cả
              </button>
            )}
          </div>

          {highlights.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400 space-y-1.5">
              <Highlighter className="w-6 h-6 mx-auto opacity-40" />
              <p>Bôi đen câu chữ bên trái rồi bấm "Tô sáng đoạn đang bôi đen" hoặc rê chuột lên đoạn văn để đánh dấu nhanh.</p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {highlights.map((h) => (
                <div key={h.id} className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: HL_STYLES[h.color].dot }} />
                      {HL_STYLES[h.color].label}
                    </span>
                    <button
                      type="button"
                      onClick={() => setHighlights((prev) => prev.filter((x) => x.id !== h.id))}
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className={`text-xs p-2 rounded-md leading-relaxed ${HL_STYLES[h.color].bg}`}>
                    “{h.text}”
                  </p>
                  <input
                    type="text"
                    value={h.note}
                    onChange={(e) =>
                      setHighlights((prev) =>
                        prev.map((x) => (x.id === h.id ? { ...x, note: e.target.value } : x))
                      )
                    }
                    placeholder="Ghi chú riêng cho trích đoạn này..."
                    className="w-full h-8 px-2.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px]"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 9. 2-WAY MINDMAP STUDIO (MINDMAP ↔ VINADOC OUTLINE ↔ VINASLIDE DECK)
 * ========================================================================== */

interface MindMapBranch {
  id: string;
  title: string;
  color: string;
  children: string[];
}

const BRANCH_COLORS = ['#047857', '#1d4ed8', '#d97706', '#7c3aed', '#be123c', '#0891b2'];

const DEFAULT_MINDMAP_BRANCHES: MindMapBranch[] = [
  {
    id: 'b1',
    title: 'Mục tiêu Doanh thu 2026',
    color: '#047857',
    children: ['Tăng trưởng +45% tệp SME', 'Giảm tỷ lệ rời bỏ xuống < 3%', 'Mở rộng 3 khu vực trọng điểm'],
  },
  {
    id: 'b2',
    title: 'Vận hành & Tự động hóa',
    color: '#1d4ed8',
    children: ['Số hóa 100% trình ký VinaFlow QR', 'Chuẩn hóa 80 biểu mẫu NĐ 30', 'Đồng bộ dữ liệu VinaSheet tự động'],
  },
  {
    id: 'b3',
    title: 'Trải nghiệm Khách hàng',
    color: '#d97706',
    children: ['Onboarding hoàn chỉnh trong 15 phút', 'Hỗ trợ kỹ thuật trực tiếp 24/7'],
  },
  {
    id: 'b4',
    title: 'Nhân sự & Đào tạo',
    color: '#7c3aed',
    children: ['Đào tạo thực chiến theo phòng ban', 'Đánh giá KPI minh bạch hằng tháng'],
  },
];

export interface MindMapStudioPanelProps {
  lang: AppLanguage;
  allDocs: OfficeDocument[];
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
  onCreatePptDoc: (title: string, payload: PptPayload, folder?: string) => void;
}

export const MindMapStudioPanel: React.FC<MindMapStudioPanelProps> = ({
  lang,
  allDocs,
  onCreateWordDoc,
  onCreatePptDoc,
}) => {
  const isVi = lang === 'vi';
  const wordDocs = useMemo(() => allDocs.filter((d) => d.type === 'word'), [allDocs]);
  const [rootTitle, setRootTitle] = useState('Chiến lược Chuyển đổi số VinaOffice 2026');
  const [branches, setBranches] = useState<MindMapBranch[]>(DEFAULT_MINDMAP_BRANCHES);
  const [newBranchTitle, setNewBranchTitle] = useState('');
  const [toast, setToast] = useState('');

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const handleImportFromVinaDoc = (docId: string) => {
    const doc = wordDocs.find((d) => d.id === docId);
    if (!doc) return;
    const html = (doc.payload as WordPayload).html || '';
    const parser = new DOMParser();
    const dom = parser.parseFromString(html, 'text/html');
    const headings = Array.from(dom.querySelectorAll('h1, h2, h3, strong'));
    const nextBranches: MindMapBranch[] = [];
    headings.slice(0, 6).forEach((el, idx) => {
      const txt = (el.textContent || '').trim();
      if (txt.length < 3 || txt.length > 90) return;
      const subs: string[] = [];
      let sibling = el.nextElementSibling;
      let hops = 0;
      while (sibling && hops < 3 && !/^H[1-3]$/.test(sibling.tagName)) {
        const sTxt = (sibling.textContent || '').trim();
        if (sTxt.length >= 4) subs.push(sTxt.slice(0, 90));
        sibling = sibling.nextElementSibling;
        hops += 1;
      }
      nextBranches.push({
        id: `imp_${idx}_${Date.now()}`,
        title: txt,
        color: BRANCH_COLORS[idx % BRANCH_COLORS.length],
        children: subs.length > 0 ? subs : ['Ý triển khai chi tiết 1', 'Ý triển khai chi tiết 2'],
      });
    });
    if (nextBranches.length > 0) {
      setRootTitle(doc.title);
      setBranches(nextBranches);
      notify(isVi ? `Đã dựng Sơ đồ tư duy từ dàn ý "${doc.title}"!` : `Imported MindMap from "${doc.title}"!`);
    } else {
      notify(isVi ? 'Văn bản chưa có tiêu đề H1/H2 — bạn có thể thêm nhánh trực tiếp bên dưới.' : 'No headings found.');
    }
  };

  const handleExportVinaDoc = () => {
    const html = `
      <h1 style="color:#065f46;text-align:center;">${escapeHtml(rootTitle)}</h1>
      <p style="text-align:center;color:#64748b;font-size:11pt;"><em>Khởi tạo tự động từ Bản đồ Tư duy VinaOffice MindMap (${branches.length} nhánh nội dung)</em></p>
      ${branches
        .map(
          (b, i) => `
          <h2 style="color:${b.color};margin-top:16px;">${i + 1}. ${escapeHtml(b.title)}</h2>
          <ul>
            ${b.children.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}
          </ul>`
        )
        .join('')}`;
    onCreateWordDoc(
      `Dàn ý MindMap · ${rootTitle}`,
      { html, fontFamily: 'Times New Roman', pageSize: 'A4', margins: 'vn_official', zoom: 100 },
      'MindMap'
    );
    notify(isVi ? 'Đã chuyển Sơ đồ tư duy thành Dàn ý VinaDoc hoàn chỉnh!' : 'Exported MindMap to VinaDoc!');
  };

  const handleExportVinaSlide = () => {
    const coverSlide: PptPayload['slides'][0] = {
      id: `mm_cover_${Date.now()}`,
      title: rootTitle,
      layout: 'title',
      speakerNotes: `Giới thiệu tổng quan chủ đề ${rootTitle} gồm ${branches.length} trọng tâm chính.`,
      elements: [
        {
          id: `mm_h_${Date.now()}`,
          type: 'heading',
          x: 8,
          y: 28,
          w: 84,
          h: 24,
          content: rootTitle,
          fontSize: 36,
          bold: true,
          align: 'center',
        },
        {
          id: `mm_sub_${Date.now()}`,
          type: 'text',
          x: 14,
          y: 56,
          w: 72,
          h: 18,
          content: branches.map((b, i) => `${i + 1}. ${b.title}`).join('   ·   '),
          fontSize: 16,
          align: 'center',
        },
      ],
    };

    const branchSlides: PptPayload['slides'] = branches.map((b, idx) => ({
      id: `mm_s_${idx}_${Date.now()}`,
      title: `${idx + 1}. ${b.title}`,
      layout: 'bullets',
      speakerNotes: `Trình bày chi tiết nhánh ${b.title}.`,
      elements: [
        {
          id: `mm_bh_${idx}_${Date.now()}`,
          type: 'heading',
          x: 6,
          y: 8,
          w: 88,
          h: 16,
          content: `${idx + 1}. ${b.title}`,
          fontSize: 28,
          bold: true,
          color: b.color,
        },
        {
          id: `mm_bb_${idx}_${Date.now()}`,
          type: 'bullets',
          x: 8,
          y: 28,
          w: 84,
          h: 58,
          content: b.children.join('\n'),
          fontSize: 18,
        },
      ],
    }));

    onCreatePptDoc(
      `Slide MindMap · ${rootTitle}`,
      {
        theme: 'emerald',
        transition: 'morph',
        activeSlideIndex: 0,
        slides: [coverSlide, ...branchSlides],
      },
      'MindMap'
    );
    notify(
      isVi
        ? `Đã tạo Bộ Slide VinaSlide (${branches.length + 1} trang, hiệu ứng Morph) từ MindMap!`
        : `Created ${branches.length + 1}-slide VinaSlide deck from MindMap!`
    );
  };

  return (
    <div className="space-y-5">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {isVi ? 'Bản đồ Tư duy 2 Chiều (MindMap ↔ VinaDoc & VinaSlide)' : 'Two-Way MindMap ↔ VinaDoc & VinaSlide'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isVi
              ? 'Lập sơ đồ tư duy trực quan rồi chuyển 1 chạm thành Dàn ý VinaDoc hoặc Bộ Slide thuyết trình hiệu ứng Morph — và ngược lại.'
              : 'Brainstorm visually and convert 1-click into a structured VinaDoc outline or VinaSlide Morph presentation.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {wordDocs.length > 0 && (
            <select
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) handleImportFromVinaDoc(e.target.value);
              }}
              className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs max-w-[190px]"
            >
              <option value="">Nhập từ VinaDoc...</option>
              {wordDocs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={handleExportVinaDoc}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-xs font-bold hover:bg-blue-100"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>→ Dàn ý VinaDoc</span>
          </button>
          <button
            type="button"
            onClick={handleExportVinaSlide}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold"
          >
            <Presentation className="w-3.5 h-3.5" />
            <span>→ Bộ VinaSlide</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Visual MindMap Canvas */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 p-5 overflow-x-auto">
        <div className="min-w-[680px] flex flex-col items-center gap-6">
          {/* Root Node */}
          <div className="px-5 py-3 rounded-2xl bg-slate-900 dark:bg-emerald-700 text-white shadow-md flex items-center gap-2.5 max-w-xl w-full">
            <GitFork className="w-5 h-5 text-emerald-300 shrink-0" />
            <input
              type="text"
              value={rootTitle}
              onChange={(e) => setRootTitle(e.target.value)}
              className="flex-1 bg-transparent text-sm font-extrabold text-white focus:outline-none text-center"
            />
          </div>

          {/* Connecting line */}
          <div className="w-0.5 h-5 bg-slate-300 dark:bg-slate-700 -my-4" />

          {/* Branches Grid */}
          <div className="w-full grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {branches.map((branch) => (
              <div
                key={branch.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col"
              >
                <div
                  className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-white"
                  style={{ backgroundColor: branch.color }}
                >
                  <input
                    type="text"
                    value={branch.title}
                    onChange={(e) =>
                      setBranches((prev) =>
                        prev.map((b) => (b.id === branch.id ? { ...b, title: e.target.value } : b))
                      )
                    }
                    className="flex-1 bg-transparent text-xs font-bold text-white focus:outline-none min-w-0"
                  />
                  {branches.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setBranches((prev) => prev.filter((b) => b.id !== branch.id))}
                      className="p-0.5 rounded hover:bg-white/20 shrink-0"
                      title="Xóa nhánh"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="p-3 space-y-2 flex-1">
                  {branch.children.map((child, cIdx) => (
                    <div key={cIdx} className="flex items-center gap-1.5">
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: branch.color }}
                      />
                      <input
                        type="text"
                        value={child}
                        onChange={(e) =>
                          setBranches((prev) =>
                            prev.map((b) =>
                              b.id === branch.id
                                ? {
                                    ...b,
                                    children: b.children.map((v, i) => (i === cIdx ? e.target.value : v)),
                                  }
                                : b
                            )
                          )
                        }
                        className="flex-1 h-7 px-2 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 text-[11.5px] text-slate-800 dark:text-slate-100"
                      />
                      {branch.children.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setBranches((prev) =>
                              prev.map((b) =>
                                b.id === branch.id
                                  ? { ...b, children: b.children.filter((_, i) => i !== cIdx) }
                                  : b
                              )
                            )
                          }
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setBranches((prev) =>
                        prev.map((b) =>
                          b.id === branch.id
                            ? { ...b, children: [...b.children, 'Ý tưởng mới...'] }
                            : b
                        )
                      )
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-emerald-700 pt-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Thêm ý con</span>
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Add new branch bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newBranchTitle.trim()) return;
              setBranches((prev) => [
                ...prev,
                {
                  id: `b_${Date.now()}`,
                  title: newBranchTitle.trim(),
                  color: BRANCH_COLORS[prev.length % BRANCH_COLORS.length],
                  children: ['Nội dung trọng tâm 1', 'Nội dung trọng tâm 2'],
                },
              ]);
              setNewBranchTitle('');
            }}
            className="flex items-center gap-2 pt-2"
          >
            <input
              type="text"
              value={newBranchTitle}
              onChange={(e) => setNewBranchTitle(e.target.value)}
              placeholder="Thêm nhánh chính mới (VD: Ngân sách & Rủi ro)..."
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-72"
            />
            <button
              type="submit"
              className="h-9 px-3.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Thêm nhánh</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
