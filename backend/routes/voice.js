import { Router } from "express";
import multer from "multer";
import { generateSpeech } from "../services/sarvamSpeech.js";

const router = Router();

const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: {
    fileSize: 15 * 1024 * 1024, // 15MB max
  },
});

// Lightweight per-IP rate limiting for voice endpoints
const voiceRateBuckets = new Map();
const VOICE_RATE_WINDOW_MS = 60 * 1000;
const MAX_VOICE_REQUESTS_PER_WINDOW = 30;

function checkVoiceRateLimit(req, res, next) {
  const ip = req.ip || "unknown";
  if (process.env.NODE_ENV === "test" || ip === "127.0.0.1" || ip === "::1") {
    return next();
  }
  const now = Date.now();

  if (voiceRateBuckets.size > 500) {
    for (const [key, val] of voiceRateBuckets.entries()) {
      if (now - val.windowStart > VOICE_RATE_WINDOW_MS) voiceRateBuckets.delete(key);
    }
  }

  const entry = voiceRateBuckets.get(ip);

  if (!entry || now - entry.windowStart > VOICE_RATE_WINDOW_MS) {
    voiceRateBuckets.set(ip, { windowStart: now, count: 1 });
    return next();
  }

  if (entry.count >= MAX_VOICE_REQUESTS_PER_WINDOW) {
    return res.status(429).json({
      error: "Too many voice requests. Please wait a moment and try again.",
    });
  }

  entry.count += 1;
  return next();
}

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
router.post("/transcribe", checkVoiceRateLimit, upload.single("audio"), async (req, res) => {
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

/**
 * POST /api/voice/speak
 * Converts response text into base64 MP3 speech via Sarvam Bulbul v4 Flash.
 */
router.post("/speak", checkVoiceRateLimit, async (req, res) => {
  try {
    const apiKey = (process.env.SARVAM_API_KEY || "").trim();
    if (!apiKey) {
      return res.status(503).json({
        success: false,
        error: "Sarvam API key is not configured. Speech synthesis is unavailable.",
        message: "Sarvam API key is not configured. Speech synthesis is unavailable.",
      });
    }

    const { text, language } = req.body || {};

    if (typeof text !== "string" || text.trim().length === 0) {
      return res.status(400).json({
        error: "Text is required for speech synthesis.",
      });
    }

    const cleanText = text.trim();
    if (cleanText.length > 2500) {
      return res.status(400).json({
        error: "Text exceeds the 2,500-character limit for speech synthesis.",
      });
    }

    const languageCode =
      language === "hi-IN" ? "hi-IN" : language === "te-IN" ? "te-IN" : "en-IN";
    const speaker =
      languageCode === "hi-IN"
        ? (process.env.SARVAM_SPEAKER_HI || "simran_hi_assistant").trim()
        : languageCode === "te-IN"
        ? (process.env.SARVAM_SPEAKER_TE || "kavitha_te_conversation").trim()
        : (process.env.SARVAM_SPEAKER_EN || "simran_en_customer").trim();

    console.log(`[Speak] Generating ${languageCode} speech (${cleanText.length} chars) with ${speaker}`);

    const audioBase64 = await generateSpeech(cleanText, languageCode, speaker);

    return res.json({
      success: true,
      audioBase64,
      format: "mp3",
      language: languageCode,
    });
  } catch (error) {
    console.error("[Speak] Error:", error?.message || error);
    if (error?.status === 429) {
      return res.status(429).json({
        error: "Speech service rate limit reached. Please try again shortly.",
      });
    }
    return res.status(502).json({
      error: error?.message || "Failed to generate speech audio.",
    });
  }
});

export default router;
