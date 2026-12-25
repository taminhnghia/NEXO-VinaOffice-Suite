import { redactSensitiveText } from '../platformAdmin/infrastructureStatus.js';

export type EmailTemplateId = 'member_invitation' | 'password_reset' | 'pilot_welcome' | 'system_alert';

export interface EmailDeliveryLogEntry {
  id: string;
  provider: 'resend' | 'unconfigured';
  templateId: EmailTemplateId;
  recipientMasked: string;
  status: 'sent' | 'failed' | 'not_configured';
  attempts: number;
  errorRedacted?: string;
  createdAt: string;
}

const deliveryLogRing: EmailDeliveryLogEntry[] = [];

function recordDelivery(entry: EmailDeliveryLogEntry) {
  deliveryLogRing.unshift(entry);
  if (deliveryLogRing.length > 200) deliveryLogRing.length = 200;
}

export function getRecentEmailDeliveryLogs(limit = 50): EmailDeliveryLogEntry[] {
  return deliveryLogRing.slice(0, Math.max(1, Math.min(200, limit)));
}

function maskEmail(email: string): string {
  const [local, domain] = String(email || '').split('@');
  if (!local || !domain) return '***';
  const head = local.slice(0, 2);
  return `${head}***@${domain}`;
}

export function resolveEmailProviderStatus() {
  const apiKeyConfigured = Boolean(process.env.RESEND_API_KEY?.trim() || process.env.EMAIL_PROVIDER_API_KEY?.trim());
  const smtpConfigured = Boolean(process.env.SMTP_HOST?.trim());
  const fromEmail = String(process.env.RESEND_FROM_EMAIL || '').trim() || null;
  return {
    provider: process.env.RESEND_API_KEY?.trim() ? 'resend' : smtpConfigured ? 'smtp_env_only' : 'unconfigured',
    apiKeyConfigured,
    smtpConfigured,
    fromEmail,
    verifiedSenderConfigured: Boolean(fromEmail),
    readyToSend: Boolean(process.env.RESEND_API_KEY?.trim() && fromEmail),
    recentDeliveries: deliveryLogRing.length,
  };
}

export function renderEmailTemplate(
  templateId: EmailTemplateId,
  vars: Record<string, string>
): { subject: string; text: string } {
  switch (templateId) {
    case 'member_invitation':
      return {
        subject: `Lời mời tham gia không gian làm việc ${vars.companyName || 'NEXO Business OS'}`,
        text: `Xin chào,\nBạn được mời tham gia ${vars.companyName || 'NEXO Business OS'} với vai trò ${vars.role || 'thành viên'}.`,
      };
    case 'password_reset':
      return {
        subject: 'Yêu cầu đặt lại mật khẩu — NEXO Business OS',
        text: 'Hệ thống nhận được yêu cầu đặt lại mật khẩu của bạn. Nếu không phải bạn thực hiện, vui lòng bỏ qua email này.',
      };
    case 'pilot_welcome':
      return {
        subject: 'Chào mừng đến với chương trình Pilot NEXO Business OS',
        text: `Không gian Pilot cho ${vars.companyName || 'doanh nghiệp'} đã được khởi tạo ở chế độ cô lập an toàn.`,
      };
    case 'system_alert':
      return {
        subject: `[NEXO Alert] ${vars.title || 'Thông báo hệ thống'}`,
        text: vars.body || 'Có cảnh báo vận hành cần quản trị viên kiểm tra.',
      };
  }
}

export async function sendTransactionalEmail(params: {
  to: string;
  templateId: EmailTemplateId;
  vars?: Record<string, string>;
  maxRetries?: number;
}): Promise<{ ok: boolean; status: EmailDeliveryLogEntry['status']; attempts: number; id: string; error?: string }> {
  const id = `em_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const apiKey = String(process.env.RESEND_API_KEY || '').trim();
  const fromEmail = String(process.env.RESEND_FROM_EMAIL || '').trim();
  const recipientMasked = maskEmail(params.to);

  if (!apiKey || !fromEmail) {
    const errMsg = !apiKey ? 'RESEND_API_KEY chưa được cấu hình.' : 'RESEND_FROM_EMAIL chưa được cấu hình.';
    recordDelivery({
      id,
      provider: 'unconfigured',
      templateId: params.templateId,
      recipientMasked,
      status: 'not_configured',
      attempts: 0,
      errorRedacted: errMsg,
      createdAt: new Date().toISOString(),
    });
    return { ok: false, status: 'not_configured', attempts: 0, id, error: errMsg };
  }

  const { subject, text } = renderEmailTemplate(params.templateId, params.vars || {});
  const maxRetries = Math.max(1, Math.min(3, params.maxRetries ?? 2));
  let lastError = '';

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [params.to],
          subject,
          text,
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) {
        recordDelivery({
          id,
          provider: 'resend',
          templateId: params.templateId,
          recipientMasked,
          status: 'sent',
          attempts: attempt,
          createdAt: new Date().toISOString(),
        });
        return { ok: true, status: 'sent', attempts: attempt, id };
      }
      lastError = `Resend HTTP ${res.status}`;
    } catch (err) {
      lastError = redactSensitiveText(err instanceof Error ? err.message : 'Email network failure');
    }
    if (attempt < maxRetries) {
      await new Promise((r) => setTimeout(r, 150 * attempt));
    }
  }

  recordDelivery({
    id,
    provider: 'resend',
    templateId: params.templateId,
    recipientMasked,
    status: 'failed',
    attempts: maxRetries,
    errorRedacted: lastError,
    createdAt: new Date().toISOString(),
  });
  return { ok: false, status: 'failed', attempts: maxRetries, id, error: lastError };
}
