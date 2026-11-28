import { Router } from "express";
import { createSession } from "../assistant/sessionStore.js";
import { AssistError, processAssistTurn } from "../assistant/conversationFlow.js";
import { getActiveServices } from "../services/knowledgeRetrieval.js";

const router = Router();

// Lightweight per-IP rate limiting for AI conversation turns and session creation (with periodic stale-entry pruning)
const RATE_WINDOW_MS = 60 * 1000;
const MAX_TURN_REQUESTS_PER_WINDOW = 30;
const MAX_SESSION_REQUESTS_PER_WINDOW = 30;

function createRateLimiter({ maxRequests, errorMessage }) {
  const buckets = new Map();

  return function rateLimitMiddleware(req, res, next) {
    if (process.env.NODE_ENV === "test") {
      return next();
    }

    const ip = req.ip || "unknown";
    const now = Date.now();

    if (buckets.size > 500) {
      for (const [key, val] of buckets.entries()) {
        if (now - val.windowStart > RATE_WINDOW_MS) buckets.delete(key);
      }
      if (buckets.size > 1000) {
        const oldestKey = buckets.keys().next().value;
        if (oldestKey) buckets.delete(oldestKey);
      }
    }

    const entry = buckets.get(ip);

    if (!entry || now - entry.windowStart > RATE_WINDOW_MS) {
      buckets.set(ip, { windowStart: now, count: 1 });
      return next();
    }

    if (entry.count >= maxRequests) {
      return res.status(429).json({
        error: errorMessage,
      });
    }

    entry.count += 1;
    return next();
  };
}

const checkTurnRateLimit = createRateLimiter({
  maxRequests: MAX_TURN_REQUESTS_PER_WINDOW,
  errorMessage: "Too many requests. Please wait a moment before sending another message.",
});

const checkSessionRateLimit = createRateLimiter({
  maxRequests: MAX_SESSION_REQUESTS_PER_WINDOW,
  errorMessage: "Too many new sessions created. Please wait a moment before trying again.",
});

/**
 * GET /api/assist/services
 * Exposes the active verified service catalog dynamically to the UI.
 */
router.get("/services", (req, res) => {
  res.json({
    services: getActiveServices().map((s) => ({
      id: s.id,
      name: s.name,
      jurisdiction: s.jurisdiction,
      supportedIssues: s.supportedIssues,
    })),
  });
});

/**
 * POST /api/assist/sessions
 * Starts a new guided civic-assistance conversation session.
 */
router.post("/sessions", checkSessionRateLimit, (req, res) => {
  const { language } = req.body || {};
  const session = createSession(language);
  res.status(201).json({
    sessionId: session.sessionId,
    state: session.state,
    language: session.language,
  });
});

/**
 * POST /api/assist/turn
 * Processes one user turn through Kadam's intake, retrieval, and grounded guidance flow.
 */
router.post("/turn", checkTurnRateLimit, async (req, res) => {
  try {
    const { sessionId, message, language, serviceId, inputType } = req.body || {};

    if (!sessionId || typeof sessionId !== "string") {
      return res.status(400).json({
        error: "sessionId is required.",
      });
    }

    const includeDebug =
      process.env.DEBUG_ASSIST === "true" && req.query?.debug === "true";

    const result = await processAssistTurn({
      sessionId,
      message,
      language,
      serviceId,
      inputType: inputType === "voice" ? "voice" : "text",
      includeDebug,
    });

    return res.json(result);
  } catch (err) {
    if (err instanceof AssistError) {
      return res.status(err.statusCode).json({
        error: err.message,
        code: err.code || (err.statusCode === 429 ? "RATE_LIMITED" : "ASSIST_ERROR"),
        details: err.details || {},
      });
    }

    console.error("[Assist] Unexpected error:", err?.message || err);
    return res.status(500).json({
      error: "Unable to process conversation turn right now. Please try again.",
    });
  }
});

export default router;
