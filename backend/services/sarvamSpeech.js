const SARVAM_TTS_URL = "https://api.sarvam.ai/text-to-speech";

function prepareSpeechText(raw) {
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
    throw new Error("SARVAM_API_KEY is not configured");
  }

  if (!text || text.length > 2500) {
    throw new Error("Text must contain 1 to 2500 characters");
  }

  if (!speaker) {
    throw new Error("A valid voice speaker is required");
  }

  const response = await fetch(SARVAM_TTS_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-subscription-key": apiKey,
    },
    body: JSON.stringify({
      model: "bulbul:v4-flash",
      text: prepareSpeechText(text),
      language_code: languageCode,
      speaker,
      output_audio_codec: "mp3",
    }),
    signal: AbortSignal.timeout(45000),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const err = new Error(
      data?.error?.message || data?.message || `Sarvam TTS failed with status ${response.status}`
    );
    err.status = response.status;
    throw err;
  }

  if (!data?.audios?.[0]) {
    throw new Error("Sarvam returned no audio");
  }

  return data.audios[0];
}
