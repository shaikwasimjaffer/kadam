import { Router } from "express";
import multer from "multer";

const router = Router();

const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: {
    fileSize: 15 * 1024 * 1024, // 15MB max
  },
});

const LANGUAGE_NAMES = {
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

/**
 * POST /api/voice/transcribe
 * Receives recorded audio and forwards it securely to Sarvam Saaras v4.
 */
router.post("/transcribe", upload.single("audio"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: "No audio file provided. Please record and send an audio clip.",
      });
    }

    const apiKey = (process.env.SARVAM_API_KEY || "").trim();
    if (!apiKey) {
      return res.status(503).json({
        success: false,
        error: "Sarvam API key is not configured. Voice transcription is unavailable.",
        message: "Sarvam API key is not configured. Voice transcription is unavailable.",
      });
    }

    console.log(
      `[Transcribe] Received audio file (${req.file.size} bytes, ${req.file.mimetype})`
    );

    const formData = new FormData();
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

    const requestedLanguage = req.body.language_code;
    if (requestedLanguage && requestedLanguage !== "auto" && requestedLanguage !== "unknown") {
      formData.append("language_code", requestedLanguage);
    }

    const sarvamResponse = await fetch("https://api.sarvam.ai/speech-to-text", {
      method: "POST",
      headers: {
        "api-subscription-key": apiKey,
      },
      body: formData,
      signal: AbortSignal.timeout(45000),
    });

    const result = await sarvamResponse.json().catch(() => ({}));

    if (!sarvamResponse.ok) {
      console.error("[Transcribe] Sarvam API returned error:", sarvamResponse.status);
      return res.status(sarvamResponse.status).json({
        error: result.message || result.error || "Failed to transcribe audio with Sarvam API",
      });
    }

    console.log(
      `[Transcribe] Success! Language: ${result.language_code}, Probability: ${result.language_probability}`
    );

    return res.json({
      success: true,
      transcript: result.transcript,
      language_code: result.language_code,
      language_name: LANGUAGE_NAMES[result.language_code] || result.language_code,
      confidence: result.language_probability,
      request_id: result.request_id,
    });
  } catch (error) {
    console.error("[Transcribe] Server error:", error.message);
    return res.status(500).json({
      error: "Internal server error while processing audio transcription.",
    });
  }
});

export default router;
