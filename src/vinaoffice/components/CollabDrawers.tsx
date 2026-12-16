import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  History,
  Lock,
  MessageSquare,
  RotateCcw,
  Send,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  CollaboratorPresence,
  DocumentComment,
  DocumentVersion,
  OfficeDocument,
  ShareMode,
  TeamChatMessage,
} from '../types';
import { t } from '../i18n';

interface ShareModalProps {
  doc: OfficeDocument;
  lang: AppLanguage;
  onUpdateShare: (patch: Partial<Pick<OfficeDocument, 'shareMode' | 'collaboratorEmails' | 'confidential'>>) => void;
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({ doc, lang, onUpdateShare, onClose }) => {
  const [emailInput, setEmailInput] = useState('');
  const [copied, setCopied] = useState(false);

  const shareLink = `${window.location.origin}/?doc=${encodeURIComponent(doc.id)}`;

  const handleAddEmail = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = emailInput.trim().toLowerCase();
    if (!cleaned || !cleaned.includes('@')) return;
    if (doc.collaboratorEmails.includes(cleaned) || doc.collaboratorEmails.length >= 20) return;
    onUpdateShare({ collaboratorEmails: [...doc.collaboratorEmails, cleaned] });
    setEmailInput('');
  };

  const handleRemoveEmail = (email: string) => {
    onUpdateShare({
      collaboratorEmails: doc.collaboratorEmails.filter((e) => e !== email),
    });
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-600" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t(lang, 'shareModalTitle')}
            </h2>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 text-xs">
          {/* Invite Collaborators */}
          <form onSubmit={handleAddEmail} className="space-y-2">
            <label className="block font-medium text-slate-700 dark:text-slate-300">
              {lang === 'vi' ? 'Mời thành viên theo email (tối đa 20)' : 'Invite teammates by email (max 20)'}
            </label>
            <div className="flex gap-2">
              <input
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder={t(lang, 'inviteEmailPlaceholder')}
                className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="submit"
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{t(lang, 'addMember')}</span>
              </button>
            </div>
          </form>

          {doc.collaboratorEmails.length > 0 && (
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {doc.collaboratorEmails.map((em) => (
                <div
                  key={em}
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                >
                  <span className="text-slate-700 dark:text-slate-200">{em}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500">{lang === 'vi' ? 'Biên tập viên' : 'Editor'}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveEmail(em)}
                      className="text-slate-400 hover:text-red-500"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Link Access Policy */}
          <div className="space-y-2">
            <label className="block font-medium text-slate-700 dark:text-slate-300">
              {t(lang, 'shareAccessMode')}
            </label>
            <select
              value={doc.shareMode}
              onChange={(e) => onUpdateShare({ shareMode: e.target.value as ShareMode })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
            >
              <option value="private">{t(lang, 'sharePrivate')}</option>
              <option value="team_view">{t(lang, 'shareTeamView')}</option>
              <option value="team_edit">{t(lang, 'shareTeamEdit')}</option>
            </select>
          </div>

          {/* Enterprise Confidentiality Switch */}
          <label className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
              <div>
                <div className="font-medium text-slate-800 dark:text-slate-100">
                  {t(lang, 'confidentialToggle')}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {lang === 'vi'
                    ? 'Hiển thị dấu mật nội bộ và ghi nhật ký bảo mật doanh nghiệp'
                    : 'Displays confidential banner and tracks enterprise audit access'}
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={doc.confidential}
              onChange={(e) => onUpdateShare({ confidential: e.target.checked })}
              className="w-4 h-4 accent-blue-600"
            />
          </label>

          {/* Copy Link */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium text-slate-700 dark:text-slate-200"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? t(lang, 'linkCopied') : t(lang, 'copyLink')}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-medium"
            >
              {t(lang, 'close')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface CollabDrawerProps {
  tab: 'comments' | 'history' | 'chat';
  lang: AppLanguage;
  comments: DocumentComment[];
  versions: DocumentVersion[];
  collaborators: CollaboratorPresence[];
  chatMessages: TeamChatMessage[];
  wsConnected: boolean;
  onAddComment: (text: string) => void;
  onToggleComment: (id: string) => void;
  onDeleteComment: (id: string) => void;
  onSaveVersion: (label: string) => void;
  onRestoreVersion: (v: DocumentVersion) => void;
  onSendChat: (text: string) => void;
  onChangeTab: (tab: 'comments' | 'history' | 'chat') => void;
  onClose: () => void;
}

export const CollabDrawer: React.FC<CollabDrawerProps> = ({
  tab,
  lang,
  comments,
  versions,
  collaborators,
  chatMessages,
  wsConnected,
  onAddComment,
  onToggleComment,
  onDeleteComment,
  onSaveVersion,
  onRestoreVersion,
  onSendChat,
  onChangeTab,
  onClose,
}) => {
  const [commentInput, setCommentInput] = useState('');
  const [versionLabel, setVersionLabel] = useState('');
  const [chatInput, setChatInput] = useState('');

  return (
    <aside className="no-print w-full sm:w-88 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col shrink-0">
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
          {(
            [
              { id: 'comments', icon: MessageSquare, label: t(lang, 'comments') },
              { id: 'chat', icon: Users, label: t(lang, 'teamChat') },
              { id: 'history', icon: History, label: t(lang, 'history') },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeTab(item.id)}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                tab === item.id
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <item.icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          ))}
        </div>
        <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Comments Tab */}
      {tab === 'comments' && (
        <div className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {comments.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-8">
                {t(lang, 'noComments')}
              </p>
            ) : (
              comments.map((c) => (
                <div
                  key={c.id}
                  className={`p-3 rounded-lg border text-xs space-y-2 ${
                    c.resolved
                      ? 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 opacity-70'
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">{c.authorName}</span>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {new Date(c.createdAt).toLocaleTimeString(lang === 'vi' ? 'vi-VN' : 'en-US', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{c.text}</p>
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => onToggleComment(c.id)}
                      className="flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{c.resolved ? t(lang, 'reopen') : t(lang, 'resolve')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteComment(c.id)}
                      className="text-slate-400 hover:text-red-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!commentInput.trim()) return;
              onAddComment(commentInput.trim());
              setCommentInput('');
            }}
            className="p-3 border-t border-slate-200 dark:border-slate-800 flex gap-2"
          >
            <input
              value={commentInput}
              onChange={(e) => setCommentInput(e.target.value)}
              placeholder={t(lang, 'addCommentPlaceholder')}
              className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <button
              type="submit"
              className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Live Team Chat & Real-Time Presence Tab */}
      {tab === 'chat' && (
        <div className="flex flex-col flex-1 min-h-0">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {lang === 'vi' ? 'Thành viên đang trong tài liệu' : 'Active in this document'}
              </span>
              <span className="text-[11px] text-slate-500 tabular-nums">
                {wsConnected ? `${collaborators.length} ${t(lang, 'onlineNow')}` : lang === 'vi' ? 'Đang kết nối...' : 'Connecting...'}
              </span>
            </div>
            <div className="space-y-1.5">
              {collaborators.map((u) => (
                <div key={u.clientId} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-5 h-5 rounded-full text-[10px] font-bold text-white flex items-center justify-center shrink-0"
                      style={{ backgroundColor: u.color }}
                    >
                      {u.name.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="truncate font-medium text-slate-700 dark:text-slate-200">{u.name}</span>
                  </div>
                  {u.locationLabel && (
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[120px] font-mono">
                      {u.locationLabel}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
            {chatMessages.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-8">
                {t(lang, 'noChatMessages')}
              </p>
            ) : (
              chatMessages.map((m) => (
                <div key={m.id} className="text-xs space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold" style={{ color: m.senderColor }}>
                      {m.senderName}
                    </span>
                    <span className="text-[10px] text-slate-400 tabular-nums">
                      {new Date(m.timestamp).toLocaleTimeString(lang === 'vi' ? 'vi-VN' : 'en-US', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 px-3 py-2 rounded-lg">
                    {m.text}
                  </p>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!chatInput.trim()) return;
              onSendChat(chatInput.trim());
              setChatInput('');
            }}
            className="p-3 border-t border-slate-200 dark:border-slate-800 flex gap-2"
          >
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={t(lang, 'chatPlaceholder')}
              className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <button
              type="submit"
              className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Version History Tab */}
      {tab === 'history' && (
        <div className="flex flex-col flex-1 min-h-0">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const label =
                versionLabel.trim() ||
                `${lang === 'vi' ? 'Bản lưu' : 'Snapshot'} ${new Date().toLocaleTimeString('vi-VN', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}`;
              onSaveVersion(label);
              setVersionLabel('');
            }}
            className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2"
          >
            <input
              value={versionLabel}
              onChange={(e) => setVersionLabel(e.target.value)}
              placeholder={t(lang, 'snapshotLabelPlaceholder')}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              className="w-full py-2 px-3 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90"
            >
              {t(lang, 'saveSnapshot')}
            </button>
          </form>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {versions.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-8">
                {t(lang, 'noVersions')}
              </p>
            ) : (
              versions.map((v) => (
                <div
                  key={v.id}
                  className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 text-xs space-y-1.5"
                >
                  <div className="font-semibold text-slate-900 dark:text-slate-100">{v.label}</div>
                  <div className="flex items-center gap-2 text-[11px] text-slate-500">
                    <Clock className="w-3 h-3" />
                    <span>{new Date(v.createdAt).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US')}</span>
                    <span aria-hidden="true">·</span>
                    <span>{v.authorName}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRestoreVersion(v)}
                    className="mt-1 inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-medium hover:underline"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{t(lang, 'restore')}</span>
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </aside>
  );
};
