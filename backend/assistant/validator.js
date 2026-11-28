import { inferCandidateServices } from "../services/knowledgeRetrieval.js";

export const VALID_ACTIONS = new Set([
  "DIRECT_ANSWER",
  "ASK_CLARIFICATION",
  "PROVIDE_PARTIAL_GUIDANCE",
  "INSUFFICIENT_EVIDENCE",
  "UNSUPPORTED_REQUEST",
]);

const DEFAULT_CAUTION = {
  "en-IN": "Kadam has not checked your live application status or accessed any government portal.",
  "te-IN": "కదం మీ లైవ్ దరఖాస్తు స్థితిని తనిఖీ చేయలేదు లేదా ఏ ప్రభుత్వ పోర్టల్‌ను యాక్సెస్ చేయలేదు.",
  "hi-IN": "कदम ने आपकी लाइव आवेदन स्थिति की जांच नहीं की है और न ही किसी सरकारी पोर्टल को एक्सेस किया है।",
};

const LIVE_ACCESS_CLAIM_REGEX =
  /(i\s+(have\s+)?checked\s+your\s+(live\s+)?(application|status|record)|your\s+application\s+(is|was)\s+(currently\s+)?(approved|rejected|dispatched)\s+(in|on)\s+the\s+(government\s+)?portal|i\s+(have\s+)?(submitted|updated|corrected)\s+your\s+application)/i;

const URL_REGEX = /https?:\/\/[^\s"'<>)]+/gi;

const SERVICE_DOMAINS = {
  nsp: "scholarships.gov.in",
  pan: "incometaxindia.gov.in",
  passport: "passportindia.gov.in",
};

const HOURS_OR_LOCATION_QUERY_REGEX =
  /\b(timings?|opening\s+hours?|working\s+hours?|office\s+hours?|saturday|sunday|open\s+on|(centre|center|office|psk)\s+address|where\s+is\s+[\w\s]{0,30}\b(center|centre|office|psk)\b|begumpet)\b/i;

const TRACKING_SUBSTITUTION_REGEX =
  /\b(15-digit\s+file\s+number|track\s+application\s+status|raise\s+a\s+grievance|grievance\s+status|police\s+verification)\b/i;

/**
 * Validate Sarvam 105B structured response against retrieved evidence,
 * relevance to the citizen's actual question, URL allowlists, and safety rules.
 */
export function validateModelOutput(
  raw,
  retrievedSources = [],
  { userMessage = "", context = {}, language = "en-IN" } = {}
) {
  const errors = [];
  const validSourceIds = new Set(retrievedSources.map((s) => s.sourceId));
  const allowedUrls = new Set(
    retrievedSources.map((s) => (s.officialUrl || "").toLowerCase().replace(/\/+$/, ""))
  );

  let action =
    typeof raw?.action === "string" && VALID_ACTIONS.has(raw.action)
      ? raw.action
      : null;

  if (!action) {
    errors.push("Invalid or missing 'action' field.");
    action = "INSUFFICIENT_EVIDENCE";
  }

  const service =
    typeof raw?.service === "string" && raw.service.trim()
      ? raw.service.trim().toLowerCase()
      : context.service || null;

  const intent =
    typeof raw?.intent === "string" && raw.intent.trim()
      ? raw.intent.trim()
      : context.intent || "general";

  const responseText =
    typeof raw?.response === "string" && raw.response.trim().length > 0
      ? raw.response.trim()
      : "";

  if (!responseText) {
    errors.push("Missing 'response' text.");
  }

  const officialFacts = Array.isArray(raw?.officialFacts)
    ? raw.officialFacts.filter((f) => typeof f === "string" && f.trim()).map((f) => f.trim())
    : [];

  const steps = Array.isArray(raw?.steps)
    ? raw.steps.filter((s) => typeof s === "string" && s.trim()).map((s) => s.trim())
    : [];

  const limitations = Array.isArray(raw?.limitations)
    ? raw.limitations.filter((l) => typeof l === "string" && l.trim()).map((l) => l.trim())
    : [];

  const followUpQuestion =
    typeof raw?.follow_up_question === "string" && raw.follow_up_question.trim()
      ? raw.follow_up_question.trim()
      : null;

  // 1. Validate source IDs strictly against retrieved evidence
  const rawSources = Array.isArray(raw?.sources) ? raw.sources : [];
  const verifiedSourceIds = [...new Set(rawSources.filter((id) => validSourceIds.has(id)))];

  const isGreetingOrMeta =
    intent === "greeting" || intent === "general_help" || service === null;

  // 2. If retrievedEvidence is empty on a government-service query, forbid DIRECT_ANSWER
  if (
    retrievedSources.length === 0 &&
    action === "DIRECT_ANSWER" &&
    !isGreetingOrMeta
  ) {
    errors.push(
      "Cannot return DIRECT_ANSWER for a government service when retrievedEvidence is empty; use INSUFFICIENT_EVIDENCE, UNSUPPORTED_REQUEST, or ASK_CLARIFICATION."
    );
  }

  // 3. If DIRECT_ANSWER or PROVIDE_PARTIAL_GUIDANCE cites a service with evidence, require valid sourceId
  if (
    (action === "DIRECT_ANSWER" || action === "PROVIDE_PARTIAL_GUIDANCE") &&
    retrievedSources.length > 0 &&
    !isGreetingOrMeta &&
    verifiedSourceIds.length === 0
  ) {
    errors.push("Answer using official evidence must cite at least one valid retrieved sourceId.");
  }

  // 4. Reject arbitrary unverified URLs in response text
  const combinedText = [responseText, ...officialFacts, ...steps, ...limitations].join(" ");
  const foundUrls = combinedText.match(URL_REGEX) || [];
  for (const url of foundUrls) {
    const normalized = url.toLowerCase().replace(/[.,;)]+$/, "").replace(/\/+$/, "");
    const isAllowed = [...allowedUrls].some(
      (allowed) => allowed && (normalized === allowed || normalized.startsWith(allowed + "/"))
    );
    if (!isAllowed) {
      errors.push(`Unverified URL in response: ${url}`);
    }
  }

  // 5. Reject fabricated live portal access or submission claims
  if (LIVE_ACCESS_CLAIM_REGEX.test(combinedText)) {
    errors.push("Response appears to claim live portal access or application submission.");
  }

  // 6. Relevance check: reject substituting status-tracking instructions for centre timings/location
  const isTimingsOrLocationQuestion =
    HOURS_OR_LOCATION_QUERY_REGEX.test(userMessage) ||
    intent === "office_hours" ||
    intent === "centre_location";

  if (
    isTimingsOrLocationQuestion &&
    retrievedSources.length === 0 &&
    TRACKING_SUBSTITUTION_REGEX.test(combinedText)
  ) {
    errors.push(
      "Irrelevant answer: user asked about centre timings/location, but response gave file-number tracking or grievance instructions."
    );
  }

  // 7. Context consistency: minor PAN must address minor / Representative Assessee
  const effectiveAge = raw?.contextUpdates?.applicantAgeCategory || context?.applicantAgeCategory;
  if (
    (action === "DIRECT_ANSWER" || action === "PROVIDE_PARTIAL_GUIDANCE") &&
    effectiveAge === "minor" &&
    service === "pan"
  ) {
    const mentionsMinor =
      /(minor|under\s*18|representative\s*assessee|parent|guardian|మైనర్|18|ప్రతినిధి|తల్లిదండ్ర|సంరక్షక|नाबालिग|माइनर|अभिभावक|माता-पिता|प्रतिनिधि)/i.test(
        combinedText
      );
    if (!mentionsMinor) {
      errors.push("Applicant is a minor (<18) for PAN, but response omitted Minor / Representative Assessee rules.");
    }
  }

  // 8. Cross-service portal contamination check
  if (service && SERVICE_DOMAINS[service]) {
    const lowerCombined = combinedText.toLowerCase();
    for (const [otherSvc, domainSubstr] of Object.entries(SERVICE_DOMAINS)) {
      if (otherSvc !== service && lowerCombined.includes(domainSubstr)) {
        errors.push(`Response mentions unrelated service domain (${domainSubstr}) for ${service}.`);
      }
    }
  }

  // 9. Strict Service Alignment Check
  // If the citizen's query explicitly names a specific service (e.g. passport),
  // reject any response that reports a different service or cites sources from another service.
  const explicitCandidates = inferCandidateServices(userMessage);
  if (explicitCandidates.length === 1) {
    const requestedService = explicitCandidates[0];
    if (service && service !== requestedService && service !== "other") {
      errors.push(
        `Service mismatch: user explicitly asked about ${requestedService}, but response indicated service '${service}'.`
      );
    }

    const wrongServiceSources = retrievedSources.filter(
      (s) => s.serviceId !== requestedService && verifiedSourceIds.includes(s.sourceId)
    );
    if (wrongServiceSources.length > 0) {
      errors.push(
        `Service mismatch: user explicitly asked about ${requestedService}, but response cited source(s) from ${wrongServiceSources.map((s) => s.serviceId).join(", ")}.`
      );
    }

    for (const [otherSvc, domainSubstr] of Object.entries(SERVICE_DOMAINS)) {
      if (otherSvc !== requestedService && combinedText.toLowerCase().includes(domainSubstr)) {
        errors.push(
          `Service mismatch: user explicitly asked about ${requestedService}, but response mentioned ${otherSvc} portal (${domainSubstr}).`
        );
      }
    }
  }

  const defaultCaution = DEFAULT_CAUTION[language] || DEFAULT_CAUTION["en-IN"];
  if (!limitations.includes(defaultCaution) && !isGreetingOrMeta) {
    limitations.push(defaultCaution);
  }

  return {
    valid: errors.length === 0,
    errors,
    normalized: {
      action,
      service,
      intent,
      language:
        raw?.language === "hi" || language === "hi-IN"
          ? "hi"
          : raw?.language === "te" || language === "te-IN"
          ? "te"
          : "en",
      contextUpdates: raw?.contextUpdates || {},
      officialFacts,
      response: responseText,
      steps,
      follow_up_question: followUpQuestion,
      sources: verifiedSourceIds,
      limitations,
    },
  };
}
