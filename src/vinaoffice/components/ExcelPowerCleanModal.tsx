import React, { useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Columns,
  Copy,
  GitCompare,
  Layers,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { AppLanguage, CellStyle, ExcelSheet } from '../types';
import { colIndexToLetter, evaluateCell } from '../utils/formulaEngine';
import { removeVietnameseDiacritics, toTitleCaseVi } from '../utils/vietnameseTextUtils';

interface ExcelPowerCleanModalProps {
  lang: AppLanguage;
  sheets: ExcelSheet[];
  activeSheet: ExcelSheet;
  onUpdateActiveSheet: (nextCells: Record<string, string>, nextStyles?: Record<string, CellStyle>, message?: string) => void;
  onClose: () => void;
}

function getSheetBounds(sheet: ExcelSheet): { maxRow: number; maxCol: number } {
  let maxRow = 1;
  let maxCol = 1;
  for (const key of Object.keys(sheet.cells)) {
    const m = key.match(/^([A-Z]+)(\d+)$/);
    if (!m) continue;
    const colIdx = m[1].charCodeAt(0) - 65 + 1;
    const rowIdx = Number(m[2]);
    if (rowIdx > maxRow) maxRow = rowIdx;
    if (colIdx > maxCol) maxCol = colIdx;
  }
  return { maxRow: Math.min(200, maxRow), maxCol: Math.min(20, maxCol) };
}

export const ExcelPowerCleanModal: React.FC<ExcelPowerCleanModalProps> = ({
  lang,
  sheets,
  activeSheet,
  onUpdateActiveSheet,
  onClose,
}) => {
  const [tab, setTab] = useState<'split_name' | 'clean_merge' | 'dedupe' | 'diff' | 'convert'>('split_name');
  const bounds = useMemo(() => getSheetBounds(activeSheet), [activeSheet]);
  const colOptions = useMemo(
    () => Array.from({ length: Math.max(8, bounds.maxCol) }, (_, i) => colIndexToLetter(i)),
    [bounds.maxCol]
  );

  // Tab 1: Split full name / delimiter
  const [splitCol, setSplitCol] = useState('A');
  const [destCol1, setDestCol1] = useState('B');
  const [destCol2, setDestCol2] = useState('C');
  const [splitMode, setSplitMode] = useState<'vn_name' | 'comma' | 'dash' | 'space'>('vn_name');

  // Tab 2: Merge & Normalize
  const [mergeColA, setMergeColA] = useState('A');
  const [mergeColB, setMergeColB] = useState('B');
  const [mergeDest, setMergeDest] = useState('C');
  const [mergeSep, setMergeSep] = useState(' ');
  const [cleanCol, setCleanCol] = useState('A');

  // Tab 3: Dedupe
  const [dedupeCol, setDedupeCol] = useState('A');

  // Tab 4: Diff 2 Sheets
  const otherSheets = sheets.filter((s) => s.id !== activeSheet.id);
  const [compareSheetId, setCompareSheetId] = useState(otherSheets[0]?.id || '');

  // Tab 5: Convert CSV / JSON / Word HTML
  const [importText, setImportText] = useState('');
  const [copiedType, setCopiedType] = useState('');
  const [notice, setNotice] = useState('');

  const handleSplitColumn = () => {
    const next = { ...activeSheet.cells };
    let changed = 0;
    for (let r = 1; r <= bounds.maxRow; r++) {
      const raw = (activeSheet.cells[`${splitCol}${r}`] || '').trim();
      if (!raw) continue;
      if (r === 1 && splitMode === 'vn_name' && /họ|tên|name/i.test(raw)) {
        next[`${destCol1}1`] = 'Họ & Tên đệm';
        next[`${destCol2}1`] = 'Tên';
        continue;
      }
      let p1 = raw;
      let p2 = '';
      if (splitMode === 'vn_name') {
        const parts = raw.split(/\s+/);
        if (parts.length >= 2) {
          p2 = parts.pop() || '';
          p1 = parts.join(' ');
        }
      } else {
        const sep = splitMode === 'comma' ? ',' : splitMode === 'dash' ? '-' : ' ';
        const idx = raw.indexOf(sep);
        if (idx >= 0) {
          p1 = raw.slice(0, idx).trim();
          p2 = raw.slice(idx + 1).trim();
        }
      }
      next[`${destCol1}${r}`] = p1;
      next[`${destCol2}${r}`] = p2;
      changed++;
    }
    onUpdateActiveSheet(next, undefined, `Đã tách ${changed} dòng từ cột ${splitCol} sang ${destCol1} & ${destCol2}`);
    setNotice(`Đã tách xong ${changed} dòng!`);
  };

  const handleMergeColumns = () => {
    const next = { ...activeSheet.cells };
    let changed = 0;
    for (let r = 1; r <= bounds.maxRow; r++) {
      const a = (activeSheet.cells[`${mergeColA}${r}`] || '').trim();
      const b = (activeSheet.cells[`${mergeColB}${r}`] || '').trim();
      if (!a && !b) continue;
      next[`${mergeDest}${r}`] = a && b ? `${a}${mergeSep}${b}` : a || b;
      changed++;
    }
    onUpdateActiveSheet(next, undefined, `Đã gộp cột ${mergeColA} + ${mergeColB} → ${mergeDest} (${changed} dòng)`);
    setNotice(`Đã gộp ${changed} dòng vào cột ${mergeDest}!`);
  };

  const handleNormalizeColumn = (action: 'phone_vn' | 'title_case' | 'trim' | 'no_diacritics') => {
    const next = { ...activeSheet.cells };
    let count = 0;
    for (let r = 2; r <= bounds.maxRow; r++) {
      const key = `${cleanCol}${r}`;
      const raw = activeSheet.cells[key];
      if (!raw || raw.startsWith('=')) continue;
      let val = raw;
      if (action === 'phone_vn') {
        let digits = raw.replace(/\D/g, '');
        if (digits.startsWith('84') && digits.length >= 11) digits = `0${digits.slice(2)}`;
        if (digits.length === 9 && /^[35789]/.test(digits)) digits = `0${digits}`;
        val = digits.length === 10 ? `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}` : digits || raw;
      } else if (action === 'title_case') {
        val = toTitleCaseVi(raw.replace(/\s+/g, ' ').trim());
      } else if (action === 'trim') {
        val = raw.replace(/\s+/g, ' ').trim();
      } else if (action === 'no_diacritics') {
        val = removeVietnameseDiacritics(raw);
      }
      if (val !== raw) {
        next[key] = val;
        count++;
      }
    }
    onUpdateActiveSheet(next, undefined, `Đã chuẩn hóa ${count} ô tại cột ${cleanCol}`);
    setNotice(`Đã chuẩn hóa ${count} ô dữ liệu ở cột ${cleanCol}!`);
  };

  const duplicateRows = useMemo(() => {
    const seen = new Set<string>();
    const dupes: number[] = [];
    for (let r = 2; r <= bounds.maxRow; r++) {
      const val = (activeSheet.cells[`${dedupeCol}${r}`] || '').trim().toLowerCase();
      if (!val) continue;
      if (seen.has(val)) dupes.push(r);
      else seen.add(val);
    }
    return dupes;
  }, [activeSheet.cells, bounds.maxRow, dedupeCol]);

  const handleRemoveDuplicates = () => {
    if (duplicateRows.length === 0) return;
    const dupeSet = new Set(duplicateRows);
    const nextCells: Record<string, string> = {};
    const nextStyles: Record<string, CellStyle> = {};
    let targetRow = 1;
    for (let r = 1; r <= bounds.maxRow; r++) {
      if (dupeSet.has(r)) continue;
      for (let c = 0; c < bounds.maxCol; c++) {
        const col = colIndexToLetter(c);
        const oldKey = `${col}${r}`;
        const newKey = `${col}${targetRow}`;
        if (activeSheet.cells[oldKey] !== undefined) nextCells[newKey] = activeSheet.cells[oldKey];
        if (activeSheet.styles[oldKey]) nextStyles[newKey] = activeSheet.styles[oldKey];
      }
      targetRow++;
    }
    onUpdateActiveSheet(nextCells, nextStyles, `Đã xóa ${duplicateRows.length} dòng trùng theo cột ${dedupeCol}`);
    setNotice(`Đã dọn sạch ${duplicateRows.length} dòng trùng lặp!`);
  };

  // Sheet Diff calculation
  const diffEntries = useMemo(() => {
    const target = sheets.find((s) => s.id === compareSheetId);
    if (!target) return [];
    const allKeys = Array.from(new Set([...Object.keys(activeSheet.cells), ...Object.keys(target.cells)])).sort();
    const diffs: Array<{ ref: string; currentVal: string; otherVal: string }> = [];
    for (const ref of allKeys) {
      const v1 = String(evaluateCell(ref, activeSheet.cells) ?? '').trim();
      const v2 = String(evaluateCell(ref, target.cells) ?? '').trim();
      if (v1 !== v2) {
        diffs.push({ ref, currentVal: v1 || '(trống)', otherVal: v2 || '(trống)' });
      }
    }
    return diffs;
  }, [activeSheet.cells, compareSheetId, sheets]);

  const highlightDiffCells = () => {
    const nextStyles = { ...activeSheet.styles };
    for (const d of diffEntries) {
      nextStyles[d.ref] = { ...(nextStyles[d.ref] || {}), bg: '#fef08a', color: '#991b1b', bold: true };
    }
    onUpdateActiveSheet(activeSheet.cells, nextStyles, `Đã bôi vàng ${diffEntries.length} ô sai lệch giữa 2 sheet`);
    setNotice(`Đã đánh dấu nổi bật ${diffEntries.length} ô lệch trên sheet "${activeSheet.name}"!`);
  };

  // Export Conversions (CSV / JSON / Word HTML Table)
  const exportedData = useMemo(() => {
    const matrix: string[][] = [];
    for (let r = 1; r <= bounds.maxRow; r++) {
      const row: string[] = [];
      let hasData = false;
      for (let c = 0; c < bounds.maxCol; c++) {
        const ref = `${colIndexToLetter(c)}${r}`;
        const v = String(evaluateCell(ref, activeSheet.cells) ?? '').trim();
        if (v) hasData = true;
        row.push(v);
      }
      if (hasData) matrix.push(row);
    }
    const csv = matrix.map((row) => row.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
    const headers = matrix[0] || [];
    const jsonArr = matrix.slice(1).map((row) => {
      const obj: Record<string, string> = {};
      headers.forEach((h, i) => {
        obj[h || `Col_${i + 1}`] = row[i] || '';
      });
      return obj;
    });
    const json = JSON.stringify(jsonArr, null, 2);
    const wordHtml = `<table style="width:100%;border-collapse:collapse;"><thead><tr>${headers
      .map((h) => `<th>${h}</th>`)
      .join('')}</tr></thead><tbody>${matrix
      .slice(1)
      .map((row) => `<tr>${row.map((v) => `<td>${v}</td>`).join('')}</tr>`)
      .join('')}</tbody></table>`;
    return { csv, json, wordHtml };
  }, [activeSheet.cells, bounds]);

  const copyPayload = async (type: 'csv' | 'json' | 'html', content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedType(type);
      setTimeout(() => setCopiedType(''), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleImportCsvOrJson = () => {
    const raw = importText.trim();
    if (!raw) return;
    let rows: string[][] = [];
    if (raw.startsWith('[') || raw.startsWith('{')) {
      try {
        const parsed = JSON.parse(raw);
        const arr = Array.isArray(parsed) ? parsed : [parsed];
        const keys = Array.from(new Set(arr.flatMap((o) => Object.keys(o || {}))));
        rows = [keys, ...arr.map((o) => keys.map((k) => String((o as Record<string, unknown>)[k] ?? '')))];
      } catch {
        setNotice('JSON không hợp lệ.');
        return;
      }
    } else {
      rows = raw.split(/\r?\n/).map((line) => line.split(/[,\t;]/).map((c) => c.replace(/^"|"$/g, '').trim()));
    }
    const nextCells = { ...activeSheet.cells };
    rows.forEach((r, rIdx) => {
      r.slice(0, 20).forEach((val, cIdx) => {
        nextCells[`${colIndexToLetter(cIdx)}${rIdx + 1}`] = val;
      });
    });
    onUpdateActiveSheet(nextCells, undefined, `Đã nạp ${rows.length} dòng từ CSV/JSON vào sheet`);
    setNotice(`Đã nạp ${rows.length} dòng dữ liệu vào sheet!`);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
            <Sparkles className="w-4 h-4 text-emerald-600" />
            <span>{lang === 'vi' ? 'Excel Power Clean · Tách/Gộp Cột · So sánh 2 Sheet (Diff) · CSV/JSON' : 'Excel Power Clean & Sheet Diff'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 flex flex-wrap gap-1.5 text-xs">
          {[
            { id: 'split_name', label: 'Tách Họ & Tên / Cột', icon: Columns },
            { id: 'clean_merge', label: 'Gộp cột & Chuẩn hóa SĐT', icon: Layers },
            { id: 'dedupe', label: 'Xóa dòng trùng', icon: Trash2 },
            { id: 'diff', label: 'So sánh 2 Sheet (Diff)', icon: GitCompare },
            { id: 'convert', label: 'CSV / JSON / Word HTML', icon: Code2 },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id as typeof tab);
                  setNotice('');
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold ${
                  tab === t.id ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {t.label}
              </button>
            );
          })}
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4 text-xs">
          {tab === 'split_name' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block font-semibold mb-1">Cột gốc:</label>
                  <select value={splitCol} onChange={(e) => setSplitCol(e.target.value)} className="w-full px-2.5 py-2 rounded border dark:bg-slate-800">
                    {colOptions.map((c) => <option key={c} value={c}>Cột {c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Cột đích 1 (Họ đệm):</label>
                  <select value={destCol1} onChange={(e) => setDestCol1(e.target.value)} className="w-full px-2.5 py-2 rounded border dark:bg-slate-800">
                    {colOptions.map((c) => <option key={c} value={c}>Cột {c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Cột đích 2 (Tên):</label>
                  <select value={destCol2} onChange={(e) => setDestCol2(e.target.value)} className="w-full px-2.5 py-2 rounded border dark:bg-slate-800">
                    {colOptions.map((c) => <option key={c} value={c}>Cột {c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Kiểu tách:</label>
                  <select value={splitMode} onChange={(e) => setSplitMode(e.target.value as typeof splitMode)} className="w-full px-2.5 py-2 rounded border dark:bg-slate-800">
                    <option value="vn_name">Tách Họ đệm | Tên VN</option>
                    <option value="comma">Theo dấu phẩy (,)</option>
                    <option value="dash">Theo dấu gạch (-)</option>
                    <option value="space">Theo khoảng trắng đầu</option>
                  </select>
                </div>
              </div>
              <button type="button" onClick={handleSplitColumn} className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold">
                Thực hiện Tách cột ngay
              </button>
            </div>
          )}

          {tab === 'clean_merge' && (
            <div className="space-y-5">
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2.5">
                <div className="font-bold">1. Chuẩn hóa nhanh 1 cột dữ liệu</div>
                <div className="flex flex-wrap items-center gap-2">
                  <select value={cleanCol} onChange={(e) => setCleanCol(e.target.value)} className="px-2.5 py-1.5 rounded border dark:bg-slate-800">
                    {colOptions.map((c) => <option key={c} value={c}>Cột {c}</option>)}
                  </select>
                  <button type="button" onClick={() => handleNormalizeColumn('phone_vn')} className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold">Chuẩn hóa SĐT VN (0xxx)</button>
                  <button type="button" onClick={() => handleNormalizeColumn('title_case')} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold">Viết Hoa Tên Riêng</button>
                  <button type="button" onClick={() => handleNormalizeColumn('trim')} className="px-3 py-1.5 rounded-lg bg-slate-700 text-white font-semibold">Xóa khoảng trắng thừa</button>
                  <button type="button" onClick={() => handleNormalizeColumn('no_diacritics')} className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-semibold">Bỏ dấu Tiếng Việt</button>
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2.5">
                <div className="font-bold">2. Gộp 2 cột thành 1 cột</div>
                <div className="grid grid-cols-4 gap-2">
                  <select value={mergeColA} onChange={(e) => setMergeColA(e.target.value)} className="px-2 py-1.5 rounded border dark:bg-slate-800">
                    {colOptions.map((c) => <option key={c} value={c}>Cột 1: {c}</option>)}
                  </select>
                  <select value={mergeColB} onChange={(e) => setMergeColB(e.target.value)} className="px-2 py-1.5 rounded border dark:bg-slate-800">
                    {colOptions.map((c) => <option key={c} value={c}>Cột 2: {c}</option>)}
                  </select>
                  <input value={mergeSep} onChange={(e) => setMergeSep(e.target.value)} placeholder="Ký tự nối" className="px-2 py-1.5 rounded border dark:bg-slate-800" />
                  <select value={mergeDest} onChange={(e) => setMergeDest(e.target.value)} className="px-2 py-1.5 rounded border dark:bg-slate-800">
                    {colOptions.map((c) => <option key={c} value={c}>Ghi vào: {c}</option>)}
                  </select>
                </div>
                <button type="button" onClick={handleMergeColumns} className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold">
                  Gộp cột ngay
                </button>
              </div>
            </div>
          )}

          {tab === 'dedupe' && (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <span className="font-semibold">Kiểm tra trùng lặp theo cột:</span>
                <select value={dedupeCol} onChange={(e) => setDedupeCol(e.target.value)} className="px-3 py-1.5 rounded border dark:bg-slate-800">
                  {colOptions.map((c) => <option key={c} value={c}>Cột {c}</option>)}
                </select>
              </div>
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900">
                Phát hiện <strong>{duplicateRows.length}</strong> dòng trùng giá trị tại cột {dedupeCol}
                {duplicateRows.length > 0 ? ` (các hàng: ${duplicateRows.slice(0, 12).join(', ')})` : ''}.
              </div>
              <button
                type="button"
                disabled={duplicateRows.length === 0}
                onClick={handleRemoveDuplicates}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold disabled:opacity-40"
              >
                Xóa sạch {duplicateRows.length} dòng trùng lặp
              </button>
            </div>
          )}

          {tab === 'diff' && (
            <div className="space-y-3">
              {otherSheets.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-500">
                  Sổ tính hiện mới có 1 sheet ("{activeSheet.name}"). Hãy tạo thêm sheet thứ 2 để đối chiếu sai lệch từng ô!
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">Đối chiếu "{activeSheet.name}" với:</span>
                      <select value={compareSheetId} onChange={(e) => setCompareSheetId(e.target.value)} className="px-3 py-1.5 rounded border dark:bg-slate-800">
                        {otherSheets.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                      </select>
                    </div>
                    <button
                      type="button"
                      disabled={diffEntries.length === 0}
                      onClick={highlightDiffCells}
                      className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-semibold disabled:opacity-40"
                    >
                      Bôi màu {diffEntries.length} ô lệch trên Sheet
                    </button>
                  </div>

                  {diffEntries.length === 0 ? (
                    <div className="p-3 rounded-lg bg-emerald-50 text-emerald-700 font-semibold">
                      Hai sheet khớp hoàn toàn 100%, không có ô nào sai lệch!
                    </div>
                  ) : (
                    <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700">
                      <table className="w-full text-xs">
                        <thead className="bg-slate-100 dark:bg-slate-800">
                          <tr>
                            <th className="px-2.5 py-1.5 text-left">Ô</th>
                            <th className="px-2.5 py-1.5 text-left">{activeSheet.name}</th>
                            <th className="px-2.5 py-1.5 text-left">{otherSheets.find((s) => s.id === compareSheetId)?.name}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                          {diffEntries.slice(0, 60).map((d) => (
                            <tr key={d.ref}>
                              <td className="px-2.5 py-1.5 font-mono font-bold text-blue-700">{d.ref}</td>
                              <td className="px-2.5 py-1.5 bg-amber-50/70 dark:bg-amber-950/30">{d.currentVal}</td>
                              <td className="px-2.5 py-1.5 bg-rose-50/70 dark:bg-rose-950/30">{d.otherVal}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {tab === 'convert' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => copyPayload('csv', exportedData.csv)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold">
                  {copiedType === 'csv' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} Copy CSV
                </button>
                <button type="button" onClick={() => copyPayload('json', exportedData.json)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold">
                  {copiedType === 'json' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} Copy JSON
                </button>
                <button type="button" onClick={() => copyPayload('html', exportedData.wordHtml)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold">
                  {copiedType === 'html' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} Copy Bảng Word HTML
                </button>
              </div>
              <div>
                <label className="block font-semibold mb-1">Dán nhanh dữ liệu CSV hoặc JSON để nạp thẳng vào Sheet hiện tại:</label>
                <textarea
                  rows={5}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder={'Họ tên,Phòng ban,Lương\nNguyễn Văn An,Kinh doanh,18000000\nTrần Thị Bình,Kế toán,16500000'}
                  className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                />
                <button type="button" onClick={handleImportCsvOrJson} className="mt-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold">
                  Nạp CSV / JSON vào Sheet
                </button>
              </div>
            </div>
          )}

          {notice && <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-medium">{notice}</div>}
        </div>
      </div>
    </div>
  );
};
