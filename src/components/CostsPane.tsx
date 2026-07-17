/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  TrendingUp, AlertTriangle, KeyRound,
  BarChart3, ArrowUp, ArrowDown
} from 'lucide-react';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Area, AreaChart } from 'recharts';
import { Agent, TabId } from '../types';
import { MOCK_COSTS_TIMELINE } from '../data/mockData';
import { useT } from '../i18n/useTranslation';

interface CostsPaneProps {
  agents: Agent[];
}

export default function CostsPane({ agents }: CostsPaneProps) {
  const { t } = useT();
  const [budgetLimit, setBudgetLimit] = useState<number>(150);
  const [timelineView, setTimelineView] = useState<'area' | 'bar'>('area');
  const totalCostAccumulated = agents.reduce((acc, a) => acc + a.cost, 0);
  const remainingBudget = Math.max(budgetLimit - totalCostAccumulated, 0);
  const percentageSpent = Math.min((totalCostAccumulated / budgetLimit) * 100, 100);

  // Cost trend calculation
  const recentCosts = MOCK_COSTS_TIMELINE.slice(-3);
  const costTrend = recentCosts.length >= 2 
    ? ((recentCosts[recentCosts.length - 1].claude + recentCosts[recentCosts.length - 1].gemini + recentCosts[recentCosts.length - 1].other) -
       (recentCosts[0].claude + recentCosts[0].gemini + recentCosts[0].other)) / 2
    : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-full w-full overflow-y-auto pb-4 pr-1">
      {/* Spend and Gauge Column */}
      <div className="lg:col-span-5 flex flex-col gap-4">
        <div className="bg-cyber-panel/30 border border-slate-800 rounded-xl p-4 space-y-4">
          <div>
            <h4 className="font-display font-medium text-xs text-white uppercase tracking-wider mb-0.5">{t('costs.budgetTitle')}</h4>
            <p className="text-[10px] text-slate-500 font-mono">{t('costs.budgetDesc')}</p>
          </div>

          {/* Big Meter */}
          <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-850 flex flex-col items-center justify-center text-center space-y-3 relative overflow-hidden">
            <div className="absolute top-2 left-2 w-1.5 h-1.5 bg-cyber-cyan rounded-full" />
            <div className="absolute top-2 right-2 w-1.5 h-1.5 bg-cyber-pink rounded-full" />

            <span className="block text-[10px] font-mono text-slate-500 uppercase tracking-widest">{t('costs.spentOfWallet')}</span>
            <h3 className="font-display font-extrabold text-3xl text-white">
              ${totalCostAccumulated.toFixed(2)} <span className="text-xs font-normal text-slate-500">/ ${budgetLimit}</span>
            </h3>

            <div className="w-full bg-slate-900 h-2.5 rounded-full overflow-hidden border border-slate-950">
              <div 
                className={`h-full rounded-full transition-all duration-300 ${
                  percentageSpent > 85 ? 'bg-red-500' : percentageSpent > 60 ? 'bg-cyber-yellow' : 'bg-cyber-cyan'
                }`}
                style={{ width: `${percentageSpent}%` }}
              />
            </div>

            <div className="flex justify-between w-full text-[10px] font-mono text-slate-500">
              <span>{percentageSpent.toFixed(0)}% {t('costs.utilized')}</span>
              <span className={remainingBudget < 30 ? 'text-red-400 font-bold' : 'text-cyber-green'}>
                ${remainingBudget.toFixed(2)} {t('costs.remaining')}
              </span>
            </div>
          </div>

          {/* Trend mini-card */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-slate-950/40 p-3 rounded-lg border border-slate-850">
              <span className="text-[9px] font-mono text-slate-500 uppercase tracking-widest flex items-center gap-1">
                <TrendingUp className="w-3 h-3" /> {t('costs.dailyTrend')}
              </span>
              <p className={`text-lg font-bold font-display mt-1 flex items-center gap-1 ${costTrend >= 0 ? 'text-rose-400' : 'text-cyber-green'}`}>
                {costTrend >= 0 ? '+' : ''}${costTrend.toFixed(2)}
                {costTrend >= 0 ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />}
              </p>
            </div>
            <div className="bg-slate-950/40 p-3 rounded-lg border border-slate-850">
              <span className="text-[9px] font-mono text-slate-500 uppercase tracking-widest flex items-center gap-1">
                <BarChart3 className="w-3 h-3" /> {t('costs.avgDaily')}
              </span>
              <p className="text-lg font-bold font-display mt-1 text-cyber-cyan">
                ${(MOCK_COSTS_TIMELINE.reduce((s, d) => s + d.claude + d.gemini + d.other, 0) / MOCK_COSTS_TIMELINE.length).toFixed(2)}
              </p>
            </div>
          </div>

          {/* Interactive Threshold Limits modifiers */}
          <div className="space-y-3">
            <label className="block text-[10px] font-mono uppercase text-slate-400">{t('costs.modifyCap')}</label>
            <div className="flex items-center gap-2">
              <input 
                type="range" 
                min="50" 
                max="500" 
                step="25"
                value={budgetLimit}
                onChange={(e) => setBudgetLimit(Number(e.target.value))}
                className="flex-1 accent-cyber-cyan h-1.5 bg-slate-900 rounded-lg cursor-pointer"
              />
              <span className="font-mono text-xs text-white bg-slate-950 border border-slate-850 px-2.5 py-1 rounded font-bold shrink-0 min-w-[70px] text-center">
                ${budgetLimit}
              </span>
            </div>

            <div className="p-3 bg-red-950/10 border border-red-900/30 rounded-xl flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div className="text-[10px] font-mono text-slate-400 leading-normal">
                <span className="text-red-300 font-bold block mb-0.5">{t('costs.warningTitle')}</span>
                {t('costs.warningBody')}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* API Cost Breakdown and pricing chart */}
      <div className="lg:col-span-7 flex flex-col bg-cyber-panel/30 border border-slate-800 rounded-xl p-4 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
          <div>
            <h4 className="font-display font-medium text-xs text-white uppercase tracking-wider mb-0.5">{t('costs.expenditureTitle')}</h4>
            <p className="text-[10px] text-slate-500 font-mono">{t('costs.expenditureDesc')}</p>
          </div>
          <div className="flex bg-slate-900 rounded-lg p-0.5 border border-slate-800">
            <button onClick={() => setTimelineView('area')} 
              className={`px-2 py-1 text-[9px] font-mono rounded transition ${timelineView === 'area' ? 'bg-cyber-cyan/20 text-cyber-cyan' : 'text-slate-500 hover:text-white'}`}>
              {t('costs.area')}
            </button>
            <button onClick={() => setTimelineView('bar')}
              className={`px-2 py-1 text-[9px] font-mono rounded transition ${timelineView === 'bar' ? 'bg-cyber-cyan/20 text-cyber-cyan' : 'text-slate-500 hover:text-white'}`}>
              {t('costs.bar')}
            </button>
          </div>
        </div>

        {/* Cost Timeline Chart */}
        <div className="h-48 bg-slate-950/50 rounded-xl border border-slate-850 p-3">
          <ResponsiveContainer width="100%" height="100%">
            {timelineView === 'area' ? (
              <AreaChart data={MOCK_COSTS_TIMELINE} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="costGemini" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#06b6d4" stopOpacity={0.3}/><stop offset="95%" stopColor="#06b6d4" stopOpacity={0}/></linearGradient>
                  <linearGradient id="costClaude" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#f97316" stopOpacity={0.3}/><stop offset="95%" stopColor="#f97316" stopOpacity={0}/></linearGradient>
                  <linearGradient id="costOther" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3}/><stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/></linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="date" tick={{ fontSize: 9, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 9, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip 
                  contentStyle={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '8px', fontSize: '11px' }}
                  labelStyle={{ color: '#94a3b8' }}
                />
                <Area type="monotone" dataKey="gemini" stroke="#06b6d4" fill="url(#costGemini)" strokeWidth={2} stackId="1" />
                <Area type="monotone" dataKey="claude" stroke="#f97316" fill="url(#costClaude)" strokeWidth={2} stackId="1" />
                <Area type="monotone" dataKey="other" stroke="#8b5cf6" fill="url(#costOther)" strokeWidth={2} stackId="1" />
              </AreaChart>
            ) : (
              <BarChart data={MOCK_COSTS_TIMELINE} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="date" tick={{ fontSize: 9, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 9, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip 
                  contentStyle={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '8px', fontSize: '11px' }}
                  labelStyle={{ color: '#94a3b8' }}
                />
                <Bar dataKey="gemini" fill="#06b6d4" radius={[2,2,0,0]} stackId="a" />
                <Bar dataKey="claude" fill="#f97316" radius={[2,2,0,0]} stackId="a" />
                <Bar dataKey="other" fill="#8b5cf6" radius={[2,2,0,0]} stackId="a" />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>

        {/* Pricing List */}
        <div className="flex-1 overflow-y-auto space-y-1.5">
          {agents.filter(a => a.cost > 0).sort((a, b) => b.cost - a.cost).map((agent) => {
            const agentSpentPct = totalCostAccumulated > 0 ? (agent.cost / totalCostAccumulated) * 100 : 0;

            return (
              <div key={agent.id} className="p-2.5 rounded-lg bg-slate-950/40 border border-slate-850/65 flex items-center justify-between gap-3 text-xs font-mono hover:border-slate-700/60 transition-all">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <div className={`w-3.5 h-3.5 rounded bg-gradient-to-tr ${agent.color}`} />
                  <span className="text-white font-medium truncate">{agent.name}</span>
                  <span className="text-slate-500 text-[10px] truncate hidden sm:inline">({agent.model})</span>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="w-20 bg-slate-900 h-1.5 rounded-full overflow-hidden hidden md:block">
                    <div className="h-full bg-gradient-to-r from-cyber-cyan to-cyber-pink rounded-full" style={{ width: `${agentSpentPct}%` }} />
                  </div>
                  <div className="text-right min-w-[70px]">
                    <span className="text-slate-300 font-semibold">${agent.cost.toFixed(2)}</span>
                    <span className="block text-[8px] text-slate-500 uppercase tracking-widest">{agentSpentPct.toFixed(0)}%</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Key credentials info */}
        <div className="pt-3 border-t border-slate-900 flex items-center gap-3 text-[10px] font-mono text-slate-500">
          <KeyRound className="w-4 h-4 text-slate-600 animate-pulse shrink-0" />
          <span>{t('costs.credentialMsg')}</span>
        </div>
      </div>
    </div>
  );
}
