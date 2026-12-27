import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Lock,
  MessageSquareLock,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  Unlock,
  UploadCloud,
} from 'lucide-react';
import {
  loadSavedState,
  saveEntireBuildToVault,
  saveState,
} from '../utils/buildPersistence';
import { sealChannelPayloadWithSignal } from '../utils/signalClientBridge';
import { MASTER_SHUTDOWN_UPDATED_EVENT } from '../utils/masterShutdown';
import {
  DEFAULT_SOCIAL_MEASURES,
  SOCIAL_MEASURES_STORAGE_KEY,
  SOCIAL_RECORDS_STORAGE_KEY,
  SocialPlatform,
  SocialSealedRecord,
  SocialSecurityMeasure,
  computeSocialShieldStats,
  filterSocialSealedRecords,
  parseSocialArmorBlock,
} from '../utils/socialEncryption';

export const SocialEncryptionShieldHub: React.FC = () => {
  const [measures, setMeasures] = useState<SocialSecurityMeasure[]>(() =>
    loadSavedState<SocialSecurityMeasure[]>(SOCIAL_MEASURES_STORAGE_KEY, DEFAULT_SOCIAL_MEASURES)
  );
  const [records, setRecords] = useState<SocialSealedRecord[]>(() =>
    loadSavedState<SocialSealedRecord[]>(SOCIAL_RECORDS_STORAGE_KEY, [])
  );

  const [toolMode, setToolMode] = useState<'encrypt' | 'decrypt'>('encrypt');
  const [platform, setPlatform] = useState<SocialPlatform>('messenger');
  const [recipientOrScope, setRecipientOrScope] = useState('Facebook Messenger Direct Thread');
  const [plaintext, setPlaintext] = useState('');
  const [armorInput, setArmorInput] = useState('');

  const [platformFilter, setPlatformFilter] = useState<'all' | SocialPlatform>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [isSealing, setIsSealing] = useState(false);
  const [isUnsealing, setIsUnsealing] = useState(false);
  const [isUploadingBuild, setIsUploadingBuild] = useState(false);
  const [verifyingRecordId, setVerifyingRecordId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [unsealResult, setUnsealResult] = useState<{
    verified: boolean;
    platform: SocialPlatform;
    recipientOrScope: string;
    decryptedMessage: string;
    verifiedAt?: string;
    checks?: Record<string, boolean>;
  } | null>(null);

  const [buildUploadReceipt, setBuildUploadReceipt] = useState<{
    buildName: string;
    savedAt: string;
    keyCount: number;
    sha256: string;
  } | null>(() => {
    const saved = loadSavedState<any>('apex_last_build_save', null);
    return saved && saved.sha256
      ? {
          buildName: saved.buildName || 'JONBRAMMER Enterprise Government Part One Final Build',
          savedAt: saved.savedAt,
          keyCount: saved.keyCount,
          sha256: saved.sha256,
        }
      : null;
  });

  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  useEffect(() => {
    saveState(SOCIAL_MEASURES_STORAGE_KEY, measures);
  }, [measures]);

  useEffect(() => {
    saveState(SOCIAL_RECORDS_STORAGE_KEY, records);
  }, [records]);

  useEffect(() => {
    const handleMasterShutdown = () => {
      setRecords([]);
      setUnsealResult(null);
      setBuildUploadReceipt(null);
    };
    window.addEventListener(MASTER_SHUTDOWN_UPDATED_EVENT, handleMasterShutdown);
    return () => window.removeEventListener(MASTER_SHUTDOWN_UPDATED_EVENT, handleMasterShutdown);
  }, []);

  const stats = useMemo(
    () => computeSocialShieldStats(measures, records),
    [measures, records]
  );

  const filteredRecords = useMemo(
    () => filterSocialSealedRecords(records, { platformFilter, searchQuery }),
    [records, platformFilter, searchQuery]
  );

  const handleToggleMeasure = (id: string) => {
    setMeasures((prev) =>
      prev.map((m) => (m.id === id ? { ...m, enabled: !m.enabled } : m))
    );
    setStatusNotice('Updated Facebook & Messenger security safeguard posture.');
  };

  const handleUploadToBuild = async (overrideRecords?: SocialSealedRecord[], overrideMeasures?: SocialSecurityMeasure[]) => {
    setIsUploadingBuild(true);
    setErrorNotice(null);
    try {
      if (overrideMeasures) saveState(SOCIAL_MEASURES_STORAGE_KEY, overrideMeasures);
      if (overrideRecords) saveState(SOCIAL_RECORDS_STORAGE_KEY, overrideRecords);
      const receipt = await saveEntireBuildToVault();
      setBuildUploadReceipt({
        buildName: receipt.buildName,
        savedAt: receipt.savedAt,
        keyCount: receipt.keyCount,
        sha256: receipt.sha256,
      });
      setStatusNotice(
        `Uploaded Facebook & Messenger security shield and ${receipt.keyCount} state keys to build (${receipt.buildName}).`
      );
    } catch (err: any) {
      setErrorNotice(err?.message || 'Failed to upload encryption state to build.');
    } finally {
      setIsUploadingBuild(false);
    }
  };

  const handleEncryptAndUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!plaintext.trim() || isSealing) return;
    setIsSealing(true);
    setErrorNotice(null);
    setStatusNotice(null);

    try {
      const res = await fetch('/api/social-shield/seal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform,
          recipientOrScope,
          plaintext: plaintext.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to seal message.');
      }

      const newRecord: SocialSealedRecord = {
        id: `soc-${Date.now()}`,
        platform: data.platform,
        recipientOrScope: data.recipientOrScope,
        previewLabel: `Sealed ${plaintext.trim().length} chars (${data.cryptoEnvelope.sessionKeyId})`,
        sealedAt: data.cryptoEnvelope.sealedAt || new Date().toISOString(),
        cipherSuite: data.cryptoEnvelope.cipherSuite,
        armorText: data.armorText,
        cryptoEnvelope: data.cryptoEnvelope,
      };

      const nextRecords = [newRecord, ...records.slice(0, 49)];
      setRecords(nextRecords);
      setPlaintext('');
      setArmorInput(data.armorText);

      // Synchronize Signal Protocol Double Ratchet layer for Facebook / Messenger channel
      await sealChannelPayloadWithSignal({
        channelId: 'facebook-messenger-shield',
        channelName: 'Facebook & Messenger Shield',
        endpointLabel: `${data.platform === 'messenger' ? 'Messenger' : 'Facebook'} · ${data.recipientOrScope}`,
        plaintext: `Sealed ${data.platform} envelope ${data.cryptoEnvelope.sessionKeyId} (${data.cryptoEnvelope.sha256.slice(0, 12)})`,
      });

      // Upload immediately to encrypted build vault as well
      await handleUploadToBuild(nextRecords, measures);
    } catch (err: any) {
      setErrorNotice(err?.message || 'Encryption failed.');
    } finally {
      setIsSealing(false);
    }
  };

  const handleDecryptArmor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isUnsealing) return;
    setIsUnsealing(true);
    setErrorNotice(null);
    setUnsealResult(null);

    try {
      const parsed = parseSocialArmorBlock(armorInput);
      const res = await fetch('/api/social-shield/unseal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cryptoEnvelope: parsed.cryptoEnvelope }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Verification failed.');
      }
      setUnsealResult({
        verified: true,
        platform: data.platform,
        recipientOrScope: data.recipientOrScope,
        decryptedMessage: data.decryptedMessage,
        verifiedAt: data.verifiedAt,
        checks: data.checks,
      });
      setStatusNotice(`Verified HMAC-SHA512 & unsealed ${data.platform} envelope.`);
    } catch (err: any) {
      setErrorNotice(err?.message || 'Unable to unseal armored block.');
    } finally {
      setIsUnsealing(false);
    }
  };

  const handleVerifyStoredRecord = async (record: SocialSealedRecord) => {
    setVerifyingRecordId(record.id);
    setErrorNotice(null);
    try {
      const res = await fetch('/api/social-shield/unseal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cryptoEnvelope: record.cryptoEnvelope }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verification failed.');

      const nextRecords = records.map((r) =>
        r.id === record.id
          ? {
              ...r,
              verified: true,
              verifiedAt: data.verifiedAt,
              decryptedPlaintext: data.decryptedMessage,
            }
          : r
      );
      setRecords(nextRecords);
      setStatusNotice(`Cryptographic verification passed for ${record.cryptoEnvelope.sessionKeyId}.`);
    } catch (err: any) {
      setErrorNotice(err?.message || 'Verification failed.');
    } finally {
      setVerifyingRecordId(null);
    }
  };

  const handleCopyArmor = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      setStatusNotice('Armored block ready in inspector.');
    }
  };

  const handleDeleteRecord = (id: string) => {
    setRecords((prev) => prev.filter((r) => r.id !== id));
    setStatusNotice('Removed sealed envelope from local vault.');
  };

  return (
    <section
      aria-label="Facebook and Messenger Maximum Encryption Shield"
      className="bg-slate-950 text-slate-100 rounded-2xl border border-slate-800 p-6 space-y-6 font-sans"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-emerald-400">
            <span>Facebook Messenger</span>
            <span aria-hidden="true">·</span>
            <span>Facebook Account</span>
            <span aria-hidden="true">·</span>
            <span>PQC ML-KEM-1024 + AES-256-GCM + ChaCha20-Poly1305 + HMAC-SHA512</span>
          </div>
          <h2 className="text-2xl font-bold font-serif text-white tracking-tight">
            Facebook &amp; Messenger Maximum Encryption Shield
          </h2>
          <p className="text-sm text-slate-400 max-w-3xl">
            Seal private Messenger threads and Facebook posts with dual-layer post-quantum encryption, enforce account security measures, and upload your verified shield state directly into the build archive.
          </p>
        </div>

        <button
          type="button"
          onClick={() => handleUploadToBuild()}
          disabled={isUploadingBuild}
          className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
        >
          {isUploadingBuild ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : (
            <UploadCloud className="w-4 h-4" />
          )}
          <span>{isUploadingBuild ? 'Uploading to Build...' : 'Upload & Save to Build'}</span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-800 border border-slate-800 rounded-xl bg-slate-900/50">
        <div className="p-4 space-y-1">
          <div className="text-xs text-slate-400">Active Security Measures</div>
          <div className="text-xl font-bold font-mono tabular-nums text-emerald-400">
            {stats.enabledMeasures} / {stats.totalMeasures}
          </div>
        </div>
        <div className="p-4 space-y-1">
          <div className="text-xs text-slate-400">Messenger Hardening</div>
          <div className="text-xl font-bold font-mono tabular-nums text-cyan-300">
            {stats.messengerEnabled} / 3
          </div>
        </div>
        <div className="p-4 space-y-1">
          <div className="text-xs text-slate-400">Facebook Hardening</div>
          <div className="text-xl font-bold font-mono tabular-nums text-indigo-300">
            {stats.facebookEnabled} / 3
          </div>
        </div>
        <div className="p-4 space-y-1">
          <div className="text-xs text-slate-400">Sealed / Verified Envelopes</div>
          <div className="text-xl font-bold font-mono tabular-nums text-white">
            {stats.sealedCount} / <span className="text-emerald-400">{stats.verifiedCount}</span>
          </div>
        </div>
      </div>

      {statusNotice && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 text-xs font-mono flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{statusNotice}</span>
          </div>
          {buildUploadReceipt && (
            <span className="text-slate-300 tabular-nums truncate max-w-xs">
              SHA-256: {buildUploadReceipt.sha256.slice(0, 14)}…
            </span>
          )}
        </div>
      )}

      {errorNotice && (
        <div className="px-4 py-2.5 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs font-mono flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorNotice}</span>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Encrypt / Decrypt Tool */}
        <div className="lg:col-span-6 border border-slate-800 rounded-xl bg-slate-900/40 p-5 space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div
              role="group"
              aria-label="Encryption mode"
              className="grid grid-cols-1 sm:inline-flex items-center p-1 bg-slate-950 border border-slate-800 rounded-lg w-full sm:w-auto gap-1 sm:gap-0"
            >
              <button
                type="button"
                onClick={() => setToolMode('encrypt')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors text-center cursor-pointer ${
                  toolMode === 'encrypt'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Encrypt Message or Post
              </button>
              <button
                type="button"
                onClick={() => setToolMode('decrypt')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors text-center cursor-pointer ${
                  toolMode === 'decrypt'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Decrypt Armored Block
              </button>
            </div>
          </div>

          {toolMode === 'encrypt' ? (
            <form onSubmit={handleEncryptAndUpload} className="space-y-4">
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-400">Target Platform</span>
                <div
                  role="group"
                  aria-label="Select social platform"
                  className="grid grid-cols-2 gap-2"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setPlatform('messenger');
                      if (recipientOrScope === 'Facebook Private Account Directive') {
                        setRecipientOrScope('Facebook Messenger Direct Thread');
                      }
                    }}
                    className={`px-3.5 py-2.5 rounded-lg border text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      platform === 'messenger'
                        ? 'bg-emerald-950/70 border-emerald-500 text-emerald-200'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    <MessageSquareLock className="w-4 h-4" />
                    <span>Facebook Messenger</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPlatform('facebook');
                      if (recipientOrScope === 'Facebook Messenger Direct Thread') {
                        setRecipientOrScope('Facebook Private Account Directive');
                      }
                    }}
                    className={`px-3.5 py-2.5 rounded-lg border text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      platform === 'facebook'
                        ? 'bg-indigo-950/70 border-indigo-500 text-indigo-200'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    <Shield className="w-4 h-4" />
                    <span>Facebook</span>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="social-scope-input" className="text-xs font-semibold text-slate-400">
                  Contact Thread or Security Scope
                </label>
                <input
                  id="social-scope-input"
                  type="text"
                  value={recipientOrScope}
                  onChange={(e) => setRecipientOrScope(e.target.value)}
                  placeholder="e.g., Messenger Chat with Chris, Facebook Security Vault"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="social-plaintext-input" className="text-xs font-semibold text-slate-400">
                  Private Message or Security Directive
                </label>
                <textarea
                  id="social-plaintext-input"
                  rows={4}
                  value={plaintext}
                  onChange={(e) => setPlaintext(e.target.value)}
                  placeholder="Enter your Facebook Messenger chat or Facebook post/directive to seal with PQC ML-KEM-1024 + AES-256-GCM + ChaCha20-Poly1305 + HMAC-SHA512..."
                  className="w-full p-3.5 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={isSealing || !plaintext.trim()}
                className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSealing ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Lock className="w-4 h-4" />
                )}
                <span>
                  {isSealing ? 'Sealing & Uploading...' : 'Encrypt with Max Shield & Upload to Build'}
                </span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleDecryptArmor} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="social-armor-input" className="text-xs font-semibold text-slate-400">
                  Paste Armored Messenger or Facebook Envelope
                </label>
                <textarea
                  id="social-armor-input"
                  rows={7}
                  value={armorInput}
                  onChange={(e) => setArmorInput(e.target.value)}
                  placeholder="Paste -----BEGIN APEX-SYNAPSE PQC-AES256 MESSAGE----- block here..."
                  className="w-full p-3.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-cyan-200 font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={isUnsealing || !armorInput.trim()}
                className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                {isUnsealing ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Unlock className="w-4 h-4" />
                )}
                <span>{isUnsealing ? 'Verifying & Decrypting...' : 'Verify HMAC-SHA512 & Decrypt'}</span>
              </button>

              {unsealResult && (
                <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/40 space-y-2 text-xs font-mono">
                  <div className="flex items-center justify-between text-emerald-300 font-semibold">
                    <span>
                      Verified ({unsealResult.platform === 'messenger' ? 'Messenger' : 'Facebook'} · {unsealResult.recipientOrScope})
                    </span>
                    {unsealResult.verifiedAt && (
                      <span className="text-slate-400 tabular-nums">
                        {new Date(unsealResult.verifiedAt).toLocaleTimeString()}
                      </span>
                    )}
                  </div>
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-white break-words">
                    {unsealResult.decryptedMessage}
                  </div>
                </div>
              )}
            </form>
          )}
        </div>

        {/* Right Column: Security Measures */}
        <div className="lg:col-span-6 border border-slate-800 rounded-xl bg-slate-900/40 p-5 space-y-4">
          <div className="space-y-1 border-b border-slate-800 pb-3">
            <h3 className="text-base font-bold text-white">
              Account &amp; Messaging Security Measures
            </h3>
            <p className="text-xs text-slate-400">
              Toggle active cryptographic safeguards for Facebook Messenger and Facebook. All policies persist into your encrypted build snapshot.
            </p>
          </div>

          <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl bg-slate-950">
            {measures.map((measure) => (
              <div
                key={measure.id}
                className="p-3.5 flex items-start justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                    <span
                      className={
                        measure.platform === 'messenger' ? 'text-cyan-300 font-semibold' : 'text-indigo-300 font-semibold'
                      }
                    >
                      {measure.platform === 'messenger' ? 'Messenger' : 'Facebook'}
                    </span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="text-slate-400">{measure.cipherSpec}</span>
                  </div>
                  <div className="text-sm font-semibold text-white">{measure.title}</div>
                  <p className="text-xs text-slate-400 leading-relaxed">{measure.description}</p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={measure.enabled}
                  aria-label={`Toggle ${measure.title}`}
                  onClick={() => handleToggleMeasure(measure.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    measure.enabled
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'
                  }`}
                >
                  {measure.enabled ? 'Armed' : 'Disabled'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Sealed Facebook & Messenger Envelopes Vault */}
      <div className="border border-slate-800 rounded-xl bg-slate-900/40 p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white">
              Sealed Facebook &amp; Messenger Envelopes
            </h3>
            <p className="text-xs text-slate-400">
              Copy armored ciphertext blocks to paste safely in Messenger/Facebook, or verify &amp; unseal saved records.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                aria-label="Search sealed Facebook and Messenger records"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search scope or key ID..."
                className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div
              role="group"
              aria-label="Filter sealed social records by platform"
              className="flex items-center p-0.5 bg-slate-950 border border-slate-800 rounded-lg"
            >
              {(['all', 'messenger', 'facebook'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPlatformFilter(key)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold capitalize transition-colors cursor-pointer ${
                    platformFilter === key
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {key}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredRecords.length === 0 ? (
          <div className="border border-slate-800 rounded-xl bg-slate-950 p-8 text-center space-y-2">
            <div className="text-sm font-semibold text-white">
              {records.length === 0
                ? 'No encrypted Facebook or Messenger envelopes saved yet'
                : 'No sealed envelopes match your filter'}
            </div>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Use the encryption form above to seal a private Messenger chat or Facebook post with ML-KEM-1024 + AES-256-GCM + ChaCha20-Poly1305 + HMAC-SHA512 and upload it into the build.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl bg-slate-950">
            {filteredRecords.map((record) => (
              <div key={record.id} className="p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                      <span
                        className={
                          record.platform === 'messenger'
                            ? 'text-cyan-300 font-semibold'
                            : 'text-indigo-300 font-semibold'
                        }
                      >
                        {record.platform === 'messenger' ? 'Facebook Messenger' : 'Facebook'}
                      </span>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span className="text-white font-semibold truncate">{record.recipientOrScope}</span>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span className="text-slate-400 tabular-nums">
                        {new Date(record.sealedAt).toLocaleTimeString()}
                      </span>
                    </div>
                    <div className="text-xs font-mono text-slate-400 truncate">
                      {record.cryptoEnvelope.sessionKeyId} · SHA-256 {record.cryptoEnvelope.sha256.slice(0, 18)}…
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopyArmor(record.id, record.armorText)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedId === record.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedId === record.id ? 'Copied Armor' : 'Copy Armor'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleVerifyStoredRecord(record)}
                      disabled={verifyingRecordId === record.id}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {verifyingRecordId === record.id ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ShieldCheck className="w-3.5 h-3.5" />
                      )}
                      <span>{record.verified ? 'Re-Verify' : 'Verify & Unseal'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteRecord(record.id)}
                      aria-label={`Delete sealed record ${record.cryptoEnvelope.sessionKeyId}`}
                      className="p-1.5 rounded-lg bg-slate-900 hover:bg-rose-950 border border-slate-800 hover:border-rose-700 text-slate-400 hover:text-rose-200 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {record.verified && record.decryptedPlaintext && (
                  <div className="p-3 rounded-lg bg-emerald-950/30 border border-emerald-500/30 text-xs font-mono text-emerald-200 break-words">
                    Verified Plaintext: {record.decryptedPlaintext}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
