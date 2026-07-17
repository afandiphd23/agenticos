/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  Circle, Plus, FolderGit2, CheckCircle2
} from 'lucide-react';
import { Issue, Agent } from '../types';
import { useT } from '../i18n/useTranslation';

interface IssuesPaneProps {
  issues: Issue[];
  agents: Agent[];
  onToggleResolve: (id: string) => void;
  onAddIssue: (issue: Partial<Issue>) => void;
}

export default function IssuesPane({ issues, agents, onToggleResolve, onAddIssue }: IssuesPaneProps) {
  const { t } = useT();
  const [filter, setFilter] = useState<'all' | 'open' | 'in_progress' | 'resolved'>('all');
  const [newTitle, setNewTitle] = useState('');
  const [newAgentId, setNewAgentId] = useState(agents[0]?.id || '');
  const [newPriority, setNewPriority] = useState<Issue['priority']>('medium');
  const [newProj, setNewProj] = useState('AI SEO Engine v2');
  const [isAdding, setIsAdding] = useState(false);

  const getAgent = (agentId: string) => agents.find(a => a.id === agentId);

  const displayIssues = issues.filter(issue => {
    if (filter === 'all') return true;
    return issue.status === filter;
  });

  const getPriorityBadge = (prio: Issue['priority']) => {
    switch (prio) {
      case 'critical':
        return <span className="bg-red-500/15 text-red-500 border border-red-500/30 text-[9px] font-bold px-2 py-0.5 rounded font-mono uppercase">{t('issues.critical')}</span>;
      case 'high':
        return <span className="bg-orange-500/15 text-orange-400 border border-orange-500/30 text-[9px] font-bold px-2 py-0.5 rounded font-mono uppercase">{t('issues.high')}</span>;
      case 'medium':
        return <span className="bg-cyber-cyan/15 text-cyber-cyan border border-cyber-cyan/30 text-[9px] font-bold px-2 py-0.5 rounded font-mono uppercase">{t('issues.medium')}</span>;
      default:
        return <span className="bg-slate-800 text-slate-400 text-[9px] font-bold px-2 py-0.5 rounded font-mono uppercase">{t('issues.low')}</span>;
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    
    onAddIssue({
      title: newTitle,
      agentId: newAgentId,
      status: 'open',
      priority: newPriority,
      project: newProj,
    });

    setNewTitle('');
    setIsAdding(false);
  };

  return (
    <div className="flex flex-col h-full w-full bg-cyber-panel/40 border border-slate-800 rounded-xl overflow-hidden">
      {/* Sub-header Filter Toolbar */}
      <div className="p-3 border-b border-slate-800 bg-cyber-side/80 flex flex-wrap gap-2 items-center justify-between">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {(['all', 'open', 'in_progress', 'resolved'] as const).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1 text-[11px] font-mono rounded-lg border capitalize transition shrink-0 ${
                filter === f
                  ? 'bg-cyber-cyan/10 border-cyber-cyan/40 text-cyber-cyan'
                  : 'bg-slate-900/40 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {f === 'in_progress' ? t('issues.inProgress') : t(`issues.${f}` as any)} ({f === 'all' ? issues.length : issues.filter(i => i.status === f).length})
            </button>
          ))}
        </div>

        <button
          onClick={() => setIsAdding(!isAdding)}
          className="flex items-center gap-1.5 bg-cyber-cyan text-slate-950 hover:bg-cyber-teal px-3 py-1 rounded-lg text-xs font-display font-bold transition ml-auto"
        >
          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>{t('issues.reportIssue')}</span>
        </button>
      </div>

      <div className="flex-1 overflow-hidden flex flex-col lg:flex-row relative">
        {/* Main Issue Lists */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {displayIssues.length > 0 ? (
            displayIssues.map((issue) => {
              const agent = getAgent(issue.agentId);

              return (
                <div
                  key={issue.id}
                  className={`p-3 bg-slate-950/40 hover:bg-slate-950/80 rounded-xl border border-slate-850 flex items-center justify-between gap-3 transition-all ${
                    issue.status === 'resolved' ? 'opacity-60 border-slate-900' : 'hover:border-slate-700/60'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    {/* Tick box trigger to resolve */}
                    <button
                      onClick={() => onToggleResolve(issue.id)}
                      className={`mt-0.5 rounded-full hover:bg-slate-800 transition p-1 ${
                        issue.status === 'resolved' ? 'text-cyber-green' : 'text-slate-600 hover:text-cyber-green'
                      }`}
                      title={issue.status === 'resolved' ? t('issues.reopen') : t('issues.markResolved')}
                    >
                      {issue.status === 'resolved' ? (
                        <CheckCircle2 className="w-4.5 h-4.5" />
                      ) : (
                        <Circle className="w-4.5 h-4.5" />
                      )}
                    </button>

                    <div className="min-w-0 pr-2">
                      <h5 className={`font-display font-medium text-xs text-white leading-snug ${
                        issue.status === 'resolved' ? 'line-through text-slate-500' : ''
                      }`}>
                        {issue.title}
                      </h5>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 mt-2 text-[10px] font-mono text-slate-500">
                        <span className="text-slate-400 font-bold bg-slate-900/60 px-1.5 py-0.5 rounded border border-slate-800">
                          {issue.id}
                        </span>
                        <span className="flex items-center gap-1 text-slate-400">
                          <FolderGit2 className="w-3 h-3 text-slate-600" />
                          {issue.project}
                        </span>
                        {agent && (
                          <span className="flex items-center gap-1.5 bg-slate-900 px-2 py-0.5 rounded text-slate-300 border border-slate-800">
                            <span className={`w-1.5 h-1.5 rounded-full bg-gradient-to-tr ${agent.color}`} />
                            <span>{agent.name}</span>
                          </span>
                        )}
                        <span>{issue.createdAt}</span>
                      </div>
                    </div>
                  </div>

                  {/* Priority indicator */}
                  <div className="shrink-0 flex items-center gap-2">
                    {getPriorityBadge(issue.priority)}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-slate-500 font-mono text-xs">
              <CheckCircle2 className="w-8 h-8 text-cyber-teal/40 mb-2" />
              <span>{t('issues.zeroMatches')}</span>
            </div>
          )}
        </div>

        {/* Floating Add Issue Drawer Slide Panel */}
        {isAdding && (
          <div className="w-full lg:w-80 border-t lg:border-t-0 lg:border-l border-slate-800 bg-cyber-side/95 backdrop-blur-md p-4 overflow-y-auto shrink-0 flex flex-col h-full z-10">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-800">
              <span className="font-mono text-xs text-slate-300 font-bold uppercase">{t('issues.reportTitle')}</span>
              <button onClick={() => setIsAdding(false)} className="text-slate-500 hover:text-white text-xs font-mono">
                {t('org.close')}
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4 flex-1 flex flex-col justify-between">
              <div className="space-y-4">
                {/* Title */}
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">{t('issues.headline')}</label>
                  <textarea
                    required
                    rows={3}
                    placeholder={t('issues.headlinePlaceholder')}
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2.5 text-xs text-slate-200 focus:outline-none focus:border-cyber-cyan/50 font-mono"
                  />
                </div>

                {/* Assign to Agent */}
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">{t('issues.assignAgent')}</label>
                  <select
                    value={newAgentId}
                    onChange={(e) => setNewAgentId(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2 text-xs text-slate-200 focus:outline-none focus:border-cyber-cyan/50 font-mono"
                  >
                    {agents.map(a => (
                      <option key={a.id} value={a.id}>{a.name} ({a.model})</option>
                    ))}
                  </select>
                </div>

                {/* Select Priority */}
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">{t('issues.priority')}</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['low', 'medium', 'high', 'critical'] as const).map(prio => (
                      <button
                        type="button"
                        key={prio}
                        onClick={() => setNewPriority(prio)}
                        className={`py-1.5 text-[10px] font-mono rounded border capitalize transition ${
                          newPriority === prio
                            ? 'bg-cyber-cyan/15 border-cyber-cyan/50 text-cyber-cyan'
                            : 'bg-slate-905 border-slate-800 text-slate-400 hover:bg-slate-800'
                        }`}
                      >
                        {prio}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Select Project */}
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">{t('issues.project')}</label>
                  <select
                    value={newProj}
                    onChange={(e) => setNewProj(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2 text-xs text-slate-200 focus:outline-none focus:border-cyber-cyan/50 font-mono"
                  >
                    <option value="AI SEO Engine v2">AI SEO Engine v2</option>
                    <option value="2026 Launch Campaign">2026 Launch Campaign</option>
                    <option value="Company Operations">Company Operations</option>
                  </select>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-800/60 mt-auto">
                <button
                  type="submit"
                  className="w-full bg-cyber-pink hover:bg-cyber-pink/90 text-white font-display font-medium text-xs py-2 rounded-lg transition shadow-md glow-pink"
                >
                  {t('issues.submit')}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
