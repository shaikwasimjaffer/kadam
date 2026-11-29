import { Router } from "express";
import multer from "multer";
import { generateSpeech, prepareSpeechText } from "../services/sarvamSpeech.js";

const router = Router();

const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB (Sarvam Saaras v4 REST limit)

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  "audio/webm",
  "audio/ogg",
  "audio/mp4",
  "audio/m4a",
  "audio/x-m4a",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/aac",
  "audio/flac",
  "audio/x-flac",
  "audio/opus",
  "audio/aiff",
  "audio/x-aiff",
  "audio/amr",
  "audio/3gpp",
]);

function normalizeMimeType(mime) {
  return String(mime || "").split(";")[0].trim().toLowerCase();
}

export function normalizeSttLanguageCode(code) {
  if (!code || typeof code !== "string") return null;
  const c = code.toLowerCase().trim();
  if (c === "te" || c === "te-in" || c.startsWith("tel")) return "te-IN";
  if (c === "hi" || c === "hi-in" || c.startsWith("hin")) return "hi-IN";
  if (c === "en" || c === "en-in" || c.startsWith("eng")) return "en-IN";
  return null;
}

const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: {
    fileSize: MAX_AUDIO_BYTES,
  },
  fileFilter: (req, file, cb) => {
    const baseMime = normalizeMimeType(file?.mimetype);
    if (!ALLOWED_AUDIO_MIME_TYPES.has(baseMime)) {
      const err = new Error(
        "Unsupported audio file format. Please upload WebM, OGG, M4A/MP4, MP3, WAV, AAC, FLAC, or Opus audio."
      );
      err.statusCode = 400;
      return cb(err);
    }
    return cb(null, true);
  },
});

function handleAudioUpload(req, res, next) {
  upload.single("audio")(req, res, (err) => {
    if (!err) return next();
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({
        error: "Audio file exceeds the 10 MB limit for speech transcription.",
      });
    }
    return res.status(err.statusCode || 400).json({
      error: err.message || "Invalid audio upload.",
    });
  });
}

// Lightweight per-IP rate limiting for voice endpoints
const voiceRateBuckets = new Map();
const VOICE_RATE_WINDOW_MS = 60 * 1000;
const MAX_VOICE_REQUESTS_PER_WINDOW = 30;

function checkVoiceRateLimit(req, res, next) {
  if (process.env.NODE_ENV === "test") {
    return next();
  }

  const ip = req.ip || "unknown";
  const now = Date.now();

  if (voiceRateBuckets.size > 500) {
    for (const [key, val] of voiceRateBuckets.entries()) {
      if (now - val.windowStart > VOICE_RATE_WINDOW_MS) voiceRateBuckets.delete(key);
    }
    if (voiceRateBuckets.size > 1000) {
      const oldestKey = voiceRateBuckets.keys().next().value;
      if (oldestKey) voiceRateBuckets.delete(oldestKey);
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
  "te": "Telugu (తెలుగు)",
  "tel": "Telugu (తెలుగు)",
  "en": "English (Indian)",
  "eng": "English (Indian)",
  "hi": "Hindi (हिन्दी)",
  "hin": "Hindi (हिन्दी)",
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
router.post("/transcribe", checkVoiceRateLimit, handleAudioUpload, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: "No audio file provided. Please record and send an audio clip.",
      });
    }

    if (req.file.size === 0 || !req.file.buffer || req.file.buffer.length === 0) {
      return res.status(400).json({
        error: "Audio file is empty. Please record your message and try again.",
      });
    }

    const apiKey = (process.env.SARVAM_API_KEY || "").trim();
    if (!apiKey) {
      return res.status(503).json({
        success: false,
        error: "Voice recognition is not configured.",
        code: "SERVICE_NOT_CONFIGURED",
        service: "stt",
      });
    }

    const baseMime = normalizeMimeType(req.file.mimetype) || "audio/webm";
    console.log(
      `[Transcribe] Received audio file (${req.file.size} bytes, ${baseMime})`
    );

    const formData = new FormData();
    const rawName = (req.file.originalname || "recording").replace(/^.*[\\/]/, "");
    let filename = rawName || "recording";
    if (!filename.includes(".")) {
      if (baseMime.includes("webm")) filename += ".webm";
      else if (baseMime.includes("ogg")) filename += ".ogg";
      else if (baseMime.includes("mp4") || baseMime.includes("m4a")) filename += ".m4a";
      else if (baseMime.includes("wav")) filename += ".wav";
      else if (baseMime.includes("mpeg") || baseMime.includes("mp3")) filename += ".mp3";
      else if (baseMime.includes("aac")) filename += ".aac";
      else if (baseMime.includes("flac")) filename += ".flac";
      else if (baseMime.includes("opus")) filename += ".opus";
      else filename += ".webm";
    }

    const audioBlob = new Blob([req.file.buffer], { type: baseMime });
    formData.append("file", audioBlob, filename);
    formData.append("model", "saaras:v4");
    formData.append("mode", "transcribe");

    const requestedLanguage =
      typeof req.body?.language_code === "string" ? req.body.language_code.trim() : "";
    const effectiveLanguage =
      !requestedLanguage || requestedLanguage === "auto" || requestedLanguage === "unknown"
        ? "unknown"
        : requestedLanguage;
    formData.append("language_code", effectiveLanguage);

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
      const isAuthError = sarvamResponse.status === 401 || sarvamResponse.status === 403;
      return res.status(sarvamResponse.status).json({
        success: false,
        error: isAuthError
          ? "Invalid Sarvam API key or unauthorized access."
          : result.message || result.error || "Failed to transcribe audio with Sarvam API",
        code: isAuthError
          ? "INVALID_API_KEY"
          : sarvamResponse.status === 429
            ? "SARVAM_RATE_LIMIT"
            : "PROVIDER_ERROR",
        service: "stt",
      });
    }

    if (typeof result.transcript !== "string" || result.transcript.trim().length === 0) {
      return res.status(422).json({
        error: "No clear speech could be transcribed from the audio. Please try speaking again.",
        code: "NO_SPEECH_DETECTED",
      });
    }

    console.log(
      `[Transcribe] Success! Language: ${result.language_code}, Probability: ${result.language_probability}`
    );

    return res.json({
      success: true,
      transcript: result.transcript.trim(),
      language_code: result.language_code,
      language_name: LANGUAGE_NAMES[result.language_code] || result.language_code,
      confidence: result.language_probability,
      request_id: result.request_id,
    });
  } catch (error) {
    console.error("[Transcribe] Server error:", error?.message || error);
    if (error?.name === "TimeoutError" || error?.name === "AbortError") {
      return res.status(504).json({
        success: false,
        error: "Voice transcription service timed out. Please try again.",
        code: "PROVIDER_TIMEOUT",
        service: "stt",
      });
    }
    return res.status(500).json({
      success: false,
      error: "Internal server error while processing audio transcription.",
      code: "INTERNAL_ERROR",
      service: "stt",
    });
  }
});

const ttsMemoryCache = new Map();
const MAX_TTS_CACHE_ITEMS = 300;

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
        error: "Voice playback is currently unavailable.",
        code: "SERVICE_NOT_CONFIGURED",
        service: "tts",
      });
    }

    const { text, language } = req.body || {};

    if (typeof text !== "string") {
      return res.status(400).json({
        error: "Text is required for speech synthesis.",
      });
    }

    const cleanText = prepareSpeechText(text);
    if (cleanText.length === 0) {
      return res.status(400).json({
        error: "Text is required for speech synthesis.",
      });
    }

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

    const cacheKey = `${languageCode}:${speaker}:${cleanText}`;
    const cachedAudio = ttsMemoryCache.get(cacheKey);
    if (cachedAudio) {
      return res.json({
        success: true,
        audioBase64: cachedAudio,
        format: "mp3",
        language: languageCode,
        cached: true,
      });
    }

    console.log(`[Speak] Generating ${languageCode} speech (${cleanText.length} chars) with ${speaker}`);

    const audioBase64 = await generateSpeech(cleanText, languageCode, speaker);

    if (ttsMemoryCache.size >= MAX_TTS_CACHE_ITEMS) {
      const oldestKey = ttsMemoryCache.keys().next().value;
      if (oldestKey) ttsMemoryCache.delete(oldestKey);
    }
    ttsMemoryCache.set(cacheKey, audioBase64);

    return res.json({
      success: true,
      audioBase64,
      format: "mp3",
      language: languageCode,
    });
  } catch (error) {
    console.error("[Speak] Error:", error?.message || error);
    if (error?.status === 400) {
      return res.status(400).json({
        success: false,
        error: error.message || "Invalid speech synthesis request.",
        code: "INVALID_REQUEST",
        service: "tts",
      });
    }
    if (error?.status === 429) {
      return res.status(429).json({
        success: false,
        error: "Speech service rate limit reached. Please try again shortly.",
        code: "SARVAM_RATE_LIMIT",
        service: "tts",
      });
    }
    if (error?.status === 401 || error?.status === 403) {
      return res.status(error.status).json({
        success: false,
        error: "Invalid Sarvam API key or unauthorized access.",
        code: "INVALID_API_KEY",
        service: "tts",
      });
    }
    if (error?.status === 503 || error?.code === "SERVICE_NOT_CONFIGURED") {
      return res.status(503).json({
        success: false,
        error: error.message || "Voice playback is currently unavailable.",
        code: "SERVICE_NOT_CONFIGURED",
        service: "tts",
      });
    }
    if (error?.name === "TimeoutError" || error?.name === "AbortError" || error?.status === 504) {
      return res.status(504).json({
        success: false,
        error: "Speech synthesis service timed out. Please try again.",
        code: "PROVIDER_TIMEOUT",
        service: "tts",
      });
    }
    return res.status(502).json({
      success: false,
      error: error?.message || "Failed to generate speech audio.",
      code: "PROVIDER_ERROR",
      service: "tts",
    });
  }
});

export default router;
