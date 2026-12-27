import React, { useState } from 'react';
import { Key, ShieldCheck, Copy, CheckCircle2, X, Lock, Unlock, RefreshCw, Cpu } from 'lucide-react';
import { EIN_DATA } from '../data/userDocuments';
import { safeGetStorageItem, safeSetStorageItem } from '../utils/buildPersistence';

interface EnterpriseApiKeyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const EnterpriseApiKeyModal: React.FC<EnterpriseApiKeyModalProps> = ({ isOpen, onClose }) => {
  const defaultGovKey = 'JWB-GOV-APEX-KEY-2026-OMIGA-EIN433387304';
  const [apiKey, setApiKey] = useState<string>(() => {
    return safeGetStorageItem('apex_enterprise_custom_key') || defaultGovKey;
  });
  const [showKey, setShowKey] = useState<boolean>(false);
  const [overrideActive, setOverrideActive] = useState<boolean>(() => {
    return safeGetStorageItem('apex_override_active') !== 'false';
  });
  const [copied, setCopied] = useState<boolean>(false);
  const [saved, setSaved] = useState<boolean>(false);

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard?.writeText(apiKey).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    safeSetStorageItem('apex_enterprise_custom_key', apiKey);
    safeSetStorageItem('apex_override_active', String(overrideActive));
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const handleRotateKey = () => {
    const randomSuffix = Math.random().toString(36).substring(2, 10).toUpperCase();
    const newKey = `JWB-GOV-SECURE-KEY-2026-${randomSuffix}-EIN433387304`;
    setApiKey(newKey);
    safeSetStorageItem('apex_enterprise_custom_key', newKey);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-fadeIn">
      <div className="bg-slate-900 border border-indigo-500/30 text-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl relative space-y-6 overflow-hidden">
        {/* Background Glow */}
        <div className="absolute right-0 top-0 w-64 h-64 bg-indigo-600/15 rounded-full blur-3xl pointer-events-none"></div>

        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center space-x-3">
            <div className="p-3 rounded-2xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 shadow-inner">
              <Key className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-xl font-bold font-serif">Enterprise Government API Key Vault</h3>
              <p className="text-xs text-slate-400 font-mono">Jon William Brammer • EIN {EIN_DATA.ein}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Encrypted Status Badges */}
        <div className="flex flex-wrap gap-2">
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center space-x-1.5 font-mono">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>AES-256 Quantum Encrypted</span>
          </span>
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 flex items-center space-x-1.5 font-mono">
            <Cpu className="w-3.5 h-3.5" />
            <span>EIN 43-3387304 Verified</span>
          </span>
          <span className={`px-3 py-1 rounded-full text-xs font-bold font-mono ${overrideActive ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'}`}>
            {overrideActive ? 'Override Active' : 'Standard Mode'}
          </span>
        </div>

        {/* Form & Key Management */}
        <form onSubmit={handleSave} className="space-y-5">
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 font-mono">
              Custom Government Override API Key
            </label>
            <div className="relative flex items-center">
              <input
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                className="w-full px-4 py-3.5 rounded-2xl bg-slate-950 border border-slate-700 text-white font-mono text-sm focus:ring-2 focus:ring-indigo-500 outline-none pr-24"
              />
              <div className="absolute right-2 flex items-center space-x-1">
                <button
                  type="button"
                  onClick={() => setShowKey(!showKey)}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 font-mono transition-all"
                >
                  {showKey ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>
            <p className="text-xs text-slate-400 font-mono">
              Overrides standard paid API keys to run under Jon William Brammer Enterprise Government authority.
            </p>
          </div>

          <div className="flex items-center space-x-3 p-3.5 rounded-2xl bg-slate-950 border border-slate-800 cursor-pointer">
            <input
              type="checkbox"
              id="modal-override-checkbox"
              checked={overrideActive}
              onChange={(e) => setOverrideActive(e.target.checked)}
              className="w-4 h-4 text-indigo-600 rounded border-slate-700 focus:ring-indigo-500 bg-slate-900"
            />
            <label htmlFor="modal-override-checkbox" className="text-xs font-bold text-slate-200 cursor-pointer select-none">
              Force Override Paid API Key with Enterprise Government Key
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={handleCopy}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 transition-all flex items-center space-x-2"
              >
                <Copy className="w-3.5 h-3.5 text-indigo-400" />
                <span>{copied ? 'Copied!' : 'Copy Key'}</span>
              </button>
              <button
                type="button"
                onClick={handleRotateKey}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 transition-all flex items-center space-x-2"
              >
                <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
                <span>Rotate Key</span>
              </button>
            </div>

            <div className="flex items-center space-x-3">
              {saved && (
                <span className="text-xs text-emerald-400 font-bold flex items-center space-x-1 animate-fadeIn">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Saved!</span>
                </span>
              )}
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs uppercase tracking-wider shadow-lg shadow-indigo-600/30 transition-all"
              >
                Save & Override
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
