/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Terminal, Cpu, Search, Inbox, 
  Layers, Bookmark, HardDrive, BarChart3, ListChecks, KeyRound
} from 'lucide-react';

import { useT } from './i18n/useTranslation';
import { hermesClient } from './hermes';
import { TabId, WorkspaceId, Agent, Issue } from './types';
import { 
  INITIAL_AGENTS, 
  INITIAL_CONNECTIONS, 
  MOCK_BUILDS, 
  MOCK_ISSUES, 
  MOCK_ACTIVE_LOOPS, 
  PROJECT_ACCENTS 
} from './data/mockData';

// Component Imports
import OrgChart from './components/OrgChart';
import GraphView from './components/GraphView';
import BuildsPane from './components/BuildsPane';
import IssuesPane from './components/IssuesPane';
import ActivePane from './components/ActivePane';
import DashboardPane from './components/DashboardPane';
import CostsPane from './components/CostsPane';
import AgentWorkspace from './components/AgentWorkspace';
import ApiKeyModal from './components/ApiKeyModal';
import JarvisWake from './components/JarvisWake';
import DesktopShell from './components/DesktopShell';
import {
  CommandPalette, ToastFeed, QuickLaunch, ShortcutsHelp, ExportButtons,
  useKlClock, exportReport, simulatedEvent, ACCENTS, applyAccent, savedAccent,
  type PaletteItem, type Toast,
} from './components/OsEnhance';

// Subtle heartbeat color shift and timing based on health score
const getHeartbeatStyles = (health: number) => {
  if (health >= 80) {
    // Healthy: Green (emerald) to Cyan (subtle color shift), 2.2s pulse
    return {
      '--pulse-base-color': '#10b981',
      '--pulse-shift-color': '#06b6d4',
      '--pulse-glow-start': 'rgba(16, 185, 129, 0.45)',
      '--pulse-glow-end': 'rgba(6, 182, 212, 0)',
      '--pulse-duration': '2.2s',
    } as React.CSSProperties;
  } else if (health >= 50) {
    // Warning: Amber to Orange, 1.3s faster pulse
    return {
      '--pulse-base-color': '#eab308',
      '--pulse-shift-color': '#f97316',
      '--pulse-glow-start': 'rgba(234, 179, 8, 0.5)',
      '--pulse-glow-end': 'rgba(249, 115, 22, 0)',
      '--pulse-duration': '1.3s',
    } as React.CSSProperties;
  } else {
    // Critical/Failed: Pink to Red, 0.65s rapid panic pulse
    return {
      '--pulse-base-color': '#ef4444',
      '--pulse-shift-color': '#db2777',
      '--pulse-glow-start': 'rgba(239, 68, 68, 0.6)',
      '--pulse-glow-end': 'rgba(219, 39, 119, 0)',
      '--pulse-duration': '0.65s',
    } as React.CSSProperties;
  }
};

export default function App() {
  const { t, lang, toggleLang } = useT();

  // Application Data States
  const [agents, setAgents] = useState<Agent[]>(INITIAL_AGENTS);
  const [connections, setConnections] = useState(INITIAL_CONNECTIONS);
  const [builds, setBuilds] = useState(MOCK_BUILDS);
  const [issues, setIssues] = useState(MOCK_ISSUES);
  const [activeLoops, setActiveLoops] = useState(MOCK_ACTIVE_LOOPS);

  // Layout & UI States
  const [activeWorkspace, setActiveWorkspace] = useState<WorkspaceId>('mission');
  const [activeTab, setActiveTab] = useState<TabId>('org');
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentProjectFilter, setCurrentProjectFilter] = useState<string | null>(null);

  // When clicking an Agent in the master sidebar list, we route directly to its specialized console Workspace!
  const [activeSpecialistId, setActiveSpecialistId] = useState<string | null>(null);
  const [showApiKeyModal, setShowApiKeyModal] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [accent, setAccent] = useState<string>(() => savedAccent());
  const kl = useKlClock();
  useEffect(() => { applyAccent(accent); }, [accent]);
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [kimiConfigured, setKimiConfigured] = useState(false);
  const [freeAiActive, setFreeAiActive] = useState(false);
  const [desktop, setDesktop] = useState(true);

  // Real-time active status & health telemetry fluctuation loop
  useEffect(() => {
    const timer = setInterval(() => {
      setAgents(prev => 
        prev.map(agent => {
          if (agent.status === 'running') {
            // Fluctuate health slightly (-1 to +1) to show live status
            const healthDelta = Math.random() > 0.72 ? (Math.random() > 0.5 ? 1 : -1) : 0;
            const newHealth = Math.max(55, Math.min(100, agent.health + healthDelta));
            
            // Fluctuate CPU
            const cpuDelta = (Math.random() - 0.5) * 6;
            const newCpu = Math.max(10, Math.min(98, Number((agent.cpu + cpuDelta).toFixed(1))));
            
            return { 
              ...agent, 
              health: newHealth,
              cpu: newCpu
            };
          } else if (agent.status === 'idle') {
            const healthDelta = Math.random() > 0.85 ? (Math.random() > 0.5 ? 1 : -1) : 0;
            const newHealth = Math.max(75, Math.min(99, agent.health + healthDelta));
            return { ...agent, health: newHealth };
          }
          return agent;
        })
      );
    }, 3000);
    return () => clearInterval(timer);
  }, []);

  // Check backend config on mount
  useEffect(() => {
    hermesClient.getConfig().then(cfg => {
      setGeminiConfigured(cfg.geminiConfigured);
      setKimiConfigured(cfg.kimiConfigured ?? false);
      setFreeAiActive(cfg.provider === 'pollinations-free');
    }).catch(() => {});
  }, []);

  // Poll real telemetry from backend and merge with agent mock data
  useEffect(() => {
    const timer = setInterval(() => {
      hermesClient.getTelemetry().then(telemetry => {
        setAgents(prev => prev.map(agent => {
          const t = telemetry[agent.id];
          if (t && t.dispatchCount > 0) {
            const health = t.lastError ? 60 : Math.max(75, 100 - Math.round(t.avgLatency / 50));
            const cpu = Math.min(98, Math.round(t.taskVelocity?.filter((ts: number) => Date.now() - ts < 60000).length * 15 + 10 + Math.random() * 10) || agent.cpu);
            return {
              ...agent,
              health,
              cpu,
              tokensSpend: agent.tokensSpend + t.totalTokens,
              cost: agent.cost + t.dispatchCount * 0.01,
              model: t.lastModel || agent.model,
              status: 'running',
            };
          }
          return agent;
        }));
      }).catch(() => {});
    }, 3000);
    return () => clearInterval(timer);
  }, []);

  // Pintasan papan kekunci: Ctrl+K palet, ? bantuan, Alt+1..7 tab
  useEffect(() => {
    const tabs: TabId[] = ['org', 'graph', 'builds', 'issues', 'active', 'dashboard', 'costs'];
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const typing = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaletteOpen(o => !o); }
      else if (e.key === 'Escape') { setPaletteOpen(false); setHelpOpen(false); }
      else if (!typing && e.key === '?') { e.preventDefault(); setHelpOpen(o => !o); }
      else if (e.altKey && /^[1-7]$/.test(e.key)) {
        e.preventDefault();
        setActiveSpecialistId(null); setActiveWorkspace('mission'); setActiveTab(tabs[Number(e.key) - 1]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Suapan notifikasi peristiwa ejen (simulasi, dilabel jelas)
  useEffect(() => {
    const push = () => setToasts(prev => [...prev.slice(-3), {
      id: Date.now() + Math.random(),
      text: simulatedEvent(agents, lang),
      time: new Intl.DateTimeFormat('ms-MY', { timeZone: 'Asia/Kuala_Lumpur', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()),
    }]);
    const first = setTimeout(push, 6000);
    const id = setInterval(push, 20000);
    return () => { clearTimeout(first); clearInterval(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  useEffect(() => { if (activeSpecialistId) setDesktop(false); }, [activeSpecialistId]);

  // Status Handlers
  const handleUpdateAgentStatus = (agentId: string, status: Agent['status']) => {
    setAgents(prev => 
      prev.map(agent => {
        if (agent.id === agentId) {
          let updatedHealth = agent.health;
          if (status === 'failed') updatedHealth = 45;
          if (status === 'success') updatedHealth = 100;
          if (status === 'running') updatedHealth = Math.min(updatedHealth + 5, 100);
          return { ...agent, status, health: updatedHealth };
        }
        return agent;
      })
    );
  };

  const handleIncrementTaskCount = (agentId: string) => {
    setAgents(prev => 
      prev.map(agent => 
        agent.id === agentId 
          ? { ...agent, tasksCount: agent.tasksCount + 1, tokensSpend: agent.tokensSpend + 45000, cost: agent.cost + 0.35 } 
          : agent
      )
    );
  };

  const handleTriggerBuild = (agentId: string) => {
    const targetAgent = agents.find(a => a.id === agentId);
    if (!targetAgent) return;

    const newBuild = {
      id: `build-${Date.now().toString().slice(-2)}`,
      agentId,
      agentName: targetAgent.name,
      status: 'success' as const,
      version: `v${(parseFloat(targetAgent.version || '1.0') + 0.1).toFixed(1)}`,
      timestamp: 'Just now',
      trigger: 'Manual Override Trigger',
      commit: Math.random().toString(16).slice(2, 9),
      duration: '18s',
      logs: [
        `[${new Date().toLocaleTimeString()}] Triggering container build sequence...`,
        `Packing ESM modules inside memory bounds`,
        `Refining bundle target variables`,
        `Build complete! Sandbox VMs routed successfully to Port 3000.`
      ]
    };

    setBuilds(prev => [newBuild, ...prev]);
  };

  const handleApiConfigured = () => {
    hermesClient.getConfig().then(cfg => {
      setGeminiConfigured(cfg.geminiConfigured);
      setKimiConfigured(cfg.kimiConfigured ?? false);
      setFreeAiActive(cfg.provider === 'pollinations-free');
    }).catch(() => {});
  };

  const handleVoiceAgentCall = (agentId: string) => {
    setActiveSpecialistId(agentId);
    setSelectedAgentId(agentId);
  };

  const handleToggleResolveIssue = (issueId: string) => {
    setIssues(prev => 
      prev.map(issue => 
        issue.id === issueId 
          ? { ...issue, status: issue.status === 'resolved' ? 'open' : 'resolved' } 
          : issue
      )
    );
  };

  const handleAddIssue = (newIssueData: Partial<Issue>) => {
    const newIssue: Issue = {
      id: `ISS-${100 + issues.length + 1}`,
      title: newIssueData.title || 'Unknown event error block',
      agentId: newIssueData.agentId || 'claude',
      status: 'open',
      priority: newIssueData.priority || 'medium',
      project: newIssueData.project || 'AI SEO Engine v2',
      createdAt: 'Just now'
    };

    setIssues(prev => [newIssue, ...prev]);
  };

  // Filter layouts
  const filteredProjects = currentProjectFilter 
    ? issues.filter(i => i.project === currentProjectFilter)
    : issues;

  const visibleAgents = agents.filter(a =>
    (statusFilter === 'all' || a.status === statusFilter) &&
    (!searchQuery || `${a.name} ${a.role} ${a.model} ${a.status}`.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const paletteItems: PaletteItem[] = [
    ...(['org', 'graph', 'builds', 'issues', 'active', 'dashboard', 'costs'] as TabId[]).map((tab, i) => ({
      id: `tab-${tab}`, group: lang === 'ms' ? 'Panel' : 'Pane',
      label: tab === 'org' ? t('tab.orgChart') : tab === 'graph' ? t('tab.graphView') : t(`tab.${tab}` as any),
      hint: `Alt+${i + 1}`,
      run: () => { setActiveSpecialistId(null); setActiveWorkspace('mission'); setActiveTab(tab); },
    })),
    { id: 'ws-paperclip', group: lang === 'ms' ? 'Ruang kerja' : 'Workspace', label: 'Paperclip DB', run: () => { setActiveSpecialistId(null); setActiveWorkspace('paperclip'); } },
    { id: 'ws-mastermind', group: lang === 'ms' ? 'Ruang kerja' : 'Workspace', label: t('app.agentMastermind'), run: () => { setActiveSpecialistId(null); setActiveWorkspace('mastermind'); } },
    ...agents.map(a => ({
      id: `agent-${a.id}`, group: lang === 'ms' ? 'Ejen' : 'Agent',
      label: a.name, hint: `${a.status} · ${a.health}%`,
      run: () => { setActiveSpecialistId(a.id); setSelectedAgentId(a.id); },
    })),
    { id: 'act-desktop', group: lang === 'ms' ? 'Desktop' : 'Desktop', label: lang === 'ms' ? 'Pergi ke Desktop' : 'Go to Desktop', run: () => setDesktop(true) },
    { id: 'act-mission', group: lang === 'ms' ? 'Desktop' : 'Desktop', label: 'Mission Control', run: () => setDesktop(false) },
    { id: 'act-export-json', group: lang === 'ms' ? 'Tindakan' : 'Action', label: lang === 'ms' ? 'Eksport laporan JSON' : 'Export JSON report', run: () => exportReport('json', agents, builds, issues) },
    { id: 'act-export-csv', group: lang === 'ms' ? 'Tindakan' : 'Action', label: lang === 'ms' ? 'Eksport laporan CSV' : 'Export CSV report', run: () => exportReport('csv', agents, builds, issues) },
    { id: 'act-help', group: lang === 'ms' ? 'Tindakan' : 'Action', label: lang === 'ms' ? 'Pintasan papan kekunci' : 'Keyboard shortcuts', hint: '?', run: () => setHelpOpen(true) },
    { id: 'act-lang', group: lang === 'ms' ? 'Tindakan' : 'Action', label: lang === 'ms' ? 'Tukar bahasa / Switch language' : 'Switch language / Tukar bahasa', run: toggleLang },
  ];

  return (
    <div className="flex h-screen w-screen bg-cyber-bg text-slate-100 overflow-hidden font-sans select-none pb-14">
      
      {/* =========================================================================
          COLUMN A: LEFT MOST MASTER SIDEBAR (Navigation Hub)
          ========================================================================= */}
      <aside className="w-64 bg-cyber-side backdrop-blur-xl border-r border-slate-800/60 flex flex-col justify-between shrink-0 font-mono">
        <div className="flex flex-col">
          {/* Brand Logo & Header */}
          <div className="px-5 py-5 flex items-center justify-between border-b border-slate-800/60 bg-[#0d2a3f]/50">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-[0_0_15px_rgba(6,182,212,0.4)] shrink-0">
                <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/></svg>
              </div>
              <div>
                <h1 className="font-display font-black text-sm tracking-wider text-slate-100 uppercase leading-none">Agentic <span className="text-cyan-400">OS</span></h1>
                <p className="text-[8px] text-slate-500 uppercase tracking-widest mt-1">{t('app.statusLive')}</p>
              </div>
            </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={toggleLang}
                  title={t('lang.tooltip')}
                  className="text-[10px] font-mono font-bold text-slate-400 hover:text-cyber-cyan bg-slate-900/60 hover:bg-slate-800 border border-slate-800 hover:border-cyber-cyan/40 px-2 py-1 rounded transition"
                >
                  {t('lang.toggle')}
                </button>
                <button
                  onClick={() => setShowApiKeyModal(true)}
                  title={geminiConfigured || kimiConfigured ? 'API configured' : freeAiActive ? 'AI Percuma Aktif (Pollinations) — klik untuk tambah kunci API pilihan' : 'Configure API key'}
                  className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg transition text-[10px] font-mono font-bold ${
                    geminiConfigured || kimiConfigured
                      ? 'text-emerald-400 hover:text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30'
                      : 'text-amber-400 hover:text-cyber-cyan bg-slate-900/60 hover:bg-slate-800 border border-slate-800 hover:border-cyber-cyan/40'
                  }`}
                >
                  <KeyRound className="w-3 h-3" />
                  {geminiConfigured && kimiConfigured ? 'All OK' : geminiConfigured || kimiConfigured ? 'API OK' : freeAiActive ? 'AI Percuma' : 'API Key'}
                </button>
                <div className={`w-2 h-2 rounded-full animate-pulse ${geminiConfigured || kimiConfigured || freeAiActive ? 'bg-emerald-400' : 'bg-amber-400'}`} />
              </div>
          </div>

          {/* Workspaces Section */}
          <div className="px-4 py-3">
            <span className="block text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-2 px-1">{t('app.workspace')}</span>
            <div className="space-y-1">
              <button
                onClick={() => {
                  setActiveWorkspace('mission');
                  setActiveSpecialistId(null);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-left transition ${
                  activeWorkspace === 'mission' && !activeSpecialistId
                    ? 'bg-cyber-panel text-white border-l-2 border-cyber-cyan glow-cyan'
                    : 'text-slate-400 hover:text-white hover:bg-slate-900/40'
                }`}
              >
                <Layers className={`w-3.5 h-3.5 ${activeWorkspace === 'mission' && !activeSpecialistId ? 'text-cyber-cyan' : ''}`} />
                <span>{t('app.missionControl')}</span>
              </button>

              <button
                onClick={() => {
                  setActiveWorkspace('paperclip');
                  setActiveSpecialistId(null);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-left transition ${
                  activeWorkspace === 'paperclip' && !activeSpecialistId
                    ? 'bg-cyber-panel text-white border-l-2 border-cyber-pink glow-pink'
                    : 'text-slate-400 hover:text-white hover:bg-slate-900/40'
                }`}
              >
                <Bookmark className={`w-3.5 h-3.5 ${activeWorkspace === 'paperclip' && !activeSpecialistId ? 'text-cyber-pink' : ''}`} />
                <span>Paperclip DB</span>
              </button>

              <button
                onClick={() => {
                  setActiveWorkspace('mastermind');
                  setActiveSpecialistId(null);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-left transition ${
                  activeWorkspace === 'mastermind' && !activeSpecialistId
                    ? 'bg-cyber-panel text-white border-l-2 border-cyber-violet glow-violet'
                    : 'text-slate-400 hover:text-white hover:bg-slate-900/40'
                }`}
              >
                <Cpu className={`w-3.5 h-3.5 ${activeWorkspace === 'mastermind' && !activeSpecialistId ? 'text-cyber-violet' : ''}`} />
                <span>{t('app.agentMastermind')}</span>
              </button>
            </div>
          </div>

          {/* Agents Master Checklist Section */}
          <div className="px-4 py-3">
            <span className="block text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-2 px-1">
              {t('app.agents')} <span className="text-cyber-cyan">({visibleAgents.length}/{agents.length})</span>
            </span>
            <div className="relative mb-2">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
              <input type="text" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                placeholder={lang === 'ms' ? 'Cari ejen, peranan, model…' : 'Search agent, role, model…'}
                className="w-full bg-slate-900 border border-slate-800/80 rounded-lg pl-8 pr-3 py-1.5 text-[11px] text-slate-300 placeholder-slate-500 focus:outline-none focus:border-cyber-cyan/40" />
            </div>
            <div className="flex flex-wrap gap-1 mb-2">
              {['all', 'running', 'idle', 'failed', 'success', 'paused'].map(st => (
                <button key={st} onClick={() => setStatusFilter(st)}
                  className={`text-[9px] uppercase tracking-wider px-2 py-0.5 rounded-full border transition ${statusFilter === st ? 'bg-cyber-cyan/15 border-cyber-cyan/50 text-cyber-cyan' : 'border-slate-800 text-slate-500 hover:text-slate-300'}`}>
                  {st === 'all' ? (lang === 'ms' ? 'Semua' : 'All') : st}
                </button>
              ))}
            </div>
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {visibleAgents.length === 0 && (
                <p className="text-[11px] text-slate-500 px-1 py-2">{lang === 'ms' ? 'Tiada ejen sepadan.' : 'No matching agents.'}</p>
              )}
              {visibleAgents.map(agent => {
                const isActive = activeSpecialistId === agent.id;

                return (
                  <button
                    key={agent.id}
                    onClick={() => {
                      setActiveSpecialistId(agent.id);
                      setSelectedAgentId(agent.id);
                    }}
                    className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg transition text-left text-xs ${
                      isActive 
                        ? 'bg-cyber-panel-light/80 text-white shadow-sm border border-slate-700/60' 
                        : 'text-slate-400 hover:text-white hover:bg-slate-900/30'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`w-5.5 h-5.5 rounded bg-gradient-to-tr ${agent.color} flex items-center justify-center font-display text-white font-bold text-[10px]`}>
                        {agent.avatar}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="truncate font-sans font-medium leading-tight">{agent.name}</span>
                        <span className="font-mono text-[8px] text-slate-500 uppercase tracking-wider block leading-none mt-0.5">
                          {agent.status} • {agent.health}%
                        </span>
                      </div>
                    </div>

                    <span 
                      className="w-1.5 h-1.5 rounded-full shrink-0 heartbeat-active inline-block"
                      style={getHeartbeatStyles(agent.health)}
                      title={`Agent Health Score: ${agent.health}%`}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Self Section / System utilities */}
        <div className="p-4 border-t border-slate-950 bg-slate-950/20 space-y-2">
          <span className="block text-[10px] text-slate-500 uppercase tracking-widest font-bold px-1">{t('app.self')}</span>
          
          <div className="space-y-0.5 text-xs text-slate-400">
            <button
              onClick={() => { setActiveWorkspace('mission'); setActiveTab('builds'); }}
              className="w-full flex items-center gap-2.5 px-3 py-1.5 hover:text-white rounded cursor-pointer transition text-left"
            >
              <span className="w-1.5 h-1.5 bg-cyber-cyan rounded-full shrink-0" />
              <span>{t('app.pipelineChecks')}</span>
            </button>
            <button
              onClick={() => { setActiveWorkspace('mission'); setActiveTab('dashboard'); }}
              className="w-full flex items-center gap-2.5 px-3 py-1.5 hover:text-white rounded cursor-pointer transition text-left"
            >
              <span className="w-1.5 h-1.5 bg-cyber-pink rounded-full shrink-0" />
              <span>{t('app.seoAnalytics')}</span>
            </button>
            <button
              onClick={() => { setActiveWorkspace('mission'); setActiveTab('dashboard'); }}
              className="w-full flex items-center gap-2.5 px-3 py-1.5 hover:text-white rounded cursor-pointer transition text-left"
            >
              <span className="w-1.5 h-1.5 bg-cyber-violet rounded-full shrink-0" />
              <span>{t('app.videoTelemetry')}</span>
            </button>
          </div>

          <a
            href="mailto:drfendiameen@kliacustoms.net"
            className="flex items-center gap-2.5 px-3 py-2 text-xs text-slate-500 hover:text-cyber-cyan rounded transition hover:bg-slate-900/30"
          >
            <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/></svg>
            <span className="truncate">Creator</span>
          </a>
        </div>
      </aside>

      {/* =========================================================================
          COLUMN B: MIDDLE OPT-IN "GOLDIE LABS" PROJECT DRAWER
          ========================================================================= */}
      <section className="w-64 bg-slate-950/60 border-r border-slate-900/60 flex flex-col shrink-0 font-mono">
        {/* Lab Header & Search */}
        <div className="p-3 border-b border-slate-950/80 bg-slate-950/30">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-white uppercase tracking-wider font-display">{t('app.goldieLabs')}</span>
            <span className="text-[10px] text-slate-500 font-mono">{t('app.labsA')}</span>
          </div>

          <div className="relative">
            <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
            <input
              type="text"
              placeholder={t('app.searchPlaceholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800/80 rounded-lg pl-8 pr-3 py-1.5 text-[11px] text-slate-300 placeholder-slate-500 focus:outline-none focus:border-cyber-cyan/30"
            />
          </div>
        </div>

        {/* Labs Quick Actions */}
        <div className="p-3 border-b border-slate-950/60 space-y-1">
          <button 
            onClick={() => {
              setActiveWorkspace('mission');
              setActiveTab('issues');
            }}
            className="w-full flex items-center justify-between px-2 py-1.5 hover:bg-slate-900/40 rounded text-xs text-slate-400 hover:text-white text-left transition"
          >
            <div className="flex items-center gap-2">
              <ListChecks className="w-3.5 h-3.5 text-slate-500" />
              <span className="font-sans">{t('app.newIssue')}</span>
            </div>
          </button>

          <button 
            onClick={() => {
              setActiveWorkspace('mission');
              setActiveTab('dashboard');
            }}
            className="w-full flex items-center justify-between px-2 py-1.5 hover:bg-slate-900/40 rounded text-xs text-slate-400 hover:text-white text-left transition"
          >
            <div className="flex items-center gap-2">
              <BarChart3 className="w-3.5 h-3.5 text-slate-500" />
              <span className="font-sans">{t('app.dashboard')}</span>
            </div>
          </button>

          <button
            onClick={() => {
              setActiveWorkspace('mission');
              setActiveTab('issues');
            }}
            className="w-full flex items-center justify-between px-2 py-1.5 hover:bg-slate-900/40 rounded text-xs text-slate-400 hover:text-white text-left transition"
          >
            <div className="flex items-center gap-2">
              <Inbox className="w-3.5 h-3.5 text-slate-500" />
              <span className="font-sans">{t('app.inbox')}</span>
            </div>
            <span className="text-[9px] bg-cyber-pink text-white px-1.5 py-0.2 rounded-full font-bold">2</span>
          </button>
        </div>

        {/* Views Section */}
        <div className="p-3 border-b border-slate-950/60">
          <span className="block text-[9px] text-slate-500 uppercase tracking-widest font-bold mb-2 px-1">{t('app.views')}</span>
          <div className="space-y-0.5">
            <div 
              onClick={() => {
                setActiveWorkspace('mission');
                setActiveTab('issues');
              }}
              className="flex items-center gap-2 px-2.5 py-1 hover:text-white text-xs text-slate-400 rounded cursor-pointer transition"
            >
              <span className="w-1.5 h-1.5 bg-red-400 rounded-full" />
              <span className="font-sans">{t('app.loggedIssues')}</span>
            </div>
            <div 
              onClick={() => {
                setActiveWorkspace('mission');
                setActiveTab('active');
              }}
              className="flex items-center gap-2 px-2.5 py-1 hover:text-white text-xs text-slate-400 rounded cursor-pointer transition"
            >
              <span className="w-1.5 h-1.5 bg-cyber-yellow rounded-full animate-pulse" />
              <span className="font-sans">{t('app.activeGoals')}</span>
            </div>
          </div>
        </div>

        {/* Active Projects Directory list */}
        <div className="p-3 flex-1 overflow-y-auto">
          <span className="block text-[9px] text-slate-500 uppercase tracking-widest font-bold mb-2 px-1 flex justify-between items-center">
            <span>{t('app.projects')}</span>
            <button
              onClick={() => { setActiveWorkspace('mission'); setActiveTab('issues'); }}
              className="text-[8px] text-cyber-cyan cursor-pointer hover:underline bg-transparent border-none p-0"
            >
              {t('app.newProj')}
            </button>
          </span>
          <div className="space-y-1">
            {['AI SEO Engine v2', '2026 Launch Campaign', 'Company Operations'].map((proj) => {
              const matchesFilter = currentProjectFilter === proj;
              const accentColor = PROJECT_ACCENTS[proj] || 'bg-slate-400';

              return (
                <button
                  key={proj}
                  onClick={() => setCurrentProjectFilter(matchesFilter ? null : proj)}
                  className={`w-full flex items-center justify-between px-2 py-1.5 rounded text-left text-xs transition ${
                    matchesFilter 
                      ? 'bg-slate-900/60 text-white font-bold border-r-2 border-cyber-cyan' 
                      : 'text-slate-400 hover:text-white hover:bg-slate-900/20'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${accentColor}`} />
                    <span className="truncate font-sans leading-relaxed">{proj}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Sub agents inside laboratories list */}
          <div className="mt-4 pt-4 border-t border-slate-900/80">
            <span className="block text-[9px] text-slate-500 uppercase tracking-widest font-bold mb-2 px-1">{t('app.labsAgents')}</span>
            <div className="space-y-1 text-xs text-slate-400">
              {([
                ['SEO Agent', 'open-design'],
                ['Ads Compiler', 'loom'],
                ['Turing Module', 'reasonix'],
              ] as const).map(([label, agentId]) => (
                <button
                  key={label}
                  onClick={() => { setActiveSpecialistId(agentId); setSelectedAgentId(agentId); }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 hover:bg-slate-900/20 rounded cursor-pointer hover:text-white font-sans text-[11px] leading-relaxed text-left"
                >
                  <span className="text-[8px] font-mono bg-slate-900 text-slate-500 border border-slate-800 px-1 py-0.2 rounded shrink-0">LAB</span>
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>
          <QuickLaunch lang={lang} />
        </div>
      </section>

      {/* =========================================================================
          COLUMN C: RIGHT DYNAMIC CORE CONTENT WORKSPACE
          ========================================================================= */}
      <main className="flex-1 flex flex-col overflow-hidden relative">
        {/* Jalur status sistem: jam KL langsung + tindakan pantas */}
        <div className="shrink-0 flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 md:px-6 py-2 border-b border-slate-900 bg-slate-950/50 font-mono text-[10px]">
          <span className="text-white font-bold text-xs tabular-nums">{kl.time} <span className="text-cyber-cyan">MYT</span></span>
          <span className="text-slate-400 capitalize">{kl.date}</span>
          <span className="text-slate-500">
            {agents.filter(a => a.status === 'running').length}/{agents.length} {lang === 'ms' ? 'ejen berjalan' : 'agents running'} ·{' '}
            {issues.filter(i => i.status !== 'resolved').length} {lang === 'ms' ? 'isu terbuka' : 'open issues'} ·{' '}
            <span className="text-amber-400">{lang === 'ms' ? 'data papan pemuka simulasi' : 'simulated dashboard data'}</span>
            {freeAiActive && (
              <span className="ml-2 text-emerald-400 font-bold" title={lang === 'ms' ? 'Semua ejen boleh jawab dengan AI percuma Pollinations tanpa kunci. Had kadar perkhidmatan percuma mungkin melambatkan jawapan.' : 'All agents can reply via free Pollinations AI, no key needed. Free-service rate limits may delay replies.'}>
                ● {lang === 'ms' ? 'AI Percuma Aktif (Pollinations) — had kadar mungkin melambatkan jawapan' : 'Free AI Active (Pollinations) — rate limits may delay replies'}
              </span>
            )}
          </span>
          <span className="flex-1" />
          <button onClick={() => setPaletteOpen(true)} className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 hover:border-cyber-cyan/50 px-2.5 py-1.5 rounded-lg text-slate-400 hover:text-white transition">
            <Search className="w-3 h-3" />{lang === 'ms' ? 'Arahan' : 'Commands'} <kbd className="text-slate-600">Ctrl+K</kbd>
          </button>
          <ExportButtons lang={lang} onExport={f => exportReport(f, agents, builds, issues)} />
          <span className="flex items-center gap-1" title={lang === 'ms' ? 'Warna aksen tema' : 'Theme accent colour'}>
            {ACCENTS.map(a => (
              <button key={a.id} onClick={() => setAccent(a.value)} aria-label={a.label} title={a.label}
                className={`w-3.5 h-3.5 rounded-full border transition ${accent === a.value ? 'border-white scale-110' : 'border-transparent opacity-60 hover:opacity-100'}`}
                style={{ background: a.value }} />
            ))}
          </span>
          <button onClick={() => setHelpOpen(true)} title={lang === 'ms' ? 'Pintasan papan kekunci (?)' : 'Keyboard shortcuts (?)'}
            className="bg-slate-950 border border-slate-800 hover:border-cyber-cyan/50 px-2.5 py-1.5 rounded-lg text-slate-400 hover:text-white transition">?</button>
        </div>

        {/* Check if specializing in an agent console workspace or viewing global dashboards */}
        {activeSpecialistId ? (
          // RENDER SPECIALIST ACTIVE PLAYGROUND
          (() => {
            const currentAgent = agents.find(a => a.id === activeSpecialistId);
            if (!currentAgent) return null;

            return (
              <div className="flex-1 flex flex-col overflow-hidden p-4 md:p-6 space-y-4">
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-900 pb-4 shrink-0">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-mono text-slate-500 mb-1">
                      <span className="hover:underline cursor-pointer" onClick={() => setActiveSpecialistId(null)}>Agentic OS</span>
                      <span>/</span>
                      <span className="text-slate-400">{currentAgent.name}</span>
                    </div>
                    <h2 className="font-display font-medium text-2xl text-white tracking-tight flex items-center gap-2">
                      <span>{t('app.playgroundTitle', { name: currentAgent.name })}</span>
                      <span className="text-xs bg-cyber-cyan/10 border border-cyber-cyan/30 text-cyber-cyan px-2 py-0.5 rounded font-mono uppercase">
                        {t('app.activeConsole')}
                      </span>
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">{t('app.playgroundDesc')}</p>
                  </div>

                  <button
                    onClick={() => setActiveSpecialistId(null)}
                    className="bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition flex items-center gap-1"
                  >
                    {t('app.backToDashboard')}
                  </button>
                </div>

                {/* Agent custom workspace layout */}
                <div className="flex-1 overflow-hidden">
                  <AgentWorkspace 
                    agent={currentAgent} 
                    onUpdateStatus={(status) => handleUpdateAgentStatus(currentAgent.id, status)}
                    onTriggerTaskCountInc={() => handleIncrementTaskCount(currentAgent.id)}
                    agents={agents}
                    connections={connections}
                    onSelectAgent={(agentId) => setActiveSpecialistId(agentId)}
                  />
                </div>
              </div>
            );
          })()
        ) : (
          // RENDER GLOBAL WORKSPACE SECTIONS
          <div className="flex-1 flex flex-col overflow-hidden p-4 md:p-6 space-y-4">
            
            {/* Header Content Area */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 shrink-0">
              <div>
                <span className="block text-[10px] font-mono text-slate-500 uppercase tracking-widest font-bold mb-1">{t('app.localNetwork')}</span>
                
                {/* Dynamic Title based on selected workspace */}
                <h2 className="font-display font-medium text-2xl md:text-3xl text-white tracking-tight">
                  {activeWorkspace === 'mission' && t('app.missionControl')}
                  {activeWorkspace === 'paperclip' && t('app.paperclipDb')}
                  {activeWorkspace === 'mastermind' && t('app.agentMastermind')}
                </h2>
                
                <p className="text-xs md:text-sm text-slate-400 mt-1">
                  {activeWorkspace === 'mission' && t('app.missionDesc')}
                  {activeWorkspace === 'paperclip' && t('app.paperclipDesc')}
                  {activeWorkspace === 'mastermind' && t('app.mastermindDesc')}
                </p>
              </div>

              {/* Status flag badges */}
              <div className="flex items-center gap-2 font-mono text-[10px] self-start md:self-center">
                <span className="bg-slate-950 border border-slate-850 px-3 py-1.5 rounded-lg text-slate-400">
                  {t('app.routingOk')}
                </span>
                <span className="bg-[#051c14] border border-green-950 px-3 py-1.5 rounded-lg text-cyber-green font-bold">
                  {t('app.globalSecure')}
                </span>
              </div>
            </div>

            {/* Workspace-Specific layout renders */}
            {activeWorkspace === 'mission' ? (
              // ==========================================
              // MISSION CONTROL (MAIN MULTI-TAB WORKSPACE)
              // ==========================================
              <div className="flex-1 flex flex-col overflow-hidden space-y-4">
                
                {/* Tab Control Strip Buttons */}
                <div className="flex items-center border-b border-slate-900 pb-1.5 gap-1.5 overflow-x-auto shrink-0 scrollbar-none font-mono">
                  {(['org', 'graph', 'builds', 'issues', 'active', 'dashboard', 'costs'] as TabId[]).map(tab => {
                    const isActive = activeTab === tab;
                    
                    return (
                      <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={`px-4 py-2 border rounded-lg text-[11px] font-bold tracking-wider capitalize whitespace-nowrap transition ${
                          isActive
                            ? 'bg-cyber-cyan/10 border-cyber-cyan/40 text-cyber-cyan shadow-sm text-glow-cyan'
                            : 'bg-slate-950/30 border-transparent text-slate-500 hover:text-slate-300'
                        }`}
                      >
                        {tab === 'org' ? t('tab.orgChart') : tab === 'graph' ? t('tab.graphView') : t(`tab.${tab}` as any)}
                      </button>
                    );
                  })}
                </div>

                {/* Tab views content area (Flexible and scrolling) */}
                <div className="flex-1 overflow-hidden">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeTab}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.15 }}
                      className="h-full w-full"
                    >
                      {activeTab === 'org' && (
                        <OrgChart 
                          agents={agents}
                          connections={connections}
                          selectedAgentId={selectedAgentId}
                          onSelectAgent={setSelectedAgentId}
                          onUpdateAgentStatus={handleUpdateAgentStatus}
                        />
                      )}

                      {activeTab === 'graph' && (
                        <GraphView 
                          agents={agents}
                          connections={connections}
                          selectedAgentId={selectedAgentId}
                          onSelectAgent={setSelectedAgentId}
                          onUpdateAgentStatus={handleUpdateAgentStatus}
                        />
                      )}

                      {activeTab === 'builds' && (
                        <BuildsPane 
                          builds={builds} 
                          onTriggerBuild={handleTriggerBuild} 
                        />
                      )}

                      {activeTab === 'issues' && (
                        <IssuesPane 
                          issues={filteredProjects}
                          agents={agents}
                          onToggleResolve={handleToggleResolveIssue}
                          onAddIssue={handleAddIssue}
                        />
                      )}

                      {activeTab === 'active' && (
                        <ActivePane 
                          activeLoops={activeLoops} 
                          agents={agents} 
                        />
                      )}

                      {activeTab === 'dashboard' && (
                        <DashboardPane 
                          agents={agents}
                          issues={issues}
                        />
                      )}

                      {activeTab === 'costs' && (
                        <CostsPane 
                          agents={agents}
                        />
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            ) : activeWorkspace === 'paperclip' ? (
              // ==========================================
              // PAPERCLIP PERSISTENCE FILE KNOWLEDGE BASE
              // ==========================================
              <div className="flex-1 flex flex-col bg-cyber-panel/30 border border-slate-800 rounded-xl p-6 overflow-y-auto space-y-6">
                <div className="flex justify-between items-start border-b border-slate-900 pb-4">
                  <div>
                    <h3 className="font-display font-medium text-lg text-white">PERSISTENT VECTOR STORAGE (Paperclip Embeddings)</h3>
                    <p className="text-xs text-slate-500 font-mono mt-1">Indexed local knowledge items cached inside secure model session context</p>
                  </div>
                  <button className="bg-cyber-cyan text-slate-950 font-display font-bold text-xs px-3 py-1.5 rounded-lg transition hover:bg-cyber-teal">
                    Upload Dataset
                  </button>
                </div>

                {/* Grid representation */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {[
                    { title: 'workspace-indexes.json', size: '1.2 MB', vectors: '10,240 tokens', type: 'Config file' },
                    { title: 'seo-crawler-heuristics.md', size: '422 KB', vectors: '105,400 tokens', type: 'Heuristic Prompt Documentation' },
                    { title: 'express-router-rules.ts', size: '84 KB', vectors: '12,500 tokens', type: 'TS Codebase Spec' }
                  ].map((doc, idx) => (
                    <div key={idx} className="p-4 bg-slate-950/60 border border-slate-850 rounded-xl space-y-3 relative overflow-hidden">
                      <div className="flex justify-between items-start">
                        <HardDrive className="w-8 h-8 text-cyber-cyan" />
                        <span className="text-[10px] font-mono text-slate-500 uppercase tracking-widest">{doc.type}</span>
                      </div>
                      <div>
                        <h4 className="font-display font-semibold text-sm text-white truncate">{doc.title}</h4>
                        <p className="font-mono text-[10px] text-slate-500 mt-1">Size: {doc.size} | Capacity: {doc.vectors}</p>
                      </div>
                      <div className="pt-2 border-t border-slate-900 flex justify-between text-[11px] font-mono text-cyber-cyan">
                        <span className="cursor-pointer hover:underline">Download file</span>
                        <span className="cursor-pointer hover:underline text-red-400">Purge index</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              // ==========================================
              // AGENT MASTERMIND SYSTEM ORCHESTRATION TERMINAL
              // ==========================================
              <div className="flex-1 flex flex-col bg-slate-950 border border-slate-800 rounded-xl overflow-hidden font-mono text-slate-300">
                <div className="p-3 border-b border-slate-850 bg-cyber-side/80 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Terminal className="w-4 h-4 text-cyber-cyan animate-pulse" />
                    <span className="text-xs text-white uppercase font-bold">Orchestrator Terminal Control</span>
                  </div>
                  <span className="text-[10px] text-slate-500 font-mono">BASH_SESSION_v1.0</span>
                </div>

                {/* terminal feedback mock */}
                <div className="flex-1 p-4 overflow-y-auto space-y-3 text-xs leading-relaxed bg-[#0d2a3f]">
                  <p className="text-slate-500"># Initializing workspace dependencies check against remote repositories...</p>
                  <p className="text-cyber-green">✓ Installed express framework packages seamlessly (v4.21.2)</p>
                  <p className="text-cyber-green">✓ Bound development runtime on host range 0.0.0.0 and Ingress Port 3000</p>
                  <p className="text-cyber-cyan"># Triggering parallel agent validation loop:</p>
                  <div className="pl-4 border-l border-slate-800 space-y-1 text-slate-400">
                    <p>• Claude Sonnet reasoning weights checking: OK [Integrity 95%]</p>
                    <p>• Gemini flash multimodal parser checking: OK [Integrity 99%]</p>
                    <p className="text-red-400">• Codex parsing engine threshold: EXCEEDED [Integrity 45% - Exception flagged!]</p>
                  </div>
                  <p className="text-slate-500"># Ready for operator overriding commands.</p>
                </div>

                {/* mock input terminal */}
                <div className="p-3 bg-cyber-side/80 border-t border-slate-850 flex items-center gap-2">
                  <span className="text-cyber-cyan font-bold text-xs select-none">{t('paperclip.terminalPrompt')}</span>
                  <input 
                    type="text" 
                    placeholder={t('paperclip.terminalPlaceholder')}
                    className="flex-1 bg-transparent border-none text-xs text-white focus:outline-none placeholder-slate-650"
                  />
                  <button className="bg-cyber-cyan/10 hover:bg-cyber-cyan/20 border border-cyber-cyan/30 text-cyber-cyan text-[10px] uppercase font-bold py-1 px-3 rounded transition">
                    {t('paperclip.execute')}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
      <ApiKeyModal
        isOpen={showApiKeyModal}
        onClose={() => setShowApiKeyModal(false)}
        onConfigured={handleApiConfigured}
      />
      <JarvisWake
        onAgentCall={handleVoiceAgentCall}
        onNavigate={(tab) => {
          setActiveWorkspace('mission');
          setActiveTab(tab as TabId);
        }}
        activeTab={activeTab}
      />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} items={paletteItems} lang={lang} />
      <ShortcutsHelp open={helpOpen} onClose={() => setHelpOpen(false)} lang={lang} />
      <DesktopShell
        lang={lang} agents={agents} desktop={desktop} setDesktop={setDesktop}
        accent={accent} setAccent={setAccent} toggleLang={toggleLang}
        freeAiActive={freeAiActive} onPalette={() => setPaletteOpen(true)}
        onExport={f => exportReport(f, agents, builds, issues)}
        onOpenAgent={id => { setActiveSpecialistId(id); setSelectedAgentId(id); }}
        toastCount={toasts.length}
      />
      <ToastFeed toasts={toasts} lang={lang} onDismiss={id => setToasts(prev => prev.filter(x => x.id !== id))} />
    </div>
  );
}
