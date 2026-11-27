import React, { useState, useEffect, useCallback } from 'react';
import './App.css';
import {
  createAssistSession,
  fetchHealth,
  sendAssistTurn,
  type SessionFacts,
  type SttLanguageMode,
  type SupportedLanguage,
  type TranscribeResponse,
} from './services/api';
import { LanguageSelector } from './components/LanguageSelector';
import { VoiceRecorder } from './components/VoiceRecorder';
import { TranscriptPreview } from './components/TranscriptPreview';
import { ChatMessage, type ConversationItem } from './components/ChatMessage';

const PROBLEM_STARTERS = [
  {
    title: 'Application returned',
    desc: 'Understand what needs correction',
    prompt: 'My application was returned for correction, and I do not understand why.',
  },
  {
    title: 'Application rejected',
    desc: 'Understand the rejection reason',
    prompt: 'My government service application was rejected.',
  },
  {
    title: 'Document issue',
    desc: 'Understand mismatched or missing documents',
    prompt: 'There is a document mismatch problem with my application.',
  },
  {
    title: 'Application pending',
    desc: 'Understand possible next steps',
    prompt: 'My application has been pending for a long time. What can I check?',
  },
];

interface PendingTranscript {
  text: string;
  languageName: string;
  languageCode: string;
  probability: number;
}

export const App: React.FC = () => {
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [sarvamConfigured, setSarvamConfigured] = useState<boolean>(true);

  const [language, setLanguage] = useState<SupportedLanguage>('en-IN');
  const [sttMode, setSttMode] = useState<SttLanguageMode>('auto');

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [caseState, setCaseState] = useState<string>('START');
  const [facts, setFacts] = useState<SessionFacts | null>(null);
  const [messages, setMessages] = useState<ConversationItem[]>([]);

  const [textInput, setTextInput] = useState<string>('');
  const [pendingTranscript, setPendingTranscript] = useState<PendingTranscript | null>(null);

  const [isSending, setIsSending] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Health polling
  useEffect(() => {
    const check = async () => {
      try {
        const data = await fetchHealth();
        setBackendOnline(true);
        setSarvamConfigured(Boolean(data.sarvamConfigured));
      } catch {
        setBackendOnline(false);
      }
    };

    check();
    const interval = setInterval(check, 12000);
    return () => clearInterval(interval);
  }, []);

  const startFreshSession = useCallback(
    async (targetLang: SupportedLanguage = language) => {
      setErrorMessage(null);
      setPendingTranscript(null);
      setMessages([]);
      setFacts(null);
      setCaseState('START');
      setTextInput('');

      try {
        const session = await createAssistSession(targetLang);
        setSessionId(session.sessionId);
        setCaseState(session.state);
      } catch {
        setSessionId(null);
      }
    },
    [language]
  );

  // Initialize first session on mount
  useEffect(() => {
    startFreshSession('en-IN');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLanguageChange = (nextLang: SupportedLanguage) => {
    setLanguage(nextLang);
  };

  const handleTranscribed = (res: TranscribeResponse) => {
    setErrorMessage(null);

    // Preserve language continuity when Telugu is detected under auto mode
    if (sttMode === 'auto' && res.language_code === 'te-IN') {
      setLanguage('te-IN');
    } else if (sttMode === 'auto' && res.language_code === 'en-IN') {
      setLanguage('en-IN');
    }

    setPendingTranscript({
      text: res.transcript,
      languageName: res.language_name || res.language_code,
      languageCode: res.language_code,
      probability: res.confidence,
    });
  };

  const submitMessageToKadam = async (rawMessage: string) => {
    const cleanMessage = rawMessage.trim();
    if (!cleanMessage || isSending) return;

    setErrorMessage(null);
    setIsSending(true);

    const userItem: ConversationItem = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: cleanMessage,
      language,
    };

    setMessages((prev) => [...prev, userItem]);

    try {
      let activeSessionId = sessionId;
      if (!activeSessionId) {
        const created = await createAssistSession(language);
        activeSessionId = created.sessionId;
        setSessionId(activeSessionId);
      }

      const response = await sendAssistTurn(activeSessionId, cleanMessage, language);

      setCaseState(response.state);
      setFacts(response.facts);

      const assistantItem: ConversationItem = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        text: response.reply,
        language: response.language,
        state: response.state,
        guidance: response.guidance,
        sources: response.sources,
      };

      setMessages((prev) => [...prev, assistantItem]);
    } catch (err: unknown) {
      const error = err as Error;
      setErrorMessage(error.message || 'Unable to get a response from Kadam.');
    } finally {
      setIsSending(false);
    }
  };

  const handleConfirmTranscript = async () => {
    if (!pendingTranscript) return;
    const confirmedText = pendingTranscript.text.trim();
    if (!confirmedText) return;
    setPendingTranscript(null);
    await submitMessageToKadam(confirmedText);
  };

  const handleTextSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const messageToSend = textInput.trim();
    if (!messageToSend) return;
    setTextInput('');
    await submitMessageToKadam(messageToSend);
  };

  return (
    <div className="kadam-app">
      {/* 1. Header */}
      <header className="kadam-header">
        <div className="header-top-row">
          <div className="kadam-brand">
            <div className="kadam-logo-badge">క</div>
            <div>
              <h1 className="kadam-title">KADAM · CIVIC ASSISTANCE</h1>
              <p className="kadam-tagline">
                Voice-first troubleshooting for Indian government service applications
              </p>
            </div>
          </div>

          <div className="header-actions">
            <div className="backend-indicator">
              <span
                className={`status-dot ${
                  backendOnline
                    ? sarvamConfigured
                      ? 'connected'
                      : 'warning'
                    : ''
                }`}
              ></span>
              <span>
                {backendOnline === null
                  ? 'Checking backend...'
                  : backendOnline
                  ? sarvamConfigured
                    ? 'Backend Connected'
                    : 'Connected · API key not set'
                  : 'Backend Disconnected'}
              </span>
            </div>

            <button
              type="button"
              className="btn-new-case"
              onClick={() => startFreshSession(language)}
              disabled={isSending}
            >
              🔄 New Case
            </button>
          </div>
        </div>
      </header>

      {/* 2. Language Controls */}
      <LanguageSelector
        language={language}
        sttMode={sttMode}
        onLanguageChange={handleLanguageChange}
        onSttModeChange={setSttMode}
        disabled={isSending}
      />

      {/* 3. Main Civic Workspace */}
      <main className="kadam-main">
        {backendOnline && !sarvamConfigured && (
          <div className="no-key-notice">
            ⚠️ <strong>Sarvam API key is not configured.</strong> The interface is ready,
            but voice transcription, guided AI troubleshooting, and speech playback require
            a valid <code>SARVAM_API_KEY</code> on the backend.
          </div>
        )}

        {/* Welcome & Problem Category Starters (before first turn) */}
        {messages.length === 0 && (
          <section className="welcome-panel">
            <div>
              <h2 className="welcome-heading">How can we help you today?</h2>
              <p className="welcome-subtext">
                Explain your government application problem in your own words (English or Telugu),
                or paste the wording from a return/rejection notice.
              </p>
            </div>

            <div className="supported-services-note">
              <strong>Verified active services:</strong> PAN Services · Passport Services ·
              National Scholarship Portal (NSP). <em>Other services are honestly marked unsupported rather than guessed.</em>
            </div>

            <div className="starter-grid">
              {PROBLEM_STARTERS.map((starter) => (
                <button
                  key={starter.title}
                  type="button"
                  className="starter-card"
                  onClick={() => submitMessageToKadam(starter.prompt)}
                  disabled={isSending}
                >
                  <span className="starter-title">{starter.title}</span>
                  <span className="starter-desc">{starter.desc}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Extracted Facts / State Strip (once conversation starts) */}
        {messages.length > 0 && (
          <section className="case-status-bar" aria-label="Case progress">
            <div className="case-pills">
              <span className="case-pill state-pill">State: {caseState}</span>
              {facts?.serviceId && (
                <span className="case-pill">Service: {facts.serviceId}</span>
              )}
              {facts?.issueType && (
                <span className="case-pill">Issue: {facts.issueType}</span>
              )}
              {facts?.jurisdiction && (
                <span className="case-pill">Jurisdiction: {facts.jurisdiction}</span>
              )}
            </div>
          </section>
        )}

        {/* Conversation Timeline */}
        {messages.length > 0 && (
          <section className="conversation-thread" aria-live="polite">
            {messages.map((item) => (
              <ChatMessage key={item.id} item={item} />
            ))}
          </section>
        )}

        {isSending && (
          <div className="loading-inline">
            <span className="spinner-sm"></span>
            <span>Analyzing details and checking verified official instructions...</span>
          </div>
        )}

        {errorMessage && (
          <div className="error-banner" role="alert">
            <span>⚠️</span>
            <div>{errorMessage}</div>
          </div>
        )}

        {/* 4. Voice + Editable Transcript + Text/Notice Input */}
        <section className="composer-section">
          <VoiceRecorder
            sttMode={sttMode}
            disabled={isSending}
            onTranscribed={handleTranscribed}
            onError={(msg) => setErrorMessage(msg || null)}
          />

          {pendingTranscript && (
            <TranscriptPreview
              transcript={pendingTranscript.text}
              detectedLanguage={pendingTranscript.languageName}
              languageCode={pendingTranscript.languageCode}
              languageProbability={pendingTranscript.probability}
              disabled={isSending}
              onChange={(updated) =>
                setPendingTranscript((prev) =>
                  prev ? { ...prev, text: updated } : null
                )
              }
              onConfirmSend={handleConfirmTranscript}
              onDiscard={() => setPendingTranscript(null)}
            />
          )}

          <form className="text-form" onSubmit={handleTextSubmit}>
            <textarea
              className="text-input-box"
              rows={2}
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder={
                language === 'te-IN'
                  ? 'మీ దరఖాస్తు సమస్యను ఇక్కడ టైప్ చేయండి లేదా నోటీసు సందేశాన్ని పేస్ట్ చేయండి...'
                  : 'Type your application problem or paste notice wording here...'
              }
              disabled={isSending}
              maxLength={2000}
            />
            <div className="text-form-footer">
              <span className="privacy-hint">
                🔒 Do not share Aadhaar numbers, OTPs, bank passwords, or private credentials.
              </span>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={isSending || textInput.trim().length === 0}
              >
                Send Message →
              </button>
            </div>
          </form>
        </section>
      </main>

      {/* 5. Footer */}
      <footer className="kadam-footer">
        <span>Kadam · Voice-First Civic Assistance</span>
        <span>
          Powered by{' '}
          <strong className="sarvam-badge">
            Sarvam AI (Saaras v4 · 105B Conversations · Bulbul v4 Flash)
          </strong>
        </span>
      </footer>
    </div>
  );
};

export default App;
