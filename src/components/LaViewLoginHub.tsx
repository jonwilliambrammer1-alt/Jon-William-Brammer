import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  LAVIEW_DEVICE_TYPES,
  LAVIEW_PASSWORD_RESET_URL,
  LAVIEW_QR_STEPS,
  LAVIEW_REGIONS,
  LAVIEW_REMEMBERED_EMAIL_KEY,
  LAVIEW_REMEMBERED_REGION_KEY,
  buildDeviceAccessUrl,
  computeChecklistProgress,
  formatDeviceTypeLabel,
  getPortalLinks,
  getRegionOption,
  isLaViewRegion,
  validateDeviceInput,
  validateLaViewEmail,
  validateLaViewPassword,
  type LaViewDeviceProfile,
  type LaViewDeviceType,
  type LaViewPublicAccount,
  type LaViewRegion,
} from '../utils/laviewCore';
import {
  safeGetStorageItem,
  safeRemoveStorageItem,
  safeSetStorageItem,
} from '../utils/buildPersistence';

export const LaViewLoginHub: React.FC = () => {
  // Server-backed session state (token strictly in memory, never in localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [configured, setConfigured] = useState<boolean>(false);
  const [loadingStatus, setLoadingStatus] = useState<boolean>(true);
  const [account, setAccount] = useState<LaViewPublicAccount | null>(null);
  const [profiles, setProfiles] = useState<LaViewDeviceProfile[]>([]);
  const [completedSteps, setCompletedSteps] = useState<string[]>([]);
  const [sessionExpiresAt, setSessionExpiresAt] = useState<string | null>(null);

  // Auth form state
  const [email, setEmail] = useState<string>(() => safeGetStorageItem(LAVIEW_REMEMBERED_EMAIL_KEY) || '');
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [region, setRegion] = useState<LaViewRegion>(() => {
    const saved = safeGetStorageItem(LAVIEW_REMEMBERED_REGION_KEY);
    return isLaViewRegion(saved) ? saved : 'us';
  });
  const [rememberEmail, setRememberEmail] = useState<boolean>(() =>
    Boolean(safeGetStorageItem(LAVIEW_REMEMBERED_EMAIL_KEY))
  );
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Change password panel state
  const [showPasswordForm, setShowPasswordForm] = useState<boolean>(false);
  const [currentPassword, setCurrentPassword] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmNewPassword, setConfirmNewPassword] = useState<string>('');
  const [passwordBusy, setPasswordBusy] = useState<boolean>(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Add device form state (metadata only — never collects device passwords)
  const [deviceName, setDeviceName] = useState<string>('');
  const [deviceType, setDeviceType] = useState<LaViewDeviceType>('nvr-local');
  const [deviceHost, setDeviceHost] = useState<string>('');
  const [devicePort, setDevicePort] = useState<string>('80');
  const [deviceUsername, setDeviceUsername] = useState<string>('admin');
  const [deviceNotes, setDeviceNotes] = useState<string>('');
  const [deviceBusy, setDeviceBusy] = useState<boolean>(false);
  const [deviceError, setDeviceError] = useState<string | null>(null);

  // Copy feedback
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const activeRegion: LaViewRegion = account?.region ?? region;
  const regionOption = useMemo(() => getRegionOption(activeRegion), [activeRegion]);
  const portalLinks = useMemo(() => getPortalLinks(activeRegion), [activeRegion]);
  const checklistProgress = useMemo(() => computeChecklistProgress(completedSteps), [completedSteps]);
  const selectedTypeMeta = useMemo(
    () => LAVIEW_DEVICE_TYPES.find((t) => t.id === deviceType) ?? LAVIEW_DEVICE_TYPES[0],
    [deviceType]
  );

  useEffect(() => {
    let cancelled = false;
    fetch('/api/laview/auth/status')
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        setConfigured(Boolean(data?.configured));
        if (isLaViewRegion(data?.defaultRegion) && !safeGetStorageItem(LAVIEW_REMEMBERED_REGION_KEY)) {
          setRegion(data.defaultRegion);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAuthError('Unable to reach the LaView login service. Please retry.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingStatus(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const persistRememberPreference = (targetEmail: string, targetRegion: LaViewRegion) => {
    if (rememberEmail) {
      safeSetStorageItem(LAVIEW_REMEMBERED_EMAIL_KEY, targetEmail.trim().toLowerCase());
      safeSetStorageItem(LAVIEW_REMEMBERED_REGION_KEY, targetRegion);
    } else {
      safeRemoveStorageItem(LAVIEW_REMEMBERED_EMAIL_KEY);
      safeRemoveStorageItem(LAVIEW_REMEMBERED_REGION_KEY);
    }
  };

  const applyAuthenticatedPayload = (data: any) => {
    setAuthToken(String(data.token));
    setConfigured(true);
    setAccount(data.account as LaViewPublicAccount);
    setProfiles(Array.isArray(data.profiles) ? (data.profiles as LaViewDeviceProfile[]) : []);
    setCompletedSteps(Array.isArray(data.completedSteps) ? (data.completedSteps as string[]) : []);
    setSessionExpiresAt(typeof data.expiresAt === 'string' ? data.expiresAt : null);
    if (data.account?.region && isLaViewRegion(data.account.region)) {
      setRegion(data.account.region);
    }
    setPassword('');
    setConfirmPassword('');
    setAuthError(null);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setStatusMessage(null);

    const mode = configured ? 'login' : 'setup';
    const emailErr = validateLaViewEmail(email);
    if (emailErr) {
      setAuthError(emailErr);
      return;
    }
    const passwordErr = validateLaViewPassword(password, mode);
    if (passwordErr) {
      setAuthError(passwordErr);
      return;
    }
    if (mode === 'setup' && password !== confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }

    setAuthBusy(true);
    try {
      const endpoint = mode === 'setup' ? '/api/laview/auth/setup' : '/api/laview/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
          region,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok || !data?.token) {
        setAuthError(data?.error || (mode === 'setup' ? 'Could not create login.' : 'Invalid email or password.'));
        return;
      }

      persistRememberPreference(email, region);
      applyAuthenticatedPayload(data);
      setStatusMessage(
        mode === 'setup'
          ? 'LaView workspace login created and signed in.'
          : 'Signed in to your LaView workspace.'
      );
    } catch {
      setAuthError('Network error while connecting to the LaView login service.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    const token = authToken;
    setAuthToken(null);
    setAccount(null);
    setProfiles([]);
    setCompletedSteps([]);
    setSessionExpiresAt(null);
    setShowPasswordForm(false);
    setPassword('');
    setAuthError(null);
    setStatusMessage('Signed out of your LaView workspace.');
    if (token) {
      try {
        await fetch('/api/laview/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // Token already cleared locally
      }
    }
  };

  const handleRegionChange = async (nextRegion: LaViewRegion) => {
    setRegion(nextRegion);
    if (rememberEmail) {
      safeSetStorageItem(LAVIEW_REMEMBERED_REGION_KEY, nextRegion);
    }
    if (!authToken || !account) return;
    try {
      const res = await fetch('/api/laview/auth/region', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ region: nextRegion }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.account) {
        setAccount(data.account as LaViewPublicAccount);
        setStatusMessage(`Portal region updated to ${getRegionOption(nextRegion).label}.`);
      }
    } catch {
      setAuthError('Could not update portal region.');
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setPasswordError(null);
    setStatusMessage(null);

    if (!currentPassword) {
      setPasswordError('Enter your current password.');
      return;
    }
    const newErr = validateLaViewPassword(newPassword, 'setup');
    if (newErr) {
      setPasswordError(newErr);
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }

    setPasswordBusy(true);
    try {
      const res = await fetch('/api/laview/auth/password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok || !data?.token) {
        setPasswordError(data?.error || 'Could not update password.');
        return;
      }
      setAuthToken(String(data.token));
      setSessionExpiresAt(typeof data.expiresAt === 'string' ? data.expiresAt : null);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setShowPasswordForm(false);
      setStatusMessage('Password updated. Active sessions have been refreshed.');
    } catch {
      setPasswordError('Unable to reach server to update password.');
    } finally {
      setPasswordBusy(false);
    }
  };

  const handleDeviceTypeChange = (nextType: LaViewDeviceType) => {
    setDeviceType(nextType);
    const meta = LAVIEW_DEVICE_TYPES.find((t) => t.id === nextType);
    setDevicePort(meta?.defaultPort ? String(meta.defaultPort) : '');
    setDeviceError(null);
  };

  const handleAddDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setDeviceError(null);
    setStatusMessage(null);

    const validation = validateDeviceInput({
      name: deviceName,
      deviceType,
      region: activeRegion,
      hostOrP2p: deviceHost,
      port: devicePort,
      username: deviceUsername,
      notes: deviceNotes,
    });
    if (validation.error || !validation.normalized) {
      setDeviceError(validation.error || 'Check the device details and try again.');
      return;
    }

    setDeviceBusy(true);
    try {
      const res = await fetch('/api/laview/profiles', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(validation.normalized),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setDeviceError(data?.error || 'Could not save device profile.');
        return;
      }
      setProfiles(Array.isArray(data.profiles) ? (data.profiles as LaViewDeviceProfile[]) : []);
      setDeviceName('');
      setDeviceHost('');
      setDeviceNotes('');
      setStatusMessage(`Saved "${validation.normalized.name}" to your LaView directory.`);
    } catch {
      setDeviceError('Network error while saving device profile.');
    } finally {
      setDeviceBusy(false);
    }
  };

  const handleDeleteDevice = async (profile: LaViewDeviceProfile) => {
    if (!authToken) return;
    setDeviceError(null);
    try {
      const res = await fetch(`/api/laview/profiles/${encodeURIComponent(profile.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setDeviceError(data?.error || 'Could not remove device profile.');
        return;
      }
      setProfiles(Array.isArray(data.profiles) ? (data.profiles as LaViewDeviceProfile[]) : []);
      setStatusMessage(`Removed "${profile.name}".`);
    } catch {
      setDeviceError('Network error while removing device profile.');
    }
  };

  const handleToggleChecklistStep = async (stepId: string) => {
    if (!authToken) return;
    const previousSteps = completedSteps;
    const optimisticSet = new Set(previousSteps);
    if (optimisticSet.has(stepId)) {
      optimisticSet.delete(stepId);
    } else {
      optimisticSet.add(stepId);
    }
    setCompletedSteps(Array.from(optimisticSet));
    try {
      const res = await fetch('/api/laview/checklist/toggle', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ stepId }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && Array.isArray(data?.completedSteps)) {
        setCompletedSteps(data.completedSteps as string[]);
      } else {
        setCompletedSteps(previousSteps);
        setAuthError(data?.error || 'Could not update checklist progress.');
      }
    } catch {
      setCompletedSteps(previousSteps);
      setAuthError('Could not update checklist progress.');
    }
  };

  const handleResetChecklist = async () => {
    if (!authToken) return;
    try {
      const res = await fetch('/api/laview/checklist/reset', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json().catch(() => null);
      if (res.ok && Array.isArray(data?.completedSteps)) {
        setCompletedSteps(data.completedSteps as string[]);
      }
    } catch {
      setAuthError('Could not reset checklist.');
    }
  };

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 2000);
    } catch {
      setStatusMessage(`Copy value: ${text}`);
    }
  };

  return (
    <section
      id="laview-hub"
      aria-labelledby="laview-hub-heading"
      className="scroll-mt-24 [color-scheme:dark] bg-slate-950 text-slate-100 rounded-3xl border border-slate-800 p-6 sm:p-8 space-y-8"
    >
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800 pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-mono text-slate-400">
            Security camera access · {regionOption.hostLabel}
            {account ? ` · ${profiles.length} saved` : ''}
          </p>
          <h2
            id="laview-hub-heading"
            className="scroll-mt-24 text-2xl sm:text-3xl font-bold tracking-tight text-white flex items-center gap-3"
          >
            <Camera className="w-7 h-7 text-sky-400 shrink-0" />
            <span>LaView Login</span>
          </h2>
          <p className="text-sm text-slate-400 max-w-2xl">
            Sign in to your LaView workspace to organize cameras and NVR/DVR details, or launch the
            official LaView web viewer and account portals directly.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <a
            href={regionOption.portalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white flex items-center gap-2 whitespace-nowrap transition-colors"
          >
            <ExternalLink className="w-4 h-4" />
            <span>Open LaView Web Viewer</span>
          </a>
          {account && (
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="px-4 py-3 rounded-xl bg-slate-900 border border-slate-700 text-xs text-emerald-300 flex items-center justify-between gap-3"
        >
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-slate-400 hover:text-white cursor-pointer whitespace-nowrap"
          >
            Dismiss
          </button>
        </div>
      )}

      {loadingStatus ? (
        <div className="py-16 flex items-center justify-center gap-3 text-sm text-slate-400">
          <RefreshCw className="w-5 h-5 animate-spin text-sky-400" />
          <span>Checking LaView login status...</span>
        </div>
      ) : !account || !authToken ? (
        /* Unauthenticated View: Setup or Sign-In + Official Portals */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleAuthSubmit}
            noValidate
            className="lg:col-span-7 rounded-2xl bg-slate-900 border border-slate-800 p-6 sm:p-7 space-y-5"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-sky-400">
                <Lock className="w-4 h-4" />
                <span>{configured ? 'Workspace Sign-In' : 'First-Time Setup'}</span>
              </div>
              <h3 className="text-xl font-bold text-white">
                {configured ? 'Sign in to LaView Workspace' : 'Create Your LaView Workspace Login'}
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                {configured
                  ? 'Enter your email and password to unlock your saved LaView devices and QR login checklist.'
                  : 'Set an email and password to protect your saved LaView camera and NVR directory. Passwords are salted and hashed on the server and never stored in plain text.'}
              </p>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="laview-email" className="block text-xs font-medium text-slate-300">
                  Email Address
                </label>
                <input
                  id="laview-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (authError) setAuthError(null);
                  }}
                  placeholder="you@example.com"
                  className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="laview-password" className="block text-xs font-medium text-slate-300">
                    Password
                  </label>
                  {configured && (
                    <a
                      href={LAVIEW_PASSWORD_RESET_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-sky-400 hover:text-sky-300 underline"
                    >
                      Forgot LaView password?
                    </a>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="laview-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={configured ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (authError) setAuthError(null);
                    }}
                    placeholder={configured ? 'Enter your password' : 'At least 8 characters'}
                    className="w-full pl-4 pr-11 py-3 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {!configured && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="laview-confirm-password"
                    className="block text-xs font-medium text-slate-300"
                  >
                    Confirm Password
                  </label>
                  <input
                    id="laview-confirm-password"
                    name="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (authError) setAuthError(null);
                    }}
                    placeholder="Re-enter your password"
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                <div className="space-y-1.5">
                  <label htmlFor="laview-region" className="block text-xs font-medium text-slate-300">
                    LaView Portal Region
                  </label>
                  <select
                    id="laview-region"
                    value={region}
                    onChange={(e) => {
                      const next = e.target.value;
                      if (isLaViewRegion(next)) setRegion(next);
                    }}
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  >
                    {LAVIEW_REGIONS.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>

                <label
                  htmlFor="laview-remember-email"
                  className="flex items-center gap-2.5 text-xs text-slate-300 pb-3 cursor-pointer select-none"
                >
                  <input
                    id="laview-remember-email"
                    type="checkbox"
                    checked={rememberEmail}
                    onChange={(e) => setRememberEmail(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-600 bg-slate-950 accent-sky-500"
                  />
                  <span>Remember email only</span>
                </label>
              </div>
            </div>

            {authError && (
              <div
                role="alert"
                className="px-4 py-3 rounded-xl bg-rose-950/60 border border-rose-700/70 text-xs text-rose-200"
              >
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full px-5 py-3.5 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-sm font-semibold text-white flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              {authBusy ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <ShieldCheck className="w-4 h-4" />
              )}
              <span>
                {authBusy
                  ? configured
                    ? 'Signing in...'
                    : 'Creating login...'
                  : configured
                  ? 'Sign In'
                  : 'Create Login & Sign In'}
              </span>
            </button>

            <p className="text-xs text-slate-500 leading-relaxed">
              Live Wi-Fi camera feeds on LaView&apos;s cloud require mobile QR authorization in the
              official web portal. Use this login to manage your saved cameras, NVR addresses, and
              sign-in steps safely.
            </p>
          </form>

          {/* Official LaView Portals Sidebar */}
          <div className="lg:col-span-5 space-y-4">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-white">Official LaView Portals</h3>
              <p className="text-xs text-slate-400">
                Direct links open in a new tab because LaView blocks embedded sign-in frames.
              </p>
            </div>

            <div className="divide-y divide-slate-800 border border-slate-800 rounded-2xl bg-slate-900">
              {portalLinks.map((portal) => (
                <div key={portal.id} className="p-4 space-y-2.5">
                  <div className="space-y-1">
                    <h4 className="text-sm font-semibold text-white">{portal.title}</h4>
                    <p className="text-xs text-slate-400 leading-relaxed">{portal.description}</p>
                    <p className="text-[11px] font-mono text-sky-400 truncate">{portal.url}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={portal.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{portal.actionLabel}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleCopyText(`portal-${portal.id}`, portal.url)}
                      className="px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-300 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      {copiedKey === `portal-${portal.id}` ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy URL</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        /* Authenticated Console View */
        <div className="space-y-8">
          {/* Account Session Bar */}
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                <span>Signed In</span>
              </div>
              <div className="text-base font-bold text-white break-all">{account.email}</div>
              <p className="text-xs text-slate-400 font-mono">
                Last sign-in {new Date(account.lastLoginAt).toLocaleString()}
                {sessionExpiresAt
                  ? ` · Session valid until ${new Date(sessionExpiresAt).toLocaleTimeString()}`
                  : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <label htmlFor="laview-active-region" className="sr-only">
                Active LaView portal region
              </label>
              <select
                id="laview-active-region"
                value={activeRegion}
                onChange={(e) => {
                  const next = e.target.value;
                  if (isLaViewRegion(next)) void handleRegionChange(next);
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              >
                {LAVIEW_REGIONS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  setShowPasswordForm((prev) => !prev);
                  setPasswordError(null);
                }}
                aria-expanded={showPasswordForm}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <KeyRound className="w-3.5 h-3.5 text-sky-400" />
                <span>Change Password</span>
              </button>
            </div>
          </div>

          {showPasswordForm && (
            <form
              onSubmit={handlePasswordChange}
              noValidate
              className="rounded-2xl bg-slate-900 border border-slate-700 p-5 space-y-4"
            >
              <h3 className="text-sm font-semibold text-white">Update Workspace Password</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label htmlFor="laview-curr-pw" className="block text-xs text-slate-400">
                    Current Password
                  </label>
                  <input
                    id="laview-curr-pw"
                    type="password"
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="laview-new-pw" className="block text-xs text-slate-400">
                    New Password (min 8 chars)
                  </label>
                  <input
                    id="laview-new-pw"
                    type="password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="laview-confirm-new-pw" className="block text-xs text-slate-400">
                    Confirm New Password
                  </label>
                  <input
                    id="laview-confirm-new-pw"
                    type="password"
                    autoComplete="new-password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  />
                </div>
              </div>
              {passwordError && (
                <p role="alert" className="text-xs text-rose-300">
                  {passwordError}
                </p>
              )}
              <div className="flex items-center gap-2.5">
                <button
                  type="submit"
                  disabled={passwordBusy}
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-xs font-semibold text-white cursor-pointer"
                >
                  {passwordBusy ? 'Updating...' : 'Save Password'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowPasswordForm(false);
                    setPasswordError(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* Official Portals Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {portalLinks.map((portal) => (
              <div
                key={portal.id}
                className="rounded-2xl bg-slate-900 border border-slate-800 p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <h3 className="text-sm font-semibold text-white">{portal.title}</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">{portal.description}</p>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={portal.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{portal.actionLabel}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleCopyText(`auth-portal-${portal.id}`, portal.url)}
                    aria-label={`Copy ${portal.title} URL`}
                    className="px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs text-slate-300 cursor-pointer"
                  >
                    {copiedKey === `auth-portal-${portal.id}` ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Device Directory + QR Checklist */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Saved Cameras / NVR / DVR Directory */}
            <div className="lg:col-span-7 space-y-5">
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-white">
                  Saved Cameras &amp; NVR Directory{' '}
                  <span className="text-slate-400 font-mono text-sm tabular-nums">
                    ({profiles.length})
                  </span>
                </h3>
                <p className="text-xs text-slate-400">
                  Save local IP addresses, P2P IDs, and device usernames for quick access. Device
                  passwords are never stored here.
                </p>
              </div>

              <form
                onSubmit={handleAddDevice}
                noValidate
                className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1">
                    <label htmlFor="laview-device-name" className="block text-xs text-slate-300">
                      Device Name
                    </label>
                    <input
                      id="laview-device-name"
                      type="text"
                      value={deviceName}
                      onChange={(e) => {
                        setDeviceName(e.target.value);
                        if (deviceError) setDeviceError(null);
                      }}
                      placeholder="Front Porch NVR"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="laview-device-type" className="block text-xs text-slate-300">
                      Connection Type
                    </label>
                    <select
                      id="laview-device-type"
                      value={deviceType}
                      onChange={(e) => handleDeviceTypeChange(e.target.value as LaViewDeviceType)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                    >
                      {LAVIEW_DEVICE_TYPES.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="laview-device-host" className="block text-xs text-slate-300">
                      Host / IP or P2P Serial
                    </label>
                    <input
                      id="laview-device-host"
                      type="text"
                      value={deviceHost}
                      onChange={(e) => {
                        setDeviceHost(e.target.value);
                        if (deviceError) setDeviceError(null);
                      }}
                      placeholder={selectedTypeMeta.hostPlaceholder}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label htmlFor="laview-device-port" className="block text-xs text-slate-300">
                        Port
                      </label>
                      <input
                        id="laview-device-port"
                        type="text"
                        inputMode="numeric"
                        value={devicePort}
                        onChange={(e) => setDevicePort(e.target.value)}
                        placeholder={selectedTypeMeta.defaultPort ? String(selectedTypeMeta.defaultPort) : 'Optional'}
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="laview-device-user" className="block text-xs text-slate-300">
                        Username
                      </label>
                      <input
                        id="laview-device-user"
                        type="text"
                        value={deviceUsername}
                        onChange={(e) => setDeviceUsername(e.target.value)}
                        placeholder="admin"
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="laview-device-notes" className="block text-xs text-slate-300">
                    Notes (optional)
                  </label>
                  <input
                    id="laview-device-notes"
                    type="text"
                    value={deviceNotes}
                    onChange={(e) => setDeviceNotes(e.target.value)}
                    placeholder="Channel layout, building location, or NVMS profile note"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  />
                </div>

                {deviceError && (
                  <p role="alert" className="text-xs text-rose-300">
                    {deviceError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={deviceBusy}
                  className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
                >
                  {deviceBusy ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  <span>{deviceBusy ? 'Saving...' : 'Save Device'}</span>
                </button>
              </form>

              {profiles.length === 0 ? (
                <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 text-center text-xs text-slate-400">
                  No LaView cameras or recorders saved yet. Add a Wi-Fi camera, NVR, DVR, or NVMS
                  P2P profile above.
                </div>
              ) : (
                <ul className="divide-y divide-slate-800 border border-slate-800 rounded-2xl bg-slate-900">
                  {profiles.map((profile) => {
                    const accessUrl = buildDeviceAccessUrl(profile);
                    return (
                      <li
                        key={profile.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="text-sm font-semibold text-white">{profile.name}</div>
                          <div className="text-xs text-slate-400">
                            {formatDeviceTypeLabel(profile.deviceType)}
                            {profile.username ? ` · User: ${profile.username}` : ''}
                          </div>
                          <div className="text-xs font-mono text-sky-400 break-all">
                            {profile.hostOrP2p}
                            {profile.port ? `:${profile.port}` : ''}
                          </div>
                          {profile.notes && (
                            <p className="text-xs text-slate-400 leading-relaxed">{profile.notes}</p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {accessUrl && (
                            <a
                              href={accessUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>Open</span>
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              void handleCopyText(`dev-${profile.id}`, profile.hostOrP2p)
                            }
                            aria-label={`Copy address for ${profile.name}`}
                            className="p-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer"
                          >
                            {copiedKey === `dev-${profile.id}` ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteDevice(profile)}
                            aria-label={`Delete ${profile.name}`}
                            className="p-2 rounded-lg bg-slate-950 hover:bg-rose-950/70 border border-slate-800 hover:border-rose-700 text-slate-400 hover:text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Interactive QR Web Login Checklist */}
            <div className="lg:col-span-5 rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-white">QR Web Login Checklist</h3>
                  <p className="text-xs text-slate-400 font-mono tabular-nums">
                    {checklistProgress.completed} / {checklistProgress.total} complete (
                    {checklistProgress.percent}%)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleResetChecklist()}
                  aria-label="Reset QR login checklist"
                  className="px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>

              <div className="w-full h-2 rounded-full bg-slate-950 overflow-hidden">
                <div
                  className="h-full bg-sky-500 transition-all duration-300"
                  style={{ width: `${checklistProgress.percent}%` }}
                />
              </div>

              <ul className="space-y-3">
                {LAVIEW_QR_STEPS.map((step, index) => {
                  const checked = completedSteps.includes(step.id);
                  return (
                    <li key={step.id}>
                      <label
                        htmlFor={`laview-step-${step.id}`}
                        className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                          checked
                            ? 'bg-emerald-950/30 border-emerald-700/50'
                            : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <input
                          id={`laview-step-${step.id}`}
                          type="checkbox"
                          checked={checked}
                          onChange={() => void handleToggleChecklistStep(step.id)}
                          className="mt-0.5 w-4 h-4 rounded accent-emerald-500 shrink-0"
                        />
                        <div className="space-y-0.5 min-w-0">
                          <div
                            className={`text-xs font-semibold ${
                              checked ? 'text-emerald-300 line-through' : 'text-white'
                            }`}
                          >
                            {index + 1}. {step.title}
                          </div>
                          <p className="text-xs text-slate-400 leading-relaxed">{step.detail}</p>
                        </div>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
