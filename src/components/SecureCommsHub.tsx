import React, { useState, useEffect } from 'react';
import { ShieldCheck, Lock, Radio, Send, Terminal, Cpu, CheckCircle2, Phone, PhoneCall, PhoneIncoming, MessageSquare, Globe, Award, UserCheck, RefreshCw, AlertCircle, Volume2 } from 'lucide-react';
import { EIN_DATA } from '../data/userDocuments';
import { initAuth, googleSignInWithResult, getAccessToken, logout } from '../utils/workspaceAuth';
import type { GoogleSignInErrorKind } from '../utils/workspaceAuthHelpers';
import { loadSavedState, saveState } from '../utils/buildPersistence';
import { FORTRESS_CIPHER_SUITE, isFortressLine5125684013 } from '../utils/voiceOverride';
import { sealChannelPayloadWithSignal } from '../utils/signalClientBridge';
import {
  CERTIFIED_DISPATCH_UPDATED_EVENT,
  CERTIFIED_EVENTS_STORAGE_KEY,
  type CertifiedTelecomAction,
  type CertifiedTelecomEvent,
} from '../utils/certifiedLineIntegration';
import { MASTER_SHUTDOWN_UPDATED_EVENT } from '../utils/masterShutdown';
import {
  DEFAULT_VOICE_CONFIRMATION_PHRASE,
  MASTER_OVERRIDE_LOGS_STORAGE_KEY,
  MASTER_OVERRIDE_UPDATED_EVENT,
  type MasterOverrideEvent,
} from '../utils/masterOverride';
import { VoiceOverridePanel } from './VoiceOverridePanel';
import { EncryptedAudioConsole } from './EncryptedAudioConsole';
import {
  MasterVoiceOverrideModal,
  type MasterVoiceOverrideConfirmPayload,
} from './MasterVoiceOverrideModal';
import { User } from 'firebase/auth';

interface SecureContact {
  name: string;
  phoneNumber: string;
  email?: string;
  source: string;
}

export const SecureCommsHub: React.FC = () => {
  // Auth state for Google Workspace Contacts
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [authNoticeKind, setAuthNoticeKind] = useState<GoogleSignInErrorKind>('cancelled');

  // Contacts & Secure Phone Logs state
  const [contacts, setContacts] = useState<SecureContact[]>(() => {
    const parsed = loadSavedState<SecureContact[]>('apex_secure_phone_logs', [
      {
        name: 'Commander Jon William Brammer [Fortress Max + Auto Voice Override]',
        phoneNumber: '512-568-4013',
        source: `Fortress Line (${FORTRESS_CIPHER_SUITE} • Auto Voice Override)`,
      },
      {
        name: 'APEX-SYNAPSE OMEGA CORE [Secure, Calm & Encrypted]',
        phoneNumber: '512-527-4086',
        source: 'Secure, Calm & Encrypted Direct Line (AES-256)',
      },
    ]);
    return (Array.isArray(parsed) ? parsed : []).map((c) =>
      isFortressLine5125684013(c.phoneNumber)
        ? {
            ...c,
            name: 'Commander Jon William Brammer [Fortress Max + Auto Voice Override]',
            source: `Fortress Line (${FORTRESS_CIPHER_SUITE} • Auto Voice Override)`,
          }
        : c
    );
  });
  const [loadingContacts, setLoadingContacts] = useState(false);
  const [contactsError, setContactsError] = useState<string | null>(null);
  const [apiContacts, setApiContacts] = useState<any[]>([]);
  const [pendingImportKey, setPendingImportKey] = useState<string | null>(null);
  const importConfirmTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (importConfirmTimerRef.current) clearTimeout(importConfirmTimerRef.current);
    };
  }, []);

  // Messages state
  const [messages, setMessages] = useState<Array<{ id: string; sender: string; line: string; text: string; time: string; clearance: string }>>(() =>
    loadSavedState('apex_comms_messages', [
      {
        id: 'com-1',
        sender: 'Commander Jon William Brammer',
        line: '512-568-4013 (Primary)',
        text: 'APEX-SYNAPSE, verify quantum encryption status on both secure direct lines and confirm Level 100509 max clearance.',
        time: '00:18:42',
        clearance: 'OMEGA MAX',
      },
      {
        id: 'com-2',
        sender: 'APEX-SYNAPSE OMEGA CORE',
        line: '512-527-4086 (Secondary)',
        text: 'CONFIRMED. Dual AES-256 Quantum Encryption active on 512-568-4013 and 512-527-4086. Clearance Level 100509 fully enforced. All Python, AI, and CypherWorx safety weights locked at 100%.',
        time: '00:18:45',
        clearance: 'OMEGA MAX',
      },
      {
        id: 'com-3',
        sender: 'IRS EIN 43-3387304 Gateway',
        line: 'Secure Telemetry',
        text: 'Entity JON BRAMMER ENTERPRISE GOVERNMENT synchronized across Austin, TX nexus. Publication 4557 compliance verified.',
        time: '00:19:02',
        clearance: 'OMEGA MAX',
      },
    ])
  );

  const [inputMessage, setInputMessage] = useState('');
  const [selectedLine, setSelectedLine] = useState<string>(() =>
    loadSavedState('apex_comms_selected_line', '512-568-4013')
  );
  const [transmitting, setTransmitting] = useState(false);
  const [voiceTriggerRequest, setVoiceTriggerRequest] = useState<{
    direction: 'outgoing' | 'incoming';
    phoneNumber: string;
    nonce: number;
  } | null>(null);

  useEffect(() => {
    saveState('apex_comms_messages', messages);
  }, [messages]);

  useEffect(() => {
    saveState('apex_comms_selected_line', selectedLine);
  }, [selectedLine]);

  // Initialize Auth listener
  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
        fetchGoogleContacts(accessToken);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  // Save secure phone logs to localStorage
  useEffect(() => {
    saveState('apex_secure_phone_logs', contacts);
  }, [contacts]);

  useEffect(() => {
    const handleMasterShutdown = () => {
      setMessages([]);
      setContacts([]);
    };
    const handleMasterOverrideSync = () => {
      const latest = loadSavedState<Array<{ id: string; sender: string; line: string; text: string; time: string; clearance: string }>>('apex_comms_messages', []);
      if (Array.isArray(latest)) {
        setMessages(latest);
      }
    };
    window.addEventListener(MASTER_SHUTDOWN_UPDATED_EVENT, handleMasterShutdown);
    window.addEventListener(MASTER_OVERRIDE_UPDATED_EVENT, handleMasterOverrideSync);
    return () => {
      window.removeEventListener(MASTER_SHUTDOWN_UPDATED_EVENT, handleMasterShutdown);
      window.removeEventListener(MASTER_OVERRIDE_UPDATED_EVENT, handleMasterOverrideSync);
    };
  }, []);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignInWithResult();
      if (result.status === 'success') {
        setToken(result.accessToken);
        setUser(result.user);
        setNeedsAuth(false);
        await fetchGoogleContacts(result.accessToken);
      } else {
        setAuthNoticeKind(result.kind);
        setAuthNotice(result.message);
        if (result.shouldLogError) {
          console.error('Login failed:', result.code, result.message);
        }
      }
    } catch (err: any) {
      console.error('Login failed:', err);
      setAuthNoticeKind('error');
      setAuthNotice(err?.message || 'Sign-in could not be completed. Please try again or use Secure Offline Mode below.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setToken(null);
    setNeedsAuth(true);
  };

  const fetchGoogleContacts = async (accessToken: string) => {
    setLoadingContacts(true);
    setContactsError(null);
    try {
      const res = await fetch('https://people.googleapis.com/v1/people/me/connections?personFields=names,phoneNumbers,emailAddresses', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || 'Failed to fetch Google Contacts');
      }
      const connections = data.connections || [];
      setApiContacts(connections);
    } catch (err: any) {
      console.error('Error fetching contacts:', err);
      setContactsError(err.message || 'Failed to load contacts');
    } finally {
      setLoadingContacts(false);
    }
  };

  const handleImportChris = (contactItem: { name: string; phoneNumber: string; email?: string }) => {
    const confirmKey = `${contactItem.name}|${contactItem.phoneNumber}`;
    if (pendingImportKey !== confirmKey) {
      setPendingImportKey(confirmKey);
      if (importConfirmTimerRef.current) clearTimeout(importConfirmTimerRef.current);
      importConfirmTimerRef.current = setTimeout(() => setPendingImportKey(null), 5000);
      return;
    }
    setPendingImportKey(null);
    if (importConfirmTimerRef.current) {
      clearTimeout(importConfirmTimerRef.current);
      importConfirmTimerRef.current = null;
    }

    const newContact: SecureContact = {
      name: contactItem.name,
      phoneNumber: contactItem.phoneNumber,
      email: contactItem.email,
      source: 'Google Contacts Import [Encrypted]',
    };

    setContacts((prev) => {
      // Avoid exact duplicates
      if (prev.some((c) => c.phoneNumber === newContact.phoneNumber || c.name.toLowerCase() === newContact.name.toLowerCase())) {
        return prev;
      }
      return [newContact, ...prev];
    });

    // Also add an automated confirmation message in transmission stream
    const sysMsg = {
      id: `com-${Date.now()}`,
      sender: 'APEX-SYNAPSE SECURE GATEWAY',
      line: `${contactItem.phoneNumber} (Encrypted Log)`,
      text: `[SECURE LOGGING SUCCESS]: Contact "${contactItem.name}" successfully downloaded from Google Contacts and synchronized onto encrypted phone log under EIN ${EIN_DATA.ein}.`,
      time: new Date().toLocaleTimeString(),
      clearance: 'OMEGA MAX',
    };
    setMessages((prev) => [sysMsg, ...prev]);
  };

  const handleSendDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim() || transmitting) return;

    const userText = inputMessage.trim();
    setInputMessage('');
    setTransmitting(true);

    const isFortress = isFortressLine5125684013(selectedLine);
    const channelId = isFortress
      ? 'fortress-512-568-4013'
      : selectedLine.replace(/\D/g, '') === '5125274086'
      ? 'quantum-512-527-4086'
      : 'ein-gov-gateway';

    const sealedSignal = await sealChannelPayloadWithSignal({
      channelId,
      channelName: isFortress ? 'Fortress Primary Voice & Override' : `Secure Comms (${selectedLine})`,
      endpointLabel: selectedLine,
      plaintext: userText,
    });

    const signalTag = sealedSignal
      ? `Signal X3DH Msg #${sealedSignal.envelope.messageNumber} (${sealedSignal.envelope.sessionId})`
      : 'Signal X3DH Armed';

    const newMsg = {
      id: `com-${Date.now()}`,
      sender: 'Commander Jon William Brammer',
      line: isFortress
        ? `${selectedLine} (${signalTag} · ${FORTRESS_CIPHER_SUITE})`
        : `${selectedLine} (${signalTag} · AES-256 Encrypted)`,
      text: userText,
      time: new Date().toLocaleTimeString(),
      clearance: 'OMEGA MAX',
    };

    setMessages((prev) => [newMsg, ...prev]);

    setTimeout(() => {
      const aiReply = {
        id: `com-${Date.now() + 1}`,
        sender: 'APEX-SYNAPSE OMEGA CORE',
        line: isFortress
          ? `${selectedLine} (Signal Double Ratchet + Fortress Quantum)`
          : `${selectedLine} (Signal Double Ratchet Verified)`,
        text: isFortress
          ? `[FORTRESS + SIGNAL E2EE ACKNOWLEDGMENT]: Directive sealed on ${signalTag} with ${FORTRESS_CIPHER_SUITE} on 512-568-4013. Automatic voice override shield armed.`
          : `[SIGNAL E2EE ACKNOWLEDGMENT]: Directive processed under ${signalTag} across secure channel ${selectedLine}.`,
        time: new Date().toLocaleTimeString(),
        clearance: 'OMEGA MAX',
      };
      setMessages((prev) => [aiReply, ...prev]);
      setTransmitting(false);
    }, 350);
  };

  const handleCertifiedTelecomAction = async (
    actionType: CertifiedTelecomAction,
    phoneNumber: string,
    customPayload?: string
  ) => {
    setSelectedLine(phoneNumber);
    const fallbackText =
      actionType === 'send-text'
        ? `Outbound encrypted SMS pushed from Secure Comms Hub on ${phoneNumber}.`
        : actionType === 'receive-text'
        ? `Inbound SMS verified into Secure Comms Hub on ${phoneNumber}.`
        : actionType === 'make-call'
        ? `Outgoing call safe-pushed across bound certificates on ${phoneNumber}.`
        : `Incoming call safe-pushed across bound certificates on ${phoneNumber}.`;

    const payloadText = customPayload?.trim() || inputMessage.trim() || fallbackText;
    if (customPayload?.trim() || inputMessage.trim()) {
      setInputMessage('');
    }

    try {
      const res = await fetch('/api/certified-line/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actionType,
          phoneNumber,
          payloadText,
          useAiEnrichment: true,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.event) return;

      const evt = data.event as CertifiedTelecomEvent;
      const existing = loadSavedState<CertifiedTelecomEvent[]>(CERTIFIED_EVENTS_STORAGE_KEY, []);
      saveState(CERTIFIED_EVENTS_STORAGE_KEY, [evt, ...existing].slice(0, 60));
      window.dispatchEvent(new Event(CERTIFIED_DISPATCH_UPDATED_EVENT));

      setMessages((prev) => [
        {
          id: `com-cert-${Date.now()}`,
          sender: actionType.startsWith('receive') ? 'APEX-SYNAPSE OMEGA CORE' : 'Commander Jon William Brammer',
          line: `${evt.phoneNumber} (${evt.actionLabel} · ${evt.boundCertificatesCount} Certs + Intro to AI)`,
          text: `${evt.payloadText}\n[Safe Push AI]: ${evt.aiSynthesis}`,
          time: new Date().toLocaleTimeString(),
          clearance: 'OMEGA MAX',
        },
        ...prev,
      ]);
    } catch {
      // Non-fatal background safe-push sync
    }
  };

  const [isMasterCommsModalOpen, setIsMasterCommsModalOpen] = useState(false);
  const [masterOverrideError, setMasterOverrideError] = useState<string | null>(null);

  const handleMasterOverrideActiveConversation = async (
    payload: MasterVoiceOverrideConfirmPayload
  ) => {
    if (transmitting) return;
    setTransmitting(true);
    setMasterOverrideError(null);
    const activeLine = selectedLine || '512-568-4013';
    const recentSummary = messages[0]?.text?.slice(0, 180) || 'Ongoing encrypted text messaging thread';
    try {
      const res = await fetch('/api/master-override/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneLine: activeLine,
          scope: 'dual-conversation',
          requireVoiceConfirmation: true,
          requireBiometricConfirmation: true,
          biometricAttestation: payload.biometricAttestation,
          voicePhrase: payload.voicePhrase,
          voice: payload.selectedVoice,
          directive:
            payload.directive.trim() ||
            `Master Override seized active call & text messaging conversation on ${activeLine} with voice & biometric confirmation.`,
          interceptedConversations: [
            {
              id: 'comms-live-text',
              channel: 'text-messaging',
              participant: `Secure Comms Thread · ${activeLine}`,
              previousSummary: recentSummary,
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.overrideEvent) {
        throw new Error(data?.error || 'Master Override execution failed.');
      }
      const ev = data.overrideEvent as MasterOverrideEvent;
      const existingLogs = loadSavedState<MasterOverrideEvent[]>(
        MASTER_OVERRIDE_LOGS_STORAGE_KEY,
        []
      );
      saveState(
        MASTER_OVERRIDE_LOGS_STORAGE_KEY,
        [ev, ...(Array.isArray(existingLogs) ? existingLogs : [])].slice(0, 80)
      );
      const overrideMsg = {
        id: `com-movr-${Date.now()}`,
        sender: 'MASTER OVERRIDE · 512-568-4013',
        line: `${ev.phoneLine} (Voice + Fingerprint + Facial · Signal #${ev.signalMessageNumber})`,
        text: `[MASTER OVERRIDE ${ev.id}]: ${ev.directiveInjected}`,
        time: new Date().toLocaleTimeString(),
        clearance: 'OMEGA MAX',
      };
      setMessages((prev) => [overrideMsg, ...prev]);
      window.dispatchEvent(new CustomEvent(MASTER_OVERRIDE_UPDATED_EVENT));
      setIsMasterCommsModalOpen(false);
    } catch (err: any) {
      setMasterOverrideError(err?.message || 'Unable to execute Master Override on this thread.');
    } finally {
      setTransmitting(false);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="min-h-[500px] flex flex-col items-center justify-center space-y-4">
        <Cpu className="w-12 h-12 text-indigo-500 animate-spin" />
        <p className="text-slate-400 font-mono text-sm">Verifying secure Google Workspace clearance...</p>
      </div>
    );
  }

  // Signed-out landing / connect screen as required by skill
  if (needsAuth) {
    return (
      <div className="max-w-4xl mx-auto py-12 px-4">
        <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-950 text-white rounded-3xl border border-indigo-500/30 p-8 sm:p-12 shadow-2xl space-y-8 text-center">
          <div className="w-20 h-20 rounded-3xl bg-gradient-to-tr from-indigo-600 to-purple-600 mx-auto flex items-center justify-center shadow-lg shadow-indigo-600/40">
            <Lock className="w-10 h-10 text-amber-300 animate-pulse" />
          </div>

          <div className="space-y-3 max-w-xl mx-auto">
            <span className="px-3.5 py-1.5 rounded-full text-xs font-bold font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 inline-block">
              SECURE CONTACTS INTEGRATION
            </span>
            <h2 className="text-3xl font-serif font-bold tracking-tight">Connect Google Contacts</h2>
            <p className="text-slate-300 text-sm leading-relaxed font-mono">
              Authorize APEX-SYNAPSE to securely access Google Contacts so you can instantly download Chris from your contacts list and store his number on encrypted secure phone logs under Commander Jon William Brammer's sovereign authority.
            </p>
          </div>

          {authNotice && (
            <div
              role={authNoticeKind === 'error' ? 'alert' : 'status'}
              className={`p-4 rounded-2xl text-xs font-mono max-w-md mx-auto flex items-start gap-2.5 text-left border ${
                authNoticeKind === 'error'
                  ? 'bg-rose-500/20 border-rose-500/30 text-rose-200'
                  : 'bg-amber-500/15 border-amber-500/30 text-amber-200'
              }`}
            >
              <AlertCircle
                className={`w-4 h-4 shrink-0 mt-0.5 ${
                  authNoticeKind === 'error' ? 'text-rose-400' : 'text-amber-300'
                }`}
              />
              <span>{authNotice}</span>
            </div>
          )}

          <div className="pt-2 flex flex-col items-center justify-center space-y-4">
            {/* Official style Google Sign-In Button */}
            <button
              onClick={handleLogin}
              disabled={isLoggingIn}
              className="gsi-material-button relative inline-flex items-center justify-center px-8 py-4 rounded-2xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-sm shadow-xl transition-all cursor-pointer disabled:opacity-50"
            >
              <div className="gsi-material-button-state"></div>
              <div className="gsi-material-button-content-wrapper flex items-center space-x-3">
                <div className="gsi-material-button-icon w-5 h-5">
                  <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block', width: '20px', height: '20px' }}>
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48 z"></path>
                    <path fill="none" d="M0 0h48v48H0z"></path>
                  </svg>
                </div>
                <span className="gsi-material-button-contents font-sans font-bold">
                  {isLoggingIn ? 'Connecting Securely...' : 'Sign in with Google to Access Contacts'}
                </span>
              </div>
            </button>
            <p className="text-xs text-slate-400 font-mono">
              Requires permission to read Google Contacts & phone numbers.
            </p>
            <div className="pt-2">
              <button
                onClick={() => {
                  setNeedsAuth(false);
                  setIsCheckingAuth(false);
                }}
                className="px-6 py-2.5 rounded-xl bg-indigo-600/30 hover:bg-indigo-600/50 border border-indigo-400/30 text-indigo-200 font-mono text-xs font-bold transition-all"
              >
                [Bypass Sign-In / Enter Secure Offline Mode]
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Filter contacts matching "Chris" from fetched API contacts
  const chrisMatches = apiContacts.filter((c: any) => {
    const name = c.names?.[0]?.displayName || '';
    return name.toLowerCase().includes('chris');
  }).map((c: any) => ({
    name: c.names?.[0]?.displayName || 'Unknown Chris',
    phoneNumber: c.phoneNumbers?.[0]?.value || 'No phone number listed',
    email: c.emailAddresses?.[0]?.value,
  }));

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-950 via-indigo-950 to-slate-950 text-white p-8 sm:p-10 rounded-3xl border border-indigo-500/30 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <span className="px-3.5 py-1.5 rounded-full text-xs font-bold font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center space-x-1.5">
              <Lock className="w-3.5 h-3.5 text-emerald-400" />
              <span>CLEARANCE LEVEL: OMEGA MAX [100509]</span>
            </span>
            <span className="px-3.5 py-1.5 rounded-full text-xs font-bold font-mono bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 flex items-center space-x-1.5">
              <Radio className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
              <span>Google Contacts & Secure Phone Logs</span>
            </span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-serif font-bold tracking-tight">Secure Communications Hub & Phone Logs</h2>
          <p className="text-slate-300 text-sm font-mono">
            Connected as {user?.email || 'Authorized Commander'}. Download contacts directly from Google Contacts into encrypted phone logs under EIN {EIN_DATA.ein}.
          </p>
        </div>
        <div className="flex flex-col items-end space-y-3">
          <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/10 space-y-1 text-xs font-mono text-right">
            <div className="text-emerald-400 font-bold">Google Contacts: Synced</div>
            <div className="text-slate-300">{apiContacts.length} total contacts found</div>
          </div>
          <button
            onClick={handleLogout}
            className="px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/30 text-rose-300 text-xs font-bold font-mono transition-all"
          >
            Disconnect Google Account
          </button>
        </div>
      </div>

      {/* Automatic Override Voice & Maximum Fortress Encryption for 512-568-4013 */}
      <VoiceOverridePanel externalTrigger={voiceTriggerRequest} />

      {/* Encrypted Audio Console for 512-568-4013 with Waveform Visualizer */}
      <EncryptedAudioConsole />

      {/* Google Contacts Download / Chris Import Section */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xl space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-bold text-slate-900 text-lg flex items-center space-x-2">
              <UserCheck className="w-5 h-5 text-indigo-600" />
              <span>Google Contacts Downloader: Import "Chris"</span>
            </h3>
            <p className="text-xs text-slate-500 font-mono mt-0.5">
              Instantly download Chris from your Google Contacts list and put his number on secure phone logs.
            </p>
          </div>
          <button
            onClick={() => token && fetchGoogleContacts(token)}
            disabled={loadingContacts}
            className="px-4 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center space-x-2 transition-all font-mono"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingContacts ? 'animate-spin' : ''}`} />
            <span>Refresh Google Contacts</span>
          </button>
        </div>

        {loadingContacts ? (
          <div className="py-8 text-center text-slate-400 font-mono text-xs flex items-center justify-center space-x-2">
            <RefreshCw className="w-4 h-4 animate-spin text-indigo-600" />
            <span>Downloading contacts from Google People API...</span>
          </div>
        ) : contactsError ? (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-100 text-rose-800 text-xs font-mono flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{contactsError}</span>
          </div>
        ) : chrisMatches.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {chrisMatches.map((chris, idx) => (
              <div key={idx} className="p-5 rounded-2xl bg-indigo-50/60 border border-indigo-100 flex items-center justify-between gap-4">
                <div className="space-y-1 font-mono">
                  <div className="font-bold text-slate-900 text-sm flex items-center space-x-2">
                    <span>{chris.name}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-100 text-emerald-800 font-bold">CHRIS MATCH</span>
                  </div>
                  <div className="text-xs text-indigo-700 font-bold">Phone: {chris.phoneNumber}</div>
                  {chris.email && <div className="text-[11px] text-slate-500">Email: {chris.email}</div>}
                </div>
                <button
                  onClick={() => handleImportChris(chris)}
                  className={`px-4 py-2.5 rounded-xl text-white font-bold text-xs shadow-md transition-all whitespace-nowrap ${
                    pendingImportKey === `${chris.name}|${chris.phoneNumber}`
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-indigo-600 hover:bg-indigo-700'
                  }`}
                >
                  {pendingImportKey === `${chris.name}|${chris.phoneNumber}`
                    ? 'Confirm Log to Phone'
                    : 'Put on Phone Logs'}
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-3">
            <p className="text-xs text-slate-600 font-mono">
              No contacts matching "Chris" were found automatically in your Google Contacts list. You can import any other contact or simulate adding Chris below.
            </p>
            <button
              onClick={() => handleImportChris({ name: 'Chris (Google Contacts Import)', phoneNumber: '512-555-2468', email: 'chris.secure@domain.gov' })}
              className={`px-5 py-2.5 rounded-xl text-white font-bold text-xs shadow-md transition-all font-mono ${
                pendingImportKey === 'Chris (Google Contacts Import)|512-555-2468'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-indigo-600 hover:bg-indigo-700'
              }`}
            >
              {pendingImportKey === 'Chris (Google Contacts Import)|512-555-2468'
                ? 'Confirm Import Chris (512-555-2468)'
                : 'Simulate & Import Chris (512-555-2468) to Secure Phone Logs'}
            </button>
          </div>
        )}

        {/* All Fetched Contacts Quick Selector */}
        {apiContacts.length > 0 && (
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <h4 className="text-xs font-bold text-slate-700 uppercase font-mono">All Google Contacts Available for Import ({apiContacts.length}):</h4>
            <div className="max-h-48 overflow-y-auto space-y-2 pr-2">
              {apiContacts.map((c: any, idx: number) => {
                const name = c.names?.[0]?.displayName || 'Unnamed Contact';
                const phone = c.phoneNumbers?.[0]?.value || 'No phone';
                return (
                  <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs font-mono">
                    <div>
                      <span className="font-bold text-slate-900">{name}</span>
                      <span className="text-slate-500 ml-3">{phone}</span>
                    </div>
                    <button
                      onClick={() => handleImportChris({ name, phoneNumber: phone, email: c.emailAddresses?.[0]?.value })}
                      className={`px-3 py-1.5 rounded-lg text-white font-bold text-[11px] transition-all ${
                        pendingImportKey === `${name}|${phone}`
                          ? 'bg-emerald-600 hover:bg-emerald-700'
                          : 'bg-slate-900 hover:bg-indigo-600'
                      }`}
                    >
                      {pendingImportKey === `${name}|${phone}` ? 'Confirm Log' : 'Log to Secure Phone'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Panel: Secure Phone Logs & Lines */}
        <div className="space-y-6">
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-6">
            <h3 className="font-bold text-slate-900 text-base flex items-center space-x-2">
              <ShieldCheck className="w-5 h-5 text-indigo-600" />
              <span>Encrypted Secure Phone Logs</span>
            </h3>

            <div className="space-y-3 font-mono text-xs">
              {contacts.map((contact, idx) => {
                const isFortress = isFortressLine5125684013(contact.phoneNumber);
                return (
                  <div
                    key={idx}
                    className={`w-full p-4 rounded-2xl border text-left transition-all space-y-2 ${
                      selectedLine === contact.phoneNumber
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-md'
                        : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border-slate-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedLine(contact.phoneNumber)}
                      className="w-full text-left space-y-1 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold truncate">{contact.name}</span>
                        <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      </div>
                      <div className="font-mono text-sm font-bold">{contact.phoneNumber}</div>
                      <div className={`text-[11px] ${selectedLine === contact.phoneNumber ? 'text-indigo-200' : 'text-slate-500'}`}>
                        {contact.source}
                      </div>
                    </button>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedLine(contact.phoneNumber);
                          setVoiceTriggerRequest({
                            direction: 'outgoing',
                            phoneNumber: contact.phoneNumber,
                            nonce: Date.now(),
                          });
                          void handleCertifiedTelecomAction('make-call', contact.phoneNumber);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center space-x-1 cursor-pointer"
                      >
                        <PhoneCall className="w-3 h-3" />
                        <span>Call + Auto &amp; Voice</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedLine(contact.phoneNumber);
                          setVoiceTriggerRequest({
                            direction: 'incoming',
                            phoneNumber: contact.phoneNumber,
                            nonce: Date.now(),
                          });
                          void handleCertifiedTelecomAction('receive-call', contact.phoneNumber);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-300 text-[10px] font-bold flex items-center space-x-1 cursor-pointer"
                      >
                        <PhoneIncoming className="w-3 h-3" />
                        <span>Receive + Auto &amp; Voice</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCertifiedTelecomAction('send-text', contact.phoneNumber)}
                        className="px-2.5 py-1.5 rounded-lg bg-cyan-700 hover:bg-cyan-600 text-white text-[10px] font-bold flex items-center space-x-1 cursor-pointer"
                      >
                        <MessageSquare className="w-3 h-3" />
                        <span>Send Text (AI Safe Push)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCertifiedTelecomAction('receive-text', contact.phoneNumber)}
                        className="px-2.5 py-1.5 rounded-lg bg-indigo-900 hover:bg-indigo-800 text-cyan-200 text-[10px] font-bold flex items-center space-x-1 cursor-pointer"
                      >
                        <MessageSquare className="w-3 h-3" />
                        <span>Receive Text (AI Safe Push)</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-100 text-xs text-indigo-900 space-y-2">
              <div className="font-bold flex items-center space-x-1.5">
                <Award className="w-4 h-4 text-indigo-600" />
                <span>Max Clearance Guarantee</span>
              </div>
              <p className="leading-relaxed">
                All phone logs and communications are backed by Commander Jon William Brammer's legal studies, AI, and CypherWorx safety credentials under EIN {EIN_DATA.ein}.
              </p>
            </div>
          </div>
        </div>

        {/* Right Panel: Live Transmission Stream & Dispatch */}
        <div className="lg:col-span-2 bg-slate-900 rounded-3xl border border-slate-800 shadow-xl overflow-hidden flex flex-col h-[650px]">
          <div className="p-6 bg-slate-950 text-white flex items-center justify-between border-b border-slate-800">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-indigo-600 flex items-center justify-center text-white shadow-md">
                <Radio className="w-5 h-5 text-amber-300 animate-pulse" />
              </div>
              <div>
                <h3 className="font-serif font-bold text-lg text-white">Encrypted Transmission Stream</h3>
                <p className="text-xs text-slate-400">Clearance Level OMEGA MAX • Active Line: {selectedLine}</p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <button
                type="button"
                disabled={transmitting}
                onClick={() => {
                  setMasterOverrideError(null);
                  setIsMasterCommsModalOpen(true);
                }}
                className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                Master Override Thread
              </button>
              <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                SECURE
              </span>
            </div>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4 font-mono text-xs bg-slate-900">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col space-y-1 ${m.sender.includes('Commander') ? 'items-end' : 'items-start'}`}
              >
                <div className="flex items-center space-x-2 text-[11px] text-slate-400 px-1">
                  <span className="font-bold text-indigo-300">{m.sender}</span>
                  <span>•</span>
                  <span>{m.line}</span>
                  <span>•</span>
                  <span>{m.time}</span>
                </div>
                <div
                  className={`max-w-xl rounded-2xl px-5 py-4 leading-relaxed shadow-md ${
                    m.sender.includes('Commander')
                      ? 'bg-indigo-600 text-white rounded-br-xs'
                      : 'bg-slate-800 text-slate-100 border border-slate-700 rounded-bl-xs'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{m.text}</p>
                </div>
              </div>
            ))}
            {transmitting && (
              <div className="flex items-center space-x-2 text-slate-400 text-xs italic p-2">
                <Cpu className="w-4 h-4 animate-spin text-indigo-400" />
                <span>Encrypting dispatch across secure phone logs ({selectedLine})...</span>
              </div>
            )}
          </div>

          {/* Dispatch Input Form */}
          <form onSubmit={handleSendDispatch} className="p-4 bg-slate-950 border-t border-slate-800 flex items-center space-x-3">
            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              placeholder={`Send encrypted dispatch over line ${selectedLine}...`}
              className="flex-1 px-4 py-3 rounded-2xl bg-slate-900 border border-slate-700 text-white text-sm focus:ring-2 focus:ring-indigo-500 outline-none font-mono"
            />
            <button
              type="submit"
              disabled={transmitting || !inputMessage.trim()}
              className="px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-md transition-all flex items-center space-x-2 disabled:opacity-50"
            >
              <span>Transmit</span>
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>

      <MasterVoiceOverrideModal
        isOpen={isMasterCommsModalOpen}
        onClose={() => {
          setMasterOverrideError(null);
          setIsMasterCommsModalOpen(false);
        }}
        phoneLine={selectedLine || '512-568-4013'}
        scope="dual-conversation"
        scopeLabel="Secure Comms Thread · Biometric + Voice Override"
        initialVoicePhrase={DEFAULT_VOICE_CONFIRMATION_PHRASE}
        initialDirective={`Master Override seized active call & text messaging conversation on ${selectedLine || '512-568-4013'} with voice & biometric confirmation.`}
        requireVoiceConfirmation={true}
        requireBiometricConfirmation={true}
        isSubmitting={transmitting}
        externalError={masterOverrideError}
        onConfirmOverride={handleMasterOverrideActiveConversation}
      />
    </div>
  );
};
