export type VoiceCommandCategory = 'ai-core' | 'operations' | 'security' | 'workspace';

export type VoiceCommandActionId =
  | 'open-hydra'
  | 'open-unified-ai'
  | 'open-command'
  | 'open-evolution'
  | 'open-ml-studio'
  | 'open-gemini-super-intel'
  | 'open-hyper-ml-core'
  | 'open-meta-core-build-one'
  | 'open-diagnostics'
  | 'open-tactical-grid'
  | 'open-radar'
  | 'open-voice-override'
  | 'open-override-logs'
  | 'open-comms'
  | 'open-youtube'
  | 'open-laview'
  | 'open-voice-hub'
  | 'open-badge'
  | 'open-kill-switch'
  | 'toggle-strobe'
  | 'save-build'
  | 'verify-commander'
  | 'open-recipes'
  | 'open-planner'
  | 'open-grocery'
  | 'open-ai-chef'
  | 'stop-listening';

export interface VoiceCommandSpec {
  id: VoiceCommandActionId;
  label: string;
  description: string;
  category: VoiceCommandCategory;
  phrases: string[];
  spokenConfirmation: string;
  targetApexTab?: string;
  targetMainTab?: 'enterprise' | 'recipes' | 'planner' | 'grocery' | 'ai-chef';
}

export interface VoiceCommandMatch {
  spec: VoiceCommandSpec;
  matchedPhrase: string;
  normalizedTranscript: string;
  commandText: string;
  usedWakeWord: boolean;
  confidence: string;
}

export interface VoiceCommandLogEntry {
  id: string;
  timestamp: string;
  transcript: string;
  commandMatched: string;
  commandId: VoiceCommandActionId;
  source: 'mic' | 'simulated';
  confidence: string;
}

export const VOICE_COMMAND_EVENT = 'apex-voice-command-dispatch';
export const VOICE_SAVE_BUILD_EVENT = 'apex-voice-save-build';
export const VOICE_COMMAND_STORAGE_KEY = 'apex_voice_command_logs';
export const VOICE_SETTINGS_STORAGE_KEY = 'apex_voice_settings';
export const DEFAULT_WAKE_WORD = 'apex';

export const VOICE_COMMAND_SPECS: readonly VoiceCommandSpec[] = [
  {
    id: 'open-hydra',
    label: 'Open Hydra Fusion Core',
    description: 'Switch to Hydra Multi-Headed × Gemini 4 Hydrogen core engine.',
    category: 'ai-core',
    phrases: ['hydra fusion', 'open hydra', 'hydrogen core', 'launch hydra', 'hydra'],
    spokenConfirmation: 'Opening Hydra Fusion core engine.',
    targetMainTab: 'enterprise',
    targetApexTab: 'hydra-fusion',
  },
  {
    id: 'open-unified-ai',
    label: 'Open Unified AI Singularity',
    description: 'Switch to the multi-developer Unified AI Core panel.',
    category: 'ai-core',
    phrases: ['unified ai', 'multi developer', 'singularity', 'open unified'],
    spokenConfirmation: 'Opening Unified AI Singularity core.',
    targetMainTab: 'enterprise',
    targetApexTab: 'unified-ai',
  },
  {
    id: 'open-command',
    label: 'Open Hyper AI Command',
    description: 'Open Hyper AI Command & Q&A terminal.',
    category: 'ai-core',
    phrases: ['command center', 'ai command', 'open command', 'q and a'],
    spokenConfirmation: 'Opening Hyper AI Command center.',
    targetMainTab: 'enterprise',
    targetApexTab: 'command',
  },
  {
    id: 'open-evolution',
    label: 'Open Evolution Engine',
    description: 'Open the Self-Teaching & Evolution Engine tab.',
    category: 'ai-core',
    phrases: ['evolution engine', 'self evolve', 'open evolution', 'evolution'],
    spokenConfirmation: 'Opening the AI Evolution Engine.',
    targetMainTab: 'enterprise',
    targetApexTab: 'evolution',
  },
  {
    id: 'open-ml-studio',
    label: 'Open ML Intelligence Core',
    description: 'Open the 5-engine Machine Learning Intelligence Core.',
    category: 'ai-core',
    phrases: ['ml intelligence core', 'machine learning intelligence core', 'machine learning studio', 'machine learning', 'ml studio', 'train model'],
    spokenConfirmation: 'Opening Machine Learning Intelligence Core.',
    targetMainTab: 'enterprise',
    targetApexTab: 'ml-studio',
  },
  {
    id: 'open-gemini-super-intel',
    label: 'Open Gemini Super-Intelligence',
    description: 'Open the Gemini Super-Intelligent ML and AI hub.',
    category: 'ai-core',
    phrases: [
      'gemini super intelligence',
      'super intelligent ml',
      'super intelligent ai',
      'gemini super intel',
      'gemini ml',
      'gemini ai',
    ],
    spokenConfirmation: 'Opening Gemini Super-Intelligence hub.',
    targetMainTab: 'enterprise',
    targetApexTab: 'gemini-super-intel',
  },
  {
    id: 'open-hyper-ml-core',
    label: 'Open Hyper-ML Core & Engine',
    description: 'Open the multi-model AutoML tournament and live prediction engine.',
    category: 'ai-core',
    phrases: [
      'hyper ml core',
      'hyper intelligent machine learning',
      'hyper ml engine',
      'open hyper ml',
      'ml tournament',
    ],
    spokenConfirmation: 'Opening Hyper-Intelligent ML Core and Engine.',
    targetMainTab: 'enterprise',
    targetApexTab: 'hyper-ml-core',
  },
  {
    id: 'open-meta-core-build-one',
    label: 'Open Meta Core & Engine Build One',
    description: 'Open the unified Meta Core and Engine Build One combiner hub.',
    category: 'ai-core',
    phrases: [
      'meta core build one',
      'engine build one',
      'meta core',
      'open meta core',
      'build one',
    ],
    spokenConfirmation: 'Opening Meta Core and Engine Build One.',
    targetMainTab: 'enterprise',
    targetApexTab: 'meta-core-build-one',
  },
  {
    id: 'open-diagnostics',
    label: 'Open System Diagnostics',
    description: 'Inspect neural cluster diagnostics and telemetry.',
    category: 'ai-core',
    phrases: ['system diagnostics', 'open diagnostics', 'health check', 'diagnostics'],
    spokenConfirmation: 'Opening system diagnostics.',
    targetMainTab: 'enterprise',
    targetApexTab: 'diagnostics',
  },
  {
    id: 'open-tactical-grid',
    label: 'Open Tactical Grid',
    description: 'Open the interactive tactical grid hub.',
    category: 'operations',
    phrases: ['tactical grid', 'open grid', 'grid hub'],
    spokenConfirmation: 'Opening interactive tactical grid.',
    targetMainTab: 'enterprise',
    targetApexTab: 'tactical-grid',
  },
  {
    id: 'open-radar',
    label: 'Open Tactical Radar',
    description: 'Open the live tactical radar monitor.',
    category: 'operations',
    phrases: ['tactical radar', 'open radar', 'radar'],
    spokenConfirmation: 'Opening tactical radar monitor.',
    targetMainTab: 'enterprise',
    targetApexTab: 'tactical-radar',
  },
  {
    id: 'open-voice-override',
    label: 'Activate Voice Override',
    description: 'Jump to 512-568-4013 Automatic Voice Override shield.',
    category: 'operations',
    phrases: ['activate override', 'system override', 'voice override', 'override'],
    spokenConfirmation: 'Activating voice override control panel.',
    targetMainTab: 'enterprise',
    targetApexTab: 'voice-override',
  },
  {
    id: 'open-override-logs',
    label: 'Open Override Logs',
    description: 'View encrypted call and voice override logs.',
    category: 'operations',
    phrases: ['override logs', 'open logs', 'call logs'],
    spokenConfirmation: 'Opening encrypted override logs.',
    targetMainTab: 'enterprise',
    targetApexTab: 'override-logs',
  },
  {
    id: 'open-comms',
    label: 'Open Secure Comms Hub',
    description: 'Open the Secure Comms Hub.',
    category: 'operations',
    phrases: ['secure comms', 'open comms', 'communications'],
    spokenConfirmation: 'Opening secure communications hub.',
    targetMainTab: 'enterprise',
    targetApexTab: 'comms',
  },
  {
    id: 'open-youtube',
    label: 'Open YouTube Command Hub',
    description: 'Switch to the YouTube Command Hub.',
    category: 'operations',
    phrases: ['open youtube', 'youtube hub', 'youtube'],
    spokenConfirmation: 'Opening YouTube Command Hub.',
    targetMainTab: 'enterprise',
    targetApexTab: 'youtube',
  },
  {
    id: 'open-laview',
    label: 'Open LaView Login',
    description: 'Switch to the LaView camera login and device directory hub.',
    category: 'security',
    phrases: ['laview login', 'open laview', 'la view login', 'la view', 'laview'],
    spokenConfirmation: 'Opening LaView Login hub.',
    targetMainTab: 'enterprise',
    targetApexTab: 'laview',
  },
  {
    id: 'open-voice-hub',
    label: 'Open Voice Command Hub',
    description: 'Open the full Voice Command Passphrase Recognition hub.',
    category: 'ai-core',
    phrases: ['voice command hub', 'voice commands', 'voice hub', 'command hub'],
    spokenConfirmation: 'Opening voice command hub.',
    targetMainTab: 'enterprise',
    targetApexTab: 'voice-commands',
  },
  {
    id: 'open-badge',
    label: 'Show Commander Badge',
    description: 'Open Jon William Brammer’s holographic security badge modal.',
    category: 'security',
    phrases: ['security badge', 'commander badge', 'open badge', 'show badge'],
    spokenConfirmation: 'Opening Commander holographic security badge.',
  },
  {
    id: 'open-kill-switch',
    label: 'Open Master Shutdown Switch',
    description: 'Open the Master Shutdown Switch confirmation dialog.',
    category: 'security',
    phrases: ['master shutdown', 'emergency stop', 'kill switch', 'shutdown'],
    spokenConfirmation: 'Opening Master Shutdown confirmation dialog.',
    targetMainTab: 'enterprise',
  },
  {
    id: 'toggle-strobe',
    label: 'Trigger Lockdown Alert',
    description: 'Open the global lockdown and strobe alert modal.',
    category: 'security',
    phrases: ['lockdown alert', 'strobe alert', 'flash alert', 'strobe'],
    spokenConfirmation: 'Opening global lockdown alert dialog.',
    targetMainTab: 'enterprise',
  },
  {
    id: 'save-build',
    label: 'Save Build Archive',
    description: 'Trigger an encrypted vault snapshot of the current build state.',
    category: 'security',
    phrases: ['save build', 'backup build', 'save archive'],
    spokenConfirmation: 'Saving encrypted build archive.',
  },
  {
    id: 'verify-commander',
    label: 'Verify Commander Identity',
    description: 'Log Commander Jon William Brammer voice passphrase verification.',
    category: 'security',
    phrases: ['commander brammer', 'verify commander', 'brammer verify', 'commander verify'],
    spokenConfirmation: 'Commander Jon William Brammer identity verified.',
  },
  {
    id: 'open-recipes',
    label: 'Open Recipes',
    description: 'Switch main view to Recipes.',
    category: 'workspace',
    phrases: ['open recipes', 'recipes'],
    spokenConfirmation: 'Opening recipes.',
    targetMainTab: 'recipes',
  },
  {
    id: 'open-planner',
    label: 'Open Meal Planner',
    description: 'Switch main view to Meal Planner.',
    category: 'workspace',
    phrases: ['open planner', 'meal planner', 'planner'],
    spokenConfirmation: 'Opening meal planner.',
    targetMainTab: 'planner',
  },
  {
    id: 'open-grocery',
    label: 'Open Grocery List',
    description: 'Switch main view to Grocery List.',
    category: 'workspace',
    phrases: ['grocery list', 'open grocery', 'grocery'],
    spokenConfirmation: 'Opening grocery list.',
    targetMainTab: 'grocery',
  },
  {
    id: 'open-ai-chef',
    label: 'Open AI Chef Assistant',
    description: 'Switch main view to AI Chef Assistant.',
    category: 'workspace',
    phrases: ['ai chef', 'open chef', 'chef assistant'],
    spokenConfirmation: 'Opening AI Chef Assistant.',
    targetMainTab: 'ai-chef',
  },
  {
    id: 'stop-listening',
    label: 'Stop Listening',
    description: 'Disengage hands-free microphone recognition.',
    category: 'security',
    phrases: ['stop listening', 'mic off', 'stand down', 'disable voice'],
    spokenConfirmation: 'Microphone standing down.',
  },
];

export function normalizeSpeechTranscript(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsWholePhrase(haystack: string, phrase: string): boolean {
  if (!haystack || !phrase) return false;
  const re = new RegExp(`(?:^|\\s)${escapeRegex(phrase)}(?:\\s|$)`);
  return re.test(haystack);
}

/**
 * Matches a spoken transcript against registered voice command specs.
 * Prefers longer, more specific phrases first to prevent generic collisions.
 */
export function matchVoiceCommand(
  rawTranscript: string,
  options?: {
    requireWakeWord?: boolean;
    wakeWord?: string;
    reportedConfidence?: number;
  }
): VoiceCommandMatch | null {
  const normalized = normalizeSpeechTranscript(rawTranscript);
  if (!normalized) return null;

  const wakeWord = normalizeSpeechTranscript(options?.wakeWord || DEFAULT_WAKE_WORD) || DEFAULT_WAKE_WORD;
  const wakePrefixRe = new RegExp(`^(?:hey\\s+|ok\\s+)?${escapeRegex(wakeWord)}(?:\\s+|$)`);
  const usedWakeWord = wakePrefixRe.test(normalized);
  const commandText = usedWakeWord ? normalized.replace(wakePrefixRe, '').trim() : normalized;

  if (options?.requireWakeWord && !usedWakeWord) {
    return null;
  }
  if (!commandText) {
    return null;
  }

  let best: { spec: VoiceCommandSpec; phrase: string } | null = null;
  for (const spec of VOICE_COMMAND_SPECS) {
    for (const phrase of spec.phrases) {
      const cleanPhrase = normalizeSpeechTranscript(phrase);
      if (!containsWholePhrase(commandText, cleanPhrase)) continue;
      if (!best || cleanPhrase.length > best.phrase.length) {
        best = { spec, phrase: cleanPhrase };
      }
    }
  }

  if (!best) return null;

  const confidenceNum =
    typeof options?.reportedConfidence === 'number' &&
    Number.isFinite(options.reportedConfidence) &&
    options.reportedConfidence > 0
      ? Math.min(100, Math.round(options.reportedConfidence * 1000) / 10)
      : 98.5;

  return {
    spec: best.spec,
    matchedPhrase: best.phrase,
    normalizedTranscript: normalized,
    commandText,
    usedWakeWord,
    confidence: `${confidenceNum.toFixed(1)}%`,
  };
}

/**
 * Returns true if the same command key fired too recently and should be skipped
 * (prevents duplicate execution across interim + final Web Speech API events).
 */
export function shouldDebounceVoiceMatch(
  lastKey: string | null,
  lastAtMs: number,
  nextKey: string,
  nowMs: number,
  cooldownMs = 1800
): boolean {
  if (!lastKey || lastKey !== nextKey) return false;
  return nowMs - lastAtMs < cooldownMs;
}

export function getVoiceCommandById(id: VoiceCommandActionId): VoiceCommandSpec | undefined {
  return VOICE_COMMAND_SPECS.find((spec) => spec.id === id);
}

export function filterVoiceCommandsByCategory(
  specs: readonly VoiceCommandSpec[],
  category: 'all' | VoiceCommandCategory
): VoiceCommandSpec[] {
  if (category === 'all') return [...specs];
  return specs.filter((spec) => spec.category === category);
}
