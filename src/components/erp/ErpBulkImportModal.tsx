import React, { useMemo, useRef, useState } from 'react';
import * as XLSX from '../../utils/nexoSpreadsheetEngine';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  Loader2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { ErpSuiteState } from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';

export type BulkImportEntity = 'products' | 'stock_lots' | 'warehouses' | 'employees';

interface ErpBulkImportModalProps {
  open: boolean;
  onClose: () => void;
  onStateChange: (next: ErpSuiteState) => void;
  isManager: boolean;
  initialEntity?: BulkImportEntity;
}

interface EntityConfig {
  id: BulkImportEntity;
  label: string;
  shortDesc: string;
  managerOnly?: boolean;
  columns: Array<{ key: string; label: string; aliases: string[]; required?: boolean; numeric?: boolean }>;
  sampleRows: string[][];
}

const ENTITY_CONFIGS: EntityConfig[] = [
  {
    id: 'products',
    label: 'Sản phẩm (SKU)',
    shortDesc: 'Nhập nhanh danh mục hàng hóa, giá vốn, giá bán niêm yết và VAT.',
    columns: [
      { key: 'sku', label: 'Mã SKU *', aliases: ['sku', 'ma sku', 'ma hang', 'ma sp', 'code'], required: true },
      { key: 'name', label: 'Tên sản phẩm *', aliases: ['name', 'ten', 'ten san pham', 'ten hang', 'product'], required: true },
      { key: 'unit', label: 'ĐVT', aliases: ['unit', 'dvt', 'don vi', 'don vi tinh'] },
      { key: 'baseCostVnd', label: 'Giá vốn (VND)', aliases: ['basecostvnd', 'cost', 'gia von', 'gia nhap'], numeric: true },
      { key: 'listPriceVnd', label: 'Giá bán (VND)', aliases: ['listpricevnd', 'price', 'gia ban', 'don gia'], numeric: true },
      { key: 'minStockQty', label: 'Tồn Min', aliases: ['minstockqty', 'min', 'ton min', 'dinh muc'], numeric: true },
      { key: 'brand', label: 'Thương hiệu', aliases: ['brand', 'thuong hieu', 'hang'] },
    ],
    sampleRows: [
      ['SKU-CF-001', 'Cà phê Rang xay Đặc biệt 500g', 'Gói', '85000', '135000', '20', 'NEXO'],
      ['SKU-TR-002', 'Trà Ô long Thượng hạng 250g', 'Hộp', '62000', '110000', '15', 'NEXO'],
    ],
  },
  {
    id: 'stock_lots',
    label: 'Tồn đầu kỳ (Lô FEFO)',
    shortDesc: 'Khởi tạo số lượng tồn kho ban đầu kèm số lô, hạn sử dụng và giá vốn.',
    columns: [
      { key: 'sku', label: 'Mã SKU *', aliases: ['sku', 'ma sku', 'ma hang'], required: true },
      { key: 'productName', label: 'Tên hàng hóa', aliases: ['productname', 'name', 'ten', 'ten hang', 'ten san pham'] },
      { key: 'qtyOnHand', label: 'Số lượng tồn *', aliases: ['qtyonhand', 'qty', 'so luong', 'sl', 'ton'], required: true, numeric: true },
      { key: 'unitCostVnd', label: 'Giá vốn/ĐV', aliases: ['unitcostvnd', 'cost', 'gia von'], numeric: true },
      { key: 'warehouseName', label: 'Kho lưu trữ', aliases: ['warehousename', 'warehouse', 'kho', 'ma kho'] },
      { key: 'lotNumber', label: 'Số lô', aliases: ['lotnumber', 'lot', 'so lo'] },
      { key: 'expiryDate', label: 'Hạn SD (YYYY-MM-DD)', aliases: ['expirydate', 'hsd', 'han su dung', 'expiry'] },
    ],
    sampleRows: [
      ['SKU-CF-001', 'Cà phê Rang xay Đặc biệt 500g', '120', '85000', 'Kho trung tâm', 'LOT-2026-01', '2027-06-30'],
      ['SKU-TR-002', 'Trà Ô long Thượng hạng 250g', '80', '62000', 'Kho trung tâm', 'LOT-2026-02', '2027-08-15'],
    ],
  },
  {
    id: 'warehouses',
    label: 'Kho / Chi nhánh',
    shortDesc: 'Khai báo hàng loạt kho tổng, kho chi nhánh hoặc cửa hàng bán lẻ.',
    managerOnly: true,
    columns: [
      { key: 'code', label: 'Mã kho *', aliases: ['code', 'ma kho', 'ma'], required: true },
      { key: 'name', label: 'Tên kho / Chi nhánh *', aliases: ['name', 'ten kho', 'ten', 'chi nhanh'], required: true },
      { key: 'address', label: 'Địa chỉ', aliases: ['address', 'dia chi'] },
      { key: 'managerName', label: 'Quản lý kho', aliases: ['managername', 'manager', 'quan ly', 'phu trach'] },
      { key: 'phone', label: 'Số điện thoại', aliases: ['phone', 'sdt', 'dien thoai'] },
    ],
    sampleRows: [
      ['KHO-HN', 'Kho Chi nhánh Hà Nội', 'KCN Quang Minh, Mê Linh, Hà Nội', 'Nguyễn Văn A', '0901234567'],
      ['KHO-DN', 'Kho Chi nhánh Đà Nẵng', 'Quận Hải Châu, TP. Đà Nẵng', 'Trần Thị B', '0907654321'],
    ],
  },
  {
    id: 'employees',
    label: 'Hồ sơ Nhân sự',
    shortDesc: 'Nhập danh sách nhân viên, phòng ban, chức danh và mức lương cơ bản.',
    managerOnly: true,
    columns: [
      { key: 'employeeCode', label: 'Mã NV', aliases: ['employeecode', 'ma nv', 'code', 'ma'] },
      { key: 'fullName', label: 'Họ và tên *', aliases: ['fullname', 'name', 'ho ten', 'ho va ten', 'ten'], required: true },
      { key: 'department', label: 'Phòng ban', aliases: ['department', 'phong ban', 'bo phan'] },
      { key: 'title', label: 'Chức danh', aliases: ['title', 'chuc danh', 'vi tri', 'jobtitle'] },
      { key: 'baseSalaryVnd', label: 'Lương cơ bản (VND)', aliases: ['basesalaryvnd', 'salary', 'luong', 'luong co ban'], numeric: true },
      { key: 'phone', label: 'Điện thoại', aliases: ['phone', 'sdt', 'dien thoai'] },
      { key: 'email', label: 'Email công việc', aliases: ['email', 'workemail'] },
    ],
    sampleRows: [
      ['NV-001', 'Nguyễn Minh Anh', 'Kinh doanh', 'Trưởng nhóm Bán hàng', '18000000', '0912345678', 'anh.nm@company.vn'],
      ['NV-002', 'Lê Quốc Bảo', 'Kho vận', 'Thủ kho FEFO', '12500000', '0987654321', 'bao.lq@company.vn'],
    ],
  },
];

function normHeader(s: string): string {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function parseNumericCell(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  const cleaned = String(raw ?? '')
    .replace(/[^\d.,-]/g, '')
    .replace(/,(?=\d{3}(\D|$))/g, '')
    .replace(/\.(?=\d{3}(\D|$))/g, '');
  const n = Number(cleaned.replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

function mapRawMatrixToRecords(
  matrix: unknown[][],
  cfg: EntityConfig
): Array<{ data: Record<string, unknown>; valid: boolean; reason?: string }> {
  const nonEmpty = matrix.filter(
    (row) => Array.isArray(row) && row.some((cell) => String(cell ?? '').trim() !== '')
  );
  if (nonEmpty.length === 0) return [];

  // Detect whether first row is header
  const firstRowNorm = nonEmpty[0].map((c) => normHeader(String(c ?? '')));
  const headerIndexMap = new Map<number, string>();
  let headerHits = 0;

  firstRowNorm.forEach((h, idx) => {
    const match = cfg.columns.find(
      (col) =>
        col.key.toLowerCase() === h.replace(/\s+/g, '') ||
        col.aliases.some((al) => normHeader(al) === h)
    );
    if (match) {
      headerIndexMap.set(idx, match.key);
      headerHits += 1;
    }
  });

  const hasHeader = headerHits >= 1;
  const dataRows = hasHeader ? nonEmpty.slice(1) : nonEmpty;

  return dataRows.slice(0, 500).map((row) => {
    const rec: Record<string, unknown> = {};
    cfg.columns.forEach((col, colIdx) => {
      let val: unknown;
      if (hasHeader) {
        const mappedIdx = Array.from(headerIndexMap.entries()).find(([, k]) => k === col.key)?.[0];
        val = mappedIdx !== undefined ? row[mappedIdx] : undefined;
      } else {
        val = row[colIdx];
      }
      if (col.numeric) {
        rec[col.key] = parseNumericCell(val);
      } else {
        rec[col.key] = String(val ?? '').trim();
      }
    });

    const missing = cfg.columns.filter((col) => {
      if (!col.required) return false;
      const v = rec[col.key];
      if (col.numeric) return Number(v) <= 0;
      return !String(v ?? '').trim();
    });

    return {
      data: rec,
      valid: missing.length === 0,
      reason:
        missing.length > 0
          ? `Thiếu: ${missing.map((m) => m.label.replace(' *', '')).join(', ')}`
          : undefined,
    };
  });
}

export const ErpBulkImportModal: React.FC<ErpBulkImportModalProps> = ({
  open,
  onClose,
  onStateChange,
  isManager,
  initialEntity = 'products',
}) => {
  const [entity, setEntity] = useState<BulkImportEntity>(initialEntity);
  const [pasteText, setPasteText] = useState('');
  const [parsedRows, setParsedRows] = useState<
    Array<{ data: Record<string, unknown>; valid: boolean; reason?: string }>
  >([]);
  const [fileName, setFileName] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const cfg = useMemo(
    () => ENTITY_CONFIGS.find((c) => c.id === entity) || ENTITY_CONFIGS[0],
    [entity]
  );

  const validRows = useMemo(() => parsedRows.filter((r) => r.valid), [parsedRows]);
  const invalidCount = parsedRows.length - validRows.length;

  const handleSelectEntity = (next: BulkImportEntity) => {
    setEntity(next);
    setParsedRows([]);
    setPasteText('');
    setFileName('');
    setFeedback(null);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback(null);
    setFileName(file.name);
    try {
      const buf = await file.arrayBuffer();
      const wb = await XLSX.readAsync(buf, { type: 'array' });
      const firstSheet = wb.SheetNames[0];
      if (!firstSheet) {
        setFeedback({ tone: 'err', text: 'File không chứa trang tính hợp lệ.' });
        return;
      }
      const sheet = wb.Sheets[firstSheet];
      const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
      const mapped = mapRawMatrixToRecords(matrix, cfg);
      setParsedRows(mapped);
      if (mapped.length === 0) {
        setFeedback({ tone: 'err', text: 'Không đọc được dòng dữ liệu nào từ file.' });
      }
    } catch {
      setFeedback({ tone: 'err', text: 'Không thể đọc định dạng file này. Hãy dùng .xlsx hoặc .csv.' });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleParsePaste = () => {
    setFeedback(null);
    const trimmed = pasteText.trim();
    if (!trimmed) {
      setFeedback({ tone: 'err', text: 'Hãy dán dữ liệu từ Excel / Google Sheets vào ô trước.' });
      return;
    }
    const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const delimiter = lines[0].includes('\t') ? '\t' : ',';
    const matrix = lines.map((line) => line.split(delimiter).map((cell) => cell.trim().replace(/^"|"$/g, '')));
    const mapped = mapRawMatrixToRecords(matrix, cfg);
    setParsedRows(mapped);
    setFileName('Dữ liệu dán trực tiếp');
  };

  const handleDownloadTemplate = () => {
    const headers = cfg.columns.map((c) => c.key);
    const csvLines = [headers.join(','), ...cfg.sampleRows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(','))];
    const blob = new Blob([`\uFEFF${csvLines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexo-erp-mau-${cfg.id}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCommitImport = async () => {
    if (validRows.length === 0) return;
    if (cfg.managerOnly && !isManager) {
      setFeedback({ tone: 'err', text: 'Chỉ Quản trị viên / Giám đốc mới có quyền nhập danh mục này.' });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const res = await memberAuthFetch('/api/erp/productivity/bulk-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entity: cfg.id,
          rows: validRows.map((r) => r.data),
        }),
      });
      const parsed = await safeReadApiJson<{ ok?: boolean; importedCount?: number; state?: ErpSuiteState; error?: string }>(res);
      if (!res.ok || !parsed.data?.ok) {
        throw new Error(parsed.data?.error || 'Lỗi khi lưu dữ liệu nhập hàng loạt.');
      }
      if (parsed.data.state) {
        onStateChange(parsed.data.state);
      }
      setFeedback({
        tone: 'ok',
        text: `Đã nhập thành công ${parsed.data.importedCount ?? validRows.length} dòng vào phân hệ ${cfg.label}.`,
      });
      setParsedRows([]);
      setPasteText('');
      setFileName('');
    } catch (err) {
      setFeedback({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Không thể nhập dữ liệu lúc này.',
      });
    } finally {
      setBusy(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 sm:p-5 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Nhập dữ liệu hàng loạt từ Excel hoặc CSV"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-emerald-600 dark:border-slate-800 dark:bg-slate-900 dark:text-emerald-400">
              <FileSpreadsheet className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                Nhập Dữ liệu Hàng loạt thông minh (Excel / CSV / Dán trực tiếp)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Tự động nhận diện cột tiếng Việt, kiểm tra hợp lệ trước khi ghi sổ (tối đa 500 dòng/lần).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ nhập Excel"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Entity selector tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-5 py-2.5 dark:border-slate-800 dark:bg-slate-900/60">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-0.5 dark:bg-slate-800">
            {ENTITY_CONFIGS.map((item) => {
              const active = item.id === entity;
              const locked = Boolean(item.managerOnly && !isManager);
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={locked}
                  onClick={() => handleSelectEntity(item.id)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-950 dark:text-white'
                      : locked
                        ? 'text-slate-400 cursor-not-allowed dark:text-slate-600'
                        : 'text-slate-600 hover:text-slate-900 cursor-pointer dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Tải file mẫu CSV</span>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-300">{cfg.shortDesc}</p>

          {feedback && (
            <div
              className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${
                feedback.tone === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300'
              }`}
            >
              <span className="flex items-center gap-1.5">
                {feedback.tone === 'ok' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                )}
                {feedback.text}
              </span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Dual Input Zone: Upload File OR Paste from Excel */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="flex flex-col justify-between rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-4 dark:border-slate-700 dark:bg-slate-900/50">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                  <Upload className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Cách 1: Tải file Excel (.xlsx) hoặc CSV</span>
                </div>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Hỗ trợ cột tiêu đề tiếng Việt hoặc tiếng Anh. Thứ tự cột mẫu:{' '}
                  <span className="font-mono text-slate-700 dark:text-slate-300">
                    {cfg.columns.map((c) => c.label.replace(' *', '')).join(' · ')}
                  </span>
                </p>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Chọn file từ máy</span>
                </button>
                {fileName && (
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate">
                    {fileName}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/50">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                  <ClipboardPaste className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  <span>Cách 2: Dán trực tiếp từ Excel / Google Sheets</span>
                </span>
                <button
                  type="button"
                  onClick={handleParsePaste}
                  className="rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                >
                  Phân tích bảng
                </button>
              </div>
              <textarea
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                rows={3}
                placeholder={`Copy nhiều dòng từ Excel rồi nhấn Ctrl+V vào đây...\nVD: ${cfg.sampleRows[0].join('\t')}`}
                className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-[11px] text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Preview Table */}
          {parsedRows.length > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3 text-xs">
                  <span className="font-bold text-slate-900 dark:text-white">
                    Xem trước dữ liệu ({parsedRows.length} dòng)
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {validRows.length} hợp lệ
                  </span>
                  {invalidCount > 0 && (
                    <span className="font-mono font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                      {invalidCount} thiếu thông tin (sẽ bỏ qua)
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setParsedRows([]);
                    setFileName('');
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Xóa bảng tạm</span>
                </button>
              </div>

              <div className="max-h-64 overflow-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="sticky top-0 bg-slate-100 text-[11px] font-semibold text-slate-600 dark:bg-slate-900 dark:text-slate-300">
                    <tr>
                      <th className="px-2.5 py-2 border-b border-slate-200 dark:border-slate-800">#</th>
                      <th className="px-2.5 py-2 border-b border-slate-200 dark:border-slate-800">Trạng thái</th>
                      {cfg.columns.map((c) => (
                        <th key={c.key} className="px-2.5 py-2 border-b border-slate-200 dark:border-slate-800 whitespace-nowrap">
                          {c.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {parsedRows.slice(0, 100).map((row, idx) => (
                      <tr
                        key={idx}
                        className={
                          row.valid
                            ? 'bg-white dark:bg-slate-950'
                            : 'bg-rose-50/60 dark:bg-rose-950/20'
                        }
                      >
                        <td className="px-2.5 py-1.5 font-mono tabular-nums text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="px-2.5 py-1.5 whitespace-nowrap">
                          {row.valid ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Hợp lệ
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-semibold text-rose-600 dark:text-rose-400">
                              <AlertCircle className="h-3.5 w-3.5" /> {row.reason}
                            </span>
                          )}
                        </td>
                        {cfg.columns.map((c) => (
                          <td
                            key={c.key}
                            className={`px-2.5 py-1.5 max-w-[180px] truncate ${
                              c.numeric
                                ? 'font-mono tabular-nums text-right text-slate-900 dark:text-slate-100'
                                : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {c.numeric
                              ? Number(row.data[c.key] || 0).toLocaleString('vi-VN')
                              : String(row.data[c.key] ?? '—') || '—'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-5 py-3 dark:border-slate-800 dark:bg-slate-900/60">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Mẹo: Các dòng SKU trùng mã sẽ tự động cập nhật giá &amp; tên mới, không tạo bản sao dư thừa.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-8.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Đóng
            </button>
            <button
              type="button"
              disabled={busy || validRows.length === 0}
              onClick={handleCommitImport}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
              <span>Nhập ngay {validRows.length > 0 ? `${validRows.length} dòng` : ''} vào ERP</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
