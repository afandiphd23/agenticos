import React, { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Waves, Mic, Brain, Zap } from 'lucide-react';

export type OrbStatus = 'idle' | 'listening' | 'processing' | 'success' | 'error';

interface JarvisOrbProps {
  status: OrbStatus;
  audioLevel: number;
  transcript: string;
  responseText?: string;
  visible: boolean;
}

const STATUS_COLORS: Record<OrbStatus, string> = {
  idle: '#06b6d4',
  listening: '#22d3ee',
  processing: '#eab308',
  success: '#10b981',
  error: '#ef4444',
};

export default function JarvisOrb({ status, audioLevel, transcript, responseText, visible }: JarvisOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef(0);

  useEffect(() => {
    if (!visible || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d')!;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    let phase = 0;
    const bars = 48;
    const baseColor = STATUS_COLORS[status];

    const draw = () => {
      ctx.clearRect(0, 0, rect.width, rect.height);

      const cx = rect.width / 2;
      const cy = rect.height / 2;
      const maxRadius = Math.min(cx, cy) * 0.7;
      const level = Math.max(0.05, audioLevel / 100);

      // Outer glow
      const glow = ctx.createRadialGradient(cx, cy, maxRadius * 0.6, cx, cy, maxRadius * 1.3);
      glow.addColorStop(0, baseColor + '30');
      glow.addColorStop(0.5, baseColor + '10');
      glow.addColorStop(1, 'transparent');

      ctx.beginPath();
      ctx.arc(cx, cy, maxRadius * 1.3, 0, Math.PI * 2);
      ctx.fillStyle = glow;
      ctx.fill();

      // Waveform bars
      for (let i = 0; i < bars; i++) {
        const angle = (i / bars) * Math.PI * 2;
        const wave = Math.sin(angle * 3 + phase) * 0.4 + Math.sin(angle * 7 + phase * 1.7) * 0.3 + 0.3;
        const barHeight = maxRadius * 0.25 * wave * (0.5 + level);
        const innerR = maxRadius * 0.5;
        const outerR = innerR + barHeight;

        const x1 = cx + Math.cos(angle) * innerR;
        const y1 = cy + Math.sin(angle) * innerR;
        const x2 = cx + Math.cos(angle) * outerR;
        const y2 = cy + Math.sin(angle) * outerR;

        const alpha = 0.3 + wave * 0.7;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = baseColor + Math.round(alpha * 255).toString(16).padStart(2, '0');
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      // Inner orb
      const orbPulse = 1 + Math.sin(phase * 0.8) * 0.06 + level * 0.15;
      const orbR = maxRadius * 0.38 * orbPulse;
      const orbGlow = ctx.createRadialGradient(cx, cy, orbR * 0.3, cx, cy, orbR);
      orbGlow.addColorStop(0, baseColor + 'dd');
      orbGlow.addColorStop(0.5, baseColor + '66');
      orbGlow.addColorStop(1, baseColor + '11');

      ctx.beginPath();
      ctx.arc(cx, cy, orbR, 0, Math.PI * 2);
      ctx.fillStyle = orbGlow;
      ctx.fill();

      // Center dot
      ctx.beginPath();
      ctx.arc(cx, cy, orbR * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = baseColor;
      ctx.shadowBlur = 12;
      ctx.fill();
      ctx.shadowBlur = 0;

      phase += 0.03 + level * 0.06;
      animRef.current = requestAnimationFrame(draw);
    };

    animRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animRef.current);
  }, [visible, status, audioLevel]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 30 }}
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center gap-3 pointer-events-none"
        >
          {/* Canvas orb */}
          <div className="relative w-48 h-48">
            <canvas
              ref={canvasRef}
              className="w-full h-full"
              style={{ width: 192, height: 192 }}
            />
            {/* Status icon overlay */}
            <div className="absolute inset-0 flex items-center justify-center">
              {status === 'idle' && <Waves className="w-5 h-5 text-cyan-400/60" />}
              {status === 'listening' && <Mic className="w-5 h-5 text-cyan-400 animate-pulse" />}
              {status === 'processing' && <Brain className="w-5 h-5 text-yellow-400 animate-spin" />}
              {status === 'success' && <Zap className="w-5 h-5 text-emerald-400" />}
              {status === 'error' && <Zap className="w-5 h-5 text-red-400" />}
            </div>
          </div>

          {/* Transcript */}
          <AnimatePresence mode="wait">
            {transcript && (
              <motion.div
                key={transcript}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="px-4 py-2 rounded-full bg-slate-950/85 border border-cyan-500/30 backdrop-blur max-w-xs"
              >
                <span className="text-xs font-mono text-cyan-300">{transcript}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Response */}
          <AnimatePresence mode="wait">
            {responseText && (
              <motion.div
                key={responseText}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="px-4 py-2 rounded-xl bg-slate-950/90 border border-emerald-500/30 backdrop-blur max-w-sm"
              >
                <span className="text-[11px] font-mono text-emerald-300 leading-relaxed">{responseText}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
