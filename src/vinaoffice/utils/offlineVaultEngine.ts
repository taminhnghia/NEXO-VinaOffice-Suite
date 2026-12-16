import type { ExcelPayload, OfficeDocument, PptPayload, WordPayload } from '../types';
import { extractExcelSheetSnapshot } from './automationEngine';

// ============================================================================
// 1. FULL OFFLINE-FIRST INDEXEDDB VAULT & CONFLICT-FREE SYNC QUEUE
// ============================================================================

const DB_NAME = 'VinaOfficeOfflineVaultV1';
const DB_VERSION = 1;
const STORE_DOCS = 'documents';
const STORE_BLOBS = 'blobs';
const STORE_QUEUE = 'syncQueue';

export interface OfflineCachedDocRecord {
  id: string;
  title: string;
  type: OfficeDocument['type'];
  folder: string;
  doc: OfficeDocument;
  cachedAt: number;
  cloudUpdatedAt: number;
  syncStatus: 'synced' | 'pending_push' | 'conflict';
}

export interface OfflineBlobRecord {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  savedAt: number;
  blob: Blob;
}

export interface OfflineSyncQueueItem {
  id: string;
  docId: string;
  docTitle: string;
  action: 'upsert' | 'delete';
  enqueuedAt: number;
  payloadSnapshot?: OfficeDocument['payload'];
}

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Trình duyệt không hỗ trợ IndexedDB.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_DOCS)) {
        db.createObjectStore(STORE_DOCS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_BLOBS)) {
        db.createObjectStore(STORE_BLOBS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        db.createObjectStore(STORE_QUEUE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Không thể mở Két IndexedDB.'));
  });
}

export async function cacheDocumentsToOfflineVault(docs: OfficeDocument[]): Promise<number> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DOCS, 'readwrite');
    const store = tx.objectStore(STORE_DOCS);
    const now = Date.now();
    for (const doc of docs) {
      const rec: OfflineCachedDocRecord = {
        id: doc.id,
        title: doc.title,
        type: doc.type,
        folder: doc.folder || 'Chung',
        doc,
        cachedAt: now,
        cloudUpdatedAt: doc.updatedAt || now,
        syncStatus: 'synced',
      };
      store.put(rec);
    }
    tx.oncomplete = () => {
      db.close();
      resolve(docs.length);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function listOfflineVaultDocs(): Promise<OfflineCachedDocRecord[]> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DOCS, 'readonly');
    const req = tx.objectStore(STORE_DOCS).getAll();
    req.onsuccess = () => {
      db.close();
      resolve((req.result as OfflineCachedDocRecord[]) || []);
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}

export async function saveOfflineBlobFile(file: File): Promise<OfflineBlobRecord> {
  const db = await openVaultDb();
  const record: OfflineBlobRecord = {
    id: `blob_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    name: file.name,
    mimeType: file.type || 'application/octet-stream',
    sizeBytes: file.size,
    savedAt: Date.now(),
    blob: file,
  };
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BLOBS, 'readwrite');
    tx.objectStore(STORE_BLOBS).put(record);
    tx.oncomplete = () => {
      db.close();
      resolve(record);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function listOfflineBlobFiles(): Promise<OfflineBlobRecord[]> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BLOBS, 'readonly');
    const req = tx.objectStore(STORE_BLOBS).getAll();
    req.onsuccess = () => {
      db.close();
      const rows = ((req.result as OfflineBlobRecord[]) || []).sort((a, b) => b.savedAt - a.savedAt);
      resolve(rows);
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}

export async function deleteOfflineBlobFile(id: string): Promise<void> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BLOBS, 'readwrite');
    tx.objectStore(STORE_BLOBS).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function enqueueOfflineSyncMutation(item: Omit<OfflineSyncQueueItem, 'id' | 'enqueuedAt'>): Promise<OfflineSyncQueueItem> {
  const db = await openVaultDb();
  const full: OfflineSyncQueueItem = {
    ...item,
    id: `sync_${item.docId}_${Date.now()}`,
    enqueuedAt: Date.now(),
  };
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    tx.objectStore(STORE_QUEUE).put(full);
    tx.oncomplete = () => {
      db.close();
      resolve(full);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function listOfflineSyncQueue(): Promise<OfflineSyncQueueItem[]> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readonly');
    const req = tx.objectStore(STORE_QUEUE).getAll();
    req.onsuccess = () => {
      db.close();
      const rows = ((req.result as OfflineSyncQueueItem[]) || []).sort((a, b) => a.enqueuedAt - b.enqueuedAt);
      resolve(rows);
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}

export async function removeOfflineSyncQueueItem(id: string): Promise<void> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    tx.objectStore(STORE_QUEUE).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function clearOfflineVaultAll(): Promise<void> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_DOCS, STORE_BLOBS, STORE_QUEUE], 'readwrite');
    tx.objectStore(STORE_DOCS).clear();
    tx.objectStore(STORE_BLOBS).clear();
    tx.objectStore(STORE_QUEUE).clear();
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

// ============================================================================
// 2. LIVE MULTI-CURSOR PRESENCE BUS (BroadcastChannel Cross-Tab Real-Time Sync)
// ============================================================================

export interface LivePeerCursor {
  peerId: string;
  name: string;
  color: string;
  docId: string;
  sectionLabel: string;
  cursorOffset: number;
  typing: boolean;
  lastSeen: number;
}

export type LiveCollabEvent =
  | { type: 'presence'; peer: LivePeerCursor }
  | { type: 'leave'; peerId: string; docId: string }
  | { type: 'doc_patch'; peerId: string; peerName: string; docId: string; html: string; updatedAt: number }
  | { type: 'comment_added'; peerId: string; docId: string; comment: LocalMentionComment };

export interface LocalMentionComment {
  id: string;
  docId: string;
  authorName: string;
  text: string;
  mentions: string[];
  resolved: boolean;
  createdAt: number;
}

export const COLLAB_COLORS = ['#2563eb', '#059669', '#d97706', '#dc2626', '#7c3aed', '#0891b2'];

export function createLiveCollabBus(onEvent: (ev: LiveCollabEvent) => void): {
  send: (ev: LiveCollabEvent) => void;
  close: () => void;
} {
  if (typeof BroadcastChannel === 'undefined') {
    return { send: () => {}, close: () => {} };
  }
  const channel = new BroadcastChannel('vinaoffice_live_collab_v1');
  channel.onmessage = (msg) => {
    if (msg.data && typeof msg.data === 'object') {
      onEvent(msg.data as LiveCollabEvent);
    }
  };
  return {
    send: (ev) => {
      try {
        channel.postMessage(ev);
      } catch {
        // ignore closed channel
      }
    },
    close: () => {
      try {
        channel.close();
      } catch {
        // ignore
      }
    },
  };
}

// ============================================================================
// 3. CRYPTOGRAPHIC SHA-256 HELPER FOR LEGAL VIETNAM E-SIGN
// ============================================================================

export async function computeSha256Hex(input: string | ArrayBuffer): Promise<string> {
  const bytes =
    typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

// ============================================================================
// 4. LIVE DATA LINKING (VinaSheet -> VinaDoc & VinaSlide Sync Engine)
// ============================================================================

export interface LiveDataLinkBinding {
  id: string;
  sourceExcelDocId: string;
  sourceExcelTitle: string;
  targetDocId: string;
  targetDocTitle: string;
  targetType: 'word' | 'ppt';
  includeKpiBar: boolean;
  lastSyncedAt: number;
  lastRowCount: number;
  lastTotalNumeric: number;
}

const LIVE_LINKS_STORAGE_KEY = 'vinaoffice_live_sheet_links_v1';

export function loadLiveDataLinks(): LiveDataLinkBinding[] {
  try {
    const raw = localStorage.getItem(LIVE_LINKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLiveDataLinks(links: LiveDataLinkBinding[]): void {
  try {
    localStorage.setItem(LIVE_LINKS_STORAGE_KEY, JSON.stringify(links.slice(0, 60)));
  } catch {
    // ignore
  }
}

function escapeHtmlSafe(v: string): string {
  return v
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildLiveLinkedHtmlBlock(
  linkId: string,
  excelDoc: OfficeDocument,
  includeKpiBar = true
): { htmlBlock: string; rowCount: number; totalNumeric: number } {
  const snap = extractExcelSheetSnapshot(excelDoc.payload as ExcelPayload);
  const syncedStr = new Date().toLocaleString('vi-VN');
  const maxCols = Math.max(1, snap.headers.length);
  const headerCells = snap.headers
    .slice(0, 8)
    .map(
      (h) =>
        `<th style="border:1px solid #cbd5e1;padding:6px 8px;background:#f1f5f9;text-align:left;font-size:12px;">${escapeHtmlSafe(
          h || 'Cột'
        )}</th>`
    )
    .join('');
  const bodyRows = snap.rows
    .slice(0, 12)
    .map(
      (row) =>
        `<tr>${row
          .slice(0, Math.min(8, maxCols))
          .map(
            (cell) =>
              `<td style="border:1px solid #cbd5e1;padding:5px 8px;font-size:12px;">${escapeHtmlSafe(
                cell || ''
              )}</td>`
          )
          .join('')}</tr>`
    )
    .join('');

  const kpiHtml = includeKpiBar
    ? `<p style="margin:6px 0 8px 0;font-size:12px;color:#065f46;"><strong>KPI Đồng bộ sống:</strong> ${
        snap.rows.length
      } dòng dữ liệu · Tổng cột <em>${escapeHtmlSafe(snap.numericColName)}</em>: <strong>${snap.totalNumeric.toLocaleString(
        'vi-VN'
      )}</strong></p>`
    : '';

  const htmlBlock = `<div data-vina-link-id="${escapeHtmlSafe(
    linkId
  )}" style="border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;margin:12px 0;background:#f8fafc;">
  <p style="margin:0 0 4px 0;font-size:13px;"><strong>📊 Dữ liệu liên kết sống từ VinaSheet: ${escapeHtmlSafe(
    excelDoc.title
  )} (${escapeHtmlSafe(snap.sheetName)})</strong></p>
  <p style="margin:0 0 6px 0;font-size:11px;color:#64748b;">Cập nhật lúc: ${escapeHtmlSafe(syncedStr)} · Mã liên kết: ${escapeHtmlSafe(
    linkId
  )}</p>
  ${kpiHtml}
  <table style="width:100%;border-collapse:collapse;background:#ffffff;">
    <thead><tr>${headerCells}</tr></thead>
    <tbody>${bodyRows}</tbody>
  </table>
</div>`;

  return {
    htmlBlock,
    rowCount: snap.rows.length,
    totalNumeric: snap.totalNumeric,
  };
}

export function upsertLiveBlockIntoWordPayload(
  wordPayload: WordPayload,
  linkId: string,
  excelDoc: OfficeDocument,
  includeKpiBar = true
): { nextPayload: WordPayload; rowCount: number; totalNumeric: number } {
  const { htmlBlock, rowCount, totalNumeric } = buildLiveLinkedHtmlBlock(
    linkId,
    excelDoc,
    includeKpiBar
  );
  const currentHtml = wordPayload.html || '';
  const regex = new RegExp(
    `<div[^>]*data-vina-link-id=["']${linkId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'][\\s\\S]*?<\\/table>\\s*<\\/div>`,
    'i'
  );
  const nextHtml = regex.test(currentHtml)
    ? currentHtml.replace(regex, htmlBlock)
    : `${currentHtml}\n${htmlBlock}`;

  return {
    nextPayload: {
      ...wordPayload,
      html: nextHtml,
    },
    rowCount,
    totalNumeric,
  };
}

export function upsertLiveSlideIntoPptPayload(
  pptPayload: PptPayload,
  linkId: string,
  excelDoc: OfficeDocument
): { nextPayload: PptPayload; rowCount: number; totalNumeric: number } {
  const snap = extractExcelSheetSnapshot(excelDoc.payload as ExcelPayload);
  const syncedStr = new Date().toLocaleTimeString('vi-VN');
  const slideId = `live_link_slide_${linkId}`;

  const topBullets = snap.chartData
    .slice(0, 6)
    .map((d) => `${d.label}: ${d.value.toLocaleString('vi-VN')}`)
    .join('\n');

  const newSlide = {
    id: slideId,
    title: `Dữ liệu sống: ${excelDoc.title}`,
    layout: 'bullets' as const,
    speakerNotes: `Slide liên kết dữ liệu sống từ VinaSheet "${excelDoc.title}" (${snap.sheetName}). Đồng bộ lúc ${syncedStr}.`,
    elements: [
      {
        id: `${slideId}_h`,
        type: 'heading' as const,
        x: 6,
        y: 8,
        w: 88,
        h: 12,
        content: `${excelDoc.title} — ${snap.sheetName}`,
        fontSize: 28,
        bold: true,
        align: 'left' as const,
      },
      {
        id: `${slideId}_sub`,
        type: 'text' as const,
        x: 6,
        y: 21,
        w: 88,
        h: 8,
        content: `Tổng ${snap.numericColName}: ${snap.totalNumeric.toLocaleString('vi-VN')} · ${snap.rows.length} dòng · Cập nhật lúc ${syncedStr}`,
        fontSize: 15,
        color: '#047857',
        align: 'left' as const,
      },
      {
        id: `${slideId}_b`,
        type: 'bullets' as const,
        x: 6,
        y: 32,
        w: 88,
        h: 56,
        content: topBullets || 'Chưa có dữ liệu số trong bảng tính nguồn.',
        fontSize: 17,
        align: 'left' as const,
      },
    ],
  };

  const slides = Array.isArray(pptPayload.slides) ? [...pptPayload.slides] : [];
  const existingIdx = slides.findIndex((s) => s.id === slideId);
  if (existingIdx >= 0) {
    slides[existingIdx] = newSlide;
  } else {
    slides.push(newSlide);
  }

  return {
    nextPayload: {
      ...pptPayload,
      slides,
      activeSlideIndex: existingIdx >= 0 ? existingIdx : slides.length - 1,
    },
    rowCount: snap.rows.length,
    totalNumeric: snap.totalNumeric,
  };
}
