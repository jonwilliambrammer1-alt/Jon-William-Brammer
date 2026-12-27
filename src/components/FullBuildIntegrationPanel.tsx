import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Code2,
  Copy,
  Download,
  Fingerprint,
  Layers,
  RefreshCw,
} from 'lucide-react';
import {
  formatFingerprintShort,
  generateGitHubActionsWorkflowYaml,
  type BuildDomainSummary,
  type FullBuildInventory,
} from '../utils/buildIntegrationCore';
import { formatBytesCompact } from '../utils/githubBuildFeedCore';

interface FullBuildIntegrationPanelProps {
  inventory: FullBuildInventory | null;
  repoSlug: string;
  webhookUrl: string;
  isIntegrating: boolean;
  onIntegrateAll: () => void;
  onFilterByDomain: (domainLabel: string) => void;
}

function accentClasses(accent: string) {
  switch (accent) {
    case 'cyan':
      return { dot: 'bg-cyan-400', text: 'text-cyan-300', border: 'border-cyan-500/30' };
    case 'rose':
      return { dot: 'bg-rose-400', text: 'text-rose-300', border: 'border-rose-500/30' };
    case 'indigo':
      return { dot: 'bg-indigo-400', text: 'text-indigo-300', border: 'border-indigo-500/30' };
    case 'emerald':
      return { dot: 'bg-emerald-400', text: 'text-emerald-300', border: 'border-emerald-500/30' };
    case 'amber':
      return { dot: 'bg-amber-400', text: 'text-amber-300', border: 'border-amber-500/30' };
    case 'sky':
      return { dot: 'bg-sky-400', text: 'text-sky-300', border: 'border-sky-500/30' };
    case 'violet':
      return { dot: 'bg-violet-400', text: 'text-violet-300', border: 'border-violet-500/30' };
    default:
      return { dot: 'bg-teal-400', text: 'text-teal-300', border: 'border-teal-500/30' };
  }
}

export const FullBuildIntegrationPanel: React.FC<FullBuildIntegrationPanelProps> = ({
  inventory,
  repoSlug,
  webhookUrl,
  isIntegrating,
  onIntegrateAll,
  onFilterByDomain,
}) => {
  const [expandedDomainId, setExpandedDomainId] = useState<string | null>(null);
  const [copiedWorkflow, setCopiedWorkflow] = useState(false);

  const workflowYaml = useMemo(
    () => generateGitHubActionsWorkflowYaml(repoSlug, webhookUrl),
    [repoSlug, webhookUrl]
  );

  const handleCopyWorkflow = () => {
    navigator.clipboard?.writeText(workflowYaml).catch(() => {});
    setCopiedWorkflow(true);
    setTimeout(() => setCopiedWorkflow(false), 2000);
  };

  if (!inventory) {
    return (
      <section className="rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-cyan-400" />
              <span>Full-Build GitHub Integration Matrix</span>
            </h3>
            <p className="text-xs text-slate-400">
              Scanning all workspace components, utilities, tests, and API routes…
            </p>
          </div>
          <button
            type="button"
            onClick={onIntegrateAll}
            disabled={isIntegrating}
            className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isIntegrating ? 'animate-spin' : ''}`} />
            <span>Integrate All</span>
          </button>
        </div>
      </section>
    );
  }

  const { totals } = inventory;
  const shortFingerprint = formatFingerprintShort(inventory.buildFingerprint);

  return (
    <section
      aria-labelledby="full-build-integration-heading"
      className="rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono">
            <span className="inline-flex items-center gap-1.5 text-emerald-400 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              All {inventory.domains.length} Domains Integrated
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-cyan-300 tabular-nums">
              <Fingerprint className="w-3.5 h-3.5 shrink-0" />
              fp:{shortFingerprint}
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="text-slate-400 tabular-nums">
              {formatBytesCompact(totals.totalSourceBytes)} source
            </span>
          </div>
          <h3
            id="full-build-integration-heading"
            className="text-lg font-bold text-white flex items-center gap-2"
          >
            <Layers className="w-5 h-5 text-indigo-400 shrink-0" />
            <span>Full-Build GitHub Integration Matrix</span>
          </h3>
          <p className="text-xs text-slate-400 max-w-3xl leading-relaxed">
            Every workspace component, utility, test suite, data file, and non-auth Express API
            route group is mapped and bridged into the unified GitHub + Build feed under{' '}
            <span className="font-mono text-indigo-300">{repoSlug}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onIntegrateAll}
            disabled={isIntegrating}
            className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isIntegrating ? 'animate-spin' : ''}`} />
            <span>{isIntegrating ? 'Integrating…' : 'Integrate All & Sync'}</span>
          </button>
          <a
            href="/api/github-feed/manifest"
            download="apex-github-build-manifest.json"
            className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            <span>Manifest JSON</span>
          </a>
          <button
            type="button"
            onClick={handleCopyWorkflow}
            className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {copiedWorkflow ? (
              <>
                <ClipboardCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-300">Copied YAML</span>
              </>
            ) : (
              <>
                <Code2 className="w-3.5 h-3.5 text-amber-400" />
                <span>Copy CI Workflow</span>
                <Copy className="w-3 h-3 text-slate-500" />
              </>
            )}
          </button>
        </div>
      </div>

      {/* Real Full-Build Totals */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-3">
          <div className="text-[11px] text-slate-400">Components</div>
          <div className="text-lg font-bold font-mono tabular-nums text-white">
            {totals.components}
          </div>
        </div>
        <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-3">
          <div className="text-[11px] text-slate-400">Utilities</div>
          <div className="text-lg font-bold font-mono tabular-nums text-cyan-300">
            {totals.utils}
          </div>
        </div>
        <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-3">
          <div className="text-[11px] text-slate-400">Test Suites</div>
          <div className="text-lg font-bold font-mono tabular-nums text-emerald-400">
            {totals.tests}
          </div>
        </div>
        <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-3">
          <div className="text-[11px] text-slate-400">Data Modules</div>
          <div className="text-lg font-bold font-mono tabular-nums text-amber-300">
            {totals.dataFiles}
          </div>
        </div>
        <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-3">
          <div className="text-[11px] text-slate-400">API Endpoints</div>
          <div className="text-lg font-bold font-mono tabular-nums text-indigo-300">
            {totals.apiRoutes}
          </div>
        </div>
        <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-3">
          <div className="text-[11px] text-slate-400">Route Groups</div>
          <div className="text-lg font-bold font-mono tabular-nums text-rose-300">
            {totals.routeGroups}
          </div>
        </div>
      </div>

      {/* Integrated Domains Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
        {inventory.domains.map((domain: BuildDomainSummary) => {
          const style = accentClasses(domain.accent);
          const isOpen = expandedDomainId === domain.id;
          return (
            <div
              key={domain.id}
              className={`rounded-xl bg-slate-900/70 border ${style.border} p-3.5 space-y-2.5`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${style.dot}`} aria-hidden="true" />
                    <span className={`text-xs font-bold truncate ${style.text}`}>
                      {domain.label}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug line-clamp-2">
                    {domain.description}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Toggle details for ${domain.label}`}
                  onClick={() => setExpandedDomainId(isOpen ? null : domain.id)}
                  className="p-1 rounded-md hover:bg-slate-800 text-slate-400 cursor-pointer shrink-0"
                >
                  {isOpen ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] font-mono text-slate-300 tabular-nums border-t border-slate-800/80 pt-2">
                <span>
                  {domain.totalFiles} files · {domain.routesCount} API
                </span>
                <span className="text-slate-500">{formatBytesCompact(domain.totalBytes)}</span>
              </div>

              {isOpen && (
                <div className="space-y-2 pt-1.5 border-t border-slate-800/80 text-[11px]">
                  <div className="text-slate-400 font-mono">
                    {domain.componentsCount} ui · {domain.utilsCount} util · {domain.testsCount} test · {domain.dataCount} data
                  </div>
                  {domain.routePrefixes.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-slate-500">API Prefixes</div>
                      <div className="flex flex-wrap gap-1">
                        {domain.routePrefixes.map((p) => (
                          <code
                            key={p}
                            className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-[10px] text-cyan-300 font-mono"
                          >
                            {p}
                          </code>
                        ))}
                      </div>
                    </div>
                  )}
                  {domain.sampleFiles.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-slate-500">Integrated Modules</div>
                      <div className="text-slate-300 leading-relaxed break-words">
                        {domain.sampleFiles.join(', ')}
                      </div>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => onFilterByDomain(domain.label)}
                    className="w-full py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-cyan-300 font-medium cursor-pointer"
                  >
                    Filter Feed to Domain
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
