import { Router } from "express";

const router = Router();

/**
 * Health check endpoint
 * Used by Docker Compose and frontend to verify backend availability and API key state.
 */
router.get("/", (req, res) => {
  const sarvamConfigured = Boolean((process.env.SARVAM_API_KEY || "").trim());
  res.json({
    status: "Kadam backend is running",
    timestamp: new Date().toISOString(),
    sarvamConfigured,
  });
});

export default router;
