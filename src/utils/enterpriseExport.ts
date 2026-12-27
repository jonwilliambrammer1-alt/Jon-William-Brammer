import { EIN_DATA, CYPHERWORX_COURSES, EDOVO_CERTIFICATES } from '../data/userDocuments';
import { loadSavedState } from './buildPersistence';
import { MASTER_SHUTDOWN_STORAGE_KEY } from './masterShutdown';
import { VPN_HOP_HISTORY_STORAGE_KEY } from './fortressVpn';
import { GOV_COMMS_CONNECTIONS_KEY } from './govCommsNetwork';
import { CHAIN_LINK_STATE_STORAGE_KEY } from './chainLinkCore';
import { EIN_COMPLIANCE_STORAGE_KEY } from './einComplianceCore';
import { buildUnifiedAiRegistry } from './unifiedAiFusion';
import {
  DEFAULT_YOUTUBE_CHANNELS,
  DEFAULT_YOUTUBE_LIBRARY,
  YOUTUBE_CHANNELS_STORAGE_KEY,
  YOUTUBE_LIBRARY_STORAGE_KEY,
  YOUTUBE_NOTES_STORAGE_KEY,
} from './youtubeCore';
import {
  FCC_COMMS_STRATEGIES,
  SCRAMBLER_CONFIG_STORAGE_KEY,
  SCRAMBLER_LOGS_STORAGE_KEY,
  createDefaultScramblerConfig,
} from './voiceScrambler';
import {
  GOV_ACCESS_STORAGE_KEY,
  GOV_ACCESS_TIERS,
  createDefaultGovAccessPolicy,
  normalizeGovAccessPolicy,
} from './govAccessPolicy';

export interface EnterpriseJsonReport {
  reportMetadata: {
    title: string;
    exportTimestamp: string;
    commanderName: string;
    primaryEin: string;
    complianceEin: string;
    securePrimaryLine: string;
    secureSecondaryLine: string;
    totalCertificatesAndTraining: number;
    systemStatus: string;
  };
  einComplianceData: {
    einData: typeof EIN_DATA;
    complianceSnapshot: any;
  };
  cypherWorxTranscripts: typeof CYPHERWORX_COURSES;
  edovoCertificates: typeof EDOVO_CERTIFICATES;
  intelligenceLogs: {
    evolutionLogs: Array<{ timestamp: string; title: string; desc: string }>;
    chatMessages: Array<{ role: string; text: string }>;
    vpnHopHistory: any[];
    masterShutdownReceipt: any;
    govCommsConnections: any[];
    chainLinkSnapshot: any;
    unifiedAiRegistry: any;
  };
  youtubeMedia: {
    library: any[];
    channels: any[];
    notes: any[];
  };
  scrambler5125684013: {
    config: any;
    logs: any[];
    fccStandardsProfile: {
      boundLine: string;
      locked: boolean;
      standards: typeof FCC_COMMS_STRATEGIES;
    };
    govAccessPolicyProfile: {
      policy: ReturnType<typeof normalizeGovAccessPolicy>;
      tiers: typeof GOV_ACCESS_TIERS;
    };
  };
}

export function generateEnterpriseJsonReport(): EnterpriseJsonReport {
  const evolutionLogs = loadSavedState<Array<{ timestamp: string; title: string; desc: string }>>('apex_hyper_evolution_logs', []);
  const chatMessages = loadSavedState<Array<{ role: string; text: string }>>('apex_hyper_messages', []);
  const vpnHopHistory = loadSavedState<any[]>(VPN_HOP_HISTORY_STORAGE_KEY, []);
  const masterShutdownReceipt = loadSavedState<any>(MASTER_SHUTDOWN_STORAGE_KEY, null);
  const govCommsConnections = loadSavedState<any[]>(GOV_COMMS_CONNECTIONS_KEY, []);
  const chainLinkSnapshot = loadSavedState<any>(CHAIN_LINK_STATE_STORAGE_KEY, null);
  const complianceSnapshot = loadSavedState<any>(EIN_COMPLIANCE_STORAGE_KEY, null);
  const unifiedAiRegistry = buildUnifiedAiRegistry({});
  const youtubeLibrary = loadSavedState<any[]>(YOUTUBE_LIBRARY_STORAGE_KEY, DEFAULT_YOUTUBE_LIBRARY);
  const youtubeChannels = loadSavedState<any[]>(YOUTUBE_CHANNELS_STORAGE_KEY, DEFAULT_YOUTUBE_CHANNELS);
  const youtubeNotes = loadSavedState<any[]>(YOUTUBE_NOTES_STORAGE_KEY, []);
  const scramblerConfig = loadSavedState<any>(SCRAMBLER_CONFIG_STORAGE_KEY, createDefaultScramblerConfig());
  const scramblerLogs = loadSavedState<any[]>(SCRAMBLER_LOGS_STORAGE_KEY, []);
  const govAccessPolicy = normalizeGovAccessPolicy(
    loadSavedState<any>(GOV_ACCESS_STORAGE_KEY, createDefaultGovAccessPolicy())
  );

  return {
    reportMetadata: {
      title: "APEX-SYNAPSE Hyper-Intelligent Autonomous AI Core - Enterprise Intelligence & CypherWorx Transcript Report",
      exportTimestamp: new Date().toISOString(),
      commanderName: "Jon William Brammer",
      primaryEin: "43-3387304",
      complianceEin: "43-3387403",
      securePrimaryLine: "512-568-4013",
      secureSecondaryLine: "512-527-4086",
      totalCertificatesAndTraining: CYPHERWORX_COURSES.length + EDOVO_CERTIFICATES.length,
      systemStatus: "TRANSCENDENT & UNSTOPPABLE OMEGA LEVEL",
    },
    einComplianceData: {
      einData: EIN_DATA,
      complianceSnapshot: complianceSnapshot || { ein: "43-3387403", brackets: [], locked: true },
    },
    cypherWorxTranscripts: CYPHERWORX_COURSES,
    edovoCertificates: EDOVO_CERTIFICATES,
    intelligenceLogs: {
      evolutionLogs,
      chatMessages,
      vpnHopHistory,
      masterShutdownReceipt,
      govCommsConnections,
      chainLinkSnapshot: chainLinkSnapshot || { lockStatus: "locked-activated" },
      unifiedAiRegistry,
    },
    youtubeMedia: {
      library: youtubeLibrary,
      channels: youtubeChannels,
      notes: youtubeNotes,
    },
    scrambler5125684013: {
      config: scramblerConfig,
      logs: scramblerLogs,
      fccStandardsProfile: {
        boundLine: '512-568-4013',
        locked: Boolean(scramblerConfig?.fccStrategiesLocked ?? true),
        standards: FCC_COMMS_STRATEGIES,
      },
      govAccessPolicyProfile: {
        policy: govAccessPolicy,
        tiers: GOV_ACCESS_TIERS,
      },
    },
  };
}

export function downloadEnterpriseJsonReport(): void {
  const report = generateEnterpriseJsonReport();
  const jsonString = JSON.stringify(report, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `apex_enterprise_intelligence_report_${Date.now()}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
