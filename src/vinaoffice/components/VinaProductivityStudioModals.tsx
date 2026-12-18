import { sanitizeDocumentHtml } from '../utils/sanitizeHtml';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  CalendarClock,
  Check,
  Code2,
  Copy,
  CreditCard,
  Download,
  FileSpreadsheet,
  FileText,
  Mic,
  Monitor,
  Pause,
  Play,
  Plus,
  QrCode,
  Square,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import type { AppLanguage, CellStyle, ExcelPayload, WordPayload } from '../types';
import { downloadBlob } from '../utils/officeIO';

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* ============================================================================
   4. VINABRAND CARD — CHỮ KÝ EMAIL HTML & DANH THIẾP SỐ QR VCARD (.VCF)
============================================================================ */

type SignatureStyleId = 'modern' | 'corporate' | 'minimal' | 'banner';

export const VinaBrandCardModal: React.FC<{
  lang: AppLanguage;
  onClose: () => void;
}> = ({ lang, onClose }) => {
  const isVi = lang === 'vi';
  const [activeTab, setActiveTab] = useState<'email' | 'vcard'>('email');
  const [styleId, setStyleId] = useState<SignatureStyleId>('modern');

  const [fullName, setFullName] = useState('Nguyễn Minh Anh');
  const [role, setRole] = useState('Trưởng phòng Kinh doanh');
  const [company, setCompany] = useState('Công ty Cổ phần VinaOffice AI');
  const [phone, setPhone] = useState('0909 686 868');
  const [email, setEmail] = useState('minhanh@vinaoffice.vn');
  const [website, setWebsite] = useState('https://vinaoffice.vn');
  const [address, setAddress] = useState('Tầng 12, Quận 1, TP. Hồ Chí Minh');
  const [accent, setAccent] = useState('#2563eb');
  const [avatarUrl, setAvatarUrl] = useState('');

  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedMode, setCopiedMode] = useState<'' | 'rich' | 'html'>('');

  const handleUploadAvatar = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => setAvatarUrl(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const vcardString = useMemo(() => {
    const cleanPhone = phone.replace(/[^\d+]/g, '');
    return [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `FN;CHARSET=UTF-8:${fullName.trim()}`,
      `N;CHARSET=UTF-8:${fullName.trim()};;;;`,
      `ORG;CHARSET=UTF-8:${company.trim()}`,
      `TITLE;CHARSET=UTF-8:${role.trim()}`,
      cleanPhone ? `TEL;TYPE=CELL,VOICE:${cleanPhone}` : '',
      email.trim() ? `EMAIL;TYPE=WORK,INTERNET:${email.trim()}` : '',
      website.trim() ? `URL:${website.trim()}` : '',
      address.trim() ? `ADR;TYPE=WORK;CHARSET=UTF-8:;;${address.trim()};;;;` : '',
      'END:VCARD',
    ]
      .filter(Boolean)
      .join('\r\n');
  }, [fullName, role, company, phone, email, website, address]);

  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(vcardString, {
      width: 280,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (alive) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [vcardString]);

  const signatureHtml = useMemo(() => {
    const safeName = escapeHtml(fullName);
    const safeRole = escapeHtml(role);
    const safeCompany = escapeHtml(company);
    const safePhone = escapeHtml(phone);
    const safeEmail = escapeHtml(email);
    const safeWeb = escapeHtml(website);
    const safeAddr = escapeHtml(address);
    const safeAccent = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : '#2563eb';
    const initials = (fullName || 'VO')
      .trim()
      .split(/\s+/)
      .slice(-2)
      .map((s) => s[0]?.toUpperCase() || '')
      .join('');

    const avatarBlock = avatarUrl
      ? `<img src="${avatarUrl}" alt="${safeName}" width="64" height="64" style="width:64px;height:64px;border-radius:12px;object-fit:cover;display:block;" />`
      : `<div style="width:58px;height:58px;border-radius:12px;background:${safeAccent};color:#ffffff;font-family:Arial,sans-serif;font-weight:700;font-size:20px;line-height:58px;text-align:center;">${escapeHtml(
          initials
        )}</div>`;

    if (styleId === 'minimal') {
      return `<table cellpadding="0" cellspacing="0" border="0" style="font-family:Arial,Helvetica,sans-serif;color:#0f172a;font-size:13px;line-height:1.5;">
  <tr>
    <td>
      <div style="font-size:15px;font-weight:700;color:#0f172a;">${safeName}</div>
      <div style="color:${safeAccent};font-weight:600;font-size:12px;">${safeRole} · ${safeCompany}</div>
      <div style="margin-top:6px;font-size:12px;color:#475569;">
        ${safePhone ? `ĐT: <a href="tel:${escapeHtml(phone.replace(/\s+/g, ''))}" style="color:#0f172a;text-decoration:none;">${safePhone}</a>` : ''}
        ${safeEmail ? ` &nbsp;|&nbsp; <a href="mailto:${safeEmail}" style="color:${safeAccent};text-decoration:none;">${safeEmail}</a>` : ''}
        ${safeWeb ? ` &nbsp;|&nbsp; <a href="${safeWeb}" style="color:#475569;text-decoration:none;">${safeWeb.replace(/^https?:\/\//, '')}</a>` : ''}
      </div>
      ${safeAddr ? `<div style="font-size:11px;color:#64748b;margin-top:2px;">${safeAddr}</div>` : ''}
    </td>
  </tr>
</table>`;
    }

    if (styleId === 'banner') {
      return `<table cellpadding="0" cellspacing="0" border="0" style="font-family:Arial,Helvetica,sans-serif;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;max-width:480px;">
  <tr>
    <td style="background:${safeAccent};padding:12px 16px;color:#ffffff;">
      <div style="font-size:15px;font-weight:700;">${safeName}</div>
      <div style="font-size:12px;opacity:0.9;">${safeRole} — ${safeCompany}</div>
    </td>
  </tr>
  <tr>
    <td style="padding:12px 16px;background:#ffffff;font-size:12px;color:#334155;line-height:1.6;">
      ${safePhone ? `<div><strong>Điện thoại:</strong> ${safePhone}</div>` : ''}
      ${safeEmail ? `<div><strong>Email:</strong> <a href="mailto:${safeEmail}" style="color:${safeAccent};text-decoration:none;">${safeEmail}</a></div>` : ''}
      ${safeWeb ? `<div><strong>Website:</strong> <a href="${safeWeb}" style="color:${safeAccent};text-decoration:none;">${safeWeb}</a></div>` : ''}
      ${safeAddr ? `<div style="color:#64748b;font-size:11px;margin-top:4px;">${safeAddr}</div>` : ''}
    </td>
  </tr>
</table>`;
    }

    if (styleId === 'corporate') {
      return `<table cellpadding="0" cellspacing="0" border="0" style="font-family:Arial,Helvetica,sans-serif;color:#0f172a;font-size:13px;line-height:1.45;">
  <tr>
    <td style="vertical-align:top;padding-right:14px;">${avatarBlock}</td>
    <td style="vertical-align:top;border-left:2px solid ${safeAccent};padding-left:14px;">
      <div style="font-size:16px;font-weight:700;color:#0f172a;">${safeName}</div>
      <div style="font-size:12px;font-weight:600;color:${safeAccent};margin-bottom:6px;">${safeRole}</div>
      <div style="font-size:12px;font-weight:700;color:#1e293b;">${safeCompany}</div>
      <div style="font-size:12px;color:#475569;margin-top:4px;">
        ${safePhone ? `M: ${safePhone}` : ''}${safeEmail ? ` · E: <a href="mailto:${safeEmail}" style="color:${safeAccent};text-decoration:none;">${safeEmail}</a>` : ''}
      </div>
      ${safeWeb ? `<div style="font-size:12px;"><a href="${safeWeb}" style="color:${safeAccent};text-decoration:none;">${safeWeb}</a></div>` : ''}
      ${safeAddr ? `<div style="font-size:11px;color:#64748b;margin-top:2px;">${safeAddr}</div>` : ''}
    </td>
  </tr>
</table>`;
    }

    // Modern default
    return `<table cellpadding="0" cellspacing="0" border="0" style="font-family:Arial,Helvetica,sans-serif;color:#0f172a;font-size:13px;line-height:1.5;">
  <tr>
    <td style="vertical-align:middle;padding-right:14px;">${avatarBlock}</td>
    <td style="vertical-align:middle;">
      <div style="font-size:15px;font-weight:700;color:#0f172a;">${safeName}</div>
      <div style="font-size:12px;color:#475569;">${safeRole} · <strong style="color:${safeAccent};">${safeCompany}</strong></div>
      <div style="margin-top:6px;padding-top:6px;border-top:1px solid #e2e8f0;font-size:12px;color:#334155;">
        ${safePhone ? `<span>${safePhone}</span>` : ''}
        ${safeEmail ? ` &nbsp;·&nbsp; <a href="mailto:${safeEmail}" style="color:${safeAccent};text-decoration:none;">${safeEmail}</a>` : ''}
        ${safeWeb ? ` &nbsp;·&nbsp; <a href="${safeWeb}" style="color:#334155;text-decoration:none;">${safeWeb.replace(/^https?:\/\//, '')}</a>` : ''}
      </div>
      ${safeAddr ? `<div style="font-size:11px;color:#64748b;margin-top:2px;">${safeAddr}</div>` : ''}
    </td>
  </tr>
</table>`;
  }, [fullName, role, company, phone, email, website, address, accent, avatarUrl, styleId]);

  const handleCopyRichSignature = async () => {
    try {
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        const htmlBlob = new Blob([signatureHtml], { type: 'text/html' });
        const textBlob = new Blob(
          [`${fullName} — ${role}, ${company}\n${phone} | ${email} | ${website}`],
          { type: 'text/plain' }
        );
        await navigator.clipboard.write([
          new ClipboardItem({ 'text/html': htmlBlob, 'text/plain': textBlob }),
        ]);
      } else {
        await navigator.clipboard.writeText(signatureHtml);
      }
      setCopiedMode('rich');
      window.setTimeout(() => setCopiedMode(''), 2200);
    } catch {
      await navigator.clipboard.writeText(signatureHtml).catch(() => {});
      setCopiedMode('html');
      window.setTimeout(() => setCopiedMode(''), 2200);
    }
  };

  const handleCopyRawHtml = async () => {
    await navigator.clipboard.writeText(signatureHtml).catch(() => {});
    setCopiedMode('html');
    window.setTimeout(() => setCopiedMode(''), 2200);
  };

  const handleDownloadVcf = () => {
    const safe = fullName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_') || 'DanhThiep';
    downloadBlob(new Blob([vcardString], { type: 'text/vcard;charset=utf-8' }), `${safe}.vcf`);
  };

  const handleDownloadQrPng = async () => {
    if (!qrDataUrl) return;
    const blob = await fetch(qrDataUrl).then((r) => r.blob());
    downloadBlob(blob, `QR_DanhThiep_${fullName.replace(/\s+/g, '_') || 'VinaOffice'}.png`);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[92vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <CreditCard className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-950 dark:text-white truncate">
                {isVi
                  ? 'VinaBrand Card · Chữ ký Email HTML & Danh thiếp số QR vCard'
                  : 'VinaBrand Card · HTML Email Signature & QR vCard Studio'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi
                  ? 'Copy dán trực tiếp vào Gmail / Outlook giữ nguyên bố cục · Tải QR quét lưu danh bạ ngay'
                  : 'Copy formatted HTML straight into Gmail/Outlook · Download scannable vCard QR'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left Form */}
          <div className="lg:col-span-5 p-4 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 overflow-y-auto space-y-3 bg-slate-50/70 dark:bg-slate-950/40">
            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {isVi ? 'Họ và tên' : 'Full Name'}
                </span>
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {isVi ? 'Chức danh' : 'Job Title'}
                </span>
                <input
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                {isVi ? 'Công ty / Phòng ban' : 'Company / Department'}
              </span>
              <input
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {isVi ? 'Điện thoại / Zalo' : 'Phone'}
                </span>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Email</span>
                <input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Website</span>
              <input
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                {isVi ? 'Địa chỉ văn phòng' : 'Office Address'}
              </span>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </label>

            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {isVi ? 'Màu chủ đạo:' : 'Accent:'}
                </span>
                {['#2563eb', '#0f766e', '#b91c1c', '#1e293b', '#7c3aed'].map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setAccent(hex)}
                    className={`w-6 h-6 rounded-full border-2 ${
                      accent === hex ? 'border-slate-950 dark:border-white scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: hex }}
                    aria-label={hex}
                  />
                ))}
              </div>

              <label className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5" />
                <span>{avatarUrl ? (isVi ? 'Đổi ảnh' : 'Change') : (isVi ? 'Tải Logo/Ảnh' : 'Logo')}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadAvatar(f);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>

          {/* Right Live Preview */}
          <div className="lg:col-span-7 p-5 flex flex-col gap-4 overflow-y-auto">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setActiveTab('email')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    activeTab === 'email'
                      ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {isVi ? 'Chữ ký Email HTML' : 'HTML Email Signature'}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('vcard')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    activeTab === 'vcard'
                      ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {isVi ? 'Danh thiếp số & QR vCard' : 'Digital Card & QR vCard'}
                </button>
              </div>

              {activeTab === 'email' && (
                <div className="flex items-center gap-1">
                  {(
                    [
                      { id: 'modern', label: 'Hiện đại' },
                      { id: 'corporate', label: 'Doanh nghiệp' },
                      { id: 'banner', label: 'Thương hiệu' },
                      { id: 'minimal', label: 'Tối giản' },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setStyleId(st.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                        styleId === st.id
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {activeTab === 'email' ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white p-6 shadow-xs overflow-x-auto">
                  <div className="text-[11px] text-slate-400 mb-3 pb-2 border-b border-slate-100">
                    {isVi ? 'Xem trước khi gửi trong Gmail / Outlook:' : 'Live Gmail / Outlook preview:'}
                  </div>
                  <div dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(signatureHtml) }} />
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleCopyRichSignature}
                    className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-2"
                  >
                    {copiedMode === 'rich' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>
                      {copiedMode === 'rich'
                        ? isVi
                          ? 'Đã copy! Dán Ctrl+V vào Gmail/Outlook'
                          : 'Copied! Paste into Gmail/Outlook'
                        : isVi
                        ? 'Copy Chữ ký dán thẳng Gmail/Outlook'
                        : 'Copy Formatted Signature'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyRawHtml}
                    className="h-10 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-2"
                  >
                    {copiedMode === 'html' ? <Check className="w-4 h-4 text-emerald-600" /> : <Code2 className="w-4 h-4" />}
                    <span>{isVi ? 'Copy mã nguồn HTML' : 'Copy Raw HTML'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                <div className="sm:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-950 shadow-sm">
                  <div className="h-3" style={{ backgroundColor: accent }} />
                  <div className="p-5 space-y-3">
                    <div>
                      <h4 className="text-lg font-extrabold text-slate-950 dark:text-white">{fullName}</h4>
                      <p className="text-xs font-semibold" style={{ color: accent }}>
                        {role}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{company}</p>
                    </div>
                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                      <div>ĐT: {phone}</div>
                      <div>Email: {email}</div>
                      <div>Web: {website}</div>
                      <div className="text-slate-500">{address}</div>
                    </div>
                  </div>
                </div>

                <div className="sm:col-span-5 flex flex-col items-center gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt="vCard QR Code"
                      className="w-44 h-44 rounded-xl border border-slate-200 bg-white p-1.5"
                    />
                  ) : (
                    <div className="w-44 h-44 flex items-center justify-center text-slate-400">
                      <QrCode className="w-10 h-10" />
                    </div>
                  )}
                  <p className="text-[11px] text-center text-slate-500 dark:text-slate-400">
                    {isVi ? 'Mở camera điện thoại quét để lưu danh bạ ngay' : 'Scan with phone camera to save contact'}
                  </p>
                  <div className="flex flex-col w-full gap-1.5">
                    <button
                      type="button"
                      onClick={handleDownloadQrPng}
                      className="w-full h-9 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{isVi ? 'Tải ảnh QR PNG' : 'Download QR PNG'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadVcf}
                      className="w-full h-9 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{isVi ? 'Tải file Danh bạ (.VCF)' : 'Download .VCF Card'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   5. VINACAPTURE STUDIO — QUAY MÀN HÌNH / GHI ÂM + MỐC THỜI GIAN → VINADOC
============================================================================ */

interface CaptureMarker {
  id: string;
  sec: number;
  category: 'decision' | 'action' | 'note' | 'issue';
  text: string;
}

function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export const VinaCaptureStudioModal: React.FC<{
  lang: AppLanguage;
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
  onClose: () => void;
}> = ({ lang, onCreateWordDoc, onClose }) => {
  const isVi = lang === 'vi';
  const [captureTitle, setCaptureTitle] = useState(
    isVi ? `Ghi chú cuộc họp ${new Date().toLocaleDateString('vi-VN')}` : 'Meeting Capture'
  );
  const [captureMode, setCaptureMode] = useState<'audio' | 'screen'>('audio');
  const [recordingState, setRecordingState] = useState<'idle' | 'recording' | 'paused'>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [recordedUrl, setRecordedUrl] = useState('');
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedIsVideo, setRecordedIsVideo] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [markers, setMarkers] = useState<CaptureMarker[]>([]);
  const [markerInput, setMarkerInput] = useState('');
  const [markerCat, setMarkerCat] = useState<CaptureMarker['category']>('note');

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);
  const playerRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);

  const stopTracks = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopTracks();
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    };
  }, [recordedUrl]);

  const handleStart = async () => {
    setErrorMsg('');
    if (recordedUrl) {
      URL.revokeObjectURL(recordedUrl);
      setRecordedUrl('');
      setRecordedBlob(null);
    }
    try {
      let combinedStream: MediaStream;
      if (captureMode === 'screen') {
        const displayStream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true,
        });
        let micStream: MediaStream | null = null;
        try {
          micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch {
          micStream = null;
        }
        const tracks: MediaStreamTrack[] = [...displayStream.getVideoTracks()];
        if (micStream) tracks.push(...micStream.getAudioTracks());
        else tracks.push(...displayStream.getAudioTracks());
        combinedStream = new MediaStream(tracks);
        setRecordedIsVideo(true);
      } else {
        combinedStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        setRecordedIsVideo(false);
      }

      streamRef.current = combinedStream;
      chunksRef.current = [];
      const mimeType = captureMode === 'screen' ? 'video/webm' : 'audio/webm';
      const rec = new MediaRecorder(
        combinedStream,
        MediaRecorder.isTypeSupported(mimeType) ? { mimeType } : undefined
      );

      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: captureMode === 'screen' ? 'video/webm' : 'audio/webm',
        });
        setRecordedBlob(blob);
        setRecordedUrl(URL.createObjectURL(blob));
        setRecordingState('idle');
        stopTracks();
      };

      combinedStream.getVideoTracks().forEach((vt) => {
        vt.onended = () => {
          if (recorderRef.current && recorderRef.current.state !== 'inactive') {
            recorderRef.current.stop();
          }
        };
      });

      recorderRef.current = rec;
      rec.start(500);
      setElapsedSec(0);
      setRecordingState('recording');
      timerRef.current = window.setInterval(() => {
        setElapsedSec((prev) => prev + 1);
      }, 1000);
    } catch {
      setErrorMsg(
        isVi
          ? 'Trình duyệt chưa được cấp quyền Micro hoặc Chia sẻ màn hình. Hãy cho phép quyền rồi thử lại.'
          : 'Microphone or screen capture permission was declined.'
      );
      stopTracks();
    }
  };

  const handleTogglePause = () => {
    const rec = recorderRef.current;
    if (!rec) return;
    if (recordingState === 'recording' && rec.state === 'recording') {
      rec.pause();
      setRecordingState('paused');
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    } else if (recordingState === 'paused' && rec.state === 'paused') {
      rec.resume();
      setRecordingState('recording');
      timerRef.current = window.setInterval(() => {
        setElapsedSec((prev) => prev + 1);
      }, 1000);
    }
  };

  const handleStop = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    } else {
      stopTracks();
      setRecordingState('idle');
    }
  };

  const handleAddMarker = (e?: React.FormEvent) => {
    e?.preventDefault();
    const note = markerInput.trim();
    if (!note) return;
    const currentSec =
      recordingState !== 'idle'
        ? elapsedSec
        : Math.floor(playerRef.current?.currentTime || elapsedSec);
    setMarkers((prev) => [
      ...prev,
      {
        id: `mk_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        sec: currentSec,
        category: markerCat,
        text: note,
      },
    ]);
    setMarkerInput('');
  };

  const catLabel = (c: CaptureMarker['category']) => {
    if (c === 'decision') return isVi ? 'Quyết định' : 'Decision';
    if (c === 'action') return isVi ? 'Đầu việc' : 'Action Item';
    if (c === 'issue') return isVi ? 'Vấn đề / Lỗi' : 'Issue';
    return isVi ? 'Ghi chú' : 'Note';
  };

  const handleDownloadMedia = () => {
    if (!recordedBlob) return;
    const ext = recordedIsVideo ? 'webm' : 'webm';
    downloadBlob(
      recordedBlob,
      `${captureTitle.replace(/[^\w\u00C0-\u1EF9-]+/g, '_') || 'VinaCapture'}.${ext}`
    );
  };

  const handleExportVinaDoc = () => {
    const rowsHtml =
      markers.length > 0
        ? markers
            .map(
              (m, i) =>
                `<tr><td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;">${i + 1}</td><td style="border:1px solid #cbd5e1;padding:6px 8px;font-family:monospace;font-weight:700;">${formatClock(
                  m.sec
                )}</td><td style="border:1px solid #cbd5e1;padding:6px 8px;"><strong>${escapeHtml(
                  catLabel(m.category)
                )}</strong></td><td style="border:1px solid #cbd5e1;padding:6px 8px;">${escapeHtml(
                  m.text
                )}</td></tr>`
            )
            .join('')
        : `<tr><td colspan="4" style="border:1px solid #cbd5e1;padding:8px;text-align:center;color:#64748b;">Chưa có mốc thời gian được đánh dấu.</td></tr>`;

    const html = `
      <h2 style="text-align:center;text-transform:uppercase;margin-bottom:4px;">${escapeHtml(captureTitle)}</h2>
      <p style="text-align:center;color:#475569;font-size:13px;margin-top:0;">Ngày ghi nhận: ${new Date().toLocaleString(
        'vi-VN'
      )} · Thời lượng: ${formatClock(elapsedSec)} · Chế độ: ${
      captureMode === 'screen' ? 'Quay màn hình & Micro' : 'Ghi âm cuộc họp'
    }</p>
      <h3>I. Bảng tổng hợp các mốc thời gian quan trọng</h3>
      <table style="width:100%;border-collapse:collapse;font-size:13px;">
        <thead>
          <tr style="background:#f1f5f9;">
            <th style="border:1px solid #cbd5e1;padding:6px 8px;width:48px;">STT</th>
            <th style="border:1px solid #cbd5e1;padding:6px 8px;width:90px;">Mốc giờ</th>
            <th style="border:1px solid #cbd5e1;padding:6px 8px;width:130px;">Phân loại</th>
            <th style="border:1px solid #cbd5e1;padding:6px 8px;">Nội dung ghi nhận</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <h3 style="margin-top:16px;">II. Kết luận & Hành động tiếp theo</h3>
      <p>- Người chủ trì / phụ trách rà soát lại các đầu việc trên và xác nhận thời hạn hoàn thành.</p>
    `;

    const payload: WordPayload = {
      html,
      fontFamily: 'Times New Roman',
      pageSize: 'A4',
      margins: 'vn_official',
      zoom: 100,
    };
    onCreateWordDoc(captureTitle || 'Biên bản Ghi âm & Mốc thời gian', payload, 'Biên bản & Ghi chú');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[92vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Video className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-950 dark:text-white truncate">
                {isVi
                  ? 'VinaCapture Studio · Quay Màn hình / Ghi âm + Đánh dấu Mốc thời gian'
                  : 'VinaCapture Studio · Screen & Voice Recorder with Timestamp Notes'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi
                  ? 'Ghi ngay trên trình duyệt không cần cài OBS · Đẩy bảng mốc giờ thành biên bản VinaDoc'
                  : 'Record right in browser · Click markers to jump & export timeline minutes to VinaDoc'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left Recorder + Player */}
          <div className="lg:col-span-6 p-5 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 space-y-4 overflow-y-auto">
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                {isVi ? 'Tiêu đề phiên ghi / Cuộc họp' : 'Session / Meeting Title'}
              </span>
              <input
                value={captureTitle}
                onChange={(e) => setCaptureTitle(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
              />
            </label>

            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                disabled={recordingState !== 'idle'}
                onClick={() => setCaptureMode('audio')}
                className={`h-9 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  captureMode === 'audio'
                    ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                <span>{isVi ? 'Ghi âm Cuộc họp' : 'Voice Recording'}</span>
              </button>
              <button
                type="button"
                disabled={recordingState !== 'idle'}
                onClick={() => setCaptureMode('screen')}
                className={`h-9 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  captureMode === 'screen'
                    ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>{isVi ? 'Quay Màn hình + Mic' : 'Screen + Mic'}</span>
              </button>
            </div>

            {/* Timer & Controls */}
            <div className="rounded-2xl bg-slate-950 text-white p-5 flex flex-col items-center gap-4">
              <div className="text-4xl font-mono font-extrabold tabular-nums tracking-wider">
                {formatClock(elapsedSec)}
              </div>
              <div className="text-xs text-slate-400">
                {recordingState === 'recording'
                  ? isVi
                    ? 'Đang ghi trực tiếp...'
                    : 'Recording live...'
                  : recordingState === 'paused'
                  ? isVi
                    ? 'Đang tạm dừng'
                    : 'Paused'
                  : isVi
                  ? 'Sẵn sàng ghi ngay trên trình duyệt'
                  : 'Ready to record locally'}
              </div>

              <div className="flex items-center gap-2.5">
                {recordingState === 'idle' ? (
                  <button
                    type="button"
                    onClick={handleStart}
                    className="h-10 px-5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-2"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>{isVi ? 'Bắt đầu ghi' : 'Start Recording'}</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleTogglePause}
                      className="h-10 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      {recordingState === 'paused' ? (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          <span>{isVi ? 'Tiếp tục' : 'Resume'}</span>
                        </>
                      ) : (
                        <>
                          <Pause className="w-3.5 h-3.5" />
                          <span>{isVi ? 'Tạm dừng' : 'Pause'}</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleStop}
                      className="h-10 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>{isVi ? 'Dừng & Lưu' : 'Stop & Finish'}</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {errorMsg && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{errorMsg}</p>
            )}

            {recordedUrl && (
              <div className="space-y-2.5">
                {recordedIsVideo ? (
                  <video
                    ref={(el) => {
                      playerRef.current = el;
                    }}
                    src={recordedUrl}
                    controls
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-black max-h-56"
                  />
                ) : (
                  <audio
                    ref={(el) => {
                      playerRef.current = el;
                    }}
                    src={recordedUrl}
                    controls
                    className="w-full"
                  />
                )}
                <button
                  type="button"
                  onClick={handleDownloadMedia}
                  className="w-full h-9 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-2"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Tải tệp ghi (.webm) về máy' : 'Download Recording (.webm)'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Right Timestamp Markers */}
          <div className="lg:col-span-6 p-5 flex flex-col gap-3 overflow-hidden">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                {isVi ? 'Đánh dấu Mốc thời gian quan trọng' : 'Live Timestamp Markers'} (
                <span className="tabular-nums">{markers.length}</span>)
              </h4>
              <button
                type="button"
                onClick={handleExportVinaDoc}
                className="h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{isVi ? 'Xuất Biên bản sang VinaDoc' : 'Export to VinaDoc'}</span>
              </button>
            </div>

            <form onSubmit={handleAddMarker} className="space-y-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                {(
                  [
                    { id: 'note', label: isVi ? 'Ghi chú' : 'Note' },
                    { id: 'decision', label: isVi ? 'Quyết định' : 'Decision' },
                    { id: 'action', label: isVi ? 'Đầu việc' : 'Action' },
                    { id: 'issue', label: isVi ? 'Lỗi / Vấn đề' : 'Issue' },
                  ] as const
                ).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setMarkerCat(c.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                      markerCat === c.id
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950 border-slate-900 dark:border-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={markerInput}
                  onChange={(e) => setMarkerInput(e.target.value)}
                  placeholder={
                    isVi
                      ? `Nhập ý chính tại mốc ${formatClock(elapsedSec)} rồi nhấn Enter...`
                      : `Type key point at ${formatClock(elapsedSec)} & press Enter...`
                  }
                  className="flex-1 h-9 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
                <button
                  type="submit"
                  className="h-9 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Gắn mốc' : 'Pin'}</span>
                </button>
              </div>
            </form>

            <div className="flex-1 overflow-y-auto space-y-2 pt-1">
              {markers.length === 0 ? (
                <div className="p-6 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500">
                  {isVi
                    ? 'Trong lúc đang ghi âm/quay màn hình, nhập nhanh ý chính và bấm "Gắn mốc" để tự lưu đúng giây phút đó.'
                    : 'While recording, type key moments and press Pin to timestamp them automatically.'}
                </div>
              ) : (
                markers.map((m) => (
                  <div
                    key={m.id}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-start justify-between gap-2.5 text-xs"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (playerRef.current) {
                            playerRef.current.currentTime = m.sec;
                            void playerRef.current.play().catch(() => {});
                          }
                        }}
                        className="px-2 py-0.5 rounded bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-mono font-bold tabular-nums shrink-0"
                        title={isVi ? 'Nhảy tới đúng mốc này' : 'Seek to timestamp'}
                      >
                        {formatClock(m.sec)}
                      </button>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-700 dark:text-slate-300 text-[11px]">
                          {catLabel(m.category)}
                        </div>
                        <div className="text-slate-900 dark:text-white break-words">{m.text}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMarkers((prev) => prev.filter((item) => item.id !== m.id))}
                      className="text-slate-400 hover:text-rose-600 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   6. VINASHIFT & OT — XẾP CA, TÍNH TĂNG CA OT & PHÉP NĂM CHUẨN LUẬT LĐ VN
============================================================================ */

interface ShiftStaffRow {
  id: string;
  name: string;
  dept: string;
  baseSalary: number;
  standardDays: number;
  actualDays: number;
  otWeekdayHrs: number; // 150%
  otWeekendHrs: number; // 200%
  otHolidayHrs: number; // 300%
  nightShiftHrs: number; // +30%
  leaveQuota: number;
  leaveUsed: number;
}

const DEFAULT_SHIFT_STAFF: ShiftStaffRow[] = [
  {
    id: 'st_1',
    name: 'Nguyễn Văn Hùng',
    dept: 'Vận hành',
    baseSalary: 14000000,
    standardDays: 26,
    actualDays: 26,
    otWeekdayHrs: 8,
    otWeekendHrs: 4,
    otHolidayHrs: 0,
    nightShiftHrs: 12,
    leaveQuota: 12,
    leaveUsed: 4,
  },
  {
    id: 'st_2',
    name: 'Trần Thị Lan',
    dept: 'CSKH',
    baseSalary: 11500000,
    standardDays: 26,
    actualDays: 25,
    otWeekdayHrs: 6,
    otWeekendHrs: 8,
    otHolidayHrs: 0,
    nightShiftHrs: 0,
    leaveQuota: 12,
    leaveUsed: 3,
  },
  {
    id: 'st_3',
    name: 'Lê Hoàng Nam',
    dept: 'Kỹ thuật',
    baseSalary: 18500000,
    standardDays: 26,
    actualDays: 26,
    otWeekdayHrs: 10,
    otWeekendHrs: 6,
    otHolidayHrs: 4,
    nightShiftHrs: 8,
    leaveQuota: 14,
    leaveUsed: 5,
  },
];

function computeStaffOt(row: ShiftStaffRow) {
  const stdHours = Math.max(1, row.standardDays * 8);
  const hourlyRate = row.baseSalary / stdHours;
  const ot150 = Math.round(row.otWeekdayHrs * hourlyRate * 1.5);
  const ot200 = Math.round(row.otWeekendHrs * hourlyRate * 2.0);
  const ot300 = Math.round(row.otHolidayHrs * hourlyRate * 3.0);
  const night30 = Math.round(row.nightShiftHrs * hourlyRate * 0.3);
  const totalExtra = ot150 + ot200 + ot300 + night30;
  const actualBase = Math.round((row.baseSalary / Math.max(1, row.standardDays)) * row.actualDays);
  const grossTotal = actualBase + totalExtra;
  const leaveRemaining = Math.max(0, row.leaveQuota - row.leaveUsed);
  return { hourlyRate: Math.round(hourlyRate), ot150, ot200, ot300, night30, totalExtra, actualBase, grossTotal, leaveRemaining };
}

export const VinaShiftOtModal: React.FC<{
  lang: AppLanguage;
  onCreateExcelDoc: (title: string, payload: ExcelPayload, folder?: string) => void;
  onClose: () => void;
}> = ({ lang, onCreateExcelDoc, onClose }) => {
  const isVi = lang === 'vi';
  const [monthLabel, setMonthLabel] = useState(
    `${String(new Date().getMonth() + 1).padStart(2, '0')}/${new Date().getFullYear()}`
  );
  const [rows, setRows] = useState<ShiftStaffRow[]>(DEFAULT_SHIFT_STAFF);

  const updateRow = <K extends keyof ShiftStaffRow>(id: string, key: K, val: ShiftStaffRow[K]) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, [key]: val } : r)));
  };

  const addStaff = () => {
    setRows((prev) => [
      ...prev,
      {
        id: `st_${Date.now()}`,
        name: isVi ? `Nhân viên ${prev.length + 1}` : `Staff ${prev.length + 1}`,
        dept: 'Văn phòng',
        baseSalary: 12000000,
        standardDays: 26,
        actualDays: 26,
        otWeekdayHrs: 0,
        otWeekendHrs: 0,
        otHolidayHrs: 0,
        nightShiftHrs: 0,
        leaveQuota: 12,
        leaveUsed: 0,
      },
    ]);
  };

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => {
        const c = computeStaffOt(r);
        acc.otPay += c.totalExtra;
        acc.gross += c.grossTotal;
        acc.otHours += r.otWeekdayHrs + r.otWeekendHrs + r.otHolidayHrs;
        return acc;
      },
      { otPay: 0, gross: 0, otHours: 0 }
    );
  }, [rows]);

  const handleExportVinaSheet = () => {
    const headers = [
      'Họ và tên',
      'Bộ phận',
      'Lương cơ bản',
      'Công chuẩn',
      'Công thực tế',
      'Đơn giá giờ',
      'OT Thường (150%)',
      'OT Cuối tuần (200%)',
      'OT Lễ/Tết (300%)',
      'Ca đêm (+30%)',
      'Tổng tiền OT + Đêm',
      'Tổng thu nhập tạm tính',
      'Phép năm còn lại',
    ];
    const cols = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M'];
    const cells: Record<string, string> = {};
    const styles: Record<string, CellStyle> = {};

    headers.forEach((h, i) => {
      const ref = `${cols[i]}1`;
      cells[ref] = h;
      styles[ref] = { bold: true, bg: '#0f766e', color: '#ffffff', align: 'center' };
    });

    rows.forEach((r, idx) => {
      const rn = idx + 2;
      cells[`A${rn}`] = r.name;
      cells[`B${rn}`] = r.dept;
      cells[`C${rn}`] = String(r.baseSalary);
      cells[`D${rn}`] = String(r.standardDays);
      cells[`E${rn}`] = String(r.actualDays);
      cells[`F${rn}`] = `=ROUND(C${rn}/(D${rn}*8),0)`;
      cells[`G${rn}`] = String(r.otWeekdayHrs);
      cells[`H${rn}`] = String(r.otWeekendHrs);
      cells[`I${rn}`] = String(r.otHolidayHrs);
      cells[`J${rn}`] = String(r.nightShiftHrs);
      cells[`K${rn}`] = `=ROUND(F${rn}*(G${rn}*1.5+H${rn}*2+I${rn}*3+J${rn}*0.3),0)`;
      cells[`L${rn}`] = `=ROUND(C${rn}/D${rn}*E${rn}+K${rn},0)`;
      cells[`M${rn}`] = String(Math.max(0, r.leaveQuota - r.leaveUsed));

      ['C', 'F', 'K', 'L'].forEach((col) => {
        styles[`${col}${rn}`] = { format: 'vnd', align: 'right', bold: col === 'L' };
      });
    });

    const tr = rows.length + 2;
    cells[`A${tr}`] = 'TỔNG CỘNG';
    cells[`C${tr}`] = `=SUM(C2:C${tr - 1})`;
    cells[`K${tr}`] = `=SUM(K2:K${tr - 1})`;
    cells[`L${tr}`] = `=SUM(L2:L${tr - 1})`;
    ['A', 'C', 'K', 'L'].forEach((col) => {
      styles[`${col}${tr}`] = { bold: true, bg: '#f1f5f9', format: col === 'A' ? 'general' : 'vnd', align: col === 'A' ? 'left' : 'right' };
    });

    const payload: ExcelPayload = {
      activeSheetId: 'shift_ot_1',
      sheets: [
        {
          id: 'shift_ot_1',
          name: `Công & OT ${monthLabel.replace('/', '-')}`,
          cells,
          styles,
          freezeRow1: true,
          colWidths: { A: 170, B: 110, C: 125, D: 85, E: 95, F: 110, G: 115, H: 125, I: 115, J: 105, K: 135, L: 150, M: 110 },
        },
      ],
    };

    onCreateExcelDoc(`Bảng Công, Tăng ca OT & Phép năm T${monthLabel}`, payload, 'Nhân sự & Tiền lương');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl max-h-[92vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-950 dark:text-white truncate">
                {isVi
                  ? 'VinaShift & OT · Xếp Ca, Tăng ca OT (150/200/300%) & Quỹ Phép năm'
                  : 'VinaShift & OT · Vietnam Labor Code Shift, OT & Leave Calculator'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi
                  ? 'Điều 98 Bộ luật Lao động VN: Ngày thường 150% · Cuối tuần 200% · Lễ/Tết 300% · Ca đêm +30%'
                  : 'VN Labor Code Art. 98: Weekday 150% · Weekend 200% · Holiday 300% · Night +30%'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
              <span>{isVi ? 'Kỳ lương:' : 'Period:'}</span>
              <input
                value={monthLabel}
                onChange={(e) => setMonthLabel(e.target.value)}
                className="w-24 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold text-center"
              />
            </label>
            <span className="text-slate-500 tabular-nums">
              {isVi ? 'Tổng giờ OT:' : 'Total OT hrs:'}{' '}
              <strong className="text-slate-900 dark:text-white">{totals.otHours}h</strong>
            </span>
            <span className="text-slate-500 tabular-nums">
              {isVi ? 'Quỹ OT + Đêm:' : 'OT + Night:'}{' '}
              <strong className="text-teal-700 dark:text-teal-400">
                {totals.otPay.toLocaleString('vi-VN')} đ
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={addStaff}
              className="h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isVi ? 'Thêm nhân sự' : 'Add Staff'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportVinaSheet}
              className="h-8 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{isVi ? 'Xuất Bảng Công & OT sang VinaSheet' : 'Export to VinaSheet'}</span>
            </button>
          </div>
        </div>

        {/* Editable Roster Grid */}
        <div className="flex-1 overflow-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[960px]">
            <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="py-2.5 px-3 font-bold">{isVi ? 'Nhân sự / Bộ phận' : 'Staff / Dept'}</th>
                <th className="py-2.5 px-2 font-bold text-right">{isVi ? 'Lương CB (đ)' : 'Base Salary'}</th>
                <th className="py-2.5 px-2 font-bold text-center">{isVi ? 'Công TT/Chuẩn' : 'Days'}</th>
                <th className="py-2.5 px-2 font-bold text-center">OT 150% (h)</th>
                <th className="py-2.5 px-2 font-bold text-center">OT 200% (h)</th>
                <th className="py-2.5 px-2 font-bold text-center">OT 300% (h)</th>
                <th className="py-2.5 px-2 font-bold text-center">{isVi ? 'Đêm +30% (h)' : 'Night (h)'}</th>
                <th className="py-2.5 px-2 font-bold text-center">{isVi ? 'Phép (Dùng/Quỹ)' : 'Leave'}</th>
                <th className="py-2.5 px-3 font-bold text-right">{isVi ? 'Tiền OT & Đêm' : 'OT Pay'}</th>
                <th className="py-2.5 px-3 font-bold text-right">{isVi ? 'Tổng tạm tính' : 'Gross Est.'}</th>
                <th className="py-2.5 px-2 w-8" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
              {rows.map((r) => {
                const c = computeStaffOt(r);
                return (
                  <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2 px-3">
                      <input
                        value={r.name}
                        onChange={(e) => updateRow(r.id, 'name', e.target.value)}
                        className="w-36 font-bold text-slate-900 dark:text-white bg-transparent border-b border-transparent focus:border-blue-500 focus:outline-none block"
                      />
                      <input
                        value={r.dept}
                        onChange={(e) => updateRow(r.id, 'dept', e.target.value)}
                        className="w-32 text-[11px] text-slate-500 bg-transparent border-b border-transparent focus:border-blue-500 focus:outline-none"
                      />
                    </td>
                    <td className="py-2 px-2 text-right">
                      <input
                        type="number"
                        step={500000}
                        min={0}
                        value={r.baseSalary}
                        onChange={(e) => updateRow(r.id, 'baseSalary', Math.max(0, Number(e.target.value)))}
                        className="w-28 h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-right tabular-nums font-semibold"
                      />
                    </td>
                    <td className="py-2 px-2 text-center">
                      <div className="inline-flex items-center gap-1">
                        <input
                          type="number"
                          min={0}
                          max={31}
                          step={0.5}
                          value={r.actualDays}
                          onChange={(e) => updateRow(r.id, 'actualDays', Math.max(0, Number(e.target.value)))}
                          className="w-12 h-8 px-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-center tabular-nums"
                        />
                        <span className="text-slate-400">/</span>
                        <input
                          type="number"
                          min={1}
                          max={31}
                          value={r.standardDays}
                          onChange={(e) => updateRow(r.id, 'standardDays', Math.max(1, Number(e.target.value)))}
                          className="w-12 h-8 px-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-center tabular-nums"
                        />
                      </div>
                    </td>
                    {(
                      [
                        ['otWeekdayHrs', r.otWeekdayHrs],
                        ['otWeekendHrs', r.otWeekendHrs],
                        ['otHolidayHrs', r.otHolidayHrs],
                        ['nightShiftHrs', r.nightShiftHrs],
                      ] as const
                    ).map(([field, val]) => (
                      <td key={field} className="py-2 px-2 text-center">
                        <input
                          type="number"
                          min={0}
                          step={0.5}
                          value={val}
                          onChange={(e) => updateRow(r.id, field, Math.max(0, Number(e.target.value)))}
                          className="w-14 h-8 px-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-center tabular-nums"
                        />
                      </td>
                    ))}
                    <td className="py-2 px-2 text-center">
                      <div className="inline-flex items-center gap-1">
                        <input
                          type="number"
                          min={0}
                          step={0.5}
                          value={r.leaveUsed}
                          onChange={(e) => updateRow(r.id, 'leaveUsed', Math.max(0, Number(e.target.value)))}
                          className="w-11 h-8 px-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-center tabular-nums"
                        />
                        <span className="text-slate-400">/</span>
                        <input
                          type="number"
                          min={0}
                          value={r.leaveQuota}
                          onChange={(e) => updateRow(r.id, 'leaveQuota', Math.max(0, Number(e.target.value)))}
                          className="w-11 h-8 px-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-center tabular-nums"
                        />
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5 tabular-nums">
                        {isVi ? `Còn ${c.leaveRemaining} ngày` : `${c.leaveRemaining} left`}
                      </div>
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums font-bold text-teal-700 dark:text-teal-400">
                      {c.totalExtra.toLocaleString('vi-VN')} đ
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums font-extrabold text-slate-950 dark:text-white">
                      {c.grossTotal.toLocaleString('vi-VN')} đ
                    </td>
                    <td className="py-2 px-2 text-center">
                      {rows.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setRows((prev) => prev.filter((item) => item.id !== r.id))}
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
          <span className="text-slate-500 dark:text-slate-400">
            {isVi
              ? 'Công thức tự động giữ nguyên hàm =ROUND() và =SUM() khi xuất sang VinaSheet.'
              : 'Live =ROUND() and =SUM() formulas are preserved when exported to VinaSheet.'}
          </span>
          <span className="font-extrabold text-slate-950 dark:text-white">
            {isVi ? 'Tổng quỹ thu nhập kỳ này:' : 'Total payroll estimate:'}{' '}
            {totals.gross.toLocaleString('vi-VN')} đ
          </span>
        </div>
      </div>
    </div>
  );
};
