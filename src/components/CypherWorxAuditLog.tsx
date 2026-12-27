import React, { useState } from 'react';
import { CYPHERWORX_COURSES, TrainingCourse } from '../data/userDocuments';
import { ShieldCheck, Search, Filter, CheckCircle2, AlertTriangle, RefreshCw, Layers, Download, FileSpreadsheet, Lock } from 'lucide-react';
import { downloadEnterpriseJsonReport } from '../utils/enterpriseExport';
import { VaultEncryptedBackupPanel } from './VaultEncryptedBackupPanel';

export const CypherWorxAuditLog: React.FC = () => {
  // Local state for courses status toggling so user can toggle badges live
  const [courses, setCourses] = useState<Array<TrainingCourse & { id: number; severity: 'Critical' | 'High' | 'Medium' | 'Low' }>>(() => {
    return CYPHERWORX_COURSES.map((c, idx) => {
      let severity: 'Critical' | 'High' | 'Medium' | 'Low' = 'Medium';
      const titleLower = c.title.toLowerCase();
      if (titleLower.includes('asbestos') || titleLower.includes('electrical') || titleLower.includes('confined') || titleLower.includes('shooter')) {
        severity = 'Critical';
      } else if (titleLower.includes('safety') || titleLower.includes('hazard') || titleLower.includes('fire') || titleLower.includes('osha')) {
        severity = 'High';
      } else if (titleLower.includes('security') || titleLower.includes('hipaa') || titleLower.includes('incident')) {
        severity = 'High';
      } else if (titleLower.includes('communication') || titleLower.includes('office') || titleLower.includes('tech')) {
        severity = 'Low';
      }
      return { ...c, id: idx, severity };
    });
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [showEncryptedBackup, setShowEncryptedBackup] = useState(false);

  // Toggle status badge between Passed, Not Attempted, Override Active
  const handleToggleStatus = (id: number) => {
    setCourses((prev) =>
      prev.map((c) => {
        if (c.id === id) {
          let nextStatus = 'Passed';
          if (c.status === 'Passed') nextStatus = 'Override Active';
          else if (c.status === 'Override Active') nextStatus = 'Not Attempted';
          else nextStatus = 'Passed';
          return { ...c, status: nextStatus };
        }
        return c;
      })
    );
  };

  const filteredCourses = courses.filter((c) => {
    const matchesSearch = c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          c.provider.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesSeverity = severityFilter === 'All' || c.severity === severityFilter;
    const matchesStatus = statusFilter === 'All' || c.status === statusFilter;
    return matchesSearch && matchesSeverity && matchesStatus;
  });

  const passedCount = courses.filter((c) => c.status === 'Passed' || c.status === 'Override Active').length;

  const handleExportCsv = () => {
    const headers = ['Protocol Title', 'Severity Level', 'CEU', 'Clock Hours', 'Score', 'Status', 'Completion Date'];
    const rows = filteredCourses.map((c) => [
      `"${c.title.replace(/"/g, '""')}"`,
      c.severity,
      c.ceu,
      c.clockHours,
      c.score,
      c.status,
      `"${c.certGiven}"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `cypherworx_safety_audit_report_${Date.now()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header & Stats */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-indigo-600 font-bold text-xs uppercase tracking-wider">
            <ShieldCheck className="w-4 h-4" />
            <span>CypherWorx Safety Protocol Audit Log</span>
          </div>
          <h2 className="text-xl font-bold font-serif text-slate-900 mt-1">Interactive Safety Audit & Compliance Table</h2>
          <p className="text-xs text-slate-500">Filter safety protocols by severity level and toggle status badges in real-time.</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="bg-indigo-50 text-indigo-700 px-4 py-2 rounded-xl text-xs font-semibold">
            Total Protocols: {courses.length}
          </div>
          <div className="bg-emerald-50 text-emerald-700 px-4 py-2 rounded-xl text-xs font-semibold">
            Compliant / Active: {passedCount}
          </div>
          <button
            onClick={handleExportCsv}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold text-xs uppercase tracking-wider shadow-md flex items-center space-x-1.5 transition-all cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-amber-300" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setShowEncryptedBackup((prev) => !prev)}
            aria-expanded={showEncryptedBackup}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-cyan-500/40 font-bold text-xs uppercase tracking-wider shadow-md flex items-center space-x-1.5 transition-all cursor-pointer"
          >
            <Lock className="w-4 h-4 text-cyan-400" />
            <span>{showEncryptedBackup ? 'Hide Backup' : 'Encrypted Backup'}</span>
          </button>
          <button
            onClick={downloadEnterpriseJsonReport}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white font-bold text-xs uppercase tracking-wider shadow-md flex items-center space-x-1.5 transition-all cursor-pointer"
          >
            <Download className="w-4 h-4 text-amber-300" />
            <span>Export JSON Report</span>
          </button>
        </div>
      </div>

      {showEncryptedBackup && (
        <VaultEncryptedBackupPanel
          defaultScope="certifications-only"
          cypherWorxCourses={courses}
        />
      )}

      {/* Filters & Search Bar */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="relative">
            <Search className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search audit logs by protocol title..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>

          <div className="flex items-center space-x-2">
            <Filter className="w-4 h-4 text-slate-400 shrink-0" />
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500 outline-none bg-white font-medium text-slate-700"
            >
              <option value="All">All Severity Levels</option>
              <option value="Critical">Critical Severity</option>
              <option value="High">High Severity</option>
              <option value="Medium">Medium Severity</option>
              <option value="Low">Low Severity</option>
            </select>
          </div>

          <div className="flex items-center space-x-2">
            <Layers className="w-4 h-4 text-slate-400 shrink-0" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500 outline-none bg-white font-medium text-slate-700"
            >
              <option value="All">All Statuses</option>
              <option value="Passed">Passed</option>
              <option value="Override Active">Override Active</option>
              <option value="Not Attempted">Not Attempted</option>
            </select>
          </div>
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs uppercase tracking-wider">
                <th className="p-4 font-semibold">Protocol / Course Title</th>
                <th className="p-4 font-semibold">Severity Level</th>
                <th className="p-4 font-semibold">CEU / Clock Hours</th>
                <th className="p-4 font-semibold">Score</th>
                <th className="p-4 font-semibold">Bound Phone</th>
                <th className="p-4 font-semibold">Status (Click to Toggle)</th>
                <th className="p-4 font-semibold">Completion Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCourses.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/70 transition-all">
                  <td className="p-4 font-medium text-slate-900">{c.title}</td>
                  <td className="p-4">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                      c.severity === 'Critical' ? 'bg-red-100 text-red-800' :
                      c.severity === 'High' ? 'bg-amber-100 text-amber-800' :
                      c.severity === 'Medium' ? 'bg-indigo-100 text-indigo-800' :
                      'bg-slate-100 text-slate-700'
                    }`}>
                      {c.severity}
                    </span>
                  </td>
                  <td className="p-4 text-slate-700 font-mono text-xs">
                    {c.ceu} CEU / {c.clockHours}h
                  </td>
                  <td className="p-4 font-bold text-slate-800">{c.score}</td>
                  <td className="p-4 text-xs font-mono font-semibold text-emerald-700">
                    {c.boundPhoneLine || (c.status === 'Override Active' ? '512-568-4013' : 'Pending')}
                  </td>
                  <td className="p-4">
                    <button
                      onClick={() => handleToggleStatus(c.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center space-x-1.5 ${
                        c.status === 'Passed' ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200' :
                        c.status === 'Override Active' ? 'bg-cyan-100 text-cyan-800 hover:bg-cyan-200' :
                        'bg-amber-100 text-amber-800 hover:bg-amber-200'
                      }`}
                      title="Click to toggle status badge"
                    >
                      <span className={`w-2 h-2 rounded-full ${c.status === 'Passed' ? 'bg-emerald-500' : c.status === 'Override Active' ? 'bg-cyan-500' : 'bg-amber-500'}`}></span>
                      <span>{c.status}</span>
                    </button>
                  </td>
                  <td className="p-4 text-xs text-slate-500 font-medium">{c.certGiven}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
