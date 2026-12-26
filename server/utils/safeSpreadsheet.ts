/**
 * Server-side spreadsheet security guards (MEGA 1210 & MEGA 1480).
 *
 * IMPORTANT: File signatures and post-parse sanitization reduce exposure to xlsx@0.18.5
 * issues, AND pre-parse ZIP header inspection blocks zip-bombs, excessive entry counts,
 * and archive path traversal. Full replacement of xlsx@0.18.5 across ~30 UI screens
 * remains an explicitly documented migration item.
 */

export const MAX_SPREADSHEET_BYTES = 10 * 1024 * 1024; // 10 MB compressed
export const MAX_UNCOMPRESSED_ZIP_BYTES = 25 * 1024 * 1024; // 25 MB decompressed total
export const MAX_ZIP_ENTRIES = 250;
export const MAX_COMPRESSION_RATIO = 50; // for entries > 1 MB uncompressed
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
  code?:
    | 'INVALID_EXTENSION'
    | 'INVALID_MIME'
    | 'EMPTY_FILE'
    | 'FILE_TOO_LARGE'
    | 'INVALID_MAGIC_BYTES'
    | 'ZIP_BOMB_LIMIT_EXCEEDED'
    | 'SUSPICIOUS_COMPRESSION_RATIO'
    | 'TOO_MANY_ARCHIVE_ENTRIES'
    | 'UNSAFE_ARCHIVE_ENTRY'
    | 'TOO_MANY_ROWS'
    | 'INVALID_PAYLOAD';
  messageVi?: string;
}

/**
 * Inspect ZIP Central Directory / Local File Headers BEFORE passing .xlsx buffers to parser (MEGA 1480).
 * Blocks zip-bombs, excessive entry counts, suspicious compression ratios, and path traversal entries.
 */
export function inspectZipUncompressedBounds(buf: Buffer): SpreadsheetValidationResult {
  let offset = 0;
  let entryCount = 0;
  let totalUncompressed = 0;

  while (offset + 30 <= buf.length) {
    const sig = buf.readUInt32LE(offset);
    // Stop cleanly when reaching Central Directory (0x02014b50) or End of CD (0x06054b50)
    if (sig === 0x02014b50 || sig === 0x06054b50) break;
    if (sig !== 0x04034b50) break;

    entryCount += 1;
    if (entryCount > MAX_ZIP_ENTRIES) {
      return {
        ok: false,
        code: 'TOO_MANY_ARCHIVE_ENTRIES',
        messageVi: `Tệp .xlsx chứa quá nhiều mục nội bộ (vượt ngưỡng ${MAX_ZIP_ENTRIES}).`,
      };
    }

    const compressedSize = buf.readUInt32LE(offset + 18);
    const uncompressedSize = buf.readUInt32LE(offset + 22);
    const fileNameLen = buf.readUInt16LE(offset + 26);
    const extraLen = buf.readUInt16LE(offset + 28);

    const nameStart = offset + 30;
    const nameEnd = nameStart + fileNameLen;
    if (nameEnd > buf.length) break;

    const entryName = buf.subarray(nameStart, nameEnd).toString('utf8');
    if (entryName.includes('..') || entryName.startsWith('/') || entryName.startsWith('\\') || /^[A-Za-z]:/.test(entryName)) {
      return {
        ok: false,
        code: 'UNSAFE_ARCHIVE_ENTRY',
        messageVi: 'Tệp .xlsx bị từ chối vì chứa đường dẫn nội bộ không an toàn.',
      };
    }

    totalUncompressed += uncompressedSize;
    if (totalUncompressed > MAX_UNCOMPRESSED_ZIP_BYTES) {
      return {
        ok: false,
        code: 'ZIP_BOMB_LIMIT_EXCEEDED',
        messageVi: `Dung lượng giải nén của tệp .xlsx vượt quá giới hạn an toàn ${Math.round(MAX_UNCOMPRESSED_ZIP_BYTES / (1024 * 1024))} MB.`,
      };
    }

    if (uncompressedSize > 1024 * 1024 && compressedSize > 0) {
      const ratio = uncompressedSize / compressedSize;
      if (ratio > MAX_COMPRESSION_RATIO) {
        return {
          ok: false,
          code: 'SUSPICIOUS_COMPRESSION_RATIO',
          messageVi: 'Tệp .xlsx bị từ chối vì tỷ lệ nén bất thường (nguy cơ zip-bomb).',
        };
      }
    }

    const nextOffset = nameEnd + extraLen + compressedSize;
    if (nextOffset <= offset) break;
    offset = nextOffset;
  }

  return { ok: true };
}

/**
 * Validate uploaded spreadsheet binary header, ZIP decompression bounds & limits prior to parsing.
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
    const isZip = buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 0x03 || buf[2] === 0x05 || buf[2] === 0x07);
    if (!isZip) {
      return {
        ok: false,
        code: 'INVALID_MAGIC_BYTES',
        messageVi: 'Tệp .xlsx không hợp lệ (sai chữ ký nhị phân ZIP).',
      };
    }
    const zipCheck = inspectZipUncompressedBounds(buf);
    if (!zipCheck.ok) return zipCheck;
  } else if (lower.endsWith('.xls')) {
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
 * Neutralize spreadsheet formula injection (=, +, -, @, \t, \r) on untrusted export/preview.
 */
export function neutralizeFormulaCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value).slice(0, MAX_SPREADSHEET_CELL_CHARS);
  if (!str) return '';
  return FORMULA_PREFIX_RE.test(str) ? `'${str}` : str;
}

/**
 * Deeply clone parsed import rows while stripping unsafe prototype keys
 * and capping row/column/cell sizes.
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
