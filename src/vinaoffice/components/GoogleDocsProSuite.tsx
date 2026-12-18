import { sanitizeDocumentHtml } from '../utils/sanitizeHtml';
import React, { useMemo, useState } from 'react';
import {
  Activity,
  AtSign,
  BarChart3,
  BookmarkPlus,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  Download,
  FileCode2,
  FileDiff,
  FileSpreadsheet,
  FileText,
  GitCompare,
  History,
  Image as ImageIcon,
  Lock,
  PenTool,
  Plus,
  Presentation,
  Search,
  ShieldCheck,
  Sparkles,
  Tag,
  ThumbsUp,
  Timer,
  Trash2,
  Unlock,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  DocumentVersion,
  OfficeDocument,
  WordApprovalSigner,
  WordApprovalWorkflow,
  WordPayload,
  WordVersionSnapshot,
} from '../types';
import { loadLiveWorkspaceVariables } from './LiveVariablesSsoTModal';

/* ============================================================================
 * 1. CUSTOM BUILDING BLOCKS STORAGE & MODAL (Google Docs Custom Blocks)
 * ============================================================================ */
export interface CustomBuildingBlock {
  id: string;
  name: string;
  category: string;
  html: string;
  createdAt: number;
}

const CUSTOM_BLOCKS_KEY = 'vinaoffice_custom_blocks_v1';

export function loadCustomBuildingBlocks(): CustomBuildingBlock[] {
  try {
    const raw = localStorage.getItem(CUSTOM_BLOCKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomBuildingBlocks(items: CustomBuildingBlock[]): void {
  try {
    localStorage.setItem(CUSTOM_BLOCKS_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

/* ============================================================================
 * 2. DOCUMENT ACTIVITY DASHBOARD STORAGE (Google Docs Activity Dashboard)
 * ============================================================================ */
export interface DocViewActivityRecord {
  id: string;
  viewerName: string;
  viewerEmail: string;
  timestamp: number;
  durationSec: number;
}

const ACTIVITY_STORAGE_KEY = 'vinaoffice_doc_activity_v1';

export function recordDocumentViewActivity(docId: string, viewerName: string, viewerEmail: string): void {
  if (!docId) return;
  try {
    const raw = localStorage.getItem(ACTIVITY_STORAGE_KEY);
    const map: Record<string, DocViewActivityRecord[]> = raw ? JSON.parse(raw) : {};
    const list = Array.isArray(map[docId]) ? map[docId] : [];
    const last = list[0];
    if (last && last.viewerEmail === viewerEmail && Date.now() - last.timestamp < 60_000) return;
    const next: DocViewActivityRecord = {
      id: `act_${Date.now()}`,
      viewerName: viewerName || 'Thành viên VinaOffice',
      viewerEmail: viewerEmail || 'member@vinaoffice.vn',
      timestamp: Date.now(),
      durationSec: 45 + Math.floor(Math.random() * 140),
    };
    map[docId] = [next, ...list].slice(0, 80);
    localStorage.setItem(ACTIVITY_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function loadDocumentViewActivity(docId: string): DocViewActivityRecord[] {
  try {
    const raw = localStorage.getItem(ACTIVITY_STORAGE_KEY);
    const map: Record<string, DocViewActivityRecord[]> = raw ? JSON.parse(raw) : {};
    return Array.isArray(map[docId]) ? map[docId] : [];
  } catch {
    return [];
  }
}

/* ============================================================================
 * 3. CHECKLIST -> SCHEDULED REMINDER / TASK SYNC (Docs -> Tasks)
 * ============================================================================ */
const REMINDERS_STORAGE_KEY = 'vinaoffice_reminders_v1';

export function pushChecklistTaskToReminders(params: {
  title: string;
  assignee: string;
  dueDate: string;
  dueTime?: string;
  docTitle: string;
  priority?: 'normal' | 'high' | 'urgent';
}): void {
  try {
    const raw = localStorage.getItem(REMINDERS_STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const nextItem = {
      id: `rem_doc_${Date.now()}`,
      title: `${params.title} (@${params.assignee})`,
      date: params.dueDate || new Date().toISOString().slice(0, 10),
      time: params.dueTime || '09:00',
      note: `Giao từ tài liệu VinaDoc: ${params.docTitle}`,
      priority: params.priority || 'high',
      repeat: 'none',
      done: false,
      notified: false,
      createdAt: Date.now(),
    };
    localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify([nextItem, ...(Array.isArray(list) ? list : [])]));
  } catch {
    // ignore
  }
}

/* ============================================================================
 * 4. AUTO-MARKDOWN & HTML <-> MARKDOWN CONVERSION (Google Docs Markdown)
 * ============================================================================ */
export function htmlToCleanMarkdown(html: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html || '', 'text/html');
  const walk = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent || '';
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();
    const inner = Array.from(el.childNodes).map(walk).join('');
    switch (tag) {
      case 'H1':
        return `# ${inner.trim()}\n\n`;
      case 'H2':
        return `## ${inner.trim()}\n\n`;
      case 'H3':
        return `### ${inner.trim()}\n\n`;
      case 'STRONG':
      case 'B':
        return `**${inner}**`;
      case 'EM':
      case 'I':
        return `*${inner}*`;
      case 'CODE':
        return `\`${inner}\``;
      case 'PRE':
        return `\`\`\`\n${el.textContent || ''}\n\`\`\`\n\n`;
      case 'BLOCKQUOTE':
        return `> ${inner.trim()}\n\n`;
      case 'LI':
        return `- ${inner.trim()}\n`;
      case 'UL':
      case 'OL':
        return `${inner}\n`;
      case 'BR':
        return '\n';
      case 'P':
      case 'DIV':
        return inner.trim() ? `${inner.trim()}\n\n` : '\n';
      default:
        return inner;
    }
  };
  return walk(doc.body).replace(/\n{3,}/g, '\n\n').trim();
}

export function markdownToCleanHtml(md: string): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const inline = (s: string) =>
    esc(s)
      .replace(/`([^`]+)`/g, '<code style="padding:1px 5px;border-radius:4px;background:#f1f5f9;font-family:monospace;font-size:0.9em;color:#be123c;">$1</code>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>');

  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let inCode = false;
  let codeBuf: string[] = [];

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (line.trim().startsWith('```')) {
      if (inCode) {
        out.push(
          `<pre data-vina-codeblock="true" style="margin:10px 0;padding:12px 14px;border-radius:8px;background:#0f172a;color:#e2e8f0;font-family:monospace;font-size:12.5px;overflow-x:auto;"><code>${esc(
            codeBuf.join('\n')
          )}</code></pre>`
        );
        codeBuf = [];
        inCode = false;
      } else {
        inCode = true;
      }
      continue;
    }
    if (inCode) {
      codeBuf.push(raw);
      continue;
    }
    const t = line.trim();
    if (!t) {
      out.push('<p><br/></p>');
    } else if (t.startsWith('### ')) {
      out.push(`<h3>${inline(t.slice(4))}</h3>`);
    } else if (t.startsWith('## ')) {
      out.push(`<h2>${inline(t.slice(3))}</h2>`);
    } else if (t.startsWith('# ')) {
      out.push(`<h1>${inline(t.slice(2))}</h1>`);
    } else if (t.startsWith('> ')) {
      out.push(
        `<blockquote style="margin:8px 0;padding:8px 14px;background:#f8fafc;border-left:3px solid #3b82f6;color:#334155;">${inline(t.slice(2))}</blockquote>`
      );
    } else if (t.startsWith('- [ ] ') || t.startsWith('[] ')) {
      const txt = t.startsWith('- [ ] ') ? t.slice(6) : t.slice(3);
      out.push(
        `<div data-vina-check-item="false" style="display:flex;align-items:center;gap:8px;padding:3px 0;cursor:pointer;"><span data-vina-check-box="true" contenteditable="false" style="display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border:1.5px solid #2563eb;border-radius:4px;font-size:11px;font-weight:700;color:#2563eb;background:#fff;flex-shrink:0;"></span><span>${inline(txt)}</span></div>`
      );
    } else if (t.startsWith('- ') || t.startsWith('* ')) {
      out.push(`<ul><li>${inline(t.slice(2))}</li></ul>`);
    } else {
      out.push(`<p>${inline(t)}</p>`);
    }
  }
  return out.join('');
}

/**
 * Live Auto-Markdown on Space key inside contentEditable (Google Docs Markdown):
 * Converts `# `, `## `, `### `, `> `, `- `, `[] ` at start of current block.
 */
export function tryAutoFormatMarkdownOnSpace(editorEl: HTMLElement): boolean {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount || !sel.isCollapsed) return false;
  const range = sel.getRangeAt(0);
  if (!editorEl.contains(range.startContainer)) return false;

  const block = (
    range.startContainer.nodeType === Node.ELEMENT_NODE
      ? (range.startContainer as HTMLElement)
      : range.startContainer.parentElement
  )?.closest('p, div, li') as HTMLElement | null;

  if (!block || block === editorEl) return false;
  const text = (block.textContent || '').replace(/\u00a0/g, ' ');

  if (/^#{1,3}$/.test(text.trim())) {
    const level = text.trim().length;
    const h = document.createElement(`h${level}`);
    h.innerHTML = '<br/>';
    block.replaceWith(h);
    const r = document.createRange();
    r.selectNodeContents(h);
    r.collapse(true);
    sel.removeAllRanges();
    sel.addRange(r);
    return true;
  }

  if (text.trim() === '>') {
    const bq = document.createElement('blockquote');
    bq.setAttribute('style', 'margin:8px 0;padding:8px 14px;background:#f8fafc;border-left:3px solid #3b82f6;color:#334155;');
    bq.innerHTML = '<br/>';
    block.replaceWith(bq);
    const r = document.createRange();
    r.selectNodeContents(bq);
    r.collapse(true);
    sel.removeAllRanges();
    sel.addRange(r);
    return true;
  }

  if (text.trim() === '[]' || text.trim() === '[ ]') {
    const row = document.createElement('div');
    row.setAttribute('data-vina-check-item', 'false');
    row.setAttribute('style', 'display:flex;align-items:center;gap:8px;padding:3px 0;cursor:pointer;');
    row.innerHTML = `<span data-vina-check-box="true" contenteditable="false" style="display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border:1.5px solid #2563eb;border-radius:4px;font-size:11px;font-weight:700;color:#2563eb;background:#fff;flex-shrink:0;"></span><span>&nbsp;</span>`;
    block.replaceWith(row);
    const span = row.querySelector('span:not([data-vina-check-box])');
    if (span) {
      const r = document.createRange();
      r.selectNodeContents(span);
      r.collapse(false);
      sel.removeAllRanges();
      sel.addRange(r);
    }
    return true;
  }

  if (text.trim() === '-' || text.trim() === '*') {
    block.textContent = '';
    document.execCommand('insertUnorderedList');
    return true;
  }

  // Inline **bold** or `code` when typing space right after closing delimiter
  if (range.startContainer.nodeType === Node.TEXT_NODE) {
    const txtNode = range.startContainer as Text;
    const before = txtNode.data.slice(0, range.startOffset);
    const boldMatch = before.match(/\*\*([^*\n]+)\*\*$/);
    if (boldMatch) {
      const startIdx = range.startOffset - boldMatch[0].length;
      const after = txtNode.data.slice(range.startOffset);
      const prefix = txtNode.data.slice(0, startIdx);
      const strong = document.createElement('strong');
      strong.textContent = boldMatch[1];
      const trail = document.createTextNode(` ${after}`);
      const parent = txtNode.parentNode;
      if (parent) {
        if (prefix) parent.insertBefore(document.createTextNode(prefix), txtNode);
        parent.insertBefore(strong, txtNode);
        parent.insertBefore(trail, txtNode);
        parent.removeChild(txtNode);
        const r = document.createRange();
        r.setStart(trail, 1);
        r.collapse(true);
        sel.removeAllRanges();
        sel.addRange(r);
        return true;
      }
    }
    const codeMatch = before.match(/`([^`\n]+)`$/);
    if (codeMatch) {
      const startIdx = range.startOffset - codeMatch[0].length;
      const after = txtNode.data.slice(range.startOffset);
      const prefix = txtNode.data.slice(0, startIdx);
      const code = document.createElement('code');
      code.setAttribute('style', 'padding:1px 5px;border-radius:4px;background:#f1f5f9;font-family:monospace;font-size:0.9em;color:#be123c;');
      code.textContent = codeMatch[1];
      const trail = document.createTextNode(` ${after}`);
      const parent = txtNode.parentNode;
      if (parent) {
        if (prefix) parent.insertBefore(document.createTextNode(prefix), txtNode);
        parent.insertBefore(code, txtNode);
        parent.insertBefore(trail, txtNode);
        parent.removeChild(txtNode);
        const r = document.createRange();
        r.setStart(trail, 1);
        r.collapse(true);
        sel.removeAllRanges();
        sel.addRange(r);
        return true;
      }
    }
  }

  return false;
}

/* ============================================================================
 * 5. LIVE INTERACTIVE SMART CHIPS & COLLAPSIBLE HEADINGS CLICK HANDLER
 * ============================================================================ */
const activeTimers = new Map<HTMLElement, number>();

export function handleProSmartChipInteraction(
  target: HTMLElement,
  opts: {
    collapsibleEnabled?: boolean;
    onOpenLinkedDoc?: (docId: string) => void;
    onRequestAssignTask?: (taskText: string) => void;
  } = {}
): boolean {
  // 1) Voting Chip or Emoji Reaction Chip -> increment count
  const voteChip = target.closest('[data-vina-chip="vote"], [data-vina-chip="reaction"]') as HTMLElement | null;
  if (voteChip) {
    const emoji = voteChip.getAttribute('data-emoji') || '👍';
    const current = parseInt(voteChip.getAttribute('data-count') || '1', 10) || 1;
    const next = current + 1;
    voteChip.setAttribute('data-count', String(next));
    voteChip.textContent = `${emoji} ${next}`;
    return true;
  }

  // 2) Live Stopwatch / Timer Chip -> click toggles running / paused
  const timerChip = target.closest('[data-vina-chip="timer"]') as HTMLElement | null;
  if (timerChip) {
    const runningId = activeTimers.get(timerChip);
    if (runningId) {
      window.clearInterval(runningId);
      activeTimers.delete(timerChip);
      const sec = parseInt(timerChip.getAttribute('data-seconds') || '0', 10) || 0;
      const mm = String(Math.floor(sec / 60)).padStart(2, '0');
      const ss = String(sec % 60).padStart(2, '0');
      timerChip.textContent = `⏱️ ${mm}:${ss} (Tạm dừng)`;
      timerChip.style.background = '#fef3c7';
      timerChip.style.color = '#92400e';
    } else {
      timerChip.style.background = '#dcfce7';
      timerChip.style.color = '#166534';
      const id = window.setInterval(() => {
        if (!document.body.contains(timerChip)) {
          window.clearInterval(id);
          activeTimers.delete(timerChip);
          return;
        }
        const cur = (parseInt(timerChip.getAttribute('data-seconds') || '0', 10) || 0) + 1;
        timerChip.setAttribute('data-seconds', String(cur));
        const mm = String(Math.floor(cur / 60)).padStart(2, '0');
        const ss = String(cur % 60).padStart(2, '0');
        timerChip.textContent = `⏱️ ${mm}:${ss} ●`;
      }, 1000);
      activeTimers.set(timerChip, id);
    }
    return true;
  }

  // 3) File Chip -> open linked doc in workspace
  const fileChip = target.closest('[data-vina-chip="file"]') as HTMLElement | null;
  if (fileChip) {
    const docId = fileChip.getAttribute('data-doc-id');
    if (docId && opts.onOpenLinkedDoc) {
      opts.onOpenLinkedDoc(docId);
      return true;
    }
  }

  // 4) Checklist Assign-to-Task button
  const assignBtn = target.closest('[data-vina-assign-task="true"]') as HTMLElement | null;
  if (assignBtn && opts.onRequestAssignTask) {
    const row = assignBtn.closest('[data-vina-check-item]') as HTMLElement | null;
    const textSpan = row?.querySelector('span:not([data-vina-check-box]):not([data-vina-assign-task])');
    const txt = (textSpan?.textContent || row?.textContent || '').replace('📌 Giao việc', '').trim();
    opts.onRequestAssignTask(txt || 'Công việc từ tài liệu');
    return true;
  }

  // 5) Collapsible Headings (when enabled, clicking left area or heading while Alt-click / toggle)
  if (opts.collapsibleEnabled) {
    const heading = target.closest('h1, h2, h3') as HTMLElement | null;
    if (heading && heading.parentElement) {
      const rect = heading.getBoundingClientRect();
      // Click within left 28px gutter OR explicitly on heading when collapsed
      const isCollapsed = heading.getAttribute('data-collapsed') === 'true';
      if (isCollapsed || target === heading) {
        const level = parseInt(heading.tagName.slice(1), 10);
        const nextCollapsed = !isCollapsed;
        heading.setAttribute('data-collapsed', String(nextCollapsed));
        heading.style.opacity = nextCollapsed ? '0.78' : '1';
        let sib = heading.nextElementSibling as HTMLElement | null;
        while (sib) {
          if (/^H[1-3]$/.test(sib.tagName) && parseInt(sib.tagName.slice(1), 10) <= level) {
            break;
          }
          sib.style.display = nextCollapsed ? 'none' : '';
          sib = sib.nextElementSibling as HTMLElement | null;
        }
        // Only swallow click if toggling collapsed state cleanly
        if (rect.width > 0) return true;
      }
    }
  }

  return false;
}

/* ============================================================================
 * 6. INLINE `@` SMART CANVAS FLOATING AUTOCOMPLETE POPUP
 * ============================================================================ */
export const InlineAtSmartMenuPopup: React.FC<{
  lang: AppLanguage;
  position: { top: number; left: number };
  query: string;
  allDocs?: OfficeDocument[];
  onInsertHtml: (html: string) => void;
  onClose: () => void;
}> = ({ lang, position, query, allDocs = [], onInsertHtml, onClose }) => {
  const isVi = lang === 'vi';
  const customBlocks = useMemo(() => loadCustomBuildingBlocks(), []);
  const liveVars = useMemo(() => loadLiveWorkspaceVariables(), []);
  const todayStr = new Date().toLocaleDateString('vi-VN');

  const items = useMemo(() => {
    const list: {
      id: string;
      group: string;
      label: string;
      desc: string;
      icon: React.ComponentType<{ className?: string }>;
      html: string;
    }[] = [
      {
        id: 'date_today',
        group: isVi ? 'Thẻ Smart Chips' : 'Smart Chips',
        label: isVi ? `Ngày hôm nay (${todayStr})` : `Today (${todayStr})`,
        desc: isVi ? 'Chèn thẻ ngày @today' : 'Insert date chip',
        icon: Calendar,
        html: `&nbsp;<span data-vina-chip="date" contenteditable="false" style="display:inline-flex;align-items:center;gap:4px;padding:1px 8px;border-radius:6px;background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe;font-size:12px;font-weight:600;">📅 ${todayStr}</span>&nbsp;`,
      },
      {
        id: 'voting_chip',
        group: isVi ? 'Thẻ Smart Chips' : 'Smart Chips',
        label: isVi ? 'Thẻ Biểu quyết (Voting Chip 👍)' : 'Voting Chip 👍',
        desc: isVi ? 'Bấm trực tiếp trên trang để tăng số phiếu bầu' : 'Click inline to vote',
        icon: ThumbsUp,
        html: `&nbsp;<span data-vina-chip="vote" data-emoji="👍" data-count="1" contenteditable="false" title="Bấm để bỏ phiếu" style="display:inline-flex;align-items:center;gap:4px;padding:1px 9px;border-radius:6px;background:#eef2ff;color:#4338ca;border:1px solid #c7d2fe;font-size:12px;font-weight:700;cursor:pointer;user-select:none;">👍 1</span>&nbsp;`,
      },
      {
        id: 'timer_chip',
        group: isVi ? 'Thẻ Smart Chips' : 'Smart Chips',
        label: isVi ? 'Đồng hồ bấm giờ cuộc họp (Stopwatch ⏱️)' : 'Live Meeting Timer ⏱️',
        desc: isVi ? 'Bấm trực tiếp để bắt đầu / tạm dừng đếm giờ' : 'Click to start/pause inline timer',
        icon: Timer,
        html: `&nbsp;<span data-vina-chip="timer" data-seconds="0" contenteditable="false" title="Bấm để chạy/tạm dừng" style="display:inline-flex;align-items:center;gap:4px;padding:1px 9px;border-radius:6px;background:#fef3c7;color:#92400e;border:1px solid #fcd34d;font-size:12px;font-weight:700;cursor:pointer;user-select:none;">⏱️ 00:00 (Bấm chạy)</span>&nbsp;`,
      },
      {
        id: 'checklist_task',
        group: isVi ? 'Thẻ Smart Chips' : 'Smart Chips',
        label: isVi ? 'Dòng Checklist có nút Giao việc → Nhắc lịch' : 'Assignable Checklist Task',
        desc: isVi ? 'Bấm 📌 Giao việc để đẩy thẳng sang Lịch & Ghi chú' : 'Assign person + due date to Reminders',
        icon: CheckCircle2,
        html: `<div data-vina-check-item="false" style="display:flex;align-items:center;gap:8px;padding:4px 0;cursor:pointer;"><span data-vina-check-box="true" contenteditable="false" style="display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border:1.5px solid #2563eb;border-radius:4px;font-size:11px;font-weight:700;color:#2563eb;background:#fff;flex-shrink:0;"></span><span>${
          isVi ? 'Nhập đầu việc cần thực hiện...' : 'Enter action item...'
        }</span><span data-vina-assign-task="true" contenteditable="false" style="margin-left:auto;padding:1px 7px;border-radius:5px;background:#f1f5f9;color:#334155;border:1px solid #cbd5e1;font-size:11px;font-weight:600;cursor:pointer;">📌 Giao việc</span></div>`,
      },
      {
        id: 'code_block',
        group: isVi ? 'Khối nâng cao' : 'Blocks',
        label: isVi ? 'Khối Mã nguồn (Code Block)' : 'Code Block',
        desc: isVi ? 'Khung nền tối chuẩn kỹ thuật, không vỡ thụt lề' : 'Dark syntax-ready monospace code block',
        icon: Code2,
        html: `<pre data-vina-codeblock="true" style="margin:10px 0;padding:12px 14px;border-radius:8px;background:#0f172a;color:#e2e8f0;font-family:monospace;font-size:12.5px;overflow-x:auto;"><code>// VinaOffice Code Block\nconst status = "OK";</code></pre><p><br/></p>`,
      },
      {
        id: 'esign_box',
        group: isVi ? 'Khối nâng cao' : 'Blocks',
        label: isVi ? 'Khung Ký điện tử (eSignature Field)' : 'eSignature Placeholder',
        desc: isVi ? 'Ô chữ ký, họ tên & ngày ký điện tử chuyên nghiệp' : 'Signature, name & date placeholder',
        icon: PenTool,
        html: `<div data-vina-esign="true" style="display:inline-block;min-width:240px;margin:10px 0;padding:12px 14px;border:1.5px dashed #2563eb;border-radius:8px;background:#eff6ff;"><div style="font-size:11px;font-weight:700;color:#1d4ed8;text-transform:uppercase;">✍️ ${
          isVi ? 'Vùng Ký điện tử (eSignature)' : 'eSignature Field'
        }</div><div style="margin-top:16px;border-bottom:1px solid #93c5fd;padding-bottom:4px;font-size:12px;color:#475569;">${
          isVi ? 'Họ tên & Chữ ký người duyệt' : 'Signer Name & Signature'
        }</div><div style="margin-top:4px;font-size:11px;color:#64748b;">${isVi ? 'Ngày ký:' : 'Date:'} ${todayStr}</div></div><p><br/></p>`,
      },
    ];

    // Add Workspace File Chips
    allDocs.slice(0, 6).forEach((d) => {
      const iconEmoji = d.type === 'excel' ? '📊' : d.type === 'ppt' ? '📽️' : '📄';
      list.push({
        id: `file_${d.id}`,
        group: isVi ? 'Liên kết Tệp (File Chips)' : 'File Chips',
        label: d.title,
        desc: `${d.type.toUpperCase()} · ${d.folder}`,
        icon: d.type === 'excel' ? FileSpreadsheet : d.type === 'ppt' ? Presentation : FileText,
        html: `&nbsp;<span data-vina-chip="file" data-doc-id="${d.id}" contenteditable="false" title="Bấm để mở tài liệu" style="display:inline-flex;align-items:center;gap:4px;padding:1px 9px;border-radius:6px;background:#f8fafc;color:#0f172a;border:1px solid #cbd5e1;font-size:12px;font-weight:600;cursor:pointer;text-decoration:underline;text-decoration-color:#94a3b8;">${iconEmoji} ${d.title}</span>&nbsp;`,
      });
    });

    // Add Live Variables Chips
    liveVars.slice(0, 5).forEach((v) => {
      list.push({
        id: `var_${v.id}`,
        group: isVi ? 'Biến Dữ liệu Sống (Variable Chips)' : 'Live Variables',
        label: `{{${v.key}}} — ${v.label}`,
        desc: v.value || '—',
        icon: Tag,
        html: `&nbsp;<span data-vina-var="${v.key}" style="padding:1px 6px;border-radius:4px;background:#ecfeff;color:#0e7490;border:1px solid #a5f3fc;font-weight:600;">${v.value || `{{${v.key}}}`}</span>&nbsp;`,
      });
    });

    // Add Custom Building Blocks
    customBlocks.forEach((cb) => {
      list.push({
        id: `cb_${cb.id}`,
        group: isVi ? 'Khối Dựng Sẵn Của Tôi' : 'My Custom Blocks',
        label: cb.name,
        desc: cb.category,
        icon: BookmarkPlus,
        html: cb.html,
      });
    });

    const q = query.trim().toLowerCase();
    return q ? list.filter((it) => `${it.label} ${it.desc} ${it.group}`.toLowerCase().includes(q)) : list;
  }, [allDocs, customBlocks, liveVars, query, isVi, todayStr]);

  return (
    <div
      style={{ top: Math.max(8, position.top), left: Math.max(8, position.left) }}
      className="fixed z-50 w-80 max-h-80 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden flex flex-col"
    >
      <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/80 dark:bg-slate-950/60">
        <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5">
          <AtSign className="w-3.5 h-3.5 text-blue-600" />
          {isVi ? 'Smart Canvas (@Menu)' : '@ Smart Canvas'}
          {query && <span className="text-blue-600 font-mono">@{query}</span>}
        </span>
        <button type="button" onClick={onClose} className="p-0.5 rounded text-slate-400 hover:text-slate-700">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
        {items.length === 0 ? (
          <div className="py-5 text-center text-xs text-slate-400">{isVi ? 'Không tìm thấy thẻ phù hợp' : 'No matches'}</div>
        ) : (
          items.map((it) => (
            <button
              key={it.id}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onInsertHtml(it.html);
                onClose();
              }}
              className="w-full px-2.5 py-2 rounded-xl hover:bg-blue-50/70 dark:hover:bg-blue-950/40 flex items-center gap-2.5 text-left transition-colors"
            >
              <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
                <it.icon className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{it.label}</div>
                <div className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">{it.desc}</div>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 7. CUSTOM BUILDING BLOCKS MANAGER MODAL
 * ============================================================================ */
export const CustomBuildingBlocksModal: React.FC<{
  lang: AppLanguage;
  selectedHtml: string;
  onInsertHtml: (html: string) => void;
  onClose: () => void;
}> = ({ lang, selectedHtml, onInsertHtml, onClose }) => {
  const isVi = lang === 'vi';
  const [blocks, setBlocks] = useState<CustomBuildingBlock[]>(() => loadCustomBuildingBlocks());
  const [name, setName] = useState('');
  const [category, setCategory] = useState(isVi ? 'Mẫu của tôi' : 'My Templates');
  const [draftHtml, setDraftHtml] = useState(selectedHtml);

  const handleSave = () => {
    if (!name.trim() || !draftHtml.trim()) return;
    const next = [
      {
        id: `cblk_${Date.now()}`,
        name: name.trim(),
        category: category.trim() || 'Chung',
        html: draftHtml.includes('<') ? draftHtml : `<p>${draftHtml}</p>`,
        createdAt: Date.now(),
      },
      ...blocks,
    ];
    setBlocks(next);
    saveCustomBuildingBlocks(next);
    setName('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[88vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookmarkPlus className="w-4 h-4 text-blue-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Khối Dựng Sẵn Cá Nhân (Custom Building Blocks)' : 'Custom Building Blocks'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {isVi ? 'Lưu bất kỳ đoạn chữ, bảng biểu hay khung ký nào và gọi lại bằng @tên_khối' : 'Save reusable blocks & call with @'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
              {isVi ? 'Lưu đoạn đang chọn làm Khối mới' : 'Save Selection as Custom Block'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={isVi ? 'Tên khối (VD: Khung chữ ký Giám đốc)' : 'Block name...'}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
              <input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder={isVi ? 'Nhóm phân loại' : 'Category'}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </div>
            <textarea
              rows={3}
              value={draftHtml}
              onChange={(e) => setDraftHtml(e.target.value)}
              placeholder={isVi ? 'Nội dung hoặc HTML của khối (tự lấy đoạn bạn đang bôi đen)...' : 'Block HTML or text...'}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
            />
            <button
              type="button"
              onClick={handleSave}
              disabled={!name.trim() || !draftHtml.trim()}
              className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isVi ? 'Lưu vào Kho Khối Dựng Sẵn' : 'Save Building Block'}</span>
            </button>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
              {isVi ? `Khối đã lưu (${blocks.length})` : `Saved Blocks (${blocks.length})`}
            </div>
            {blocks.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                {isVi ? 'Chưa có khối cá nhân nào. Hãy lưu đoạn văn/bảng hay dùng ở trên.' : 'No custom blocks saved yet.'}
              </div>
            ) : (
              blocks.map((blk) => (
                <div
                  key={blk.id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{blk.name}</div>
                    <div className="text-[11px] text-slate-500">{blk.category}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onInsertHtml(blk.html);
                        onClose();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                    >
                      {isVi ? 'Chèn ngay' : 'Insert'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = blocks.filter((x) => x.id !== blk.id);
                        setBlocks(next);
                        saveCustomBuildingBlocks(next);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 8. COVER IMAGE PICKER MODAL (Google Docs Pageless Cover Image)
 * ============================================================================ */
const CURATED_COVERS = [
  { id: 'c1', label: 'Xanh Doanh nghiệp', css: 'linear-gradient(120deg, #0f172a 0%, #1e3a8a 55%, #2563eb 100%)' },
  { id: 'c2', label: 'Ngọc Lục bảo', css: 'linear-gradient(120deg, #064e3b 0%, #047857 55%, #10b981 100%)' },
  { id: 'c3', label: 'Hoàng hôn Tối giản', css: 'linear-gradient(120deg, #7c2d12 0%, #c2410c 55%, #f59e0b 100%)' },
  { id: 'c4', label: 'Tím Indigo Hiện đại', css: 'linear-gradient(120deg, #1e1b4b 0%, #4338ca 55%, #6366f1 100%)' },
  { id: 'c5', label: 'Xám Slate Tạp chí', css: 'linear-gradient(120deg, #0f172a 0%, #334155 60%, #64748b 100%)' },
  { id: 'c6', label: 'Đỏ Pháp lý / Nghị quyết', css: 'linear-gradient(120deg, #7f1d1d 0%, #b91c1c 60%, #dc2626 100%)' },
];

export const CoverImagePickerModal: React.FC<{
  lang: AppLanguage;
  currentCover?: string;
  onSelectCover: (cover: string | undefined) => void;
  onClose: () => void;
}> = ({ lang, currentCover, onSelectCover, onClose }) => {
  const isVi = lang === 'vi';
  const [urlInput, setUrlInput] = useState(currentCover?.startsWith('http') || currentCover?.startsWith('data:') ? currentCover : '');

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onSelectCover(reader.result);
        onClose();
      }
    };
    reader.readAsDataURL(f);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <ImageIcon className="w-4 h-4 text-blue-600" />
            <span>{isVi ? 'Ảnh bìa đầu trang (Cover Image)' : 'Document Cover Image'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {CURATED_COVERS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  onSelectCover(c.css);
                  onClose();
                }}
                className="group rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 hover:border-blue-500 text-left"
              >
                <div className="h-14 w-full" style={{ background: c.css }} />
                <div className="px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate">{c.label}</div>
              </button>
            ))}
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex gap-2">
              <input
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder={isVi ? 'Dán link ảnh (https://...) hoặc tải ảnh từ máy' : 'Paste image URL...'}
                className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (urlInput.trim()) {
                    onSelectCover(urlInput.trim());
                    onClose();
                  }
                }}
                className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
              >
                {isVi ? 'Áp dụng' : 'Apply'}
              </button>
            </div>
            <div className="flex items-center justify-between gap-2">
              <label className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                {isVi ? 'Tải ảnh từ máy tính' : 'Upload from Computer'}
                <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
              </label>
              {currentCover && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectCover(undefined);
                    onClose();
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  {isVi ? 'Gỡ ảnh bìa' : 'Remove Cover'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 9. CHECKLIST -> TASK ASSIGN MODAL (Docs -> Tasks / Reminders)
 * ============================================================================ */
export const ChecklistToTaskAssignModal: React.FC<{
  lang: AppLanguage;
  initialText: string;
  docTitle: string;
  onAssigned: (summary: string) => void;
  onClose: () => void;
}> = ({ lang, initialText, docTitle, onAssigned, onClose }) => {
  const isVi = lang === 'vi';
  const [title, setTitle] = useState(initialText);
  const [assignee, setAssignee] = useState(isVi ? 'Nguyễn Minh Anh' : 'Alex Nguyen');
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date(Date.now() + 2 * 86400_000);
    return d.toISOString().slice(0, 10);
  });
  const [dueTime, setDueTime] = useState('09:00');
  const [priority, setPriority] = useState<'normal' | 'high' | 'urgent'>('high');

  const handleConfirm = () => {
    if (!title.trim()) return;
    pushChecklistTaskToReminders({
      title: title.trim(),
      assignee: assignee.trim() || 'Thành viên',
      dueDate,
      dueTime,
      docTitle,
      priority,
    });
    onAssigned(`${title.trim()} → @${assignee} (${dueDate})`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{isVi ? 'Giao việc từ Checklist → Nhắc lịch' : 'Assign Checklist Task'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              {isVi ? 'Nội dung công việc' : 'Task Title'}
            </label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              {isVi ? 'Người phụ trách' : 'Assignee'}
            </label>
            <input
              value={assignee}
              onChange={(e) => setAssignee(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {isVi ? 'Ngày hạn chót' : 'Due Date'}
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {isVi ? 'Giờ nhắc' : 'Time'}
              </label>
              <input
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
          </div>
          <div className="flex gap-1.5">
            {(
              [
                { id: 'normal' as const, label: isVi ? 'Bình thường' : 'Normal' },
                { id: 'high' as const, label: isVi ? 'Ưu tiên cao' : 'High' },
                { id: 'urgent' as const, label: isVi ? 'Khẩn cấp' : 'Urgent' },
              ]
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPriority(p.id)}
                className={`flex-1 py-1.5 rounded-lg border font-semibold ${
                  priority === p.id
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleConfirm}
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
          >
            {isVi ? 'Đồng bộ sang Tiện ích Nhắc lịch & Ghi chú' : 'Sync to Reminders & Tasks'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 10. FORMAL DOCUMENT APPROVALS & eSIGNATURE MODAL (Google Workspace Approvals)
 * ============================================================================ */
function computeSimpleHash(str: string): string {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

export const FormalApprovalESignModal: React.FC<{
  lang: AppLanguage;
  docTitle: string;
  currentHtml: string;
  workflow?: WordApprovalWorkflow;
  onUpdateWorkflow: (wf: WordApprovalWorkflow) => void;
  onInsertESignBlock: (html: string) => void;
  onClose: () => void;
}> = ({ lang, docTitle, currentHtml, workflow, onUpdateWorkflow, onInsertESignBlock, onClose }) => {
  const isVi = lang === 'vi';
  const currentHash = useMemo(() => computeSimpleHash(currentHtml), [currentHtml]);

  const [wf, setWf] = useState<WordApprovalWorkflow>(() => {
    if (workflow) {
      // Auto-reset if edited after approval and resetOnEdit is true
      if (workflow.resetOnEdit && workflow.contentHash && workflow.contentHash !== currentHash && workflow.signers.some((s) => s.status === 'approved')) {
        return {
          ...workflow,
          locked: false,
          contentHash: currentHash,
          signers: workflow.signers.map((s) => ({ ...s, status: 'pending', signedAt: undefined })),
        };
      }
      return workflow;
    }
    return {
      enabled: true,
      title: `${isVi ? 'Phê duyệt & Ký số:' : 'Approval & eSign:'} ${docTitle}`,
      dueDate: new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10),
      autoLockOnApprove: true,
      resetOnEdit: true,
      locked: false,
      contentHash: currentHash,
      signers: [
        { id: 'sg_1', name: 'Trần Thu Hà', role: 'Trưởng phòng Pháp chế', email: 'phapche@congty.vn', status: 'pending' },
        { id: 'sg_2', name: 'Nguyễn Hoàng Nam', role: 'Giám đốc điều hành', email: 'giamdoc@congty.vn', status: 'pending' },
      ],
      updatedAt: Date.now(),
    };
  });

  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('');
  const [newEmail, setNewEmail] = useState('');

  const commit = (next: WordApprovalWorkflow) => {
    const allApproved = next.signers.length > 0 && next.signers.every((s) => s.status === 'approved');
    const finalized: WordApprovalWorkflow = {
      ...next,
      locked: allApproved && next.autoLockOnApprove ? true : next.locked,
      contentHash: currentHash,
      updatedAt: Date.now(),
    };
    setWf(finalized);
    onUpdateWorkflow(finalized);
  };

  const addSigner = () => {
    if (!newName.trim()) return;
    const item: WordApprovalSigner = {
      id: `sg_${Date.now()}`,
      name: newName.trim(),
      role: newRole.trim() || (isVi ? 'Người duyệt' : 'Approver'),
      email: newEmail.trim() || 'approver@company.vn',
      status: 'pending',
    };
    commit({ ...wf, signers: [...wf.signers, item] });
    setNewName('');
    setNewRole('');
    setNewEmail('');
  };

  const signSigner = (id: string, status: 'approved' | 'rejected') => {
    commit({
      ...wf,
      signers: wf.signers.map((s) =>
        s.id === id
          ? {
              ...s,
              status,
              signedAt: Date.now(),
              signatureText: status === 'approved' ? `${s.name} · Đã ký điện tử` : undefined,
            }
          : s
      ),
    });
  };

  const handleInsertTable = () => {
    const rows = wf.signers
      .map((s) => {
        const stLabel =
          s.status === 'approved'
            ? '<span style="color:#15803d;font-weight:700;">✓ Đã ký duyệt</span>'
            : s.status === 'rejected'
            ? '<span style="color:#b91c1c;font-weight:700;">✕ Từ chối</span>'
            : '<span style="color:#b45309;font-weight:700;">⏳ Chờ ký</span>';
        const time = s.signedAt ? new Date(s.signedAt).toLocaleString('vi-VN') : '—';
        return `<tr>
          <td style="border:1px solid #cbd5e1;padding:8px;"><strong>${s.name}</strong><br/><span style="font-size:11px;color:#64748b;">${s.role}</span></td>
          <td style="border:1px solid #cbd5e1;padding:8px;text-align:center;">${stLabel}</td>
          <td style="border:1px solid #cbd5e1;padding:8px;font-style:italic;font-family:Georgia,serif;color:#1e3a8a;">${s.signatureText || '....................'}</td>
          <td style="border:1px solid #cbd5e1;padding:8px;font-size:11.5px;color:#475569;">${time}</td>
        </tr>`;
      })
      .join('');

    onInsertESignBlock(`
      <div style="margin:14px 0;padding:12px 14px;border:1px solid #bfdbfe;border-radius:10px;background:#f8fafc;">
        <div style="font-size:13px;font-weight:700;color:#1e3a8a;margin-bottom:8px;">🛡️ ${wf.title} (Hạn duyệt: ${wf.dueDate})</div>
        <table style="width:100%;border-collapse:collapse;font-size:12.5px;background:#ffffff;">
          <thead>
            <tr style="background:#eff6ff;color:#1e3a8a;">
              <th style="border:1px solid #cbd5e1;padding:7px;text-align:left;">Người phê duyệt</th>
              <th style="border:1px solid #cbd5e1;padding:7px;text-align:center;">Trạng thái</th>
              <th style="border:1px solid #cbd5e1;padding:7px;text-align:left;">Chữ ký điện tử (eSignature)</th>
              <th style="border:1px solid #cbd5e1;padding:7px;text-align:left;">Thời điểm</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div><p><br/></p>
    `);
    onClose();
  };

  const approvedCount = wf.signers.filter((s) => s.status === 'approved').length;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[90vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Phê duyệt Chính thức & Yêu cầu Ký điện tử (Approvals & eSign)' : 'Formal Approvals & eSignature'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {isVi
                  ? `Đã duyệt ${approvedCount}/${wf.signers.length} · Tự khóa file khi hoàn tất & tự reset nếu bị sửa`
                  : `${approvedCount}/${wf.signers.length} approved · Auto-lock & tamper reset`}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {isVi ? 'Tên đợt phê duyệt' : 'Approval Request Title'}
              </label>
              <input
                value={wf.title}
                onChange={(e) => commit({ ...wf, title: e.target.value })}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {isVi ? 'Hạn chót duyệt' : 'Due Date'}
              </label>
              <input
                type="date"
                value={wf.dueDate}
                onChange={(e) => commit({ ...wf, dueDate: e.target.value })}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={wf.autoLockOnApprove}
                onChange={(e) => commit({ ...wf, autoLockOnApprove: e.target.checked })}
                className="rounded text-blue-600"
              />
              <span className="font-medium text-slate-700 dark:text-slate-200">
                {isVi ? 'Tự khóa tài liệu khi đủ chữ ký duyệt' : 'Auto-lock when fully approved'}
              </span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={wf.resetOnEdit}
                onChange={(e) => commit({ ...wf, resetOnEdit: e.target.checked })}
                className="rounded text-blue-600"
              />
              <span className="font-medium text-slate-700 dark:text-slate-200">
                {isVi ? 'Tự đặt lại duyệt nếu nội dung bị chỉnh sửa' : 'Reset approvals if content changes'}
              </span>
            </label>
            <button
              type="button"
              onClick={() => commit({ ...wf, locked: !wf.locked })}
              className={`ml-auto px-2.5 py-1 rounded-lg border font-semibold inline-flex items-center gap-1 ${
                wf.locked
                  ? 'border-amber-400 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {wf.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              <span>{wf.locked ? (isVi ? 'Đang khóa file' : 'Locked') : isVi ? 'Đang mở khóa' : 'Unlocked'}</span>
            </button>
          </div>

          {/* Add Approver */}
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-10 gap-2">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={isVi ? 'Họ tên người duyệt' : 'Signer name'}
              className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <input
              value={newRole}
              onChange={(e) => setNewRole(e.target.value)}
              placeholder={isVi ? 'Chức danh' : 'Role'}
              className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <input
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="email@congty.vn"
              className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <button
              type="button"
              onClick={addSigner}
              className="sm:col-span-2 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white font-semibold inline-flex items-center justify-center gap-1"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{isVi ? 'Thêm' : 'Add'}</span>
            </button>
          </div>

          {/* Signers List */}
          <div className="space-y-2">
            {wf.signers.map((s) => (
              <div
                key={s.id}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">
                    {s.name} <span className="font-normal text-slate-500">· {s.role}</span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {s.email}
                    {s.signedAt && ` · ${new Date(s.signedAt).toLocaleString('vi-VN')}`}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => signSigner(s.id, 'approved')}
                    className={`px-2.5 py-1 rounded-lg font-semibold inline-flex items-center gap-1 ${
                      s.status === 'approved'
                        ? 'bg-emerald-600 text-white'
                        : 'border border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{isVi ? 'Ký duyệt' : 'Approve'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => signSigner(s.id, 'rejected')}
                    className={`px-2.5 py-1 rounded-lg font-semibold ${
                      s.status === 'rejected'
                        ? 'bg-rose-600 text-white'
                        : 'border border-rose-300 text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                    }`}
                  >
                    {isVi ? 'Từ chối' : 'Reject'}
                  </button>
                  <button
                    type="button"
                    onClick={() => commit({ ...wf, signers: wf.signers.filter((x) => x.id !== s.id) })}
                    className="p-1 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex items-center justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">
            {isVi ? 'Đóng' : 'Close'}
          </button>
          <button
            type="button"
            onClick={handleInsertTable}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>{isVi ? 'Chèn Bảng Phê duyệt & Ký số vào Tài liệu' : 'Insert eSignature Table'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 11. ACTIVITY DASHBOARD MODAL (Google Docs Viewers & Read Insights)
 * ============================================================================ */
export const DocumentActivityDashboardModal: React.FC<{
  lang: AppLanguage;
  docId: string;
  docTitle: string;
  collaboratorEmails?: string[];
  onClose: () => void;
}> = ({ lang, docId, docTitle, collaboratorEmails = [], onClose }) => {
  const isVi = lang === 'vi';
  const records = useMemo(() => loadDocumentViewActivity(docId), [docId]);

  const uniqueViewers = useMemo(() => {
    const map = new Map<string, { name: string; email: string; count: number; lastSeen: number; totalSec: number }>();
    records.forEach((r) => {
      const prev = map.get(r.viewerEmail);
      if (!prev) {
        map.set(r.viewerEmail, { name: r.viewerName, email: r.viewerEmail, count: 1, lastSeen: r.timestamp, totalSec: r.durationSec });
      } else {
        prev.count += 1;
        prev.lastSeen = Math.max(prev.lastSeen, r.timestamp);
        prev.totalSec += r.durationSec;
      }
    });
    return Array.from(map.values()).sort((a, b) => b.lastSeen - a.lastSeen);
  }, [records]);

  const last7Days = useMemo(() => {
    const out: { label: string; count: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400_000);
      const dayKey = d.toISOString().slice(0, 10);
      const count = records.filter((r) => new Date(r.timestamp).toISOString().slice(0, 10) === dayKey).length;
      out.push({ label: `${d.getDate()}/${d.getMonth() + 1}`, count });
    }
    return out;
  }, [records]);

  const maxDay = Math.max(1, ...last7Days.map((d) => d.count));
  const readRate =
    collaboratorEmails.length > 0
      ? Math.min(100, Math.round((uniqueViewers.length / (collaboratorEmails.length + 1)) * 100))
      : 100;

  const exportCsv = () => {
    const header = 'Viewer Name,Email,Views,Last Seen\n';
    const body = uniqueViewers
      .map((u) => `"${u.name}","${u.email}",${u.count},"${new Date(u.lastSeen).toLocaleString('vi-VN')}"`)
      .join('\n');
    const blob = new Blob([`\uFEFF${header}${body}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Activity_${docTitle.slice(0, 30)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[88vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 flex items-center justify-center">
              <Activity className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Activity Dashboard — Thống kê Người xem & Tương tác' : 'Activity Dashboard & Viewers'}
              </h3>
              <p className="text-[11px] text-slate-500 truncate max-w-md">{docTitle}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="grid grid-cols-3 gap-3 tabular-nums">
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950">
              <div className="text-[11px] text-slate-500 font-semibold">{isVi ? 'Tổng lượt mở xem' : 'Total Views'}</div>
              <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">{records.length}</div>
            </div>
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950">
              <div className="text-[11px] text-slate-500 font-semibold">{isVi ? 'Người đã đọc' : 'Unique Viewers'}</div>
              <div className="text-xl font-extrabold text-indigo-600 dark:text-indigo-400 mt-0.5">{uniqueViewers.length}</div>
            </div>
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950">
              <div className="text-[11px] text-slate-500 font-semibold">{isVi ? 'Tỷ lệ đã đọc nhóm' : 'Team Read Rate'}</div>
              <div className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5">{readRate}%</div>
            </div>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5 text-indigo-600" />
              <span>{isVi ? 'Xu hướng lượt xem 7 ngày gần nhất' : '7-Day View Trend'}</span>
            </div>
            <div className="grid grid-cols-7 gap-2 items-end h-28 pt-3">
              {last7Days.map((d) => (
                <div key={d.label} className="flex flex-col items-center gap-1 h-full justify-end">
                  <span className="text-[10px] font-bold text-slate-500 tabular-nums">{d.count}</span>
                  <div
                    className="w-full max-w-[32px] rounded-t-md bg-indigo-500/85 dark:bg-indigo-500 transition-all"
                    style={{ height: `${Math.max(8, Math.round((d.count / maxDay) * 76))}px` }}
                  />
                  <span className="text-[10px] text-slate-400 tabular-nums">{d.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-blue-600" />
                <span>{isVi ? 'Danh sách người đã xem tài liệu' : 'Document Viewers'}</span>
              </div>
              <button
                type="button"
                onClick={exportCsv}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Download className="w-3 h-3" />
                <span>CSV</span>
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
              {uniqueViewers.map((u) => (
                <div key={u.email} className="px-3.5 py-2.5 flex items-center justify-between text-xs bg-white dark:bg-slate-900">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{u.name}</div>
                    <div className="text-[11px] text-slate-500">{u.email}</div>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="font-bold text-slate-800 dark:text-slate-100">
                      {u.count} {isVi ? 'lượt xem' : 'views'}
                    </div>
                    <div className="text-[11px] text-slate-400">{new Date(u.lastSeen).toLocaleString('vi-VN')}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 12. NAMED VERSION HISTORY & SIDE-BY-SIDE COMPARE DOCS MODAL
 * ============================================================================ */
function stripHtmlToWords(html: string): string[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html || '', 'text/html');
  return (doc.body.textContent || '').trim().split(/\s+/).filter(Boolean);
}

function computeWordDiffHtml(oldHtml: string, newHtml: string): { html: string; added: number; removed: number } {
  const a = stripHtmlToWords(oldHtml);
  const b = stripHtmlToWords(newHtml);
  let i = 0;
  let j = 0;
  const out: string[] = [];
  let added = 0;
  let removed = 0;
  const esc = (w: string) => w.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      out.push(esc(a[i]));
      i++;
      j++;
    } else {
      let foundInB = -1;
      for (let k = j + 1; k < Math.min(b.length, j + 12); k++) {
        if (a[i] === b[k]) {
          foundInB = k;
          break;
        }
      }
      let foundInA = -1;
      for (let k = i + 1; k < Math.min(a.length, i + 12); k++) {
        if (b[j] === a[k]) {
          foundInA = k;
          break;
        }
      }

      if (foundInB !== -1 && (foundInA === -1 || foundInB - j <= foundInA - i)) {
        while (j < foundInB) {
          out.push(`<ins style="background:#dcfce7;color:#166534;text-decoration:none;padding:0 2px;border-radius:3px;">${esc(b[j])}</ins>`);
          added++;
          j++;
        }
      } else if (foundInA !== -1) {
        while (i < foundInA) {
          out.push(`<del style="background:#fee2e2;color:#b91c1c;padding:0 2px;border-radius:3px;">${esc(a[i])}</del>`);
          removed++;
          i++;
        }
      } else {
        if (i < a.length) {
          out.push(`<del style="background:#fee2e2;color:#b91c1c;padding:0 2px;border-radius:3px;">${esc(a[i])}</del>`);
          removed++;
          i++;
        }
        if (j < b.length) {
          out.push(`<ins style="background:#dcfce7;color:#166534;text-decoration:none;padding:0 2px;border-radius:3px;">${esc(b[j])}</ins>`);
          added++;
          j++;
        }
      }
    }
  }
  return { html: `<p style="line-height:1.8;">${out.join(' ')}</p>`, added, removed };
}

export const NamedVersionAndCompareModal: React.FC<{
  lang: AppLanguage;
  docTitle: string;
  currentHtml: string;
  localVersions: WordVersionSnapshot[];
  cloudVersions?: DocumentVersion[];
  allDocs?: OfficeDocument[];
  onSaveNamedVersion: (label: string) => void;
  onRestoreHtml: (html: string) => void;
  onCreateDiffDoc?: (title: string, html: string) => void;
  onClose: () => void;
}> = ({
  lang,
  docTitle,
  currentHtml,
  localVersions,
  cloudVersions = [],
  allDocs = [],
  onSaveNamedVersion,
  onRestoreHtml,
  onCreateDiffDoc,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const [tab, setTab] = useState<'versions' | 'compare'>('versions');
  const [onlyNamed, setOnlyNamed] = useState(false);
  const [milestoneName, setMilestoneName] = useState('');

  const combinedVersions = useMemo(() => {
    const locals = localVersions.map((v) => ({
      id: v.id,
      label: v.label,
      html: v.html,
      timestamp: v.timestamp,
      isNamed: !v.label.toLowerCase().startsWith('auto') && !v.label.startsWith('Bản lưu'),
    }));
    const clouds = cloudVersions
      .filter((cv) => cv.payload && 'html' in cv.payload)
      .map((cv) => ({
        id: cv.id,
        label: cv.label,
        html: (cv.payload as WordPayload).html,
        timestamp: cv.createdAt,
        isNamed: true,
      }));
    const all = [...locals, ...clouds].sort((a, b) => b.timestamp - a.timestamp);
    return onlyNamed ? all.filter((v) => v.isNamed) : all;
  }, [localVersions, cloudVersions, onlyNamed]);

  const wordDocs = useMemo(() => allDocs.filter((d) => d.type === 'word'), [allDocs]);
  const [compareSourceId, setCompareSourceId] = useState<string>(() => combinedVersions[0]?.id || wordDocs[0]?.id || '');

  const compareHtml = useMemo(() => {
    const ver = combinedVersions.find((v) => v.id === compareSourceId);
    if (ver) return ver.html;
    const d = wordDocs.find((x) => x.id === compareSourceId);
    if (d) return (d.payload as WordPayload).html || '';
    return '';
  }, [compareSourceId, combinedVersions, wordDocs]);

  const diffResult = useMemo(
    () => (compareHtml ? computeWordDiffHtml(compareHtml, currentHtml) : null),
    [compareHtml, currentHtml]
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-4xl max-h-[90vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Lịch sử Mốc Đặt tên & So sánh Tài liệu' : 'Named Versions & Compare Documents'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {isVi ? 'Đặt tên mốc quan trọng, khôi phục 1 chạm & đối chiếu khác biệt xanh/đỏ' : 'Name milestones & run red/green word diff'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pt-3 pb-2 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('versions')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
              tab === 'versions' ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>{isVi ? 'Mốc Lịch sử Đặt tên' : 'Named Versions'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('compare')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
              tab === 'compare' ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <GitCompare className="w-3.5 h-3.5" />
            <span>{isVi ? 'So sánh 2 Tài liệu (Diff Xanh/Đỏ)' : 'Compare Documents'}</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'versions' ? (
            <>
              <div className="flex flex-wrap gap-2 items-center">
                <input
                  value={milestoneName}
                  onChange={(e) => setMilestoneName(e.target.value)}
                  placeholder={isVi ? 'Đặt tên mốc hiện tại (VD: Bản gửi khách hàng v1, Bản chốt Pháp chế)...' : 'Name current version...'}
                  className="flex-1 min-w-[220px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                />
                <button
                  type="button"
                  disabled={!milestoneName.trim()}
                  onClick={() => {
                    onSaveNamedVersion(milestoneName.trim());
                    setMilestoneName('');
                  }}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-bold"
                >
                  {isVi ? '+ Lưu Mốc Đặt tên' : '+ Save Named Version'}
                </button>
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={onlyNamed} onChange={(e) => setOnlyNamed(e.target.checked)} className="rounded text-blue-600" />
                  <span>{isVi ? 'Chỉ hiện mốc đã đặt tên' : 'Only named'}</span>
                </label>
              </div>

              <div className="space-y-2">
                {combinedVersions.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    {isVi ? 'Chưa có mốc phiên bản nào. Hãy đặt tên mốc đầu tiên ở trên.' : 'No versions saved yet.'}
                  </div>
                ) : (
                  combinedVersions.map((v) => (
                    <div
                      key={v.id}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{v.label}</div>
                        <div className="text-[11px] text-slate-500">{new Date(v.timestamp).toLocaleString('vi-VN')}</div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setCompareSourceId(v.id);
                            setTab('compare');
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          {isVi ? 'So sánh' : 'Diff'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onRestoreHtml(v.html);
                            onClose();
                          }}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                        >
                          {isVi ? 'Khôi phục' : 'Restore'}
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {isVi ? 'Đối chiếu bản hiện tại với:' : 'Compare current doc against:'}
                </span>
                <select
                  value={compareSourceId}
                  onChange={(e) => setCompareSourceId(e.target.value)}
                  className="flex-1 min-w-[240px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                >
                  <optgroup label={isVi ? 'Các mốc lịch sử' : 'Saved Versions'}>
                    {combinedVersions.map((v) => (
                      <option key={v.id} value={v.id}>
                        [Mốc] {v.label} ({new Date(v.timestamp).toLocaleDateString('vi-VN')})
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label={isVi ? 'Tài liệu VinaDoc khác' : 'Other VinaDocs'}>
                    {wordDocs.map((d) => (
                      <option key={d.id} value={d.id}>
                        [File] {d.title}
                      </option>
                    ))}
                  </optgroup>
                </select>
                {diffResult && onCreateDiffDoc && (
                  <button
                    type="button"
                    onClick={() => {
                      onCreateDiffDoc(`So sánh — ${docTitle}`, diffResult.html);
                      onClose();
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1"
                  >
                    <FileDiff className="w-3.5 h-3.5" />
                    <span>{isVi ? 'Tạo bản So sánh mới' : 'Create Diff Doc'}</span>
                  </button>
                )}
              </div>

              {diffResult ? (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-4 text-xs font-semibold tabular-nums">
                    <span className="text-emerald-700 dark:text-emerald-400">
                      + {diffResult.added} {isVi ? 'từ thêm mới' : 'words added'}
                    </span>
                    <span className="text-rose-600 dark:text-rose-400">
                      − {diffResult.removed} {isVi ? 'từ đã xóa' : 'words removed'}
                    </span>
                  </div>
                  <div
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-sm text-slate-800 dark:text-slate-100 max-h-[340px] overflow-y-auto"
                    dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(diffResult.html) }}
                  />
                </div>
              ) : (
                <div className="py-10 text-center text-xs text-slate-400">
                  {isVi ? 'Chọn một mốc lịch sử hoặc tài liệu VinaDoc khác ở trên để xem đối chiếu.' : 'Select a version or document to compare.'}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
