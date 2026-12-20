/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Enhancement batch: command palette, live KL clock, simulated toast feed,
 * quick-launch links, report export, shortcuts help, accent picker.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X, ExternalLink, Download, Keyboard, Bell, Rocket } from 'lucide-react';
import type { Agent, BuildLog, Issue } from '../types';

export type Lang = 'en' | 'ms';
const L = (lang: Lang, ms: string, en: string) => (lang === 'ms' ? ms : en);

/* ---------------- Live clock (Asia/Kuala_Lumpur) ---------------- */
export function useKlClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const time = new Intl.DateTimeFormat('ms-MY', {
    timeZone: 'Asia/Kuala_Lumpur', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  }).format(now);
  const date = new Intl.DateTimeFormat('ms-MY', {
    timeZone: 'Asia/Kuala_Lumpur', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  }).format(now);
  return { time, date };
}

/* ---------------- Accent picker ---------------- */
export const ACCENTS = [
  { id: 'cyan', label: 'Cyan', value: '#06b6d4' },
  { id: 'teal', label: 'Teal', value: '#14b8a6' },
  { id: 'violet', label: 'Ungu', value: '#8b5cf6' },
  { id: 'pink', label: 'Merah jambu', value: '#ec4899' },
  { id: 'orange', label: 'Oren', value: '#f97316' },
  { id: 'green', label: 'Hijau', value: '#10b981' },
] as const;

export function applyAccent(value: string) {
  document.documentElement.style.setProperty('--color-cyber-cyan', value);
  try { localStorage.setItem('os-accent', value); } catch { /* abaikan */ }
}
export function savedAccent(): string {
  try { return localStorage.getItem('os-accent') || ACCENTS[0].value; } catch { return ACCENTS[0].value; }
}

/* ---------------- Command palette (Ctrl+K) ---------------- */
export interface PaletteItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  run: () => void;
}

export function CommandPalette({ open, onClose, items, lang }: {
  open: boolean; onClose: () => void; items: PaletteItem[]; lang: Lang;
}) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) { setQ(''); setSel(0); setTimeout(() => inputRef.current?.focus(), 30); }
  }, [open ]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = s ? items.filter(i => `${i.group} ${i.label} ${i.hint ?? ''}`.toLowerCase().includes(s)) : items;
    return list.slice(0, 40);
  }, [items, q]);

  useEffect(() => { setSel(0); }, [q]);
  if (!open) return null;

  const choose = (item?: PaletteItem) => { if (item) { item.run(); onClose(); } };

  return (
    <div className="fixed inset-0 z-[90] bg-black/70 backdrop-blur-sm flex items-start justify-center pt-[12vh] px-4" onClick={onClose}>
      <div className="w-full max-w-xl bg-[#03282b] border border-cyber-cyan/40 rounded-2xl shadow-[0_0_40px_rgba(6,182,212,0.25)] overflow-hidden font-mono"
        onClick={e => e.stopPropagation()} role="dialog" aria-label={L(lang, 'Palet arahan', 'Command palette')}>
        <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-800">
          <Search className="w-4 h-4 text-cyber-cyan shrink-0" />
          <input ref={inputRef} value={q} onChange={e => setQ(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setSel(s => Math.min(s + 1, filtered.length - 1)); }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setSel(s => Math.max(s - 1, 0)); }
              else if (e.key === 'Enter') { e.preventDefault(); choose(filtered[sel]); }
              else if (e.key === 'Escape') onClose();
            }}
            placeholder={L(lang, 'Taip untuk cari panel, ejen atau tindakan…', 'Type to find a pane, agent or action…')}
            className="flex-1 bg-transparent outline-none text-sm text-white placeholder-slate-500" />
          <kbd className="text-[10px] text-slate-500 border border-slate-700 rounded px-1.5 py-0.5">ESC</kbd>
        </div>
        <div className="max-h-[50vh] overflow-y-auto py-1">
          {filtered.length === 0 && (
            <p className="px-4 py-6 text-center text-xs text-slate-500">{L(lang, 'Tiada padanan.', 'No matches.')}</p>
          )}
          {filtered.map((item, i) => (
            <button key={item.id} onMouseEnter={() => setSel(i)} onClick={() => choose(item)}
              className={`w-full flex items-center gap-3 px-4 py-2 text-left text-xs ${i === sel ? 'bg-cyber-cyan/15 text-white' : 'text-slate-400'}`}>
              <span className="text-[9px] uppercase tracking-widest text-cyber-cyan w-24 shrink-0 truncate">{item.group}</span>
              <span className="flex-1 truncate font-sans">{item.label}</span>
              {item.hint && <span className="text-[10px] text-slate-500 shrink-0">{item.hint}</span>}
            </button>
          ))}
        </div>
        <div className="px-4 py-2 border-t border-slate-800 text-[10px] text-slate-500">
          ↑↓ {L(lang, 'pilih', 'select')} · Enter {L(lang, 'buka', 'open')} · Ctrl+K {L(lang, 'palet arahan', 'command palette')}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Simulated toast feed ---------------- */
export interface Toast { id: number; text: string; time: string; }

export function ToastFeed({ toasts, lang, onDismiss }: { toasts: Toast[]; lang: Lang; onDismiss: (id: number) => void }) {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-[4.5rem] right-4 z-[80] w-80 max-w-[calc(100vw-2rem)] space-y-2 font-mono">
      {toasts.map(t => (
        <div key={t.id} className="bg-[#03282b]/95 border border-cyber-cyan/30 rounded-xl px-3 py-2.5 shadow-lg flex gap-2 items-start">
          <Bell className="w-3.5 h-3.5 text-cyber-cyan shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-[11px] text-slate-200 leading-snug">{t.text}</p>
            <p className="text-[9px] text-slate-500 mt-0.5">
              {t.time} · {L(lang, 'peristiwa simulasi', 'simulated event')}
            </p>
          </div>
          <button onClick={() => onDismiss(t.id)} aria-label={L(lang, 'Tutup', 'Dismiss')} className="text-slate-500 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}

const SIM_EVENTS_MS = [
  '{name} menyiapkan satu tugasan (simulasi).',
  '{name} melaporkan kesihatan stabil (simulasi).',
  'Binaan baharu dijadualkan untuk {name} (simulasi).',
  '{name} menyegerakkan memori Paperclip (simulasi).',
  'Gelung aktif {name} mencapai kemajuan baharu (simulasi).',
];
const SIM_EVENTS_EN = [
  '{name} completed a task (simulated).',
  '{name} reports stable health (simulated).',
  'A new build was scheduled for {name} (simulated).',
  '{name} synced Paperclip memory (simulated).',
  '{name} active loop reached new progress (simulated).',
];
export function simulatedEvent(agents: Agent[], lang: Lang): string {
  const pool = agents.filter(a => a.status === 'running');
  const agent = (pool.length ? pool : agents)[Math.floor(Math.random() * (pool.length || agents.length))];
  const templates = lang === 'ms' ? SIM_EVENTS_MS : SIM_EVENTS_EN;
  return templates[Math.floor(Math.random() * templates.length)].replace('{name}', agent?.name ?? 'Agent');
}

/* ---------------- Quick launch: Dr's live apps ---------------- */
export const QUICK_APPS = [
  { name: 'JARVIS', descMs: 'Pembantu suara & panel', descEn: 'Voice assistant & panels', url: 'https://kliacustoms.net/jarvis/' },
  { name: 'FRx', descMs: 'Analisis muka dari video', descEn: 'Face analysis from video', url: 'https://kliacustoms.net/frx/' },
  { name: 'Repeat Bunyi', descMs: 'Dengar & ulang bunyi', descEn: 'Listen & repeat sound', url: 'https://kliacustoms.net/repeat-bunyi/' },
  { name: 'MyPEKEMA', descMs: 'Sistem kenderaan PEKEMA', descEn: 'PEKEMA vehicle system', url: 'https://mypekema.customs.gov.my' },
] as const;

export function QuickLaunch({ lang }: { lang: Lang }) {
  return (
    <div className="mt-4 pt-4 border-t border-slate-900/80">
      <span className="flex items-center gap-1.5 text-[9px] text-slate-500 uppercase tracking-widest font-bold mb-2 px-1">
        <Rocket className="w-3 h-3 text-cyber-cyan" />
        {L(lang, 'Pelancaran Pantas', 'Quick Launch')}
      </span>
      <div className="space-y-1">
        {QUICK_APPS.map(app => (
          <a key={app.name} href={app.url} target="_blank" rel="noopener noreferrer"
            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded hover:bg-slate-900/40 text-left group">
            <span className="min-w-0">
              <span className="block text-[11px] font-sans font-semibold text-slate-300 group-hover:text-white truncate">{app.name}</span>
              <span className="block text-[9px] text-slate-500 truncate">{lang === 'ms' ? app.descMs : app.descEn}</span>
            </span>
            <ExternalLink className="w-3 h-3 text-slate-600 group-hover:text-cyber-cyan shrink-0" />
          </a>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Report export (JSON / CSV) ---------------- */
function download(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const csvCell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

export function exportReport(format: 'json' | 'csv', agents: Agent[], builds: BuildLog[], issues: Issue[]) {
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  if (format === 'json') {
    download(`agentic-os-laporan-${stamp}.json`, JSON.stringify({
      generatedAt: new Date().toISOString(),
      note: 'Data simulasi Agentic OS / Agentic OS simulated data',
      summary: {
        agents: agents.length,
        running: agents.filter(a => a.status === 'running').length,
        builds: builds.length,
        openIssues: issues.filter(i => i.status !== 'resolved').length,
        totalCostUsd: Number(agents.reduce((s, a) => s + a.cost, 0).toFixed(2)),
        totalTokens: agents.reduce((s, a) => s + a.tokensSpend, 0),
      },
      agents, builds, issues,
    }, null, 2), 'application/json');
    return;
  }
  const lines: string[] = ['# Agentic OS — laporan simulasi / simulated report', '', 'EJEN / AGENTS',
    ['id', 'nama', 'status', 'kesihatan', 'cpu', 'tugasan', 'token', 'kos_usd', 'model'].join(','),
    ...agents.map(a => [a.id, a.name, a.status, a.health, a.cpu, a.tasksCount, a.tokensSpend, a.cost.toFixed(2), a.model].map(csvCell).join(',')),
    '', 'BINAAN / BUILDS', ['id', 'ejen', 'status', 'versi', 'masa', 'tempoh'].join(','),
    ...builds.map(b => [b.id, b.agentName, b.status, b.version, b.timestamp, b.duration].map(csvCell).join(',')),
    '', 'ISU / ISSUES', ['id', 'tajuk', 'ejen', 'status', 'keutamaan', 'projek'].join(','),
    ...issues.map(i => [i.id, i.title, i.agentId, i.status, i.priority, i.project].map(csvCell).join(',')),
  ];
  download(`agentic-os-laporan-${stamp}.csv`, lines.join('\n'), 'text/csv;charset=utf-8');
}

export function ExportButtons({ lang, onExport }: { lang: Lang; onExport: (f: 'json' | 'csv') => void }) {
  return (
    <>
      {(['json', 'csv'] as const).map(f => (
        <button key={f} onClick={() => onExport(f)}
          title={L(lang, `Muat turun laporan ${f.toUpperCase()}`, `Download ${f.toUpperCase()} report`)}
          className="flex items-center gap-1 bg-slate-950 border border-slate-800 hover:border-cyber-cyan/50 px-2.5 py-1.5 rounded-lg text-slate-400 hover:text-white transition">
          <Download className="w-3 h-3" />{f.toUpperCase()}
        </button>
      ))}
    </>
  );
}

/* ---------------- Shortcuts help (?) ---------------- */
export function ShortcutsHelp({ open, onClose, lang }: { open: boolean; onClose: () => void; lang: Lang }) {
  if (!open) return null;
  const rows: [string, string, string][] = [
    ['Ctrl+K', 'Palet arahan — lompat ke panel/ejen/tindakan', 'Command palette — jump to pane/agent/action'],
    ['?', 'Bantuan pintasan papan kekunci ini', 'This keyboard shortcuts help'],
    ['Alt+1 … Alt+7', 'Tukar tab Mission Control', 'Switch Mission Control tab'],
    ['↑ ↓ + Enter', 'Pilih dalam palet arahan', 'Select inside command palette'],
    ['Esc', 'Tutup palet / bantuan', 'Close palette / help'],
  ];
  return (
    <div className="fixed inset-0 z-[90] bg-black/70 backdrop-blur-sm flex items-center justify-center px-4" onClick={onClose}>
      <div className="w-full max-w-md bg-[#03282b] border border-cyber-cyan/40 rounded-2xl p-5 font-mono" onClick={e => e.stopPropagation()}
        role="dialog" aria-label={L(lang, 'Pintasan papan kekunci', 'Keyboard shortcuts')}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="flex items-center gap-2 text-sm font-bold text-white">
            <Keyboard className="w-4 h-4 text-cyber-cyan" />
            {L(lang, 'Pintasan Papan Kekunci', 'Keyboard Shortcuts')}
          </h3>
          <button onClick={onClose} aria-label={L(lang, 'Tutup', 'Close')} className="text-slate-500 hover:text-white"><X className="w-4 h-4" /></button>
        </div>
        <div className="space-y-2.5">
          {rows.map(([key, ms, en]) => (
            <div key={key} className="flex items-center gap-3 text-xs">
              <kbd className="shrink-0 w-28 text-center text-[10px] text-cyber-cyan border border-slate-700 bg-slate-900 rounded px-2 py-1">{key}</kbd>
              <span className="text-slate-300 font-sans">{lang === 'ms' ? ms : en}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
