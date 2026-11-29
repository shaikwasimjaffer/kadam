import { Router } from "express";

const router = Router();

/**
 * Health check endpoint
 * Used by Docker Compose and frontend to verify backend availability and API key state.
 * Never returns actual API keys, credentials, or secret substrings.
 */
router.get("/", (req, res) => {
  const sarvamConfigured = Boolean((process.env.SARVAM_API_KEY || "").trim());
  res.json({
    status: "Kadam backend is running",
    timestamp: new Date().toISOString(),
    sarvamConfigured,
    services: {
      stt: {
        configured: sarvamConfigured,
        provider: "sarvam-saaras-v4",
        name: "Saaras v4 Speech-to-Text",
      },
      chat: {
        configured: sarvamConfigured,
        provider: "sarvam-105b-conversations",
        name: "Sarvam 105B Conversations",
      },
      tts: {
        configured: sarvamConfigured,
        provider: "sarvam-bulbul-v4",
        name: "Bulbul v4 Flash Text-to-Speech",
      },
    },
  });
});

/**
 * GET /api/health/config
 * Configuration status endpoint exposing only whether each external service is configured.
 */
router.get("/config", (req, res) => {
  const sarvamConfigured = Boolean((process.env.SARVAM_API_KEY || "").trim());
  res.json({
    sarvamConfigured,
    services: {
      stt: { configured: sarvamConfigured, provider: "sarvam-saaras-v4" },
      chat: { configured: sarvamConfigured, provider: "sarvam-105b-conversations" },
      tts: { configured: sarvamConfigured, provider: "sarvam-bulbul-v4" },
    },
  });
});

export default router;
