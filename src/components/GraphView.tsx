/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import * as d3 from 'd3';
import { 
  RefreshCw,
  Maximize2, ZoomIn, ZoomOut,
  Info, Activity, Settings2, GitBranch
} from 'lucide-react';
import { Agent, Connection } from '../types';
import { useT } from '../i18n/useTranslation';

interface GraphViewProps {
  agents: Agent[];
  connections: Connection[];
  selectedAgentId: string | null;
  onSelectAgent: (agentId: string | null) => void;
  onUpdateAgentStatus: (agentId: string, status: Agent['status']) => void;
}

interface NodeData extends d3.SimulationNodeDatum {
  id: string;
  name: string;
  agent: Agent;
}

interface LinkData extends d3.SimulationLinkDatum<NodeData> {
  source: string | NodeData;
  target: string | NodeData;
  label?: string;
  id: string;
}

export default function GraphView({
  agents,
  connections,
  selectedAgentId,
  onSelectAgent,
  onUpdateAgentStatus
}: GraphViewProps) {
  const { t } = useT();
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const simulationRef = useRef<d3.Simulation<NodeData, LinkData> | null>(null);

  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [chargeStrength, setChargeStrength] = useState<number>(-450);
  const [linkDistance, setLinkDistance] = useState<number>(140);
  const [gravityStrength, setGravityStrength] = useState<number>(0.08);

  const selectedAgent = agents.find(a => a.id === selectedAgentId) || null;

  // Track zoom transform state for manual control UI
  const [zoomScale, setZoomScale] = useState<number>(1);
  const zoomBehaviorRef = useRef<any>(null);

  useEffect(() => {
    if (!svgRef.current || !containerRef.current) return;

    const width = containerRef.current.clientWidth || 800;
    const height = containerRef.current.clientHeight || 550;

    // Build the nodes & links data structures
    const nodes: NodeData[] = agents.map(agent => ({
      id: agent.id,
      name: agent.name,
      agent: agent
    }));

    const links: LinkData[] = connections.map(conn => ({
      id: `${conn.from}-${conn.to}`,
      source: conn.from,
      target: conn.to,
      label: conn.label
    })).filter(link => {
      // Keep only links that point to existing nodes
      const sourceExists = agents.some(a => a.id === (typeof link.source === 'string' ? link.source : (link.source as any).id));
      const targetExists = agents.some(a => a.id === (typeof link.target === 'string' ? link.target : (link.target as any).id));
      return sourceExists && targetExists;
    });

    // Create D3 Force Simulation
    const simulation = d3.forceSimulation<NodeData>(nodes)
      .force('link', d3.forceLink<NodeData, LinkData>(links)
        .id(d => d.id)
        .distance(linkDistance)
      )
      .force('charge', d3.forceManyBody().strength(chargeStrength))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('x', d3.forceX(width / 2).strength(gravityStrength))
      .force('y', d3.forceY(height / 2).strength(gravityStrength))
      .force('collision', d3.forceCollide().radius(45));

    simulationRef.current = simulation;

    const svg = d3.select(svgRef.current);
    
    // Clear previous contents
    svg.selectAll('*').remove();

    // Add gradients and definitions for glowing lines/nodes
    const defs = svg.append('defs');

    // Grid pattern background
    const pattern = defs.append('pattern')
      .attr('id', 'graph-grid-pattern')
      .attr('width', 24)
      .attr('height', 24)
      .attr('patternUnits', 'userSpaceOnUse');
    
    pattern.append('circle')
      .attr('cx', 12)
      .attr('cy', 12)
      .attr('r', 1)
      .attr('fill', '#1e293b')
      .attr('opacity', 0.4);

    // Neon Gradients for nodes
    agents.forEach(agent => {
      const gradient = defs.append('linearGradient')
        .attr('id', `grad-${agent.id}`)
        .attr('x1', '0%')
        .attr('y1', '0%')
        .attr('x2', '100%')
        .attr('y2', '100%');

      // Parse colors from standard from/to colors
      let startColor = '#a855f7'; // fallback violet
      let endColor = '#06b6d4'; // fallback cyan
      if (agent.color.includes('from-')) {
        const matches = agent.color.match(/from-([a-z0-9-]+)\s+(?:via-[a-z0-9-]+\s+)?to-([a-z0-9-]+)/);
        if (matches && matches.length >= 3) {
          // Simplistic mapping of color classes to hex
          const colorMap: Record<string, string> = {
            'amber-500': '#f59e0b', 'amber-600': '#d97706', 'orange-500': '#f97316',
            'purple-600': '#9333ea', 'cyan-500': '#06b6d4', 'blue-500': '#3b82f6',
            'teal-400': '#2dd4bf', 'emerald-600': '#059669', 'pink-500': '#ec4899',
            'rose-500': '#f43f5e', 'violet-600': '#7c3aed', 'indigo-600': '#4f46e5',
            'cyan-400': '#22d3ee', 'slate-400': '#94a3b8'
          };
          startColor = colorMap[matches[1]] || '#a855f7';
          endColor = colorMap[matches[2]] || '#06b6d4';
        }
      }

      gradient.append('stop').attr('offset', '0%').attr('stop-color', startColor);
      gradient.append('stop').attr('offset', '100%').attr('stop-color', endColor);
    });

    // Custom gradient for connection links glow
    const linkGradient = defs.append('linearGradient')
      .attr('id', 'link-glow-grad')
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '100%')
      .attr('y2', '100%');
    linkGradient.append('stop').attr('offset', '0%').attr('stop-color', '#06b6d4').attr('stop-opacity', 0.8);
    linkGradient.append('stop').attr('offset', '50%').attr('stop-color', '#ec4899').attr('stop-opacity', 0.8);
    linkGradient.append('stop').attr('offset', '100%').attr('stop-color', '#8b5cf6').attr('stop-opacity', 0.8);

    // Filter for neon shadows
    const neonGlow = defs.append('filter')
      .attr('id', 'neon-glow-filter')
      .attr('x', '-20%')
      .attr('y', '-20%')
      .attr('width', '140%')
      .attr('height', '140%');
    
    neonGlow.append('feGaussianBlur')
      .attr('stdDeviation', '4')
      .attr('result', 'blur');
    
    const feMerge = neonGlow.append('feMerge');
    feMerge.append('feMergeNode').attr('in', 'blur');
    feMerge.append('feMergeNode').attr('in', 'SourceGraphic');

    // Add Grid Background layer in SVG
    svg.append('rect')
      .attr('width', '100%')
      .attr('height', '100%')
      .attr('fill', 'url(#graph-grid-pattern)');

    // Container group that supports zooming/panning
    const g = svg.append('g').attr('class', 'zoom-group');

    // Setup zoom/pan behavior
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.3, 3])
      .on('zoom', (event) => {
        g.attr('transform', event.transform);
        setZoomScale(event.transform.k);
      });
    
    zoomBehaviorRef.current = zoom;
    svg.call(zoom);

    // Draw connection links (Lines)
    const linkGroup = g.append('g').attr('class', 'links-layer');
    const link = linkGroup.selectAll('.agent-link')
      .data(links)
      .enter()
      .append('g')
      .attr('class', 'agent-link-group');

    // Thicker glow line background
    const linkGlow = link.append('path')
      .attr('class', 'link-glow')
      .attr('fill', 'none')
      .attr('stroke', '#1e293b')
      .attr('stroke-opacity', 0.4)
      .attr('stroke-width', 4);

    // Visual colored connector line
    const linkMain = link.append('path')
      .attr('class', 'link-line')
      .attr('fill', 'none')
      .attr('stroke', '#334155')
      .attr('stroke-width', 1.5)
      .attr('stroke-dasharray', d => d.label ? '4 4' : 'none');

    // Link labels (e.g. Delegates, spawns, etc.)
    const linkText = link.append('text')
      .attr('class', 'link-text')
      .attr('font-family', 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace')
      .attr('font-size', '8px')
      .attr('fill', '#64748b')
      .attr('text-anchor', 'middle')
      .attr('dy', -4)
      .text(d => d.label || '');

    // Draw active agents (Nodes as clean circular tech devices)
    const nodeGroup = g.append('g').attr('class', 'nodes-layer');
    const node = nodeGroup.selectAll('.agent-node')
      .data(nodes)
      .enter()
      .append('g')
      .attr('class', 'agent-node')
      .attr('cursor', 'pointer')
      .on('click', (event, d) => {
        event.stopPropagation();
        onSelectAgent(d.id);
      })
      .on('mouseover', (event, d) => {
        setHoveredNodeId(d.id);
        
        // Highlight logic
        linkMain.attr('stroke', l => {
          const sId = typeof l.source === 'string' ? l.source : l.source.id;
          const tId = typeof l.target === 'string' ? l.target : l.target.id;
          if (sId === d.id || tId === d.id) {
            return 'url(#link-glow-grad)';
          }
          return '#1e293b';
        }).attr('stroke-width', l => {
          const sId = typeof l.source === 'string' ? l.source : l.source.id;
          const tId = typeof l.target === 'string' ? l.target : l.target.id;
          return (sId === d.id || tId === d.id) ? 2.5 : 1;
        });

        linkGlow.attr('stroke', l => {
          const sId = typeof l.source === 'string' ? l.source : l.source.id;
          const tId = typeof l.target === 'string' ? l.target : l.target.id;
          if (sId === d.id || tId === d.id) {
            return 'rgba(6, 182, 212, 0.15)';
          }
          return 'none';
        }).attr('stroke-width', l => {
          const sId = typeof l.source === 'string' ? l.source : l.source.id;
          const tId = typeof l.target === 'string' ? l.target : l.target.id;
          return (sId === d.id || tId === d.id) ? 8 : 4;
        });
      })
      .on('mouseout', () => {
        setHoveredNodeId(null);
        // Reset link strokes
        linkMain.attr('stroke', '#334155').attr('stroke-width', 1.5);
        linkGlow.attr('stroke', '#1e293b').attr('stroke-width', 4).attr('stroke-opacity', 0.4);
      })
      .call(d3.drag<SVGGElement, NodeData>()
        .on('start', dragstarted)
        .on('drag', dragged)
        .on('end', dragended)
      );

    // Heartbeat dynamic pulsing indicator rings in SVG matching actual health!
    node.append('circle')
      .attr('class', 'node-heartbeat-ring')
      .attr('r', 27)
      .attr('fill', 'none')
      .attr('stroke', d => {
        if (d.agent.health >= 80) return '#10b981';
        if (d.agent.health >= 50) return '#eab308';
        return '#ef4444';
      })
      .attr('stroke-width', 1.5)
      .attr('stroke-opacity', 0.45)
      .style('transform-origin', 'center');

    // Outer cyber borders (glowing)
    node.append('circle')
      .attr('class', 'node-outer-border')
      .attr('r', 22)
      .attr('fill', '#030712')
      .attr('stroke', d => selectedAgentId === d.id ? '#06b6d4' : '#1e293b')
      .attr('stroke-width', d => selectedAgentId === d.id ? 2.5 : 1.5)
      .style('filter', d => selectedAgentId === d.id ? 'drop-shadow(0 0 4px rgba(6,182,212,0.6))' : 'none');

    // Central Avatar Fill with Gradient matching the agent's color theme
    node.append('circle')
      .attr('r', 17)
      .attr('fill', d => `url(#grad-${d.id})`);

    // Dual Character Avatar code initials
    node.append('text')
      .attr('class', 'node-avatar-text')
      .attr('text-anchor', 'middle')
      .attr('dy', '.3em')
      .attr('font-family', 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace')
      .attr('font-size', '10px')
      .attr('font-weight', '900')
      .attr('fill', '#ffffff')
      .text(d => d.agent.avatar);

    // Neon status led dot
    node.append('circle')
      .attr('cx', 14)
      .attr('cy', -14)
      .attr('r', 4.5)
      .attr('fill', d => {
        if (d.agent.status === 'running') return '#10b981';
        if (d.agent.status === 'failed') return '#ef4444';
        if (d.agent.status === 'paused') return '#eab308';
        return '#64748b';
      })
      .attr('stroke', '#030712')
      .attr('stroke-width', 1.5);

    // Label Group below node representation
    const textGroup = node.append('g')
      .attr('transform', 'translate(0, 36)');

    // Agent Name Card
    textGroup.append('text')
      .attr('text-anchor', 'middle')
      .attr('font-family', 'Inter, system-ui, sans-serif')
      .attr('font-size', '10.5px')
      .attr('font-weight', '600')
      .attr('fill', '#f1f5f9')
      .text(d => d.name);

    // Agent status/role subtext details
    textGroup.append('text')
      .attr('text-anchor', 'middle')
      .attr('font-family', 'ui-monospace, monospace')
      .attr('font-size', '7.5px')
      .attr('font-weight', '500')
      .attr('fill', '#94a3b8')
      .attr('dy', 11)
      .text(d => `${d.agent.role.slice(0, 24)}...`);

    // Agent health indicator badge below label
    textGroup.append('text')
      .attr('text-anchor', 'middle')
      .attr('font-family', 'ui-monospace, monospace')
      .attr('font-size', '7.5px')
      .attr('font-weight', '700')
      .attr('fill', d => d.agent.health >= 80 ? '#22d3ee' : d.agent.health >= 50 ? '#fbbf24' : '#f87171')
      .attr('dy', 20)
      .text(d => `HLTH: ${d.agent.health}%`);

    // Update D3 physics simulation values on each tick loop
    simulation.on('tick', () => {
      // Curve connecting links coordinates calculation
      linkGlow.attr('d', d => {
        const s = d.source as NodeData;
        const t = d.target as NodeData;
        if (!s || !t) return '';
        const dx = (t.x || 0) - (s.x || 0);
        const dy = (t.y || 0) - (s.y || 0);
        const dr = Math.sqrt(dx * dx + dy * dy);
        return `M${s.x || 0},${s.y || 0}A${dr},${dr} 0 0,1 ${t.x || 0},${t.y || 0}`;
      });

      linkMain.attr('d', d => {
        const s = d.source as NodeData;
        const t = d.target as NodeData;
        if (!s || !t) return '';
        const dx = (t.x || 0) - (s.x || 0);
        const dy = (t.y || 0) - (s.y || 0);
        const dr = Math.sqrt(dx * dx + dy * dy);
        return `M${s.x || 0},${s.y || 0}A${dr},${dr} 0 0,1 ${t.x || 0},${t.y || 0}`;
      });

      // Reposition connection link texts (middle) with curvature compensation
      linkText.attr('transform', d => {
        const s = d.source as NodeData;
        const t = d.target as NodeData;
        if (!s || !t) return '';
        const sx = s.x || 0;
        const sy = s.y || 0;
        const tx = t.x || 0;
        const ty = t.y || 0;
        
        // Midpoint of the chord
        const mx = (sx + tx) / 2;
        const my = (sy + ty) / 2;
        
        // Vector pointing from source to target
        const dx = tx - sx;
        const dy = ty - sy;
        const len = Math.sqrt(dx * dx + dy * dy);
        
        if (len === 0) return `translate(${mx},${my})`;

        // Normal unit vector (perpendicular to chord, pointing to the arc's bulge side)
        // For the A command arc with sweep-flag=1, the bulge is on the right of the directed vector
        const nx = -dy / len;
        const ny = dx / len;
        
        // Sagitta (bulge height) approximation for d3 arcs: h = R - sqrt(R^2 - (L/2)^2)
        // With R = L, we get h = L * (1 - sqrt(3)/2) approx L * 0.134
        const sagitta = len * 0.134;
        
        // Move text outside of bulge slightly
        const px = mx + nx * (sagitta + 8);
        const py = my + ny * (sagitta + 8);

        // Compute rotation angle so details text follows link flow readable
        let angle = Math.atan2(dy, dx) * (180 / Math.PI);
        if (angle > 90 || angle < -90) {
          angle += 180; // Flip text upside down so it's always legible left-to-right
        }

        return `translate(${px},${py}) rotate(${angle})`;
      });

      // Node coordinates representation
      node.attr('transform', d => `translate(${d.x || 0},${d.y || 0})`);
    });

    // Handle drag movements
    function dragstarted(event: d3.D3DragEvent<SVGGElement, NodeData, NodeData>, d: NodeData) {
      if (!event.active) simulation.alphaTarget(0.3).restart();
      d.fx = d.x;
      d.fy = d.y;
    }

    function dragged(event: d3.D3DragEvent<SVGGElement, NodeData, NodeData>, d: NodeData) {
      d.fx = event.x;
      d.fy = event.y;
    }

    function dragended(event: d3.D3DragEvent<SVGGElement, NodeData, NodeData>, d: NodeData) {
      if (!event.active) simulation.alphaTarget(0);
      d.fx = null;
      d.fy = null;
    }

    // Handle initial framing fitting Zoom level to wrap elements nicely
    setTimeout(() => {
      if (svgRef.current) {
        const bounds = g.node()?.getBBox();
        if (bounds && bounds.width > 0 && bounds.height > 0) {
          const padding = 60;
          const fullWidth = svgRef.current.clientWidth || 800;
          const fullHeight = svgRef.current.clientHeight || 550;
          
          const scale = Math.min(
            (fullWidth - padding * 2) / bounds.width,
            (fullHeight - padding * 2) / bounds.height,
            1.2
          );
          
          const tx = (fullWidth - bounds.width * scale) / 2 - bounds.x * scale;
          const ty = (fullHeight - bounds.height * scale) / 2 - bounds.y * scale;
          
          svg.transition()
            .duration(750)
            .call(zoom.transform, d3.zoomIdentity.translate(tx, ty).scale(scale));
        }
      }
    }, 200);

  }, [agents, connections, chargeStrength, linkDistance, gravityStrength]);

  // Zoom Helpers
  const handleZoomIn = () => {
    if (!svgRef.current || !zoomBehaviorRef.current) return;
    d3.select(svgRef.current)
      .transition()
      .duration(300)
      .call(zoomBehaviorRef.current.scaleBy, 1.3);
  };

  const handleZoomOut = () => {
    if (!svgRef.current || !zoomBehaviorRef.current) return;
    d3.select(svgRef.current)
      .transition()
      .duration(300)
      .call(zoomBehaviorRef.current.scaleBy, 1 / 1.3);
  };

  const handleZoomReset = () => {
    if (!svgRef.current || !zoomBehaviorRef.current) return;
    const width = containerRef.current?.clientWidth || 800;
    const height = containerRef.current?.clientHeight || 550;
    d3.select(svgRef.current)
      .transition()
      .duration(400)
      .call(zoomBehaviorRef.current.transform, d3.zoomIdentity.translate(0, 0).scale(1));
  };

  const handleRestartPhysics = () => {
    if (simulationRef.current) {
      simulationRef.current.alpha(1).restart();
    }
  };

  return (
    <div className="w-full h-full flex flex-col lg:flex-row gap-4 overflow-hidden">
      
      {/* Visual Canvas Panel */}
      <div className="flex-1 min-h-[350px] lg:h-full bg-[#030816] rounded-2xl border border-slate-800/40 relative flex flex-col overflow-hidden">
        
        {/* Header Overlay */}
        <div className="absolute top-4 left-6 z-10 pointer-events-none">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse"></span>
            <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest leading-none">{t('graph.canvas')}</span>
          </div>
          <h2 className="text-sm font-bold text-slate-200 mt-1 uppercase tracking-tight flex items-center gap-1.5 font-display">
            <GitBranch className="w-4 h-4 text-cyan-400" />
            {t('graph.title')}
          </h2>
          <p className="text-[10px] text-slate-500 mt-0.5">{t('graph.hint')}</p>
        </div>

        {/* D3 Simulation Playground Container */}
        <div ref={containerRef} className="flex-1 w-full h-full relative cursor-grab active:cursor-grabbing">
          <svg 
            ref={svgRef} 
            className="w-full h-full"
            style={{ minHeight: '100%' }}
          />

          {/* Canvas Floating Control Overlay */}
          <div className="absolute bottom-4 right-6 flex gap-1.5 z-10">
            <button 
              onClick={handleZoomIn}
              title="Zoom In"
              className="w-8 h-8 rounded-lg bg-slate-900/90 border border-slate-800 hover:border-cyan-500/40 text-slate-400 hover:text-white flex items-center justify-center transition shadow-lg backdrop-blur-sm"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button 
              onClick={handleZoomOut}
              title="Zoom Out"
              className="w-8 h-8 rounded-lg bg-slate-900/90 border border-slate-800 hover:border-cyan-500/40 text-slate-400 hover:text-white flex items-center justify-center transition shadow-lg backdrop-blur-sm"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button 
              onClick={handleZoomReset}
              title="Reset Frame"
              className="w-8 h-8 rounded-lg bg-slate-900/90 border border-slate-800 hover:border-cyan-500/40 text-slate-400 hover:text-white flex items-center justify-center transition shadow-lg backdrop-blur-sm"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button 
              onClick={handleRestartPhysics}
              title="Restart Physics Simulation"
              className="w-8 h-8 rounded-lg bg-slate-900/90 border border-slate-800 hover:border-cyan-500/40 text-slate-400 hover:text-white flex items-center justify-center transition shadow-lg backdrop-blur-sm"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Dynamic Telemetry Status Ticker Footer */}
        <div className="px-6 py-2 border-t border-slate-900 bg-slate-950/40 backdrop-blur-sm flex items-center justify-between text-[10px] text-slate-500 font-mono">
          <div>
            ACTIVE NODES: <span className="text-cyan-400 font-bold">{agents.length}</span> | 
            ACTIVE EDGES: <span className="text-purple-400 font-bold">{connections.length}</span>
          </div>
          <div className="hidden sm:inline-block">
            {t('graph.stabilization')}
          </div>
        </div>
      </div>

      {/* Side Inspect Panel Column */}
      <div className="w-full lg:w-72 flex flex-col gap-4 font-sans max-h-full shrink-0">
        
        {/* SELECTED AGENT DISPATCH VIEW */}
        <div className="flex-1 bg-cyber-panel/40 border border-slate-800 rounded-2xl overflow-hidden flex flex-col min-h-[300px]">
          <div className="p-3.5 border-b border-slate-800 bg-cyber-side/80 flex items-center gap-2">
            <Activity className="w-4 h-4 text-cyan-400 animate-pulse" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200 font-display">{t('graph.agentTelemetry')}</h3>
          </div>

          <div className="flex-1 p-4 overflow-y-auto space-y-4">
            <AnimatePresence mode="wait">
              {selectedAgent ? (
                <motion.div
                  key={selectedAgent.id}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  className="space-y-4"
                >
                  {/* Top Header Card */}
                  <div className="flex gap-3.5 p-3 rounded-xl bg-slate-950/60 border border-slate-900">
                    <div className={`w-12 h-12 rounded-lg bg-gradient-to-tr ${selectedAgent.color} flex items-center justify-center font-display text-white font-heavy text-lg shadow-md shrink-0`}>
                      {selectedAgent.avatar}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-white truncate">{selectedAgent.name}</h4>
                      <p className="text-[10px] text-slate-500 font-mono">{selectedAgent.role}</p>
                      <span className="inline-block px-1.5 py-0.5 rounded text-[8px] font-mono font-bold mt-1.5 uppercase bg-slate-900 border border-slate-800 text-cyan-400">
                        {selectedAgent.model}
                      </span>
                    </div>
                  </div>

                  {/* Meter Grid statistics */}
                  <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                    <div className="p-2.5 rounded-lg bg-slate-950/40 border border-slate-900/60">
                      <div className="text-[9px] text-slate-500 uppercase">{t('graph.healthScale')}</div>
                      <div className={`text-base font-bold mt-1 ${selectedAgent.health >= 80 ? 'text-emerald-400' : selectedAgent.health >= 50 ? 'text-yellow-400' : 'text-rose-400'}`}>
                        {selectedAgent.health}%
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-950/40 border border-slate-900/60">
                      <div className="text-[9px] text-slate-500 uppercase">{t('graph.processCpu')}</div>
                      <div className="text-base font-bold mt-1 text-purple-400">
                        {selectedAgent.cpu}%
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-950/40 border border-slate-900/60">
                      <div className="text-[9px] text-slate-500 uppercase">{t('graph.memoryBound')}</div>
                      <div className="text-base font-bold mt-1 text-slate-300">
                        {selectedAgent.memory}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-950/40 border border-slate-900/60">
                      <div className="text-[9px] text-slate-500 uppercase">{t('graph.totalTasks')}</div>
                      <div className="text-base font-bold mt-1 text-cyan-400">
                        {selectedAgent.tasksCount}
                      </div>
                    </div>
                  </div>

                  {/* Status Toggle control segment */}
                  <div className="p-3 rounded-lg bg-slate-950/30 border border-slate-900 space-y-2">
                    <span className="block text-[9px] font-mono text-slate-500 uppercase tracking-widest">{t('graph.statusConfig')}</span>
                    <div className="grid grid-cols-3 gap-1">
                      {[
                        { status: 'running', label: t('graph.run'), color: 'hover:bg-emerald-500/10 hover:border-emerald-500/40 text-emerald-400 border-emerald-500/20 bg-emerald-500/5' },
                        { status: 'paused', label: t('org.pause'), color: 'hover:bg-amber-500/10 hover:border-amber-500/40 text-amber-400 border-amber-500/20 bg-amber-500/5' },
                        { status: 'failed', label: t('graph.fail'), color: 'hover:bg-rose-500/10 hover:border-rose-500/40 text-rose-400 border-rose-500/20 bg-rose-500/5' }
                      ].map((btn) => {
                        const isCurrent = selectedAgent.status === btn.status;
                        return (
                          <button
                            key={btn.status}
                            onClick={() => onUpdateAgentStatus(selectedAgent.id, btn.status as Agent['status'])}
                            className={`px-1.5 py-1.5 text-[10px] font-bold rounded-lg border text-center transition ${
                              isCurrent
                                ? 'bg-slate-900 text-white font-heavy border-slate-700'
                                : btn.color
                            }`}
                          >
                            {btn.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* System Prompt segment */}
                  <div className="p-3 rounded-lg bg-slate-900/30 border border-slate-900/60 max-h-40 overflow-y-auto">
                    <span className="block text-[9px] font-mono text-slate-500 uppercase tracking-widest mb-1.5">INITIAL SYSTEM DIRECTIVES</span>
                    <p className="text-[10px] font-mono leading-normal text-slate-400 italic bg-slate-950/40 p-2 rounded-lg border border-slate-950">
                      "{selectedAgent.systemPrompt}"
                    </p>
                  </div>
                </motion.div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-3.5">
                  <div className="w-12 h-12 rounded-full bg-slate-950 flex items-center justify-center border border-slate-800 text-slate-500">
                    <Info className="w-5 h-5 animate-pulse" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider font-display">No Agent Selected</h4>
                    <p className="text-[10px] text-slate-500 mt-1 max-w-[200px]">Click any node in the circular network dependency tree to inspect active metrics.</p>
                  </div>
                </div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* PHYSICS CONFIGURATOR ACCORDION */}
        <div className="p-4 bg-cyber-panel/40 border border-slate-800 rounded-2xl space-y-3.5 shrink-0">
          <div className="flex items-center gap-2 text-slate-350">
            <Settings2 className="w-4 h-4 text-purple-400" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200 font-display">Simulation Physics</h4>
          </div>

          <div className="space-y-3 text-[10.5px]">
            {/* Repulsion strength */}
            <div className="space-y-1">
              <div className="flex justify-between font-mono text-[9.5px]">
                <span className="text-slate-500">Node Repulsion</span>
                <span className="text-slate-300 font-bold">{Math.abs(chargeStrength)}</span>
              </div>
              <input 
                type="range" 
                min="-800" 
                max="-100" 
                step="50"
                value={chargeStrength}
                onChange={(e) => setChargeStrength(Number(e.target.value))}
                className="w-full accent-cyan-400 cursor-ew-resize bg-slate-900 border-none h-1 rounded"
              />
            </div>

            {/* Link distance spacing */}
            <div className="space-y-1">
              <div className="flex justify-between font-mono text-[9.5px]">
                <span className="text-slate-500">Link Distance</span>
                <span className="text-slate-300 font-bold">{linkDistance}px</span>
              </div>
              <input 
                type="range" 
                min="80" 
                max="250" 
                step="10"
                value={linkDistance}
                onChange={(e) => setLinkDistance(Number(e.target.value))}
                className="w-full accent-cyan-400 cursor-ew-resize bg-slate-900 border-none h-1 rounded"
              />
            </div>

            {/* Centering gravity force */}
            <div className="space-y-1">
              <div className="flex justify-between font-mono text-[9.5px]">
                <span className="text-slate-500">{t('graph.gravityStrength')}</span>
                <span className="text-slate-300 font-bold">{(gravityStrength * 100).toFixed(0)}%</span>
              </div>
              <input 
                type="range" 
                min="0.01" 
                max="0.2" 
                step="0.01"
                value={gravityStrength}
                onChange={(e) => setGravityStrength(Number(e.target.value))}
                className="w-full accent-cyan-400 cursor-ew-resize bg-slate-900 border-none h-1 rounded"
              />
            </div>
          </div>
        </div>

      </div>

    </div>
  );
}
