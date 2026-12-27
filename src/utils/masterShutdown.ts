import {
  CERTIFIED_DISPATCH_UPDATED_EVENT,
  CERTIFIED_EVENTS_STORAGE_KEY,
  PHONE_POWER_FLUSH_STORAGE_KEY,
} from './certifiedLineIntegration.ts';
import {
  QUANTUM_LOGS_STORAGE_KEY,
  QUANTUM_SLOTS_STORAGE_KEY,
  createDefaultQuantumSlots,
} from './quantumRotationMatrix.ts';
import {
  DEFAULT_SIGNAL_CHANNELS,
  SIGNAL_CHANNELS_STORAGE_KEY,
  SIGNAL_PACKETS_STORAGE_KEY,
  SIGNAL_UPDATED_EVENT,
} from './signalProtocol.ts';
import { SOCIAL_RECORDS_STORAGE_KEY } from './socialEncryption.ts';
import { CALL_LOGS_STORAGE_KEY, CALL_LOGS_UPDATED_EVENT } from './voiceOverride.ts';
import {
  VPN_HOP_HISTORY_STORAGE_KEY,
  VPN_TUNNEL_STATE_STORAGE_KEY,
  VPN_UPDATED_EVENT,
  createInitialVpnState,
} from './fortressVpn.ts';
import {
  MASTER_OVERRIDE_CONVERSATIONS_KEY,
  MASTER_OVERRIDE_LOGS_STORAGE_KEY,
  MASTER_OVERRIDE_UPDATED_EVENT,
  createDefaultConversations,
} from './masterOverride.ts';
import {
  RF_TRANSPONDER_FRAMES_STORAGE_KEY,
  RF_TRANSPONDER_STATE_STORAGE_KEY,
  RF_TRANSPONDER_UPDATED_EVENT,
  createInitialRfTransponderConfig,
} from './rfTransponder.ts';
import {
  UNIFIED_AI_HISTORY_STORAGE_KEY,
  UNIFIED_AI_UPDATED_EVENT,
} from './unifiedAiFusion.ts';
import {
  GOV_COMMS_CONNECTIONS_KEY,
  GOV_COMMS_PACKETS_KEY,
  GOV_COMMS_UPDATED_EVENT,
  createInitialGovCommsState,
} from './govCommsNetwork.ts';
import {
  CHAIN_LINK_LOGS_STORAGE_KEY,
  CHAIN_LINK_STATE_STORAGE_KEY,
  CHAIN_LINK_UPDATED_EVENT,
  createInitialChainLinkSnapshot,
} from './chainLinkCore.ts';

export const MASTER_SHUTDOWN_STORAGE_KEY = 'apex_master_shutdown_state';
export const MASTER_SHUTDOWN_UPDATED_EVENT = 'apex-master-shutdown-executed';
export const MASTER_SHUTDOWN_CONFIRM_TOKEN = 'EXECUTE_AES256_SHUTDOWN';

export const RADAR_PROBES_STORAGE_KEY = 'apex_tactical_radar_probes';
export const RADAR_QUARANTINE_STORAGE_KEY = 'apex_tactical_radar_quarantine';
export const RADAR_VERIFIED_PROBES_STORAGE_KEY = 'apex_tactical_radar_verified_probes';
export const SECURE_COMMS_MESSAGES_KEY = 'apex_comms_messages';
export const SECURE_PHONE_LOGS_KEY = 'apex_secure_phone_logs';
export const HYDRA_EXECUTIONS_KEY = 'apex_hydra_executions';
export const HYPER_MESSAGES_KEY = 'apex_hyper_messages';
export const HYPER_EVOLUTION_LOGS_KEY = 'apex_hyper_evolution_logs';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface MasterShutdownReceipt {
  shutdownId: string;
  executedAt: string;
  vaultDigestSha256: string;
  aes256FlushAlgorithm: 'AES-256-GCM Zero-Fill & Ephemeral Key Wipe';
  clearedServerSignalSessions: number;
  clearedServerQuantumSlots: number;
  clearedVaultSnapshots: number;
  clearedClientKeysCount: number;
  clearedCommunicationEntriesCount: number;
  stepsCompleted: string[];
  status: 'shutdown-locked' | 'online-ready';
}

export interface CommunicationLogSummary {
  callOverrideLogs: number;
  certifiedLineEvents: number;
  secureCommsMessages: number;
  securePhoneContacts: number;
  signalPackets: number;
  socialShieldRecords: number;
  tacticalRadarProbes: number;
  quantumRotationLogs: number;
  hydraExecutions: number;
  hyperTerminalMessages: number;
  vpnHopLogs: number;
  masterOverrideLogs: number;
  rfTransponderFrames: number;
  unifiedAiSyntheses: number;
  govCommsPackets: number;
  chainLinkPulses: number;
  totalActiveEntries: number;
}

/**
 * Keys whose components call loadSavedState(key, defaultNonEmptyArray):
 * writing `[]` keeps them explicitly empty across reloads rather than falling back to sample seed entries.
 */
export const ARRAY_RESET_LOG_KEYS: readonly string[] = [
  CALL_LOGS_STORAGE_KEY,
  CERTIFIED_EVENTS_STORAGE_KEY,
  SECURE_COMMS_MESSAGES_KEY,
  SECURE_PHONE_LOGS_KEY,
  SIGNAL_PACKETS_STORAGE_KEY,
  SOCIAL_RECORDS_STORAGE_KEY,
  RADAR_PROBES_STORAGE_KEY,
  RADAR_QUARANTINE_STORAGE_KEY,
  RADAR_VERIFIED_PROBES_STORAGE_KEY,
  QUANTUM_LOGS_STORAGE_KEY,
  HYDRA_EXECUTIONS_KEY,
  HYPER_MESSAGES_KEY,
  HYPER_EVOLUTION_LOGS_KEY,
  VPN_HOP_HISTORY_STORAGE_KEY,
  MASTER_OVERRIDE_LOGS_STORAGE_KEY,
  RF_TRANSPONDER_FRAMES_STORAGE_KEY,
  UNIFIED_AI_HISTORY_STORAGE_KEY,
  GOV_COMMS_PACKETS_KEY,
  CHAIN_LINK_LOGS_STORAGE_KEY,
];

function safeCountStoredArray(storage: StorageLike, key: string): number {
  try {
    const raw = storage.getItem(key);
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

export function inspectActiveCommunicationLogs(
  storage: StorageLike
): CommunicationLogSummary {
  const callOverrideLogs = safeCountStoredArray(storage, CALL_LOGS_STORAGE_KEY);
  const certifiedLineEvents = safeCountStoredArray(storage, CERTIFIED_EVENTS_STORAGE_KEY);
  const secureCommsMessages = safeCountStoredArray(storage, SECURE_COMMS_MESSAGES_KEY);
  const securePhoneContacts = safeCountStoredArray(storage, SECURE_PHONE_LOGS_KEY);
  const signalPackets = safeCountStoredArray(storage, SIGNAL_PACKETS_STORAGE_KEY);
  const socialShieldRecords = safeCountStoredArray(storage, SOCIAL_RECORDS_STORAGE_KEY);
  const tacticalRadarProbes = safeCountStoredArray(storage, RADAR_PROBES_STORAGE_KEY);
  const quantumRotationLogs = safeCountStoredArray(storage, QUANTUM_LOGS_STORAGE_KEY);
  const hydraExecutions = safeCountStoredArray(storage, HYDRA_EXECUTIONS_KEY);
  const hyperTerminalMessages = safeCountStoredArray(storage, HYPER_MESSAGES_KEY);
  const vpnHopLogs = safeCountStoredArray(storage, VPN_HOP_HISTORY_STORAGE_KEY);
  const masterOverrideLogs = safeCountStoredArray(storage, MASTER_OVERRIDE_LOGS_STORAGE_KEY);
  const rfTransponderFrames = safeCountStoredArray(storage, RF_TRANSPONDER_FRAMES_STORAGE_KEY);
  const unifiedAiSyntheses = safeCountStoredArray(storage, UNIFIED_AI_HISTORY_STORAGE_KEY);
  const govCommsPackets = safeCountStoredArray(storage, GOV_COMMS_PACKETS_KEY);
  const chainLinkPulses = safeCountStoredArray(storage, CHAIN_LINK_LOGS_STORAGE_KEY);

  const totalActiveEntries =
    callOverrideLogs +
    certifiedLineEvents +
    secureCommsMessages +
    securePhoneContacts +
    signalPackets +
    socialShieldRecords +
    tacticalRadarProbes +
    quantumRotationLogs +
    hydraExecutions +
    hyperTerminalMessages +
    vpnHopLogs +
    masterOverrideLogs +
    rfTransponderFrames +
    unifiedAiSyntheses +
    govCommsPackets +
    chainLinkPulses;

  return {
    callOverrideLogs,
    certifiedLineEvents,
    secureCommsMessages,
    securePhoneContacts,
    signalPackets,
    socialShieldRecords,
    tacticalRadarProbes,
    quantumRotationLogs,
    hydraExecutions,
    hyperTerminalMessages,
    vpnHopLogs,
    masterOverrideLogs,
    rfTransponderFrames,
    unifiedAiSyntheses,
    govCommsPackets,
    chainLinkPulses,
    totalActiveEntries,
  };
}

export function resetCommunicationLogsInStorage(storage: StorageLike): {
  clearedKeysCount: number;
  clearedEntriesCount: number;
} {
  const before = inspectActiveCommunicationLogs(storage);
  let clearedKeysCount = 0;

  for (const key of ARRAY_RESET_LOG_KEYS) {
    storage.setItem(key, '[]');
    clearedKeysCount += 1;
  }

  // Reset Signal channels & Quantum rotation timers back to fresh un-transmitted baselines
  storage.setItem(SIGNAL_CHANNELS_STORAGE_KEY, JSON.stringify(DEFAULT_SIGNAL_CHANNELS));
  storage.setItem(QUANTUM_SLOTS_STORAGE_KEY, JSON.stringify(createDefaultQuantumSlots()));
  storage.setItem(VPN_TUNNEL_STATE_STORAGE_KEY, JSON.stringify(createInitialVpnState()));
  storage.setItem(
    MASTER_OVERRIDE_CONVERSATIONS_KEY,
    JSON.stringify(createDefaultConversations())
  );
  storage.setItem(
    RF_TRANSPONDER_STATE_STORAGE_KEY,
    JSON.stringify(createInitialRfTransponderConfig())
  );
  storage.setItem(
    GOV_COMMS_CONNECTIONS_KEY,
    JSON.stringify(
      createInitialGovCommsState().map((c) => ({ ...c, status: 'standby-locked' as const }))
    )
  );
  const baseChain = createInitialChainLinkSnapshot();
  storage.setItem(
    CHAIN_LINK_STATE_STORAGE_KEY,
    JSON.stringify({
      ...baseChain,
      lockStatus: 'shutdown-locked' as const,
      lockedToLine: false,
      activated: false,
      nodes: baseChain.nodes.map((n) => ({ ...n, status: 'locked-off' as const })),
      cricketServers: baseChain.cricketServers.map((s) => ({
        ...s,
        status: 'shutdown-locked' as const,
      })),
    })
  );
  storage.setItem(
    PHONE_POWER_FLUSH_STORAGE_KEY,
    JSON.stringify({
      powerState: 'power-off-full-effect',
      lastFlushReceipt: null,
    })
  );
  clearedKeysCount += 8;

  // Clear cached build-save metadata banner
  storage.removeItem('apex_last_build_save');
  clearedKeysCount += 1;

  return {
    clearedKeysCount,
    clearedEntriesCount: before.totalActiveEntries,
  };
}

export function emitMasterShutdownBroadcast(): void {
  if (typeof window === 'undefined') return;

  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore speech cleanup errors
    }
  }

  window.dispatchEvent(new CustomEvent(CALL_LOGS_UPDATED_EVENT, { detail: [] }));
  window.dispatchEvent(new CustomEvent(SIGNAL_UPDATED_EVENT));
  window.dispatchEvent(new Event(CERTIFIED_DISPATCH_UPDATED_EVENT));
  window.dispatchEvent(new CustomEvent(VPN_UPDATED_EVENT));
  window.dispatchEvent(new CustomEvent(MASTER_OVERRIDE_UPDATED_EVENT));
  window.dispatchEvent(new CustomEvent(RF_TRANSPONDER_UPDATED_EVENT));
  window.dispatchEvent(new CustomEvent(UNIFIED_AI_UPDATED_EVENT));
  window.dispatchEvent(new CustomEvent(GOV_COMMS_UPDATED_EVENT));
  window.dispatchEvent(new CustomEvent(CHAIN_LINK_UPDATED_EVENT));
  window.dispatchEvent(new CustomEvent(MASTER_SHUTDOWN_UPDATED_EVENT));
}

export function buildMasterShutdownSteps(params: {
  clearedServerSignalSessions: number;
  clearedServerQuantumSlots: number;
  clearedVaultSnapshots: number;
  clearedClientKeysCount: number;
  clearedEntriesCount: number;
}): string[] {
  return [
    'Executed AES-256-GCM ephemeral key generation, cipher scrub pass, and RAM zero-fill.',
    `Zeroized ${params.clearedServerSignalSessions} Signal X3DH sessions and ${params.clearedServerQuantumSlots} Quantum/RSA-4096 key slots in server memory.`,
    `Purged ${params.clearedVaultSnapshots} encrypted session snapshot files from the local vault.`,
    `Reset ${params.clearedEntriesCount} active communication records across ${params.clearedClientKeysCount} storage partitions to zero-entry baselines.`,
    'Engaged Master Shutdown Standby Lock across 512-568-4013 and all APEX-SYNAPSE hubs.',
  ];
}
