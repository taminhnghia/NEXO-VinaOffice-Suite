export type InputMethod = 'telex' | 'vni' | 'simple-telex' | 'viqr';

export type CharsetMode =
  | 'unicode-nfc'
  | 'tcvn3'
  | 'vni-win'
  | 'unicode-nfd'
  | 'viqr';

export type ToneStyle = 'modern' | 'traditional';

export type UiLang = 'vi' | 'en';

export type NetVietTabId = 'config' | 'memory' | 'macros' | 'converter';

export type CaseTransformMode = 'upper' | 'lower' | 'sentence' | 'title';

export interface NetVietConfig {
  enabled: boolean;
  inputMethod: InputMethod;
  charset: CharsetMode;
  toneStyle: ToneStyle;
  spellCheck: boolean;
  autoRestoreEnglish: boolean;
  macrosEnabled: boolean;
  autoDiacriticMacros: boolean;
  wordMemoryEnabled: boolean;
  uiLang: UiLang;
}

export interface MacroItem {
  id: string;
  trigger: string;
  replacement: string;
  enabled: boolean;
  isDefault?: boolean;
}

export interface MemoryEntry {
  id: string;
  text: string;
  kind: 'word' | 'phrase';
  count: number;
  pinned: boolean;
  lastUsed: number;
}

export interface SpellIssue {
  word: string;
  reasonVi: string;
  reasonEn: string;
  suggestion?: string;
}

export interface SuggestionItem {
  id: string;
  text: string;
  kind: 'word' | 'phrase';
  pinned: boolean;
  count: number;
  /** Number of trailing characters to replace when applying this suggestion */
  replaceMode: 'current-word' | 'prev-and-current';
}
