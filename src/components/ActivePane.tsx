/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Layers, Terminal, Clock, Timer,
  CheckCircle2, CircleDot, Hourglass
} from 'lucide-react';
import { ActiveLoop, Agent } from '../types';
import { useT } from '../i18n/useTranslation';

interface ActivePaneProps {
  activeLoops: ActiveLoop[];
  agents: Agent[];
}

interface LoopWithEta extends ActiveLoop {
  eta: number | null;
  elapsed: number;
  startedAt: number;
}

export default function ActivePane({ activeLoops, agents }: ActivePaneProps) {
  const { t } = useT();
  const [loops, setLoops] = useState<LoopWithEta[]>(() =>
    activeLoops.map(l => ({ ...l, eta: null, elapsed: 0, startedAt: Date.now() }))
  );
  const [isLive, setIsLive] = useState(true);

  const getAgent = useCallback((agentId: string) => agents.find(a => a.id === agentId), [agents]);

  // Simulate real-time progress fluctuations for active loops
  useEffect(() => {
    if (!isLive) return;

    const interval = setInterval(() => {
      setLoops(prev => 
        prev.map(loop => {
          const now = Date.now();
          const elapsed = Math.floor((now - loop.startedAt) / 1000);

          if (loop.progress >= 100) {
            return {
              ...loop,
              progress: 5,
              elapsed: 0,
              startedAt: now,
              eta: null,
              steps: loop.steps.map((s, idx) => ({
                ...s,
                status: idx === 0 ? 'running' : 'pending',
                time: undefined
              }))
            };
          }

          const nextProgress = Math.min(loop.progress + Math.floor(Math.random() * 5) + 1, 100);
          
          // Calculate ETA based on progress rate
          const progressRate = nextProgress / elapsed; // % per second
          const remainingPct = 100 - nextProgress;
          const eta = progressRate > 0 ? Math.round(remainingPct / progressRate) : null;

          // Re-evaluate steps based on progress
          const updatedSteps = [...loop.steps];
          const totalSteps = updatedSteps.length;
          
          updatedSteps.forEach((step, idx) => {
            const stepThreshold = ((idx + 1) / totalSteps) * 90;
            
            if (nextProgress >= stepThreshold && step.status !== 'completed') {
              updatedSteps[idx] = {
                ...step,
                status: 'completed',
                time: new Date().toLocaleTimeString()
              };
              if (idx + 1 < totalSteps) {
                updatedSteps[idx + 1] = {
                  ...updatedSteps[idx + 1],
                  status: 'running'
                };
              }
            }
          });

          return {
            ...loop,
            progress: nextProgress,
            elapsed,
            eta,
            steps: updatedSteps
          };
        })
      );
    }, 1800);

    return () => clearInterval(interval);
  }, [isLive]);

  const formatDuration = (seconds: number): string => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
  };

  return (
    <div className="flex flex-col h-full w-full bg-cyber-panel/40 border border-slate-800 rounded-xl overflow-hidden">
      {/* Top Controller */}
      <div className="p-3 border-b border-slate-800 bg-cyber-side/80 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-cyber-cyan" />
          <h4 className="font-display font-medium text-xs uppercase tracking-wider text-slate-300">{t('active.title')}</h4>
        </div>

        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1.5 text-xs font-mono text-slate-400">
            <span className={`w-1.5 h-1.5 rounded-full ${isLive ? 'bg-cyber-green animate-ping' : 'bg-slate-600'}`} />
            <span>{isLive ? t('active.autoRefreshing') : t('active.paused')}</span>
          </span>
          <button
            onClick={() => setIsLive(!isLive)}
            className={`p-1 px-2.5 rounded font-mono text-[10px] border transition ${
              isLive 
                ? 'bg-slate-900 border-slate-800 hover:bg-slate-800 text-slate-300' 
                : 'bg-cyber-cyan/15 border-cyber-cyan/30 text-cyber-cyan hover:bg-cyan-900/40'
            }`}
          >
            {isLive ? t('active.pauseFeed') : t('active.resumeFeed')}
          </button>
        </div>
      </div>

      {/* List of active progress boards */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {loops.map((loop) => {
          const agent = getAgent(loop.agentId);
          if (!agent) return null;

          return (
            <div 
              key={loop.id} 
              className="p-4 rounded-xl bg-slate-950/40 border border-slate-850 hover:border-slate-800 transition"
            >
              {/* Header metrics */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-lg bg-gradient-to-tr ${agent.color} flex items-center justify-center font-display text-white font-bold text-xs`}>
                    {agent.avatar}
                  </div>
                  <div>
                    <h5 className="font-display font-bold text-xs text-white">
                      {agent.name} <span className="font-normal text-slate-500 font-mono text-[10px] ml-1">({agent.model})</span>
                    </h5>
                    <p className="text-[10px] text-cyber-cyan font-mono flex items-center gap-1 mt-0.5">
                      <Terminal className="w-3 h-3 text-slate-500" />
                      <span>{loop.taskName}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end md:self-auto shrink-0 font-mono text-[10px]">
                  <span className="flex items-center gap-1 text-slate-500">
                    <Clock className="w-3 h-3" />
                    {formatDuration(loop.elapsed)}
                  </span>
                  {loop.eta !== null && loop.eta > 0 && (
                    <span className="flex items-center gap-1 text-cyber-pink">
                      <Timer className="w-3 h-3" />
                      ETA {formatDuration(loop.eta)}
                    </span>
                  )}
                  <span className={`font-bold px-2 py-0.5 rounded border ${
                    loop.progress >= 100 ? 'text-cyber-green bg-cyber-green/5 border-cyber-green/10' :
                    loop.progress > 66 ? 'text-cyber-cyan bg-cyber-cyan/5 border-cyber-cyan/10' :
                    'text-cyber-yellow bg-cyber-yellow/5 border-cyber-yellow/10'
                  }`}>
                    {loop.progress}%
                  </span>
                </div>
              </div>

              {/* Progress Line */}
              <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden mb-4 border border-slate-950 relative">
                <motion.div 
                  className={`h-full bg-gradient-to-r ${agent.color}`}
                  initial={{ width: 0 }}
                  animate={{ width: `${loop.progress}%` }}
                  transition={{ duration: 0.6, ease: [0.43, 0.13, 0.23, 0.96] }}
                  style={{ filter: 'drop-shadow(0 0 4px rgba(6, 182, 212, 0.4))' }}
                />
                {/* Pulse dot at leading edge */}
                {loop.progress < 100 && loop.progress > 0 && (
                  <motion.div
                    className="absolute top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-cyber-cyan"
                    style={{ left: `${loop.progress}%`, boxShadow: '0 0 6px 2px rgba(6,182,212,0.5)' }}
                    animate={{ opacity: [0.4, 1, 0.4] }}
                    transition={{ duration: 1.2, repeat: Infinity }}
                  />
                )}
              </div>

              {/* Steppers execution list */}
              <AnimatePresence mode="popLayout">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-slate-900">
                  {loop.steps.map((step, idx) => {
                    return (
                      <motion.div
                        layout
                        key={idx}
                        initial={{ opacity: 0.6, scale: 0.97 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.25 }}
                        className={`p-2.5 rounded-lg border text-left flex flex-col justify-between ${
                          step.status === 'completed'
                            ? 'bg-cyber-green/5 border-cyber-cyan/10 text-slate-300'
                            : step.status === 'running'
                              ? 'bg-cyber-cyan/10 border-cyber-cyan/30 text-white shadow-sm'
                              : 'bg-slate-900/30 border-transparent text-slate-600'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-1.5 mb-10">
                            <span className="text-[9px] font-mono font-bold text-slate-500">{t('active.step', { num: idx + 1 })}</span>
                            {step.status === 'running' && (
                              <motion.span
                                animate={{ rotate: 360 }}
                                transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
                              >
                                <CircleDot className="w-2.5 h-2.5 text-cyber-cyan" />
                              </motion.span>
                            )}
                            {step.status === 'completed' && (
                              <CheckCircle2 className="w-2.5 h-2.5 text-cyber-green" />
                            )}
                            {step.status === 'pending' && (
                              <Hourglass className="w-2.5 h-2.5 text-slate-600" />
                            )}
                          </div>
                          <h6 className="font-display font-medium text-[11px] leading-tight mb-2 truncate">
                            {step.title}
                          </h6>
                        </div>

                        <div className="flex items-center justify-between text-[8px] font-mono mt-2">
                          <span className={`uppercase font-bold flex items-center gap-1 ${
                            step.status === 'completed' ? 'text-cyber-green' :
                            step.status === 'running' ? 'text-cyber-pink' : 'text-slate-600'
                          }`}>
                            {step.status === 'running' && (
                              <motion.span className="w-1 h-1 bg-cyber-pink rounded-full" animate={{ opacity: [1, 0.2, 1] }} transition={{ duration: 1, repeat: Infinity }} />
                            )}
                            {step.status}
                          </span>
                          {step.time && <span className="text-slate-500">{step.time}</span>}
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </div>
  );
}
