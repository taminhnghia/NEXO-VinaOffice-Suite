/**
 * VinaOffice Web Worker Offloading & Delta Sync Fingerprint Engine
 *
 * Runs CPU-intensive parsing, table extraction, task scanning, and document
 * delta-fingerprinting inside a dedicated background Web Worker (with automatic
 * main-thread fallback if Workers are restricted).
 */

export interface ParsedTableResult {
  rows: string[][];
  numericColIndices: number[];
  rowCount: number;
  colCount: number;
}

export interface ExtractedDocTask {
  title: string;
  sourceDocId: string;
  sourceDocTitle: string;
  dueDate?: string;
  assignee?: string;
  priority: 'high' | 'medium' | 'low';
}

export interface DocScanInput {
  id: string;
  title: string;
  text: string;
}

const WORKER_SCRIPT = `
self.onmessage = function(e) {
  var msg = e.data || {};
  var id = msg.id;
  var type = msg.type;
  var payload = msg.payload;
  try {
    if (type === 'fingerprint') {
      var str = typeof payload === 'string' ? payload : JSON.stringify(payload || '');
      var h1 = 0xdeadbeef ^ str.length;
      var h2 = 0x41c6ce57 ^ str.length;
      for (var i = 0; i < str.length; i++) {
        var ch = str.charCodeAt(i);
        h1 = Math.imul(h1 ^ ch, 2654435761);
        h2 = Math.imul(h2 ^ ch, 1597334677);
      }
      h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
      h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
      var fp = (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36) + '_' + str.length;
      self.postMessage({ id: id, ok: true, data: fp });
      return;
    }

    if (type === 'parse_table') {
      var raw = String(payload || '').replace(/\\r\\n/g, '\\n').replace(/\\r/g, '\\n').trim();
      if (!raw) {
        self.postMessage({ id: id, ok: true, data: { rows: [], numericColIndices: [], rowCount: 0, colCount: 0 } });
        return;
      }
      var lines = raw.split('\\n').map(function(l) { return l.trim(); }).filter(Boolean);
      var delimiter = '\\t';
      var sample = lines.slice(0, 5).join('\\n');
      var tabCount = (sample.match(/\\t/g) || []).length;
      var pipeCount = (sample.match(/\\|/g) || []).length;
      var semiCount = (sample.match(/;/g) || []).length;
      var commaCount = (sample.match(/,/g) || []).length;
      if (tabCount >= lines.length - 1 && tabCount > 0) delimiter = '\\t';
      else if (pipeCount >= lines.length) delimiter = '|';
      else if (semiCount >= lines.length) delimiter = ';';
      else if (commaCount >= lines.length) delimiter = ',';
      else delimiter = 'spaces';

      var rows = [];
      for (var r = 0; r < lines.length; r++) {
        var line = lines[r];
        if (delimiter === '|' && /^\\|?[\\s:-]+\\|?$/.test(line)) continue;
        var cells;
        if (delimiter === 'spaces') {
          cells = line.split(/\\s{2,}/).map(function(c) { return c.trim(); });
        } else if (delimiter === ',') {
          cells = [];
          var cur = '';
          var inQuote = false;
          for (var ci = 0; ci < line.length; ci++) {
            var ch2 = line[ci];
            if (ch2 === '"') {
              inQuote = !inQuote;
            } else if (ch2 === ',' && !inQuote) {
              cells.push(cur.trim());
              cur = '';
            } else {
              cur += ch2;
            }
          }
          cells.push(cur.trim());
        } else {
          cells = line.split(delimiter).map(function(c) { return c.trim(); });
          if (delimiter === '|') {
            if (cells.length && cells[0] === '') cells.shift();
            if (cells.length && cells[cells.length - 1] === '') cells.pop();
          }
        }
        if (cells.some(Boolean)) rows.push(cells);
      }

      var maxCols = 0;
      for (var j = 0; j < rows.length; j++) {
        if (rows[j].length > maxCols) maxCols = rows[j].length;
      }
      for (var k = 0; k < rows.length; k++) {
        while (rows[k].length < maxCols) rows[k].push('');
      }

      var numericCols = [];
      for (var c = 0; c < maxCols; c++) {
        var numHits = 0;
        var nonEmpty = 0;
        for (var rr = 1; rr < rows.length; rr++) {
          var v = (rows[rr][c] || '').replace(/[.,\\s₫đ$%]/g, '');
          if (!v) continue;
          nonEmpty++;
          if (/^-?\\d+$/.test(v)) numHits++;
        }
        if (nonEmpty > 0 && numHits / nonEmpty >= 0.6) numericCols.push(c);
      }

      self.postMessage({
        id: id,
        ok: true,
        data: { rows: rows, numericColIndices: numericCols, rowCount: rows.length, colCount: maxCols }
      });
      return;
    }

    if (type === 'extract_tasks') {
      var docs = Array.isArray(payload) ? payload : [];
      var found = [];
      var seen = {};
      for (var d = 0; d < docs.length; d++) {
        var doc = docs[d];
        var txt = String(doc.text || '');
        var docLines = txt.split(/\\r?\\n/);
        for (var li = 0; li < docLines.length; li++) {
          var rawLine = docLines[li].trim();
          if (rawLine.length < 6 || rawLine.length > 180) continue;
          var isTask =
            /^(\\[\\s?\\]|☐|TODO:|VIỆC:|CẦN LÀM:|-\\s*\\[\\s?\\]|\\*\\s*\\[\\s?\\])/i.test(rawLine) ||
            /(hạn chót|deadline|cần hoàn thành|phụ trách|giao cho|bàn giao|trình ký)/i.test(rawLine);
          if (!isTask) continue;
          var clean = rawLine
            .replace(/^[-*•☐✓✔\\s]+/, '')
            .replace(/^\\[\\s?[xX]?\\s?\\]\\s*/, '')
            .replace(/^(TODO|VIỆC|CẦN LÀM):\\s*/i, '')
            .trim();
          if (clean.length < 5) continue;
          var key = clean.toLowerCase().slice(0, 60);
          if (seen[key]) continue;
          seen[key] = true;

          var dateMatch = clean.match(/(\\d{1,2})[\\/\\-](\\d{1,2})(?:[\\/\\-](\\d{2,4}))?/);
          var dueDate = '';
          if (dateMatch) {
            var dd = dateMatch[1].padStart(2, '0');
            var mm = dateMatch[2].padStart(2, '0');
            var yyyy = dateMatch[3] ? (dateMatch[3].length === 2 ? '20' + dateMatch[3] : dateMatch[3]) : String(new Date().getFullYear());
            dueDate = yyyy + '-' + mm + '-' + dd;
          }
          var assigneeMatch = clean.match(/@([\\p{L}0-9_.-]+)/u) || clean.match(/(?:phụ trách|giao cho)[:\\s]+([^,;\\-]+)/i);
          var priority = /(gấp|khẩn|ngay|ưu tiên cao|urgent|critical)/i.test(clean)
            ? 'high'
            : /(thấp|khi rảnh|low)/i.test(clean)
            ? 'low'
            : 'medium';

          found.push({
            title: clean.slice(0, 120),
            sourceDocId: doc.id,
            sourceDocTitle: doc.title,
            dueDate: dueDate || undefined,
            assignee: assigneeMatch ? assigneeMatch[1].trim().slice(0, 40) : undefined,
            priority: priority
          });
          if (found.length >= 40) break;
        }
        if (found.length >= 40) break;
      }
      self.postMessage({ id: id, ok: true, data: found });
      return;
    }

    self.postMessage({ id: id, ok: false, error: 'Unknown worker task: ' + type });
  } catch (err) {
    self.postMessage({ id: id, ok: false, error: String(err && err.message ? err.message : err) });
  }
};
`;

let sharedWorker: Worker | null = null;
let workerUnavailable = false;
let msgSeq = 0;
const pendingResolvers = new Map<number, { resolve: (v: unknown) => void; reject: (e: unknown) => void }>();

function getWorker(): Worker | null {
  if (workerUnavailable || typeof window === 'undefined' || typeof Worker === 'undefined') {
    return null;
  }
  if (sharedWorker) return sharedWorker;
  try {
    const blob = new Blob([WORKER_SCRIPT], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);
    URL.revokeObjectURL(url);
    worker.onmessage = (e) => {
      const { id, ok, data, error } = e.data || {};
      const entry = pendingResolvers.get(id);
      if (!entry) return;
      pendingResolvers.delete(id);
      if (ok) entry.resolve(data);
      else entry.reject(new Error(error || 'Worker error'));
    };
    worker.onerror = () => {
      workerUnavailable = true;
      sharedWorker?.terminate();
      sharedWorker = null;
      pendingResolvers.forEach((p) => p.reject(new Error('Worker crashed')));
      pendingResolvers.clear();
    };
    sharedWorker = worker;
    return worker;
  } catch {
    workerUnavailable = true;
    return null;
  }
}

function runWorkerTask<T>(type: string, payload: unknown, fallback: () => T): Promise<T> {
  const worker = getWorker();
  if (!worker) {
    return Promise.resolve(fallback());
  }
  return new Promise<T>((resolve) => {
    const id = ++msgSeq;
    const timer = window.setTimeout(() => {
      if (pendingResolvers.has(id)) {
        pendingResolvers.delete(id);
        resolve(fallback());
      }
    }, 3500);
    pendingResolvers.set(id, {
      resolve: (val) => {
        window.clearTimeout(timer);
        resolve(val as T);
      },
      reject: () => {
        window.clearTimeout(timer);
        resolve(fallback());
      },
    });
    worker.postMessage({ id, type, payload });
  });
}

/** Synchronous fast structural fingerprint for Delta Sync skipping */
export function computeSyncFingerprintSync(input: unknown): string {
  const str = typeof input === 'string' ? input : JSON.stringify(input ?? '');
  let h1 = 0xdeadbeef ^ str.length;
  let h2 = 0x41c6ce57 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)}_${str.length}`;
}

export function computeSyncFingerprintWorker(input: unknown): Promise<string> {
  return runWorkerTask<string>('fingerprint', input, () => computeSyncFingerprintSync(input));
}

export function parseTableTextInWorker(rawText: string): Promise<ParsedTableResult> {
  const fallback = (): ParsedTableResult => {
    const lines = rawText
      .replace(/\r\n/g, '\n')
      .trim()
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const rows = lines.map((line) => line.split(/\t|;|\|/).map((c) => c.trim()));
    const colCount = rows.reduce((m, r) => Math.max(m, r.length), 0);
    rows.forEach((r) => {
      while (r.length < colCount) r.push('');
    });
    return { rows, numericColIndices: [], rowCount: rows.length, colCount };
  };
  return runWorkerTask<ParsedTableResult>('parse_table', rawText, fallback);
}

export function extractDocTasksInWorker(docs: DocScanInput[]): Promise<ExtractedDocTask[]> {
  return runWorkerTask<ExtractedDocTask[]>('extract_tasks', docs, () => []);
}
