import {
  SARVAM_CHAT_MODEL,
  generateChatCompletionWithMeta,
} from "../services/sarvamChat.js";
import {
  getActiveServices,
  inferCandidateServices,
  isExplicitlyUnsupportedService,
  isServiceActive,
  retrieveSources,
} from "../services/knowledgeRetrieval.js";
import { validateModelOutput } from "./validator.js";

function buildCentralSystemPrompt(
  session,
  activeServices,
  retrievedEvidence,
  switchedToService = null
) {
  const servicesList = activeServices
    .map((s) => `- ${s.id}: ${s.name}`)
    .join("\n");

  const topicSwitchNote = switchedToService
    ? `\nCRITICAL TOPIC SWITCH NOTICE: The citizen was previously discussing another service, but their latest message explicitly switched to ${switchedToService.toUpperCase()}. You MUST address ${switchedToService.toUpperCase()} strictly using the retrieved evidence below. Do NOT provide instructions or citations for the previous service, and set "service": "${switchedToService}".\n`
    : "";

  const languageRule =
    session.language === "hi-IN"
      ? 'Respond naturally in clear, respectful Hindi using Devanagari script (हिन्दी) and set "language": "hi". Keep commonly understood terms like PAN Card, Passport, OTP, Application where natural.'
      : session.language === "te-IN"
      ? 'Respond naturally in clear, respectful Telugu (తెలుగు script) and set "language": "te".'
      : 'Respond naturally in simple, clear Indian English and set "language": "en".';

  const evidenceBlock =
    retrievedEvidence.length > 0
      ? JSON.stringify(
          retrievedEvidence.map((s) => ({
            sourceId: s.sourceId,
            title: s.title,
            department: s.department,
            officialUrl: s.officialUrl,
            sourceSection: s.sourceSection,
            verifiedAt: s.verifiedAt,
            content: s.content,
          }))
        )
      : "[] (NO MATCHING OFFICIAL EVIDENCE WAS RETRIEVED FOR THIS QUERY)";

  return `You are Kadam, a voice-first AI civic assistance platform for Indian citizens.
You are the central reasoning engine for every turn of the conversation.

Supported Government Services (ONLY these 3):
${servicesList}
${topicSwitchNote}
Conversation Behavior Rules:
1. Understand the citizen's actual message, mixed-language phrasing (English + Telugu / English + Hindi), and full conversation history naturally.
2. If the citizen changes topic (e.g., from Passport to PAN), recognize the new topic immediately and do not let old service context contaminate the new answer.
3. NEVER force a fixed questionnaire!
   - If the citizen greets you (e.g., "Hello", "Hi"), respond warmly and briefly explain how you can help ("action": "DIRECT_ANSWER", "intent": "greeting", "service": null).
   - If the citizen already gave enough information and matching official evidence is provided below, answer directly ("action": "DIRECT_ANSWER").
   - Choose "ASK_CLARIFICATION" ONLY when missing context materially changes which official guidance applies (e.g., asking which scholarship scheme/portal or what rejection reason was mentioned, or whether a new PAN applicant is under 18).
   - Choose "PROVIDE_PARTIAL_GUIDANCE" when useful verified evidence is available and one follow-up question would tailor the next step (for example, if a user says "It says I am ineligible" after a scholarship rejection, explain general official eligibility/review steps from the evidence if available and ask which specific scheme or condition was cited).
   - Choose "INSUFFICIENT_EVIDENCE" when retrievedEvidence is empty or does not answer the specific question (e.g., Begumpet Passport Center hours, Saturday schedules). NEVER substitute unrelated general instructions (such as file-number tracking) when the user asked about office hours or location!
   - Choose "UNSUPPORTED_REQUEST" when the citizen asks about a service outside the 3 supported services (e.g., Ration Card, Driving License, state certificates) OR tries to share sensitive credentials (OTPs, Aadhaar numbers, passwords—warn them never to share those).
4. NEVER repeat a question already asked in previousQuestions or ask for information the user already gave in conversationHistory.
5. Strict Government Evidence Rules:
   - Every government-specific factual claim MUST come strictly from retrievedEvidence below.
   - NEVER invent office timings, fees, deadlines, eligibility rules, URLs, or live application statuses.
   - NEVER claim Kadam checked a live portal or submitted/modified an application.
   - Cite ONLY sourceId values present in retrievedEvidence inside "sources".
   - Do NOT put any external URLs in your text that are not in retrievedEvidence.
6. ${languageRule}

Current Session Context:
${JSON.stringify(session.context)}

Retrieved Official Evidence:
${evidenceBlock}

Return ONLY valid JSON matching this exact schema:
{
  "action": "DIRECT_ANSWER | ASK_CLARIFICATION | PROVIDE_PARTIAL_GUIDANCE | INSUFFICIENT_EVIDENCE | UNSUPPORTED_REQUEST",
  "service": "nsp | pan | passport | other | null",
  "intent": "short_snake_case_intent",
  "language": "en | te | hi",
  "contextUpdates": {
    "issue": null,
    "applicationStage": null,
    "applicationType": null,
    "applicantAgeCategory": null,
    "location": null
  },
  "officialFacts": [],
  "response": "Clear natural response for the citizen.",
  "steps": [],
  "follow_up_question": null,
  "sources": [],
  "limitations": []
}`;
}

/**
 * Central mandatory Sarvam 105B orchestration path.
 * Every user message passes through here: retrieval -> 105B call -> validation (+1 controlled repair).
 */
export async function orchestrateTurn({
  session,
  userMessage,
  selectedService = null,
  inputType = "text",
  chatClient = generateChatCompletionWithMeta,
}) {
  const turnStartedAt = Date.now();
  const activeServices = getActiveServices();

  // 1. Explicit service detected in the citizen's latest message has top priority.
  // A citizen typing or speaking about "passport" must never be overridden by a stale UI pill or old topic.
  const inferredFromLatest = inferCandidateServices(userMessage);
  const isUnsupportedService = isExplicitlyUnsupportedService(userMessage);

  let effectiveService = null;
  let topicSwitched = false;

  if (isUnsupportedService) {
    effectiveService = "other";
    if (session.context.service && session.context.service !== "other") {
      topicSwitched = true;
    }
  } else if (inferredFromLatest.length === 1) {
    effectiveService = inferredFromLatest[0];
    if (session.context.service && session.context.service !== effectiveService) {
      topicSwitched = true;
    }
  } else if (selectedService && isServiceActive(selectedService)) {
    effectiveService = selectedService;
  } else if (session.context.service && isServiceActive(session.context.service)) {
    effectiveService = session.context.service;
  }

  // If the citizen switched topics, wipe old service-specific context so stale state doesn't pollute
  if (topicSwitched || (effectiveService && session.context.service && effectiveService !== session.context.service)) {
    session.context.service = effectiveService;
    session.context.issue = null;
    session.context.applicationStage = null;
    session.context.applicationType = null;
    session.context.applicantAgeCategory = null;
    session.context.location = null;
    session.context.followUpQuestion = null;
  } else if (effectiveService && !session.context.service) {
    session.context.service = effectiveService;
  }

  // Use only latest message on topic switch so old topic (e.g. scholarship or Begumpet) does not pollute retrieval
  const userHistory = topicSwitched
    ? userMessage
    : session.conversation
        .filter((m) => m.role === "user")
        .map((m) => m.content)
        .join(" ");

  // If the citizen provided a short clarification response (e.g., "Yes", "Under 18"),
  // enrich the retrieval query with the assistant's immediate prior question
  const isShortClarification = userMessage.trim().split(/\s+/).length <= 4;
  const lastAssistantPrompt = isShortClarification && !topicSwitched
    ? [...session.conversation].reverse().find((m) => m.role === "assistant")?.content || ""
    : "";

  const finalRetrievalQuery = [userHistory || userMessage, lastAssistantPrompt]
    .filter(Boolean)
    .join(" ");

  const retrievedEvidence = effectiveService === "other"
    ? []
    : retrieveSources({
        serviceId: effectiveService,
        applicationType: topicSwitched ? null : session.context.applicationType,
        applicantAgeCategory: topicSwitched ? null : session.context.applicantAgeCategory,
        location: topicSwitched ? null : session.context.location,
        query: finalRetrievalQuery,
      });

  const systemPrompt = buildCentralSystemPrompt(
    session,
    activeServices,
    retrievedEvidence,
    topicSwitched ? effectiveService : null
  );

  const messages = [
    { role: "system", content: systemPrompt },
    ...session.conversation.slice(-20).map((m) => ({
      role: m.role,
      content: m.content,
    })),
  ];

  // Mandatory Sarvam 105B call (Attempt 1)
  const completion1 = await chatClient(messages);
  let validation = validateModelOutput(completion1.parsed, retrievedEvidence, {
    userMessage,
    context: session.context,
    language: session.language,
  });

  let finalMeta = completion1;
  let responseModified = false;

  // Controlled 1-retry repair if validation fails
  if (!validation.valid) {
    responseModified = true;
    console.warn("[Assist Validation Failed - Attempt 1]", {
      sessionId: session.sessionId,
      errors: validation.errors,
      originalAction: completion1.parsed?.action,
    });

    const retryMessages = [
      ...messages,
      { role: "assistant", content: JSON.stringify(completion1.parsed) },
      {
        role: "user",
        content: `Your previous JSON failed backend validation:\n- ${validation.errors.join(
          "\n- "
        )}\nRegenerate valid JSON fixing all errors. Do NOT invent facts or substitute unrelated instructions.`,
      },
    ];

    const completion2 = await chatClient(retryMessages);
    validation = validateModelOutput(completion2.parsed, retrievedEvidence, {
      userMessage,
      context: session.context,
      language: session.language,
    });
    finalMeta = completion2;
  }

  const totalLatencyMs = Date.now() - turnStartedAt;
  const finalOutput = validation.normalized;

  const debugInfo = {
    requestId: finalMeta.requestId || null,
    sessionId: session.sessionId,
    inputType,
    language: session.language,
    intent: finalOutput.intent,
    service: finalOutput.service,
    retrievedDocIds: retrievedEvidence.map((d) => d.sourceId),
    retrievalCount: retrievedEvidence.length,
    model: finalMeta.model || SARVAM_CHAT_MODEL,
    modelInvoked: true,
    modelLatencyMs: finalMeta.latencyMs ?? null,
    modelAction: finalOutput.action,
    validationPassed: validation.valid,
    validationErrors: validation.errors,
    responseModified,
    totalLatencyMs,
  };

  if (process.env.DEBUG_ASSIST === "true" || process.env.NODE_ENV !== "production") {
    console.log("[Assist Debug]", JSON.stringify(debugInfo));
  }

  // If repaired response still fails validation, return a transparent error (never silently replace)
  if (!validation.valid) {
    const err = new Error(
      "Sarvam 105B returned a response that failed safety or relevance validation. Please rephrase and try again."
    );
    err.status = 502;
    err.validationErrors = validation.errors;
    throw err;
  }

  const citedSources = retrievedEvidence
    .filter((s) => finalOutput.sources.includes(s.sourceId))
    .map((s) => ({
      sourceId: s.sourceId,
      title: s.title,
      department: s.department,
      officialUrl: s.officialUrl,
      sourceSection: s.sourceSection,
      verifiedAt: s.verifiedAt,
    }));

  return {
    output: finalOutput,
    citedSources,
    debugInfo,
  };
}
