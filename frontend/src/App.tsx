import React, { useState, useRef, useEffect } from 'react';
import './App.css';

interface TranscriptionResult {
  transcript: string;
  language_code: string;
  language_name: string;
  confidence: number;
}

export const App: React.FC = () => {
  // State machine: 'idle' | 'recording' | 'recorded' | 'transcribing' | 'completed' | 'error'
  const [status, setStatus] = useState<
    'idle' | 'recording' | 'recorded' | 'transcribing' | 'completed' | 'error'
  >('idle');

  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [sarvamConfigured, setSarvamConfigured] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [preferredLanguage, setPreferredLanguage] = useState<string>('auto');

  // Audio recording state
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);

  // Result state
  const [result, setResult] = useState<TranscriptionResult | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  // Refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const MAX_RECORDING_SECONDS = 25; // Safe margin below Sarvam 30s synchronous API limit

  // 1. Health check: verify connection to backend on mount
  useEffect(() => {
    const checkHealth = async () => {
      try {
        const response = await fetch('/api/health');
        if (response.ok) {
          const data = await response.json();
          setBackendOnline(true);
          setSarvamConfigured(Boolean(data.sarvamConfigured));
        } else {
          setBackendOnline(false);
        }
      } catch {
        setBackendOnline(false);
      }
    };

    checkHealth();
    const interval = setInterval(checkHealth, 10000);
    return () => clearInterval(interval);
  }, []);

  // Clean up audio URL and recording timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, [audioUrl]);

  // Start audio recording with MediaRecorder
  const startRecording = async () => {
    setErrorMessage(null);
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

      // Detect supported mimeType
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
        const url = URL.createObjectURL(recordedBlob);
        setAudioUrl(url);
        setStatus('recorded');

        // Stop microphone stream tracks to release device
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((track) => track.stop());
          streamRef.current = null;
        }
      };

      mediaRecorder.start(250); // Collect data slices every 250ms
      setStatus('recording');

      // Start duration timer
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
      console.error('Microphone error:', error);
      setStatus('error');
      if (
        error.name === 'NotAllowedError' ||
        error.name === 'PermissionDeniedError'
      ) {
        setErrorMessage(
          'Microphone permission denied. Please allow microphone access in your browser to record.'
        );
      } else if (
        error.name === 'NotFoundError' ||
        error.name === 'DevicesNotFoundError'
      ) {
        setErrorMessage(
          'No microphone detected. Please connect a microphone and try again.'
        );
      } else {
        setErrorMessage(`Failed to start recording: ${error.message}`);
      }
    }
  };

  // Stop audio recording
  const stopRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== 'inactive'
    ) {
      mediaRecorderRef.current.stop();
    }
  };

  // Reset to record again
  const resetRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== 'inactive'
    ) {
      mediaRecorderRef.current.stop();
    }
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }
    setAudioBlob(null);
    setRecordingSeconds(0);
    setStatus('idle');
    setErrorMessage(null);
  };

  // Transcribe recorded audio with Sarvam Saaras v4 backend
  const transcribeAudio = async () => {
    if (!audioBlob) {
      setErrorMessage('No audio recorded to transcribe.');
      return;
    }

    setStatus('transcribing');
    setErrorMessage(null);

    try {
      const formData = new FormData();
      const extension = audioBlob.type.includes('mp4') ? 'm4a' : 'webm';
      formData.append('audio', audioBlob, `kadam_citizen_voice.${extension}`);

      if (preferredLanguage && preferredLanguage !== 'auto') {
        formData.append('language_code', preferredLanguage);
      }

      const response = await fetch('/api/voice/transcribe', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || data.message || 'Transcription failed');
      }

      setResult({
        transcript: data.transcript,
        language_code: data.language_code,
        language_name: data.language_name || data.language_code,
        confidence: data.confidence,
      });

      setStatus('completed');
    } catch (err: unknown) {
      const error = err as Error;
      console.error('Transcription error:', error);
      setStatus('recorded'); // Return to recorded so user can retry without losing recording
      setErrorMessage(
        error.message ||
          'Failed to transcribe audio. Please verify backend is running.'
      );
    }
  };

  const copyTranscript = () => {
    if (result?.transcript) {
      navigator.clipboard.writeText(result.transcript);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="kadam-app">
      {/* 1. Header & Branding */}
      <header className="kadam-header">
        <div className="kadam-brand">
          <div className="kadam-logo-badge">క</div>
          <h1 className="kadam-title">KADAM</h1>
        </div>
        <p className="kadam-tagline">
          Your voice-first government assistance companion
        </p>

        <div className="backend-indicator">
          <span
            className={`status-dot ${backendOnline ? 'connected' : ''}`}
          ></span>
          <span>
            {backendOnline === null
              ? 'Checking backend...'
              : backendOnline
              ? sarvamConfigured
                ? 'Backend Connected'
                : 'Backend Connected · API key not set (transcription unavailable)'
              : 'Backend Disconnected'}
          </span>
        </div>
      </header>

      {/* 2. Main Voice Interaction Area */}
      <main className="kadam-main">
        {/* Guidance Box */}
        <section className="guidance-box">
          <h2 className="guidance-title">
            Speak about your application problem
          </h2>
          <div className="guidance-languages">
            <span className="lang-pill">English</span>
            <span>or</span>
            <span className="lang-pill">Telugu (తెలుగు)</span>
          </div>

          <div className="lang-selector-group">
            <label htmlFor="lang-select">Detection Mode:</label>
            <select
              id="lang-select"
              className="lang-select"
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value)}
              disabled={status === 'recording' || status === 'transcribing'}
            >
              <option value="auto">Automatic (Sarvam Saaras v4)</option>
              <option value="en-IN">Indian English (en-IN)</option>
              <option value="te-IN">Telugu (te-IN)</option>
            </select>
          </div>
        </section>

        {/* Error Notification */}
        {errorMessage && (
          <div className="error-banner">
            <span>⚠️</span>
            <div>{errorMessage}</div>
          </div>
        )}

        {/* Recorder Box */}
        <section
          className={`recorder-section ${
            status === 'recording' ? 'recording-active' : ''
          }`}
        >
          {status === 'recording' && (
            <div className="timer-display">
              <span className="pulsing-rec-dot"></span>
              <span>
                0:{recordingSeconds < 10 ? `0${recordingSeconds}` : recordingSeconds} / 0:{MAX_RECORDING_SECONDS}
              </span>
              <span className="timer-limit-hint">(Max 25s)</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="action-buttons">
            {status !== 'recording' ? (
              <button
                className="btn btn-record"
                onClick={startRecording}
                disabled={status === 'transcribing'}
              >
                <span>🎙️</span>
                <span>{audioBlob ? 'Record Again' : 'Record Voice'}</span>
              </button>
            ) : (
              <button className="btn btn-stop" onClick={stopRecording}>
                <span>⏹️</span>
                <span>Stop Recording</span>
              </button>
            )}

            {status === 'recorded' && (
              <button
                className="btn btn-transcribe"
                onClick={transcribeAudio}
              >
                <span>⚡</span>
                <span>Transcribe Speech</span>
              </button>
            )}

            {(status === 'recorded' || status === 'completed') && (
              <button className="btn btn-secondary" onClick={resetRecording}>
                <span>🔄</span>
                <span>Reset</span>
              </button>
            )}
          </div>

          {/* Audio Preview */}
          {audioUrl && (
            <div className="audio-preview-container">
              <div className="audio-preview-label">Audio Preview</div>
              <audio
                controls
                src={audioUrl}
                className="audio-player"
              />
            </div>
          )}

          {/* Loading Spinner during Sarvam transcription */}
          {status === 'transcribing' && (
            <div className="loading-indicator">
              <div className="spinner"></div>
              <span>Processing speech with Sarvam Saaras v4...</span>
            </div>
          )}
        </section>

        {/* 3. Transcript & Detection Results */}
        <section className="transcript-card">
          <div className="transcript-header">
            <span className="transcript-title">Spoken Message</span>
            <div className="meta-badges">
              {result && (
                <>
                  <span className="badge-lang">
                    {result.language_name}
                  </span>
                  <span className="badge-confidence">
                    {(result.confidence * 100).toFixed(1)}% Confidence
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="transcript-content">
            {result?.transcript ? (
              result.transcript
            ) : (
              <span className="transcript-placeholder">
                Your transcribed message will appear here...
              </span>
            )}
          </div>

          <div className="transcript-footer">
            <span>
              {result ? (
                <>Detected language · Confidence</>
              ) : (
                <>Ready to transcribe English or Telugu voice</>
              )}
            </span>
            {result?.transcript && (
              <button className="btn-copy" onClick={copyTranscript}>
                {copied ? '✓ Copied' : '📋 Copy Text'}
              </button>
            )}
          </div>
        </section>
      </main>

      {/* 4. Footer */}
      <footer className="kadam-footer">
        <span>Kadam · Voice-First Civic Assistance</span>
        <span>
          Powered by <strong className="sarvam-badge">Sarvam AI (Saaras v4)</strong>
        </span>
      </footer>
    </div>
  );
};

export default App;
