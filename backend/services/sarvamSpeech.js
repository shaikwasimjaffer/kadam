const SARVAM_TTS_URL = "https://api.sarvam.ai/text-to-speech";

export function prepareSpeechText(raw) {
  if (!raw || typeof raw !== "string") return "";
  return raw
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/#{1,6}\s+/g, "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/https?:\/\/([\w.-]+)(\/[^\s]*)?/gi, "$1")
    .replace(/^\s*[-*•]\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Convert text into base64 MP3 audio using Sarvam Bulbul v4 Flash.
 * @param {string} text
 * @param {string} languageCode - 'en-IN', 'te-IN', or 'hi-IN'
 * @param {string} speaker - Compatible Bulbul v4 Flash speaker ID
 * @returns {Promise<string>} Base64-encoded MP3 audio
 */
export async function generateSpeech(text, languageCode, speaker) {
  const apiKey = (process.env.SARVAM_API_KEY || "").trim();
  if (!apiKey) {
    const err = new Error("Voice playback is currently unavailable.");
    err.status = 503;
    err.code = "SERVICE_NOT_CONFIGURED";
    throw err;
  }

  const speechText = prepareSpeechText(text);
  if (!speechText || speechText.length > 2500) {
    const err = new Error("Text must contain 1 to 2500 characters");
    err.status = 400;
    throw err;
  }

  if (!speaker) {
    const err = new Error("A valid voice speaker is required");
    err.status = 400;
    throw err;
  }

  const response = await fetch(SARVAM_TTS_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-subscription-key": apiKey,
    },
    body: JSON.stringify({
      model: "bulbul:v4-flash",
      text: speechText,
      language_code: languageCode,
      speaker,
      output_audio_codec: "mp3",
    }),
    signal: AbortSignal.timeout(45000),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const isAuth = response.status === 401 || response.status === 403;
    const err = new Error(
      isAuth
        ? "Invalid Sarvam API key or unauthorized access."
        : data?.error?.message || data?.message || `Sarvam TTS failed with status ${response.status}`
    );
    err.status = response.status;
    err.code = isAuth ? "INVALID_API_KEY" : response.status === 429 ? "SARVAM_RATE_LIMIT" : "PROVIDER_ERROR";
    throw err;
  }

  if (!data?.audios?.[0]) {
    throw new Error("Sarvam returned no audio");
  }

  return data.audios[0];
}
