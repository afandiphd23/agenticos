/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Terminal, Send, Sliders,
  Lightbulb, RefreshCw, ArrowRight, ShieldAlert, Link2, Copy, Check, Share2
} from 'lucide-react';
import { AreaChart, Area, ResponsiveContainer } from 'recharts';
import { Agent, Connection } from '../types';
import { useT } from '../i18n/useTranslation';
import { hermesClient } from '../hermes';

interface AgentWorkspaceProps {
  agent: Agent;
  onUpdateStatus: (status: Agent['status']) => void;
  onTriggerTaskCountInc: () => void;
  agents: Agent[];
  connections: Connection[];
  onSelectAgent: (agentId: string) => void;
}

export default function AgentWorkspace({ 
  agent, 
  onUpdateStatus, 
  onTriggerTaskCountInc,
  agents,
  connections,
  onSelectAgent
}: AgentWorkspaceProps) {
  const { t } = useT();
  const [temperature, setTemperature] = useState(0.4);
  const [maxTokens, setMaxTokens] = useState(4096);
  const [promptInput, setPromptInput] = useState('');
  const [chainMode, setChainMode] = useState(false);
  const [messages, setMessages] = useState<{ role: 'user' | 'model'; content: string; timestamp: string; agentId?: string; model?: string; latency?: number }[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const handleCopy = async (text: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 2000);
    } catch { }
  };

  // Generate dynamic task execution velocity over the last hour (12 data points representing 5 min intervals)
  const [velocityData, setVelocityData] = useState<{ name: string; velocity: number }[]>([]);

  useEffect(() => {
    // Generate deterministic values based on agent id to give each a unique baseline
    const seed = agent.id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const baseline = (seed % 10) + 5; // average tasks per hour (between 5 and 14)
    
    const data = Array.from({ length: 12 }, (_, i) => {
      const timeLabel = `${55 - i * 5}m ago`;
      // Create a nice wave-form with some variation
      const multiplier = Math.sin((i + seed) * 0.7) * 0.3 + 1.0;
      const val = Math.max(1, Math.round(baseline * multiplier));
      return {
        name: i === 11 ? 'Now' : timeLabel,
        velocity: val,
      };
    });
    
    setVelocityData(data);
  }, [agent.id]);

  // Auto scroll down chats
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const handleSendPrompt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptInput.trim() || isTyping) return;

    const userMsg = promptInput;
    const timeString = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setMessages(prev => [...prev, { role: 'user', content: userMsg, timestamp: timeString }]);
    setPromptInput('');
    setIsTyping(true);
    onUpdateStatus('running');

    const completeResponse = (content: string, extra?: { agentId?: string; model?: string; latency?: number }) => {
      setMessages(prev => [...prev, { 
        role: 'model', 
        content, 
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        ...extra,
      }]);
      setIsTyping(false);
      onUpdateStatus('idle');
      onTriggerTaskCountInc();
      setVelocityData(prev => {
        if (prev.length === 0) return prev;
        const next = [...prev];
        const lastIdx = next.length - 1;
        next[lastIdx] = {
          ...next[lastIdx],
          velocity: next[lastIdx].velocity + 1
        };
        return next;
      });
    };

    if (chainMode) {
      hermesClient.dispatchChain({
        agentId: agent.id,
        prompt: userMsg,
        temperature,
        maxTokens,
        systemPrompt: agent.systemPrompt,
      }).then(response => {
        if (response.chain && response.chain.length > 0) {
          response.chain.forEach((link, idx) => {
            setTimeout(() => {
              setMessages(prev => [...prev, {
                role: 'model',
                content: link.content,
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
                agentId: link.agentId,
                model: link.model,
                latency: link.latency,
              }]);
              if (idx === response.chain.length - 1) {
                setIsTyping(false);
                onUpdateStatus('idle');
                onTriggerTaskCountInc();
              }
            }, idx * 200);
          });
        } else {
          completeResponse('Chain returned no responses.');
        }
      }).catch(err => {
        const fallback = `[Chain Dispatch to ${agent.name}]\n\nProcessed directive: "${userMsg}"\n\n[Error: ${err.message}]`;
        completeResponse(fallback);
      });
    } else {
      hermesClient.dispatch({
        agentId: agent.id,
        prompt: userMsg,
        temperature,
        maxTokens,
        systemPrompt: agent.systemPrompt,
      }).then(response => {
        completeResponse(response.content, { agentId: response.agentId, model: response.model, latency: response.latency });
      }).catch(err => {
        const fallback = `[Dispatch to ${agent.name}]\n\nProcessed directive: "${userMsg}"\nTemperature: ${temperature}\nMax Tokens: ${maxTokens}\n\n[Error: ${err.message}]`;
        completeResponse(fallback);
      });
    }
  };

  const clearConversation = () => {
    setMessages([]);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 h-full w-full overflow-hidden">
      {/* Left panel - Parameters and model spec */}
      <div className="xl:col-span-4 flex flex-col gap-3 h-full overflow-y-auto">
        {/* Spec Card */}
        <div className="p-4 bg-cyber-panel/30 border border-slate-800 rounded-xl">
          <div className="flex items-center gap-3 mb-4">
            <div className={`w-10 h-10 rounded-lg bg-gradient-to-tr ${agent.color} flex items-center justify-center font-display text-white font-bold text-base shadow-lg`}>
              {agent.avatar}
            </div>
            <div>
              <h4 className="font-display font-semibold text-white leading-normal">{agent.name}</h4>
              <span className="text-[10px] bg-cyber-cyan/10 border border-cyber-cyan/30 text-cyber-cyan px-2 py-0.5 rounded font-mono uppercase">
                {agent.model}
              </span>
            </div>
          </div>

          <div className="space-y-2 border-t border-slate-900 pt-3 text-xs font-mono">
            <div className="flex justify-between">
              <span className="text-slate-500">{t('workspace.coreSpecialty')}</span>
              <span className="text-slate-300 font-medium truncate text-right max-w-[160px]">{agent.role}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">{t('workspace.integrityHealth')}</span>
              <span className="text-cyber-green font-bold">{agent.health}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">{t('workspace.resourceLoad')}</span>
              <span className="text-slate-300">CPU {agent.cpu}%, RAM {agent.memory}</span>
            </div>
          </div>
        </div>

        {/* Hyper-Parameters card */}
        <div className="p-4 bg-cyber-panel/30 border border-slate-800 rounded-xl space-y-4">
          <div className="flex items-center justify-between border-b border-slate-900 pb-2">
            <span className="font-mono text-[10px] text-slate-500 uppercase tracking-widest font-bold">{t('workspace.modelParams')}</span>
            <Sliders className="w-3.5 h-3.5 text-slate-500" />
          </div>

          {/* Temperature slider */}
          <div className="space-y-1.5">
            <div className="flex justify-between font-mono text-xs">
              <span className="text-slate-400">{t('workspace.temperature')}</span>
              <span className="text-cyber-cyan font-bold">{temperature}</span>
            </div>
            <input 
              type="range" 
              min="0.0" 
              max="1.0" 
              step="0.05"
              value={temperature}
              onChange={(e) => setTemperature(parseFloat(e.target.value))}
              className="w-full accent-cyber-cyan h-1 bg-slate-900 rounded"
            />
          </div>

          {/* Max tokens slider */}
          <div className="space-y-1.5">
            <div className="flex justify-between font-mono text-xs">
              <span className="text-slate-400">{t('workspace.maxTokens')}</span>
              <span className="text-cyber-pink font-bold">{maxTokens}</span>
            </div>
            <input 
              type="range" 
              min="1024" 
              max="8192" 
              step="1024"
              value={maxTokens}
              onChange={(e) => setMaxTokens(parseInt(e.target.value))}
              className="w-full accent-cyber-pink h-1 bg-slate-900 rounded"
            />
          </div>

          {/* System prompt instruction show */}
          <div className="space-y-1">
            <span className="text-[10px] font-mono uppercase text-slate-500 block">{t('workspace.systemPrompt')}</span>
            <div className="p-2.5 bg-slate-950/80 rounded border border-slate-850 text-[10px] font-mono text-slate-400 max-h-36 overflow-y-auto leading-relaxed">
              {agent.systemPrompt}
            </div>
          </div>

          {/* Chain dispatch toggle */}
          <div className="flex items-center justify-between p-2.5 bg-slate-950/60 rounded-lg border border-slate-800">
            <div className="flex items-center gap-2">
              <Share2 className={`w-3.5 h-3.5 ${chainMode ? 'text-cyber-cyan' : 'text-slate-500'}`} />
              <span className="text-[10px] font-mono text-slate-400">Chain Dispatch</span>
            </div>
            <button
              onClick={() => setChainMode(!chainMode)}
              className={`relative w-9 h-5 rounded-full transition-colors ${chainMode ? 'bg-cyber-cyan' : 'bg-slate-800'}`}
            >
              <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${chainMode ? 'translate-x-4' : ''}`} />
            </button>
          </div>
          {chainMode && (
            <p className="text-[9px] font-mono text-cyber-cyan/60 -mt-1 text-center">
              Dispatch will chain through connected downstream agents
            </p>
          )}
        </div>

        {/* Dynamic Dependency Pipelines & Flow Map */}
        <div className="p-4 bg-cyber-panel/30 border border-slate-800 rounded-xl space-y-3.5">
          <div className="flex items-center justify-between border-b border-slate-900 pb-2">
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-cyber-cyan animate-pulse"></span>
              <span className="font-mono text-[10px] text-slate-400 uppercase tracking-widest font-bold">{t('workspace.networkPipelines')}</span>
            </div>
            <Link2 className="w-3.5 h-3.5 text-slate-500" />
          </div>

          {/* Micro Flow Visualizer Map */}
          <div className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-900/85 relative overflow-hidden">
            <div className="text-[8px] font-mono text-slate-500 uppercase tracking-wider mb-2 text-center">
              {t('workspace.streamMap')}
            </div>

            <div className="flex items-center justify-between gap-1 relative py-1">
              
              {/* Upstream bubble or placeholder */}
              <div className="flex-1 flex flex-col items-center gap-1">
                {connections.filter(conn => conn.to === agent.id).length > 0 ? (
                  <div className="flex flex-col gap-1 items-center">
                    {connections.filter(conn => conn.to === agent.id).slice(0, 2).map(conn => {
                      const fromNode = agents.find(a => a.id === conn.from);
                      if (!fromNode) return null;
                      return (
                        <div 
                          key={fromNode.id}
                          onClick={() => onSelectAgent(fromNode.id)}
                          title={`Upstream blocker: ${fromNode.name} (${fromNode.status})`}
                          className={`w-7 h-7 rounded-lg bg-slate-900 border ${fromNode.status === 'failed' ? 'border-rose-500 animate-pulse' : 'border-slate-800 hover:border-cyber-cyan'} flex items-center justify-center font-mono text-[9px] text-slate-300 font-bold cursor-pointer transition`}
                        >
                          {fromNode.avatar}
                        </div>
                      );
                    })}
                    {connections.filter(conn => conn.to === agent.id).length > 2 && (
                      <span className="text-[8px] font-mono text-slate-500">{t('workspace.more', { count: connections.filter(conn => conn.to === agent.id).length - 2 })}</span>
                    )}
                  </div>
                ) : (
                  <div className="w-7 h-7 rounded-lg bg-slate-900/30 border border-slate-900 border-dashed flex items-center justify-center font-mono text-[8.5px] text-slate-600">
                    {t('workspace.N_A')}
                  </div>
                )}
                <span className="text-[7.5px] font-mono text-slate-500 mt-0.5 tracking-tight uppercase leading-none text-center">{t('workspace.inbound')}</span>
              </div>

              {/* Streaming dynamic Arrow indicators linking left column to middle */}
              <div className="flex-1 flex items-center justify-center min-w-[20px]">
                <div className="relative w-full flex items-center justify-center">
                  <div className="w-full h-0.5 bg-slate-800 rounded relative">
                    {connections.filter(conn => conn.to === agent.id).length > 0 && (
                      <motion.div 
                        animate={{ x: [-12, 12] }} 
                        transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
                        className={`absolute w-1.5 h-1.5 rounded-full top-[-2px] ${
                          connections.filter(conn => conn.to === agent.id).some(c => {
                            const found = agents.find(a => a.id === c.from);
                            return found && found.status === 'failed';
                          }) ? 'bg-rose-500' : 'bg-cyber-cyan'
                        }`} 
                      />
                    )}
                  </div>
                  <ArrowRight className="w-3 h-3 text-slate-700 absolute right-[-4px]" />
                </div>
              </div>

              {/* Central selected node target bubble */}
              <div className="flex-1 flex flex-col items-center">
                <div className={`w-9 h-9 rounded-xl bg-gradient-to-tr ${agent.color} p-[1.5px] shadow-lg animate-pulse`}>
                  <div className="w-full h-full rounded-[10px] bg-slate-950 flex items-center justify-center font-display text-white font-black text-xs">
                    {agent.avatar}
                  </div>
                </div>
                <span className="text-[8px] font-display font-medium text-white truncate max-w-[50px] mt-1.5 leading-none">{agent.name}</span>
              </div>

              {/* Streaming dynamic Arrow indicators linking middle to right column */}
              <div className="flex-1 flex items-center justify-center min-w-[20px]">
                <div className="relative w-full flex items-center justify-center">
                  <div className="w-full h-0.5 bg-slate-800 rounded relative">
                    {connections.filter(conn => conn.from === agent.id).length > 0 && (
                      <motion.div 
                        animate={{ x: [-12, 12] }} 
                        transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
                        className={`absolute w-1.5 h-1.5 rounded-full top-[-2px] ${
                          agent.status === 'failed' ? 'bg-rose-500 animate-pulse' : 'bg-pink-500'
                        }`} 
                      />
                    )}
                  </div>
                  <ArrowRight className="w-3 h-3 text-slate-700 absolute right-[-4px]" />
                </div>
              </div>

              {/* Downstream bubble or placeholder */}
              <div className="flex-1 flex flex-col items-center gap-1">
                {connections.filter(conn => conn.from === agent.id).length > 0 ? (
                  <div className="flex flex-col gap-1 items-center">
                    {connections.filter(conn => conn.from === agent.id).slice(0, 2).map(conn => {
                      const toNode = agents.find(a => a.id === conn.to);
                      if (!toNode) return null;
                      return (
                        <div 
                          key={toNode.id}
                          onClick={() => onSelectAgent(toNode.id)}
                          title={`Downstream client: ${toNode.name} (${toNode.status})`}
                          className={`w-7 h-7 rounded-lg bg-slate-900 border ${toNode.status === 'failed' ? 'border-rose-500 animate-pulse' : 'border-slate-800 hover:border-cyber-pink'} flex items-center justify-center font-mono text-[9px] text-slate-300 font-bold cursor-pointer transition`}
                        >
                          {toNode.avatar}
                        </div>
                      );
                    })}
                    {connections.filter(conn => conn.from === agent.id).length > 2 && (
                      <span className="text-[8px] font-mono text-slate-500">{t('workspace.more', { count: connections.filter(conn => conn.from === agent.id).length - 2 })}</span>
                    )}
                  </div>
                ) : (
                  <div className="w-7 h-7 rounded-lg bg-slate-900/30 border border-slate-900 border-dashed flex items-center justify-center font-mono text-[8.5px] text-slate-600">
                    {t('workspace.N_A')}
                  </div>
                )}
                <span className="text-[7.5px] font-mono text-slate-500 mt-0.5 tracking-tight uppercase leading-none text-center">{t('workspace.outbound')}</span>
              </div>

            </div>
          </div>

          {/* Expanded connection registries */}
          <div className="space-y-2.5 max-h-[190px] overflow-y-auto pr-0.5 scrollbar-thin text-[10.5px]">
            
            {/* INBOUND CONTROLLER: Blocking Us */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[9px] font-mono text-slate-500 uppercase tracking-wider mb-1">
                <span>{t('workspace.inboundInputs')}</span>
                {connections.filter(conn => conn.to === agent.id).map(c => agents.find(a => a.id === c.from)).some(x => x && x.status === 'failed') && (
                  <span className="text-rose-400 font-bold flex items-center gap-0.5 animate-pulse uppercase">
                    <ShieldAlert className="w-2.5 h-2.5 animate-bounce" /> {t('workspace.blocked')}
                  </span>
                )}
              </div>

              {connections.filter(conn => conn.to === agent.id).length > 0 ? (
                <div className="space-y-1">
                  {connections.filter(conn => conn.to === agent.id).map(conn => {
                    const upAgent = agents.find(a => a.id === conn.from);
                    if (!upAgent) return null;
                    const isFailing = upAgent.status === 'failed';
                    return (
                      <div 
                        key={upAgent.id}
                        onClick={() => onSelectAgent(upAgent.id)}
                        className={`p-2 rounded-lg bg-slate-950/40 border text-slate-300 cursor-pointer hover:bg-slate-900/30 transition flex items-center justify-between ${
                          isFailing ? 'border-rose-500/50 bg-rose-500/5' : 'border-slate-900'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className={`w-5.5 h-5.5 rounded bg-gradient-to-tr ${upAgent.color} flex items-center justify-center text-[9px] font-black text-white shrink-0 shadow`}>
                            {upAgent.avatar}
                          </div>
                          <div className="min-w-0 text-left">
                            <div className="font-semibold text-slate-200 truncate leading-none">{upAgent.name}</div>
                            <span className="text-[8px] font-mono text-slate-500 leading-none mt-0.5 block truncate">
                              {conn.label || t('workspace.spawnsInput')}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`text-[8.5px] font-bold font-mono px-1 py-0.5 rounded leading-none ${
                            isFailing ? 'bg-rose-950/60 text-rose-400 border border-rose-800/40' : 'bg-slate-900 text-slate-500'
                          }`}>
                            {upAgent.status.toUpperCase()}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[10px] text-slate-500 italic bg-slate-950/30 p-2 rounded-lg border border-slate-950 text-center">
                  {t('workspace.noUpstream')}
                </p>
              )}
            </div>

            {/* OUTBOUND TARGETS: Blocked By Us */}
            <div className="space-y-1.5 pt-1 border-t border-slate-900/40">
              <div className="flex items-center justify-between text-[9px] font-mono text-slate-500 uppercase tracking-wider mb-1">
                <span>{t('workspace.targetsBlocked')}</span>
                {agent.status === 'failed' && connections.filter(conn => conn.from === agent.id).length > 0 && (
                  <span className="text-rose-400 font-bold flex items-center gap-0.5 animate-pulse uppercase">
                    <ShieldAlert className="w-2.5 h-2.5" /> {t('workspace.cascadingHalt')}
                  </span>
                )}
              </div>

              {connections.filter(conn => conn.from === agent.id).length > 0 ? (
                <div className="space-y-1">
                  {connections.filter(conn => conn.from === agent.id).map(conn => {
                    const downAgent = agents.find(a => a.id === conn.to);
                    if (!downAgent) return null;
                    const isFailing = downAgent.status === 'failed';
                    return (
                      <div 
                        key={downAgent.id}
                        onClick={() => onSelectAgent(downAgent.id)}
                        className={`p-2 rounded-lg bg-slate-950/40 border border-slate-900 text-slate-300 cursor-pointer hover:bg-slate-900/30 transition flex items-center justify-between ${
                          agent.status === 'failed' ? 'border-rose-900/40 bg-rose-500/[0.01]' : 'border-slate-900'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className={`w-5.5 h-5.5 rounded bg-gradient-to-tr ${downAgent.color} flex items-center justify-center text-[9px] font-black text-white shrink-0 shadow`}>
                            {downAgent.avatar}
                          </div>
                          <div className="min-w-0 text-left">
                            <div className="font-semibold text-slate-200 truncate leading-none">{downAgent.name}</div>
                            <span className="text-[8px] font-mono text-slate-500 leading-none mt-0.5 block truncate">
                              {conn.label || t('workspace.consumesOutput')}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[8.5px] font-bold font-mono px-1 py-0.5 rounded bg-slate-900 text-slate-500 leading-none font-heavy">
                            {downAgent.status.toUpperCase()}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[10px] text-slate-500 italic bg-slate-950/30 p-2 rounded-lg border border-slate-950 text-center">
                  {t('workspace.terminalNode')}
                </p>
              )}
            </div>

          </div>
        </div>
      </div>

      {/* Right panel - Main Interactive Console */}
      <div className="xl:col-span-8 flex flex-col bg-slate-950 border border-slate-800 rounded-xl overflow-hidden h-full">
        {/* Terminal toolbar header */}
        <div className="p-3 border-b border-slate-800 bg-cyber-side/80 flex items-center justify-between">
          <div className="flex items-center gap-2 shrink-0">
            <Terminal className="w-4 h-4 text-cyber-cyan" />
            <span className="font-mono text-xs text-slate-300">
              {t('workspace.constructTest', { name: agent.name })}
            </span>
          </div>

          {/* Mini Sparkline Chart representing execution velocity */}
          <div className="hidden sm:flex items-center gap-2.5 mx-4 overflow-hidden max-w-[180px]">
            <div className="flex flex-col text-right font-mono text-[9px] shrink-0">
              <span className="text-slate-500 uppercase tracking-wider leading-none">{t('workspace.taskVelocity')}</span>
              <span className="text-cyan-400 font-bold mt-0.5">
                {velocityData.length > 0 ? velocityData[velocityData.length - 1].velocity : 0} <span className="text-slate-500 font-normal">{t('workspace.tPerH')}</span>
              </span>
            </div>
            <div className="w-20 h-6 shrink-0 opacity-85">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={velocityData} margin={{ top: 1, right: 1, left: 1, bottom: 1 }}>
                  <defs>
                    <linearGradient id="velocityGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="#06b6d4" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <Area 
                    type="monotone" 
                    dataKey="velocity" 
                    stroke="#06b6d4" 
                    strokeWidth={1.5} 
                    fillOpacity={1} 
                    fill="url(#velocityGradient)" 
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <button
            onClick={clearConversation}
            className="text-[10px] hover:text-white font-mono text-slate-500 flex items-center gap-1 transition shrink-0"
          >
            <RefreshCw className="w-3 h-3" />
            {t('workspace.clearTerminal')}
          </button>
        </div>

        {/* Real logs stream and chats combined */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 font-mono text-xs bg-[#050811] scrollbar-thin">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-slate-500 py-16 space-y-3">
              <div className="w-10 h-10 rounded-full bg-slate-900 border border-slate-850 flex items-center justify-center text-slate-600 animate-pulse">
                <Lightbulb className="w-5 h-5 text-cyber-cyan" />
              </div>
              <div className="text-center">
                <p className="text-slate-300 text-xs font-semibold mb-1">{t('workspace.sandboxTitle')}</p>
                <p className="max-w-md text-[11px] text-slate-500 leading-normal">
                  {t('workspace.sandboxDesc')}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((msg, idx) => (
                <div 
                  key={idx}
                  className={`p-3 rounded-xl border flex flex-col space-y-1 max-w-[85%] group ${
                    msg.role === 'user'
                      ? 'bg-slate-900/60 border-slate-800 ml-auto text-right text-slate-300'
                      : 'bg-cyber-panel/30 border-slate-850 mr-auto text-left text-cyber-cyan'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[8px] text-slate-500 uppercase tracking-widest font-bold">
                      {msg.role === 'user'
                        ? t('workspace.operatorCmd')
                        : `${msg.agentId || agent.name} • ${msg.model || 'ai'}${msg.latency ? ` • ${msg.latency}ms` : ''}`
                      } • {msg.timestamp}
                    </span>
                    <button
                      onClick={() => handleCopy(msg.content, idx)}
                      className="opacity-0 group-hover:opacity-100 transition text-slate-500 hover:text-white p-0.5"
                      title="Copy"
                    >
                      {copiedIdx === idx ? <Check className="w-3 h-3 text-cyber-green" /> : <Copy className="w-3 h-3" />}
                    </button>
                  </div>
                  <p className="leading-relaxed whitespace-pre-wrap text-[11px] font-sans font-normal text-slate-200">
                    {msg.content}
                  </p>
                </div>
              ))}
            </div>
          )}

          {isTyping && (
            <div className="flex items-center gap-2 text-cyber-cyan px-3 py-1.5 bg-cyber-cyan/5 border border-cyber-cyan/10 rounded w-fit animate-pulse">
              <span className="w-1.5 h-1.5 bg-cyber-cyan rounded-full animate-ping" />
              <span className="text-[10px]">{t('workspace.reasoningChain')}</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Console command input block */}
        <form onSubmit={handleSendPrompt} className="p-3 bg-cyber-side/80 border-t border-slate-800 flex items-center gap-2">
          <input 
            type="text" 
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
            disabled={isTyping}
            placeholder={t('workspace.dispatchPlaceholder', { name: agent.name })}
            className="flex-1 bg-slate-900 border border-slate-800 hover:border-slate-700/60 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyber-cyan/50 font-mono disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={isTyping}
            className="bg-cyber-cyan hover:bg-cyber-teal disabled:bg-slate-800 text-slate-950 font-display font-black text-xs h-9 px-4 rounded-lg flex items-center justify-center gap-1.5 transition shrink-0"
          >
            <Send className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>{t('workspace.dispatch')}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
