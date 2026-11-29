import React, { useState, useRef, useEffect } from 'react';
import { Volume2 } from 'lucide-react';
import { ApiError, synthesizeSpeech, type SupportedLanguage } from '../services/api';
import type { UIStrings } from '../i18n';

interface AudioPlayerProps {
  text: string;
  language: SupportedLanguage;
  strings: UIStrings;
  variant?: 'pill' | 'icon';
}

let activeGlobalAudio: HTMLAudioElement | null = null;
let activeGlobalSetState: ((st: 'idle' | 'loading' | 'playing' | 'paused') => void) | null = null;

const globalAudioCache = new Map<string, string>();
const inFlightPrefetch = new Map<string, Promise<string>>();

function sliceSafeUtf16(input: string, maxUnits: number): string {
  if (input.length <= maxUnits) return input;
  let end = maxUnits;
  const code = input.charCodeAt(end - 1);
  if (code >= 0xd800 && code <= 0xdbff) {
    end -= 1;
  }
  return input.slice(0, end);
}

function getAudioSrc(text: string, language: SupportedLanguage): Promise<string> {
  const safeText = sliceSafeUtf16(text.trim(), 2000);
  const cacheKey = `${language}:${safeText}`;
  const cached = globalAudioCache.get(cacheKey);
  if (cached) {
    return Promise.resolve(cached);
  }
  const pending = inFlightPrefetch.get(cacheKey);
  if (pending) {
    return pending;
  }
  const fetchPromise = synthesizeSpeech(safeText, language)
    .then((res) => {
      const src = `data:audio/mpeg;base64,${res.audioBase64}`;
      globalAudioCache.set(cacheKey, src);
      inFlightPrefetch.delete(cacheKey);
      return src;
    })
    .catch((err) => {
      inFlightPrefetch.delete(cacheKey);
      throw err;
    });

  inFlightPrefetch.set(cacheKey, fetchPromise);
  return fetchPromise;
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({
  text,
  language,
  strings,
  variant = 'icon',
}) => {
  const [state, setState] = useState<'idle' | 'loading' | 'playing' | 'paused'>('idle');
  const [hasError, setHasError] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Background prefetch audio as soon as the response card renders
  useEffect(() => {
    if (!text || text.trim().length === 0) return;
    getAudioSrc(text, language).catch(() => {
      // Non-blocking prefetch error; manual click will report any persistent failure
    });
  }, [text, language]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        if (activeGlobalAudio === audioRef.current) {
          activeGlobalAudio = null;
          activeGlobalSetState = null;
        }
        audioRef.current = null;
      }
    };
  }, []);

  const handleTogglePlay = async () => {
    setHasError(false);
    setErrorMessage(null);

    if (state === 'playing' && audioRef.current) {
      audioRef.current.pause();
      setState('paused');
      return;
    }

    if (state === 'paused' && audioRef.current) {
      if (activeGlobalAudio && activeGlobalAudio !== audioRef.current) {
        activeGlobalAudio.pause();
        if (activeGlobalSetState) activeGlobalSetState('idle');
      }
      activeGlobalAudio = audioRef.current;
      activeGlobalSetState = setState;
      try {
        await audioRef.current.play();
        setState('playing');
      } catch {
        setState('idle');
        setHasError(true);
        if (activeGlobalAudio === audioRef.current) {
          activeGlobalAudio = null;
          activeGlobalSetState = null;
        }
      }
      return;
    }

    try {
      setState('loading');
      const src = await getAudioSrc(text, language);

      const audio = new Audio(src);
      audioRef.current = audio;

      if (activeGlobalAudio && activeGlobalAudio !== audio) {
        activeGlobalAudio.pause();
        if (activeGlobalSetState) activeGlobalSetState('idle');
      }
      activeGlobalAudio = audio;
      activeGlobalSetState = setState;

      audio.onended = () => {
        setState('idle');
        if (activeGlobalAudio === audio) {
          activeGlobalAudio = null;
          activeGlobalSetState = null;
        }
      };

      audio.onerror = () => {
        setState('idle');
        setHasError(true);
        if (activeGlobalAudio === audio) {
          activeGlobalAudio = null;
          activeGlobalSetState = null;
        }
      };

      await audio.play();
      setState('playing');
    } catch (err: unknown) {
      setState('idle');
      setHasError(true);
      if (
        err instanceof ApiError &&
        (err.code === 'SERVICE_NOT_CONFIGURED' || err.status === 503)
      ) {
        setErrorMessage(strings.ttsNotConfigured);
      } else if (
        err instanceof ApiError &&
        (err.code === 'INVALID_API_KEY' || err.status === 401 || err.status === 403)
      ) {
        setErrorMessage(strings.invalidApiKey);
      } else if (
        err instanceof ApiError &&
        (err.code === 'PROVIDER_TIMEOUT' || err.status === 504)
      ) {
        setErrorMessage(strings.providerTimeout);
      } else {
        setErrorMessage(strings.audioUnavailable);
      }
      if (activeGlobalAudio === audioRef.current) {
        activeGlobalAudio = null;
        activeGlobalSetState = null;
      }
    }
  };

  if (variant === 'icon') {
    return (
      <div className="audio-control-inline">
        <button
          type="button"
          className={`msg-action-icon-btn ${state === 'playing' ? 'active' : ''}`}
          onClick={handleTogglePlay}
          disabled={state === 'loading'}
          aria-label={
            state === 'playing'
              ? strings.pauseAudio
              : state === 'loading'
              ? strings.listeningAudio
              : strings.listenToResponse
          }
          title={
            state === 'playing'
              ? strings.pauseAudio
              : state === 'loading'
              ? strings.listeningAudio
              : strings.listenToResponse
          }
        >
          {state === 'loading' ? (
            <span className="civic-spinner-sm" style={{ width: 14, height: 14, borderWidth: 2 }} aria-hidden="true" />
          ) : (
            <Volume2 size={16} />
          )}
        </button>

        {hasError && (
          <span className="audio-error-text" role="alert">
            {errorMessage || strings.audioUnavailable}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="audio-control-inline">
      <button
        type="button"
        className={`btn-listen-response ${state}`}
        onClick={handleTogglePlay}
        disabled={state === 'loading'}
        aria-label={
          state === 'playing'
            ? strings.pauseAudio
            : state === 'loading'
            ? strings.listeningAudio
            : strings.listenToResponse
        }
      >
        <span className="audio-icon" aria-hidden="true">
          {state === 'loading' ? (
            <span className="civic-spinner-sm"></span>
          ) : state === 'playing' ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
              <rect x="6" y="4" width="4" height="16" rx="1" />
              <rect x="14" y="4" width="4" height="16" rx="1" />
            </svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
            </svg>
          )}
        </span>
        <span className="audio-btn-text">
          {state === 'loading'
            ? strings.listeningAudio
            : state === 'playing'
            ? strings.pauseAudio
            : strings.listenToResponse}
        </span>
      </button>

      {hasError && (
        <span className="audio-error-text" role="alert">
          {errorMessage || strings.audioUnavailable}
        </span>
      )}
    </div>
  );
};
