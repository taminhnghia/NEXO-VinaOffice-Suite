import crypto from 'crypto';
import type express from 'express';
import type { MultiCompanyStore, SessionIdentity } from '../tenants/types.js';
import { evaluateAuthorizedScope } from '../middleware/authz.js';
import { sanitizeText, sendApiError } from '../middleware/requestContext.js';
import { recordSecurityAudit, defaultApiRateLimiter } from '../security/zeroTrustHardening.js';
import {
  canAccessMailAccount,
  createEmptyVinaMailStore,
  encryptMailCredentials,
  getMailProviderReadiness,
  seedSyntheticDemoMailbox,
  serializePublicAccount,
  validateMailAttachment,
  type MailAccountScope,
  type MailFolder,
  type MailLinkedEntityType,
  type MailProvider,
  type VinaMailMessage,
  type VinaMailStore,
} from './vinaMailService.js';

const VALID_FOLDERS = new Set<MailFolder>(['inbox', 'sent', 'drafts', 'archive', 'spam', 'trash', 'scheduled']);
const VALID_SCOPES = new Set<MailAccountScope>(['personal', 'organizational', 'shared_department']);
const VALID_PROVIDERS = new Set<MailProvider>(['gmail_oauth', 'microsoft_graph', 'imap_smtp', 'demo_local']);
const VALID_ENTITIES = new Set<MailLinkedEntityType>([
  'lead', 'order', 'quotation', 'invoice', 'task', 'calendar', 'project', 'customer', 'supplier',
]);

export function registerVinaMailRoutes(
  app: express.Express,
  deps: {
    requireMemberSession: (req: express.Request, res: express.Response) => { payload: SessionIdentity } | null;
    loadMultiCompanyStore: () => MultiCompanyStore;
    loadMailStore: () => VinaMailStore;
    saveMailStore: (store: VinaMailStore) => void;
    isDemoWorkspace?: () => boolean;
  }
): void {
  function resolveScope(req: express.Request, res: express.Response) {
    const session = deps.requireMemberSession(req, res);
    if (!session) return null;
    const requestedTenantId = sanitizeText(req.headers['x-tenant-id'] || req.query.tenantId || '', 64) || undefined;
    if (requestedTenantId) {
      const checked = evaluateAuthorizedScope({
        store: deps.loadMultiCompanyStore(),
        session: session.payload,
        requestedTenantId,
      });
      if (!checked.ok) {
        recordSecurityAudit({
          action: 'vinamail_tenant_access',
          outcome: 'deny',
          actorId: session.payload.sub,
          tenantId: requestedTenantId,
          reason: checked.code,
        });
        sendApiError(req, res, checked.status, checked.code, checked.reason);
        return null;
      }
      return { session: session.payload, tenantId: checked.scope.tenantId || requestedTenantId };
    }
    return { session: session.payload, tenantId: `personal_${session.payload.sub}` };
  }

  function loadScopedStore(tenantId: string, ownerSub: string): VinaMailStore {
    let store = deps.loadMailStore() || createEmptyVinaMailStore();
    if (deps.isDemoWorkspace?.()) {
      const seeded = seedSyntheticDemoMailbox(store, tenantId, ownerSub);
      if (seeded !== store) {
        store = seeded;
        deps.saveMailStore(store);
      }
    }
    return store;
  }

  app.get('/api/v2/vinamail/providers', (req, res) => {
    if (!resolveScope(req, res)) return;
    res.json({ ok: true, providers: getMailProviderReadiness() });
  });

  app.get('/api/v2/vinamail/bootstrap', (req, res) => {
    const scope = resolveScope(req, res);
    if (!scope) return;
    const store = loadScopedStore(scope.tenantId, scope.session.sub);
    const accounts = store.accounts
      .filter((a) => canAccessMailAccount(a, scope.session, scope.tenantId))
      .map(serializePublicAccount);
    const allowedAccountIds = new Set(accounts.map((a) => a.id));
    const messages = store.messages
      .filter((m) => m.tenantId === scope.tenantId && allowedAccountIds.has(m.accountId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const templates = store.templates.filter(
      (t) => t.tenantId === scope.tenantId && (t.isShared || t.ownerSub === scope.session.sub)
    );
    const signatures = store.signatures.filter(
      (s) => s.tenantId === scope.tenantId && s.ownerSub === scope.session.sub
    );
    res.json({
      ok: true,
      tenantId: scope.tenantId,
      isDemoSeeded: Boolean(deps.isDemoWorkspace?.()),
      providers: getMailProviderReadiness(),
      accounts,
      messages,
      templates,
      signatures,
    });
  });

  app.post('/api/v2/vinamail/accounts', (req, res) => {
    const scope = resolveScope(req, res);
    if (!scope) return;
    const rl = defaultApiRateLimiter.check(`vinamail_acc:${scope.tenantId}:${scope.session.sub}`, 20, 60_000);
    if (!rl.allowed) {
      sendApiError(req, res, 429, 'RATE_LIMIT_EXCEEDED', 'Quá nhiều yêu cầu thêm hộp thư.');
      return;
    }
    const body = req.body || {};
    const emailAddress = sanitizeText(body.emailAddress, 254).toLowerCase();
    const displayName = sanitizeText(body.displayName, 160);
    const provider = String(body.provider || 'gmail_oauth') as MailProvider;
    const accountScope = String(body.scope || 'personal') as MailAccountScope;
    const department = sanitizeText(body.department, 64) || undefined;

    if (!emailAddress || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailAddress)) {
      sendApiError(req, res, 400, 'INVALID_EMAIL', 'Địa chỉ email không hợp lệ.');
      return;
    }
    if (!VALID_PROVIDERS.has(provider) || !VALID_SCOPES.has(accountScope)) {
      sendApiError(req, res, 400, 'INVALID_ACCOUNT_CONFIG', 'Nhà cung cấp hoặc phạm vi hộp thư không hợp lệ.');
      return;
    }
    if (body.password) {
      sendApiError(
        req,
        res,
        400,
        'PLAINTEXT_PASSWORD_REJECTED',
        'VinaMail không lưu mật khẩu hộp thư dạng văn bản thô. Vui lòng dùng OAuth hoặc cấu hình server-side.'
      );
      return;
    }

    const readiness = getMailProviderReadiness();
    const isExternal = provider !== 'demo_local';
    const extReady =
      provider === 'gmail_oauth'
        ? readiness.gmail_oauth.configured
        : provider === 'microsoft_graph'
          ? readiness.microsoft_graph.configured
          : readiness.imap_smtp.configured;

    const encrypted = body.oauthTokenBundle && typeof body.oauthTokenBundle === 'object'
      ? encryptMailCredentials(body.oauthTokenBundle as Record<string, unknown>)
      : undefined;

    const store = loadScopedStore(scope.tenantId, scope.session.sub);
    const now = new Date().toISOString();
    const created = {
      id: `mail_acc_${crypto.randomBytes(6).toString('hex')}`,
      tenantId: scope.tenantId,
      ownerSub: scope.session.sub,
      scope: accountScope,
      department,
      provider,
      emailAddress,
      displayName: displayName || emailAddress,
      status: isExternal && !extReady ? ('disabled_until_configured' as const) : ('active' as const),
      encryptedCredentials: encrypted?.ciphertext,
      credentialKeyId: encrypted?.keyId,
      isSynthetic: provider === 'demo_local',
      createdAt: now,
      updatedAt: now,
    };

    deps.saveMailStore({ ...store, accounts: [...store.accounts, created] });
    recordSecurityAudit({
      action: 'vinamail_account_created',
      outcome: 'allow',
      actorId: scope.session.sub,
      tenantId: scope.tenantId,
      resourceType: 'vinamail_account',
      resourceId: created.id,
    });
    res.status(201).json({ ok: true, account: serializePublicAccount(created) });
  });

  app.post('/api/v2/vinamail/messages', (req, res) => {
    const scope = resolveScope(req, res);
    if (!scope) return;
    const rl = defaultApiRateLimiter.check(`vinamail_send:${scope.tenantId}:${scope.session.sub}`, 60, 60_000);
    if (!rl.allowed) {
      sendApiError(req, res, 429, 'RATE_LIMIT_EXCEEDED', 'Đã vượt giới hạn gửi/lưu email mỗi phút.');
      return;
    }

    const body = req.body || {};
    const store = loadScopedStore(scope.tenantId, scope.session.sub);
    const account = store.accounts.find((a) => a.id === String(body.accountId || ''));
    if (!account || !canAccessMailAccount(account, scope.session, scope.tenantId)) {
      sendApiError(req, res, 403, 'MAIL_ACCOUNT_FORBIDDEN', 'Bạn không có quyền truy cập hộp thư này.');
      return;
    }

    const mode = String(body.mode || 'draft');
    const folder: MailFolder =
      mode === 'send' ? 'sent' : mode === 'schedule' ? 'scheduled' : 'drafts';
    const subject = sanitizeText(body.subject, 500) || '(Không tiêu đề)';
    const bodyText = String(body.bodyText || '').slice(0, 50_000);
    const toAddresses = Array.isArray(body.toAddresses)
      ? body.toAddresses.map((x: unknown) => sanitizeText(x, 254).toLowerCase()).filter(Boolean).slice(0, 50)
      : [];
    const ccAddresses = Array.isArray(body.ccAddresses)
      ? body.ccAddresses.map((x: unknown) => sanitizeText(x, 254).toLowerCase()).filter(Boolean).slice(0, 50)
      : [];
    const bccAddresses = Array.isArray(body.bccAddresses)
      ? body.bccAddresses.map((x: unknown) => sanitizeText(x, 254).toLowerCase()).filter(Boolean).slice(0, 50)
      : [];

    if ((mode === 'send' || mode === 'schedule') && toAddresses.length === 0) {
      sendApiError(req, res, 400, 'RECIPIENT_REQUIRED', 'Vui lòng nhập ít nhất 1 người nhận.');
      return;
    }

    const attachments = Array.isArray(body.attachments) ? body.attachments.slice(0, 10) : [];
    const validAttachments = [];
    for (const att of attachments) {
      const check = validateMailAttachment(att);
      if (!check.ok) {
        sendApiError(req, res, 400, 'INVALID_ATTACHMENT', check.errorVi || 'Tệp đính kèm không hợp lệ.');
        return;
      }
      validAttachments.push({
        id: `att_${crypto.randomBytes(4).toString('hex')}`,
        filename: sanitizeText(att.filename, 160),
        mimeType: sanitizeText(att.mimeType, 120),
        sizeBytes: Number(att.sizeBytes),
      });
    }

    const linkedType = body.linkedEntityType && VALID_ENTITIES.has(body.linkedEntityType)
      ? (body.linkedEntityType as MailLinkedEntityType)
      : undefined;
    const now = new Date().toISOString();
    const message: VinaMailMessage = {
      id: `msg_${crypto.randomBytes(6).toString('hex')}`,
      tenantId: scope.tenantId,
      accountId: account.id,
      threadId: sanitizeText(body.threadId, 64) || `thr_${crypto.randomBytes(5).toString('hex')}`,
      folder,
      direction: mode === 'draft' ? 'draft' : 'outbound',
      senderAddress: account.emailAddress,
      senderName: account.displayName,
      toAddresses,
      ccAddresses,
      bccAddresses,
      subject,
      bodyText,
      snippet: bodyText.replace(/\s+/g, ' ').trim().slice(0, 160),
      labels: Array.isArray(body.labels) ? body.labels.map((l: unknown) => sanitizeText(l, 40)).filter(Boolean).slice(0, 10) : [],
      attachments: validAttachments,
      isRead: true,
      isStarred: false,
      assignedTo: sanitizeText(body.assignedTo, 128) || undefined,
      internalNotes: [],
      linkedEntityType: linkedType,
      linkedEntityId: sanitizeText(body.linkedEntityId, 64) || undefined,
      scheduledSendAt: mode === 'schedule' ? sanitizeText(body.scheduledSendAt, 40) || undefined : undefined,
      sentAt: mode === 'send' && account.provider === 'demo_local' ? now : undefined,
      isSynthetic: account.isSynthetic,
      revision: 1,
      createdAt: now,
      updatedAt: now,
    };

    deps.saveMailStore({ ...store, messages: [message, ...store.messages] });
    res.status(201).json({
      ok: true,
      message,
      deliveryNoticeVi:
        mode === 'send' && account.status !== 'active'
          ? 'Thư đã lưu trong hàng đợi. Cần kích hoạt OAuth/SMTP để gửi thực tế.'
          : undefined,
    });
  });

  app.patch('/api/v2/vinamail/messages/:id', (req, res) => {
    const scope = resolveScope(req, res);
    if (!scope) return;
    const store = loadScopedStore(scope.tenantId, scope.session.sub);
    const idx = store.messages.findIndex((m) => m.id === req.params.id && m.tenantId === scope.tenantId);
    if (idx < 0) {
      sendApiError(req, res, 404, 'MESSAGE_NOT_FOUND', 'Không tìm thấy email.');
      return;
    }
    const existing = store.messages[idx];
    const account = store.accounts.find((a) => a.id === existing.accountId);
    if (!account || !canAccessMailAccount(account, scope.session, scope.tenantId)) {
      sendApiError(req, res, 403, 'MAIL_ACCESS_DENIED', 'Không đủ quyền chỉnh sửa email này.');
      return;
    }

    const body = req.body || {};
    const next: VinaMailMessage = { ...existing };
    if (typeof body.isRead === 'boolean') next.isRead = body.isRead;
    if (typeof body.isStarred === 'boolean') next.isStarred = body.isStarred;
    if (typeof body.folder === 'string' && VALID_FOLDERS.has(body.folder as MailFolder)) {
      next.folder = body.folder as MailFolder;
    }
    if (Array.isArray(body.labels)) {
      next.labels = body.labels.map((l: unknown) => sanitizeText(l, 40)).filter(Boolean).slice(0, 12);
    }
    if (typeof body.assignedTo === 'string') {
      next.assignedTo = sanitizeText(body.assignedTo, 128) || undefined;
    }
    if (body.linkedEntityType && VALID_ENTITIES.has(body.linkedEntityType)) {
      next.linkedEntityType = body.linkedEntityType as MailLinkedEntityType;
      next.linkedEntityId = sanitizeText(body.linkedEntityId, 64) || undefined;
    }
    if (typeof body.addInternalNote === 'string' && body.addInternalNote.trim()) {
      next.internalNotes = [
        ...next.internalNotes,
        {
          id: `note_${crypto.randomBytes(4).toString('hex')}`,
          authorSub: scope.session.sub,
          authorName: scope.session.fullName || scope.session.username || scope.session.sub,
          text: sanitizeText(body.addInternalNote, 1000),
          createdAt: new Date().toISOString(),
        },
      ];
    }
    next.revision += 1;
    next.updatedAt = new Date().toISOString();

    const updated = [...store.messages];
    updated[idx] = next;
    deps.saveMailStore({ ...store, messages: updated });
    res.json({ ok: true, message: next });
  });
}
