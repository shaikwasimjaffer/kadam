import { randomUUID } from "node:crypto";

const sessions = new Map();
const MAX_SESSIONS = 500;
export const MAX_TURNS_PER_SESSION = 20;

export const VALID_STATES = new Set([
  "START",
  "IDENTIFY_SERVICE",
  "IDENTIFY_PROBLEM",
  "COLLECT_DETAILS",
  "RETRIEVE_SOURCES",
  "GENERATE_GUIDANCE",
  "COMPLETED",
  "UNSUPPORTED",
]);

export function normalizeLanguage(language) {
  return language === "te-IN" ? "te-IN" : "en-IN";
}

export function createSession(language = "en-IN") {
  if (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (oldestKey) sessions.delete(oldestKey);
  }

  const sessionId = randomUUID();
  const now = Date.now();
  const session = {
    sessionId,
    language: normalizeLanguage(language),
    state: "START",
    facts: {
      serviceId: null,
      jurisdiction: null,
      issueType: null,
      applicationStage: null,
      applicationType: null,
      applicantAgeCategory: null,
      applyingFor: null,
      noticeText: null,
    },
    conversation: [],
    turnCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  sessions.set(sessionId, session);
  return session;
}

export function getSession(sessionId) {
  if (!sessionId || typeof sessionId !== "string") return null;
  return sessions.get(sessionId) || null;
}

export function appendMessage(session, role, content) {
  session.conversation.push({
    role,
    content,
    timestamp: Date.now(),
  });
  session.updatedAt = Date.now();
}

export function updateSessionFacts(session, validatedFacts) {
  const allowedKeys = [
    "serviceId",
    "jurisdiction",
    "issueType",
    "applicationStage",
    "applicationType",
    "applicantAgeCategory",
    "applyingFor",
    "noticeText",
  ];

  for (const key of allowedKeys) {
    if (validatedFacts[key] !== undefined && validatedFacts[key] !== null) {
      session.facts[key] = validatedFacts[key];
    }
  }
  session.updatedAt = Date.now();
}
