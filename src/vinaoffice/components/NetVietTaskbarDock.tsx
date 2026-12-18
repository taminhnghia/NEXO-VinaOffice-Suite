import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BookOpen,
  Check,
  ChevronUp,
  Copy,
  Eraser,
  Keyboard,
  Pin,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  convertCharset,
  stripVietnameseDiacritics,
  transformTextCase,
  type NetVietCaseMode,
  type NetVietCharset,
  type NetVietInputMethod,
} from '../utils/netVietEngine';
import { MAX_MEMORY_ITEMS } from '../utils/netVietSmart';
import { useNetViet } from './NetVietProvider';

const METHOD_OPTIONS: { id: NetVietInputMethod; short: string; label: string }[] = [
  { id: 'telex', short: 'Telex', label: 'Telex' },
  { id: 'vni', short: 'VNI', label: 'VNI' },
  { id: 'simple_telex', short: 'S-Telex', label: 'Simple Telex' },
  { id: 'viqr', short: 'VIQR', label: 'VIQR' },
];

const CHARSET_OPTIONS: { id: NetVietCharset; short: string; label: string }[] = [
  { id: 'unicode', short: 'Unicode', label: 'Unicode (NFC)' },
  { id: 'tcvn3', short: 'TCVN3', label: 'TCVN3 (ABC)' },
  { id: 'vni_win', short: 'VNI Win', label: 'VNI Windows' },
  { id: 'unicode_nfd', short: 'NFD', label: 'Unicode tổ hợp (NFD)' },
  { id: 'viqr', short: 'VIQR', label: 'VIQR' },
];

type DrawerTab = 'typing' | 'memory' | 'macros' | 'convert';

export const NetVietTaskbarDock: React.FC = () => {
  const {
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
  } = useNetViet();

  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<DrawerTab>('typing');
  const [isHovered, setIsHovered] = useState(false);
  const [isEditingFocused, setIsEditingFocused] = useState(false);
  const [isRecentlyActive, setIsRecentlyActive] = useState(false);

  // Macro form state
  const [macroTrigger, setMacroTrigger] = useState('');
  const [macroReplacement, setMacroReplacement] = useState('');
  const [editingMacroId, setEditingMacroId] = useState<string | null>(null);
  const [macroSearch, setMacroSearch] = useState('');

  // Memory form state
  const [memorySearch, setMemorySearch] = useState('');
  const [newPinnedPhrase, setNewPinnedPhrase] = useState('');

  // Converter state
  const [convFrom, setConvFrom] = useState<NetVietCharset>('tcvn3');
  const [convTo, setConvTo] = useState<NetVietCharset>('unicode');
  const [convText, setConvText] = useState('');
  const [copiedConv, setCopiedConv] = useState(false);

  const dockContainerRef = useRef<HTMLDivElement>(null);
  const idleTimerRef = useRef<number | null>(null);
  const firstEnabledRenderRef = useRef(true);
  const isVi = config.uiLang === 'vi';

  const pulseActivity = () => {
    setIsRecentlyActive(true);
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
    }
    idleTimerRef.current = window.setTimeout(() => {
      setIsRecentlyActive(false);
    }, 3000);
  };

  // Wake dock briefly whenever VI/EN is toggled (e.g. Ctrl+Shift or Alt+Z)
  useEffect(() => {
    if (firstEnabledRenderRef.current) {
      firstEnabledRenderRef.current = false;
      return;
    }
    pulseActivity();
  }, [config.enabled]);

  // Track editable focus & active typing across the app so dock hides/dims when not in use
  useEffect(() => {
    const isEditable = (el: EventTarget | null): boolean => {
      if (!(el instanceof HTMLElement)) return false;
      if (el.closest('[data-netviet-ui="true"]')) return false;
      if (el instanceof HTMLTextAreaElement) return !el.readOnly && !el.disabled;
      if (el instanceof HTMLInputElement) {
        const t = (el.type || 'text').toLowerCase();
        return !el.readOnly && !el.disabled && ['text', 'search', 'url', 'email'].includes(t);
      }
      return el.isContentEditable;
    };

    const onFocusIn = (e: FocusEvent) => {
      if (isEditable(e.target)) {
        setIsEditingFocused(true);
        pulseActivity();
      } else if (!(e.target instanceof HTMLElement && e.target.closest('[data-netviet-ui="true"]'))) {
        setIsEditingFocused(false);
      }
    };

    const onFocusOut = () => {
      window.setTimeout(() => {
        const active = document.activeElement;
        if (!isEditable(active) && !(active instanceof HTMLElement && active.closest('[data-netviet-ui="true"]'))) {
          setIsEditingFocused(false);
        }
      }, 60);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isEditable(e.target) && (e.key.length === 1 || e.key === 'Backspace')) {
        setIsEditingFocused(true);
        pulseActivity();
      }
    };

    window.addEventListener('focusin', onFocusIn, true);
    window.addEventListener('focusout', onFocusOut, true);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('focusin', onFocusIn, true);
      window.removeEventListener('focusout', onFocusOut, true);
      window.removeEventListener('keydown', onKeyDown, true);
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
      }
    };
  }, []);

  // Close quick menu on outside click
  useEffect(() => {
    if (!quickMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (dockContainerRef.current && !dockContainerRef.current.contains(e.target as Node)) {
        setQuickMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [quickMenuOpen]);

  const isInteracting =
    isHovered || drawerOpen || quickMenuOpen || suggestions.length > 0 || Boolean(spellAlert);
  const isDockExpanded = isInteracting || isRecentlyActive;

  const currentMethodMeta =
    METHOD_OPTIONS.find((m) => m.id === config.inputMethod) || METHOD_OPTIONS[0];
  const currentCharsetMeta =
    CHARSET_OPTIONS.find((c) => c.id === config.charset) || CHARSET_OPTIONS[0];

  const handleSaveMacro = (e: React.FormEvent) => {
    e.preventDefault();
    const t = macroTrigger.trim();
    const r = macroReplacement.trim();
    if (!t || !r) return;
    if (editingMacroId) {
      updateMacro(editingMacroId, { trigger: t.toLowerCase(), replacement: r });
      setEditingMacroId(null);
    } else {
      addMacro(t, r);
    }
    setMacroTrigger('');
    setMacroReplacement('');
  };

  const handleAddPinned = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPinnedPhrase.trim()) return;
    addPinnedMemory(newPinnedPhrase.trim());
    setNewPinnedPhrase('');
  };

  const handleConvertNow = () => {
    setConvText((prev) => convertCharset(prev, convFrom, convTo));
  };

  const handleStripAccents = () => {
    setConvText((prev) => stripVietnameseDiacritics(prev));
  };

  const handleCaseTransform = (mode: NetVietCaseMode) => {
    setConvText((prev) => transformTextCase(prev, mode));
  };

  const handleCopyConv = async () => {
    if (!convText) return;
    try {
      await navigator.clipboard.writeText(convText);
      setCopiedConv(true);
      setTimeout(() => setCopiedConv(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const filteredMacros = macros.filter((m) => {
    if (!macroSearch.trim()) return true;
    const q = macroSearch.trim().toLowerCase();
    return m.trigger.toLowerCase().includes(q) || m.replacement.toLowerCase().includes(q);
  });

  const sortedMemory = [...memory]
    .filter((it) => {
      if (!memorySearch.trim()) return true;
      return it.phrase.toLowerCase().includes(memorySearch.trim().toLowerCase());
    })
    .sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return b.count - a.count || b.lastUsed - a.lastUsed;
    });

  return (
    <div
      ref={dockContainerRef}
      data-netviet-ui="true"
      data-no-autotranslate="true"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="fixed bottom-[68px] lg:bottom-2.5 right-2 lg:right-2.5 z-[75] flex flex-col items-end gap-2 font-sans select-none pointer-events-none"
      style={{ fontFamily: "'Be Vietnam Pro', 'Plus Jakarta Sans', system-ui, sans-serif" }}
    >
      {/* 1. Compact Floating Suggestion Bar (up to 4 suggestions, Tab to complete) */}
      {config.enabled && config.memoryEnabled && suggestions.length > 0 && (
        <div className="pointer-events-auto flex items-center gap-1 px-2 py-1 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-800 shadow-lg backdrop-blur-md max-w-[92vw] overflow-x-auto no-scrollbar">
          <span className="text-[10px] font-mono font-semibold text-[#0F766E] dark:text-teal-400 px-1.5 py-0.5 rounded bg-teal-50 dark:bg-teal-950/60 border border-teal-200/70 dark:border-teal-800/70 whitespace-nowrap shrink-0">
            Tab
          </span>
          {suggestions.map((sug, idx) => (
            <button
              key={sug.id}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                acceptSuggestion(sug);
              }}
              className={`px-2 py-0.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                idx === 0
                  ? 'bg-[#0F766E] text-white'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {sug.phrase}
            </button>
          ))}
        </div>
      )}

      {/* 2. Compact Spellcheck Alert & 1-Click Quick Fix */}
      {config.enabled && spellAlert && (
        <div className="pointer-events-auto flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700/80 shadow-lg max-w-[340px]">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold text-slate-900 dark:text-slate-100 truncate">
              <span className="font-mono text-amber-700 dark:text-amber-300">{spellAlert.word}</span>
              <span className="text-slate-500 dark:text-slate-400 font-normal ml-1.5">
                {isVi ? spellAlert.reasonVi : spellAlert.reasonEn}
              </span>
            </div>
          </div>
          {spellAlert.suggestion && (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                applySpellFix();
              }}
              className="px-2 py-0.5 rounded-md bg-[#0F766E] hover:bg-[#115E59] text-white text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              {isVi ? `Sửa → ${spellAlert.suggestion}` : `Fix → ${spellAlert.suggestion}`}
            </button>
          )}
          <button
            type="button"
            onClick={dismissSpellAlert}
            className="p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
            aria-label="Dismiss"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 3. Compact Quick-Switch Menu (opened via Right-Click or Chevron) */}
      {quickMenuOpen && !drawerOpen && (
        <div className="pointer-events-auto w-[256px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-2.5 space-y-2.5">
          <div className="flex items-center justify-between pb-1.5 border-b border-slate-100 dark:border-slate-800">
            <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
              {isVi ? 'Chuyển nhanh NétViệt' : 'NétViệt Quick Menu'}
            </span>
            <span className="text-[10px] font-mono text-slate-400">Ctrl+Shift · Alt+Z</span>
          </div>

          {/* Input method */}
          <div className="space-y-1">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {isVi ? 'Kiểu gõ' : 'Input Method'}
            </div>
            <div className="grid grid-cols-2 gap-1">
              {METHOD_OPTIONS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => updateConfig({ inputMethod: m.id })}
                  className={`px-2 py-1 rounded-md text-xs font-medium text-left transition-colors ${
                    config.inputMethod === m.id
                      ? 'bg-[#0F766E] text-white'
                      : 'bg-[#F6F8FA] dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Charset */}
          <div className="space-y-1">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {isVi ? 'Bảng mã' : 'Charset'}
            </div>
            <select
              value={config.charset}
              onChange={(e) => updateConfig({ charset: e.target.value as NetVietCharset })}
              className="w-full px-2 py-1 rounded-md text-xs bg-[#F6F8FA] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0F766E]"
            >
              {CHARSET_OPTIONS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          {/* Quick Smart Toggles */}
          <div className="space-y-1 pt-1 border-t border-slate-100 dark:border-slate-800">
            {(
              [
                {
                  key: 'spellCheck',
                  vi: 'Kiểm tra chính tả',
                  en: 'Spell Check',
                },
                {
                  key: 'autoRestoreEnglish',
                  vi: 'Khôi phục từ tiếng Anh',
                  en: 'Auto-Restore English',
                },
                {
                  key: 'macrosEnabled',
                  vi: 'Gõ tắt văn phòng',
                  en: 'Office Macros',
                },
                {
                  key: 'memoryEnabled',
                  vi: 'Nhớ từ & gợi ý Tab',
                  en: 'Word Memory & Tab',
                },
              ] as const
            ).map((item) => {
              const active = config[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => updateConfig({ [item.key]: !active })}
                  className="w-full flex items-center justify-between px-2 py-1 rounded-md hover:bg-[#F6F8FA] dark:hover:bg-slate-800 text-xs text-slate-700 dark:text-slate-200"
                >
                  <span>{isVi ? item.vi : item.en}</span>
                  <span
                    className={`w-7 h-4 rounded-full p-0.5 transition-colors flex items-center ${
                      active ? 'bg-[#0F766E] justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
                    }`}
                  >
                    <span className="w-3 h-3 rounded-full bg-white shadow-xs" />
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              setQuickMenuOpen(false);
              setDrawerOpen(true);
            }}
            className="w-full py-1.5 rounded-md bg-[#F6F8FA] dark:bg-slate-800 hover:bg-slate-200/70 dark:hover:bg-slate-700 text-xs font-semibold text-[#0F766E] dark:text-teal-400 transition-colors"
          >
            {isVi ? 'Mở bảng cấu hình chi tiết →' : 'Open Full Settings →'}
          </button>
        </div>
      )}

      {/* 4. Compact Configuration Drawer / Popover (~288px sleek panel, collapsed by default) */}
      {drawerOpen && (
        <div className="pointer-events-auto w-[292px] sm:w-[308px] max-h-[76vh] flex flex-col rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-3 py-2.5 bg-[#F6F8FA] dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-6 h-6 rounded-md bg-[#0F766E] text-white flex items-center justify-center shrink-0">
                <Keyboard className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white leading-tight truncate">
                  NétViệt IME
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight truncate">
                  {isVi ? 'Bộ gõ tiếng Việt thuần client' : 'Client-side Vietnamese IME'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => updateConfig({ uiLang: isVi ? 'en' : 'vi' })}
                className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[10px] font-mono font-semibold text-slate-600 dark:text-slate-300 hover:border-[#0F766E]"
                title={isVi ? 'Đổi ngôn ngữ giao diện' : 'Switch panel language'}
              >
                {isVi ? 'VI' : 'EN'}
              </button>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800"
                aria-label="Close"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* 4 Compact Tabs */}
          <div className="grid grid-cols-4 gap-0.5 p-1 bg-[#F6F8FA] dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 shrink-0">
            {(
              [
                { id: 'typing', icon: SlidersHorizontal, vi: 'Cấu hình', en: 'Typing' },
                { id: 'memory', icon: BookOpen, vi: 'Từ hay dùng', en: 'Memory' },
                { id: 'macros', icon: Zap, vi: 'Gõ tắt', en: 'Macros' },
                { id: 'convert', icon: ArrowLeftRight, vi: 'Chuyển mã', en: 'Convert' },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-lg text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white dark:bg-slate-900 text-[#0F766E] dark:text-teal-400 shadow-2xs border border-slate-200/80 dark:border-slate-800'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="truncate max-w-full">{isVi ? tab.vi : tab.en}</span>
                </button>
              );
            })}
          </div>

          {/* Drawer Body */}
          <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
            {/* TAB 1: CẤU HÌNH GÕ */}
            {activeTab === 'typing' && (
              <>
                <div className="flex items-center justify-between p-2 rounded-lg bg-[#F6F8FA] dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-800">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {isVi ? 'Trạng thái bộ gõ' : 'IME Status'}
                    </div>
                    <div className="text-[10.5px] text-slate-500 dark:text-slate-400 font-mono">
                      Ctrl+Shift / Alt+Z
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={toggleEnabled}
                    className={`px-3 py-1 rounded-md font-bold text-xs transition-colors ${
                      config.enabled
                        ? 'bg-[#0F766E] text-white'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {config.enabled ? (isVi ? 'Tiếng Việt (VI)' : 'Vietnamese (VI)') : 'English (EN)'}
                  </button>
                </div>

                {/* Kiểu gõ */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {isVi ? 'Kiểu gõ tiếng Việt' : 'Input Method'}
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {METHOD_OPTIONS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => updateConfig({ inputMethod: m.id })}
                        className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold text-left transition-colors ${
                          config.inputMethod === m.id
                            ? 'border-[#0F766E] bg-[#0F766E] text-white'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Bảng mã */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {isVi ? 'Bảng mã đầu ra' : 'Output Charset'}
                  </label>
                  <select
                    value={config.charset}
                    onChange={(e) => updateConfig({ charset: e.target.value as NetVietCharset })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0F766E]"
                  >
                    {CHARSET_OPTIONS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Quy tắc đặt dấu */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {isVi ? 'Quy tắc đặt dấu thanh' : 'Tone Placement Rule'}
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateConfig({ toneStyle: 'modern' })}
                      className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors ${
                        config.toneStyle === 'modern'
                          ? 'border-[#0F766E] bg-teal-50 dark:bg-teal-950/60 text-[#0F766E] dark:text-teal-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {isVi ? 'Kiểu mới (oà, uý)' : 'Modern (oà, uý)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateConfig({ toneStyle: 'traditional' })}
                      className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors ${
                        config.toneStyle === 'traditional'
                          ? 'border-[#0F766E] bg-teal-50 dark:bg-teal-950/60 text-[#0F766E] dark:text-teal-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {isVi ? 'Truyền thống (òa, úy)' : 'Classic (òa, úy)'}
                    </button>
                  </div>
                </div>

                {/* Smart switches */}
                <div className="space-y-1 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {(
                    [
                      {
                        key: 'spellCheck',
                        vi: 'Kiểm tra chính tả tiếng Việt',
                        en: 'Vietnamese Spell Check',
                      },
                      {
                        key: 'autoRestoreEnglish',
                        vi: 'Tự khôi phục phím từ tiếng Anh',
                        en: 'Auto-restore English words',
                      },
                      {
                        key: 'macrosEnabled',
                        vi: 'Bật gõ tắt văn phòng',
                        en: 'Enable Office Shorthands',
                      },
                      {
                        key: 'autoAccentEnabled',
                        vi: 'Tự thêm dấu từ phổ biến (camon→cảm ơn)',
                        en: 'Auto-accent common words',
                      },
                      {
                        key: 'memoryEnabled',
                        vi: 'Nhớ từ hay dùng & gợi ý phím Tab',
                        en: 'Word memory & Tab complete',
                      },
                    ] as const
                  ).map((sw) => {
                    const checked = config[sw.key];
                    return (
                      <button
                        key={sw.key}
                        type="button"
                        onClick={() => updateConfig({ [sw.key]: !checked })}
                        className="w-full flex items-center justify-between gap-2 py-1.5 px-1.5 rounded-lg hover:bg-[#F6F8FA] dark:hover:bg-slate-800/70 text-left"
                      >
                        <span className="text-[11.5px] text-slate-700 dark:text-slate-200 leading-snug">
                          {isVi ? sw.vi : sw.en}
                        </span>
                        <span
                          className={`w-8 h-4.5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                            checked
                              ? 'bg-[#0F766E] justify-end'
                              : 'bg-slate-300 dark:bg-slate-700 justify-start'
                          }`}
                        >
                          <span className="w-3.5 h-3.5 rounded-full bg-white shadow-xs" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {/* TAB 2: TỪ HAY DÙNG (MEMORY & PINNED PHRASES) */}
            {activeTab === 'memory' && (
              <div className="space-y-2.5">
                <form onSubmit={handleAddPinned} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newPinnedPhrase}
                    onChange={(e) => setNewPinnedPhrase(e.target.value)}
                    placeholder={
                      isVi ? 'Ghim cụm từ mẫu (chữ ký, lời chào)...' : 'Pin greeting or signature...'
                    }
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0F766E]"
                  />
                  <button
                    type="submit"
                    className="p-1.5 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white shrink-0"
                    title={isVi ? 'Ghim cụm từ' : 'Pin phrase'}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </form>

                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={memorySearch}
                    onChange={(e) => setMemorySearch(e.target.value)}
                    placeholder={isVi ? 'Lọc từ đã nhớ...' : 'Filter memory...'}
                    className="flex-1 min-w-0 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#0F766E]"
                  />
                  <span className="text-[10.5px] font-mono tabular-nums text-slate-400 shrink-0">
                    {memory.length}/{MAX_MEMORY_ITEMS}
                  </span>
                  <button
                    type="button"
                    onClick={clearUnpinnedMemory}
                    className="text-[10.5px] text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 whitespace-nowrap shrink-0"
                    title={isVi ? 'Xóa các từ học tự động (giữ mục đã ghim)' : 'Clear unpinned'}
                  >
                    {isVi ? 'Dọn nhẹ' : 'Prune'}
                  </button>
                </div>

                {sortedMemory.length === 0 ? (
                  <div className="py-6 text-center text-[11px] text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                    {isVi
                      ? 'Chưa có từ nào. Gõ tiếng Việt để NétViệt tự học hoặc ghim câu mẫu phía trên.'
                      : 'No phrases yet. Type Vietnamese or pin a phrase above.'}
                  </div>
                ) : (
                  <div className="space-y-1 max-h-[260px] overflow-y-auto pr-0.5">
                    {sortedMemory.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg border border-slate-100 dark:border-slate-800 bg-[#F6F8FA]/70 dark:bg-slate-800/40 hover:border-teal-300 dark:hover:border-teal-800 transition-colors"
                      >
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            insertPhraseIntoActive(item.phrase);
                          }}
                          className="flex-1 min-w-0 text-left text-xs font-medium text-slate-800 dark:text-slate-100 truncate hover:text-[#0F766E] dark:hover:text-teal-400"
                          title={isVi ? 'Nhấn để chèn vào ô đang soạn' : 'Click to insert'}
                        >
                          {item.phrase}
                        </button>
                        <span className="text-[10px] font-mono tabular-nums text-slate-400 shrink-0">
                          ×{item.count}
                        </span>
                        <button
                          type="button"
                          onClick={() => togglePinMemory(item.id)}
                          className={`p-1 rounded transition-colors shrink-0 ${
                            item.pinned
                              ? 'text-[#0F766E] dark:text-teal-400'
                              : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                          }`}
                          title={item.pinned ? (isVi ? 'Bỏ ghim' : 'Unpin') : (isVi ? 'Ghim' : 'Pin')}
                        >
                          <Pin className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteMemoryItem(item.id)}
                          className="p-1 rounded text-slate-400 hover:text-rose-600 shrink-0"
                          aria-label="Delete"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: BẢNG GÕ TẮT (MACROS) */}
            {activeTab === 'macros' && (
              <div className="space-y-2.5">
                <form onSubmit={handleSaveMacro} className="space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      data-netviet-ignore="true"
                      value={macroTrigger}
                      onChange={(e) => setMacroTrigger(e.target.value)}
                      placeholder={isVi ? 'Từ tắt (vd: cty)' : 'Key (e.g. cty)'}
                      className="w-24 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800 text-xs font-mono text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0F766E]"
                    />
                    <input
                      type="text"
                      value={macroReplacement}
                      onChange={(e) => setMacroReplacement(e.target.value)}
                      placeholder={isVi ? 'Thay bằng...' : 'Expands to...'}
                      className="flex-1 min-w-0 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0F766E]"
                    />
                    <button
                      type="submit"
                      className="px-2 py-1.5 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold shrink-0"
                    >
                      {editingMacroId ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </form>

                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={macroSearch}
                    onChange={(e) => setMacroSearch(e.target.value)}
                    placeholder={isVi ? 'Tìm từ gõ tắt...' : 'Search macros...'}
                    className="flex-1 min-w-0 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#0F766E]"
                  />
                  <button
                    type="button"
                    onClick={resetDefaultMacros}
                    className="inline-flex items-center gap-1 text-[10.5px] text-slate-500 hover:text-[#0F766E] whitespace-nowrap shrink-0"
                    title={isVi ? 'Khôi phục danh sách mặc định' : 'Reset defaults'}
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{isVi ? 'Mặc định' : 'Reset'}</span>
                  </button>
                </div>

                <div className="space-y-1 max-h-[240px] overflow-y-auto pr-0.5">
                  {filteredMacros.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg border border-slate-100 dark:border-slate-800 bg-[#F6F8FA]/70 dark:bg-slate-800/40"
                    >
                      <input
                        type="checkbox"
                        checked={m.enabled}
                        onChange={() => updateMacro(m.id, { enabled: !m.enabled })}
                        className="accent-[#0F766E] rounded shrink-0"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMacroId(m.id);
                          setMacroTrigger(m.trigger);
                          setMacroReplacement(m.replacement);
                        }}
                        className="flex-1 min-w-0 flex items-center gap-1.5 text-left truncate"
                        title={isVi ? 'Nhấn để sửa' : 'Click to edit'}
                      >
                        <span className="font-mono text-[11px] font-bold text-[#0F766E] dark:text-teal-400 shrink-0">
                          {m.trigger}
                        </span>
                        <span className="text-slate-400">→</span>
                        <span
                          className={`text-xs truncate ${
                            m.enabled
                              ? 'text-slate-800 dark:text-slate-100'
                              : 'text-slate-400 line-through'
                          }`}
                        >
                          {m.replacement}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMacro(m.id)}
                        className="p-0.5 rounded text-slate-400 hover:text-rose-600 shrink-0"
                        aria-label="Delete"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="text-[10.5px] text-slate-500 dark:text-slate-400 leading-relaxed pt-1 border-t border-slate-100 dark:border-slate-800 space-y-0.5">
                  <div>
                    {isVi
                      ? 'Giữ viết hoa (Ko → Không) · Tự thêm dấu (camon → cảm ơn).'
                      : 'Preserves case (Ko → Không) · Auto-accents common words.'}
                  </div>
                  <div className="font-mono text-[10px] text-[#0F766E] dark:text-teal-400">
                    {isVi
                      ? 'Gõ tắt động: /ngay · /gio · /ngayvn · /thu · /chuky'
                      : 'Dynamic: /ngay · /gio · /ngayvn · /thu · /chuky'}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: CHUYỂN MÃ & XỬ LÝ VĂN BẢN */}
            {activeTab === 'convert' && (
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5">
                  <select
                    value={convFrom}
                    onChange={(e) => setConvFrom(e.target.value as NetVietCharset)}
                    className="flex-1 min-w-0 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800 text-[11px] font-medium text-slate-800 dark:text-slate-100"
                  >
                    {CHARSET_OPTIONS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.short}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const prevFrom = convFrom;
                      setConvFrom(convTo);
                      setConvTo(prevFrom);
                    }}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0"
                    title={isVi ? 'Đảo chiều chuyển mã' : 'Swap charsets'}
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                  </button>
                  <select
                    value={convTo}
                    onChange={(e) => setConvTo(e.target.value as NetVietCharset)}
                    className="flex-1 min-w-0 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800 text-[11px] font-medium text-slate-800 dark:text-slate-100"
                  >
                    {CHARSET_OPTIONS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.short}
                      </option>
                    ))}
                  </select>
                </div>

                <textarea
                  rows={4}
                  value={convText}
                  onChange={(e) => setConvText(e.target.value)}
                  placeholder={
                    isVi
                      ? 'Dán văn bản TCVN3, VNI, Unicode hoặc VIQR vào đây...'
                      : 'Paste TCVN3, VNI, Unicode, or VIQR text here...'
                  }
                  className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100 resize-none focus:outline-none focus:border-[#0F766E]"
                />

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleConvertNow}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{isVi ? 'Chuyển mã' : 'Convert'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleStripAccents}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium whitespace-nowrap"
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    <span>{isVi ? 'Bỏ dấu' : 'Strip'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyConv}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 shrink-0"
                    title={isVi ? 'Sao chép kết quả' : 'Copy result'}
                  >
                    {copiedConv ? (
                      <Check className="w-3.5 h-3.5 text-[#0F766E]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {/* Case conversion buttons */}
                <div className="space-y-1">
                  <div className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
                    {isVi ? 'Đổi kiểu chữ nhanh' : 'Quick Case Transform'}
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {(
                      [
                        { mode: 'upper', vi: 'CHỮ HOA', en: 'UPPER' },
                        { mode: 'lower', vi: 'chữ thường', en: 'lower' },
                        { mode: 'sentence', vi: 'Đầu câu', en: 'Sentence' },
                        { mode: 'title', vi: 'Từng Từ', en: 'Title' },
                      ] as const
                    ).map((c) => (
                      <button
                        key={c.mode}
                        type="button"
                        onClick={() => handleCaseTransform(c.mode)}
                        className="px-1.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800 hover:border-[#0F766E] text-[10.5px] font-medium text-slate-700 dark:text-slate-200 truncate"
                      >
                        {isVi ? c.vi : c.en}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. Auto-Hide & Translucent Floating Bottom Taskbar Dock */}
      {!isDockExpanded ? (
        <button
          type="button"
          onClick={() => {
            pulseActivity();
            toggleEnabled();
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            pulseActivity();
            setDrawerOpen(false);
            setQuickMenuOpen(true);
          }}
          className={`pointer-events-auto h-7 px-2 rounded-md border text-[11px] font-bold tracking-wide backdrop-blur-sm transition-all duration-300 ${
            isEditingFocused
              ? 'opacity-35 hover:opacity-100'
              : 'opacity-20 hover:opacity-100 translate-y-0.5 hover:translate-y-0'
          } ${
            config.enabled
              ? 'bg-[#0F766E]/90 border-[#0F766E] text-white shadow-xs'
              : 'bg-white/80 dark:bg-slate-900/80 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
          }`}
          title={
            isVi
              ? 'NétViệt đang chạy ngầm · Rê chuột để hiện, nhấn đổi VI/EN (Ctrl+Shift / Alt+Z)'
              : 'NétViệt active · Hover to expand, click to toggle VI/EN (Ctrl+Shift / Alt+Z)'
          }
        >
          {config.enabled ? 'VI' : 'EN'}
        </button>
      ) : (
        <div
          className={`pointer-events-auto h-9 inline-flex items-center gap-1 pl-1 pr-1.5 rounded-lg bg-white/90 dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-700/90 shadow-md backdrop-blur-md transition-all duration-200 ${
            isInteracting ? 'opacity-100' : 'opacity-70 hover:opacity-100'
          }`}
          onContextMenu={(e) => {
            e.preventDefault();
            setDrawerOpen(false);
            setQuickMenuOpen((v) => !v);
          }}
        >
          {/* Left-click toggles VI/EN, Right-click opens Quick Menu */}
          <button
            type="button"
            onClick={toggleEnabled}
            className={`h-7 px-2.5 rounded-md text-xs font-extrabold tracking-wide transition-colors whitespace-nowrap shrink-0 ${
              config.enabled
                ? 'bg-[#0F766E] hover:bg-[#115E59] text-white'
                : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300'
            }`}
            title={
              isVi
                ? 'Nhấn để đổi VI / EN (Ctrl+Shift hoặc Alt+Z) · Chuột phải mở menu nhanh'
                : 'Click to toggle VI / EN (Ctrl+Shift or Alt+Z) · Right-click for quick menu'
            }
          >
            {config.enabled ? 'VI' : 'EN'}
          </button>

          {/* Brand & compact active method / charset indicator */}
          <button
            type="button"
            onClick={() => {
              setDrawerOpen(false);
              setQuickMenuOpen((v) => !v);
            }}
            className="h-7 px-1.5 rounded-md inline-flex items-center gap-1.5 hover:bg-[#F6F8FA] dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            title={isVi ? 'Menu nhanh kiểu gõ & bảng mã' : 'Quick input method & charset menu'}
          >
            <span className="text-xs font-bold text-slate-800 dark:text-slate-100">NétViệt</span>
            <span className="text-[10.5px] font-mono text-slate-500 dark:text-slate-400 hidden sm:inline">
              {currentMethodMeta.short}
              {config.charset !== 'unicode' ? ` · ${currentCharsetMeta.short}` : ''}
            </span>
            <ChevronUp
              className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                quickMenuOpen ? 'rotate-180 text-[#0F766E]' : ''
              }`}
            />
          </button>

          <div className="w-px h-4 bg-slate-200 dark:bg-slate-700 shrink-0" />

          {/* Expand/Collapse compact NétViệt configuration drawer */}
          <button
            type="button"
            onClick={() => {
              setQuickMenuOpen(false);
              setDrawerOpen((v) => !v);
            }}
            className={`h-7 w-7 rounded-md inline-flex items-center justify-center transition-colors shrink-0 ${
              drawerOpen
                ? 'bg-teal-50 dark:bg-teal-950/70 text-[#0F766E] dark:text-teal-400'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-[#F6F8FA] dark:hover:bg-slate-800'
            }`}
            title={isVi ? 'Mở / Thu gọn bảng cấu hình NétViệt' : 'Toggle NétViệt settings panel'}
            aria-label="Toggle NétViệt Settings"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
