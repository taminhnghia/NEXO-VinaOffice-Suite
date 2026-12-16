import { colIndexToLetter, parseCellRef } from './formulaEngine';

export interface FlashFillResult {
  filledCells: Record<string, string>;
  count: number;
  ruleLabelVi: string;
  ruleLabelEn: string;
}

function toTitleCase(input: string): string {
  return input
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : ''))
    .join(' ');
}

function normalizeText(v: unknown): string {
  return String(v ?? '').trim();
}

function getRowInputs(
  cells: Record<string, string>,
  evaluatedMap: Record<string, string | number | boolean>,
  row: number,
  targetColIdx: number
): string[] {
  const vals: string[] = [];
  for (let c = 0; c < targetColIdx; c += 1) {
    const key = `${colIndexToLetter(c)}${row}`;
    const raw = evaluatedMap[key] !== undefined ? evaluatedMap[key] : cells[key];
    vals.push(normalizeText(raw));
  }
  return vals;
}

/**
 * Smart client-side Flash Fill (Ctrl+E) engine for VinaSheet.
 * Inspects populated examples in the active column against adjacent left columns,
 * infers the best transformation rule, and fills remaining populated rows below.
 */
export function runFlashFill(params: {
  cells: Record<string, string>;
  evaluatedMap: Record<string, string | number | boolean>;
  anchorCell: string;
  maxRow: number;
}): FlashFillResult {
  const { cells, evaluatedMap, anchorCell, maxRow } = params;
  const ref = parseCellRef(anchorCell);
  if (!ref) {
    return {
      filledCells: {},
      count: 0,
      ruleLabelVi: 'Không xác định được ô đang chọn',
      ruleLabelEn: 'Invalid anchor cell',
    };
  }

  const targetColIdx = ref.col;
  const targetCol = colIndexToLetter(targetColIdx);

  // Determine last active row across left columns or target column
  let lastDataRow = Math.min(maxRow, 100);
  let detectedMax = 1;
  for (const key of Object.keys(cells)) {
    const parsed = parseCellRef(key);
    if (parsed && normalizeText(cells[key])) {
      detectedMax = Math.max(detectedMax, parsed.row);
    }
  }
  lastDataRow = Math.min(lastDataRow, Math.max(detectedMax, ref.row + 5));

  // Detect whether row 1 is a header row (non-empty text in target col & row 2 has an example or empty)
  const exampleRows: { row: number; target: string; left: string[] }[] = [];
  for (let r = 1; r <= lastDataRow; r += 1) {
    const tVal = normalizeText(cells[`${targetCol}${r}`]);
    const left = getRowInputs(cells, evaluatedMap, r, targetColIdx);
    const hasLeft = left.some(Boolean);
    if (tVal && (hasLeft || targetColIdx === 0)) {
      exampleRows.push({ row: r, target: tVal, left });
    }
  }

  // Skip header row if there are >= 2 examples and first row is row 1
  const training =
    exampleRows.length >= 2 && exampleRows[0].row === 1
      ? exampleRows.slice(1)
      : exampleRows.length === 1 && exampleRows[0].row === 1 && normalizeText(cells[`A2`])
      ? []
      : exampleRows;

  // Fallback: if anchor cell itself has content, use it as example
  const anchorVal = normalizeText(cells[anchorCell]);
  if (training.length === 0 && anchorVal) {
    training.push({
      row: ref.row,
      target: anchorVal,
      left: getRowInputs(cells, evaluatedMap, ref.row, targetColIdx),
    });
  }

  if (training.length === 0) {
    return {
      filledCells: {},
      count: 0,
      ruleLabelVi: 'Hãy gõ ít nhất 1 ô mẫu (VD: ghép Họ + Tên hoặc tách Email) rồi bấm Flash Fill (Ctrl+E)',
      ruleLabelEn: 'Type at least 1 example value in the column, then press Flash Fill (Ctrl+E)',
    };
  }

  const sample = training[0];
  const startFillRow = Math.max(sample.row + 1, 2);

  type Transformer = {
    labelVi: string;
    labelEn: string;
    fn: (left: string[], row: number) => string | null;
  };

  const candidates: Transformer[] = [];

  // 1. Two-column join with separator (space, " - ", ", ", "_", "@", ".")
  const separators = [' ', ' - ', ', ', '_', '-', ' / ', '.'];
  for (let a = 0; a < sample.left.length; a += 1) {
    for (let b = 0; b < sample.left.length; b += 1) {
      if (a === b) continue;
      for (const sep of separators) {
        if (sample.left[a] && sample.left[b] && `${sample.left[a]}${sep}${sample.left[b]}` === sample.target) {
          candidates.push({
            labelVi: `Ghép cột ${colIndexToLetter(a)} + "${sep}" + cột ${colIndexToLetter(b)}`,
            labelEn: `Join ${colIndexToLetter(a)} + "${sep}" + ${colIndexToLetter(b)}`,
            fn: (left) => (left[a] || left[b] ? `${left[a]}${sep}${left[b]}`.trim() : null),
          });
        }
        if (
          sample.left[a] &&
          sample.left[b] &&
          `${sample.left[a]} (${sample.left[b]})` === sample.target
        ) {
          candidates.push({
            labelVi: `Ghép cột ${colIndexToLetter(a)} (${colIndexToLetter(b)})`,
            labelEn: `Format ${colIndexToLetter(a)} (${colIndexToLetter(b)})`,
            fn: (left) => (left[a] ? `${left[a]} (${left[b] || ''})` : null),
          });
        }
      }
    }
  }

  // 2. Single-column transformations
  for (let c = 0; c < sample.left.length; c += 1) {
    const src = sample.left[c];
    if (!src) continue;
    const colName = colIndexToLetter(c);

    // UPPER / lower / Title Case
    if (src.toUpperCase() === sample.target && src !== sample.target) {
      candidates.push({
        labelVi: `Viết HOA toàn bộ từ cột ${colName}`,
        labelEn: `UPPERCASE from column ${colName}`,
        fn: (left) => (left[c] ? left[c].toUpperCase() : null),
      });
    }
    if (src.toLowerCase() === sample.target && src !== sample.target) {
      candidates.push({
        labelVi: `Viết thường toàn bộ từ cột ${colName}`,
        labelEn: `lowercase from column ${colName}`,
        fn: (left) => (left[c] ? left[c].toLowerCase() : null),
      });
    }
    if (toTitleCase(src) === sample.target && src !== sample.target) {
      candidates.push({
        labelVi: `Chuẩn hóa Viết Hoa Đầu Từ từ cột ${colName}`,
        labelEn: `Title Case from column ${colName}`,
        fn: (left) => (left[c] ? toTitleCase(left[c]) : null),
      });
    }

    // Email username / domain extraction
    if (src.includes('@')) {
      const [userPart, domainPart] = src.split('@');
      if (sample.target === userPart) {
        candidates.push({
          labelVi: `Tách tên tài khoản trước "@" từ cột ${colName}`,
          labelEn: `Extract email username from column ${colName}`,
          fn: (left) => (left[c]?.includes('@') ? left[c].split('@')[0] : null),
        });
      }
      if (sample.target === domainPart) {
        candidates.push({
          labelVi: `Tách tên miền sau "@" từ cột ${colName}`,
          labelEn: `Extract email domain from column ${colName}`,
          fn: (left) => (left[c]?.includes('@') ? left[c].split('@')[1] : null),
        });
      }
    }

    // First word / Last word / Remaining words (great for Vietnamese Full Name -> Họ / Tên)
    const words = src.split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
      if (sample.target === words[0]) {
        candidates.push({
          labelVi: `Tách từ đầu tiên (Họ) từ cột ${colName}`,
          labelEn: `Extract first word from column ${colName}`,
          fn: (left) => {
            const w = (left[c] || '').split(/\s+/).filter(Boolean);
            return w[0] || null;
          },
        });
      }
      if (sample.target === words[words.length - 1]) {
        candidates.push({
          labelVi: `Tách từ cuối cùng (Tên) từ cột ${colName}`,
          labelEn: `Extract last word from column ${colName}`,
          fn: (left) => {
            const w = (left[c] || '').split(/\s+/).filter(Boolean);
            return w[w.length - 1] || null;
          },
        });
      }
      if (sample.target === words.slice(0, -1).join(' ')) {
        candidates.push({
          labelVi: `Tách Họ & Tên đệm từ cột ${colName}`,
          labelEn: `Extract leading words from column ${colName}`,
          fn: (left) => {
            const w = (left[c] || '').split(/\s+/).filter(Boolean);
            return w.length > 1 ? w.slice(0, -1).join(' ') : w[0] || null;
          },
        });
      }
      // Initials (e.g. "Nguyễn Minh Anh" -> "NMA")
      const initials = words.map((w) => w[0].toUpperCase()).join('');
      if (sample.target === initials && initials.length >= 2) {
        candidates.push({
          labelVi: `Tạo chữ viết tắt đầu từ từ cột ${colName}`,
          labelEn: `Build initials from column ${colName}`,
          fn: (left) => {
            const w = (left[c] || '').split(/\s+/).filter(Boolean);
            return w.length ? w.map((x) => x[0].toUpperCase()).join('') : null;
          },
        });
      }
    }

    // Delimiter split ("-", "/", "_", "|")
    for (const delim of ['-', '/', '_', '|', ',']) {
      if (src.includes(delim)) {
        const parts = src.split(delim).map((p) => p.trim());
        const hitIdx = parts.findIndex((p) => p === sample.target);
        if (hitIdx >= 0) {
          candidates.push({
            labelVi: `Tách phần thứ ${hitIdx + 1} theo dấu "${delim}" từ cột ${colName}`,
            labelEn: `Split part #${hitIdx + 1} by "${delim}" from column ${colName}`,
            fn: (left) => {
              if (!left[c]) return null;
              const p = left[c].split(delim).map((x) => x.trim());
              return p[hitIdx] ?? null;
            },
          });
        }
      }
    }

    // Prefix / Suffix wrapping around source cell (e.g., "VN-" + A2 or A2 + "@company.vn")
    const srcIdx = sample.target.indexOf(src);
    if (srcIdx >= 0 && sample.target.length > src.length) {
      const prefix = sample.target.slice(0, srcIdx);
      const suffix = sample.target.slice(srcIdx + src.length);
      candidates.push({
        labelVi: `Gắn tiền tố/hậu tố "${prefix}...${suffix}" quanh cột ${colName}`,
        labelEn: `Wrap column ${colName} with "${prefix}...${suffix}"`,
        fn: (left) => (left[c] ? `${prefix}${left[c]}${suffix}` : null),
      });
    }

    // Phone / Digits cleanup or formatting (e.g., 0912345678 -> 0912.345.678)
    const srcDigits = src.replace(/\D/g, '');
    const targetDigits = sample.target.replace(/\D/g, '');
    if (srcDigits.length >= 9 && srcDigits === targetDigits && src !== sample.target) {
      const pattern = sample.target.replace(/\d/g, '#');
      candidates.push({
        labelVi: `Định dạng số điện thoại / mã số theo mẫu ${pattern}`,
        labelEn: `Format digits using pattern ${pattern}`,
        fn: (left) => {
          const digits = (left[c] || '').replace(/\D/g, '');
          if (!digits) return null;
          let di = 0;
          let out = '';
          for (const ch of pattern) {
            if (ch === '#') {
              if (di < digits.length) out += digits[di++];
            } else {
              out += ch;
            }
          }
          if (di < digits.length) out += digits.slice(di);
          return out;
        },
      });
    }
  }

  // 3. Sequence pattern if 2+ examples in same column (e.g. NV-001, NV-002 or 100, 200)
  if (training.length >= 2) {
    const a = training[0].target;
    const b = training[1].target;
    const ma = a.match(/^(.*?)(\d+)(.*)$/);
    const mb = b.match(/^(.*?)(\d+)(.*)$/);
    if (ma && mb && ma[1] === mb[1] && ma[3] === mb[3]) {
      const n1 = parseInt(ma[2], 10);
      const n2 = parseInt(mb[2], 10);
      const step = n2 - n1;
      const padLen = ma[2].length;
      const baseRow = training[0].row;
      if (step !== 0) {
        candidates.push({
          labelVi: `Điền chuỗi tăng tự động (${a}, ${b}...)`,
          labelEn: `Auto-fill series (${a}, ${b}...)`,
          fn: (_left, row) => {
            const val = n1 + (row - baseRow) * step;
            const numStr = padLen > 1 ? String(Math.max(0, val)).padStart(padLen, '0') : String(val);
            return `${ma[1]}${numStr}${ma[3]}`;
          },
        });
      }
    }
  }

  // Score candidates against all training examples
  let chosen: Transformer | null = null;
  for (const cand of candidates) {
    const allMatch = training.every((ex) => cand.fn(ex.left, ex.row) === ex.target);
    if (allMatch) {
      chosen = cand;
      break;
    }
  }
  if (!chosen && candidates.length > 0) {
    chosen = candidates[0];
  }

  if (!chosen) {
    return {
      filledCells: {},
      count: 0,
      ruleLabelVi: 'Chưa nhận diện được quy luật mẫu — hãy nhập thêm 1 dòng ví dụ kế tiếp rồi thử lại (Ctrl+E)',
      ruleLabelEn: 'Could not infer pattern yet — enter one more example row and retry (Ctrl+E)',
    };
  }

  const filledCells: Record<string, string> = {};
  let count = 0;

  for (let r = startFillRow; r <= lastDataRow; r += 1) {
    const key = `${targetCol}${r}`;
    if (normalizeText(cells[key])) continue; // don't overwrite already filled cells
    const left = getRowInputs(cells, evaluatedMap, r, targetColIdx);
    const hasLeft = left.some(Boolean);
    if (!hasLeft && targetColIdx > 0) continue;
    const predicted = chosen.fn(left, r);
    if (predicted !== null && predicted !== '') {
      filledCells[key] = predicted;
      count += 1;
    }
  }

  return {
    filledCells,
    count,
    ruleLabelVi: chosen.labelVi,
    ruleLabelEn: chosen.labelEn,
  };
}
