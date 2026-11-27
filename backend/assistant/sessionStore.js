import { randomUUID } from "node:crypto";

const sessions = new Map();
const MAX_SESSIONS = 500;
export const MAX_TURNS_PER_SESSION = 20;

export const VALID_STATES = new Set([
  "START",
  "IDENTIFY_SERVICE",
  "IDENTIFY_PROBLEM",
  "COLLECT_DETAILS",
  "CONFIRM_DETAILS",
  "RETRIEVE_SOURCES",
  "GENERATE_GUIDANCE",
  "COMPLETED",
  "UNSUPPORTED",
]);

/**
 * Normalize supported language codes.
 * @param {string | undefined | null} language
 * @returns {"en-IN" | "te-IN"}
 */
export function normalizeLanguage(language) {
  return language === "te-IN" ? "te-IN" : "en-IN";
}

/**
 * Create and store a new conversation session.
 * @param {string} [language]
 */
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

/**
 * Retrieve an existing session by ID.
 * @param {string} sessionId
 */
export function getSession(sessionId) {
  if (!sessionId || typeof sessionId !== "string") return null;
  return sessions.get(sessionId) || null;
}

/**
 * Append a turn message to session history.
 * @param {ReturnType<typeof createSession>} session
 * @param {"user" | "assistant"} role
 * @param {string} content
 */
export function appendMessage(session, role, content) {
  session.conversation.push({
    role,
    content,
    timestamp: Date.now(),
  });
  session.updatedAt = Date.now();
}

/**
 * Update only whitelisted fact keys on the session.
 * @param {ReturnType<typeof createSession>} session
 * @param {Partial<typeof session.facts>} validatedFacts
 */
export function updateSessionFacts(session, validatedFacts) {
  const allowedKeys = [
    "serviceId",
    "jurisdiction",
    "issueType",
    "applicationStage",
    "noticeText",
  ];

  for (const key of allowedKeys) {
    if (validatedFacts[key] !== undefined && validatedFacts[key] !== null) {
      session.facts[key] = validatedFacts[key];
    }
  }
  session.updatedAt = Date.now();
}
