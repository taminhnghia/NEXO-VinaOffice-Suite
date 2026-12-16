import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Database,
  Link2,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import type { AppLanguage, ExcelPayload, OfficeDocument } from '../types';
import { evaluateCell, formatCellValue } from '../utils/formulaEngine';

export interface LiveWorkspaceVariable {
  id: string;
  key: string; // e.g. TEN_KHACH_HANG
  label: string;
  value: string;
  linkedExcelDocId?: string;
  linkedSheetId?: string;
  linkedCellAddr?: string;
  updatedAt: number;
}

export const LIVE_VARS_STORAGE_KEY = 'vinaoffice_live_vars_v1';

const DEFAULT_VARS: LiveWorkspaceVariable[] = [
  {
    id: 'v_client',
    key: 'TEN_KHACH_HANG',
    label: 'Tên Khách hàng / Đối tác',
    value: 'Công ty Cổ phần Công nghệ Minh Phát',
    updatedAt: Date.now(),
  },
  {
    id: 'v_contract_val',
    key: 'GIA_TRI_HOP_DONG',
    label: 'Tổng Giá trị Hợp đồng',
    value: '450.000.000 ₫',
    updatedAt: Date.now(),
  },
  {
    id: 'v_sign_date',
    key: 'NGAY_KY',
    label: 'Ngày ký kết chính thức',
    value: new Date().toLocaleDateString('vi-VN'),
    updatedAt: Date.now(),
  },
  {
    id: 'v_ceo',
    key: 'NGUOI_DAI_DIEN',
    label: 'Người đại diện pháp luật',
    value: 'Ông Nguyễn Hoàng Nam — Giám đốc',
    updatedAt: Date.now(),
  },
];

export function loadLiveWorkspaceVariables(): LiveWorkspaceVariable[] {
  try {
    const raw = localStorage.getItem(LIVE_VARS_STORAGE_KEY);
    if (!raw) return DEFAULT_VARS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_VARS;
  } catch {
    return DEFAULT_VARS;
  }
}

export function saveLiveWorkspaceVariables(vars: LiveWorkspaceVariable[]): void {
  try {
    localStorage.setItem(LIVE_VARS_STORAGE_KEY, JSON.stringify(vars));
  } catch {
    // ignore storage quota
  }
}

export const LiveVariablesSsoTModal: React.FC<{
  lang: AppLanguage;
  allDocs: OfficeDocument[];
  onSyncVariablesAcrossWorkspace: (vars: LiveWorkspaceVariable[]) => { docsUpdated: number; replacements: number };
  onClose: () => void;
}> = ({ lang, allDocs, onSyncVariablesAcrossWorkspace, onClose }) => {
  const isVi = lang === 'vi';
  const [vars, setVars] = useState<LiveWorkspaceVariable[]>(() => loadLiveWorkspaceVariables());
  const [newKey, setNewKey] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newVal, setNewVal] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [syncResult, setSyncResult] = useState<{ docsUpdated: number; replacements: number } | null>(null);

  const excelDocs = useMemo(() => allDocs.filter((d) => d.type === 'excel'), [allDocs]);

  const persist = (next: LiveWorkspaceVariable[]) => {
    setVars(next);
    saveLiveWorkspaceVariables(next);
  };

  const handleAdd = () => {
    const cleanKey = newKey
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_]/g, '_');
    if (!cleanKey) return;
    if (vars.some((v) => v.key === cleanKey)) return;
    persist([
      ...vars,
      {
        id: `var_${Date.now()}`,
        key: cleanKey,
        label: newLabel.trim() || cleanKey,
        value: newVal.trim(),
        updatedAt: Date.now(),
      },
    ]);
    setNewKey('');
    setNewLabel('');
    setNewVal('');
  };

  const handlePullFromLinkedSheets = () => {
    const next = vars.map((v) => {
      if (!v.linkedExcelDocId || !v.linkedCellAddr) return v;
      const doc = excelDocs.find((d) => d.id === v.linkedExcelDocId);
      if (!doc) return v;
      const payload = doc.payload as ExcelPayload;
      const sheet = payload.sheets.find((s) => s.id === v.linkedSheetId) || payload.sheets[0];
      if (!sheet) return v;
      const evaluated = evaluateCell(v.linkedCellAddr, sheet.cells, new Set(), sheet.namedRanges);
      const cellStyle = sheet.styles?.[v.linkedCellAddr.toUpperCase()];
      const formatted = formatCellValue(evaluated, cellStyle?.format || 'general', cellStyle?.decimals);
      return { ...v, value: formatted || String(evaluated), updatedAt: Date.now() };
    });
    persist(next);
  };

  const handleCopyToken = (id: string, key: string) => {
    navigator.clipboard?.writeText(`{{${key}}}`).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleSyncAll = () => {
    saveLiveWorkspaceVariables(vars);
    const res = onSyncVariablesAcrossWorkspace(vars);
    setSyncResult(res);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-4xl max-h-[90vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Kho Biến Dữ Liệu Sống Xuyên Ứng Dụng (Single Source of Truth)' : 'Live Cross-App Variables Hub (SSoT)'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isVi
                  ? 'Chèn {{MA_BIEN}} vào VinaDoc / VinaSheet / VinaSlide — sửa 1 lần, đồng bộ toàn bộ hồ sơ trong 1 giây'
                  : 'Use {{VAR_KEY}} across VinaDoc, VinaSheet & VinaSlide — update once, sync everywhere'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Add Variable Row */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                {isVi ? 'Mã biến (không dấu)' : 'Variable Key'}
              </label>
              <input
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                placeholder="VD: MA_SO_THUE"
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono uppercase"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                {isVi ? 'Tên gợi nhớ' : 'Label'}
              </label>
              <input
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder={isVi ? 'Mã số thuế công ty' : 'Tax ID'}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                {isVi ? 'Giá trị hiện tại' : 'Current Value'}
              </label>
              <input
                value={newVal}
                onChange={(e) => setNewVal(e.target.value)}
                placeholder="0108923456"
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="button"
                onClick={handleAdd}
                className="w-full py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isVi ? 'Thêm biến' : 'Add'}</span>
              </button>
            </div>
          </div>

          {/* Variables Table */}
          <div className="space-y-2">
            {vars.map((v) => {
              const linkedDoc = excelDocs.find((d) => d.id === v.linkedExcelDocId);
              const linkedSheets = linkedDoc ? (linkedDoc.payload as ExcelPayload).sheets : [];
              return (
                <div
                  key={v.id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2"
                >
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
                    <div className="md:col-span-3 flex items-center gap-1.5 min-w-0">
                      <code className="px-2 py-1 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[11px] font-bold truncate">
                        {`{{${v.key}}}`}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopyToken(v.id, v.key)}
                        className="p-1 rounded text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 shrink-0"
                        title={isVi ? 'Sao chép thẻ biến' : 'Copy token'}
                      >
                        {copiedId === v.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>

                    <div className="md:col-span-3">
                      <input
                        value={v.label}
                        onChange={(e) =>
                          persist(vars.map((x) => (x.id === v.id ? { ...x, label: e.target.value } : x)))
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-medium"
                      />
                    </div>

                    <div className="md:col-span-5">
                      <input
                        value={v.value}
                        onChange={(e) =>
                          persist(
                            vars.map((x) =>
                              x.id === v.id ? { ...x, value: e.target.value, updatedAt: Date.now() } : x
                            )
                          )
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-950 text-xs font-semibold text-slate-900 dark:text-white"
                      />
                    </div>

                    <div className="md:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => persist(vars.filter((x) => x.id !== v.id))}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Optional Live VinaSheet Cell Binding */}
                  {excelDocs.length > 0 && (
                    <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1 text-slate-500 font-medium">
                        <Link2 className="w-3 h-3 text-emerald-600" />
                        {isVi ? 'Liên kết trực tiếp ô VinaSheet:' : 'Bind to VinaSheet cell:'}
                      </span>
                      <select
                        value={v.linkedExcelDocId || ''}
                        onChange={(e) => {
                          const docId = e.target.value || undefined;
                          const doc = excelDocs.find((d) => d.id === docId);
                          const firstSheetId = doc ? (doc.payload as ExcelPayload).sheets[0]?.id : undefined;
                          persist(
                            vars.map((x) =>
                              x.id === v.id
                                ? { ...x, linkedExcelDocId: docId, linkedSheetId: firstSheetId }
                                : x
                            )
                          );
                        }}
                        className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-[11px]"
                      >
                        <option value="">{isVi ? '— Nhập tay —' : '— Manual —'}</option>
                        {excelDocs.map((ed) => (
                          <option key={ed.id} value={ed.id}>
                            {ed.title}
                          </option>
                        ))}
                      </select>
                      {linkedDoc && (
                        <>
                          <select
                            value={v.linkedSheetId || linkedSheets[0]?.id || ''}
                            onChange={(e) =>
                              persist(
                                vars.map((x) => (x.id === v.id ? { ...x, linkedSheetId: e.target.value } : x))
                              )
                            }
                            className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-[11px]"
                          >
                            {linkedSheets.map((sh) => (
                              <option key={sh.id} value={sh.id}>
                                {sh.name}
                              </option>
                            ))}
                          </select>
                          <input
                            value={v.linkedCellAddr || ''}
                            onChange={(e) =>
                              persist(
                                vars.map((x) =>
                                  x.id === v.id ? { ...x, linkedCellAddr: e.target.value.toUpperCase() } : x
                                )
                              )
                            }
                            placeholder="VD: D6"
                            className="w-20 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-[11px] uppercase"
                          />
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {syncResult && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              {isVi
                ? `Đã đồng bộ thành công ${syncResult.replacements} vị trí biến trên ${syncResult.docsUpdated} tài liệu (VinaDoc / VinaSheet / VinaSlide)!`
                : `Synced ${syncResult.replacements} variable occurrences across ${syncResult.docsUpdated} documents!`}
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handlePullFromLinkedSheets}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5 text-emerald-600" />
            <span>{isVi ? 'Lấy số mới nhất từ VinaSheet liên kết' : 'Pull from Linked Sheets'}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              {isVi ? 'Đóng' : 'Close'}
            </button>
            <button
              type="button"
              onClick={handleSyncAll}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{isVi ? 'Đồng bộ tất cả Tài liệu ngay' : 'Sync Across All Docs'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
