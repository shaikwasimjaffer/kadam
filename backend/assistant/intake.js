import { generateChatResponse } from "../services/sarvamChat.js";
import { getServiceCatalog } from "../services/knowledgeRetrieval.js";

const VALID_ISSUE_TYPES = new Set([
  "application_rejection",
  "application_returned",
  "document_problem",
  "pending",
  "eligibility",
  "procedure",
]);

const VALID_JURISDICTIONS = new Set(["central", "state"]);

const VALID_STAGES = new Set([
  "rejected",
  "returned",
  "pending",
  "submitted",
  "draft",
]);

/**
 * Build the intake system prompt tailored to the active catalog and session language.
 */
function buildIntakeSystemPrompt(session, catalog) {
  const catalogSummary = catalog
    .map((s) => `- ${s.id} (${s.name}, jurisdiction: ${s.jurisdiction}, status: ${s.status})`)
    .join("\n");

  const languageInstruction =
    session.language === "te-IN"
      ? "Write nextQuestion in simple, respectful Telugu (తెలుగు script)."
      : "Write nextQuestion in simple, clear Indian English.";

  return `You are the intake assistant for Kadam. Kadam helps Indian citizens understand problems with government service applications.

Known service catalog:
${catalogSummary}

Your job:
1. Identify the government serviceId from the catalog above ("nsp", "pan", "passport", "income_certificate", "caste_certificate"), or "other" if the citizen explicitly names a different service (e.g. Aadhaar, Ration Card, Driving License, or a state-specific scholarship portal like ePASS), or null if not yet mentioned.
   - IMPORTANT: Only set serviceId to "nsp" if the citizen explicitly mentions "National Scholarship Portal" or "NSP". If they only say "scholarship" without naming the portal, keep serviceId as null and ask whether it is on the National Scholarship Portal (NSP) or another scheme/portal.
2. Identify jurisdiction: "central", "state", or null.
3. Identify issueType from ONLY these values: "application_rejection", "application_returned", "document_problem", "pending", "eligibility", "procedure", or null.
4. Identify applicationStage from ONLY: "rejected", "returned", "pending", "submitted", "draft", or null.
5. Extract noticeText if the citizen shared wording or specific reason from a notice/remark.
6. Set requestsLiveStatus to true ONLY if the citizen is asking Kadam itself to check, look up, or predict their personal live application status (for example: "check my status", "what is my current status", "when will it be approved", "లైవ్ స్టేటస్ ఏమిటో చెప్పు"). If the citizen is asking HOW they can check status themselves (for example: "how do I check status?", "స్టేటస్ ఎలా చూడాలి?"), set requestsLiveStatus to false and set issueType to "procedure" or "pending".
7. Identify missing information and ask ONE clear follow-up question at a time in nextQuestion.
8. ${languageInstruction}

Important rules:
- Do NOT provide government rules, legal advice, or procedural steps here.
- Do NOT assume an application is rejected when the citizen only says it is pending.
- Do NOT invent application status or rejection reasons.
- If serviceId is null, ask which government service or scheme the application is for.
- If jurisdiction is "state" (such as income_certificate or caste_certificate) and the state is unknown, ask for the state.
- For returned/rejected/document issues on an active service, ask for the reason or notice text if not yet shared; once the citizen shares a specific reason/document detail or confirms no notice was given, set readyForRetrieval to true.
- For "pending", "eligibility", or "procedure" on an active service, once serviceId and issueType are clear, set readyForRetrieval to true.

Already confirmed session facts: ${JSON.stringify(session.facts)}

Return ONLY valid JSON with this exact structure:
{
  "serviceId": null,
  "jurisdiction": null,
  "issueType": null,
  "applicationStage": null,
  "noticeText": null,
  "requestsLiveStatus": false,
  "knownFacts": {},
  "missingInformation": [],
  "nextQuestion": null,
  "readyForRetrieval": false
}`;
}

/**
 * Validate and sanitize intake model output against strict allowlists.
 */
export function validateIntakeOutput(raw, catalog, currentFacts) {
  const validServiceIds = new Set(catalog.map((s) => s.id));
  validServiceIds.add("other");

  const serviceId =
    typeof raw?.serviceId === "string" && validServiceIds.has(raw.serviceId)
      ? raw.serviceId
      : currentFacts.serviceId;

  let jurisdiction =
    typeof raw?.jurisdiction === "string" && VALID_JURISDICTIONS.has(raw.jurisdiction)
      ? raw.jurisdiction
      : currentFacts.jurisdiction;

  // Infer catalog jurisdiction when a known catalog service is selected
  if (serviceId && serviceId !== "other" && !jurisdiction) {
    const matched = catalog.find((s) => s.id === serviceId);
    if (matched) jurisdiction = matched.jurisdiction;
  }

  const issueType =
    typeof raw?.issueType === "string" && VALID_ISSUE_TYPES.has(raw.issueType)
      ? raw.issueType
      : currentFacts.issueType;

  const applicationStage =
    typeof raw?.applicationStage === "string" && VALID_STAGES.has(raw.applicationStage)
      ? raw.applicationStage
      : currentFacts.applicationStage;

  const noticeText =
    typeof raw?.noticeText === "string" && raw.noticeText.trim().length > 0
      ? raw.noticeText.trim().slice(0, 1000)
      : currentFacts.noticeText;

  const nextQuestion =
    typeof raw?.nextQuestion === "string" && raw.nextQuestion.trim().length > 0
      ? raw.nextQuestion.trim()
      : null;

  return {
    facts: {
      serviceId,
      jurisdiction,
      issueType,
      applicationStage,
      noticeText,
    },
    requestsLiveStatus: Boolean(raw?.requestsLiveStatus),
    nextQuestion,
    readyForRetrieval: Boolean(raw?.readyForRetrieval),
  };
}

/**
 * Run Sarvam 105B intake extraction on the current conversation.
 */
export async function runIntake(session) {
  const catalog = getServiceCatalog();
  const systemPrompt = buildIntakeSystemPrompt(session, catalog);

  // Keep recent turns to stay concise and focused
  const recentTurns = session.conversation.slice(-8).map((msg) => ({
    role: msg.role,
    content: msg.content,
  }));

  const raw = await generateChatResponse([
    { role: "system", content: systemPrompt },
    ...recentTurns,
  ]);

  return validateIntakeOutput(raw, catalog, session.facts);
}
