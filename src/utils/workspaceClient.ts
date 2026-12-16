import {
  connectGoogleWorkspace,
  getWorkspaceAccessToken,
  setWorkspaceAccessToken,
} from '../firebase';
import type { TaskReminder } from '../types';

async function ensureToken(): Promise<string> {
  const existing = getWorkspaceAccessToken();
  if (existing) return existing;
  return connectGoogleWorkspace();
}

/**
 * Encodes UTF-8 string to base64url for Gmail RFC 2822 raw message payloads.
 */
function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Encodes a UTF-8 email subject header per RFC 2047 so Vietnamese characters display accurately.
 */
function encodeMimeHeader(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `=?UTF-8?B?${btoa(binary)}?=`;
}

/**
 * Creates a Google Calendar event from a CRM TaskReminder using the user's primary calendar.
 */
export async function createGoogleCalendarEventFromTask(task: TaskReminder): Promise<{
  id: string;
  htmlLink?: string;
}> {
  const token = await ensureToken();
  const startDate = new Date(task.dueAt);
  const validStart = Number.isNaN(startDate.getTime())
    ? new Date(Date.now() + 3600_000)
    : startDate;
  const endDate = new Date(validStart.getTime() + 30 * 60_000);

  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Ho_Chi_Minh';
  const payload = {
    summary: `[NEXO] ${task.title}`,
    description: [
      task.customerName ? `Khách hàng: ${task.customerName}` : '',
      task.notes ? `Ghi chú: ${task.notes}` : '',
      task.tags.length > 0 ? `Tags: ${task.tags.join(', ')}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
    start: { dateTime: validStart.toISOString(), timeZone },
    end: { dateTime: endDate.toISOString(), timeZone },
    reminders: {
      useDefault: false,
      overrides: [
        { method: 'popup', minutes: 10 },
        { method: 'popup', minutes: 0 },
      ],
    },
  };

  const res = await fetch(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    }
  );

  if (res.status === 401) {
    setWorkspaceAccessToken(null);
    throw new Error('Phiên Google Calendar đã hết hạn. Vui lòng kết nối lại Google.');
  }
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.message || 'Không thể đồng bộ sự kiện lên Google Calendar.');
  }
  return { id: String(data.id || ''), htmlLink: data.htmlLink };
}

/**
 * Syncs multiple pending tasks to Google Calendar sequentially.
 */
export async function syncTasksToGoogleCalendar(
  tasks: TaskReminder[]
): Promise<{ syncedCount: number; lastLink?: string }> {
  let syncedCount = 0;
  let lastLink: string | undefined;
  for (const task of tasks) {
    const res = await createGoogleCalendarEventFromTask(task);
    syncedCount += 1;
    if (res.htmlLink) lastLink = res.htmlLink;
  }
  return { syncedCount, lastLink };
}

/**
 * Sends a plain-text UTF-8 email directly through the user's Gmail account.
 */
export async function sendGmailMessage(params: {
  to: string;
  subject: string;
  body: string;
}): Promise<{ id: string }> {
  const cleanTo = params.to.replace(/[\r\n]/g, '').trim();
  if (!cleanTo || !cleanTo.includes('@')) {
    throw new Error('Địa chỉ email người nhận không hợp lệ.');
  }

  const token = await ensureToken();
  const cleanSubject = params.subject.replace(/[\r\n]/g, ' ').trim();
  const mimeMessage = [
    `To: ${cleanTo}`,
    `Subject: ${encodeMimeHeader(cleanSubject)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    params.body,
  ].join('\r\n');

  const raw = toBase64Url(mimeMessage);

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw }),
  });

  if (res.status === 401) {
    setWorkspaceAccessToken(null);
    throw new Error('Phiên Gmail đã hết hạn. Vui lòng kết nối lại Google.');
  }
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.message || 'Không thể gửi email qua Gmail.');
  }
  return { id: String(data.id || '') };
}

// --- Google Drive Cloud Backup Vault (drive.file scope) ---

export interface DriveBackupFileItem {
  id: string;
  name: string;
  sizeBytes: number;
  modifiedTime: string;
  webViewLink?: string;
}

const NEXO_DRIVE_FOLDER_NAME = 'NEXO Cloud Backup';

async function findOrCreateNexoDriveFolder(token: string): Promise<string> {
  const q = encodeURIComponent(
    `name = '${NEXO_DRIVE_FOLDER_NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&pageSize=5`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (searchRes.status === 401) {
    setWorkspaceAccessToken(null);
    throw new Error('Phiên Google Drive đã hết hạn. Vui lòng kết nối lại Google.');
  }
  const searchJson = await searchRes.json().catch(() => ({}));
  if (!searchRes.ok) {
    throw new Error(searchJson.error?.message || 'Không thể kiểm tra thư mục NEXO trên Google Drive.');
  }
  const existing = Array.isArray(searchJson.files) ? searchJson.files[0] : null;
  if (existing?.id) return String(existing.id);

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: NEXO_DRIVE_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  const createJson = await createRes.json().catch(() => ({}));
  if (!createRes.ok || !createJson.id) {
    throw new Error(createJson.error?.message || 'Không thể tạo thư mục sao lưu trên Google Drive.');
  }
  return String(createJson.id);
}

/**
 * Lists NEXO JSON backup snapshots saved inside the user's "NEXO Cloud Backup" folder on Google Drive.
 */
export async function listGoogleDriveBackups(): Promise<DriveBackupFileItem[]> {
  const token = await ensureToken();
  const folderId = await findOrCreateNexoDriveFolder(token);
  const q = encodeURIComponent(
    `'${folderId}' in parents and mimeType = 'application/json' and trashed = false`
  );
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=modifiedTime desc&pageSize=25&fields=files(id,name,size,modifiedTime,webViewLink)`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (res.status === 401) {
    setWorkspaceAccessToken(null);
    throw new Error('Phiên Google Drive đã hết hạn. Vui lòng kết nối lại Google.');
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.error?.message || 'Không thể tải danh sách bản sao lưu từ Google Drive.');
  }
  const files = Array.isArray(json.files) ? json.files : [];
  return files.map((f: Record<string, unknown>) => ({
    id: String(f.id || ''),
    name: String(f.name || 'NEXO-Backup.json'),
    sizeBytes: Number(f.size || 0),
    modifiedTime: String(f.modifiedTime || ''),
    webViewLink: typeof f.webViewLink === 'string' ? f.webViewLink : undefined,
  }));
}

/**
 * Uploads a full NEXO JSON backup snapshot into the user's Google Drive ("NEXO Cloud Backup" folder).
 */
export async function uploadBackupToGoogleDrive(
  snapshot: Record<string, unknown>,
  labelSuffix?: string
): Promise<DriveBackupFileItem> {
  const token = await ensureToken();
  const folderId = await findOrCreateNexoDriveFolder(token);

  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}h${pad(now.getMinutes())}`;
  const cleanSuffix = (labelSuffix || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 24);
  const fileName = cleanSuffix
    ? `NEXO-Cloud-Backup-${stamp}-${cleanSuffix}.json`
    : `NEXO-Cloud-Backup-${stamp}.json`;

  const metadata = {
    name: fileName,
    mimeType: 'application/json',
    parents: [folderId],
    description: 'Bản sao lưu toàn bộ dữ liệu NEXO ERP & CRM tự động lưu trên Google Drive.',
  };
  const contentString = JSON.stringify(snapshot, null, 2);

  const boundary = `nexo_drive_boundary_${Date.now()}`;
  const multipartBody = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    contentString,
    `--${boundary}--`,
  ].join('\r\n');

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,size,modifiedTime,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );
  if (res.status === 401) {
    setWorkspaceAccessToken(null);
    throw new Error('Phiên Google Drive đã hết hạn. Vui lòng kết nối lại Google.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.id) {
    throw new Error(data.error?.message || 'Không thể tải tệp sao lưu lên Google Drive.');
  }
  return {
    id: String(data.id),
    name: String(data.name || fileName),
    sizeBytes: Number(data.size || contentString.length),
    modifiedTime: String(data.modifiedTime || now.toISOString()),
    webViewLink: typeof data.webViewLink === 'string' ? data.webViewLink : undefined,
  };
}

/**
 * Downloads and parses a saved NEXO backup JSON file from Google Drive by fileId.
 */
export async function downloadGoogleDriveBackup(fileId: string): Promise<Record<string, unknown>> {
  const token = await ensureToken();
  const safeId = encodeURIComponent(fileId.trim());
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${safeId}?alt=media`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) {
    setWorkspaceAccessToken(null);
    throw new Error('Phiên Google Drive đã hết hạn. Vui lòng kết nối lại Google.');
  }
  if (!res.ok) {
    throw new Error('Không thể tải nội dung bản sao lưu từ Google Drive.');
  }
  const parsed = (await res.json()) as Record<string, unknown>;
  return parsed;
}

/**
 * Permanently deletes a NEXO backup file from Google Drive (must only be called after explicit user confirmation).
 */
export async function deleteGoogleDriveBackup(fileId: string): Promise<void> {
  const token = await ensureToken();
  const safeId = encodeURIComponent(fileId.trim());
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${safeId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) {
    setWorkspaceAccessToken(null);
    throw new Error('Phiên Google Drive đã hết hạn. Vui lòng kết nối lại Google.');
  }
  if (!res.ok && res.status !== 204) {
    const json = await res.json().catch(() => ({}));
    throw new Error(json.error?.message || 'Không thể xóa bản sao lưu trên Google Drive.');
  }
}

/**
 * Sends a backup confirmation & Google Drive link email via the user's Gmail account.
 */
export async function sendBackupReceiptViaGmail(params: {
  to: string;
  fileName: string;
  webViewLink?: string;
  storeCount: number;
  sizeKb: number;
  exportedAt: string;
}): Promise<{ id: string }> {
  const formattedTime = new Date(params.exportedAt).toLocaleString('vi-VN');
  const body = [
    'Chào bạn,',
    '',
    'Hệ thống NEXO vừa hoàn tất sao lưu toàn bộ dữ liệu vận hành & phát sinh lên Google Drive của bạn:',
    '',
    `• Tên bản sao lưu: ${params.fileName}`,
    `• Thời điểm sao lưu: ${formattedTime}`,
    `• Số nhóm dữ liệu được bảo vệ: ${params.storeCount} phân hệ (CRM, POS, Kho WMS, ERP, Tier-1, Frontier, Apex, Horizon...)`,
    `• Dung lượng tệp: ${params.sizeKb} KB`,
    params.webViewLink ? `• Đường dẫn trực tiếp trên Google Drive: ${params.webViewLink}` : '',
    '',
    'Bạn có thể khôi phục 1 chạm bất kỳ lúc nào tại mục Cài đặt → Hệ thống & Sao lưu trên nexoerp.asia.',
    '',
    'Trân trọng,',
    'NEXO Enterprise Operating System',
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');

  return sendGmailMessage({
    to: params.to,
    subject: `[NEXO Cloud Backup] Đã sao lưu an toàn (${params.fileName})`,
    body,
  });
}
