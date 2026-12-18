import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  encodeFromUnicodeNfc,
  processNetVietKeystroke,
  type NetVietCharset,
  type NetVietInputMethod,
  type NetVietToneStyle,
  type NetVietUndoState,
} from '../utils/netVietEngine';
import {
  DEFAULT_OFFICE_MACROS,
  DEFAULT_PINNED_MEMORY,
  getMemorySuggestions,
  learnWordIntoMemory,
  MAX_MEMORY_ITEMS,
  resolveMacroOrAutoAccent,
  shouldAutoRestoreEnglish,
  validateVietnameseSyllable,
  type NetVietMacro,
  type NetVietMemoryItem,
  type SuggestionMatch,
} from '../utils/netVietSmart';
import type { AppLanguage } from '../types';

export interface NetVietConfig {
  enabled: boolean;
  inputMethod: NetVietInputMethod;
  charset: NetVietCharset;
  toneStyle: NetVietToneStyle;
  spellCheck: boolean;
  autoRestoreEnglish: boolean;
  macrosEnabled: boolean;
  autoAccentEnabled: boolean;
  memoryEnabled: boolean;
  uiLang: 'vi' | 'en';
}

export interface NetVietSpellAlert {
  word: string;
  reasonVi: string;
  reasonEn: string;
  suggestion?: string;
  boundarySuffix: string;
  renderedLen: number;
}

const STORAGE_CONFIG_KEY = 'netviet_config_v1';
const STORAGE_MACROS_KEY = 'netviet_macros_v1';
const STORAGE_MEMORY_KEY = 'netviet_memory_v1';

const DEFAULT_CONFIG: NetVietConfig = {
  enabled: true,
  inputMethod: 'telex',
  charset: 'unicode',
  toneStyle: 'modern',
  spellCheck: true,
  autoRestoreEnglish: true,
  macrosEnabled: true,
  autoAccentEnabled: true,
  memoryEnabled: true,
  uiLang: 'vi',
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

type EditableElement = HTMLInputElement | HTMLTextAreaElement | HTMLElement;

function isTextEditableElement(el: EventTarget | null): el is EditableElement {
  if (!(el instanceof HTMLElement)) return false;
  if (el.closest('[data-netviet-ignore="true"]')) return false;

  if (el instanceof HTMLTextAreaElement) {
    return !el.readOnly && !el.disabled;
  }
  if (el instanceof HTMLInputElement) {
    if (el.readOnly || el.disabled) return false;
    const t = (el.type || 'text').toLowerCase();
    return t === 'text' || t === 'search' || t === 'url' || t === 'email';
  }
  if (el.isContentEditable) {
    return true;
  }
  return false;
}

function replaceBeforeCaretInTextControl(
  el: HTMLInputElement | HTMLTextAreaElement,
  deleteLen: number,
  replacement: string
): boolean {
  const start = el.selectionStart;
  const end = el.selectionEnd;
  if (start === null || end === null) return false;

  const replaceFrom = Math.max(0, start - deleteLen);
  const currentVal = el.value;
  const nextVal = currentVal.slice(0, replaceFrom) + replacement + currentVal.slice(end);

  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const nativeSetter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  if (nativeSetter) {
    nativeSetter.call(el, nextVal);
  } else {
    el.value = nextVal;
  }

  const nextPos = replaceFrom + replacement.length;
  try {
    el.setSelectionRange(nextPos, nextPos);
  } catch {
    // Some input types (e.g. email) may restrict setSelectionRange in certain browsers
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
}

function replaceBeforeCaretInContentEditable(
  root: HTMLElement,
  deleteLen: number,
  replacement: string
): boolean {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return false;

  const range = sel.getRangeAt(0);
  if (!root.contains(range.commonAncestorContainer)) return false;

  if (deleteLen === 0 && !range.collapsed) {
    range.deleteContents();
  }

  // Fast path: caret is inside a Text node with enough characters before it
  if (
    range.collapsed &&
    range.startContainer.nodeType === Node.TEXT_NODE &&
    range.startOffset >= deleteLen
  ) {
    const textNode = range.startContainer as Text;
    const from = range.startOffset - deleteLen;
    textNode.replaceData(from, deleteLen, replacement);
    const nextOffset = from + replacement.length;
    const nextRange = document.createRange();
    nextRange.setStart(textNode, nextOffset);
    nextRange.collapse(true);
    sel.removeAllRanges();
    sel.addRange(nextRange);
    root.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }

  // Fallback for multi-node or empty block insertion
  try {
    if (deleteLen > 0) {
      for (let i = 0; i < deleteLen; i++) {
        document.execCommand('delete', false);
      }
    }
    document.execCommand('insertText', false, replacement);
    root.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  } catch {
    return false;
  }
}

function replaceBeforeCaret(
  el: EditableElement,
  deleteLen: number,
  replacement: string
): boolean {
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    return replaceBeforeCaretInTextControl(el, deleteLen, replacement);
  }
  if (el.isContentEditable) {
    return replaceBeforeCaretInContentEditable(el, deleteLen, replacement);
  }
  return false;
}

const VIQR_MOD_KEYS = new Set(['^', '+', '(', "'", '`', '?', '~', '.']);

function isWordBoundaryKey(key: string, method: NetVietInputMethod, hasActiveWord: boolean): boolean {
  if (key === ' ' || key === 'Enter') return true;
  if (key === '/' && !hasActiveWord) return false;
  if (method === 'viqr' && hasActiveWord && VIQR_MOD_KEYS.has(key)) {
    return false;
  }
  if (method === 'vni' && hasActiveWord && /^[0-9]$/.test(key)) {
    return false;
  }
  if (key.length === 1 && !/^[a-zA-Z0-9]$/.test(key)) {
    return true;
  }
  return false;
}

interface NetVietContextValue {
  config: NetVietConfig;
  updateConfig: (patch: Partial<NetVietConfig>) => void;
  toggleEnabled: () => void;
  macros: NetVietMacro[];
  addMacro: (trigger: string, replacement: string) => void;
  updateMacro: (id: string, patch: Partial<Omit<NetVietMacro, 'id'>>) => void;
  deleteMacro: (id: string) => void;
  resetDefaultMacros: () => void;
  memory: NetVietMemoryItem[];
  addPinnedMemory: (phrase: string) => void;
  togglePinMemory: (id: string) => void;
  deleteMemoryItem: (id: string) => void;
  clearUnpinnedMemory: () => void;
  suggestions: SuggestionMatch[];
  acceptSuggestion: (match: SuggestionMatch) => void;
  spellAlert: NetVietSpellAlert | null;
  applySpellFix: () => void;
  dismissSpellAlert: () => void;
  insertPhraseIntoActive: (phrase: string) => void;
  drawerOpen: boolean;
  setDrawerOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

const NetVietContext = createContext<NetVietContextValue | null>(null);

export function useNetViet(): NetVietContextValue {
  const ctx = useContext(NetVietContext);
  if (!ctx) {
    throw new Error('useNetViet must be used within <NetVietProvider>');
  }
  return ctx;
}

interface ActiveSession {
  el: EditableElement | null;
  word: string; // canonical Unicode NFC syllable being typed
  raw: string; // raw ASCII keys typed for this word
  renderedLen: number; // rendered length in the target charset inside DOM
  undoState: NetVietUndoState | null;
  prevWord: string | null;
  prevRenderedLen: number;
}

export const NetVietProvider: React.FC<{
  appLang?: AppLanguage;
  children: React.ReactNode;
}> = ({ appLang, children }) => {
  const [config, setConfig] = useState<NetVietConfig>(() => {
    const saved = loadJson<Partial<NetVietConfig>>(STORAGE_CONFIG_KEY, {});
    return {
      ...DEFAULT_CONFIG,
      ...saved,
    };
  });

  const [macros, setMacros] = useState<NetVietMacro[]>(() => {
    const saved = loadJson<NetVietMacro[] | null>(STORAGE_MACROS_KEY, null);
    return Array.isArray(saved) && saved.length > 0 ? saved : DEFAULT_OFFICE_MACROS;
  });

  const [memory, setMemory] = useState<NetVietMemoryItem[]>(() => {
    const saved = loadJson<NetVietMemoryItem[] | null>(STORAGE_MEMORY_KEY, null);
    return Array.isArray(saved) && saved.length > 0 ? saved : DEFAULT_PINNED_MEMORY;
  });

  const [suggestions, setSuggestions] = useState<SuggestionMatch[]>([]);
  const [spellAlert, setSpellAlert] = useState<NetVietSpellAlert | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Sync UI language gently when user switches top-level app language
  const prevAppLangRef = useRef(appLang);
  useEffect(() => {
    if (appLang && appLang !== prevAppLangRef.current) {
      prevAppLangRef.current = appLang;
      setConfig((prev) => ({ ...prev, uiLang: appLang }));
    }
  }, [appLang]);

  useEffect(() => {
    const onAppLang = (e: Event) => {
      const next = (e as CustomEvent<AppLanguage>).detail;
      if (next === 'vi' || next === 'en') {
        setConfig((prev) => ({ ...prev, uiLang: next }));
      }
    };
    window.addEventListener('vinaoffice:lang', onAppLang);
    return () => window.removeEventListener('vinaoffice:lang', onAppLang);
  }, []);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(config));
    } catch {
      // ignore quota error
    }
  }, [config]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_MACROS_KEY, JSON.stringify(macros));
    } catch {
      // ignore
    }
  }, [macros]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_MEMORY_KEY, JSON.stringify(memory));
    } catch {
      // ignore
    }
  }, [memory]);

  // Keep latest state in refs for zero-latency event listeners
  const configRef = useRef(config);
  configRef.current = config;
  const macrosRef = useRef(macros);
  macrosRef.current = macros;
  const memoryRef = useRef(memory);
  memoryRef.current = memory;
  const suggestionsRef = useRef(suggestions);
  suggestionsRef.current = suggestions;

  const sessionRef = useRef<ActiveSession>({
    el: null,
    word: '',
    raw: '',
    renderedLen: 0,
    undoState: null,
    prevWord: null,
    prevRenderedLen: 0,
  });

  const lastEditableRef = useRef<EditableElement | null>(null);
  const spellTargetRef = useRef<EditableElement | null>(null);

  // Ctrl + Shift clean tap detector (no other key pressed while held)
  const ctrlShiftTapRef = useRef(false);

  const resetActiveWord = useCallback((clearPrev = false) => {
    const s = sessionRef.current;
    s.word = '';
    s.raw = '';
    s.renderedLen = 0;
    s.undoState = null;
    if (clearPrev) {
      s.prevWord = null;
      s.prevRenderedLen = 0;
    }
    setSuggestions([]);
  }, []);

  const updateConfig = useCallback((patch: Partial<NetVietConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const toggleEnabled = useCallback(() => {
    setConfig((prev) => ({ ...prev, enabled: !prev.enabled }));
    resetActiveWord(true);
    setSpellAlert(null);
  }, [resetActiveWord]);

  const addMacro = useCallback((trigger: string, replacement: string) => {
    const cleanTrigger = trigger.trim().toLowerCase();
    const cleanRep = replacement.trim();
    if (!cleanTrigger || !cleanRep) return;
    setMacros((prev) => {
      const exists = prev.find((m) => m.trigger.toLowerCase() === cleanTrigger);
      if (exists) {
        return prev.map((m) =>
          m.id === exists.id ? { ...m, replacement: cleanRep, enabled: true } : m
        );
      }
      return [
        {
          id: `mac_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          trigger: cleanTrigger,
          replacement: cleanRep,
          enabled: true,
        },
        ...prev,
      ];
    });
  }, []);

  const updateMacro = useCallback((id: string, patch: Partial<Omit<NetVietMacro, 'id'>>) => {
    setMacros((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  }, []);

  const deleteMacro = useCallback((id: string) => {
    setMacros((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const resetDefaultMacros = useCallback(() => {
    setMacros(DEFAULT_OFFICE_MACROS);
  }, []);

  const addPinnedMemory = useCallback((phrase: string) => {
    const clean = phrase.trim();
    if (!clean) return;
    setMemory((prev) => {
      const existing = prev.find((it) => it.phrase.toLocaleLowerCase('vi-VN') === clean.toLocaleLowerCase('vi-VN'));
      if (existing) {
        return prev.map((it) =>
          it.id === existing.id ? { ...it, pinned: true, lastUsed: Date.now() } : it
        );
      }
      const next: NetVietMemoryItem[] = [
        {
          id: `pin_${Date.now().toString(36)}`,
          phrase: clean,
          count: 5,
          pinned: true,
          lastUsed: Date.now(),
          isBigram: clean.includes(' '),
        },
        ...prev,
      ];
      return next.slice(0, MAX_MEMORY_ITEMS);
    });
  }, []);

  const togglePinMemory = useCallback((id: string) => {
    setMemory((prev) => prev.map((it) => (it.id === id ? { ...it, pinned: !it.pinned } : it)));
  }, []);

  const deleteMemoryItem = useCallback((id: string) => {
    setMemory((prev) => prev.filter((it) => it.id !== id));
  }, []);

  const clearUnpinnedMemory = useCallback(() => {
    setMemory((prev) => prev.filter((it) => it.pinned));
  }, []);

  const acceptSuggestion = useCallback(
    (match: SuggestionMatch) => {
      const s = sessionRef.current;
      const target = s.el || lastEditableRef.current;
      if (!target || !document.contains(target)) return;

      const cfg = configRef.current;
      const encoded = encodeFromUnicodeNfc(match.phrase, cfg.charset);
      const deleteLen =
        match.replacesPrevWord && s.prevWord
          ? s.prevRenderedLen + 1 + s.renderedLen
          : s.renderedLen;

      target.focus();
      const ok = replaceBeforeCaret(target, deleteLen, encoded + ' ');
      if (ok) {
        const words = match.phrase.trim().split(/\s+/);
        const lastW = words[words.length - 1] || null;
        s.prevWord = lastW;
        s.prevRenderedLen = lastW ? encodeFromUnicodeNfc(lastW, cfg.charset).length : 0;
        s.word = '';
        s.raw = '';
        s.renderedLen = 0;
        s.undoState = null;
        setSuggestions([]);
        setSpellAlert(null);
      }
    },
    []
  );

  const applySpellFix = useCallback(() => {
    if (!spellAlert || !spellAlert.suggestion) return;
    const target = spellTargetRef.current || lastEditableRef.current;
    if (!target || !document.contains(target)) {
      setSpellAlert(null);
      return;
    }
    const cfg = configRef.current;
    const encodedFix = encodeFromUnicodeNfc(spellAlert.suggestion, cfg.charset);
    const deleteLen = spellAlert.renderedLen + spellAlert.boundarySuffix.length;
    target.focus();
    replaceBeforeCaret(target, deleteLen, encodedFix + spellAlert.boundarySuffix);
    setSpellAlert(null);
  }, [spellAlert]);

  const dismissSpellAlert = useCallback(() => {
    setSpellAlert(null);
  }, []);

  const insertPhraseIntoActive = useCallback((phrase: string) => {
    const target = lastEditableRef.current;
    if (!target || !document.contains(target)) return;
    const encoded = encodeFromUnicodeNfc(phrase, configRef.current.charset);
    target.focus();
    replaceBeforeCaret(target, 0, encoded);
    resetActiveWord(true);
  }, [resetActiveWord]);

  // Global keyboard & focus hooks
  useEffect(() => {
    const handleFocusIn = (e: FocusEvent) => {
      if (isTextEditableElement(e.target)) {
        lastEditableRef.current = e.target;
        if (sessionRef.current.el !== e.target) {
          sessionRef.current.el = e.target;
          resetActiveWord(true);
        }
      }
    };

    const handleMouseDown = (e: MouseEvent) => {
      // Do not clear word if clicking inside NétViệt suggestion/dock UI
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-netviet-ui="true"]')) return;
      resetActiveWord(true);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (ctrlShiftTapRef.current && (e.key === 'Control' || e.key === 'Shift')) {
        ctrlShiftTapRef.current = false;
        toggleEnabled();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      // 1. Track clean Ctrl+Shift tap
      if ((e.key === 'Control' || e.key === 'Shift') && e.ctrlKey && e.shiftKey && !e.altKey && !e.metaKey) {
        ctrlShiftTapRef.current = true;
        return;
      } else if (e.key !== 'Control' && e.key !== 'Shift') {
        ctrlShiftTapRef.current = false;
      }

      // 2. Alt + Z global toggle VI / EN
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        toggleEnabled();
        return;
      }

      // 3. Never interfere with OS IME composition or system shortcuts
      if (e.isComposing || e.keyCode === 229) return;
      if (e.ctrlKey || e.metaKey || e.altKey) {
        resetActiveWord(true);
        return;
      }

      const cfg = configRef.current;
      if (!cfg.enabled) return;

      const target = e.target;
      if (!isTextEditableElement(target)) return;

      lastEditableRef.current = target;
      const s = sessionRef.current;
      if (s.el !== target) {
        s.el = target;
        resetActiveWord(true);
      }

      // 4. Tab accepts top memory/macro suggestion when visible
      if (
        e.key === 'Tab' &&
        !e.shiftKey &&
        cfg.memoryEnabled &&
        suggestionsRef.current.length > 0 &&
        s.word.length >= 2
      ) {
        e.preventDefault();
        acceptSuggestion(suggestionsRef.current[0]);
        return;
      }

      // 5. Navigation keys reset buffer cleanly
      if (
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight' ||
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'Home' ||
        e.key === 'End' ||
        e.key === 'PageUp' ||
        e.key === 'PageDown' ||
        e.key === 'Escape' ||
        e.key === 'Delete' ||
        e.key === 'Tab'
      ) {
        resetActiveWord(true);
        return;
      }

      // 6. Backspace updates active buffer in sync with native delete
      if (e.key === 'Backspace') {
        if (s.word.length > 0) {
          const chars = Array.from(s.word);
          chars.pop();
          s.word = chars.join('');
          s.raw = s.raw.slice(0, Math.max(0, s.raw.length - 1));
          s.renderedLen = encodeFromUnicodeNfc(s.word, cfg.charset).length;
          s.undoState = null;

          if (cfg.memoryEnabled && s.word.length >= 2) {
            setSuggestions(
              getMemorySuggestions(s.word, s.prevWord, memoryRef.current, macrosRef.current, cfg.macrosEnabled)
            );
          } else {
            setSuggestions([]);
          }
        } else {
          s.prevWord = null;
          s.prevRenderedLen = 0;
          setSuggestions([]);
        }
        return;
      }

      // Ignore non-printable functional keys (Shift, CapsLock, F1-F12, etc.)
      if (e.key.length !== 1 && e.key !== 'Enter') return;

      // 7. Word boundary handling (Space, Enter, punctuation)
      if (isWordBoundaryKey(e.key, cfg.inputMethod, s.word.length > 0)) {
        if (s.word.length > 0) {
          const boundaryChar = e.key === 'Enter' ? '' : e.key;
          let finalWord = s.word;
          let finalRenderedLen = s.renderedLen;
          let replaced = false;

          // (A) Office Macros & Auto-Accent Shorthands
          const macroExpansion = resolveMacroOrAutoAccent(
            s.word,
            s.raw,
            macrosRef.current,
            cfg.macrosEnabled,
            cfg.autoAccentEnabled
          );

          if (macroExpansion) {
            const encodedMacro = encodeFromUnicodeNfc(macroExpansion, cfg.charset);
            replaceBeforeCaret(target, s.renderedLen, encodedMacro);
            finalWord = macroExpansion;
            finalRenderedLen = encodedMacro.length;
            replaced = true;
            setSpellAlert(null);
          } else if (
            // (B) Automatic English Raw-Key Restore
            cfg.autoRestoreEnglish &&
            shouldAutoRestoreEnglish(s.word, s.raw)
          ) {
            replaceBeforeCaret(target, s.renderedLen, s.raw);
            finalWord = s.raw;
            finalRenderedLen = s.raw.length;
            replaced = true;
            setSpellAlert(null);
          } else if (cfg.spellCheck) {
            // (C) Vietnamese Syllable Spellcheck
            const check = validateVietnameseSyllable(s.word);
            if (!check.valid) {
              spellTargetRef.current = target;
              setSpellAlert({
                word: s.word,
                reasonVi: check.reasonVi || 'Âm tiết chưa đúng chính tả tiếng Việt',
                reasonEn: check.reasonEn || 'Invalid Vietnamese syllable',
                suggestion: check.suggestion,
                boundarySuffix: boundaryChar,
                renderedLen: finalRenderedLen,
              });
            } else {
              setSpellAlert(null);
            }
          }

          // Learn valid words & 2-word phrases into memory
          if (cfg.memoryEnabled && finalWord.length >= 2) {
            const isValidForLearn = replaced || validateVietnameseSyllable(finalWord).valid;
            if (isValidForLearn) {
              const wordTokens = finalWord.trim().split(/\s+/);
              const lastTok = wordTokens[wordTokens.length - 1];
              setMemory((prev) => learnWordIntoMemory(prev, finalWord, s.prevWord));
              s.prevWord = e.key === ' ' ? lastTok : null;
              s.prevRenderedLen =
                e.key === ' ' && lastTok ? encodeFromUnicodeNfc(lastTok, cfg.charset).length : 0;
            } else {
              s.prevWord = null;
              s.prevRenderedLen = 0;
            }
          } else {
            s.prevWord = e.key === ' ' ? finalWord : null;
            s.prevRenderedLen = e.key === ' ' ? finalRenderedLen : 0;
          }

          s.word = '';
          s.raw = '';
          s.renderedLen = 0;
          s.undoState = null;
          setSuggestions([]);
        } else if (e.key !== ' ') {
          s.prevWord = null;
          s.prevRenderedLen = 0;
        }
        return;
      }

      // 8. Printable key inside active word -> process through NétViệt IME Engine
      const result = processNetVietKeystroke(s.word, e.key, {
        method: cfg.inputMethod,
        toneStyle: cfg.toneStyle,
        lastUndo: s.undoState,
      });

      const encodedNext = encodeFromUnicodeNfc(result.word, cfg.charset);
      const needsDomRewrite = result.transformed || cfg.charset !== 'unicode';

      if (needsDomRewrite) {
        e.preventDefault();
        replaceBeforeCaret(target, s.renderedLen, encodedNext);
      }

      s.word = result.word;
      s.raw = s.raw + e.key;
      s.renderedLen = encodedNext.length;
      s.undoState = result.undoState;
      setSpellAlert(null);

      // Update live autocomplete suggestions (>= 2 chars)
      if (cfg.memoryEnabled && s.word.length >= 2) {
        setSuggestions(
          getMemorySuggestions(s.word, s.prevWord, memoryRef.current, macrosRef.current, cfg.macrosEnabled)
        );
      } else {
        setSuggestions([]);
      }
    };

    window.addEventListener('focusin', handleFocusIn, true);
    window.addEventListener('mousedown', handleMouseDown, true);
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('keyup', handleKeyUp, true);

    return () => {
      window.removeEventListener('focusin', handleFocusIn, true);
      window.removeEventListener('mousedown', handleMouseDown, true);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('keyup', handleKeyUp, true);
    };
  }, [acceptSuggestion, resetActiveWord, toggleEnabled]);

  const value: NetVietContextValue = {
    config,
    updateConfig,
    toggleEnabled,
    macros,
    addMacro,
    updateMacro,
    deleteMacro,
    resetDefaultMacros,
    memory,
    addPinnedMemory,
    togglePinMemory,
    deleteMemoryItem,
    clearUnpinnedMemory,
    suggestions,
    acceptSuggestion,
    spellAlert,
    applySpellFix,
    dismissSpellAlert,
    insertPhraseIntoActive,
    drawerOpen,
    setDrawerOpen,
  };

  return <NetVietContext.Provider value={value}>{children}</NetVietContext.Provider>;
};
