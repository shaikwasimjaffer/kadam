const SARVAM_CHAT_URL = "https://api.sarvam.ai/v1/chat/completions";

/**
 * Call Sarvam 105B Conversations API and return parsed JSON output.
 * @param {Array<{role: string, content: string}>} messages
 * @returns {Promise<Record<string, unknown>>}
 */
export async function generateChatResponse(messages) {
  const apiKey = (process.env.SARVAM_API_KEY || "").trim();
  if (!apiKey) {
    throw new Error("SARVAM_API_KEY is not configured");
  }

  const response = await fetch(SARVAM_CHAT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-subscription-key": apiKey,
    },
    body: JSON.stringify({
      model: "sarvam-105b-conversations",
      messages,
      temperature: 0.2,
      max_tokens: 2200,
      response_format: {
        type: "json_object",
      },
    }),
    signal: AbortSignal.timeout(45000),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const err = new Error(
      data?.error?.message || data?.message || `Sarvam Chat failed with status ${response.status}`
    );
    err.status = response.status;
    throw err;
  }

  const content = data?.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("Sarvam returned an empty response");
  }

  try {
    const cleaned = content
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "");
    try {
      return JSON.parse(cleaned);
    } catch {
      const start = cleaned.indexOf("{");
      const end = cleaned.lastIndexOf("}");
      if (start !== -1 && end > start) {
        return JSON.parse(cleaned.slice(start, end + 1));
      }
      throw new Error("Unparseable JSON");
    }
  } catch {
    throw new Error(`Sarvam returned invalid JSON (length=${content.length})`);
  }
}
