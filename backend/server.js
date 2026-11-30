import express from "express";
import cors from "cors";
import dotenv from "dotenv";

import healthRoutes from "./routes/health.js";
import voiceRoutes from "./routes/voice.js";
import assistantRoutes from "./routes/assistant.js";

dotenv.config();

const app = express();
app.set("trust proxy", 1);
const PORT = process.env.PORT || 5000;
const SARVAM_API_KEY = (process.env.SARVAM_API_KEY || "").trim();

if (!SARVAM_API_KEY) {
  console.warn(
    "⚠️  SARVAM_API_KEY is not set. Server will start, but voice transcription and AI assistance are disabled until configured."
  );
}

// Enable CORS for frontend communication (Vite dev, Docker Nginx, & deployed frontend)
const rawCorsOrigin = (process.env.CORS_ORIGIN || "").trim();
const corsOriginConfig =
  rawCorsOrigin === "*"
    ? "*"
    : [
      "http://localhost:5173",
      "http://127.0.0.1:5173",
      "http://localhost:8080",
      "http://127.0.0.1:8080",
      ...(rawCorsOrigin ? rawCorsOrigin.split(",").map((s) => s.trim()) : []),
    ];

app.use(
  cors({
    origin: corsOriginConfig,
    methods: ["GET", "POST"],
  })
);

app.use(express.json({ limit: "64kb" }));

// Mount modular API routes
app.use("/api/health", healthRoutes);
app.use("/api/voice", voiceRoutes);
app.use("/api/assist", assistantRoutes);

// Handle malformed JSON or Multer file size errors safely without leaking stack traces
app.use((err, req, res, next) => {
  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON request body." });
  }
  if (err?.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({ error: "Audio file exceeds the 15 MB limit." });
  }
  console.error("[Server] Request error:", err?.message || err);
  return res.status(500).json({ error: "Internal server error." });
});

const keepAlive = () => {
  const baseUrl = (
    process.env.RENDER_EXTERNAL_URL || `http://localhost:${PORT}`
  ).replace(/\/+$/, "");

  if (baseUrl.includes("render.com") || baseUrl.includes("localhost")) {
    const pingUrl = `${baseUrl}/api/health`;
    setInterval(async () => {
      try {
        const res = await fetch(pingUrl);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        console.log("Keep-Alive: Ping successful");
      } catch (err) {
        console.log("Keep-Alive: Ping failed", err.message);
      }
    }, 14 * 60 * 1000); // 14 minutes
  }
};

app.listen(PORT, "0.0.0.0", () => {
  console.log("===========================================");
  console.log("🚀 Kadam Backend Server is running!");
  console.log(`🔗 Listening on: http://0.0.0.0:${PORT}`);
  console.log(`🏥 Health Check: http://localhost:${PORT}/api/health`);
  console.log(`🎙️  Transcribe API: http://localhost:${PORT}/api/voice/transcribe`);
  console.log(`🔊 Speak API: http://localhost:${PORT}/api/voice/speak`);
  console.log(`💬 Assist API: http://localhost:${PORT}/api/assist/sessions`);
  console.log("===========================================");

  keepAlive();
});