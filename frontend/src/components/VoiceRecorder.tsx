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
}) => {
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
    <div className={`voice-action-container ${recordingState} ${compact ? 'compact' : ''}`}>
      {recordingState === 'ready' && !compact && (
        <div className="voice-ready-block">
          <button
            type="button"
            className="btn-voice-hero"
            onClick={handleStart}
            disabled={disabled}
            aria-label={strings.tapToSpeak}
          >
            <span className="mic-icon" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
                <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                <line x1="12" y1="19" x2="12" y2="23"/>
                <line x1="8" y1="23" x2="16" y2="23"/>
              </svg>
            </span>
            <span className="btn-voice-label">{strings.tapToSpeak}</span>
          </button>
          <p className="voice-prompt-text">{strings.speakPrompt}</p>
        </div>
      )}

      {recordingState === 'ready' && compact && (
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
            <span className="voice-compact-label">{strings.tapToSpeak}</span>
          </button>
        </div>
      )}

      {recordingState === 'recording' && (
        <div className={`voice-recording-card ${compact ? 'compact' : ''}`} role="status" aria-live="assertive">
          <div className="recording-indicator-row">
            <span className="listening-pulse" aria-hidden="true"></span>
            <span className="listening-label">{strings.listening}</span>
            <span className="recording-duration">{formatDuration(recordingSeconds)}</span>
          </div>

          <div className="recording-actions-row">
            <button
              type="button"
              className="btn-recording-stop"
              onClick={handleStop}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <rect x="4" y="4" width="16" height="16" rx="2" />
              </svg>
              <span>{strings.stopRecording}</span>
            </button>
            <button
              type="button"
              className="btn-recording-cancel"
              onClick={handleCancel}
            >
              {strings.cancelRecording}
            </button>
          </div>
        </div>
      )}

      {recordingState === 'processing' && (
        <div className={`voice-processing-card ${compact ? 'compact' : ''}`} role="status" aria-live="polite">
          <span className="civic-spinner-sm" aria-hidden="true"></span>
          <span className="processing-text">{strings.transcribing}</span>
        </div>
      )}
    </div>
  );
};
