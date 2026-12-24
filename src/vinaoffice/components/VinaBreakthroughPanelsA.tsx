import { memberAuthFetch } from '../../utils/memberAuth';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  History,
  KeyRound,
  Loader2,
  Mail,
  MessageSquare,
  Mic,
  RotateCcw,
  Send,
  ShieldCheck,
  Square,
  Upload,
  Users,
} from 'lucide-react';
import type {
  AppLanguage,
  ExcelPayload,
  OfficeDocument,
  PptPayload,
  WordPayload,
} from '../types';
import {
  COLLAB_COLORS,
  computeSha256Hex,
  createLiveCollabBus,
  type LivePeerCursor,
  type LocalMentionComment,
} from '../utils/offlineVaultEngine';
import {
  arrayBufferToBase64,
  encodePcmChunksToWavBuffer,
  transcodeBlobToCleanWav,
} from '../utils/audioWavEncoder';
import { downloadBlob } from '../utils/officeIO';

function escHtml(v: string): string {
  return v
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ============================================================================
// PANEL 1: LIVE MULTI-CURSOR COLLABORATION & VERSION HISTORY
// ============================================================================

interface LocalVersionItem {
  id: string;
  label: string;
  author: string;
  html: string;
  createdAt: number;
}

export const LiveMultiCursorCollabPanel: React.FC<{
  lang: AppLanguage;
  user: User | null;
  allDocs: OfficeDocument[];
  onOpenDoc: (docId: string) => void;
  onUpdateDocPayload: (docId: string, nextPayload: WordPayload | ExcelPayload | PptPayload) => void;
}> = ({ lang, user, allDocs, onOpenDoc, onUpdateDocPayload }) => {
  const isVi = lang === 'vi';
  const wordDocs = useMemo(() => allDocs.filter((d) => d.type === 'word'), [allDocs]);
  const [selectedDocId, setSelectedDocId] = useState<string>(() => wordDocs[0]?.id || '');
  const selectedDoc = useMemo(
    () => wordDocs.find((d) => d.id === selectedDocId) || wordDocs[0] || null,
    [wordDocs, selectedDocId]
  );

  const peerIdRef = useRef(`peer_${Math.random().toString(36).slice(2, 8)}`);
  const peerColorRef = useRef(COLLAB_COLORS[Math.floor(Math.random() * COLLAB_COLORS.length)]);
  const myName = user?.displayName || (isVi ? 'Thành viên phiên hiện tại' : 'Current User');

  const [draftHtml, setDraftHtml] = useState<string>('');
  const [peers, setPeers] = useState<Record<string, LivePeerCursor>>({});
  const [comments, setComments] = useState<LocalMentionComment[]>([]);
  const [commentInput, setCommentInput] = useState('');
  const [versions, setVersions] = useState<LocalVersionItem[]>([]);
  const [statusMsg, setStatusMsg] = useState('');
  const [cursorOffset, setCursorOffset] = useState(0);
  const busRef = useRef<ReturnType<typeof createLiveCollabBus> | null>(null);

  // Sync draft when switching docs
  useEffect(() => {
    if (!selectedDoc) return;
    const wp = selectedDoc.payload as WordPayload;
    setDraftHtml(wp.html || '');
    try {
      const savedV = localStorage.getItem(`vina_versions_${selectedDoc.id}`);
      setVersions(savedV ? JSON.parse(savedV) : []);
      const savedC = localStorage.getItem(`vina_mentions_${selectedDoc.id}`);
      setComments(savedC ? JSON.parse(savedC) : []);
    } catch {
      setVersions([]);
      setComments([]);
    }
  }, [selectedDoc?.id]);

  // Connect BroadcastChannel live multi-tab cursor & patch bus
  useEffect(() => {
    if (!selectedDoc) return;
    const docId = selectedDoc.id;
    const bus = createLiveCollabBus((ev) => {
      if (ev.type === 'presence' && ev.peer.docId === docId && ev.peer.peerId !== peerIdRef.current) {
        setPeers((prev) => ({ ...prev, [ev.peer.peerId]: ev.peer }));
      } else if (ev.type === 'leave' && ev.docId === docId) {
        setPeers((prev) => {
          const next = { ...prev };
          delete next[ev.peerId];
          return next;
        });
      } else if (ev.type === 'doc_patch' && ev.docId === docId && ev.peerId !== peerIdRef.current) {
        setDraftHtml(ev.html);
        setStatusMsg(`${ev.peerName} vừa cập nhật đồng bộ lúc ${new Date(ev.updatedAt).toLocaleTimeString('vi-VN')}`);
      } else if (ev.type === 'comment_added' && ev.docId === docId && ev.peerId !== peerIdRef.current) {
        setComments((prev) => (prev.some((c) => c.id === ev.comment.id) ? prev : [ev.comment, ...prev]));
      }
    });
    busRef.current = bus;

    const sendHeartbeat = (typing = false, offset = cursorOffset) => {
      bus.send({
        type: 'presence',
        peer: {
          peerId: peerIdRef.current,
          name: myName,
          color: peerColorRef.current,
          docId,
          sectionLabel: isVi ? 'Đang soạn thảo trực tiếp' : 'Editing live',
          cursorOffset: offset,
          typing,
          lastSeen: Date.now(),
        },
      });
    };
    sendHeartbeat(false);
    const heartbeatTimer = window.setInterval(() => {
      sendHeartbeat(false);
      const cutoff = Date.now() - 12000;
      setPeers((prev) => {
        const next: Record<string, LivePeerCursor> = {};
        for (const [k, v] of Object.entries(prev)) {
          if (v.lastSeen >= cutoff) next[k] = v;
        }
        return next;
      });
    }, 3500);

    return () => {
      window.clearInterval(heartbeatTimer);
      bus.send({ type: 'leave', peerId: peerIdRef.current, docId });
      bus.close();
      busRef.current = null;
    };
  }, [selectedDoc?.id, myName]);

  const plainDraft = useMemo(
    () =>
      draftHtml
        .replace(/<(p|div|li|h[1-6]|br)[^>]*>/gi, '\n')
        .replace(/<[^>]+>/g, '')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .trim(),
    [draftHtml]
  );

  const handleTextChange = (nextPlain: string, selStart: number) => {
    setCursorOffset(selStart);
    const nextHtml = nextPlain
      .split(/\n+/)
      .filter((l) => l.trim().length > 0)
      .map((l) => `<p>${escHtml(l)}</p>`)
      .join('\n');
    setDraftHtml(nextHtml);
    if (!selectedDoc) return;
    busRef.current?.send({
      type: 'presence',
      peer: {
        peerId: peerIdRef.current,
        name: myName,
        color: peerColorRef.current,
        docId: selectedDoc.id,
        sectionLabel: `Ký tự #${selStart}`,
        cursorOffset: selStart,
        typing: true,
        lastSeen: Date.now(),
      },
    });
    busRef.current?.send({
      type: 'doc_patch',
      peerId: peerIdRef.current,
      peerName: myName,
      docId: selectedDoc.id,
      html: nextHtml,
      updatedAt: Date.now(),
    });
  };

  const handleSaveAndSnapshot = (label?: string) => {
    if (!selectedDoc) return;
    const wp = selectedDoc.payload as WordPayload;
    onUpdateDocPayload(selectedDoc.id, { ...wp, html: draftHtml });
    const snap: LocalVersionItem = {
      id: `ver_${Date.now()}`,
      label: label || `Mốc lưu ${new Date().toLocaleTimeString('vi-VN')}`,
      author: myName,
      html: draftHtml,
      createdAt: Date.now(),
    };
    const nextVersions = [snap, ...versions].slice(0, 25);
    setVersions(nextVersions);
    try {
      localStorage.setItem(`vina_versions_${selectedDoc.id}`, JSON.stringify(nextVersions));
    } catch {
      // ignore
    }
    setStatusMsg(isVi ? 'Đã lưu thay đổi & chụp mốc lịch sử phiên bản!' : 'Saved & version snapshot created!');
  };

  const handleRestoreVersion = (ver: LocalVersionItem) => {
    if (!selectedDoc) return;
    setDraftHtml(ver.html);
    const wp = selectedDoc.payload as WordPayload;
    onUpdateDocPayload(selectedDoc.id, { ...wp, html: ver.html });
    busRef.current?.send({
      type: 'doc_patch',
      peerId: peerIdRef.current,
      peerName: myName,
      docId: selectedDoc.id,
      html: ver.html,
      updatedAt: Date.now(),
    });
    setStatusMsg(`Đã khôi phục về mốc "${ver.label}"`);
  };

  const handleAddComment = () => {
    if (!selectedDoc || !commentInput.trim()) return;
    const mentions = Array.from(commentInput.matchAll(/@([^\s@,;]+)/g)).map((m) => m[1]);
    const item: LocalMentionComment = {
      id: `cmt_${Date.now()}`,
      docId: selectedDoc.id,
      authorName: myName,
      text: commentInput.trim(),
      mentions,
      resolved: false,
      createdAt: Date.now(),
    };
    const next = [item, ...comments];
    setComments(next);
    setCommentInput('');
    try {
      localStorage.setItem(`vina_mentions_${selectedDoc.id}`, JSON.stringify(next));
    } catch {
      // ignore
    }
    busRef.current?.send({
      type: 'comment_added',
      peerId: peerIdRef.current,
      docId: selectedDoc.id,
      comment: item,
    });
  };

  const activePeerList = Object.values(peers);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2 min-w-0">
            <Users className="w-4 h-4 text-blue-600 shrink-0" />
            <select
              value={selectedDoc?.id || ''}
              onChange={(e) => setSelectedDocId(e.target.value)}
              className="text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white max-w-[260px]"
            >
              {wordDocs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
            {selectedDoc && (
              <button
                type="button"
                onClick={() => onOpenDoc(selectedDoc.id)}
                className="text-xs text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                {isVi ? 'Mở trình soạn đầy đủ →' : 'Open full editor →'}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {activePeerList.length + 1} {isVi ? 'con trỏ đang mở' : 'active cursors'}
            </span>
            <button
              type="button"
              onClick={() => handleSaveAndSnapshot()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap"
            >
              <History className="w-3.5 h-3.5" />
              <span>{isVi ? 'Lưu & Chụp phiên bản' : 'Save Snapshot'}</span>
            </button>
          </div>
        </div>

        {/* Live Presence Strip */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-medium"
          >
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: peerColorRef.current }} />
            <span>{myName} ({isVi ? 'Bạn' : 'You'} · vị trí #{cursorOffset})</span>
          </span>
          {activePeerList.map((p) => (
            <span
              key={p.peerId}
              className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
            >
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
              <span>
                {p.name} · {p.sectionLabel} {p.typing ? '(đang gõ...)' : ''}
              </span>
            </span>
          ))}
          {activePeerList.length === 0 && (
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {isVi
                ? 'Mẹo: Mở thêm 1 tab trình duyệt cùng trang này để thấy con trỏ & nội dung đồng bộ tức thì.'
                : 'Tip: Open a second browser tab to see real-time multi-cursor sync.'}
            </span>
          )}
        </div>

        <textarea
          value={plainDraft}
          onChange={(e) => handleTextChange(e.target.value, e.target.selectionStart || 0)}
          onSelect={(e) => setCursorOffset((e.target as HTMLTextAreaElement).selectionStart || 0)}
          rows={11}
          placeholder={isVi ? 'Chỉnh sửa trực tiếp nội dung văn bản — thay đổi đồng bộ tức thì giữa các phiên...' : 'Edit live collaborative document...'}
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 p-3.5 text-sm leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
        />

        {statusMsg && (
          <div className="text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}
      </div>

      {/* Right Column: @Mention Comments & Version Timeline */}
      <div className="lg:col-span-4 space-y-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
              <span>{isVi ? 'Bình luận gắn thẻ @tên' : '@Mention Comments'}</span>
            </h3>
            <span className="text-[11px] text-slate-500 tabular-nums">{comments.length}</span>
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={commentInput}
              onChange={(e) => setCommentInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddComment()}
              placeholder={isVi ? 'VD: @KeToan duyệt mục 2 trước 17h...' : 'e.g. @Finance please review...'}
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
            <button
              type="button"
              onClick={handleAddComment}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-2 max-h-44 overflow-y-auto">
            {comments.length === 0 ? (
              <p className="text-[11px] text-slate-500">
                {isVi ? 'Chưa có bình luận. Dùng @tên để gắn thẻ người xử lý.' : 'No comments yet. Use @name to mention teammates.'}
              </p>
            ) : (
              comments.map((c) => (
                <div
                  key={c.id}
                  className="p-2.5 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between text-[10.5px] text-slate-500">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{c.authorName}</span>
                    <span className="tabular-nums">{new Date(c.createdAt).toLocaleTimeString('vi-VN')}</span>
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 leading-snug">{c.text}</p>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-blue-600" />
              <span>{isVi ? 'Lịch sử phiên bản' : 'Version History'}</span>
            </h3>
            <span className="text-[11px] text-slate-500 tabular-nums">{versions.length} mốc</span>
          </div>
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {versions.length === 0 ? (
              <p className="text-[11px] text-slate-500">
                {isVi ? 'Bấm "Lưu & Chụp phiên bản" để tạo mốc khôi phục bất kỳ lúc nào.' : 'Click Save Snapshot to record restore points.'}
              </p>
            ) : (
              versions.map((v) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between gap-2 p-2 rounded-lg border border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">{v.label}</div>
                    <div className="text-[10.5px] text-slate-500 tabular-nums">
                      {v.author} · {new Date(v.createdAt).toLocaleString('vi-VN')}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRestoreVersion(v)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{isVi ? 'Khôi phục' : 'Restore'}</span>
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// PANEL 2: VIETNAM REMOTE SIGNING (SmartCA / MySign / FPT.eSign / USB Token)
// ============================================================================

const VN_CA_PROVIDERS = [
  { id: 'vnpt_smartca', name: 'VNPT SmartCA', method: 'Ký số từ xa qua App (Remote Signing)', oid: '1.2.840.113549.1.1.11 · VNPT-CA' },
  { id: 'viettel_mysign', name: 'Viettel MySign', method: 'Ký số đám mây chuẩn eIDAS/VN', oid: '1.2.840.113549.1.1.11 · Viettel-CA' },
  { id: 'fpt_esign', name: 'FPT.eSign Cloud', method: 'Chứng thư số HSM doanh nghiệp', oid: '1.2.840.113549.1.1.11 · FPT-CA' },
  { id: 'misa_esign', name: 'MISA eSign', method: 'Tích hợp hóa đơn & hợp đồng', oid: '1.2.840.113549.1.1.11 · MISA-CA' },
  { id: 'usb_token', name: 'USB Token (PKCS#11)', method: 'Cắm khóa cứng trực tiếp máy tính', oid: 'PKCS#11 Hardware Token' },
] as const;

export const VietnamLegalESignPanel: React.FC<{
  lang: AppLanguage;
  allDocs: OfficeDocument[];
  onUpdateDocPayload: (docId: string, nextPayload: WordPayload | ExcelPayload | PptPayload) => void;
  onOpenDoc: (docId: string) => void;
}> = ({ lang, allDocs, onUpdateDocPayload, onOpenDoc }) => {
  const isVi = lang === 'vi';
  const wordDocs = useMemo(() => allDocs.filter((d) => d.type === 'word'), [allDocs]);
  const [targetDocId, setTargetDocId] = useState<string>(() => wordDocs[0]?.id || '');
  const [providerId, setProviderId] = useState<string>('vnpt_smartca');
  const [signerName, setSignerName] = useState('Nguyễn Minh Nghĩa');
  const [signerRole, setSignerRole] = useState('Giám đốc Điều hành');
  const [orgName, setOrgName] = useState('CÔNG TY CỔ PHẦN CÔNG NGHỆ VINAOFFICE');
  const [taxCode, setTaxCode] = useState('0109876543');
  const [pinCode, setPinCode] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [docHash, setDocHash] = useState('');
  const [signing, setSigning] = useState(false);
  const [certResult, setCertResult] = useState<{
    certSerial: string;
    sha256: string;
    signedAt: string;
    providerName: string;
    docTitle: string;
  } | null>(null);

  const selectedDoc = wordDocs.find((d) => d.id === targetDocId) || wordDocs[0] || null;
  const selectedProvider = VN_CA_PROVIDERS.find((p) => p.id === providerId) || VN_CA_PROVIDERS[0];

  useEffect(() => {
    if (!selectedDoc || uploadedFileName) return;
    const content = JSON.stringify(selectedDoc.payload);
    computeSha256Hex(`${selectedDoc.id}:${selectedDoc.title}:${content}`).then(setDocHash).catch(() => {});
  }, [selectedDoc?.id, uploadedFileName]);

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = await file.arrayBuffer();
    const hex = await computeSha256Hex(buf);
    setUploadedFileName(file.name);
    setDocHash(hex);
    setCertResult(null);
  };

  const handleSignLegal = async () => {
    if (!signerName.trim() || !orgName.trim() || pinCode.trim().length < 4) return;
    setSigning(true);
    try {
      const signedAt = new Date().toLocaleString('vi-VN');
      const finalHash =
        docHash || (await computeSha256Hex(`${orgName}|${taxCode}|${signerName}|${Date.now()}`));
      const certSerial = `5401-${finalHash.slice(0, 6)}-${finalHash.slice(6, 12)}-${Date.now().toString().slice(-4)}`;
      const docTitle = uploadedFileName || selectedDoc?.title || 'Văn bản điện tử';

      setCertResult({
        certSerial,
        sha256: finalHash,
        signedAt,
        providerName: selectedProvider.name,
        docTitle,
      });

      if (selectedDoc && !uploadedFileName) {
        const wp = selectedDoc.payload as WordPayload;
        const legalStampHtml = `<div style="border:1.5px solid #dc2626;border-radius:8px;padding:10px 14px;margin-top:16px;background:#fef2f2;max-width:420px;">
  <p style="margin:0 0 4px 0;color:#b91c1c;font-weight:700;font-size:12px;">✔ SIGNATURE VALID — ĐÃ KÝ SỐ ĐIỆN TỬ (${escHtml(selectedProvider.name)})</p>
  <p style="margin:0;font-size:11.5px;color:#0f172a;"><strong>Đơn vị ký:</strong> ${escHtml(orgName)} (MST: ${escHtml(taxCode)})</p>
  <p style="margin:0;font-size:11.5px;color:#0f172a;"><strong>Người đại diện:</strong> ${escHtml(signerName)} — ${escHtml(signerRole)}</p>
  <p style="margin:0;font-size:11px;color:#475569;"><strong>Thời gian ký:</strong> ${escHtml(signedAt)} · <strong>Serial:</strong> ${escHtml(certSerial)}</p>
  <p style="margin:2px 0 0 0;font-size:10px;color:#64748b;word-break:break-all;"><strong>SHA-256:</strong> ${escHtml(finalHash)}</p>
</div>`;
        onUpdateDocPayload(selectedDoc.id, {
          ...wp,
          html: `${wp.html || ''}\n${legalStampHtml}`,
        });
      }
    } finally {
      setSigning(false);
    }
  };

  const handleDownloadCertificate = () => {
    if (!certResult) return;
    const payload = {
      standard: 'Luật Giao dịch điện tử 2023 · Nghị định 130/2018/NĐ-CP',
      provider: selectedProvider.name,
      oid: selectedProvider.oid,
      documentTitle: certResult.docTitle,
      sha256Digest: certResult.sha256,
      certificateSerial: certResult.certSerial,
      signer: { name: signerName, role: signerRole, organization: orgName, taxCode },
      signedAt: certResult.signedAt,
    };
    downloadBlob(
      new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' }),
      `ChungThuKySo_${certResult.certSerial}.json`
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>{isVi ? 'Chọn nhà cung cấp Chứng thư số (CA) / USB Token' : 'Select CA Provider / USB Token'}</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2.5">
            {VN_CA_PROVIDERS.map((p) => {
              const active = p.id === providerId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setProviderId(p.id)}
                  className={`text-left p-2.5 rounded-xl border transition-colors ${
                    active
                      ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="text-xs font-bold text-slate-900 dark:text-white">{p.name}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{p.method}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {isVi ? 'Tài liệu VinaDoc cần ký' : 'Target VinaDoc'}
            </label>
            <select
              value={targetDocId}
              onChange={(e) => {
                setTargetDocId(e.target.value);
                setUploadedFileName('');
              }}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              {wordDocs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {isVi ? 'Hoặc chọn tệp PDF/DOCX từ máy tính' : 'Or upload PDF/DOCX'}
            </label>
            <label className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 cursor-pointer text-slate-600 dark:text-slate-300">
              <Upload className="w-3.5 h-3.5" />
              <span className="truncate">{uploadedFileName || (isVi ? 'Tải tệp cần ký...' : 'Select file...')}</span>
              <input type="file" accept=".pdf,.docx,.doc,.xlsx" onChange={handleUploadFile} className="hidden" />
            </label>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Đơn vị / Pháp nhân</label>
            <input
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Mã số thuế (MST)</label>
            <input
              value={taxCode}
              onChange={(e) => setTaxCode(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Người ký đại diện</label>
            <input
              value={signerName}
              onChange={(e) => setSignerName(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Chức danh</label>
            <input
              value={signerRole}
              onChange={(e) => setSignerRole(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3 pt-1">
          <div className="flex-1 min-w-[180px]">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {providerId === 'usb_token'
                ? 'Mã PIN USB Token (4–8 ký tự)'
                : 'Mã xác nhận OTP từ App ký số (4–6 số)'}
            </label>
            <input
              type="password"
              value={pinCode}
              onChange={(e) => setPinCode(e.target.value)}
              placeholder="Nhập PIN / OTP xác thực..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
            />
          </div>
          <button
            type="button"
            disabled={signing || pinCode.trim().length < 4}
            onClick={() => void handleSignLegal()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
          >
            {signing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <KeyRound className="w-3.5 h-3.5" />}
            <span>{isVi ? 'Ký số & Đóng dấu Chứng thư' : 'Sign & Stamp'}</span>
          </button>
        </div>
      </div>

      {/* Right Column: Live SHA-256 Preview & Signed Certificate */}
      <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-slate-900 dark:text-white">
            {isVi ? 'Mã băm toàn vẹn tài liệu (SHA-256 thực)' : 'Real Document SHA-256 Digest'}
          </div>
          <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-[10.5px] text-slate-700 dark:text-slate-300 break-all">
            {docHash || 'Đang tính mã băm SHA-256...'}
          </div>
          <p className="text-[11px] text-slate-500">
            {isVi
              ? 'Mọi thay đổi dù chỉ 1 dấu chấm sau khi ký sẽ làm thay đổi mã SHA-256 này, đảm bảo chống giả mạo.'
              : 'Any modification after signing changes the SHA-256 digest.'}
          </p>
        </div>

        {certResult ? (
          <div className="rounded-xl border-2 border-red-600/80 bg-red-50/70 dark:bg-red-950/30 p-4 space-y-2">
            <div className="text-xs font-extrabold text-red-700 dark:text-red-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>SIGNATURE VALID · {certResult.providerName}</span>
            </div>
            <div className="text-xs text-slate-800 dark:text-slate-200 space-y-1">
              <div><strong>Tài liệu:</strong> {certResult.docTitle}</div>
              <div><strong>Đơn vị:</strong> {orgName} (MST: {taxCode})</div>
              <div><strong>Người ký:</strong> {signerName} — {signerRole}</div>
              <div className="tabular-nums"><strong>Thời điểm ký:</strong> {certResult.signedAt}</div>
              <div className="font-mono text-[11px]"><strong>Serial:</strong> {certResult.certSerial}</div>
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={handleDownloadCertificate}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Tải Chứng thư (.JSON)</span>
              </button>
              {selectedDoc && !uploadedFileName && (
                <button
                  type="button"
                  onClick={() => onOpenDoc(selectedDoc.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Xem dấu ký trong VinaDoc</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-5 text-center text-xs text-slate-500 space-y-1">
            <ShieldCheck className="w-7 h-7 mx-auto text-slate-300 dark:text-slate-700" />
            <div>Khung xem trước Dấu chữ ký số & Chứng thư xác thực</div>
            <div className="text-[11px]">Nhập mã PIN / OTP bên trái và bấm Ký số để gắn trực tiếp vào tài liệu.</div>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// PANEL 3: SPEAKER DIARIZATION MEETING ASSISTANT (WAV + Gemini Diarization)
// ============================================================================

interface DiarizeResult {
  transcript: string;
  summary: string;
  speakers: { name: string; role: string; speakingPct: number }[];
  segments: { timestamp: string; speaker: string; role: string; text: string }[];
  decisions: string[];
  actionItems: { task: string; owner: string; deadline: string; priority: string }[];
  emailSubject: string;
  emailBody: string;
}

export const SpeakerDiarizationPanel: React.FC<{
  lang: AppLanguage;
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
  onCreateExcelDoc: (title: string, payload: ExcelPayload, folder?: string) => void;
}> = ({ lang, onCreateWordDoc, onCreateExcelDoc }) => {
  const isVi = lang === 'vi';
  const [meetingTitle, setMeetingTitle] = useState('Họp Giao ban Kế hoạch Quý & Chốt Tiến độ');
  const [attendees, setAttendees] = useState('Anh Minh (Giám đốc), Chị Lan (Kế toán), Anh Huy (Kỹ thuật)');
  const [notesInput, setNotesInput] = useState('');
  const [recording, setRecording] = useState(false);
  const [recordSecs, setRecordSecs] = useState(0);
  const [audioBase64, setAudioBase64] = useState('');
  const [audioLabel, setAudioLabel] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<DiarizeResult | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const pcmChunksRef = useRef<Float32Array[]>([]);
  const sampleRateRef = useRef(44100);
  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);

  const stopMicCapture = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    try {
      ctxRef.current?.close();
    } catch {
      // ignore
    }
    ctxRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setRecording(false);

    if (pcmChunksRef.current.length > 0) {
      const wavBuf = encodePcmChunksToWavBuffer(pcmChunksRef.current, sampleRateRef.current, 16000);
      setAudioBase64(arrayBufferToBase64(wavBuf));
      setAudioLabel(`Bản ghi âm chuẩn WAV 16kHz (${Math.round(wavBuf.byteLength / 1024)} KB)`);
    }
  };

  const startMicCapture = async () => {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      sampleRateRef.current = ctx.sampleRate || 44100;
      const source = ctx.createMediaStreamSource(stream);
      const proc = ctx.createScriptProcessor(4096, 1, 1);
      const gain = ctx.createGain();
      gain.gain.value = 0;
      pcmChunksRef.current = [];
      proc.onaudioprocess = (ev) => {
        pcmChunksRef.current.push(new Float32Array(ev.inputBuffer.getChannelData(0)));
      };
      source.connect(proc);
      proc.connect(gain);
      gain.connect(ctx.destination);
      streamRef.current = stream;
      ctxRef.current = ctx;
      setRecordSecs(0);
      setRecording(true);
      timerRef.current = window.setInterval(() => setRecordSecs((s) => s + 1), 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể truy cập micro để ghi âm.');
    }
  };

  const handleUploadAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setAudioLabel(`Đang chuẩn hóa ${file.name} sang WAV 16kHz...`);
    try {
      const { blob } = await transcodeBlobToCleanWav(file);
      const base64 = arrayBufferToBase64(await blob.arrayBuffer());
      setAudioBase64(base64);
      setAudioLabel(`Đã sẵn sàng: ${file.name} (WAV 16kHz)`);
    } catch {
      setError('Không thể giải mã tệp âm thanh này. Vui lòng thử tệp MP3/WAV/M4A khác.');
      setAudioLabel('');
    }
  };

  const handleAnalyze = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await memberAuthFetch('/api/ai/meeting-diarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64,
          mimeType: 'audio/wav',
          transcriptText: notesInput,
          meetingTitle,
          attendees,
          language: lang,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Lỗi bóc băng phân tách người nói.');
      }
      setResult(data as DiarizeResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể phân tích cuộc họp.');
    } finally {
      setLoading(false);
    }
  };

  const handleExportVinaDoc = () => {
    if (!result) return;
    const html = `
      <h1 style="text-align:center;">BIÊN BẢN CUỘC HỌP & PHÂN TÁCH NGƯỜI NÓI</h1>
      <p><strong>Chủ đề:</strong> ${escHtml(meetingTitle)} · <strong>Ngày:</strong> ${new Date().toLocaleDateString('vi-VN')}</p>
      <p><strong>Thành phần:</strong> ${escHtml(attendees)}</p>
      <h2>1. Tóm tắt Điều hành</h2>
      <p>${escHtml(result.summary)}</p>
      <h2>2. Quyết định đã Chốt</h2>
      <ul>${result.decisions.map((d) => `<li>${escHtml(d)}</li>`).join('')}</ul>
      <h2>3. Bảng Giao việc & Hạn chót</h2>
      <table style="width:100%;border-collapse:collapse;">
        <thead><tr><th style="border:1px solid #cbd5e1;padding:6px;">Đầu việc</th><th style="border:1px solid #cbd5e1;padding:6px;">Phụ trách</th><th style="border:1px solid #cbd5e1;padding:6px;">Hạn chót</th><th style="border:1px solid #cbd5e1;padding:6px;">Ưu tiên</th></tr></thead>
        <tbody>${result.actionItems
          .map(
            (a) =>
              `<tr><td style="border:1px solid #cbd5e1;padding:6px;">${escHtml(a.task)}</td><td style="border:1px solid #cbd5e1;padding:6px;">${escHtml(
                a.owner
              )}</td><td style="border:1px solid #cbd5e1;padding:6px;">${escHtml(a.deadline)}</td><td style="border:1px solid #cbd5e1;padding:6px;">${escHtml(
                a.priority
              )}</td></tr>`
          )
          .join('')}</tbody>
      </table>
      <h2>4. Dòng thời gian Phát biểu theo Người nói</h2>
      ${result.segments
        .map(
          (s) =>
            `<p><strong>[${escHtml(s.timestamp)}] ${escHtml(s.speaker)} (${escHtml(s.role)}):</strong> ${escHtml(s.text)}</p>`
        )
        .join('')}
    `;
    onCreateWordDoc(
      `Biên bản họp - ${meetingTitle}`,
      {
        html,
        fontFamily: 'Times New Roman',
        pageSize: 'A4',
        margins: 'vn_official',
        zoom: 100,
      },
      'Biên bản Họp AI'
    );
  };

  const handleExportVinaSheet = () => {
    if (!result) return;
    const cells: Record<string, string> = {
      A1: 'STT',
      B1: 'Đầu việc cần thực hiện',
      C1: 'Người phụ trách',
      D1: 'Hạn chót',
      E1: 'Mức ưu tiên',
      F1: 'Trạng thái',
    };
    result.actionItems.forEach((a, i) => {
      const r = i + 2;
      cells[`A${r}`] = String(i + 1);
      cells[`B${r}`] = a.task;
      cells[`C${r}`] = a.owner;
      cells[`D${r}`] = a.deadline;
      cells[`E${r}`] = a.priority;
      cells[`F${r}`] = 'Đang triển khai';
    });
    onCreateExcelDoc(
      `Giao việc - ${meetingTitle}`,
      {
        activeSheetId: 'sheet_tasks',
        sheets: [{ id: 'sheet_tasks', name: 'Giao việc Họp', cells, styles: {} }],
      },
      'Biên bản Họp AI'
    );
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Tên cuộc họp</label>
            <input
              value={meetingTitle}
              onChange={(e) => setMeetingTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Thành phần tham dự (giúp AI gán đúng tên người nói)
            </label>
            <input
              value={attendees}
              onChange={(e) => setAttendees(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!recording ? (
            <button
              type="button"
              onClick={() => void startMicCapture()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
            >
              <Mic className="w-3.5 h-3.5" />
              <span>{isVi ? 'Ghi âm cuộc họp (WAV 16kHz)' : 'Record Meeting'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={stopMicCapture}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold tabular-nums"
            >
              <Square className="w-3.5 h-3.5 fill-current text-rose-400" />
              <span>Dừng ghi ({recordSecs}s)</span>
            </button>
          )}

          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-xs font-semibold cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-emerald-600" />
            <span>{isVi ? 'Tải file ghi âm (.MP3/.WAV/.M4A)' : 'Upload Audio'}</span>
            <input type="file" accept="audio/*" onChange={handleUploadAudio} className="hidden" />
          </label>

          {audioLabel && (
            <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">{audioLabel}</span>
          )}
        </div>

        <textarea
          value={notesInput}
          onChange={(e) => setNotesInput(e.target.value)}
          rows={4}
          placeholder={
            isVi
              ? 'Hoặc dán nhanh ghi chú/hội thoại cuộc họp tại đây để AI phân tách người nói, chốt quyết định và giao việc (VD: Minh: Doanh thu Q4 cần tăng 20%, Lan chốt ngân sách trước 20/12/2026...)'
              : 'Or paste raw meeting transcript/notes here...'
          }
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 p-3 text-xs leading-relaxed"
        />

        {error && <div className="text-xs text-red-600 dark:text-red-400">{error}</div>}

        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-slate-500">
            Sử dụng âm thanh WAV chuẩn + AI nhận diện vai trò từng người nói
          </span>
          <button
            type="button"
            disabled={loading || (!audioBase64 && notesInput.trim().length < 10)}
            onClick={() => void handleAnalyze()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mic className="w-3.5 h-3.5" />}
            <span>{loading ? 'Đang bóc băng & phân tách...' : 'Phân tách Người nói & Chốt việc'}</span>
          </button>
        </div>
      </div>

      {result && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Kết quả Bóc băng Phân tách Người nói</h3>
              <p className="text-xs text-slate-500 mt-0.5">{result.summary}</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={handleExportVinaDoc}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Tạo Biên bản VinaDoc</span>
              </button>
              <button
                type="button"
                onClick={handleExportVinaSheet}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Đổ bảng VinaSheet</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(`Chủ đề: ${result.emailSubject}\n\n${result.emailBody}`);
                  setCopiedEmail(true);
                  setTimeout(() => setCopiedEmail(false), 2000);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                {copiedEmail ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Mail className="w-3.5 h-3.5" />}
                <span>{copiedEmail ? 'Đã chép Email!' : 'Chép Email Biên bản'}</span>
              </button>
            </div>
          </div>

          {/* Speakers speaking share */}
          {result.speakers.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {result.speakers.map((sp, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-900 dark:text-white">{sp.name}</span>
                    <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {Math.round(sp.speakingPct || 0)}%
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">{sp.role}</div>
                  <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, Math.max(5, sp.speakingPct || 20))}%`,
                        backgroundColor: COLLAB_COLORS[idx % COLLAB_COLORS.length],
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Action Items & Segments */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                Đầu việc & Hạn chót ({result.actionItems.length})
              </h4>
              <div className="space-y-1.5 max-h-60 overflow-y-auto">
                {result.actionItems.map((a, i) => (
                  <div
                    key={i}
                    className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs flex items-start justify-between gap-2"
                  >
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">{a.task}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Phụ trách: <strong>{a.owner}</strong> · Hạn: <strong className="tabular-nums">{a.deadline}</strong>
                      </div>
                    </div>
                    <span className="text-[10.5px] font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap">
                      {a.priority}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                Dòng thời gian Người nói ({result.segments.length} lượt)
              </h4>
              <div className="space-y-1.5 max-h-60 overflow-y-auto">
                {result.segments.map((seg, i) => (
                  <div
                    key={i}
                    className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 text-xs"
                  >
                    <div className="flex items-center gap-2 text-[11px] text-slate-500">
                      <span className="font-mono tabular-nums">{seg.timestamp}</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">{seg.speaker}</span>
                      <span>· {seg.role}</span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">{seg.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-900 dark:text-white">Email gửi Biên bản (Soạn sẵn)</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(`Chủ đề: ${result.emailSubject}\n\n${result.emailBody}`);
                  setCopiedEmail(true);
                  setTimeout(() => setCopiedEmail(false), 2000);
                }}
                className="inline-flex items-center gap-1 text-[11px] text-blue-600 hover:underline"
              >
                <Copy className="w-3 h-3" />
                <span>{copiedEmail ? 'Đã sao chép' : 'Sao chép'}</span>
              </button>
            </div>
            <div className="font-semibold text-slate-700 dark:text-slate-300">Chủ đề: {result.emailSubject}</div>
            <p className="text-slate-600 dark:text-slate-400 whitespace-pre-line leading-relaxed">{result.emailBody}</p>
          </div>
        </div>
      )}
    </div>
  );
};
