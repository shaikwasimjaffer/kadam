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
const VALID_STAGES = new Set(["rejected", "returned", "pending", "submitted", "draft"]);
const VALID_APP_TYPES = new Set(["new", "existing", "correction"]);
const VALID_AGE_CATEGORIES = new Set(["adult", "minor"]);
const VALID_APPLYING_FOR = new Set(["self", "other"]);

function buildIntakeSystemPrompt(session, catalog) {
  const catalogSummary = catalog
    .map((s) => `- ${s.id} (${s.name}, jurisdiction: ${s.jurisdiction}, status: ${s.status})`)
    .join("\n");

  const languageInstruction =
    session.language === "te-IN"
      ? "Write nextQuestion naturally in clear, respectful Telugu (తెలుగు script)."
      : "Write nextQuestion naturally in simple, clear Indian English.";

  return `You are the context-aware intake reasoning engine for Kadam, a civic assistance platform for Indian citizens.

Known service catalog:
${catalogSummary}

Your task is to interpret the citizen's conversation dynamically (regardless of wording—for example, "my scholarship hasn't arrived", "2 months no update", or "stuck at institute" all refer to pending/delayed scholarship applications).

Extract and update these fields ONLY when evidenced by the conversation:
1. serviceId: "nsp", "pan", "passport", "income_certificate", "caste_certificate", "other" (if the user explicitly names another service like Ration Card, Aadhaar, Driving License, or a state scholarship portal), or null if unclear.
   - Only set "nsp" if the user explicitly mentions "National Scholarship Portal" / "NSP" OR if serviceId is already "nsp" in confirmed facts. If they only say "scholarship" without naming the portal, keep serviceId null and ask whether it is on the National Scholarship Portal (NSP) or another portal.
2. jurisdiction: "central", "state", or null.
3. issueType: "application_rejection", "application_returned", "document_problem", "pending", "eligibility", "procedure", or null.
4. applicationStage: "rejected", "returned", "pending", "submitted", "draft", or null.
5. applicationType: "new" (first-time application), "existing" (checking/updating an existing record), "correction" (changing details/fixing an issued card), or null.
6. applicantAgeCategory: "minor" (if applicant is under 18 / a child / minor), "adult" (18 or above), or null.
7. applyingFor: "self" or "other" (e.g., parent applying for child), or null.
8. noticeText: exact wording or reason from a notice/remark if shared.
9. requestsLiveStatus: true ONLY if the citizen is asking Kadam itself to look up, check, or predict their personal live application status (e.g., "check my status", "when will mine be approved?", "లైవ్ స్టేటస్ చెప్పు"). If they ask HOW to check status themselves ("how do I check status?", "స్టేటస్ ఎలా చూడాలి?"), set requestsLiveStatus to false and issueType to "procedure" or "pending".

Follow-up question rules:
- NEVER repeat a question for information already present in Confirmed Facts below.
- If the citizen's message ALREADY gives enough context to retrieve relevant official guidance, set readyForRetrieval: true and nextQuestion: null immediately. Examples that ARE ready right away:
  * "My PAN application got a discrepancy letter saying my name does not match Aadhaar." (service=pan, issue=document_problem, noticeText="name does not match Aadhaar" -> readyForRetrieval: true)
  * "My PAN application is pending. How do I track status with my coupon number or acknowledgement number?" (service=pan, issue=pending/procedure -> readyForRetrieval: true)
  * "My National Scholarship Portal application is marked defective because my bonafide certificate is blurred." (service=nsp, issue=document_problem -> readyForRetrieval: true)
  * "My National Scholarship Portal money has not arrived and my form is stuck at the institute for two months." (service=nsp, issue=pending -> readyForRetrieval: true)
  * "My Passport Seva application was put on hold by RPO due to a date of birth mismatch." (service=passport, issue=document_problem -> readyForRetrieval: true)
  * "My passport application is pending after police verification. How do I check status?" (service=passport, issue=pending/procedure -> readyForRetrieval: true)
- Ask ONE focused question at a time in nextQuestion ONLY when missing context materially changes the official guidance:
  - If serviceId is null -> ask which government service/portal it is for.
  - For PAN ("pan"):
    * ONLY if the user gives a bare/unqualified PAN request with no tracking/discrepancy/correction details (e.g., "My PAN application is pending." or "I want to apply for a PAN."), ask whether it is a new first-time application or an existing PAN/correction (readyForRetrieval: false).
    * If applicationType is "new" and applicantAgeCategory is null, ask whether the applicant is 18+ or a minor under 18 (readyForRetrieval: false), because minor PAN rules (Representative Assessee, Form 49A Col 14) differ from adult rules. Once age is answered ("under 18" -> minor, "18+" -> adult), set readyForRetrieval: true!
    * If the user says only "My PAN application was returned" without stating any reason or notice text yet, ask for the remark/reason (readyForRetrieval: false).
  - For NSP / Passport returned or rejected with NO reason/detail yet (e.g., "My NSP application was returned" or "My Passport was rejected"), ask what remark or issue is shown (readyForRetrieval: false).
- Do NOT invent government rules, deadlines, fees, or live statuses here.
- ${languageInstruction}

Confirmed Facts so far: ${JSON.stringify(session.facts)}

Return ONLY valid JSON:
{
  "serviceId": null,
  "jurisdiction": null,
  "issueType": null,
  "applicationStage": null,
  "applicationType": null,
  "applicantAgeCategory": null,
  "applyingFor": null,
  "noticeText": null,
  "requestsLiveStatus": false,
  "missingInformation": [],
  "nextQuestion": null,
  "readyForRetrieval": false
}`;
}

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

  const applicationType =
    typeof raw?.applicationType === "string" && VALID_APP_TYPES.has(raw.applicationType)
      ? raw.applicationType
      : currentFacts.applicationType;

  const applicantAgeCategory =
    typeof raw?.applicantAgeCategory === "string" &&
    VALID_AGE_CATEGORIES.has(raw.applicantAgeCategory)
      ? raw.applicantAgeCategory
      : currentFacts.applicantAgeCategory;

  const applyingFor =
    typeof raw?.applyingFor === "string" && VALID_APPLYING_FOR.has(raw.applyingFor)
      ? raw.applyingFor
      : currentFacts.applyingFor;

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
      applicationType,
      applicantAgeCategory,
      applyingFor,
      noticeText,
    },
    requestsLiveStatus: Boolean(raw?.requestsLiveStatus),
    nextQuestion,
    readyForRetrieval: Boolean(raw?.readyForRetrieval),
  };
}

export async function runIntake(session) {
  const catalog = getServiceCatalog();
  const systemPrompt = buildIntakeSystemPrompt(session, catalog);

  const recentTurns = session.conversation.slice(-10).map((msg) => ({
    role: msg.role,
    content: msg.content,
  }));

  const raw = await generateChatResponse([
    { role: "system", content: systemPrompt },
    ...recentTurns,
  ]);

  return validateIntakeOutput(raw, catalog, session.facts);
}
