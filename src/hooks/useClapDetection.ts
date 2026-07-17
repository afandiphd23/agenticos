import { useRef, useCallback, useState } from 'react';

interface ClapDetectionOptions {
  onClap?: () => void;
  threshold?: number;
  minInterval?: number;
  requiredClaps?: number;
}

export function useClapDetection({
  onClap,
  threshold = 0.18,
  minInterval = 400,
  requiredClaps = 1,
}: ClapDetectionOptions) {
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const clapTimestampsRef = useRef<number[]>([]);
  const listeningRef = useRef(false);

  const startListening = useCallback(async () => {
    try {
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const audioCtx = new AudioContext();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }
      audioCtxRef.current = audioCtx;

      const source = audioCtx.createMediaStreamSource(stream);
      sourceRef.current = source;

      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      source.connect(analyser);
      analyserRef.current = analyser;

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      let lastClapTime = 0;
      listeningRef.current = true;

      const detect = () => {
        if (!analyserRef.current || !listeningRef.current) return;
        analyserRef.current.getByteTimeDomainData(dataArray);

        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          const value = (dataArray[i] - 128) / 128;
          sum += value * value;
        }
        const rms = Math.sqrt(sum / dataArray.length);
        setAudioLevel(Math.round(rms * 100));

        if (rms > threshold) {
          const now = Date.now();
          if (now - lastClapTime > minInterval) {
            lastClapTime = now;
            clapTimestampsRef.current.push(now);

            const recent = clapTimestampsRef.current.filter(t => now - t < 2000);
            clapTimestampsRef.current = recent;

            if (recent.length >= requiredClaps) {
              clapTimestampsRef.current = [];
              onClap?.();
            }
          }
        }

        rafRef.current = requestAnimationFrame(detect);
      };

      rafRef.current = requestAnimationFrame(detect);
      setIsListening(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Microphone access denied';
      setError(msg);
    }
  }, [onClap, threshold, minInterval, requiredClaps]);

  const stopListening = useCallback(() => {
    listeningRef.current = false;
    cancelAnimationFrame(rafRef.current);
    audioCtxRef.current?.close();
    streamRef.current?.getTracks().forEach(t => t.stop());
    audioCtxRef.current = null;
    sourceRef.current = null;
    analyserRef.current = null;
    streamRef.current = null;
    setAudioLevel(0);
    setIsListening(false);
  }, []);

  return { isListening, error, audioLevel, startListening, stopListening };
}
