export type SupportedLanguage = 'en-IN' | 'te-IN';
export type SttLanguageMode = 'auto' | SupportedLanguage;

export interface HealthResponse {
  status: string;
  timestamp: string;
  sarvamConfigured: boolean;
}

export interface TranscribeResponse {
  success: boolean;
  transcript: string;
  language_code: string;
  language_name: string;
  confidence: number;
  request_id?: string;
}

export interface SessionInitResponse {
  sessionId: string;
  state: string;
  language: SupportedLanguage;
}

export interface SessionFacts {
  serviceId: string | null;
  jurisdiction: string | null;
  issueType: string | null;
  applicationStage: string | null;
  noticeText: string | null;
}

export interface SourceCitation {
  sourceId: string;
  title: string;
  department: string;
  officialUrl: string;
  verifiedAt: string;
}

export interface GuidancePayload {
  status: 'guidance' | 'needs_clarification' | 'unsupported';
  answer: string;
  steps: string[];
  cautions: string[];
  followUpQuestion: string | null;
}

export interface AssistTurnResponse {
  sessionId: string;
  state: string;
  language: SupportedLanguage;
  facts: SessionFacts;
  reply: string;
  guidance: GuidancePayload | null;
  sources: SourceCitation[];
}

export interface SpeakResponse {
  success: boolean;
  audioBase64: string;
  format: 'mp3';
  language: SupportedLanguage;
}

async function parseJsonOrThrow<T>(response: Response, fallbackMessage: string): Promise<T> {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || data.message || fallbackMessage);
  }
  return data as T;
}

export async function fetchHealth(): Promise<HealthResponse> {
  const response = await fetch('/api/health');
  return parseJsonOrThrow<HealthResponse>(response, 'Backend is unreachable.');
}

export async function transcribeAudio(
  audioBlob: Blob,
  languageMode: SttLanguageMode
): Promise<TranscribeResponse> {
  const formData = new FormData();
  const extension = audioBlob.type.includes('mp4') ? 'm4a' : 'webm';
  formData.append('audio', audioBlob, `kadam_citizen_voice.${extension}`);
  if (languageMode !== 'auto') {
    formData.append('language_code', languageMode);
  }

  const response = await fetch('/api/voice/transcribe', {
    method: 'POST',
    body: formData,
  });

  return parseJsonOrThrow<TranscribeResponse>(
    response,
    'Failed to transcribe voice recording.'
  );
}

export async function createAssistSession(
  language: SupportedLanguage
): Promise<SessionInitResponse> {
  const response = await fetch('/api/assist/sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ language }),
  });

  return parseJsonOrThrow<SessionInitResponse>(
    response,
    'Could not start an assistance session.'
  );
}

export async function sendAssistTurn(
  sessionId: string,
  message: string,
  language: SupportedLanguage
): Promise<AssistTurnResponse> {
  const response = await fetch('/api/assist/turn', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId, message, language }),
  });

  return parseJsonOrThrow<AssistTurnResponse>(
    response,
    'Unable to process your message right now.'
  );
}

export async function synthesizeSpeech(
  text: string,
  language: SupportedLanguage
): Promise<SpeakResponse> {
  const response = await fetch('/api/voice/speak', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, language }),
  });

  return parseJsonOrThrow<SpeakResponse>(
    response,
    'Unable to generate spoken audio.'
  );
}
