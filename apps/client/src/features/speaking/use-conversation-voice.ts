import { DEFAULT_TARGET_LANGUAGE, LANGUAGES } from '@ldg/shared';
import { useEffect, useRef, useState } from 'react';

// Speech recognition is still prefixed in some browsers.
interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: (event: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void;
  onerror: (event: { error: string }) => void;
  onend: () => void;
  start(): void;
  stop(): void;
  abort(): void;
}
type Constructor = new () => Recognition;

export function useConversationVoice() {
  const browser = window as Window & { SpeechRecognition?: Constructor; webkitSpeechRecognition?: Constructor };
  const Recognizer = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
  const canPlay = Boolean(window.speechSynthesis && window.SpeechSynthesisUtterance);
  const input = useRef<Recognition | null>(null);
  const output = useRef<SpeechSynthesisUtterance | null>(null);
  const [listening, setListening] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState('');

  function silence() {
    if (!output.current) return;
    output.current = null;
    window.speechSynthesis.cancel();
    setPlaying(false);
  }

  function play(text: string, rate: number, afterPlayback?: () => void) {
    if (!canPlay || input.current) return;
    silence();
    setError('');
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = LANGUAGES[DEFAULT_TARGET_LANGUAGE].speechLocale;
    utterance.rate = rate;
    const finish = (failed: boolean) => {
      if (output.current !== utterance) return;
      output.current = null;
      setPlaying(false);
      if (!failed) afterPlayback?.();
      if (failed) setError('Playback failed. Try Listen again or check your device’s English voices.');
    };
    utterance.onend = () => finish(false);
    utterance.onerror = () => finish(true);
    output.current = utterance;
    setPlaying(true);
    try { window.speechSynthesis.speak(utterance); } catch { finish(true); }
  }

  function discard() {
    const active = input.current;
    input.current = null;
    active?.abort();
    setListening(false);
  }

  function listen(preview: (text: string) => void, complete: (text: string) => void, manual: boolean) {
    if (!Recognizer || input.current) return;
    silence();
    setError('');
    try {
      const session = new Recognizer();
      input.current = session;
      session.lang = LANGUAGES[DEFAULT_TARGET_LANGUAGE].speechLocale;
      session.interimResults = true;
      session.continuous = manual;
      let finalText = '';
      session.onresult = event => {
        if (input.current !== session) return;
        const results = Array.from(event.results);
        finalText = results.filter(r => r.isFinal).map(r => r[0].transcript).join(' ').trim();
        preview(results.map(r => r[0].transcript).join(' ').trim());
      };
      session.onerror = event => {
        if (input.current !== session) return;
        input.current = null;
        setListening(false);
        const messages: Record<string, string> = {
          'not-allowed': 'Microphone access was denied. Allow microphone access in site and device settings.',
          'service-not-allowed': 'Your browser blocked its speech service. Try recording instead.',
          'audio-capture': 'No microphone input. Check your selected device and close other apps using it.',
          network: 'Browser speech recognition could not connect. You can still record and listen back.',
          'no-speech': 'No speech detected. Check your microphone by recording a short reply.',
          'language-not-supported': 'Your browser does not support this recognition language. Try recording instead.',
        };
        setError(messages[event.error] ?? 'Your browser stopped listening. Try recording or type your reply.');
      };
      session.onend = () => {
        if (input.current !== session) return;
        input.current = null;
        setListening(false);
        if (finalText) complete(finalText);
        else setError('The browser stopped before confirming speech. Try recording to check your microphone.');
      };
      setListening(true);
      session.start();
    } catch {
      input.current = null;
      setListening(false);
      setError('Could not start the microphone. Type your reply instead.');
    }
  }

  useEffect(() => {
    function release() {
      const session = input.current;
      input.current = null;
      session?.abort();
      if (output.current) {
        output.current = null;
        window.speechSynthesis.cancel();
      }
    }
    function onVisibilityChange() {
      if (!document.hidden) return;
      release();
      setListening(false);
      setPlaying(false);
    }
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      release();
    };
  }, []);

  return { clearError: () => setError(''), canPlay, canListen: Boolean(Recognizer), listen, listening, play, playing, silence, error,
    finish: () => input.current?.stop(), discard };
}
