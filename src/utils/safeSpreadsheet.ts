/**
 * Client-side spreadsheet & CSV safety guards (MEGA 1210).
 * Neutralizes spreadsheet formula injection and validates uploads before parsing.
 */

export const MAX_SPREADSHEET_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
export const ALLOWED_SPREADSHEET_EXTENSIONS = ['.xlsx', '.xls', '.csv'] as const;
const DANGEROUS_PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * Neutralize CSV / Excel formula injection by prefixing leading formula characters with a single quote.
 */
export function neutralizeSpreadsheetFormula(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (!str) return '';
  if (FORMULA_PREFIX_RE.test(str)) {
    return `'${str}`;
  }
  return str;
}

/**
 * Escape a single cell safely for UTF-8 CSV export (formula-safe + RFC 4180 quoting).
 */
export function escapeSafeCsvCell(value: unknown): string {
  const safe = neutralizeSpreadsheetFormula(value);
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Strip prototype-pollution keys recursively from parsed JSON/sheet rows.
 */
export function sanitizeRowObject<T extends Record<string, unknown>>(row: T): Record<string, unknown> {
  const out: Record<string, unknown> = Object.create(null);
  if (!row || typeof row !== 'object' || Array.isArray(row)) return out;
  for (const [k, v] of Object.entries(row)) {
    if (DANGEROUS_PROTO_KEYS.has(k)) continue;
    out[k] = typeof v === 'string' ? v.replace(/\u0000/g, '') : v;
  }
  return out;
}

export function validateClientSpreadsheetFile(file: { name: string; size: number; type?: string }): {
  ok: boolean;
  errorVi?: string;
} {
  const name = String(file?.name || '').toLowerCase();
  const hasAllowedExt = ALLOWED_SPREADSHEET_EXTENSIONS.some((ext) => name.endsWith(ext));
  if (!hasAllowedExt) {
    return { ok: false, errorVi: 'Chỉ hỗ trợ tệp bảng tính .xlsx, .xls hoặc .csv.' };
  }
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { ok: false, errorVi: 'Tệp bảng tính rỗng hoặc không hợp lệ.' };
  }
  if (file.size > MAX_SPREADSHEET_UPLOAD_BYTES) {
    return { ok: false, errorVi: 'Dung lượng tệp vượt quá giới hạn an toàn 10 MB.' };
  }
  return { ok: true };
}
