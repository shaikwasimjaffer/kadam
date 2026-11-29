export type SupportedLanguage = 'en-IN' | 'te-IN' | 'hi-IN';
export type SttLanguageMode = 'auto' | SupportedLanguage;
export type SupportedServiceId = 'nsp' | 'pan' | 'passport';

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: Record<string, unknown>;
  constructor(
    status: number,
    message: string,
    code?: string,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface ServiceConfigItem {
  configured: boolean;
  provider: string;
  name?: string;
}

export interface HealthResponse {
  status: string;
  timestamp: string;
  sarvamConfigured: boolean;
  services?: {
    stt: ServiceConfigItem;
    chat: ServiceConfigItem;
    tts: ServiceConfigItem;
  };
}

export interface ServiceCatalogItem {
  id: SupportedServiceId;
  name: string;
  jurisdiction: string;
  supportedIssues: string[];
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
  jurisdiction?: string | null;
  issueType: string | null;
  applicationStage: string | null;
  applicationType?: string | null;
  applicantAgeCategory?: string | null;
  applyingFor?: string | null;
  location?: string | null;
  noticeText?: string | null;
}

export interface SourceCitation {
  sourceId: string;
  title: string;
  department: string;
  officialUrl: string;
  sourceSection?: string;
  verifiedAt: string;
}

export interface GuidancePayload {
  status: 'guidance' | 'needs_clarification' | 'unsupported';
  officialFacts?: string[];
  answer: string;
  steps: string[];
  cautions: string[];
  followUpQuestion: string | null;
}

export interface AssistTurnResponse {
  sessionId: string;
  state: string;
  action?: string;
  intent?: string;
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

const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

function buildApiUrl(endpoint: string): string {
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return API_BASE_URL ? `${API_BASE_URL}${cleanEndpoint}` : cleanEndpoint;
}

async function parseJsonOrThrow<T>(response: Response, fallbackMessage: string): Promise<T> {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(
      response.status,
      data.error || data.message || fallbackMessage,
      data.code,
      data.details
    );
  }
  return data as T;
}

export async function fetchHealth(): Promise<HealthResponse> {
  const response = await fetch(buildApiUrl('/api/health'));
  return parseJsonOrThrow<HealthResponse>(response, 'Backend is unreachable.');
}

export async function fetchActiveServices(): Promise<ServiceCatalogItem[]> {
  const response = await fetch(buildApiUrl('/api/assist/services'));
  const data = await parseJsonOrThrow<{ services: ServiceCatalogItem[] }>(
    response,
    'Could not load service catalog.'
  );
  return data.services || [];
}

const MAX_AUDIO_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB Saaras v4 REST limit

function getAudioExtension(mimeType: string): string {
  const normalized = (mimeType || '').toLowerCase();
  if (normalized.includes('ogg')) return 'ogg';
  if (normalized.includes('mp4') || normalized.includes('m4a')) return 'm4a';
  if (normalized.includes('wav')) return 'wav';
  if (normalized.includes('mpeg') || normalized.includes('mp3')) return 'mp3';
  if (normalized.includes('aac')) return 'aac';
  if (normalized.includes('flac')) return 'flac';
  if (normalized.includes('webm')) return 'webm';
  if (normalized.includes('opus')) return 'opus';
  return 'webm';
}

export async function transcribeAudio(
  audioBlob: Blob,
  languageMode: SttLanguageMode
): Promise<TranscribeResponse> {
  if (!audioBlob || audioBlob.size === 0) {
    throw new ApiError(400, 'No audio was captured. Please record your message and try again.');
  }
  if (audioBlob.size > MAX_AUDIO_UPLOAD_BYTES) {
    throw new ApiError(
      413,
      'Recording exceeds the 10 MB upload limit. Please record a shorter message (under 30 seconds).'
    );
  }

  const formData = new FormData();
  const extension = getAudioExtension(audioBlob.type);
  formData.append('audio', audioBlob, `recording.${extension}`);
  if (languageMode !== 'auto') {
    formData.append('language_code', languageMode);
  }

  const response = await fetch(buildApiUrl('/api/voice/transcribe'), {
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
  const response = await fetch(buildApiUrl('/api/assist/sessions'), {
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
  language: SupportedLanguage,
  serviceId?: SupportedServiceId | null,
  inputType: 'text' | 'voice' = 'text'
): Promise<AssistTurnResponse> {
  const response = await fetch(buildApiUrl('/api/assist/turn'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sessionId,
      message,
      language,
      inputType,
      ...(serviceId ? { serviceId } : {}),
    }),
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
  const response = await fetch(buildApiUrl('/api/voice/speak'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, language }),
  });

  return parseJsonOrThrow<SpeakResponse>(
    response,
    'Unable to generate spoken audio.'
  );
}
