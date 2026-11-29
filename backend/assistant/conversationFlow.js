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
  let sanitized = text;
  // Redact context-tagged bank account numbers (9-18 digits) before unlabelled digit patterns
  sanitized = sanitized.replace(
    /\b((?:bank\s+)?(?:account|a\/c|acct)(?:\s+(?:number|no\.?|#))?(?:\s+is)?[:\s#-]*)(\d(?:[ -]?\d){8,17})\b/gi,
    (full, prefix, digits) => {
      const count = digits.replace(/\D/g, "").length;
      return count >= 9 && count <= 18 ? `${prefix}[BANK ACCOUNT REDACTED]` : full;
    }
  );
  // Redact IFSC codes (4 letters + 0 + 6 alphanumeric)
  sanitized = sanitized.replace(/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, "[IFSC REDACTED]");
  // Redact 16-digit payment card numbers or 13-19 digit numbers in card context,
  // while preserving 15-digit PAN acknowledgement / file / tracking / reference numbers.
  sanitized = sanitized.replace(
    /\b\d{4}(?:[ -]?\d+){2,4}\b|\b\d{13,19}\b/g,
    (match, offset, fullStr) => {
      const digitsOnly = match.replace(/\D/g, "");
      if (digitsOnly.length < 13 || digitsOnly.length > 19) return match;
      const preceding = fullStr.slice(Math.max(0, offset - 60), offset);
      const hasCardContext = /\b(?:card|debit|credit|visa|mastercard|rupay|amex|atm)\b/i.test(
        preceding
      );
      const isNonCardRefContext =
        /\b(?:acknowledg(?:e)?ment|ack|file|application|app|tracking|track|reference|ref|coupon|token|urn|arn|srn)(?:\s+(?:id|no\.?|number|#))?(?:\s+is)?[:\s#-]*$/i.test(
          preceding
        );
      if (isNonCardRefContext && !hasCardContext) return match;
      if (digitsOnly.length === 16 || hasCardContext) {
        return "[CARD REDACTED]";
      }
      return match;
    }
  );
  // Redact 12-digit Aadhaar numbers
  sanitized = sanitized.replace(/\b\d{4}[ -]?\d{4}[ -]?\d{4}\b/g, "[AADHAAR REDACTED]");
  // Redact OTPs (with or without 'is', e.g., 'otp 123456', 'otp is: 1234')
  sanitized = sanitized.replace(/\b(otp|code|pin)(?:\s+is)?[:\s]+(\d{4,6})\b/gi, "$1 [OTP REDACTED]");
  // Redact passwords and passcodes (including trailing special symbols like '!' while keeping clause punctuation)
  sanitized = sanitized.replace(
    /\b(password|passcode|pwd)(?:\s+is)?[:\s]+\S+?(?=[.,;:]?(?:\s|$))/gi,
    "$1 [PASSWORD REDACTED]"
  );
  return sanitized;
}

function mapSarvamError(err) {
  console.error("[Assist] Sarvam 105B error:", err?.status || "", err?.code || "", err?.message || err);
  if (err instanceof AssistError) return err;
  if (err?.status === 502 && err?.validationErrors) {
    return new AssistError(502, err.message, "VALIDATION_FAILED", { errors: err.validationErrors });
  }
  if (err?.status === 503 || err?.code === "SERVICE_NOT_CONFIGURED") {
    return new AssistError(
      503,
      "AI assistance is unavailable because the API key is not set.",
      "SERVICE_NOT_CONFIGURED",
      { service: "chat" }
    );
  }
  if (err?.status === 401 || err?.status === 403 || err?.code === "INVALID_API_KEY") {
    return new AssistError(
      err?.status || 401,
      "Invalid Sarvam API key or unauthorized access.",
      "INVALID_API_KEY",
      { service: "chat" }
    );
  }
  if (err?.status === 429 || err?.code === "SARVAM_RATE_LIMIT") {
    return new AssistError(
      429,
      "Sarvam 105B rate limit reached. Please wait a moment and try again.",
      "SARVAM_RATE_LIMIT",
      { service: "chat" }
    );
  }
  if (err?.name === "TimeoutError" || err?.name === "AbortError" || err?.status === 504) {
    return new AssistError(504, "Sarvam 105B timed out. Please try again.", "PROVIDER_TIMEOUT", { service: "chat" });
  }
  return new AssistError(
    502,
    "Sarvam 105B service is temporarily unavailable. Please try again.",
    "PROVIDER_ERROR",
    { service: "chat" }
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
      "AI assistance is unavailable because the API key is not set.",
      "SERVICE_NOT_CONFIGURED",
      { service: "chat" }
    );
  }

  const snapshot = {
    language: session.language,
    context: structuredClone(session.context),
    conversationLength: session.conversation.length,
    turnCount: session.turnCount,
    state: session.state,
    updatedAt: session.updatedAt,
  };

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
    session.language = session.language || "en-IN";
  }

  const validSelectedService = serviceId && isServiceActive(serviceId) ? serviceId : null;

  const safeMessage = redactPii(trimmedMessage);
  const userMessageIndex = session.conversation.length;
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
    // Atomic rollback of all turn mutations on orchestration failure so session state remains clean for retry
    session.language = snapshot.language;
    session.context = snapshot.context;
    session.conversation.length = snapshot.conversationLength;
    session.turnCount = snapshot.turnCount;
    session.state = snapshot.state;
    session.updatedAt = snapshot.updatedAt;
    throw mapSarvamError(err);
  }

  const { output, citedSources, debugInfo } = orchestrated;

  if (output.service === null && session.context.service !== null) {
    session.context.service = null;
    session.context.issue = null;
    session.context.applicationStage = null;
    session.context.applicationType = null;
    session.context.applicantAgeCategory = null;
    session.context.location = null;
  }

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

  const turnMeta = {
    action: output.action,
    service: output.service || null,
    intent: output.intent || null,
    retrievalCount: debugInfo?.retrievalCount ?? citedSources.length,
  };
  const userMessageEntry = session.conversation[userMessageIndex];
  if (userMessageEntry && userMessageEntry.role === "user") {
    userMessageEntry.turnMeta = turnMeta;
  }
  const assistantMessageEntry = session.conversation[session.conversation.length - 1];
  if (assistantMessageEntry && assistantMessageEntry.role === "assistant") {
    assistantMessageEntry.turnMeta = turnMeta;
  }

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
