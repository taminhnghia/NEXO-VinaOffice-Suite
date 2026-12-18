import type { CellFormatType } from '../types';

export function colIndexToLetter(index: number): string {
  let n = index;
  let result = '';
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

export function letterToColIndex(col: string): number {
  let index = 0;
  const upper = col.toUpperCase();
  for (let i = 0; i < upper.length; i++) {
    index = index * 26 + (upper.charCodeAt(i) - 64);
  }
  return index - 1;
}

export function parseCellRef(ref: string): { col: number; row: number } | null {
  const match = ref.replace(/\$/g, '').match(/^([A-Z]+)(\d+)$/i);
  if (!match) return null;
  return {
    col: letterToColIndex(match[1]),
    row: parseInt(match[2], 10),
  };
}

export function expandRange(startRef: string, endRef: string): string[] {
  const s = parseCellRef(startRef);
  const e = parseCellRef(endRef);
  if (!s || !e) return [];
  const minCol = Math.min(s.col, e.col);
  const maxCol = Math.max(s.col, e.col);
  const minRow = Math.min(s.row, e.row);
  const maxRow = Math.max(s.row, e.row);
  const refs: string[] = [];
  for (let r = minRow; r <= maxRow; r++) {
    for (let c = minCol; c <= maxCol; c++) {
      refs.push(`${colIndexToLetter(c)}${r}`);
    }
  }
  return refs;
}

/**
 * Shifts relative cell references inside a formula when filling down/right (like Excel Autofill).
 * Respects $ absolute locks ($A$1, $A1, A$1).
 */
export function shiftFormulaRefs(formula: string, dCol: number, dRow: number): string {
  if (!formula.startsWith('=')) return formula;
  return formula.replace(/(\$?)([A-Z]+)(\$?)(\d+)/g, (full, absC, colStr, absR, rowStr) => {
    const colIdx = letterToColIndex(colStr);
    const rowIdx = parseInt(rowStr, 10);
    const nextCol = absC === '$' ? colIdx : Math.max(0, colIdx + dCol);
    const nextRow = absR === '$' ? rowIdx : Math.max(1, rowIdx + dRow);
    return `${absC}${colIndexToLetter(nextCol)}${absR}${nextRow}`;
  });
}

export type EvalValue = number | string | boolean;

function toNumber(v: EvalValue): number {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (typeof v === 'boolean') return v ? 1 : 0;
  const cleaned = String(v).replace(/,/g, '').trim();
  if (!cleaned) return NaN;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : NaN;
}

function isErrorValue(v: EvalValue): boolean {
  return typeof v === 'string' && v.startsWith('#');
}

interface Token {
  type: 'number' | 'string' | 'ident' | 'sheet' | 'op' | 'lparen' | 'rparen' | 'comma' | 'colon';
  value: string;
}

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    // Single-quoted cross-sheet prefix: 'Sheet Name'!
    if (ch === "'") {
      let sName = '';
      i++;
      while (i < expr.length && expr[i] !== "'") {
        sName += expr[i++];
      }
      if (expr[i] === "'") i++;
      if (expr[i] === '!') {
        i++;
        tokens.push({ type: 'sheet', value: sName });
      } else {
        tokens.push({ type: 'string', value: sName });
      }
      continue;
    }
    if (ch === '"') {
      let str = '';
      i++;
      while (i < expr.length && expr[i] !== '"') {
        str += expr[i++];
      }
      i++;
      tokens.push({ type: 'string', value: str });
      continue;
    }
    if (/\d/.test(ch) || (ch === '.' && /\d/.test(expr[i + 1] || ''))) {
      let num = '';
      while (i < expr.length && /[\d.]/.test(expr[i])) {
        num += expr[i++];
      }
      tokens.push({ type: 'number', value: num });
      continue;
    }
    if (/[A-Za-z_$\u00C0-\u1EF9]/.test(ch)) {
      let ident = '';
      while (i < expr.length && /[A-Za-z0-9_$.\u00C0-\u1EF9]/.test(expr[i])) {
        ident += expr[i++];
      }
      if (expr[i] === '!') {
        i++;
        tokens.push({ type: 'sheet', value: ident });
      } else {
        tokens.push({ type: 'ident', value: ident });
      }
      continue;
    }
    const two = expr.slice(i, i + 2);
    if (['>=', '<=', '<>', '!='].includes(two)) {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }
    if ('+-*/^=<>&'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen', value: '(' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen', value: ')' });
      i++;
      continue;
    }
    if (ch === ',' || ch === ';') {
      tokens.push({ type: 'comma', value: ',' });
      i++;
      continue;
    }
    if (ch === ':') {
      tokens.push({ type: 'colon', value: ':' });
      i++;
      continue;
    }
    i++;
  }
  return tokens;
}

function matchesCriteria(val: EvalValue, crit: EvalValue): boolean {
  const critStr = String(crit).trim();
  const m = critStr.match(/^(>=|<=|<>|!=|>|<|=)(.*)$/);
  if (m) {
    const op = m[1];
    const rhsRaw = m[2].trim();
    const rhsNum = Number(rhsRaw);
    const lhsNum = toNumber(val);
    if (rhsRaw !== '' && !Number.isNaN(rhsNum) && !Number.isNaN(lhsNum)) {
      if (op === '>') return lhsNum > rhsNum;
      if (op === '<') return lhsNum < rhsNum;
      if (op === '>=') return lhsNum >= rhsNum;
      if (op === '<=') return lhsNum <= rhsNum;
      if (op === '=') return lhsNum === rhsNum;
      return lhsNum !== rhsNum;
    }
    const eq = String(val).toLowerCase() === rhsRaw.toLowerCase();
    return op === '=' ? eq : op === '<>' || op === '!=' ? !eq : false;
  }
  // Wildcard matching (* and ?)
  if (critStr.includes('*') || critStr.includes('?')) {
    const regexStr =
      '^' +
      critStr
        .replace(/[.+^${}()|[\]\\]/g, '\\$&')
        .replace(/\*/g, '.*')
        .replace(/\?/g, '.') +
      '$';
    return new RegExp(regexStr, 'i').test(String(val));
  }
  return String(val).toLowerCase() === critStr.toLowerCase();
}

function readThreeDigitsVi(num: number, showZeroHundred: boolean): string {
  const digits = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
  const hundreds = Math.floor(num / 100);
  const tens = Math.floor((num % 100) / 10);
  const units = num % 10;
  const parts: string[] = [];

  if (hundreds > 0 || showZeroHundred) {
    parts.push(`${digits[hundreds]} trăm`);
  }
  if (tens > 1) {
    parts.push(`${digits[tens]} mươi`);
    if (units === 1) parts.push('mốt');
    else if (units === 4) parts.push('tư');
    else if (units === 5) parts.push('lăm');
    else if (units > 0) parts.push(digits[units]);
  } else if (tens === 1) {
    parts.push('mười');
    if (units === 5) parts.push('lăm');
    else if (units > 0) parts.push(digits[units]);
  } else if (tens === 0 && units > 0) {
    if (hundreds > 0 || showZeroHundred) parts.push('linh');
    parts.push(digits[units]);
  }
  return parts.join(' ');
}

export function numberToVietnameseWords(amount: number): string {
  if (!Number.isFinite(amount)) return '';
  const rounded = Math.round(amount);
  if (rounded === 0) return 'Không đồng';
  const negative = rounded < 0;
  let n = Math.abs(rounded);
  const scales = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ', 'triệu tỷ'];
  const groups: number[] = [];
  while (n > 0) {
    groups.push(n % 1000);
    n = Math.floor(n / 1000);
  }
  const parts: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    const g = groups[i];
    if (g > 0) {
      const showZero = i < groups.length - 1;
      const chunk = readThreeDigitsVi(g, showZero);
      parts.push(scales[i] ? `${chunk} ${scales[i]}` : chunk);
    }
  }
  const sentence = `${negative ? 'Âm ' : ''}${parts.join(' ').trim()} đồng chẵn`;
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}

/**
 * Vietnamese 7-bracket progressive monthly Personal Income Tax (Thuế TNCN)
 */
export function calculateVnPitTax(taxableIncome: number): number {
  if (!Number.isFinite(taxableIncome) || taxableIncome <= 0) return 0;
  const brackets: [number, number][] = [
    [5_000_000, 0.05],
    [5_000_000, 0.1],
    [8_000_000, 0.15],
    [14_000_000, 0.2],
    [20_000_000, 0.25],
    [28_000_000, 0.3],
    [Infinity, 0.35],
  ];
  let rem = taxableIncome;
  let tax = 0;
  for (const [cap, rate] of brackets) {
    if (rem <= 0) break;
    const chunk = Math.min(rem, cap);
    tax += chunk * rate;
    rem -= chunk;
  }
  return Math.round(tax);
}

function parseFlexibleDate(val: EvalValue): Date | null {
  const s = String(val).trim();
  if (!s) return null;
  const vn = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (vn) {
    return new Date(Number(vn[3]), Number(vn[2]) - 1, Number(vn[1]));
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function convertUnits(value: number, fromUnit: string, toUnit: string): number | string {
  const f = fromUnit.trim();
  const t = toUnit.trim();
  if (f === t) return value;

  // Temperature
  const tempUnits = new Set(['C', 'F', 'K']);
  if (tempUnits.has(f.toUpperCase()) && tempUnits.has(t.toUpperCase())) {
    const fu = f.toUpperCase();
    const tu = t.toUpperCase();
    let c = value;
    if (fu === 'F') c = ((value - 32) * 5) / 9;
    else if (fu === 'K') c = value - 273.15;
    if (tu === 'F') return (c * 9) / 5 + 32;
    if (tu === 'K') return c + 273.15;
    return c;
  }

  const groups: Record<string, Record<string, number>> = {
    length: { m: 1, km: 1000, cm: 0.01, mm: 0.001, in: 0.0254, ft: 0.3048, yd: 0.9144, mi: 1609.344 },
    mass: { kg: 1, g: 0.001, mg: 0.000001, ton: 1000, lb: 0.45359237, oz: 0.0283495 },
    area: { m2: 1, km2: 1_000_000, ha: 10_000, cm2: 0.0001, ft2: 0.092903 },
    time: { s: 1, sec: 1, mn: 60, min: 60, hr: 3600, h: 3600, day: 86400, d: 86400 },
  };
  const fl = f.toLowerCase();
  const tl = t.toLowerCase();
  for (const grp of Object.values(groups)) {
    if (fl in grp && tl in grp) {
      return (value * grp[fl]) / grp[tl];
    }
  }
  return '#N/A';
}

export function resolveNamedRangesInFormula(
  formulaBody: string,
  namedRanges?: Record<string, string>
): string {
  if (!namedRanges || Object.keys(namedRanges).length === 0) return formulaBody;
  const entries = Object.entries(namedRanges)
    .filter(([k, v]) => k.trim() && v.trim())
    .sort((a, b) => b[0].length - a[0].length);
  if (entries.length === 0) return formulaBody;

  // Replace identifiers outside string literals, never replacing function names followed by '('
  const parts = formulaBody.split(/("[^"]*")/g);
  return parts
    .map((seg, idx) => {
      if (idx % 2 === 1) return seg; // quoted string
      let out = seg;
      for (const [name, target] of entries) {
        const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(`(?<![A-Za-z0-9_$])${escaped}(?![A-Za-z0-9_$(])`, 'gi');
        out = out.replace(re, target);
      }
      return out;
    })
    .join('');
}

export function extractFormulaReferences(
  rawFormula: string,
  namedRanges?: Record<string, string>
): string[] {
  if (!rawFormula || !rawFormula.startsWith('=')) return [];
  const expanded = resolveNamedRangesInFormula(rawFormula.slice(1), namedRanges);
  const refs = new Set<string>();
  const withoutStrings = expanded.replace(/"[^"]*"/g, '');
  // Match ranges first
  const rangeRegex = /\$?([A-Z]+)\$?(\d+)\s*:\s*\$?([A-Z]+)\$?(\d+)/gi;
  let m: RegExpExecArray | null;
  while ((m = rangeRegex.exec(withoutStrings)) !== null) {
    expandRange(`${m[1]}${m[2]}`, `${m[3]}${m[4]}`).forEach((r) => refs.add(r.toUpperCase()));
  }
  // Match single cells
  const cellRegex = /(?<![A-Za-z0-9_])\$?([A-Z]{1,2})\$?(\d+)(?![A-Za-z0-9_(])/gi;
  while ((m = cellRegex.exec(withoutStrings)) !== null) {
    refs.add(`${m[1].toUpperCase()}${m[2]}`);
  }
  return Array.from(refs);
}

export function evaluateCell(
  cellKey: string,
  cells: Record<string, string>,
  visited = new Set<string>(),
  namedRanges?: Record<string, string>,
  allSheets?: Record<string, Record<string, string>>,
  currentSheetKey = '__active__'
): EvalValue {
  const key = cellKey.replace(/\$/g, '').toUpperCase();
  const visitId = `${currentSheetKey}!${key}`;
  if (visited.has(visitId)) return '#CYCLE!';
  const raw = cells[key];
  if (raw === undefined || raw === '') return '';
  if (!raw.startsWith('=')) {
    const trimmed = raw.trim();
    if (trimmed !== '' && !Number.isNaN(Number(trimmed))) {
      return Number(trimmed);
    }
    return raw;
  }

  const nextVisited = new Set(visited);
  nextVisited.add(visitId);

  const resolveSheetCells = (sheetName?: string): { targetCells: Record<string, string>; sKey: string } | null => {
    if (!sheetName) return { targetCells: cells, sKey: currentSheetKey };
    if (!allSheets) return null;
    if (allSheets[sheetName]) return { targetCells: allSheets[sheetName], sKey: sheetName };
    const lower = sheetName.trim().toLowerCase();
    const matched = Object.entries(allSheets).find(([k]) => k.trim().toLowerCase() === lower);
    if (matched) return { targetCells: matched[1], sKey: matched[0] };
    return null;
  };

  try {
    const resolvedBody = resolveNamedRangesInFormula(raw.slice(1), namedRanges);
    const tokens = tokenize(resolvedBody);
    let pos = 0;

    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    const evalRef = (r: string, sheetName?: string): EvalValue => {
      if (r.includes('!')) {
        const bangIdx = r.lastIndexOf('!');
        const sn = r.slice(0, bangIdx);
        const ck = r.slice(bangIdx + 1);
        const resolved = resolveSheetCells(sn);
        if (!resolved) return '#REF!';
        return evaluateCell(ck, resolved.targetCells, nextVisited, undefined, allSheets, resolved.sKey);
      }
      const resolved = resolveSheetCells(sheetName);
      if (!resolved) return '#REF!';
      return evaluateCell(
        r,
        resolved.targetCells,
        nextVisited,
        sheetName ? undefined : namedRanges,
        allSheets,
        resolved.sKey
      );
    };

    const parseRangeRefs = (): string[] | null => {
      if (
        tokens[pos]?.type === 'sheet' &&
        tokens[pos + 1]?.type === 'ident' &&
        tokens[pos + 2]?.type === 'colon' &&
        tokens[pos + 3]?.type === 'ident'
      ) {
        const sheetName = consume().value;
        const start = consume().value;
        consume();
        const end = consume().value;
        return expandRange(start, end).map((r) => `${sheetName}!${r}`);
      }
      if (
        tokens[pos]?.type === 'ident' &&
        tokens[pos + 1]?.type === 'colon' &&
        tokens[pos + 2]?.type === 'ident'
      ) {
        const start = consume().value;
        consume();
        const end = consume().value;
        return expandRange(start, end);
      }
      return null;
    };

    const parseRangeBounds = (): { start: string; end: string; sheetName?: string } | null => {
      if (
        tokens[pos]?.type === 'sheet' &&
        tokens[pos + 1]?.type === 'ident' &&
        tokens[pos + 2]?.type === 'colon' &&
        tokens[pos + 3]?.type === 'ident'
      ) {
        const sheetName = consume().value;
        const start = consume().value;
        consume();
        const end = consume().value;
        return { start, end, sheetName };
      }
      if (
        tokens[pos]?.type === 'ident' &&
        tokens[pos + 1]?.type === 'colon' &&
        tokens[pos + 2]?.type === 'ident'
      ) {
        const start = consume().value;
        consume();
        const end = consume().value;
        return { start, end };
      }
      return null;
    };

    const evalArgValues = (): EvalValue[] => {
      const refs = parseRangeRefs();
      if (refs) return refs.map((r) => evalRef(r));
      return [parseComparison()];
    };

    const callFunction = (name: string): EvalValue => {
      const fn = name.toUpperCase();
      consume(); // '('

      if (fn === 'TODAY') {
        if (peek()?.type === 'rparen') consume();
        return new Date().toLocaleDateString('vi-VN');
      }
      if (fn === 'NOW') {
        if (peek()?.type === 'rparen') consume();
        return new Date().toLocaleString('vi-VN');
      }
      if (fn === 'YEAR' || fn === 'MONTH' || fn === 'DAY') {
        const dVal = peek()?.type !== 'rparen' ? parseComparison() : '';
        if (peek()?.type === 'rparen') consume();
        const d = dVal ? new Date(String(dVal)) : new Date();
        const valid = !Number.isNaN(d.getTime()) ? d : new Date();
        if (fn === 'YEAR') return valid.getFullYear();
        if (fn === 'MONTH') return valid.getMonth() + 1;
        return valid.getDate();
      }

      if (fn === 'IF') {
        const cond = parseComparison();
        if (peek()?.type === 'comma') consume();
        const trueVal = parseComparison();
        if (peek()?.type === 'comma') consume();
        const falseVal = peek()?.type !== 'rparen' ? parseComparison() : false;
        if (peek()?.type === 'rparen') consume();
        return Boolean(cond) ? trueVal : falseVal;
      }

      if (fn === 'IFERROR') {
        const val = parseComparison();
        if (peek()?.type === 'comma') consume();
        const fallback = peek()?.type !== 'rparen' ? parseComparison() : '';
        if (peek()?.type === 'rparen') consume();
        return isErrorValue(val) ? fallback : val;
      }

      if (fn === 'COUNTIF' || fn === 'SUMIF' || fn === 'AVERAGEIF') {
        const rangeRefs = parseRangeRefs() || [];
        if (peek()?.type === 'comma') consume();
        const criteria = parseComparison();
        let targetRefs = rangeRefs;
        if ((fn === 'SUMIF' || fn === 'AVERAGEIF') && peek()?.type === 'comma') {
          consume();
          targetRefs = parseRangeRefs() || rangeRefs;
        }
        if (peek()?.type === 'rparen') consume();

        if (fn === 'COUNTIF') {
          return rangeRefs.filter((r) => matchesCriteria(evalRef(r), criteria)).length;
        }
        let sum = 0;
        let cnt = 0;
        rangeRefs.forEach((r, idx) => {
          if (matchesCriteria(evalRef(r), criteria)) {
            const target = targetRefs[idx];
            if (target) {
              const n = toNumber(evalRef(target));
              if (!Number.isNaN(n)) {
                sum += n;
                cnt++;
              }
            }
          }
        });
        return fn === 'AVERAGEIF' ? (cnt ? sum / cnt : 0) : sum;
      }

      if (fn === 'VLOOKUP') {
        const lookupVal = parseComparison();
        if (peek()?.type === 'comma') consume();
        const bounds = parseRangeBounds();
        if (peek()?.type === 'comma') consume();
        const colIdx = Math.max(1, Math.floor(toNumber(parseComparison()) || 1));
        while (peek() && peek()?.type !== 'rparen') consume();
        if (peek()?.type === 'rparen') consume();
        if (!bounds) return '#REF!';
        const s = parseCellRef(bounds.start);
        const e = parseCellRef(bounds.end);
        if (!s || !e) return '#REF!';
        for (let r = Math.min(s.row, e.row); r <= Math.max(s.row, e.row); r++) {
          const keyRef = `${colIndexToLetter(Math.min(s.col, e.col))}${r}`;
          const val = evalRef(keyRef, bounds.sheetName);
          if (String(val).toLowerCase() === String(lookupVal).toLowerCase()) {
            const targetRef = `${colIndexToLetter(Math.min(s.col, e.col) + colIdx - 1)}${r}`;
            return evalRef(targetRef, bounds.sheetName);
          }
        }
        return '#N/A';
      }

      if (fn === 'HLOOKUP') {
        const lookupVal = parseComparison();
        if (peek()?.type === 'comma') consume();
        const bounds = parseRangeBounds();
        if (peek()?.type === 'comma') consume();
        const rowIdx = Math.max(1, Math.floor(toNumber(parseComparison()) || 1));
        while (peek() && peek()?.type !== 'rparen') consume();
        if (peek()?.type === 'rparen') consume();
        if (!bounds) return '#REF!';
        const s = parseCellRef(bounds.start);
        const e = parseCellRef(bounds.end);
        if (!s || !e) return '#REF!';
        const topRow = Math.min(s.row, e.row);
        for (let c = Math.min(s.col, e.col); c <= Math.max(s.col, e.col); c++) {
          const keyRef = `${colIndexToLetter(c)}${topRow}`;
          const val = evalRef(keyRef, bounds.sheetName);
          if (String(val).toLowerCase() === String(lookupVal).toLowerCase()) {
            const targetRef = `${colIndexToLetter(c)}${topRow + rowIdx - 1}`;
            return evalRef(targetRef, bounds.sheetName);
          }
        }
        return '#N/A';
      }

      if (fn === 'INDEX') {
        const bounds = parseRangeBounds();
        if (peek()?.type === 'comma') consume();
        const rowNum = Math.max(1, Math.floor(toNumber(parseComparison()) || 1));
        let colNum = 1;
        if (peek()?.type === 'comma') {
          consume();
          colNum = Math.max(1, Math.floor(toNumber(parseComparison()) || 1));
        }
        if (peek()?.type === 'rparen') consume();
        if (!bounds) return '#REF!';
        const s = parseCellRef(bounds.start);
        if (!s) return '#REF!';
        return evalRef(`${colIndexToLetter(s.col + colNum - 1)}${s.row + rowNum - 1}`, bounds.sheetName);
      }

      if (fn === 'MATCH') {
        const lookupVal = parseComparison();
        if (peek()?.type === 'comma') consume();
        const refs = parseRangeRefs() || [];
        while (peek() && peek()?.type !== 'rparen') consume();
        if (peek()?.type === 'rparen') consume();
        for (let i = 0; i < refs.length; i++) {
          const v = evalRef(refs[i]);
          if (String(v).toLowerCase() === String(lookupVal).toLowerCase()) return i + 1;
        }
        return '#N/A';
      }

      if (fn === 'RANK' || fn === 'RANK.EQ') {
        const target = toNumber(parseComparison());
        if (peek()?.type === 'comma') consume();
        const refs = parseRangeRefs() || [];
        let ascending = 0;
        if (peek()?.type === 'comma') {
          consume();
          ascending = toNumber(parseComparison()) || 0;
        }
        if (peek()?.type === 'rparen') consume();
        const nums = refs
          .map((r) => toNumber(evalRef(r)))
          .filter((n) => !Number.isNaN(n))
          .sort((a, b) => (ascending ? a - b : b - a));
        const idx = nums.indexOf(target);
        return idx === -1 ? '#N/A' : idx + 1;
      }

      if (fn === 'XLOOKUP') {
        const lookupVal = parseComparison();
        if (peek()?.type === 'comma') consume();
        const lookupRefs = parseRangeRefs() || [];
        if (peek()?.type === 'comma') consume();
        const returnRefs = parseRangeRefs() || [];
        let notFound: EvalValue = '#N/A';
        if (peek()?.type === 'comma') {
          consume();
          notFound = parseComparison();
        }
        while (peek() && peek()?.type !== 'rparen') consume();
        if (peek()?.type === 'rparen') consume();
        for (let i = 0; i < lookupRefs.length; i++) {
          const val = evalRef(lookupRefs[i]);
          if (String(val).toLowerCase() === String(lookupVal).toLowerCase()) {
            const retRef = returnRefs[i];
            return retRef ? evalRef(retRef) : '#REF!';
          }
        }
        return notFound;
      }

      if (fn === 'SUMIFS' || fn === 'AVERAGEIFS' || fn === 'MAXIFS' || fn === 'MINIFS') {
        const targetRefs = parseRangeRefs() || [];
        const pairs: { refs: string[]; crit: EvalValue }[] = [];
        while (peek()?.type === 'comma') {
          consume();
          const cRefs = parseRangeRefs() || [];
          if (peek()?.type === 'comma') consume();
          const crit = parseComparison();
          pairs.push({ refs: cRefs, crit });
        }
        if (peek()?.type === 'rparen') consume();
        const matchedNums: number[] = [];
        targetRefs.forEach((tRef, idx) => {
          const ok = pairs.every((p) => {
            const r = p.refs[idx];
            return r ? matchesCriteria(evalRef(r), p.crit) : false;
          });
          if (ok) {
            const n = toNumber(evalRef(tRef));
            if (!Number.isNaN(n)) matchedNums.push(n);
          }
        });
        if (fn === 'MAXIFS') return matchedNums.length ? Math.max(...matchedNums) : 0;
        if (fn === 'MINIFS') return matchedNums.length ? Math.min(...matchedNums) : 0;
        const sum = matchedNums.reduce((a, b) => a + b, 0);
        return fn === 'AVERAGEIFS' ? (matchedNums.length ? sum / matchedNums.length : 0) : sum;
      }

      if (fn === 'COUNTIFS') {
        const pairs: { refs: string[]; crit: EvalValue }[] = [];
        while (peek() && peek()?.type !== 'rparen') {
          const cRefs = parseRangeRefs() || [];
          if (peek()?.type === 'comma') consume();
          const crit = parseComparison();
          pairs.push({ refs: cRefs, crit });
          if (peek()?.type === 'comma') consume();
        }
        if (peek()?.type === 'rparen') consume();
        const len = pairs[0]?.refs.length || 0;
        let cnt = 0;
        for (let i = 0; i < len; i++) {
          const ok = pairs.every((p) => {
            const r = p.refs[i];
            return r ? matchesCriteria(evalRef(r), p.crit) : false;
          });
          if (ok) cnt++;
        }
        return cnt;
      }

      if (fn === 'SUMPRODUCT') {
        const arrays: number[][] = [];
        while (peek() && peek()?.type !== 'rparen') {
          const vals = evalArgValues().map((v) => toNumber(v) || 0);
          arrays.push(vals);
          if (peek()?.type === 'comma') consume();
        }
        if (peek()?.type === 'rparen') consume();
        if (arrays.length === 0) return 0;
        const len = Math.min(...arrays.map((a) => a.length));
        let total = 0;
        for (let i = 0; i < len; i++) {
          let prod = 1;
          for (const arr of arrays) prod *= arr[i] ?? 0;
          total += prod;
        }
        return total;
      }

      if (fn === 'IFS') {
        let result: EvalValue = '#N/A';
        let found = false;
        while (peek() && peek()?.type !== 'rparen') {
          const cond = parseComparison();
          if (peek()?.type === 'comma') consume();
          const val = peek()?.type !== 'rparen' ? parseComparison() : '';
          if (!found && Boolean(cond)) {
            result = val;
            found = true;
          }
          if (peek()?.type === 'comma') consume();
        }
        if (peek()?.type === 'rparen') consume();
        return result;
      }

      if (fn === 'SWITCH') {
        const exprVal = parseComparison();
        let result: EvalValue = '#N/A';
        let matched = false;
        while (peek()?.type === 'comma') {
          consume();
          const first = parseComparison();
          if (peek()?.type === 'comma') {
            consume();
            const second = parseComparison();
            if (!matched && String(exprVal).toLowerCase() === String(first).toLowerCase()) {
              result = second;
              matched = true;
            }
          } else {
            // Default value
            if (!matched) result = first;
          }
        }
        if (peek()?.type === 'rparen') consume();
        return result;
      }

      if (fn === 'IFNA') {
        const val = parseComparison();
        if (peek()?.type === 'comma') consume();
        const fallback = peek()?.type !== 'rparen' ? parseComparison() : '';
        if (peek()?.type === 'rparen') consume();
        return val === '#N/A' ? fallback : val;
      }

      if (fn === 'ROW' || fn === 'COLUMN') {
        let refStr = key;
        if (peek() && peek()?.type !== 'rparen') {
          if (peek()?.type === 'sheet') consume();
          if (peek()?.type === 'ident') refStr = consume().value;
          while (peek() && peek()?.type !== 'rparen') consume();
        }
        if (peek()?.type === 'rparen') consume();
        const parsed = parseCellRef(refStr);
        if (!parsed) return '#REF!';
        return fn === 'ROW' ? parsed.row : parsed.col + 1;
      }

      if (fn === 'ROWS' || fn === 'COLUMNS') {
        const bounds = parseRangeBounds();
        while (peek() && peek()?.type !== 'rparen') consume();
        if (peek()?.type === 'rparen') consume();
        if (!bounds) return 1;
        const s = parseCellRef(bounds.start);
        const e = parseCellRef(bounds.end);
        if (!s || !e) return '#REF!';
        return fn === 'ROWS' ? Math.abs(e.row - s.row) + 1 : Math.abs(e.col - s.col) + 1;
      }

      if (fn === 'INDIRECT') {
        const refText = String(parseComparison()).trim();
        while (peek() && peek()?.type !== 'rparen') consume();
        if (peek()?.type === 'rparen') consume();
        if (!refText) return '#REF!';
        return evalRef(refText.replace(/^'|'$/g, ''));
      }

      if (fn === 'CORREL' || fn === 'SLOPE' || fn === 'INTERCEPT' || fn === 'FORECAST') {
        let xTarget = 0;
        if (fn === 'FORECAST') {
          xTarget = toNumber(parseComparison()) || 0;
          if (peek()?.type === 'comma') consume();
        }
        const yVals = evalArgValues().map((v) => toNumber(v)).filter((n) => !Number.isNaN(n));
        if (peek()?.type === 'comma') consume();
        const xVals = evalArgValues().map((v) => toNumber(v)).filter((n) => !Number.isNaN(n));
        if (peek()?.type === 'rparen') consume();
        const n = Math.min(xVals.length, yVals.length);
        if (n < 2) return '#DIV/0!';
        const meanX = xVals.slice(0, n).reduce((a, b) => a + b, 0) / n;
        const meanY = yVals.slice(0, n).reduce((a, b) => a + b, 0) / n;
        let num = 0;
        let denX = 0;
        let denY = 0;
        for (let i = 0; i < n; i++) {
          const dx = xVals[i] - meanX;
          const dy = yVals[i] - meanY;
          num += dx * dy;
          denX += dx * dx;
          denY += dy * dy;
        }
        if (fn === 'CORREL') return denX * denY === 0 ? '#DIV/0!' : num / Math.sqrt(denX * denY);
        if (denX === 0) return '#DIV/0!';
        const slope = num / denX;
        const intercept = meanY - slope * meanX;
        if (fn === 'SLOPE') return slope;
        if (fn === 'INTERCEPT') return intercept;
        return intercept + slope * xTarget;
      }

      if (fn === 'LARGE' || fn === 'SMALL' || fn === 'PERCENTILE' || fn === 'QUARTILE') {
        const vals = evalArgValues().map((v) => toNumber(v)).filter((n) => !Number.isNaN(n)).sort((a, b) => a - b);
        if (peek()?.type === 'comma') consume();
        const k = toNumber(parseComparison());
        if (peek()?.type === 'rparen') consume();
        if (vals.length === 0 || Number.isNaN(k)) return '#NUM!';
        if (fn === 'SMALL') {
          const idx = Math.floor(k) - 1;
          return idx >= 0 && idx < vals.length ? vals[idx] : '#NUM!';
        }
        if (fn === 'LARGE') {
          const idx = vals.length - Math.floor(k);
          return idx >= 0 && idx < vals.length ? vals[idx] : '#NUM!';
        }
        const p = fn === 'QUARTILE' ? k / 4 : k;
        if (p < 0 || p > 1) return '#NUM!';
        const rank = p * (vals.length - 1);
        const lo = Math.floor(rank);
        const hi = Math.ceil(rank);
        return vals[lo] + (vals[hi] - vals[lo]) * (rank - lo);
      }

      if (fn === 'SUBTOTAL') {
        const code = Math.floor(toNumber(parseComparison()) || 9) % 100;
        if (peek()?.type === 'comma') consume();
        const vals: EvalValue[] = [];
        while (peek() && peek()?.type !== 'rparen') {
          vals.push(...evalArgValues());
          if (peek()?.type === 'comma') consume();
        }
        if (peek()?.type === 'rparen') consume();
        const ns = vals.map((v) => toNumber(v)).filter((n) => !Number.isNaN(n));
        if (code === 1) return ns.length ? ns.reduce((a, b) => a + b, 0) / ns.length : 0;
        if (code === 2) return ns.length;
        if (code === 3) return vals.filter((v) => String(v).trim() !== '').length;
        if (code === 4) return ns.length ? Math.max(...ns) : 0;
        if (code === 5) return ns.length ? Math.min(...ns) : 0;
        if (code === 6) return ns.length ? ns.reduce((a, b) => a * b, 1) : 0;
        if (code === 9) return ns.reduce((a, b) => a + b, 0);
        return ns.reduce((a, b) => a + b, 0);
      }

      if (fn === 'QUERY') {
        const bounds = parseRangeBounds();
        if (peek()?.type === 'comma') consume();
        const queryStr = String(peek()?.type !== 'rparen' ? parseComparison() : 'SELECT *');
        while (peek() && peek()?.type !== 'rparen') consume();
        if (peek()?.type === 'rparen') consume();
        if (!bounds) return '#REF!';
        const s = parseCellRef(bounds.start);
        const e = parseCellRef(bounds.end);
        if (!s || !e) return '#REF!';
        const minC = Math.min(s.col, e.col);
        const maxC = Math.max(s.col, e.col);
        const minR = Math.min(s.row, e.row);
        const maxR = Math.max(s.row, e.row);
        const rows: EvalValue[][] = [];
        for (let r = minR; r <= maxR; r++) {
          const rowVals: EvalValue[] = [];
          for (let c = minC; c <= maxC; c++) {
            rowVals.push(evalRef(`${colIndexToLetter(c)}${r}`));
          }
          rows.push(rowVals);
        }
        const colToIdx = (tok: string): number => {
          const colNum = tok.match(/^COL(\d+)$/i);
          if (colNum) return Math.max(0, parseInt(colNum[1], 10) - 1);
          const lIdx = letterToColIndex(tok.toUpperCase());
          return Math.max(0, lIdx - minC);
        };
        let filtered = rows;
        const whereMatch = queryStr.match(/WHERE\s+([A-Za-z0-9]+)\s*(>=|<=|<>|!=|=|>|<|CONTAINS)\s*('[^']*'|"[^"]*"|-?\d+(?:\.\d+)?)/i);
        if (whereMatch) {
          const ci = colToIdx(whereMatch[1]);
          const op = whereMatch[2].toUpperCase();
          const rawVal = whereMatch[3].replace(/^['"]|['"]$/g, '');
          const rhsNum = Number(rawVal);
          filtered = filtered.filter((row) => {
            const cell = row[ci] ?? '';
            if (op === 'CONTAINS') return String(cell).toLowerCase().includes(rawVal.toLowerCase());
            const lhsNum = toNumber(cell);
            if (!Number.isNaN(rhsNum) && !Number.isNaN(lhsNum)) {
              if (op === '>') return lhsNum > rhsNum;
              if (op === '<') return lhsNum < rhsNum;
              if (op === '>=') return lhsNum >= rhsNum;
              if (op === '<=') return lhsNum <= rhsNum;
              if (op === '=') return lhsNum === rhsNum;
              return lhsNum !== rhsNum;
            }
            const eq = String(cell).toLowerCase() === rawVal.toLowerCase();
            return op === '=' ? eq : !eq;
          });
        }
        const aggMatch = queryStr.match(/SELECT\s+(SUM|AVG|COUNT|MAX|MIN)\s*\(\s*([A-Za-z0-9]+)\s*\)/i);
        if (aggMatch) {
          const aggFn = aggMatch[1].toUpperCase();
          const ci = colToIdx(aggMatch[2]);
          const numsInCol = filtered.map((r) => toNumber(r[ci] ?? '')).filter((n) => !Number.isNaN(n));
          if (aggFn === 'COUNT') return filtered.filter((r) => String(r[ci] ?? '').trim() !== '').length;
          if (aggFn === 'SUM') return numsInCol.reduce((a, b) => a + b, 0);
          if (aggFn === 'AVG') return numsInCol.length ? numsInCol.reduce((a, b) => a + b, 0) / numsInCol.length : 0;
          if (aggFn === 'MAX') return numsInCol.length ? Math.max(...numsInCol) : 0;
          if (aggFn === 'MIN') return numsInCol.length ? Math.min(...numsInCol) : 0;
        }
        const orderMatch = queryStr.match(/ORDER\s+BY\s+([A-Za-z0-9]+)(?:\s+(ASC|DESC))?/i);
        if (orderMatch) {
          const ci = colToIdx(orderMatch[1]);
          const desc = (orderMatch[2] || 'ASC').toUpperCase() === 'DESC';
          filtered = [...filtered].sort((a, b) => {
            const na = toNumber(a[ci] ?? '');
            const nb = toNumber(b[ci] ?? '');
            if (!Number.isNaN(na) && !Number.isNaN(nb)) return desc ? nb - na : na - nb;
            return desc
              ? String(b[ci] ?? '').localeCompare(String(a[ci] ?? ''), 'vi')
              : String(a[ci] ?? '').localeCompare(String(b[ci] ?? ''), 'vi');
          });
        }
        const limitMatch = queryStr.match(/LIMIT\s+(\d+)/i);
        if (limitMatch) {
          filtered = filtered.slice(0, Math.max(1, parseInt(limitMatch[1], 10)));
        }
        const selectMatch = queryStr.match(/SELECT\s+(.+?)(?:\s+WHERE|\s+ORDER|\s+LIMIT|$)/i);
        const selCols =
          selectMatch && selectMatch[1].trim() !== '*'
            ? selectMatch[1].split(',').map((c) => colToIdx(c.trim()))
            : Array.from({ length: maxC - minC + 1 }, (_, idx) => idx);
        return filtered
          .map((r) => selCols.map((ci) => String(r[ci] ?? '')).join(' · '))
          .filter((line) => line.replace(/·/g, '').trim() !== '')
          .join(' | ');
      }

      if (fn === 'ARRAYFORMULA') {
        const val = peek()?.type !== 'rparen' ? parseComparison() : '';
        while (peek() && peek()?.type !== 'rparen') consume();
        if (peek()?.type === 'rparen') consume();
        return val;
      }

      if (fn === 'FILTER') {
        const dataRefs = parseRangeRefs() || [];
        if (peek()?.type === 'comma') consume();
        const critRefs = parseRangeRefs() || [];
        if (peek()?.type === 'comma') consume();
        const crit = parseComparison();
        while (peek() && peek()?.type !== 'rparen') consume();
        if (peek()?.type === 'rparen') consume();
        const matched: string[] = [];
        dataRefs.forEach((dRef, idx) => {
          const cRef = critRefs[idx];
          if (cRef && matchesCriteria(evaluateCell(cRef, cells, nextVisited), crit)) {
            matched.push(String(evaluateCell(dRef, cells, nextVisited)));
          }
        });
        return matched.length ? matched.join(', ') : '#CALC!';
      }

      if (fn === 'TEXTJOIN') {
        const delim = String(parseComparison());
        if (peek()?.type === 'comma') consume();
        const ignoreEmpty = Boolean(parseComparison());
        const items: string[] = [];
        while (peek()?.type === 'comma') {
          consume();
          evalArgValues().forEach((v) => {
            const s = String(v);
            if (!ignoreEmpty || s.trim() !== '') items.push(s);
          });
        }
        if (peek()?.type === 'rparen') consume();
        return items.join(delim);
      }

      if (fn === 'EOMONTH') {
        const startVal = parseComparison();
        if (peek()?.type === 'comma') consume();
        const months = Math.trunc(toNumber(parseComparison()) || 0);
        if (peek()?.type === 'rparen') consume();
        const d = parseFlexibleDate(startVal) || new Date();
        const end = new Date(d.getFullYear(), d.getMonth() + months + 1, 0);
        return end.toLocaleDateString('vi-VN');
      }

      if (fn === 'DATEDIF') {
        const startVal = parseComparison();
        if (peek()?.type === 'comma') consume();
        const endVal = parseComparison();
        if (peek()?.type === 'comma') consume();
        const unit = String(parseComparison()).toUpperCase();
        if (peek()?.type === 'rparen') consume();
        const d1 = parseFlexibleDate(startVal);
        const d2 = parseFlexibleDate(endVal);
        if (!d1 || !d2) return '#VALUE!';
        const diffDays = Math.floor((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24));
        if (unit === 'Y') return Math.floor(diffDays / 365.25);
        if (unit === 'M') return (d2.getFullYear() - d1.getFullYear()) * 12 + (d2.getMonth() - d1.getMonth());
        return diffDays;
      }

      if (fn === 'NPV') {
        const rate = toNumber(parseComparison()) || 0;
        if (peek()?.type === 'comma') consume();
        const flows: number[] = [];
        while (peek() && peek()?.type !== 'rparen') {
          evalArgValues().forEach((v) => {
            const n = toNumber(v);
            if (!Number.isNaN(n)) flows.push(n);
          });
          if (peek()?.type === 'comma') consume();
        }
        if (peek()?.type === 'rparen') consume();
        return flows.reduce((acc, cf, i) => acc + cf / Math.pow(1 + rate, i + 1), 0);
      }

      const args: EvalValue[] = [];
      while (peek() && peek()?.type !== 'rparen') {
        args.push(...evalArgValues());
        if (peek()?.type === 'comma') consume();
      }
      if (peek()?.type === 'rparen') consume();

      const nums = args
        .filter((v) => v !== '' && typeof v !== 'boolean')
        .map((v) => toNumber(v))
        .filter((n) => !Number.isNaN(n));

      switch (fn) {
        case 'DOCSO':
        case 'DOCTIEN':
        case 'VNDTEXT':
          return numberToVietnameseWords(nums[0] ?? 0);
        case 'THUETNCN':
        case 'VNPIT':
          return calculateVnPitTax(nums[0] ?? 0);
        case 'BODAU':
          return String(args[0] ?? '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/đ/g, 'd')
            .replace(/Đ/g, 'D');
        case 'TACHTEN': {
          const parts = String(args[0] ?? '').trim().split(/\s+/).filter(Boolean);
          return parts.length ? parts[parts.length - 1] : '';
        }
        case 'TACHHO': {
          const parts = String(args[0] ?? '').trim().split(/\s+/).filter(Boolean);
          return parts.length > 1 ? parts.slice(0, -1).join(' ') : parts[0] || '';
        }
        case 'CHUANSDT': {
          let digits = String(args[0] ?? '').replace(/[^\d+]/g, '');
          if (digits.startsWith('+84')) digits = `0${digits.slice(3)}`;
          else if (digits.startsWith('84') && digits.length >= 10) digits = `0${digits.slice(2)}`;
          if (digits.length === 10) return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
          return digits;
        }
        case 'TEXTSPLIT': {
          const src = String(args[0] ?? '');
          const delim = String(args[1] ?? ',');
          const parts = src.split(delim).map((p) => p.trim());
          const idx = args[2] !== undefined ? Math.max(1, Math.floor(toNumber(args[2]) || 1)) : 0;
          return idx > 0 ? parts[idx - 1] ?? '' : parts.join(' | ');
        }
        case 'NETWORKDAYS': {
          const d1 = parseFlexibleDate(args[0] ?? '');
          const d2 = parseFlexibleDate(args[1] ?? '');
          if (!d1 || !d2) return '#VALUE!';
          const sign = d2 >= d1 ? 1 : -1;
          const start = d2 >= d1 ? new Date(d1) : new Date(d2);
          const end = d2 >= d1 ? new Date(d2) : new Date(d1);
          const vnHolidays = new Set(['01-01', '04-30', '05-01', '09-02']);
          let work = 0;
          const cur = new Date(start);
          let guard = 0;
          while (cur <= end && guard < 4000) {
            const dow = cur.getDay();
            const mmdd = `${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`;
            if (dow !== 0 && dow !== 6 && !vnHolidays.has(mmdd)) work++;
            cur.setDate(cur.getDate() + 1);
            guard++;
          }
          return work * sign;
        }
        case 'WORKDAY': {
          const d1 = parseFlexibleDate(args[0] ?? '');
          const addDays = Math.trunc(toNumber(args[1] ?? 0) || 0);
          if (!d1) return '#VALUE!';
          const cur = new Date(d1);
          const step = addDays >= 0 ? 1 : -1;
          let rem = Math.abs(addDays);
          let guard = 0;
          while (rem > 0 && guard < 4000) {
            cur.setDate(cur.getDate() + step);
            if (cur.getDay() !== 0 && cur.getDay() !== 6) rem--;
            guard++;
          }
          return cur.toLocaleDateString('vi-VN');
        }
        case 'WEEKNUM': {
          const d = parseFlexibleDate(args[0] ?? '') || new Date();
          const start = new Date(d.getFullYear(), 0, 1);
          const diff = Math.floor((d.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
          return Math.ceil((diff + start.getDay() + 1) / 7);
        }
        case 'CONVERT':
          return convertUnits(nums[0] ?? 0, String(args[1] ?? ''), String(args[2] ?? ''));
        case 'VND2USD': {
          const amount = nums[0] ?? 0;
          const rate = nums[1] && nums[1] > 0 ? nums[1] : 25450;
          return Math.round((amount / rate) * 100) / 100;
        }
        case 'USD2VND': {
          const amount = nums[0] ?? 0;
          const rate = nums[1] && nums[1] > 0 ? nums[1] : 25450;
          return Math.round(amount * rate);
        }
        case 'UNIQUE': {
          const uniq = Array.from(new Set(args.map((v) => String(v).trim()).filter(Boolean)));
          return uniq.join(', ');
        }
        case 'SORT': {
          const items = args.map((v) => String(v).trim()).filter(Boolean);
          const allNumeric = items.length > 0 && items.every((it) => !Number.isNaN(Number(it.replace(/,/g, ''))));
          const sorted = allNumeric
            ? [...items].sort((a, b) => Number(a.replace(/,/g, '')) - Number(b.replace(/,/g, '')))
            : [...items].sort((a, b) => a.localeCompare(b, 'vi'));
          return sorted.join(', ');
        }
        case 'SPLIT': {
          const src = String(args[0] ?? '');
          const delim = String(args[1] ?? ',');
          const parts = src.split(delim).map((p) => p.trim()).filter(Boolean);
          const idx = args[2] !== undefined ? Math.max(1, Math.floor(toNumber(args[2]) || 1)) : 0;
          return idx > 0 ? parts[idx - 1] ?? '' : parts.join(' | ');
        }
        case 'REGEXMATCH': {
          try {
            const re = new RegExp(String(args[1] ?? ''), 'i');
            return re.test(String(args[0] ?? ''));
          } catch {
            return '#VALUE!';
          }
        }
        case 'REGEXEXTRACT': {
          try {
            const re = new RegExp(String(args[1] ?? ''), 'i');
            const m = String(args[0] ?? '').match(re);
            return m ? m[1] ?? m[0] : '#N/A';
          } catch {
            return '#VALUE!';
          }
        }
        case 'REGEXREPLACE': {
          try {
            const re = new RegExp(String(args[1] ?? ''), 'gi');
            return String(args[0] ?? '').replace(re, String(args[2] ?? ''));
          } catch {
            return '#VALUE!';
          }
        }
        case 'SPARKLINE': {
          if (nums.length === 0) return '';
          const bars = ['▁', '▂', '▃', '▄', '▅', '▆', '▇', '█'];
          const min = Math.min(...nums);
          const max = Math.max(...nums);
          const span = max - min || 1;
          return nums
            .map((n) => bars[Math.min(bars.length - 1, Math.max(0, Math.round(((n - min) / span) * (bars.length - 1))))])
            .join('');
        }
        case 'IRR': {
          if (nums.length < 2) return '#NUM!';
          let rate = 0.1;
          for (let iter = 0; iter < 50; iter++) {
            let npv = 0;
            let dNpv = 0;
            for (let t = 0; t < nums.length; t++) {
              const denom = Math.pow(1 + rate, t);
              npv += nums[t] / denom;
              if (t > 0) dNpv -= (t * nums[t]) / (denom * (1 + rate));
            }
            if (Math.abs(npv) < 1e-6) return rate;
            if (Math.abs(dNpv) < 1e-9) break;
            rate -= npv / dNpv;
          }
          return Number.isFinite(rate) ? rate : '#NUM!';
        }
        case 'SUM':
          return nums.reduce((a, b) => a + b, 0);
        case 'PRODUCT':
          return nums.length ? nums.reduce((a, b) => a * b, 1) : 0;
        case 'AVERAGE':
        case 'AVG':
          return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
        case 'MEDIAN': {
          if (!nums.length) return 0;
          const s = [...nums].sort((a, b) => a - b);
          const mid = Math.floor(s.length / 2);
          return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
        }
        case 'STDEV':
        case 'STDEV.S': {
          if (nums.length < 2) return 0;
          const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
          const variance = nums.reduce((acc, n) => acc + Math.pow(n - mean, 2), 0) / (nums.length - 1);
          return Math.sqrt(variance);
        }
        case 'MIN':
          return nums.length ? Math.min(...nums) : 0;
        case 'MAX':
          return nums.length ? Math.max(...nums) : 0;
        case 'COUNT':
          return nums.length;
        case 'COUNTA':
          return args.filter((v) => String(v).trim() !== '').length;
        case 'COUNTBLANK':
          return args.filter((v) => String(v).trim() === '').length;
        case 'AND':
          return args.every((v) => Boolean(v));
        case 'OR':
          return args.some((v) => Boolean(v));
        case 'NOT':
          return !Boolean(args[0]);
        case 'ROUND': {
          const factor = Math.pow(10, nums[1] ?? 0);
          return Math.round((nums[0] ?? 0) * factor) / factor;
        }
        case 'ROUNDUP': {
          const factor = Math.pow(10, nums[1] ?? 0);
          return Math.ceil((nums[0] ?? 0) * factor) / factor;
        }
        case 'ROUNDDOWN': {
          const factor = Math.pow(10, nums[1] ?? 0);
          return Math.floor((nums[0] ?? 0) * factor) / factor;
        }
        case 'INT':
          return Math.floor(nums[0] ?? 0);
        case 'ABS':
          return Math.abs(nums[0] ?? 0);
        case 'SQRT':
          return Math.sqrt(Math.max(0, nums[0] ?? 0));
        case 'POWER':
          return Math.pow(nums[0] ?? 0, nums[1] ?? 1);
        case 'MOD':
          return nums[1] ? (nums[0] ?? 0) % nums[1] : '#DIV/0!';
        // Financial functions: PMT(rate, nper, pv), FV(rate, nper, pmt, pv), PV(rate, nper, pmt)
        case 'PMT': {
          const [rate = 0, nper = 1, pv = 0] = nums;
          if (rate === 0) return -(pv / nper);
          return -(pv * rate) / (1 - Math.pow(1 + rate, -nper));
        }
        case 'FV': {
          const [rate = 0, nper = 1, pmt = 0, pv = 0] = nums;
          if (rate === 0) return -(pv + pmt * nper);
          const pow = Math.pow(1 + rate, nper);
          return -(pv * pow + pmt * ((pow - 1) / rate));
        }
        case 'PV': {
          const [rate = 0, nper = 1, pmt = 0] = nums;
          if (rate === 0) return -(pmt * nper);
          return -(pmt * (1 - Math.pow(1 + rate, -nper))) / rate;
        }
        // String functions
        case 'CONCAT':
        case 'CONCATENATE':
          return args.map((v) => String(v)).join('');
        case 'UPPER':
          return String(args[0] ?? '').toUpperCase();
        case 'LOWER':
          return String(args[0] ?? '').toLowerCase();
        case 'PROPER':
          return String(args[0] ?? '').replace(/\S+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
        case 'TRIM':
          return String(args[0] ?? '').trim().replace(/\s+/g, ' ');
        case 'LEN':
          return String(args[0] ?? '').length;
        case 'LEFT':
          return String(args[0] ?? '').slice(0, Math.max(0, nums[0] ?? 1));
        case 'RIGHT': {
          const s = String(args[0] ?? '');
          const n = Math.max(0, nums[0] ?? 1);
          return s.slice(Math.max(0, s.length - n));
        }
        case 'MID': {
          const s = String(args[0] ?? '');
          const start = Math.max(1, toNumber(args[1] ?? 1)) - 1;
          const len = Math.max(0, toNumber(args[2] ?? 1));
          return s.slice(start, start + len);
        }
        case 'SUBSTITUTE':
          return String(args[0] ?? '').split(String(args[1] ?? '')).join(String(args[2] ?? ''));
        case 'FIND': {
          const needle = String(args[0] ?? '');
          const hay = String(args[1] ?? '');
          const start = Math.max(1, toNumber(args[2] ?? 1)) - 1;
          const idx = hay.indexOf(needle, start);
          return idx === -1 ? '#VALUE!' : idx + 1;
        }
        case 'SEARCH': {
          const needle = String(args[0] ?? '').toLowerCase();
          const hay = String(args[1] ?? '').toLowerCase();
          const start = Math.max(1, toNumber(args[2] ?? 1)) - 1;
          const idx = hay.indexOf(needle, start);
          return idx === -1 ? '#VALUE!' : idx + 1;
        }
        case 'REPLACE': {
          const oldText = String(args[0] ?? '');
          const start = Math.max(1, Math.floor(toNumber(args[1] ?? 1))) - 1;
          const numChars = Math.max(0, Math.floor(toNumber(args[2] ?? 0)));
          const newText = String(args[3] ?? '');
          return oldText.slice(0, start) + newText + oldText.slice(start + numChars);
        }
        case 'REPT':
          return String(args[0] ?? '').repeat(Math.max(0, Math.min(200, Math.floor(toNumber(args[1] ?? 1)))));
        case 'EXACT':
          return String(args[0] ?? '') === String(args[1] ?? '');
        case 'VALUE':
        case 'NUMBERVALUE': {
          const n = toNumber(args[0] ?? '');
          return Number.isNaN(n) ? '#VALUE!' : n;
        }
        case 'TEXT': {
          const v = args[0] ?? '';
          const fmt = String(args[1] ?? '');
          if (fmt.includes('%')) return `${(toNumber(v) * 100).toFixed((fmt.split('.')[1] || '').replace(/[^0#]/g, '').length)}%`;
          if (/dd|mm|yyyy/i.test(fmt)) {
            const d = parseFlexibleDate(v) || new Date();
            const dd = String(d.getDate()).padStart(2, '0');
            const mm = String(d.getMonth() + 1).padStart(2, '0');
            const yyyy = String(d.getFullYear());
            return fmt.replace(/yyyy/gi, yyyy).replace(/mm/gi, mm).replace(/dd/gi, dd);
          }
          const n = toNumber(v);
          if (!Number.isNaN(n)) {
            const dec = (fmt.split('.')[1] || '').replace(/[^0#]/g, '').length;
            return n.toLocaleString('vi-VN', { minimumFractionDigits: dec, maximumFractionDigits: dec });
          }
          return String(v);
        }
        case 'CLEAN':
          return String(args[0] ?? '').replace(/[\x00-\x1F]/g, '');
        case 'CHAR':
          return String.fromCharCode(Math.max(1, Math.min(65535, Math.floor(nums[0] ?? 65))));
        case 'CODE':
          return String(args[0] ?? '').charCodeAt(0) || 0;
        case 'HYPERLINK':
          return String(args[1] ?? args[0] ?? '');
        case 'CHOOSE': {
          const idx = Math.floor(toNumber(args[0] ?? 1));
          return idx >= 1 && idx < args.length ? args[idx] : '#VALUE!';
        }
        case 'XOR':
          return args.filter((v) => Boolean(v)).length % 2 === 1;
        case 'ISBLANK':
          return args[0] === '' || args[0] === undefined;
        case 'ISNUMBER':
          return typeof args[0] === 'number' && Number.isFinite(args[0]);
        case 'ISTEXT':
          return typeof args[0] === 'string' && !isErrorValue(args[0]);
        case 'ISERROR':
          return isErrorValue(args[0] ?? '');
        case 'ISNA':
          return args[0] === '#N/A';
        case 'ISLOGICAL':
          return typeof args[0] === 'boolean';
        case 'PI':
          return Math.PI;
        case 'RAND':
          return Math.random();
        case 'RANDBETWEEN': {
          const lo = Math.ceil(nums[0] ?? 1);
          const hi = Math.floor(nums[1] ?? 100);
          return Math.floor(Math.random() * (hi - lo + 1)) + lo;
        }
        case 'CEILING': {
          const val = nums[0] ?? 0;
          const sig = nums[1] ?? 1;
          return sig === 0 ? 0 : Math.ceil(val / sig) * sig;
        }
        case 'FLOOR': {
          const val = nums[0] ?? 0;
          const sig = nums[1] ?? 1;
          return sig === 0 ? 0 : Math.floor(val / sig) * sig;
        }
        case 'MROUND': {
          const val = nums[0] ?? 0;
          const mult = nums[1] ?? 1;
          return mult === 0 ? 0 : Math.round(val / mult) * mult;
        }
        case 'TRUNC': {
          const factor = Math.pow(10, nums[1] ?? 0);
          return Math.trunc((nums[0] ?? 0) * factor) / factor;
        }
        case 'SIGN':
          return Math.sign(nums[0] ?? 0);
        case 'EXP':
          return Math.exp(nums[0] ?? 0);
        case 'LN':
          return (nums[0] ?? 0) > 0 ? Math.log(nums[0]) : '#NUM!';
        case 'LOG10':
          return (nums[0] ?? 0) > 0 ? Math.log10(nums[0]) : '#NUM!';
        case 'LOG': {
          const v = nums[0] ?? 0;
          const base = nums[1] ?? 10;
          return v > 0 && base > 0 && base !== 1 ? Math.log(v) / Math.log(base) : '#NUM!';
        }
        case 'SIN':
          return Math.sin(nums[0] ?? 0);
        case 'COS':
          return Math.cos(nums[0] ?? 0);
        case 'TAN':
          return Math.tan(nums[0] ?? 0);
        case 'DEGREES':
          return ((nums[0] ?? 0) * 180) / Math.PI;
        case 'RADIANS':
          return ((nums[0] ?? 0) * Math.PI) / 180;
        case 'FACT': {
          const n = Math.floor(nums[0] ?? 0);
          if (n < 0 || n > 170) return '#NUM!';
          let res = 1;
          for (let i = 2; i <= n; i++) res *= i;
          return res;
        }
        case 'GCD': {
          const gcd2 = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd2(b, a % b));
          return nums.length ? nums.reduce((acc, x) => gcd2(Math.floor(acc), Math.floor(x))) : 0;
        }
        case 'LCM': {
          const gcd2 = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd2(b, a % b));
          return nums.length
            ? nums.reduce((acc, x) => {
                const a = Math.abs(Math.floor(acc));
                const b = Math.abs(Math.floor(x));
                return a && b ? (a * b) / gcd2(a, b) : 0;
              })
            : 0;
        }
        case 'QUOTIENT':
          return nums[1] ? Math.trunc((nums[0] ?? 0) / nums[1]) : '#DIV/0!';
        case 'STDEV.P':
        case 'STDEVP': {
          if (!nums.length) return 0;
          const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
          return Math.sqrt(nums.reduce((acc, n) => acc + Math.pow(n - mean, 2), 0) / nums.length);
        }
        case 'VAR':
        case 'VAR.S': {
          if (nums.length < 2) return 0;
          const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
          return nums.reduce((acc, n) => acc + Math.pow(n - mean, 2), 0) / (nums.length - 1);
        }
        case 'VAR.P':
        case 'VARP': {
          if (!nums.length) return 0;
          const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
          return nums.reduce((acc, n) => acc + Math.pow(n - mean, 2), 0) / nums.length;
        }
        case 'MODE':
        case 'MODE.SNGL': {
          if (!nums.length) return '#N/A';
          const freq = new Map<number, number>();
          let best = nums[0];
          let bestCnt = 0;
          for (const n of nums) {
            const c = (freq.get(n) || 0) + 1;
            freq.set(n, c);
            if (c > bestCnt) {
              bestCnt = c;
              best = n;
            }
          }
          return bestCnt > 1 ? best : '#N/A';
        }
        case 'GEOMEAN': {
          if (!nums.length || nums.some((n) => n <= 0)) return '#NUM!';
          return Math.exp(nums.reduce((acc, n) => acc + Math.log(n), 0) / nums.length);
        }
        case 'SLN': {
          const [cost = 0, salvage = 0, life = 1] = nums;
          return life === 0 ? '#DIV/0!' : (cost - salvage) / life;
        }
        case 'NPER': {
          const [rate = 0, pmt = 0, pv = 0, fv = 0] = nums;
          if (rate === 0) return pmt === 0 ? '#DIV/0!' : -(pv + fv) / pmt;
          const num = pmt - fv * rate;
          const den = pmt + pv * rate;
          return num / den > 0 ? Math.log(num / den) / Math.log(1 + rate) : '#NUM!';
        }
        case 'EFFECT': {
          const [nom = 0, npery = 12] = nums;
          return npery < 1 ? '#NUM!' : Math.pow(1 + nom / npery, npery) - 1;
        }
        case 'NOMINAL': {
          const [eff = 0, npery = 12] = nums;
          return npery < 1 ? '#NUM!' : npery * (Math.pow(eff + 1, 1 / npery) - 1);
        }
        case 'DATE': {
          const d = new Date(Math.floor(nums[0] ?? 2026), Math.floor((nums[1] ?? 1) - 1), Math.floor(nums[2] ?? 1));
          return d.toLocaleDateString('vi-VN');
        }
        case 'EDATE': {
          const d = parseFlexibleDate(args[0] ?? '') || new Date();
          const months = Math.trunc(toNumber(args[1] ?? 0) || 0);
          const next = new Date(d.getFullYear(), d.getMonth() + months, d.getDate());
          return next.toLocaleDateString('vi-VN');
        }
        case 'WEEKDAY': {
          const d = parseFlexibleDate(args[0] ?? '') || new Date();
          const returnType = Math.floor(toNumber(args[1] ?? 1) || 1);
          const dow = d.getDay(); // 0=Sun..6=Sat
          if (returnType === 2) return dow === 0 ? 7 : dow;
          return dow + 1;
        }
        case 'DAYS': {
          const d2 = parseFlexibleDate(args[0] ?? '');
          const d1 = parseFlexibleDate(args[1] ?? '');
          if (!d1 || !d2) return '#VALUE!';
          return Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24));
        }
        case 'TEXTBEFORE': {
          const src = String(args[0] ?? '');
          const delim = String(args[1] ?? '');
          const inst = Math.trunc(toNumber(args[2] ?? 1) || 1);
          if (!delim) return src;
          const parts = src.split(delim);
          if (parts.length <= 1) return args[3] !== undefined ? args[3] : '#N/A';
          const idx = inst > 0 ? inst : parts.length + inst;
          if (idx <= 0 || idx >= parts.length) return args[3] !== undefined ? args[3] : '#N/A';
          return parts.slice(0, idx).join(delim);
        }
        case 'TEXTAFTER': {
          const src = String(args[0] ?? '');
          const delim = String(args[1] ?? '');
          const inst = Math.trunc(toNumber(args[2] ?? 1) || 1);
          if (!delim) return src;
          const parts = src.split(delim);
          if (parts.length <= 1) return args[3] !== undefined ? args[3] : '#N/A';
          const idx = inst > 0 ? inst : parts.length + inst;
          if (idx <= 0 || idx >= parts.length) return args[3] !== undefined ? args[3] : '#N/A';
          return parts.slice(idx).join(delim);
        }
        case 'XMATCH': {
          const needle = String(args[0] ?? '').trim().toLowerCase();
          const list = args.slice(1).map((v) => String(v ?? '').trim().toLowerCase());
          const found = list.findIndex((item) => item === needle);
          return found >= 0 ? found + 1 : '#N/A';
        }
        case 'NPV': {
          const rate = nums[0] ?? 0;
          if (rate <= -1) return '#DIV/0!';
          return nums.slice(1).reduce((acc, cf, idx) => acc + cf / Math.pow(1 + rate, idx + 1), 0);
        }
        case 'SUBTOTAL': {
          const fnCode = Math.trunc(nums[0] ?? 9) % 100;
          const vals = nums.slice(1);
          if (vals.length === 0) return 0;
          if (fnCode === 1) return vals.reduce((a, b) => a + b, 0) / vals.length;
          if (fnCode === 2 || fnCode === 3) return vals.length;
          if (fnCode === 4) return Math.max(...vals);
          if (fnCode === 5) return Math.min(...vals);
          if (fnCode === 6) return vals.reduce((a, b) => a * b, 1);
          return vals.reduce((a, b) => a + b, 0);
        }
        case 'DOCNGAY': {
          const d = parseFlexibleDate(args[0] ?? '') || new Date();
          return `ngày ${String(d.getDate()).padStart(2, '0')} tháng ${String(d.getMonth() + 1).padStart(2, '0')} năm ${d.getFullYear()}`;
        }
        default:
          return '#NAME?';
      }
    };

    const parsePrimary = (): EvalValue => {
      const tok = peek();
      if (!tok) return 0;
      if (tok.type === 'number') {
        consume();
        return Number(tok.value);
      }
      if (tok.type === 'string') {
        consume();
        return tok.value;
      }
      if (tok.type === 'lparen') {
        consume();
        const val = parseComparison();
        if (peek()?.type === 'rparen') consume();
        return val;
      }
      if (tok.type === 'op' && (tok.value === '-' || tok.value === '+')) {
        consume();
        const val = toNumber(parsePrimary()) || 0;
        return tok.value === '-' ? -val : val;
      }
      if (tok.type === 'sheet') {
        const sheetName = consume().value;
        const nextTok = peek();
        if (nextTok?.type === 'ident') {
          consume();
          const upper = nextTok.value.toUpperCase();
          if (parseCellRef(upper)) {
            const val = evalRef(upper, sheetName);
            return val === '' ? 0 : val;
          }
        }
        return '#REF!';
      }
      if (tok.type === 'ident') {
        consume();
        if (peek()?.type === 'lparen') {
          return callFunction(tok.value);
        }
        const upper = tok.value.toUpperCase();
        if (upper === 'TRUE') return true;
        if (upper === 'FALSE') return false;
        if (parseCellRef(upper)) {
          const val = evalRef(upper);
          return val === '' ? 0 : val;
        }
        return tok.value;
      }
      return 0;
    };

    const parsePower = (): EvalValue => {
      let left = parsePrimary();
      while (peek()?.type === 'op' && peek()?.value === '^') {
        consume();
        const right = parsePrimary();
        left = Math.pow(toNumber(left) || 0, toNumber(right) || 0);
      }
      return left;
    };

    const parseTerm = (): EvalValue => {
      let left = parsePower();
      while (peek()?.type === 'op' && (peek()?.value === '*' || peek()?.value === '/')) {
        const op = consume().value;
        const right = parsePower();
        if (op === '*') {
          left = (toNumber(left) || 0) * (toNumber(right) || 0);
        } else {
          const r = toNumber(right) || 0;
          if (r === 0) return '#DIV/0!';
          left = (toNumber(left) || 0) / r;
        }
      }
      return left;
    };

    const parseAdditive = (): EvalValue => {
      let left = parseTerm();
      while (peek()?.type === 'op' && (peek()?.value === '+' || peek()?.value === '-' || peek()?.value === '&')) {
        const op = consume().value;
        const right = parseTerm();
        if (op === '&') {
          left = `${left}${right}`;
        } else if (op === '+') {
          left = (toNumber(left) || 0) + (toNumber(right) || 0);
        } else {
          left = (toNumber(left) || 0) - (toNumber(right) || 0);
        }
      }
      return left;
    };

    const parseComparison = (): EvalValue => {
      let left = parseAdditive();
      while (
        peek()?.type === 'op' &&
        ['=', '>', '<', '>=', '<=', '<>', '!='].includes(peek()!.value)
      ) {
        const op = consume().value;
        const right = parseAdditive();
        const ln = toNumber(left);
        const rn = toNumber(right);
        const bothNum =
          !Number.isNaN(ln) && !Number.isNaN(rn) && typeof left !== 'string' && typeof right !== 'string';
        switch (op) {
          case '=':
            left = bothNum ? ln === rn : String(left) === String(right);
            break;
          case '<>':
          case '!=':
            left = bothNum ? ln !== rn : String(left) !== String(right);
            break;
          case '>':
            left = ln > rn;
            break;
          case '<':
            left = ln < rn;
            break;
          case '>=':
            left = ln >= rn;
            break;
          case '<=':
            left = ln <= rn;
            break;
        }
      }
      return left;
    };

    const result = parseComparison();
    if (typeof result === 'number' && !Number.isFinite(result)) return '#ERROR!';
    return result;
  } catch {
    return '#ERROR!';
  }
}

export function formatCellValue(
  value: EvalValue,
  format: CellFormatType = 'general',
  decimals?: number
): string {
  if (value === '' || value === undefined || value === null) return '';
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
  if (format === 'text') return String(value);
  if (format === 'date' || format === 'datetime') {
    const d = parseFlexibleDate(value);
    if (d) {
      return format === 'datetime'
        ? d.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
        : d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
    }
    return String(value);
  }
  if (typeof value === 'string') return value;

  const frac = decimals !== undefined ? Math.max(0, Math.min(6, decimals)) : undefined;

  switch (format) {
    case 'vnd':
      return `${value.toLocaleString('vi-VN', {
        minimumFractionDigits: frac ?? 0,
        maximumFractionDigits: frac ?? 0,
      })} ₫`;
    case 'accounting':
      return value < 0
        ? `(${Math.abs(value).toLocaleString('vi-VN', {
            minimumFractionDigits: frac ?? 0,
            maximumFractionDigits: frac ?? 0,
          })} ₫)`
        : `${value.toLocaleString('vi-VN', {
            minimumFractionDigits: frac ?? 0,
            maximumFractionDigits: frac ?? 0,
          })} ₫`;
    case 'usd':
      return value.toLocaleString('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: frac ?? 2,
        maximumFractionDigits: frac ?? 2,
      });
    case 'eur':
      return value.toLocaleString('de-DE', {
        style: 'currency',
        currency: 'EUR',
        minimumFractionDigits: frac ?? 2,
        maximumFractionDigits: frac ?? 2,
      });
    case 'percent':
      return `${(value * 100).toFixed(frac ?? 1)}%`;
    case 'scientific':
      return value.toExponential(frac ?? 2).toUpperCase();
    case 'number':
      return value.toLocaleString('vi-VN', {
        minimumFractionDigits: frac ?? 2,
        maximumFractionDigits: frac ?? 2,
      });
    default:
      if (frac !== undefined) {
        return value.toLocaleString('vi-VN', {
          minimumFractionDigits: frac,
          maximumFractionDigits: frac,
        });
      }
      return Number.isInteger(value)
        ? value.toLocaleString('vi-VN')
        : value.toLocaleString('vi-VN', { maximumFractionDigits: 2 });
  }
}

export type FormulaCategory = 'vn' | 'math' | 'stats' | 'lookup' | 'logic' | 'text' | 'finance' | 'date';

export interface FormulaCatalogItem {
  name: string;
  syntax: string;
  descVi: string;
  category: FormulaCategory;
}

export const EXCEL_FUNCTION_CATALOG: FormulaCatalogItem[] = [
  // Việt Nam Pro
  { name: 'DOCTIEN', syntax: '=DOCTIEN(F7)', descVi: 'Đọc số tiền thành chữ tiếng Việt chuẩn (Hóa đơn / Phiếu thu)', category: 'vn' },
  { name: 'DOCSO', syntax: '=DOCSO(F7)', descVi: 'Đọc số thành chữ tiếng Việt tự động', category: 'vn' },
  { name: 'THUETNCN', syntax: '=THUETNCN(E2)', descVi: 'Tính thuế TNCN Việt Nam lũy tiến 7 bậc tự động', category: 'vn' },
  { name: 'TACHHO', syntax: '=TACHHO(A2)', descVi: 'Tách Họ & Tên đệm từ cột Họ tên tiếng Việt', category: 'vn' },
  { name: 'TACHTEN', syntax: '=TACHTEN(A2)', descVi: 'Tách Tên gọi (từ cuối) từ cột Họ tên tiếng Việt', category: 'vn' },
  { name: 'BODAU', syntax: '=BODAU(A2)', descVi: 'Xóa toàn bộ dấu tiếng Việt (tạo mã/email/URL)', category: 'vn' },
  { name: 'CHUANSDT', syntax: '=CHUANSDT(B2)', descVi: 'Chuẩn hóa số điện thoại Việt Nam (0xxx xxx xxx)', category: 'vn' },
  { name: 'VND2USD', syntax: '=VND2USD(F7,25450)', descVi: 'Quy đổi tiền VNĐ sang USD theo tỷ giá', category: 'vn' },
  { name: 'USD2VND', syntax: '=USD2VND(1000,25450)', descVi: 'Quy đổi USD sang tiền VNĐ theo tỷ giá', category: 'vn' },

  // Toán & Tổng hợp
  { name: 'SUM', syntax: '=SUM(B2:B6)', descVi: 'Tính tổng một vùng ô số (hỗ trợ liên Sheet: Sheet2!B2:B6)', category: 'math' },
  { name: 'SUMIF', syntax: '=SUMIF(H2:H6,"Đạt*",F2:F6)', descVi: 'Tính tổng theo điều kiện (hỗ trợ ký tự đại diện * ?)', category: 'math' },
  { name: 'SUMIFS', syntax: '=SUMIFS(F2:F6,H2:H6,"Đạt",B2:B6,">0")', descVi: 'Tính tổng theo nhiều điều kiện cùng lúc', category: 'math' },
  { name: 'SUMPRODUCT', syntax: '=SUMPRODUCT(B2:B6,C2:C6)', descVi: 'Tính tổng tích của nhiều cột/mảng số liệu', category: 'math' },
  { name: 'SUBTOTAL', syntax: '=SUBTOTAL(9,B2:B10)', descVi: 'Tính tổng/TB/đếm động (1=TB, 2=Đếm, 4=Max, 5=Min, 9=Tổng)', category: 'math' },
  { name: 'PRODUCT', syntax: '=PRODUCT(B2:B6)', descVi: 'Tính tích các số trong vùng chọn', category: 'math' },
  { name: 'ROUND', syntax: '=ROUND(G2*100,1)', descVi: 'Làm tròn số theo số chữ số thập phân', category: 'math' },
  { name: 'ROUNDUP', syntax: '=ROUNDUP(B2,0)', descVi: 'Làm tròn lên theo bậc thập phân', category: 'math' },
  { name: 'ROUNDDOWN', syntax: '=ROUNDDOWN(B2,0)', descVi: 'Làm tròn xuống theo bậc thập phân', category: 'math' },
  { name: 'CEILING', syntax: '=CEILING(B2,1000)', descVi: 'Làm tròn lên theo bội số gần nhất (VD: 1.000₫)', category: 'math' },
  { name: 'FLOOR', syntax: '=FLOOR(B2,1000)', descVi: 'Làm tròn xuống theo bội số gần nhất', category: 'math' },
  { name: 'MROUND', syntax: '=MROUND(B2,500)', descVi: 'Làm tròn tới bội số gần nhất', category: 'math' },
  { name: 'ABS', syntax: '=ABS(B2-C2)', descVi: 'Giá trị tuyệt đối của số', category: 'math' },
  { name: 'INT', syntax: '=INT(B2)', descVi: 'Lấy phần nguyên nhỏ hơn hoặc bằng số', category: 'math' },
  { name: 'TRUNC', syntax: '=TRUNC(B2,2)', descVi: 'Cắt bớt phần thập phân không làm tròn', category: 'math' },
  { name: 'MOD', syntax: '=MOD(B2,7)', descVi: 'Lấy số dư của phép chia', category: 'math' },
  { name: 'QUOTIENT', syntax: '=QUOTIENT(B2,7)', descVi: 'Lấy phần nguyên của phép chia', category: 'math' },
  { name: 'POWER', syntax: '=POWER(B2,2)', descVi: 'Tính lũy thừa x^n', category: 'math' },
  { name: 'SQRT', syntax: '=SQRT(B2)', descVi: 'Tính căn bậc hai', category: 'math' },
  { name: 'RAND / RANDBETWEEN', syntax: '=RANDBETWEEN(1,100)', descVi: 'Sinh số ngẫu nhiên trong khoảng cho trước', category: 'math' },
  { name: 'CONVERT', syntax: '=CONVERT(100,"km","mi")', descVi: 'Chuyển đổi đơn vị đo (km/m/cm/kg/lb/C/F/ha/m2)', category: 'math' },
  { name: 'LOG / LN / EXP', syntax: '=LOG10(1000)', descVi: 'Logarit cơ số 10, tự nhiên và hàm mũ e^x', category: 'math' },
  { name: 'SIN / COS / TAN', syntax: '=SIN(RADIANS(30))', descVi: 'Các hàm lượng giác & chuyển đổi độ/radian', category: 'math' },
  { name: 'GCD / LCM / FACT', syntax: '=GCD(12,18)', descVi: 'Ước chung lớn nhất, Bội chung nhỏ nhất, Giai thừa', category: 'math' },

  // Thống kê & Dữ liệu
  { name: 'AVERAGE', syntax: '=AVERAGE(B2:B6)', descVi: 'Tính trung bình cộng', category: 'stats' },
  { name: 'AVERAGEIF', syntax: '=AVERAGEIF(H2:H6,"Vượt*",F2:F6)', descVi: 'Trung bình cộng có điều kiện', category: 'stats' },
  { name: 'AVERAGEIFS', syntax: '=AVERAGEIFS(F2:F6,H2:H6,"Đạt")', descVi: 'Tính trung bình nhiều điều kiện', category: 'stats' },
  { name: 'COUNT / COUNTA', syntax: '=COUNTA(A2:A20)', descVi: 'Đếm số ô chứa số hoặc ô không trống', category: 'stats' },
  { name: 'COUNTBLANK', syntax: '=COUNTBLANK(A2:A20)', descVi: 'Đếm số ô đang bị để trống', category: 'stats' },
  { name: 'COUNTIF', syntax: '=COUNTIF(H2:H6,"Đạt*")', descVi: 'Đếm số ô thỏa điều kiện (hỗ trợ * ?)', category: 'stats' },
  { name: 'COUNTIFS', syntax: '=COUNTIFS(H2:H6,"Đạt",F2:F6,">0")', descVi: 'Đếm số dòng thỏa mãn nhiều điều kiện', category: 'stats' },
  { name: 'MIN / MAX', syntax: '=MAX(B2:B6)', descVi: 'Tìm giá trị nhỏ nhất / lớn nhất', category: 'stats' },
  { name: 'MAXIFS / MINIFS', syntax: '=MAXIFS(F2:F10,B2:B10,"Hà Nội")', descVi: 'Tìm giá trị lớn nhất / nhỏ nhất theo nhiều điều kiện', category: 'stats' },
  { name: 'MEDIAN / MODE', syntax: '=MEDIAN(B2:B10)', descVi: 'Tìm giá trị trung vị hoặc giá trị xuất hiện nhiều nhất', category: 'stats' },
  { name: 'STDEV / STDEV.P', syntax: '=STDEV(B2:B10)', descVi: 'Độ lệch chuẩn mẫu hoặc toàn bộ tổng thể', category: 'stats' },
  { name: 'VAR / VAR.P', syntax: '=VAR(B2:B10)', descVi: 'Phương sai mẫu / tổng thể', category: 'stats' },
  { name: 'RANK', syntax: '=RANK(F2,F2:F10)', descVi: 'Xếp hạng giá trị trong danh sách', category: 'stats' },
  { name: 'LARGE / SMALL', syntax: '=LARGE(F2:F10,2)', descVi: 'Tìm giá trị lớn thứ K / nhỏ thứ K trong vùng', category: 'stats' },
  { name: 'PERCENTILE / QUARTILE', syntax: '=PERCENTILE(F2:F10,0.9)', descVi: 'Tính phân vị thứ P và tứ phân vị (Q1–Q3)', category: 'stats' },
  { name: 'CORREL', syntax: '=CORREL(B2:B10,C2:C10)', descVi: 'Hệ số tương quan giữa 2 chuỗi dữ liệu', category: 'stats' },
  { name: 'FORECAST / SLOPE', syntax: '=FORECAST(13,B2:B12,A2:A12)', descVi: 'Dự báo tuyến tính, độ dốc & giao điểm hồi quy', category: 'stats' },
  { name: 'SPARKLINE', syntax: '=SPARKLINE(B2:E2)', descVi: 'Vẽ biểu đồ mini xu hướng ngay trong ô (▁▂▃▅▇█)', category: 'stats' },

  // Tra cứu & Truy vấn
  { name: 'XLOOKUP', syntax: '=XLOOKUP(A2,A2:A10,F2:F10,"Không có")', descVi: 'Tra cứu hiện đại 2 chiều linh hoạt (hỗ trợ liên Sheet)', category: 'lookup' },
  { name: 'VLOOKUP', syntax: '=VLOOKUP("Hà Nội",A2:F6,6,0)', descVi: 'Tra cứu dữ liệu theo cột dọc', category: 'lookup' },
  { name: 'HLOOKUP', syntax: '=HLOOKUP("Q1",A1:F6,3,0)', descVi: 'Tra cứu dữ liệu theo hàng ngang', category: 'lookup' },
  { name: 'INDEX', syntax: '=INDEX(F2:F6,MATCH("Đà Nẵng",A2:A6,0))', descVi: 'Lấy giá trị tại vị trí dòng, cột trong bảng', category: 'lookup' },
  { name: 'MATCH', syntax: '=MATCH("Đà Nẵng",A2:A6,0)', descVi: 'Tìm vị trí tương đối của giá trị trong danh sách', category: 'lookup' },
  { name: 'CHOOSE', syntax: '=CHOOSE(B2,"Quý 1","Quý 2","Quý 3","Quý 4")', descVi: 'Chọn giá trị theo số thứ tự chỉ mục', category: 'lookup' },
  { name: 'FILTER', syntax: '=FILTER(A2:A6,H2:H6,"Đạt")', descVi: 'Trích xuất các mục thỏa điều kiện lọc', category: 'lookup' },
  { name: 'UNIQUE', syntax: '=UNIQUE(A2:A10)', descVi: 'Lọc danh sách giá trị duy nhất không trùng lặp', category: 'lookup' },
  { name: 'SORT', syntax: '=SORT(A2:A10)', descVi: 'Sắp xếp nhanh danh sách theo chữ cái / số', category: 'lookup' },
  { name: 'QUERY', syntax: '=QUERY(A2:F10,"SELECT SUM(F) WHERE B > 1000000")', descVi: 'Truy vấn SQL trực tiếp trên bảng (SELECT/WHERE/ORDER BY)', category: 'lookup' },
  { name: 'INDIRECT', syntax: '=INDIRECT("Sheet2!B2")', descVi: 'Tham chiếu gián tiếp từ chuỗi địa chỉ ô / tên Sheet', category: 'lookup' },
  { name: 'ROW / COLUMN', syntax: '=ROW(A5)', descVi: 'Trả về chỉ số hàng / cột của ô tham chiếu', category: 'lookup' },
  { name: 'ROWS / COLUMNS', syntax: '=ROWS(A2:A10)', descVi: 'Đếm số hàng / số cột trong một vùng dữ liệu', category: 'lookup' },

  // Logic & Kiểm tra lỗi
  { name: 'IF', syntax: '=IF(G2>0.3,"Vượt","Đạt")', descVi: 'Kiểm tra điều kiện rẽ nhánh', category: 'logic' },
  { name: 'IFS', syntax: '=IFS(B2>=90,"Xuất sắc",B2>=70,"Khá",TRUE,"Cần cải thiện")', descVi: 'Kiểm tra nhiều điều kiện nối tiếp gọn gàng', category: 'logic' },
  { name: 'SWITCH', syntax: '=SWITCH(A2,"HN","Hà Nội","HCM","TP.HCM","Khác")', descVi: 'So khớp nhiều trường hợp giá trị cụ thể', category: 'logic' },
  { name: 'IFERROR', syntax: '=IFERROR(B2/C2,0)', descVi: 'Thay thế mọi lỗi chia 0, #VALUE!, #N/A bằng giá trị sạch', category: 'logic' },
  { name: 'IFNA', syntax: '=IFNA(VLOOKUP(A2,D2:E10,2,0),"Chưa có")', descVi: 'Chỉ bắt và thay thế lỗi không tìm thấy #N/A', category: 'logic' },
  { name: 'AND / OR / NOT / XOR', syntax: '=AND(B2>0,C2>0)', descVi: 'Kết hợp các biểu thức điều kiện logic', category: 'logic' },
  { name: 'ISBLANK / ISNUMBER', syntax: '=ISNUMBER(B2)', descVi: 'Kiểm tra ô trống, kiểu số, kiểu chữ, hay đang lỗi', category: 'logic' },

  // Văn bản & Regex
  { name: 'CONCAT', syntax: '=CONCAT(A2," - ",H2)', descVi: 'Ghép nhiều chuỗi văn bản lại với nhau', category: 'text' },
  { name: 'TEXTJOIN', syntax: '=TEXTJOIN(", ",TRUE,A2:A6)', descVi: 'Nối nhiều ô kèm dấu phân cách, tự bỏ qua ô trống', category: 'text' },
  { name: 'TEXTSPLIT / SPLIT', syntax: '=TEXTSPLIT(A2,",",1)', descVi: 'Tách chuỗi theo ký tự phân cách và lấy phần thứ N', category: 'text' },
  { name: 'LEFT / RIGHT / MID', syntax: '=LEFT(A2,5)', descVi: 'Cắt ký tự từ bên trái, bên phải hoặc ở giữa chuỗi', category: 'text' },
  { name: 'FIND / SEARCH', syntax: '=SEARCH("HCM",A2)', descVi: 'Tìm vị trí xuất hiện của chuỗi con (phân biệt / không phân biệt hoa thường)', category: 'text' },
  { name: 'SUBSTITUTE / REPLACE', syntax: '=SUBSTITUTE(A2,"Cty","Công ty")', descVi: 'Thay thế nội dung chuỗi hàng loạt', category: 'text' },
  { name: 'UPPER / LOWER / PROPER', syntax: '=PROPER(A2)', descVi: 'Chuyển chữ IN HOA, chữ thường, hoặc Viết Hoa Chữ Đầu', category: 'text' },
  { name: 'TRIM / CLEAN / LEN', syntax: '=TRIM(A2)', descVi: 'Xóa khoảng trắng thừa, ký tự ẩn và đếm độ dài chuỗi', category: 'text' },
  { name: 'TEXT / VALUE', syntax: '=TEXT(B2,"#,##0")', descVi: 'Định dạng số/ngày thành chuỗi hoặc ép chuỗi thành số', category: 'text' },
  { name: 'REPT / EXACT', syntax: '=REPT("★",B2)', descVi: 'Lặp lại ký tự N lần hoặc so sánh chính xác 2 chuỗi', category: 'text' },
  { name: 'REGEXMATCH', syntax: '=REGEXMATCH(A2,"^0[35789]\\d{8}$")', descVi: 'Kiểm tra khớp biểu thức chính quy (SĐT, Email, MST)', category: 'text' },
  { name: 'REGEXEXTRACT', syntax: '=REGEXEXTRACT(A2,"\\d+")', descVi: 'Trích xuất chuỗi con bằng biểu thức Regex', category: 'text' },
  { name: 'REGEXREPLACE', syntax: '=REGEXREPLACE(A2,"\\s+"," ")', descVi: 'Thay thế văn bản nâng cao bằng biểu thức Regex', category: 'text' },

  // Tài chính & Kế toán
  { name: 'PMT', syntax: '=PMT(0.08/12,60,-500000000)', descVi: 'Tính tiền trả góp hàng tháng (vay ngân hàng)', category: 'finance' },
  { name: 'FV', syntax: '=FV(0.07/12,36,-5000000,0)', descVi: 'Tính giá trị tương lai khoản tiết kiệm / đầu tư', category: 'finance' },
  { name: 'PV', syntax: '=PV(0.08/12,60,-10000000)', descVi: 'Tính giá trị hiện tại của chuỗi dòng tiền', category: 'finance' },
  { name: 'NPV', syntax: '=NPV(0.1,B2:E2)', descVi: 'Giá trị hiện tại ròng dòng tiền dự án', category: 'finance' },
  { name: 'IRR', syntax: '=IRR(B2:F2)', descVi: 'Tỷ suất hoàn vốn nội bộ dự án đầu tư', category: 'finance' },
  { name: 'NPER', syntax: '=NPER(0.08/12,-10000000,500000000)', descVi: 'Số kỳ thanh toán cần thiết để trả hết khoản vay', category: 'finance' },
  { name: 'SLN', syntax: '=SLN(100000000,10000000,5)', descVi: 'Khấu hao tài sản cố định đường thẳng mỗi năm', category: 'finance' },
  { name: 'EFFECT / NOMINAL', syntax: '=EFFECT(0.12,12)', descVi: 'Quy đổi lãi suất thực năm và lãi suất danh nghĩa', category: 'finance' },

  // Ngày tháng & Thời gian
  { name: 'TODAY / NOW', syntax: '=TODAY()', descVi: 'Lấy ngày hoặc ngày giờ hiện tại tự động', category: 'date' },
  { name: 'DATE', syntax: '=DATE(2026,12,31)', descVi: 'Tạo giá trị ngày hợp lệ từ Năm, Tháng, Ngày', category: 'date' },
  { name: 'YEAR / MONTH / DAY', syntax: '=MONTH(A2)', descVi: 'Trích xuất Năm, Tháng, Ngày từ ô thời gian', category: 'date' },
  { name: 'EDATE', syntax: '=EDATE("01/03/2026",6)', descVi: 'Cộng/trừ N tháng vào ngày cho trước (tính hạn hợp đồng)', category: 'date' },
  { name: 'EOMONTH', syntax: '=EOMONTH("01/03/2026",1)', descVi: 'Tìm ngày cuối tháng sau N tháng', category: 'date' },
  { name: 'DATEDIF / DAYS', syntax: '=DATEDIF("01/01/2025","01/01/2026","M")', descVi: 'Tính số ngày/tháng/năm giữa 2 mốc thời gian', category: 'date' },
  { name: 'NETWORKDAYS', syntax: '=NETWORKDAYS("01/03/2026","31/03/2026")', descVi: 'Đếm số ngày làm việc thực tế (trừ T7, CN & lễ VN)', category: 'date' },
  { name: 'WORKDAY', syntax: '=WORKDAY("01/03/2026",10)', descVi: 'Tính ngày kết thúc sau N ngày làm việc', category: 'date' },
  { name: 'WEEKDAY / WEEKNUM', syntax: '=WEEKNUM("15/03/2026")', descVi: 'Xác định thứ trong tuần hoặc số thứ tự tuần trong năm', category: 'date' },
];
