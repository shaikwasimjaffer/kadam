import { randomUUID } from "node:crypto";

const sessions = new Map();
const MAX_SESSIONS = 500;

export const DEFAULT_MAX_TURNS_PER_SESSION = 50;
export const MAX_TURNS_PER_SESSION = 50;

export function getMaxSessionTurns() {
  const raw = process.env.MAX_SESSION_TURNS;
  if (!raw) return DEFAULT_MAX_TURNS_PER_SESSION;
  const parsed = parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_MAX_TURNS_PER_SESSION;
}

export function normalizeLanguage(language) {
  if (typeof language !== "string") return "en-IN";
  const lower = language.trim().toLowerCase();
  if (lower === "hi-in" || lower === "hi" || lower.startsWith("hin")) return "hi-IN";
  if (lower === "te-in" || lower === "te" || lower.startsWith("tel")) return "te-IN";
  return "en-IN";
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
  // If the citizen switched to a different service, clear stale topic-specific fields
  if (
    updates.service &&
    session.context.service &&
    updates.service !== session.context.service
  ) {
    session.context.issue = null;
    session.context.applicationStage = null;
    session.context.applicationType = null;
    session.context.applicantAgeCategory = null;
    session.context.location = null;
  }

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

const SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const PRUNE_INTERVAL_MS = 30 * 60 * 1000; // 30 minutes

const pruneTimer = setInterval(() => {
  const now = Date.now();
  for (const [id, session] of sessions.entries()) {
    if (now - session.updatedAt > SESSION_TTL_MS) {
      sessions.delete(id);
    }
  }
}, PRUNE_INTERVAL_MS);
if (pruneTimer.unref) pruneTimer.unref();
