import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import multer from "multer";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const SARVAM_API_KEY = (process.env.SARVAM_API_KEY || "").trim();

if (!SARVAM_API_KEY) {
  console.warn("⚠️  SARVAM_API_KEY is not set. Server will start, but voice transcription is disabled until configured.");
}

// Enable CORS for frontend communication (Vite dev & Docker Nginx)
app.use(
  cors({
    origin: [
      "http://localhost:5173",
      "http://127.0.0.1:5173",
      "http://localhost:8080",
      "http://127.0.0.1:8080",
    ],
    methods: ["GET", "POST"],
  })
);

app.use(express.json());

// Memory storage for multer: receive audio directly into memory buffer
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: {
    fileSize: 15 * 1024 * 1024, // 15MB max
  },
});

/**
 * Health check endpoint
 * Used to verify the backend is up and running independently
 */
app.get("/api/health", (req, res) => {
  res.json({
    status: "Kadam backend is running",
    timestamp: new Date().toISOString(),
    sarvamConfigured: Boolean(SARVAM_API_KEY),
  });
});

/**
 * Voice transcription endpoint
 * Receives audio recorded by frontend and proxies to Sarvam Saaras v4
 */
app.post("/api/voice/transcribe", upload.single("audio"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: "No audio file provided. Please record and send an audio clip.",
      });
    }

    if (!SARVAM_API_KEY) {
      return res.status(503).json({
        success: false,
        error: "Sarvam API key is not configured. Voice transcription is unavailable.",
        message: "Sarvam API key is not configured. Voice transcription is unavailable.",
      });
    }

    console.log(`[Transcribe] Received audio file: ${req.file.originalname || "recording"} (${req.file.size} bytes, ${req.file.mimetype})`);

    // Prepare FormData for Sarvam Speech-to-Text API
    const formData = new FormData();

    // Determine MIME type and appropriate filename extension
    const mimeType = req.file.mimetype || "audio/webm";
    let filename = req.file.originalname || "recording.webm";
    if (!filename.includes(".")) {
      if (mimeType.includes("webm")) filename += ".webm";
      else if (mimeType.includes("mp4") || mimeType.includes("m4a")) filename += ".m4a";
      else if (mimeType.includes("wav")) filename += ".wav";
      else filename += ".webm";
    }

    const audioBlob = new Blob([req.file.buffer], { type: mimeType });
    formData.append("file", audioBlob, filename);
    formData.append("model", "saaras:v4");
    formData.append("mode", "transcribe");

    // If frontend specifies a preferred language code (e.g., 'en-IN', 'te-IN'), send it.
    // If not provided or set to 'auto' / 'unknown', Sarvam Saaras v4 auto-detects.
    const requestedLanguage = req.body.language_code;
    if (requestedLanguage && requestedLanguage !== "auto" && requestedLanguage !== "unknown") {
      formData.append("language_code", requestedLanguage);
    }

    console.log(`[Transcribe] Forwarding audio to Sarvam Saaras v4 API...`);

    const sarvamResponse = await fetch("https://api.sarvam.ai/speech-to-text", {
      method: "POST",
      headers: {
        "api-subscription-key": SARVAM_API_KEY,
      },
      body: formData,
    });

    const result = await sarvamResponse.json();

    if (!sarvamResponse.ok) {
      console.error("[Transcribe] Sarvam API returned error:", result);
      return res.status(sarvamResponse.status).json({
        error: result.message || result.error || "Failed to transcribe audio with Sarvam API",
        details: result,
      });
    }

    console.log(`[Transcribe] Success! Transcript: "${result.transcript?.slice(0, 50)}...", Language: ${result.language_code}, Confidence: ${result.language_probability}`);

    // Map language code to human-friendly display name
    const languageNames = {
      "te-IN": "Telugu (తెలుగు)",
      "en-IN": "English (Indian)",
      "hi-IN": "Hindi (हिन्दी)",
      "ta-IN": "Tamil (தமிழ்)",
      "kn-IN": "Kannada (ಕನ್ನಡ)",
      "ml-IN": "Malayalam (മലയാളം)",
      "mr-IN": "Marathi (मराठी)",
      "bn-IN": "Bengali (বাংলা)",
      "gu-IN": "Gujarati (ગુજરાતી)",
      "pa-IN": "Punjabi (ਪੰਜਾਬੀ)",
      "od-IN": "Odia (ଓଡ଼ିଆ)",
    };

    return res.json({
      success: true,
      transcript: result.transcript,
      language_code: result.language_code,
      language_name: languageNames[result.language_code] || result.language_code,
      confidence: result.language_probability,
      request_id: result.request_id,
    });
  } catch (error) {
    console.error("[Transcribe] Server error:", error);
    return res.status(500).json({
      error: "Internal server error while processing audio transcription.",
      message: error.message,
    });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`===========================================`);
  console.log(`🚀 Kadam Backend Server is running!`);
  console.log(`🔗 Listening on: http://0.0.0.0:${PORT}`);
  console.log(`🏥 Health Check: http://localhost:${PORT}/api/health`);
  console.log(`🎙️  Transcribe API: http://localhost:${PORT}/api/voice/transcribe`);
  console.log(`===========================================`);
});
