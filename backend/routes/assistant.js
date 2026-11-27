import { Router } from "express";
import { createSession } from "../assistant/sessionStore.js";
import { AssistError, processAssistTurn } from "../assistant/conversationFlow.js";

const router = Router();

// Lightweight per-IP rate limiting for AI conversation turns
const rateBuckets = new Map();
const RATE_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 30;

function checkRateLimit(req, res, next) {
  const ip = req.ip || "unknown";
  const now = Date.now();
  const entry = rateBuckets.get(ip);

  if (!entry || now - entry.windowStart > RATE_WINDOW_MS) {
    rateBuckets.set(ip, { windowStart: now, count: 1 });
    return next();
  }

  if (entry.count >= MAX_REQUESTS_PER_WINDOW) {
    return res.status(429).json({
      error: "Too many requests. Please wait a moment before sending another message.",
    });
  }

  entry.count += 1;
  return next();
}

/**
 * POST /api/assist/sessions
 * Starts a new guided civic-assistance conversation session.
 */
router.post("/sessions", (req, res) => {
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
router.post("/turn", checkRateLimit, async (req, res) => {
  try {
    const { sessionId, message, language } = req.body || {};

    if (!sessionId || typeof sessionId !== "string") {
      return res.status(400).json({
        error: "sessionId is required.",
      });
    }

    const result = await processAssistTurn({
      sessionId,
      message,
      language,
    });

    return res.json(result);
  } catch (err) {
    if (err instanceof AssistError) {
      return res.status(err.statusCode).json({
        error: err.message,
      });
    }

    console.error("[Assist] Unexpected error:", err?.message || err);
    return res.status(500).json({
      error: "Unable to process conversation turn right now. Please try again.",
    });
  }
});

export default router;
