import React, { useState, useRef, useEffect } from 'react';
import { synthesizeSpeech, type SupportedLanguage } from '../services/api';

interface AudioPlayerProps {
  text: string;
  language: SupportedLanguage;
  label?: string;
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({
  text,
  language,
  label,
}) => {
  const [state, setState] = useState<'idle' | 'loading' | 'playing' | 'paused'>('idle');
  const [error, setError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cachedSrcRef = useRef<string | null>(null);
  const cachedKeyRef = useRef<string>('');

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const handleTogglePlay = async () => {
    setError(null);

    if (state === 'playing' && audioRef.current) {
      audioRef.current.pause();
      setState('paused');
      return;
    }

    if (state === 'paused' && audioRef.current) {
      await audioRef.current.play();
      setState('playing');
      return;
    }

    const cacheKey = `${language}:${text}`;

    try {
      let src = cachedKeyRef.current === cacheKey ? cachedSrcRef.current : null;

      if (!src) {
        setState('loading');
        const truncated = text.slice(0, 2400);
        const res = await synthesizeSpeech(truncated, language);
        src = `data:audio/mpeg;base64,${res.audioBase64}`;
        cachedSrcRef.current = src;
        cachedKeyRef.current = cacheKey;
      }

      const audio = new Audio(src);
      audioRef.current = audio;

      audio.onended = () => setState('idle');
      audio.onerror = () => {
        setState('idle');
        setError('Could not play generated audio.');
      };

      await audio.play();
      setState('playing');
    } catch (err: unknown) {
      const e = err as Error;
      setState('idle');
      setError(e.message || 'Voice playback unavailable.');
    }
  };

  const buttonText =
    state === 'loading'
      ? 'Generating voice...'
      : state === 'playing'
      ? '⏸ Pause Voice'
      : state === 'paused'
      ? '▶ Resume Voice'
      : label || (language === 'te-IN' ? '🔊 తెలుగులో వినండి (Listen)' : '🔊 Listen to Response');

  return (
    <div className="audio-tts-wrapper">
      <button
        type="button"
        className={`btn-tts ${state === 'playing' ? 'playing' : ''}`}
        onClick={handleTogglePlay}
        disabled={state === 'loading'}
      >
        {buttonText}
      </button>
      {error && <span className="tts-error">{error}</span>}
    </div>
  );
};
