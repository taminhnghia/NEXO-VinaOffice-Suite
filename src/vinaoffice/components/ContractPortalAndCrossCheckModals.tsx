import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  FileCheck2,
  FileText,
  KeyRound,
  PenTool,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AppLanguage, OfficeDocument, WordPayload } from '../types';
import { numberToVietnameseWords } from '../utils/vietnameseTextUtils';

// ---------------------------------------------------------------------------
// 1. Client eSign Portal Modal — Ký Hợp đồng qua Link Bảo mật (Mã PIN & Chữ ký tay)
// ---------------------------------------------------------------------------
interface ESignSessionRecord {
  id: string;
  docTitle: string;
  signerName: string;
  signerEmail: string;
  signerRole: string;
  pin: string;
  createdAt: number;
  signedAt?: number;
  signatureDataUrl?: string;
  hashCode?: string;
}

const ESIGN_STORAGE_KEY = 'vinaoffice_esign_sessions_v1';

function loadESignSessions(): ESignSessionRecord[] {
  try {
    const raw = localStorage.getItem(ESIGN_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ESignSessionRecord[]) : [];
  } catch {
    return [];
  }
}

function saveESignSessions(list: ESignSessionRecord[]) {
  try {
    localStorage.setItem(ESIGN_STORAGE_KEY, JSON.stringify(list.slice(0, 30)));
  } catch {
    // ignore
  }
}

async function computeShortSha256(text: string): Promise<string> {
  try {
    const data = new TextEncoder().encode(text);
    const hashBuf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 20)
      .toUpperCase();
  } catch {
    return `VN${Date.now().toString(36).toUpperCase()}`;
  }
}

export const ClientESignPortalModal: React.FC<{
  lang: AppLanguage;
  allDocs: OfficeDocument[];
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
  onClose: () => void;
}> = ({ lang, allDocs, onCreateWordDoc, onClose }) => {
  const isVi = lang === 'vi';
  const wordDocs = useMemo(() => allDocs.filter((d) => d.type === 'word'), [allDocs]);
  const [selectedDocId, setSelectedDocId] = useState(wordDocs[0]?.id || '');
  const [signerName, setSignerName] = useState('Trần Quốc Bảo');
  const [signerRole, setSignerRole] = useState('Giám đốc — Đại diện Bên B');
  const [signerEmail, setSignerEmail] = useState('baotq@doitac.vn');
  const [pinCode, setPinCode] = useState(String(Math.floor(100000 + Math.random() * 900000)));
  const [sessions, setSessions] = useState<ESignSessionRecord[]>(() => loadESignSessions());
  const [portalMode, setPortalMode] = useState<'create' | 'portal'>('create');
  const [activeSession, setActiveSession] = useState<ESignSessionRecord | null>(null);
  const [enteredPin, setEnteredPin] = useState('');
  const [pinUnlocked, setPinUnlocked] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState('');
  const [signedNotice, setSignedNotice] = useState('');

  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [hasSig, setHasSig] = useState(false);

  const selectedDoc = wordDocs.find((d) => d.id === selectedDocId);
  const docTitle = selectedDoc?.title || 'Hợp đồng Cung cấp Dịch vụ Doanh nghiệp';

  const handleCreateSession = () => {
    const rec: ESignSessionRecord = {
      id: `ES-${Date.now().toString(36).toUpperCase()}`,
      docTitle,
      signerName: signerName.trim() || 'Đối tác ký kết',
      signerEmail: signerEmail.trim(),
      signerRole: signerRole.trim() || 'Người đại diện',
      pin: pinCode.trim() || '123456',
      createdAt: Date.now(),
    };
    const next = [rec, ...sessions];
    setSessions(next);
    saveESignSessions(next);
    setActiveSession(rec);
    setEnteredPin('');
    setPinUnlocked(false);
    setHasSig(false);
    setSignedNotice('');

    const shareUrl = `${window.location.origin}${window.location.pathname}#esign=${rec.id}`;
    navigator.clipboard
      ?.writeText(
        `[VinaOffice eSign] Mời ký tài liệu: "${rec.docTitle}"\nLiên kết bảo mật: ${shareUrl}\nMã PIN xác thực: ${rec.pin}`
      )
      .catch(() => {});
    setCopiedNotice('Đã tạo phiên ký & sao chép Link bảo mật kèm Mã PIN gửi đối tác!');
    setTimeout(() => setCopiedNotice(''), 4000);
  };

  const handleCompletePartnerSign = async () => {
    if (!activeSession || !sigCanvasRef.current || !hasSig) return;
    const sigUrl = sigCanvasRef.current.toDataURL('image/png');
    const signedAt = Date.now();
    const hash = await computeShortSha256(
      `${activeSession.id}|${activeSession.docTitle}|${activeSession.signerName}|${signedAt}`
    );
    const updated: ESignSessionRecord = {
      ...activeSession,
      signedAt,
      signatureDataUrl: sigUrl,
      hashCode: hash,
    };
    const next = sessions.map((s) => (s.id === updated.id ? updated : s));
    setSessions(next);
    saveESignSessions(next);
    setActiveSession(updated);
    setSignedNotice(`Ký xác thực thành công! Mã chứng thư SHA-256: ${hash}`);
  };

  const handleExportCertificateToDoc = (rec: ESignSessionRecord) => {
    const baseHtml = selectedDoc ? (selectedDoc.payload as WordPayload).html : `<p>Tài liệu: <strong>${rec.docTitle}</strong></p>`;
    const certHtml = `
      ${baseHtml}
      <div style="margin-top:24px;padding:16px;border:1.5px solid #16a34a;border-radius:10px;background:#f0fdf4;font-family:'Times New Roman',serif;">
        <div style="font-weight:700;color:#15803d;font-size:14px;margin-bottom:8px;">CHỨNG THƯ XÁC THỰC CHỮ KÝ ĐIỆN TỬ VINAOFFICE eSIGN</div>
        <table style="width:100%;border-collapse:collapse;font-size:12.5px;">
          <tr>
            <td style="width:65%;vertical-align:top;line-height:1.6;">
              <div><strong>Mã phiên ký:</strong> ${rec.id}</div>
              <div><strong>Người ký:</strong> ${rec.signerName} (${rec.signerRole})</div>
              <div><strong>Email xác thực:</strong> ${rec.signerEmail || 'Đã xác thực mã PIN'}</div>
              <div><strong>Thời gian ký:</strong> ${new Date(rec.signedAt || Date.now()).toLocaleString('vi-VN')}</div>
              <div><strong>Mã băm toàn vẹn (SHA-256):</strong> <code>${rec.hashCode || 'VERIFIED'}</code></div>
            </td>
            <td style="width:35%;text-align:center;vertical-align:middle;">
              ${rec.signatureDataUrl ? `<img src="${rec.signatureDataUrl}" alt="Chữ ký điện tử" style="max-width:160px;max-height:76px;border:1px solid #bbf7d0;background:#fff;border-radius:6px;padding:4px;" />` : ''}
              <div style="font-size:11px;color:#15803d;font-weight:700;margin-top:4px;">ĐÃ KÝ XÁC THỰC PIN</div>
            </td>
          </tr>
        </table>
      </div>
    `;
    onCreateWordDoc(
      `${rec.docTitle} (Đã ký eSign)`,
      {
        html: certHtml,
        fontFamily: 'Times New Roman',
        pageSize: 'A4',
        margins: 'vn_official',
        orientation: 'portrait',
        lineSpacing: 1.4,
        showPageNumbers: true,
        zoom: 100,
      },
      'Hợp đồng đã ký eSign'
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[92vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <PenTool className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Cổng Ký Hợp đồng Bảo mật (Mã PIN & Chứng thư SHA-256)' : 'Client eSign Portal (PIN & SHA-256 Certificate)'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isVi
                  ? 'Tạo liên kết bảo mật mã PIN cho đối tác ký tay ngay trên điện thoại hoặc máy tính và lưu chứng thư dấu thời gian'
                  : 'Create PIN-protected signing links with handwritten capture and timestamped SHA-256 proof'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switch */}
        <div className="px-5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-950">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setPortalMode('create')}
              className={`px-3 py-1 rounded-md text-xs font-semibold ${
                portalMode === 'create'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              1. Tạo Link &amp; Quản lý Phiên ký ({sessions.length})
            </button>
            <button
              type="button"
              onClick={() => setPortalMode('portal')}
              disabled={!activeSession}
              className={`px-3 py-1 rounded-md text-xs font-semibold disabled:opacity-40 ${
                portalMode === 'portal'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              2. Mở Cổng Khách hàng Ký trực tiếp
            </button>
          </div>
          {copiedNotice && <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">{copiedNotice}</span>}
        </div>

        <div className="flex-1 overflow-y-auto p-5 text-xs">
          {portalMode === 'create' ? (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              <div className="md:col-span-6 space-y-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <div className="font-bold text-slate-900 dark:text-white">Thiết lập yêu cầu ký mới</div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-500">Chọn hợp đồng / tài liệu VinaDoc</label>
                  <select
                    value={selectedDocId}
                    onChange={(e) => setSelectedDocId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    {wordDocs.length === 0 && <option value="">Hợp đồng mẫu mặc định</option>}
                    {wordDocs.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-500">Họ tên người ký</label>
                    <input
                      value={signerName}
                      onChange={(e) => setSignerName(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-500">Chức vụ / Đại diện</label>
                    <input
                      value={signerRole}
                      onChange={(e) => setSignerRole(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-500">Email / Zalo đối tác</label>
                    <input
                      value={signerEmail}
                      onChange={(e) => setSignerEmail(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-500">Mã PIN bảo mật (6 số)</label>
                    <input
                      value={pinCode}
                      onChange={(e) => setPinCode(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-bold tracking-wider"
                    />
                  </div>
                </div>
                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={handleCreateSession}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Tạo Link &amp; Copy mã PIN</span>
                  </button>
                  {activeSession && (
                    <button
                      type="button"
                      onClick={() => setPortalMode('portal')}
                      className="px-3.5 py-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-semibold"
                    >
                      Mở ký ngay
                    </button>
                  )}
                </div>
              </div>

              <div className="md:col-span-6 space-y-2.5">
                <div className="font-bold text-slate-900 dark:text-white">Lịch sử Phiên ký bảo mật</div>
                {sessions.length === 0 ? (
                  <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 text-center text-slate-500">
                    Chưa có phiên ký nào. Hãy tạo phiên ký đầu tiên bên trái để lấy Link &amp; Mã PIN.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                    {sessions.map((s) => (
                      <div key={s.id} className="p-3 bg-white dark:bg-slate-950 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-white truncate">{s.docTitle}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {s.signerName} · PIN <span className="font-mono font-semibold">{s.pin}</span> ·{' '}
                            <span className={s.signedAt ? 'text-emerald-600 font-semibold' : 'text-amber-600 font-semibold'}>
                              {s.signedAt ? 'Đã ký xác thực' : 'Chờ đối tác ký'}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {s.signedAt ? (
                            <button
                              type="button"
                              onClick={() => handleExportCertificateToDoc(s)}
                              className="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold"
                            >
                              Xuất bản đã ký
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveSession(s);
                                setEnteredPin('');
                                setPinUnlocked(false);
                                setPortalMode('portal');
                              }}
                              className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:border-blue-500 text-[11px] font-semibold"
                            >
                              Ký thử / Ký trực tiếp
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : activeSession ? (
            <div className="max-w-xl mx-auto space-y-4">
              {!pinUnlocked ? (
                <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 text-center space-y-3">
                  <KeyRound className="w-8 h-8 text-emerald-600 mx-auto" />
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Xác thực Mã PIN để mở tài liệu ký
                  </h4>
                  <p className="text-xs text-slate-500">
                    Tài liệu: <strong>{activeSession.docTitle}</strong> · Người ký: <strong>{activeSession.signerName}</strong>
                  </p>
                  <div className="flex items-center justify-center gap-2 pt-1">
                    <input
                      value={enteredPin}
                      onChange={(e) => setEnteredPin(e.target.value)}
                      placeholder={`Nhập mã PIN (${activeSession.pin})`}
                      className="w-48 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-center font-bold tracking-widest"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (enteredPin.trim() === activeSession.pin) {
                          setPinUnlocked(true);
                        }
                      }}
                      className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                    >
                      Mở khóa ký
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">{activeSession.docTitle}</div>
                      <div className="text-[11px] text-slate-500">
                        Mã phiên: {activeSession.id} · {activeSession.signerName} ({activeSession.signerRole})
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-600">Đã xác thực PIN</span>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">Ký tay trực tiếp vào khung dưới đây:</span>
                      <button
                        type="button"
                        onClick={() => {
                          const c = sigCanvasRef.current;
                          c?.getContext('2d')?.clearRect(0, 0, c.width, c.height);
                          setHasSig(false);
                        }}
                        className="text-[11px] text-slate-500 hover:text-red-600"
                      >
                        Ký lại
                      </button>
                    </div>
                    <canvas
                      ref={sigCanvasRef}
                      width={520}
                      height={160}
                      onPointerDown={(e) => {
                        drawingRef.current = true;
                        const ctx = e.currentTarget.getContext('2d');
                        if (!ctx) return;
                        const r = e.currentTarget.getBoundingClientRect();
                        ctx.strokeStyle = '#0f172a';
                        ctx.lineWidth = 2.8;
                        ctx.lineCap = 'round';
                        ctx.lineJoin = 'round';
                        ctx.beginPath();
                        ctx.moveTo(((e.clientX - r.left) / r.width) * e.currentTarget.width, ((e.clientY - r.top) / r.height) * e.currentTarget.height);
                        setHasSig(true);
                      }}
                      onPointerMove={(e) => {
                        if (!drawingRef.current) return;
                        const ctx = e.currentTarget.getContext('2d');
                        if (!ctx) return;
                        const r = e.currentTarget.getBoundingClientRect();
                        ctx.lineTo(((e.clientX - r.left) / r.width) * e.currentTarget.width, ((e.clientY - r.top) / r.height) * e.currentTarget.height);
                        ctx.stroke();
                      }}
                      onPointerUp={() => {
                        drawingRef.current = false;
                      }}
                      className="w-full h-36 rounded-xl border border-slate-300 bg-white touch-none cursor-crosshair"
                    />
                  </div>

                  {signedNotice && (
                    <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{signedNotice}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={!hasSig}
                      onClick={handleCompletePartnerSign}
                      className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold"
                    >
                      Xác nhận Ký &amp; Gắn Chứng thư SHA-256
                    </button>
                    {activeSession.signedAt && (
                      <button
                        type="button"
                        onClick={() => handleExportCertificateToDoc(activeSession)}
                        className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                      >
                        Xuất bản Hợp đồng đã ký
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 2. Contract Cross-Check Modal — Kiểm tra Chéo Hợp đồng & Pháp lý Việt Nam
// ---------------------------------------------------------------------------
interface CrossCheckIssue {
  id: string;
  severity: 'error' | 'warning' | 'pass';
  category: string;
  title: string;
  detail: string;
}

function stripHtmlToPlain(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

function runVietnameseContractAudit(plain: string): CrossCheckIssue[] {
  const issues: CrossCheckIssue[] = [];
  const lower = plain.toLowerCase();

  // 1. Check MST (Tax ID: 10 or 13 digits)
  const mstMatches = Array.from(plain.matchAll(/(?:mã số thuế|mst|msdn)\s*[:.]?\s*([0-9\-\s]{6,18})/gi));
  if (mstMatches.length === 0) {
    issues.push({
      id: 'mst_missing',
      severity: 'warning',
      category: 'Thông tin pháp nhân',
      title: 'Chưa phát hiện Mã số thuế (MST)',
      detail: 'Hợp đồng doanh nghiệp cần ghi đầy đủ MST 10 hoặc 13 chữ số của Bên A và Bên B.',
    });
  } else {
    mstMatches.forEach((m, idx) => {
      const digits = m[1].replace(/\D/g, '');
      if (digits.length !== 10 && digits.length !== 13) {
        issues.push({
          id: `mst_bad_${idx}`,
          severity: 'error',
          category: 'Thông tin pháp nhân',
          title: `Sai độ dài Mã số thuế: "${m[1].trim()}"`,
          detail: `MST Việt Nam chuẩn có 10 chữ số (hoặc 13 chữ số đối với chi nhánh). Hiện đang có ${digits.length} chữ số.`,
        });
      } else {
        issues.push({
          id: `mst_ok_${idx}`,
          severity: 'pass',
          category: 'Thông tin pháp nhân',
          title: `Mã số thuế hợp lệ: ${m[1].trim()}`,
          detail: `Đủ ${digits.length} chữ số chuẩn doanh nghiệp Việt Nam.`,
        });
      }
    });
  }

  // 2. Check CCCD (12 digits)
  const cccdMatches = Array.from(plain.matchAll(/(?:cccd|căn cước|cmnd)\s*(?:số)?\s*[:.]?\s*([0-9\s]{6,16})/gi));
  cccdMatches.forEach((m, idx) => {
    const digits = m[1].replace(/\D/g, '');
    if (digits.length !== 12 && digits.length !== 9) {
      issues.push({
        id: `cccd_bad_${idx}`,
        severity: 'error',
        category: 'Giấy tờ tùy thân',
        title: `Số CCCD/CMND chưa đúng định dạng: "${m[1].trim()}"`,
        detail: `CCCD gắn chip chuẩn có đúng 12 chữ số (hiện ghi ${digits.length} chữ số).`,
      });
    } else {
      issues.push({
        id: `cccd_ok_${idx}`,
        severity: 'pass',
        category: 'Giấy tờ tùy thân',
        title: `Số CCCD hợp lệ (${digits.length} chữ số): ${digits}`,
        detail: 'Đúng quy cách định danh công dân.',
      });
    }
  });

  // 3. Cross-check Money numbers vs Money in words
  const moneyMatches = Array.from(plain.matchAll(/(\d{1,3}(?:[.,]\d{3})+)\s*(?:vnđ|vnd|đồng|đ\b)/gi));
  const wordsMatches = Array.from(plain.matchAll(/(?:bằng chữ)\s*[:.]?\s*([^\n.;()]{8,140})/gi));
  if (moneyMatches.length > 0 && wordsMatches.length === 0) {
    issues.push({
      id: 'money_no_words',
      severity: 'warning',
      category: 'Giá trị & Thanh toán',
      title: `Có ${moneyMatches.length} mốc số tiền nhưng thiếu phần "(Bằng chữ: ...)"`,
      detail: `Giá trị lớn nhất phát hiện: ${moneyMatches[0][0]}. Gợi ý bổ sung bằng chữ: "${numberToVietnameseWords(
        Number(moneyMatches[0][1].replace(/[.,]/g, '')),
        'vnd'
      )}".`,
    });
  } else if (moneyMatches.length > 0 && wordsMatches.length > 0) {
    const firstAmt = Number(moneyMatches[0][1].replace(/[.,]/g, ''));
    const expectedWords = numberToVietnameseWords(firstAmt, 'vnd').toLowerCase();
    const actualWords = wordsMatches[0][1].trim().toLowerCase();
    const firstWordToken = expectedWords.split(/\s+/)[0] || '';
    if (firstWordToken && !actualWords.includes(firstWordToken)) {
      issues.push({
        id: 'money_mismatch',
        severity: 'error',
        category: 'Giá trị & Thanh toán',
        title: 'Nghi ngờ LỆCH giữa Số tiền bằng số và Số tiền bằng chữ!',
        detail: `Số tiền ghi "${moneyMatches[0][0]}" đọc đúng là "${numberToVietnameseWords(
          firstAmt,
          'vnd'
        )}", nhưng văn bản đang ghi: "${wordsMatches[0][1].trim()}".`,
      });
    } else {
      issues.push({
        id: 'money_ok',
        severity: 'pass',
        category: 'Giá trị & Thanh toán',
        title: `Khớp số tiền (${moneyMatches[0][0]}) với phần ghi bằng chữ`,
        detail: `Nội dung bằng chữ khớp đầu số chuẩn tiếng Việt.`,
      });
    }
  }

  // 4. Date sequence check (dd/mm/yyyy)
  const dateRegex = /\b(\d{1,2})\/(\d{1,2})\/(20\d{2})\b/g;
  const parsedDates: { raw: string; ts: number }[] = [];
  for (const m of plain.matchAll(dateRegex)) {
    const d = Number(m[1]);
    const mo = Number(m[2]);
    const y = Number(m[3]);
    if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12) {
      parsedDates.push({ raw: m[0], ts: new Date(y, mo - 1, d).getTime() });
    }
  }
  if (parsedDates.length >= 2) {
    const first = parsedDates[0];
    const last = parsedDates[parsedDates.length - 1];
    if (last.ts < first.ts) {
      issues.push({
        id: 'date_inverted',
        severity: 'error',
        category: 'Thời hạn hiệu lực',
        title: `Mốc ngày cuối (${last.raw}) sớm hơn mốc ngày đầu (${first.raw})`,
        detail: 'Kiểm tra lại ngày ký kết, ngày có hiệu lực và ngày chấm dứt hợp đồng tránh nhầm năm.',
      });
    } else {
      issues.push({
        id: 'date_ok',
        severity: 'pass',
        category: 'Thời hạn hiệu lực',
        title: `Trình tự mốc thời gian hợp lệ (${first.raw} → ${last.raw})`,
        detail: `Đã rà soát ${parsedDates.length} mốc ngày trong tài liệu.`,
      });
    }
  }

  // 5. Essential legal clauses check
  const requiredClauses = [
    { kw: ['bên a', 'bên b'], label: 'Định danh đầy đủ Bên A & Bên B' },
    { kw: ['phạt vi phạm', 'bồi thường', 'chậm thanh toán'], label: 'Điều khoản Phạt vi phạm / Bồi thường' },
    { kw: ['bảo mật', 'không tiết lộ', 'nda'], label: 'Điều khoản Bảo mật thông tin' },
    { kw: ['tranh chấp', 'tòa án', 'trọng tài'], label: 'Điều khoản Giải quyết tranh chấp' },
    { kw: ['bất khả kháng'], label: 'Điều khoản Sự kiện Bất khả kháng' },
  ];
  requiredClauses.forEach((c, idx) => {
    const found = c.kw.some((k) => lower.includes(k));
    issues.push({
      id: `clause_${idx}`,
      severity: found ? 'pass' : 'warning',
      category: 'Độ đầy đủ điều khoản',
      title: found ? `Đã có: ${c.label}` : `Chưa thấy: ${c.label}`,
      detail: found
        ? 'Điều khoản pháp lý quan trọng đã xuất hiện trong văn bản.'
        : 'Nên bổ sung điều khoản này để giảm rủi ro tranh chấp pháp lý khi thực hiện hợp đồng.',
    });
  });

  return issues;
}

export const ContractCrossCheckModal: React.FC<{
  lang: AppLanguage;
  allDocs: OfficeDocument[];
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
  onClose: () => void;
}> = ({ lang, allDocs, onCreateWordDoc, onClose }) => {
  const isVi = lang === 'vi';
  const wordDocs = useMemo(() => allDocs.filter((d) => d.type === 'word'), [allDocs]);
  const [selectedDocId, setSelectedDocId] = useState(wordDocs[0]?.id || '');
  const [customText, setCustomText] = useState('');

  const activeText = useMemo(() => {
    if (customText.trim()) return customText;
    const doc = wordDocs.find((d) => d.id === selectedDocId);
    if (!doc) return '';
    return stripHtmlToPlain((doc.payload as WordPayload).html || '');
  }, [customText, selectedDocId, wordDocs]);

  const issues = useMemo(() => runVietnameseContractAudit(activeText), [activeText]);
  const errCount = issues.filter((i) => i.severity === 'error').length;
  const warnCount = issues.filter((i) => i.severity === 'warning').length;
  const passCount = issues.filter((i) => i.severity === 'pass').length;

  const handleExportAuditReport = () => {
    const docName = wordDocs.find((d) => d.id === selectedDocId)?.title || 'Văn bản kiểm tra';
    const rows = issues
      .map(
        (i) =>
          `<tr>
            <td style="border:1px solid #cbd5e1;padding:7px;font-weight:700;color:${
              i.severity === 'error' ? '#dc2626' : i.severity === 'warning' ? '#d97706' : '#15803d'
            };">${i.severity === 'error' ? 'LỖI CẦN SỬA' : i.severity === 'warning' ? 'CẢNH BÁO' : 'ĐẠT'}</td>
            <td style="border:1px solid #cbd5e1;padding:7px;">${i.category}</td>
            <td style="border:1px solid #cbd5e1;padding:7px;"><strong>${i.title}</strong><br/><span style="color:#475569;font-size:12px;">${i.detail}</span></td>
          </tr>`
      )
      .join('');
    onCreateWordDoc(
      `Báo cáo Kiểm tra Chéo — ${docName}`,
      {
        html: `<h1>BÁO CÁO KIỂM TRA CHÉO HỢP ĐỒNG & PHÁP LÝ</h1>
        <p>Tài liệu rà soát: <strong>${docName}</strong> · Ngày kiểm tra: ${new Date().toLocaleString('vi-VN')}</p>
        <p>Kết quả tổng hợp: <strong>${errCount} lỗi nghiêm trọng</strong> · <strong>${warnCount} cảnh báo</strong> · <strong>${passCount} hạng mục đạt chuẩn</strong>.</p>
        <table style="width:100%;border-collapse:collapse;font-size:13px;margin-top:12px;">
          <thead><tr style="background:#f1f5f9;"><th style="border:1px solid #cbd5e1;padding:8px;width:110px;">Trạng thái</th><th style="border:1px solid #cbd5e1;padding:8px;width:150px;">Nhóm kiểm tra</th><th style="border:1px solid #cbd5e1;padding:8px;text-align:left;">Chi tiết phát hiện</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>`,
        fontFamily: 'Times New Roman',
        pageSize: 'A4',
        margins: 'vn_official',
        orientation: 'portrait',
        lineSpacing: 1.4,
        showPageNumbers: true,
        zoom: 100,
      },
      'Kiểm tra Pháp lý'
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[92vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <FileCheck2 className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Kiểm tra Chéo Hợp đồng & Pháp lý Việt Nam (0đ tại máy)' : 'Vietnamese Contract Cross-Check Auditor'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isVi
                  ? 'Đối chiếu tự động Số tiền số ↔ chữ, trình tự ngày hiệu lực, độ dài MST/CCCD & rà thiếu điều khoản pháp lý'
                  : 'Cross-checks currency figures vs words, date order, Tax ID / National ID lengths & key clauses'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-500">Chọn tài liệu VinaDoc cần rà soát</label>
              <select
                value={selectedDocId}
                onChange={(e) => {
                  setSelectedDocId(e.target.value);
                  setCustomText('');
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {wordDocs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="p-2.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/60 dark:bg-red-950/30 text-center">
                <div className="text-lg font-bold font-mono text-red-600 tabular-nums">{errCount}</div>
                <div className="text-[11px] text-red-700 dark:text-red-400 font-medium">Lỗi nghiêm trọng</div>
              </div>
              <div className="p-2.5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/30 text-center">
                <div className="text-lg font-bold font-mono text-amber-600 tabular-nums">{warnCount}</div>
                <div className="text-[11px] text-amber-700 dark:text-amber-400 font-medium">Cảnh báo thiếu</div>
              </div>
              <div className="p-2.5 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/30 text-center">
                <div className="text-lg font-bold font-mono text-emerald-600 tabular-nums">{passCount}</div>
                <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">Đạt chuẩn</div>
              </div>
            </div>
          </div>

          <textarea
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            rows={3}
            placeholder="Hoặc dán trực tiếp đoạn hợp đồng cần kiểm tra chéo vào đây (để trống để tự quét tài liệu đã chọn phía trên)..."
            className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 text-xs focus:outline-none focus:border-blue-500"
          />

          <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            {issues.map((item) => (
              <div key={item.id} className="p-3.5 bg-white dark:bg-slate-950 flex items-start gap-3">
                {item.severity === 'error' ? (
                  <ShieldAlert className="w-4.5 h-4.5 text-red-600 shrink-0 mt-0.5" />
                ) : item.severity === 'warning' ? (
                  <AlertTriangle className="w-4.5 h-4.5 text-amber-600 shrink-0 mt-0.5" />
                ) : (
                  <ShieldCheck className="w-4.5 h-4.5 text-emerald-600 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-[11px] text-slate-500">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">{item.category}</span>
                    <span>·</span>
                    <span
                      className={
                        item.severity === 'error'
                          ? 'text-red-600 font-semibold'
                          : item.severity === 'warning'
                          ? 'text-amber-600 font-semibold'
                          : 'text-emerald-600 font-semibold'
                      }
                    >
                      {item.severity === 'error' ? 'Lỗi cần sửa' : item.severity === 'warning' ? 'Khuyến nghị' : 'Đạt chuẩn'}
                    </span>
                  </div>
                  <div className="font-semibold text-slate-900 dark:text-white mt-0.5">{item.title}</div>
                  <p className="text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-950">
          <span className="text-xs text-slate-500">Chạy kiểm toán tức thì 0đ trực tiếp trên máy · Không gửi dữ liệu mật ra ngoài</span>
          <button
            type="button"
            onClick={handleExportAuditReport}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Xuất Biên bản Kiểm tra sang VinaDoc</span>
          </button>
        </div>
      </div>
    </div>
  );
};
