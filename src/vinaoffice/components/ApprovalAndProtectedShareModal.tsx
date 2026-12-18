import { sanitizeDocumentHtml } from '../utils/sanitizeHtml';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  FileCheck2,
  KeyRound,
  Link2,
  Lock,
  Plus,
  Send,
  Shield,
  ShieldAlert,
  Trash2,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import type { AppLanguage, OfficeDocument, WordPayload } from '../types';

const APPROVAL_STORAGE_KEY = 'vinaoffice_approval_workflows_v1';
const PROTECTED_SHARE_STORAGE_KEY = 'vinaoffice_protected_links_v1';

export interface ApprovalStep {
  id: string;
  level: number;
  roleTitle: string;
  approverName: string;
  approverEmail: string;
  status: 'pending' | 'approved' | 'rejected' | 'revision';
  note?: string;
  decidedAt?: number;
}

export interface ApprovalWorkflowRecord {
  id: string;
  docId: string;
  docTitle: string;
  createdBy: string;
  createdAt: number;
  dueDate: string;
  steps: ApprovalStep[];
}

export interface ProtectedShareViewLog {
  id: string;
  viewerName: string;
  viewerEmail: string;
  viewedAt: number;
  action: 'opened' | 'commented' | 'wrong_password';
  comment?: string;
}

export interface ProtectedShareLinkRecord {
  id: string;
  token: string;
  docId: string;
  docTitle: string;
  docHtmlPreview: string;
  password: string;
  expiresAt: number;
  permission: 'view_only' | 'comment' | 'no_download';
  watermarkEnabled: boolean;
  watermarkText: string;
  createdAt: number;
  active: boolean;
  viewLogs: ProtectedShareViewLog[];
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveJson<T>(key: string, value: T) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

function fmtDateTime(ts: number): string {
  return new Date(ts).toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function extractDocPreviewHtml(doc?: OfficeDocument): string {
  if (!doc) return '<p>Chưa chọn tài liệu.</p>';
  if (doc.type === 'word') {
    return (doc.payload as WordPayload).html || `<p>${escapeHtml(doc.title)}</p>`;
  }
  return `<h2>${escapeHtml(doc.title)}</h2><p>Tài liệu loại ${doc.type === 'excel' ? 'VinaSheet' : 'VinaSlide'} — Đã bật chế độ xem bảo vệ.</p>`;
}

export const ApprovalAndProtectedShareModal: React.FC<{
  lang: AppLanguage;
  docs: OfficeDocument[];
  currentUserName?: string;
  initialDocId?: string;
  initialTab?: 'approval' | 'share';
  onClose: () => void;
  onCreateWordDoc?: (title: string, payload: WordPayload) => void;
}> = ({
  lang,
  docs,
  currentUserName = 'Quản trị viên',
  initialDocId,
  initialTab = 'approval',
  onClose,
  onCreateWordDoc,
}) => {
  const isVi = lang === 'vi';
  const [tab, setTab] = useState<'approval' | 'share'>(initialTab);

  // --- Multi-level approval state ---
  const [workflows, setWorkflows] = useState<ApprovalWorkflowRecord[]>(() =>
    loadJson<ApprovalWorkflowRecord[]>(APPROVAL_STORAGE_KEY, [])
  );
  const [selectedDocId, setSelectedDocId] = useState<string>(initialDocId || docs[0]?.id || '');
  const [dueDate, setDueDate] = useState<string>(() => {
    const d = new Date(Date.now() + 3 * 86400_000);
    return d.toISOString().slice(0, 10);
  });
  const [draftSteps, setDraftSteps] = useState<Array<{ roleTitle: string; approverName: string; approverEmail: string }>>([
    { roleTitle: 'Cấp 1 · Trưởng phòng Chuyên môn', approverName: 'Trần Minh Đức', approverEmail: 'duc.tran@company.vn' },
    { roleTitle: 'Cấp 2 · Kế toán trưởng / Pháp chế', approverName: 'Lê Thị Thu Hà', approverEmail: 'ha.le@company.vn' },
    { roleTitle: 'Cấp 3 · Tổng Giám đốc phê duyệt', approverName: 'Nguyễn Quốc Huy', approverEmail: 'huy.nguyen@company.vn' },
  ]);
  const [decisionNote, setDecisionNote] = useState<string>('');

  // --- Protected share links state ---
  const [links, setLinks] = useState<ProtectedShareLinkRecord[]>(() =>
    loadJson<ProtectedShareLinkRecord[]>(PROTECTED_SHARE_STORAGE_KEY, [])
  );
  const [shareDocId, setShareDocId] = useState<string>(initialDocId || docs[0]?.id || '');
  const [sharePassword, setSharePassword] = useState<string>('VN2026@Safe');
  const [expiryDays, setExpiryDays] = useState<number>(7);
  const [permission, setPermission] = useState<'view_only' | 'comment' | 'no_download'>('comment');
  const [watermarkEnabled, setWatermarkEnabled] = useState<boolean>(true);
  const [watermarkText, setWatermarkText] = useState<string>('MẬT — CHỈ DÀNH CHO ĐỐI TÁC XEM XÉT');
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);

  // --- Live Partner Preview Gate inside Modal ---
  const [previewLinkId, setPreviewLinkId] = useState<string | null>(null);
  const [gatePassword, setGatePassword] = useState('');
  const [gateViewerName, setGateViewerName] = useState('Nguyễn Minh Anh (Đối tác)');
  const [gateViewerEmail, setGateViewerEmail] = useState('anh.nm@partner.vn');
  const [gateUnlocked, setGateUnlocked] = useState(false);
  const [gateError, setGateError] = useState('');
  const [partnerComment, setPartnerComment] = useState('');

  useEffect(() => {
    saveJson(APPROVAL_STORAGE_KEY, workflows);
  }, [workflows]);

  useEffect(() => {
    saveJson(PROTECTED_SHARE_STORAGE_KEY, links);
  }, [links]);

  const activePreviewLink = useMemo(
    () => links.find((l) => l.id === previewLinkId) || null,
    [links, previewLinkId]
  );

  const handleCreateWorkflow = () => {
    const doc = docs.find((d) => d.id === selectedDocId);
    if (!doc) return;
    const rec: ApprovalWorkflowRecord = {
      id: `wf_${Date.now()}`,
      docId: doc.id,
      docTitle: doc.title,
      createdBy: currentUserName,
      createdAt: Date.now(),
      dueDate,
      steps: draftSteps.map((s, i) => ({
        id: `st_${Date.now()}_${i}`,
        level: i + 1,
        roleTitle: s.roleTitle,
        approverName: s.approverName,
        approverEmail: s.approverEmail,
        status: 'pending',
      })),
    };
    setWorkflows((prev) => [rec, ...prev]);
  };

  const handleStepDecision = (
    wfId: string,
    stepId: string,
    status: 'approved' | 'rejected' | 'revision'
  ) => {
    setWorkflows((prev) =>
      prev.map((wf) => {
        if (wf.id !== wfId) return wf;
        return {
          ...wf,
          steps: wf.steps.map((s) =>
            s.id === stepId
              ? { ...s, status, note: decisionNote.trim() || undefined, decidedAt: Date.now() }
              : s
          ),
        };
      })
    );
    setDecisionNote('');
  };

  const handleExportApprovalLog = (wf: ApprovalWorkflowRecord) => {
    if (!onCreateWordDoc) return;
    const rows = wf.steps
      .map(
        (s) => `
      <tr>
        <td style="padding:8px;border:1px solid #cbd5e1;text-align:center;">Cấp ${s.level}</td>
        <td style="padding:8px;border:1px solid #cbd5e1;"><strong>${escapeHtml(s.roleTitle)}</strong><br/>${escapeHtml(s.approverName)} (${escapeHtml(s.approverEmail)})</td>
        <td style="padding:8px;border:1px solid #cbd5e1;font-weight:bold;color:${
          s.status === 'approved' ? '#047857' : s.status === 'rejected' ? '#b91c1c' : '#b45309'
        };">${
          s.status === 'approved'
            ? 'ĐÃ PHÊ DUYỆT'
            : s.status === 'rejected'
              ? 'TỪ CHỐI'
              : s.status === 'revision'
                ? 'YÊU CẦU SỬA'
                : 'CHỜ DUYỆT'
        }</td>
        <td style="padding:8px;border:1px solid #cbd5e1;">${s.decidedAt ? fmtDateTime(s.decidedAt) : '—'}</td>
        <td style="padding:8px;border:1px solid #cbd5e1;">${escapeHtml(s.note || '—')}</td>
      </tr>`
      )
      .join('');

    onCreateWordDoc(`Nhật ký Phê duyệt - ${wf.docTitle}`, {
      html: `
        <h1 style="text-align:center;">PHIẾU THEO DÕI & NHẬT KÝ PHÊ DUYỆT NHIỀU CẤP</h1>
        <p><strong>Tài liệu:</strong> ${escapeHtml(wf.docTitle)} · <strong>Người trình:</strong> ${escapeHtml(wf.createdBy)} · <strong>Hạn duyệt:</strong> ${escapeHtml(wf.dueDate)}</p>
        <table style="width:100%;border-collapse:collapse;font-size:13px;">
          <thead>
            <tr style="background:#1e293b;color:#fff;">
              <th style="padding:8px;border:1px solid #334155;">Cấp</th>
              <th style="padding:8px;border:1px solid #334155;">Người phê duyệt</th>
              <th style="padding:8px;border:1px solid #334155;">Trạng thái</th>
              <th style="padding:8px;border:1px solid #334155;">Thời gian</th>
              <th style="padding:8px;border:1px solid #334155;">Ghi chú / Ý kiến</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      `,
      fontFamily: 'Times New Roman',
      pageSize: 'A4',
      margins: 'vn_official',
      zoom: 100,
    });
    onClose();
  };

  const handleCreateProtectedLink = () => {
    const doc = docs.find((d) => d.id === shareDocId);
    if (!doc) return;
    const token = `vn_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
    const rec: ProtectedShareLinkRecord = {
      id: `shr_${Date.now()}`,
      token,
      docId: doc.id,
      docTitle: doc.title,
      docHtmlPreview: extractDocPreviewHtml(doc),
      password: sharePassword.trim(),
      expiresAt: Date.now() + Math.max(1, expiryDays) * 86400_000,
      permission,
      watermarkEnabled,
      watermarkText: watermarkText.trim() || 'VINAOFFICE PROTECTED',
      createdAt: Date.now(),
      active: true,
      viewLogs: [],
    };
    setLinks((prev) => [rec, ...prev]);
  };

  const openPartnerPreview = (link: ProtectedShareLinkRecord) => {
    setPreviewLinkId(link.id);
    setGatePassword('');
    setGateError('');
    setGateUnlocked(false);
    setPartnerComment('');
  };

  const handleUnlockPreview = () => {
    if (!activePreviewLink) return;
    if (!activePreviewLink.active || Date.now() > activePreviewLink.expiresAt) {
      setGateError(isVi ? 'Liên kết này đã hết hạn hoặc đã bị thu hồi.' : 'This link has expired or been revoked.');
      return;
    }
    if (activePreviewLink.password && gatePassword.trim() !== activePreviewLink.password) {
      setGateError(isVi ? 'Sai mật khẩu bảo vệ!' : 'Incorrect password!');
      setLinks((prev) =>
        prev.map((l) =>
          l.id === activePreviewLink.id
            ? {
                ...l,
                viewLogs: [
                  {
                    id: `log_${Date.now()}`,
                    viewerName: gateViewerName || 'Khách',
                    viewerEmail: gateViewerEmail || 'unknown',
                    viewedAt: Date.now(),
                    action: 'wrong_password',
                  },
                  ...l.viewLogs,
                ],
              }
            : l
        )
      );
      return;
    }
    setGateError('');
    setGateUnlocked(true);
    setLinks((prev) =>
      prev.map((l) =>
        l.id === activePreviewLink.id
          ? {
              ...l,
              viewLogs: [
                {
                  id: `log_${Date.now()}`,
                  viewerName: gateViewerName || 'Đối tác',
                  viewerEmail: gateViewerEmail || 'partner@domain.vn',
                  viewedAt: Date.now(),
                  action: 'opened',
                },
                ...l.viewLogs,
              ],
            }
          : l
      )
    );
  };

  const handleSubmitPartnerComment = () => {
    if (!activePreviewLink || !partnerComment.trim()) return;
    setLinks((prev) =>
      prev.map((l) =>
        l.id === activePreviewLink.id
          ? {
              ...l,
              viewLogs: [
                {
                  id: `log_${Date.now()}`,
                  viewerName: gateViewerName || 'Đối tác',
                  viewerEmail: gateViewerEmail || 'partner@domain.vn',
                  viewedAt: Date.now(),
                  action: 'commented',
                  comment: partnerComment.trim(),
                },
                ...l.viewLogs,
              ],
            }
          : l
      )
    );
    setPartnerComment('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi
                  ? 'Trung tâm Duyệt văn bản nhiều cấp & Chia sẻ Bảo mật'
                  : 'Multi-Level Approval Center & Protected Share Links'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi
                  ? 'Trình duyệt qua nhiều cấp lãnh đạo, tạo link đối tác có mật khẩu, hạn xem, watermark chống chụp màn hình & nhật ký truy cập.'
                  : 'Sequential executive approvals + password/expiry protected external links with watermark & access logs.'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="px-5 pt-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setTab('approval');
              setPreviewLinkId(null);
            }}
            className={`px-4 py-2 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
              tab === 'approval'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            {isVi ? `Duyệt văn bản nhiều cấp (${workflows.length})` : `Multi-Level Approvals (${workflows.length})`}
          </button>
          <button
            type="button"
            onClick={() => setTab('share')}
            className={`px-4 py-2 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
              tab === 'share'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Lock className="w-4 h-4" />
            {isVi ? `Link Bảo mật & Nhật ký xem (${links.length})` : `Protected Links & Audit Log (${links.length})`}
          </button>
        </div>

        {/* TAB 1: MULTI-LEVEL APPROVAL */}
        {tab === 'approval' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0 overflow-hidden">
            {/* Left: Create Approval Flow */}
            <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3 overflow-y-auto">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                {isVi ? 'Khởi tạo Luồng trình duyệt mới' : 'Start New Approval Flow'}
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  {isVi ? 'Chọn tài liệu trình duyệt' : 'Select Document'}
                </label>
                <select
                  value={selectedDocId}
                  onChange={(e) => setSelectedDocId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                >
                  {docs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  {isVi ? 'Hạn chót hoàn tất duyệt (SLA)' : 'Approval Deadline'}
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                    {isVi ? 'Các cấp phê duyệt tuần tự' : 'Sequential Approval Levels'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftSteps((p) => [
                        ...p,
                        {
                          roleTitle: `Cấp ${p.length + 1} · Phê duyệt bổ sung`,
                          approverName: 'Cán bộ duyệt',
                          approverEmail: 'approver@company.vn',
                        },
                      ])
                    }
                    className="text-[11px] font-semibold text-indigo-600 hover:underline flex items-center gap-0.5"
                  >
                    <Plus className="w-3 h-3" /> {isVi ? 'Thêm cấp' : 'Add level'}
                  </button>
                </div>
                {draftSteps.map((s, idx) => (
                  <div key={idx} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <input
                        value={s.roleTitle}
                        onChange={(e) =>
                          setDraftSteps((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, roleTitle: e.target.value } : item))
                          )
                        }
                        className="flex-1 px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                      />
                      {draftSteps.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setDraftSteps((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        value={s.approverName}
                        onChange={(e) =>
                          setDraftSteps((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, approverName: e.target.value } : item))
                          )
                        }
                        placeholder="Họ tên"
                        className="px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px]"
                      />
                      <input
                        value={s.approverEmail}
                        onChange={(e) =>
                          setDraftSteps((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, approverEmail: e.target.value } : item))
                          )
                        }
                        placeholder="Email"
                        className="px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px]"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                disabled={!selectedDocId}
                onClick={handleCreateWorkflow}
                className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Send className="w-4 h-4" />
                {isVi ? 'Phát hành Luồng Trình duyệt' : 'Launch Approval Workflow'}
              </button>
            </div>

            {/* Right: Active Workflows */}
            <div className="lg:col-span-7 p-4 sm:p-5 overflow-y-auto bg-slate-50/50 dark:bg-slate-950/30 space-y-4">
              <div className="flex items-center gap-2">
                <input
                  value={decisionNote}
                  onChange={(e) => setDecisionNote(e.target.value)}
                  placeholder={isVi ? 'Nhập ý kiến phê duyệt / yêu cầu sửa (tùy chọn)...' : 'Optional approval note...'}
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </div>

              {workflows.length === 0 && (
                <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                  {isVi
                    ? 'Chưa có hồ sơ trình duyệt nào. Hãy chọn tài liệu bên trái và bấm "Phát hành Luồng Trình duyệt".'
                    : 'No active approval workflows yet. Create one on the left.'}
                </div>
              )}

              {workflows.map((wf) => {
                const approvedCount = wf.steps.filter((s) => s.status === 'approved').length;
                const allDone = approvedCount === wf.steps.length;
                return (
                  <div
                    key={wf.id}
                    className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-slate-900 dark:text-white">{wf.docTitle}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {isVi ? 'Hạn SLA:' : 'SLA:'} {wf.dueDate} · {approvedCount}/{wf.steps.length}{' '}
                          {isVi ? 'cấp đã duyệt' : 'approved'}
                          {allDone ? (isVi ? ' · Hoàn tất phê duyệt' : ' · Fully Approved') : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {onCreateWordDoc && (
                          <button
                            type="button"
                            onClick={() => handleExportApprovalLog(wf)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1"
                          >
                            <FileCheck2 className="w-3.5 h-3.5" />
                            {isVi ? 'Xuất Phiếu duyệt' : 'Export Log'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setWorkflows((prev) => prev.filter((w) => w.id !== wf.id))}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {wf.steps.map((st) => (
                        <div
                          key={st.id}
                          className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                              {st.status === 'approved' ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              ) : st.status === 'rejected' ? (
                                <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                              ) : (
                                <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                              )}
                              <span>{st.roleTitle}</span>
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {st.approverName} ({st.approverEmail})
                              {st.decidedAt ? ` · ${fmtDateTime(st.decidedAt)}` : ''}
                            </div>
                            {st.note && (
                              <div className="text-[11px] text-slate-700 dark:text-slate-300 mt-0.5 italic">
                                “{st.note}”
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleStepDecision(wf.id, st.id, 'approved')}
                              className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                            >
                              {isVi ? 'Duyệt' : 'Approve'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStepDecision(wf.id, st.id, 'revision')}
                              className="px-2.5 py-1 rounded-md bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-semibold"
                            >
                              {isVi ? 'Sửa' : 'Revise'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStepDecision(wf.id, st.id, 'rejected')}
                              className="px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold"
                            >
                              {isVi ? 'Từ chối' : 'Reject'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: PROTECTED SHARE LINKS + PARTNER LIVE PREVIEW */}
        {tab === 'share' && !activePreviewLink && (
          <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0 overflow-hidden">
            {/* Left: Create Protected Link */}
            <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3 overflow-y-auto">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                {isVi ? 'Tạo Link Chia sẻ Bảo mật cho Đối tác' : 'Create Protected External Share Link'}
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  {isVi ? 'Tài liệu cần chia sẻ' : 'Document to Share'}
                </label>
                <select
                  value={shareDocId}
                  onChange={(e) => setShareDocId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                >
                  {docs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                    {isVi ? 'Mật khẩu mở link' : 'Access Password'}
                  </label>
                  <input
                    value={sharePassword}
                    onChange={(e) => setSharePassword(e.target.value)}
                    placeholder="Bỏ trống nếu không cần"
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                    {isVi ? 'Tự hủy link sau' : 'Link Expires In'}
                  </label>
                  <select
                    value={expiryDays}
                    onChange={(e) => setExpiryDays(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  >
                    <option value={1}>24 giờ</option>
                    <option value={3}>3 ngày</option>
                    <option value={7}>7 ngày</option>
                    <option value={30}>30 ngày</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  {isVi ? 'Quyền của người nhận' : 'Recipient Permission'}
                </label>
                <select
                  value={permission}
                  onChange={(e) => setPermission(e.target.value as ProtectedShareLinkRecord['permission'])}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                >
                  <option value="comment">{isVi ? 'Chỉ xem & Gửi góp ý (Chặn tải về)' : 'View & Comment (No Download)'}</option>
                  <option value="no_download">{isVi ? 'Chỉ đọc trực tuyến (Chặn copy & in)' : 'Strict Read-Only'}</option>
                  <option value="view_only">{isVi ? 'Xem tài liệu chuẩn' : 'Standard View'}</option>
                </select>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={watermarkEnabled}
                    onChange={(e) => setWatermarkEnabled(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>{isVi ? 'Bật Watermark chống chụp màn hình' : 'Enable Anti-Screenshot Watermark'}</span>
                </label>
                {watermarkEnabled && (
                  <input
                    value={watermarkText}
                    onChange={(e) => setWatermarkText(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                )}
              </div>

              <button
                type="button"
                disabled={!shareDocId}
                onClick={handleCreateProtectedLink}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Link2 className="w-4 h-4" />
                {isVi ? 'Tạo Link Bảo mật ngay' : 'Generate Protected Link'}
              </button>
            </div>

            {/* Right: Active Share Links + Access Audit Logs */}
            <div className="lg:col-span-7 p-4 sm:p-5 overflow-y-auto bg-slate-50/50 dark:bg-slate-950/30 space-y-3">
              {links.length === 0 && (
                <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                  {isVi
                    ? 'Chưa có link bảo mật nào. Hãy tạo link bên trái rồi bấm "Mở giao diện Đối tác xem thử" để kiểm tra khóa mật khẩu, watermark & nhật ký xem!'
                    : 'No protected links yet. Create one on the left and test the partner preview.'}
                </div>
              )}

              {links.map((lk) => {
                const shareUrl = `${window.location.origin}/?share=${lk.token}`;
                const expired = Date.now() > lk.expiresAt || !lk.active;
                return (
                  <div
                    key={lk.id}
                    className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-slate-900 dark:text-white">{lk.docTitle}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {expired ? (isVi ? 'Đã hết hạn / Thu hồi' : 'Expired / Revoked') : isVi ? 'Đang hoạt động' : 'Active'} ·{' '}
                          {isVi ? 'Hết hạn:' : 'Expires:'} {fmtDateTime(lk.expiresAt)} ·{' '}
                          {lk.password ? (isVi ? `Mật khẩu: ${lk.password}` : `Pass: ${lk.password}`) : isVi ? 'Không mật khẩu' : 'No password'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openPartnerPreview(lk)}
                          className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          {isVi ? 'Xem thử góc Đối tác' : 'Partner Preview'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(shareUrl);
                            setCopiedLinkId(lk.id);
                            setTimeout(() => setCopiedLinkId(null), 1800);
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold flex items-center gap-1"
                        >
                          {copiedLinkId === lk.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          {copiedLinkId === lk.id ? (isVi ? 'Đã chép' : 'Copied') : 'Copy Link'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setLinks((prev) =>
                              prev.map((item) => (item.id === lk.id ? { ...item, active: !item.active } : item))
                            )
                          }
                          className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-rose-600"
                        >
                          {lk.active ? (isVi ? 'Thu hồi' : 'Revoke') : isVi ? 'Bật lại' : 'Enable'}
                        </button>
                      </div>
                    </div>

                    <div className="text-[11px] font-mono text-slate-500 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1.5 rounded-lg truncate">
                      {shareUrl}
                    </div>

                    {/* Viewer Access Audit Log */}
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                      <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                        {isVi
                          ? `Nhật ký truy cập (${lk.viewLogs.length} lượt)`
                          : `Viewer Access Audit Log (${lk.viewLogs.length} events)`}
                      </div>
                      {lk.viewLogs.length === 0 ? (
                        <div className="text-[11px] text-slate-400">
                          {isVi ? 'Chưa có ai mở liên kết này.' : 'No views recorded yet.'}
                        </div>
                      ) : (
                        <div className="space-y-1 max-h-32 overflow-y-auto">
                          {lk.viewLogs.map((lg) => (
                            <div
                              key={lg.id}
                              className="text-[11px] flex items-start justify-between gap-2 text-slate-600 dark:text-slate-300"
                            >
                              <div>
                                <span className="font-semibold">{lg.viewerName}</span> ({lg.viewerEmail}) —{' '}
                                <span
                                  className={
                                    lg.action === 'wrong_password'
                                      ? 'text-rose-600 font-semibold'
                                      : lg.action === 'commented'
                                        ? 'text-indigo-600 font-semibold'
                                        : 'text-emerald-700 dark:text-emerald-400 font-semibold'
                                  }
                                >
                                  {lg.action === 'wrong_password'
                                    ? 'Nhập sai mật khẩu'
                                    : lg.action === 'commented'
                                      ? `Góp ý: "${lg.comment}"`
                                      : 'Đã mở xem tài liệu'}
                                </span>
                              </div>
                              <span className="font-mono tabular-nums text-[10px] text-slate-400 shrink-0">
                                {fmtDateTime(lg.viewedAt)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* LIVE PARTNER PREVIEW MODE WITH PASSWORD GATE & ANTI-SCREENSHOT WATERMARK */}
        {tab === 'share' && activePreviewLink && (
          <div className="flex-1 overflow-y-auto p-5 bg-slate-100 dark:bg-slate-950 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setPreviewLinkId(null)}
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                ← {isVi ? 'Quay lại danh sách Link & Nhật ký xem' : 'Back to Protected Links'}
              </button>
              <span className="text-xs text-slate-500">
                {isVi ? 'Chế độ mô phỏng đối tác truy cập link bảo mật' : 'Live Partner Protected View'}
              </span>
            </div>

            {!gateUnlocked ? (
              <div className="max-w-md w-full mx-auto my-8 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 flex items-center justify-center">
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">{activePreviewLink.docTitle}</div>
                    <div className="text-xs text-slate-500">
                      {isVi ? 'Tài liệu được bảo vệ mật khẩu & ghi nhận nhật ký xem.' : 'Password protected document.'}
                    </div>
                  </div>
                </div>
                <div className="space-y-2.5 text-xs">
                  <input
                    value={gateViewerName}
                    onChange={(e) => setGateViewerName(e.target.value)}
                    placeholder="Họ tên người xem"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <input
                    value={gateViewerEmail}
                    onChange={(e) => setGateViewerEmail(e.target.value)}
                    placeholder="Email người xem"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  {activePreviewLink.password && (
                    <input
                      type="password"
                      value={gatePassword}
                      onChange={(e) => setGatePassword(e.target.value)}
                      placeholder={isVi ? 'Nhập mật khẩu mở tài liệu...' : 'Enter access password...'}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                    />
                  )}
                </div>
                {gateError && (
                  <div className="p-2.5 rounded-lg bg-rose-50 text-rose-700 text-xs flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>{gateError}</span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleUnlockPreview}
                  className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                >
                  {isVi ? 'Xác thực & Mở tài liệu' : 'Verify & Open Document'}
                </button>
              </div>
            ) : (
              <div className="max-w-3xl w-full mx-auto space-y-4">
                <div className="relative rounded-2xl bg-white text-slate-900 border border-slate-200 shadow-lg p-8 overflow-hidden select-none">
                  {activePreviewLink.watermarkEnabled && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 flex flex-wrap items-center justify-around gap-10 -rotate-24 opacity-[0.14] text-rose-700 font-bold text-sm tracking-wider overflow-hidden"
                    >
                      {Array.from({ length: 12 }).map((_, wi) => (
                        <span key={wi} className="whitespace-nowrap">
                          {activePreviewLink.watermarkText} · {gateViewerEmail}
                        </span>
                      ))}
                    </div>
                  )}
                  <div
                    className="relative z-10 prose prose-sm max-w-none"
                    dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(activePreviewLink.docHtmlPreview) }}
                  />
                </div>

                {activePreviewLink.permission === 'comment' && (
                  <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex gap-2">
                    <input
                      value={partnerComment}
                      onChange={(e) => setPartnerComment(e.target.value)}
                      placeholder={isVi ? 'Gửi góp ý của đối tác (sẽ ghi thẳng vào nhật ký)...' : 'Add partner feedback...'}
                      className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleSubmitPartnerComment}
                      className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold whitespace-nowrap"
                    >
                      {isVi ? 'Gửi góp ý' : 'Send Comment'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
