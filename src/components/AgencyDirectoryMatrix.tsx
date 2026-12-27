import React, { useMemo, useState } from 'react';
import { Globe2, Search } from 'lucide-react';
import {
  AGENCY_DESKS,
  AGENCY_SECTORS,
  filterAgencyBreakdown,
  getAgencySectorMeta,
  type AgencyDeskBreakdown,
  type AgencyDeskId,
  type AgencySectorId,
  type AgencySectorSummary,
} from '../utils/agencyBurnNoticerCore';

interface AgencyDirectoryMatrixProps {
  deskBreakdown: ReadonlyArray<AgencyDeskBreakdown>;
  sectorSummary: ReadonlyArray<AgencySectorSummary>;
  agencyFilter: 'all' | AgencyDeskId;
  sectorFilter: 'all' | AgencySectorId;
  onSelectAgency: (agencyId: 'all' | AgencyDeskId) => void;
  onSelectSector: (sectorId: 'all' | AgencySectorId) => void;
}

export const AgencyDirectoryMatrix: React.FC<AgencyDirectoryMatrixProps> = ({
  deskBreakdown,
  sectorSummary,
  agencyFilter,
  sectorFilter,
  onSelectAgency,
  onSelectSector,
}) => {
  const [directoryQuery, setDirectoryQuery] = useState('');
  const [activeOnly, setActiveOnly] = useState(false);

  const visibleAgencies = useMemo(
    () => filterAgencyBreakdown(deskBreakdown, sectorFilter, directoryQuery, activeOnly),
    [deskBreakdown, sectorFilter, directoryQuery, activeOnly]
  );

  const hasFilters =
    sectorFilter !== 'all' ||
    agencyFilter !== 'all' ||
    directoryQuery.trim() !== '' ||
    activeOnly;

  const clearAll = () => {
    onSelectSector('all');
    onSelectAgency('all');
    setDirectoryQuery('');
    setActiveOnly(false);
  };

  return (
    <section
      aria-labelledby="agency-directory-heading"
      className="rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="space-y-1 min-w-0">
          <h3
            id="agency-directory-heading"
            className="text-base font-bold text-white flex items-center gap-2"
          >
            <Globe2 className="w-4 h-4 text-cyan-400 shrink-0" />
            <span>
              All-Agencies Readiness Directory{' '}
              <span className="text-xs text-slate-400 font-mono tabular-nums font-normal whitespace-nowrap">
                ({visibleAgencies.length} of {AGENCY_DESKS.length})
              </span>
            </span>
          </h3>
          <p className="text-xs text-slate-400">
            Select a sector or agency card to filter the live Burn Notice Tracker below. All 7
            sectors stay tracked locally in this workspace.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search all agencies directory"
              value={directoryQuery}
              onChange={(e) => setDirectoryQuery(e.target.value)}
              placeholder="Search FBI, CISA, NSA..."
              className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder:text-slate-500 outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 w-48"
            />
          </div>
          <button
            type="button"
            aria-pressed={activeOnly}
            onClick={() => setActiveOnly((prev) => !prev)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
              activeOnly
                ? 'bg-cyan-950/70 border-cyan-500/60 text-cyan-200'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
            }`}
          >
            Active Only
          </button>
          {hasFilters && (
            <button
              type="button"
              onClick={clearAll}
              className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-rose-300 hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Sector Filter Strip */}
      <div
        className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2"
        role="group"
        aria-label="Filter agencies by sector"
      >
        <button
          type="button"
          aria-pressed={sectorFilter === 'all'}
          onClick={() => onSelectSector('all')}
          className={`text-left rounded-xl border p-2.5 cursor-pointer transition-colors space-y-0.5 ${
            sectorFilter === 'all'
              ? 'bg-cyan-950/60 border-cyan-500/70 text-white'
              : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-600'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="font-bold">ALL</span>
            <span className="text-slate-400 tabular-nums">{AGENCY_DESKS.length}</span>
          </div>
          <div className="text-[11px] truncate font-medium">All Sectors</div>
        </button>

        {AGENCY_SECTORS.map((meta) => {
          const stat = sectorSummary.find((s) => s.sectorId === meta.id);
          const active = sectorFilter === meta.id;
          return (
            <button
              key={meta.id}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectSector(active ? 'all' : meta.id)}
              className={`text-left rounded-xl border p-2.5 cursor-pointer transition-colors space-y-0.5 ${
                active
                  ? 'bg-cyan-950/60 border-cyan-500/70 text-white'
                  : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-600'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="font-bold truncate">{meta.shortLabel}</span>
                <span
                  className={`tabular-nums ${
                    stat && stat.criticalOpen > 0
                      ? 'text-rose-400 font-semibold'
                      : stat && stat.openNotices > 0
                      ? 'text-amber-300'
                      : 'text-slate-400'
                  }`}
                >
                  {stat?.openNotices || 0}/{stat?.agencyCount || 0}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 truncate tabular-nums">
                {stat?.acknowledgedReceipts || 0} ack · {stat?.pendingReceipts || 0} pnd
              </div>
            </button>
          );
        })}
      </div>

      {/* Agency Cards Grid */}
      {visibleAgencies.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-400">
          No agencies match your directory search or filter.
        </div>
      ) : (
        <div className="max-h-[420px] overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {visibleAgencies.map((desk) => {
            const active = agencyFilter === desk.agencyId;
            const sectorMeta = getAgencySectorMeta(desk.sector);
            return (
              <button
                key={desk.agencyId}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectAgency(active ? 'all' : desk.agencyId)}
                className={`text-left rounded-xl border p-3 transition-colors cursor-pointer space-y-1.5 ${
                  active
                    ? 'bg-rose-950/50 border-rose-500/70'
                    : desk.criticalOpen > 0
                    ? 'bg-slate-900/80 border-rose-500/30 hover:border-rose-400/60'
                    : desk.openAssigned > 0
                    ? 'bg-slate-900/70 border-amber-500/25 hover:border-amber-400/60'
                    : 'bg-slate-900/50 border-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-mono">
                  <span className="font-bold text-white">{desk.code}</span>
                  <span
                    className={`tabular-nums ${
                      desk.criticalOpen > 0
                        ? 'text-rose-400 font-semibold'
                        : desk.openAssigned > 0
                        ? 'text-amber-300'
                        : 'text-emerald-400'
                    }`}
                  >
                    {desk.openAssigned} open
                  </span>
                </div>
                <div className="text-xs text-slate-200 truncate" title={desk.label}>
                  {desk.label}
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-400 tabular-nums">
                  <span className="truncate text-slate-500">{sectorMeta.shortLabel}</span>
                  <span className="whitespace-nowrap">
                    {desk.pendingReceipts} pnd · {desk.acknowledgedReceipts} ack
                    {desk.blockedReceipts > 0 ? ` · ${desk.blockedReceipts} blk` : ''}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};
