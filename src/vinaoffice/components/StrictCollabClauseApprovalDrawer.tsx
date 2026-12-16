import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileCheck,
  Lock,
  LockOpen,
  MessageSquareWarning,
  ShieldCheck,
  X,
  Zap,
} from 'lucide-react';
import type { AppLanguage } from '../types';

export interface ClauseApprovalEntry {
  clauseKey: string;
  heading: string;
  lockedBy?: string;
  status: 'pending' | 'approved' | 'changes_requested';
  department: string;
  note?: string;
  updatedAt: number;
}

export const StrictCollabClauseApprovalDrawer: React.FC<{
  lang: AppLanguage;
  docTitle: string;
  html: string;
  strictMode: boolean;
  onToggleStrictMode: (strict: boolean) => void;
  onSaveStrictCheckpoint: () => void;
  onInsertApprovalTable: (tableHtml: string) => void;
  onClose: () => void;
}> = ({
  lang,
  docTitle,
  html,
  strictMode,
  onToggleStrictMode,
  onSaveStrictCheckpoint,
  onInsertApprovalTable,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const storageKey = `vinaoffice_clause_signoff_${docTitle.slice(0, 32)}`;
  const [department, setDepartment] = useState(isVi ? 'Pháp chế' : 'Legal');
  const [noteInput, setNoteInput] = useState('');
  const [records, setRecords] = useState<Record<string, ClauseApprovalEntry>>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as Record<string, ClauseApprovalEntry>) : {};
    } catch {
      return {};
    }
  });

  const clauses = useMemo(() => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html || '<p></p>', 'text/html');
    const found: { key: string; heading: string }[] = [];
    const nodes = Array.from(doc.body.querySelectorAll('h1, h2, h3, p, strong'));
    const seen = new Set<string>();

    nodes.forEach((el, idx) => {
      const txt = (el.textContent || '').trim();
      if (!txt || txt.length > 140) return;
      const isHeading = ['H1', 'H2', 'H3'].includes(el.tagName);
      const isClause = /^(Điều\s+\d+|Chương\s+[IVX\d]+|Mục\s+\d+|Article\s+\d+|Section\s+\d+|\d+\.\s+[A-ZÀ-Ỹ])/i.test(txt);
      if (isHeading || isClause) {
        const clean = txt.slice(0, 90);
        if (!seen.has(clean)) {
          seen.add(clean);
          found.push({ key: `cl_${idx}_${clean.slice(0, 16)}`, heading: clean });
        }
      }
    });

    if (found.length === 0) {
      found.push({ key: 'cl_full_doc', heading: isVi ? 'Toàn bộ nội dung văn bản' : 'Entire Document' });
    }
    return found.slice(0, 20);
  }, [html, isVi]);

  const persistRecords = (next: Record<string, ClauseApprovalEntry>) => {
    setRecords(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const updateClause = (
    key: string,
    heading: string,
    patch: Partial<ClauseApprovalEntry>
  ) => {
    const prev = records[key] || {
      clauseKey: key,
      heading,
      status: 'pending' as const,
      department,
      updatedAt: Date.now(),
    };
    persistRecords({
      ...records,
      [key]: { ...prev, ...patch, heading, updatedAt: Date.now() },
    });
  };

  const approvedCount = clauses.filter((c) => records[c.key]?.status === 'approved').length;

  const handleBuildApprovalTable = () => {
    const rows = clauses
      .map((c, idx) => {
        const rec = records[c.key];
        const statusLabel =
          rec?.status === 'approved'
            ? 'Đã phê duyệt'
            : rec?.status === 'changes_requested'
            ? 'Yêu cầu chỉnh sửa'
            : 'Chờ duyệt';
        return `<tr>
          <td style="border:1px solid #cbd5e1;padding:6px;text-align:center;">${idx + 1}</td>
          <td style="border:1px solid #cbd5e1;padding:6px;">${c.heading.replace(/</g, '&lt;')}</td>
          <td style="border:1px solid #cbd5e1;padding:6px;">${rec?.department || '—'}</td>
          <td style="border:1px solid #cbd5e1;padding:6px;font-weight:bold;">${statusLabel}</td>
          <td style="border:1px solid #cbd5e1;padding:6px;">${(rec?.note || '—').replace(/</g, '&lt;')}</td>
        </tr>`;
      })
      .join('');

    const tableHtml = `<h3>NHẬT KÝ PHÊ DUYỆT TỪNG ĐIỀU KHOẢN (${approvedCount}/${clauses.length})</h3>
<table style="width:100%;border-collapse:collapse;font-size:12.5px;margin:10px 0;">
  <thead>
    <tr style="background:#f1f5f9;">
      <th style="border:1px solid #cbd5e1;padding:6px;width:44px;">STT</th>
      <th style="border:1px solid #cbd5e1;padding:6px;text-align:left;">Điều khoản / Mục</th>
      <th style="border:1px solid #cbd5e1;padding:6px;text-align:left;">Bộ phận</th>
      <th style="border:1px solid #cbd5e1;padding:6px;text-align:left;">Trạng thái</th>
      <th style="border:1px solid #cbd5e1;padding:6px;text-align:left;">Ý kiến chốt</th>
    </tr>
  </thead>
  <tbody>${rows}</tbody>
</table>`;
    onInsertApprovalTable(tableHtml);
  };

  return (
    <aside className="no-print w-80 sm:w-96 shrink-0 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col overflow-hidden text-xs">
      <div className="px-3.5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
          <div className="min-w-0">
            <div className="font-bold text-slate-900 dark:text-white truncate">
              {isVi ? 'Strict Co-editing & Duyệt Điều khoản' : 'Strict Mode & Clause Approval'}
            </div>
            <div className="text-[10.5px] text-slate-500 tabular-nums">
              {approvedCount}/{clauses.length} {isVi ? 'điều khoản đã duyệt' : 'clauses approved'}
            </div>
          </div>
        </div>
        <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Fast vs Strict Co-Editing Mode (OnlyOffice Paradigm) */}
      <div className="p-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-2">
        <div className="font-semibold text-slate-700 dark:text-slate-300">
          {isVi ? 'Chế độ Cộng tác (Fast / Strict Lock)' : 'Co-Editing Mode (Fast / Strict Lock)'}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onToggleStrictMode(false)}
            className={`p-2 rounded-lg border text-left transition-colors ${
              !strictMode
                ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400'
            }`}
          >
            <div className="flex items-center gap-1 font-bold">
              <Zap className="w-3.5 h-3.5" />
              <span>{isVi ? 'Nhanh (Fast)' : 'Fast'}</span>
            </div>
            <div className="text-[10px] opacity-80 mt-0.5">{isVi ? 'Đồng bộ tức thì' : 'Live instant sync'}</div>
          </button>
          <button
            type="button"
            onClick={() => onToggleStrictMode(true)}
            className={`p-2 rounded-lg border text-left transition-colors ${
              strictMode
                ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400'
            }`}
          >
            <div className="flex items-center gap-1 font-bold">
              <Lock className="w-3.5 h-3.5" />
              <span>{isVi ? 'Chặt chẽ (Strict)' : 'Strict'}</span>
            </div>
            <div className="text-[10px] opacity-80 mt-0.5">{isVi ? 'Khóa đoạn, chốt khi Lưu' : 'Lock & save explicitly'}</div>
          </button>
        </div>

        {strictMode && (
          <button
            type="button"
            onClick={onSaveStrictCheckpoint}
            className="w-full py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
          >
            {isVi ? 'Lưu & Đồng bộ bản chốt Strict ngay' : 'Commit Strict Changes Now'}
          </button>
        )}
      </div>

      {/* Reviewer Role & Quick Note */}
      <div className="px-3 py-2.5 border-b border-slate-200 dark:border-slate-800 space-y-2">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-500 shrink-0">{isVi ? 'Bộ phận:' : 'Dept:'}</span>
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="flex-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
          >
            {['Pháp chế', 'Kế toán - Tài chính', 'Kinh doanh', 'Giám đốc duyệt', 'Hành chính Nhân sự'].map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
        <input
          value={noteInput}
          onChange={(e) => setNoteInput(e.target.value)}
          placeholder={isVi ? 'Ghi chú nhanh trước khi bấm Duyệt / Sửa...' : 'Optional review note...'}
          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
        />
      </div>

      {/* Clause List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {clauses.map((c) => {
          const rec = records[c.key];
          const isLocked = Boolean(rec?.lockedBy);
          return (
            <div
              key={c.key}
              className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="font-semibold text-slate-900 dark:text-white leading-snug">{c.heading}</div>
                <button
                  type="button"
                  onClick={() =>
                    updateClause(c.key, c.heading, {
                      lockedBy: isLocked ? undefined : department,
                    })
                  }
                  title={isLocked ? 'Mở khóa đoạn này' : 'Khóa đoạn không cho ghi đè'}
                  className={`p-1 rounded shrink-0 ${
                    isLocked ? 'bg-amber-100 text-amber-800' : 'text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  {isLocked ? <Lock className="w-3.5 h-3.5" /> : <LockOpen className="w-3.5 h-3.5" />}
                </button>
              </div>

              {rec && (
                <div className="text-[10.5px] text-slate-500 flex flex-wrap items-center gap-1.5">
                  <span
                    className={
                      rec.status === 'approved'
                        ? 'text-emerald-600 font-bold'
                        : rec.status === 'changes_requested'
                        ? 'text-rose-600 font-bold'
                        : 'text-amber-600 font-semibold'
                    }
                  >
                    {rec.status === 'approved'
                      ? isVi
                        ? 'Đã duyệt'
                        : 'Approved'
                      : rec.status === 'changes_requested'
                      ? isVi
                        ? 'Cần sửa'
                        : 'Changes Requested'
                      : isVi
                      ? 'Chờ duyệt'
                      : 'Pending'}
                  </span>
                  <span>·</span>
                  <span>{rec.department}</span>
                  {isLocked && (
                    <>
                      <span>·</span>
                      <span className="text-amber-700 dark:text-amber-400 font-semibold">
                        {isVi ? `Khóa bởi ${rec.lockedBy}` : `Locked by ${rec.lockedBy}`}
                      </span>
                    </>
                  )}
                </div>
              )}

              {rec?.note && (
                <p className="text-[11px] text-slate-600 dark:text-slate-300 italic">{rec.note}</p>
              )}

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    updateClause(c.key, c.heading, {
                      status: 'approved',
                      department,
                      note: noteInput.trim() || rec?.note,
                    });
                    setNoteInput('');
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px]"
                >
                  <CheckCircle2 className="w-3 h-3" />
                  <span>{isVi ? 'Duyệt điều khoản' : 'Approve'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateClause(c.key, c.heading, {
                      status: 'changes_requested',
                      department,
                      note: noteInput.trim() || (isVi ? 'Đề nghị rà soát lại câu chữ' : 'Needs revision'),
                    });
                    setNoteInput('');
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1 py-1 rounded-md border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-semibold text-[11px]"
                >
                  <MessageSquareWarning className="w-3 h-3" />
                  <span>{isVi ? 'Yêu cầu sửa' : 'Revise'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="p-3 border-t border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={handleBuildApprovalTable}
          className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white font-semibold"
        >
          <FileCheck className="w-3.5 h-3.5" />
          <span>{isVi ? 'Chèn Bảng Nhật ký Phê duyệt vào văn bản' : 'Insert Approval Log Table'}</span>
        </button>
      </div>
    </aside>
  );
};
