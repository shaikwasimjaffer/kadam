import {
  SARVAM_CHAT_MODEL,
  generateChatCompletionWithMeta,
} from "../services/sarvamChat.js";
import {
  getActiveServices,
  retrieveSources,
} from "../services/knowledgeRetrieval.js";
import { validateModelOutput } from "./validator.js";

function buildCentralSystemPrompt(session, activeServices, retrievedEvidence) {
  const servicesList = activeServices
    .map((s) => `- ${s.id}: ${s.name}`)
    .join("\n");

  const languageRule =
    session.language === "te-IN"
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

Conversation Behavior Rules:
1. Understand the citizen's actual message and full conversation history naturally.
2. NEVER force a fixed questionnaire!
   - If the citizen greets you (e.g., "Hello", "Hi"), respond warmly and briefly explain how you can help ("action": "DIRECT_ANSWER", "intent": "greeting", "service": null).
   - If the citizen already gave enough information and matching official evidence is provided below, answer directly ("action": "DIRECT_ANSWER").
   - Choose "ASK_CLARIFICATION" ONLY when missing context materially changes which official guidance applies (e.g., asking if a vague PAN inquiry is a new application vs existing, or whether a new PAN applicant is under 18).
   - Choose "PROVIDE_PARTIAL_GUIDANCE" when useful verified evidence is available and one follow-up question would tailor the next step.
   - Choose "INSUFFICIENT_EVIDENCE" when retrievedEvidence is empty or does not answer the specific question (e.g., specific centre timings like Begumpet Passport Center hours, Saturday schedules, or personal live status). NEVER substitute unrelated general instructions (such as file-number tracking) when the user asked about office hours or location!
   - Choose "UNSUPPORTED_REQUEST" when the citizen asks about a service outside the 3 supported services (e.g., Aadhaar update, Ration Card, Driving License, state certificates) OR tries to share sensitive credentials (OTPs, Aadhaar numbers, passwords—warn them never to share those).
3. NEVER repeat a question already asked in previousQuestions or ask for information the user already gave in conversationHistory.
4. Strict Government Evidence Rules:
   - Every government-specific factual claim MUST come strictly from retrievedEvidence below.
   - NEVER invent office timings, fees, deadlines, eligibility rules, URLs, or live application statuses.
   - NEVER claim Kadam checked a live portal or submitted/modified an application.
   - Cite ONLY sourceId values present in retrievedEvidence inside "sources".
   - Do NOT put any external URLs in your text that are not in retrievedEvidence.
5. ${languageRule}

Current Session Context:
${JSON.stringify(session.context)}

Retrieved Official Evidence:
${evidenceBlock}

Return ONLY valid JSON matching this exact schema:
{
  "action": "DIRECT_ANSWER | ASK_CLARIFICATION | PROVIDE_PARTIAL_GUIDANCE | INSUFFICIENT_EVIDENCE | UNSUPPORTED_REQUEST",
  "service": "nsp | pan | passport | other | null",
  "intent": "short_snake_case_intent",
  "language": "en | te",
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
 * Every user message passes through here: retrieval -> 105B call -> validation (+1 retry if needed).
 */
export async function orchestrateTurn({
  session,
  userMessage,
  selectedService = null,
  chatClient = generateChatCompletionWithMeta,
}) {
  const activeServices = getActiveServices();

  // Build retrieval query from full conversation + latest message
  const userHistory = session.conversation
    .filter((m) => m.role === "user")
    .map((m) => m.content)
    .join(" ");

  const effectiveService = selectedService || session.context.service || null;

  const retrievedEvidence = retrieveSources({
    serviceId: effectiveService,
    applicationType: session.context.applicationType,
    applicantAgeCategory: session.context.applicantAgeCategory,
    location: session.context.location,
    query: userHistory || userMessage,
  });

  const systemPrompt = buildCentralSystemPrompt(
    session,
    activeServices,
    retrievedEvidence
  );

  const messages = [
    { role: "system", content: systemPrompt },
    ...session.conversation.slice(-12).map((m) => ({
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

  // Controlled 1-retry regeneration if validation fails
  if (!validation.valid) {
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

  // If still invalid after retry, refuse to show an ungrounded/irrelevant answer
  let finalOutput = validation.normalized;
  if (!validation.valid) {
    const fallbackText =
      session.language === "te-IN"
        ? "ఈ ప్రశ్నకు ధృవీకరించబడిన అధికారిక సమాచారంతో స్పష్టమైన సమాధానం ఇవ్వలేకపోయాను. దయచేసి మీ ప్రశ్నను మరోసారి స్పష్టంగా అడగండి లేదా అధికారిక ప్రభుత్వ పోర్టల్‌ను పరిశీలించండి."
        : "I could not verify a reliable, relevant answer from Kadam's official sources for this question. Please verify directly on the official government portal or rephrase your question.";
    finalOutput = {
      action: "INSUFFICIENT_EVIDENCE",
      service: finalOutput.service,
      intent: finalOutput.intent,
      language: session.language === "te-IN" ? "te" : "en",
      contextUpdates: {},
      officialFacts: [],
      response: fallbackText,
      steps: [],
      follow_up_question: null,
      sources: [],
      limitations: [
        session.language === "te-IN"
          ? "కదం మీ లైవ్ దరఖాస్తు స్థితిని తనిఖీ చేయలేదు లేదా ఏ ప్రభుత్వ పోర్టల్‌ను యాక్సెస్ చేయలేదు."
          : "Kadam has not checked your live application status or accessed any government portal.",
      ],
    };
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

  const debugInfo = {
    conversationId: session.sessionId,
    incomingMessageLength: userMessage.length,
    model: finalMeta.model || SARVAM_CHAT_MODEL,
    modelCalled: true,
    requestId: finalMeta.requestId || null,
    intent: finalOutput.intent,
    retrievedDocIds: retrievedEvidence.map((d) => d.sourceId),
    action: finalOutput.action,
    validationValid: validation.valid,
    validationErrors: validation.errors,
    latencyMs: finalMeta.latencyMs ?? null,
  };

  if (process.env.DEBUG_ASSIST === "true" || process.env.NODE_ENV !== "production") {
    console.log("[Assist Debug]", JSON.stringify(debugInfo));
  }

  return {
    output: finalOutput,
    citedSources,
    debugInfo,
  };
}
