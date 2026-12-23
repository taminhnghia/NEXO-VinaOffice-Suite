export type RealtimeProviderMode =
  | 'stateful_ws'
  | 'managed_external'
  | 'graceful_polling_fallback';

export interface RealtimeConfigStatus {
  mode: RealtimeProviderMode;
  persistentWsSupported: boolean;
  endpointUrl: string | null;
  pollingIntervalMs: number;
  note: string;
}

export function resolveRealtimeProviderConfig(isVercelServerless: boolean): RealtimeConfigStatus {
  const externalUrl = String(process.env.NEXO_REALTIME_WS_URL || '').trim();
  if (externalUrl && /^wss?:\/\//i.test(externalUrl)) {
    return {
      mode: 'managed_external',
      persistentWsSupported: true,
      endpointUrl: externalUrl,
      pollingIntervalMs: 15_000,
      note: 'Using externally hosted stateful WebSocket / realtime provider.',
    };
  }
  if (isVercelServerless) {
    return {
      mode: 'graceful_polling_fallback',
      persistentWsSupported: false,
      endpointUrl: null,
      pollingIntervalMs: 15_000,
      note: 'Vercel Serverless does not support persistent WebSocket upgrades. Using safe HTTP polling fallback until NEXO_REALTIME_WS_URL is configured.',
    };
  }
  return {
    mode: 'stateful_ws',
    persistentWsSupported: true,
    endpointUrl: null,
    pollingIntervalMs: 30_000,
    note: 'Using embedded WebSocket server on stateful Node runtime.',
  };
}
