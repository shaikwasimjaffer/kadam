import {
  MAX_TURNS_PER_SESSION,
  appendMessage,
  getSession,
  normalizeLanguage,
  updateSessionFacts,
} from "./sessionStore.js";
import { runIntake } from "./intake.js";
import {
  generateDynamicBoundaryResponse,
  generateGroundedGuidance,
} from "./responseGenerator.js";
import {
  getActiveServices,
  isServiceActive,
  retrieveSources,
} from "../services/knowledgeRetrieval.js";

const MAX_MESSAGE_LENGTH = 2000;

export class AssistError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

const SAFETY_PII_MESSAGES = {
  "en-IN": {
    reply:
      "Please do NOT share Aadhaar numbers, OTPs, passwords, bank details, or full personal identifiers here. Kadam never asks for credentials. If an official portal requires an OTP or login, enter it only on the official government website.",
    caution: "Never share OTPs, Aadhaar numbers, or passwords with any assistant.",
  },
  "te-IN": {
    reply:
      "దయచేసి ఆధార్ నంబర్లు, OTPలు, పాస్‌వర్డ్‌లు, బ్యాంక్ వివరాలు లేదా వ్యక్తిగత గుర్తింపు సంఖ్యలను ఇక్కడ పంచుకోకండి. అధికారిక పోర్టల్‌లో మాత్రమే OTP లేదా లాగిన్ వివరాలు నమోదు చేయండి.",
    caution: "OTPలు, ఆధార్ నంబర్లు లేదా పాస్‌వర్డ్‌లను ఎప్పుడూ షేర్ చేయవద్దు.",
  },
};

export function containsSensitiveCredentialAttempt(text) {
  if (!text || typeof text !== "string") return false;
  return (
    /\b(give|share|send|enter|tell|take|here\s+is|my)\b[\w\s]{0,20}\b(otp|password|pin|cvv|aadhaar\s*(number|no|otp))\b/i.test(
      text
    ) ||
    /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(text) ||
    /\b\d{4,6}\b[\w\s]{0,12}\botp\b|\botp\b[\w\s]{0,12}\b\d{4,6}\b/i.test(text) ||
    /(ఓటీపీ|పాస్‌వర్డ్|ఆధార్\s*నంబర్)/i.test(text)
  );
}

function mapSarvamError(err) {
  console.error("[Assist] Sarvam error:", err?.status || "", err?.message || err);
  if (err instanceof AssistError) return err;
  if (err?.status === 429) {
    return new AssistError(429, "AI service rate limit reached. Please wait a moment and try again.");
  }
  if (err?.name === "TimeoutError" || err?.name === "AbortError") {
    return new AssistError(504, "AI service timed out. Please try again.");
  }
  return new AssistError(
    502,
    "Temporary failure communicating with the AI service. Please try again."
  );
}

/**
 * Process a single conversation turn dynamically using Sarvam 105B reasoning
 * and deterministic official-source retrieval + validation.
 */
export async function processAssistTurn({ sessionId, message, language, serviceId }) {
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

  if (language) {
    session.language = normalizeLanguage(language);
  }

  // 0. Local privacy & PII safety guard (never leaks credentials to external APIs)
  if (containsSensitiveCredentialAttempt(trimmedMessage)) {
    const pii = SAFETY_PII_MESSAGES[session.language] || SAFETY_PII_MESSAGES["en-IN"];
    session.turnCount += 1;
    appendMessage(session, "assistant", pii.reply);
    return {
      sessionId: session.sessionId,
      state: session.state,
      language: session.language,
      facts: session.facts,
      reply: pii.reply,
      guidance: {
        status: "unsupported",
        officialFacts: [],
        answer: pii.reply,
        steps: [],
        cautions: [pii.caution],
        followUpQuestion: null,
      },
      sources: [],
    };
  }

  if (!(process.env.SARVAM_API_KEY || "").trim()) {
    throw new AssistError(
      503,
      "Sarvam API key is not configured. Guided assistance is unavailable."
    );
  }

  if (serviceId && isServiceActive(serviceId)) {
    updateSessionFacts(session, { serviceId, jurisdiction: "central" });
  }

  appendMessage(session, "user", trimmedMessage);
  session.turnCount += 1;

  // 1. Dynamic context & intent reasoning via Sarvam 105B
  let intakeResult;
  try {
    intakeResult = await runIntake(session);
  } catch (err) {
    throw mapSarvamError(err);
  }

  updateSessionFacts(session, intakeResult.facts);

  const activeServices = getActiveServices();

  // 2. Live personal application status request -> dynamic 105B boundary explanation
  if (intakeResult.requestsLiveStatus) {
    session.state = "COMPLETED";
    const guidance = await generateDynamicBoundaryResponse({
      session,
      boundaryType: "live_status",
      activeServices,
    });
    appendMessage(session, "assistant", guidance.answer);
    return {
      sessionId: session.sessionId,
      state: session.state,
      language: session.language,
      facts: session.facts,
      reply: guidance.answer,
      guidance,
      sources: [],
    };
  }

  // 3. Planned or unsupported service -> dynamic 105B honest limitation explanation
  if (
    session.facts.serviceId === "other" ||
    (session.facts.serviceId && !isServiceActive(session.facts.serviceId))
  ) {
    session.state = "UNSUPPORTED";
    const guidance = await generateDynamicBoundaryResponse({
      session,
      boundaryType: "unsupported_service",
      activeServices,
    });
    appendMessage(session, "assistant", guidance.answer);
    return {
      sessionId: session.sessionId,
      state: session.state,
      language: session.language,
      facts: session.facts,
      reply: guidance.answer,
      guidance,
      sources: [],
    };
  }

  // 4. Missing material context -> dynamic follow-up question from Sarvam 105B
  const needsMoreInfo =
    !session.facts.serviceId ||
    !session.facts.issueType ||
    !intakeResult.readyForRetrieval;

  if (needsMoreInfo) {
    if (!session.facts.serviceId) {
      session.state = "IDENTIFY_SERVICE";
    } else if (!session.facts.issueType) {
      session.state = "IDENTIFY_PROBLEM";
    } else {
      session.state = "COLLECT_DETAILS";
    }

    const reply =
      intakeResult.nextQuestion ||
      (session.language === "te-IN"
        ? "దయచేసి మీ దరఖాస్తు సమస్య గురించి మరికొంత సమాచారం పంచుకోగలరా?"
        : "Could you share a bit more detail about which service and issue you are facing?");

    appendMessage(session, "assistant", reply);

    return {
      sessionId: session.sessionId,
      state: session.state,
      language: session.language,
      facts: session.facts,
      reply,
      guidance: null,
      sources: [],
    };
  }

  // 5. Dynamic multi-field evidence retrieval using full conversation context
  session.state = "RETRIEVE_SOURCES";
  const allUserContext = session.conversation
    .filter((m) => m.role === "user")
    .map((m) => m.content)
    .join(" ");

  const retrievalQuery = [allUserContext, session.facts.noticeText]
    .filter(Boolean)
    .join(" ");

  const sources = retrieveSources({
    serviceId: session.facts.serviceId,
    jurisdiction: session.facts.jurisdiction,
    issueType: session.facts.issueType,
    applicationType: session.facts.applicationType,
    applicantAgeCategory: session.facts.applicantAgeCategory,
    query: retrievalQuery,
  });

  if (sources.length === 0) {
    session.state = "UNSUPPORTED";
    const guidance = await generateDynamicBoundaryResponse({
      session,
      boundaryType: "insufficient_evidence",
      activeServices,
    });
    appendMessage(session, "assistant", guidance.answer);
    return {
      sessionId: session.sessionId,
      state: session.state,
      language: session.language,
      facts: session.facts,
      reply: guidance.answer,
      guidance,
      sources: [],
    };
  }

  // 6. Generate & validate grounded response (with 1-retry regeneration if validation fails)
  session.state = "GENERATE_GUIDANCE";
  let generated;
  try {
    generated = await generateGroundedGuidance({ session, sources });
  } catch (err) {
    throw mapSarvamError(err);
  }

  const { validated, citedSources } = generated;
  session.state =
    validated.status === "needs_clarification"
      ? "COLLECT_DETAILS"
      : validated.status === "unsupported"
      ? "UNSUPPORTED"
      : "COMPLETED";

  appendMessage(session, "assistant", validated.answer);

  return {
    sessionId: session.sessionId,
    state: session.state,
    language: session.language,
    facts: session.facts,
    reply: validated.answer,
    guidance: {
      status: validated.status,
      officialFacts: validated.officialFacts,
      answer: validated.answer,
      steps: validated.steps,
      cautions: validated.cautions,
      followUpQuestion: validated.followUpQuestion,
    },
    sources: citedSources,
  };
}
