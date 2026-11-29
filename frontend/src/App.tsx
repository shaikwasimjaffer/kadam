import React, { useState, useEffect, useCallback, useRef } from 'react';
import './App.css';
import {
  ApiError,
  createAssistSession,
  fetchHealth,
  sendAssistTurn,
  type SessionFacts,
  type SupportedLanguage,
  type SupportedServiceId,
  type TranscribeResponse,
} from './services/api';
import { STRINGS, type UIStrings } from './i18n';
import { LanguageSelector } from './components/LanguageSelector';
import { ServiceSelector } from './components/ServiceSelector';
import { VoiceRecorder } from './components/VoiceRecorder';
import { TranscriptPreview } from './components/TranscriptPreview';
import { ChatMessage, type ConversationItem } from './components/ChatMessage';

interface PendingTranscript {
  text: string;
  languageName: string;
  languageCode: SupportedLanguage;
  probability: number;
}

const UI_LANGUAGE_STORAGE_KEY = 'kadam_ui_language';

function isSupportedLanguage(val: unknown): val is SupportedLanguage {
  return val === 'en-IN' || val === 'te-IN' || val === 'hi-IN';
}

function loadSavedUiLanguage(): SupportedLanguage {
  try {
    const saved = window.localStorage.getItem(UI_LANGUAGE_STORAGE_KEY);
    if (isSupportedLanguage(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage access errors (private mode / blocked storage)
  }
  return 'en-IN';
}

function resolveSupportedVoiceLanguage(
  languageCode: string | undefined,
  transcriptText: string,
  fallbackLanguage: SupportedLanguage
): SupportedLanguage {
  if (isSupportedLanguage(languageCode)) {
    return languageCode;
  }
  if (/[\u0900-\u097F]/.test(transcriptText)) {
    return 'hi-IN';
  }
  if (/[\u0C00-\u0C7F]/.test(transcriptText)) {
    return 'te-IN';
  }
  return fallbackLanguage;
}

function getLanguageDisplayLabel(lang: SupportedLanguage): string {
  if (lang === 'hi-IN') return 'Hindi';
  if (lang === 'te-IN') return 'Telugu';
  return 'English';
}

function formatServiceDisplayName(serviceId: string | null | undefined, strings: UIStrings): string | null {
  if (!serviceId) return null;
  if (serviceId === 'nsp') return strings.serviceNsp;
  if (serviceId === 'pan') return strings.servicePan;
  if (serviceId === 'passport') return strings.servicePassport;
  return null;
}

function formatIssueDisplayName(issue: string | null | undefined): string | null {
  if (!issue || typeof issue !== 'string') return null;
  const clean = issue.trim();
  if (!clean || clean === 'unknown') return null;
  return clean
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export const App: React.FC = () => {
  // Citizen-selected interface language: defaults to English, persisted safely in localStorage
  const [uiLanguage, setUiLanguage] = useState<SupportedLanguage>(loadSavedUiLanguage);
  const strings = STRINGS[uiLanguage];

  useEffect(() => {
    try {
      window.localStorage.setItem(UI_LANGUAGE_STORAGE_KEY, uiLanguage);
    } catch {
      // Ignore storage write errors
    }
  }, [uiLanguage]);

  const [selectedService, setSelectedService] = useState<SupportedServiceId | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ConversationItem[]>([]);
  const [currentFacts, setCurrentFacts] = useState<SessionFacts | null>(null);

  const [textInput, setTextInput] = useState<string>('');
  const [pendingTranscript, setPendingTranscript] = useState<PendingTranscript | null>(null);

  const [isSending, setIsSending] = useState<boolean>(false);
  const sendingRef = useRef<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sarvamConfigured, setSarvamConfigured] = useState<boolean | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Initialize fresh session ONLY on mount (changing uiLanguage does NOT wipe the case or recreate session)
  useEffect(() => {
    let active = true;
    createAssistSession(uiLanguage)
      .then((session) => {
        if (!active) return;
        setSessionId(session.sessionId);
      })
      .catch(() => {
        if (active) setSessionId(null);
      });

    fetchHealth()
      .then((health) => {
        if (!active) return;
        setSarvamConfigured(health.sarvamConfigured);
      })
      .catch(() => {
        if (active) setSarvamConfigured(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Run once on initial mount

  // Auto-scroll to bottom as messages appear in State B
  useEffect(() => {
    if (messages.length > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isSending]);

  // "New Case" button handler: returns cleanly to State A (Welcome Screen) with fresh session
  const startFreshSession = useCallback(async () => {
    setErrorMessage(null);
    setPendingTranscript(null);
    setMessages([]);
    setCurrentFacts(null);
    setTextInput('');
    setSelectedService(null);

    try {
      const session = await createAssistSession(uiLanguage);
      setSessionId(session.sessionId);
    } catch {
      setSessionId(null);
    }
  }, [uiLanguage]);

  const handleTranscribed = (res: TranscribeResponse) => {
    setErrorMessage(null);
    const resolvedLang = resolveSupportedVoiceLanguage(
      res.language_code,
      res.transcript,
      uiLanguage
    );

    setPendingTranscript({
      text: res.transcript,
      languageName: getLanguageDisplayLabel(resolvedLang),
      languageCode: resolvedLang,
      probability: res.confidence,
    });
  };

  const submitMessageToKadam = async (
    rawMessage: string,
    inputType: 'text' | 'voice' = 'text',
    explicitLang?: SupportedLanguage
  ) => {
    const cleanMessage = rawMessage.trim();
    if (!cleanMessage || isSending || sendingRef.current) return;

    sendingRef.current = true;
    setErrorMessage(null);
    setIsSending(true);

    // Determine turn language based on Hindi/Telugu script, explicit STT result, or current UI language
    const hasTelugu = /[\u0C00-\u0C7F]/.test(cleanMessage);
    const hasHindi = /[\u0900-\u097F]/.test(cleanMessage);
    const turnLanguage: SupportedLanguage =
      explicitLang === 'hi-IN' || hasHindi
        ? 'hi-IN'
        : explicitLang === 'te-IN' || hasTelugu
        ? 'te-IN'
        : explicitLang === 'en-IN'
        ? 'en-IN'
        : uiLanguage;

    const userItem: ConversationItem = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: cleanMessage,
      language: turnLanguage,
    };

    setMessages((prev) => [...prev, userItem]);

    try {
      let activeSessionId = sessionId;
      if (!activeSessionId) {
        const created = await createAssistSession(turnLanguage);
        activeSessionId = created.sessionId;
        setSessionId(activeSessionId);
      }

      let response;
      try {
        response = await sendAssistTurn(
          activeSessionId,
          cleanMessage,
          turnLanguage,
          selectedService,
          inputType
        );
      } catch (err) {
        // Transparent auto-recovery if session expired or container restarted
        if (err instanceof ApiError && err.status === 404) {
          const recreated = await createAssistSession(turnLanguage);
          setSessionId(recreated.sessionId);
          response = await sendAssistTurn(
            recreated.sessionId,
            cleanMessage,
            turnLanguage,
            selectedService,
            inputType
          );
        } else {
          throw err;
        }
      }

      if (response.facts) {
        setCurrentFacts(response.facts);
        if (
          response.facts.serviceId === 'nsp' ||
          response.facts.serviceId === 'pan' ||
          response.facts.serviceId === 'passport'
        ) {
          setSelectedService(response.facts.serviceId);
        } else {
          setSelectedService(null);
        }
      }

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
      if (err instanceof ApiError && err.code === 'SESSION_TURN_LIMIT_REACHED') {
        setErrorMessage(
          err.message || strings.startNewCaseError
        );
      } else if (
        err instanceof ApiError &&
        (err.code === 'SERVICE_NOT_CONFIGURED' || err.status === 503)
      ) {
        setErrorMessage(strings.aiNotConfigured);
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
      } else if (
        err instanceof ApiError &&
        (err.code === 'PROVIDER_ERROR' || err.status === 502)
      ) {
        setErrorMessage(strings.providerUnavailable);
      } else if (err instanceof ApiError && (err.code === 'SARVAM_RATE_LIMIT' || err.status === 429)) {
        setErrorMessage(
          uiLanguage === 'hi-IN'
            ? 'सर्विस अस्थायी रूप से व्यस्त है। कृपया कुछ देर बाद पुनः प्रयास करें।'
            : uiLanguage === 'te-IN'
            ? 'సేవ బిజీగా ఉంది. దయచేసి కాసేపటి తర్వాత మళ్లీ ప్రయత్నించండి.'
            : 'Service is temporarily busy. Please wait a moment and try again.'
        );
      } else {
        const error = err as Error;
        setErrorMessage(error.message || strings.genericError);
      }
    } finally {
      sendingRef.current = false;
      setIsSending(false);
    }
  };

  const handleConfirmTranscript = async () => {
    if (!pendingTranscript) return;
    const confirmedText = pendingTranscript.text.trim();
    if (!confirmedText) return;
    const confirmedLang = resolveSupportedVoiceLanguage(
      pendingTranscript.languageCode,
      confirmedText,
      uiLanguage
    );
    setPendingTranscript(null);
    await submitMessageToKadam(confirmedText, 'voice', confirmedLang);
  };

  const handleTextSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const messageToSend = textInput.trim();
    if (!messageToSend) return;
    setTextInput('');
    await submitMessageToKadam(messageToSend, 'text');
  };

  const handleCommonProblemClick = (prompt: string) => {
    submitMessageToKadam(prompt, 'text');
  };

  const isWelcomeScreen = messages.length === 0;

  // Resolved context values for State B
  const activeServiceDisplay = formatServiceDisplayName(
    currentFacts?.serviceId || selectedService,
    strings
  );
  const activeIssueDisplay = formatIssueDisplayName(
    currentFacts?.issueType
  );
  const activeLangDisplay =
    uiLanguage === 'hi-IN'
      ? strings.languageHi
      : uiLanguage === 'te-IN'
      ? strings.languageTe
      : strings.languageEn;

  return (
    <div className={`kadam-desk-shell ${isWelcomeScreen ? 'view-welcome' : 'view-conversation'}`}>
      {/* ─────────────────────────────────────────────────────────────
          1. HEADER (Adapts between State A Full and State B Compact)
         ───────────────────────────────────────────────────────────── */}
      <header className={`desk-header ${isWelcomeScreen ? 'header-welcome' : 'header-compact'}`}>
        <div className="desk-header-brand">
          <div className="desk-emblem" aria-hidden="true">
            <span>క</span>
          </div>
          <div className="desk-brand-copy">
            <h1 className="desk-brand-title">Kadam</h1>
            {isWelcomeScreen && (
              <p className="desk-brand-descriptor">{strings.brandDescriptor}</p>
            )}
          </div>
        </div>

        <div className="desk-header-controls">
          {sarvamConfigured === false && (
            <span className="desk-unconfigured-badge" title="Sarvam API key is not configured">
              ⚠️ {strings.apiNoticeUnconfigured}
            </span>
          )}
          <LanguageSelector
            currentLanguage={uiLanguage}
            onLanguageChange={setUiLanguage}
            disabled={isSending}
          />
          {!isWelcomeScreen && (
            <button
              type="button"
              className="btn-new-case-action"
              onClick={startFreshSession}
              disabled={isSending}
              aria-label={strings.newCase}
            >
              <span aria-hidden="true">🔄</span>
              <span>{strings.newCase}</span>
            </button>
          )}
        </div>
      </header>

      {/* ─────────────────────────────────────────────────────────────
          STATE A: WELCOME SCREEN (Before first citizen message)
         ───────────────────────────────────────────────────────────── */}
      {isWelcomeScreen && (
        <>
          {/* Optional Service Selection */}
          <ServiceSelector
            selectedService={selectedService}
            onSelectService={setSelectedService}
            disabled={isSending}
            strings={strings}
          />

          <main className="desk-main-content welcome-layout">
            <section className="intro-hero-section">
              <div className="intro-text-block">
                <h2 className="intro-headline">{strings.introHeading}</h2>
                <p className="intro-description">{strings.introSubtext}</p>
              </div>

              {/* Large Prominent Voice Action */}
              <div className="voice-hero-wrapper">
                <VoiceRecorder
                  disabled={isSending}
                  onTranscribed={handleTranscribed}
                  onError={(msg) => setErrorMessage(msg || null)}
                  strings={strings}
                />
              </div>

              {/* Transcript Confirmation Card (if voice recorded) */}
              {pendingTranscript && (
                <TranscriptPreview
                  transcript={pendingTranscript.text}
                  detectedLanguage={pendingTranscript.languageName}
                  languageCode={pendingTranscript.languageCode}
                  languageProbability={pendingTranscript.probability}
                  disabled={isSending}
                  strings={strings}
                  onChange={(updated) =>
                    setPendingTranscript((prev) =>
                      prev ? { ...prev, text: updated } : null
                    )
                  }
                  onConfirmSend={handleConfirmTranscript}
                  onDiscard={() => setPendingTranscript(null)}
                />
              )}

              {/* Text Input Form Alternative */}
              <form className="text-entry-form" onSubmit={handleTextSubmit}>
                <div className="text-area-wrapper">
                  <textarea
                    className="desk-textarea"
                    rows={3}
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    placeholder={strings.textPlaceholder}
                    disabled={isSending}
                    maxLength={2000}
                  />
                </div>

                <div className="text-entry-footer">
                  <span className="privacy-badge-note">
                    🔒 {strings.privacyWarning}
                  </span>
                  <button
                    type="submit"
                    className="btn-desk-send"
                    disabled={isSending || textInput.trim().length === 0}
                  >
                    {strings.sendAction} →
                  </button>
                </div>
              </form>

              {/* Common Problems Shortcuts */}
              <section className="common-problems-section" aria-label={strings.commonProblemsTitle}>
                <h3 className="common-problems-heading">{strings.commonProblemsTitle}</h3>
                <div className="common-problems-grid">
                  {strings.commonProblems.map((prob) => (
                    <button
                      key={prob.id}
                      type="button"
                      className="problem-shortcut-card"
                      onClick={() => handleCommonProblemClick(prob.prompt)}
                      disabled={isSending}
                    >
                      <span className="shortcut-arrow" aria-hidden="true">→</span>
                      <span className="shortcut-text">{prob.label}</span>
                    </button>
                  ))}
                </div>
              </section>

              {/* Trust Disclaimer */}
              <div className="desk-disclaimer-box">
                <p>{strings.independentToolDisclaimer}</p>
              </div>
            </section>

            {/* Error Alert */}
            {errorMessage && (
              <div className="desk-error-alert" role="alert">
                <span className="error-icon" aria-hidden="true">⚠️</span>
                <span className="error-message-text">{errorMessage}</span>
              </div>
            )}
          </main>

          <footer className="desk-footer">
            <p className="footer-line-primary">
              Kadam · Government services, made understandable.
            </p>
            <p className="footer-line-secondary">
              Grounded in verified official guidelines · English, తెలుగు &amp; हिन्दी
            </p>
          </footer>
        </>
      )}

      {/* ─────────────────────────────────────────────────────────────
          STATE B: DEDICATED CONVERSATIONAL INTERFACE (After 1st message)
         ───────────────────────────────────────────────────────────── */}
      {!isWelcomeScreen && (
        <div className="conversation-screen-layout">
          {/* Compact Case Context Bar (Service, Issue, Language) */}
          {(activeServiceDisplay || activeIssueDisplay) && (
            <div className="compact-context-indicator" aria-label="Current case details">
              <div className="context-indicator-chips">
                {activeServiceDisplay && (
                  <span className="context-pill service-pill">
                    <span className="pill-prefix">{strings.contextService}:</span>
                    <strong>{activeServiceDisplay}</strong>
                  </span>
                )}
                {activeIssueDisplay && (
                  <span className="context-pill issue-pill">
                    <span className="pill-prefix">{strings.contextIssue}:</span>
                    <strong>{activeIssueDisplay}</strong>
                  </span>
                )}
                <span className="context-pill lang-pill">
                  <span className="pill-prefix">{strings.contextLanguage}:</span>
                  <strong>{activeLangDisplay}</strong>
                </span>
              </div>
            </div>
          )}

          {/* Primary Conversation History Area */}
          <main className="conversation-messages-area" aria-live="polite">
            <div className="conversation-thread-container">
              {messages.map((item) => (
                <ChatMessage key={item.id} item={item} strings={strings} />
              ))}

              {/* Inline Assistant Loading Indicator */}
              {isSending && (
                <div className="desk-loading-row" role="status">
                  <span className="civic-spinner-sm" aria-hidden="true"></span>
                  <span className="loading-copy">{strings.analyzingResponse}</span>
                </div>
              )}

              {/* Scroll anchor */}
              <div ref={messagesEndRef} />
            </div>
          </main>

          {/* Global Error Banner (non-destructive) */}
          {errorMessage && (
            <div className="desk-error-alert conversation-error-alert" role="alert">
              <span className="error-icon" aria-hidden="true">⚠️</span>
              <span className="error-message-text">{errorMessage}</span>
              {errorMessage.toLowerCase().includes('case') ||
              errorMessage.toLowerCase().includes('मामला') ||
              errorMessage.toLowerCase().includes('సమస్య') ? (
                <button
                  type="button"
                  className="btn-error-reset"
                  onClick={startFreshSession}
                >
                  {strings.newCase}
                </button>
              ) : null}
            </div>
          )}

          {/* Persistent Docked Composer Area at Bottom */}
          <footer className="docked-composer-area">
            {/* Transcript Preview Modal/Card when voice recording completes */}
            {pendingTranscript && (
              <div className="docked-transcript-overlay">
                <TranscriptPreview
                  transcript={pendingTranscript.text}
                  detectedLanguage={pendingTranscript.languageName}
                  languageCode={pendingTranscript.languageCode}
                  languageProbability={pendingTranscript.probability}
                  disabled={isSending}
                  strings={strings}
                  onChange={(updated) =>
                    setPendingTranscript((prev) =>
                      prev ? { ...prev, text: updated } : null
                    )
                  }
                  onConfirmSend={handleConfirmTranscript}
                  onDiscard={() => setPendingTranscript(null)}
                />
              </div>
            )}

            <div className="docked-composer-card">
              <form className="docked-input-form" onSubmit={handleTextSubmit}>
                <div className="docked-controls-row">
                  {/* Primary Voice Action (Compact) */}
                  <div className="composer-voice-cell">
                    <VoiceRecorder
                      disabled={isSending}
                      onTranscribed={handleTranscribed}
                      onError={(msg) => setErrorMessage(msg || null)}
                      strings={strings}
                      compact={true}
                    />
                  </div>

                  {/* Text Input */}
                  <div className="composer-text-cell">
                    <textarea
                      className="docked-textarea"
                      rows={1}
                      value={textInput}
                      onChange={(e) => setTextInput(e.target.value)}
                      placeholder={strings.followUpPlaceholder}
                      disabled={isSending}
                      maxLength={2000}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleTextSubmit(e);
                        }
                      }}
                    />
                  </div>

                  {/* Send Action */}
                  <div className="composer-send-cell">
                    <button
                      type="submit"
                      className="btn-docked-send"
                      disabled={isSending || textInput.trim().length === 0}
                      aria-label={strings.sendAction}
                    >
                      <span className="send-arrow" aria-hidden="true">→</span>
                    </button>
                  </div>
                </div>

                <div className="composer-sub-row">
                  <span className="privacy-badge-note">
                    🔒 {strings.privacyWarning}
                  </span>
                </div>
              </form>
            </div>
          </footer>
        </div>
      )}
    </div>
  );
};

export default App;
