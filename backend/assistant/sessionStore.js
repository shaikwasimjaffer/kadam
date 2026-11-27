import { randomUUID } from "node:crypto";

const sessions = new Map();
const MAX_SESSIONS = 500;
export const MAX_TURNS_PER_SESSION = 20;

export function normalizeLanguage(language) {
  return language === "te-IN" || language === "te" ? "te-IN" : "en-IN";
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
    state: "ACTIVE",
    context: {
      service: null,
      intent: null,
      issue: null,
      applicationStage: null,
      applicationType: null,
      applicantAgeCategory: null,
      location: null,
      previousQuestions: [],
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

export function updateSessionContext(session, updates = {}) {
  const allowedKeys = [
    "service",
    "intent",
    "issue",
    "applicationStage",
    "applicationType",
    "applicantAgeCategory",
    "location",
  ];

  for (const key of allowedKeys) {
    if (updates[key] !== undefined && updates[key] !== null && updates[key] !== "") {
      session.context[key] = updates[key];
    }
  }

  if (typeof updates.followUpQuestion === "string" && updates.followUpQuestion.trim()) {
    session.context.previousQuestions.push(updates.followUpQuestion.trim());
    if (session.context.previousQuestions.length > 10) {
      session.context.previousQuestions.shift();
    }
  }

  session.updatedAt = Date.now();
}
