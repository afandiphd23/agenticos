/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Play, Pause, RefreshCw, Database, 
  Terminal, ShieldAlert, HelpCircle,
  CheckCircle2, AlertCircle, ZoomIn, ZoomOut
} from 'lucide-react';
import { Agent, Connection } from '../types';
import { useT } from '../i18n/useTranslation';

interface OrgChartProps {
  agents: Agent[];
  connections: Connection[];
  selectedAgentId: string | null;
  onSelectAgent: (agentId: string | null) => void;
  onUpdateAgentStatus: (agentId: string, status: Agent['status']) => void;
}

export default function OrgChart({
  agents,
  connections,
  selectedAgentId,
  onSelectAgent,
  onUpdateAgentStatus
}: OrgChartProps) {
  const { t } = useT();
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);
  
  // Store node positions to draw SVG paths
  const [nodePositions, setNodePositions] = useState<Record<string, { x: number; y: number; w: number; h: number }>>({});

  // Helper definition of columns/levels to position nodes
  // Level 0: Master Planner
  // Level 1: Core Reasoning — Claude, Gemini, Reasonix
  // Level 2: Specialists — OpenClair, Codex, Hermes, Antigravity, OpenCode, Open Design, Cortex, Echo
  // Level 3: Infrastructure & Outputs — Free Claude, Nexus, Sentry, Forge, Loom, Pulse, Hive
  // Level 4: Deep QA — Mirage
  const levels: Record<string, number> = {
    'master-planner': 0,
    'claude': 1,
    'gemini': 1,
    'reasonix': 1,
    'openclair': 2,
    'codex': 2,
    'hermes': 2,
    'antigravity': 2,
    'opencode': 2,
    'open-design': 2,
    'cortex': 2,
    'echo': 2,
    'makmal': 2,
    'freeclaude': 3,
    'nexus': 3,
    'sentry': 3,
    'forge': 3,
    'loom': 3,
    'pulse': 3,
    'hive': 3,
    'mirage': 4
  };

  const getAgentById = (id: string) => agents.find(a => a.id === id);

  // Measure positions of node elements to draw connection lines
  const updatePositions = () => {
    if (!containerRef.current) return;
    const containerRect = containerRef.current.getBoundingClientRect();
    const newPositions: Record<string, { x: number; y: number; w: number; h: number }> = {};

    agents.forEach(agent => {
      const el = document.getElementById(`node-${agent.id}`);
      if (el) {
        const rect = el.getBoundingClientRect();
        newPositions[agent.id] = {
          x: (rect.left - containerRect.left - panOffset.x) / zoomLevel,
          y: (rect.top - containerRect.top - panOffset.y) / zoomLevel,
          w: rect.width / zoomLevel,
          h: rect.height / zoomLevel
        };
      }
    });

    setNodePositions(newPositions);
  };

  useEffect(() => {
    // Update after layout render
    const timer = setTimeout(updatePositions, 100);
    window.addEventListener('resize', updatePositions);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', updatePositions);
    };
  }, [agents, zoomLevel, panOffset]);

  // Drag handling for pan
  const handleMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('.node-card')) return; // ignore if clicking a card
    setIsDragging(true);
    setDragStart({ x: e.clientX - panOffset.x, y: e.clientY - panOffset.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPanOffset({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const resetCanvas = () => {
    setZoomLevel(1);
    setPanOffset({ x: 0, y: 0 });
  };

  // Render SVG Paths
  const renderPaths = () => {
    return connections.map((conn, idx) => {
      const fromNode = nodePositions[conn.from];
      const toNode = nodePositions[conn.to];
      if (!fromNode || !toNode) return null;

      // Calculate path coordinates matching node centers/ports
      const startX = fromNode.x + fromNode.w / 2;
      const startY = fromNode.y + fromNode.h;
      const endX = toNode.x + toNode.w / 2;
      const endY = toNode.y;

      // Draw a smooth bezier curve for hierarchy connection
      const controlY = startY + (endY - startY) * 0.5;
      const pathData = `M ${startX} ${startY} C ${startX} ${controlY}, ${endX} ${controlY}, ${endX} ${endY}`;

      const isActive = hoveredNode === conn.from || hoveredNode === conn.to || selectedAgentId === conn.from || selectedAgentId === conn.to;

      return (
        <g key={`conn-${idx}`}>
          {/* Background wider glow line */}
          <path
            d={pathData}
            fill="none"
            stroke={isActive ? 'rgba(6, 182, 212, 0.25)' : 'rgba(51, 65, 85, 0.1)'}
            strokeWidth={isActive ? 6 : 3}
            className="transition-all duration-300"
          />
          {/* Sharp direct line */}
          <path
            d={pathData}
            fill="none"
            stroke={isActive ? 'url(#active-neon-grad)' : 'rgba(148, 163, 184, 0.25)'}
            strokeWidth={isActive ? 2 : 1.5}
            strokeDasharray={isActive ? '5 5' : 'none'}
            className="transition-all duration-300"
          >
            {isActive && (
              <animate
                attributeName="stroke-dashoffset"
                values="50;0"
                dur="2s"
                repeatCount="indefinite"
              />
            )}
          </path>
          {/* Direction indicator arrow in the middle */}
          <circle
            cx={endX}
            cy={endY}
            r="3"
            fill={isActive ? '#06b6d4' : '#64748b'}
            className="transition-all duration-300"
          />
        </g>
      );
    });
  };

  // Inspect selected agent details helper
  const inspectedAgent = agents.find(a => a.id === selectedAgentId) || agents[0];

  return (
    <div className="flex flex-col h-full w-full bg-cyber-panel/40 rounded-xl border border-slate-800 overflow-hidden circuit-grid">
      {/* Top controls and status strip */}
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3 bg-cyber-side/80 backdrop-blur-md z-10">
        <div className="flex items-center gap-2">
          <div className="w-1.5 h-3 bg-cyber-cyan rounded-full animate-pulse" />
          <span className="font-display text-sm font-semibold tracking-wider text-slate-300">{t('org.title')}</span>
          <span className="text-[10px] bg-cyber-cyan/10 border border-cyber-cyan/30 text-cyber-cyan px-2 py-0.5 rounded font-mono">
            {t('org.agentsOnline', { count: agents.length })}
          </span>
        </div>

        {/* View Controls */}
        <div className="flex items-center gap-1 bg-cyber-panel/80 p-1 rounded-lg border border-slate-800">
          <button 
            onClick={() => setZoomLevel(prev => Math.min(prev + 0.1, 1.5))}
            className="p-1 px-2 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition"
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button 
            onClick={() => setZoomLevel(prev => Math.max(prev - 0.1, 0.6))}
            className="p-1 px-2 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition"
            title="Zoom Out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[10px] font-mono text-slate-500 px-1">
            {Math.round(zoomLevel * 100)}%
          </span>
          <button 
            onClick={resetCanvas}
            className="p-1 text-[10px] font-mono text-slate-400 hover:text-white px-2 rounded hover:bg-slate-800 transition ml-1 border-l border-slate-800"
            title="Reset Grid"
          >
            {t('org.reset')}
          </button>
        </div>
      </div>

      <div className="flex flex-1 relative overflow-hidden">
        {/* Main interactive diagram workspace */}
        <div 
          ref={containerRef}
          className={`flex-1 relative overflow-hidden select-none outline-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          {/* Dynamic Floating SVG paths layer */}
          <svg 
            className="absolute top-0 left-0 w-full h-full pointer-events-none z-0"
            style={{
              transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoomLevel})`,
              transformOrigin: '0 0'
            }}
          >
            <defs>
              <linearGradient id="active-neon-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#06b6d4" />
                <stop offset="50%" stopColor="#8b5cf6" />
                <stop offset="100%" stopColor="#ec4899" />
              </linearGradient>
            </defs>
            {renderPaths()}
          </svg>

          {/* Interactive Nodes Layer grouped by hierarchy levels */}
          <div 
            className="absolute top-0 left-0 w-full h-full z-10 pointer-events-none flex flex-col justify-start py-8 gap-y-16"
            style={{
              transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoomLevel})`,
              transformOrigin: '0 0'
            }}
          >
            {/* Level 0: Master Planners */}
            <div className="flex justify-center w-full gap-8 pointer-events-auto">
              {agents.filter(a => levels[a.id] === 0).map(agent => (
                <NodeCard 
                  key={agent.id}
                  agent={agent}
                  isSelected={selectedAgentId === agent.id}
                  isHovered={hoveredNode === agent.id}
                  onHover={setHoveredNode}
                  onClick={() => onSelectAgent(agent.id)}
                />
              ))}
            </div>

            {/* Level 1: Core Reasoning */}
            <div className="flex justify-center w-full gap-16 pointer-events-auto">
              {agents.filter(a => levels[a.id] === 1).map(agent => (
                <NodeCard 
                  key={agent.id}
                  agent={agent}
                  isSelected={selectedAgentId === agent.id}
                  isHovered={hoveredNode === agent.id}
                  onHover={setHoveredNode}
                  onClick={() => onSelectAgent(agent.id)}
                />
              ))}
            </div>

            {/* Level 2: Sub-agent executors */}
            <div className="flex justify-center w-full gap-4 md:gap-8 pointer-events-auto px-4">
              {agents.filter(a => levels[a.id] === 2).map(agent => (
                <NodeCard 
                  key={agent.id}
                  agent={agent}
                  isSelected={selectedAgentId === agent.id}
                  isHovered={hoveredNode === agent.id}
                  onHover={setHoveredNode}
                  onClick={() => onSelectAgent(agent.id)}
                />
              ))}
            </div>

            {/* Level 3: Infrastructure & Outputs */}
            <div className="flex justify-center w-full gap-4 md:gap-8 pointer-events-auto px-4">
              {agents.filter(a => levels[a.id] === 3).map(agent => (
                <NodeCard 
                  key={agent.id}
                  agent={agent}
                  isSelected={selectedAgentId === agent.id}
                  isHovered={hoveredNode === agent.id}
                  onHover={setHoveredNode}
                  onClick={() => onSelectAgent(agent.id)}
                />
              ))}
            </div>

            {/* Level 4: Deep QA */}
            <div className="flex justify-center w-full gap-8 pointer-events-auto">
              {agents.filter(a => levels[a.id] === 4).map(agent => (
                <NodeCard 
                  key={agent.id}
                  agent={agent}
                  isSelected={selectedAgentId === agent.id}
                  isHovered={hoveredNode === agent.id}
                  onHover={setHoveredNode}
                  onClick={() => onSelectAgent(agent.id)}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Floating instruction flag */}
        <div className="absolute bottom-3 left-3 bg-cyber-side/90 backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-800 text-[10px] text-slate-400 pointer-events-none flex items-center gap-1.5 z-20 font-mono">
          <HelpCircle className="w-3.5 h-3.5 text-cyber-cyan" />
          <span>{t('org.clickDragHint')}</span>
        </div>

        {/* Dynamic sliding Inspector Drawer on active Node (Inspected Agent details) */}
        <AnimatePresence>
          {selectedAgentId && inspectedAgent && (
            <motion.div
              initial={{ x: 320, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 320, opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 180 }}
              className="w-80 border-l border-slate-800 bg-cyber-side/95 backdrop-blur-md p-4 flex flex-col h-full pointer-events-auto relative z-20 overflow-y-auto"
            >
              {/* Header */}
              <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${
                    inspectedAgent.status === 'running' ? 'bg-cyber-green animate-pulse' :
                    inspectedAgent.status === 'failed' ? 'bg-red-500' :
                    inspectedAgent.status === 'paused' ? 'bg-cyber-yellow' : 'bg-slate-500'
                  }`} />
                  <span className="font-mono text-[10px] tracking-wider text-slate-400">{t('org.agentInspector')}</span>
                </div>
                <button 
                  onClick={() => onSelectAgent(null)}
                  className="text-slate-500 hover:text-white text-xs font-mono"
                >
                  {t('org.close')}
                </button>
              </div>

              {/* Identity Panel */}
              <div className="flex items-start gap-3 mb-6">
                <div className={`w-10 h-10 rounded-lg bg-gradient-to-tr ${inspectedAgent.color} flex items-center justify-center font-display text-white font-bold shadow-md`}>
                  {inspectedAgent.avatar}
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-display font-semibold text-white truncate text-base">{inspectedAgent.name}</h4>
                  <p className="text-xs text-cyber-cyan truncate font-mono">{inspectedAgent.role}</p>
                </div>
              </div>

              {/* Health and Status sliders */}
              <div className="space-y-4 mb-6 bg-cyber-bg/50 p-3 rounded-lg border border-slate-800/60">
                <div>
                  <div className="flex justify-between text-[11px] font-mono text-slate-400 mb-1">
                    <span>{t('org.agentIntegrity')}</span>
                    <span className={inspectedAgent.health > 80 ? 'text-cyber-green' : inspectedAgent.health > 50 ? 'text-cyber-yellow' : 'text-red-500'}>
                      {inspectedAgent.health}%
                    </span>
                  </div>
                  <div className="w-full bg-slate-900 h-1.5 rounded-full overflow-hidden">
                    <div 
                      className={`h-full rounded-full ${
                        inspectedAgent.health > 80 ? 'bg-cyber-green' : inspectedAgent.health > 50 ? 'bg-cyber-yellow' : 'bg-red-500'
                      }`}
                      style={{ width: `${inspectedAgent.health}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                  <div className="bg-slate-950/40 p-2 rounded">
                    <span className="block text-[9px] text-slate-500 mb-0.5">{t('org.cpuAlloc')}</span>
                    <span className="text-slate-300 font-medium">{inspectedAgent.cpu}%</span>
                  </div>
                  <div className="bg-slate-950/40 p-2 rounded">
                    <span className="block text-[9px] text-slate-500 mb-0.5">{t('org.memoryLoad')}</span>
                    <span className="text-slate-300 font-medium">{inspectedAgent.memory}</span>
                  </div>
                </div>
              </div>

              {/* Model Specifications */}
              <div className="space-y-3 mb-6">
                <h5 className="font-mono text-[10px] text-slate-500 uppercase tracking-widest">{t('org.modelMeta')}</h5>
                <div className="bg-slate-950/40 p-2.5 rounded-lg border border-slate-800 text-xs space-y-2">
                  <div className="flex justify-between font-mono">
                    <span className="text-slate-400">{t('org.modelEngine')}</span>
                    <span className="text-cyber-cyan font-bold">{inspectedAgent.model}</span>
                  </div>
                  <div className="flex justify-between font-mono text-[11px]">
                    <span className="text-slate-400">{t('org.totalRunLoops')}</span>
                    <span className="text-slate-300">{inspectedAgent.tasksCount} runs</span>
                  </div>
                  <div className="flex justify-between font-mono text-[11px]">
                    <span className="text-slate-400">{t('org.accumulatedBill')}</span>
                    <span className="text-cyber-pink font-semibold">${inspectedAgent.cost.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              {/* System Instruction Prompt */}
              <div className="flex-1 flex flex-col min-h-0 space-y-2 mb-6">
                <div className="flex justify-between items-center">
                  <h5 className="font-mono text-[10px] text-slate-500 uppercase tracking-widest">{t('org.systemInstructions')}</h5>
                  <span className="text-[9px] text-cyber-cyan bg-cyber-cyan/10 px-1.5 rounded uppercase font-mono">{t('org.editable')}</span>
                </div>
                <div className="flex-1 overflow-y-auto bg-slate-950 text-[11px] font-mono text-slate-400 p-3 rounded-lg border border-slate-800/80 leading-relaxed max-h-48 whitespace-pre-wrap outline-none focus:border-cyber-cyan/40 focus:ring-1 focus:ring-cyber-cyan/10">
                  {inspectedAgent.systemPrompt}
                </div>
              </div>

              {/* Active Operator controls */}
              <div className="space-y-2 mt-auto pt-4 border-t border-slate-800">
                <h5 className="font-mono text-[10px] text-slate-500 uppercase tracking-widest mb-1">{t('org.stateOverride')}</h5>
                
                <div className="grid grid-cols-2 gap-2">
                  {inspectedAgent.status !== 'running' ? (
                    <button
                      onClick={() => onUpdateAgentStatus(inspectedAgent.id, 'running')}
                      className="flex items-center justify-center gap-1.5 bg-cyber-cyan text-slate-950 hover:bg-cyber-teal font-display font-bold text-xs py-2 rounded-lg transition"
                    >
                      <Play className="w-3 h-3 fill-slate-950" />
                      <span>{t('org.resume')}</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => onUpdateAgentStatus(inspectedAgent.id, 'paused')}
                      className="flex items-center justify-center gap-1.5 bg-slate-800 text-slate-200 hover:bg-slate-700 font-display font-bold text-xs py-2 rounded-lg transition border border-slate-750"
                    >
                      <Pause className="w-3 h-3 text-slate-300" />
                      <span>{t('org.pause')}</span>
                    </button>
                  )}

                  <button
                    onClick={() => onUpdateAgentStatus(inspectedAgent.id, 'idle')}
                    className="flex items-center justify-center gap-1.5 bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800 font-display font-medium text-xs py-2 rounded-lg transition border border-slate-800"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>{t('org.resetState')}</span>
                  </button>
                </div>
                
                <button
                  onClick={() => onUpdateAgentStatus(inspectedAgent.id, 'failed')}
                  className="w-full mt-1 flex items-center justify-center gap-1 bg-red-950/20 text-red-400 hover:bg-red-950/40 border border-red-900/30 font-display font-medium text-[11px] py-1.5 rounded-lg transition"
                >
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{t('org.forceError')}</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

// Styled standalone Node Card component used in the dynamic tree diagram
interface NodeCardProps {
  key?: string;
  agent: Agent;
  isSelected: boolean;
  isHovered: boolean;
  onHover: (id: string | null) => void;
  onClick: () => void;
}

function NodeCard({ agent, isSelected, isHovered, onHover, onClick }: NodeCardProps) {
  const { t } = useT();
  const getStatusIcon = () => {
    switch (agent.status) {
      case 'running':
        return <Terminal className="w-3 h-3 text-cyber-green animate-pulse" />;
      case 'failed':
        return <ShieldAlert className="w-3 h-3 text-red-500" />;
      case 'paused':
        return <Pause className="w-3 h-3 text-cyber-yellow" />;
      case 'success':
        return <CheckCircle2 className="w-3 h-3 text-cyber-teal" />;
      default:
        return <Database className="w-3 h-3 text-slate-400" />;
    }
  };

  const getStatusColor = () => {
    switch (agent.status) {
      case 'running': return 'text-cyber-green';
      case 'failed': return 'text-red-500';
      case 'paused': return 'text-cyber-yellow';
      case 'success': return 'text-cyber-teal';
      default: return 'text-slate-400';
    }
  };

  return (
    <div
      id={`node-${agent.id}`}
      onMouseEnter={() => onHover(agent.id)}
      onMouseLeave={() => onHover(null)}
      onClick={onClick}
      className={`node-card cursor-pointer w-48 bg-slate-950/80 hover:bg-cyber-panel backdrop-blur px-3 py-2.5 rounded-lg border transition-all duration-300 relative ${
        isSelected 
        ? 'border-cyber-cyan ring-1 ring-cyber-cyan/30 glow-cyan translate-y-[-2px]' 
        : isHovered
          ? 'border-slate-500/80 shadow-md ring-1 ring-slate-800 translate-y-[-1px]'
          : 'border-slate-800'
      }`}
    >
      {/* Decorative connection nodes (visual pins) */}
      <div className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1 w-2 h-2 rounded-full bg-slate-800 border border-slate-700 pointer-events-none" />
      <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-1 w-2 h-2 rounded-full bg-slate-800 border border-slate-700 pointer-events-none" />

      <div className="flex items-center gap-2 mb-2">
        <div className={`w-7 h-7 rounded-md bg-gradient-to-tr ${agent.color} flex items-center justify-center font-display text-white font-bold text-xs shadow-inner`}>
          {agent.avatar}
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="font-display font-medium text-[12px] text-white truncate">{agent.name}</h4>
          <span className="block text-[8px] text-slate-500 truncate font-mono uppercase tracking-widest">{agent.model}</span>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-slate-900 pt-1.5 text-[10px] font-mono">
        <div className="flex items-center gap-1">
          {getStatusIcon()}
          <span className={`capitalize text-[9px] ${getStatusColor()}`}>{agent.status}</span>
        </div>
        <span className="text-slate-500 text-[9px]">{t('org.hlth')} <span className={agent.health > 80 ? 'text-cyber-teal' : 'text-cyber-yellow'}>{agent.health}%</span></span>
      </div>
    </div>
  );
}
