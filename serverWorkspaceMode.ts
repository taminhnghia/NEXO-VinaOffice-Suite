import { AsyncLocalStorage } from 'node:async_hooks';

export type WorkspaceMode = 'production' | 'demo';

export const workspaceModeStorage = new AsyncLocalStorage<WorkspaceMode>();

export function getWorkspaceMode(): WorkspaceMode {
  return workspaceModeStorage.getStore() ?? 'production';
}

export function isDemoWorkspaceMode(): boolean {
  return getWorkspaceMode() === 'demo';
}

export function runWithWorkspaceMode<T>(mode: WorkspaceMode, fn: () => T): T {
  return workspaceModeStorage.run(mode, fn);
}

/**
 * Recursively zeroes out all arrays ([]) and numeric counters (0) from a demo seed object
 * so Production workspaces boot cleanly at 0 while preserving structural/auth fields listed in keepKeys.
 */
export function zeroOutSeedObject<T>(seed: T, keepKeys: string[] = []): T {
  if (!seed || typeof seed !== 'object' || Array.isArray(seed)) {
    return (Array.isArray(seed) ? [] : seed) as T;
  }
  const keep = new Set(keepKeys);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(seed as Record<string, unknown>)) {
    if (keep.has(k)) {
      out[k] = v;
    } else if (Array.isArray(v)) {
      out[k] = [];
    } else if (typeof v === 'number') {
      out[k] = 0;
    } else if (v && typeof v === 'object') {
      out[k] = zeroOutSeedObject(v);
    } else {
      out[k] = v;
    }
  }
  return out as T;
}
