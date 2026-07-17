/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { 
  Code, Clock, Terminal, 
  CheckCircle2, AlertCircle, Loader, RefreshCw, GitCommit 
} from 'lucide-react';
import { BuildLog } from '../types';
import { useT } from '../i18n/useTranslation';

interface BuildsPaneProps {
  builds: BuildLog[];
  onTriggerBuild: (agentId: string) => void;
}

export default function BuildsPane({ builds, onTriggerBuild }: BuildsPaneProps) {
  const { t } = useT();
  const [selectedBuildId, setSelectedBuildId] = useState<string>(builds[0]?.id || '');
  const [isRebuilding, setIsRebuilding] = useState<Record<string, boolean>>({});

  const selectedBuild = builds.find(b => b.id === selectedBuildId) || builds[0];

  const handleRebuild = (buildId: string, agentId: string) => {
    setIsRebuilding(prev => ({ ...prev, [buildId]: true }));
    setTimeout(() => {
      setIsRebuilding(prev => ({ ...prev, [buildId]: false }));
      onTriggerBuild(agentId);
    }, 1500);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 h-full w-full overflow-hidden">
      {/* Build History Column (Span 1 or 2 depending on layouts) */}
      <div className="lg:col-span-1 flex flex-col bg-cyber-panel/40 border border-slate-800 rounded-xl overflow-hidden h-full">
        <div className="p-3 border-b border-slate-800 bg-cyber-side/80 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Code className="w-4 h-4 text-cyber-cyan" />
            <h4 className="font-display font-medium text-xs uppercase tracking-wider text-slate-300">{t('builds.registry')}</h4>
          </div>
          <span className="text-[9px] font-mono bg-slate-900 border border-slate-800 px-2 py-0.5 rounded text-slate-400">
            {t('builds.totalPipelines', { count: builds.length })}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-2">
          {builds.map((build) => {
            const isSelected = build.id === selectedBuildId;
            const rebuilding = isRebuilding[build.id];

            return (
              <div
                key={build.id}
                onClick={() => setSelectedBuildId(build.id)}
                className={`p-3 rounded-lg border cursor-pointer transition-all ${
                  isSelected
                    ? 'bg-cyber-panel-light/60 border-cyber-cyan/50 glow-cyan'
                    : 'bg-slate-950/40 hover:bg-slate-950/80 border-slate-850'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <div className="min-w-0">
                    <h5 className="font-display font-semibold text-xs text-white truncate">
                      {build.agentName} <span className="font-normal text-slate-400 text-[10px] font-mono">{build.version}</span>
                    </h5>
                    <p className="text-[10px] font-mono text-slate-500 flex items-center gap-1 mt-0.5">
                      <GitCommit className="w-3 h-3 text-slate-600" />
                      <span>{build.commit}</span>
                      <span>•</span>
                      <span>{build.trigger}</span>
                    </p>
                  </div>

                  <span className={`text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded flex items-center gap-1 ${
                    build.status === 'success' 
                      ? 'bg-cyber-green/10 border border-cyber-green/30 text-cyber-green' 
                      : build.status === 'failed'
                        ? 'bg-red-500/10 border border-red-500/30 text-red-500'
                        : 'bg-cyber-cyan/10 border border-cyber-cyan/30 text-cyber-cyan animate-pulse'
                  }`}>
                    {rebuilding ? (
                      <Loader className="w-2.5 h-2.5 animate-spin" />
                    ) : build.status === 'success' ? (
                      <CheckCircle2 className="w-2.5 h-2.5" />
                    ) : build.status === 'failed' ? (
                      <AlertCircle className="w-2.5 h-2.5" />
                    ) : (
                      <RefreshCw className="w-2.5 h-2.5 animate-spin" />
                    )}
                    <span>{rebuilding ? t('builds.queuing') : build.status}</span>
                  </span>
                </div>

                <div className="flex items-center justify-between text-[9px] font-mono text-slate-500 mt-2 border-t border-slate-900/60 pt-1.5">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3 text-slate-600" />
                    {build.timestamp}
                  </span>
                  <span>Duration: {build.duration}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Deep Log terminal View column (spans remaining 2) */}
      <div className="lg:col-span-2 flex flex-col bg-slate-950 border border-slate-800 rounded-xl overflow-hidden h-full">
        {selectedBuild ? (
          <>
            {/* Header toolbar */}
            <div className="p-3 border-b border-slate-800 bg-cyber-side/80 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-cyber-cyan" />
                <span className="font-mono text-xs text-slate-300">
                  {t('builds.buildEngineLogs', { name: selectedBuild.agentName })}
                </span>
              </div>
              <button
                onClick={() => handleRebuild(selectedBuild.id, selectedBuild.agentId)}
                disabled={isRebuilding[selectedBuild.id]}
                className="flex items-center gap-1 bg-cyber-panel border border-slate-700 hover:border-cyber-cyan text-slate-300 hover:text-white px-2 py-1 rounded text-[10px] font-mono transition disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${isRebuilding[selectedBuild.id] ? 'animate-spin' : ''}`} />
                <span>{t('builds.redeploy')}</span>
              </button>
            </div>

            {/* Terminal Body */}
            <div className="flex-1 overflow-y-auto p-4 font-mono text-[11px] text-slate-400 space-y-2 leading-relaxed bg-[#050811] scrollbar-thin">
              <div className="text-slate-600 border-b border-slate-900 pb-2 mb-2">
                {t('builds.metadataHeader')}
                <br />
                {t('builds.metadataId')} {selectedBuild.id} | {t('builds.metadataTrigger')} {selectedBuild.trigger} | {t('builds.metadataBranch')} main
                <br />
                {t('builds.metadataIngress')} port 3000 mapping status OK
              </div>

              {selectedBuild.logs.map((log, lineIdx) => (
                <div key={lineIdx} className="hover:bg-slate-900/50 px-2 py-0.5 rounded transition">
                  <span className="text-slate-600 mr-3 select-none text-[10px]">{String(lineIdx + 1).padStart(3, '0')}</span>
                  <span className={
                    log.includes('ERROR') || log.includes('FATAL') ? 'text-red-500' :
                    log.includes('WARNING') ? 'text-cyber-yellow' :
                    log.includes('success') || log.includes('complete') ? 'text-cyber-teal' : 'text-slate-300'
                  }>
                    {log}
                  </span>
                </div>
              ))}

              {isRebuilding[selectedBuild.id] && (
                <div className="flex items-center gap-2 text-cyber-cyan px-2 py-1 bg-cyber-cyan/5 border border-cyber-cyan/15 rounded mt-3 text-xs w-fit animate-pulse">
                  <Loader className="w-3.5 h-3.5 animate-spin" />
                  <span>{t('builds.rebuildingMsg')}</span>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-500 p-8">
            <Terminal className="w-12 h-12 text-slate-700 mb-2" />
            <p className="text-xs font-mono">{t('builds.selectHint')}</p>
          </div>
        )}
      </div>
    </div>
  );
}
