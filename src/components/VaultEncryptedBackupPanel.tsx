import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileKey2,
  FileLock2,
  History,
  KeyRound,
  Lock,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import {
  CYPHERWORX_COURSES,
  EDOVO_CERTIFICATES,
  EIN_DATA,
  type EdovoCertificate,
  type TrainingCourse,
} from '../data/userDocuments';
import { loadSavedState, saveState } from '../utils/buildPersistence';
import {
  EIN_COMPLIANCE_STORAGE_KEY,
  EIN_COMPLIANCE_UPDATED_EVENT,
  type EinComplianceSnapshot,
} from '../utils/einComplianceCore';
import {
  DEFAULT_PBKDF2_ITERATIONS,
  MAX_BACKUP_FILE_BYTES,
  VAULT_BACKUP_HISTORY_STORAGE_KEY,
  appendBackupHistory,
  buildBackupFileName,
  buildVaultBackupPayload,
  decryptVaultBackup,
  encryptVaultBackup,
  evaluateBackupPasswordStrength,
  formatBackupScopeLabel,
  formatBytesReadable,
  generateStrongPassphrase,
  maskEinValue,
  parseJsonSafely,
  validateEncryptedBackupEnvelope,
  type BackupScope,
  type DecryptedBackupVerification,
  type EncryptedVaultBackupEnvelope,
  type VaultBackupHistoryEntry,
} from '../utils/vaultBackupCore';

export interface VaultEncryptedBackupPanelProps {
  defaultScope?: BackupScope;
  complianceSnapshot?: EinComplianceSnapshot | null;
  cypherWorxCourses?: TrainingCourse[];
  edovoCertificates?: EdovoCertificate[];
  onComplianceRestored?: (snapshot: EinComplianceSnapshot) => void;
  title?: string;
  subtitle?: string;
}

type PanelMode = 'export' | 'verify';

const SCOPE_OPTIONS: ReadonlyArray<{
  id: BackupScope;
  title: string;
  detail: string;
}> = [
  {
    id: 'full-vault',
    title: 'Full Vault + IRS EIN',
    detail: 'All 90 CypherWorx & Edovo records plus CP575E & EIN 43-3387403 brackets',
  },
  {
    id: 'certifications-only',
    title: 'Certifications Only',
    detail: '78 CypherWorx courses & 12 Edovo certificates with scores and CEUs',
  },
  {
    id: 'ein-only',
    title: 'IRS EIN Records Only',
    detail: 'CP575E notice metadata & compliance bracket enforcement snapshot',
  },
];

function triggerJsonDownload(fileName: string, jsonText: string): void {
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const VaultEncryptedBackupPanel: React.FC<VaultEncryptedBackupPanelProps> = ({
  defaultScope = 'full-vault',
  complianceSnapshot = null,
  cypherWorxCourses = CYPHERWORX_COURSES,
  edovoCertificates = EDOVO_CERTIFICATES,
  onComplianceRestored,
  title = 'Encrypted JSON Export & Password-Protected Backup',
  subtitle = 'Client-side AES-256-GCM encryption with PBKDF2-SHA256 (600,000 iterations). Passwords and unencrypted EIN records never leave this browser.',
}) => {
  const [mode, setMode] = useState<PanelMode>('export');
  const [scope, setScope] = useState<BackupScope>(defaultScope);
  const [label, setLabel] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [copiedPassphrase, setCopiedPassphrase] = useState(false);
  const [copiedEnvelope, setCopiedEnvelope] = useState(false);
  const [isEncrypting, setIsEncrypting] = useState(false);
  const [exportStatus, setExportStatus] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const [lastExported, setLastExported] = useState<{
    fileName: string;
    jsonText: string;
    envelope: EncryptedVaultBackupEnvelope;
  } | null>(null);

  const [history, setHistory] = useState<VaultBackupHistoryEntry[]>(() =>
    loadSavedState<VaultBackupHistoryEntry[]>(VAULT_BACKUP_HISTORY_STORAGE_KEY, [])
  );

  // Verify / Restore state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingFileName, setPendingFileName] = useState('');
  const [pendingEnvelope, setPendingEnvelope] = useState<EncryptedVaultBackupEnvelope | null>(null);
  const [verifyPassword, setVerifyPassword] = useState('');
  const [showVerifyPassword, setShowVerifyPassword] = useState(false);
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [verifyStatus, setVerifyStatus] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const [unlocked, setUnlocked] = useState<DecryptedBackupVerification | null>(null);
  const [revealSensitiveEin, setRevealSensitiveEin] = useState(false);
  const [confirmPlaintextDownload, setConfirmPlaintextDownload] = useState(false);

  const strength = useMemo(() => evaluateBackupPasswordStrength(password), [password]);
  const passwordsMatch = password.length > 0 && password === confirmPassword;
  const canExport = strength.valid && passwordsMatch && !isEncrypting;

  const strengthColorClass =
    strength.score >= 4
      ? 'bg-emerald-400'
      : strength.score === 3
      ? 'bg-cyan-400'
      : strength.score === 2
      ? 'bg-amber-400'
      : 'bg-rose-400';

  const strengthWidthClass =
    strength.score >= 4
      ? 'w-full'
      : strength.score === 3
      ? 'w-3/4'
      : strength.score === 2
      ? 'w-1/2'
      : strength.score === 1
      ? 'w-1/4'
      : 'w-0';

  const handleGeneratePassphrase = () => {
    const generated = generateStrongPassphrase();
    setPassword(generated);
    setConfirmPassword(generated);
    setShowPassword(true);
    setShowConfirmPassword(false);
    setCopiedPassphrase(false);
    setExportStatus({
      kind: 'success',
      text: 'Generated a random passphrase. Copy and store it safely before downloading your backup.',
    });
  };

  const handleCopyPassphrase = async () => {
    if (!password) return;
    try {
      await navigator.clipboard.writeText(password);
      setCopiedPassphrase(true);
      window.setTimeout(() => setCopiedPassphrase(false), 2000);
    } catch {
      setExportStatus({
        kind: 'error',
        text: 'Clipboard access blocked. Reveal and copy the passphrase manually.',
      });
    }
  };

  const handleCopyEnvelope = async () => {
    if (!lastExported) return;
    try {
      await navigator.clipboard.writeText(lastExported.jsonText);
      setCopiedEnvelope(true);
      window.setTimeout(() => setCopiedEnvelope(false), 2000);
    } catch {
      setExportStatus({
        kind: 'error',
        text: 'Unable to copy encrypted JSON to clipboard.',
      });
    }
  };

  const handleExport = async (e: React.FormEvent) => {
    e.preventDefault();
    setExportStatus(null);

    if (!strength.valid) {
      setExportStatus({
        kind: 'error',
        text: strength.issues[0] || 'Choose a stronger password before encrypting.',
      });
      return;
    }
    if (!passwordsMatch) {
      setExportStatus({
        kind: 'error',
        text: 'Confirmation password does not match.',
      });
      return;
    }

    setIsEncrypting(true);
    try {
      const activeCompliance =
        complianceSnapshot ??
        loadSavedState<EinComplianceSnapshot | null>(EIN_COMPLIANCE_STORAGE_KEY, null);

      const payload = await buildVaultBackupPayload({
        scope,
        label,
        einNotice: EIN_DATA,
        complianceSnapshot: activeCompliance,
        cypherWorxCourses,
        edovoCertificates,
      });

      const envelope = await encryptVaultBackup(payload, password, {
        iterations: DEFAULT_PBKDF2_ITERATIONS,
      });
      const jsonText = JSON.stringify(envelope, null, 2);
      const fileName = buildBackupFileName(
        envelope.metadata.scope,
        envelope.metadata.createdAt,
        envelope.metadata.label
      );
      const fileSizeBytes = new TextEncoder().encode(jsonText).byteLength;

      triggerJsonDownload(fileName, jsonText);

      const entry: VaultBackupHistoryEntry = {
        backupId: envelope.metadata.backupId,
        createdAt: envelope.metadata.createdAt,
        label: envelope.metadata.label,
        scope: envelope.metadata.scope,
        fileName,
        fileSizeBytes,
        iterations: envelope.encryption.iterations,
        cypherWorxCount: envelope.metadata.recordSummary.cypherWorxCount,
        edovoCount: envelope.metadata.recordSummary.edovoCount,
        einRecordsIncluded: envelope.metadata.recordSummary.einRecordsIncluded,
        complianceBracketsCount: envelope.metadata.recordSummary.complianceEinBrackets,
        plaintextDigestPrefix: envelope.metadata.plaintextDigestPrefix,
      };
      const nextHistory = appendBackupHistory(history, entry);
      setHistory(nextHistory);
      saveState(VAULT_BACKUP_HISTORY_STORAGE_KEY, nextHistory);

      setLastExported({ fileName, jsonText, envelope });
      // Wipe password fields immediately after successful encryption
      setPassword('');
      setConfirmPassword('');
      setShowPassword(false);
      setShowConfirmPassword(false);
      setCopiedPassphrase(false);

      setExportStatus({
        kind: 'success',
        text: `Encrypted backup downloaded (${fileName}, ${formatBytesReadable(fileSizeBytes)}). Password cleared from memory.`,
      });
    } catch (err: any) {
      setExportStatus({
        kind: 'error',
        text: err?.message || 'Failed to encrypt and export backup.',
      });
    } finally {
      setIsEncrypting(false);
    }
  };

  const handleLoadEnvelopeObject = (rawText: string, fileName: string) => {
    setVerifyStatus(null);
    setUnlocked(null);
    setRevealSensitiveEin(false);
    setConfirmPlaintextDownload(false);
    try {
      const parsed = parseJsonSafely(rawText);
      const check = validateEncryptedBackupEnvelope(parsed);
      if (!check.valid || !check.envelope) {
        setPendingEnvelope(null);
        setPendingFileName('');
        setVerifyStatus({
          kind: 'error',
          text: check.error || 'Selected file is not a valid encrypted vault backup.',
        });
        return;
      }
      setPendingEnvelope(check.envelope);
      setPendingFileName(fileName);
      setVerifyStatus({
        kind: 'success',
        text: `Encrypted envelope validated (${check.envelope.encryption.cipher}, ${check.envelope.encryption.iterations.toLocaleString()} PBKDF2 rounds). Enter your password to unlock.`,
      });
    } catch (err: any) {
      setPendingEnvelope(null);
      setPendingFileName('');
      setVerifyStatus({
        kind: 'error',
        text: err?.message || 'Unable to parse backup JSON file.',
      });
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_BACKUP_FILE_BYTES) {
      setVerifyStatus({
        kind: 'error',
        text: 'Selected file exceeds the 10 MB safety limit.',
      });
      return;
    }
    try {
      const text = await file.text();
      handleLoadEnvelopeObject(text, file.name);
    } catch {
      setVerifyStatus({
        kind: 'error',
        text: 'Failed to read the selected backup file.',
      });
    }
  };

  const handleUseLastExported = () => {
    if (!lastExported) return;
    setMode('verify');
    handleLoadEnvelopeObject(lastExported.jsonText, lastExported.fileName);
  };

  const handleDecrypt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingEnvelope) {
      setVerifyStatus({
        kind: 'error',
        text: 'Load an encrypted backup file first.',
      });
      return;
    }
    setVerifyStatus(null);
    setUnlocked(null);
    setRevealSensitiveEin(false);
    setConfirmPlaintextDownload(false);
    setIsDecrypting(true);
    try {
      const verified = await decryptVaultBackup(pendingEnvelope, verifyPassword);
      setUnlocked(verified);
      setVerifyPassword('');
      setShowVerifyPassword(false);
      setVerifyStatus({
        kind: verified.integrityVerified ? 'success' : 'error',
        text: verified.integrityVerified
          ? 'Decryption succeeded and SHA-256 payload integrity check passed.'
          : 'Decrypted, but internal SHA-256 integrity digest did not match.',
      });
    } catch (err: any) {
      setVerifyStatus({
        kind: 'error',
        text: err?.message || 'Decryption failed — incorrect password or tampered backup file.',
      });
    } finally {
      setIsDecrypting(false);
    }
  };

  const handleRestoreCompliance = () => {
    const snap = unlocked?.payload.einRecords?.complianceSnapshot;
    if (!snap) return;
    saveState(EIN_COMPLIANCE_STORAGE_KEY, snap);
    window.dispatchEvent(new CustomEvent(EIN_COMPLIANCE_UPDATED_EVENT));
    onComplianceRestored?.(snap);
    setVerifyStatus({
      kind: 'success',
      text: `Restored EIN ${maskEinValue(snap.ein)} compliance bracket snapshot (${snap.totalCredentials} records) into local storage.`,
    });
  };

  const handleDownloadDecryptedCopy = () => {
    if (!unlocked) return;
    const fileName = `decrypted-vault-preview-${Date.now()}.json`;
    triggerJsonDownload(fileName, JSON.stringify(unlocked.payload, null, 2));
    setConfirmPlaintextDownload(false);
    setVerifyStatus({
      kind: 'success',
      text: `Downloaded unencrypted copy (${fileName}). Store it carefully and delete when finished.`,
    });
  };

  const handleClearUnlocked = () => {
    setUnlocked(null);
    setVerifyPassword('');
    setRevealSensitiveEin(false);
    setConfirmPlaintextDownload(false);
    setVerifyStatus(null);
  };

  const handleClearHistory = () => {
    setHistory([]);
    saveState(VAULT_BACKUP_HISTORY_STORAGE_KEY, []);
  };

  return (
    <section
      aria-label="Encrypted Vault and EIN Backup Utility"
      className="scroll-mt-24 bg-slate-950 text-white rounded-3xl p-5 sm:p-7 border border-cyan-500/35 shadow-2xl space-y-6"
    >
      {/* Header & Mode Switch */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-mono text-cyan-300 uppercase tracking-wider">
            <span className="font-bold">Zero-Knowledge Backup</span>
            <span className="text-slate-600">·</span>
            <span className="text-emerald-300">AES-256-GCM</span>
            <span className="text-slate-600">·</span>
            <span className="text-slate-300">PBKDF2 600k</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-serif font-bold text-white flex items-center gap-2.5">
            <FileLock2 className="w-6 h-6 text-cyan-400 shrink-0" />
            <span>{title}</span>
          </h3>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{subtitle}</p>
        </div>

        <div
          role="tablist"
          aria-label="Encrypted backup utility mode"
          className="flex items-center gap-1.5 p-1 rounded-2xl bg-black/60 border border-slate-800 self-start shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'export'}
            onClick={() => setMode('export')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              mode === 'export'
                ? 'bg-cyan-500 text-slate-950 shadow-md'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Export Encrypted</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'verify'}
            onClick={() => setMode('verify')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              mode === 'verify'
                ? 'bg-emerald-500 text-slate-950 shadow-md'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            <Unlock className="w-3.5 h-3.5" />
            <span>Verify &amp; Restore</span>
          </button>
        </div>
      </div>

      {/* EXPORT MODE */}
      {mode === 'export' && (
        <div className="space-y-6">
          <form onSubmit={handleExport} className="space-y-5">
            {/* Scope Selection */}
            <fieldset className="space-y-2.5">
              <legend className="text-xs font-mono uppercase tracking-wider text-slate-400">
                1. Choose Backup Scope
              </legend>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {SCOPE_OPTIONS.map((opt) => {
                  const selected = scope === opt.id;
                  return (
                    <label
                      key={opt.id}
                      className={`rounded-2xl p-4 border cursor-pointer transition-colors flex items-start gap-3 ${
                        selected
                          ? 'bg-cyan-950/50 border-cyan-400 text-white'
                          : 'bg-black/40 border-slate-800 hover:border-slate-600 text-slate-200'
                      }`}
                    >
                      <input
                        type="radio"
                        name="vault-backup-scope"
                        value={opt.id}
                        checked={selected}
                        onChange={() => setScope(opt.id)}
                        className="mt-1 accent-cyan-400"
                      />
                      <span className="space-y-0.5">
                        <span className="block text-sm font-bold">{opt.title}</span>
                        <span className="block text-[11px] text-slate-400 leading-snug">
                          {opt.detail}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {/* Label & Password Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="space-y-1.5 lg:col-span-2">
                <label
                  htmlFor="vault-backup-label"
                  className="block text-xs font-mono uppercase tracking-wider text-slate-400"
                >
                  2. Archive Label (optional — stored unencrypted in header)
                </label>
                <input
                  id="vault-backup-label"
                  type="text"
                  maxLength={80}
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g. Year-End Vault Archive (do not include EINs or passwords here)"
                  className="w-full px-4 py-2.5 rounded-xl bg-black/60 border border-slate-700 text-sm text-white placeholder-slate-500 outline-none focus:ring-2 focus:ring-cyan-500"
                />
              </div>

              <div className="space-y-1.5">
                <div className="min-h-5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="vault-backup-password"
                    className="text-xs font-mono uppercase tracking-wider text-slate-400"
                  >
                    3. Encryption Password (min 12 chars)
                  </label>
                  <button
                    type="button"
                    onClick={handleGeneratePassphrase}
                    className="text-[11px] font-mono font-semibold text-cyan-300 hover:text-cyan-200 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Generate Passphrase</span>
                  </button>
                </div>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="vault-backup-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter strong backup password"
                    className="w-full pl-10 pr-20 py-2.5 rounded-xl bg-black/60 border border-slate-700 text-sm text-white font-mono placeholder-slate-500 outline-none focus:ring-2 focus:ring-cyan-500"
                  />
                  <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                    {password && (
                      <button
                        type="button"
                        onClick={handleCopyPassphrase}
                        aria-label="Copy generated passphrase"
                        className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
                      >
                        {copiedPassphrase ? (
                          <Check className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide encryption password' : 'Show encryption password'}
                      className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                {/* Strength Bar */}
                <div className="space-y-1 pt-1">
                  <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-200 ${strengthColorClass} ${strengthWidthClass}`}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className={strength.valid ? 'text-emerald-300' : 'text-amber-300'}>
                      Strength: {strength.label}
                    </span>
                    <span className="text-slate-400">
                      {strength.issues[0] || 'Ready for AES-256-GCM sealing'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="min-h-5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="vault-backup-confirm"
                    className="block text-xs font-mono uppercase tracking-wider text-slate-400"
                  >
                    4. Confirm Password
                  </label>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="vault-backup-confirm"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter backup password"
                    className="w-full pl-10 pr-12 py-2.5 rounded-xl bg-black/60 border border-slate-700 text-sm text-white font-mono placeholder-slate-500 outline-none focus:ring-2 focus:ring-cyan-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={
                      showConfirmPassword ? 'Hide confirmation password' : 'Show confirmation password'
                    }
                    className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <div className="text-[11px] font-mono pt-1">
                  {confirmPassword.length === 0 ? (
                    <span className="text-slate-400">There is no password recovery if lost.</span>
                  ) : passwordsMatch ? (
                    <span className="text-emerald-300">Passwords match.</span>
                  ) : (
                    <span className="text-rose-300">Passwords do not match yet.</span>
                  )}
                </div>
              </div>
            </div>

            {exportStatus && (
              <div
                role={exportStatus.kind === 'error' ? 'alert' : 'status'}
                className={`rounded-xl px-4 py-3 text-xs font-mono flex items-start gap-2.5 border ${
                  exportStatus.kind === 'success'
                    ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-200'
                    : 'bg-rose-950/70 border-rose-500/40 text-rose-200'
                }`}
              >
                {exportStatus.kind === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                )}
                <span>{exportStatus.text}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="text-[11px] font-mono text-slate-400">
                Includes: {scope === 'ein-only' ? '0' : cypherWorxCourses.length} CypherWorx ·{' '}
                {scope === 'ein-only' ? '0' : edovoCertificates.length} Edovo ·{' '}
                {scope === 'certifications-only' ? 'EIN Excluded' : 'CP575E + Compliance EIN'}
              </div>
              <button
                type="submit"
                disabled={!canExport}
                className="px-5 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 font-bold text-sm flex items-center gap-2 shadow-lg shadow-cyan-500/20 cursor-pointer transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>
                  {isEncrypting ? 'Encrypting (PBKDF2 600k)…' : 'Encrypt & Download Backup (.json)'}
                </span>
              </button>
            </div>
          </form>

          {/* Encrypted Envelope Preview after export */}
          {lastExported && (
            <div className="rounded-2xl bg-black/50 border border-emerald-500/35 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-mono text-emerald-300 font-bold">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Sealed Envelope Ready · {lastExported.fileName}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyEnvelope}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-mono text-slate-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedEnvelope ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedEnvelope ? 'Copied' : 'Copy JSON'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleUseLastExported}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Verify Now</span>
                  </button>
                </div>
              </div>
              <pre className="text-[11px] font-mono text-cyan-200 bg-slate-950/90 border border-slate-800 rounded-xl p-3 overflow-x-auto max-h-40">
                {lastExported.jsonText.slice(0, 720)}
                {lastExported.jsonText.length > 720 ? '\n  … [encrypted ciphertext truncated in preview]' : ''}
              </pre>
            </div>
          )}

          {/* Non-sensitive Local Backup History */}
          {history.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-slate-800/80">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Recent Encrypted Backups ({history.length}) — Metadata Only</span>
                </h4>
                <button
                  type="button"
                  onClick={handleClearHistory}
                  className="text-[11px] font-mono text-slate-400 hover:text-rose-300 flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear Log</span>
                </button>
              </div>
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {history.map((item) => (
                  <div
                    key={item.backupId}
                    className="rounded-xl bg-black/45 border border-slate-800 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs font-mono"
                  >
                    <div className="min-w-0">
                      <div className="text-white font-semibold truncate">{item.label}</div>
                      <div className="text-[11px] text-slate-400">
                        {formatBackupScopeLabel(item.scope)} · {item.cypherWorxCount + item.edovoCount} certs ·{' '}
                        {formatBytesReadable(item.fileSizeBytes)} · digest {item.plaintextDigestPrefix}…
                      </div>
                    </div>
                    <div className="text-[11px] text-cyan-300 shrink-0 tabular-nums">
                      {new Date(item.createdAt).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* VERIFY & RESTORE MODE */}
      {mode === 'verify' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-dashed border-slate-700 bg-black/40 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-bold text-white flex items-center gap-2">
                <FileKey2 className="w-4 h-4 text-emerald-400" />
                <span>
                  {pendingFileName ? `Loaded: ${pendingFileName}` : 'Select Encrypted Backup File (.apexbackup.json)'}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Files are decrypted strictly in browser memory with envelope authentication and SHA-256 verification.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {lastExported && (
                <button
                  type="button"
                  onClick={handleUseLastExported}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-cyan-300 cursor-pointer"
                >
                  Load Latest Export
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="hidden"
                aria-label="Choose encrypted backup JSON file"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Choose File</span>
              </button>
            </div>
          </div>

          {pendingEnvelope && (
            <div className="rounded-2xl bg-black/45 border border-slate-800 p-4 grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-mono">
              <div>
                <div className="text-[10px] uppercase text-slate-400">Cipher &amp; KDF</div>
                <div className="text-cyan-300 font-bold mt-0.5">{pendingEnvelope.encryption.cipher}</div>
                <div className="text-[11px] text-slate-400">
                  {pendingEnvelope.encryption.iterations.toLocaleString()} rounds
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-slate-400">Scope</div>
                <div className="text-white font-bold mt-0.5">
                  {formatBackupScopeLabel(pendingEnvelope.metadata.scope)}
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  {pendingEnvelope.metadata.label}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-slate-400">Records</div>
                <div className="text-emerald-300 font-bold mt-0.5 tabular-nums">
                  {pendingEnvelope.metadata.recordSummary.cypherWorxCount +
                    pendingEnvelope.metadata.recordSummary.edovoCount}{' '}
                  certs
                </div>
                <div className="text-[11px] text-slate-400">
                  {pendingEnvelope.metadata.recordSummary.einRecordsIncluded ? 'EIN included' : 'No EIN'}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-slate-400">Created</div>
                <div className="text-slate-200 font-bold mt-0.5 tabular-nums">
                  {new Date(pendingEnvelope.metadata.createdAt).toLocaleDateString()}
                </div>
                <div className="text-[11px] text-slate-400">
                  digest {pendingEnvelope.metadata.plaintextDigestPrefix}…
                </div>
              </div>
            </div>
          )}

          <form onSubmit={handleDecrypt} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <label htmlFor="vault-verify-password" className="sr-only">
                Backup decryption password
              </label>
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="vault-verify-password"
                type={showVerifyPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={verifyPassword}
                onChange={(e) => setVerifyPassword(e.target.value)}
                placeholder="Enter backup password to unlock & verify"
                className="w-full pl-10 pr-12 py-2.5 rounded-xl bg-black/60 border border-slate-700 text-sm text-white font-mono placeholder-slate-500 outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                type="button"
                onClick={() => setShowVerifyPassword((prev) => !prev)}
                aria-label={showVerifyPassword ? 'Hide decryption password' : 'Show decryption password'}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                {showVerifyPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <button
              type="submit"
              disabled={!pendingEnvelope || !verifyPassword || isDecrypting}
              className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer shrink-0"
            >
              <Unlock className="w-4 h-4" />
              <span>{isDecrypting ? 'Unlocking…' : 'Unlock & Verify'}</span>
            </button>
          </form>

          {verifyStatus && (
            <div
              role={verifyStatus.kind === 'error' ? 'alert' : 'status'}
              className={`rounded-xl px-4 py-3 text-xs font-mono flex items-start gap-2.5 border ${
                verifyStatus.kind === 'success'
                  ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-200'
                  : 'bg-rose-950/70 border-rose-500/40 text-rose-200'
              }`}
            >
              {verifyStatus.kind === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              )}
              <span>{verifyStatus.text}</span>
            </div>
          )}

          {/* Decrypted In-Memory Verification Preview */}
          {unlocked && (
            <div className="rounded-2xl bg-slate-900/90 border border-emerald-500/50 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                <div>
                  <div className="text-xs font-mono font-bold text-emerald-400 uppercase flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      {unlocked.integrityVerified
                        ? 'Integrity Verified · AES-256-GCM + SHA-256'
                        : 'Integrity Mismatch Warning'}
                    </span>
                  </div>
                  <h4 className="text-lg font-bold text-white mt-0.5">
                    {unlocked.payload.owner.name} — {unlocked.payload.owner.entityName}
                  </h4>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {unlocked.payload.einRecords && (
                    <button
                      type="button"
                      onClick={() => setRevealSensitiveEin((prev) => !prev)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-mono text-amber-300 flex items-center gap-1.5 cursor-pointer"
                    >
                      {revealSensitiveEin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>{revealSensitiveEin ? 'Hide EINs' : 'Reveal EINs'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleClearUnlocked}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-950 border border-slate-700 hover:border-rose-500/40 text-xs font-mono text-slate-200 cursor-pointer"
                  >
                    Clear Unlocked View
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
                {unlocked.payload.einRecords && (
                  <div className="rounded-xl bg-black/50 border border-slate-800 p-4 space-y-2">
                    <div className="text-[11px] uppercase text-amber-300 font-bold">
                      IRS EIN Records (Masked by Default)
                    </div>
                    <div className="text-slate-200">
                      Notice {unlocked.payload.einRecords.cp575eNotice.noticeNumber}:{' '}
                      <span className="font-bold text-white tabular-nums">
                        {revealSensitiveEin
                          ? unlocked.payload.einRecords.cp575eNotice.ein
                          : maskEinValue(unlocked.payload.einRecords.cp575eNotice.ein)}
                      </span>
                    </div>
                    {unlocked.payload.einRecords.complianceSnapshot && (
                      <div className="text-slate-200">
                        Compliance Lock EIN:{' '}
                        <span className="font-bold text-white tabular-nums">
                          {revealSensitiveEin
                            ? unlocked.payload.einRecords.complianceSnapshot.ein
                            : maskEinValue(unlocked.payload.einRecords.complianceSnapshot.ein)}
                        </span>{' '}
                        ({unlocked.payload.einRecords.complianceSnapshot.enforcedBracketsCount}/
                        {unlocked.payload.einRecords.complianceSnapshot.totalBrackets} brackets)
                      </div>
                    )}
                    <div className="text-slate-400">
                      Issue Date: {unlocked.payload.einRecords.cp575eNotice.issueDate}
                    </div>
                  </div>
                )}

                {unlocked.payload.certificationVault && (
                  <div className="rounded-xl bg-black/50 border border-slate-800 p-4 space-y-2">
                    <div className="text-[11px] uppercase text-cyan-300 font-bold">
                      Certification Vault Summary
                    </div>
                    <div className="text-slate-200 tabular-nums">
                      Total Records:{' '}
                      <span className="font-bold text-white">
                        {unlocked.payload.certificationVault.summary.totalRecords}
                      </span>
                    </div>
                    <div className="text-slate-300 tabular-nums">
                      CypherWorx: {unlocked.payload.certificationVault.summary.cypherWorxPassed}/
                      {unlocked.payload.certificationVault.summary.cypherWorxTotal} Passed · Edovo:{' '}
                      {unlocked.payload.certificationVault.summary.edovoPassed}/
                      {unlocked.payload.certificationVault.summary.edovoTotal} Passed
                    </div>
                    <div className="text-slate-400 tabular-nums">
                      {unlocked.payload.certificationVault.summary.totalCeus} CEUs ·{' '}
                      {unlocked.payload.certificationVault.summary.totalClockHours} Clock Hours
                    </div>
                  </div>
                )}
              </div>

              <div className="text-[11px] font-mono text-slate-400 break-all">
                SHA-256 Digest: <span className="text-cyan-300">{unlocked.computedDigestHex}</span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-800">
                {unlocked.payload.einRecords?.complianceSnapshot && (
                  <button
                    type="button"
                    onClick={handleRestoreCompliance}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restore Compliance Snapshot</span>
                  </button>
                )}

                {!confirmPlaintextDownload ? (
                  <button
                    type="button"
                    onClick={() => setConfirmPlaintextDownload(true)}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export Decrypted JSON Copy</span>
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-mono text-amber-300">
                      This file will be unencrypted:
                    </span>
                    <button
                      type="button"
                      onClick={handleDownloadDecryptedCopy}
                      className="px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold cursor-pointer"
                    >
                      Confirm Plaintext Download
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmPlaintextDownload(false)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
