import { memberAuthFetch } from './memberAuth';

export interface ApiClientResponse<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
  code?: string;
  requestId?: string;
}

export interface ApiRequestOptions {
  /** Request timeout in milliseconds (default: 15000ms). */
  timeoutMs?: number;
  /** Retry count for transient failures (only safe for GET/HEAD or writes with idempotencyKey). */
  retries?: number;
  /** Required for safely retrying financial/stateful write operations. */
  idempotencyKey?: string;
}

const TRANSIENT_STATUSES = new Set([502, 503, 504]);

function isSafeToRetry(method: string, idempotencyKey?: string): boolean {
  const m = method.toUpperCase();
  if (m === 'GET' || m === 'HEAD') return true;
  return Boolean(idempotencyKey && idempotencyKey.trim().length >= 4);
}

/**
 * Unified authenticated API client V2 wrapping memberAuthFetch.
 * - Attaches Bearer session token & X-Tenant-Id / X-Company-Id / X-Branch-Id headers.
 * - Enforces request timeout & external AbortSignal cancellation.
 * - Safe retry policy (never retries non-idempotent financial writes).
 * - Dispatches 'nexo:auth-expired' event on HTTP 401 for clean session recovery.
 */
export async function apiRequest<T = Record<string, unknown>>(
  url: string,
  init: RequestInit = {},
  options: ApiRequestOptions = {}
): Promise<ApiClientResponse<T>> {
  const method = String(init.method || 'GET').toUpperCase();
  const timeoutMs = Math.max(1000, Math.min(60_000, options.timeoutMs ?? 15_000));
  const maxRetries = isSafeToRetry(method, options.idempotencyKey)
    ? Math.max(0, Math.min(3, options.retries ?? (method === 'GET' ? 1 : 0)))
    : 0;

  const headers = new Headers(init.headers || {});
  if (options.idempotencyKey) {
    headers.set('Idempotency-Key', options.idempotencyKey.trim());
  }

  let lastErr: ApiClientResponse<T> = {
    ok: false,
    status: 0,
    error: 'Network request failed',
    code: 'NETWORK_ERROR',
  };

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort('TIMEOUT'), timeoutMs);
    const onExternalAbort = () => controller.abort(init.signal?.reason || 'ABORTED');
    if (init.signal) {
      if (init.signal.aborted) {
        clearTimeout(timer);
        return { ok: false, status: 0, error: 'Request cancelled', code: 'REQUEST_ABORTED' };
      }
      init.signal.addEventListener('abort', onExternalAbort, { once: true });
    }

    try {
      const res = await memberAuthFetch(url, { ...init, headers, signal: controller.signal });
      const requestId = res.headers.get('x-request-id') || undefined;
      const ct = res.headers.get('content-type') || '';
      const isJson = ct.includes('application/json');
      const body = isJson ? ((await res.json()) as Record<string, unknown>) : undefined;

      if (res.status === 401 && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('nexo:auth-expired', { detail: { url, requestId } }));
      }

      if (!res.ok) {
        lastErr = {
          ok: false,
          status: res.status,
          error: typeof body?.error === 'string' ? body.error : `HTTP ${res.status}`,
          code: typeof body?.code === 'string' ? body.code : undefined,
          requestId: typeof body?.requestId === 'string' ? body.requestId : requestId,
        };
        if (attempt < maxRetries && TRANSIENT_STATUSES.has(res.status)) {
          await new Promise((r) => setTimeout(r, 150 * Math.pow(2, attempt)));
          continue;
        }
        return lastErr;
      }

      return {
        ok: true,
        status: res.status,
        data: body as T,
        requestId,
      };
    } catch (err) {
      const aborted = controller.signal.aborted;
      const timedOut = controller.signal.reason === 'TIMEOUT';
      lastErr = {
        ok: false,
        status: 0,
        error: timedOut
          ? 'Yêu cầu quá thời gian chờ.'
          : aborted
            ? 'Yêu cầu đã bị hủy.'
            : err instanceof Error
              ? err.message
              : 'Network request failed',
        code: timedOut ? 'REQUEST_TIMEOUT' : aborted ? 'REQUEST_ABORTED' : 'NETWORK_ERROR',
      };
      if (aborted && !timedOut) return lastErr;
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 150 * Math.pow(2, attempt)));
        continue;
      }
      return lastErr;
    } finally {
      clearTimeout(timer);
      if (init.signal) init.signal.removeEventListener('abort', onExternalAbort);
    }
  }

  return lastErr;
}

export const apiClient = {
  get: <T = Record<string, unknown>>(url: string, options?: ApiRequestOptions) =>
    apiRequest<T>(url, { method: 'GET' }, options),
  post: <T = Record<string, unknown>>(url: string, payload?: unknown, options?: ApiRequestOptions) =>
    apiRequest<T>(
      url,
      {
        method: 'POST',
        body: payload !== undefined ? JSON.stringify(payload) : undefined,
      },
      options
    ),
  put: <T = Record<string, unknown>>(url: string, payload?: unknown, options?: ApiRequestOptions) =>
    apiRequest<T>(
      url,
      {
        method: 'PUT',
        body: payload !== undefined ? JSON.stringify(payload) : undefined,
      },
      options
    ),
  patch: <T = Record<string, unknown>>(url: string, payload?: unknown, options?: ApiRequestOptions) =>
    apiRequest<T>(
      url,
      {
        method: 'PATCH',
        body: payload !== undefined ? JSON.stringify(payload) : undefined,
      },
      options
    ),
  delete: <T = Record<string, unknown>>(url: string, options?: ApiRequestOptions) =>
    apiRequest<T>(url, { method: 'DELETE' }, options),
};
