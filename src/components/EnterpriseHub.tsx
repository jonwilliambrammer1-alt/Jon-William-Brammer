import React, { useState } from 'react';
import { EIN_DATA, CYPHERWORX_COURSES, EDOVO_CERTIFICATES } from '../data/userDocuments';
import { Building2, Award, FileText, Sparkles, Send, CheckCircle2, ShieldCheck, User, MapPin, Calendar, Loader2, BookOpen, ExternalLink, Search, Key } from 'lucide-react';
import { EnterpriseApiKeyModal } from './EnterpriseApiKeyModal';
import { CypherWorxAuditLog } from './CypherWorxAuditLog';

export const EnterpriseHub: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'ein' | 'training' | 'edovo' | 'chat' | 'viewers' | 'audit-log'>('ein');
  const [searchTraining, setSearchTraining] = useState('');
  const [trainingFilter, setTrainingFilter] = useState<'all' | 'Passed' | 'Not Attempted'>('all');
  const [isApiKeyModalOpen, setIsApiKeyModalOpen] = useState(false);

  // Chat state
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([
    {
      role: 'assistant',
      text: "Hello Jon! I am your Brammer Enterprise AI Intelligence advisor, operating with full power and grounded in your official IRS EIN Notice CP575E, CypherWorx training transcript (60+ courses), and Edovo certificates. How can I assist you today with compliance, verification, or strategy?",
    },
  ]);
  const [inputMsg, setInputMsg] = useState('');
  const [loadingChat, setLoadingChat] = useState(false);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMsg.trim() || loadingChat) return;

    const userText = inputMsg.trim();
    setInputMsg('');
    setMessages((prev) => [...prev, { role: 'user', text: userText }]);
    setLoadingChat(true);

    try {
      const res = await fetch('/api/document-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to get AI response');

      setMessages((prev) => [...prev, { role: 'assistant', text: data.reply }]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: `Sorry, I encountered an error: ${err.message || 'Unknown error'}` },
      ]);
    } finally {
      setLoadingChat(false);
    }
  };

  const totalCEUs = CYPHERWORX_COURSES.reduce((acc, c) => acc + (c.ceu || 0), 0).toFixed(2);
  const totalClockHours = CYPHERWORX_COURSES.reduce((acc, c) => acc + (c.clockHours || 0), 0).toFixed(2);
  const passedCypherWorx = CYPHERWORX_COURSES.filter((c) => c.status === 'Passed').length;
  const passedEdovo = EDOVO_CERTIFICATES.filter((c) => c.status === 'Passed').length;

  const filteredCourses = CYPHERWORX_COURSES.filter((c) => {
    const matchesSearch = c.title.toLowerCase().includes(searchTraining.toLowerCase()) ||
                          c.provider.toLowerCase().includes(searchTraining.toLowerCase());
    if (trainingFilter === 'Passed') return matchesSearch && c.status === 'Passed';
    if (trainingFilter === 'Not Attempted') return matchesSearch && c.status === 'Not Attempted';
    return matchesSearch;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-stone-900 text-white p-8 sm:p-12 shadow-2xl border border-indigo-500/20">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-15 pointer-events-none hidden lg:block">
          <Building2 className="w-full h-full text-indigo-400" />
        </div>
        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-semibold uppercase tracking-wider">
            <ShieldCheck className="w-4 h-4" />
            <span>Official Entity & Credential Intelligence • All Certifications Active</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black font-serif tracking-tight leading-tight">
            Jon William <span className="text-indigo-400">Brammer</span> Enterprise
          </h1>
          <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
            Full-power AI assistant and credential vault engineered for IRS EIN 43-3387304, all {passedCypherWorx + passedEdovo} passed certifications ({passedCypherWorx} CypherWorx + {passedEdovo} Edovo) integrated into cell line 512-568-4013.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4">
            <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/10">
              <div className="text-xs text-slate-400 uppercase font-semibold">EIN Number</div>
              <div className="text-lg font-bold text-indigo-300">{EIN_DATA.ein}</div>
            </div>
            <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/10">
              <div className="text-xs text-slate-400 uppercase font-semibold">CypherWorx Courses</div>
              <div className="text-lg font-bold text-emerald-400">{passedCypherWorx} Passed</div>
            </div>
            <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/10">
              <div className="text-xs text-slate-400 uppercase font-semibold">Total CEUs / Hours</div>
              <div className="text-lg font-bold text-amber-300">{totalCEUs} CEUs</div>
            </div>
            <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/10">
              <div className="text-xs text-slate-400 uppercase font-semibold">Edovo Certificates</div>
              <div className="text-lg font-bold text-indigo-300">{passedEdovo} Passed</div>
            </div>
          </div>
        </div>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="flex items-center space-x-2 overflow-x-auto pb-2 scrollbar-none">
        <button
          onClick={() => setActiveTab('ein')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'ein'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>IRS EIN Notice CP575E</span>
        </button>
        <button
          onClick={() => setActiveTab('training')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'training'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>CypherWorx Transcript ({CYPHERWORX_COURSES.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('edovo')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'edovo'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>Edovo Certificates ({EDOVO_CERTIFICATES.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('chat')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'chat'
              ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-600/25'
              : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200'
          }`}
        >
          <Sparkles className="w-4 h-4 text-amber-300 animate-pulse" />
          <span>AI Document Q&A Advisor</span>
        </button>
        <button
          onClick={() => setActiveTab('viewers')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'viewers'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Source PDFs & Assets</span>
        </button>
        <button
          onClick={() => setActiveTab('audit-log')}
          className={`flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap ${
            activeTab === 'audit-log'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>CypherWorx Safety Audit Log</span>
        </button>
        <button
          onClick={() => setIsApiKeyModalOpen(true)}
          className="flex items-center space-x-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-md shadow-amber-500/25 hover:from-amber-600 hover:to-orange-700"
        >
          <Key className="w-4 h-4 text-white animate-pulse" />
          <span>Enterprise API Key Vault</span>
        </button>
      </div>

      {/* Tab Content 1: IRS EIN Notice CP575E */}
      {activeTab === 'ein' && (
        <div className="bg-white rounded-3xl p-8 border border-slate-200/80 shadow-xs space-y-8">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between border-b border-slate-100 pb-6 gap-4">
            <div>
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-indigo-100 text-indigo-800 uppercase tracking-wider">
                Official IRS Notice CP575E
              </span>
              <h2 className="text-2xl font-bold font-serif text-slate-900 mt-2">
                {EIN_DATA.entityName}
              </h2>
              <p className="text-sm text-slate-500">Issued December 09, 2026 • Department of the Treasury, IRS (Philadelphia, PA)</p>
            </div>
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 text-right">
              <div className="text-xs text-slate-500 uppercase font-semibold">Employer ID Number (EIN)</div>
              <div className="text-2xl font-black text-slate-900 font-mono">{EIN_DATA.ein}</div>
              <div className="text-xs text-indigo-600 font-medium">Name Control: {EIN_DATA.nameControl}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-slate-50 rounded-2xl p-6 border border-slate-200/70 space-y-4">
              <h3 className="text-lg font-bold font-serif text-slate-900 flex items-center space-x-2">
                <User className="w-5 h-5 text-indigo-600" />
                <span>Entity & Representative Details</span>
              </h3>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between border-b border-slate-200 pb-2">
                  <span className="text-slate-500">Responsible Party</span>
                  <span className="font-semibold text-slate-900">{EIN_DATA.representative}</span>
                </div>
                <div className="flex justify-between border-b border-slate-200 pb-2">
                  <span className="text-slate-500">Organization Type</span>
                  <span className="font-semibold text-slate-900">{EIN_DATA.organizationType}</span>
                </div>
                <div className="flex justify-between border-b border-slate-200 pb-2">
                  <span className="text-slate-500">Official Address</span>
                  <span className="font-semibold text-slate-900 text-right">{EIN_DATA.address}</span>
                </div>
              </div>
            </div>

            <div className="bg-slate-50 rounded-2xl p-6 border border-slate-200/70 space-y-4">
              <h3 className="text-lg font-bold font-serif text-slate-900 flex items-center space-x-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                <span>Tax Exemption & Filing Compliance</span>
              </h3>
              <ul className="space-y-2 text-sm text-slate-700">
                {EIN_DATA.keyDetails.map((detail, idx) => (
                  <li key={idx} className="flex items-start space-x-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{detail}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Tab Content 2: CypherWorx Transcript */}
      {activeTab === 'training' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold font-serif text-slate-900">CypherWorx Training Transcript</h2>
              <p className="text-xs text-slate-500">Provider: CypherWorx, Inc. (3400 Monroe Avenue, Suite 119, Rochester, NY)</p>
            </div>
            <div className="flex items-center space-x-4 text-xs font-semibold">
              <div className="bg-indigo-50 text-indigo-700 px-3.5 py-1.5 rounded-xl">
                Total CEUs: {totalCEUs}
              </div>
              <div className="bg-emerald-50 text-emerald-700 px-3.5 py-1.5 rounded-xl">
                Total Clock Hours: {totalClockHours} hrs
              </div>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="relative flex-1 w-full sm:max-w-md">
              <Search className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search courses by title or provider..."
                value={searchTraining}
                onChange={(e) => setSearchTraining(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>
            <div className="flex items-center space-x-2 w-full sm:w-auto">
              <button
                onClick={() => setTrainingFilter('all')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  trainingFilter === 'all' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                All ({CYPHERWORX_COURSES.length})
              </button>
              <button
                onClick={() => setTrainingFilter('Passed')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  trainingFilter === 'Passed' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Passed
              </button>
              <button
                onClick={() => setTrainingFilter('Not Attempted')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  trainingFilter === 'Not Attempted' ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Not Attempted
              </button>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs uppercase tracking-wider">
                    <th className="p-4 font-semibold">Training Title</th>
                    <th className="p-4 font-semibold">First Access</th>
                    <th className="p-4 font-semibold">CEU / Hours</th>
                    <th className="p-4 font-semibold">Status</th>
                    <th className="p-4 font-semibold">Score</th>
                    <th className="p-4 font-semibold">Bound Phone</th>
                    <th className="p-4 font-semibold">Certificate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCourses.map((course, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/70 transition-all">
                      <td className="p-4 font-medium text-slate-900">{course.title}</td>
                      <td className="p-4 text-slate-500 text-xs">{course.firstAccess}</td>
                      <td className="p-4 text-slate-700 font-mono text-xs">
                        {course.ceu} CEU / {course.clockHours}h
                      </td>
                      <td className="p-4">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                          course.status === 'Passed' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}>
                          {course.status}
                        </span>
                      </td>
                      <td className="p-4 font-bold text-slate-800">{course.score}</td>
                      <td className="p-4 text-xs font-mono font-semibold text-emerald-700">
                        {course.boundPhoneLine || 'Pending'}
                      </td>
                      <td className="p-4 text-xs text-indigo-600 font-medium">Issued {course.certGiven}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab Content 3: Edovo Certificates */}
      {activeTab === 'edovo' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold font-serif text-slate-900">Edovo Certificates of Completion</h2>
              <p className="text-xs text-slate-500">Verified digital platform certificates for Jon William Brammer</p>
            </div>
            <div className="text-xs font-semibold bg-indigo-50 text-indigo-700 px-3.5 py-1.5 rounded-xl">
              {passedEdovo} Passed out of {EDOVO_CERTIFICATES.length} Total
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {EDOVO_CERTIFICATES.map((cert, idx) => (
              <div
                key={idx}
                className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs flex flex-col justify-between space-y-4 hover:shadow-xl transition-all"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{cert.presenter}</span>
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                        cert.status === 'Passed'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {cert.score}
                    </span>
                  </div>
                  <h3 className="font-serif font-bold text-slate-900 text-lg leading-snug">{cert.title}</h3>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span className={cert.boundPhoneLine ? 'font-mono font-semibold text-emerald-700' : ''}>
                    {cert.boundPhoneLine ? `Line ${cert.boundPhoneLine} Integrated` : 'Completed on'}
                  </span>
                  <span className="font-semibold text-slate-700">{cert.date}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab Content 4: AI Document Advisor Q&A */}
      {activeTab === 'chat' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xl overflow-hidden flex flex-col h-[650px]">
          <div className="p-6 bg-slate-900 text-white flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-md">
                <Sparkles className="w-5 h-5 text-amber-300 animate-pulse" />
              </div>
              <div>
                <h3 className="font-serif font-bold text-lg">Brammer Enterprise AI Advisor</h3>
                <p className="text-xs text-slate-300">Full power intelligence grounded in your IRS EIN, CypherWorx Transcript & Edovo Certificates</p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              Gemini AI Active
            </span>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-xl rounded-2xl px-5 py-3.5 text-sm leading-relaxed shadow-xs ${
                    m.role === 'user'
                      ? 'bg-indigo-600 text-white rounded-br-xs'
                      : 'bg-white text-slate-800 border border-slate-200 rounded-bl-xs'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{m.text}</p>
                </div>
              </div>
            ))}
            {loadingChat && (
              <div className="flex justify-start">
                <div className="bg-white text-slate-600 border border-slate-200 rounded-2xl px-4 py-3 text-sm flex items-center space-x-2">
                  <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                  <span>Analyzing documents & formulating response with full power...</span>
                </div>
              </div>
            )}
          </div>

          {/* Input Form */}
          <form onSubmit={handleSendMessage} className="p-4 bg-white border-t border-slate-200 flex items-center space-x-3">
            <input
              type="text"
              value={inputMsg}
              onChange={(e) => setInputMsg(e.target.value)}
              placeholder="Ask about your EIN, Python certification, CEU totals, or OSHA compliance requirements..."
              className="flex-1 px-4 py-3 rounded-2xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
            />
            <button
              type="submit"
              disabled={loadingChat || !inputMsg.trim()}
              className="px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-md shadow-indigo-600/25 transition-all flex items-center space-x-2 disabled:opacity-50"
            >
              <span>Send</span>
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Tab Content 5: Source PDFs & Assets */}
      {activeTab === 'viewers' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs">
            <h2 className="text-xl font-bold font-serif text-slate-900">Original Source Documents & PDFs</h2>
            <p className="text-xs text-slate-500">Access the primary PDF files loaded into the system for Jon William Brammer.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
                  EIN
                </div>
                <h3 className="font-serif font-bold text-slate-900 text-lg">IRS Notice CP575E</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Official IRS notice assigning EIN 43-3387304 to Jon Brammer Enterprise Government (Dec 09, 2026).
                </p>
              </div>
              <a
                href="/assets/aistudio/CP_575_E__1__2fbcd836.pdf"
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center space-x-2 transition-all"
              >
                <span>View IRS PDF</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                  EDV
                </div>
                <h3 className="font-serif font-bold text-slate-900 text-lg">Edovo Certificates</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Complete 12-page package of Edovo digital platform certificates including Python, AI, Legal Studies, and Marketing.
                </p>
              </div>
              <a
                href="/assets/aistudio/_certificates6975734814639240309_183f8149.pdf"
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center space-x-2 transition-all"
              >
                <span>View Certificates PDF</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
                  TRN
                </div>
                <h3 className="font-serif font-bold text-slate-900 text-lg">CypherWorx Transcript</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Official training transcript detailing 60+ safety, OSHA, HIPAA, and professional e-learning courses.
                </p>
              </div>
              <a
                href="/assets/aistudio/Transcript_8642fbac.pdf"
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center space-x-2 transition-all"
              >
                <span>View Transcript PDF</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Tab Content 6: CypherWorx Safety Audit Log */}
      {activeTab === 'audit-log' && <CypherWorxAuditLog />}

      {/* Secure Enterprise API Key Modal */}
      <EnterpriseApiKeyModal
        isOpen={isApiKeyModalOpen}
        onClose={() => setIsApiKeyModalOpen(false)}
      />
    </div>
  );
};
