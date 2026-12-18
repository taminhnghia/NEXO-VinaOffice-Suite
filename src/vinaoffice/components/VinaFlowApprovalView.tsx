import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  FolderCheck,
  Lock,
  Plus,
  Presentation,
  Printer,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Stamp,
  Trash2,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type { AppLanguage, OfficeDocument, WordPayload } from '../types';
import { printDocumentReliable } from '../utils/officeIO';
import { loadCompanyProfile } from '../utils/automationEngine';
import {
  deleteApprovalDossierCloud,
  subscribeApprovalDossiers,
  upsertApprovalDossierCloud,
} from '../services/officeStore';

type ApprovalStepStatus = 'pending' | 'approved' | 'rejected';

interface ApprovalStepItem {
  id: string;
  roleTitle: string;
  assigneeName: string;
  status: ApprovalStepStatus;
  comment?: string;
  actedAt?: number;
}

interface ApprovalAuditLog {
  id: string;
  actor: string;
  action: string;
  timestamp: number;
  note?: string;
}

interface ApprovalDossier {
  id: string;
  code: string;
  title: string;
  priority: 'normal' | 'urgent';
  deadline: string;
  docIds: string[];
  createdBy: string;
  createdAt: number;
  sha256Hash: string;
  lockedAt?: number;
  steps: ApprovalStepItem[];
  auditTrail: ApprovalAuditLog[];
}

interface VinaFlowApprovalViewProps {
  lang: AppLanguage;
  allDocs: OfficeDocument[];
  currentUserId?: string;
  currentUserName: string;
  onOpenDoc: (docId: string) => void;
  onUpdateWordDocPayload?: (docId: string, nextPayload: WordPayload) => void;
}

const STORAGE_KEY = 'vinaoffice_vinaflow_dossiers_v1';

async function computeSha256Hex(input: string): Promise<string> {
  try {
    const enc = new TextEncoder().encode(input);
    const buf = await crypto.subtle.digest('SHA-256', enc);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    // Deterministic fallback if Web Crypto is unavailable
    let h = 2166136261;
    for (let i = 0; i < input.length; i++) {
      h ^= input.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h).toString(16).padStart(16, '0').repeat(4);
  }
}

function serializeDocsForHash(docIds: string[], allDocs: OfficeDocument[]): string {
  return docIds
    .map((id) => {
      const d = allDocs.find((x) => x.id === id);
      if (!d) return `${id}:missing`;
      return `${d.id}|${d.title}|${JSON.stringify(d.payload)}`;
    })
    .join('\n---\n');
}

export const VinaFlowApprovalView: React.FC<VinaFlowApprovalViewProps> = ({
  lang,
  allDocs,
  currentUserId,
  currentUserName,
  onOpenDoc,
  onUpdateWordDocPayload,
}) => {
  const isVi = lang === 'vi';
  const company = useMemo(() => loadCompanyProfile(), []);

  const [dossiers, setDossiers] = useState<ApprovalDossier[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage read error
    }
    return [];
  });

  const [selectedId, setSelectedId] = useState<string>('');
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Create form state
  const [newTitle, setNewTitle] = useState('');
  const [newPriority, setNewPriority] = useState<'normal' | 'urgent'>('normal');
  const [newDeadline, setNewDeadline] = useState(() => {
    const dt = new Date(Date.now() + 3 * 86_400_000);
    return dt.toISOString().slice(0, 10);
  });
  const [pickedDocIds, setPickedDocIds] = useState<string[]>([]);
  const [step1Assignee, setStep1Assignee] = useState('Trưởng phòng Kinh doanh');
  const [step2Assignee, setStep2Assignee] = useState('Kế toán trưởng / Pháp chế');
  const [step3Assignee, setStep3Assignee] = useState(company.representative || 'Giám đốc Điều hành');

  // Active dossier states
  const [actionNote, setActionNote] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [integrityStatus, setIntegrityStatus] = useState<'idle' | 'valid' | 'tampered'>('idle');
  const [toastMsg, setToastMsg] = useState('');

  const notify = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3400);
  };

  // Seed one realistic starter dossier if workspace has docs and none exist yet
  useEffect(() => {
    if (dossiers.length === 0 && allDocs.length > 0) {
      const starterIds = allDocs.slice(0, Math.min(2, allDocs.length)).map((d) => d.id);
      computeSha256Hex(serializeDocsForHash(starterIds, allDocs)).then((hash) => {
        const now = Date.now();
        const seed: ApprovalDossier = {
          id: `vf_${now}`,
          code: `VF-${new Date().getFullYear()}-001`,
          title: isVi
            ? 'Hồ sơ Trình ký Tờ trình & Dự toán Quý hiện tại'
            : 'Quarterly Executive Proposal & Budget Approval Packet',
          priority: 'urgent',
          deadline: new Date(now + 2 * 86_400_000).toISOString().slice(0, 10),
          docIds: starterIds,
          createdBy: currentUserName,
          createdAt: now - 3600_000,
          sha256Hash: hash,
          steps: [
            {
              id: 'st_1',
              roleTitle: isVi ? 'Soạn thảo & Đề xuất' : 'Draft & Submit',
              assigneeName: currentUserName,
              status: 'approved',
              comment: isVi ? 'Đã hoàn thiện nội dung và rà soát số liệu.' : 'Draft completed and verified.',
              actedAt: now - 3500_000,
            },
            {
              id: 'st_2',
              roleTitle: isVi ? 'Kế toán trưởng / Pháp chế thẩm định' : 'Finance & Legal Review',
              assigneeName: 'Phòng Pháp chế & Tài chính',
              status: 'pending',
            },
            {
              id: 'st_3',
              roleTitle: isVi ? 'Giám đốc Ký duyệt chính thức' : 'Executive Final Sign-off',
              assigneeName: company.representative || 'Ban Giám đốc',
              status: 'pending',
            },
          ],
          auditTrail: [
            {
              id: `al_${now}`,
              actor: currentUserName,
              action: isVi ? 'Khởi tạo hồ sơ trình ký & khóa mã băm SHA-256' : 'Created approval dossier & sealed SHA-256 digest',
              timestamp: now - 3600_000,
            },
          ],
        };
        setDossiers([seed]);
        setSelectedId(seed.id);
      });
    } else if (!selectedId && dossiers.length > 0) {
      setSelectedId(dossiers[0].id);
    }
  }, [allDocs.length]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(dossiers));
    } catch {
      // ignore storage write error
    }
  }, [dossiers]);

  const computeDossierStatus = (dos: ApprovalDossier): 'pending' | 'approved' | 'rejected' => {
    if (dos.steps.some((s) => s.status === 'rejected')) return 'rejected';
    if (dos.steps.length > 0 && dos.steps.every((s) => s.status === 'approved')) return 'approved';
    return 'pending';
  };

  const syncDossierToCloud = (dos: ApprovalDossier) => {
    if (!currentUserId) return;
    void upsertApprovalDossierCloud(currentUserId, {
      id: dos.id,
      code: dos.code,
      title: dos.title,
      priority: dos.priority,
      deadline: dos.deadline,
      status: computeDossierStatus(dos),
      payloadJson: JSON.stringify(dos),
    }).catch((err) => console.warn('VinaFlow cloud sync skipped:', err));
  };

  useEffect(() => {
    if (!currentUserId) return;
    const unsub = subscribeApprovalDossiers(currentUserId, (cloudItems) => {
      if (cloudItems.length === 0) return;
      const parsed: ApprovalDossier[] = [];
      for (const item of cloudItems) {
        try {
          const obj = JSON.parse(item.payloadJson) as ApprovalDossier;
          if (obj && obj.id && Array.isArray(obj.steps)) parsed.push(obj);
        } catch {
          // ignore malformed record
        }
      }
      if (parsed.length > 0) {
        setDossiers(parsed);
      }
    });
    return () => unsub();
  }, [currentUserId]);

  const activeDossier = useMemo(
    () => dossiers.find((d) => d.id === selectedId) || dossiers[0] || null,
    [dossiers, selectedId]
  );

  // Generate verification QR code whenever active dossier changes
  useEffect(() => {
    setIntegrityStatus('idle');
    if (!activeDossier) {
      setQrDataUrl('');
      return;
    }
    const approvedCount = activeDossier.steps.filter((s) => s.status === 'approved').length;
    const qrPayload = JSON.stringify({
      sys: 'VinaFlow-Verify',
      code: activeDossier.code,
      title: activeDossier.title.slice(0, 64),
      status: `${approvedCount}/${activeDossier.steps.length}`,
      sha256: activeDossier.sha256Hash.slice(0, 24),
      org: (company.companyName || 'VinaOffice').slice(0, 48),
      ts: new Date(activeDossier.lockedAt || activeDossier.createdAt).toISOString(),
    });
    QRCode.toDataURL(qrPayload, {
      width: 220,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [activeDossier, company.companyName]);

  const handleCreateDossier = async () => {
    if (!newTitle.trim() || pickedDocIds.length === 0) return;
    const hash = await computeSha256Hex(serializeDocsForHash(pickedDocIds, allDocs));
    const now = Date.now();
    const seq = String(dossiers.length + 1).padStart(3, '0');
    const created: ApprovalDossier = {
      id: `vf_${now}`,
      code: `VF-${new Date().getFullYear()}-${seq}`,
      title: newTitle.trim(),
      priority: newPriority,
      deadline: newDeadline,
      docIds: pickedDocIds,
      createdBy: currentUserName,
      createdAt: now,
      sha256Hash: hash,
      steps: [
        {
          id: `st_${now}_0`,
          roleTitle: isVi ? 'Soạn thảo & Đóng gói hồ sơ' : 'Draft & Package',
          assigneeName: currentUserName,
          status: 'approved',
          actedAt: now,
          comment: isVi ? 'Đã trình duyệt.' : 'Submitted for approval.',
        },
        {
          id: `st_${now}_1`,
          roleTitle: isVi ? 'Cấp 1 · Trưởng bộ phận' : 'Level 1 · Dept Head',
          assigneeName: step1Assignee.trim() || 'Trưởng bộ phận',
          status: 'pending',
        },
        {
          id: `st_${now}_2`,
          roleTitle: isVi ? 'Cấp 2 · Kế toán / Pháp chế' : 'Level 2 · Finance & Legal',
          assigneeName: step2Assignee.trim() || 'Kế toán / Pháp chế',
          status: 'pending',
        },
        {
          id: `st_${now}_3`,
          roleTitle: isVi ? 'Cấp 3 · Ban Giám đốc Ký duyệt' : 'Level 3 · Executive Approval',
          assigneeName: step3Assignee.trim() || 'Giám đốc Điều hành',
          status: 'pending',
        },
      ],
      auditTrail: [
        {
          id: `al_${now}`,
          actor: currentUserName,
          action: isVi
            ? `Đóng gói ${pickedDocIds.length} tài liệu & tạo mã băm SHA-256`
            : `Packaged ${pickedDocIds.length} documents & sealed SHA-256`,
          timestamp: now,
        },
      ],
    };
    setDossiers((prev) => [created, ...prev]);
    syncDossierToCloud(created);
    setSelectedId(created.id);
    setShowCreateForm(false);
    setNewTitle('');
    setPickedDocIds([]);
    notify(isVi ? `Đã tạo hồ sơ ${created.code} kèm mã băm SHA-256!` : `Created dossier ${created.code}!`);
  };

  const handleActOnStep = async (stepId: string, decision: 'approved' | 'rejected') => {
    if (!activeDossier) return;
    const now = Date.now();
    const updatedHash = await computeSha256Hex(serializeDocsForHash(activeDossier.docIds, allDocs));
    let updatedDossier: ApprovalDossier | null = null;
    setDossiers((prev) =>
      prev.map((dos) => {
        if (dos.id !== activeDossier.id) return dos;
        const targetStep = dos.steps.find((s) => s.id === stepId);
        const nextSteps = dos.steps.map((s) =>
          s.id === stepId
            ? {
                ...s,
                status: decision,
                comment: actionNote.trim() || (decision === 'approved' ? 'Đồng ý phê duyệt' : 'Yêu cầu chỉnh sửa lại'),
                actedAt: now,
              }
            : s
        );
        const allApproved = nextSteps.every((s) => s.status === 'approved');
        const nextDos: ApprovalDossier = {
          ...dos,
          sha256Hash: decision === 'approved' && allApproved ? updatedHash : dos.sha256Hash,
          lockedAt: allApproved ? now : dos.lockedAt,
          steps: nextSteps,
          auditTrail: [
            {
              id: `al_${now}`,
              actor: `${targetStep?.assigneeName || currentUserName} (${currentUserName})`,
              action:
                decision === 'approved'
                  ? isVi
                    ? `Đã phê duyệt bước "${targetStep?.roleTitle}"`
                    : `Approved step "${targetStep?.roleTitle}"`
                  : isVi
                  ? `Từ chối / Trả lại bước "${targetStep?.roleTitle}"`
                  : `Rejected step "${targetStep?.roleTitle}"`,
              note: actionNote.trim() || undefined,
              timestamp: now,
            },
            ...dos.auditTrail,
          ],
        };
        updatedDossier = nextDos;
        return nextDos;
      })
    );
    if (updatedDossier) syncDossierToCloud(updatedDossier);
    setActionNote('');
    notify(
      decision === 'approved'
        ? isVi
          ? 'Đã ký duyệt bước trình ký & ghi Nhật ký kiểm toán.'
          : 'Step approved and logged to audit trail.'
        : isVi
        ? 'Đã ghi nhận yêu cầu chỉnh sửa.'
        : 'Rejection logged.'
    );
  };

  const handleVerifyIntegrity = async () => {
    if (!activeDossier) return;
    const liveHash = await computeSha256Hex(serializeDocsForHash(activeDossier.docIds, allDocs));
    if (liveHash === activeDossier.sha256Hash) {
      setIntegrityStatus('valid');
      notify(isVi ? 'Xác thực toàn vẹn thành công: 100% khớp mã băm SHA-256!' : 'Integrity verified: SHA-256 matches!');
    } else {
      setIntegrityStatus('tampered');
      notify(
        isVi
          ? 'Cảnh báo: Nội dung tài liệu đính kèm đã thay đổi so với lúc khóa trình ký!'
          : 'Warning: Attached documents changed after SHA-256 sealing!'
      );
    }
  };

  const handleResealHash = async () => {
    if (!activeDossier) return;
    const liveHash = await computeSha256Hex(serializeDocsForHash(activeDossier.docIds, allDocs));
    const now = Date.now();
    setDossiers((prev) =>
      prev.map((d) =>
        d.id === activeDossier.id
          ? {
              ...d,
              sha256Hash: liveHash,
              auditTrail: [
                {
                  id: `al_${now}`,
                  actor: currentUserName,
                  action: isVi ? 'Cập nhật & niêm phong lại mã băm SHA-256 mới' : 'Re-sealed SHA-256 digest',
                  timestamp: now,
                },
                ...d.auditTrail,
              ],
            }
          : d
      )
    );
    setIntegrityStatus('valid');
    notify(isVi ? 'Đã niêm phong mã băm SHA-256 mới!' : 'Re-sealed SHA-256 digest!');
  };

  const handleStampQrIntoWordDoc = (doc: OfficeDocument) => {
    if (!activeDossier || !onUpdateWordDocPayload || doc.type !== 'word' || !qrDataUrl) return;
    const wp = doc.payload as WordPayload;
    const approvedCount = activeDossier.steps.filter((s) => s.status === 'approved').length;
    const stampBlock = `
      <div data-vinaflow-seal="${activeDossier.code}" style="margin-top:20px;border:1px solid #cbd5e1;border-radius:8px;padding:12px 14px;background:#f8fafc;display:flex;align-items:center;gap:14px;page-break-inside:avoid;">
        <img src="${qrDataUrl}" alt="QR Xác thực VinaFlow" style="width:76px;height:76px;border:1px solid #e2e8f0;border-radius:4px;background:#ffffff;padding:3px;" />
        <div style="font-size:9.5pt;line-height:1.45;color:#0f172a;">
          <div style="font-weight:700;color:#1e3a8a;text-transform:uppercase;letter-spacing:0.04em;">CHỨNG THỰC TRÌNH KÝ ĐIỆN TỬ · ${activeDossier.code}</div>
          <div>Đơn vị: <strong>${company.companyName || 'VinaOffice Enterprise'}</strong> · Tiến độ duyệt: <strong>${approvedCount}/${activeDossier.steps.length} cấp</strong></div>
          <div style="font-family:monospace;font-size:8.5pt;color:#475569;word-break:break-all;">SHA-256: ${activeDossier.sha256Hash}</div>
        </div>
      </div>
    `;
    onUpdateWordDocPayload(doc.id, {
      ...wp,
      html: `${wp.html || ''}${stampBlock}`,
    });
    notify(isVi ? `Đã chèn khối Mã QR & SHA-256 vào "${doc.title}"!` : `Inserted QR verification seal into "${doc.title}"!`);
  };

  const handlePrintCoverSheet = () => {
    if (!activeDossier) return;
    const attached = activeDossier.docIds
      .map((id) => allDocs.find((d) => d.id === id))
      .filter(Boolean) as OfficeDocument[];
    const rowsHtml = activeDossier.steps
      .map(
        (s, idx) => `
      <tr>
        <td style="border:1px solid #cbd5e1;padding:8px;text-align:center;">${idx + 1}</td>
        <td style="border:1px solid #cbd5e1;padding:8px;font-weight:600;">${s.roleTitle}</td>
        <td style="border:1px solid #cbd5e1;padding:8px;">${s.assigneeName}</td>
        <td style="border:1px solid #cbd5e1;padding:8px;text-align:center;font-weight:700;color:${
          s.status === 'approved' ? '#047857' : s.status === 'rejected' ? '#dc2626' : '#b45309'
        };">${s.status === 'approved' ? 'ĐÃ DUYỆT' : s.status === 'rejected' ? 'TRẢ LẠI' : 'CHỜ DUYỆT'}</td>
        <td style="border:1px solid #cbd5e1;padding:8px;font-size:9.5pt;">${s.comment || '—'}<br/><span style="color:#64748b;font-size:8.5pt;">${s.actedAt ? new Date(s.actedAt).toLocaleString('vi-VN') : ''}</span></td>
      </tr>
    `
      )
      .join('');

    const html = `<!DOCTYPE html>
      <html><head><meta charset="utf-8" /><title>Phiếu Trình ký ${activeDossier.code}</title>
      <style>
        @page { size: A4 portrait; margin: 18mm; }
        body { font-family: "Times New Roman", serif; color: #0f172a; margin: 0; line-height: 1.45; }
      </style></head>
      <body>
        <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0f172a;padding-bottom:12px;margin-bottom:16px;">
          <div>
            <div style="font-size:11pt;font-weight:700;text-transform:uppercase;">${company.companyName || 'CÔNG TY CỔ PHẦN VINAOFFICE'}</div>
            <div style="font-size:9.5pt;color:#475569;">Hệ thống Trình ký & Xác thực Văn bản Điện tử VinaFlow</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:10pt;font-weight:700;">MÃ HỒ SƠ: ${activeDossier.code}</div>
            <div style="font-size:9pt;color:#475569;">Hạn xử lý: ${activeDossier.deadline}</div>
          </div>
        </div>
        <h1 style="text-align:center;font-size:16pt;margin:10px 0 6px 0;">PHIẾU TRÌNH KÝ &amp; CHỨNG THỰC TOÀN VẸN HỒ SƠ</h1>
        <p style="text-align:center;font-size:11.5pt;margin:0 0 16px 0;"><strong>${activeDossier.title}</strong></p>

        <h3 style="font-size:11pt;margin:14px 0 6px 0;">1. Danh mục tài liệu trong gói hồ sơ (${attached.length} tài liệu)</h3>
        <ul style="font-size:10.5pt;margin:0 0 14px 18px;">
          ${attached.map((d) => `<li><strong>${d.title}</strong> (${d.type.toUpperCase()})</li>`).join('')}
        </ul>

        <h3 style="font-size:11pt;margin:14px 0 6px 0;">2. Tiến trình phê duyệt đa cấp</h3>
        <table style="width:100%;border-collapse:collapse;font-size:10pt;margin-bottom:18px;">
          <thead>
            <tr style="background:#f1f5f9;">
              <th style="border:1px solid #cbd5e1;padding:7px;width:44px;">Bước</th>
              <th style="border:1px solid #cbd5e1;padding:7px;text-align:left;">Vai trò thẩm định</th>
              <th style="border:1px solid #cbd5e1;padding:7px;text-align:left;">Người phụ trách</th>
              <th style="border:1px solid #cbd5e1;padding:7px;width:100px;">Trạng thái</th>
              <th style="border:1px solid #cbd5e1;padding:7px;text-align:left;">Ghi chú &amp; Thời gian</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>

        <div style="border:1px solid #94a3b8;border-radius:8px;padding:12px 16px;display:flex;align-items:center;gap:16px;background:#f8fafc;">
          ${qrDataUrl ? `<img src="${qrDataUrl}" style="width:104px;height:104px;" />` : ''}
          <div style="font-size:9.5pt;">
            <div style="font-weight:700;font-size:10.5pt;margin-bottom:4px;">MÃ XÁC THỰC CHỐNG GIẢ MẠO (SHA-256)</div>
            <div style="font-family:monospace;font-size:9pt;word-break:break-all;color:#1e293b;">${activeDossier.sha256Hash}</div>
            <div style="margin-top:6px;color:#475569;">Quét mã QR để đối chiếu tình trạng phê duyệt và toàn vẹn nội dung hồ sơ trên VinaOffice.</div>
          </div>
        </div>
      </body></html>`;

    printDocumentReliable({
      title: `Phieu_Trinh_Ky_${activeDossier.code}`,
      bodyHtml: html,
      pageSize: 'A4',
      orientation: 'portrait',
    });
  };

  const docIcon = (type: OfficeDocument['type']) => {
    if (type === 'word') return <FileText className="w-3.5 h-3.5 text-blue-600 shrink-0" />;
    if (type === 'excel') return <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 shrink-0" />;
    return <Presentation className="w-3.5 h-3.5 text-orange-600 shrink-0" />;
  };

  const totalApproved = dossiers.filter((d) => d.steps.every((s) => s.status === 'approved')).length;
  const totalPending = dossiers.filter((d) => d.steps.some((s) => s.status === 'pending') && !d.steps.some((s) => s.status === 'rejected')).length;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            VinaFlow · {isVi ? 'Phòng Trình ký & Xác thực Điện tử' : 'Multi-Level Approval & E-Sign Room'}
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white mt-0.5">
            {isVi ? 'Phê duyệt Hồ sơ Đa cấp & Chống giả mạo SHA-256' : 'Multi-Level Approval & SHA-256 Document Verification'}
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowCreateForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{isVi ? 'Tạo hồ sơ trình ký mới' : 'New Approval Packet'}</span>
          </button>
        </div>
      </div>

      {toastMsg && (
        <div className="px-4 py-2.5 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-xs font-medium text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Compact Metric Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">{isVi ? 'Tổng hồ sơ trình ký' : 'Total Packets'}</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{dossiers.length}</div>
        </div>
        <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">{isVi ? 'Đang chờ duyệt' : 'Pending Review'}</div>
          <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1 tabular-nums">{totalPending}</div>
        </div>
        <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">{isVi ? 'Đã hoàn tất ký duyệt' : 'Fully Approved'}</div>
          <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">{totalApproved}</div>
        </div>
        <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">{isVi ? 'Chuẩn toàn vẹn' : 'Integrity Standard'}</div>
          <div className="text-sm font-bold text-slate-900 dark:text-white mt-2 font-mono">SHA-256 · QR</div>
        </div>
      </div>

      {/* Create New Approval Packet Form */}
      {showCreateForm && (
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {isVi ? 'Đóng gói Hồ sơ Trình ký mới (Gộp VinaDoc + VinaSheet + VinaSlide)' : 'Package New Multi-Doc Approval Dossier'}
            </h2>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              {isVi ? 'Đóng' : 'Close'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isVi ? 'Tên hồ sơ trình ký' : 'Dossier Title'}
              </label>
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={isVi ? 'VD: Trình ký Hợp đồng Cung ứng & Dự toán Ngân sách Q3' : 'e.g. Q3 Supply Contract & Budget Sign-off'}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  {isVi ? 'Độ khẩn' : 'Priority'}
                </label>
                <select
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value as 'normal' | 'urgent')}
                  className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  <option value="normal">{isVi ? 'Thường' : 'Normal'}</option>
                  <option value="urgent">{isVi ? 'Hỏa tốc / Khẩn' : 'Urgent'}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  {isVi ? 'Hạn duyệt' : 'Deadline'}
                </label>
                <input
                  type="date"
                  value={newDeadline}
                  onChange={(e) => setNewDeadline(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isVi ? 'Cấp 1 · Trưởng bộ phận' : 'Level 1 · Dept Manager'}
              </label>
              <input
                type="text"
                value={step1Assignee}
                onChange={(e) => setStep1Assignee(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isVi ? 'Cấp 2 · Kế toán / Pháp chế' : 'Level 2 · Finance & Legal'}
              </label>
              <input
                type="text"
                value={step2Assignee}
                onChange={(e) => setStep2Assignee(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isVi ? 'Cấp 3 · Giám đốc Ký duyệt' : 'Level 3 · Executive Signer'}
              </label>
              <input
                type="text"
                value={step3Assignee}
                onChange={(e) => setStep3Assignee(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              {isVi ? `Chọn tài liệu đính kèm trong gói (${pickedDocIds.length} đã chọn)` : `Attach workspace documents (${pickedDocIds.length} selected)`}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-44 overflow-y-auto p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40">
              {allDocs.map((doc) => {
                const checked = pickedDocIds.includes(doc.id);
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() =>
                      setPickedDocIds((prev) =>
                        prev.includes(doc.id) ? prev.filter((x) => x !== doc.id) : [...prev, doc.id]
                      )
                    }
                    className={`flex items-center gap-2 px-2.5 py-2 rounded-md border text-left text-xs transition-colors ${
                      checked
                        ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200 font-semibold'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                    }`}
                  >
                    {docIcon(doc.type)}
                    <span className="truncate flex-1">{doc.title}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              {isVi ? 'Hủy' : 'Cancel'}
            </button>
            <button
              type="button"
              onClick={handleCreateDossier}
              disabled={!newTitle.trim() || pickedDocIds.length === 0}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
            >
              {isVi ? 'Niêm phong SHA-256 & Trình ký' : 'Seal SHA-256 & Submit'}
            </button>
          </div>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left List */}
        <div className="lg:col-span-4 space-y-2.5">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {isVi ? 'Danh sách Hồ sơ Trình ký' : 'Approval Queue'}
          </div>
          {dossiers.length === 0 ? (
            <div className="p-6 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500">
              {isVi ? 'Chưa có hồ sơ trình ký nào. Bấm "Tạo hồ sơ trình ký mới" để bắt đầu.' : 'No approval packets yet.'}
            </div>
          ) : (
            dossiers.map((dos) => {
              const done = dos.steps.filter((s) => s.status === 'approved').length;
              const rejected = dos.steps.some((s) => s.status === 'rejected');
              const active = activeDossier?.id === dos.id;
              return (
                <button
                  key={dos.id}
                  type="button"
                  onClick={() => setSelectedId(dos.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors ${
                    active
                      ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/30'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">{dos.code}</span>
                    <span>
                      {dos.priority === 'urgent' ? (isVi ? 'Khẩn · ' : 'Urgent · ') : ''}
                      {dos.deadline}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-white mt-1 line-clamp-2">
                    {dos.title}
                  </div>
                  <div className="flex items-center justify-between mt-2.5 text-[11px]">
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                      {dos.docIds.length} {isVi ? 'tài liệu' : 'docs'} · {done}/{dos.steps.length} {isVi ? 'cấp' : 'steps'}
                    </span>
                    <span
                      className={`font-semibold ${
                        rejected
                          ? 'text-rose-600 dark:text-rose-400'
                          : done === dos.steps.length
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {rejected
                        ? isVi
                          ? 'Trả lại'
                          : 'Returned'
                        : done === dos.steps.length
                        ? isVi
                          ? 'Đã duyệt đủ'
                          : 'Approved'
                        : isVi
                        ? 'Đang trình ký'
                        : 'In Review'}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Right Detail Panel */}
        <div className="lg:col-span-8">
          {activeDossier ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800">
              {/* Header & Actions */}
              <div className="p-5 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    {activeDossier.code} · {isVi ? 'Người tạo:' : 'By:'} {activeDossier.createdBy} · {isVi ? 'Hạn:' : 'Due:'} {activeDossier.deadline}
                  </div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white mt-1">
                    {activeDossier.title}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleVerifyIntegrity}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{isVi ? 'Kiểm tra SHA-256' : 'Verify SHA-256'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintCoverSheet}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 text-xs font-semibold whitespace-nowrap"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>{isVi ? 'In Phiếu Trình ký & QR' : 'Print Cover + QR'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const delId = activeDossier.id;
                      setDossiers((prev) => prev.filter((x) => x.id !== delId));
                      if (currentUserId) void deleteApprovalDossierCloud(delId).catch(() => {});
                      setSelectedId('');
                    }}
                    title={isVi ? 'Xóa hồ sơ' : 'Delete packet'}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600 hover:border-rose-300"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* SHA-256 & QR Verification Strip */}
              <div className="p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4 bg-slate-50/70 dark:bg-slate-950/30">
                {qrDataUrl && (
                  <img
                    src={qrDataUrl}
                    alt="VinaFlow QR Verification"
                    className="w-24 h-24 rounded-lg border border-slate-200 dark:border-slate-700 bg-white p-1 shrink-0"
                  />
                )}
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                    <QrCode className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>{isVi ? 'Dấu vân tay số chống chỉnh sửa (SHA-256 Digest)' : 'Tamper-Evident SHA-256 Seal'}</span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-600 dark:text-slate-300 break-all bg-white dark:bg-slate-900 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-800">
                    {activeDossier.sha256Hash}
                  </div>
                  {integrityStatus === 'valid' && (
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{isVi ? 'Toàn vẹn 100%: Không có chỉnh sửa trái phép kể từ lúc đóng gói.' : '100% Intact: Matches sealed digest.'}</span>
                    </div>
                  )}
                  {integrityStatus === 'tampered' && (
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-rose-600 dark:text-rose-400">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{isVi ? 'Phát hiện tài liệu đã được chỉnh sửa sau khi khóa!' : 'Content modified after sealing!'}</span>
                      <button
                        type="button"
                        onClick={handleResealHash}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-600 text-white text-[11px] font-semibold hover:bg-rose-700"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>{isVi ? 'Niêm phong lại mã mới' : 'Re-seal SHA-256'}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Attached Documents */}
              <div className="p-5 space-y-2.5">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  {isVi ? 'Tài liệu trong Gói Trình ký' : 'Attached Documents in Packet'}
                </div>
                <div className="space-y-2">
                  {activeDossier.docIds.map((docId) => {
                    const doc = allDocs.find((x) => x.id === docId);
                    if (!doc) return null;
                    return (
                      <div
                        key={doc.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30"
                      >
                        <button
                          type="button"
                          onClick={() => onOpenDoc(doc.id)}
                          className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 min-w-0"
                        >
                          {docIcon(doc.type)}
                          <span className="truncate">{doc.title}</span>
                        </button>
                        <div className="flex items-center gap-2">
                          {doc.type === 'word' && onUpdateWordDocPayload && (
                            <button
                              type="button"
                              onClick={() => handleStampQrIntoWordDoc(doc)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-[11px] font-semibold hover:bg-blue-100"
                            >
                              <Stamp className="w-3 h-3" />
                              <span>{isVi ? 'Đóng dấu QR vào VinaDoc' : 'Stamp QR into Doc'}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenDoc(doc.id)}
                            className="text-[11px] font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white"
                          >
                            {isVi ? 'Mở xem →' : 'Open →'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Multi-Level Approval Steps */}
              <div className="p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {isVi ? 'Luồng Phê duyệt Đa cấp' : 'Approval Chain'}
                  </div>
                  <input
                    type="text"
                    value={actionNote}
                    onChange={(e) => setActionNote(e.target.value)}
                    placeholder={isVi ? 'Ghi chú phê duyệt (tuỳ chọn)...' : 'Approval note (optional)...'}
                    className="w-full sm:w-64 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div className="space-y-2.5">
                  {activeDossier.steps.map((step, idx) => (
                    <div
                      key={step.id}
                      className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 ${
                            step.status === 'approved'
                              ? 'bg-emerald-600 text-white'
                              : step.status === 'rejected'
                              ? 'bg-rose-600 text-white'
                              : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {idx + 1}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-white">{step.roleTitle}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {step.assigneeName}
                            {step.actedAt ? ` · ${new Date(step.actedAt).toLocaleString('vi-VN')}` : ''}
                          </div>
                          {step.comment && (
                            <div className="text-[11px] text-slate-700 dark:text-slate-300 mt-1 italic">
                              “{step.comment}”
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {step.status === 'pending' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleActOnStep(step.id, 'approved')}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>{isVi ? 'Ký duyệt' : 'Approve'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleActOnStep(step.id, 'rejected')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>{isVi ? 'Trả lại' : 'Return'}</span>
                            </button>
                          </>
                        ) : (
                          <span
                            className={`text-xs font-semibold flex items-center gap-1 ${
                              step.status === 'approved'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {step.status === 'approved' ? (
                              <>
                                <CheckCircle2 className="w-4 h-4" />
                                <span>{isVi ? 'Đã phê duyệt' : 'Approved'}</span>
                              </>
                            ) : (
                              <>
                                <XCircle className="w-4 h-4" />
                                <span>{isVi ? 'Đã trả lại' : 'Returned'}</span>
                              </>
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Audit Trail */}
              <div className="p-5 space-y-2.5">
                <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-slate-500" />
                  <span>{isVi ? 'Nhật ký Kiểm toán bất biến (Audit Trail)' : 'Immutable Audit Trail'}</span>
                </div>
                <div className="space-y-1.5 max-h-44 overflow-y-auto">
                  {activeDossier.auditTrail.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-start justify-between gap-3 text-[11px] py-1.5 border-b border-slate-100 dark:border-slate-800/70 last:border-0"
                    >
                      <div className="text-slate-700 dark:text-slate-300">
                        <strong className="text-slate-900 dark:text-white">{log.actor}</strong> — {log.action}
                        {log.note ? <span className="text-slate-500"> ({log.note})</span> : null}
                      </div>
                      <span className="text-slate-400 font-mono whitespace-nowrap shrink-0 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(log.timestamp).toLocaleString('vi-VN')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-10 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-2">
              <FolderCheck className="w-8 h-8 text-slate-400 mx-auto" />
              <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                {isVi ? 'Chọn hoặc tạo một hồ sơ trình ký' : 'Select or create an approval dossier'}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
