/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  TrendingUp, TrendingDown, DollarSign, Activity, ShieldCheck, Zap,
  Circle, FileJson, ArrowUpRight, ArrowDownRight
} from 'lucide-react';
import { Agent, Issue } from '../types';
import { useT } from '../i18n/useTranslation';

interface DashboardPaneProps {
  agents: Agent[];
  issues: Issue[];
}

export default function DashboardPane({ agents, issues }: DashboardPaneProps) {
  const { t } = useT();
  // Aggregate metadata
  const totalAgentsCount = agents.length;
  const runningAgentsCount = agents.filter(a => a.status === 'running').length;
  const idleAgentsCount = agents.filter(a => a.status === 'idle').length;
  const errorAgentsCount = agents.filter(a => a.status === 'failed').length;
  const averageHealth = Math.round(agents.reduce((acc, a) => acc + a.health, 0) / totalAgentsCount);
  const healthTrend = averageHealth - Math.round(agents.reduce((acc, a) => acc + Math.max(0, a.health - 5), 0) / totalAgentsCount);
  
  // Spend math
  const totalSpend = agents.reduce((acc, a) => acc + a.cost, 0);
  const totalTokens = agents.reduce((acc, a) => acc + a.tokensSpend, 0);

  // Issues status
  const openIssuesCount = issues.filter(i => i.status !== 'resolved').length;
  const criticalIssues = issues.filter(i => i.priority === 'critical').length;

  return (
    <div className="space-y-4 h-full overflow-y-auto pb-4 pr-1">
      {/* Stat Row 1 - Primary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-cyber-panel/30 border border-slate-800 flex items-center justify-between gap-4">
          <div>
            <span className="block text-[10px] font-mono text-slate-500 uppercase tracking-widest mb-1">{t('dashboard.costSpend')}</span>
            <span className="font-display font-bold text-xl text-white">${totalSpend.toFixed(2)}</span>
            <span className="block text-[9px] font-mono text-cyber-cyan mt-1">{t('dashboard.costDesc')}</span>
          </div>
          <div className="w-10 h-10 rounded-lg bg-cyber-cyan/10 border border-cyber-cyan/20 flex items-center justify-center text-cyber-cyan">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-xl bg-cyber-panel/30 border border-slate-800 flex items-center justify-between gap-4">
          <div>
            <span className="block text-[10px] font-mono text-slate-500 uppercase tracking-widest mb-1">{t('dashboard.tokensDigested')}</span>
            <span className="font-display font-bold text-xl text-white">{(totalTokens / 1000000).toFixed(2)}M</span>
            <span className="block text-[9px] font-mono text-cyber-pink mt-1">{t('dashboard.tokensDesc')}</span>
          </div>
          <div className="w-10 h-10 rounded-lg bg-cyber-pink/10 border border-cyber-pink/20 flex items-center justify-center text-cyber-pink">
            <Zap className="w-5 h-5 animate-pulse" />
          </div>
        </div>

        <div className="p-4 rounded-xl bg-cyber-panel/30 border border-slate-800 flex items-center justify-between gap-4">
          <div>
            <span className="block text-[10px] font-mono text-slate-500 uppercase tracking-widest mb-1">{t('dashboard.brokerIntegrity')}</span>
            <div className="flex items-center gap-2">
              <span className="font-display font-bold text-xl text-white">{averageHealth}%</span>
              {healthTrend > 0 ? (
                <span className="flex items-center text-[10px] text-cyber-green"><ArrowUpRight className="w-3 h-3" />{healthTrend}</span>
              ) : healthTrend < 0 ? (
                <span className="flex items-center text-[10px] text-red-400"><ArrowDownRight className="w-3 h-3" />{Math.abs(healthTrend)}</span>
              ) : null}
            </div>
            <span className="block text-[9px] font-mono text-cyber-green mt-1">{t('dashboard.integrityDesc')}</span>
          </div>
          <div className={`w-10 h-10 rounded-lg border flex items-center justify-center ${
            averageHealth >= 80 ? 'bg-cyber-green/10 border-cyber-green/20 text-cyber-green' :
            averageHealth >= 50 ? 'bg-cyber-yellow/10 border-cyber-yellow/20 text-cyber-yellow' :
            'bg-red-500/10 border-red-500/20 text-red-500'
          }`}>
            <ShieldCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-xl bg-cyber-panel/30 border border-slate-800 flex items-center justify-between gap-4">
          <div>
            <span className="block text-[10px] font-mono text-slate-500 uppercase tracking-widest mb-1">{t('dashboard.activeThreads')}</span>
            <span className="font-display font-bold text-xl text-white">
              {runningAgentsCount} <span className="text-xs font-normal text-slate-400">/ {totalAgentsCount}</span>
            </span>
            <span className="block text-[9px] font-mono text-cyber-yellow mt-1">{t('dashboard.exceptionsPending', { count: openIssuesCount })}</span>
          </div>
          <div className="w-10 h-10 rounded-lg bg-cyber-yellow/10 border border-cyber-yellow/20 flex items-center justify-center text-cyber-yellow">
            <Activity className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Stat Row 2 - Agent Pulse Details */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3 rounded-lg bg-slate-950/30 border border-slate-850 flex items-center gap-3">
          <Circle className="w-3 h-3 text-cyber-green fill-cyber-green/30" />
          <div>
            <span className="block text-[9px] font-mono text-slate-500 uppercase tracking-widest">{t('dashboard.running')}</span>
            <span className="font-display font-bold text-lg text-cyber-green">{runningAgentsCount}</span>
          </div>
        </div>
        <div className="p-3 rounded-lg bg-slate-950/30 border border-slate-850 flex items-center gap-3">
          <Circle className="w-3 h-3 text-slate-500 fill-slate-500/30" />
          <div>
            <span className="block text-[9px] font-mono text-slate-500 uppercase tracking-widest">{t('dashboard.idle')}</span>
            <span className="font-display font-bold text-lg text-slate-300">{idleAgentsCount}</span>
          </div>
        </div>
        <div className="p-3 rounded-lg bg-slate-950/30 border border-slate-850 flex items-center gap-3">
          <Circle className="w-3 h-3 text-red-500 fill-red-500/30 animate-pulse" />
          <div>
            <span className="block text-[9px] font-mono text-slate-500 uppercase tracking-widest">{t('dashboard.errors')}</span>
            <span className="font-display font-bold text-lg text-red-400">{errorAgentsCount}</span>
          </div>
        </div>
        <div className="p-3 rounded-lg bg-slate-950/30 border border-slate-850 flex items-center gap-3">
          <FileJson className="w-3 h-3 text-cyber-pink" />
          <div>
            <span className="block text-[9px] font-mono text-slate-500 uppercase tracking-widest">{t('dashboard.critical')}</span>
            <span className="font-display font-bold text-lg text-cyber-pink">{criticalIssues}</span>
          </div>
        </div>
      </div>

      {/* Two Column Layout Block */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Custom Visual Panel - Agent performance charts */}
        <div className="lg:col-span-8 p-4 rounded-xl bg-cyber-panel/30 border border-slate-800 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4 border-b border-slate-900 pb-2">
            <div>
              <h4 className="font-display font-bold text-xs text-white uppercase tracking-wider">{t('dashboard.capabilitiesIndex')}</h4>
              <p className="text-[10px] text-slate-500 font-mono mt-0.5">{t('dashboard.capabilitiesDesc')}</p>
            </div>
            <span className="text-[9px] font-mono bg-cyber-cyan/10 border border-cyber-cyan/20 text-cyber-cyan px-2 py-0.5 rounded">
              {t('dashboard.indexMetrics')}
            </span>
          </div>

          {/* Bar metrics representing active Agents */}
          <div className="space-y-2.5 flex-1 flex flex-col justify-center">
            {agents.slice().sort((a, b) => b.health - a.health).map((agent) => {
              const fakePrevHealth = Math.max(0, Math.min(100, agent.health + Math.round((Math.random() - 0.5) * 12)));
              const healthDelta = agent.health - fakePrevHealth;
              return (
                <div key={agent.id} className="flex items-center gap-2 group">
                  {/* Status dot */}
                  <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    agent.status === 'running' ? 'bg-cyber-green' :
                    agent.status === 'failed' ? 'bg-red-500' : 'bg-slate-600'
                  }`} />

                  {/* Name */}
                  <span className="text-xs font-mono font-medium text-slate-300 w-24 truncate">{agent.name}</span>
                  
                  {/* Bar */}
                  <div className="flex-1 bg-slate-900 p-0.5 rounded-lg border border-slate-850 h-4 flex items-center relative overflow-hidden">
                    <div 
                      className={`h-full rounded bg-gradient-to-r ${agent.color}`}
                      style={{ width: `${agent.health}%` }}
                    />
                    <span className="absolute right-2 font-mono text-[8px] text-slate-400 font-bold z-10">{agent.health}%</span>
                  </div>

                  {/* Health delta sparkline */}
                  <div className="flex items-center gap-1 w-14 shrink-0">
                    {healthDelta > 1 ? (
                      <TrendingUp className="w-2.5 h-2.5 text-cyber-green" />
                    ) : healthDelta < -1 ? (
                      <TrendingDown className="w-2.5 h-2.5 text-red-400" />
                    ) : (
                      <div className="w-2.5 h-0.5 bg-slate-600 rounded" />
                    )}
                    <span className="text-[9px] font-mono text-slate-500">{agent.tasksCount} loops</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Panel - System Logs Feed */}
        <div className="lg:col-span-4 p-4 rounded-xl bg-cyber-panel/30 border border-slate-800 flex flex-col h-full">
          <div className="mb-4 border-b border-slate-900 pb-2">
            <h4 className="font-display font-bold text-xs text-white uppercase tracking-wider">{t('dashboard.kernelTelemetry')}</h4>
            <p className="text-[10px] text-slate-500 font-mono mt-0.5">{t('dashboard.kernelDesc')}</p>
          </div>

          <div className="flex-1 overflow-y-auto space-y-1.5 font-mono text-[10px] text-slate-400">
            {/* Dynamic agent telemetry */}
            {agents.filter(a => a.status === 'running').slice(0, 3).map(agent => (
              <div key={agent.id} className="p-2 rounded bg-slate-950/50 border border-slate-800 leading-normal flex items-center gap-2">
                <span className="text-cyber-green font-bold shrink-0">● OK </span>
                <span className="text-slate-600 text-[8px] shrink-0">[--:--:--]</span>
                <span className="truncate"><span className="text-cyber-cyan font-medium">{agent.name}</span> loop active — {agent.health}% integrity, {agent.tasksCount} tasks</span>
              </div>
            ))}
            {agents.filter(a => a.status === 'failed').slice(0, 2).map(agent => (
              <div key={agent.id} className="p-2 rounded bg-[#2c131a]/40 border border-red-950/40 text-red-300 leading-normal flex items-center gap-2">
                <span className="text-red-500 font-bold shrink-0">▲ ALRT</span>
                <span className="text-slate-600 text-[8px] shrink-0">[--:--:--]</span>
                <span className="truncate"><span className="text-red-400 font-medium">{agent.name}</span> degraded — health dropped to {agent.health}%</span>
              </div>
            ))}
            <div className="p-2 rounded bg-slate-950/50 border border-slate-800 leading-normal">
              <span className="text-cyber-cyan font-bold">ℹ INFO</span>
              <span className="text-slate-500">[--:--:--]</span> Auto-scaling worker micro VMs active. Free heap size: 1.4 GB.
            </div>
            <div className="p-2 rounded bg-slate-950/50 border border-slate-800 leading-normal">
              <span className="text-cyber-cyan font-bold">ℹ INFO</span>
              <span className="text-slate-500">[--:--:--]</span> Injected system instructions into sandbox session key parameters.
            </div>
            <div className="p-2 rounded bg-slate-950/50 border border-slate-800 leading-normal">
              <span className="text-cyber-green font-bold">● OK </span>
              <span className="text-slate-500">[--:--:--]</span> Completed initial OAuth handshakes with remote registries.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
