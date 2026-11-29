import React, { useState, useRef, useEffect } from 'react';
import { ApiError, transcribeAudio, type SttLanguageMode, type TranscribeResponse } from '../services/api';
import type { UIStrings } from '../i18n';

interface VoiceRecorderProps {
  sttMode?: SttLanguageMode;
  disabled?: boolean;
  onTranscribed: (result: TranscribeResponse) => void;
  onError: (message: string) => void;
  strings: UIStrings;
  compact?: boolean;
  variant?: 'hero' | 'docked-center' | 'compact';
}

const MAX_RECORDING_SECONDS = 120;

function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export const VoiceRecorder: React.FC<VoiceRecorderProps> = ({
  sttMode = 'auto',
  disabled = false,
  onTranscribed,
  onError,
  strings,
  compact = false,
  variant,
}) => {
  const isDockedCenter = variant === 'docked-center';
  const [recordingState, setRecordingState] = useState<
    'ready' | 'recording' | 'processing'
  >('ready');
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const stopTracks = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  const handleStart = async () => {
    onError('');
    audioChunksRef.current = [];
    setRecordingSeconds(0);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          channelCount: 1,
        },
      });
      streamRef.current = stream;

      const mimeTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
      ];
      const selectedMimeType = mimeTypes.find((type) =>
        MediaRecorder.isTypeSupported(type)
      );

      const mediaRecorder = new MediaRecorder(
        stream,
        selectedMimeType ? { mimeType: selectedMimeType } : undefined
      );
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        stopTracks();
        const recordedBlob = new Blob(audioChunksRef.current, {
          type: mediaRecorder.mimeType || 'audio/webm',
        });

        if (recordedBlob.size < 1000) {
          setRecordingState('ready');
          onError(strings.noSpeechDetected);
          return;
        }

        // Auto-transcribe upon completing speech
        setRecordingState('processing');
        try {
          const res = await transcribeAudio(recordedBlob, sttMode);
          if (!res.transcript || res.transcript.trim().length === 0) {
            setRecordingState('ready');
            onError(strings.noSpeechDetected);
            return;
          }
          setRecordingState('ready');
          onTranscribed(res);
        } catch (transcribeErr: unknown) {
          setRecordingState('ready');
          if (
            transcribeErr instanceof ApiError &&
            (transcribeErr.code === 'NO_SPEECH_DETECTED' || transcribeErr.status === 422)
          ) {
            onError(strings.noSpeechDetected);
          } else if (
            transcribeErr instanceof ApiError &&
            (transcribeErr.code === 'SERVICE_NOT_CONFIGURED' || transcribeErr.status === 503)
          ) {
            onError(strings.voiceNotConfigured);
          } else if (
            transcribeErr instanceof ApiError &&
            (transcribeErr.code === 'INVALID_API_KEY' ||
              transcribeErr.status === 401 ||
              transcribeErr.status === 403)
          ) {
            onError(strings.invalidApiKey);
          } else if (
            transcribeErr instanceof ApiError &&
            (transcribeErr.code === 'PROVIDER_TIMEOUT' || transcribeErr.status === 504)
          ) {
            onError(strings.providerTimeout);
          } else if (
            transcribeErr instanceof ApiError &&
            (transcribeErr.code === 'PROVIDER_ERROR' || transcribeErr.status === 502)
          ) {
            onError(strings.providerUnavailable);
          } else {
            const err = transcribeErr as Error;
            onError(err.message || strings.genericError);
          }
        }
      };

      mediaRecorder.start(250);
      setRecordingState('recording');

      let secs = 0;
      timerRef.current = window.setInterval(() => {
        secs += 1;
        setRecordingSeconds(secs);
        if (secs >= MAX_RECORDING_SECONDS) {
          handleStop();
        }
      }, 1000);
    } catch (err: unknown) {
      setRecordingState('ready');
      const error = err as Error;
      if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        onError(strings.micPermissionDenied);
      } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
        onError(strings.noMicDetected);
      } else {
        onError(error.message || strings.genericError);
      }
    }
  };

  const handleStop = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleCancel = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    audioChunksRef.current = [];
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.onstop = null;
      mediaRecorderRef.current.stop();
    }
    stopTracks();
    setRecordingSeconds(0);
    setRecordingState('ready');
  };

  return (
    <div className={`voice-action-container ${recordingState} ${isDockedCenter ? 'docked-center' : compact ? 'compact' : ''}`}>
      {recordingState === 'ready' && isDockedCenter && (
        <div className="voice-docked-center-block">
          <button
            type="button"
            className="btn-voice-docked-center"
            onClick={handleStart}
            disabled={disabled}
            aria-label={strings.tapToSpeak}
            title={strings.tapToSpeak}
          >
            <span className="mic-icon-docked" aria-hidden="true">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
                <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                <line x1="12" y1="19" x2="12" y2="23"/>
                <line x1="8" y1="23" x2="16" y2="23"/>
              </svg>
            </span>
          </button>
          <span className="voice-docked-caption">{strings.tapToSpeak}</span>
        </div>
      )}

      {recordingState === 'ready' && !isDockedCenter && !compact && (
        <div className="voice-ready-block hero-circular-layout">
          <div className="hero-focal-mic-wrapper">
            <button
              type="button"
              className="btn-voice-hero circular-mic-btn branded-focal-mic"
              onClick={handleStart}
              disabled={disabled}
              aria-label={strings.tapToSpeak}
            >
              <span className="mic-icon" aria-hidden="true">
                <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                  <line x1="12" y1="19" x2="12" y2="23"/>
                  <line x1="8" y1="23" x2="16" y2="23"/>
                </svg>
              </span>
            </button>
          </div>
          <div className="hero-focal-caption-stack">
            <span className="voice-hero-caption">{strings.tapToSpeak}</span>
            <span className="voice-hero-sub-prompt">{strings.speakPrompt}</span>
          </div>
        </div>
      )}

      {recordingState === 'ready' && !isDockedCenter && compact && (
        <div className="voice-compact-block">
          <button
            type="button"
            className="btn-voice-compact"
            onClick={handleStart}
            disabled={disabled}
            aria-label={strings.tapToSpeak}
            title={strings.tapToSpeak}
          >
            <span className="mic-icon-compact" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
                <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                <line x1="12" y1="19" x2="12" y2="23"/>
                <line x1="8" y1="23" x2="16" y2="23"/>
              </svg>
            </span>
          </button>
        </div>
      )}

      {recordingState === 'recording' && !isDockedCenter && !compact && (
        <div className="voice-ready-block hero-circular-layout" role="status" aria-live="assertive">
          <div className="hero-focal-mic-wrapper recording-active">
            {/* Subtle gentle pulsing ring indicating active listening */}
            <div className="recording-ripple-ring" aria-hidden="true" />
            <button
              type="button"
              className="btn-voice-hero circular-mic-btn branded-focal-mic recording-stop-btn"
              onClick={handleStop}
              aria-label={strings.stopRecording}
              title={strings.stopRecording}
            >
              {/* Clean solid stop icon (square) that any user immediately recognizes */}
              <span className="stop-square-icon" aria-hidden="true" />
            </button>
          </div>
          <div className="hero-focal-caption-stack">
            <div className="recording-status-line">
              <span className="recording-red-dot" aria-hidden="true" />
              <span className="recording-live-timer">{formatDuration(recordingSeconds)}</span>
            </div>
            <span className="voice-hero-caption">{strings.listening}</span>
            <span className="voice-hero-sub-prompt">{strings.speakPrompt}</span>
            <button
              type="button"
              className="btn-cancel-recording-inline"
              onClick={handleCancel}
            >
              {strings.cancelRecording}
            </button>
          </div>
        </div>
      )}

      {recordingState === 'recording' && (isDockedCenter || compact) && (
        <div className={`voice-compact-recording-row ${isDockedCenter ? 'docked-center' : 'compact'}`} role="status" aria-live="assertive">
          <button
            type="button"
            className="btn-compact-stop"
            onClick={handleStop}
            aria-label={strings.stopRecording}
            title={strings.stopRecording}
          >
            <span className="stop-square-icon-sm" aria-hidden="true" />
          </button>
          <div className="compact-recording-info">
            <span className="recording-red-dot" aria-hidden="true" />
            <span className="recording-live-timer">{formatDuration(recordingSeconds)}</span>
            <span className="compact-listening-text">{strings.listening}</span>
          </div>
          <button
            type="button"
            className="btn-cancel-recording-inline"
            onClick={handleCancel}
          >
            {strings.cancelRecording}
          </button>
        </div>
      )}

      {recordingState === 'processing' && (
        <div className={`voice-processing-card ${isDockedCenter ? 'docked-center' : compact ? 'compact' : ''}`} role="status" aria-live="polite">
          <span className="civic-spinner-sm" aria-hidden="true"></span>
          <span className="processing-text">{strings.transcribing}</span>
        </div>
      )}
    </div>
  );
};
