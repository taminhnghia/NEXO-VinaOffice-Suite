import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Clock,
  FileText,
  Inbox,
  Link2,
  Mail,
  MessageSquarePlus,
  Paperclip,
  Plus,
  Reply,
  Search,
  Send,
  ShieldCheck,
  Star,
  Tag,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';

interface VinaMailAccount {
  id: string;
  scope: 'personal' | 'organizational' | 'shared_department';
  department?: string;
  provider: 'gmail_oauth' | 'microsoft_graph' | 'imap_smtp' | 'demo_local';
  emailAddress: string;
  displayName: string;
  status: string;
  isSynthetic: boolean;
}

interface VinaMailMessage {
  id: string;
  accountId: string;
  threadId: string;
  folder: 'inbox' | 'sent' | 'drafts' | 'archive' | 'spam' | 'trash' | 'scheduled';
  direction: 'inbound' | 'outbound' | 'draft';
  senderAddress: string;
  senderName: string;
  toAddresses: string[];
  ccAddresses: string[];
  subject: string;
  bodyText: string;
  snippet: string;
  labels: string[];
  attachments: Array<{ id: string; filename: string; mimeType: string; sizeBytes: number }>;
  isRead: boolean;
  isStarred: boolean;
  assignedTo?: string;
  internalNotes: Array<{ id: string; authorName: string; text: string; createdAt: string }>;
  linkedEntityType?: string;
  linkedEntityId?: string;
  scheduledSendAt?: string;
  isSynthetic: boolean;
  createdAt: string;
}

const FOLDER_ITEMS = [
  { id: 'inbox', labelVi: 'Hộp thư đến', icon: Inbox },
  { id: 'sent', labelVi: 'Đã gửi', icon: Send },
  { id: 'drafts', labelVi: 'Bản nháp', icon: FileText },
  { id: 'scheduled', labelVi: 'Hẹn giờ gửi', icon: Clock },
  { id: 'archive', labelVi: 'Lưu trữ', icon: Archive },
  { id: 'trash', labelVi: 'Thùng rác', icon: Trash2 },
] as const;

export function VinaMailCenter({ tenantId }: { tenantId?: string }) {
  const [loading, setLoading] = useState(true);
  const [accounts, setAccounts] = useState<VinaMailAccount[]>([]);
  const [messages, setMessages] = useState<VinaMailMessage[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string>('all');
  const [activeFolder, setActiveFolder] = useState<string>('inbox');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [showCompose, setShowCompose] = useState(false);
  const [noteInput, setNoteInput] = useState('');
  const [linkEntityType, setLinkEntityType] = useState('lead');
  const [linkEntityId, setLinkEntityId] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [composeForm, setComposeForm] = useState({
    accountId: '',
    to: '',
    cc: '',
    subject: '',
    bodyText: '',
    mode: 'send' as 'send' | 'draft' | 'schedule',
    scheduledSendAt: '',
  });

  const headers = useMemo(() => {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (tenantId) h['x-tenant-id'] = tenantId;
    return h;
  }, [tenantId]);

  const loadBootstrap = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v2/vinamail/bootstrap', { credentials: 'include', headers });
      if (!res.ok) {
        setError('Không thể tải dữ liệu VinaMail (kiểm tra đăng nhập và quyền truy cập).');
        setLoading(false);
        return;
      }
      const data = await res.json();
      setAccounts(Array.isArray(data.accounts) ? data.accounts : []);
      setMessages(Array.isArray(data.messages) ? data.messages : []);
      if (data.accounts?.[0]?.id) {
        setComposeForm((prev) => ({ ...prev, accountId: prev.accountId || data.accounts[0].id }));
      }
      if (data.messages?.[0]?.id) {
        setSelectedId((prev) => prev || data.messages[0].id);
      }
    } catch {
      setError('Lỗi kết nối khi tải VinaMail.');
    } finally {
      setLoading(false);
    }
  }, [headers]);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  const filteredMessages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return messages.filter((m) => {
      if (selectedAccountId !== 'all' && m.accountId !== selectedAccountId) return false;
      if (m.folder !== activeFolder) return false;
      if (!q) return true;
      return (
        m.subject.toLowerCase().includes(q) ||
        m.senderName.toLowerCase().includes(q) ||
        m.senderAddress.toLowerCase().includes(q) ||
        m.snippet.toLowerCase().includes(q) ||
        m.labels.some((l) => l.toLowerCase().includes(q))
      );
    });
  }, [messages, selectedAccountId, activeFolder, search]);

  const activeMessage = useMemo(
    () => messages.find((m) => m.id === selectedId) || filteredMessages[0] || null,
    [messages, selectedId, filteredMessages]
  );

  const patchMessage = async (id: string, body: Record<string, unknown>) => {
    try {
      const res = await fetch(`/api/v2/vinamail/messages/${id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers,
        body: JSON.stringify(body),
      });
      if (!res.ok) return;
      const data = await res.json();
      setMessages((prev) => prev.map((m) => (m.id === id ? data.message : m)));
    } catch {
      setError('Không thể cập nhật email.');
    }
  };

  const handleComposeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setError(null);
    const toList = composeForm.to.split(',').map((s) => s.trim()).filter(Boolean);
    const ccList = composeForm.cc.split(',').map((s) => s.trim()).filter(Boolean);
    try {
      const res = await fetch('/api/v2/vinamail/messages', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          accountId: composeForm.accountId || accounts[0]?.id,
          toAddresses: toList,
          ccAddresses: ccList,
          subject: composeForm.subject,
          bodyText: composeForm.bodyText,
          mode: composeForm.mode,
          scheduledSendAt: composeForm.mode === 'schedule' ? composeForm.scheduledSendAt : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Không thể gửi email.');
        return;
      }
      setMessages((prev) => [data.message, ...prev]);
      setSelectedId(data.message.id);
      setActiveFolder(data.message.folder);
      setShowCompose(false);
      setComposeForm((prev) => ({ ...prev, to: '', cc: '', subject: '', bodyText: '' }));
      setNotice(data.deliveryNoticeVi || 'Đã lưu/gửi email thành công.');
    } catch {
      setError('Lỗi mạng khi gửi email.');
    }
  };

  return (
    <section
      aria-label="VinaMail — Trung tâm Email Đa Tài Khoản"
      className="flex flex-col h-[calc(100vh-8rem)] min-h-[540px] bg-white border border-slate-200 rounded-xl overflow-hidden text-slate-800"
    >
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-slate-200 bg-slate-50">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-teal-700 text-white flex items-center justify-center shrink-0">
            <Mail className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900 truncate">VinaMail — Email Doanh Nghiệp</h2>
            <p className="text-[11px] text-slate-500 truncate">
              Đa tài khoản • Cách ly cá nhân/phòng ban • Kết nối OAuth tắt cho đến khi cấu hình
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative hidden sm:block">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm email, nhãn, người gửi..."
              className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg w-56 focus:outline-none focus:ring-2 focus:ring-teal-600/30"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowCompose(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-teal-700 text-white rounded-lg hover:bg-teal-800"
          >
            <Plus className="w-3.5 h-3.5" /> Soạn thư
          </button>
        </div>
      </header>

      {(error || notice) && (
        <div
          className={`px-4 py-1.5 text-xs flex items-center justify-between border-b ${
            error ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'
          }`}
        >
          <span>{error || notice}</span>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setNotice(null);
            }}
            className="p-0.5 hover:opacity-70"
            aria-label="Đóng thông báo"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 3-Pane Desktop Layout */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-[220px_300px_1fr] min-h-0">
        {/* Accounts & Folders */}
        <aside className="border-r border-slate-200 bg-slate-50/60 p-3 overflow-y-auto space-y-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 px-2 mb-1.5">Thư mục</p>
            <nav className="space-y-0.5">
              {FOLDER_ITEMS.map(({ id, labelVi, icon: Icon }) => {
                const count = messages.filter((m) => m.folder === id && (selectedAccountId === 'all' || m.accountId === selectedAccountId)).length;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveFolder(id)}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition ${
                      activeFolder === id
                        ? 'bg-teal-50 text-teal-800 font-medium'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Icon className="w-3.5 h-3.5" /> {labelVi}
                    </span>
                    <span className="text-[11px] tabular-nums text-slate-400">{count}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 px-2 mb-1.5">Hộp thư</p>
            <button
              type="button"
              onClick={() => setSelectedAccountId('all')}
              className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs mb-1 ${
                selectedAccountId === 'all' ? 'bg-slate-900 text-white font-medium' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Hộp thư hợp nhất ({accounts.length})
            </button>
            <div className="space-y-1">
              {accounts.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => setSelectedAccountId(acc.id)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg border text-xs transition ${
                    selectedAccountId === acc.id
                      ? 'bg-white border-teal-500 text-slate-900'
                      : 'bg-white/60 border-slate-200 text-slate-600 hover:bg-white'
                  }`}
                >
                  <div className="font-medium truncate">{acc.displayName}</div>
                  <div className="text-[10px] text-slate-400 truncate">{acc.emailAddress}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-[11px] text-slate-500 space-y-1">
            <div className="flex items-center gap-1.5 font-medium text-slate-700">
              <ShieldCheck className="w-3.5 h-3.5 text-teal-700" /> Bảo mật kết nối
            </div>
            <p>Gmail OAuth, Microsoft Graph và SMTP đang tắt cho tới khi cấu hình biến môi trường máy chủ.</p>
          </div>
        </aside>

        {/* Thread List */}
        <div className="border-r border-slate-200 overflow-y-auto divide-y divide-slate-100">
          {loading ? (
            <div className="p-6 text-xs text-slate-400 text-center">Đang tải hộp thư...</div>
          ) : filteredMessages.length === 0 ? (
            <div className="p-6 text-xs text-slate-400 text-center">Không có email nào trong thư mục này.</div>
          ) : (
            filteredMessages.map((msg) => (
              <button
                key={msg.id}
                type="button"
                onClick={() => {
                  setSelectedId(msg.id);
                  if (!msg.isRead) patchMessage(msg.id, { isRead: true });
                }}
                className={`w-full text-left px-3.5 py-3 hover:bg-slate-50 transition ${
                  activeMessage?.id === msg.id ? 'bg-teal-50/50 border-l-2 border-l-teal-700' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  <span className={`text-xs truncate ${msg.isRead ? 'text-slate-600' : 'font-semibold text-slate-900'}`}>
                    {msg.senderName}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {msg.isStarred && <Star className="w-3 h-3 text-amber-500 fill-amber-400" />}
                    {msg.attachments.length > 0 && <Paperclip className="w-3 h-3 text-slate-400" />}
                  </div>
                </div>
                <div className={`text-xs truncate ${msg.isRead ? 'text-slate-700' : 'font-medium text-slate-900'}`}>
                  {msg.subject}
                </div>
                <div className="text-[11px] text-slate-400 truncate mt-0.5">{msg.snippet}</div>
                {msg.labels.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {msg.labels.slice(0, 3).map((lb) => (
                      <span key={lb} className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] rounded bg-slate-100 text-slate-600">
                        <Tag className="w-2.5 h-2.5" /> {lb}
                      </span>
                    ))}
                  </div>
                )}
              </button>
            ))
          )}
        </div>

        {/* Message Reader & Collaboration */}
        <div className="overflow-y-auto p-5 flex flex-col gap-4">
          {!activeMessage ? (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
              Chọn một email để xem nội dung và ghi chú nội bộ.
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-semibold text-slate-900">{activeMessage.subject}</h3>
                    {activeMessage.isSynthetic && (
                      <span className="px-2 py-0.5 text-[10px] font-medium rounded bg-amber-50 text-amber-700 border border-amber-200">
                        Dữ liệu mẫu DEMO
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Từ: <strong className="text-slate-700">{activeMessage.senderName}</strong> ({activeMessage.senderAddress})
                    {' → '}
                    {activeMessage.toAddresses.join(', ') || '—'}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    title="Đánh dấu sao"
                    onClick={() => patchMessage(activeMessage.id, { isStarred: !activeMessage.isStarred })}
                    className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50"
                  >
                    <Star className={`w-3.5 h-3.5 ${activeMessage.isStarred ? 'text-amber-500 fill-amber-400' : 'text-slate-400'}`} />
                  </button>
                  <button
                    type="button"
                    title="Trả lời"
                    onClick={() => {
                      setComposeForm({
                        accountId: activeMessage.accountId,
                        to: activeMessage.senderAddress,
                        cc: '',
                        subject: `Re: ${activeMessage.subject.replace(/^Re:\s*/i, '')}`,
                        bodyText: `\n\n--- Thư gốc ---\n${activeMessage.bodyText}`,
                        mode: 'send',
                        scheduledSendAt: '',
                      });
                      setShowCompose(true);
                    }}
                    className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50"
                  >
                    <Reply className="w-3.5 h-3.5 text-slate-600" />
                  </button>
                  <button
                    type="button"
                    title="Lưu trữ"
                    onClick={() => patchMessage(activeMessage.id, { folder: 'archive' })}
                    className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50"
                  >
                    <Archive className="w-3.5 h-3.5 text-slate-600" />
                  </button>
                  <button
                    type="button"
                    title="Chuyển thùng rác"
                    onClick={() => patchMessage(activeMessage.id, { folder: 'trash' })}
                    className="p-1.5 rounded-lg border border-slate-200 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 bg-slate-50/50 border border-slate-200 rounded-xl p-4">
                {activeMessage.bodyText}
              </div>

              {activeMessage.attachments.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {activeMessage.attachments.map((att) => (
                    <div
                      key={att.id}
                      className="inline-flex items-center gap-2 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                    >
                      <Paperclip className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-medium text-slate-700">{att.filename}</span>
                      <span className="text-slate-400 tabular-nums">{Math.round(att.sizeBytes / 1024)} KB</span>
                    </div>
                  ))}
                </div>
              )}

              {/* CRM / ERP Entity Link & Assignment */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                <div className="p-3 rounded-xl border border-slate-200 bg-white space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Link2 className="w-3.5 h-3.5 text-teal-700" /> Liên kết chứng từ ERP
                  </div>
                  {activeMessage.linkedEntityType && (
                    <div className="text-xs text-teal-800 bg-teal-50 px-2.5 py-1 rounded border border-teal-100">
                      Đang liên kết: <strong>{activeMessage.linkedEntityType}</strong> #{activeMessage.linkedEntityId}
                    </div>
                  )}
                  <div className="flex gap-1.5">
                    <select
                      value={linkEntityType}
                      onChange={(e) => setLinkEntityType(e.target.value)}
                      className="text-xs border border-slate-200 rounded-lg px-2 py-1 bg-white"
                    >
                      <option value="lead">CRM / Lead</option>
                      <option value="order">Đơn hàng</option>
                      <option value="quotation">Báo giá</option>
                      <option value="invoice">Hóa đơn</option>
                      <option value="task">Công việc</option>
                      <option value="project">Dự án</option>
                    </select>
                    <input
                      type="text"
                      value={linkEntityId}
                      onChange={(e) => setLinkEntityId(e.target.value)}
                      placeholder="Mã bản ghi..."
                      className="flex-1 text-xs border border-slate-200 rounded-lg px-2 py-1"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!linkEntityId.trim()) return;
                        patchMessage(activeMessage.id, { linkedEntityType: linkEntityType, linkedEntityId: linkEntityId.trim() });
                        setLinkEntityId('');
                      }}
                      className="px-2.5 py-1 text-xs font-medium bg-slate-900 text-white rounded-lg"
                    >
                      Gắn
                    </button>
                  </div>
                </div>

                <div className="p-3 rounded-xl border border-slate-200 bg-white space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <MessageSquarePlus className="w-3.5 h-3.5 text-teal-700" /> Ghi chú nội bộ
                    {activeMessage.assignedTo && (
                      <span className="ml-auto inline-flex items-center gap-1 text-[10px] font-normal text-slate-500">
                        <UserCheck className="w-3 h-3" /> {activeMessage.assignedTo}
                      </span>
                    )}
                  </div>
                  <div className="space-y-1.5 max-h-24 overflow-y-auto">
                    {activeMessage.internalNotes.map((n) => (
                      <div key={n.id} className="text-[11px] bg-slate-50 border border-slate-100 rounded px-2 py-1">
                        <span className="font-medium text-slate-700">{n.authorName}:</span> {n.text}
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder="Thêm ghi chú nội bộ..."
                      className="flex-1 text-xs border border-slate-200 rounded-lg px-2 py-1"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!noteInput.trim()) return;
                        patchMessage(activeMessage.id, { addInternalNote: noteInput.trim() });
                        setNoteInput('');
                      }}
                      className="px-2.5 py-1 text-xs font-medium bg-teal-700 text-white rounded-lg"
                    >
                      Lưu
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Compose Dialog */}
      {showCompose && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Soạn email mới"
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleComposeSubmit}
            className="w-full max-w-xl bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-semibold text-slate-900">Soạn email mới</h3>
              <button type="button" onClick={() => setShowCompose(false)} className="p-1 text-slate-500 hover:text-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-600 mb-1">Từ hộp thư</label>
                <select
                  value={composeForm.accountId}
                  onChange={(e) => setComposeForm((p) => ({ ...p, accountId: e.target.value }))}
                  className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.displayName} ({a.emailAddress})</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={composeForm.to}
                  onChange={(e) => setComposeForm((p) => ({ ...p, to: e.target.value }))}
                  placeholder="Người nhận (cách nhau bằng dấu phẩy)"
                  className="border border-slate-200 rounded-lg px-2.5 py-1.5"
                />
                <input
                  type="text"
                  value={composeForm.cc}
                  onChange={(e) => setComposeForm((p) => ({ ...p, cc: e.target.value }))}
                  placeholder="CC (tùy chọn)"
                  className="border border-slate-200 rounded-lg px-2.5 py-1.5"
                />
              </div>
              <input
                type="text"
                value={composeForm.subject}
                onChange={(e) => setComposeForm((p) => ({ ...p, subject: e.target.value }))}
                placeholder="Tiêu đề"
                className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5"
              />
              <textarea
                rows={6}
                value={composeForm.bodyText}
                onChange={(e) => setComposeForm((p) => ({ ...p, bodyText: e.target.value }))}
                placeholder="Nội dung email..."
                className="w-full border border-slate-200 rounded-lg px-2.5 py-2"
              />
              <div className="flex items-center gap-3 flex-wrap">
                <select
                  value={composeForm.mode}
                  onChange={(e) => setComposeForm((p) => ({ ...p, mode: e.target.value as 'send' | 'draft' | 'schedule' }))}
                  className="border border-slate-200 rounded-lg px-2.5 py-1.5"
                >
                  <option value="send">Gửi ngay</option>
                  <option value="draft">Lưu nháp</option>
                  <option value="schedule">Hẹn giờ gửi</option>
                </select>
                {composeForm.mode === 'schedule' && (
                  <input
                    type="datetime-local"
                    value={composeForm.scheduledSendAt}
                    onChange={(e) => setComposeForm((p) => ({ ...p, scheduledSendAt: e.target.value }))}
                    className="border border-slate-200 rounded-lg px-2.5 py-1.5"
                  />
                )}
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-slate-200 bg-slate-50">
              <button
                type="button"
                onClick={() => setShowCompose(false)}
                className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 text-xs font-medium bg-teal-700 text-white rounded-lg hover:bg-teal-800"
              >
                {composeForm.mode === 'draft' ? 'Lưu bản nháp' : composeForm.mode === 'schedule' ? 'Đặt lịch gửi' : 'Gửi email'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
