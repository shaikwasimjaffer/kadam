const VALID_STATUSES = new Set([
  "guidance",
  "needs_clarification",
  "unsupported",
]);

const DEFAULT_CAUTION = {
  "en-IN": "Kadam has not checked your live application status or accessed any government portal.",
  "te-IN": "కదం మీ లైవ్ దరఖాస్తు స్థితిని తనిఖీ చేయలేదు లేదా ఏ ప్రభుత్వ పోర్టల్‌ను యాక్సెస్ చేయలేదు.",
};

const LIVE_ACCESS_CLAIM_REGEX =
  /(i\s+(have\s+)?checked\s+your\s+(live\s+)?(application|status|record)|your\s+application\s+(is|was)\s+(currently\s+)?(approved|rejected|dispatched)\s+(in|on)\s+the\s+portal|i\s+(have\s+)?(submitted|updated|corrected)\s+your\s+application)/i;

const URL_REGEX = /https?:\/\/[^\s"'<>)]+/gi;

const SERVICE_KEYWORDS = {
  nsp: ["scholarship", "nsp", "scholarships.gov.in", "స్కాలర్‌షిప్"],
  pan: ["pan", "protean", "utiitsl", "incometax", "49a", "representative assessee", "పాన్"],
  passport: ["passport", "rpo", "psk", "passportindia", "police verification", "పాస్‌పోర్ట్"],
};

/**
 * Validate AI-generated guidance against retrieved sources, session context,
 * URL allowlists, and non-fabrication safety constraints.
 */
export function validateGuidanceOutput(raw, retrievedSources, facts = {}, language = "en-IN") {
  const errors = [];
  const validSourceIds = new Set(retrievedSources.map((s) => s.sourceId));
  const allowedUrls = new Set(
    retrievedSources.map((s) => (s.officialUrl || "").toLowerCase().replace(/\/+$/, ""))
  );

  let status =
    typeof raw?.status === "string" && VALID_STATUSES.has(raw.status)
      ? raw.status
      : null;

  if (!status) {
    errors.push("Invalid or missing status field.");
    status = "unsupported";
  }

  const answer =
    typeof raw?.answer === "string" && raw.answer.trim().length > 0
      ? raw.answer.trim()
      : "";

  if (!answer) {
    errors.push("Missing answer explanation.");
  }

  const officialFacts = Array.isArray(raw?.officialFacts)
    ? raw.officialFacts
        .filter((f) => typeof f === "string" && f.trim().length > 0)
        .map((f) => f.trim())
    : [];

  const steps = Array.isArray(raw?.steps)
    ? raw.steps
        .filter((s) => typeof s === "string" && s.trim().length > 0)
        .map((s) => s.trim())
    : [];

  const cautions = Array.isArray(raw?.cautions)
    ? raw.cautions
        .filter((c) => typeof c === "string" && c.trim().length > 0)
        .map((c) => c.trim())
    : [];

  // 1. Validate sourceIds strictly against retrieved evidence
  const rawSourceIds = Array.isArray(raw?.sourceIds) ? raw.sourceIds : [];
  const verifiedSourceIds = [...new Set(rawSourceIds.filter((id) => validSourceIds.has(id)))];

  if (status === "guidance" && verifiedSourceIds.length === 0) {
    errors.push("Guidance must cite at least one valid retrieved sourceId.");
  }

  // 2. Reject arbitrary unverified URLs injected in text
  const combinedText = [answer, ...officialFacts, ...steps, ...cautions].join(" ");
  const foundUrls = combinedText.match(URL_REGEX) || [];
  for (const url of foundUrls) {
    const normalized = url.toLowerCase().replace(/[.,;)]+$/, "").replace(/\/+$/, "");
    const isAllowed = [...allowedUrls].some(
      (allowed) => allowed && (normalized === allowed || normalized.startsWith(allowed + "/"))
    );
    if (!isAllowed) {
      errors.push(`Unverified URL found in response text: ${url}`);
    }
  }

  // 3. Detect forbidden claims of live government portal access or submission
  if (LIVE_ACCESS_CLAIM_REGEX.test(combinedText)) {
    errors.push("Response appears to claim live portal access or application submission.");
  }

  // 4. Context contradiction checks
  if (
    status === "guidance" &&
    facts?.applicantAgeCategory === "minor" &&
    facts?.serviceId === "pan"
  ) {
    const mentionsMinorContext =
      /(minor|under\s*18|representative\s*assessee|parent|guardian|మైనర్|18|ప్రతినిధి|తల్లిదండ్ర|సంరక్షక)/i.test(
        combinedText
      );
    if (!mentionsMinorContext) {
      errors.push(
        "Applicant is a minor (<18) applying for PAN, but guidance omitted Minor / Representative Assessee rules."
      );
    }
  }

  // 5. Cross-service contamination check
  if (status === "guidance" && facts?.serviceId && SERVICE_KEYWORDS[facts.serviceId]) {
    const lowerCombined = combinedText.toLowerCase();
    for (const [otherService, keywords] of Object.entries(SERVICE_KEYWORDS)) {
      if (otherService === facts.serviceId) continue;
      // Only flag if an unrelated portal domain is cited
      const portalDomains = keywords.filter((k) => k.includes("."));
      if (portalDomains.some((dom) => lowerCombined.includes(dom))) {
        errors.push(`Response mentions unrelated service portal (${otherService}) for a ${facts.serviceId} case.`);
      }
    }
  }

  const defaultCaution = DEFAULT_CAUTION[language] || DEFAULT_CAUTION["en-IN"];
  if (!cautions.includes(defaultCaution)) {
    cautions.push(defaultCaution);
  }

  const followUpQuestion =
    typeof raw?.followUpQuestion === "string" && raw.followUpQuestion.trim().length > 0
      ? raw.followUpQuestion.trim()
      : null;

  return {
    valid: errors.length === 0,
    errors,
    normalized: {
      status,
      officialFacts,
      answer,
      steps,
      cautions,
      sourceIds: verifiedSourceIds,
      followUpQuestion,
    },
  };
}
