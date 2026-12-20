/**
 * Desktop OS shell for Agentic OS: wallpaper home, desktop icons,
 * draggable windows (agent chat / notes / apps / settings / agents),
 * start launcher, taskbar/dock and system tray with KL clock.
 * Honest labels: dashboard data is simulated; agents answer by role
 * via free Pollinations AI with a labelled simulation fallback.
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  Bot, StickyNote, LayoutGrid, Settings, Users, Rocket, Search, X, Minus,
  Square, Copy, Wifi, Volume2, BatteryMedium, Bell, Lock, ExternalLink,
  Send, Monitor, FileDown, Languages, ShieldCheck, Clock3,
} from 'lucide-react';
import type { Agent } from '../types';
import { hermesClient } from '../hermes';
import { QUICK_APPS, ACCENTS, useKlClock, type Lang } from './OsEnhance';

type WinId = 'chat' | 'notes' | 'apps' | 'settings' | 'agents';
interface WinState { open: boolean; min: boolean; max: boolean; x: number; y: number; w: number; h: number; z: number; }

const WIN_META: Record<WinId, { ms: string; en: string; icon: React.ReactNode }> = {
  chat: { ms: 'Sembang Ejen', en: 'Agent Chat', icon: <Bot className="w-4 h-4" /> },
  agents: { ms: 'Semua Ejen', en: 'All Agents', icon: <Users className="w-4 h-4" /> },
  notes: { ms: 'Nota', en: 'Notes', icon: <StickyNote className="w-4 h-4" /> },
  apps: { ms: 'Aplikasi', en: 'Apps', icon: <LayoutGrid className="w-4 h-4" /> },
  settings: { ms: 'Tetapan', en: 'Settings', icon: <Settings className="w-4 h-4" /> },
};
const initialWins = (): Record<WinId, WinState> => ({
  chat: { open: false, min: false, max: false, x: 120, y: 60, w: 560, h: 520, z: 1 },
  agents: { open: false, min: false, max: false, x: 180, y: 80, w: 620, h: 520, z: 1 },
  notes: { open: false, min: false, max: false, x: 260, y: 90, w: 460, h: 420, z: 1 },
  apps: { open: false, min: false, max: false, x: 220, y: 70, w: 560, h: 460, z: 1 },
  settings: { open: false, min: false, max: false, x: 300, y: 90, w: 480, h: 460, z: 1 },
});

export interface DesktopShellProps {
  lang: Lang;
  agents: Agent[];
  desktop: boolean;
  setDesktop: (v: boolean) => void;
  accent: string;
  setAccent: (v: string) => void;
  toggleLang: () => void;
  freeAiActive: boolean;
  onPalette: () => void;
  onExport: (f: 'json' | 'csv') => void;
  onOpenAgent: (id: string) => void;
  toastCount: number;
}

export default function DesktopShell(p: DesktopShellProps) {
  const ms = p.lang === 'ms';
  const kl = useKlClock();
  const [wins, setWins] = useState<Record<WinId, WinState>>(initialWins);
  const [startOpen, setStartOpen] = useState(false);
  const [locked, setLocked] = useState(false);
  const [startQ, setStartQ] = useState('');
  const zRef = useRef(10);

  const openWin = (id: WinId) => {
    setStartOpen(false);
    setWins(w => ({ ...w, [id]: { ...w[id], open: true, min: false, z: ++zRef.current } }));
  };
  const patch = (id: WinId, part: Partial<WinState>) =>
    setWins(w => ({ ...w, [id]: { ...w[id], ...part } }));
  const focus = (id: WinId) => patch(id, { z: ++zRef.current });

  // Drag window by its title bar (pointer events; works mouse + touch).
  const startDrag = (id: WinId) => (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    const win = wins[id];
    if (win.max) return;
    focus(id);
    const sx = e.clientX - win.x, sy = e.clientY - win.y;
    const move = (ev: PointerEvent) => patch(id, {
      x: Math.max(-win.w + 120, Math.min(ev.clientX - sx, window.innerWidth - 80)),
      y: Math.max(0, Math.min(ev.clientY - sy, window.innerHeight - 110)),
    });
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  const startResize = (id: WinId) => (e: React.PointerEvent) => {
    e.stopPropagation();
    const win = wins[id];
    const sx = e.clientX, sy = e.clientY, sw = win.w, sh = win.h;
    const move = (ev: PointerEvent) => patch(id, {
      w: Math.max(320, Math.min(sw + ev.clientX - sx, window.innerWidth - 16)),
      h: Math.max(280, Math.min(sh + ev.clientY - sy, window.innerHeight - 80)),
    });
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const running = p.agents.filter(a => a.status === 'running').length;
  const openIds = (Object.keys(wins) as WinId[]).filter(id => wins[id].open);

  const desktopIcons: { label: string; icon: React.ReactNode; run: () => void }[] = [
    { label: 'Mission Control', icon: <Monitor className="w-6 h-6" />, run: () => p.setDesktop(false) },
    { label: ms ? 'Sembang Ejen' : 'Agent Chat', icon: <Bot className="w-6 h-6" />, run: () => openWin('chat') },
    { label: `${ms ? 'Ejen' : 'Agents'} (${p.agents.length})`, icon: <Users className="w-6 h-6" />, run: () => openWin('agents') },
    { label: ms ? 'Nota' : 'Notes', icon: <StickyNote className="w-6 h-6" />, run: () => openWin('notes') },
    { label: ms ? 'Aplikasi' : 'Apps', icon: <LayoutGrid className="w-6 h-6" />, run: () => openWin('apps') },
    { label: ms ? 'Tetapan' : 'Settings', icon: <Settings className="w-6 h-6" />, run: () => openWin('settings') },
    ...QUICK_APPS.map(a => ({
      label: a.name, icon: <Rocket className="w-6 h-6" />,
      run: () => window.open(a.url, '_blank', 'noopener,noreferrer'),
    })),
  ];

  const startItems = [
    { label: 'Mission Control', hint: ms ? 'Papan pemuka ejen (data simulasi)' : 'Agent dashboard (simulated data)', run: () => { setStartOpen(false); p.setDesktop(false); } },
    ...(Object.keys(WIN_META) as WinId[]).map(id => ({
      label: ms ? WIN_META[id].ms : WIN_META[id].en, hint: ms ? 'Tingkap desktop' : 'Desktop window', run: () => openWin(id),
    })),
    ...QUICK_APPS.map(a => ({ label: a.name, hint: ms ? a.descMs : a.descEn, run: () => { setStartOpen(false); window.open(a.url, '_blank', 'noopener,noreferrer'); } })),
    ...p.agents.map(a => ({ label: a.name, hint: a.role, run: () => { setStartOpen(false); p.onOpenAgent(a.id); } })),
  ].filter(i => !startQ || `${i.label} ${i.hint}`.toLowerCase().includes(startQ.toLowerCase()));

  return (
    <>
      {/* ---------- Desktop home (wallpaper) ---------- */}
      {p.desktop && (
        <div className="fixed inset-0 bottom-14 z-30 overflow-hidden"
          style={{ background: 'radial-gradient(1100px 600px at 80% -10%, rgba(20,184,166,.35), transparent 60%), radial-gradient(900px 700px at -10% 110%, rgba(6,182,212,.30), transparent 55%), linear-gradient(135deg,#0a2438 0%,#0d3049 45%,#0b3a3f 100%)' }}>
          <div className="absolute inset-0 circuit-grid opacity-60 pointer-events-none" />
          <div className="relative flex h-full">
            <div className="grid grid-cols-2 sm:grid-cols-1 content-start gap-1 p-3 sm:p-4 w-44 sm:w-28 shrink-0 overflow-y-auto">
              {desktopIcons.map(icon => (
                <button key={icon.label} onClick={icon.run}
                  className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-cyan-50 hover:bg-white/10 focus:bg-white/15 focus:outline-none transition">
                  <span className="grid place-items-center w-10 h-10 rounded-2xl bg-[#10334d]/85 border border-cyan-300/25 shadow-lg text-cyan-300">{icon.icon}</span>
                  <span className="text-[11px] font-medium leading-tight text-center drop-shadow">{icon.label}</span>
                </button>
              ))}
            </div>
            <div className="flex-1 hidden md:flex flex-col items-end justify-start p-6 gap-4 pointer-events-none">
              <div className="text-right">
                <p className="text-6xl font-display font-bold text-white tabular-nums drop-shadow">{kl.time.slice(0, 5)}</p>
                <p className="text-cyan-100/90 capitalize mt-1">{kl.date} · Kuala Lumpur</p>
              </div>
              <div className="pointer-events-auto w-80 rounded-2xl bg-[#0d2a3f]/80 backdrop-blur border border-cyan-300/20 p-4 shadow-xl">
                <p className="text-xs font-bold text-white flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-teal-300" /> Agentic OS — {ms ? 'selamat kembali, Dr' : 'welcome back, Dr'}</p>
                <p className="text-[11px] text-slate-300 mt-2 leading-relaxed">
                  {running}/{p.agents.length} {ms ? 'ejen berjalan' : 'agents running'} ·{' '}
                  {p.freeAiActive
                    ? (ms ? 'AI percuma Pollinations aktif (tanpa kunci; had kadar mungkin melambatkan jawapan).' : 'Free Pollinations AI active (no key; rate limits may delay replies).')
                    : (ms ? 'AI percuma belum disahkan.' : 'Free AI not confirmed yet.')}
                </p>
                <p className="text-[11px] text-amber-300 mt-2">
                  {ms ? 'Data papan pemuka ialah simulasi. Ejen jawab ikut peranan sahaja — tidak boleh jalankan kod atau ubah fail PC Dr.'
                      : 'Dashboard data is simulated. Agents answer by role only — they cannot run code or change your PC files.'}
                </p>
                <button onClick={() => openWin('chat')} className="mt-3 w-full rounded-lg bg-cyan-500/90 hover:bg-cyan-400 text-slate-950 text-xs font-bold py-2 transition">
                  {ms ? 'Sembang dengan ejen' : 'Chat with an agent'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---------- Windows ---------- */}
      {(Object.keys(wins) as WinId[]).map(id => {
        const w = wins[id];
        if (!w.open || w.min) return null;
        const style: React.CSSProperties = w.max
          ? { left: 0, top: 0, width: '100vw', height: 'calc(100vh - 3.5rem)', zIndex: 40 + w.z }
          : { left: Math.min(w.x, Math.max(0, window.innerWidth - 340)), top: w.y, width: Math.min(w.w, window.innerWidth - 12), height: Math.min(w.h, window.innerHeight - 76), zIndex: 40 + w.z };
        return (
          <section key={id} style={style} onPointerDown={() => focus(id)}
            className="fixed flex flex-col rounded-2xl overflow-hidden bg-[#0d2a3f]/97 backdrop-blur-xl border border-cyan-300/25 shadow-[0_24px_70px_rgba(0,0,0,.45)]"
            role="dialog" aria-label={ms ? WIN_META[id].ms : WIN_META[id].en}>
            <header onPointerDown={startDrag(id)} onDoubleClick={() => patch(id, { max: !w.max })}
              className="flex items-center gap-2 px-3 py-2.5 bg-[#10334d] border-b border-cyan-300/15 cursor-move touch-none select-none shrink-0">
              <span className="text-cyan-300">{WIN_META[id].icon}</span>
              <span className="flex-1 text-xs font-bold text-white truncate">{ms ? WIN_META[id].ms : WIN_META[id].en}</span>
              <button aria-label={ms ? 'Kecilkan' : 'Minimise'} onClick={() => patch(id, { min: true })} className="p-1.5 rounded hover:bg-white/10 text-slate-300"><Minus className="w-3.5 h-3.5" /></button>
              <button aria-label={w.max ? (ms ? 'Pulihkan' : 'Restore') : (ms ? 'Besarkan' : 'Maximise')} onClick={() => patch(id, { max: !w.max })} className="p-1.5 rounded hover:bg-white/10 text-slate-300">
                {w.max ? <Copy className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
              </button>
              <button aria-label={ms ? 'Tutup' : 'Close'} onClick={() => patch(id, { open: false, min: false })} className="p-1.5 rounded hover:bg-red-500/80 text-slate-200"><X className="w-3.5 h-3.5" /></button>
            </header>
            <div className="flex-1 overflow-auto min-h-0">
              {id === 'chat' && <AgentChat lang={p.lang} agents={p.agents} />}
              {id === 'agents' && <AgentsWindow lang={p.lang} agents={p.agents} onOpenAgent={aid => { p.onOpenAgent(aid); }} />}
              {id === 'notes' && <NotesWindow lang={p.lang} />}
              {id === 'apps' && <AppsWindow lang={p.lang} openWin={openWin} onMission={() => p.setDesktop(false)} />}
              {id === 'settings' && (
                <SettingsWindow lang={p.lang} accent={p.accent} setAccent={p.setAccent}
                  toggleLang={p.toggleLang} onExport={p.onExport} freeAiActive={p.freeAiActive} />
              )}
            </div>
            {!w.max && (
              <div onPointerDown={startResize(id)} aria-hidden
                className="absolute bottom-0 right-0 w-5 h-5 cursor-nwse-resize touch-none"
                style={{ background: 'linear-gradient(135deg, transparent 55%, rgba(103,232,249,.55) 56%, transparent 62%, rgba(103,232,249,.55) 68%, transparent 74%)' }} />
            )}
          </section>
        );
      })}

      {/* ---------- Start launcher ---------- */}
      {startOpen && (
        <div className="fixed inset-0 z-[70]" onClick={() => setStartOpen(false)}>
          <div className="absolute bottom-16 left-2 sm:left-3 w-[min(26rem,calc(100vw-1rem))] max-h-[72vh] flex flex-col rounded-2xl bg-[#0d2a3f]/97 backdrop-blur-xl border border-cyan-300/25 shadow-2xl overflow-hidden"
            onClick={e => e.stopPropagation()} role="dialog" aria-label={ms ? 'Pelancar' : 'Launcher'}>
            <div className="p-3 border-b border-cyan-300/15">
              <div className="flex items-center gap-2 rounded-xl bg-[#143650] border border-slate-700 px-3 py-2">
                <Search className="w-4 h-4 text-cyan-300 shrink-0" />
                <input autoFocus value={startQ} onChange={e => setStartQ(e.target.value)}
                  placeholder={ms ? 'Cari aplikasi atau ejen…' : 'Search apps or agents…'}
                  className="flex-1 bg-transparent outline-none text-sm text-white placeholder-slate-500" />
              </div>
              <p className="text-[10px] text-slate-400 mt-2 px-1">
                {ms ? 'Dr · Agentic OS · data simulasi, ejen jawab ikut peranan' : 'Dr · Agentic OS · simulated data, agents answer by role'}
              </p>
            </div>
            <div className="overflow-y-auto py-1">
              {startItems.slice(0, 40).map(item => (
                <button key={item.label + item.hint} onClick={item.run}
                  className="w-full flex items-center gap-3 px-4 py-2 text-left hover:bg-cyan-400/10">
                  <span className="flex-1 min-w-0">
                    <span className="block text-xs font-semibold text-white truncate">{item.label}</span>
                    <span className="block text-[10px] text-slate-400 truncate">{item.hint}</span>
                  </span>
                </button>
              ))}
              {startItems.length === 0 && <p className="px-4 py-6 text-center text-xs text-slate-500">{ms ? 'Tiada padanan.' : 'No matches.'}</p>}
            </div>
            <div className="flex gap-2 p-3 border-t border-cyan-300/15">
              <button onClick={() => { setStartOpen(false); p.setDesktop(true); }} className="flex-1 rounded-lg bg-[#143650] hover:bg-[#1d435f] text-xs font-semibold text-slate-200 py-2">Desktop</button>
              <button onClick={() => { setStartOpen(false); setLocked(true); }} className="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-[#143650] hover:bg-[#1d435f] text-xs font-semibold text-slate-200 py-2">
                <Lock className="w-3.5 h-3.5" /> {ms ? 'Kunci skrin' : 'Lock screen'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------- Lock screen ---------- */}
      {locked && (
        <button onClick={() => setLocked(false)} className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-3 text-white"
          style={{ background: 'radial-gradient(900px 600px at 50% 0%, rgba(20,184,166,.4), transparent 60%), linear-gradient(160deg,#0a2438,#0b3a3f)' }}>
          <span className="text-7xl font-display font-bold tabular-nums">{kl.time.slice(0, 5)}</span>
          <span className="capitalize text-cyan-100">{kl.date}</span>
          <span className="mt-6 flex items-center gap-2 text-sm text-slate-200"><Lock className="w-4 h-4" /> {ms ? 'Ketik untuk buka kunci, Dr' : 'Tap to unlock, Dr'}</span>
        </button>
      )}

      {/* ---------- Taskbar / dock + system tray ---------- */}
      <footer className="fixed bottom-0 inset-x-0 z-[60] h-14 flex items-center gap-1.5 px-2 sm:px-3 bg-[#0d2a3f]/92 backdrop-blur-xl border-t border-cyan-300/20">
        <button onClick={() => setStartOpen(o => !o)} aria-label={ms ? 'Pelancar Agentic OS' : 'Agentic OS launcher'}
          className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition ${startOpen ? 'bg-cyan-400 text-slate-950' : 'bg-cyan-500/20 text-cyan-200 hover:bg-cyan-500/35'}`}>
          <LayoutGrid className="w-4 h-4" /><span className="hidden sm:inline">Agentic OS</span>
        </button>
        <button onClick={() => p.setDesktop(!p.desktop)} title="Mission Control / Desktop"
          className={`hidden sm:flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-[11px] font-semibold transition ${!p.desktop ? 'bg-white/15 text-white' : 'text-slate-300 hover:bg-white/10'}`}>
          <Monitor className="w-4 h-4" /> Mission Control
        </button>
        <span className="w-px h-7 bg-cyan-300/20 mx-0.5 hidden sm:block" />
        {/* Pinned apps */}
        {QUICK_APPS.map(a => (
          <a key={a.name} href={a.url} target="_blank" rel="noopener noreferrer" title={`${a.name} — ${ms ? a.descMs : a.descEn}`}
            className="hidden md:grid place-items-center w-9 h-9 rounded-xl text-cyan-200 hover:bg-white/10 transition">
            <Rocket className="w-4 h-4" /><span className="sr-only">{a.name}</span>
          </a>
        ))}
        <button onClick={() => openWin('agents')} title={`${ms ? 'Ejen' : 'Agents'} (${p.agents.length})`}
          className="grid place-items-center w-9 h-9 rounded-xl text-cyan-200 hover:bg-white/10 transition"><Users className="w-4 h-4" /></button>
        <span className="w-px h-7 bg-cyan-300/20 mx-0.5" />
        {/* Open windows */}
        <div className="flex items-center gap-1 overflow-x-auto min-w-0">
          {openIds.map(id => (
            <button key={id} onClick={() => wins[id].min ? patch(id, { min: false, z: ++zRef.current }) : patch(id, { min: true })}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-[11px] font-semibold whitespace-nowrap transition ${wins[id].min ? 'text-slate-400 hover:bg-white/10' : 'bg-white/12 text-white'}`}>
              {WIN_META[id].icon}<span className="hidden lg:inline">{ms ? WIN_META[id].ms : WIN_META[id].en}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-teal-300" />
            </button>
          ))}
        </div>
        <span className="flex-1" />
        <button onClick={p.onPalette} title={ms ? 'Palet arahan (Ctrl+K)' : 'Command palette (Ctrl+K)'}
          className="hidden sm:flex items-center gap-1.5 rounded-lg px-2 py-2 text-[11px] text-slate-300 hover:bg-white/10">
          <Search className="w-3.5 h-3.5" /><kbd className="text-slate-500">Ctrl+K</kbd>
        </button>
        {/* System tray */}
        <div className="flex items-center gap-2 text-slate-300" title={ms ? 'Ikon dulang sistem (simulasi)' : 'System tray icons (simulated)'}>
          <Wifi className="w-3.5 h-3.5 hidden sm:block" />
          <Volume2 className="w-3.5 h-3.5 hidden sm:block" />
          <BatteryMedium className="w-4 h-4 hidden sm:block" />
          <span className="relative">
            <Bell className="w-3.5 h-3.5" />
            {p.toastCount > 0 && <span className="absolute -top-1.5 -right-1.5 text-[8px] bg-pink-500 text-white rounded-full px-1 font-bold">{p.toastCount}</span>}
          </span>
        </div>
        <div className="text-right leading-tight pl-1" title={kl.date}>
          <p className="text-[11px] font-bold text-white tabular-nums">{kl.time.slice(0, 5)} <span className="text-cyan-300">MYT</span></p>
          <p className="text-[9px] text-slate-400 capitalize hidden sm:block">{kl.date}</p>
        </div>
      </footer>
    </>
  );
}

/* ---------------- Agent chat window (Pollinations + queue) ---------------- */
interface Msg { from: 'dr' | 'agent'; text: string; model?: string; }
function AgentChat({ lang, agents }: { lang: Lang; agents: Agent[] }) {
  const ms = lang === 'ms';
  const [agentId, setAgentId] = useState(agents[0]?.id ?? '');
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [queue, setQueue] = useState<{ agentId: string; prompt: string }[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight }); }, [msgs, busy, queue]);

  useEffect(() => {
    if (busy || queue.length === 0) return;
    const [job, ...rest] = queue;
    setQueue(rest);
    setBusy(true);
    hermesClient.dispatch({
      agentId: job.agentId, prompt: job.prompt, temperature: 0.7, maxTokens: 800,
      systemPrompt: agents.find(a => a.id === job.agentId)?.systemPrompt ?? '',
    })
      .then(r => setMsgs(m => [...m, { from: 'agent', text: r.content, model: r.model }]))
      .catch(err => setMsgs(m => [...m, {
        from: 'agent', model: 'simulasi-tempatan',
        text: ms ? `[Mod simulasi] AI percuma tidak dapat dicapai: ${String(err).slice(0, 160)}. Cuba semula sebentar lagi.`
                 : `[Simulation mode] Free AI unreachable: ${String(err).slice(0, 160)}. Try again shortly.`,
      }]))
      .finally(() => setBusy(false));
  }, [busy, queue, ms, agents]);

  const send = () => {
    const prompt = input.trim();
    if (!prompt || !agentId) return;
    setInput('');
    setMsgs(m => [...m, { from: 'dr', text: prompt }]);
    setQueue(q => [...q, { agentId, prompt }]);
  };
  const agent = agents.find(a => a.id === agentId);

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 px-3 py-2 border-b border-cyan-300/10 shrink-0">
        <select value={agentId} onChange={e => setAgentId(e.target.value)} aria-label={ms ? 'Pilih ejen' : 'Choose agent'}
          className="flex-1 min-w-0 bg-[#143650] border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white">
          {agents.map(a => <option key={a.id} value={a.id}>{a.name} — {a.role}</option>)}
        </select>
        <span className={`text-[10px] font-bold ${busy ? 'text-amber-300' : 'text-teal-300'}`}>
          {busy ? (ms ? 'Berfikir…' : 'Thinking…') : (ms ? 'Sedia' : 'Ready')}
        </span>
      </div>
      <p className="px-3 pt-2 text-[10px] text-amber-300 shrink-0">
        {ms ? 'Ejen jawab ikut peranan melalui AI percuma Pollinations; jika had kadar dicapai, jawapan simulasi dilabel jelas. Ejen tidak boleh jalankan kod atau ubah fail PC.'
            : 'Agents answer by role via free Pollinations AI; if rate-limited, simulation replies are clearly labelled. Agents cannot run code or change PC files.'}
      </p>
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {msgs.length === 0 && (
          <p className="text-xs text-slate-400 leading-relaxed">
            {ms ? `Assalamualaikum Dr, saya ${agent?.name ?? 'ejen'} (${agent?.role ?? ''}). Tanya apa-apa ikut peranan saya.`
                : `Hello Dr, I am ${agent?.name ?? 'an agent'} (${agent?.role ?? ''}). Ask me anything within my role.`}
          </p>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={`max-w-[88%] rounded-2xl px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap ${m.from === 'dr' ? 'ml-auto bg-cyan-500/25 text-cyan-50' : 'bg-[#143650] text-slate-100'}`}>
            {m.text}
            {m.model && <span className="block mt-1 text-[9px] text-slate-400">{m.model}</span>}
          </div>
        ))}
        {(busy || queue.length > 0) && (
          <p className="flex items-center gap-1.5 text-[11px] text-amber-300">
            <Clock3 className="w-3.5 h-3.5 animate-pulse" />
            {queue.length > 0
              ? (ms ? `Dalam giliran (${queue.length}) — AI percuma ada had kadar, mesej dihantar satu demi satu.`
                    : `Queued (${queue.length}) — free AI is rate-limited, messages send one at a time.`)
              : (ms ? 'Menunggu jawapan AI percuma — had kadar mungkin melambatkan.' : 'Waiting for free AI — rate limits may delay this.')}
          </p>
        )}
      </div>
      <div className="flex gap-2 p-3 border-t border-cyan-300/10 shrink-0">
        <input value={input} onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') send(); }}
          placeholder={ms ? `Mesej kepada ${agent?.name ?? 'ejen'}…` : `Message ${agent?.name ?? 'agent'}…`}
          className="flex-1 min-w-0 bg-[#143650] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-cyan-400/60" />
        <button onClick={send} aria-label={ms ? 'Hantar' : 'Send'}
          className="grid place-items-center w-10 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition"><Send className="w-4 h-4" /></button>
      </div>
    </div>
  );
}

/* ---------------- Agents window ---------------- */
function AgentsWindow({ lang, agents, onOpenAgent }: { lang: Lang; agents: Agent[]; onOpenAgent: (id: string) => void }) {
  const ms = lang === 'ms';
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const list = agents.filter(a =>
    (status === 'all' || a.status === status) &&
    (!q || `${a.name} ${a.role} ${a.model} ${a.status}`.toLowerCase().includes(q.toLowerCase())));
  return (
    <div className="p-3">
      <div className="flex items-center gap-2 rounded-xl bg-[#143650] border border-slate-700 px-3 py-2">
        <Search className="w-4 h-4 text-cyan-300" />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder={ms ? 'Cari ejen, peranan, model…' : 'Search agent, role, model…'}
          className="flex-1 bg-transparent outline-none text-xs text-white placeholder-slate-500" />
      </div>
      <div className="flex flex-wrap gap-1 mt-2">
        {['all', 'running', 'idle', 'failed', 'success', 'paused'].map(s => (
          <button key={s} onClick={() => setStatus(s)}
            className={`text-[9px] uppercase tracking-wider px-2 py-0.5 rounded-full border ${status === s ? 'bg-cyan-400/15 border-cyan-400/50 text-cyan-300' : 'border-slate-700 text-slate-400'}`}>
            {s === 'all' ? (ms ? 'Semua' : 'All') : s}
          </button>
        ))}
        <span className="text-[10px] text-slate-400 ml-1">{list.length}/{agents.length} · {ms ? 'data simulasi' : 'simulated data'}</span>
      </div>
      <div className="grid sm:grid-cols-2 gap-2 mt-3">
        {list.map(a => (
          <button key={a.id} onClick={() => onOpenAgent(a.id)} className="flex items-center gap-2.5 rounded-xl bg-[#143650]/80 hover:bg-[#1d435f] border border-slate-700/60 px-3 py-2.5 text-left transition">
            <span className={`grid place-items-center w-8 h-8 rounded-lg bg-gradient-to-tr ${a.color} text-white text-xs font-bold shrink-0`}>{a.avatar}</span>
            <span className="flex-1 min-w-0">
              <span className="block text-xs font-semibold text-white truncate">{a.name}</span>
              <span className="block text-[10px] text-slate-400 truncate">{a.role}</span>
              <span className="block text-[9px] text-slate-500 uppercase">{a.status} · {a.health}%</span>
            </span>
          </button>
        ))}
        {list.length === 0 && <p className="text-xs text-slate-500 py-6 text-center sm:col-span-2">{ms ? 'Tiada ejen sepadan.' : 'No matching agents.'}</p>}
      </div>
    </div>
  );
}

/* ---------------- Notes window (localStorage) ---------------- */
function NotesWindow({ lang }: { lang: Lang }) {
  const ms = lang === 'ms';
  const [text, setText] = useState(() => { try { return localStorage.getItem('agentic-os-notes') || ''; } catch { return ''; } });
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => {
      try { localStorage.setItem('agentic-os-notes', text); setSaved(true); } catch { /* abaikan */ }
    }, 400);
    return () => clearTimeout(id);
  }, [text]);
  return (
    <div className="flex flex-col h-full p-3 gap-2">
      <textarea value={text} onChange={e => { setText(e.target.value); setSaved(false); }}
        placeholder={ms ? 'Tulis nota Dr di sini — disimpan dalam pelayar ini sahaja.' : 'Write your notes here — saved in this browser only.'}
        className="flex-1 w-full resize-none rounded-xl bg-[#143650]/70 border border-slate-700 p-3 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-cyan-400/60" />
      <p className="text-[10px] text-slate-400">{saved ? (ms ? 'Disimpan dalam pelayar ini.' : 'Saved in this browser.') : (ms ? 'Menyimpan…' : 'Saving…')} · {text.length} {ms ? 'aksara' : 'characters'}</p>
    </div>
  );
}

/* ---------------- Apps window ---------------- */
function AppsWindow({ lang, openWin, onMission }: { lang: Lang; openWin: (id: WinId) => void; onMission: () => void }) {
  const ms = lang === 'ms';
  return (
    <div className="p-4 space-y-4">
      <div>
        <p className="text-[10px] uppercase tracking-widest text-slate-400 font-bold mb-2">{ms ? 'Aplikasi Dr (langsung)' : "Dr's live apps"}</p>
        <div className="grid sm:grid-cols-2 gap-2">
          {QUICK_APPS.map(a => (
            <a key={a.name} href={a.url} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-xl bg-[#143650]/80 hover:bg-[#1d435f] border border-slate-700/60 px-3 py-3 transition group">
              <span className="grid place-items-center w-10 h-10 rounded-xl bg-cyan-500/20 text-cyan-300"><Rocket className="w-5 h-5" /></span>
              <span className="flex-1 min-w-0">
                <span className="block text-xs font-bold text-white truncate">{a.name}</span>
                <span className="block text-[10px] text-slate-400 truncate">{ms ? a.descMs : a.descEn}</span>
              </span>
              <ExternalLink className="w-3.5 h-3.5 text-slate-500 group-hover:text-cyan-300" />
            </a>
          ))}
        </div>
      </div>
      <div>
        <p className="text-[10px] uppercase tracking-widest text-slate-400 font-bold mb-2">{ms ? 'Dalam Agentic OS' : 'Inside Agentic OS'}</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <button onClick={onMission} className="rounded-xl bg-[#143650]/80 hover:bg-[#1d435f] border border-slate-700/60 px-3 py-3 text-xs font-semibold text-white">Mission Control</button>
          {(Object.keys(WIN_META) as WinId[]).filter(id => id !== 'apps').map(id => (
            <button key={id} onClick={() => openWin(id)} className="flex items-center justify-center gap-1.5 rounded-xl bg-[#143650]/80 hover:bg-[#1d435f] border border-slate-700/60 px-3 py-3 text-xs font-semibold text-white">
              {WIN_META[id].icon}{ms ? WIN_META[id].ms : WIN_META[id].en}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Settings window ---------------- */
function SettingsWindow({ lang, accent, setAccent, toggleLang, onExport, freeAiActive }: {
  lang: Lang; accent: string; setAccent: (v: string) => void; toggleLang: () => void;
  onExport: (f: 'json' | 'csv') => void; freeAiActive: boolean;
}) {
  const ms = lang === 'ms';
  return (
    <div className="p-4 space-y-5 text-sm">
      <div>
        <p className="text-xs font-bold text-white mb-2">{ms ? 'Warna aksen tema' : 'Theme accent colour'}</p>
        <div className="flex gap-2">
          {ACCENTS.map(a => (
            <button key={a.id} onClick={() => setAccent(a.value)} title={a.label} aria-label={a.label}
              className={`w-8 h-8 rounded-full border-2 transition ${accent === a.value ? 'border-white scale-110' : 'border-transparent opacity-70 hover:opacity-100'}`}
              style={{ background: a.value }} />
          ))}
        </div>
        <p className="text-[11px] text-slate-400 mt-2">{ms ? 'Latar kekal navy/teal lembut.' : 'Background stays soft navy/teal.'}</p>
      </div>
      <div>
        <p className="text-xs font-bold text-white mb-2">{ms ? 'Bahasa' : 'Language'}</p>
        <button onClick={toggleLang} className="flex items-center gap-2 rounded-lg bg-[#143650] hover:bg-[#1d435f] px-3 py-2 text-xs font-semibold text-white">
          <Languages className="w-4 h-4 text-cyan-300" /> {ms ? 'Tukar ke English' : 'Tukar ke Bahasa Melayu'}
        </button>
      </div>
      <div>
        <p className="text-xs font-bold text-white mb-2">{ms ? 'Eksport laporan (data simulasi)' : 'Export report (simulated data)'}</p>
        <div className="flex gap-2">
          {(['json', 'csv'] as const).map(f => (
            <button key={f} onClick={() => onExport(f)} className="flex items-center gap-1.5 rounded-lg bg-[#143650] hover:bg-[#1d435f] px-3 py-2 text-xs font-semibold text-white">
              <FileDown className="w-4 h-4 text-cyan-300" /> {f.toUpperCase()}
            </button>
          ))}
        </div>
      </div>
      <div className="rounded-xl bg-[#143650]/70 border border-slate-700/60 p-3 text-[11px] leading-relaxed text-slate-300">
        <p className="font-bold text-white flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-teal-300" /> {ms ? 'Tentang Agentic OS' : 'About Agentic OS'}</p>
        <p className="mt-1.5">
          {ms ? 'Papan pemuka dan notifikasi ialah simulasi. Ejen jawab ikut peranan melalui AI percuma Pollinations tanpa kunci'
              : 'Dashboard and notifications are simulated. Agents answer by role via free Pollinations AI with no key'}
          {freeAiActive ? (ms ? ' (aktif sekarang; had kadar mungkin melambatkan jawapan, giliran mesej digunakan).' : ' (active now; rate limits may delay replies, a message queue is used).')
                        : (ms ? ' (belum disahkan aktif).' : ' (not confirmed active yet).')}
          {' '}{ms ? 'Jika AI percuma tidak dapat dicapai, jawapan simulasi dilabel jelas. Ejen tidak boleh jalankan kod, buka fail, atau ubah PC Dr.'
                  : 'If free AI is unreachable, simulation replies are clearly labelled. Agents cannot run code, open files, or change your PC.'}
        </p>
      </div>
    </div>
  );
}
