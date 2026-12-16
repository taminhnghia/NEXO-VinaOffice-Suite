import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { processVietnameseKey } from './imeEngine';
import {
  DEFAULT_MACROS,
  DEFAULT_MEMORY_ENTRIES,
  getMemorySuggestions,
  learnWordOrPhrase,
  MAX_MEMORY_ENTRIES,
  resolveMacroExpansion,
  shouldAutoRestoreEnglish,
  validateVietnameseSyllable,
} from './smartEngine';
import { fromUnicodeNfc, toUnicodeNfc } from './vietnameseCodec';
import type {
  MacroItem,
  MemoryEntry,
  NetVietConfig,
  NetVietTabId,
  SpellIssue,
  SuggestionItem,
} from './types';

// ── localStorage Keys ────────────────────────────────────────────────────────
const LS_CONFIG_KEY = 'vinaoffice_netviet_config_v1';
const LS_MACROS_KEY = 'vinaoffice_netviet_macros_v1';
const LS_MEMORY_KEY = 'vinaoffice_netviet_memory_v1';

export const DEFAULT_NETVIET_CONFIG: NetVietConfig = {
  enabled: true,
  inputMethod: 'telex',
  charset: 'unicode-nfc',
  toneStyle: 'modern',
  spellCheck: true,
  autoRestoreEnglish: true,
  macrosEnabled: true,
  autoDiacriticMacros: true,
  wordMemoryEnabled: true,
  uiLang: 'vi',
};

function safeReadStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

// ── Editable Target Utilities ────────────────────────────────────────────────

type EditableElement = HTMLInputElement | HTMLTextAreaElement | HTMLElement;

const SUPPORTED_INPUT_TYPES = new Set(['', 'text', 'search', 'tel']);

function getEditableTarget(node: EventTarget | null): EditableElement | null {
  if (!(node instanceof HTMLElement)) return null;
  if (node.closest('[data-netviet-ignore="true"]')) return null;

  if (node instanceof HTMLTextAreaElement) {
    if (node.readOnly || node.disabled) return null;
    return node;
  }

  if (node instanceof HTMLInputElement) {
    if (node.readOnly || node.disabled) return null;
    const type = (node.type || 'text').toLowerCase();
    if (!SUPPORTED_INPUT_TYPES.has(type)) return null;
    return node;
  }

  if (node.isContentEditable) {
    return node;
  }

  return null;
}

function isTextInputEl(el: EditableElement): el is HTMLInputElement | HTMLTextAreaElement {
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement;
}

/**
 * Reads the trailing text before the caret in an input, textarea, or contentEditable.
 */
function readTextBeforeCaret(el: EditableElement, maxLen = 64): string | null {
  if (isTextInputEl(el)) {
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (start === null || end === null || start !== end) return null;
    const from = Math.max(0, start - maxLen);
    return el.value.slice(from, start);
  }

  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || !sel.isCollapsed) return null;
  const range = sel.getRangeAt(0);
  if (!el.contains(range.startContainer)) return null;

  if (range.startContainer.nodeType === Node.TEXT_NODE) {
    const text = range.startContainer.textContent ?? '';
    const from = Math.max(0, range.startOffset - maxLen);
    return text.slice(from, range.startOffset);
  }

  return '';
}

/**
 * Replaces `replaceLen` characters immediately preceding the caret with `replacement`,
 * notifying React controlled inputs and contentEditable listeners reliably.
 */
function replaceBeforeCaret(el: EditableElement, replaceLen: number, replacement: string): boolean {
  if (isTextInputEl(el)) {
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (start === null || end === null) return false;

    const cutStart = Math.max(0, start - replaceLen);
    const nextValue = el.value.slice(0, cutStart) + replacement + el.value.slice(end);
    const nextCaret = cutStart + replacement.length;

    const proto =
      el instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
    if (descriptor?.set) {
      descriptor.set.call(el, nextValue);
    } else {
      el.value = nextValue;
    }

    try {
      el.setSelectionRange(nextCaret, nextCaret);
    } catch {
      // Some input types may restrict selection API
    }

    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }

  // contentEditable target
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return false;
  const range = sel.getRangeAt(0);
  if (!el.contains(range.startContainer)) return false;

  if (!range.collapsed) {
    range.deleteContents();
  }

  if (range.startContainer.nodeType === Node.TEXT_NODE) {
    const textNode = range.startContainer as Text;
    const offset = range.startOffset;
    const cutStart = Math.max(0, offset - replaceLen);
    const actualLen = offset - cutStart;
    textNode.replaceData(cutStart, actualLen, replacement);
    const nextOffset = cutStart + replacement.length;
    range.setStart(textNode, nextOffset);
    range.collapse(true);
    sel.removeAllRanges();
    sel.addRange(range);
  } else {
    const textNode = document.createTextNode(replacement);
    range.insertNode(textNode);
    range.setStartAfter(textNode);
    range.collapse(true);
    sel.removeAllRanges();
    sel.addRange(range);
  }

  try {
    el.dispatchEvent(
      new InputEvent('input', {
        bubbles: true,
        inputType: 'insertText',
        data: replacement,
      })
    );
  } catch {
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
  return true;
}

function isWordBoundaryChar(ch: string): boolean {
  return /^[\s,.;:!?()\[\]{}"'`<>\/\\\-–—=+*@#$%^&|~]$/.test(ch);
}

function isViqrModifierKey(ch: string): boolean {
  return ch === "'" || ch === '`' || ch === '?' || ch === '~' || ch === '.' || ch === '^' || ch === '(' || ch === '+' || ch === '*';
}

function isTelexBracketKey(ch: string): boolean {
  return ch === '[' || ch === ']' || ch === '{' || ch === '}';
}

// ── Context Interface ────────────────────────────────────────────────────────

interface ActiveSpellContext {
  issue: SpellIssue;
  target: EditableElement;
  encodedWord: string;
  trailingBoundary: string;
}

interface WordSession {
  target: EditableElement | null;
  unicodeWord: string;
  encodedWord: string;
  rawAscii: string;
  lastUndoneKey: string | null;
  prevWord: string | null;
  prevEncodedWord: string | null;
}

export interface NetVietContextValue {
  config: NetVietConfig;
  updateConfig: (patch: Partial<NetVietConfig>) => void;
  toggleEnabled: () => void;

  macros: MacroItem[];
  addMacro: (trigger: string, replacement: string) => boolean;
  updateMacro: (id: string, patch: Partial<Pick<MacroItem, 'trigger' | 'replacement' | 'enabled'>>) => void;
  deleteMacro: (id: string) => void;
  resetDefaultMacros: () => void;

  memory: MemoryEntry[];
  addPinnedPhrase: (text: string) => boolean;
  togglePinMemory: (id: string) => void;
  deleteMemoryEntry: (id: string) => void;
  clearLearnedMemory: () => void;

  suggestions: SuggestionItem[];
  applySuggestion: (item: SuggestionItem) => void;
  dismissSuggestions: () => void;

  activeSpellIssue: SpellIssue | null;
  applySpellFix: () => void;
  dismissSpellIssue: () => void;

  panelOpen: boolean;
  setPanelOpen: React.Dispatch<React.SetStateAction<boolean>>;
  activeTab: NetVietTabId;
  setActiveTab: React.Dispatch<React.SetStateAction<NetVietTabId>>;
  lastStatusNote: string | null;
}

const NetVietContext = createContext<NetVietContextValue | null>(null);

export function useNetViet(): NetVietContextValue {
  const ctx = useContext(NetVietContext);
  if (!ctx) {
    throw new Error('useNetViet must be used inside <NetVietProvider>');
  }
  return ctx;
}

export const NetVietProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [config, setConfig] = useState<NetVietConfig>(() => ({
    ...DEFAULT_NETVIET_CONFIG,
    ...safeReadStorage<Partial<NetVietConfig>>(LS_CONFIG_KEY, {}),
  }));

  const [macros, setMacros] = useState<MacroItem[]>(() => {
    const stored = safeReadStorage<MacroItem[] | null>(LS_MACROS_KEY, null);
    return Array.isArray(stored) && stored.length > 0 ? stored : DEFAULT_MACROS;
  });

  const [memory, setMemory] = useState<MemoryEntry[]>(() => {
    const stored = safeReadStorage<MemoryEntry[] | null>(LS_MEMORY_KEY, null);
    return Array.isArray(stored) ? stored : DEFAULT_MEMORY_ENTRIES;
  });

  const [panelOpen, setPanelOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<NetVietTabId>('config');
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [spellCtx, setSpellCtx] = useState<ActiveSpellContext | null>(null);
  const [lastStatusNote, setLastStatusNote] = useState<string | null>(null);

  // Refs for zero-stale-closure global keyboard handler
  const configRef = useRef(config);
  const macrosRef = useRef(macros);
  const memoryRef = useRef(memory);
  const suggestionsRef = useRef(suggestions);
  const statusTimerRef = useRef<number | null>(null);
  const ctrlShiftArmedRef = useRef(false);

  const sessionRef = useRef<WordSession>({
    target: null,
    unicodeWord: '',
    encodedWord: '',
    rawAscii: '',
    lastUndoneKey: null,
    prevWord: null,
    prevEncodedWord: null,
  });

  useEffect(() => {
    configRef.current = config;
    safeWriteStorage(LS_CONFIG_KEY, config);
  }, [config]);

  useEffect(() => {
    macrosRef.current = macros;
    safeWriteStorage(LS_MACROS_KEY, macros);
  }, [macros]);

  useEffect(() => {
    memoryRef.current = memory;
    safeWriteStorage(LS_MEMORY_KEY, memory);
  }, [memory]);

  useEffect(() => {
    suggestionsRef.current = suggestions;
  }, [suggestions]);

  const flashStatusNote = useCallback((note: string) => {
    setLastStatusNote(note);
    if (statusTimerRef.current !== null) {
      window.clearTimeout(statusTimerRef.current);
    }
    statusTimerRef.current = window.setTimeout(() => {
      setLastStatusNote(null);
    }, 2200);
  }, []);

  const resetWordBuffer = useCallback((clearPrev = false) => {
    sessionRef.current.unicodeWord = '';
    sessionRef.current.encodedWord = '';
    sessionRef.current.rawAscii = '';
    sessionRef.current.lastUndoneKey = null;
    if (clearPrev) {
      sessionRef.current.prevWord = null;
      sessionRef.current.prevEncodedWord = null;
    }
    setSuggestions([]);
  }, []);

  const updateConfig = useCallback((patch: Partial<NetVietConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const toggleEnabled = useCallback(() => {
    setConfig((prev) => {
      const next = !prev.enabled;
      flashStatusNote(next ? (prev.uiLang === 'vi' ? 'Đã bật tiếng Việt (VI)' : 'Vietnamese ON (VI)') : (prev.uiLang === 'vi' ? 'Chuyển tiếng Anh (EN)' : 'English mode (EN)'));
      return { ...prev, enabled: next };
    });
    resetWordBuffer(true);
  }, [flashStatusNote, resetWordBuffer]);

  // ── Macros CRUD ────────────────────────────────────────────────────────────
  const addMacro = useCallback((trigger: string, replacement: string): boolean => {
    const cleanTrigger = trigger.trim();
    const cleanReplacement = replacement.trim();
    if (!cleanTrigger || !cleanReplacement) return false;
    setMacros((prev) => {
      const existsIdx = prev.findIndex(
        (m) => m.trigger.toLocaleLowerCase('vi-VN') === cleanTrigger.toLocaleLowerCase('vi-VN')
      );
      if (existsIdx !== -1) {
        const next = [...prev];
        next[existsIdx] = { ...next[existsIdx], replacement: cleanReplacement, enabled: true };
        return next;
      }
      return [
        {
          id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          trigger: cleanTrigger,
          replacement: cleanReplacement,
          enabled: true,
        },
        ...prev,
      ];
    });
    return true;
  }, []);

  const updateMacro = useCallback(
    (id: string, patch: Partial<Pick<MacroItem, 'trigger' | 'replacement' | 'enabled'>>) => {
      setMacros((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
    },
    []
  );

  const deleteMacro = useCallback((id: string) => {
    setMacros((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const resetDefaultMacros = useCallback(() => {
    setMacros(DEFAULT_MACROS);
  }, []);

  // ── Memory CRUD ────────────────────────────────────────────────────────────
  const addPinnedPhrase = useCallback((text: string): boolean => {
    const clean = text.trim();
    if (clean.length < 2) return false;
    const kind: 'word' | 'phrase' = /\s/.test(clean) ? 'phrase' : 'word';
    setMemory((prev) => {
      const existsIdx = prev.findIndex(
        (e) => e.text.toLocaleLowerCase('vi-VN') === clean.toLocaleLowerCase('vi-VN')
      );
      if (existsIdx !== -1) {
        const next = [...prev];
        next[existsIdx] = { ...next[existsIdx], pinned: true, lastUsed: Date.now() };
        return next;
      }
      const added: MemoryEntry = {
        id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text: clean,
        kind,
        count: 5,
        pinned: true,
        lastUsed: Date.now(),
      };
      return [added, ...prev].slice(0, MAX_MEMORY_ENTRIES);
    });
    return true;
  }, []);

  const togglePinMemory = useCallback((id: string) => {
    setMemory((prev) => prev.map((e) => (e.id === id ? { ...e, pinned: !e.pinned } : e)));
  }, []);

  const deleteMemoryEntry = useCallback((id: string) => {
    setMemory((prev) => prev.filter((e) => e.id !== id));
  }, []);

  const clearLearnedMemory = useCallback(() => {
    setMemory((prev) => prev.filter((e) => e.pinned));
  }, []);

  // ── Apply Suggestion (Tab or Click) ────────────────────────────────────────
  const applySuggestion = useCallback(
    (item: SuggestionItem) => {
      const session = sessionRef.current;
      const target = session.target;
      if (!target || !document.contains(target)) {
        setSuggestions([]);
        return;
      }

      const cfg = configRef.current;
      const encodedReplacement = fromUnicodeNfc(item.text, cfg.charset);

      let replaceLen = session.encodedWord.length;
      if (item.replaceMode === 'prev-and-current' && session.prevEncodedWord) {
        const before = readTextBeforeCaret(target, session.prevEncodedWord.length + session.encodedWord.length + 4);
        const combinedOld = `${session.prevEncodedWord} ${session.encodedWord}`;
        if (before && before.endsWith(combinedOld)) {
          replaceLen = combinedOld.length;
        }
      }

      target.focus();
      replaceBeforeCaret(target, replaceLen, encodedReplacement);

      // Update usage stats for chosen suggestion
      setMemory((prev) =>
        prev.map((e) => (e.id === item.id ? { ...e, count: e.count + 1, lastUsed: Date.now() } : e))
      );

      const words = item.text.trim().split(/\s+/);
      session.prevWord = words[words.length - 1] ?? null;
      session.prevEncodedWord = session.prevWord ? fromUnicodeNfc(session.prevWord, cfg.charset) : null;
      session.unicodeWord = '';
      session.encodedWord = '';
      session.rawAscii = '';
      session.lastUndoneKey = null;
      setSuggestions([]);
      setSpellCtx(null);
    },
    []
  );

  // ── Apply 1-Click Spellcheck Fix ───────────────────────────────────────────
  const applySpellFix = useCallback(() => {
    const suggestion = spellCtx?.issue.suggestion;
    if (!spellCtx || !suggestion) return;
    const { target, encodedWord, trailingBoundary, issue } = spellCtx;
    if (!document.contains(target)) {
      setSpellCtx(null);
      return;
    }

    const cfg = configRef.current;
    const fixedEncoded = fromUnicodeNfc(suggestion, cfg.charset);
    const tail = `${encodedWord}${trailingBoundary}`;
    const before = readTextBeforeCaret(target, tail.length + 6);

    target.focus();
    if (before && before.endsWith(tail)) {
      replaceBeforeCaret(target, tail.length, `${fixedEncoded}${trailingBoundary}`);
    } else if (before && before.endsWith(encodedWord)) {
      replaceBeforeCaret(target, encodedWord.length, fixedEncoded);
    }

    setSpellCtx(null);
    flashStatusNote(`${issue.word} → ${suggestion}`);
  }, [spellCtx, flashStatusNote]);

  // ── Global Keyboard & Focus Engine ─────────────────────────────────────────
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // 1. Global Ctrl + Shift arming & Alt + Z toggle
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        toggleEnabled();
        return;
      }

      if (e.key === 'Control' || e.key === 'Shift') {
        if (e.ctrlKey && e.shiftKey && !e.altKey && !e.metaKey) {
          ctrlShiftArmedRef.current = true;
        }
        return;
      } else {
        // Any other key pressed while Ctrl/Shift held disarms the toggle (never blocks Ctrl+Shift+T etc.)
        ctrlShiftArmedRef.current = false;
      }

      // Respect OS IME composition & system shortcuts (Ctrl/Cmd/Alt)
      if (e.isComposing || e.keyCode === 229) return;
      if (e.ctrlKey || e.metaKey || e.altKey) {
        if (['c', 'v', 'x', 'z', 'y', 'a'].includes(e.key.toLowerCase())) {
          resetWordBuffer(true);
        }
        return;
      }

      const cfg = configRef.current;
      if (!cfg.enabled) return;

      const target = getEditableTarget(e.target);
      if (!target) return;

      const session = sessionRef.current;
      if (session.target !== target) {
        session.target = target;
        resetWordBuffer(true);
      }

      // 2. Tab to accept top suggestion
      if (e.key === 'Tab' && !e.shiftKey && suggestionsRef.current.length > 0 && session.unicodeWord.length >= 2) {
        e.preventDefault();
        applySuggestion(suggestionsRef.current[0]);
        return;
      }

      // 3. Navigation / Escape resets buffer
      if (
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight' ||
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'Home' ||
        e.key === 'End' ||
        e.key === 'PageUp' ||
        e.key === 'PageDown' ||
        e.key === 'Delete'
      ) {
        resetWordBuffer(true);
        return;
      }

      if (e.key === 'Escape') {
        setSuggestions([]);
        setSpellCtx(null);
        return;
      }

      // 4. Backspace synchronization
      if (e.key === 'Backspace') {
        if (session.unicodeWord.length > 0) {
          const chars = Array.from(session.unicodeWord);
          chars.pop();
          const nextUni = chars.join('');
          const nextEnc = fromUnicodeNfc(nextUni, cfg.charset);

          if (cfg.charset !== 'unicode-nfc' && session.encodedWord.length > 0) {
            // In multi-char encodings (VNI Win / VIQR / NFD), delete full encoded glyph cleanly
            e.preventDefault();
            replaceBeforeCaret(target, session.encodedWord.length, nextEnc);
          }

          session.unicodeWord = nextUni;
          session.encodedWord = nextEnc;
          session.rawAscii = session.rawAscii.slice(0, -1);
          session.lastUndoneKey = null;

          if (cfg.wordMemoryEnabled && nextUni.length >= 2) {
            setSuggestions(getMemorySuggestions(memoryRef.current, nextUni, session.prevWord, 4));
          } else {
            setSuggestions([]);
          }
        } else {
          session.prevWord = null;
          session.prevEncodedWord = null;
          setSuggestions([]);
        }
        return;
      }

      // 5. Enter / Space / Word Boundary commit
      const isEnter = e.key === 'Enter';
      const isSingleChar = e.key.length === 1;
      if (!isEnter && !isSingleChar) return;

      // Determine whether this printable char is a word-boundary or a potential IME modifier
      const isModifierInCurrentMethod =
        (cfg.inputMethod === 'viqr' && isViqrModifierKey(e.key) && session.unicodeWord.length > 0) ||
        (cfg.inputMethod === 'telex' && isTelexBracketKey(e.key));

      const isBoundary = isEnter || (isWordBoundaryChar(e.key) && !isModifierInCurrentMethod);

      if (isBoundary) {
        if (session.unicodeWord.length > 0) {
          // Verify DOM still has our encoded word right before caret
          const before = readTextBeforeCaret(target, session.encodedWord.length + 2);
          const matchesDom = before !== null && before.endsWith(session.encodedWord);

          let finalWord = session.unicodeWord;
          let finalEncoded = session.encodedWord;
          let wasMacroOrRestored = false;

          if (matchesDom) {
            // Priority 1: Macro & Auto-diacritic expansion
            const expanded = resolveMacroExpansion(
              session.rawAscii,
              session.unicodeWord,
              macrosRef.current,
              cfg.macrosEnabled,
              cfg.autoDiacriticMacros
            );

            if (expanded && expanded !== session.unicodeWord) {
              finalWord = expanded;
              finalEncoded = fromUnicodeNfc(expanded, cfg.charset);
              replaceBeforeCaret(target, session.encodedWord.length, finalEncoded);
              wasMacroOrRestored = true;
              setSpellCtx(null);
            } else if (
              // Priority 2: Auto-restore English word
              cfg.autoRestoreEnglish &&
              shouldAutoRestoreEnglish(session.unicodeWord, session.rawAscii)
            ) {
              finalWord = session.rawAscii;
              finalEncoded = session.rawAscii;
              replaceBeforeCaret(target, session.encodedWord.length, finalEncoded);
              wasMacroOrRestored = true;
              setSpellCtx(null);
            }
          }

          // Priority 3: Vietnamese Syllable Spellcheck
          if (!wasMacroOrRestored && cfg.spellCheck) {
            const check = validateVietnameseSyllable(finalWord);
            if (!check.valid && check.issue) {
              setSpellCtx({
                issue: check.issue,
                target,
                encodedWord: finalEncoded,
                trailingBoundary: isEnter ? '' : e.key,
              });
            } else {
              setSpellCtx(null);
            }
          }

          // Priority 4: Word & 2-word phrase learning
          if (cfg.wordMemoryEnabled) {
            const parts = finalWord.trim().split(/\s+/);
            const lastToken = parts[parts.length - 1] ?? '';
            if (lastToken.length >= 2) {
              setMemory((prev) => learnWordOrPhrase(prev, lastToken, session.prevWord));
            }
          }

          if (e.key === ' ') {
            const parts = finalWord.trim().split(/\s+/);
            const tailWord = parts[parts.length - 1] ?? '';
            session.prevWord = tailWord || null;
            session.prevEncodedWord = tailWord ? fromUnicodeNfc(tailWord, cfg.charset) : null;
          } else {
            session.prevWord = null;
            session.prevEncodedWord = null;
          }
        } else if (e.key !== ' ') {
          session.prevWord = null;
          session.prevEncodedWord = null;
        }

        resetWordBuffer(false);
        return;
      }

      // 6. Active word typing (letters, VNI digits, Telex brackets, VIQR modifiers)
      // Sync with actual text before caret in case user edited outside buffer
      const beforeCaret = readTextBeforeCaret(target, 48);
      if (beforeCaret === null) {
        // Non-collapsed selection — let browser replace selection naturally and start fresh
        resetWordBuffer(true);
      } else if (session.encodedWord.length > 0 && !beforeCaret.endsWith(session.encodedWord)) {
        // Buffer diverged from DOM — resync trailing word token from DOM
        const trailingMatch = beforeCaret.match(/([^\s,.;:!?()\[\]{}"'<>\/\\\-–—=+*@#$%^&|~]+)$/);
        if (trailingMatch) {
          const domToken = trailingMatch[1];
          session.encodedWord = domToken;
          session.unicodeWord = toUnicodeNfc(domToken, cfg.charset);
          session.rawAscii = session.unicodeWord;
          session.lastUndoneKey = null;
        } else {
          resetWordBuffer(false);
        }
      }

      // Special case: VIQR punctuation/modifier when it does NOT transform should commit word as boundary!
      const result = processVietnameseKey(
        session.unicodeWord,
        e.key,
        cfg.inputMethod,
        cfg.toneStyle,
        session.lastUndoneKey
      );

      if (cfg.inputMethod === 'viqr' && isViqrModifierKey(e.key) && !result.transformed) {
        // Not a valid VIQR diacritic -> treat as normal punctuation boundary
        resetWordBuffer(true);
        return;
      }

      const nextUnicode = result.word;
      const nextEncoded = fromUnicodeNfc(nextUnicode, cfg.charset);

      if (result.transformed || cfg.charset !== 'unicode-nfc') {
        e.preventDefault();
        replaceBeforeCaret(target, session.encodedWord.length, nextEncoded);
      }

      session.unicodeWord = nextUnicode;
      session.encodedWord = nextEncoded;
      session.rawAscii += e.key;
      session.lastUndoneKey = result.undone ? e.key.toLowerCase() : null;

      // Clear previous committed spellcheck notice as soon as user continues typing
      setSpellCtx(null);

      // Update live autocomplete suggestions (max 4 when >= 2 chars)
      if (cfg.wordMemoryEnabled && nextUnicode.length >= 2) {
        setSuggestions(getMemorySuggestions(memoryRef.current, nextUnicode, session.prevWord, 4));
      } else {
        setSuggestions([]);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (ctrlShiftArmedRef.current && (e.key === 'Control' || e.key === 'Shift')) {
        ctrlShiftArmedRef.current = false;
        toggleEnabled();
      }
    };

    const handlePointerOrFocus = () => {
      resetWordBuffer(true);
    };

    document.addEventListener('keydown', handleKeyDown, true);
    document.addEventListener('keyup', handleKeyUp, true);
    document.addEventListener('mousedown', handlePointerOrFocus, true);
    document.addEventListener('focusin', handlePointerOrFocus, true);

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
      document.removeEventListener('keyup', handleKeyUp, true);
      document.removeEventListener('mousedown', handlePointerOrFocus, true);
      document.removeEventListener('focusin', handlePointerOrFocus, true);
    };
  }, [applySuggestion, resetWordBuffer, toggleEnabled]);

  const value = useMemo<NetVietContextValue>(
    () => ({
      config,
      updateConfig,
      toggleEnabled,
      macros,
      addMacro,
      updateMacro,
      deleteMacro,
      resetDefaultMacros,
      memory,
      addPinnedPhrase,
      togglePinMemory,
      deleteMemoryEntry,
      clearLearnedMemory,
      suggestions,
      applySuggestion,
      dismissSuggestions: () => setSuggestions([]),
      activeSpellIssue: spellCtx?.issue ?? null,
      applySpellFix,
      dismissSpellIssue: () => setSpellCtx(null),
      panelOpen,
      setPanelOpen,
      activeTab,
      setActiveTab,
      lastStatusNote,
    }),
    [
      config,
      updateConfig,
      toggleEnabled,
      macros,
      addMacro,
      updateMacro,
      deleteMacro,
      resetDefaultMacros,
      memory,
      addPinnedPhrase,
      togglePinMemory,
      deleteMemoryEntry,
      clearLearnedMemory,
      suggestions,
      applySuggestion,
      spellCtx,
      applySpellFix,
      panelOpen,
      activeTab,
      lastStatusNote,
    ]
  );

  return <NetVietContext.Provider value={value}>{children}</NetVietContext.Provider>;
};
