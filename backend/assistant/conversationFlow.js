import {
  DEFAULT_MAX_TURNS_PER_SESSION,
  MAX_TURNS_PER_SESSION,
  appendMessage,
  getMaxSessionTurns,
  getSession,
  normalizeLanguage,
  updateSessionContext,
} from "./sessionStore.js";
import { orchestrateTurn } from "./orchestrator.js";
import {
  getActiveServices,
  inferCandidateServices,
  isServiceActive,
} from "../services/knowledgeRetrieval.js";

const MAX_MESSAGE_LENGTH = 2000;

export class AssistError extends Error {
  constructor(statusCode, message, code = null, details = {}) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

const ACTION_TO_STATE = {
  DIRECT_ANSWER: "COMPLETED",
  ASK_CLARIFICATION: "CLARIFYING",
  PROVIDE_PARTIAL_GUIDANCE: "PARTIAL_GUIDANCE",
  INSUFFICIENT_EVIDENCE: "INSUFFICIENT_EVIDENCE",
  UNSUPPORTED_REQUEST: "UNSUPPORTED",
};

function redactPii(text) {
  if (!text || typeof text !== "string") return text;
  // Redact 12-digit Aadhaar numbers
  let sanitized = text.replace(/\b\d{4}[ -]?\d{4}[ -]?\d{4}\b/g, "[AADHAAR REDACTED]");
  // Redact OTPs (with or without 'is', e.g., 'otp 123456', 'otp is: 1234')
  sanitized = sanitized.replace(/\b(otp|code|pin)(?:\s+is)?[:\s]+(\d{4,6})\b/gi, "$1 [OTP REDACTED]");
  // Redact passwords and passcodes
  sanitized = sanitized.replace(/\b(password|passcode|pwd)(?:\s+is)?[:\s]+\S+\b/gi, "$1 [PASSWORD REDACTED]");
  return sanitized;
}

function mapSarvamError(err) {
  console.error("[Assist] Sarvam 105B error:", err?.status || "", err?.message || err);
  if (err instanceof AssistError) return err;
  if (err?.status === 502 && err?.validationErrors) {
    return new AssistError(502, err.message);
  }
  if (err?.status === 503) {
    return new AssistError(
      503,
      "Sarvam API key is not configured. Guided assistance is unavailable."
    );
  }
  if (err?.status === 429) {
    return new AssistError(
      429,
      "Sarvam 105B rate limit reached. Please wait a moment and try again.",
      "SARVAM_RATE_LIMIT"
    );
  }
  if (err?.name === "TimeoutError" || err?.name === "AbortError") {
    return new AssistError(504, "Sarvam 105B timed out. Please try again.");
  }
  return new AssistError(
    502,
    "Sarvam 105B service is temporarily unavailable. Please try again."
  );
}

/**
 * Mandatory central conversation entry point.
 * Every user message (voice-transcribed or typed) passes through Sarvam 105B.
 */
export async function processAssistTurn({
  sessionId,
  message,
  language,
  serviceId,
  inputType = "text",
  includeDebug = false,
  chatClient,
}) {
  const session = getSession(sessionId);
  if (!session) {
    throw new AssistError(404, "Session not found. Please start a new conversation.");
  }

  if (typeof message !== "string" || message.trim().length === 0) {
    throw new AssistError(400, "Message cannot be empty.");
  }

  const trimmedMessage = message.trim();
  if (trimmedMessage.length > MAX_MESSAGE_LENGTH) {
    throw new AssistError(
      400,
      `Message is too long. Maximum ${MAX_MESSAGE_LENGTH} characters allowed.`
    );
  }

  const maxSessionTurns = getMaxSessionTurns();
  const currentUserMessages = session.conversation.filter((m) => m.role === "user").length;

  if (currentUserMessages >= maxSessionTurns || session.turnCount >= maxSessionTurns) {
    throw new AssistError(
      429,
      `This conversation has reached the maximum limit of ${maxSessionTurns} user messages. Please start a new case to continue.`,
      "SESSION_TURN_LIMIT_REACHED",
      { maxTurns: maxSessionTurns, currentTurns: currentUserMessages }
    );
  }

  if (!chatClient && !(process.env.SARVAM_API_KEY || "").trim()) {
    throw new AssistError(
      503,
      "Sarvam API key is not configured. Guided assistance is unavailable."
    );
  }

  const hasDevanagari = /[\u0900-\u097F]/.test(trimmedMessage);
  const hasTeluguScript = /[\u0C00-\u0C7F]/.test(trimmedMessage);

  if (hasDevanagari) {
    session.language = "hi-IN";
  } else if (hasTeluguScript) {
    session.language = "te-IN";
  } else if (language === "hi-IN" || language === "hi") {
    session.language = "hi-IN";
  } else if (language === "te-IN" || language === "te") {
    session.language = "te-IN";
  } else if (language === "en-IN" || language === "en") {
    session.language = "en-IN";
  } else {
    session.language = "en-IN";
  }

  const explicitCandidates = inferCandidateServices(trimmedMessage);
  const validSelectedService = serviceId && isServiceActive(serviceId) ? serviceId : null;
  if (validSelectedService && explicitCandidates.length === 0) {
    updateSessionContext(session, { service: validSelectedService });
  }

  const safeMessage = redactPii(trimmedMessage);
  appendMessage(session, "user", safeMessage);
  session.turnCount += 1;

  let orchestrated;
  try {
    orchestrated = await orchestrateTurn({
      session,
      userMessage: safeMessage,
      selectedService: validSelectedService,
      inputType,
      chatClient,
    });
  } catch (err) {
    // Roll back uncompleted user turn on orchestration failure so session history remains clean for retry
    session.conversation.pop();
    session.turnCount = Math.max(0, session.turnCount - 1);
    throw mapSarvamError(err);
  }

  const { output, citedSources, debugInfo } = orchestrated;

  updateSessionContext(session, {
    service: output.service,
    intent: output.intent,
    ...output.contextUpdates,
    followUpQuestion: output.follow_up_question,
  });

  session.state = ACTION_TO_STATE[output.action] || "ACTIVE";

  const assistantText = output.follow_up_question
    ? `${output.response}${output.response.endsWith(output.follow_up_question) ? "" : `\n\n${output.follow_up_question}`}`
    : output.response;

  appendMessage(session, "assistant", assistantText);

  // Build structured guidance card payload when applicable
  const isClarificationOnly =
    output.action === "ASK_CLARIFICATION" &&
    output.officialFacts.length === 0 &&
    output.steps.length === 0 &&
    citedSources.length === 0;

  const guidanceStatus =
    output.action === "INSUFFICIENT_EVIDENCE" || output.action === "UNSUPPORTED_REQUEST"
      ? "unsupported"
      : output.action === "ASK_CLARIFICATION" || output.action === "PROVIDE_PARTIAL_GUIDANCE"
      ? "needs_clarification"
      : "guidance";

  const isGreeting = output.intent === "greeting" && citedSources.length === 0 && output.steps.length === 0;

  return {
    sessionId: session.sessionId,
    state: session.state,
    action: output.action,
    intent: output.intent,
    language: session.language,
    facts: {
      serviceId: session.context.service,
      issueType: session.context.issue,
      applicationStage: session.context.applicationStage,
      applicationType: session.context.applicationType,
      applicantAgeCategory: session.context.applicantAgeCategory,
      location: session.context.location,
    },
    reply: assistantText,
    guidance:
      isClarificationOnly || isGreeting
        ? null
        : {
            status: guidanceStatus,
            officialFacts: output.officialFacts,
            answer: output.response,
            steps: output.steps,
            cautions: output.limitations,
            followUpQuestion: output.follow_up_question,
          },
    sources: citedSources,
    ...(includeDebug ? { debug: debugInfo } : {}),
  };
}
