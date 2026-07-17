import { useRef, useCallback, useState } from 'react';
import { detectLanguage } from './useJarvisCommands';

const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;

interface UseWakeWordOptions {
  onWake?: () => void;
  onCommand?: (transcript: string, lang: 'en' | 'ms') => void;
  wakeWords?: string[];
}

const DEFAULT_WAKE_EN = ['agent os', 'jarvis', 'wake up', 'hey agent'];
const DEFAULT_WAKE_MS = ['hai ejen', 'agent bangun', 'hei ejen', 'agent os'];

export function useWakeWord({
  onWake,
  onCommand,
  wakeWords,
}: UseWakeWordOptions) {
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastTranscript, setLastTranscript] = useState('');
  const [lang, setLang] = useState<'en' | 'ms'>('en');
  const recognitionRef = useRef<any>(null);
  const shouldRestart = useRef(false);
  const wokenRef = useRef(false);
  const wakeTimeoutRef = useRef<ReturnType<typeof setTimeout>>();

  const allWakeWords = wakeWords || [...DEFAULT_WAKE_EN, ...DEFAULT_WAKE_MS];

  const startListening = useCallback(() => {
    if (!SpeechRecognitionAPI) {
      setError('Speech recognition not supported');
      return;
    }

    try {
      const recognition = new (SpeechRecognitionAPI as any)();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onresult = (event: any) => {
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript: string = event.results[i][0].transcript.trim();
          const lower = transcript.toLowerCase();

          if (event.results[i].isFinal) {
            setLastTranscript(transcript);
            const detectedLang = detectLanguage(transcript);
            setLang(detectedLang);

            // Check wake words
            let woke = false;
            for (const word of allWakeWords) {
              if (lower.includes(word.toLowerCase())) {
                woke = true;
                wokenRef.current = true;
                onWake?.();

                // Reset wake timeout
                clearTimeout(wakeTimeoutRef.current);
                wakeTimeoutRef.current = setTimeout(() => {
                  wokenRef.current = false;
                }, 8000);
                break;
              }
            }

            // If already woken, treat as command
            if (!woke && wokenRef.current) {
              onCommand?.(transcript, detectedLang);

              // Reset wake after command
              clearTimeout(wakeTimeoutRef.current);
              wakeTimeoutRef.current = setTimeout(() => {
                wokenRef.current = false;
              }, 5000);
            }
          }
        }
      };

      recognition.onerror = (event: any) => {
        if (event.error === 'not-allowed') {
          setError('Microphone access denied');
        } else if (event.error !== 'aborted') {
          setError('Speech recognition error');
        }
      };

      recognition.onend = () => {
        if (shouldRestart.current) {
          try {
            recognition.start();
          } catch {}
        } else {
          setIsListening(false);
        }
      };

      recognition.start();
      recognitionRef.current = recognition;
      shouldRestart.current = true;
      setIsListening(true);
      setError(null);
    } catch (err) {
      setError('Failed to start speech recognition');
    }
  }, [onWake, onCommand, allWakeWords.join(',')]);

  const stopListening = useCallback(() => {
    shouldRestart.current = false;
    clearTimeout(wakeTimeoutRef.current);
    wokenRef.current = false;
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setIsListening(false);
  }, []);

  return { isListening, error, lastTranscript, lang, startListening, stopListening };
}
