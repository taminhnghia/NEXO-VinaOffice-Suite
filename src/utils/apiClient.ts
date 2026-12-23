import { memberAuthFetch } from './memberAuth';

export interface ApiClientResponse<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
  code?: string;
  requestId?: string;
}

/**
 * Unified authenticated API client wrapping memberAuthFetch.
 * Attaches Bearer session token, X-Tenant-Id / X-Company-Id / X-Branch-Id headers,
 * parses JSON safely, and surfaces X-Request-Id for incident correlation.
 */
export async function apiRequest<T = Record<string, unknown>>(
  url: string,
  init: RequestInit = {}
): Promise<ApiClientResponse<T>> {
  try {
    const res = await memberAuthFetch(url, init);
    const requestId = res.headers.get('x-request-id') || undefined;
    const ct = res.headers.get('content-type') || '';
    const isJson = ct.includes('application/json');
    const body = isJson ? ((await res.json()) as Record<string, unknown>) : undefined;

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: typeof body?.error === 'string' ? body.error : `HTTP ${res.status}`,
        code: typeof body?.code === 'string' ? body.code : undefined,
        requestId: typeof body?.requestId === 'string' ? body.requestId : requestId,
      };
    }

    return {
      ok: true,
      status: res.status,
      data: body as T,
      requestId,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: err instanceof Error ? err.message : 'Network request failed',
      code: 'NETWORK_ERROR',
    };
  }
}

export const apiClient = {
  get: <T = Record<string, unknown>>(url: string) => apiRequest<T>(url, { method: 'GET' }),
  post: <T = Record<string, unknown>>(url: string, payload?: unknown) =>
    apiRequest<T>(url, {
      method: 'POST',
      body: payload !== undefined ? JSON.stringify(payload) : undefined,
    }),
  put: <T = Record<string, unknown>>(url: string, payload?: unknown) =>
    apiRequest<T>(url, {
      method: 'PUT',
      body: payload !== undefined ? JSON.stringify(payload) : undefined,
    }),
  patch: <T = Record<string, unknown>>(url: string, payload?: unknown) =>
    apiRequest<T>(url, {
      method: 'PATCH',
      body: payload !== undefined ? JSON.stringify(payload) : undefined,
    }),
  delete: <T = Record<string, unknown>>(url: string) => apiRequest<T>(url, { method: 'DELETE' }),
};
