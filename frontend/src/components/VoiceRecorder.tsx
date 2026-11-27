import React, { useState, useRef, useEffect } from 'react';
import { transcribeAudio, type SttLanguageMode, type TranscribeResponse } from '../services/api';

interface VoiceRecorderProps {
  sttMode: SttLanguageMode;
  disabled?: boolean;
  onTranscribed: (result: TranscribeResponse) => void;
  onError: (message: string) => void;
}

const MAX_RECORDING_SECONDS = 25;

export const VoiceRecorder: React.FC<VoiceRecorderProps> = ({
  sttMode,
  disabled = false,
  onTranscribed,
  onError,
}) => {
  const [recordingState, setRecordingState] = useState<
    'idle' | 'recording' | 'recorded' | 'transcribing'
  >('idle');
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, [audioUrl]);

  const stopRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const startRecording = async () => {
    onError('');
    setAudioBlob(null);
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }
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

      mediaRecorder.onstop = () => {
        const recordedBlob = new Blob(audioChunksRef.current, {
          type: mediaRecorder.mimeType || 'audio/webm',
        });
        setAudioBlob(recordedBlob);
        setAudioUrl(URL.createObjectURL(recordedBlob));
        setRecordingState('recorded');

        if (streamRef.current) {
          streamRef.current.getTracks().forEach((track) => track.stop());
          streamRef.current = null;
        }
      };

      mediaRecorder.start(250);
      setRecordingState('recording');

      let seconds = 0;
      timerRef.current = window.setInterval(() => {
        seconds += 1;
        setRecordingSeconds(seconds);
        if (seconds >= MAX_RECORDING_SECONDS) {
          stopRecording();
        }
      }, 1000);
    } catch (err: unknown) {
      const error = err as Error;
      setRecordingState('idle');
      if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        onError('Microphone permission denied. Please allow microphone access to record.');
      } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
        onError('No microphone detected. Please connect a microphone or type your message below.');
      } else {
        onError(`Could not start recording: ${error.message}`);
      }
    }
  };

  const resetRecording = () => {
    stopRecording();
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }
    setAudioBlob(null);
    setRecordingSeconds(0);
    setRecordingState('idle');
  };

  const handleTranscribe = async () => {
    if (!audioBlob) return;
    setRecordingState('transcribing');
    onError('');

    try {
      const data = await transcribeAudio(audioBlob, sttMode);
      if (!data.transcript || data.transcript.trim().length === 0) {
        setRecordingState('recorded');
        onError('No clear speech was detected. Please try recording again or type below.');
        return;
      }
      setRecordingState('recorded');
      onTranscribed(data);
    } catch (err: unknown) {
      const error = err as Error;
      setRecordingState('recorded');
      onError(error.message || 'Voice transcription failed.');
    }
  };

  return (
    <div className={`recorder-box ${recordingState === 'recording' ? 'recording-active' : ''}`}>
      <div className="recorder-controls">
        {recordingState !== 'recording' ? (
          <button
            type="button"
            className="btn btn-record"
            onClick={startRecording}
            disabled={disabled || recordingState === 'transcribing'}
          >
            <span>🎙️</span>
            <span>{audioBlob ? 'Record Again' : 'Speak Problem (Max 25s)'}</span>
          </button>
        ) : (
          <button type="button" className="btn btn-stop" onClick={stopRecording}>
            <span>⏹️</span>
            <span>
              Stop (0:{recordingSeconds < 10 ? `0${recordingSeconds}` : recordingSeconds} / 0:
              {MAX_RECORDING_SECONDS})
            </span>
          </button>
        )}

        {recordingState === 'recorded' && (
          <>
            <button
              type="button"
              className="btn btn-transcribe"
              onClick={handleTranscribe}
              disabled={disabled}
            >
              <span>⚡</span>
              <span>Transcribe Voice</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={resetRecording}
              disabled={disabled}
            >
              <span>✕</span>
              <span>Clear</span>
            </button>
          </>
        )}
      </div>

      {recordingState === 'recording' && (
        <div className="recording-live-status">
          <span className="pulsing-rec-dot"></span>
          <span>Listening... speak clearly in English or Telugu</span>
        </div>
      )}

      {audioUrl && recordingState === 'recorded' && (
        <div className="audio-preview-inline">
          <audio controls src={audioUrl} className="audio-player-compact" />
        </div>
      )}

      {recordingState === 'idle' && (
        <p className="mic-consent-note">
          Audio is recorded only when you press Speak and is processed in memory—never permanently stored.
        </p>
      )}

      {recordingState === 'transcribing' && (
        <div className="loading-inline">
          <span className="spinner-sm"></span>
          <span>Transcribing with Sarvam Saaras v4...</span>
        </div>
      )}
    </div>
  );
};
