import React, { useMemo, useState } from 'react';
import {
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  History,
  ImageDown,
  Presentation,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type { AppLanguage, DocType, ExcelPayload, OfficeDocument, PptPayload, WordPayload } from '../types';

export interface LocalBackupSnapshot {
  id: string;
  docId: string;
  docTitle: string;
  docType: DocType;
  savedAt: number;
  reason: 'auto' | 'manual';
  sizeKb: number;
  payload: WordPayload | ExcelPayload | PptPayload;
}

const BACKUP_VAULT_KEY = 'vinaoffice_auto_backup_vault_v1';
const MAX_SNAPSHOTS = 24;

export function loadBackupVault(): LocalBackupSnapshot[] {
  try {
    const raw = localStorage.getItem(BACKUP_VAULT_KEY);
    return raw ? (JSON.parse(raw) as LocalBackupSnapshot[]) : [];
  } catch {
    return [];
  }
}

export function saveBackupSnapshotToVault(
  doc: OfficeDocument,
  reason: 'auto' | 'manual' = 'auto'
): LocalBackupSnapshot[] {
  const existing = loadBackupVault();
  const payloadStr = JSON.stringify(doc.payload);
  const sizeKb = Math.max(1, Math.round((payloadStr.length * 2) / 1024));

  // Avoid duplicate consecutive auto snapshots with identical content
  if (reason === 'auto') {
    const latestSameDoc = existing.find((s) => s.docId === doc.id);
    if (latestSameDoc && JSON.stringify(latestSameDoc.payload) === payloadStr) {
      return existing;
    }
  }

  const snap: LocalBackupSnapshot = {
    id: `bak_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    docId: doc.id,
    docTitle: doc.title,
    docType: doc.type,
    savedAt: Date.now(),
    reason,
    sizeKb,
    payload: JSON.parse(payloadStr) as WordPayload | ExcelPayload | PptPayload,
  };

  const next = [snap, ...existing].slice(0, MAX_SNAPSHOTS);
  try {
    localStorage.setItem(BACKUP_VAULT_KEY, JSON.stringify(next));
  } catch {
    // Trim aggressively if quota tight
    try {
      const trimmed = next.slice(0, 8);
      localStorage.setItem(BACKUP_VAULT_KEY, JSON.stringify(trimmed));
      return trimmed;
    } catch {
      return existing;
    }
  }
  return next;
}

export function deleteBackupSnapshot(snapshotId: string): LocalBackupSnapshot[] {
  const next = loadBackupVault().filter((s) => s.id !== snapshotId);
  try {
    localStorage.setItem(BACKUP_VAULT_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export const WpsAutoBackupVaultModal: React.FC<{
  lang: AppLanguage;
  activeDoc: OfficeDocument | null;
  onRestoreSnapshot: (snap: LocalBackupSnapshot) => void;
  onManualBackupNow: () => void;
  onClose: () => void;
}> = ({ lang, activeDoc, onRestoreSnapshot, onManualBackupNow, onClose }) => {
  const isVi = lang === 'vi';
  const [snapshots, setSnapshots] = useState<LocalBackupSnapshot[]>(() => loadBackupVault());
  const [filterOnlyActive, setFilterOnlyActive] = useState(Boolean(activeDoc));
  const [statusMsg, setStatusMsg] = useState('');

  const visibleSnaps = useMemo(() => {
    if (filterOnlyActive && activeDoc) {
      return snapshots.filter((s) => s.docId === activeDoc.id);
    }
    return snapshots;
  }, [snapshots, filterOnlyActive, activeDoc]);

  const handleManualSave = () => {
    if (!activeDoc) return;
    onManualBackupNow();
    setSnapshots(loadBackupVault());
    setStatusMsg(isVi ? 'Đã tạo bản sao lưu khôi phục cục bộ thành công!' : 'Local recovery snapshot saved!');
    window.setTimeout(() => setStatusMsg(''), 3000);
  };

  const handleExportJson = (snap: LocalBackupSnapshot) => {
    const data = {
      title: snap.docTitle,
      type: snap.docType,
      wordPayload: snap.docType === 'word' ? snap.payload : undefined,
      excelPayload: snap.docType === 'excel' ? snap.payload : undefined,
      pptPayload: snap.docType === 'ppt' ? snap.payload : undefined,
      backedUpAt: new Date(snap.savedAt).toISOString(),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${snap.docTitle.replace(/[^a-zA-Z0-9_\u00C0-\u1EF9-]+/g, '_')}_backup.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[86vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Két Sao lưu Tự động & Khôi phục (Backup Vault)' : 'Auto-Backup & Recovery Vault'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {isVi
                  ? 'Tự động lưu bản nháp cục bộ mỗi 90 giây — chống mất bài khi cúp điện hoặc rớt mạng'
                  : 'Automatic local recovery snapshots every 90s — safe against power or network loss'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {activeDoc && (
              <button
                type="button"
                onClick={() => setFilterOnlyActive((v) => !v)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors ${
                  filterOnlyActive
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {filterOnlyActive
                  ? isVi
                    ? 'Chỉ tệp đang mở'
                    : 'Current Doc Only'
                  : isVi
                  ? `Tất cả bản sao lưu (${snapshots.length})`
                  : `All Snapshots (${snapshots.length})`}
              </button>
            )}
            <span className="text-[11px] text-slate-500 tabular-nums">
              {visibleSnaps.length} / {MAX_SNAPSHOTS} {isVi ? 'mốc' : 'snapshots'}
            </span>
          </div>

          {activeDoc && (
            <button
              type="button"
              onClick={handleManualSave}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isVi ? 'Sao lưu tệp hiện tại ngay' : 'Backup Current Doc Now'}</span>
            </button>
          )}
        </div>

        {statusMsg && (
          <div className="px-4 py-2 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 text-xs font-medium border-b border-emerald-200 dark:border-emerald-900">
            {statusMsg}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {visibleSnaps.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <History className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {isVi ? 'Chưa có mốc sao lưu tự động nào cho lựa chọn này.' : 'No backup snapshots found yet.'}
              </p>
              <p className="text-[11px] text-slate-400">
                {isVi
                  ? 'Hệ thống sẽ tự động chụp bản khôi phục khi bạn soạn thảo, hoặc bấm "Sao lưu tệp hiện tại ngay".'
                  : 'Snapshots are created automatically while editing, or click Backup Now.'}
              </p>
            </div>
          ) : (
            visibleSnaps.map((snap) => (
              <div
                key={snap.id}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 hover:border-blue-400 transition-colors flex flex-wrap items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                    {snap.docType === 'excel' ? (
                      <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                    ) : snap.docType === 'ppt' ? (
                      <Presentation className="w-4 h-4 text-orange-600" />
                    ) : (
                      <FileText className="w-4 h-4 text-blue-600" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{snap.docTitle}</div>
                    <div className="text-[11px] text-slate-500 flex items-center gap-1.5 tabular-nums">
                      <Clock className="w-3 h-3" />
                      <span>{new Date(snap.savedAt).toLocaleString(isVi ? 'vi-VN' : 'en-US')}</span>
                      <span aria-hidden="true">·</span>
                      <span>{snap.reason === 'manual' ? (isVi ? 'Thủ công' : 'Manual') : isVi ? 'Tự động' : 'Auto'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{snap.sizeKb} KB</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleExportJson(snap)}
                    title={isVi ? 'Tải tệp sao lưu .JSON về máy' : 'Download .JSON backup'}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onRestoreSnapshot(snap);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{isVi ? 'Khôi phục' : 'Restore'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSnapshots(deleteBackupSnapshot(snap.id))}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export const ExportLongImageZaloModal: React.FC<{
  lang: AppLanguage;
  docTitle: string;
  onExportLongImage: (options: { includeHeaderFooter: boolean; quality: 'standard' | 'hd'; format: 'png' | 'jpeg' }) => Promise<void>;
  onClose: () => void;
}> = ({ lang, docTitle, onExportLongImage, onClose }) => {
  const isVi = lang === 'vi';
  const [includeHeaderFooter, setIncludeHeaderFooter] = useState(true);
  const [quality, setQuality] = useState<'standard' | 'hd'>('hd');
  const [format, setFormat] = useState<'png' | 'jpeg'>('png');
  const [busy, setBusy] = useState(false);

  const handleRun = async () => {
    setBusy(true);
    try {
      await onExportLongImage({ includeHeaderFooter, quality, format });
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ImageDown className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {isVi ? 'Xuất Ảnh Dài gửi Zalo / Mobile (Long Image)' : 'Export Long Image for Zalo / Mobile'}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3.5 text-xs">
          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
            {isVi
              ? `Gộp toàn bộ tài liệu "${docTitle}" thành 1 tấm ảnh dọc sắc nét — đọc cực mượt trên điện thoại Zalo/Messenger mà không cần mở file Word.`
              : `Render "${docTitle}" into a single crisp vertical image optimized for mobile messaging.`}
          </p>

          <div className="space-y-1.5">
            <label className="font-semibold text-slate-700 dark:text-slate-200 block">
              {isVi ? 'Độ nét hình ảnh' : 'Image Resolution'}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setQuality('standard')}
                className={`py-2 px-3 rounded-lg border text-left transition-colors ${
                  quality === 'standard'
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-semibold'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <div>{isVi ? 'Nhẹ · Chuẩn Zalo' : 'Standard (1.5x)'}</div>
                <div className="text-[10.5px] opacity-75">{isVi ? 'Tải nhanh, dung lượng nhỏ' : 'Fast send, smaller file'}</div>
              </button>
              <button
                type="button"
                onClick={() => setQuality('hd')}
                className={`py-2 px-3 rounded-lg border text-left transition-colors ${
                  quality === 'hd'
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-semibold'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <div>{isVi ? 'Siêu nét HD (2x)' : 'Crisp HD (2x)'}</div>
                <div className="text-[10.5px] opacity-75">{isVi ? 'Chữ & bảng biểu cực rõ' : 'Sharp text & tables'}</div>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="font-semibold text-slate-700 dark:text-slate-200 block">
              {isVi ? 'Định dạng ảnh' : 'Image Format'}
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['png', 'jpeg'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setFormat(fmt)}
                  className={`py-1.5 rounded-lg border uppercase font-mono font-semibold ${
                    format === fmt
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  .{fmt}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={includeHeaderFooter}
              onChange={(e) => setIncludeHeaderFooter(e.target.checked)}
              className="rounded border-slate-300 accent-blue-600"
            />
            <span className="text-slate-700 dark:text-slate-300">
              {isVi ? 'Đính kèm khung tiêu đề & ngày xuất VinaOffice ở đầu/cuối ảnh' : 'Add clean title header & export date footer'}
            </span>
          </label>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold text-slate-600 dark:text-slate-300"
            >
              {isVi ? 'Hủy' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleRun}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-60"
            >
              <ImageDown className="w-3.5 h-3.5" />
              <span>{busy ? (isVi ? 'Đang kết xuất...' : 'Rendering...') : isVi ? 'Tải Ảnh Dài ngay' : 'Download Long Image'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
