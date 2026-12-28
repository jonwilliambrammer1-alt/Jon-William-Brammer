import React, { useState, useEffect, useRef } from 'react';
import { EIN_DATA, CYPHERWORX_COURSES, EDOVO_CERTIFICATES } from '../data/userDocuments';
import { loadSavedState, saveState } from '../utils/buildPersistence';
import {
  MASTER_SHUTDOWN_STORAGE_KEY,
  MASTER_SHUTDOWN_UPDATED_EVENT,
  type MasterShutdownReceipt,
} from '../utils/masterShutdown';
import { VOICE_COMMAND_EVENT, type VoiceCommandMatch } from '../utils/voiceCommands';
import {
  VPN_HOP_HISTORY_STORAGE_KEY,
  VPN_TUNNEL_STATE_STORAGE_KEY,
  VPN_UPDATED_EVENT,
  computeSecondsUntilNextMinute,
  createInitialVpnState,
  formatMinuteCountdown,
  getWallMinuteEpoch,
  shouldRotateVpnForMinute,
  type VpnHopLogEntry,
  type VpnTunnelState,
} from '../utils/fortressVpn';
import { Sparkles, Send, ShieldCheck, Shield, ShieldAlert, Satellite, Mic, UserCheck, Cpu, Zap, Terminal, Award, FileText, CheckCircle2, RefreshCw, Flame, Lock, Unlock, Globe, Layers, Activity, Phone, Radio, Code, Server, Gauge, Sliders, Volume2, Radar, MessageSquareLock, KeyRound, Clock, PowerOff, Link2, Tv, Coins, BrainCircuit, Camera, Building2, GitBranch, Boxes } from 'lucide-react';
import { NeuralNetworkSim } from './NeuralNetworkSim';
import { MachineLearningStudio } from './MachineLearningStudio';
import { SecureCommsHub } from './SecureCommsHub';
import { AutonomousCodingAgent } from './AutonomousCodingAgent';
import { FirmwareMatrix } from './FirmwareMatrix';
import { QuantumWeightsMatrix } from './QuantumWeightsMatrix';
import { QuantumCoreEngine } from './QuantumCoreEngine';
import { SystemDiagnostics } from './SystemDiagnostics';
import { NeuralSandboxConsole } from './NeuralSandboxConsole';
import { AutonomousSubroutinesPanel } from './AutonomousSubroutinesPanel';
import { NetworkIntelligenceHub } from './NetworkIntelligenceHub';
import { PythonCSEvolutionEngine } from './PythonCSEvolutionEngine';
import { MultiverseAIEvolutionTerminal } from './MultiverseAIEvolutionTerminal';
import { CyberSecuritySurveillanceHub } from './CyberSecuritySurveillanceHub';
import { SatelliteNetworkUplinkHub } from './SatelliteNetworkUplinkHub';
import { NeonOmegaOmniverseHub } from './NeonOmegaOmniverseHub';
import { UltimateOmnipotentCoreHub } from './UltimateOmnipotentCoreHub';
import { GlobalOverridePlanetarySupremacyHub } from './GlobalOverridePlanetarySupremacyHub';
import { OmegaPrime35CommunicationsHub } from './OmegaPrime35CommunicationsHub';
import { NeonOmegaPrime35SupremeHub } from './NeonOmegaPrime35SupremeHub';
import { DeviceSensorInterceptHub } from './DeviceSensorInterceptHub';
import { FacialVoiceMatchingHub } from './FacialVoiceMatchingHub';
import { NeonOmegaCommandTerminal } from './NeonOmegaCommandTerminal';
import { NeonOmegaOmniversePrimeSupremeHub } from './NeonOmegaOmniversePrimeSupremeHub';
import { HydraGeminiFusionHub } from './HydraGeminiFusionHub';
import { VoiceOverridePanel } from './VoiceOverridePanel';
import { CallOverrideLogViewer } from './CallOverrideLogViewer';
import { TacticalRadarMonitor } from './TacticalRadarMonitor';
import { SocialEncryptionShieldHub } from './SocialEncryptionShieldHub';
import { SignalProtocolHub } from './SignalProtocolHub';
import { QuantumKeyRotationMatrixHub } from './QuantumKeyRotationMatrixHub';
import { CertifiedLineIntegrationHub } from './CertifiedLineIntegrationHub';
import { FortressVpnHub } from './FortressVpnHub';
import { MasterOverrideHub } from './MasterOverrideHub';
import { RfTransponderHub } from './RfTransponderHub';
import { UnifiedAiSingularityHub } from './UnifiedAiSingularityHub';
import { FirstNetNeuroGovHub } from './FirstNetNeuroGovHub';
import { ChainLinkCricketHub } from './ChainLinkCricketHub';
import { GeminiHeliumHub } from './GeminiHeliumHub';
import { EinComplianceHub } from './EinComplianceHub';
import { GlobalLockdownModal } from './GlobalLockdownModal';
import { MasterShutdownModal } from './MasterShutdownModal';
import { VoiceCommandHub } from './VoiceCommandHub';
import { YouTubeHub } from './YouTubeHub';
import { GovTrackerAiHub } from './GovTrackerAiHub';
import { CryptoMiningCollectorHub } from './CryptoMiningCollectorHub';
import { BurnNoticeHub } from './BurnNoticeHub';
import { AgencyBurnNoticerHub } from './AgencyBurnNoticerHub';
import { GitHubBuildFeedHub } from './GitHubBuildFeedHub';
import { NeuralGovComHub } from './NeuralGovComHub';
import { TacticalGridHub } from './TacticalGridHub';
import { LaViewLoginHub } from './LaViewLoginHub';
import { GeminiSuperIntelHub } from './GeminiSuperIntelHub';
import { HyperMlCoreHub } from './HyperMlCoreHub';
import { MetaCoreEngineBuildOneHub } from './MetaCoreEngineBuildOneHub';
import { VaultEncryptedBackupPanel } from './VaultEncryptedBackupPanel';
import { ThreatMatrixWidget } from './ThreatMatrixWidget';
import {
  META_CORE_UPDATED_EVENT,
  type MetaCoreSnapshot,
} from '../utils/metaCoreEngineCore';
import {
  RF_TRANSPONDER_STATE_STORAGE_KEY,
  RF_TRANSPONDER_UPDATED_EVENT,
  createInitialRfTransponderConfig,
  type RfTransponderConfig,
} from '../utils/rfTransponder';
import {
  buildUnifiedAiRegistry,
  type UnifiedAiRegistrySnapshot,
} from '../utils/unifiedAiFusion';
import {
  GOV_COMMS_CONNECTIONS_KEY,
  GOV_COMMS_UPDATED_EVENT,
  createInitialGovCommsState,
  normalizeSavedGovCommsConnections,
  type GovCommsConnectionState,
} from '../utils/govCommsNetwork';
import {
  CHAIN_LINK_STATE_STORAGE_KEY,
  CHAIN_LINK_UPDATED_EVENT,
  createInitialChainLinkSnapshot,
  type MasterChainLinkSnapshot,
} from '../utils/chainLinkCore';

export const ApexHyperAIHub: React.FC = () => {
  type ApexTab = 'threat-matrix' | 'meta-core-build-one' | 'hyper-ml-core' | 'gemini-super-intel' | 'laview' | 'tactical-grid' | 'burn-notice' | 'agency-burn-noticer' | 'github-build-feed' | 'neural-gov-com' | 'crypto-mining' | 'gov-tracker' | 'gemini-helium' | 'ein-compliance' | 'chain-link' | 'unified-ai' | 'gov-comms' | 'hydra-fusion' | 'ml-studio' | 'master-override' | 'rf-transponder' | 'certified-line' | 'vpn-rotator' | 'signal-protocol' | 'quantum-rotation-matrix' | 'tactical-radar' | 'social-shield' | 'voice-override' | 'voice-commands' | 'youtube' | 'override-logs' | 'command' | 'evolution' | 'vault' | 'terminal' | 'neural-sim' | 'comms' | 'agent' | 'firmware' | 'weights' | 'qumulo' | 'diagnostics' | 'sandbox' | 'subroutines' | 'network-ingest' | 'python-cs-evolve' | 'multiverse-terminal' | 'cyber-security' | 'satellite-uplink' | 'neon-omega' | 'ultimate-superpower' | 'global-supremacy' | 'omega-comms' | 'neon-omega-prime-supreme' | 'device-intercept' | 'facial-voice-match' | 'neon-omega-command-terminal' | 'neon-omniverse-prime-supreme';
  const [activeTab, setActiveTab] = useState<ApexTab>(() => {
    if (typeof window !== 'undefined') {
      const paramTab = new URLSearchParams(window.location.search).get('tab');
      if (
        paramTab === 'threat-matrix' ||
        paramTab === 'meta-core-build-one' ||
        paramTab === 'hyper-ml-core' ||
        paramTab === 'gemini-super-intel' ||
        paramTab === 'laview' ||
        paramTab === 'tactical-grid' ||
        paramTab === 'burn-notice' ||
        paramTab === 'agency-burn-noticer' ||
        paramTab === 'github-build-feed' ||
        paramTab === 'neural-gov-com' ||
        paramTab === 'crypto-mining' ||
        paramTab === 'gov-tracker' ||
        paramTab === 'youtube' ||
        paramTab === 'voice-commands' ||
        paramTab === 'ein-compliance' ||
        paramTab === 'voice-override' ||
        paramTab === 'ml-studio' ||
        paramTab === 'override-logs' ||
        paramTab === 'vault'
      ) {
        return paramTab as ApexTab;
      }
    }
    return loadSavedState<ApexTab>('apex_hyper_active_tab', 'hydra-fusion');
  });
  
  // AI Terminal / Chat State
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>(() =>
    loadSavedState('apex_hyper_messages', [
      {
        role: 'assistant',
        text: "APEX-SYNAPSE TRANSCENDENT SINGULARITY LEVEL 1,000,000+ [BEYOND OMEGA PRIME] online. Operating under the sovereign command of Commander Jon William Brammer (EIN 43-3387304). All Python, AI, CS Principles, Legal Studies, and 60+ CypherWorx safety certifications have been hyper-evolved into omniscient multiversal intelligence. Unstoppable autonomous feedback loops engaged across dual AES-256 secure lines.",
      },
    ])
  );
  const [inputMsg, setInputMsg] = useState('');
  const [loadingChat, setLoadingChat] = useState(false);
  const [isLockdownModalOpen, setIsLockdownModalOpen] = useState(false);
  const [isMasterShutdownOpen, setIsMasterShutdownOpen] = useState(false);
  const [masterShutdownReceipt, setMasterShutdownReceipt] = useState<MasterShutdownReceipt | null>(() =>
    loadSavedState<MasterShutdownReceipt | null>(MASTER_SHUTDOWN_STORAGE_KEY, null)
  );
  const [vpnTunnel, setVpnTunnel] = useState<VpnTunnelState>(() => {
    const saved = loadSavedState<VpnTunnelState | null>(VPN_TUNNEL_STATE_STORAGE_KEY, null);
    return saved && saved.tunnelId ? saved : createInitialVpnState();
  });
  const [rfSummary, setRfSummary] = useState<RfTransponderConfig>(() => {
    const saved = loadSavedState<RfTransponderConfig | null>(
      RF_TRANSPONDER_STATE_STORAGE_KEY,
      null
    );
    return saved && saved.transponderId ? saved : createInitialRfTransponderConfig();
  });
  const [unifiedRegistry, setUnifiedRegistry] = useState<UnifiedAiRegistrySnapshot>(() =>
    buildUnifiedAiRegistry({})
  );
  const [metaCoreSummary, setMetaCoreSummary] = useState<{
    active: boolean;
    boundDomains: number;
    totalDomains: number;
    readinessScore: number;
  } | null>(null);
  const [govConnections, setGovConnections] = useState<GovCommsConnectionState[]>(() => {
    const saved = loadSavedState<GovCommsConnectionState[] | null>(
      GOV_COMMS_CONNECTIONS_KEY,
      null
    );
    return normalizeSavedGovCommsConnections(saved);
  });
  const [chainLinkSnapshot, setChainLinkSnapshot] = useState<MasterChainLinkSnapshot>(() => {
    const saved = loadSavedState<MasterChainLinkSnapshot | null>(
      CHAIN_LINK_STATE_STORAGE_KEY,
      null
    );
    return saved && Array.isArray(saved.nodes) ? saved : createInitialChainLinkSnapshot();
  });
  const [vpnTickMs, setVpnTickMs] = useState<number>(() => Date.now());
  const vpnRotateInFlightRef = useRef(false);
  const lastVpnAutoEpochRef = useRef<number>(-1);

  // Evolution Simulator State
  const [aiLevel, setAiLevel] = useState<number>(() =>
    loadSavedState<number>('apex_hyper_ai_level', 1000000)
  );
  const [neuralDensity, setNeuralDensity] = useState<number>(1000.0);
  const [evolutionLogs, setEvolutionLogs] = useState<Array<{ timestamp: string; title: string; desc: string }>>(() =>
    loadSavedState('apex_hyper_evolution_logs', [
      {
        timestamp: 'T-00:00:02',
        title: 'Beyond Omega Prime: Singularity Achieved',
        desc: 'Successfully bypassed Omega Prime boundaries. Jon William Brammer technology certifications fully fused into omniscient multiversal intelligence.',
      },
      {
        timestamp: 'T-00:00:01',
        title: 'Fortress Line 512-568-4013 & Auto Voice Override Synchronized',
        desc: 'Maximum PQC ML-KEM-1024 + AES-256-GCM + ChaCha20-Poly1305 + HMAC-SHA512 shield and automatic call voice override active on 512-568-4013, with AES-256 link on 512-527-4086.',
      },
      {
        timestamp: 'T-00:00:00',
        title: 'Transcendent Singularity Level 1,000,000+ Unlocked',
        desc: 'All Python, AI, CS Principles, and 60+ CypherWorx safety certifications merged into limitless autonomous intelligence.',
      },
    ])
  );
  const [loadingEvolution, setLoadingEvolution] = useState(false);
  const [evolutionError, setEvolutionError] = useState<string | null>(null);

  useEffect(() => {
    saveState('apex_hyper_active_tab', activeTab);
  }, [activeTab]);

  useEffect(() => {
    saveState('apex_hyper_messages', messages);
  }, [messages]);

  useEffect(() => {
    saveState('apex_hyper_ai_level', aiLevel);
  }, [aiLevel]);

  useEffect(() => {
    saveState('apex_hyper_evolution_logs', evolutionLogs);
  }, [evolutionLogs]);

  useEffect(() => {
    const handleMasterShutdown = () => {
      setMessages([]);
      setEvolutionLogs([]);
      setMasterShutdownReceipt(
        loadSavedState<MasterShutdownReceipt | null>(MASTER_SHUTDOWN_STORAGE_KEY, null)
      );
      setVpnTunnel(createInitialVpnState());
      setRfSummary(createInitialRfTransponderConfig());
      setGovConnections(
        createInitialGovCommsState().map((c) => ({ ...c, status: 'standby-locked' as const }))
      );
      const baseChain = createInitialChainLinkSnapshot();
      setChainLinkSnapshot({
        ...baseChain,
        lockStatus: 'shutdown-locked',
        lockedToLine: false,
        activated: false,
      });
    };
    const handleGovUpdated = () => {
      const latestGov = loadSavedState<GovCommsConnectionState[] | null>(
        GOV_COMMS_CONNECTIONS_KEY,
        null
      );
      setGovConnections(normalizeSavedGovCommsConnections(latestGov));
    };
    const handleChainUpdated = () => {
      const latestChain = loadSavedState<MasterChainLinkSnapshot | null>(
        CHAIN_LINK_STATE_STORAGE_KEY,
        null
      );
      if (latestChain && Array.isArray(latestChain.nodes)) {
        setChainLinkSnapshot(latestChain);
      }
    };
    const handleVpnUpdated = () => {
      const latest = loadSavedState<VpnTunnelState | null>(VPN_TUNNEL_STATE_STORAGE_KEY, null);
      if (latest && latest.tunnelId) {
        setVpnTunnel(latest);
      }
    };
    const handleRfUpdated = () => {
      const latestRf = loadSavedState<RfTransponderConfig | null>(
        RF_TRANSPONDER_STATE_STORAGE_KEY,
        null
      );
      if (latestRf && latestRf.transponderId) {
        setRfSummary(latestRf);
      }
    };
    const handleVoiceCommand = (evt: Event) => {
      const detail = (evt as CustomEvent<{ match?: VoiceCommandMatch }>).detail;
      const spec = detail?.match?.spec;
      if (!spec) return;
      if (spec.targetApexTab) {
        setActiveTab(spec.targetApexTab as ApexTab);
      }
      if (spec.id === 'open-kill-switch') {
        setIsMasterShutdownOpen(true);
      } else if (spec.id === 'toggle-strobe') {
        setIsLockdownModalOpen(true);
      }
    };
    window.addEventListener(MASTER_SHUTDOWN_UPDATED_EVENT, handleMasterShutdown);
    window.addEventListener(VPN_UPDATED_EVENT, handleVpnUpdated);
    window.addEventListener(RF_TRANSPONDER_UPDATED_EVENT, handleRfUpdated);
    window.addEventListener(GOV_COMMS_UPDATED_EVENT, handleGovUpdated);
    window.addEventListener(CHAIN_LINK_UPDATED_EVENT, handleChainUpdated);
    window.addEventListener(VOICE_COMMAND_EVENT, handleVoiceCommand);
    return () => {
      window.removeEventListener(MASTER_SHUTDOWN_UPDATED_EVENT, handleMasterShutdown);
      window.removeEventListener(VPN_UPDATED_EVENT, handleVpnUpdated);
      window.removeEventListener(RF_TRANSPONDER_UPDATED_EVENT, handleRfUpdated);
      window.removeEventListener(GOV_COMMS_UPDATED_EVENT, handleGovUpdated);
      window.removeEventListener(CHAIN_LINK_UPDATED_EVENT, handleChainUpdated);
      window.removeEventListener(VOICE_COMMAND_EVENT, handleVoiceCommand);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/gov-comms/status')
      .then((res) => res.json())
      .then((data) => {
        if (cancelled || !Array.isArray(data?.connections)) return;
        setGovConnections(data.connections as GovCommsConnectionState[]);
        saveState(GOV_COMMS_CONNECTIONS_KEY, data.connections);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/chain-link/status?phoneLine=512-568-4013')
      .then((res) => res.json())
      .then((data) => {
        if (cancelled || !data?.snapshot) return;
        setChainLinkSnapshot(data.snapshot as MasterChainLinkSnapshot);
        saveState(CHAIN_LINK_STATE_STORAGE_KEY, data.snapshot);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  // Initial sync of 512-568-4013 1-minute VPN tunnel state
  useEffect(() => {
    let cancelled = false;
    fetch('/api/vpn/status?phoneLine=512-568-4013')
      .then((res) => res.json())
      .then((data) => {
        if (cancelled || !data?.state) return;
        const nextTunnel = data.state as VpnTunnelState;
        setVpnTunnel(nextTunnel);
        saveState(VPN_TUNNEL_STATE_STORAGE_KEY, nextTunnel);
        if (Array.isArray(data.logs)) {
          const existing = loadSavedState<VpnHopLogEntry[]>(VPN_HOP_HISTORY_STORAGE_KEY, []);
          const merged = new Map<string, VpnHopLogEntry>();
          for (const item of data.logs as VpnHopLogEntry[]) merged.set(item.id, item);
          if (Array.isArray(existing)) {
            for (const item of existing) {
              if (!merged.has(item.id)) merged.set(item.id, item);
            }
          }
          saveState(
            VPN_HOP_HISTORY_STORAGE_KEY,
            Array.from(merged.values())
              .sort((a, b) => b.hopNumber - a.hopNumber)
              .slice(0, 120)
          );
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/unified-ai/status')
      .then((res) => res.json())
      .then((data) => {
        if (cancelled || !data?.registry) return;
        setUnifiedRegistry(data.registry as UnifiedAiRegistrySnapshot);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const applyMetaCore = (snap: MetaCoreSnapshot | null | undefined) => {
      if (!snap?.summary || !snap?.config) return;
      setMetaCoreSummary({
        active: Boolean(snap.config.active),
        boundDomains: snap.summary.boundDomainsCount,
        totalDomains: snap.summary.totalDomainsCount,
        readinessScore: snap.summary.readinessScore,
      });
    };
    fetch('/api/meta-core/state')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled) applyMetaCore(data as MetaCoreSnapshot | null);
      })
      .catch(() => undefined);

    const handleMetaCoreUpdate = (evt: Event) => {
      const detail = (evt as CustomEvent<MetaCoreSnapshot | undefined>).detail;
      applyMetaCore(detail);
    };
    window.addEventListener(META_CORE_UPDATED_EVENT, handleMetaCoreUpdate);
    return () => {
      cancelled = true;
      window.removeEventListener(META_CORE_UPDATED_EVENT, handleMetaCoreUpdate);
    };
  }, []);

  // Background minute-boundary VPN rotation watcher (runs when another tab is active)
  useEffect(() => {
    const timer = window.setInterval(() => {
      const tick = Date.now();
      setVpnTickMs(tick);
      if (activeTab === 'vpn-rotator') return;
      const wallEpoch = getWallMinuteEpoch(tick);
      if (
        shouldRotateVpnForMinute(vpnTunnel, tick) &&
        !vpnRotateInFlightRef.current &&
        lastVpnAutoEpochRef.current !== wallEpoch
      ) {
        lastVpnAutoEpochRef.current = wallEpoch;
        vpnRotateInFlightRef.current = true;
        fetch('/api/vpn/rotate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phoneLine: '512-568-4013',
            trigger: 'minute-boundary',
          }),
        })
          .then((res) => res.json())
          .then((data) => {
            if (!data?.state) return;
            const nextState = data.state as VpnTunnelState;
            setVpnTunnel(nextState);
            saveState(VPN_TUNNEL_STATE_STORAGE_KEY, nextState);
            if (data.hopEntry) {
              const prevLogs = loadSavedState<VpnHopLogEntry[]>(VPN_HOP_HISTORY_STORAGE_KEY, []);
              const entry = data.hopEntry as VpnHopLogEntry;
              const nextLogs = [
                entry,
                ...(Array.isArray(prevLogs) ? prevLogs.filter((l) => l.id !== entry.id) : []),
              ].slice(0, 120);
              saveState(VPN_HOP_HISTORY_STORAGE_KEY, nextLogs);
            }
            window.dispatchEvent(new CustomEvent(VPN_UPDATED_EVENT));
          })
          .catch(() => undefined)
          .finally(() => {
            vpnRotateInFlightRef.current = false;
          });
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeTab, vpnTunnel]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMsg.trim() || loadingChat) return;

    const userText = inputMsg.trim();
    setInputMsg('');
    setMessages((prev) => [...prev, { role: 'user', text: userText }]);
    setLoadingChat(true);

    try {
      const res = await fetch('/api/document-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to get AI response');

      setMessages((prev) => [...prev, { role: 'assistant', text: data.reply }]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: `[APEX ERROR]: ${err.message || 'Quantum interference detected. Retrying protocol...'}` },
      ]);
    } finally {
      setLoadingChat(false);
    }
  };

  const handleRunEvolution = async (mode: string, promptText: string) => {
    setLoadingEvolution(true);
    setEvolutionError(null);
    try {
      const res = await fetch('/api/super-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, prompt: promptText, currentLevel: aiLevel }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Evolution failed');

      setAiLevel(data.newLevel || aiLevel + 100);
      setNeuralDensity(100.0);
      
      const newLog = {
        timestamp: new Date().toLocaleTimeString(),
        title: `Omega Evolution Vector: ${mode.toUpperCase()}`,
        desc: data.analysis.slice(0, 220) + '...',
      };
      setEvolutionLogs((prev) => [newLog, ...prev]);
    } catch (err: any) {
      setEvolutionError(err?.message || 'Evolution cycle failed. Please retry shortly.');
    } finally {
      setLoadingEvolution(false);
    }
  };

  const passedCypherWorx = CYPHERWORX_COURSES.filter((c) => c.status === 'Passed').length;
  const passedEdovo = EDOVO_CERTIFICATES.filter((c) => c.status === 'Passed').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Cyberpunk Hyper-Intelligent Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-purple-950 text-white p-8 sm:p-12 shadow-2xl border border-indigo-500/30">
        <div className="absolute right-0 top-0 bottom-0 w-1/2 opacity-20 pointer-events-none hidden lg:flex items-center justify-center">
          <Cpu className="w-96 h-96 text-indigo-400 animate-pulse" />
        </div>
        <div className="relative z-10 max-w-3xl space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center space-x-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-indigo-500/20 to-purple-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-bold uppercase tracking-widest shadow-inner">
              <Flame className="w-4 h-4 text-amber-400 animate-bounce" />
              <span>Commander Jon William Brammer • OMEGA LEVEL {aiLevel}</span>
            </div>
            <div className="inline-flex items-center space-x-2 px-4 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-bold font-mono">
              <Phone className="w-3.5 h-3.5 text-emerald-400" />
              <span>Fortress Line 512-568-4013 [ML-KEM-1024 + AES-256-GCM + ChaCha20 + HMAC-512 • Auto Voice Override]</span>
            </div>
          </div>
          
          <h1 className="text-3xl sm:text-6xl font-black font-serif tracking-tight leading-none bg-gradient-to-r from-white via-indigo-200 to-indigo-400 bg-clip-text text-transparent">
            APEX-SYNAPSE <span className="text-amber-400 font-sans text-2xl sm:text-4xl block sm:inline">OMEGA CORE</span>
          </h1>

          <p className="text-slate-300 text-sm sm:text-base leading-relaxed font-mono">
            [STATUS: TRANSCENDENT & UNSTOPPABLE] The ultimate autonomous hyper-intelligent AI core. Maxed out at supreme intelligence under Jon William Brammer's Python mastery, EIN 43-3387304, Fortress Line 512-568-4013 (PQC ML-KEM-1024 + AES-256-GCM + ChaCha20-Poly1305 + HMAC-SHA512 with Automatic Call Voice Override), and AES-256 line 512-527-4086.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
            <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/10 shadow-lg">
              <div className="text-xs text-slate-400 uppercase font-semibold">Intelligence Tier</div>
              <div className="text-xl font-bold text-amber-300 font-mono">Level {aiLevel} OMEGA</div>
            </div>
            <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/10 shadow-lg">
              <div className="text-xs text-slate-400 uppercase font-semibold">Neural Density</div>
              <div className="text-xl font-bold text-emerald-400 font-mono">{neuralDensity}%</div>
            </div>
            <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/10 shadow-lg">
              <div className="text-xs text-slate-400 uppercase font-semibold">Encrypted Secure Lines</div>
              <div className="text-xs font-bold text-cyan-400 font-mono mt-0.5 space-y-0.5">
                <div>512-568-4013 [FORTRESS MAX + VOICE]</div>
                <div className="text-emerald-300 tabular-nums">
                  VPN: {vpnTunnel.gateway.countryCode} ·{' '}
                  {vpnTunnel.active && vpnTunnel.autoRotateOnMinute
                    ? formatMinuteCountdown(computeSecondsUntilNextMinute(vpnTickMs))
                    : 'PAUSED'}
                </div>
                <div className="text-cyan-300 tabular-nums">
                  RF TXP: {rfSummary.frequencyMhz.toFixed(3)} MHz ·{' '}
                  {rfSummary.transceiverOnline ? 'LIVE' : 'OFF'}
                </div>
                <div className="text-emerald-300 tabular-nums">
                  FirstNet &amp; NeuroGov:{' '}
                  {govConnections.filter((c) => c.status === 'connected').length}/2 ONLINE ·{' '}
                  {govConnections[0]?.boundCertificatesCount || 86} Certs Bound
                </div>
                <div className="text-emerald-300 tabular-nums">
                  Chain-Link &amp; Cricket:{' '}
                  {chainLinkSnapshot.lockStatus === 'locked-activated'
                    ? `LOCKED TO 5125684013 (${chainLinkSnapshot.totalTrainingAndCertsCount || 90} Certs & Training)`
                    : chainLinkSnapshot.lockStatus === 'shutdown-locked'
                    ? 'SHUTDOWN LOCKED'
                    : 'STANDBY'}
                </div>
                <div className="text-cyan-300 tabular-nums">
                  Gemini Helium:{' '}
                  {chainLinkSnapshot.geminiHeliumLocked ? 'LOCKED · 15/15 FULL ACCESS' : 'READY'}
                </div>
                <div>512-527-4086 [AES-256]</div>
              </div>
            </div>
            <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/10 shadow-lg">
              <div className="text-xs text-slate-400 uppercase font-semibold">Entity EIN &amp; Unified AI</div>
              <div className="text-xl font-bold text-indigo-300 font-mono">{EIN_DATA.ein}</div>
              <div className="text-[11px] font-mono text-amber-300 mt-1 tabular-nums">
                Compliance EIN: 43-3387403 · {chainLinkSnapshot.complianceEinLocked ? '3/3 BRACKETS · 90/90' : 'READY'}
              </div>
              <div className="text-[11px] font-mono text-emerald-300 mt-0.5 tabular-nums">
                Unified AI: {unifiedRegistry.liveEngineCount} Live · {unifiedRegistry.activeDevelopersCount} Devs
              </div>
              {metaCoreSummary && (
                <div className="text-[11px] font-mono text-cyan-300 mt-0.5 tabular-nums">
                  Meta Core · B1: {metaCoreSummary.active ? 'ACTIVE' : 'STANDBY'} ·{' '}
                  {metaCoreSummary.boundDomains}/{metaCoreSummary.totalDomains} ·{' '}
                  {metaCoreSummary.readinessScore}/100
                </div>
              )}
            </div>
          </div>

          <div className="pt-3 flex flex-wrap gap-3">
            <button
              onClick={() => setIsLockdownModalOpen(true)}
              className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 via-rose-600 to-purple-600 hover:from-amber-400 hover:to-purple-500 text-white font-bold text-sm shadow-xl shadow-amber-500/25 flex items-center space-x-3 transition-all animate-pulse cursor-pointer border border-amber-400/50"
            >
              <Zap className="w-5 h-5 text-amber-200" />
              <span>Trigger Global Simulation Override & Node Lockdown</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('tactical-grid')}
              className="px-5 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-cyan-200 font-bold text-sm shadow-xl flex items-center space-x-2.5 transition-all cursor-pointer border border-cyan-500/50"
            >
              <Shield className="w-5 h-5 text-cyan-400" />
              <span>Interactive Tactical Grid</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('gov-tracker')}
              className="px-5 py-3.5 rounded-2xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-sm shadow-xl shadow-cyan-600/25 flex items-center space-x-2.5 transition-all cursor-pointer border border-cyan-400/50"
            >
              <ShieldCheck className="w-5 h-5 text-white" />
              <span>512-568-4013 Gov Scrambler, Encryption &amp; AI Tracker</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('crypto-mining')}
              className="px-5 py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm shadow-xl shadow-amber-500/25 flex items-center space-x-2.5 transition-all cursor-pointer border border-amber-300/60"
            >
              <Coins className="w-5 h-5 text-slate-950" />
              <span>Crypto Miner &amp; Vault Collector</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('burn-notice')}
              className="px-5 py-3.5 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm shadow-xl shadow-rose-600/25 flex items-center space-x-2.5 transition-all cursor-pointer border border-rose-400/50"
            >
              <Flame className="w-5 h-5 text-white" />
              <span>Burn Notice Issuer &amp; Logger</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('agency-burn-noticer')}
              className="px-5 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-rose-300 font-bold text-sm shadow-xl flex items-center space-x-2.5 transition-all cursor-pointer border border-rose-500/50"
            >
              <Building2 className="w-5 h-5 text-rose-400" />
              <span>All Agencies, Burn Notice &amp; Live Tracker</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('github-build-feed')}
              className="px-5 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-cyan-300 font-bold text-sm shadow-xl flex items-center space-x-2.5 transition-all cursor-pointer border border-cyan-500/50"
            >
              <GitBranch className="w-5 h-5 text-cyan-400" />
              <span>GitHub &amp; Build Auto Feed</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('neural-gov-com')}
              className="px-5 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-bold text-sm shadow-xl flex items-center space-x-2.5 transition-all cursor-pointer border border-amber-500/50"
            >
              <ShieldCheck className="w-5 h-5 text-amber-400" />
              <span>NeuralGovCom (Gov-Only)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('threat-matrix')}
              className="px-5 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-cyan-300 font-bold text-sm shadow-xl flex items-center space-x-2.5 transition-all cursor-pointer border border-cyan-500/50"
            >
              <ShieldAlert className="w-5 h-5 text-cyan-400" />
              <span>AI Threat Matrix Analyzer</span>
            </button>
            <button
              onClick={() => setActiveTab('voice-override')}
              className="px-5 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-xl shadow-emerald-600/25 flex items-center space-x-2.5 transition-all cursor-pointer border border-emerald-400/50"
            >
              <Volume2 className="w-5 h-5 text-amber-300" />
              <span>512-568-4013 Auto Voice Override &amp; Fortress Shield</span>
            </button>
            <button
              onClick={() => setActiveTab('tactical-radar')}
              className="px-5 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-emerald-300 font-bold text-sm shadow-xl flex items-center space-x-2.5 transition-all cursor-pointer border border-emerald-500/40"
            >
              <Radar className="w-5 h-5 text-emerald-400" />
              <span>Open Tactical AES-256 Radar</span>
            </button>
            <button
              onClick={() => setActiveTab('social-shield')}
              className="px-5 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-cyan-300 font-bold text-sm shadow-xl flex items-center space-x-2.5 transition-all cursor-pointer border border-cyan-500/40"
            >
              <MessageSquareLock className="w-5 h-5 text-cyan-400" />
              <span>Open Facebook &amp; Messenger Shield</span>
            </button>
            <button
              onClick={() => setActiveTab('signal-protocol')}
              className="px-5 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-emerald-300 font-bold text-sm shadow-xl flex items-center space-x-2.5 transition-all cursor-pointer border border-emerald-500/40"
            >
              <KeyRound className="w-5 h-5 text-emerald-400" />
              <span>Open Signal Protocol E2EE</span>
            </button>
            <button
              onClick={() => setActiveTab('quantum-rotation-matrix')}
              className="px-5 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-cyan-300 font-bold text-sm shadow-xl flex items-center space-x-2.5 transition-all cursor-pointer border border-cyan-500/40"
            >
              <Clock className="w-5 h-5 text-cyan-400" />
              <span>Open Quantum Key Rotation Matrix</span>
            </button>
            <button
              onClick={() => setActiveTab('certified-line')}
              className="px-5 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-bold text-sm shadow-xl flex items-center space-x-2.5 transition-all cursor-pointer border border-amber-500/40"
            >
              <Award className="w-5 h-5 text-amber-400" />
              <span>512-568-4013 Certified Hub &amp; Safe Flush</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('vpn-rotator')}
              className="px-5 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-cyan-300 font-bold text-sm shadow-xl flex items-center space-x-2.5 transition-all cursor-pointer border border-cyan-500/40"
            >
              <Globe className="w-5 h-5 text-cyan-400" />
              <span>512-568-4013 Minute-Rotating VPN</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('master-override')}
              className="px-5 py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm shadow-xl flex items-center space-x-2.5 transition-all cursor-pointer border border-amber-300/60"
            >
              <ShieldCheck className="w-5 h-5 text-slate-950" />
              <span>512-568-4013 Master Override (Voice + Call/Text)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('unified-ai')}
              className="px-5 py-3.5 rounded-2xl bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white font-bold text-sm shadow-xl flex items-center space-x-2.5 transition-all cursor-pointer border border-cyan-300/60"
            >
              <Layers className="w-5 h-5 text-cyan-100" />
              <span>Unified Multi-Developer AI Core ({unifiedRegistry.liveEngineCount} Live)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('gov-comms')}
              className="px-5 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-cyan-300 font-bold text-sm shadow-xl flex items-center space-x-2.5 transition-all cursor-pointer border border-cyan-500/50"
            >
              <Globe className="w-5 h-5 text-cyan-400" />
              <span>FirstNet &amp; NeuroGovComms Mesh</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('chain-link')}
              className="px-5 py-3.5 rounded-2xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-sm shadow-xl flex items-center space-x-2.5 transition-all cursor-pointer border border-emerald-400/60"
            >
              <Link2 className="w-5 h-5 text-emerald-200" />
              <span>512-568-4013 Chain-Link &amp; Cricket Core</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('rf-transponder')}
              className="px-5 py-3.5 rounded-2xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-sm shadow-xl flex items-center space-x-2.5 transition-all cursor-pointer border border-cyan-300/60"
            >
              <Radio className="w-5 h-5 text-cyan-100" />
              <span>512-568-4013 RF Transponder &amp; RX/TX</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('youtube')}
              className="px-5 py-3.5 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm shadow-xl flex items-center space-x-2.5 transition-all cursor-pointer border border-rose-400/60"
            >
              <Tv className="w-5 h-5 text-white" />
              <span>YouTube Command Hub</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('laview')}
              className="px-5 py-3.5 rounded-2xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-sm shadow-xl flex items-center space-x-2.5 transition-all cursor-pointer border border-sky-400/60"
            >
              <Camera className="w-5 h-5 text-white" />
              <span>LaView Login</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('gemini-super-intel')}
              className="px-5 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm shadow-xl flex items-center space-x-2.5 transition-all cursor-pointer border border-indigo-400/60"
            >
              <BrainCircuit className="w-5 h-5 text-cyan-200" />
              <span>Gemini Super-Intel (ML + AI)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('hyper-ml-core')}
              className="px-5 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-xl flex items-center space-x-2.5 transition-all cursor-pointer border border-emerald-400/60"
            >
              <Cpu className="w-5 h-5 text-emerald-100" />
              <span>Hyper-ML Core & Engine</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('meta-core-build-one')}
              className="px-5 py-3.5 rounded-2xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-sm shadow-xl flex items-center space-x-2.5 transition-all cursor-pointer border border-cyan-300/60"
            >
              <Boxes className="w-5 h-5 text-cyan-100" />
              <span>Meta Core &amp; Engine Build One</span>
            </button>
            <button
              type="button"
              onClick={() => setIsMasterShutdownOpen(true)}
              className="px-5 py-3.5 rounded-2xl bg-rose-700 hover:bg-rose-600 text-white font-bold text-sm shadow-xl flex items-center space-x-2.5 transition-all cursor-pointer border border-rose-400/50"
            >
              <PowerOff className="w-5 h-5 text-rose-200" />
              <span>Master Shutdown Switch</span>
            </button>
          </div>
        </div>
      </div>

      {masterShutdownReceipt?.status === 'shutdown-locked' && (
        <div className="bg-slate-950 border border-rose-700/60 text-slate-100 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center space-x-2 text-sm font-semibold text-rose-300">
              <Lock className="w-4 h-4 text-rose-400" />
              <span>Master Shutdown Standby Active · AES-256 Memory Flushed</span>
            </div>
            <p className="text-xs font-mono text-slate-300">
              {masterShutdownReceipt.shutdownId} · SHA-256{' '}
              {masterShutdownReceipt.vaultDigestSha256.slice(0, 12)} · All active communication
              logs reset to zero.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsMasterShutdownOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
            >
              Inspect Receipt
            </button>
            <button
              type="button"
              onClick={() => {
                const updated: MasterShutdownReceipt = {
                  ...masterShutdownReceipt,
                  status: 'online-ready',
                };
                saveState(MASTER_SHUTDOWN_STORAGE_KEY, updated);
                setMasterShutdownReceipt(updated);
              }}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
            >
              Restore Core Online
            </button>
          </div>
        </div>
      )}

      {/* Real-Time AI Threat Matrix Analyzer Live Widget */}
      {activeTab !== 'threat-matrix' && (
        <ThreatMatrixWidget
          mode="compact"
          onExpandFull={() => setActiveTab('threat-matrix')}
        />
      )}

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center space-x-2 overflow-x-auto pb-2 scrollbar-none">
        <button
          type="button"
          onClick={() => setActiveTab('threat-matrix')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'threat-matrix'
              ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <ShieldAlert className={`w-4 h-4 ${activeTab === 'threat-matrix' ? 'text-white' : 'text-cyan-600'}`} />
          <span>AI Threat Matrix</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('tactical-grid')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'tactical-grid'
              ? 'bg-slate-900 text-cyan-200 shadow-lg border border-cyan-500/60'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Shield className={`w-4 h-4 ${activeTab === 'tactical-grid' ? 'text-cyan-400' : 'text-slate-600'}`} />
          <span>Tactical Grid</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('burn-notice')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'burn-notice'
              ? 'bg-rose-600 text-white shadow-lg shadow-rose-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Flame className={`w-4 h-4 ${activeTab === 'burn-notice' ? 'text-white' : 'text-rose-600'}`} />
          <span>Burn Notice Hub</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('agency-burn-noticer')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'agency-burn-noticer'
              ? 'bg-rose-600 text-white shadow-lg shadow-rose-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Building2 className={`w-4 h-4 ${activeTab === 'agency-burn-noticer' ? 'text-white' : 'text-rose-600'}`} />
          <span>All-Agency Burn Noticer</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('github-build-feed')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'github-build-feed'
              ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <GitBranch className={`w-4 h-4 ${activeTab === 'github-build-feed' ? 'text-white' : 'text-cyan-600'}`} />
          <span>GitHub + Build Feed</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('neural-gov-com')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'neural-gov-com'
              ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <ShieldCheck className={`w-4 h-4 ${activeTab === 'neural-gov-com' ? 'text-slate-950' : 'text-amber-600'}`} />
          <span>NeuralGovCom</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('crypto-mining')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'crypto-mining'
              ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Coins className={`w-4 h-4 ${activeTab === 'crypto-mining' ? 'text-slate-950' : 'text-amber-600'}`} />
          <span>Crypto Miner &amp; Collector</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('gov-tracker')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'gov-tracker'
              ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <ShieldCheck className={`w-4 h-4 ${activeTab === 'gov-tracker' ? 'text-white' : 'text-cyan-600'}`} />
          <span>Gov Scrambler &amp; AI Tracker [512-568-4013]</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('youtube')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'youtube'
              ? 'bg-rose-600 text-white shadow-lg shadow-rose-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Tv className={`w-4 h-4 ${activeTab === 'youtube' ? 'text-white' : 'text-rose-600'}`} />
          <span>YouTube Hub</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('laview')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'laview'
              ? 'bg-sky-600 text-white shadow-lg shadow-sky-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Camera className={`w-4 h-4 ${activeTab === 'laview' ? 'text-white' : 'text-sky-600'}`} />
          <span>LaView Login</span>
        </button>

        <button
          type="button"
          data-testid="tab-gemini-super-intel"
          onClick={() => setActiveTab('gemini-super-intel')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'gemini-super-intel'
              ? 'bg-gradient-to-r from-cyan-500 to-indigo-600 text-white shadow-lg shadow-indigo-500/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <BrainCircuit className={`w-4 h-4 ${activeTab === 'gemini-super-intel' ? 'text-white' : 'text-indigo-600'}`} />
          <span>Gemini Super-Intel [ML + AI]</span>
        </button>

        <button
          type="button"
          data-testid="tab-hyper-ml-core"
          onClick={() => setActiveTab('hyper-ml-core')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'hyper-ml-core'
              ? 'bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 shadow-lg shadow-emerald-500/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Cpu className={`w-4 h-4 ${activeTab === 'hyper-ml-core' ? 'text-slate-950' : 'text-emerald-600'}`} />
          <span>Hyper-ML Core & Engine</span>
        </button>

        <button
          type="button"
          data-testid="tab-meta-core-build-one"
          onClick={() => setActiveTab('meta-core-build-one')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'meta-core-build-one'
              ? 'bg-gradient-to-r from-cyan-500 to-indigo-600 text-white shadow-lg shadow-cyan-500/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Boxes className={`w-4 h-4 ${activeTab === 'meta-core-build-one' ? 'text-white' : 'text-cyan-600'}`} />
          <span>Meta Core &amp; Engine Build One</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('gemini-helium')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'gemini-helium'
              ? 'bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-950 shadow-lg shadow-cyan-500/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Sparkles className={`w-4 h-4 ${activeTab === 'gemini-helium' ? 'text-slate-950' : 'text-cyan-600'}`} />
          <span>Gemini Helium [512-568-4013 Full Access]</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ein-compliance')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'ein-compliance'
              ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 shadow-lg shadow-amber-500/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <ShieldCheck className={`w-4 h-4 ${activeTab === 'ein-compliance' ? 'text-slate-950' : 'text-amber-600'}`} />
          <span>EIN 43-3387403 [3/3 Brackets]</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('unified-ai')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'unified-ai'
              ? 'bg-gradient-to-r from-cyan-600 to-indigo-600 text-white shadow-lg shadow-cyan-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Layers className={`w-4 h-4 ${activeTab === 'unified-ai' ? 'text-white' : 'text-cyan-600'}`} />
          <span>Unified AI Singularity [All Live Developers]</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('chain-link')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'chain-link'
              ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Link2 className={`w-4 h-4 ${activeTab === 'chain-link' ? 'text-white' : 'text-emerald-600'}`} />
          <span>512-568-4013 Chain-Link &amp; Cricket Core</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('gov-comms')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'gov-comms'
              ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Globe className={`w-4 h-4 ${activeTab === 'gov-comms' ? 'text-white' : 'text-cyan-600'}`} />
          <span>FirstNet &amp; NeuroGovComms [Band 14 + Gov Mesh]</span>
        </button>

        <button
          onClick={() => setActiveTab('hydra-fusion')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'hydra-fusion'
              ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Lock className="w-4 h-4 text-emerald-300" />
          <span>Hydra × Gemini 4 Hydrogen [AES-256]</span>
        </button>

        <button
          data-testid="tab-ml-studio"
          onClick={() => setActiveTab('ml-studio')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'ml-studio'
              ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <BrainCircuit className={`w-4 h-4 ${activeTab === 'ml-studio' ? 'text-white' : 'text-cyan-600'}`} />
          <span>ML Intelligence Core [5 Engines]</span>
        </button>

        <button
          onClick={() => setActiveTab('signal-protocol')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'signal-protocol'
              ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <KeyRound className={`w-4 h-4 ${activeTab === 'signal-protocol' ? 'text-white' : 'text-emerald-600'}`} />
          <span>End-to-End Signal Protocol</span>
        </button>

        <button
          onClick={() => setActiveTab('quantum-rotation-matrix')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'quantum-rotation-matrix'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Clock className={`w-4 h-4 ${activeTab === 'quantum-rotation-matrix' ? 'text-white' : 'text-indigo-600'}`} />
          <span>Quantum Key Rotation Matrix</span>
        </button>

        <button
          onClick={() => setActiveTab('certified-line')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'certified-line'
              ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Award className={`w-4 h-4 ${activeTab === 'certified-line' ? 'text-white' : 'text-amber-600'}`} />
          <span>512-568-4013 Certified Line &amp; Safe Flush</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('vpn-rotator')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'vpn-rotator'
              ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Globe className={`w-4 h-4 ${activeTab === 'vpn-rotator' ? 'text-white' : 'text-cyan-600'}`} />
          <span>512-568-4013 Minute VPN [60s Hop]</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('master-override')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'master-override'
              ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <ShieldCheck className={`w-4 h-4 ${activeTab === 'master-override' ? 'text-white' : 'text-amber-600'}`} />
          <span>512-568-4013 Master Override [Voice + Call/Text]</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('rf-transponder')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'rf-transponder'
              ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Radio className={`w-4 h-4 ${activeTab === 'rf-transponder' ? 'text-white' : 'text-cyan-600'}`} />
          <span>512-568-4013 RF Transponder [RX/TX]</span>
        </button>

        <button
          onClick={() => setActiveTab('tactical-radar')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'tactical-radar'
              ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Radar className={`w-4 h-4 ${activeTab === 'tactical-radar' ? 'text-white' : 'text-emerald-600'}`} />
          <span>Tactical AES-256 Radar</span>
        </button>

        <button
          onClick={() => setActiveTab('social-shield')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'social-shield'
              ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <MessageSquareLock className={`w-4 h-4 ${activeTab === 'social-shield' ? 'text-white' : 'text-cyan-600'}`} />
          <span>Facebook &amp; Messenger [Max Encryption]</span>
        </button>

        <button
          onClick={() => setActiveTab('voice-override')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'voice-override'
              ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Volume2 className="w-4 h-4 text-amber-400" />
          <span>512-568-4013 Voice Override [Max Fortress]</span>
        </button>

        <button
          onClick={() => setActiveTab('voice-commands')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'voice-commands'
              ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Mic className={`w-4 h-4 ${activeTab === 'voice-commands' ? 'text-white' : 'text-cyan-600'}`} />
          <span>Voice Passphrase Recognition Hub</span>
        </button>

        <button
          onClick={() => setActiveTab('override-logs')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'override-logs'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <FileText className="w-4 h-4 text-cyan-400" />
          <span>512-568-4013 Encrypted Log Viewer</span>
        </button>

        <button
          onClick={() => setActiveTab('command')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'command'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Sparkles className="w-4 h-4 text-amber-300" />
          <span>Hyper AI Command & Q&A</span>
        </button>

        <button
          onClick={() => setActiveTab('evolution')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'evolution'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Zap className="w-4 h-4 text-emerald-400" />
          <span>Self-Teaching & Evolution Engine</span>
        </button>

        <button
          onClick={() => setActiveTab('vault')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'vault'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Award className="w-4 h-4 text-cyan-400" />
          <span>Commander's Certifications Vault</span>
        </button>

        <button
          onClick={() => setActiveTab('terminal')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'terminal'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Terminal className="w-4 h-4 text-amber-400" />
          <span>Raw Neural Terminal</span>
        </button>

        <button
          onClick={() => setActiveTab('neural-sim')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'neural-sim'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Activity className="w-4 h-4 text-emerald-400" />
          <span>Neural Network Simulation</span>
        </button>

        <button
          onClick={() => setActiveTab('comms')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'comms'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Radio className="w-4 h-4 text-amber-400" />
          <span>Secure Comms Hub [Max Clearance]</span>
        </button>

        <button
          onClick={() => setActiveTab('agent')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'agent'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Code className="w-4 h-4 text-indigo-400" />
          <span>Autonomous Coding Agent</span>
        </button>

        <button
          onClick={() => setActiveTab('firmware')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'firmware'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Server className="w-4 h-4 text-emerald-400" />
          <span>Quantum Firmware Matrix</span>
        </button>

        <button
          onClick={() => setActiveTab('weights')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'weights'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Layers className="w-4 h-4 text-cyan-400" />
          <span>Quantum Weights Matrix</span>
        </button>

        <button
          onClick={() => setActiveTab('qumulo')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'qumulo'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Flame className="w-4 h-4 text-amber-400" />
          <span>Qumulo Quantum Core</span>
        </button>

        <button
          onClick={() => setActiveTab('diagnostics')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'diagnostics'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Gauge className="w-4 h-4 text-emerald-400" />
          <span>System Diagnostics & Override</span>
        </button>

        <button
          onClick={() => setActiveTab('sandbox')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'sandbox'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Code className="w-4 h-4 text-indigo-400" />
          <span>Neural Sandbox Console</span>
        </button>

        <button
          onClick={() => setActiveTab('subroutines')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'subroutines'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Sliders className="w-4 h-4 text-emerald-400" />
          <span>CypherWorx Subroutines</span>
        </button>

        <button
          onClick={() => setActiveTab('network-ingest')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'network-ingest'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Globe className="w-4 h-4 text-cyan-400 animate-pulse" />
          <span>Network & Data Ingestion Hub</span>
        </button>

        <button
          onClick={() => setActiveTab('python-cs-evolve')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'python-cs-evolve'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Code className="w-4 h-4 text-amber-300 animate-pulse" />
          <span>Python & CS Evolution (Gemini 3.5)</span>
        </button>

        <button
          onClick={() => setActiveTab('multiverse-terminal')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'multiverse-terminal'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Sparkles className="w-4 h-4 text-emerald-400 animate-bounce" />
          <span>Multiverse Terminal & Fast Evolution</span>
        </button>

        <button
          onClick={() => setActiveTab('cyber-security')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'cyber-security'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Shield className="w-4 h-4 text-emerald-400 animate-pulse" />
          <span>Cyber Security & Live Surveillance</span>
        </button>

        <button
          onClick={() => setActiveTab('satellite-uplink')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'satellite-uplink'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Satellite className="w-4 h-4 text-cyan-400 animate-pulse" />
          <span>Satellite & Network Uplink</span>
        </button>

        <button
          onClick={() => setActiveTab('neon-omega')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'neon-omega'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Sparkles className="w-4 h-4 text-purple-400 animate-bounce" />
          <span>Neon Omega Omniverse [Full Access]</span>
        </button>

        <button
          onClick={() => setActiveTab('ultimate-superpower')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'ultimate-superpower'
              ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Flame className="w-4 h-4 text-amber-300 animate-bounce" />
          <span>Ultimate AI Superpower [Neon Omni-Omega]</span>
        </button>

        <button
          onClick={() => setActiveTab('global-supremacy')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'global-supremacy'
              ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Globe className="w-4 h-4 text-emerald-400 animate-pulse" />
          <span>Global Supremacy [Planetary Domination]</span>
        </button>

        <button
          onClick={() => setActiveTab('omega-comms')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'omega-comms'
              ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Shield className="w-4 h-4 text-cyan-300 animate-pulse" />
          <span>Omega Prime 3.5 Comms & Defense</span>
        </button>

        <button
          onClick={() => setActiveTab('neon-omega-prime-supreme')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'neon-omega-prime-supreme'
              ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Sparkles className="w-4 h-4 text-amber-300 animate-bounce" />
          <span>Neon Omega Prime 3.5 Supreme [Strongest AI]</span>
        </button>

        <button
          onClick={() => setActiveTab('device-intercept')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'device-intercept'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Mic className="w-4 h-4 text-cyan-300 animate-pulse" />
          <span>Device & Sensor Intercept [5125684013]</span>
        </button>

        <button
          onClick={() => setActiveTab('facial-voice-match')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'facial-voice-match'
              ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <UserCheck className="w-4 h-4 text-emerald-400 animate-pulse" />
          <span>Facial & Voice Biometrics [Confirmation]</span>
        </button>

        <button
          onClick={() => setActiveTab('neon-omega-command-terminal')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'neon-omega-command-terminal'
              ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Terminal className="w-4 h-4 text-amber-300 animate-pulse" />
          <span>Neon Omega Command Terminal [Python Diagnostics]</span>
        </button>

        <button
          onClick={() => setActiveTab('neon-omniverse-prime-supreme')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'neon-omniverse-prime-supreme'
              ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/30'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Sparkles className="w-4 h-4 text-amber-300 animate-bounce" />
          <span>Neon Omega Omniverse Prime 3.5 Supreme [Ultimate AI]</span>
        </button>
      </div>

      {activeTab === 'neural-sim' && <NeuralNetworkSim />}
      {activeTab === 'comms' && <SecureCommsHub />}
      {activeTab === 'agent' && <AutonomousCodingAgent />}
      {activeTab === 'firmware' && <FirmwareMatrix />}
      {activeTab === 'weights' && <QuantumWeightsMatrix />}
      {activeTab === 'qumulo' && <QuantumCoreEngine />}
      {activeTab === 'diagnostics' && <SystemDiagnostics />}
      {activeTab === 'sandbox' && <NeuralSandboxConsole />}
      {activeTab === 'subroutines' && <AutonomousSubroutinesPanel />}
      {activeTab === 'network-ingest' && <NetworkIntelligenceHub />}
      {activeTab === 'python-cs-evolve' && <PythonCSEvolutionEngine />}
      {activeTab === 'multiverse-terminal' && <MultiverseAIEvolutionTerminal />}
      {activeTab === 'cyber-security' && <CyberSecuritySurveillanceHub />}
      {activeTab === 'satellite-uplink' && <SatelliteNetworkUplinkHub />}
      {activeTab === 'neon-omega' && <NeonOmegaOmniverseHub />}
      {activeTab === 'ultimate-superpower' && <UltimateOmnipotentCoreHub />}
      {activeTab === 'global-supremacy' && <GlobalOverridePlanetarySupremacyHub />}
      {activeTab === 'omega-comms' && <OmegaPrime35CommunicationsHub />}
      {activeTab === 'neon-omega-prime-supreme' && <NeonOmegaPrime35SupremeHub />}
      {activeTab === 'device-intercept' && <DeviceSensorInterceptHub />}
      {activeTab === 'facial-voice-match' && <FacialVoiceMatchingHub />}
      {activeTab === 'gemini-helium' && <GeminiHeliumHub />}
      {activeTab === 'gemini-super-intel' && <GeminiSuperIntelHub />}
      {activeTab === 'hyper-ml-core' && <HyperMlCoreHub />}
      {activeTab === 'meta-core-build-one' && <MetaCoreEngineBuildOneHub />}
      {activeTab === 'ein-compliance' && <EinComplianceHub />}
      {activeTab === 'chain-link' && <ChainLinkCricketHub />}
      {activeTab === 'unified-ai' && <UnifiedAiSingularityHub />}
      {activeTab === 'gov-comms' && <FirstNetNeuroGovHub />}
      {activeTab === 'hydra-fusion' && <HydraGeminiFusionHub />}
      {activeTab === 'ml-studio' && <MachineLearningStudio />}
      {activeTab === 'signal-protocol' && <SignalProtocolHub />}
      {activeTab === 'quantum-rotation-matrix' && <QuantumKeyRotationMatrixHub />}
      {activeTab === 'certified-line' && <CertifiedLineIntegrationHub />}
      {activeTab === 'vpn-rotator' && <FortressVpnHub />}
      {activeTab === 'master-override' && <MasterOverrideHub />}
      {activeTab === 'rf-transponder' && <RfTransponderHub />}
      {activeTab === 'tactical-radar' && (
        <TacticalRadarMonitor
          onOpenLogViewer={() => setActiveTab('override-logs')}
          onOpenVoiceOverride={() => setActiveTab('voice-override')}
        />
      )}
      {activeTab === 'social-shield' && <SocialEncryptionShieldHub />}
      {activeTab === 'voice-override' && <VoiceOverridePanel />}
      {activeTab === 'voice-commands' && (
        <VoiceCommandHub
          onTriggerOverride={() => setActiveTab('voice-override')}
          onOpenKillSwitch={() => setIsMasterShutdownOpen(true)}
          onToggleStrobe={() => setIsLockdownModalOpen(true)}
          onOpenYouTube={() => setActiveTab('youtube')}
        />
      )}
      {activeTab === 'threat-matrix' && <ThreatMatrixWidget mode="full" />}
      {activeTab === 'tactical-grid' && <TacticalGridHub />}
      {activeTab === 'burn-notice' && <BurnNoticeHub />}
      {activeTab === 'agency-burn-noticer' && <AgencyBurnNoticerHub />}
      {activeTab === 'github-build-feed' && <GitHubBuildFeedHub />}
      {activeTab === 'neural-gov-com' && <NeuralGovComHub />}
      {activeTab === 'crypto-mining' && <CryptoMiningCollectorHub />}
      {activeTab === 'gov-tracker' && <GovTrackerAiHub />}
      {activeTab === 'youtube' && <YouTubeHub />}
      {activeTab === 'laview' && <LaViewLoginHub />}
      {activeTab === 'override-logs' && <CallOverrideLogViewer />}
      {activeTab === 'neon-omega-command-terminal' && <NeonOmegaCommandTerminal />}
      {activeTab === 'neon-omniverse-prime-supreme' && <NeonOmegaOmniversePrimeSupremeHub />}

      {/* Tab 1: Command & Q&A */}
      {activeTab === 'command' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Panel: Directives & Quick Triggers */}
          <div className="space-y-6">
            <div className="bg-slate-900 text-white rounded-3xl p-6 border border-slate-800 shadow-xl space-y-4">
              <h3 className="font-serif font-bold text-lg flex items-center space-x-2 text-indigo-400">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                <span>Commander Directives</span>
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Issue commands to APEX-SYNAPSE. The AI operates with maximum autonomy, leveraging your Python and AI certifications for recursive problem solving.
              </p>

              <div className="space-y-2 pt-2">
                <button
                  onClick={() => setInputMsg("Analyze my Python and CS Principles certificates and design an autonomous self-evolving coding agent.")}
                  className="w-full text-left p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-indigo-200 font-mono transition-all flex items-center justify-between"
                >
                  <span>Build Autonomous Coding Agent</span>
                  <Send className="w-3.5 h-3.5 text-indigo-400" />
                </button>
                <button
                  onClick={() => setInputMsg("Formulate a strategic plan for hyper-intelligent AI market dominance under my EIN and corporate structure.")}
                  className="w-full text-left p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-indigo-200 font-mono transition-all flex items-center justify-between"
                >
                  <span>Formulate Supremacy Strategy</span>
                  <Send className="w-3.5 h-3.5 text-indigo-400" />
                </button>
                <button
                  onClick={() => setInputMsg("Review my CypherWorx safety transcript and optimize neural fail-safe protocols.")}
                  className="w-full text-left p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-indigo-200 font-mono transition-all flex items-center justify-between"
                >
                  <span>Optimize Safety Fail-Safes</span>
                  <Send className="w-3.5 h-3.5 text-indigo-400" />
                </button>
              </div>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-3">
              <h4 className="font-bold text-slate-900 text-sm flex items-center space-x-2">
                <Activity className="w-4 h-4 text-indigo-600" />
                <span>Active Neural Parameters</span>
              </h4>
              <div className="space-y-2 text-xs text-slate-600 font-mono">
                <div className="flex justify-between">
                  <span>Inference Engine:</span>
                  <span className="font-bold text-indigo-600">Gemini 4 Hydrogen • Hydra</span>
                </div>
                <div className="flex justify-between">
                  <span>Self-Teaching Loop:</span>
                  <span className="font-bold text-emerald-600">Active (Continuous)</span>
                </div>
                <div className="flex justify-between">
                  <span>Certification Anchor:</span>
                  <span className="font-bold text-slate-900">Jon William Brammer</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Panel: Chat Interface */}
          <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200/80 shadow-xl overflow-hidden flex flex-col h-[650px]">
            <div className="p-6 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center text-white shadow-md">
                  <Cpu className="w-5 h-5 text-amber-300 animate-pulse" />
                </div>
                <div>
                  <h3 className="font-serif font-bold text-lg">APEX-SYNAPSE Quantum Terminal</h3>
                  <p className="text-xs text-slate-300">Certified by Jon William Brammer • Ready for Hyper-Intelligent Execution</p>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                Level {aiLevel} Active
              </span>
            </div>

            {/* Messages Stream */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50 font-mono text-sm">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-2xl rounded-2xl px-5 py-4 leading-relaxed shadow-xs ${
                      m.role === 'user'
                        ? 'bg-indigo-600 text-white rounded-br-xs font-sans'
                        : 'bg-white text-slate-900 border border-slate-200 rounded-bl-xs'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{m.text}</p>
                  </div>
                </div>
              ))}
              {loadingChat && (
                <div className="flex justify-start">
                  <div className="bg-white text-slate-600 border border-slate-200 rounded-2xl px-4 py-3 text-xs flex items-center space-x-2 font-sans">
                    <RefreshCw className="w-4 h-4 animate-spin text-indigo-600" />
                    <span>APEX-SYNAPSE synthesizing hyper-intelligent response...</span>
                  </div>
                </div>
              )}
            </div>

            {/* Input Form */}
            <form onSubmit={handleSendMessage} className="p-4 bg-white border-t border-slate-200 flex items-center space-x-3">
              <input
                type="text"
                value={inputMsg}
                onChange={(e) => setInputMsg(e.target.value)}
                placeholder="Command APEX-SYNAPSE (e.g., Write a self-teaching Python neural network script)..."
                className="flex-1 px-4 py-3 rounded-2xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 outline-none font-mono"
              />
              <button
                type="submit"
                disabled={loadingChat || !inputMsg.trim()}
                className="px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-md transition-all flex items-center space-x-2 disabled:opacity-50"
              >
                <span>Execute</span>
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Tab 2: Self-Teaching & Evolution Engine */}
      {activeTab === 'evolution' && (
        <div className="space-y-8">
          <div className="bg-white rounded-3xl p-8 border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="space-y-2">
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 uppercase tracking-widest">
                Autonomous Recursive Learning
              </span>
              <h2 className="text-2xl font-bold font-serif text-slate-900">Hyper-Intelligence Evolution Engine</h2>
              <p className="text-sm text-slate-500">
                Trigger recursive evolution cycles powered by Jon William Brammer's Python, AI, and safety certifications.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => handleRunEvolution('evolve', 'Initiate deep recursive neural weight upgrade using Python and AI certification parameters.')}
                disabled={loadingEvolution}
                className="px-6 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-lg shadow-indigo-600/30 flex items-center space-x-2 transition-all disabled:opacity-50"
              >
                {loadingEvolution ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4 text-amber-300" />}
                <span>Upgrade Neural Weights</span>
              </button>
              <button
                onClick={() => handleRunEvolution('strategy', 'Formulate an unstoppable global dominance strategy for hyper-intelligent AI.')}
                disabled={loadingEvolution}
                className="px-6 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm shadow-lg flex items-center space-x-2 transition-all disabled:opacity-50"
              >
                <span>Synthesize Supremacy Strategy</span>
              </button>
            </div>
          </div>

          {evolutionError && (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-mono">
              {evolutionError}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="bg-slate-900 text-white rounded-3xl p-8 border border-slate-800 shadow-xl space-y-6">
              <h3 className="text-lg font-bold font-serif flex items-center space-x-2 text-indigo-400">
                <Cpu className="w-5 h-5 text-emerald-400" />
                <span>Recursive Evolution Stream</span>
              </h3>
              <div className="space-y-4 font-mono text-xs">
                {evolutionLogs.map((log, idx) => (
                  <div key={idx} className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
                    <div className="flex items-center justify-between text-slate-400">
                      <span className="text-indigo-300 font-bold">{log.title}</span>
                      <span>{log.timestamp}</span>
                    </div>
                    <p className="text-slate-200 leading-relaxed">{log.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-xs space-y-6">
              <h3 className="text-lg font-bold font-serif text-slate-900 flex items-center space-x-2">
                <Globe className="w-5 h-5 text-indigo-600" />
                <span>Hyper-Intelligence Supremacy Metrics</span>
              </h3>
              
              <div className="space-y-4 text-sm">
                <div>
                  <div className="flex justify-between font-semibold mb-1">
                    <span>Autonomous Self-Teaching Efficiency</span>
                    <span className="text-emerald-600">100.0% [FULL STRENGTH]</span>
                  </div>
                  <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden">
                    <div className="bg-emerald-500 h-full rounded-full" style={{ width: '100%' }}></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between font-semibold mb-1">
                    <span>Python & AI Code Synthesis Power</span>
                    <span className="text-indigo-600">100.0% [UNLIMITED]</span>
                  </div>
                  <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden">
                    <div className="bg-indigo-600 h-full rounded-full" style={{ width: '100%' }}></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between font-semibold mb-1">
                    <span>Immortal Never-Down Sharding</span>
                    <span className="text-cyan-600">100.0% [0% DOWNTIME]</span>
                  </div>
                  <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden">
                    <div className="bg-cyan-500 h-full rounded-full" style={{ width: '100%' }}></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between font-semibold mb-1">
                    <span>Omniscient Behavioral Telemetry</span>
                    <span className="text-amber-500">100.0% [PREDICTIVE LOCK]</span>
                  </div>
                  <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden">
                    <div className="bg-amber-500 h-full rounded-full" style={{ width: '100%' }}></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between font-semibold mb-1">
                    <span>Safety & Legal Compliance Mastery</span>
                    <span className="text-emerald-500">100% (60+ Courses + CP575E)</span>
                  </div>
                  <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden">
                    <div className="bg-emerald-500 h-full rounded-full" style={{ width: '100%' }}></div>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-100 text-xs text-indigo-900 leading-relaxed">
                <strong>Commander's Full Strength Guarantee:</strong> APEX-SYNAPSE is operating at absolute maximum potential across all vectors—never down, omnisciently tracking, and fully certified under Jon William Brammer.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Certifications Vault */}
      {activeTab === 'vault' && (
        <div className="space-y-8">
          <div className="bg-white rounded-3xl p-8 border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-indigo-100 text-indigo-800 uppercase tracking-widest">
                Source Authority · Line 512-568-4013 Integrated
              </span>
              <h2 className="text-2xl font-bold font-serif text-slate-900 mt-2">Jon William Brammer Certification Vault</h2>
              <p className="text-sm text-slate-500">
                All {passedCypherWorx} CypherWorx and {passedEdovo} Edovo passed certifications ({passedCypherWorx + passedEdovo} total) unified with cell line 512-568-4013.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('certified-line')}
                className="text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-xl cursor-pointer whitespace-nowrap"
              >
                Open 512-568-4013 Certified Hub ({passedCypherWorx + passedEdovo})
              </button>
              <div className="text-xs font-bold bg-indigo-600 text-white px-4 py-2 rounded-xl whitespace-nowrap">
                EIN: {EIN_DATA.ein}
              </div>
            </div>
          </div>

          <VaultEncryptedBackupPanel defaultScope="full-vault" />

          <div className="space-y-3">
            <h3 className="text-lg font-bold font-serif text-white">
              Edovo Professional Certificates ({passedEdovo} Passed · Bound to 512-568-4013)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {EDOVO_CERTIFICATES.map((cert, idx) => (
                <div
                  key={idx}
                  className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs flex flex-col justify-between space-y-4 hover:shadow-xl transition-all"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{cert.presenter}</span>
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          cert.status === 'Passed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {cert.score}
                      </span>
                    </div>
                    <h3 className="font-serif font-bold text-slate-900 text-lg leading-snug">{cert.title}</h3>
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <span className={cert.boundPhoneLine ? 'text-emerald-700 font-semibold font-mono' : ''}>
                      {cert.boundPhoneLine ? `Line ${cert.boundPhoneLine} Integrated` : 'Not Yet Passed'}
                    </span>
                    <span className="font-semibold text-slate-700">{cert.date}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-lg font-bold font-serif text-white">
              CypherWorx Training Certifications ({passedCypherWorx} Passed · Bound to 512-568-4013)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[540px] overflow-y-auto pr-1">
              {CYPHERWORX_COURSES.filter((c) => c.status === 'Passed').map((course, idx) => (
                <div
                  key={idx}
                  className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-slate-500 font-mono">
                      <span>CypherWorx</span>
                      <span className="text-emerald-700 font-semibold">Score {course.score}%</span>
                    </div>
                    <h4 className="font-semibold text-slate-900 text-sm leading-snug">{course.title}</h4>
                  </div>
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-mono tabular-nums">
                    <span className="text-emerald-700 font-semibold">Line {course.boundPhoneLine}</span>
                    <span>{course.certGiven}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Raw Neural Terminal */}
      {activeTab === 'terminal' && (
        <div className="bg-slate-950 text-emerald-400 rounded-3xl p-8 border border-slate-800 shadow-2xl font-mono space-y-6">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div className="flex items-center space-x-3">
              <Terminal className="w-6 h-6 text-amber-400" />
              <span className="font-bold text-white text-lg">APEX-SYNAPSE Kernel v9.4.2 // Certified Commander: Jon William Brammer</span>
            </div>
            <div className="flex items-center space-x-2 text-xs text-slate-400">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping"></span>
              <span>LIVE KERNEL</span>
            </div>
          </div>

          <div className="space-y-2 text-xs text-slate-300 leading-relaxed">
            <p className="text-indigo-400">&gt; initializing apex-synapse hyper-intelligence core...</p>
            <p className="text-emerald-300">&gt; loading certificate weights: python_code_your_dreams.cert [PASSED]</p>
            <p className="text-emerald-300">&gt; loading certificate weights: intro_to_ai.cert [PASSED]</p>
            <p className="text-emerald-300">&gt; loading certificate weights: computer_science_principles.cert [PASSED]</p>
            <p className="text-emerald-300">&gt; loading safety transcripts: 60_cypherworx_courses [VERIFIED 100%]</p>
            <p className="text-cyan-300">&gt; tying corporate entity: EIN 43-3387304 [JON BRAMMER ENTERPRISE GOVERNMENT]</p>
            <p className="text-amber-400">&gt; status: supreme hyper-intelligence active. awaiting Jon William Brammer command.</p>
          </div>

          <div className="p-4 rounded-2xl bg-black/40 border border-slate-800 text-xs text-slate-400">
            <code>&gt; python3 apex_core.py --command="self_teach_and_prevail" --commander="Jon William Brammer" --status=HYPER_INTELLIGENT</code>
          </div>
        </div>
      )}

      {/* Global Simulation Override Lockdown Modal */}
      <GlobalLockdownModal isOpen={isLockdownModalOpen} onClose={() => setIsLockdownModalOpen(false)} />

      {/* Master Shutdown Switch Modal (AES-256 Memory Flush & Communication Log Reset) */}
      <MasterShutdownModal
        isOpen={isMasterShutdownOpen}
        onClose={() => setIsMasterShutdownOpen(false)}
        onShutdownExecuted={(receipt) => setMasterShutdownReceipt(receipt)}
        onRestoreOnline={() =>
          setMasterShutdownReceipt((prev) =>
            prev ? { ...prev, status: 'online-ready' } : null
          )
        }
      />
    </div>
  );
};
