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
import { VoiceRecorder } from './components/VoiceRecorder';
import { ChatMessage, type ConversationItem } from './components/ChatMessage';
import { Sidebar } from './components/Sidebar';

export interface SavedCase {
  id: string; // sessionId
  title: string;
  serviceId: SupportedServiceId | null;
  issueType: string | null;
  messages: ConversationItem[];
  facts: SessionFacts | null;
  language: SupportedLanguage;
  createdAt: number;
  updatedAt: number;
}

const CASES_STORAGE_KEY = 'kadam_saved_cases_v1';

function loadSavedCases(): SavedCase[] {
  try {
    const raw = window.localStorage.getItem(CASES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage parse errors
  }
  return [];
}

function persistSavedCases(cases: SavedCase[]) {
  try {
    window.localStorage.setItem(CASES_STORAGE_KEY, JSON.stringify(cases));
  } catch {
    // Ignore storage write errors
  }
}

const ACTIVE_CASE_STORAGE_KEY = 'kadam_active_case_id';

export interface ParsedRoute {
  view: 'ask' | 'my-cases';
  caseId: string | null;
}

function parseCurrentRoute(): ParsedRoute {
  try {
    const pathname = window.location.pathname;
    const searchParams = new URLSearchParams(window.location.search);

    // 1. Path match: /case/:id
    const caseMatch = pathname.match(/^\/case\/([^/]+)/);
    if (caseMatch && caseMatch[1]) {
      return { view: 'ask', caseId: decodeURIComponent(caseMatch[1]) };
    }

    // 2. Query param: ?case=:id
    const qCase = searchParams.get('case');
    if (qCase) {
      return { view: 'ask', caseId: qCase };
    }

    // 3. Path match: /cases or query ?view=my-cases
    if (pathname === '/cases' || searchParams.get('view') === 'my-cases') {
      return { view: 'my-cases', caseId: null };
    }

    // 4. If at root '/', check if active case ID was preserved in localStorage
    if (pathname === '/' || pathname === '') {
      const activeId = window.localStorage.getItem(ACTIVE_CASE_STORAGE_KEY);
      if (activeId) {
        return { view: 'ask', caseId: activeId };
      }
    }
  } catch {
    // Ignore route parse errors
  }
  return { view: 'ask', caseId: null };
}

function updateBrowserRoute(view: 'ask' | 'my-cases', caseId: string | null, replace: boolean = false) {
  try {
    let targetPath = '/';
    if (view === 'my-cases') {
      targetPath = '/cases';
    } else if (caseId) {
      targetPath = `/case/${encodeURIComponent(caseId)}`;
    }

    if (caseId) {
      window.localStorage.setItem(ACTIVE_CASE_STORAGE_KEY, caseId);
    } else {
      window.localStorage.removeItem(ACTIVE_CASE_STORAGE_KEY);
    }

    if (window.location.pathname !== targetPath) {
      if (replace) {
        window.history.replaceState({ view, caseId }, '', targetPath);
      } else {
        window.history.pushState({ view, caseId }, '', targetPath);
      }
    }
  } catch {
    // Ignore history API errors
  }
}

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

function normalizeToSupportedLanguage(val: unknown): SupportedLanguage | null {
  if (typeof val !== 'string') return null;
  const c = val.toLowerCase().trim();
  if (c === 'te-in' || c === 'te' || c.startsWith('tel')) return 'te-IN';
  if (c === 'hi-in' || c === 'hi' || c.startsWith('hin')) return 'hi-IN';
  if (c === 'en-in' || c === 'en' || c.startsWith('eng')) return 'en-IN';
  return null;
}

function resolveSupportedVoiceLanguage(
  languageCode: string | undefined,
  transcriptText: string,
  fallbackLanguage: SupportedLanguage
): SupportedLanguage {
  const normalized = normalizeToSupportedLanguage(languageCode);
  if (normalized) {
    return normalized;
  }
  if (/[\u0900-\u097F]/.test(transcriptText)) {
    return 'hi-IN';
  }
  if (/[\u0C00-\u0C7F]/.test(transcriptText)) {
    return 'te-IN';
  }
  return fallbackLanguage;
}

function getLanguageDisplayLabel(lang: SupportedLanguage, strings: UIStrings): string {
  if (lang === 'hi-IN') return strings.languageHi;
  if (lang === 'te-IN') return strings.languageTe;
  return strings.languageEn;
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

function deriveCaseTitle(
  existingTitle: string | undefined,
  firstMessage: string | undefined,
  serviceId: SupportedServiceId | null | undefined,
  issueType: string | null | undefined,
  strings: UIStrings
): string {
  const issueName = formatIssueDisplayName(issueType);
  if (issueName) return issueName;
  const serviceName = formatServiceDisplayName(serviceId, strings);
  if (serviceName) return serviceName;
  if (existingTitle && existingTitle !== 'New Inquiry') return existingTitle;
  if (firstMessage) {
    const clean = firstMessage.trim();
    return clean.length > 36 ? `${clean.slice(0, 36)}...` : clean;
  }
  return 'New Inquiry';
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

  // Load saved cases from localStorage
  const [savedCases, setSavedCases] = useState<SavedCase[]>(loadSavedCases);

  // Synchronously parse current route & check for active case to prevent redirecting to homepage on reload
  const [currentRoute] = useState<ParsedRoute>(parseCurrentRoute);
  const initialCase = currentRoute.caseId
    ? savedCases.find((c) => c.id === currentRoute.caseId) || null
    : null;

  const [selectedService, setSelectedService] = useState<SupportedServiceId | null>(
    () => initialCase?.serviceId || null
  );
  const [sessionId, setSessionId] = useState<string | null>(
    () => initialCase?.id || null
  );
  const [messages, setMessages] = useState<ConversationItem[]>(
    () => initialCase?.messages || []
  );
  const [currentFacts, setCurrentFacts] = useState<SessionFacts | null>(
    () => initialCase?.facts || null
  );
  const [sidebarNav, setSidebarNav] = useState<'ask' | 'my-cases'>(
    () => currentRoute.view
  );
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);
  const [showTypedInput, setShowTypedInput] = useState<boolean>(false);

  const [textInput, setTextInput] = useState<string>('');
  const [dockedComposerMode, setDockedComposerMode] = useState<'voice' | 'text'>('voice');
  const [dockedVoiceLanguage, setDockedVoiceLanguage] = useState<SupportedLanguage | null>(null);
  const [pendingTranscript, setPendingTranscript] = useState<PendingTranscript | null>(null);

  const [isSending, setIsSending] = useState<boolean>(false);
  const sendingRef = useRef<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sarvamConfigured, setSarvamConfigured] = useState<boolean | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Sync initial URL on mount if case was loaded or view was parsed
  useEffect(() => {
    if (initialCase) {
      updateBrowserRoute('ask', initialCase.id, true);
    } else if (currentRoute.view === 'my-cases') {
      updateBrowserRoute('my-cases', null, true);
    } else {
      updateBrowserRoute('ask', null, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Initialize fresh session ONLY on mount IF we do not already have an active/restored case session
  useEffect(() => {
    let active = true;
    if (!sessionId) {
      createAssistSession(uiLanguage)
        .then((session) => {
          if (!active) return;
          setSessionId(session.sessionId);
        })
        .catch(() => {
          if (active) setSessionId(null);
        });
    }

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
  const startFreshSession = useCallback(async (pushRoute: boolean = true) => {
    setErrorMessage(null);
    setPendingTranscript(null);
    setMessages([]);
    setCurrentFacts(null);
    setTextInput('');
    setDockedComposerMode('voice');
    setDockedVoiceLanguage(null);
    setSelectedService(null);
    setSidebarNav('ask');
    setShowTypedInput(false);
    setIsMobileSidebarOpen(false);

    if (pushRoute) {
      updateBrowserRoute('ask', null, false);
    }

    try {
      const session = await createAssistSession(uiLanguage);
      setSessionId(session.sessionId);
    } catch {
      setSessionId(null);
    }
  }, [uiLanguage]);

  const handleSelectCase = useCallback((caseId: string, pushRoute: boolean = true) => {
    const targetCase = savedCases.find((c) => c.id === caseId);
    if (!targetCase) return;

    setErrorMessage(null);
    setPendingTranscript(null);
    setTextInput('');
    setDockedComposerMode('voice');
    setDockedVoiceLanguage(null);
    setShowTypedInput(false);
    setIsMobileSidebarOpen(false);

    setSessionId(targetCase.id);
    setMessages(targetCase.messages);
    setCurrentFacts(targetCase.facts);
    setSelectedService(targetCase.serviceId);
    setSidebarNav('ask');

    if (pushRoute) {
      updateBrowserRoute('ask', caseId, false);
    }
  }, [savedCases]);

  const handleDeleteCase = useCallback((caseId: string, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
    }
    setSavedCases((prev) => {
      const next = prev.filter((c) => c.id !== caseId);
      persistSavedCases(next);
      return next;
    });
    if (sessionId === caseId) {
      startFreshSession(true);
    }
  }, [sessionId, startFreshSession]);

  const handleViewChange = (view: 'ask' | 'my-cases') => {
    setSidebarNav(view);
    updateBrowserRoute(view, view === 'my-cases' ? null : (messages.length > 0 ? sessionId : null), false);
  };

  // Listen for browser Back / Forward buttons and preserve router & state
  useEffect(() => {
    const handlePopState = () => {
      const route = parseCurrentRoute();
      if (route.view === 'my-cases') {
        setSidebarNav('my-cases');
      } else if (route.caseId) {
        handleSelectCase(route.caseId, false);
      } else {
        startFreshSession(false);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [handleSelectCase, startFreshSession]);

  const handleTranscribed = (res: TranscribeResponse) => {
    setErrorMessage(null);
    const resolvedLang = resolveSupportedVoiceLanguage(
      res.language_code,
      res.transcript,
      uiLanguage
    );

    setPendingTranscript({
      text: res.transcript,
      languageName: getLanguageDisplayLabel(resolvedLang, strings),
      languageCode: resolvedLang,
      probability: res.confidence,
    });
  };

  const handleDockedVoiceTranscribed = (res: TranscribeResponse) => {
    setErrorMessage(null);
    const resolvedLang = resolveSupportedVoiceLanguage(
      res.language_code,
      res.transcript,
      uiLanguage
    );
    setTextInput(res.transcript);
    setDockedVoiceLanguage(resolvedLang);
    setDockedComposerMode('text');
  };

  const handleConvertedSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const messageToSend = textInput.trim();
    if (!messageToSend || isSending) return;
    const inputType = dockedVoiceLanguage ? 'voice' : 'text';
    const lang = dockedVoiceLanguage || undefined;
    setTextInput('');
    setDockedVoiceLanguage(null);
    setDockedComposerMode('voice');
    await submitMessageToKadam(messageToSend, inputType, lang);
  };

  const handleDiscardConverted = () => {
    setTextInput('');
    setDockedVoiceLanguage(null);
    setDockedComposerMode('voice');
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

    if (turnLanguage !== uiLanguage) {
      setUiLanguage(turnLanguage);
    }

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

      const nextMessages = [...messages, userItem, assistantItem];
      setMessages(nextMessages);

      const detectedService = (response.facts?.serviceId as SupportedServiceId) || selectedService;
      const detectedIssue = response.facts?.issueType;

      setSavedCases((prev) => {
        const existingIdx = prev.findIndex((c) => c.id === activeSessionId);
        const existingCase = existingIdx >= 0 ? prev[existingIdx] : undefined;
        const title = deriveCaseTitle(
          existingCase?.title,
          nextMessages[0]?.text,
          detectedService,
          detectedIssue,
          strings
        );

        const updatedCase: SavedCase = {
          id: activeSessionId!,
          title,
          serviceId: detectedService || null,
          issueType: detectedIssue || null,
          messages: nextMessages,
          facts: response.facts || null,
          language: turnLanguage,
          createdAt: existingCase ? existingCase.createdAt : Date.now(),
          updatedAt: Date.now(),
        };

        const nextList =
          existingIdx >= 0
            ? [updatedCase, ...prev.filter((_, i) => i !== existingIdx)]
            : [updatedCase, ...prev];
        persistSavedCases(nextList);
        updateBrowserRoute('ask', activeSessionId, true);
        return nextList;
      });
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

  const isWelcomeScreen = messages.length === 0;

  // Resolved context values for State B
  const activeServiceDisplay = formatServiceDisplayName(
    currentFacts?.serviceId || (messages.length === 0 ? selectedService : null),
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
    <div className="kadam-app-layout">
      {/* ─────────────────────────────────────────────────────────────
          1. LEFT SIDEBAR (Desktop permanent / Mobile drawer)
         ───────────────────────────────────────────────────────────── */}
      <Sidebar
        currentView={sidebarNav}
        onSelectView={handleViewChange}
        onNewCase={() => startFreshSession(true)}
        cases={savedCases.map((c) => ({
          id: c.id,
          title: c.title,
          serviceId: c.serviceId,
        }))}
        activeCaseId={messages.length > 0 ? sessionId : null}
        onSelectCase={(id) => handleSelectCase(id, true)}
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        strings={strings}
        disabled={isSending}
      />

      {/* ─────────────────────────────────────────────────────────────
          2. MAIN CONTENT STAGE
         ───────────────────────────────────────────────────────────── */}
      <div className={`kadam-main-stage ${isWelcomeScreen ? 'stage-welcome' : 'stage-conversation'}`}>
        {/* Top Control Bar */}
        <header className="stage-top-bar">
          <div className="top-bar-left">
            <button
              type="button"
              className="btn-mobile-sidebar-toggle"
              onClick={() => setIsMobileSidebarOpen(true)}
              aria-label="Open navigation menu"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="3" y1="12" x2="21" y2="12"/>
                <line x1="3" y1="6" x2="21" y2="6"/>
                <line x1="3" y1="18" x2="21" y2="18"/>
              </svg>
            </button>
          </div>

          {sarvamConfigured === false && (
            <div className="top-bar-center">
              <span className="stage-unconfigured-badge" title={strings.apiNoticeUnconfigured}>
                <span className="unconfigured-warning-icon" aria-hidden="true">⚠️</span>
                <span>{strings.apiNoticeUnconfigured}</span>
              </span>
            </div>
          )}

          <div className="top-bar-right">
            <LanguageSelector
              currentLanguage={uiLanguage}
              onLanguageChange={setUiLanguage}
              disabled={isSending}
            />
          </div>
        </header>

        {/* ─────────────────────────────────────────────────────────────
            VIEW: MY CASES
           ───────────────────────────────────────────────────────────── */}
        {sidebarNav === 'my-cases' && (
          <main className="my-cases-view-container">
            <div className="my-cases-card">
              <div className="my-cases-header">
                <div>
                  <h2>{strings.navMyCases}</h2>
                  <p className="my-cases-subtitle">
                    {savedCases.length > 0
                      ? `${savedCases.length} ${savedCases.length === 1 ? 'case' : 'cases'}`
                      : strings.noRecentConversations}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-top-new-case"
                  onClick={() => startFreshSession(true)}
                  disabled={isSending}
                  aria-label={strings.newCase}
                >
                  <span className="btn-top-compose-icon" aria-hidden="true">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                    </svg>
                  </span>
                  <span>{strings.newCase}</span>
                </button>
              </div>

              {savedCases.length > 0 ? (
                <div className="my-cases-list">
                  {savedCases.map((c) => {
                    const isActive = c.id === sessionId && messages.length > 0;
                    const lastMsg = c.messages[c.messages.length - 1]?.text || '';
                    const serviceName = formatServiceDisplayName(c.serviceId, strings);
                    return (
                      <div
                        key={c.id}
                        className={`my-cases-item-box ${isActive ? 'active-case-box' : ''}`}
                        onClick={() => handleSelectCase(c.id, true)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            handleSelectCase(c.id, true);
                          }
                        }}
                      >
                        <div className="my-cases-item-header">
                          <div className="case-item-badges">
                            {isActive && <span className="case-badge">{strings.activeCaseBadge}</span>}
                            {serviceName && <span className="case-service-tag">{serviceName}</span>}
                          </div>
                        </div>
                        <h3 className="case-item-title">{c.title}</h3>
                        <p className="case-item-preview">
                          {lastMsg.length > 130 ? `${lastMsg.slice(0, 130)}...` : lastMsg}
                        </p>
                        <div className="my-cases-item-footer">
                          <button
                            type="button"
                            className="btn-resume-case"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelectCase(c.id, true);
                            }}
                          >
                            {strings.navAskKadam} →
                          </button>
                          <button
                            type="button"
                            className="btn-delete-case"
                            onClick={(e) => handleDeleteCase(c.id, e)}
                            title={strings.discard}
                            aria-label={`Delete ${c.title}`}
                          >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="my-cases-empty">
                  <p>{strings.noRecentConversations}</p>
                  <button type="button" className="btn-start-case-prompt" onClick={() => handleViewChange('ask')}>
                    {strings.welcomeHeading} →
                  </button>
                </div>
              )}
            </div>
          </main>
        )}

        {/* ─────────────────────────────────────────────────────────────
            STATE A: WELCOME SCREEN (When sidebarNav === 'ask' && isWelcomeScreen)
           ───────────────────────────────────────────────────────────── */}
        {sidebarNav === 'ask' && isWelcomeScreen && (
          <main className="welcome-screen-canvas">
            <div className="welcome-content-wrapper">
              {/* 1. Hero Header Block */}
              <section className="welcome-hero-text-block">
                <h1 className="welcome-main-title">{strings.welcomeHeading}</h1>
                <p className="welcome-supporting-text">{strings.sloganSubtext}</p>
              </section>

              {/* 3. Primary Branded Voice Focal Console */}
              <section className="branded-voice-console-card">
                <div className="voice-console-body">
                  <VoiceRecorder
                    sttMode={uiLanguage === 'en-IN' ? 'auto' : uiLanguage}
                    disabled={isSending}
                    onTranscribed={handleTranscribed}
                    onError={(msg) => setErrorMessage(msg || null)}
                    strings={strings}
                  />

                  {/* Transcript Confirmation Preview when recording finishes */}
                  {pendingTranscript && (
                    <div className="welcome-transcript-overlay">
                      <div className="docked-text-composer-card">
                        <form
                          className="docked-converted-form"
                          onSubmit={(e) => {
                            e.preventDefault();
                            handleConfirmTranscript();
                          }}
                        >
                          <div className="docked-converted-input-row">
                            <textarea
                              className="docked-converted-textarea"
                              rows={1}
                              value={pendingTranscript.text}
                              onChange={(e) => {
                                const val = e.target.value;
                                setPendingTranscript((prev) =>
                                  prev ? { ...prev, text: val } : null
                                );
                              }}
                              placeholder={strings.textPlaceholder}
                              disabled={isSending}
                              maxLength={2000}
                              autoFocus
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                  e.preventDefault();
                                  handleConfirmTranscript();
                                }
                              }}
                            />
                            <button
                              type="button"
                              className="btn-docked-discard"
                              onClick={() => setPendingTranscript(null)}
                              disabled={isSending}
                              aria-label={strings.discard}
                              title={strings.discard}
                            >
                              ✕
                            </button>
                            <button
                              type="submit"
                              className="btn-docked-send-active"
                              disabled={isSending || pendingTranscript.text.trim().length === 0}
                              aria-label={strings.sendAction}
                            >
                              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <line x1="12" y1="19" x2="12" y2="5" />
                                <polyline points="5 12 12 5 19 12" />
                              </svg>
                            </button>
                          </div>
                        </form>
                      </div>
                    </div>
                  )}



                  {/* Accessible Typed Inquiry Input */}
                  <div className="accessible-typing-container">
                    {!showTypedInput ? (
                      <button
                        type="button"
                        className="btn-toggle-type-input"
                        onClick={() => setShowTypedInput(true)}
                        aria-label={strings.typeQuestionPrompt}
                      >
                        <span>{strings.typeQuestionPrompt}</span>
                      </button>
                    ) : (
                      <form className="accessible-text-input-form" onSubmit={handleTextSubmit}>
                        <div className="text-input-box-wrapper">
                          <textarea
                            className="accessible-desk-textarea"
                            rows={2}
                            value={textInput}
                            onChange={(e) => setTextInput(e.target.value)}
                            placeholder={strings.textPlaceholder}
                            disabled={isSending}
                            maxLength={2000}
                            autoFocus
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                handleTextSubmit(e);
                              }
                            }}
                          />
                        </div>
                        <div className="accessible-form-footer">
                          <div className="accessible-form-btn-group">
                            <button
                              type="button"
                              className="btn-close-typing"
                              onClick={() => setShowTypedInput(false)}
                            >
                              {strings.hideTypeQuestion}
                            </button>
                            <button
                              type="submit"
                              className="btn-send-typed"
                              disabled={isSending || textInput.trim().length === 0}
                              aria-label={strings.sendAction}
                            >
                              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <line x1="12" y1="19" x2="12" y2="5" />
                                <polyline points="5 12 12 5 19 12" />
                              </svg>
                            </button>
                          </div>
                        </div>
                      </form>
                    )}
                  </div>

                  {/* Error Alert */}
                  {errorMessage && (
                    <div className="desk-error-alert" role="alert">
                      <span className="error-icon" aria-hidden="true">⚠️</span>
                      <span className="error-message-text">{errorMessage}</span>
                    </div>
                  )}
                </div>
              </section>

            </div>

            {/* Subtle decorative organic green curves at bottom */}
            <div className="welcome-bottom-curves" aria-hidden="true">
              <svg viewBox="0 0 1200 120" preserveAspectRatio="none">
                <path d="M0,0 C300,90 800,20 1200,80 L1200,120 L0,120 Z" fill="#f0fdf4" opacity="0.6"/>
                <path d="M0,30 C400,110 900,40 1200,100 L1200,120 L0,120 Z" fill="#ecfdf5" opacity="0.4"/>
              </svg>
            </div>
          </main>
        )}

        {/* ─────────────────────────────────────────────────────────────
            STATE B: DEDICATED CONVERSATIONAL INTERFACE (After 1st message)
           ───────────────────────────────────────────────────────────── */}
        {sidebarNav === 'ask' && !isWelcomeScreen && (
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
                    onClick={() => startFreshSession(true)}
                  >
                    {strings.newCase}
                  </button>
                ) : null}
              </div>
            )}

            {/* Persistent Docked Composer Area at Bottom */}
            <footer className="docked-composer-area">
              {dockedComposerMode === 'voice' ? (
                <div className="docked-voice-centered-wrap">
                  <VoiceRecorder
                    variant="docked-center"
                    sttMode={uiLanguage === 'en-IN' ? 'auto' : uiLanguage}
                    disabled={isSending}
                    onTranscribed={handleDockedVoiceTranscribed}
                    onError={(msg) => setErrorMessage(msg || null)}
                    strings={strings}
                  />
                  <button
                    type="button"
                    className="btn-switch-to-type"
                    onClick={() => setDockedComposerMode('text')}
                    aria-label={strings.typeQuestionPrompt}
                  >
                    <span className="type-icon-sm" aria-hidden="true">⌨️</span>
                    <span>{strings.typeQuestionPrompt}</span>
                  </button>
                </div>
              ) : (
                <div className="docked-text-composer-card">
                  <form className="docked-converted-form" onSubmit={handleConvertedSubmit}>
                    <div className="docked-converted-input-row">
                      <textarea
                        className="docked-converted-textarea"
                        rows={1}
                        value={textInput}
                        onChange={(e) => setTextInput(e.target.value)}
                        placeholder={strings.followUpPlaceholder}
                        disabled={isSending}
                        maxLength={2000}
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            handleConvertedSubmit(e);
                          }
                        }}
                      />
                      <button
                        type="button"
                        className="btn-docked-discard"
                        onClick={handleDiscardConverted}
                        title={strings.discard}
                        aria-label={strings.discard}
                      >
                        ✕
                      </button>
                      <button
                        type="submit"
                        className="btn-docked-send-active"
                        disabled={isSending || textInput.trim().length === 0}
                        aria-label={strings.sendAction}
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <line x1="12" y1="19" x2="12" y2="5" />
                          <polyline points="5 12 12 5 19 12" />
                        </svg>
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </footer>
          </div>
        )}
      </div>
    </div>
  );
};

export default App;
