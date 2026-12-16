export { NetVietProvider, useNetViet, DEFAULT_NETVIET_CONFIG } from './NetVietProvider';
export { NetVietTaskbarDock } from './NetVietTaskbarDock';
export { processVietnameseKey, typeSequence, normalizeWordTonePosition } from './imeEngine';
export {
  convertEncoding,
  stripVietnameseDiacritics,
  transformCase,
  applyCasePattern,
  toUnicodeNfc,
  fromUnicodeNfc,
} from './vietnameseCodec';
export {
  validateVietnameseSyllable,
  shouldAutoRestoreEnglish,
  resolveMacroExpansion,
  learnWordOrPhrase,
  getMemorySuggestions,
  DEFAULT_MACROS,
  DEFAULT_MEMORY_ENTRIES,
  AUTO_DIACRITIC_SHORTHANDS,
} from './smartEngine';
export type {
  InputMethod,
  CharsetMode,
  ToneStyle,
  UiLang,
  NetVietTabId,
  CaseTransformMode,
  NetVietConfig,
  MacroItem,
  MemoryEntry,
  SpellIssue,
  SuggestionItem,
} from './types';
