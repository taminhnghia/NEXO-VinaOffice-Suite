import crypto from 'crypto';
import type { SessionIdentity } from '../tenants/types.js';

/**
 * MEGA 1800–1840 — VinaMail Multi-Account Enterprise Email Service.
 * Supports personal, organizational, and shared departmental accounts,
 * server-side AES-256-GCM credential encryption, provider readiness adapters
 * (Gmail OAuth, Microsoft Graph OAuth, IMAP/SMTP — disabled until configured),
 * and synthetic demo data strictly isolated from production.
 */

export type MailProvider = 'gmail_oauth' | 'microsoft_graph' | 'imap_smtp' | 'demo_local';
export type MailAccountScope = 'personal' | 'organizational' | 'shared_department';
export type MailFolder = 'inbox' | 'sent' | 'drafts' | 'archive' | 'spam' | 'trash' | 'scheduled';
export type MailLinkedEntityType =
  | 'lead'
  | 'order'
  | 'quotation'
  | 'invoice'
  | 'task'
  | 'calendar'
  | 'project'
  | 'customer'
  | 'supplier';

export interface VinaMailAttachment {
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
}

export interface VinaMailInternalNote {
  id: string;
  authorSub: string;
  authorName: string;
  text: string;
  createdAt: string;
}

export interface VinaMailAccount {
  id: string;
  tenantId: string;
  ownerSub: string;
  scope: MailAccountScope;
  department?: string;
  provider: MailProvider;
  emailAddress: string;
  displayName: string;
  status: 'active' | 'disabled_until_configured' | 'token_expired' | 'revoked' | 'error';
  encryptedCredentials?: string;
  credentialKeyId?: string;
  isSynthetic: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface VinaMailMessage {
  id: string;
  tenantId: string;
  accountId: string;
  threadId: string;
  folder: MailFolder;
  direction: 'inbound' | 'outbound' | 'draft';
  senderAddress: string;
  senderName: string;
  toAddresses: string[];
  ccAddresses: string[];
  bccAddresses: string[];
  subject: string;
  bodyText: string;
  snippet: string;
  labels: string[];
  attachments: VinaMailAttachment[];
  isRead: boolean;
  isStarred: boolean;
  assignedTo?: string;
  internalNotes: VinaMailInternalNote[];
  linkedEntityType?: MailLinkedEntityType;
  linkedEntityId?: string;
  scheduledSendAt?: string;
  sentAt?: string;
  isSynthetic: boolean;
  revision: number;
  createdAt: string;
  updatedAt: string;
}

export interface VinaMailTemplate {
  id: string;
  tenantId: string;
  ownerSub: string;
  name: string;
  category: string;
  subjectTemplate: string;
  bodyTemplate: string;
  isShared: boolean;
}

export interface VinaMailSignature {
  id: string;
  tenantId: string;
  accountId?: string;
  ownerSub: string;
  label: string;
  signatureText: string;
  isDefault: boolean;
}

export interface VinaMailStore {
  accounts: VinaMailAccount[];
  messages: VinaMailMessage[];
  templates: VinaMailTemplate[];
  signatures: VinaMailSignature[];
}

export const MAX_MAIL_ATTACHMENT_BYTES = 15 * 1024 * 1024;
const ALLOWED_ATTACHMENT_MIME_RE = /^(application\/pdf|image\/(png|jpeg|webp)|text\/(plain|csv)|application\/vnd\.openxmlformats-officedocument\.(spreadsheetml\.sheet|wordprocessingml\.document))$/i;

// Ephemeral in-memory fallback when VINAMAIL_CREDENTIAL_KEY is unset (no hardcoded secrets)
const EPHEMERAL_MAIL_KEY = crypto.randomBytes(32);

function getCredentialKey(): { key: Buffer; keyId: string } {
  const raw = String(process.env.VINAMAIL_CREDENTIAL_KEY || '').trim();
  if (raw.length >= 16) {
    const hash = crypto.createHash('sha256').update(raw).digest();
    return { key: hash, keyId: `env_${hash.toString('hex').slice(0, 8)}` };
  }
  return { key: EPHEMERAL_MAIL_KEY, keyId: 'ephemeral_mem_v1' };
}

export function encryptMailCredentials(payload: Record<string, unknown>): { ciphertext: string; keyId: string } {
  const { key, keyId } = getCredentialKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    ciphertext: `v1:${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`,
    keyId,
  };
}

export function decryptMailCredentials(ciphertext: string): Record<string, unknown> {
  const parts = String(ciphertext || '').split(':');
  if (parts.length !== 4 || parts[0] !== 'v1') {
    throw new Error('INVALID_ENCRYPTED_CREDENTIAL_FORMAT');
  }
  const { key } = getCredentialKey();
  const iv = Buffer.from(parts[1], 'base64');
  const tag = Buffer.from(parts[2], 'base64');
  const data = Buffer.from(parts[3], 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  const plain = Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  return JSON.parse(plain) as Record<string, unknown>;
}

export function getMailProviderReadiness() {
  const gmailConfigured = Boolean(process.env.GOOGLE_OAUTH_CLIENT_ID && process.env.GOOGLE_OAUTH_CLIENT_SECRET);
  const msConfigured = Boolean(process.env.MICROSOFT_OAUTH_CLIENT_ID && process.env.MICROSOFT_OAUTH_CLIENT_SECRET);
  const smtpConfigured = Boolean(process.env.VINAMAIL_SMTP_HOST && process.env.VINAMAIL_SMTP_PORT);
  return {
    gmail_oauth: {
      configured: gmailConfigured,
      status: gmailConfigured ? 'ready_for_oauth' : 'disabled_until_configured',
      requiredEnvVars: ['GOOGLE_OAUTH_CLIENT_ID', 'GOOGLE_OAUTH_CLIENT_SECRET', 'GOOGLE_OAUTH_REDIRECT_URI'],
      setupUrl: 'https://console.cloud.google.com/apis/credentials',
      supportsOAuthOnly: true,
    },
    microsoft_graph: {
      configured: msConfigured,
      status: msConfigured ? 'ready_for_oauth' : 'disabled_until_configured',
      requiredEnvVars: ['MICROSOFT_OAUTH_CLIENT_ID', 'MICROSOFT_OAUTH_CLIENT_SECRET', 'MICROSOFT_OAUTH_TENANT_ID'],
      setupUrl: 'https://portal.azure.com/#view/Microsoft_AAD_RegisteredApps',
      supportsOAuthOnly: true,
    },
    imap_smtp: {
      configured: smtpConfigured,
      status: smtpConfigured ? 'ready_for_tls_relay' : 'disabled_until_configured',
      requiredEnvVars: ['VINAMAIL_SMTP_HOST', 'VINAMAIL_SMTP_PORT', 'VINAMAIL_IMAP_HOST'],
      setupUrl: 'https://resend.com/domains',
      storesPlaintextPasswords: false,
    },
  };
}

export function createEmptyVinaMailStore(): VinaMailStore {
  return { accounts: [], messages: [], templates: [], signatures: [] };
}

/**
 * Strips encryptedCredentials before ANY API response.
 */
export function serializePublicAccount(account: VinaMailAccount): Omit<VinaMailAccount, 'encryptedCredentials'> {
  const { encryptedCredentials: _secret, ...rest } = account;
  return rest;
}

/**
 * Strict access check:
 * - Tenant isolation ALWAYS enforced.
 * - Personal mailbox is accessible ONLY by its ownerSub (even teammates cannot read it).
 * - Organizational & shared departmental inboxes are accessible by tenant members.
 */
export function canAccessMailAccount(account: VinaMailAccount, session: SessionIdentity, tenantId: string): boolean {
  if (account.tenantId !== tenantId) return false;
  if (account.scope === 'personal') {
    return account.ownerSub === session.sub;
  }
  return true;
}

export function validateMailAttachment(att: { filename: string; mimeType: string; sizeBytes: number }): {
  ok: boolean;
  errorVi?: string;
} {
  const filename = String(att.filename || '').trim();
  if (!filename || filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
    return { ok: false, errorVi: 'Tên tệp đính kèm không hợp lệ.' };
  }
  if (!ALLOWED_ATTACHMENT_MIME_RE.test(String(att.mimeType || '').trim())) {
    return { ok: false, errorVi: 'Định dạng tệp đính kèm chưa được cho phép (chỉ PDF, ảnh, CSV, TXT, DOCX, XLSX).' };
  }
  if (!Number.isFinite(att.sizeBytes) || att.sizeBytes <= 0 || att.sizeBytes > MAX_MAIL_ATTACHMENT_BYTES) {
    return { ok: false, errorVi: 'Dung lượng tệp đính kèm vượt quá giới hạn 15 MB.' };
  }
  return { ok: true };
}

/**
 * Realistic synthetic demo mailbox seed — STRICTLY for demo workspace testing.
 * Never invoked or injected into production workspaces.
 */
export function seedSyntheticDemoMailbox(store: VinaMailStore, tenantId: string, ownerSub: string): VinaMailStore {
  const hasTenant = store.accounts.some((a) => a.tenantId === tenantId);
  if (hasTenant) return store;

  const now = Date.now();
  const iso = (minsAgo: number) => new Date(now - minsAgo * 60_000).toISOString();

  const accSales: VinaMailAccount = {
    id: `mail_acc_sales_${tenantId.slice(0, 8)}`,
    tenantId,
    ownerSub,
    scope: 'shared_department',
    department: 'Kinh doanh',
    provider: 'demo_local',
    emailAddress: 'sales.demo@roarcoffee.invalid',
    displayName: 'Phòng Kinh doanh (DEMO)',
    status: 'active',
    isSynthetic: true,
    createdAt: iso(600),
    updatedAt: iso(30),
  };

  const accSupport: VinaMailAccount = {
    id: `mail_acc_ops_${tenantId.slice(0, 8)}`,
    tenantId,
    ownerSub,
    scope: 'organizational',
    department: 'Vận hành & Mua hàng',
    provider: 'demo_local',
    emailAddress: 'purchasing.demo@roarcoffee.invalid',
    displayName: 'Mua hàng & CSKH (DEMO)',
    status: 'active',
    isSynthetic: true,
    createdAt: iso(580),
    updatedAt: iso(15),
  };

  const accPersonal: VinaMailAccount = {
    id: `mail_acc_me_${tenantId.slice(0, 8)}`,
    tenantId,
    ownerSub,
    scope: 'personal',
    provider: 'demo_local',
    emailAddress: 'owner.demo@nexoerp.invalid',
    displayName: 'Hộp thư cá nhân (DEMO)',
    status: 'active',
    isSynthetic: true,
    createdAt: iso(500),
    updatedAt: iso(5),
  };

  const messages: VinaMailMessage[] = [
    {
      id: `msg_demo_1_${tenantId.slice(0, 8)}`,
      tenantId,
      accountId: accSales.id,
      threadId: 'thr_demo_horeca_01',
      folder: 'inbox',
      direction: 'inbound',
      senderAddress: 'buyer@cafesaigon.invalid',
      senderName: 'Minh Anh — Café Sài Gòn (DEMO)',
      toAddresses: [accSales.emailAddress],
      ccAddresses: [],
      bccAddresses: [],
      subject: '[DEMO] Yêu cầu báo giá cà phê rang mộc kênh HORECA Quý 1',
      bodyText:
        'Chào đội ngũ ROAR Coffee,\n\nBên mình dự kiến nhập định kỳ 120 kg/tháng dòng Arabica/Robusta rang mộc cho 3 chi nhánh quán. Vui lòng gửi bảng giá sỉ đề xuất, chính sách chiết khấu và thời gian giao hàng dự kiến.\n\n(Dữ liệu mẫu thử nghiệm — không phải giao dịch thật)',
      snippet: 'Dự kiến nhập định kỳ 120 kg/tháng dòng Arabica/Robusta rang mộc...',
      labels: ['HORECA', 'Cần báo giá'],
      attachments: [
        { id: 'att_1', filename: 'de-xuat-mau-demo.pdf', mimeType: 'application/pdf', sizeBytes: 142800 },
      ],
      isRead: false,
      isStarred: true,
      assignedTo: ownerSub,
      internalNotes: [
        {
          id: 'note_1',
          authorSub: ownerSub,
          authorName: 'Hệ thống Demo',
          text: 'Cần xác nhận bảng giá kênh HORECA đã được quản lý phê duyệt trước khi phản hồi.',
          createdAt: iso(25),
        },
      ],
      linkedEntityType: 'lead',
      linkedEntityId: 'DEMO-LEAD-001',
      isSynthetic: true,
      revision: 1,
      createdAt: iso(40),
      updatedAt: iso(25),
    },
    {
      id: `msg_demo_2_${tenantId.slice(0, 8)}`,
      tenantId,
      accountId: accSupport.id,
      threadId: 'thr_demo_po_02',
      folder: 'inbox',
      direction: 'inbound',
      senderAddress: 'logistics@dalatbeans.invalid',
      senderName: 'Hợp tác xã Đắk Lắk (DEMO)',
      toAddresses: [accSupport.emailAddress],
      ccAddresses: [],
      bccAddresses: [],
      subject: '[DEMO] Xác nhận lịch giao lô nhân xanh RL-2026-09',
      bodyText:
        'Gửi bộ phận Mua hàng,\n\nLô nhân xanh Arabica sơ chế ướt RL-2026-09 (500 kg) đã hoàn tất kiểm định độ ẩm 11.4%. Dự kiến giao đến kho trung tâm sáng thứ Năm.\n\n(Dữ liệu mẫu thử nghiệm)',
      snippet: 'Lô nhân xanh Arabica RL-2026-09 (500 kg) độ ẩm 11.4%...',
      labels: ['Mua hàng', 'QC'],
      attachments: [],
      isRead: false,
      isStarred: false,
      internalNotes: [],
      linkedEntityType: 'order',
      linkedEntityId: 'DEMO-PO-009',
      isSynthetic: true,
      revision: 1,
      createdAt: iso(110),
      updatedAt: iso(110),
    },
    {
      id: `msg_demo_3_${tenantId.slice(0, 8)}`,
      tenantId,
      accountId: accPersonal.id,
      threadId: 'thr_demo_exec_03',
      folder: 'sent',
      direction: 'outbound',
      senderAddress: accPersonal.emailAddress,
      senderName: accPersonal.displayName,
      toAddresses: ['finance.demo@nexoerp.invalid'],
      ccAddresses: [],
      bccAddresses: [],
      subject: '[DEMO] Tổng hợp rà soát biên lợi nhuận gộp AOP 2027',
      bodyText:
        'Đề nghị team Tài chính đối chiếu lại kịch bản 30/40/50 tỷ trước phiên họp đầu tuần. Ghi chú rõ các giả định đề xuất để chủ sở hữu phê duyệt.\n\n(Dữ liệu mẫu thử nghiệm)',
      snippet: 'Đối chiếu kịch bản 30/40/50 tỷ trước phiên họp đầu tuần...',
      labels: ['Nội bộ', 'AOP'],
      attachments: [],
      isRead: true,
      isStarred: false,
      internalNotes: [],
      linkedEntityType: 'project',
      linkedEntityId: 'DEMO-AOP-2027',
      sentAt: iso(180),
      isSynthetic: true,
      revision: 1,
      createdAt: iso(180),
      updatedAt: iso(180),
    },
  ];

  const templates: VinaMailTemplate[] = [
    {
      id: `tpl_quote_${tenantId.slice(0, 8)}`,
      tenantId,
      ownerSub,
      name: 'Phản hồi yêu cầu báo giá sỉ (B2B/HORECA)',
      category: 'sales',
      subjectTemplate: 'Báo giá đề xuất — {{customerName}}',
      bodyTemplate:
        'Kính chào Anh/Chị {{customerName}},\n\nCảm ơn Anh/Chị đã quan tâm đến sản phẩm của chúng tôi. Đội ngũ kinh doanh xin gửi bảng báo giá đề xuất đính kèm.\n\nTrân trọng,\n{{senderName}}',
      isShared: true,
    },
    {
      id: `tpl_po_${tenantId.slice(0, 8)}`,
      tenantId,
      ownerSub,
      name: 'Xác nhận đơn mua hàng (PO)',
      category: 'procurement',
      subjectTemplate: 'Xác nhận lịch giao hàng PO #{{poCode}}',
      bodyTemplate:
        'Chào Quý Nhà cung cấp,\n\nVui lòng xác nhận lịch giao hàng và chứng từ QC kèm theo cho đơn mua #{{poCode}}.\n\nTrân trọng,\n{{senderName}}',
      isShared: true,
    },
  ];

  const signatures: VinaMailSignature[] = [
    {
      id: `sig_default_${tenantId.slice(0, 8)}`,
      tenantId,
      accountId: accPersonal.id,
      ownerSub,
      label: 'Chữ ký doanh nghiệp mặc định',
      signatureText: '—\nNEXO Business OS × VinaOffice\nEmail gửi từ không gian làm việc đã xác thực.',
      isDefault: true,
    },
  ];

  return {
    accounts: [...store.accounts, accSales, accSupport, accPersonal],
    messages: [...store.messages, ...messages],
    templates: [...store.templates, ...templates],
    signatures: [...store.signatures, ...signatures],
  };
}
