import React, { useState } from 'react';
import { Download, KeyRound, Lock, Plus, ShieldCheck, Trash2, Unlock, Upload, X, Zap } from 'lucide-react';
import type { AppLanguage } from '../types';
import {
  DEFAULT_VN_SNIPPETS,
  decryptDocumentAes256,
  encryptDocumentAes256,
  loadSnippets,
  saveSnippets,
  type TextSnippetItem,
} from '../utils/officeProEngines';

// ============================================================================
// 1. TEXT EXPANDER / SNIPPETS MANAGER (Gõ tắt /quochieu, /chuky, /stk...)
// ============================================================================
export const TextExpanderSnippetsModal: React.FC<{
  lang: AppLanguage;
  onSnippetsChanged: (items: TextSnippetItem[]) => void;
  onInsertSnippetHtml: (html: string) => void;
  onClose: () => void;
}> = ({ lang, onSnippetsChanged, onInsertSnippetHtml, onClose }) => {
  const [items, setItems] = useState<TextSnippetItem[]>(() => loadSnippets());
  const [trigger, setTrigger] = useState('/mau');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Cá nhân');
  const [content, setContent] = useState('');

  const persist = (next: TextSnippetItem[]) => {
    setItems(next);
    saveSnippets(next);
    onSnippetsChanged(next);
  };

  const handleAdd = () => {
    const cleanTrigger = (trigger.trim().startsWith('/') ? trigger.trim() : `/${trigger.trim()}`).toLowerCase();
    if (!cleanTrigger || cleanTrigger === '/' || !content.trim()) return;
    const html = content.trim().startsWith('<')
      ? content.trim()
      : `<p>${content.trim().replace(/\n/g, '<br/>')}</p>`;
    const nextItem: TextSnippetItem = {
      id: `sn-${Date.now()}`,
      trigger: cleanTrigger,
      title: title.trim() || cleanTrigger,
      category: category.trim() || 'Cá nhân',
      html,
      enabled: true,
    };
    persist([nextItem, ...items.filter((x) => x.trigger !== cleanTrigger)]);
    setTrigger('/mau');
    setTitle('');
    setContent('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
            <Zap className="w-4 h-4 text-amber-500" />
            <span>{lang === 'vi' ? 'Gõ tắt Cụm văn bản nhanh (Text Expander · gõ /lệnh + Space)' : 'Text Expander & Quick Snippets'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-4 text-xs flex-1">
          {/* Add new snippet */}
          <div className="md:col-span-5 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-2.5">
            <div className="font-bold text-slate-800 dark:text-slate-100">Thêm phím tắt gõ nhanh mới</div>
            <div className="text-[11px] text-slate-500">
              Khi đang gõ trong trang Word, chỉ cần nhập lệnh (vd: <code className="px-1 bg-amber-100 text-amber-900 rounded">/quochieu</code>) rồi bấm phím <strong>Space</strong> hoặc <strong>Enter</strong> là tự động bung ra!
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-slate-500">Lệnh tắt (bắt đầu bằng /):</span>
                <input
                  value={trigger}
                  onChange={(e) => setTrigger(e.target.value)}
                  placeholder="/diachi"
                  className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold text-amber-700"
                />
              </label>
              <label className="block">
                <span className="text-slate-500">Nhóm:</span>
                <input
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Hành chính"
                  className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </label>
            </div>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Tên mô tả ngắn (vd: Địa chỉ trụ sở công ty)"
              className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <textarea
              rows={5}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Nội dung sẽ tự động bung ra (hỗ trợ văn bản nhiều dòng hoặc HTML)..."
              className="w-full p-2.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <button
              type="button"
              onClick={handleAdd}
              className="w-full py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-semibold flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> Lưu lệnh gõ tắt
            </button>
            <button
              type="button"
              onClick={() => persist(DEFAULT_VN_SNIPPETS)}
              className="w-full py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] text-slate-600 hover:bg-slate-100"
            >
              Khôi phục bộ mẫu chuẩn mặc định
            </button>
          </div>

          {/* Saved snippets list */}
          <div className="md:col-span-7 space-y-2 overflow-y-auto max-h-[60vh]">
            {items.map((sn) => (
              <div
                key={sn.id}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-start justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-mono font-bold">
                      {sn.trigger}
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-white">{sn.title}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">{sn.category}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                    {sn.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onInsertSnippetHtml(sn.html);
                      onClose();
                    }}
                    className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                  >
                    Chèn ngay
                  </button>
                  <button
                    type="button"
                    onClick={() => persist(items.filter((x) => x.id !== sn.id))}
                    className="p-1.5 rounded text-slate-400 hover:text-rose-600"
                    title="Xóa lệnh tắt"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. AES-256-GCM CLIENT-SIDE ENCRYPTED VAULT MODAL (.vina.enc)
// ============================================================================
export const AesVaultLockModal: React.FC<{
  lang: AppLanguage;
  docType: 'word' | 'excel';
  docTitle: string;
  currentPayload: unknown;
  onRestoreDecrypted: (payload: unknown, restoredTitle: string) => void;
  onClose: () => void;
}> = ({ lang, docType, docTitle, currentPayload, onRestoreDecrypted, onClose }) => {
  const [tab, setTab] = useState<'lock' | 'unlock'>('lock');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [encText, setEncText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const strength =
    password.length >= 12 && /[A-Z]/.test(password) && /\d/.test(password)
      ? { label: 'Rất mạnh (AES-256)', color: 'text-emerald-600' }
      : password.length >= 8
      ? { label: 'Khá mạnh', color: 'text-blue-600' }
      : password.length >= 4
      ? { label: 'Trung bình', color: 'text-amber-600' }
      : { label: 'Nhập tối thiểu 4 ký tự', color: 'text-slate-400' };

  const handleEncrypt = async () => {
    setError('');
    setSuccess('');
    if (password.length < 4) {
      setError('Mật khẩu cần tối thiểu 4 ký tự.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }
    setBusy(true);
    try {
      const json = await encryptDocumentAes256(docType, docTitle, currentPayload, password);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const safeName = (docTitle || 'tai-lieu').replace(/[^\p{L}\p{N}_-]+/gu, '_');
      a.download = `${safeName}.vina.enc`;
      a.click();
      URL.revokeObjectURL(url);
      setSuccess('Đã mã hóa AES-256-GCM (PBKDF2 200.000 vòng) và tải về file .vina.enc an toàn!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi mã hóa tài liệu.');
    } finally {
      setBusy(false);
    }
  };

  const handleLoadEncFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setEncText(text);
    setError('');
    setSuccess(`Đã nạp file "${file.name}" (${(file.size / 1024).toFixed(1)} KB). Nhập mật khẩu để giải mã.`);
    e.target.value = '';
  };

  const handleDecrypt = async () => {
    setError('');
    setSuccess('');
    if (!encText.trim()) {
      setError('Vui lòng chọn file .vina.enc hoặc dán nội dung đã mã hóa.');
      return;
    }
    if (!password) {
      setError('Vui lòng nhập mật khẩu mở khóa.');
      return;
    }
    setBusy(true);
    try {
      const { envelope, data } = await decryptDocumentAes256(encText, password);
      if (envelope.docType !== docType) {
        setError(
          `File này là tài liệu ${envelope.docType.toUpperCase()} ("${envelope.title}"). Vui lòng mở trong trình soạn thảo ${envelope.docType.toUpperCase()}!`
        );
        return;
      }
      onRestoreDecrypted(data, envelope.title);
      setSuccess(`Giải mã thành công tài liệu "${envelope.title}"!`);
      setTimeout(() => onClose(), 600);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Giải mã thất bại.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>{lang === 'vi' ? 'Khóa mật khẩu file AES-256-GCM (100% Offline)' : 'AES-256-GCM Encrypted File Vault'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => { setTab('lock'); setError(''); setSuccess(''); }}
              className={`flex-1 py-2 rounded-lg font-semibold border flex items-center justify-center gap-1.5 ${
                tab === 'lock' ? 'bg-slate-900 text-white border-slate-900 dark:bg-emerald-600' : 'border-slate-300 dark:border-slate-700'
              }`}
            >
              <Lock className="w-3.5 h-3.5" /> Mã hóa & Xuất file khóa
            </button>
            <button
              type="button"
              onClick={() => { setTab('unlock'); setError(''); setSuccess(''); }}
              className={`flex-1 py-2 rounded-lg font-semibold border flex items-center justify-center gap-1.5 ${
                tab === 'unlock' ? 'bg-slate-900 text-white border-slate-900 dark:bg-emerald-600' : 'border-slate-300 dark:border-slate-700'
              }`}
            >
              <Unlock className="w-3.5 h-3.5" /> Mở khóa file .vina.enc
            </button>
          </div>

          {tab === 'lock' ? (
            <div className="space-y-3">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300">
                Tài liệu <strong>"{docTitle}"</strong> sẽ được mã hóa bằng chuẩn quân đội <strong>AES-256-GCM + PBKDF2 SHA-256</strong> ngay trên máy bạn. Không gửi dữ liệu hay mật khẩu lên bất kỳ máy chủ nào.
              </div>
              <label className="block">
                <span className="text-slate-600 dark:text-slate-300 font-medium">Đặt mật khẩu mở file:</span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu bí mật..."
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
                <div className={`text-[11px] mt-1 font-medium ${strength.color}`}>{strength.label}</div>
              </label>
              <label className="block">
                <span className="text-slate-600 dark:text-slate-300 font-medium">Nhập lại mật khẩu:</span>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Xác nhận mật khẩu..."
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </label>
              <button
                type="button"
                disabled={busy}
                onClick={handleEncrypt}
                className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Download className="w-4 h-4" /> {busy ? 'Đang mã hóa AES-256...' : 'Mã hóa & Tải file .vina.enc'}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <label className="flex items-center justify-center gap-2 p-4 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 cursor-pointer bg-slate-50 dark:bg-slate-800/40 font-semibold text-slate-700 dark:text-slate-200">
                <Upload className="w-4 h-4 text-emerald-600" />
                <span>Chọn file đã khóa (.vina.enc) từ máy tính</span>
                <input type="file" accept=".enc,.json,.txt" className="hidden" onChange={handleLoadEncFile} />
              </label>
              <label className="block">
                <span className="text-slate-600 dark:text-slate-300 font-medium">Nhập mật khẩu để giải mã:</span>
                <div className="mt-1 relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleDecrypt(); }}
                    placeholder="Nhập mật khẩu mở khóa..."
                    className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </label>
              <button
                type="button"
                disabled={busy}
                onClick={handleDecrypt}
                className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Unlock className="w-4 h-4" /> {busy ? 'Đang giải mã...' : 'Giải mã & Khôi phục tài liệu'}
              </button>
            </div>
          )}

          {error && <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-rose-700 dark:text-rose-300 font-medium">{error}</div>}
          {success && <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 text-emerald-700 dark:text-emerald-300 font-medium">{success}</div>}
        </div>
      </div>
    </div>
  );
};
