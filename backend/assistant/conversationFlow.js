import {
  MAX_TURNS_PER_SESSION,
  appendMessage,
  getSession,
  normalizeLanguage,
  updateSessionContext,
} from "./sessionStore.js";
import { orchestrateTurn } from "./orchestrator.js";
import { isServiceActive } from "../services/knowledgeRetrieval.js";

const MAX_MESSAGE_LENGTH = 2000;

export class AssistError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

const ACTION_TO_STATE = {
  DIRECT_ANSWER: "COMPLETED",
  ASK_CLARIFICATION: "CLARIFYING",
  PROVIDE_PARTIAL_GUIDANCE: "PARTIAL_GUIDANCE",
  INSUFFICIENT_EVIDENCE: "INSUFFICIENT_EVIDENCE",
  UNSUPPORTED_REQUEST: "UNSUPPORTED",
};

function mapSarvamError(err) {
  console.error("[Assist] Sarvam 105B error:", err?.status || "", err?.message || err);
  if (err instanceof AssistError) return err;
  if (err?.status === 503) {
    return new AssistError(
      503,
      "Sarvam API key is not configured. Guided assistance is unavailable."
    );
  }
  if (err?.status === 429) {
    return new AssistError(
      429,
      "Sarvam 105B rate limit reached. Please wait a moment and try again."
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

  if (session.turnCount >= MAX_TURNS_PER_SESSION) {
    throw new AssistError(
      429,
      "Maximum turns reached for this session. Please start a new session."
    );
  }

  if (!chatClient && !(process.env.SARVAM_API_KEY || "").trim()) {
    throw new AssistError(
      503,
      "Sarvam API key is not configured. Guided assistance is unavailable."
    );
  }

  if (language) {
    session.language = normalizeLanguage(language);
  }

  const validSelectedService = serviceId && isServiceActive(serviceId) ? serviceId : null;
  if (validSelectedService) {
    updateSessionContext(session, { service: validSelectedService });
  }

  appendMessage(session, "user", trimmedMessage);
  session.turnCount += 1;

  let orchestrated;
  try {
    orchestrated = await orchestrateTurn({
      session,
      userMessage: trimmedMessage,
      selectedService: validSelectedService,
      chatClient,
    });
  } catch (err) {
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
