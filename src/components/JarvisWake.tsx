import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Mic, MicOff } from 'lucide-react';
import { useClapDetection } from '../hooks/useClapDetection';
import { useWakeWord } from '../hooks/useWakeWord';
import { parseCommand, JarvisIntent } from '../hooks/useJarvisCommands';
import { hermesClient } from '../hermes';
import JarvisOrb from './JarvisOrb';
import type { OrbStatus } from './JarvisOrb';

interface JarvisWakeProps {
  onAgentCall?: (agentId: string) => void;
  onNavigate?: (tab: string) => void;
  activeTab?: string;
}

function playJarvisChime() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const now = ctx.currentTime;

    // JARVIS signature two-tone rising chime
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'triangle';
    osc2.type = 'sine';

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    // First tone
    osc1.frequency.setValueAtTime(880, now);
    osc1.frequency.setValueAtTime(1100, now + 0.08);
    osc2.frequency.setValueAtTime(1320, now + 0.08);
    osc2.frequency.setValueAtTime(1760, now + 0.16);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc1.start(now);
    osc1.stop(now + 0.35);
    osc2.start(now + 0.08);
    osc2.stop(now + 0.35);
  } catch {}
}

function playSuccessChime() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.1);
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.3);
  } catch {}
}

function playErrorChime() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'square';
    osc.frequency.setValueAtTime(220, ctx.currentTime);
    osc.frequency.setValueAtTime(180, ctx.currentTime + 0.15);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.3);
  } catch {}
}

function speak(text: string, lang: 'en' | 'ms' = 'en') {
  if (!window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang === 'ms' ? 'ms-MY' : 'en-US';
  u.rate = 1.05;
  u.pitch = 0.95;
  u.volume = 0.7;
  window.speechSynthesis.speak(u);
}

export default function JarvisWake({ onAgentCall, onNavigate, activeTab }: JarvisWakeProps) {
  const [enabled, setEnabled] = useState(false);
  const [orbStatus, setOrbStatus] = useState<OrbStatus>('idle');
  const [orbVisible, setOrbVisible] = useState(false);
  const [responseText, setResponseText] = useState('');
  const [lastTranscript, setLastTranscript] = useState('');

  const handleWake = useCallback(() => {
    playJarvisChime();
    setOrbStatus('listening');
    setOrbVisible(true);
    setResponseText('');
    setLastTranscript('');
  }, []);

  const handleCommand = useCallback(async (transcript: string, lang: 'en' | 'ms') => {
    setLastTranscript(transcript);
    const intent = parseCommand(transcript);

    switch (intent.type) {
      case 'stop':
        setOrbStatus('success');
        setResponseText(lang === 'ms' ? 'Baik, senyap sekarang.' : 'Going silent now.');
        playSuccessChime();
        speak(lang === 'ms' ? 'Baik, senyap sekarang.' : 'Going silent now.', lang);
        setTimeout(() => {
          setEnabled(false);
          setOrbVisible(false);
        }, 2000);
        break;

      case 'status': {
        setOrbStatus('processing');
        try {
          const data = await hermesClient.getTelemetry();
          const count = Object.keys(data).length;
          const msg = lang === 'ms'
            ? `${count} ejen aktif dalam sistem.`
            : `${count} agents active in the system.`;
          setResponseText(msg);
          setOrbStatus('success');
          speak(msg, lang);
          playSuccessChime();
        } catch {
          const msg = lang === 'ms'
            ? 'Maaf, tidak dapat mengakses telemetri.'
            : 'Sorry, could not access telemetry.';
          setResponseText(msg);
          setOrbStatus('error');
          speak(msg, lang);
          playErrorChime();
        }
        setTimeout(() => setOrbStatus('listening'), 3000);
        break;
      }

      case 'list': {
        setOrbStatus('processing');
        const names = [
          'Master Planner', 'Claude', 'Gemini', 'Hermes', 'OpenClair',
          'Antigravity', 'Codex', 'FreeClaude', 'Reasonix', 'OpenCode',
          'OpenDesign', 'Nexus', 'Sentry', 'Cortex', 'Forge',
          'Echo', 'Loom', 'Pulse', 'Mirage', 'Hive', 'Makmal',
        ];
        const msg = lang === 'ms'
          ? `${names.length} ejen tersedia: ${names.slice(0, 5).join(', ')} dan lain-lain.`
          : `${names.length} agents available: ${names.slice(0, 5).join(', ')} and more.`;
        setResponseText(msg);
        setOrbStatus('success');
        speak(msg, lang);
        playSuccessChime();
        setTimeout(() => setOrbStatus('listening'), 3000);
        break;
      }

      case 'dispatch': {
        setOrbStatus('processing');
        try {
          const result = await hermesClient.dispatch({
            agentId: intent.agentId,
            prompt: intent.message,
            temperature: 0.4,
            maxTokens: 1024,
            systemPrompt: '',
          });
          const summary = result.content.slice(0, 200);
          setResponseText(summary);
          setOrbStatus('success');
          speak(
            lang === 'ms'
              ? `Ejen ${intent.agentId} membalas: ${summary.slice(0, 100)}`
              : `${intent.agentId} responded: ${summary.slice(0, 100)}`,
            lang
          );
          playSuccessChime();
          onAgentCall?.(intent.agentId);
        } catch {
          const msg = lang === 'ms'
            ? `Gagal menghantar ke ${intent.agentId}. Kunci API mungkin belum dikonfigurasi.`
            : `Failed to dispatch to ${intent.agentId}. API key may not be configured.`;
          setResponseText(msg);
          setOrbStatus('error');
          speak(msg, lang);
          playErrorChime();
        }
        setTimeout(() => setOrbStatus('listening'), 4000);
        break;
      }

      case 'navigate': {
        setOrbStatus('success');
        const tabLabel = intent.tab;
        const msg = lang === 'ms'
          ? `Membuka ${tabLabel}.`
          : `Opening ${tabLabel}.`;
        setResponseText(msg);
        speak(msg, lang);
        playSuccessChime();
        onNavigate?.(intent.tab);
        setTimeout(() => setOrbStatus('listening'), 2000);
        break;
      }

      case 'unknown': {
        setOrbStatus('error');
        const msg = lang === 'ms'
          ? 'Maaf, arahan tidak dikenali. Cuba: status, senarai ejen, atau hantar kepada [ejen] [mesej].'
          : 'Sorry, command not recognized. Try: status, list agents, or dispatch to [agent] [message].';
        setResponseText(msg);
        speak(msg, lang);
        playErrorChime();
        setTimeout(() => setOrbStatus('listening'), 4000);
        break;
      }
    }
  }, [onAgentCall, onNavigate]);

  const { isListening: clapListening, error: clapError, audioLevel, startListening: startClap, stopListening: stopClap } = useClapDetection({
    onClap: handleWake,
    threshold: 0.18,
    requiredClaps: 1,
  });

  const { isListening: speechListening, error: speechError, lastTranscript: speechTranscript, lang: speechLang, startListening: startSpeech, stopListening: stopSpeech } = useWakeWord({
    onWake: handleWake,
    onCommand: handleCommand,
  });

  useEffect(() => {
    if (enabled) {
      startClap();
      startSpeech();
    } else {
      stopClap();
      stopSpeech();
      setOrbVisible(false);
      setOrbStatus('idle');
      setResponseText('');
    }
  }, [enabled, startClap, startSpeech, stopClap, stopSpeech]);

  const hasError = clapError || speechError;
  const isActive = enabled && (clapListening || speechListening) && !hasError;

  return (
    <>
      {/* Orb */}
      <JarvisOrb
        status={orbStatus}
        audioLevel={audioLevel}
        transcript={lastTranscript || speechTranscript}
        responseText={responseText}
        visible={orbVisible && enabled}
      />

      {/* Wake flash overlay */}
      <AnimatePresence>
        {orbStatus === 'listening' && orbVisible && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.15, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 2, repeat: Infinity }}
            className="fixed inset-0 z-30 pointer-events-none"
            style={{
              background: 'radial-gradient(ellipse at 50% 80%, rgba(6, 182, 212, 0.2) 0%, transparent 60%)',
            }}
          />
        )}
      </AnimatePresence>

      {/* Floating mic button */}
      <div className="fixed bottom-4 right-4 z-30 flex items-center gap-2">
        <AnimatePresence>
          {isActive && orbStatus === 'listening' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-950/80 border border-cyan-500/30 backdrop-blur"
            >
              <span className="text-[9px] font-mono text-cyan-400">
                {speechLang === 'ms' ? 'DENGAR' : 'LISTENING'}
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        <button
          onClick={() => setEnabled(!enabled)}
          title={enabled ? 'Disable JARVIS' : 'Enable JARVIS voice assistant'}
          className={`relative w-11 h-11 rounded-full flex items-center justify-center transition shadow-lg ${
            enabled
              ? 'bg-cyan-500/20 border border-cyan-500/50 text-cyan-400'
              : 'bg-slate-900/80 border border-slate-700/50 text-slate-500 hover:text-slate-300'
          }`}
        >
          {enabled ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
          {enabled && (
            <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-cyan-400 animate-ping" />
          )}
        </button>
      </div>

      {/* Error toast */}
      {hasError && enabled && (
        <div className="fixed bottom-16 right-4 z-30 px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/30 backdrop-blur">
          <span className="text-[9px] font-mono text-red-400">{clapError || speechError}</span>
        </div>
      )}
    </>
  );
}
