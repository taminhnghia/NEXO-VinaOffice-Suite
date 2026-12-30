import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from '../../utils/nexoSpreadsheetEngine';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  FileSpreadsheet,
  FileText,
  Mic,
  MicOff,
  Play,
  Presentation,
  RefreshCw,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Square,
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

/* ============================================================================
 * 3. VINAQUERY ETL — TRÌNH NẠP, GỘP & LÀM SẠCH DỮ LIỆU ĐA TỆP (POWER QUERY STYLE)
 * ========================================================================== */

interface QueryTableSource {
  id: string;
  fileName: string;
  rows: Record<string, string>[];
}

interface EtlStepConfig {
  trimWhitespace: boolean;
  deduplicate: boolean;
  removeEmptyRows: boolean;
  normalizeTitleCase: boolean;
  addVat8Column: boolean;
  sortByNumericDesc: boolean;
}

interface SavedQueryRecipe {
  id: string;
  name: string;
  steps: EtlStepConfig;
  savedAt: number;
}

const QUERY_RECIPES_KEY = 'vinaoffice_vinaquery_recipes_v1';

const SAMPLE_SOURCES: QueryTableSource[] = [
  {
    id: 'src_t11',
    fileName: 'DoanhThu_ChiNhanh_T11.xlsx',
    rows: [
      { 'Mã ĐH': 'DH-101', 'Khách hàng': '  công ty minh phát  ', 'Chi nhánh': 'TP.HCM', 'Doanh thu': '45000000' },
      { 'Mã ĐH': 'DH-102', 'Khách hàng': 'Công ty An Thịnh', 'Chi nhánh': 'Hà Nội', 'Doanh thu': '32000000' },
      { 'Mã ĐH': 'DH-102', 'Khách hàng': 'Công ty An Thịnh', 'Chi nhánh': 'Hà Nội', 'Doanh thu': '32000000' },
      { 'Mã ĐH': '', 'Khách hàng': '', 'Chi nhánh': '', 'Doanh thu': '' },
    ],
  },
  {
    id: 'src_t12',
    fileName: 'DoanhThu_ChiNhanh_T12.xlsx',
    rows: [
      { 'Mã ĐH': 'DH-201', 'Khách hàng': 'tập đoàn đông á', 'Chi nhánh': 'Đà Nẵng', 'Doanh thu': '68000000' },
      { 'Mã ĐH': 'DH-202', 'Khách hàng': 'Công ty Sao Việt', 'Chi nhánh': 'TP.HCM', 'Doanh thu': '51500000' },
    ],
  },
];

function toTitleCaseVi(input: string): string {
  return input
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

export interface VinaQueryEtlPanelProps {
  lang: AppLanguage;
  onCreateExcelDoc: (title: string, payload: ExcelPayload, folder?: string) => void;
}

export const VinaQueryEtlPanel: React.FC<VinaQueryEtlPanelProps> = ({
  lang,
  onCreateExcelDoc,
}) => {
  const isVi = lang === 'vi';
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [sources, setSources] = useState<QueryTableSource[]>(SAMPLE_SOURCES);
  const [steps, setSteps] = useState<EtlStepConfig>({
    trimWhitespace: true,
    deduplicate: true,
    removeEmptyRows: true,
    normalizeTitleCase: true,
    addVat8Column: true,
    sortByNumericDesc: true,
  });
  const [recipes, setRecipes] = useState<SavedQueryRecipe[]>(() => {
    try {
      const raw = localStorage.getItem(QUERY_RECIPES_KEY);
      return raw ? (JSON.parse(raw) as SavedQueryRecipe[]) : [];
    } catch {
      return [];
    }
  });
  const [recipeName, setRecipeName] = useState('Quy trình Tổng hợp Doanh thu Tháng');
  const [refreshTick, setRefreshTick] = useState(0);
  const [toast, setToast] = useState('');

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const handleUploadFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const loaded: QueryTableSource[] = [];
    for (const file of Array.from(fileList)) {
      try {
        const buf = await file.arrayBuffer();
        const wb = await XLSX.readAsync(buf, { type: 'array' });
        const firstSheet = wb.Sheets[wb.SheetNames[0]];
        if (!firstSheet) continue;
        const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });
        const normalized = jsonRows.map((r) => {
          const out: Record<string, string> = {};
          Object.entries(r).forEach(([k, v]) => {
            out[String(k).trim()] = String(v ?? '');
          });
          return out;
        });
        loaded.push({
          id: `src_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          fileName: file.name,
          rows: normalized,
        });
      } catch {
        // skip unreadable file
      }
    }
    if (loaded.length > 0) {
      setSources((prev) => [...prev, ...loaded]);
      notify(
        isVi
          ? `Đã nạp thành công ${loaded.length} tệp dữ liệu vào VinaQuery!`
          : `Loaded ${loaded.length} files into VinaQuery!`
      );
    }
  };

  const { rawRowCount, columns, transformedRows } = useMemo(() => {
    void refreshTick;
    const merged: Record<string, string>[] = [];
    const colSet = new Set<string>(['Nguồn tệp']);

    for (const src of sources) {
      for (const r of src.rows) {
        const copy: Record<string, string> = { 'Nguồn tệp': src.fileName };
        for (const [k, v] of Object.entries(r)) {
          colSet.add(k);
          copy[k] = steps.trimWhitespace ? String(v || '').trim().replace(/\s+/g, ' ') : String(v || '');
        }
        merged.push(copy);
      }
    }

    const rawCount = merged.length;
    let current = merged;

    if (steps.removeEmptyRows) {
      current = current.filter((row) =>
        Object.entries(row).some(([k, v]) => k !== 'Nguồn tệp' && v.trim().length > 0)
      );
    }

    if (steps.normalizeTitleCase) {
      current = current.map((row) => {
        const out = { ...row };
        Object.keys(out).forEach((k) => {
          if (k !== 'Nguồn tệp' && /khách|tên|nhân viên|chi nhánh|đối tác|name/i.test(k) && out[k]) {
            out[k] = toTitleCaseVi(out[k]);
          }
        });
        return out;
      });
    }

    if (steps.deduplicate) {
      const seen = new Set<string>();
      current = current.filter((row) => {
        const sig = Object.entries(row)
          .filter(([k]) => k !== 'Nguồn tệp')
          .map(([k, v]) => `${k}=${v.toLowerCase()}`)
          .join('|');
        if (seen.has(sig)) return false;
        seen.add(sig);
        return true;
      });
    }

    // Detect main numeric column for VAT & sorting
    const baseCols = Array.from(colSet);
    const numericCol = baseCols.find(
      (c) => c !== 'Nguồn tệp' && current.some((r) => /^\d+(\.\d+)?$/.test(String(r[c] || '').replace(/[,\s]/g, '')))
    );

    if (steps.addVat8Column && numericCol) {
      colSet.add('Thuế VAT (8%)');
      colSet.add('Tổng sau thuế');
      current = current.map((row) => {
        const num = parseFloat(String(row[numericCol] || '0').replace(/[^0-9.\-]/g, '')) || 0;
        const vat = Math.round(num * 0.08);
        return {
          ...row,
          'Thuế VAT (8%)': String(vat),
          'Tổng sau thuế': String(num + vat),
        };
      });
    }

    if (steps.sortByNumericDesc && numericCol) {
      current = [...current].sort((a, b) => {
        const na = parseFloat(String(a[numericCol] || '0').replace(/[^0-9.\-]/g, '')) || 0;
        const nb = parseFloat(String(b[numericCol] || '0').replace(/[^0-9.\-]/g, '')) || 0;
        return nb - na;
      });
    }

    return {
      rawRowCount: rawCount,
      columns: Array.from(colSet),
      transformedRows: current,
    };
  }, [sources, steps, refreshTick]);

  const handleSaveRecipe = () => {
    const clean = recipeName.trim();
    if (!clean) return;
    const next: SavedQueryRecipe[] = [
      { id: `rec_${Date.now()}`, name: clean, steps: { ...steps }, savedAt: Date.now() },
      ...recipes.slice(0, 5),
    ];
    setRecipes(next);
    try {
      localStorage.setItem(QUERY_RECIPES_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    notify(isVi ? `Đã lưu kịch bản làm sạch "${clean}" để tái sử dụng!` : `Saved pipeline "${clean}".`);
  };

  const handleLoadToVinaSheet = () => {
    const cells: Record<string, string> = {};
    const styles: ExcelPayload['sheets'][0]['styles'] = {};

    cells['A1'] = `VINAQUERY ETL · ${recipeName.toUpperCase()}`;
    styles['A1'] = { bold: true, fontSize: 13, color: '#065f46' };

    columns.forEach((col, cIdx) => {
      const ref = `${colLetter(cIdx)}3`;
      cells[ref] = col;
      styles[ref] = { bold: true, bg: '#ecfdf5', color: '#064e3b', border: 'all' };
    });

    transformedRows.forEach((row, rIdx) => {
      const rowNum = 4 + rIdx;
      columns.forEach((col, cIdx) => {
        const ref = `${colLetter(cIdx)}${rowNum}`;
        const val = row[col] || '';
        const isNum = /^\d+(\.\d+)?$/.test(val.replace(/,/g, ''));
        cells[ref] = val;
        styles[ref] = {
          border: 'all',
          align: isNum ? 'right' : 'left',
          format: isNum ? 'number' : 'general',
        };
      });
    });

    onCreateExcelDoc(
      `VinaQuery · ${recipeName}`,
      {
        activeSheetId: 'query_output',
        sheets: [{ id: 'query_output', name: 'Dữ liệu sạch ETL', cells, styles, freezeRows: 3 }],
      },
      'VinaQuery ETL'
    );
    notify(isVi ? `Đã nạp ${transformedRows.length} dòng sạch vào VinaSheet!` : `Loaded ${transformedRows.length} rows into VinaSheet!`);
  };

  return (
    <div className="space-y-5">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {isVi ? 'VinaQuery ETL · Nạp, Gộp & Làm sạch Nhiều file Excel/CSV' : 'VinaQuery ETL · Multi-File Data Pipeline'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isVi
              ? `Đang kết nối ${sources.length} nguồn tệp (${rawRowCount} dòng thô → ${transformedRows.length} dòng sạch). Lưu quy trình để tháng sau chỉ cần bấm Làm mới.`
              : `Connected ${sources.length} sources (${rawRowCount} raw rows → ${transformedRows.length} clean rows).`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => {
              void handleUploadFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{isVi ? 'Thêm tệp .XLSX / .CSV' : 'Add XLSX/CSV'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRefreshTick((t) => t + 1);
              notify(isVi ? 'Đã chạy lại toàn bộ các bước làm sạch (Refresh).' : 'Pipeline refreshed.');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RefreshCw className="w-3.5 h-3.5 text-emerald-700" />
            <span>{isVi ? 'Làm mới (Refresh)' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            onClick={handleLoadToVinaSheet}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>{isVi ? 'Nạp vào VinaSheet' : 'Load to VinaSheet'}</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Pipeline Steps */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
              <SlidersHorizontal className="w-4 h-4 text-emerald-700" />
              <span>{isVi ? 'Các bước Biến đổi (Applied Steps)' : 'Applied Steps'}</span>
            </div>

            <div className="space-y-2 text-xs">
              {(
                [
                  { key: 'removeEmptyRows', label: '1. Lọc bỏ dòng trống / rỗng' },
                  { key: 'trimWhitespace', label: '2. Xóa khoảng trắng thừa hai đầu' },
                  { key: 'normalizeTitleCase', label: '3. Chuẩn hóa Viết hoa tên Khách hàng' },
                  { key: 'deduplicate', label: '4. Gỡ dòng trùng lặp (Deduplicate)' },
                  { key: 'addVat8Column', label: '5. Tự thêm cột VAT 8% & Tổng sau thuế' },
                  { key: 'sortByNumericDesc', label: '6. Sắp xếp doanh thu giảm dần' },
                ] as const
              ).map((st) => (
                <label
                  key={st.key}
                  className="flex items-center gap-2.5 p-2 rounded-lg border border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={steps[st.key]}
                    onChange={(e) => setSteps((prev) => ({ ...prev, [st.key]: e.target.checked }))}
                    className="rounded accent-emerald-700"
                  />
                  <span className="text-slate-700 dark:text-slate-200 font-medium">{st.label}</span>
                </label>
              ))}
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex gap-2">
              <input
                type="text"
                value={recipeName}
                onChange={(e) => setRecipeName(e.target.value)}
                className="flex-1 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
              <button
                type="button"
                onClick={handleSaveRecipe}
                className="h-8 px-3 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold inline-flex items-center gap-1 shrink-0"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Lưu</span>
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white">
              <span>Nguồn tệp đang gộp ({sources.length})</span>
              {sources.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSources([])}
                  className="text-[11px] font-medium text-rose-600 hover:underline"
                >
                  Xóa hết
                </button>
              )}
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {sources.map((s) => (
                <div key={s.id} className="py-1.5 flex items-center justify-between gap-2">
                  <span className="truncate text-slate-700 dark:text-slate-300">{s.fileName}</span>
                  <span className="text-[11px] text-slate-400 tabular-nums shrink-0">{s.rows.length} dòng</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Clean Data Grid Preview */}
        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
              <Database className="w-4 h-4 text-emerald-700" />
              <span>Xem trước bảng sau xử lý ({transformedRows.length} dòng sạch)</span>
            </div>
            <span className="text-[11px] text-slate-500 tabular-nums">
              Đã lọc bỏ {Math.max(0, rawRowCount - transformedRows.length)} dòng lỗi/trùng
            </span>
          </div>
          <div className="overflow-x-auto max-h-[420px]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                  {columns.map((c) => (
                    <th key={c} className="py-2.5 px-3 font-semibold whitespace-nowrap">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {transformedRows.slice(0, 60).map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    {columns.map((c) => (
                      <td key={c} className="py-2 px-3 whitespace-nowrap tabular-nums text-slate-800 dark:text-slate-200">
                        {row[c] || '—'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 4. PRESENTER COACH — TRỢ LÝ LUYỆN THUYẾT TRÌNH VINASLIDE VỚI MICRO
 * ========================================================================== */

const FILLER_PATTERNS = [
  'à',
  'ờ',
  'ừm',
  'kiểu như',
  'thực ra thì',
  'tức là',
  'cơ bản là',
  'nói chung là',
  'um',
  'uh',
  'like',
  'basically',
];

const DEFAULT_COACH_SLIDES = [
  {
    title: 'Chiến lược Tăng trưởng Doanh thu 2026',
    bullets: [
      'Mở rộng tệp khách hàng doanh nghiệp vừa và nhỏ thêm 45%.',
      'Tối ưu chi phí vận hành nhờ tự động hóa quy trình văn phòng.',
      'Rút ngắn thời gian ký kết hợp đồng từ 5 ngày xuống 2 giờ.',
    ],
  },
  {
    title: 'Hiệu quả Tài chính & Cam kết Triển khai',
    bullets: [
      'Tiết kiệm hơn 60% ngân sách bản quyền phần mềm hằng năm.',
      'Đào tạo nhân sự thành thạo chỉ trong 1 buổi hướng dẫn trực tiếp.',
      'Bảo mật dữ liệu nội bộ chuẩn Nghị định 30 và mã hóa SHA-256.',
    ],
  },
];

export interface PresenterCoachPanelProps {
  lang: AppLanguage;
  allDocs: OfficeDocument[];
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
}

export const PresenterCoachPanel: React.FC<PresenterCoachPanelProps> = ({
  lang,
  allDocs,
  onCreateWordDoc,
}) => {
  const isVi = lang === 'vi';
  const pptDocs = useMemo(() => allDocs.filter((d) => d.type === 'ppt'), [allDocs]);
  const [selectedDeckId, setSelectedDeckId] = useState<string>(pptDocs[0]?.id || '__demo__');
  const [slideIdx, setSlideIdx] = useState(0);

  const slides = useMemo(() => {
    const deck = pptDocs.find((d) => d.id === selectedDeckId);
    if (!deck) return DEFAULT_COACH_SLIDES;
    const pp = deck.payload as PptPayload;
    if (!pp?.slides?.length) return DEFAULT_COACH_SLIDES;
    return pp.slides.map((s) => ({
      title: s.title || 'Slide',
      bullets: s.elements.map((e) => e.content).filter(Boolean).slice(0, 5),
    }));
  }, [pptDocs, selectedDeckId]);

  const currentSlide = slides[Math.min(slideIdx, slides.length - 1)] || DEFAULT_COACH_SLIDES[0];

  const [rehearsing, setRehearsing] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [transcript, setTranscript] = useState('');
  const [micWarning, setMicWarning] = useState('');
  const [toast, setToast] = useState('');
  const recRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    if (!rehearsing) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [rehearsing]);

  useEffect(() => {
    return () => {
      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const startRehearsal = () => {
    setMicWarning('');
    setRehearsing(true);
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setMicWarning(
        isVi
          ? 'Trình duyệt không hỗ trợ nhận diện giọng nói trực tiếp — bạn vẫn có thể bấm giờ & gõ/dán lời thuyết trình để chấm điểm.'
          : 'Live SpeechRecognition unavailable — timer & transcript scoring still work.'
      );
      return;
    }

    try {
      const rec = new SpeechRec() as {
        lang: string;
        continuous: boolean;
        interimResults: boolean;
        onresult: ((ev: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
        onerror: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
      rec.lang = isVi ? 'vi-VN' : 'en-US';
      rec.continuous = true;
      rec.interimResults = false;
      rec.onresult = (ev) => {
        const parts: string[] = [];
        for (let i = 0; i < ev.results.length; i += 1) {
          if (ev.results[i]?.isFinal) {
            parts.push(ev.results[i][0]?.transcript || '');
          }
        }
        if (parts.length > 0) {
          setTranscript((prev) => `${prev} ${parts[parts.length - 1]}`.trim());
        }
      };
      rec.onerror = () => {
        setMicWarning(
          isVi
            ? 'Micro chưa cấp quyền hoặc tạm gián đoạn. Bạn có thể tiếp tục bấm giờ và dán lời thoại để phân tích.'
            : 'Microphone interrupted; manual transcript scoring remains active.'
        );
      };
      rec.start();
      recRef.current = rec;
    } catch {
      setMicWarning(isVi ? 'Không thể khởi động micro trên thiết bị này.' : 'Could not start microphone.');
    }
  };

  const stopRehearsal = () => {
    setRehearsing(false);
    try {
      recRef.current?.stop();
      recRef.current = null;
    } catch {
      // ignore
    }
  };

  const metrics = useMemo(() => {
    const words = transcript
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    const wordCount = words.length;
    const mins = Math.max(elapsedSec / 60, wordCount > 0 ? 0.25 : 1);
    const wpm = wordCount > 0 ? Math.round(wordCount / mins) : 0;

    const lower = ` ${transcript.toLowerCase()} `;
    const fillerHits: { word: string; count: number }[] = [];
    let totalFillers = 0;
    for (const fp of FILLER_PATTERNS) {
      const regex = new RegExp(`(^|[\\s.,;!?])${fp}(?=[\\s.,;!?]|$)`, 'gi');
      const m = lower.match(regex);
      if (m && m.length > 0) {
        fillerHits.push({ word: fp, count: m.length });
        totalFillers += m.length;
      }
    }

    const slideWords = new Set(
      `${currentSlide.title} ${currentSlide.bullets.join(' ')}`
        .toLowerCase()
        .split(/[\s.,;:!?()/-]+/)
        .filter((w) => w.length >= 3)
    );
    let overlapCount = 0;
    const spokenUnique = new Set(words.map((w) => w.toLowerCase().replace(/[.,;:!?]/g, '')));
    slideWords.forEach((sw) => {
      if (spokenUnique.has(sw)) overlapCount += 1;
    });
    const slideReadPct = slideWords.size > 0 ? Math.round((overlapCount / slideWords.size) * 100) : 0;

    let paceStatus: 'ideal' | 'slow' | 'fast' | 'idle' = 'idle';
    if (wpm > 0) {
      paceStatus = wpm < 105 ? 'slow' : wpm > 165 ? 'fast' : 'ideal';
    }

    return { wordCount, wpm, fillerHits, totalFillers, slideReadPct, paceStatus };
  }, [transcript, elapsedSec, currentSlide]);

  const handleSaveCoachReport = () => {
    onCreateWordDoc(
      `Báo cáo Luyện Thuyết trình · ${currentSlide.title}`,
      {
        html: `
          <h2 style="color:#065f46;">BÁO CÁO PHẢN HỒI PRESENTER COACH</h2>
          <p><strong>Thời lượng luyện tập:</strong> ${Math.floor(elapsedSec / 60)} phút ${elapsedSec % 60} giây</p>
          <p><strong>Tốc độ nói trung bình:</strong> ${metrics.wpm} từ/phút (Chuẩn khuyến nghị: 110–155 từ/phút)</p>
          <p><strong>Số từ đệm phát hiện:</strong> ${metrics.totalFillers} (${metrics.fillerHits.map((f) => `"${f.word}": ${f.count}`).join(', ') || 'Không có'})</p>
          <p><strong>Mức trùng chữ đọc nguyên văn Slide:</strong> ${metrics.slideReadPct}%</p>
          <h3>Nội dung bài nói ghi nhận</h3>
          <p>${transcript || '(Chưa có lời thoại)'}</p>`,
        fontFamily: 'Times New Roman',
        pageSize: 'A4',
        margins: 'vn_official',
        zoom: 100,
      },
      'Presenter Coach'
    );
    setToast(isVi ? 'Đã lưu Báo cáo Luyện thuyết trình sang VinaDoc!' : 'Saved coaching report to VinaDoc!');
    setTimeout(() => setToast(''), 3500);
  };

  return (
    <div className="space-y-5">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {isVi ? 'Presenter Coach · Trợ lý Luyện Thuyết trình Thông minh' : 'Presenter Coach · Live Speech Rehearsal'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isVi
              ? 'Đo nhịp độ nói (từ/phút), bắt lỗi từ đệm ("à, ờ, kiểu như"), cảnh báo đọc nguyên văn slide và xuất báo cáo phản hồi.'
              : 'Measures speaking WPM, detects filler words, warns against reading slides verbatim, and generates a coaching report.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedDeckId}
            onChange={(e) => {
              setSelectedDeckId(e.target.value);
              setSlideIdx(0);
            }}
            className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
          >
            <option value="__demo__">Bộ Slide Mẫu Điều hành (2 slide)</option>
            {pptDocs.map((d) => (
              <option key={d.id} value={d.id}>
                VinaSlide: {d.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleSaveCoachReport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <FileText className="w-3.5 h-3.5 text-blue-600" />
            <span>{isVi ? 'Xuất báo cáo VinaDoc' : 'Save Report'}</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
      {micWarning && (
        <div className="px-4 py-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{micWarning}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Slide Stage + Mic Controls */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-900 text-white p-6 min-h-[240px] flex flex-col justify-between">
            <div className="space-y-3">
              <div className="text-[11px] font-semibold text-emerald-300 tabular-nums">
                Slide {slideIdx + 1} / {slides.length}
              </div>
              <h3 className="text-xl font-extrabold tracking-tight">{currentSlide.title}</h3>
              <ul className="space-y-2 text-sm text-slate-200 list-disc pl-5">
                {currentSlide.bullets.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            </div>

            <div className="flex items-center justify-between pt-5 border-t border-white/10 mt-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={slideIdx === 0}
                  onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={slideIdx >= slides.length - 1}
                  onClick={() => setSlideIdx((i) => Math.min(slides.length - 1, i + 1))}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <span className="font-mono tabular-nums text-sm font-bold text-amber-300">
                  {String(Math.floor(elapsedSec / 60)).padStart(2, '0')}:{String(elapsedSec % 60).padStart(2, '0')}
                </span>
                {rehearsing ? (
                  <button
                    type="button"
                    onClick={stopRehearsal}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                  >
                    <Square className="w-3.5 h-3.5" />
                    <span>Dừng tập</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={startRehearsal}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                  >
                    <Mic className="w-3.5 h-3.5" />
                    <span>Bắt đầu tập nói</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    stopRehearsal();
                    setElapsedSec(0);
                    setTranscript('');
                  }}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20"
                  title="Đặt lại"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-900 dark:text-white">
                {isVi ? 'Lời thuyết trình ghi nhận trực tiếp (hoặc nhập thử nghiệm)' : 'Live Rehearsal Transcript'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setElapsedSec(35);
                  setTranscript(
                    'Xin chào anh chị, à hôm nay tôi trình bày về chiến lược tăng trưởng doanh thu 2026. Kiểu như chúng ta sẽ mở rộng tệp khách hàng doanh nghiệp vừa và nhỏ thêm 45%, và ừm rút ngắn thời gian ký kết hợp đồng xuống chỉ còn 2 giờ nhờ hệ sinh thái VinaOffice.'
                  );
                }}
                className="text-emerald-700 dark:text-emerald-400 font-semibold hover:underline"
              >
                Chạy mẫu phân tích thử
              </button>
            </div>
            <textarea
              rows={4}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder={
                isVi
                  ? 'Bấm "Bắt đầu tập nói" để nói qua micro, hoặc nhập/dán lời thuyết trình của bạn tại đây...'
                  : 'Click Start Rehearsal or paste your script here to score...'
              }
              className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white leading-relaxed"
            />
          </div>
        </div>

        {/* Right: Real-time Coach Telemetry */}
        <div className="lg:col-span-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-[11px] text-slate-500 font-medium">Tốc độ nói (WPM)</div>
              <div className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums mt-1">
                {metrics.wpm} <span className="text-xs font-medium text-slate-400">từ/p</span>
              </div>
              <div className="text-[11px] font-semibold mt-1 text-emerald-700 dark:text-emerald-400">
                {metrics.paceStatus === 'ideal'
                  ? 'Nhịp độ chuẩn (110–155)'
                  : metrics.paceStatus === 'fast'
                  ? 'Hơi nhanh — nên chậm lại'
                  : metrics.paceStatus === 'slow'
                  ? 'Hơi chậm — tăng nhịp nhẹ'
                  : 'Chưa ghi nhận lời nói'}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-[11px] text-slate-500 font-medium">Từ đệm phát hiện</div>
              <div className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums mt-1">
                {metrics.totalFillers}
              </div>
              <div className="text-[11px] font-semibold mt-1 text-amber-700 dark:text-amber-400 truncate">
                {metrics.fillerHits.length > 0
                  ? metrics.fillerHits.map((f) => `${f.word} (${f.count})`).join(', ')
                  : 'Sạch từ đệm'}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-900 dark:text-white">Độ trùng đọc nguyên văn Slide</span>
              <span
                className={`font-bold tabular-nums ${
                  metrics.slideReadPct > 65 ? 'text-rose-600' : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {metrics.slideReadPct}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all ${metrics.slideReadPct > 65 ? 'bg-rose-500' : 'bg-emerald-600'}`}
                style={{ width: `${metrics.slideReadPct}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              {metrics.slideReadPct > 65
                ? 'Cảnh báo: Bạn đang đọc khá sát chữ trên slide. Hãy diễn giải tự nhiên bằng ví dụ thực tế để thuyết phục hơn.'
                : 'Tốt: Bạn diễn giải tự nhiên thay vì đọc lại từng chữ trên slide.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
