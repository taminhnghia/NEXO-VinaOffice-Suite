/**
 * Server-side spreadsheet security guards (MEGA 1210).
 * Mitigates risk from xlsx@0.18.5 advisories (prototype pollution, ReDoS / oversized inputs,
 * malformed files, formula injection) without blindly removing Excel import/export support.
 */

export const MAX_SPREADSHEET_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_SPREADSHEET_SHEETS = 20;
export const MAX_SPREADSHEET_ROWS_PER_SHEET = 5_000;
export const MAX_SPREADSHEET_COLS_PER_ROW = 120;
export const MAX_SPREADSHEET_CELL_CHARS = 4_000;

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const ALLOWED_EXT_RE = /\.(xlsx|xls|csv)$/i;
const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

export const ALLOWED_SPREADSHEET_MIMES = new Set([
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'text/csv',
  'application/csv',
  'application/octet-stream',
]);

export interface SpreadsheetValidationResult {
  ok: boolean;
  code?: 'INVALID_EXTENSION' | 'INVALID_MIME' | 'EMPTY_FILE' | 'FILE_TOO_LARGE' | 'INVALID_MAGIC_BYTES' | 'TOO_MANY_ROWS' | 'INVALID_PAYLOAD';
  messageVi?: string;
}

/**
 * Validate uploaded spreadsheet binary header & limits prior to parsing with xlsx.
 * Rejects executable/HTML/script payloads masquerading as .xlsx or .xls.
 */
export function validateSpreadsheetUpload(input: {
  filename: string;
  mimeType?: string;
  buffer: Buffer;
}): SpreadsheetValidationResult {
  const filename = String(input.filename || '').trim();
  if (!filename || !ALLOWED_EXT_RE.test(filename)) {
    return {
      ok: false,
      code: 'INVALID_EXTENSION',
      messageVi: 'Chỉ chấp nhận tệp bảng tính có phần mở rộng .xlsx, .xls hoặc .csv.',
    };
  }
  if (input.mimeType && !ALLOWED_SPREADSHEET_MIMES.has(input.mimeType.toLowerCase().split(';')[0].trim())) {
    return {
      ok: false,
      code: 'INVALID_MIME',
      messageVi: 'Định dạng MIME của tệp không được hỗ trợ cho bảng tính.',
    };
  }
  const buf = input.buffer;
  if (!Buffer.isBuffer(buf) || buf.length === 0) {
    return {
      ok: false,
      code: 'EMPTY_FILE',
      messageVi: 'Tệp bảng tính rỗng.',
    };
  }
  if (buf.length > MAX_SPREADSHEET_BYTES) {
    return {
      ok: false,
      code: 'FILE_TOO_LARGE',
      messageVi: `Dung lượng tệp vượt quá giới hạn ${Math.round(MAX_SPREADSHEET_BYTES / (1024 * 1024))} MB.`,
    };
  }

  const lower = filename.toLowerCase();
  if (lower.endsWith('.xlsx')) {
    // ZIP magic bytes: 50 4B 03 04 (or empty/spanned ZIP variants)
    const isZip = buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 0x03 || buf[2] === 0x05 || buf[2] === 0x07);
    if (!isZip) {
      return {
        ok: false,
        code: 'INVALID_MAGIC_BYTES',
        messageVi: 'Tệp .xlsx không hợp lệ (sai chữ ký nhị phân ZIP).',
      };
    }
  } else if (lower.endsWith('.xls')) {
    // OLE Compound File magic bytes: D0 CF 11 E0 A1 B1 1A E1
    const isOle =
      buf.length >= 8 &&
      buf[0] === 0xd0 &&
      buf[1] === 0xcf &&
      buf[2] === 0x11 &&
      buf[3] === 0xe0 &&
      buf[4] === 0xa1 &&
      buf[5] === 0xb1 &&
      buf[6] === 0x1a &&
      buf[7] === 0xe1;
    if (!isOle) {
      return {
        ok: false,
        code: 'INVALID_MAGIC_BYTES',
        messageVi: 'Tệp .xls không hợp lệ (sai chữ ký OLE2).',
      };
    }
  } else if (lower.endsWith('.csv')) {
    // Reject binary null bytes or obvious HTML/script headers in CSV uploads
    const head = buf.subarray(0, Math.min(buf.length, 512));
    if (head.includes(0x00)) {
      return {
        ok: false,
        code: 'INVALID_MAGIC_BYTES',
        messageVi: 'Tệp .csv chứa dữ liệu nhị phân không hợp lệ.',
      };
    }
    const sample = head.toString('utf8').trimStart().toLowerCase();
    if (sample.startsWith('<!doctype html') || sample.startsWith('<html') || sample.startsWith('<script')) {
      return {
        ok: false,
        code: 'INVALID_MAGIC_BYTES',
        messageVi: 'Tệp .csv bị từ chối vì chứa nội dung HTML/script.',
      };
    }
  }

  return { ok: true };
}

/**
 * Neutralize spreadsheet formula injection (=, +, -, @, \t, \r) on export or untrusted preview.
 */
export function neutralizeFormulaCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value).slice(0, MAX_SPREADSHEET_CELL_CHARS);
  if (!str) return '';
  return FORMULA_PREFIX_RE.test(str) ? `'${str}` : str;
}

/**
 * Deeply clone parsed import rows while stripping prototype-pollution keys
 * (__proto__, constructor, prototype) and capping row/column/cell sizes.
 */
export function sanitizeImportRows(rawRows: unknown[]): {
  ok: boolean;
  rows: Array<Record<string, unknown>>;
  strippedKeysCount: number;
  errorVi?: string;
} {
  if (!Array.isArray(rawRows)) {
    return { ok: false, rows: [], strippedKeysCount: 0, errorVi: 'Dữ liệu bảng tính phải là một danh sách dòng.' };
  }
  if (rawRows.length > MAX_SPREADSHEET_ROWS_PER_SHEET) {
    return {
      ok: false,
      rows: [],
      strippedKeysCount: 0,
      errorVi: `Số dòng vượt quá giới hạn an toàn (${MAX_SPREADSHEET_ROWS_PER_SHEET.toLocaleString('vi-VN')} dòng/sheet).`,
    };
  }

  let strippedKeysCount = 0;
  const rows: Array<Record<string, unknown>> = [];
  for (const item of rawRows) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const src = item as Record<string, unknown>;
    const clean: Record<string, unknown> = Object.create(null);
    let colCount = 0;
    for (const key of Object.keys(src)) {
      if (DANGEROUS_KEYS.has(key)) {
        strippedKeysCount += 1;
        continue;
      }
      if (colCount >= MAX_SPREADSHEET_COLS_PER_ROW) break;
      colCount += 1;
      const val = src[key];
      if (typeof val === 'string') {
        clean[key] = val.replace(/\u0000/g, '').slice(0, MAX_SPREADSHEET_CELL_CHARS);
      } else if (typeof val === 'number' || typeof val === 'boolean' || val === null) {
        clean[key] = val;
      } else {
        clean[key] = String(val ?? '').slice(0, MAX_SPREADSHEET_CELL_CHARS);
      }
    }
    rows.push(clean);
  }
  return { ok: true, rows, strippedKeysCount };
}
