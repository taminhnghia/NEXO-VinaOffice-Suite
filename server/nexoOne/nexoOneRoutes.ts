import crypto from 'crypto';
import type express from 'express';
import { sanitizeText, sendApiError } from '../middleware/requestContext.js';
import type { StorageAdapter } from '../persistence/storageAdapter.js';
import {
  ALLOWED_NEXO_ONE_EVENTS,
  createEmptyNexoOneStore,
  sanitizePartnerMetadata,
  verifyNexoOneSignature,
  type NexoOneEventRecord,
  type NexoOneEventType,
  type NexoOneStore,
} from './nexoOneService.js';

export interface NexoOneRoutesDeps {
  storageAdapter: StorageAdapter;
  getCatalog: () => unknown;
}

const NEXO_ONE_STORE_KEY = 'nexo_one_v213_events';

export function registerNexoOneRoutes(app: express.Express, deps: NexoOneRoutesDeps) {
  // Public versioned contract catalog (non-sensitive pricing tiers only)
  app.get('/api/v2/nexo-one/public/catalog', (_req, res) => {
    res.json({
      ok: true,
      contractVersion: 'v1',
      platform: 'NEXO ERP & VinaOffice Suite',
      partnerPlatform: 'https://nexoone.asia/',
      catalog: deps.getCatalog(),
      supportedEvents: ALLOWED_NEXO_ONE_EVENTS,
      payoutsEnabled: false,
      notice: 'Commission eligibility events only; payouts require verified external billing reconciliation.',
    });
  });

  // Service-to-service signed webhook / event ingestion
  app.post('/api/v2/nexo-one/webhooks/events', async (req, res) => {
    const rawBody = JSON.stringify(req.body ?? {});
    const signature = String(req.headers['x-nexo-signature'] || '');
    const timestamp = String(req.headers['x-nexo-timestamp'] || '');

    const verified = verifyNexoOneSignature({ rawBody, signature, timestamp });
    if (!verified.ok) {
      sendApiError(req, res, verified.status, verified.code, verified.reason);
      return;
    }

    const eventType = sanitizeText(req.body?.eventType, 64) as NexoOneEventType;
    if (!ALLOWED_NEXO_ONE_EVENTS.includes(eventType)) {
      sendApiError(req, res, 400, 'UNSUPPORTED_EVENT_TYPE', 'Loại sự kiện NEXO One không được hỗ trợ.');
      return;
    }

    const partnerId = sanitizeText(req.body?.partnerId, 64);
    const idempotencyKey = sanitizeText(req.body?.idempotencyKey, 160);
    if (!partnerId || !idempotencyKey) {
      sendApiError(req, res, 400, 'MISSING_REQUIRED_FIELDS', 'Bắt buộc có partnerId và idempotencyKey.');
      return;
    }

    try {
      const record = await deps.storageAdapter.withLock(NEXO_ONE_STORE_KEY, async () => {
        const env = await deps.storageAdapter.get<NexoOneStore>(NEXO_ONE_STORE_KEY, createEmptyNexoOneStore());
        if (env.data.processedKeys[idempotencyKey]) {
          return null;
        }
        const ev: NexoOneEventRecord = {
          id: `noev_${crypto.randomBytes(6).toString('hex')}`,
          contractVersion: 'v1',
          partnerId,
          eventType,
          idempotencyKey,
          referralCode: sanitizeText(req.body?.referralCode, 64) || undefined,
          tenantId: sanitizeText(req.body?.tenantId, 64) || undefined,
          status: eventType === 'commission.eligible' ? 'pending_review' : 'accepted',
          metadata: sanitizePartnerMetadata(req.body?.metadata),
          receivedAt: new Date().toISOString(),
        };
        env.data.events.unshift(ev);
        if (env.data.events.length > 1000) env.data.events.length = 1000;
        env.data.processedKeys[idempotencyKey] = ev.id;
        await deps.storageAdapter.set(NEXO_ONE_STORE_KEY, env.data, { updatedBy: `partner:${partnerId}` });
        return ev;
      });

      if (!record) {
        sendApiError(req, res, 409, 'WEBHOOK_REPLAY_DETECTED', `Sự kiện ${idempotencyKey} đã được xử lý trước đó.`);
        return;
      }
      res.status(200).json({ ok: true, event: record });
    } catch (err) {
      sendApiError(req, res, 500, 'NEXO_ONE_INGEST_FAILED', err instanceof Error ? err.message : 'Failed to process partner event.');
    }
  });
}
