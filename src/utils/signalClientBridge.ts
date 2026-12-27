import { loadSavedState, saveState } from './buildPersistence';
import {
  DEFAULT_SIGNAL_CHANNELS,
  SIGNAL_CHANNELS_STORAGE_KEY,
  SIGNAL_PACKETS_STORAGE_KEY,
  SIGNAL_UPDATED_EVENT,
  SignalChannelState,
  SignalCryptoEnvelope,
  SignalPacketRecord,
  advanceChannelRatchetState,
} from './signalProtocol';

export async function sealChannelPayloadWithSignal(params: {
  channelId: string;
  channelName: string;
  endpointLabel: string;
  plaintext: string;
}): Promise<{
  envelope: SignalCryptoEnvelope;
  wireText: string;
} | null> {
  try {
    const res = await fetch('/api/signal/encrypt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        channelId: params.channelId,
        channelName: params.channelName,
        plaintext: params.plaintext,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data?.envelope) {
      return null;
    }

    const currentChannels = loadSavedState<SignalChannelState[]>(
      SIGNAL_CHANNELS_STORAGE_KEY,
      DEFAULT_SIGNAL_CHANNELS
    );
    const updatedChannels = advanceChannelRatchetState(currentChannels, params.channelId, {
      sessionId: data.sessionMeta?.sessionId,
      identityKeyFingerprint: data.sessionMeta?.identityKeyFingerprint,
      signedPreKeyId: data.sessionMeta?.signedPreKeyId,
      ephemeralKeyFingerprint: data.sessionMeta?.ephemeralKeyFingerprint,
      rootKeyFingerprint: data.sessionMeta?.rootKeyFingerprint,
      safetyNumber: data.sessionMeta?.safetyNumber,
      messageNumber: data.envelope.messageNumber,
      ratchetEpoch: data.envelope.ratchetEpoch,
      markVerified: true,
    });
    saveState(SIGNAL_CHANNELS_STORAGE_KEY, updatedChannels);

    const existingPackets = loadSavedState<SignalPacketRecord[]>(
      SIGNAL_PACKETS_STORAGE_KEY,
      []
    );
    const record: SignalPacketRecord = {
      id: `sig-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      channelId: data.envelope.channelId,
      channelName: data.envelope.channelName,
      recipientLabel: params.endpointLabel,
      messageNumber: data.envelope.messageNumber,
      ratchetEpoch: data.envelope.ratchetEpoch,
      sealedAt: data.envelope.sealedAt,
      wireText: data.wireText,
      envelope: data.envelope,
    };
    saveState(SIGNAL_PACKETS_STORAGE_KEY, [record, ...existingPackets.slice(0, 49)]);

    window.dispatchEvent(new CustomEvent(SIGNAL_UPDATED_EVENT));
    return {
      envelope: data.envelope,
      wireText: data.wireText,
    };
  } catch {
    return null;
  }
}
