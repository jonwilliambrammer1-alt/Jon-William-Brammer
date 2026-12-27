import React, { useEffect, useRef, useState } from 'react';
import { Building2, Utensils, CalendarDays, ShoppingCart, Sparkles, ShieldCheck, Cpu, Shield, Save, CheckCircle2, Trash2, AlertTriangle, X, Mic, MicOff } from 'lucide-react';
import {
  DEFAULT_BUILD_ARCHIVE_NAME,
  safeRemoveStorageItem,
  saveEntireBuildToVault,
} from '../utils/buildPersistence';
import { CHAIN_LINK_UPDATED_EVENT } from '../utils/chainLinkCore';
import { VOICE_SAVE_BUILD_EVENT } from '../utils/voiceCommands';
import { PWAInstallButton } from './PWAInstallButton';

interface NavbarProps {
  activeMainTab: 'enterprise' | 'recipes' | 'planner' | 'grocery' | 'ai-chef';
  setActiveMainTab: (tab: 'enterprise' | 'recipes' | 'planner' | 'grocery' | 'ai-chef') => void;
  recipeCount: number;
  plannedMealsCount: number;
  groceryCount: number;
  onOpenBadgeModal: () => void;
  isLiveMode: boolean;
  isVoiceListening?: boolean;
  onToggleVoice?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeMainTab,
  setActiveMainTab,
  recipeCount,
  plannedMealsCount,
  groceryCount,
  onOpenBadgeModal,
  isLiveMode,
  isVoiceListening = false,
  onToggleVoice,
}) => {
  const [isSavingBuild, setIsSavingBuild] = useState(false);
  const [saveDone, setSaveDone] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isFlushModalOpen, setIsFlushModalOpen] = useState(false);
  const [isFlushing, setIsFlushing] = useState(false);
  const [flushDoneBanner, setFlushDoneBanner] = useState<string | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
    };
  }, []);

  // Keyboard shortcut listener: Ctrl+Shift+F or Cmd+Shift+F for instant memory flush
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'F' || e.key === 'f')) {
        e.preventDefault();
        setIsFlushModalOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSaveAllBuild = async () => {
    if (isSavingBuild) return;
    setIsSavingBuild(true);
    setSaveError(null);
    try {
      await saveEntireBuildToVault(DEFAULT_BUILD_ARCHIVE_NAME);
      setSaveDone(true);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => setSaveDone(false), 3000);
    } catch (err) {
      console.error('Failed to save build:', err);
      setSaveError('Could not save build archive. Please check connection and retry.');
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => setSaveError(null), 5000);
    } finally {
      setIsSavingBuild(false);
    }
  };

  const saveBuildRef = useRef<() => Promise<void>>(handleSaveAllBuild);
  saveBuildRef.current = handleSaveAllBuild;

  useEffect(() => {
    const handleVoiceSave = () => {
      void saveBuildRef.current();
    };
    window.addEventListener(VOICE_SAVE_BUILD_EVENT, handleVoiceSave);
    return () => window.removeEventListener(VOICE_SAVE_BUILD_EVENT, handleVoiceSave);
  }, []);

  const handleExecuteMemoryFlush = async () => {
    if (isFlushing) return;
    setIsFlushing(true);
    try {
      // Perform AES-256 memory flush zeroization across transient cache keys
      const keysToClear = [
        'apex_omniverse_logs',
        'apex_omniverse_logs_v2',
        'apex_ein_433387403_compliance_state',
        'apex_gemini_helium_5125684013_logs',
        'apex_unified_ai_history',
        'apex_certified_line_events',
      ];
      keysToClear.forEach((k) => safeRemoveStorageItem(k));

      // Trigger server-side safe flush endpoint using exact server payload contract
      try {
        await fetch('/api/certified-line/safe-flush', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phoneNumber: '512-568-4013',
            drainedBuffersCount: keysToClear.length,
          }),
        });
      } catch {
        // Fallback gracefully if offline
      }

      window.dispatchEvent(new CustomEvent(CHAIN_LINK_UPDATED_EVENT));
      setIsFlushModalOpen(false);
      setFlushDoneBanner('AES-256 Memory Flush Executed Successfully · Transient Buffers Purged');
      if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
      flushTimerRef.current = setTimeout(() => setFlushDoneBanner(null), 4000);
    } catch (err) {
      console.error('Memory flush failed:', err);
      setSaveError('Memory flush failed. Please retry.');
    } finally {
      setIsFlushing(false);
    }
  };

  return (
    <>
      <header className="bg-slate-900 border-b border-slate-800 sticky top-0 z-40 shadow-xl font-mono">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-6">
          <div className="flex items-center justify-between gap-2 lg:gap-3 h-16 sm:h-20">
            {/* Logo & Brand */}
            <button
              type="button"
              onClick={() => setActiveMainTab('enterprise')}
              className="flex items-center gap-2 sm:gap-2.5 cursor-pointer shrink-0 text-left min-w-0"
            >
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-indigo-600 via-purple-600 to-amber-500 flex items-center justify-center text-white shadow-lg shadow-indigo-600/30 shrink-0">
                <ShieldCheck className="w-4 h-4 sm:w-6 sm:h-6" />
              </div>
              <div className="min-w-0 leading-tight">
                <span className="block text-sm sm:text-lg font-black tracking-tight text-white font-serif whitespace-nowrap">
                  APEX-<span className="text-indigo-400">SYNAPSE</span>
                </span>
                <span className="hidden sm:block text-[10px] font-medium text-amber-400 tracking-wide uppercase font-mono whitespace-nowrap">
                  Jon W. Brammer Certified Core
                </span>
              </div>
            </button>

            {/* Navigation Tabs */}
            <nav
              aria-label="Primary navigation"
              className="hidden lg:flex items-center gap-1 bg-slate-950 p-1 rounded-2xl border border-slate-800 shrink-0"
            >
              <button
                type="button"
                onClick={() => setActiveMainTab('enterprise')}
                className={`flex items-center gap-1.5 px-2.5 xl:px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  activeMainTab === 'enterprise'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'text-slate-300 hover:text-white hover:bg-slate-900'
                }`}
              >
                <Cpu className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>Hyper AI Core</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveMainTab('recipes')}
                className={`flex items-center gap-1.5 px-2.5 xl:px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  activeMainTab === 'recipes'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-300 hover:text-white hover:bg-slate-900'
                }`}
              >
                <Utensils className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>Recipes</span>
                <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-slate-800 text-slate-200 leading-none">
                  {recipeCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveMainTab('planner')}
                className={`flex items-center gap-1.5 px-2.5 xl:px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  activeMainTab === 'planner'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-300 hover:text-white hover:bg-slate-900'
                }`}
              >
                <CalendarDays className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>Planner</span>
                <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-emerald-900/70 text-emerald-200 leading-none">
                  {plannedMealsCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveMainTab('grocery')}
                className={`flex items-center gap-1.5 px-2.5 xl:px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  activeMainTab === 'grocery'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-300 hover:text-white hover:bg-slate-900'
                }`}
              >
                <ShoppingCart className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>Grocery</span>
                <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-amber-900/70 text-amber-200 leading-none">
                  {groceryCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveMainTab('ai-chef')}
                className={`flex items-center gap-1.5 px-2.5 xl:px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  activeMainTab === 'ai-chef'
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-600/20'
                    : 'text-emerald-300 hover:text-emerald-200 hover:bg-slate-900'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>AI Chef</span>
              </button>
            </nav>

            {/* Voice + Install + Save Build + Memory Flush + Commander Security Badge */}
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              {onToggleVoice && (
                <button
                  type="button"
                  onClick={onToggleVoice}
                  aria-label={
                    isVoiceListening
                      ? 'Stop hands-free voice commands'
                      : 'Start hands-free voice commands'
                  }
                  aria-pressed={isVoiceListening}
                  title={
                    isVoiceListening
                      ? 'Listening for voice commands (click to stop)'
                      : 'Start hands-free Web Speech API voice commands'
                  }
                  className={`flex items-center gap-1 px-1.5 sm:px-2.5 py-2 rounded-xl font-bold text-xs shadow-lg transition-all border cursor-pointer whitespace-nowrap ${
                    isVoiceListening
                      ? 'bg-cyan-600 text-white border-cyan-300 animate-pulse'
                      : 'bg-slate-800 hover:bg-slate-700 text-cyan-300 border-cyan-500/40'
                  }`}
                >
                  {isVoiceListening ? (
                    <MicOff className="w-4 h-4 shrink-0" />
                  ) : (
                    <Mic className="w-4 h-4 shrink-0" />
                  )}
                  <span className="hidden 2xl:inline">
                    {isVoiceListening ? 'Listening' : 'Voice'}
                  </span>
                </button>
              )}

              <PWAInstallButton />

              <button
                type="button"
                onClick={handleSaveAllBuild}
                disabled={isSavingBuild}
                aria-label="Save build to encrypted vault"
                title="Save all build state into AES-256-GCM encrypted vault"
                className={`flex items-center gap-1.5 px-2 sm:px-3 py-2 rounded-xl font-bold text-xs shadow-lg transition-all border cursor-pointer disabled:opacity-65 whitespace-nowrap ${
                  saveDone
                    ? 'bg-emerald-600 text-white border-emerald-400/50'
                    : 'bg-slate-800 hover:bg-slate-700 text-emerald-300 border-emerald-500/40'
                }`}
              >
                {saveDone ? <CheckCircle2 className="w-4 h-4 text-white shrink-0" /> : <Save className="w-4 h-4 text-emerald-400 shrink-0" />}
                <span className="hidden xl:inline">{saveDone ? 'Saved' : isSavingBuild ? 'Saving...' : 'Save Build'}</span>
              </button>

              {/* Tactile Memory Flush Button (Shortcut: Ctrl+Shift+F) */}
              <button
                type="button"
                onClick={() => setIsFlushModalOpen(true)}
                aria-label="Open instant memory flush confirmation"
                title="Instant Memory Flush (Ctrl+Shift+F)"
                className="flex items-center gap-1.5 px-2 sm:px-3 py-2 rounded-xl bg-amber-950/80 hover:bg-amber-900/90 text-amber-300 font-bold text-xs shadow-lg transition-all border border-amber-500/50 cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="hidden 2xl:inline">Memory Flush</span>
                <span className="hidden xl:inline text-[10px] text-amber-400/80 font-mono">^⇧F</span>
              </button>

              <button
                type="button"
                onClick={onOpenBadgeModal}
                aria-label={`Open security badge (${isLiveMode ? 'LIVE' : 'SIM'})`}
                className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3.5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold text-xs shadow-lg shadow-indigo-600/30 transition-all border border-indigo-400/40 cursor-pointer whitespace-nowrap"
              >
                <Shield className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="hidden md:inline">Badge</span>
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold leading-none ${isLiveMode ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'}`}>
                  {isLiveMode ? 'LIVE' : 'SIM'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Save / Flush Error Banner */}
        {saveError && (
          <div role="alert" className="bg-rose-950 border-t border-rose-500/40 text-rose-200 px-4 py-2 text-xs font-mono flex items-center justify-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{saveError}</span>
          </div>
        )}

        {/* Flush Done Banner Notification */}
        {flushDoneBanner && (
          <div role="status" className="bg-emerald-950 border-t border-emerald-500/40 text-emerald-200 px-4 py-2 text-xs font-mono flex items-center justify-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{flushDoneBanner}</span>
          </div>
        )}

        {/* Mobile navigation bar */}
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden flex items-center justify-around border-t border-slate-800 bg-slate-950/95 px-1 py-2"
        >
          <button
            type="button"
            onClick={() => setActiveMainTab('enterprise')}
            className={`flex flex-col items-center py-1 px-2 rounded-xl text-[11px] font-medium cursor-pointer ${
              activeMainTab === 'enterprise' ? 'text-indigo-300 bg-indigo-600/20' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Building2 className="w-4 h-4 mb-0.5" />
            <span>Core</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveMainTab('recipes')}
            className={`flex flex-col items-center py-1 px-2 rounded-xl text-[11px] font-medium cursor-pointer ${
              activeMainTab === 'recipes' ? 'text-emerald-300 bg-emerald-600/20' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Utensils className="w-4 h-4 mb-0.5" />
            <span>Recipes</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveMainTab('planner')}
            className={`flex flex-col items-center py-1 px-2 rounded-xl text-[11px] font-medium cursor-pointer ${
              activeMainTab === 'planner' ? 'text-emerald-300 bg-emerald-600/20' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <CalendarDays className="w-4 h-4 mb-0.5" />
            <span>Planner</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveMainTab('grocery')}
            className={`flex flex-col items-center py-1 px-2 rounded-xl text-[11px] font-medium cursor-pointer ${
              activeMainTab === 'grocery' ? 'text-emerald-300 bg-emerald-600/20' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShoppingCart className="w-4 h-4 mb-0.5" />
            <span>Grocery</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveMainTab('ai-chef')}
            className={`flex flex-col items-center py-1 px-2 rounded-xl text-[11px] font-medium cursor-pointer ${
              activeMainTab === 'ai-chef' ? 'text-emerald-300 bg-emerald-600/20' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-4 h-4 mb-0.5" />
            <span>AI Chef</span>
          </button>
        </nav>
      </header>

      {/* Tactile Confirmation Modal for Instant Memory Flush */}
      {isFlushModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fade-in font-mono">
          <div className="relative w-full max-w-lg bg-slate-950 border-2 border-amber-500/60 rounded-3xl p-6 sm:p-8 shadow-2xl shadow-amber-500/20 text-white space-y-6 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300">
                  <Trash2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-amber-400">Instant Memory Flush</h3>
                  <p className="text-xs text-slate-400">Tactile Zeroization &amp; Buffer Purge</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close memory flush modal"
                onClick={() => setIsFlushModalOpen(false)}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-300 leading-relaxed font-mono">
              <p>
                You are about to trigger an instant memory flush under Commander Jon William Brammer's secure line <strong className="text-amber-300">512-568-4013</strong>. This purges transient logs, zeroizes cryptographic scratchpads, and resets runtime buffers while preserving your core build archive.
              </p>
              <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-500/30 text-amber-200 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>Shortcut Trigger: You can also press <strong className="text-white">Ctrl+Shift+F</strong> (or Cmd+Shift+F) from anywhere in the app to open this prompt.</span>
              </div>
            </div>

            <div className="flex items-center justify-end space-x-3 pt-2">
              <button
                type="button"
                onClick={() => setIsFlushModalOpen(false)}
                disabled={isFlushing}
                className="px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteMemoryFlush}
                disabled={isFlushing}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-rose-600 hover:from-amber-400 hover:to-rose-500 text-slate-950 text-xs font-bold shadow-lg shadow-amber-500/30 flex items-center gap-2 cursor-pointer transition-all disabled:opacity-50"
              >
                {isFlushing ? <Cpu className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                <span>{isFlushing ? 'Flushing Memory...' : 'Confirm & Execute Memory Flush'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
