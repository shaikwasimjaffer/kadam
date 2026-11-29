const SARVAM_CHAT_URL = "https://api.sarvam.ai/v1/chat/completions";
export const SARVAM_CHAT_MODEL = "sarvam-105b-conversations";

/**
 * Call Sarvam 105B Conversations API and return parsed JSON along with call metadata.
 * Never falls back to a smaller model.
 * @param {Array<{role: string, content: string}>} messages
 * @returns {Promise<{ parsed: Record<string, unknown>, requestId: string | null, model: string, latencyMs: number }>}
 */
export async function generateChatCompletionWithMeta(messages) {
  const apiKey = (process.env.SARVAM_API_KEY || "").trim();
  if (!apiKey) {
    const err = new Error("AI assistance is unavailable because the API key is not set.");
    err.status = 503;
    err.code = "SERVICE_NOT_CONFIGURED";
    throw err;
  }

  const startedAt = Date.now();
  const response = await fetch(SARVAM_CHAT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-subscription-key": apiKey,
    },
    body: JSON.stringify({
      model: SARVAM_CHAT_MODEL,
      messages,
      temperature: 0.2,
      max_tokens: 2200,
      response_format: {
        type: "json_object",
      },
    }),
    signal: AbortSignal.timeout(45000),
  });

  const latencyMs = Date.now() - startedAt;
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const isAuth = response.status === 401 || response.status === 403;
    const err = new Error(
      isAuth
        ? "Invalid Sarvam API key or unauthorized access."
        : data?.error?.message || data?.message || `Sarvam Chat failed with status ${response.status}`
    );
    err.status = response.status;
    err.code = isAuth ? "INVALID_API_KEY" : response.status === 429 ? "SARVAM_RATE_LIMIT" : "PROVIDER_ERROR";
    err.latencyMs = latencyMs;
    throw err;
  }

  const content = data?.choices?.[0]?.message?.content;
  if (!content || typeof content !== "string" || !content.trim()) {
    const err = new Error("Sarvam returned an empty response");
    err.status = 502;
    err.isModelOutputError = true;
    err.rawContent = typeof content === "string" ? content : "";
    throw err;
  }

  const cleaned = content
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "");

  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        parsed = JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        const err = new Error(`Sarvam returned invalid JSON (length=${content.length})`);
        err.status = 502;
        err.isModelOutputError = true;
        err.rawContent = content;
        throw err;
      }
    } else {
      const err = new Error(`Sarvam returned invalid JSON (length=${content.length})`);
      err.status = 502;
      err.isModelOutputError = true;
      err.rawContent = content;
      throw err;
    }
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    const err = new Error(`Sarvam returned non-object JSON (length=${content.length})`);
    err.status = 502;
    err.isModelOutputError = true;
    err.rawContent = content;
    throw err;
  }

  return {
    parsed,
    requestId: data?.id || null,
    model: data?.model || SARVAM_CHAT_MODEL,
    latencyMs,
  };
}

/**
 * Convenience wrapper returning only the parsed JSON object.
 */
export async function generateChatResponse(messages) {
  const { parsed } = await generateChatCompletionWithMeta(messages);
  return parsed;
}
