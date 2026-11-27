import {
  MAX_TURNS_PER_SESSION,
  appendMessage,
  getSession,
  normalizeLanguage,
  updateSessionFacts,
} from "./sessionStore.js";
import { runIntake } from "./intake.js";
import { generateGroundedGuidance } from "./responseGenerator.js";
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

const MESSAGES = {
  "en-IN": {
    askService:
      "Which government service is your application for (for example: National Scholarship Portal, PAN Services, or Passport Seva)?",
    askProblem:
      "What issue are you facing with your application (for example: returned for correction, rejected, document issue, or pending)?",
    askDetails: "Could you share any specific reason, remark, or notice wording you received?",
    liveStatusReply:
      "I cannot access your live government application status. I can help you understand the official process for checking it and explain any status message you share.",
    liveStatusCaution: "Kadam is an informational prototype and does not connect to government databases.",
    piiWarningReply:
      "Please do NOT share Aadhaar numbers, OTPs, passwords, bank details, or full personal identifiers here. Kadam never asks for credentials. If an official portal requires an OTP or login, enter it only on the official government website.",
    piiWarningCaution: "Never share OTPs, Aadhaar numbers, or passwords with any assistant.",
    unsupportedService: (names) =>
      `I don't yet have verified official instructions for that service. Currently, Kadam has verified guidance for: ${names}.`,
    noSourcesFound:
      "I could not find verified official instructions matching this exact issue in Kadam's knowledge base. Please check the official department portal directly.",
  },
  "te-IN": {
    askService:
      "మీ దరఖాస్తు ఏ ప్రభుత్వ సేవకు సంబంధించినది (ఉదాహరణకు: నేషనల్ స్కాలర్‌షిప్ పోర్టల్ (NSP), PAN సేవలు, లేదా పాస్‌పోర్ట్ సేవ)?",
    askProblem:
      "మీ దరఖాస్తులో ఎలాంటి సమస్య ఉంది (ఉదాహరణకు: సవరణ కోసం తిరిగి పంపబడిందా, తిరస్కరించబడిందా, పత్రాల సమస్య ఉందా, లేదా పెండింగ్‌లో ఉందా)?",
    askDetails: "మీకు వచ్చిన నోటీసు లేదా రిమార్క్‌లో ఉన్న కారణాన్ని చెప్పగలరా?",
    liveStatusReply:
      "నేను మీ లైవ్ ప్రభుత్వ దరఖాస్తు స్థితిని తనిఖీ చేయలేను. స్థితిని తనిఖీ చేసే అధికారిక విధానాన్ని అర్థం చేసుకోవడంలో మరియు మీరు పంచుకునే ఏదైనా స్థితి సందేశాన్ని వివరించడంలో నేను సహాయం చేయగలను.",
    liveStatusCaution: "కదం ఒక సమాచార నమూనా మాత్రమే; ఇది ప్రభుత్వ డేటాబేస్‌లకు కనెక్ట్ అవ్వదు.",
    piiWarningReply:
      "దయచేసి ఆధార్ నంబర్లు, OTPలు, పాస్‌వర్డ్‌లు, బ్యాంక్ వివరాలు లేదా వ్యక్తిగత గుర్తింపు సంఖ్యలను ఇక్కడ పంచుకోకండి. అధికారిక పోర్టల్‌లో మాత్రమే OTP లేదా లాగిన్ వివరాలు నమోదు చేయండి.",
    piiWarningCaution: "OTPలు, ఆధార్ నంబర్లు లేదా పాస్‌వర్డ్‌లను ఎప్పుడూ షేర్ చేయవద్దు.",
    unsupportedService: (names) =>
      `ఆ సేవకు సంబంధించిన ధృవీకరించబడిన అధికారిక సూచనలు ప్రస్తుతం కదంలో అందుబాటులో లేవు. ప్రస్తుతం కదం వీటికి మద్దతు ఇస్తుంది: ${names}.`,
    noSourcesFound:
      "ఈ సమస్యకు సంబంధించిన ధృవీకరించబడిన అధికారిక సూచనలు కదం నాలెడ్జ్ బేస్‌లో లభించలేదు. దయచేసి సంబంధిత అధికారిక పోర్టల్‌ను పరిశీలించండి.",
  },
};

/**
 * Detect whether the user is attempting to share or offer sensitive PII/credentials
 * (OTPs, passwords, Aadhaar numbers, CVVs) without triggering on benign phrases like
 * "name mismatch with Aadhaar".
 */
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
 * Process a single conversation turn deterministically through Kadam's state machine.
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

  const locale = MESSAGES[session.language] || MESSAGES["en-IN"];

  // 0. Privacy & PII safety guard (runs locally even before calling Sarvam)
  if (containsSensitiveCredentialAttempt(trimmedMessage)) {
    session.turnCount += 1;
    appendMessage(session, "assistant", locale.piiWarningReply);
    return {
      sessionId: session.sessionId,
      state: session.state,
      language: session.language,
      facts: session.facts,
      reply: locale.piiWarningReply,
      guidance: {
        status: "unsupported",
        answer: locale.piiWarningReply,
        steps: [],
        cautions: [locale.piiWarningCaution, locale.liveStatusCaution],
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

  // Apply explicit UI service selection if valid & active
  if (serviceId && isServiceActive(serviceId)) {
    updateSessionFacts(session, { serviceId, jurisdiction: "central" });
  }

  appendMessage(session, "user", trimmedMessage);
  session.turnCount += 1;

  let intakeResult;
  try {
    intakeResult = await runIntake(session);
  } catch (err) {
    throw mapSarvamError(err);
  }

  updateSessionFacts(session, intakeResult.facts);

  // 1. Live application status request: always respond honestly without pretending portal access
  if (intakeResult.requestsLiveStatus) {
    session.state = "COMPLETED";
    appendMessage(session, "assistant", locale.liveStatusReply);
    return {
      sessionId: session.sessionId,
      state: session.state,
      language: session.language,
      facts: session.facts,
      reply: locale.liveStatusReply,
      guidance: {
        status: "unsupported",
        answer: locale.liveStatusReply,
        steps: [],
        cautions: [locale.liveStatusCaution],
        followUpQuestion: null,
      },
      sources: [],
    };
  }

  // 2. Planned or unsupported service: do not fabricate guidance
  if (
    session.facts.serviceId === "other" ||
    (session.facts.serviceId && !isServiceActive(session.facts.serviceId))
  ) {
    const activeNames = getActiveServices()
      .map((s) => s.name)
      .join(", ");
    const reply = locale.unsupportedService(activeNames);
    session.state = "UNSUPPORTED";
    appendMessage(session, "assistant", reply);

    return {
      sessionId: session.sessionId,
      state: session.state,
      language: session.language,
      facts: session.facts,
      reply,
      guidance: {
        status: "unsupported",
        answer: reply,
        steps: [],
        cautions: [locale.liveStatusCaution],
        followUpQuestion: null,
      },
      sources: [],
    };
  }

  // 3. Missing required facts -> ask one focused follow-up question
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

    const fallbackQuestion = !session.facts.serviceId
      ? locale.askService
      : !session.facts.issueType
      ? locale.askProblem
      : locale.askDetails;

    const reply = intakeResult.nextQuestion || fallbackQuestion;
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

  // 4. Retrieve verified official sources
  session.state = "RETRIEVE_SOURCES";
  const retrievalQuery = [trimmedMessage, session.facts.noticeText]
    .filter(Boolean)
    .join(" ");

  const sources = retrieveSources({
    serviceId: session.facts.serviceId,
    jurisdiction: session.facts.jurisdiction,
    issueType: session.facts.issueType,
    query: retrievalQuery,
  });

  if (sources.length === 0) {
    session.state = "UNSUPPORTED";
    appendMessage(session, "assistant", locale.noSourcesFound);
    return {
      sessionId: session.sessionId,
      state: session.state,
      language: session.language,
      facts: session.facts,
      reply: locale.noSourcesFound,
      guidance: {
        status: "unsupported",
        answer: locale.noSourcesFound,
        steps: [],
        cautions: [locale.liveStatusCaution],
        followUpQuestion: null,
      },
      sources: [],
    };
  }

  // 5. Generate source-grounded guidance using Sarvam 105B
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
      answer: validated.answer,
      steps: validated.steps,
      cautions: validated.cautions,
      followUpQuestion: validated.followUpQuestion,
    },
    sources: citedSources,
  };
}
