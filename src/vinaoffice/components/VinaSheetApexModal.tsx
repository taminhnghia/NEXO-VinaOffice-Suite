import { memberAuthFetch } from '../../utils/memberAuth';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardPlus,
  FileText,
  Globe,
  Kanban,
  Languages,
  Loader2,
  Plus,
  Printer,
  QrCode,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  ExcelPayload,
  ExcelSheet,
  OfficeDocument,
  WordPayload,
} from '../types';
import { colIndexToLetter, evaluateCell, parseCellRef } from '../utils/formulaEngine';
import { removeVietnameseDiacritics } from '../utils/vietnameseTextUtils';
import { buildVietQrPayload, renderQrPngDataUrl, VN_BANKS } from '../utils/vietQrAndBarcode';

export type VinaSheetApexTab =
  | 'multi_view'
  | 'nl2formula'
  | 'reconcile'
  | 'vietqr_cards'
  | 'translate';

interface VinaSheetApexModalProps {
  open: boolean;
  initialTab?: VinaSheetApexTab;
  title: string;
  payload: ExcelPayload;
  selectedCell: string;
  lang: AppLanguage;
  allDocs?: OfficeDocument[];
  onClose: () => void;
  onChange: (next: ExcelPayload) => void;
  onCreateWordDoc?: (docTitle: string, wordPayload: WordPayload) => void;
}

interface ParsedRow {
  rowNum: number;
  values: Record<string, string>;
  displayValues: Record<string, string>;
}

interface ReconcileRow {
  key: string;
  labelA: string;
  labelB: string;
  amountA: number | null;
  amountB: number | null;
  diff: number;
  status: 'matched' | 'diff' | 'only_a' | 'only_b';
}

interface NlFormulaResult {
  formula: string;
  explanation: string;
  parts: Array<{ token: string; meaning: string }>;
  tip: string;
}

function parseNumeric(raw: string | number | boolean): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  if (typeof raw === 'boolean') return 0;
  const cleaned = String(raw || '').replace(/[^\d.-]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function parseDateFlexible(raw: string): Date | null {
  const s = String(raw || '').trim();
  if (!s) return null;
  const vnMatch = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (vnMatch) {
    const d = new Date(Number(vnMatch[3]), Number(vnMatch[2]) - 1, Number(vnMatch[1]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const isoMatch = s.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (isoMatch) {
    const d = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

function inspectSheetTable(sheet: ExcelSheet): {
  cols: Array<{ letter: string; header: string }>;
  rows: ParsedRow[];
  maxRow: number;
} {
  let maxColIdx = 0;
  let maxRow = 1;
  Object.keys(sheet.cells).forEach((k) => {
    const ref = parseCellRef(k);
    if (!ref) return;
    if (ref.col > maxColIdx) maxColIdx = ref.col;
    if (ref.row > maxRow) maxRow = ref.row;
  });

  const cols: Array<{ letter: string; header: string }> = [];
  for (let c = 0; c <= Math.min(maxColIdx, 18); c += 1) {
    const letter = colIndexToLetter(c);
    const header = (sheet.cells[`${letter}1`] || '').trim() || `Cột ${letter}`;
    cols.push({ letter, header });
  }

  const rows: ParsedRow[] = [];
  for (let r = 2; r <= Math.min(maxRow, 150); r += 1) {
    const values: Record<string, string> = {};
    const displayValues: Record<string, string> = {};
    let hasAny = false;
    for (const col of cols) {
      const ref = `${col.letter}${r}`;
      const raw = sheet.cells[ref] ?? '';
      if (raw !== '') hasAny = true;
      values[col.letter] = raw;
      if (raw.startsWith('=')) {
        const evaluated = evaluateCell(ref, sheet.cells, new Set(), sheet.namedRanges);
        displayValues[col.letter] = String(evaluated ?? '');
      } else {
        displayValues[col.letter] = raw;
      }
    }
    if (hasAny) {
      const rowAllText = removeVietnameseDiacritics(Object.values(displayValues).join(' ').toLowerCase());
      if (!/^(tong cong|tong tien|total|grand total)\b/.test(rowAllText.trim())) {
        rows.push({ rowNum: r, values, displayValues });
      }
    }
  }
  return { cols, rows, maxRow };
}

export const VinaSheetApexModal: React.FC<VinaSheetApexModalProps> = ({
  open,
  initialTab = 'multi_view',
  title,
  payload,
  selectedCell,
  lang,
  allDocs = [],
  onClose,
  onChange,
  onCreateWordDoc,
}) => {
  const isEn = lang === 'en';
  const [activeTab, setActiveTab] = useState<VinaSheetApexTab>(initialTab);
  const [toastMsg, setToastMsg] = useState('');

  const activeSheet = useMemo(
    () => payload.sheets.find((s) => s.id === payload.activeSheetId) || payload.sheets[0],
    [payload]
  );

  const tableInfo = useMemo(() => inspectSheetTable(activeSheet), [activeSheet]);

  // Multi-View state
  const [subView, setSubView] = useState<'kanban' | 'calendar' | 'dashboard'>('kanban');
  const [titleCol, setTitleCol] = useState('B');
  const [statusCol, setStatusCol] = useState('F');
  const [dateCol, setDateCol] = useState('D');
  const [amountCol, setAmountCol] = useState('E');
  const [draggedRow, setDraggedRow] = useState<number | null>(null);

  // Auto-detect best columns whenever active sheet changes
  useEffect(() => {
    const cols = tableInfo.cols;
    if (cols.length === 0) return;
    const findByPattern = (re: RegExp, fallbackIdx: number) => {
      const hit = cols.find((c) => re.test(removeVietnameseDiacritics(c.header.toLowerCase())));
      return hit ? hit.letter : cols[Math.min(fallbackIdx, cols.length - 1)]?.letter || 'A';
    };
    setTitleCol(findByPattern(/(ten|hang muc|dau viec|khach hang|san pham|title|name|task|noi dung)/, 1));
    setStatusCol(findByPattern(/(trang thai|status|tinh trang|giai doan|stage|nhom)/, Math.max(0, cols.length - 1)));
    setDateCol(findByPattern(/(ngay|han|deadline|date|thoi gian)/, Math.min(3, cols.length - 1)));
    setAmountCol(findByPattern(/(tien|ngan sach|doanh thu|luong|cong no|gia|amount|total|budget|value)/, Math.min(4, cols.length - 1)));
  }, [activeSheet.id, tableInfo.cols.length]);

  // NL2Formula state
  const [nlQuery, setNlQuery] = useState('');
  const [nlLoading, setNlLoading] = useState(false);
  const [nlError, setNlError] = useState('');
  const [nlResult, setNlResult] = useState<NlFormulaResult | null>(null);

  // Reconciliation state
  const availableSources = useMemo(() => {
    const list: Array<{ id: string; label: string; sheet: ExcelSheet }> = [];
    payload.sheets.forEach((sh) => {
      list.push({ id: `cur::${sh.id}`, label: `${title} · ${sh.name}`, sheet: sh });
    });
    allDocs
      .filter((d) => d.type === 'excel' && (d.payload as ExcelPayload | undefined)?.sheets?.length)
      .forEach((d) => {
        const xl = d.payload as ExcelPayload;
        xl.sheets.forEach((sh) => {
          const cid = `doc::${d.id}::${sh.id}`;
          if (d.title !== title || sh.id !== activeSheet.id) {
            list.push({ id: cid, label: `${d.title} · ${sh.name}`, sheet: sh });
          }
        });
      });
    return list;
  }, [payload.sheets, allDocs, title, activeSheet.id]);

  const [sourceAId, setSourceAId] = useState(`cur::${activeSheet.id}`);
  const [sourceBId, setSourceBId] = useState(
    availableSources.length > 1 ? availableSources[1].id : `cur::${activeSheet.id}`
  );
  const [keyColA, setKeyColA] = useState('A');
  const [amtColA, setAmtColA] = useState('E');
  const [keyColB, setKeyColB] = useState('A');
  const [amtColB, setAmtColB] = useState('E');
  const [tolerance, setTolerance] = useState(1000);
  const [reconFilter, setReconFilter] = useState<'all' | 'matched' | 'diff' | 'missing'>('all');

  // VietQR Batch Cards & Quick Form state
  const [cardSubMode, setCardSubMode] = useState<'vietqr' | 'form'>('vietqr');
  const [cardKind, setCardKind] = useState<'debt' | 'payroll' | 'quote'>('debt');
  const [bankBin, setBankBin] = useState(VN_BANKS[0].bin);
  const [accountNo, setAccountNo] = useState('0123456789');
  const [accountName, setAccountName] = useState('CONG TY VINAOFFICE');
  const [qrMap, setQrMap] = useState<Record<number, string>>({});
  const [qrLoading, setQrLoading] = useState(false);
  const [formDraft, setFormDraft] = useState<Record<string, string>>({});

  // Translate state
  const [targetLang, setTargetLang] = useState<'en' | 'vi' | 'ja' | 'ko' | 'zh'>('en');
  const [translating, setTranslating] = useState(false);
  const [translateError, setTranslateError] = useState('');
  const [translatedCells, setTranslatedCells] = useState<Array<{ cell: string; original: string; text: string }>>([]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(''), 2800);
  };

  const updateCellValue = (cellRef: string, nextVal: string) => {
    const nextSheets = payload.sheets.map((sh) =>
      sh.id === activeSheet.id
        ? { ...sh, cells: { ...sh.cells, [cellRef]: nextVal } }
        : sh
    );
    onChange({ ...payload, sheets: nextSheets });
  };

  // Kanban columns derived dynamically from Status column
  const kanbanData = useMemo(() => {
    const defaultBuckets = isEn
      ? ['Not Started', 'In Progress', 'Review', 'Done']
      : ['Chưa bắt đầu', 'Đang thực hiện', 'Chờ duyệt', 'Hoàn thành'];
    const foundStatuses = new Set<string>();
    tableInfo.rows.forEach((r) => {
      const val = (r.displayValues[statusCol] || '').trim();
      if (val) foundStatuses.add(val);
    });
    const buckets = foundStatuses.size > 0 ? Array.from(foundStatuses) : defaultBuckets;
    const grouped: Record<string, ParsedRow[]> = {};
    buckets.forEach((b) => {
      grouped[b] = [];
    });
    tableInfo.rows.forEach((r) => {
      const val = (r.displayValues[statusCol] || '').trim() || buckets[0];
      if (!grouped[val]) grouped[val] = [];
      grouped[val].push(r);
    });
    return { buckets: Object.keys(grouped), grouped };
  }, [tableInfo.rows, statusCol, isEn]);

  // Dashboard KPIs
  const dashboardStats = useMemo(() => {
    let total = 0;
    let numericCount = 0;
    const byStatus: Record<string, { count: number; sum: number }> = {};
    tableInfo.rows.forEach((r) => {
      const val = parseNumeric(r.displayValues[amountCol] || '0');
      if (val !== 0) {
        total += val;
        numericCount += 1;
      }
      const st = (r.displayValues[statusCol] || '').trim() || (isEn ? 'Unassigned' : 'Chưa phân loại');
      if (!byStatus[st]) byStatus[st] = { count: 0, sum: 0 };
      byStatus[st].count += 1;
      byStatus[st].sum += val;
    });
    const breakdown = Object.entries(byStatus)
      .map(([name, info]) => ({ name, count: info.count, sum: info.sum }))
      .sort((a, b) => b.sum - a.sum || b.count - a.count);
    const maxBar = Math.max(1, ...breakdown.map((b) => (total > 0 ? b.sum : b.count)));
    return {
      rowCount: tableInfo.rows.length,
      total,
      avg: numericCount > 0 ? total / numericCount : 0,
      breakdown,
      maxBar,
    };
  }, [tableInfo.rows, amountCol, statusCol, isEn]);

  // Reconciliation engine
  const reconResult = useMemo(() => {
    const srcA = availableSources.find((s) => s.id === sourceAId)?.sheet || activeSheet;
    const srcB = availableSources.find((s) => s.id === sourceBId)?.sheet || activeSheet;
    const infoA = inspectSheetTable(srcA);
    const infoB = inspectSheetTable(srcB);

    const normKey = (s: string) =>
      removeVietnameseDiacritics(String(s || '').toLowerCase())
        .replace(/[^a-z0-9]/g, '')
        .trim();

    const mapA = new Map<string, { label: string; amount: number }>();
    infoA.rows.forEach((r) => {
      const rawK = (r.displayValues[keyColA] || '').trim();
      const nk = normKey(rawK);
      if (!nk) return;
      const amt = parseNumeric(r.displayValues[amtColA] || '0');
      const prev = mapA.get(nk);
      mapA.set(nk, { label: rawK, amount: (prev?.amount || 0) + amt });
    });

    const mapB = new Map<string, { label: string; amount: number }>();
    infoB.rows.forEach((r) => {
      const rawK = (r.displayValues[keyColB] || '').trim();
      const nk = normKey(rawK);
      if (!nk) return;
      const amt = parseNumeric(r.displayValues[amtColB] || '0');
      const prev = mapB.get(nk);
      mapB.set(nk, { label: rawK, amount: (prev?.amount || 0) + amt });
    });

    const allKeys = Array.from(new Set([...mapA.keys(), ...mapB.keys()]));
    const rows: ReconcileRow[] = allKeys.map((k) => {
      const a = mapA.get(k);
      const b = mapB.get(k);
      if (a && b) {
        const diff = a.amount - b.amount;
        return {
          key: k,
          labelA: a.label,
          labelB: b.label,
          amountA: a.amount,
          amountB: b.amount,
          diff,
          status: Math.abs(diff) <= tolerance ? 'matched' : 'diff',
        };
      }
      if (a && !b) {
        return {
          key: k,
          labelA: a.label,
          labelB: '—',
          amountA: a.amount,
          amountB: null,
          diff: a.amount,
          status: 'only_a',
        };
      }
      return {
        key: k,
        labelA: '—',
        labelB: b!.label,
        amountA: null,
        amountB: b!.amount,
        diff: -b!.amount,
        status: 'only_b',
      };
    });

    return {
      colsA: infoA.cols,
      colsB: infoB.cols,
      rows,
      matchedCount: rows.filter((r) => r.status === 'matched').length,
      diffCount: rows.filter((r) => r.status === 'diff').length,
      missingCount: rows.filter((r) => r.status === 'only_a' || r.status === 'only_b').length,
    };
  }, [availableSources, sourceAId, sourceBId, activeSheet, keyColA, amtColA, keyColB, amtColB, tolerance]);

  // Generate real VietQR codes for rows when on vietqr_cards tab
  const handleGenerateAllVietQr = async () => {
    setQrLoading(true);
    try {
      const nextMap: Record<number, string> = {};
      const rowsToRender = tableInfo.rows.slice(0, 24);
      for (const r of rowsToRender) {
        const recipient = (r.displayValues[titleCol] || `Dong ${r.rowNum}`).trim();
        const amount = Math.max(0, Math.round(parseNumeric(r.displayValues[amountCol] || '0')));
        const memo = `${cardKind === 'payroll' ? 'LUONG' : cardKind === 'quote' ? 'BAOGIA' : 'CONGNO'} ${recipient}`;
        const qrText = buildVietQrPayload({
          bankBin,
          accountNo: accountNo.trim() || '0123456789',
          amount,
          description: memo,
        });
        nextMap[r.rowNum] = await renderQrPngDataUrl(qrText, 180);
      }
      setQrMap(nextMap);
      showToast(
        isEn
          ? `Generated ${Object.keys(nextMap).length} scannable VietQR cards!`
          : `Đã tạo ${Object.keys(nextMap).length} phiếu kèm mã VietQR chuyển khoản thật!`
      );
    } finally {
      setQrLoading(false);
    }
  };

  if (!open) return null;

  const handleRunNlFormula = async (presetQuery?: string) => {
    const q = (presetQuery || nlQuery).trim();
    if (!q || nlLoading) return;
    setNlQuery(q);
    setNlLoading(true);
    setNlError('');
    try {
      const headerLine = tableInfo.cols.map((c) => `${c.letter}1=${c.header}`).join(' | ');
      const sampleRows = tableInfo.rows
        .slice(0, 6)
        .map(
          (r) =>
            `Row ${r.rowNum}: ${tableInfo.cols
              .map((c) => `${c.letter}${r.rowNum}=${r.displayValues[c.letter] || ''}`)
              .join(', ')}`
        )
        .join('\n');
      const resp = await memberAuthFetch('/api/ai/apex/nl2formula', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: q,
          selectedCell,
          sheetSummary: `Headers: ${headerLine}\nTotal data rows: ${tableInfo.rows.length} (Row 2 to Row ${tableInfo.maxRow})\n${sampleRows}`,
          lang,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setNlError(data.error || (isEn ? 'Failed to generate formula.' : 'Không thể tạo công thức.'));
      } else {
        setNlResult({
          formula: data.formula || '=SUM(E2:E10)',
          explanation: data.explanation || '',
          parts: Array.isArray(data.parts) ? data.parts : [],
          tip: data.tip || '',
        });
      }
    } catch {
      setNlError(isEn ? 'Network error calling AI.' : 'Lỗi kết nối máy chủ AI.');
    } finally {
      setNlLoading(false);
    }
  };

  const nlLivePreview = useMemo(() => {
    if (!nlResult?.formula) return '';
    const tempCells = { ...activeSheet.cells, __NL_PREVIEW__: nlResult.formula };
    const val = evaluateCell('__NL_PREVIEW__', tempCells, new Set(), activeSheet.namedRanges);
    return typeof val === 'number' ? val.toLocaleString('vi-VN') : String(val ?? '');
  }, [nlResult, activeSheet]);

  const handleExportReconSheet = () => {
    const cells: Record<string, string> = {
      A1: isEn ? 'Key (Sheet A)' : 'Mã đối chiếu (Bảng A)',
      B1: isEn ? 'Key (Sheet B)' : 'Mã đối chiếu (Bảng B)',
      C1: isEn ? 'Amount A' : 'Số tiền Bảng A',
      D1: isEn ? 'Amount B' : 'Số tiền Bảng B',
      E1: isEn ? 'Delta (A - B)' : 'Chênh lệch (A - B)',
      F1: isEn ? 'Status' : 'Kết quả Đối chiếu',
    };
    const styles: ExcelSheet['styles'] = {
      A1: { bold: true, bg: '#0f172a', color: '#ffffff' },
      B1: { bold: true, bg: '#0f172a', color: '#ffffff' },
      C1: { bold: true, bg: '#0f172a', color: '#ffffff', align: 'right' },
      D1: { bold: true, bg: '#0f172a', color: '#ffffff', align: 'right' },
      E1: { bold: true, bg: '#0f172a', color: '#ffffff', align: 'right' },
      F1: { bold: true, bg: '#0f172a', color: '#ffffff', align: 'center' },
    };
    reconResult.rows.forEach((row, idx) => {
      const r = idx + 2;
      cells[`A${r}`] = row.labelA;
      cells[`B${r}`] = row.labelB;
      cells[`C${r}`] = row.amountA !== null ? String(Math.round(row.amountA)) : '0';
      cells[`D${r}`] = row.amountB !== null ? String(Math.round(row.amountB)) : '0';
      cells[`E${r}`] = `=C${r}-D${r}`;
      cells[`F${r}`] =
        row.status === 'matched'
          ? 'Khớp 100%'
          : row.status === 'diff'
          ? 'Chênh lệch số tiền'
          : row.status === 'only_a'
          ? 'Thiếu ở Bảng B'
          : 'Thiếu ở Bảng A';
      styles[`F${r}`] = {
        bold: true,
        align: 'center',
        bg: row.status === 'matched' ? '#dcfce7' : row.status === 'diff' ? '#fef3c7' : '#ffe4e6',
        color: row.status === 'matched' ? '#166534' : row.status === 'diff' ? '#92400e' : '#9f1239',
      };
    });
    const newId = `sh_recon_${Date.now()}`;
    const newSheet: ExcelSheet = {
      id: newId,
      name: isEn ? 'Reconciliation' : 'Báo cáo Đối chiếu',
      cells,
      styles,
      freezeRow1: true,
      colWidths: { A: 180, B: 180, C: 140, D: 140, E: 140, F: 160 },
    };
    onChange({
      ...payload,
      sheets: [...payload.sheets, newSheet],
      activeSheetId: newId,
    });
    showToast(isEn ? 'Exported Reconciliation sheet!' : 'Đã xuất tab "Báo cáo Đối chiếu" vào bảng tính!');
  };

  const handlePrintVietQrBatch = () => {
    const bankObj = VN_BANKS.find((b) => b.bin === bankBin) || VN_BANKS[0];
    const kindTitle =
      cardKind === 'payroll'
        ? 'PHIẾU LƯƠNG & CHUYỂN KHOẢN'
        : cardKind === 'quote'
        ? 'PHIẾU BÁO GIÁ & THANH TOÁN'
        : 'THÔNG BÁO CÔNG NỢ & THANH TOÁN';
    const cardsHtml = tableInfo.rows
      .slice(0, 24)
      .map((r) => {
        const name = (r.displayValues[titleCol] || `Dòng ${r.rowNum}`).trim();
        const amt = Math.max(0, Math.round(parseNumeric(r.displayValues[amountCol] || '0')));
        const dateStr = r.displayValues[dateCol] || '';
        const qrImg = qrMap[r.rowNum]
          ? `<img src="${qrMap[r.rowNum]}" style="width:120px;height:120px;border:1px solid #e2e8f0;border-radius:8px;" />`
          : '';
        return `<div style="border:1px solid #cbd5e1;border-radius:12px;padding:14px;margin-bottom:14px;page-break-inside:avoid;display:flex;justify-content:space-between;gap:14px;font-family:sans-serif;">
          <div style="flex:1;">
            <div style="font-size:11px;font-weight:700;color:#2563eb;letter-spacing:0.06em;">${kindTitle}</div>
            <div style="font-size:16px;font-weight:800;margin:4px 0 8px;">${name}</div>
            <div style="font-size:13px;margin-bottom:4px;"><strong>Số tiền:</strong> ${amt.toLocaleString('vi-VN')} VNĐ</div>
            ${dateStr ? `<div style="font-size:12px;color:#475569;margin-bottom:4px;"><strong>Hạn / Kỳ:</strong> ${dateStr}</div>` : ''}
            <div style="font-size:11px;color:#475569;margin-top:8px;">Ngân hàng: <strong>${bankObj.shortName}</strong> · STK: <strong>${accountNo}</strong> · Chủ TK: <strong>${accountName}</strong></div>
          </div>
          <div style="text-align:center;">
            ${qrImg}
            <div style="font-size:10px;color:#64748b;margin-top:4px;">Quét VietQR Napas 247</div>
          </div>
        </div>`;
      })
      .join('');

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) return;
    doc.open();
    doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>${kindTitle}</title></head><body style="padding:18px;">${cardsHtml}</body></html>`);
    doc.close();
    window.setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      window.setTimeout(() => document.body.removeChild(iframe), 1200);
    }, 250);
  };

  const handleAppendFormRow = (e: React.FormEvent) => {
    e.preventDefault();
    const nextRow = tableInfo.maxRow + 1;
    const nextCells = { ...activeSheet.cells };
    tableInfo.cols.forEach((col) => {
      const val = (formDraft[col.letter] || '').trim();
      if (val) nextCells[`${col.letter}${nextRow}`] = val;
    });
    const nextSheets = payload.sheets.map((sh) =>
      sh.id === activeSheet.id ? { ...sh, cells: nextCells } : sh
    );
    onChange({ ...payload, sheets: nextSheets });
    setFormDraft({});
    showToast(isEn ? `Appended new row #${nextRow} to sheet!` : `Đã thêm dòng #${nextRow} thẳng vào bảng tính!`);
  };

  const handleTranslateSheet = async () => {
    if (translating) return;
    const textEntries: Array<{ cell: string; text: string }> = [];
    Object.entries(activeSheet.cells).forEach(([cell, raw]) => {
      const s = String(raw || '').trim();
      if (!s || s.startsWith('=')) return;
      if (/^[\d.,\s%+-]+$/.test(s)) return;
      textEntries.push({ cell, text: s });
    });
    if (textEntries.length === 0) {
      setTranslateError(isEn ? 'No text labels found to translate.' : 'Không có ô văn bản nào cần dịch.');
      return;
    }
    setTranslating(true);
    setTranslateError('');
    try {
      const resp = await memberAuthFetch('/api/ai/apex/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'sheet',
          targetLang,
          payload: textEntries.slice(0, 160),
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setTranslateError(data.error || (isEn ? 'Translation failed.' : 'Dịch bảng tính thất bại.'));
      } else {
        const origMap = new Map(textEntries.map((e) => [e.cell, e.text]));
        const merged = (data.items || []).map((it: { cell: string; text: string }) => ({
          cell: it.cell,
          original: origMap.get(it.cell) || '',
          text: it.text,
        }));
        setTranslatedCells(merged);
      }
    } catch {
      setTranslateError(isEn ? 'Network error calling translation API.' : 'Lỗi kết nối máy chủ dịch.');
    } finally {
      setTranslating(false);
    }
  };

  const applySheetTranslation = (asNewTab: boolean) => {
    const nextCells = { ...activeSheet.cells };
    translatedCells.forEach((it) => {
      if (!String(nextCells[it.cell] || '').startsWith('=')) {
        nextCells[it.cell] = it.text;
      }
    });
    if (asNewTab) {
      const newId = `sh_tr_${Date.now()}`;
      const copySheet: ExcelSheet = {
        ...activeSheet,
        id: newId,
        name: `${activeSheet.name} (${targetLang.toUpperCase()})`,
        cells: nextCells,
      };
      onChange({ ...payload, sheets: [...payload.sheets, copySheet], activeSheetId: newId });
      showToast(isEn ? 'Created translated sheet tab (all formulas preserved)!' : 'Đã tạo tab bản dịch mới (giữ nguyên 100% công thức)!');
    } else {
      const nextSheets = payload.sheets.map((sh) =>
        sh.id === activeSheet.id ? { ...sh, cells: nextCells } : sh
      );
      onChange({ ...payload, sheets: nextSheets });
      showToast(isEn ? 'Applied translation to current sheet!' : 'Đã dịch trực tiếp lên bảng tính (giữ nguyên mọi công thức)!');
    }
  };

  const tabs: Array<{ id: VinaSheetApexTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'multi_view', label: isEn ? 'Kanban · Calendar · KPI' : 'Kanban · Lịch · KPI', icon: Kanban },
    { id: 'nl2formula', label: isEn ? 'Vietnamese → Formula' : 'Hỏi Công thức AI', icon: Wand2 },
    { id: 'reconcile', label: isEn ? '2-Sheet Reconciliation' : 'Đối chiếu 2 Bảng', icon: ArrowLeftRight },
    { id: 'vietqr_cards', label: isEn ? 'VietQR Batch & Form' : 'Phiếu VietQR & Form', icon: QrCode },
    { id: 'translate', label: isEn ? 'Translate (Keep Formulas)' : 'Dịch Giữ Công thức', icon: Languages },
  ];

  const langLabels: Record<string, string> = {
    en: 'Tiếng Anh (EN)',
    vi: 'Tiếng Việt (VI)',
    ja: 'Tiếng Nhật (JA)',
    ko: 'Tiếng Hàn (KO)',
    zh: 'Tiếng Trung (ZH)',
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-6xl max-h-[92vh] rounded-2xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-900">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-950 dark:text-white truncate">
                VinaSheet Apex Studio — {activeSheet.name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isEn
                  ? 'Live Multi-View Kanban/Calendar/KPI · NL2Formula · 2-Way Reconciliation · VietQR Cards · Bilingual Mirror'
                  : 'Đa góc nhìn Kanban/Lịch/KPI · Hỏi Công thức Tiếng Việt · Đối chiếu 2 bảng · Phiếu VietQR & Dịch giữ công thức'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {toastMsg && (
          <div className="px-5 py-2 bg-emerald-600 text-white text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toastMsg}</span>
          </div>
        )}

        {/* Tab Bar */}
        <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto bg-white dark:bg-slate-950">
          {tabs.map((t) => {
            const IconComp = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`h-9 px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-slate-950 dark:bg-white text-white dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900'
                }`}
              >
                <IconComp className="w-3.5 h-3.5 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* TAB 1: LIVE MULTI-VIEW (KANBAN / CALENDAR / KPI) */}
          {activeTab === 'multi_view' && (
            <div className="space-y-4">
              {/* Sub-mode switcher + column mapping */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="inline-flex p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800">
                  {[
                    { id: 'kanban' as const, label: 'Kanban', icon: Kanban },
                    { id: 'calendar' as const, label: isEn ? 'Calendar' : 'Lịch Deadline', icon: CalendarDays },
                    { id: 'dashboard' as const, label: 'Dashboard KPI', icon: BarChart3 },
                  ].map((v) => {
                    const IconC = v.icon;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSubView(v.id)}
                        className={`h-8 px-3 rounded-md text-xs font-bold inline-flex items-center gap-1.5 ${
                          subView === v.id
                            ? 'bg-white dark:bg-slate-950 text-slate-950 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <IconC className="w-3.5 h-3.5" />
                        <span>{v.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <label className="inline-flex items-center gap-1 font-semibold">
                    <span className="text-slate-500">{isEn ? 'Title:' : 'Tiêu đề:'}</span>
                    <select
                      value={titleCol}
                      onChange={(e) => setTitleCol(e.target.value)}
                      className="h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                    >
                      {tableInfo.cols.map((c) => (
                        <option key={c.letter} value={c.letter}>{c.letter}: {c.header}</option>
                      ))}
                    </select>
                  </label>
                  <label className="inline-flex items-center gap-1 font-semibold">
                    <span className="text-slate-500">{isEn ? 'Status:' : 'Trạng thái:'}</span>
                    <select
                      value={statusCol}
                      onChange={(e) => setStatusCol(e.target.value)}
                      className="h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                    >
                      {tableInfo.cols.map((c) => (
                        <option key={c.letter} value={c.letter}>{c.letter}: {c.header}</option>
                      ))}
                    </select>
                  </label>
                  <label className="inline-flex items-center gap-1 font-semibold">
                    <span className="text-slate-500">{isEn ? 'Amount:' : 'Số tiền:'}</span>
                    <select
                      value={amountCol}
                      onChange={(e) => setAmountCol(e.target.value)}
                      className="h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                    >
                      {tableInfo.cols.map((c) => (
                        <option key={c.letter} value={c.letter}>{c.letter}: {c.header}</option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>

              {/* KANBAN LIVE BOARD */}
              {subView === 'kanban' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {kanbanData.buckets.map((bucket) => {
                    const cards = kanbanData.grouped[bucket] || [];
                    return (
                      <div
                        key={bucket}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => {
                          if (draggedRow !== null) {
                            updateCellValue(`${statusCol}${draggedRow}`, bucket);
                            setDraggedRow(null);
                            showToast(`Đã chuyển dòng #${draggedRow} → "${bucket}"`);
                          }
                        }}
                        className="rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 flex flex-col gap-2.5 min-h-[280px]"
                      >
                        <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                          <span className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                            {bucket}
                          </span>
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {cards.length}
                          </span>
                        </div>
                        <div className="space-y-2 flex-1">
                          {cards.map((row) => {
                            const amt = parseNumeric(row.displayValues[amountCol] || '0');
                            return (
                              <div
                                key={row.rowNum}
                                draggable
                                onDragStart={() => setDraggedRow(row.rowNum)}
                                className="p-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 shadow-xs cursor-grab active:cursor-grabbing space-y-1.5"
                              >
                                <div className="text-xs font-bold text-slate-950 dark:text-white leading-snug">
                                  {row.displayValues[titleCol] || `Dòng ${row.rowNum}`}
                                </div>
                                <div className="flex items-center justify-between text-[11px] text-slate-500">
                                  <span>{row.displayValues[dateCol] || `#${row.rowNum}`}</span>
                                  {amt > 0 && (
                                    <span className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                                      {Math.round(amt).toLocaleString('vi-VN')} đ
                                    </span>
                                  )}
                                </div>
                                {/* Mobile / 1-click status move */}
                                <div className="pt-1 flex flex-wrap gap-1">
                                  {kanbanData.buckets
                                    .filter((b) => b !== bucket)
                                    .slice(0, 2)
                                    .map((nextB) => (
                                      <button
                                        key={nextB}
                                        type="button"
                                        onClick={() => {
                                          updateCellValue(`${statusCol}${row.rowNum}`, nextB);
                                          showToast(`Đã cập nhật ${statusCol}${row.rowNum} → "${nextB}"`);
                                        }}
                                        className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-blue-600 hover:text-white transition-colors"
                                      >
                                        → {nextB}
                                      </button>
                                    ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* CALENDAR DEADLINE VIEW */}
              {subView === 'calendar' && (
                <div className="space-y-2.5">
                  {tableInfo.rows.map((row) => {
                    const rawDate = row.displayValues[dateCol] || '';
                    const parsed = parseDateFlexible(rawDate);
                    const now = new Date();
                    const isOverdue = parsed ? parsed.getTime() < now.getTime() - 86400000 : false;
                    return (
                      <div
                        key={row.rowNum}
                        className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-0.5">
                          <div className="text-sm font-bold text-slate-950 dark:text-white">
                            {row.displayValues[titleCol] || `Dòng ${row.rowNum}`}
                          </div>
                          <div className="text-xs text-slate-500">
                            {row.displayValues[statusCol] || '—'} · Dòng {row.rowNum}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {parsed && (
                            <span
                              className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                                isOverdue
                                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                                  : 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                              }`}
                            >
                              {isOverdue ? (isEn ? 'Overdue' : 'Quá hạn') : (isEn ? 'Scheduled' : 'Đúng lịch')}
                            </span>
                          )}
                          <input
                            type="text"
                            defaultValue={rawDate}
                            onBlur={(e) => {
                              if (e.target.value !== rawDate) {
                                updateCellValue(`${dateCol}${row.rowNum}`, e.target.value);
                                showToast(`Đã cập nhật ngày ${dateCol}${row.rowNum}`);
                              }
                            }}
                            placeholder="DD/MM/YYYY"
                            className="h-8 w-32 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold text-center"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* LIVE KPI DASHBOARD */}
              {subView === 'dashboard' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900">
                      <div className="text-xs font-bold text-blue-700 dark:text-blue-300">
                        {isEn ? 'Total Records' : 'Tổng số bản ghi'}
                      </div>
                      <div className="text-3xl font-extrabold text-slate-950 dark:text-white mt-1 tabular-nums">
                        {dashboardStats.rowCount}
                      </div>
                    </div>
                    <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900">
                      <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                        {isEn ? `Total (${amountCol})` : `Tổng giá trị (Cột ${amountCol})`}
                      </div>
                      <div className="text-2xl sm:text-3xl font-extrabold text-slate-950 dark:text-white mt-1 tabular-nums">
                        {Math.round(dashboardStats.total).toLocaleString('vi-VN')} đ
                      </div>
                    </div>
                    <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                      <div className="text-xs font-bold text-slate-600 dark:text-slate-400">
                        {isEn ? 'Average / Record' : 'Trung bình / dòng'}
                      </div>
                      <div className="text-2xl sm:text-3xl font-extrabold text-slate-950 dark:text-white mt-1 tabular-nums">
                        {Math.round(dashboardStats.avg).toLocaleString('vi-VN')} đ
                      </div>
                    </div>
                  </div>

                  <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                    <h4 className="text-sm font-extrabold text-slate-950 dark:text-white">
                      {isEn ? 'Live Breakdown by Group / Status' : 'Biểu đồ phân bổ theo Trạng thái / Nhóm'}
                    </h4>
                    <div className="space-y-3">
                      {dashboardStats.breakdown.map((b) => {
                        const metric = dashboardStats.total > 0 ? b.sum : b.count;
                        const pct = Math.max(4, Math.round((metric / dashboardStats.maxBar) * 100));
                        return (
                          <div key={b.name} className="space-y-1">
                            <div className="flex items-center justify-between text-xs font-semibold">
                              <span className="text-slate-800 dark:text-slate-200">{b.name}</span>
                              <span className="text-slate-600 dark:text-slate-400 tabular-nums">
                                {b.count} dòng {b.sum > 0 ? `· ${Math.round(b.sum).toLocaleString('vi-VN')} đ` : ''}
                              </span>
                            </div>
                            <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-blue-600 transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: NL2FORMULA (VIETNAMESE -> EXCEL FORMULA) */}
          {activeTab === 'nl2formula' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-slate-950 dark:text-white">
                    {isEn ? `Natural Language → Formula (Target Cell: ${selectedCell})` : `Gõ yêu cầu Tiếng Việt → Tự viết công thức Excel (Ô đích: ${selectedCell})`}
                  </h3>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    `Tính tổng cột ${amountCol} của các dòng có trạng thái Hoàn thành`,
                    `Đếm số dòng có giá trị cột ${amountCol} lớn hơn 10.000.000`,
                    `Tính giá trị trung bình của cột ${amountCol} và làm tròn hàng nghìn`,
                    `Đọc số tiền ở ô ${amountCol}2 thành chữ tiếng Việt`,
                    `Tính thuế TNCN cho mức thu nhập ở ô ${amountCol}2`,
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handleRunNlFormula(preset)}
                      className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:border-emerald-500"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={nlQuery}
                    onChange={(e) => setNlQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleRunNlFormula();
                    }}
                    placeholder={
                      isEn
                        ? 'e.g. Sum column E where status in column F is Done...'
                        : 'Ví dụ: Tính tổng doanh thu cột E cho các dòng chi nhánh Hà Nội trừ đơn hủy...'
                    }
                    className="flex-1 h-10 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                  <button
                    type="button"
                    disabled={nlLoading || !nlQuery.trim()}
                    onClick={() => handleRunNlFormula()}
                    className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {nlLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                    <span>{isEn ? 'Build Formula' : 'Tạo công thức'}</span>
                  </button>
                </div>
                {nlError && <p className="text-xs font-medium text-rose-600">{nlError}</p>}
              </div>

              {nlResult && (
                <div className="p-5 rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-white dark:bg-slate-900 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
                        {isEn ? 'Generated Formula' : 'Công thức chuẩn đề xuất'}
                      </div>
                      <code className="block mt-1 text-base font-extrabold text-slate-950 dark:text-white bg-slate-100 dark:bg-slate-950 px-3 py-2 rounded-lg">
                        {nlResult.formula}
                      </code>
                    </div>
                    <div className="text-left sm:text-right shrink-0">
                      <div className="text-[11px] text-slate-500">{isEn ? 'Live Result Preview' : 'Kết quả tính thử ngay'}</div>
                      <div className="text-xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {nlLivePreview || '—'}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {nlResult.explanation}
                  </p>

                  {nlResult.parts.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {nlResult.parts.map((p, i) => (
                        <div key={i} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
                          <span className="font-mono font-bold text-blue-600 dark:text-blue-400">{p.token}</span>
                          <span className="text-slate-600 dark:text-slate-400"> — {p.meaning}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <span className="text-[11px] text-slate-500">💡 {nlResult.tip}</span>
                    <button
                      type="button"
                      onClick={() => {
                        updateCellValue(selectedCell, nlResult.formula);
                        showToast(
                          isEn
                            ? `Inserted formula into ${selectedCell}!`
                            : `Đã chèn công thức vào ô ${selectedCell}!`
                        );
                      }}
                      className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Check className="w-4 h-4" />
                      <span>{isEn ? `Insert into ${selectedCell}` : `Chèn ngay vào ô ${selectedCell}`}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: 2-WAY SMART RECONCILIATION */}
          {activeTab === 'reconcile' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="text-xs font-extrabold text-blue-600 uppercase">Bảng A (Ví dụ: Sổ Kế toán / Hệ thống)</div>
                  <select
                    value={sourceAId}
                    onChange={(e) => setSourceAId(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold"
                  >
                    {availableSources.map((s) => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <select value={keyColA} onChange={(e) => setKeyColA(e.target.value)} className="h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs">
                      {reconResult.colsA.map((c) => <option key={c.letter} value={c.letter}>Khóa {c.letter}: {c.header}</option>)}
                    </select>
                    <select value={amtColA} onChange={(e) => setAmtColA(e.target.value)} className="h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs">
                      {reconResult.colsA.map((c) => <option key={c.letter} value={c.letter}>Tiền {c.letter}: {c.header}</option>)}
                    </select>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="text-xs font-extrabold text-emerald-600 uppercase">Bảng B (Ví dụ: Sao kê Ngân hàng / Kiểm kê)</div>
                  <select
                    value={sourceBId}
                    onChange={(e) => setSourceBId(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold"
                  >
                    {availableSources.map((s) => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <select value={keyColB} onChange={(e) => setKeyColB(e.target.value)} className="h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs">
                      {reconResult.colsB.map((c) => <option key={c.letter} value={c.letter}>Khóa {c.letter}: {c.header}</option>)}
                    </select>
                    <select value={amtColB} onChange={(e) => setAmtColB(e.target.value)} className="h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs">
                      {reconResult.colsB.map((c) => <option key={c.letter} value={c.letter}>Tiền {c.letter}: {c.header}</option>)}
                    </select>
                  </div>
                </div>
              </div>

              {/* Summary Strip + Export */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {[
                    { id: 'all' as const, label: `Tất cả (${reconResult.rows.length})` },
                    { id: 'matched' as const, label: `Khớp 100% (${reconResult.matchedCount})` },
                    { id: 'diff' as const, label: `Chênh lệch (${reconResult.diffCount})` },
                    { id: 'missing' as const, label: `Thiếu 1 bên (${reconResult.missingCount})` },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setReconFilter(f.id)}
                      className={`h-8 px-3 rounded-lg font-bold border ${
                        reconFilter === f.id
                          ? 'bg-slate-950 dark:bg-white text-white dark:text-slate-950 border-slate-950 dark:border-white'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                  <label className="inline-flex items-center gap-1.5 ml-2 text-slate-500">
                    <span>Dung sai:</span>
                    <input
                      type="number"
                      value={tolerance}
                      onChange={(e) => setTolerance(Math.max(0, Number(e.target.value)))}
                      className="h-8 w-24 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold"
                    />
                  </label>
                </div>

                <button
                  type="button"
                  onClick={handleExportReconSheet}
                  className="h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isEn ? 'Export Reconciliation Sheet' : 'Xuất Tab "Báo cáo Đối chiếu"'}</span>
                </button>
              </div>

              {/* Reconciliation Table */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
                      <th className="py-2.5 px-3 font-bold">Bảng A</th>
                      <th className="py-2.5 px-3 font-bold">Bảng B</th>
                      <th className="py-2.5 px-3 font-bold text-right">Số tiền A</th>
                      <th className="py-2.5 px-3 font-bold text-right">Số tiền B</th>
                      <th className="py-2.5 px-3 font-bold text-right">Chênh lệch</th>
                      <th className="py-2.5 px-3 font-bold text-center">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                    {reconResult.rows
                      .filter((r) => {
                        if (reconFilter === 'all') return true;
                        if (reconFilter === 'missing') return r.status === 'only_a' || r.status === 'only_b';
                        return r.status === reconFilter;
                      })
                      .slice(0, 50)
                      .map((r) => (
                        <tr key={r.key}>
                          <td className="py-2 px-3 font-semibold">{r.labelA}</td>
                          <td className="py-2 px-3 font-semibold">{r.labelB}</td>
                          <td className="py-2 px-3 text-right tabular-nums">{r.amountA !== null ? Math.round(r.amountA).toLocaleString('vi-VN') : '—'}</td>
                          <td className="py-2 px-3 text-right tabular-nums">{r.amountB !== null ? Math.round(r.amountB).toLocaleString('vi-VN') : '—'}</td>
                          <td className={`py-2 px-3 text-right font-bold tabular-nums ${r.diff !== 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                            {Math.round(r.diff).toLocaleString('vi-VN')}
                          </td>
                          <td className="py-2 px-3 text-center">
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                r.status === 'matched'
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                  : r.status === 'diff'
                                  ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                                  : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                              }`}
                            >
                              {r.status === 'matched'
                                ? 'Khớp 100%'
                                : r.status === 'diff'
                                ? 'Chênh lệch'
                                : r.status === 'only_a'
                                ? 'Thiếu ở B'
                                : 'Thiếu ở A'}
                            </span>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: BATCH VIETQR CARDS & AUTO DATA-ENTRY FORM */}
          {activeTab === 'vietqr_cards' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCardSubMode('vietqr')}
                  className={`h-9 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border ${
                    cardSubMode === 'vietqr'
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <QrCode className="w-4 h-4" />
                  <span>{isEn ? 'Batch VietQR Slips' : 'Xuất Phiếu hàng loạt kèm VietQR'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCardSubMode('form')}
                  className={`h-9 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border ${
                    cardSubMode === 'form'
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <ClipboardPlus className="w-4 h-4" />
                  <span>{isEn ? 'Auto Entry Form → Sheet' : 'Form Nhập liệu → Đổ thẳng Sheet'}</span>
                </button>
              </div>

              {cardSubMode === 'vietqr' ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-500">Loại phiếu</label>
                      <select value={cardKind} onChange={(e) => setCardKind(e.target.value as 'debt' | 'payroll' | 'quote')} className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold">
                        <option value="debt">Thông báo Công nợ</option>
                        <option value="payroll">Phiếu Lương nhân sự</option>
                        <option value="quote">Báo giá thanh toán</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-500">Ngân hàng nhận (Napas 247)</label>
                      <select value={bankBin} onChange={(e) => setBankBin(e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold">
                        {VN_BANKS.map((b) => (
                          <option key={b.bin} value={b.bin}>{b.shortName} ({b.bin})</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-500">Số tài khoản</label>
                      <input type="text" value={accountNo} onChange={(e) => setAccountNo(e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-500">Tên chủ tài khoản</label>
                      <input type="text" value={accountName} onChange={(e) => setAccountName(e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold" />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={qrLoading}
                      onClick={handleGenerateAllVietQr}
                      className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      {qrLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <QrCode className="w-4 h-4" />}
                      <span>{isEn ? `Generate VietQR for ${tableInfo.rows.length} Rows` : `Tạo mã VietQR cho ${tableInfo.rows.length} dòng`}</span>
                    </button>
                    {Object.keys(qrMap).length > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={handlePrintVietQrBatch}
                          className="h-10 px-4 rounded-xl bg-slate-950 dark:bg-white text-white dark:text-slate-950 text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <Printer className="w-4 h-4" />
                          <span>{isEn ? 'Print / Save All PDF Slips' : 'In / Xuất PDF hàng loạt tất cả phiếu'}</span>
                        </button>
                        {onCreateWordDoc && (
                          <button
                            type="button"
                            onClick={() => {
                              const bankObj = VN_BANKS.find((b) => b.bin === bankBin) || VN_BANKS[0];
                              const html = tableInfo.rows
                                .slice(0, 20)
                                .map((r) => {
                                  const nm = r.displayValues[titleCol] || `Dòng ${r.rowNum}`;
                                  const amt = Math.max(0, Math.round(parseNumeric(r.displayValues[amountCol] || '0')));
                                  const img = qrMap[r.rowNum] ? `<img src="${qrMap[r.rowNum]}" width="110" />` : '';
                                  return `<h3>${nm} — ${amt.toLocaleString('vi-VN')} VNĐ</h3><p>Ngân hàng: ${bankObj.shortName} · STK: ${accountNo} · Chủ TK: ${accountName}</p><p>${img}</p><hr/>`;
                                })
                                .join('');
                              onCreateWordDoc(`${title} — Bộ phiếu VietQR`, {
                                html,
                                fontFamily: 'Times New Roman',
                                pageSize: 'A4',
                                margins: 'normal',
                                zoom: 100,
                              });
                              showToast('Đã xuất bộ phiếu sang VinaDoc!');
                            }}
                            className="h-10 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
                          >
                            <FileText className="w-4 h-4" />
                            <span>Lưu bộ phiếu sang VinaDoc</span>
                          </button>
                        )}
                      </>
                    )}
                  </div>

                  {/* Preview Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {tableInfo.rows.slice(0, 12).map((row) => {
                      const amt = Math.max(0, Math.round(parseNumeric(row.displayValues[amountCol] || '0')));
                      return (
                        <div
                          key={row.rowNum}
                          className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-4"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
                              {cardKind === 'payroll' ? 'Phiếu lương' : cardKind === 'quote' ? 'Báo giá' : 'Thông báo công nợ'} · #{row.rowNum}
                            </div>
                            <div className="text-sm font-extrabold text-slate-950 dark:text-white truncate">
                              {row.displayValues[titleCol] || `Dòng ${row.rowNum}`}
                            </div>
                            <div className="text-sm font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                              {amt.toLocaleString('vi-VN')} VNĐ
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {VN_BANKS.find((b) => b.bin === bankBin)?.shortName} · {accountNo}
                            </div>
                          </div>
                          {qrMap[row.rowNum] ? (
                            <img
                              src={qrMap[row.rowNum]}
                              alt="VietQR"
                              className="w-24 h-24 rounded-lg border border-slate-200 bg-white shrink-0"
                            />
                          ) : (
                            <div className="w-24 h-24 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-[10px] text-slate-400 text-center p-2 shrink-0">
                              Bấm "Tạo mã VietQR"
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleAppendFormRow}
                  className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 max-w-2xl"
                >
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-950 dark:text-white">
                      {isEn ? `Quick Entry Form → Appends Row #${tableInfo.maxRow + 1}` : `Form Nhập liệu Nhanh → Tự đổ về Dòng #${tableInfo.maxRow + 1}`}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {isEn ? 'Auto-generated from row 1 headers of your active sheet.' : 'Tự động dựng từ các cột tiêu đề dòng 1 của bảng tính đang mở.'}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {tableInfo.cols.map((col) => (
                      <div key={col.letter} className="space-y-1">
                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                          {col.header} ({col.letter})
                        </label>
                        <input
                          type="text"
                          value={formDraft[col.letter] || ''}
                          onChange={(e) => setFormDraft((prev) => ({ ...prev, [col.letter]: e.target.value }))}
                          placeholder={`Nhập ${col.header.toLowerCase()}...`}
                          className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                  <button
                    type="submit"
                    className="h-10 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{isEn ? 'Submit & Append to Sheet' : 'Lưu dòng mới vào VinaSheet'}</span>
                  </button>
                </form>
              )}
            </div>
          )}

          {/* TAB 5: TRANSLATE SPREADSHEET PRESERVING ALL FORMULAS */}
          {activeTab === 'translate' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2">
                  <Globe className="w-4 h-4 text-emerald-600" />
                  {(['en', 'vi', 'ja', 'ko', 'zh'] as const).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setTargetLang(code)}
                      className={`h-8 px-3 rounded-lg text-xs font-bold border ${
                        targetLang === code
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      {langLabels[code]}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={translating}
                  onClick={handleTranslateSheet}
                  className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  {translating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Languages className="w-4 h-4" />}
                  <span>{translating ? 'Đang dịch...' : 'Dịch nhãn & giữ nguyên 100% công thức'}</span>
                </button>
              </div>
              {translateError && <p className="text-xs font-medium text-rose-600">{translateError}</p>}

              {translatedCells.length > 0 && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => applySheetTranslation(true)}
                      className="h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                    >
                      Tạo Tab bản dịch mới (Khuyên dùng)
                    </button>
                    <button
                      type="button"
                      onClick={() => applySheetTranslation(false)}
                      className="h-9 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold"
                    >
                      Áp dụng trực tiếp lên Tab hiện tại
                    </button>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden max-h-[340px] overflow-y-auto">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
                          <th className="py-2 px-3 w-20">Ô</th>
                          <th className="py-2 px-3">Nội dung gốc</th>
                          <th className="py-2 px-3">Bản dịch ({langLabels[targetLang]})</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                        {translatedCells.map((it) => (
                          <tr key={it.cell}>
                            <td className="py-2 px-3 font-mono font-bold text-blue-600">{it.cell}</td>
                            <td className="py-2 px-3 text-slate-600 dark:text-slate-400">{it.original}</td>
                            <td className="py-2 px-3 font-semibold text-slate-950 dark:text-white">{it.text}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
