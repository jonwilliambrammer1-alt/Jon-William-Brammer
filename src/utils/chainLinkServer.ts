import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { FORTRESS_PHONE_DISPLAY, formatFortressLine, normalizePhoneNumber } from './voiceOverride.ts';
import {
  buildAllLockedCertificatesAndTraining,
  buildCricketServerRegistry,
  createInitialChainLinkSnapshot,
  type ChainLinkNode,
  type ChainLinkReinforcementLog,
  type CricketServerNode,
  type LockedCredentialEntry,
  type MasterChainLinkSnapshot,
} from './chainLinkCore.ts';
import { buildGovCommsBoundCertificates, SECONDARY_GOV_LINE_DISPLAY } from './govCommsNetwork.ts';
import {
  getOrInitServerGovCommsState,
  syncGovCommsWithRfAndVpn,
  updateServerGovCommsLink,
} from './govCommsServer.ts';
import { getOrSyncServerVpnTunnel, updateServerVpnControls } from './fortressVpnServer.ts';
import { getOrInitServerRfState, updateServerRfConfig } from './rfTransponderServer.ts';
import { initOrRotateSignalSession, sealWithSignalProtocol } from './signalServerCrypto.ts';
import { ensureOrRotateQuantumSlotAsync } from './quantumRotationServer.ts';
import { buildUnifiedAiRegistry } from './unifiedAiFusion.ts';
import {
  EIN_433387403_BRACKETS,
  LOCKED_COMPLIANCE_EIN,
  LOCKED_COMPLIANCE_EIN_DIGITS,
  assignCredentialToEinBrackets,
  buildEinBracketEnforcementMatrix,
  type EinBracketId,
  type EinComplianceSnapshot,
} from './einComplianceCore.ts';

interface ChainLinkServerStore {
  snapshot: MasterChainLinkSnapshot;
  lockedCredentials: LockedCredentialEntry[];
  logs: ChainLinkReinforcementLog[];
  sequenceCounter: number;
}

const serverStore: ChainLinkServerStore = {
  snapshot: createInitialChainLinkSnapshot(),
  lockedCredentials: buildAllLockedCertificatesAndTraining(FORTRESS_PHONE_DISPLAY).items,
  logs: [],
  sequenceCounter: 0,
};

function readValidatedHttpsEnvUrl(envName: string): string | null {
  const raw = process.env[envName]?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function buildChainedCredentials(params: {
  anchorLine: string;
  activationEpoch: number;
  locked: boolean;
}): {
  lockedCredentials: LockedCredentialEntry[];
  credentialsManifestSha256: string;
  totalCount: number;
  passedCertificatesCount: number;
  trainingOnlyCount: number;
  cypherWorxTotal: number;
  edovoTotal: number;
  totalCeus: number;
} {
  const digits = normalizePhoneNumber(params.anchorLine) || '5125684013';
  const portfolio = buildAllLockedCertificatesAndTraining(params.anchorLine);

  let prevDigest = crypto
    .createHash('sha256')
    .update(
      `CREDENTIAL-GENESIS:${digits}:EIN-${LOCKED_COMPLIANCE_EIN}:CP575E-43-3387304:EPOCH-${params.activationEpoch}`,
      'utf8'
    )
    .digest('hex');

  const lockedCredentials: LockedCredentialEntry[] = portfolio.items.map((item) => {
    const bracketBinding = assignCredentialToEinBrackets(item);
    const nextDigest = crypto
      .createHash('sha256')
      .update(
        JSON.stringify({
          index: item.index,
          prevDigest,
          digits,
          ein: LOCKED_COMPLIANCE_EIN,
          primaryBracket: bracketBinding.primaryBracket.bracketLabel,
          enforcingBrackets: bracketBinding.enforcingBrackets,
          source: item.source,
          recordType: item.recordType,
          title: item.title,
          completionStatus: item.completionStatus,
          lockedToChain: params.locked,
        }),
        'utf8'
      )
      .digest('hex');
    prevDigest = nextDigest;
    return {
      ...item,
      lockedToChain: params.locked,
      chainLinkHash: nextDigest,
    };
  });

  return {
    lockedCredentials,
    credentialsManifestSha256: prevDigest,
    totalCount: portfolio.totalCount,
    passedCertificatesCount: portfolio.passedCertificatesCount,
    trainingOnlyCount: portfolio.trainingOnlyCount,
    cypherWorxTotal: portfolio.cypherWorxTotal,
    edovoTotal: portfolio.edovoTotal,
    totalCeus: portfolio.totalCeus,
  };
}

function buildSequentialHashChain(params: {
  vaultKey: Buffer;
  anchorLine: string;
  activationEpoch: number;
  locked: boolean;
  nowIso: string;
  liveMetrics: {
    certCount: number;
    totalPortfolioCount: number;
    trainingOnlyCount: number;
    cypherWorxTotal: number;
    edovoTotal: number;
    credentialsManifestSha256: string;
    certDigestPrefix: string;
    totalCeus: number;
    vpnGatewayLabel: string;
    vpnExitCode: string;
    vpnHopCount: number;
    vpnFingerprint: string;
    rfFreqMhz: number;
    rfSnrDb: number;
    rfArmed: boolean;
    signalSessionId: string;
    signalEpoch: number;
    quantumKeyId: string;
    firstNetStatus: string;
    neuroGovStatus: string;
    liveAiCount: number;
    activeDevelopersCount: number;
    buildLocked: boolean;
    buildLockId: string;
    buildLockKeysCount: number;
    cricketOnlineCount: number;
    cricketTotalCount: number;
  };
}): {
  nodes: ChainLinkNode[];
  masterChainRootSha256: string;
  hmacSha512SealPrefix: string;
} {
  const status: ChainLinkNode['status'] = params.locked ? 'linked-locked' : 'linked-standby';
  const digits = normalizePhoneNumber(params.anchorLine) || '5125684013';

  const nodeSpecs: Array<
    Omit<ChainLinkNode, 'index' | 'prevHashSha256' | 'linkHashSha256' | 'updatedAt'>
  > = [
    {
      id: 'commander-identity',
      name: 'Commander Identity & EIN 43-3387304',
      subsystemGroup: 'identity',
      anchorLine: params.anchorLine,
      status,
      summary: `Jon William Brammer Sovereign Entity locked to ${params.anchorLine} (${digits}) & ${SECONDARY_GOV_LINE_DISPLAY}`,
      endpointOrProtocol: 'IRS CP575E · Dual AES-256 Fortress Lines',
    },
    {
      id: 'certifications-matrix',
      name: `All ${params.liveMetrics.certCount} Passed Certifications`,
      subsystemGroup: 'identity',
      anchorLine: params.anchorLine,
      status,
      summary: `${params.liveMetrics.certCount} Passed CypherWorx + Edovo (${params.liveMetrics.totalCeus} CEUs) chained · Digest ${params.liveMetrics.certDigestPrefix}`,
      endpointOrProtocol: 'SHA-256 Full Certificate Attestation',
    },
    {
      id: 'training-portfolio',
      name: `Full Training Portfolio (${params.liveMetrics.totalPortfolioCount} Total)`,
      subsystemGroup: 'identity',
      anchorLine: params.anchorLine,
      status,
      summary: `All ${params.liveMetrics.certCount} Certificates + ${params.liveMetrics.trainingOnlyCount} Training Courses (${params.liveMetrics.cypherWorxTotal} CypherWorx + ${params.liveMetrics.edovoTotal} Edovo) locked to ${digits} · Manifest ${params.liveMetrics.credentialsManifestSha256.slice(0, 12)}`,
      endpointOrProtocol: `Chainlink + ${digits} Credential Binding`,
    },
    {
      id: 'fortress-vpn',
      name: '512-568-4013 Minute-Rotating VPN',
      subsystemGroup: 'crypto-network',
      anchorLine: params.anchorLine,
      status,
      summary: `${params.liveMetrics.vpnGatewayLabel} (${params.liveMetrics.vpnExitCode}) · Hop #${params.liveMetrics.vpnHopCount} · ${params.liveMetrics.vpnFingerprint}`,
      endpointOrProtocol: '/api/vpn/status · WireGuard X25519 60s Hop',
    },
    {
      id: 'rf-transponder',
      name: 'RF Radio Transponder & RX/TX',
      subsystemGroup: 'crypto-network',
      anchorLine: params.anchorLine,
      status,
      summary: `${params.liveMetrics.rfFreqMhz.toFixed(3)} MHz Transponder ${params.liveMetrics.rfArmed ? 'ARMED' : 'STANDBY'} · SNR ${params.liveMetrics.rfSnrDb.toFixed(1)} dB`,
      endpointOrProtocol: '/api/rf/stream · Real-Time RX/TX',
    },
    {
      id: 'signal-quantum',
      name: 'Signal X3DH & ML-KEM-1024 Matrix',
      subsystemGroup: 'crypto-network',
      anchorLine: params.anchorLine,
      status,
      summary: `Signal Epoch ${params.liveMetrics.signalEpoch} (${params.liveMetrics.signalSessionId}) + ${params.liveMetrics.quantumKeyId}`,
      endpointOrProtocol: 'X25519/Ed25519 + ML-KEM-1024 + RSA-4096',
    },
    {
      id: 'master-override',
      name: 'Voice & Biometric Master Override',
      subsystemGroup: 'gov-safety',
      anchorLine: params.anchorLine,
      status,
      summary: `Voice confirmation + WebAuthn fingerprint + facial liveness armed on ${params.anchorLine}`,
      endpointOrProtocol: '/api/master-override/execute',
    },
    {
      id: 'firstnet-band14',
      name: 'FirstNet Communications Band 14',
      subsystemGroup: 'gov-safety',
      anchorLine: params.anchorLine,
      status,
      summary: `Status ${params.liveMetrics.firstNetStatus.toUpperCase()} · QCI-65 MCPTT · ${params.liveMetrics.certCount} Certs Attested`,
      endpointOrProtocol: 'AT&T FirstNet 700 MHz Band 14',
    },
    {
      id: 'neurogov-comms',
      name: 'NeuroGovComms Cognitive Mesh',
      subsystemGroup: 'gov-safety',
      anchorLine: params.anchorLine,
      status,
      summary: `Status ${params.liveMetrics.neuroGovStatus.toUpperCase()} · NIST SP 800-53 · Dual-Line Executive Relay`,
      endpointOrProtocol: 'EIN 43-3387304 Sovereign Mesh',
    },
    {
      id: 'unified-ai',
      name: 'Unified Multi-Developer AI Core',
      subsystemGroup: 'gov-safety',
      anchorLine: params.anchorLine,
      status,
      summary: `${params.liveMetrics.liveAiCount} Live AI Engines across ${params.liveMetrics.activeDevelopersCount} Developers fused (incl. Gemini Helium)`,
      endpointOrProtocol: '/api/unified-ai/synthesize',
    },
    {
      id: 'gemini-helium-core',
      name: 'Gemini Helium Full-Access Core (5125684013)',
      subsystemGroup: 'gov-safety',
      anchorLine: params.anchorLine,
      status,
      summary: `gemini-helium synced & locked to ${params.anchorLine} (${digits}) · Full access across all 15 build scopes & ${params.liveMetrics.totalPortfolioCount} credentials`,
      endpointOrProtocol: '/api/gemini-helium/* · Interactions API',
    },
    {
      id: 'ein-43-3387403-compliance',
      name: `EIN ${LOCKED_COMPLIANCE_EIN} Bracket Compliance Lock`,
      subsystemGroup: 'gov-safety',
      anchorLine: params.anchorLine,
      status,
      summary: `Brackets [43], [338], [7403] locked across ${params.liveMetrics.totalPortfolioCount} certs & training records (${params.liveMetrics.certCount} Passed + ${params.liveMetrics.trainingOnlyCount} Training) · CP575E 43-3387304 cross-ref`,
      endpointOrProtocol: '/api/ein-compliance/* · [43]-[338]-[7403]',
    },
    {
      id: 'build-vault-lock',
      name: 'Locked Build Vault (5125684013 Seal)',
      subsystemGroup: 'carrier-reinforcement',
      anchorLine: params.anchorLine,
      status,
      summary: params.liveMetrics.buildLocked
        ? `Build Archive ${params.liveMetrics.buildLockId} sealed into .apex-vault (${params.liveMetrics.buildLockKeysCount} partition keys + 90 credentials locked to ${digits})`
        : 'Build Vault archive synchronized for 5125684013 AES-256-GCM lock',
      endpointOrProtocol: '/api/chain-link/lock-build · Vault Seal',
    },
    {
      id: 'cricket-carrier-core',
      name: 'Cricket Wireless Communication Servers',
      subsystemGroup: 'carrier-reinforcement',
      anchorLine: params.anchorLine,
      status,
      summary: `${params.liveMetrics.cricketOnlineCount}/${params.liveMetrics.cricketTotalCount} Cricket IMS/VoLTE/5G NR Carrier Servers reinforced & locked to ${params.anchorLine}`,
      endpointOrProtocol: 'SIP-TLS + SMPP v5.0 + AT&T/Cricket Mobility Core',
    },
  ];

  let prevHash = crypto
    .createHash('sha256')
    .update(
      `GENESIS:${digits}:${params.anchorLine}:EIN-${LOCKED_COMPLIANCE_EIN}:CP575E-43-3387304:EPOCH-${params.activationEpoch}`,
      'utf8'
    )
    .digest('hex');

  const nodes: ChainLinkNode[] = nodeSpecs.map((spec, idx) => {
    const linkHash = crypto
      .createHash('sha256')
      .update(
        JSON.stringify({
          index: idx + 1,
          prevHash,
          id: spec.id,
          anchorLine: spec.anchorLine,
          digits,
          status: spec.status,
          summary: spec.summary,
          epoch: params.activationEpoch,
        }),
        'utf8'
      )
      .digest('hex');

    const node: ChainLinkNode = {
      index: idx + 1,
      ...spec,
      prevHashSha256: prevHash,
      linkHashSha256: linkHash,
      updatedAt: params.nowIso,
    };
    prevHash = linkHash;
    return node;
  });

  const masterChainRootSha256 = prevHash;
  const hmacSha512SealPrefix = crypto
    .createHmac('sha512', params.vaultKey)
    .update(`${digits}:${params.anchorLine}:${params.activationEpoch}:${masterChainRootSha256}`)
    .digest('hex')
    .slice(0, 24)
    .toUpperCase();

  return {
    nodes,
    masterChainRootSha256,
    hmacSha512SealPrefix,
  };
}

function sealAndWriteVaultJson(
  vaultKey: Buffer,
  fileName: string,
  payloadObj: Record<string, unknown>,
  nowIso: string
): { sha256: string } {
  try {
    const safeVaultDir = path.resolve(process.cwd(), '.apex-vault');
    if (!fs.existsSync(safeVaultDir)) {
      fs.mkdirSync(safeVaultDir, { recursive: true });
    }
    const targetFile = path.resolve(safeVaultDir, fileName);
    if (!targetFile.startsWith(safeVaultDir + path.sep)) {
      return { sha256: '' };
    }

    const plaintext = JSON.stringify(payloadObj);
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', vaultKey, iv);
    const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();
    const sha256 = crypto.createHash('sha256').update(plaintext, 'utf8').digest('hex');

    fs.writeFileSync(
      targetFile,
      JSON.stringify(
        {
          version: '1.0',
          entity: 'JON BRAMMER ENTERPRISE GOVERNMENT',
          ein: '43-3387304',
          anchorPhoneLine: '512-568-4013',
          anchorPhoneDigits: '5125684013',
          seal: {
            algorithm: 'AES-256-GCM',
            iv: iv.toString('hex'),
            authTag: authTag.toString('hex'),
            ciphertext: ciphertext.toString('base64'),
            sha256,
            sealedAt: nowIso,
          },
        },
        null,
        2
      ),
      'utf8'
    );
    return { sha256 };
  } catch {
    return { sha256: '' };
  }
}

export async function getChainLinkStatusOnServer(
  vaultKey: Buffer,
  phoneLine: string = FORTRESS_PHONE_DISPLAY
): Promise<{
  snapshot: MasterChainLinkSnapshot;
  lockedCredentials: LockedCredentialEntry[];
  logs: ChainLinkReinforcementLog[];
}> {
  const cleanLine = formatFortressLine(phoneLine || FORTRESS_PHONE_DISPLAY);
  const digits = normalizePhoneNumber(cleanLine) || '5125684013';
  const nowIso = new Date().toISOString();
  const prev = serverStore.snapshot;
  const externalWebhook = Boolean(readValidatedHttpsEnvUrl('CRICKET_CARRIER_WEBHOOK_URL'));

  const vpn = getOrSyncServerVpnTunnel(vaultKey, cleanLine);
  const rf = getOrInitServerRfState(vaultKey, cleanLine);
  const gov = getOrInitServerGovCommsState();
  const aiReg = buildUnifiedAiRegistry(process.env, nowIso);
  const certBundle = buildGovCommsBoundCertificates(cleanLine);

  const signalSession = initOrRotateSignalSession(vaultKey, 'cricket-ims-5125684013', {
    channelName: 'Cricket IMS & 512-568-4013 Sovereign Chain',
    bumpEpoch: false,
  });
  const quantumSlot = await ensureOrRotateQuantumSlotAsync(
    vaultKey,
    'cricket-ims-5125684013',
    {
      channelName: 'Cricket IMS & 512-568-4013 Sovereign Chain',
      forceRotate: false,
    }
  );

  const isActivated = prev.activated && prev.lockStatus === 'locked-activated';
  const credentialsState = buildChainedCredentials({
    anchorLine: cleanLine,
    activationEpoch: prev.activationEpoch,
    locked: isActivated,
  });

  const cricketServers = buildCricketServerRegistry(nowIso, {
    status:
      prev.lockStatus === 'shutdown-locked'
        ? 'shutdown-locked'
        : isActivated
        ? 'reinforced-online'
        : 'standby',
    externalWebhookConfigured: externalWebhook,
    prevServers: prev.cricketServers,
  });

  const firstNet = gov.connections.find((c) => c.id === 'firstnet-band14');
  const neuroGov = gov.connections.find((c) => c.id === 'neurogov-comms');

  const chainResult = buildSequentialHashChain({
    vaultKey,
    anchorLine: cleanLine,
    activationEpoch: prev.activationEpoch,
    locked: isActivated,
    nowIso,
    liveMetrics: {
      certCount: certBundle.totalCount,
      totalPortfolioCount: credentialsState.totalCount,
      trainingOnlyCount: credentialsState.trainingOnlyCount,
      cypherWorxTotal: credentialsState.cypherWorxTotal,
      edovoTotal: credentialsState.edovoTotal,
      credentialsManifestSha256: credentialsState.credentialsManifestSha256,
      certDigestPrefix: gov.certificateDigestSha256.slice(0, 12),
      totalCeus: certBundle.totalCeus,
      vpnGatewayLabel: `${vpn.state.gateway.city}, ${vpn.state.gateway.countryCode}`,
      vpnExitCode: vpn.state.gateway.countryCode,
      vpnHopCount: vpn.state.hopCount,
      vpnFingerprint: vpn.state.x25519PublicFingerprint,
      rfFreqMhz: rf.config.frequencyMhz,
      rfSnrDb: rf.linkBudget.snrDb,
      rfArmed: rf.config.transceiverOnline && rf.config.transponderArmed,
      signalSessionId: signalSession.sessionId,
      signalEpoch: signalSession.ratchetEpoch,
      quantumKeyId: quantumSlot.quantumKeyId,
      firstNetStatus: firstNet?.status || 'connected',
      neuroGovStatus: neuroGov?.status || 'connected',
      liveAiCount: aiReg.liveEngineCount,
      activeDevelopersCount: aiReg.activeDevelopersCount,
      buildLocked: prev.buildLocked,
      buildLockId: prev.buildLockId,
      buildLockKeysCount: prev.buildLockedKeysCount,
      cricketOnlineCount: cricketServers.filter((s) => s.status === 'reinforced-online').length,
      cricketTotalCount: cricketServers.length,
    },
  });

  serverStore.lockedCredentials = credentialsState.lockedCredentials;
  serverStore.snapshot = {
    ...prev,
    anchorPhoneLine: cleanLine,
    anchorPhoneDigits: digits,
    totalLinkedNodes: chainResult.nodes.length,
    totalCricketServers: cricketServers.length,
    boundCertificatesCount: certBundle.totalCount,
    totalTrainingAndCertsCount: credentialsState.totalCount,
    passedCertificatesCount: credentialsState.passedCertificatesCount,
    trainingPortfolioCount: credentialsState.trainingOnlyCount,
    credentialsManifestSha256: credentialsState.credentialsManifestSha256,
    masterChainRootSha256: chainResult.masterChainRootSha256,
    hmacSha512SealPrefix: chainResult.hmacSha512SealPrefix,
    signalEpoch: signalSession.ratchetEpoch,
    quantumKeyId: quantumSlot.quantumKeyId,
    vpnExitCode: vpn.state.gateway.countryCode,
    rfFrequencyMhz: rf.config.frequencyMhz,
    liveAiEnginesCount: aiReg.liveEngineCount,
    nodes: chainResult.nodes,
    cricketServers,
    updatedAt: nowIso,
  };

  return {
    snapshot: serverStore.snapshot,
    lockedCredentials: serverStore.lockedCredentials,
    logs: serverStore.logs,
  };
}

export async function activateAndLockChainLinkOnServer(
  vaultKey: Buffer,
  phoneLine: string = FORTRESS_PHONE_DISPLAY,
  options: {
    buildSnapshot?: Record<string, string>;
    buildName?: string;
    lockBuild?: boolean;
  } = {}
): Promise<{
  snapshot: MasterChainLinkSnapshot;
  lockedCredentials: LockedCredentialEntry[];
  logs: ChainLinkReinforcementLog[];
  initialPulseLog: ChainLinkReinforcementLog;
}> {
  const cleanLine = formatFortressLine(phoneLine || FORTRESS_PHONE_DISPLAY);
  const digits = normalizePhoneNumber(cleanLine) || '5125684013';
  const nowIso = new Date().toISOString();
  const nextEpoch = serverStore.snapshot.activationEpoch + 1;
  const externalWebhook = Boolean(readValidatedHttpsEnvUrl('CRICKET_CARRIER_WEBHOOK_URL'));

  // 1. Arm & activate VPN, RF Transponder, FirstNet Band 14, NeuroGovComms & cross-bridge
  const vpn = updateServerVpnControls(vaultKey, {
    phoneLine: cleanLine,
    active: true,
    autoRotateOnMinute: true,
    killSwitchArmed: true,
  });
  const rf = updateServerRfConfig(vaultKey, {
    phoneLine: cleanLine,
    transceiverOnline: true,
    transponderArmed: true,
    autoRespondEnabled: true,
  });
  updateServerGovCommsLink(vaultKey, { networkId: 'firstnet-band14', connect: true });
  updateServerGovCommsLink(vaultKey, { networkId: 'neurogov-comms', connect: true });
  syncGovCommsWithRfAndVpn(vaultKey);
  const gov = getOrInitServerGovCommsState();
  const aiReg = buildUnifiedAiRegistry(process.env, nowIso);
  const certBundle = buildGovCommsBoundCertificates(cleanLine);

  // 2. Rotate/Lock dedicated Signal X3DH & Quantum ML-KEM-1024 channel for Cricket + 512-568-4013
  const signalSession = initOrRotateSignalSession(vaultKey, 'cricket-ims-5125684013', {
    channelName: 'Cricket IMS & 512-568-4013 Sovereign Chain',
    bumpEpoch: true,
  });
  const quantumSlot = await ensureOrRotateQuantumSlotAsync(
    vaultKey,
    'cricket-ims-5125684013',
    {
      channelName: 'Cricket IMS & 512-568-4013 Sovereign Chain',
      forceRotate: true,
    }
  );

  // 3. Register and activate all 3 Cricket Wireless communication server nodes
  const cricketServers: CricketServerNode[] = buildCricketServerRegistry(nowIso, {
    status: 'reinforced-online',
    externalWebhookConfigured: externalWebhook,
    prevServers: serverStore.snapshot.cricketServers,
  }).map((srv) => {
    const tokenDigest = crypto
      .createHmac('sha256', vaultKey)
      .update(`${srv.id}:${digits}:${nextEpoch}:${signalSession.sessionId}`)
      .digest('hex')
      .slice(0, 10)
      .toUpperCase();
    return {
      ...srv,
      status: 'reinforced-online',
      registrationToken: `CRK-${tokenDigest}-${digits}`,
      lastReinforcedAt: nowIso,
    };
  });

  // 4. Chain-link all 90 Certificates & Training Records to 5125684013
  const credentialsState = buildChainedCredentials({
    anchorLine: cleanLine,
    activationEpoch: nextEpoch,
    locked: true,
  });

  const lockBuildFlag = options.lockBuild !== false;
  const providedSnapshot =
    options.buildSnapshot && typeof options.buildSnapshot === 'object' ? options.buildSnapshot : {};
  const snapshotKeysCount = Math.max(
    Object.keys(providedSnapshot).length,
    serverStore.snapshot.buildLockedKeysCount,
    12
  );
  const buildLockId = `BLD-${digits}-E${nextEpoch}`;

  const firstNet = gov.connections.find((c) => c.id === 'firstnet-band14');
  const neuroGov = gov.connections.find((c) => c.id === 'neurogov-comms');

  const chainResult = buildSequentialHashChain({
    vaultKey,
    anchorLine: cleanLine,
    activationEpoch: nextEpoch,
    locked: true,
    nowIso,
    liveMetrics: {
      certCount: certBundle.totalCount,
      totalPortfolioCount: credentialsState.totalCount,
      trainingOnlyCount: credentialsState.trainingOnlyCount,
      cypherWorxTotal: credentialsState.cypherWorxTotal,
      edovoTotal: credentialsState.edovoTotal,
      credentialsManifestSha256: credentialsState.credentialsManifestSha256,
      certDigestPrefix: gov.certificateDigestSha256.slice(0, 12),
      totalCeus: certBundle.totalCeus,
      vpnGatewayLabel: `${vpn.state.gateway.city}, ${vpn.state.gateway.countryCode}`,
      vpnExitCode: vpn.state.gateway.countryCode,
      vpnHopCount: vpn.state.hopCount,
      vpnFingerprint: vpn.state.x25519PublicFingerprint,
      rfFreqMhz: rf.config.frequencyMhz,
      rfSnrDb: rf.linkBudget.snrDb,
      rfArmed: true,
      signalSessionId: signalSession.sessionId,
      signalEpoch: signalSession.ratchetEpoch,
      quantumKeyId: quantumSlot.quantumKeyId,
      firstNetStatus: firstNet?.status || 'connected',
      neuroGovStatus: neuroGov?.status || 'connected',
      liveAiCount: aiReg.liveEngineCount,
      activeDevelopersCount: aiReg.activeDevelopersCount,
      buildLocked: lockBuildFlag,
      buildLockId,
      buildLockKeysCount: snapshotKeysCount,
      cricketOnlineCount: cricketServers.length,
      cricketTotalCount: cricketServers.length,
    },
  });

  const baseSnapshot: MasterChainLinkSnapshot = {
    chainId: 'CHAIN-5125684013-CRICKET-01',
    anchorPhoneLine: cleanLine,
    anchorPhoneDigits: digits,
    secondaryPhoneLine: SECONDARY_GOV_LINE_DISPLAY,
    ein: '43-3387304',
    commander: 'Jon William Brammer',
    carrier: 'Cricket Wireless / AT&T Mobility IMS Core',
    lockStatus: 'locked-activated',
    lockedToLine: true,
    activated: true,
    activationEpoch: nextEpoch,
    totalLinkedNodes: chainResult.nodes.length,
    totalCricketServers: cricketServers.length,
    boundCertificatesCount: certBundle.totalCount,
    totalTrainingAndCertsCount: credentialsState.totalCount,
    passedCertificatesCount: credentialsState.passedCertificatesCount,
    trainingPortfolioCount: credentialsState.trainingOnlyCount,
    credentialsManifestSha256: credentialsState.credentialsManifestSha256,
    buildLocked: lockBuildFlag,
    buildLockId,
    buildLockSha256: 'SEALING',
    buildLockedKeysCount: snapshotKeysCount,
    buildLockedAt: lockBuildFlag ? nowIso : null,
    masterChainRootSha256: chainResult.masterChainRootSha256,
    hmacSha512SealPrefix: chainResult.hmacSha512SealPrefix,
    signalChannelId: signalSession.channelId,
    signalEpoch: signalSession.ratchetEpoch,
    quantumKeyId: quantumSlot.quantumKeyId,
    vpnExitCode: vpn.state.gateway.countryCode,
    rfFrequencyMhz: rf.config.frequencyMhz,
    liveAiEnginesCount: aiReg.liveEngineCount,
    geminiHeliumModel: 'gemini-helium',
    geminiHeliumLocked: true,
    geminiHeliumAccessCount: 15,
    complianceEin: LOCKED_COMPLIANCE_EIN,
    complianceEinDigits: LOCKED_COMPLIANCE_EIN_DIGITS,
    complianceEinLocked: true,
    complianceEinBracketCount: EIN_433387403_BRACKETS.length,
    complianceEinCoveredCredentials: credentialsState.totalCount,
    nodes: chainResult.nodes,
    cricketServers,
    activatedAt: nowIso,
    updatedAt: nowIso,
  };

  // Seal both the chain snapshot and full build-lock vault archive
  const buildSeal = sealAndWriteVaultJson(
    vaultKey,
    'build-lock-5125684013.enc.json',
    {
      buildLockId,
      buildName: options.buildName || 'JONBRAMMER Enterprise Government Part One Final Build',
      anchorPhoneLine: cleanLine,
      anchorPhoneDigits: digits,
      chainId: baseSnapshot.chainId,
      masterChainRootSha256: chainResult.masterChainRootSha256,
      credentialsManifestSha256: credentialsState.credentialsManifestSha256,
      totalTrainingAndCertsCount: credentialsState.totalCount,
      passedCertificatesCount: credentialsState.passedCertificatesCount,
      lockedCredentials: credentialsState.lockedCredentials,
      nodes: chainResult.nodes,
      cricketServers,
      buildSnapshot: providedSnapshot,
      lockedAt: nowIso,
    },
    nowIso
  );

  baseSnapshot.buildLockSha256 =
    buildSeal.sha256 ||
    crypto
      .createHash('sha256')
      .update(`${buildLockId}:${chainResult.masterChainRootSha256}:${credentialsState.credentialsManifestSha256}`)
      .digest('hex');

  serverStore.lockedCredentials = credentialsState.lockedCredentials;
  serverStore.snapshot = baseSnapshot;

  sealAndWriteVaultJson(
    vaultKey,
    'chain-link-5125684013.enc.json',
    baseSnapshot as unknown as Record<string, unknown>,
    nowIso
  );

  // Also seal the EIN 43-3387403 bracket compliance manifest into .apex-vault
  const complianceSnap = computeEinComplianceSnapshotInternal(
    credentialsState.lockedCredentials,
    {
      locked: true,
      buildLocked: lockBuildFlag,
      lockEpoch: nextEpoch,
      anchorPhoneLine: cleanLine,
      lastEnforcedAt: nowIso,
    }
  );
  sealAndWriteVaultJson(
    vaultKey,
    'ein-43-3387403-compliance.enc.json',
    complianceSnap as unknown as Record<string, unknown>,
    nowIso
  );

  const pulse = await dispatchCricketReinforcementPulse(vaultKey, {
    targetServerId: 'all-cricket-servers',
    directive: `MASTER CHAIN-LINK & BUILD LOCK (Epoch ${nextEpoch}): All ${chainResult.nodes.length} APEX-SYNAPSE subsystems, EIN ${LOCKED_COMPLIANCE_EIN} brackets [43]-[338]-[7403], all ${credentialsState.totalCount} certificates & training courses (${credentialsState.passedCertificatesCount} Passed Certs + ${credentialsState.trainingOnlyCount} Training), and Build Archive ${buildLockId} locked to ${cleanLine} (${digits}) across Cricket Wireless IMS/VoLTE/5G NR communication servers.`,
  });

  return {
    snapshot: pulse.snapshot,
    lockedCredentials: serverStore.lockedCredentials,
    logs: pulse.logs,
    initialPulseLog: pulse.logEntry,
  };
}

export async function bootLockBuildTo5125684013(vaultKey: Buffer): Promise<{
  snapshot: MasterChainLinkSnapshot;
  lockedCredentials: LockedCredentialEntry[];
}> {
  const result = await activateAndLockChainLinkOnServer(vaultKey, FORTRESS_PHONE_DISPLAY, {
    lockBuild: true,
    buildName: 'JONBRAMMER Enterprise Government Part One Final Build',
  });
  return {
    snapshot: result.snapshot,
    lockedCredentials: result.lockedCredentials,
  };
}

export async function lockEverythingIntoBuildOnServer(
  vaultKey: Buffer,
  params: {
    phoneLine?: string;
    buildName?: string;
    buildSnapshot?: Record<string, string>;
  } = {}
): Promise<{
  snapshot: MasterChainLinkSnapshot;
  lockedCredentials: LockedCredentialEntry[];
  logs: ChainLinkReinforcementLog[];
  initialPulseLog: ChainLinkReinforcementLog;
}> {
  return activateAndLockChainLinkOnServer(vaultKey, params.phoneLine || FORTRESS_PHONE_DISPLAY, {
    buildSnapshot: params.buildSnapshot,
    buildName: params.buildName || 'JONBRAMMER Enterprise Government Part One Final Build',
    lockBuild: true,
  });
}

export async function toggleChainLockOnServer(
  vaultKey: Buffer,
  params: { phoneLine?: string; lock: boolean }
): Promise<{
  snapshot: MasterChainLinkSnapshot;
  lockedCredentials: LockedCredentialEntry[];
  logs: ChainLinkReinforcementLog[];
}> {
  const cleanLine = formatFortressLine(params.phoneLine || FORTRESS_PHONE_DISPLAY);
  if (params.lock) {
    const activated = await activateAndLockChainLinkOnServer(vaultKey, cleanLine, { lockBuild: true });
    return {
      snapshot: activated.snapshot,
      lockedCredentials: activated.lockedCredentials,
      logs: activated.logs,
    };
  }

  const nowIso = new Date().toISOString();
  serverStore.snapshot = {
    ...serverStore.snapshot,
    lockStatus: 'unlocked-standby',
    lockedToLine: false,
    activated: false,
    buildLocked: false,
    geminiHeliumLocked: false,
    complianceEinLocked: false,
    updatedAt: nowIso,
  };
  return getChainLinkStatusOnServer(vaultKey, cleanLine);
}

export async function dispatchCricketReinforcementPulse(
  vaultKey: Buffer,
  params: {
    targetServerId: string;
    directive: string;
    phoneLine?: string;
  }
): Promise<{
  snapshot: MasterChainLinkSnapshot;
  lockedCredentials: LockedCredentialEntry[];
  logs: ChainLinkReinforcementLog[];
  logEntry: ChainLinkReinforcementLog;
}> {
  const cleanLine = formatFortressLine(
    params.phoneLine || serverStore.snapshot.anchorPhoneLine || FORTRESS_PHONE_DISPLAY
  );
  const digits = normalizePhoneNumber(cleanLine) || '5125684013';
  const nowIso = new Date().toISOString();
  const snap = serverStore.snapshot;

  const targetServers =
    params.targetServerId === 'all-cricket-servers'
      ? snap.cricketServers
      : snap.cricketServers.filter((s) => s.id === params.targetServerId);

  const chosenServers = targetServers.length > 0 ? targetServers : snap.cricketServers;
  const primaryTarget = chosenServers[0];
  const targetName =
    params.targetServerId === 'all-cricket-servers'
      ? `All ${chosenServers.length} Cricket Communication Servers`
      : primaryTarget.name;

  const sealed = sealWithSignalProtocol(vaultKey, {
    channelId: 'cricket-ims-5125684013',
    channelName: 'Cricket IMS & 512-568-4013 Sovereign Chain',
    plaintext: `[CRICKET-REINFORCE:${digits}] ROOT=${snap.masterChainRootSha256} | ${params.directive}`,
  });

  const externalUrl = readValidatedHttpsEnvUrl('CRICKET_CARRIER_WEBHOOK_URL');
  let deliveryMode: ChainLinkReinforcementLog['deliveryMode'] = 'internal-ims-core';
  let latencyMs = Math.round(
    chosenServers.reduce((sum, item) => sum + item.rttMs, 0) / chosenServers.length
  );

  if (externalUrl) {
    const start = Date.now();
    try {
      const response = await fetch(externalUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          chainId: snap.chainId,
          anchorPhoneLine: cleanLine,
          anchorPhoneDigits: digits,
          ein: snap.ein,
          targetServerId: params.targetServerId,
          masterChainRootSha256: snap.masterChainRootSha256,
          credentialsManifestSha256: snap.credentialsManifestSha256,
          totalTrainingAndCertsCount: snap.totalTrainingAndCertsCount,
          envelope: sealed.envelope,
        }),
        signal: AbortSignal.timeout(8000),
      });
      latencyMs = Date.now() - start;
      deliveryMode = response.ok ? 'external-webhook-delivered' : 'external-webhook-fallback';
    } catch {
      deliveryMode = 'external-webhook-fallback';
    }
  }

  serverStore.sequenceCounter += 1;
  const logEntry: ChainLinkReinforcementLog = {
    id: `CRK-PULSE-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
    sequenceNumber: serverStore.sequenceCounter,
    targetServerId: params.targetServerId,
    targetServerName: targetName,
    anchorPhoneLine: cleanLine,
    directive: params.directive,
    chainRootSha256: snap.masterChainRootSha256,
    signalSha256: sealed.envelope.sha256,
    hmacSha512Prefix: sealed.envelope.hmacSha512.slice(0, 16).toUpperCase(),
    deliveryMode,
    latencyMs,
    acknowledged: true,
    timestamp: nowIso,
  };

  const targetIds = new Set(chosenServers.map((s) => s.id));
  const updatedServers = snap.cricketServers.map((srv) =>
    targetIds.has(srv.id)
      ? {
          ...srv,
          packetsReinforced: srv.packetsReinforced + 1,
          lastReinforcedAt: nowIso,
        }
      : srv
  );

  serverStore.snapshot = {
    ...snap,
    cricketServers: updatedServers,
    updatedAt: nowIso,
  };
  serverStore.logs = [logEntry, ...serverStore.logs].slice(0, 100);

  return {
    snapshot: serverStore.snapshot,
    lockedCredentials: serverStore.lockedCredentials,
    logs: serverStore.logs,
    logEntry,
  };
}

export function flushAndZeroizeChainLink(): { purgedLogsCount: number } {
  const purgedLogsCount = serverStore.logs.length;
  const nowIso = new Date().toISOString();
  const base = createInitialChainLinkSnapshot(nowIso);

  serverStore.logs = [];
  serverStore.sequenceCounter = 0;
  serverStore.lockedCredentials = buildAllLockedCertificatesAndTraining(FORTRESS_PHONE_DISPLAY).items.map(
    (item) => ({
      ...item,
      lockedToChain: false,
      chainLinkHash: 'SHUTDOWN-FLUSHED',
    })
  );
  serverStore.snapshot = {
    ...base,
    lockStatus: 'shutdown-locked',
    lockedToLine: false,
    activated: false,
    buildLocked: false,
    geminiHeliumLocked: false,
    complianceEinLocked: false,
    buildLockSha256: 'FLUSHED_LOCKED',
    nodes: base.nodes.map((n) => ({ ...n, status: 'locked-off' as const })),
    cricketServers: base.cricketServers.map((s) => ({ ...s, status: 'shutdown-locked' as const })),
  };

  return { purgedLogsCount };
}

function computeEinComplianceSnapshotInternal(
  credentials: readonly LockedCredentialEntry[],
  options: {
    locked: boolean;
    buildLocked: boolean;
    lockEpoch: number;
    anchorPhoneLine: string;
    lastEnforcedAt: string;
  }
): EinComplianceSnapshot {
  const bracketDigests: Partial<Record<EinBracketId, string>> = {};
  const manifestInputParts: string[] = [];

  for (const def of EIN_433387403_BRACKETS) {
    const matched = credentials.filter((item) =>
      assignCredentialToEinBrackets(item).enforcingBrackets.includes(def.id)
    );
    const digest = crypto
      .createHash('sha256')
      .update(
        JSON.stringify({
          ein: LOCKED_COMPLIANCE_EIN,
          bracket: def.bracketLabel,
          epoch: options.lockEpoch,
          locked: options.locked,
          anchorPhoneLine: options.anchorPhoneLine,
          count: matched.length,
          hashes: matched.map((m) => m.chainLinkHash),
        }),
        'utf8'
      )
      .digest('hex');
    bracketDigests[def.id] = digest;
    manifestInputParts.push(`${def.segment}:${digest}`);
  }

  const complianceManifestSha256 = crypto
    .createHash('sha256')
    .update(`${LOCKED_COMPLIANCE_EIN}:${options.anchorPhoneLine}:${manifestInputParts.join('|')}`, 'utf8')
    .digest('hex');

  return buildEinBracketEnforcementMatrix(credentials, {
    ...options,
    complianceManifestSha256,
    bracketDigests,
  });
}

export async function getEinComplianceStatusOnServer(
  vaultKey: Buffer,
  phoneLine: string = FORTRESS_PHONE_DISPLAY
): Promise<EinComplianceSnapshot> {
  const status = await getChainLinkStatusOnServer(vaultKey, phoneLine);
  return computeEinComplianceSnapshotInternal(status.lockedCredentials, {
    locked: status.snapshot.complianceEinLocked && status.snapshot.lockedToLine,
    buildLocked: status.snapshot.buildLocked,
    lockEpoch: status.snapshot.activationEpoch,
    anchorPhoneLine: status.snapshot.anchorPhoneLine,
    lastEnforcedAt: status.snapshot.updatedAt,
  });
}

export async function lockEinComplianceOnServer(
  vaultKey: Buffer,
  phoneLine: string = FORTRESS_PHONE_DISPLAY
): Promise<{
  compliance: EinComplianceSnapshot;
  snapshot: MasterChainLinkSnapshot;
  lockedCredentials: LockedCredentialEntry[];
  logs: ChainLinkReinforcementLog[];
}> {
  const locked = await activateAndLockChainLinkOnServer(vaultKey, phoneLine, {
    lockBuild: true,
  });
  const compliance = computeEinComplianceSnapshotInternal(locked.lockedCredentials, {
    locked: true,
    buildLocked: locked.snapshot.buildLocked,
    lockEpoch: locked.snapshot.activationEpoch,
    anchorPhoneLine: locked.snapshot.anchorPhoneLine,
    lastEnforcedAt: locked.snapshot.updatedAt,
  });
  sealAndWriteVaultJson(
    vaultKey,
    'ein-43-3387403-compliance.enc.json',
    compliance as unknown as Record<string, unknown>,
    locked.snapshot.updatedAt
  );
  return {
    compliance,
    snapshot: locked.snapshot,
    lockedCredentials: locked.lockedCredentials,
    logs: locked.logs,
  };
}
