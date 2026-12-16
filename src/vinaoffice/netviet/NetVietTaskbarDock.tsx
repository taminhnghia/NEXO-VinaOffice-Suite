import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Bookmark,
  Check,
  ChevronUp,
  Copy,
  Eraser,
  Keyboard,
  Pencil,
  Pin,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  X,
  Zap,
} from 'lucide-react';
import { useNetViet } from './NetVietProvider';
import {
  convertEncoding,
  stripVietnameseDiacritics,
  transformCase,
} from './vietnameseCodec';
import { MAX_MEMORY_ENTRIES } from './smartEngine';
import type {
  CaseTransformMode,
  CharsetMode,
  InputMethod,
  NetVietTabId,
} from './types';

// ── Labels & Metadata ────────────────────────────────────────────────────────

const INPUT_METHODS: Array<{ id: InputMethod; label: string; short: string }> = [
  { id: 'telex', label: 'Telex', short: 'Telex' },
  { id: 'vni', label: 'VNI', short: 'VNI' },
  { id: 'simple-telex', label: 'Simple Telex', short: 'S-Telex' },
  { id: 'viqr', label: 'VIQR', short: 'VIQR' },
];

const CHARSETS: Array<{ id: CharsetMode; label: string; short: string }> = [
  { id: 'unicode-nfc', label: 'Unicode (NFC)', short: 'Unicode' },
  { id: 'tcvn3', label: 'TCVN3 (ABC)', short: 'TCVN3' },
  { id: 'vni-win', label: 'VNI Windows', short: 'VNI Win' },
  { id: 'unicode-nfd', label: 'Unicode tổ hợp (NFD)', short: 'NFD' },
  { id: 'viqr', label: 'VIQR', short: 'VIQR' },
];

const I18N = {
  vi: {
    brand: 'NétViệt',
    subtitle: 'Bộ gõ tiếng Việt',
    tabConfig: 'Cấu hình',
    tabMemory: 'Từ hay dùng',
    tabMacros: 'Gõ tắt',
    tabConverter: 'Chuyển mã',
    inputMethod: 'Kiểu gõ',
    charset: 'Bảng mã',
    toneStyle: 'Quy tắc đặt dấu',
    toneModern: 'Kiểu mới (oà, uý)',
    toneTraditional: 'Truyền thống (òa, úy)',
    spellCheck: 'Kiểm tra chính tả tiếng Việt',
    autoRestoreEn: 'Khôi phục từ tiếng Anh',
    macrosEnabled: 'Bật bảng gõ tắt',
    autoDiacritic: 'Tự thêm dấu gõ tắt (camon → cảm ơn)',
    wordMemory: 'Ghi nhớ từ & gợi ý nhanh (Tab)',
    shortcutHint: 'Đổi nhanh VI / EN: Ctrl + Shift hoặc Alt + Z',
    quickMenuTitle: 'Cài đặt nhanh NétViệt',
    pinPlaceholder: 'Thêm cụm mẫu (vd: Trân trọng kính chào,)',
    pinBtn: 'Ghim',
    clearLearned: 'Xóa từ tự học',
    memoryEmpty: 'Chưa có từ hoặc cụm từ nào được lưu.',
    macroTrigger: 'Từ tắt',
    macroReplacement: 'Thay bằng...',
    macroSearch: 'Lọc từ gõ tắt...',
    resetDefaults: 'Mặc định',
    convFrom: 'Nguồn',
    convTo: 'Đích',
    convInputPlaceholder: 'Dán hoặc nhập văn bản cần chuyển mã...',
    convOutputPlaceholder: 'Kết quả chuyển mã hiển thị tại đây...',
    convAction: 'Chuyển mã',
    stripMarks: 'Bỏ dấu',
    copy: 'Sao chép',
    copied: 'Đã chép',
    fixQuick: 'Sửa nhanh',
    tabHint: 'Tab',
    openSettings: 'Mở cấu hình NétViệt',
    closeSettings: 'Thu gọn NétViệt',
    caseUpper: 'HOA',
    caseLower: 'thường',
    caseSentence: 'Đầu câu',
    caseTitle: 'Từng Từ',
  },
  en: {
    brand: 'NétViệt',
    subtitle: 'Vietnamese IME',
    tabConfig: 'Typing',
    tabMemory: 'Memory',
    tabMacros: 'Macros',
    tabConverter: 'Convert',
    inputMethod: 'Input method',
    charset: 'Encoding',
    toneStyle: 'Tone placement',
    toneModern: 'Modern (oà, uý)',
    toneTraditional: 'Traditional (òa, úy)',
    spellCheck: 'Vietnamese spellcheck',
    autoRestoreEn: 'Auto-restore English words',
    macrosEnabled: 'Enable text macros',
    autoDiacritic: 'Auto-diacritic shorthands (camon → cảm ơn)',
    wordMemory: 'Word memory & Tab autocomplete',
    shortcutHint: 'Toggle VI / EN: Ctrl + Shift or Alt + Z',
    quickMenuTitle: 'NétViệt Quick Menu',
    pinPlaceholder: 'Pin snippet (e.g. Trân trọng kính chào,)',
    pinBtn: 'Pin',
    clearLearned: 'Clear learned',
    memoryEmpty: 'No words or phrases stored yet.',
    macroTrigger: 'Trigger',
    macroReplacement: 'Replacement...',
    macroSearch: 'Filter macros...',
    resetDefaults: 'Defaults',
    convFrom: 'From',
    convTo: 'To',
    convInputPlaceholder: 'Paste or type text to convert...',
    convOutputPlaceholder: 'Converted output appears here...',
    convAction: 'Convert',
    stripMarks: 'Strip marks',
    copy: 'Copy',
    copied: 'Copied',
    fixQuick: 'Quick fix',
    tabHint: 'Tab',
    openSettings: 'Open NétViệt settings',
    closeSettings: 'Collapse NétViệt',
    caseUpper: 'UPPER',
    caseLower: 'lower',
    caseSentence: 'Sentence',
    caseTitle: 'Title',
  },
} as const;

// ── Compact Toggle Row ───────────────────────────────────────────────────────

const ToggleRow: React.FC<{
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}> = ({ label, checked, onChange }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="w-full flex items-center justify-between gap-2.5 py-1.5 text-left group"
  >
    <span className="text-[12px] leading-snug text-slate-700 dark:text-slate-200 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">
      {label}
    </span>
    <span
      className={`relative inline-flex h-[18px] w-8 shrink-0 items-center rounded-full transition-colors ${
        checked ? 'bg-[#0F766E]' : 'bg-slate-300 dark:bg-slate-600'
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
          checked ? 'translate-x-[15px]' : 'translate-x-[2px]'
        }`}
      />
    </span>
  </button>
);

// ── Main Floating Taskbar Dock & Drawer ──────────────────────────────────────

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
    addPinnedPhrase,
    togglePinMemory,
    deleteMemoryEntry,
    clearLearnedMemory,
    suggestions,
    applySuggestion,
    dismissSuggestions,
    activeSpellIssue,
    applySpellFix,
    dismissSpellIssue,
    panelOpen,
    setPanelOpen,
    activeTab,
    setActiveTab,
    lastStatusNote,
  } = useNetViet();

  const t = I18N[config.uiLang];

  // Collapsed faded pill by default so it stays out of the way until clicked
  const [dockExpanded, setDockExpanded] = useState(false);
  // Quick menu popover (opened via right-click on VI/EN or chevron click)
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const dockRef = useRef<HTMLDivElement | null>(null);

  // Memory tab state
  const [newPhrase, setNewPhrase] = useState('');

  // Macros tab state
  const [macroSearch, setMacroSearch] = useState('');
  const [newTrigger, setNewTrigger] = useState('');
  const [newReplacement, setNewReplacement] = useState('');
  const [editingMacroId, setEditingMacroId] = useState<string | null>(null);
  const [editTrigger, setEditTrigger] = useState('');
  const [editReplacement, setEditReplacement] = useState('');

  // Converter tab state
  const [convFrom, setConvFrom] = useState<CharsetMode>('tcvn3');
  const [convTo, setConvTo] = useState<CharsetMode>('unicode-nfc');
  const [convInput, setConvInput] = useState('');
  const [convOutput, setConvOutput] = useState('');
  const [convCopied, setConvCopied] = useState(false);

  // Collapse quick menu & expanded bar back to faded mini state on outside click
  useEffect(() => {
    if (!quickMenuOpen && !dockExpanded) return;
    const onDown = (e: MouseEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) {
        setQuickMenuOpen(false);
        if (!panelOpen) {
          setDockExpanded(false);
        }
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [quickMenuOpen, dockExpanded, panelOpen]);

  const methodShort = useMemo(
    () => INPUT_METHODS.find((m) => m.id === config.inputMethod)?.short ?? 'Telex',
    [config.inputMethod]
  );

  const charsetShort = useMemo(
    () => CHARSETS.find((c) => c.id === config.charset)?.short ?? 'Unicode',
    [config.charset]
  );

  const filteredMacros = useMemo(() => {
    const q = macroSearch.trim().toLocaleLowerCase('vi-VN');
    if (!q) return macros;
    return macros.filter(
      (m) =>
        m.trigger.toLocaleLowerCase('vi-VN').includes(q) ||
        m.replacement.toLocaleLowerCase('vi-VN').includes(q)
    );
  }, [macros, macroSearch]);

  const sortedMemory = useMemo(() => {
    return [...memory].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      if (b.count !== a.count) return b.count - a.count;
      return b.lastUsed - a.lastUsed;
    });
  }, [memory]);

  const handleAddMacro = (e: React.FormEvent) => {
    e.preventDefault();
    if (addMacro(newTrigger, newReplacement)) {
      setNewTrigger('');
      setNewReplacement('');
    }
  };

  const handleSaveMacroEdit = (id: string) => {
    if (!editTrigger.trim() || !editReplacement.trim()) return;
    updateMacro(id, { trigger: editTrigger.trim(), replacement: editReplacement.trim() });
    setEditingMacroId(null);
  };

  const handleAddPinned = (e: React.FormEvent) => {
    e.preventDefault();
    if (addPinnedPhrase(newPhrase)) {
      setNewPhrase('');
    }
  };

  const handleConvert = () => {
    setConvOutput(convertEncoding(convInput, convFrom, convTo));
  };

  const handleStripMarks = () => {
    const src = convOutput || convInput;
    setConvOutput(stripVietnameseDiacritics(src));
  };

  const handleCaseTransform = (mode: CaseTransformMode) => {
    const src = convOutput || convInput;
    setConvOutput(transformCase(src, mode));
  };

  const handleCopyOutput = async () => {
    const text = convOutput || convInput;
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setConvCopied(true);
      window.setTimeout(() => setConvCopied(false), 1600);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const tabs: Array<{ id: NetVietTabId; label: string; icon: React.ReactNode }> = [
    { id: 'config', label: t.tabConfig, icon: <SlidersHorizontal className="w-3.5 h-3.5" /> },
    { id: 'memory', label: t.tabMemory, icon: <Bookmark className="w-3.5 h-3.5" /> },
    { id: 'macros', label: t.tabMacros, icon: <Zap className="w-3.5 h-3.5" /> },
    { id: 'converter', label: t.tabConverter, icon: <ArrowLeftRight className="w-3.5 h-3.5" /> },
  ];

  const isBarVisible = dockExpanded || panelOpen || quickMenuOpen;

  return (
    <div
      ref={dockRef}
      className="fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom,0px))] right-16 sm:right-[166px] lg:bottom-6 lg:right-[172px] z-[85] flex flex-col items-end gap-1.5 select-none pointer-events-none print:hidden"
      style={{ fontFamily: "'Be Vietnam Pro', 'Plus Jakarta Sans', sans-serif" }}
    >
      {/* ── Live Spellcheck Quick-Fix Strip ── */}
      {config.enabled && config.spellCheck && activeSpellIssue && (
        <div className="pointer-events-auto max-w-[330px] flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#FFFFFF] dark:bg-slate-900 border border-amber-300/90 dark:border-amber-700/80 shadow-md text-[12px]">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 truncate">
              <span className="font-semibold text-slate-900 dark:text-white font-mono">
                {activeSpellIssue.word}
              </span>
              <span className="text-slate-500 dark:text-slate-400 truncate">
                {config.uiLang === 'vi' ? activeSpellIssue.reasonVi : activeSpellIssue.reasonEn}
              </span>
            </div>
          </div>
          {activeSpellIssue.suggestion && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={applySpellFix}
              className="px-2 py-0.5 rounded bg-[#0F766E] hover:bg-[#115E59] text-white font-medium text-[11px] whitespace-nowrap shrink-0 transition-colors"
            >
              {t.fixQuick}: {activeSpellIssue.suggestion}
            </button>
          )}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={dismissSpellIssue}
            className="p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 shrink-0"
            aria-label="Dismiss spellcheck"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ── Live Word / Phrase Autocomplete Bar (Max 4, Tab to complete) ── */}
      {config.enabled && config.wordMemoryEnabled && suggestions.length > 0 && (
        <div className="pointer-events-auto flex items-center gap-1 px-2 py-1 rounded-lg bg-[#FFFFFF]/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-700 shadow-md max-w-[92vw] overflow-x-auto">
          <Sparkles className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400 shrink-0 mr-0.5" />
          {suggestions.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applySuggestion(item)}
              className={`flex items-center gap-1.5 px-2 py-0.5 rounded text-[12px] whitespace-nowrap shrink-0 transition-colors ${
                idx === 0
                  ? 'bg-[#0F766E]/10 dark:bg-teal-500/20 text-[#0F766E] dark:text-teal-300 font-medium'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {item.pinned && <Pin className="w-2.5 h-2.5 shrink-0 opacity-75" />}
              <span>{item.text}</span>
              {idx === 0 && (
                <kbd className="text-[10px] font-mono px-1 py-px rounded border border-[#0F766E]/30 dark:border-teal-400/30 text-[#0F766E] dark:text-teal-300">
                  {t.tabHint}
                </kbd>
              )}
            </button>
          ))}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={dismissSuggestions}
            className="p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 shrink-0"
            aria-label="Close suggestions"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* ── Quick Status Feedback Toast (on shortcut toggle / quick fix) ── */}
      {lastStatusNote && !panelOpen && !quickMenuOpen && (
        <div className="pointer-events-none px-2.5 py-1 rounded-md bg-slate-900/90 dark:bg-slate-800 text-white text-[11px] font-medium shadow-md">
          {lastStatusNote}
        </div>
      )}

      {/* ── Quick Context Menu (Right-click VI/EN or Chevron) ── */}
      {quickMenuOpen && !panelOpen && (
        <div className="pointer-events-auto w-[256px] rounded-xl bg-[#FFFFFF] dark:bg-slate-900 border border-slate-200 dark:border-slate-700/90 shadow-xl overflow-hidden text-[12px]">
          <div className="px-3 py-2 bg-[#F6F8FA] dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="font-semibold text-slate-800 dark:text-slate-100 text-[12px]">
              {t.quickMenuTitle}
            </span>
            <button
              type="button"
              onClick={() => setQuickMenuOpen(false)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-2.5 space-y-2.5">
            {/* Input Method Quick Grid */}
            <div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                {t.inputMethod}
              </div>
              <div className="grid grid-cols-2 gap-1">
                {INPUT_METHODS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => updateConfig({ inputMethod: m.id })}
                    className={`px-2 py-1 rounded-md text-[11.5px] font-medium text-left transition-colors whitespace-nowrap ${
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

            {/* Charset Select */}
            <div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                {t.charset}
              </div>
              <select
                value={config.charset}
                onChange={(e) => updateConfig({ charset: e.target.value as CharsetMode })}
                className="w-full h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-[12px] focus:outline-none focus:border-[#0F766E]"
              >
                {CHARSETS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Smart Feature Quick Toggles */}
            <div className="pt-1 border-t border-slate-100 dark:border-slate-800 space-y-0.5">
              <ToggleRow
                label={t.spellCheck}
                checked={config.spellCheck}
                onChange={(v) => updateConfig({ spellCheck: v })}
              />
              <ToggleRow
                label={t.autoRestoreEn}
                checked={config.autoRestoreEnglish}
                onChange={(v) => updateConfig({ autoRestoreEnglish: v })}
              />
              <ToggleRow
                label={t.macrosEnabled}
                checked={config.macrosEnabled}
                onChange={(v) => updateConfig({ macrosEnabled: v })}
              />
              <ToggleRow
                label={t.wordMemory}
                checked={config.wordMemoryEnabled}
                onChange={(v) => updateConfig({ wordMemoryEnabled: v })}
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setQuickMenuOpen(false);
                setPanelOpen(true);
              }}
              className="w-full py-1.5 rounded-md bg-[#F6F8FA] dark:bg-slate-800 hover:bg-slate-200/70 dark:hover:bg-slate-700 text-[#0F766E] dark:text-teal-400 font-medium text-[11.5px] transition-colors"
            >
              {t.openSettings} →
            </button>
          </div>
        </div>
      )}

      {/* ── Collapsible Compact Configuration Drawer ── */}
      {panelOpen && (
        <div className="pointer-events-auto w-[288px] sm:w-[304px] rounded-xl bg-[#FFFFFF] dark:bg-slate-900 border border-slate-200/95 dark:border-slate-700/90 shadow-2xl overflow-hidden flex flex-col max-h-[76vh]">
          {/* Drawer Header */}
          <div className="px-3.5 py-2.5 bg-[#F6F8FA] dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-6 h-6 rounded-md bg-[#0F766E] text-white flex items-center justify-center shrink-0">
                <Keyboard className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-[13px] font-semibold text-slate-900 dark:text-white leading-tight truncate">
                  {t.brand}
                </div>
                <div className="text-[10.5px] text-slate-500 dark:text-slate-400 leading-tight truncate">
                  {t.subtitle} · {config.enabled ? 'VI' : 'EN'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => updateConfig({ uiLang: config.uiLang === 'vi' ? 'en' : 'vi' })}
                className="px-1.5 py-0.5 rounded text-[11px] font-mono font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
                title="Switch UI language"
              >
                {config.uiLang === 'vi' ? 'VI/EN' : 'EN/VI'}
              </button>
              <button
                type="button"
                onClick={() => setPanelOpen(false)}
                className="p-1 rounded text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors"
                aria-label={t.closeSettings}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* 4-Tab Bar */}
          <div className="grid grid-cols-4 border-b border-slate-200 dark:border-slate-800 bg-[#FFFFFF] dark:bg-slate-900 px-1">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium border-b-2 transition-colors whitespace-nowrap ${
                    active
                      ? 'border-[#0F766E] text-[#0F766E] dark:text-teal-400 dark:border-teal-400'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.icon}
                  <span className="truncate max-w-full px-0.5">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Drawer Body */}
          <div className="p-3 overflow-y-auto space-y-3 text-[12px] bg-[#FFFFFF] dark:bg-slate-900">
            {/* ── TAB 1: CONFIG ── */}
            {activeTab === 'config' && (
              <div className="space-y-3">
                {/* Input method */}
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                    {t.inputMethod}
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {INPUT_METHODS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => updateConfig({ inputMethod: m.id })}
                        className={`px-2.5 py-1.5 rounded-lg text-[12px] font-medium border text-left transition-colors whitespace-nowrap ${
                          config.inputMethod === m.id
                            ? 'bg-[#0F766E] border-[#0F766E] text-white'
                            : 'bg-[#F6F8FA] dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Charset */}
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    {t.charset}
                  </label>
                  <select
                    value={config.charset}
                    onChange={(e) => updateConfig({ charset: e.target.value as CharsetMode })}
                    className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-[12px] focus:outline-none focus:border-[#0F766E]"
                  >
                    {CHARSETS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Tone style */}
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                    {t.toneStyle}
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateConfig({ toneStyle: 'modern' })}
                      className={`px-2 py-1.5 rounded-lg text-[11.5px] font-medium border transition-colors whitespace-nowrap ${
                        config.toneStyle === 'modern'
                          ? 'bg-[#0F766E]/10 dark:bg-teal-500/20 border-[#0F766E] text-[#0F766E] dark:text-teal-300'
                          : 'bg-[#F6F8FA] dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {t.toneModern}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateConfig({ toneStyle: 'traditional' })}
                      className={`px-2 py-1.5 rounded-lg text-[11.5px] font-medium border transition-colors whitespace-nowrap ${
                        config.toneStyle === 'traditional'
                          ? 'bg-[#0F766E]/10 dark:bg-teal-500/20 border-[#0F766E] text-[#0F766E] dark:text-teal-300'
                          : 'bg-[#F6F8FA] dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {t.toneTraditional}
                    </button>
                  </div>
                </div>

                {/* Smart switches */}
                <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-0.5">
                  <ToggleRow
                    label={t.spellCheck}
                    checked={config.spellCheck}
                    onChange={(v) => updateConfig({ spellCheck: v })}
                  />
                  <ToggleRow
                    label={t.autoRestoreEn}
                    checked={config.autoRestoreEnglish}
                    onChange={(v) => updateConfig({ autoRestoreEnglish: v })}
                  />
                  <ToggleRow
                    label={t.macrosEnabled}
                    checked={config.macrosEnabled}
                    onChange={(v) => updateConfig({ macrosEnabled: v })}
                  />
                  <ToggleRow
                    label={t.autoDiacritic}
                    checked={config.autoDiacriticMacros}
                    onChange={(v) => updateConfig({ autoDiacriticMacros: v })}
                  />
                  <ToggleRow
                    label={t.wordMemory}
                    checked={config.wordMemoryEnabled}
                    onChange={(v) => updateConfig({ wordMemoryEnabled: v })}
                  />
                </div>

                {/* Shortcut footer hint */}
                <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                  {t.shortcutHint}
                </div>
              </div>
            )}

            {/* ── TAB 2: WORD & PHRASE MEMORY ── */}
            {activeTab === 'memory' && (
              <div className="space-y-2.5">
                <form onSubmit={handleAddPinned} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newPhrase}
                    onChange={(e) => setNewPhrase(e.target.value)}
                    placeholder={t.pinPlaceholder}
                    className="flex-1 min-w-0 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-[12px] focus:outline-none focus:border-[#0F766E]"
                  />
                  <button
                    type="submit"
                    className="h-8 px-2.5 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white font-medium text-[11.5px] flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <Pin className="w-3 h-3" />
                    {t.pinBtn}
                  </button>
                </form>

                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="font-mono tabular-nums">
                    {memory.length} / {MAX_MEMORY_ENTRIES}
                  </span>
                  <button
                    type="button"
                    onClick={clearLearnedMemory}
                    className="text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 transition-colors whitespace-nowrap"
                  >
                    {t.clearLearned}
                  </button>
                </div>

                <div className="max-h-[248px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200/80 dark:border-slate-800 rounded-lg">
                  {sortedMemory.length === 0 ? (
                    <div className="p-4 text-center text-[11.5px] text-slate-400">
                      {t.memoryEmpty}
                    </div>
                  ) : (
                    sortedMemory.map((entry) => (
                      <div
                        key={entry.id}
                        className="px-2.5 py-1.5 flex items-center justify-between gap-2 hover:bg-[#F6F8FA] dark:hover:bg-slate-800/60"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-[12px] text-slate-800 dark:text-slate-100 truncate font-medium">
                            {entry.text}
                          </div>
                          <div className="text-[10.5px] text-slate-400 font-mono tabular-nums">
                            {entry.kind === 'phrase' ? 'Cụm từ' : 'Từ đơn'} · ×{entry.count}
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => togglePinMemory(entry.id)}
                            className={`p-1 rounded transition-colors ${
                              entry.pinned
                                ? 'text-[#0F766E] dark:text-teal-400'
                                : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                            }`}
                            title={entry.pinned ? 'Bỏ ghim' : 'Ghim'}
                          >
                            <Pin className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteMemoryEntry(entry.id)}
                            className="p-1 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                            title="Xóa"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* ── TAB 3: MACROS ── */}
            {activeTab === 'macros' && (
              <div className="space-y-2.5">
                <form onSubmit={handleAddMacro} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    data-netviet-ignore="true"
                    value={newTrigger}
                    onChange={(e) => setNewTrigger(e.target.value)}
                    placeholder={t.macroTrigger}
                    className="w-[74px] shrink-0 h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-mono text-[12px] focus:outline-none focus:border-[#0F766E]"
                  />
                  <input
                    type="text"
                    value={newReplacement}
                    onChange={(e) => setNewReplacement(e.target.value)}
                    placeholder={t.macroReplacement}
                    className="flex-1 min-w-0 h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-[12px] focus:outline-none focus:border-[#0F766E]"
                  />
                  <button
                    type="submit"
                    className="h-8 w-8 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white flex items-center justify-center shrink-0 transition-colors"
                    aria-label="Add macro"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </form>

                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    data-netviet-ignore="true"
                    value={macroSearch}
                    onChange={(e) => setMacroSearch(e.target.value)}
                    placeholder={t.macroSearch}
                    className="flex-1 min-w-0 h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800 text-[11.5px] text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#0F766E]"
                  />
                  <button
                    type="button"
                    onClick={resetDefaultMacros}
                    className="h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    {t.resetDefaults}
                  </button>
                </div>

                <div className="max-h-[228px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200/80 dark:border-slate-800 rounded-lg">
                  {filteredMacros.map((m) => (
                    <div
                      key={m.id}
                      className="px-2.5 py-1.5 hover:bg-[#F6F8FA] dark:hover:bg-slate-800/60"
                    >
                      {editingMacroId === m.id ? (
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            data-netviet-ignore="true"
                            value={editTrigger}
                            onChange={(e) => setEditTrigger(e.target.value)}
                            className="w-16 h-6 px-1.5 rounded border border-[#0F766E] bg-white dark:bg-slate-900 font-mono text-[11.5px]"
                          />
                          <input
                            type="text"
                            value={editReplacement}
                            onChange={(e) => setEditReplacement(e.target.value)}
                            className="flex-1 min-w-0 h-6 px-1.5 rounded border border-[#0F766E] bg-white dark:bg-slate-900 text-[11.5px]"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveMacroEdit(m.id)}
                            className="p-1 text-[#0F766E] hover:bg-teal-50 dark:hover:bg-teal-900/40 rounded"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingMacroId(null)}
                            className="p-1 text-slate-400 hover:text-slate-600 rounded"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <label className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={m.enabled}
                              onChange={(e) => updateMacro(m.id, { enabled: e.target.checked })}
                              className="rounded border-slate-300 text-[#0F766E] focus:ring-[#0F766E] accent-[#0F766E]"
                            />
                            <span
                              className={`font-mono font-semibold text-[11.5px] shrink-0 ${
                                m.enabled ? 'text-[#0F766E] dark:text-teal-400' : 'text-slate-400 line-through'
                              }`}
                            >
                              {m.trigger}
                            </span>
                            <span className="text-slate-400 text-[11px] shrink-0">→</span>
                            <span
                              className={`text-[12px] truncate ${
                                m.enabled ? 'text-slate-800 dark:text-slate-100' : 'text-slate-400'
                              }`}
                            >
                              {m.replacement}
                            </span>
                          </label>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMacroId(m.id);
                                setEditTrigger(m.trigger);
                                setEditReplacement(m.replacement);
                              }}
                              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
                              title="Sửa"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteMacro(m.id)}
                              className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded"
                              title="Xóa"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ── TAB 4: ENCODING CONVERTER & CASE TOOLS ── */}
            {activeTab === 'converter' && (
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5">
                  <select
                    value={convFrom}
                    onChange={(e) => setConvFrom(e.target.value as CharsetMode)}
                    aria-label={t.convFrom}
                    className="flex-1 min-w-0 h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800 text-[11.5px] text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0F766E]"
                  >
                    {CHARSETS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.short}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      setConvFrom(convTo);
                      setConvTo(convFrom);
                    }}
                    className="h-7 w-7 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0"
                    title="Đảo chiều bảng mã"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                  </button>
                  <select
                    value={convTo}
                    onChange={(e) => setConvTo(e.target.value as CharsetMode)}
                    aria-label={t.convTo}
                    className="flex-1 min-w-0 h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800 text-[11.5px] text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0F766E]"
                  >
                    {CHARSETS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.short}
                      </option>
                    ))}
                  </select>
                </div>

                <textarea
                  rows={3}
                  data-netviet-ignore="true"
                  value={convInput}
                  onChange={(e) => setConvInput(e.target.value)}
                  placeholder={t.convInputPlaceholder}
                  className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800 text-[12px] text-slate-800 dark:text-slate-100 resize-none focus:outline-none focus:border-[#0F766E]"
                />

                {/* Primary Convert & Strip Marks actions */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleConvert}
                    className="flex-1 h-7 px-2.5 rounded-md bg-[#0F766E] hover:bg-[#115E59] text-white font-medium text-[11.5px] whitespace-nowrap transition-colors"
                  >
                    {t.convAction}
                  </button>
                  <button
                    type="button"
                    onClick={handleStripMarks}
                    className="h-7 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11.5px] flex items-center gap-1 whitespace-nowrap"
                  >
                    <Eraser className="w-3 h-3" />
                    {t.stripMarks}
                  </button>
                </div>

                {/* Case Transform Row */}
                <div className="grid grid-cols-4 gap-1">
                  {(
                    [
                      ['upper', t.caseUpper],
                      ['lower', t.caseLower],
                      ['sentence', t.caseSentence],
                      ['title', t.caseTitle],
                    ] as Array<[CaseTransformMode, string]>
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => handleCaseTransform(mode)}
                      className="h-6 px-1 rounded border border-slate-200 dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800 hover:border-[#0F766E] text-[10.5px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap transition-colors"
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Output box */}
                <div className="relative">
                  <textarea
                    rows={3}
                    readOnly
                    value={convOutput}
                    placeholder={t.convOutputPlaceholder}
                    className="w-full p-2 pr-16 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-[12px] text-slate-800 dark:text-slate-100 resize-none focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopyOutput}
                    disabled={!convOutput && !convInput}
                    className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded bg-[#F6F8FA] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-[#0F766E] text-[10.5px] font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1 disabled:opacity-40 whitespace-nowrap"
                  >
                    {convCopied ? (
                      <>
                        <Check className="w-3 h-3 text-[#0F766E]" />
                        {t.copied}
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        {t.copy}
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Softly Faded Idle Trigger OR Expanded Ultra-Slim Taskbar (h-9) ── */}
      {!isBarVisible ? (
        <button
          type="button"
          onClick={() => setDockExpanded(true)}
          onContextMenu={(e) => {
            e.preventDefault();
            setDockExpanded(true);
            setPanelOpen(false);
            setQuickMenuOpen(true);
          }}
          title={`${t.brand} (${config.enabled ? 'VI' : 'EN'} · ${methodShort}) — ${t.shortcutHint}`}
          aria-label={t.openSettings}
          className="pointer-events-auto h-9 px-2.5 flex items-center gap-1.5 rounded-full bg-[#FFFFFF]/80 dark:bg-slate-900/75 backdrop-blur-md border border-slate-200/80 dark:border-slate-700/80 shadow-sm opacity-35 hover:opacity-100 focus-visible:opacity-100 transition-all duration-200 cursor-pointer whitespace-nowrap shrink-0"
        >
          <span
            className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-mono font-bold ${
              config.enabled
                ? 'bg-[#0F766E] text-white'
                : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            {config.enabled ? 'VI' : 'EN'}
          </span>
          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 hidden sm:inline">
            {t.brand}
          </span>
        </button>
      ) : (
        <div className="pointer-events-auto h-9 flex items-center rounded-lg bg-[#FFFFFF]/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/95 dark:border-slate-700/90 shadow-lg overflow-hidden">
          {/* VI / EN Quick Toggle (Left-click toggle, Right-click quick menu) */}
          <button
            type="button"
            onClick={toggleEnabled}
            onContextMenu={(e) => {
              e.preventDefault();
              setPanelOpen(false);
              setQuickMenuOpen((prev) => !prev);
            }}
            title={`${t.brand} — ${t.shortcutHint}`}
            className={`h-full px-2.5 flex items-center gap-1.5 font-semibold text-[12px] tracking-wide transition-colors whitespace-nowrap shrink-0 ${
              config.enabled
                ? 'bg-[#0F766E] hover:bg-[#115E59] text-white'
                : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Type className="w-3.5 h-3.5 shrink-0" />
            <span className="font-mono">{config.enabled ? 'VI' : 'EN'}</span>
          </button>

          {/* Compact Status Readout + Quick Menu Trigger */}
          <button
            type="button"
            onClick={() => {
              setPanelOpen(false);
              setQuickMenuOpen((prev) => !prev);
            }}
            className="h-full px-2.5 flex items-center gap-1.5 text-[11.5px] text-slate-700 dark:text-slate-200 hover:bg-[#F6F8FA] dark:hover:bg-slate-800/80 transition-colors whitespace-nowrap shrink-0"
            title={t.quickMenuTitle}
          >
            <span className="font-semibold text-slate-900 dark:text-white hidden sm:inline">
              {t.brand}
            </span>
            <span className="text-slate-300 dark:text-slate-600 hidden sm:inline">·</span>
            <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
              {methodShort}
            </span>
            <span className="text-slate-300 dark:text-slate-600 hidden md:inline">·</span>
            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 hidden md:inline">
              {charsetShort}
            </span>
            <ChevronUp
              className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                quickMenuOpen ? 'rotate-180 text-[#0F766E]' : ''
              }`}
            />
          </button>

          {/* Divider */}
          <div className="w-px h-5 bg-slate-200 dark:bg-slate-700/80 shrink-0" />

          {/* Expand / Collapse Config Drawer Button */}
          <button
            type="button"
            onClick={() => {
              setQuickMenuOpen(false);
              setPanelOpen((prev) => !prev);
            }}
            title={panelOpen ? t.closeSettings : t.openSettings}
            aria-label={panelOpen ? t.closeSettings : t.openSettings}
            className={`h-full px-2.5 flex items-center justify-center transition-colors shrink-0 ${
              panelOpen
                ? 'bg-[#0F766E]/10 dark:bg-teal-500/20 text-[#0F766E] dark:text-teal-300'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-[#F6F8FA] dark:hover:bg-slate-800/80'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>

          {/* Collapse back to softly faded pill */}
          <button
            type="button"
            onClick={() => {
              setPanelOpen(false);
              setQuickMenuOpen(false);
              setDockExpanded(false);
            }}
            title={t.closeSettings}
            aria-label={t.closeSettings}
            className="h-full px-2 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-[#F6F8FA] dark:hover:bg-slate-800/80 transition-colors shrink-0 border-l border-slate-100 dark:border-slate-800"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
