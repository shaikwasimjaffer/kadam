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

const ADDRESS_PROOF_OR_UPDATE_REGEX =
  /\b(address\s+(?:proof|mismatch|change|update|correction|wrong|error)|change\s+(?:my\s+)?address|update\s+(?:my\s+)?address|wrong\s+address)\b|(पते\s+का\s+प्रमाण|पता\s+(?:गलत|बदल|सुधार|अपडेट|सही)|गलत\s+पता|చిరునామా\s*(?:రుజువు|తప్పు|మార్చ|మార్పు|అప్డేట్|సవరణ)|తప్పు\s+చిరునామా)/i;

const UNCOVERED_HISTORY_QUERY_REGEX = new RegExp(
  [
    "\\b(timings?|opening\\s+(?:hours?|time)|closing\\s+(?:hours?|time)|working\\s+(?:hours?|days?)|office\\s+(?:hours?|timings?)|public\\s+inquiry\\s+hours?|lunch\\s+(?:break|hours?|time)|saturday|sunday|holiday|closed\\s+(?:on|today)|open\\s+(?:on|today|till|at)|what\\s+time\\s+(?:does|do|is|will)\\b.{0,40}\\b(?:open|close))\\b",
    "\\b((?:cent(?:re|er)|office|psk|popsk|rpo|branch|kendra|seva\\s+kendra)\\s+(?:address|location|phone|contact|number|directions|landmark)|where\\s+is\\s+[\\w\\s]{0,35}\\b(?:cent(?:re|er)|office|psk|popsk|rpo|branch|kendra)\\b|(?:address|phone\\s+number|contact\\s+number|location)\\s+(?:of|for)\\s+(?:the\\s+)?[\\w\\s]{0,35}\\b(?:cent(?:re|er)|office|psk|popsk|rpo|branch|kendra)\\b|local\\s+(?:office|cent(?:re|er)|psk|rpo)\\s+(?:details|address|phone|number|timings?))\\b",
    "\\b(check\\s+my\\s+(?:live|current)\\s+(?:application\\s+)?status|live\\s+(?:application\\s+)?status|status\\s+(?:right\\s+now|at\\s+this\\s+moment)|exact\\s+date\\s+when\\s+(?:it|my\\s+application|my\\s+passport|my\\s+pan|my\\s+scholarship)\\s+will\\s+be\\s+(?:approved|dispatched|credited)|when\\s+(?:exactly\\s+)?will\\s+my\\s+(?:application|passport|pan|scholarship)\\s+be\\s+(?:approved|credited)|is\\s+my\\s+(?:application|passport|pan|scholarship)\\s+approved\\s+(?:yet|now)|look\\s*up\\s+my\\s+(?:application|status|record))\\b",
    "\\b(kis\\s+samay|kitne\\s+baje|kab\\s+khul(?:ta|ti|te|ega|egi)?|kab\\s+open\\s+ho(?:ta|ti|te|ga|gi)?|kab\\s+band\\s+ho(?:ta|ti|ga|gi)?|khulne\\s+ka\\s+samay|band\\s+hone\\s+ka\\s+samay|(?:office|kendra|cent(?:er|re)|psk|rpo)\\s+(?:ka\\s+)?samay|samay\\s+kya|khulta|khulti|shaniwar|shanivar|ravivar|chutti|chhutti|office\\s+time|ye\\s+samayam|enni\\s+gantalaku|eppudu\\s+terustaru|eppudu\\s+open|eppudu\\s+close|eppudu\\s+moostaru|teriche\\s+samayam|office\\s+samayam|shanivaram|aadivaram|selavu|(?:cent(?:re|er)|office|psk|popsk|rpo|branch|kendra|kendram)(?:\\s+(?:ka|ke|ki|lo|mein))?[^?!.\\n]{0,25}\\b(?:pata|chirunama|address|location|phone|number|kahan|kidhar|ekkada)|(?:pata|address|chirunama)\\s+(?:kya\\s+hai|batao|bataiye|emiti|cheppandi)|abhi\\s+status\\s+check)\\b",
    "\\b(begumpet|ameerpet|kukatpally|tolichowki)\\b",
    "(किस\\s+समय|कितने\\s+बजे|कब\\s+खुलत[ाीे]?|कब\\s+बंद|खुलने\\s+का\\s+समय|बंद\\s+होने\\s+का\\s+समय|समय\\s+क्या|टाइमिंग्स?|(?:ऑफिस|दफ्तर|केंद्र|केन्द्र|सेंटर|कार्यालय)\\s*(?:का\\s+)?(?:टाइम|समय|घंटे)|शनिवार|रविवार|छुट्टी|अवकाश|(?:केंद्र|केन्द्र|सेंटर|ऑफिस|दफ्तर|कार्यालय|ब्रांच|शाखा|पी\\s*एस\\s*के|psk|popsk|rpo)(?:\\s*(?:का|के|की|में))?[^?!.\\n]{0,25}(?:पता|लोकेशन|एड्रेस|फोन|नंबर|संपर्क|कहाँ|किधर)|(?:नजदीकी|निकटतम)\\s+(?:पासपोर्ट|पैन|ऑफिस|केंद्र|सेंटर)|(?:पता|लोकेशन)\\s*(?:क्या\\s+है|बताओ|बताइए)|लाइव\\s*स्टेटस|अभी\\s+(?:मेरा|मेरी)?\\s*(?:आवेदन|एप्लीकेशन|पासपोर्ट|पैन|स्कॉलरशिप)?\\s*(?:स्टेटस|स्थिति)\\s*(?:चेक|जांच|बताओ|बताइए|देख)|मेरा\\s+(?:आवेदन|पासपोर्ट|पैन|स्कॉलरशिप)\\s+(?:कब\\s+अप्रूव|अप्रूव\\s+हुआ\\s+क्या|अभी\\s+पास\\s+हुआ)|बेगमपेट|अमीरपेट|कुकटपल्ली|टोलीचौकी)",
    "(ఏ\\s+సమయం|ఎన్ని\\s+గంటల|ఎప్పుడు\\s+తెరుస్తార|ఎప్పుడు\\s+మూస్తార|ఎప్పుడు\\s+ఓపెన్|ఎప్పుడు\\s+క్లోజ్|తెరిచే\\s+సమయం|మూసే\\s+సమయం|సమయం\\s+ఏమిటి|టైమింగ్స్?|(?:ఆఫీస్|కేంద్రం|సెంటర్|కార్యాలయ)\\s*(?:యొక్క\\s+)?(?:సమయం|టైం|టైమ్)|శనివారం|ఆదివారం|సెలవు|(?:కేంద్రం|సెంటర్|ఆఫీస్|కార్యాలయం|బ్రాంచ్|పీ\\s*ఎస్\\s*కే|పీఎస్కే|psk|popsk|rpo)(?:\\s*(?:యొక్క|కి|లో))?[^?!.\\n]{0,25}(?:చిరునామా|అడ్రస్|లొకేషన్|ఫోన్|నంబర్|ఎక్కడ)|సమీప\\s+(?:పాస్పోర్ట్|పాన్|ఆఫీస్|కేంద్రం|సెంటర్)|(?:చిరునామా|లొకేషన్)\\s*(?:ఏమిటి|చెప్పండి)|లైవ్\\s*స్టేటస్|ప్రస్తుత\\s+(?:లైవ్\\s+)?స్టేటస్\\s*(?:ఏమిటో\\s*చెప్పు|చెప్పండి|చెక్\\s*చేయండి)|నా\\s+(?:దరఖాస్తు|అప్లికేషన్|పాస్పోర్ట్|పాన్|స్కాలర్షిప్)\\s+(?:ఇప్పుడు\\s+అప్రూవ్\\s+అయిందా|ఎప్పుడు\\s+అప్రూవ్\\s+అవుతుంది|లైవ్\\s+స్టేటస్)|బేగంపేట్|అమీర్పేట్|కూకట్పల్లి|టోలీచౌకి)",
  ].join("|"),
  "i"
);

function isUncoveredOfficeOrLiveQuery(text) {
  if (!text || typeof text !== "string") return false;
  const clean = text.replace(/[\u200C\u200D]/g, "").trim();
  if (!clean) return false;
  if (UNCOVERED_HISTORY_QUERY_REGEX.test(clean)) return true;
  if (
    !ADDRESS_PROOF_OR_UPDATE_REGEX.test(clean) &&
    /(?:^|\s)(?:पता|చిరునామా|samay)(?:\s*\??\s*$)/i.test(clean)
  ) {
    return true;
  }
  return false;
}

const ANAPHORIC_FOLLOWUP_START_REGEX =
  /^(?:yes|no|yeah|nah|ok|okay|sure|haan|han|ji|nahi|nahin|avunu|kaadu|kadu|it\s+(?:is|was|says|shows|has)|they\s+(?:are|were|have)|that\s+(?:is|was|means)|this\s+(?:is|was)|the\s+(?:reason|notice|status)\s+(?:is|says)|because|for\s+(?:my|a)\s+(?:child|son|daughter|minor|self|myself))\b/i;

const CLEAR_PROCEDURAL_STATUS_ERROR_REGEX = new RegExp(
  [
    "\\b(status|track(?:ing)?|dispatch(?:ed)?|printed|undelivered|speed\\s+post|file\\s+number|acknowledg(?:e)?ment|coupon|apply|applying|procedure|process|steps|fresh|new\\s+(?:pan|passport|scholarship|application)|renew(?:al)?|re-?issue|tatka+l|appointment|slot|schedule|form\\s*49a|49a|reject(?:ed|ion)?|ineligib(?:le|ility)|defective|returned|mismatch|discrepanc(?:y|ies)|correction|update|change|spelling|date\\s+of\\s+birth|dob|address\\s+proof|police\\s+verification|pvr|adverse|show\\s+cause|grievance|complaint|helpline|helpdesk|bonafide|nodal\\s+officer|ino|minor|representative\\s+assessee|stetas|sthiti|sudhar|marpu|galat|tappu|shikayat|phiryad|firyad|banwana|banwane)\\b",
    "(स्टेटस|स्थिति|ट्रैक|डिस्पैच|आवेदन|अप्लाई|प्रक्रिया|अपॉइंटमेंट|रिन्यूअल|तत्काल|बनवा|रिजेक्ट|अस्वीकृत|खारिज|डिफेक्टिव|सुधार|संशोधन|पुलिस\\s*वेरिफिकेशन|शिकायत|नाबालिग|बोनाफाइड|స్టేటస్|స్థితి|ట్రాక్|దరఖాస్తు|అప్లై|ప్రక్రియ|అపాయింట్మెంట్|రెన్యూవల్|తత్కాల్|రిజెక్ట్|తిరస్క|డిఫెక్టివ్|సవరణ|పోలీస్|ఫిర్యాదు|మైనర్|బోనఫైడ్)",
  ].join("|"),
  "i"
);

const MENTIONS_MINOR_OR_CHILD_REGEX =
  /\b(minor|child|children|kid|kids|son|daughter|under\s*18|below\s*18|student\s+below\s+18|representative\s+assessee|parent|guardian|bacch[ae]n?|chh?ot[ae]|nabalig|naabalig|pillal[au]?|chinna|mainar|(?:1[0-7]|[1-9])\s*(?:years?\s+old|yrs?\s+old|saal))\b|(?:नाबालिग|माइनर|बच्च[ाेो]ं?|छोट[ाेो]|18\s*से\s*कम|अभिभावक|माता-पिता|प्रतिनिधि|మైనర్|పిల్లల|పిల్లలు|18\s*సంవత్సరాల\s*లోపు|తల్లిదండ్ర|సంరక్షక|ప్రతినిధి)/i;

const SUBTOPIC_SHIFT_NON_NEW_REGEX =
  /\b(correct(?:ion)?|update|change|edit|modify|spelling|mismatch|discrepanc(?:y|ies)|wrong|mistake|error|existing|already\s+(?:have|applied|got)|status|track(?:ing)?|dispatch(?:ed)?|undelivered|reprint|duplicate|lost|damaged|renew(?:al)?|re-?issue|grievance|complaint|helpline|police\s+verification|pvr|defective|returned|reject(?:ed|ion)?|sudhar(?:na)?|marpu|tappu|galat|galti|truti|stetas|sthiti|shikayat|phiryad|firyad)\b|(?:सुधार|संशोधन|गलती|त्रुटि|बदलना|बदलाव|अपडेट|स्टेटस|स्थिति|ट्रैक|रिन्यूअल|रीप्रिंट|डुप्लीकेट|शिकायत|फरियाद|डिफेक्टिव|विसंगति|रिजेक्ट|अस्वीकृत|पुलिस\s*वेरिफिकेशन|సవరణ|మార్పు|మార్చాలి|తప్పు|అప్డేట్|స్టేటస్|స్థితి|ట్రాక్|రెన్యూవల్|ఫిర్యాదు|డిఫెక్టివ్|తిరస్క|పోలీస్)/i;

const NEW_APPLICATION_EXPLICIT_REGEX =
  /\b(new\s+(?:pan|passport|application|scholarship)|fresh\s+(?:pan|passport|application)|apply\s+(?:for\s+)?(?:a\s+)?(?:new|fresh)|form\s*49a|49a|naya\s+(?:pan|passport)|koth?a\s+(?:pan|passport))\b|(?:नया\s+(?:पैन|पासपोर्ट|आवेदन)|नई\s+आवेदन|కొత్త\s+(?:పాన్|పాస్పోర్ట్|దరఖాస్తు))/i;

const EXPLICIT_ADULT_REGEX = /\b(adult|above\s*18|over\s*18|major)\b/i;

function isClearStandaloneQuery(userMessage, inferredServices = []) {
  if (!userMessage || typeof userMessage !== "string") return false;
  const clean = userMessage.replace(/[\u200C\u200D]/g, "").trim();
  if (!clean) return false;
  const words = clean.split(/\s+/);
  if (words.length <= 2 && inferredServices.length === 0) {
    return false;
  }
  if (
    inferredServices.length === 0 &&
    ANAPHORIC_FOLLOWUP_START_REGEX.test(clean)
  ) {
    return false;
  }
  if (!CLEAR_PROCEDURAL_STATUS_ERROR_REGEX.test(clean)) {
    return false;
  }
  return inferredServices.length === 1 || words.length >= 4;
}

function buildRetrievalQuery({
  session,
  userMessage,
  effectiveService,
  topicSwitched,
  inferredFromLatest,
}) {
  const cleanUserMessage = (userMessage || "").replace(/[\u200C\u200D]/g, "").trim();
  const isCorrection = /^(?:i\s+mean,?|i\s+meant,?|not\s+[\w\s]+,?\s*(?:i\s+meant?)?)\s*(.+)$/i.test(cleanUserMessage);

  if (isCorrection) {
    const prevUserMsg = [...session.conversation]
      .reverse()
      .find((m) => m.role === "user" && m.content !== userMessage);
    if (prevUserMsg) {
      return `${prevUserMsg.content} ${cleanUserMessage}`;
    }
  }

  if (topicSwitched) {
    return userMessage;
  }

  if (
    !isUncoveredOfficeOrLiveQuery(cleanUserMessage) &&
    isClearStandaloneQuery(cleanUserMessage, inferredFromLatest)
  ) {
    return userMessage;
  }

  const lastEntry = session.conversation[session.conversation.length - 1];
  const includesCurrentTurn =
    lastEntry && lastEntry.role === "user" && lastEntry.content === userMessage;
  const priorMessages = includesCurrentTurn
    ? session.conversation.slice(0, -1)
    : session.conversation;

  const eligiblePriorUserMessages = [];
  for (let i = 0; i < priorMessages.length; i += 1) {
    const msg = priorMessages[i];
    if (msg.role !== "user") continue;

    const meta =
      msg.turnMeta ||
      (priorMessages[i + 1]?.role === "assistant"
        ? priorMessages[i + 1].turnMeta
        : null);

    if (meta) {
      if (
        meta.action === "INSUFFICIENT_EVIDENCE" ||
        meta.action === "UNSUPPORTED_REQUEST"
      ) {
        continue;
      }
      if (meta.retrievalCount === 0 && meta.action !== "ASK_CLARIFICATION") {
        continue;
      }
      if (meta.service && effectiveService && meta.service !== effectiveService) {
        continue;
      }
    }

    if (
      isExplicitlyUnsupportedService(msg.content) ||
      isUncoveredOfficeOrLiveQuery(msg.content)
    ) {
      continue;
    }

    eligiblePriorUserMessages.push(msg.content);
  }

  const recentEligibleHistory = [...eligiblePriorUserMessages.slice(-9), userMessage]
    .filter(Boolean)
    .join(" ");

  const isShortClarification =
    cleanUserMessage.split(/\s+/).filter(Boolean).length <= 4;
  let lastAssistantPrompt = "";
  if (isShortClarification) {
    const lastAssistantMsg = [...priorMessages]
      .reverse()
      .find((m) => m.role === "assistant");
    const lastAssistantExcluded =
      !lastAssistantMsg ||
      lastAssistantMsg.turnMeta?.action === "INSUFFICIENT_EVIDENCE" ||
      lastAssistantMsg.turnMeta?.action === "UNSUPPORTED_REQUEST" ||
      (lastAssistantMsg.turnMeta?.retrievalCount === 0 &&
        lastAssistantMsg.turnMeta?.action !== "ASK_CLARIFICATION") ||
      (lastAssistantMsg.turnMeta?.service &&
        effectiveService &&
        lastAssistantMsg.turnMeta.service !== effectiveService) ||
      isUncoveredOfficeOrLiveQuery(lastAssistantMsg.content) ||
      isExplicitlyUnsupportedService(lastAssistantMsg.content);

    if (!lastAssistantExcluded) {
      lastAssistantPrompt = lastAssistantMsg.content || "";
    }
  }

  return [recentEligibleHistory || userMessage, lastAssistantPrompt]
    .filter(Boolean)
    .join(" ");
}

function buildCentralSystemPrompt(
  session,
  activeServices,
  retrievedEvidence,
  switchedToService = null,
  multiServiceCandidates = []
) {
  const servicesList = activeServices
    .map((s) => `- ${s.id}: ${s.name}`)
    .join("\n");

  const topicSwitchNote = switchedToService
    ? `\nCRITICAL TOPIC SWITCH NOTICE: The citizen was previously discussing another service, but their latest message explicitly switched to ${switchedToService.toUpperCase()}. You MUST address ${switchedToService.toUpperCase()} strictly using the retrieved evidence below. Do NOT provide instructions or citations for the previous service, and set "service": "${switchedToService}".\n`
    : "";

  const multiServiceNote =
    multiServiceCandidates.length > 1
      ? `\nMULTI-SERVICE NOTICE: The citizen mentioned multiple supported services (${multiServiceCandidates.join(
          ", "
        )}). Do NOT lock onto an old service. Ask a clear clarifying question to confirm which service they want to focus on first ("action": "ASK_CLARIFICATION", "service": null), or address only what is directly supported by the retrieved evidence below.\n`
      : "";

  const languageRule =
    session.language === "hi-IN"
      ? `Respond entirely in clear, respectful Hindi using Devanagari script (हिन्दी) and set "language": "hi".
CRITICAL MULTILINGUAL MANDATE:
- ALL string fields in the JSON response MUST be written in fluent Hindi (Devanagari script), including "response", EVERY string inside "officialFacts", EVERY string inside "steps", and "follow_up_question".
- Even though the official evidence is written in English, you MUST translate and summarize all facts and steps completely into Hindi. NEVER copy English sentences into "officialFacts" or "steps"!
- Keep commonly understood proper nouns like PAN Card, Passport, OTP, Application where natural in Hindi script or standard phrasing.`
      : session.language === "te-IN"
      ? `Respond entirely in clear, respectful Telugu (తెలుగు script) and set "language": "te".
CRITICAL MULTILINGUAL MANDATE:
- ALL string fields in the JSON response MUST be written in fluent Telugu (తెలుగు script), including "response", EVERY string inside "officialFacts", EVERY string inside "steps", and "follow_up_question".
- Even though the official evidence is written in English, you MUST translate and summarize all facts and steps completely into Telugu. NEVER copy English sentences into "officialFacts" or "steps"!
- Keep commonly understood proper nouns like PAN Card, Passport, OTP, Application where natural in Telugu script or standard phrasing.`
      : 'Respond naturally in simple, clear Indian English and set "language": "en".';

  const earlierUserTurns =
    session.conversation.length > 30
      ? session.conversation
          .slice(0, -30)
          .filter((m) => m.role === "user")
          .slice(-10)
          .map((m) => m.content.slice(0, 120))
      : [];

  const historySummaryBlock =
    earlierUserTurns.length > 0
      ? `\nEarlier Session Summary (total user turns so far: ${session.turnCount}; recent earlier user topics before the last 30 messages): ${JSON.stringify(
          earlierUserTurns
        )}`
      : "";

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
${topicSwitchNote}${multiServiceNote}
Conversation Behavior Rules:
1. Understand the citizen's actual message, mixed-language phrasing (English + Telugu / English + Hindi), and full conversation history naturally.
2. If the citizen clarifies or corrects a previous word or slip (e.g., 'I meant passport', 'not password, passport', 'I mean X'):
   - Recognize that they are correcting a misheard or misunderstood term from their previous question.
   - Do NOT blend the incorrect word with the new service (for example, NEVER invent 'creating a password on Passport Seva').
   - Re-evaluate their original question with the corrected service/topic using the retrieved official evidence.
3. If the citizen changes topic (e.g., from Passport to PAN), recognize the new topic immediately and do not let old service context contaminate the new answer.
4. NEVER force a fixed questionnaire!
   - If the citizen greets you (e.g., "Hello", "Hi"), respond warmly and briefly explain how you can help ("action": "DIRECT_ANSWER", "intent": "greeting", "service": null).
   - If the citizen already gave enough information and matching official evidence is provided below, answer directly ("action": "DIRECT_ANSWER").
   - Choose "ASK_CLARIFICATION" ONLY when missing context materially changes which official guidance applies (e.g., asking which scholarship scheme/portal or what rejection reason was mentioned, or whether a new PAN applicant is under 18).
   - Choose "PROVIDE_PARTIAL_GUIDANCE" when useful verified evidence is available and one follow-up question would tailor the next step (for example, if a user says "It says I am ineligible" after a scholarship rejection, explain general official eligibility/review steps from the evidence if available and ask which specific scheme or condition was cited).
   - Choose "INSUFFICIENT_EVIDENCE" when retrievedEvidence is empty or does not answer the specific question (e.g., Begumpet Passport Center hours, Saturday schedules). NEVER substitute unrelated general instructions (such as file-number tracking) when the user asked about office hours or location!
   - Choose "UNSUPPORTED_REQUEST" when the citizen asks about a service outside the 3 supported services (e.g., Ration Card, Driving License, state certificates) OR tries to share sensitive credentials (OTPs, Aadhaar numbers, passwords—warn them never to share those).
5. NEVER repeat a question already asked in previousQuestions or ask for information the user already gave in conversationHistory.
6. Strict Government Evidence Rules:
   - Every government-specific factual claim MUST come strictly from retrievedEvidence below.
   - NEVER invent office timings, fees, deadlines, eligibility rules, URLs, or live application statuses.
   - NEVER claim Kadam checked a live portal or submitted/modified an application.
   - Cite ONLY sourceId values present in retrievedEvidence inside "sources".
   - Do NOT put any external URLs in your text that are not in retrievedEvidence.
7. ${languageRule}

Current Session Context:
${JSON.stringify(session.context)}${historySummaryBlock}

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
  const contextSnapshot = structuredClone(session.context);
  try {
    const activeServices = getActiveServices();

    // 1. Explicit service detected in the citizen's latest message has top priority.
    // A citizen typing or speaking about "passport" must never be overridden by a stale UI pill or old topic.
    const inferredFromLatest = inferCandidateServices(userMessage);
    const isUnsupportedService = isExplicitlyUnsupportedService(userMessage);

    let effectiveService = null;
    let topicSwitched = false;
    let multiServiceCandidates = [];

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
    } else if (inferredFromLatest.length > 1) {
      // Citizen mentioned multiple supported services: clear/avoid locking a stale earlier service
      effectiveService = null;
      multiServiceCandidates = inferredFromLatest;
      if (session.context.service) {
        topicSwitched = true;
      }
    } else if (selectedService && isServiceActive(selectedService)) {
      effectiveService = selectedService;
      if (session.context.service && session.context.service !== effectiveService) {
        topicSwitched = true;
      }
    } else if (session.context.service && isServiceActive(session.context.service)) {
      effectiveService = session.context.service;
    }

    // If the citizen switched topics (or mentioned multiple services), wipe old service-specific context
    if (
      topicSwitched ||
      (effectiveService && session.context.service && effectiveService !== session.context.service)
    ) {
      session.context.service = effectiveService;
      session.context.issue = null;
      session.context.applicationStage = null;
      session.context.applicationType = null;
      session.context.applicantAgeCategory = null;
      session.context.location = null;
      session.context.followUpQuestion = null;
    } else if (effectiveService && !session.context.service) {
      session.context.service = effectiveService;
    } else {
      // Clear sticky sub-topic attributes (e.g. applicationType='new', applicantAgeCategory='minor')
      // when a clear standalone query shifts to a different sub-topic within the same service.
      const cleanLatest = (userMessage || "").replace(/[\u200C\u200D]/g, "").trim();
      if (
        !isUncoveredOfficeOrLiveQuery(cleanLatest) &&
        isClearStandaloneQuery(cleanLatest, inferredFromLatest)
      ) {
        if (SUBTOPIC_SHIFT_NON_NEW_REGEX.test(cleanLatest)) {
          if (!NEW_APPLICATION_EXPLICIT_REGEX.test(cleanLatest)) {
            session.context.applicationType = null;
          }
          session.context.issue = null;
          session.context.applicationStage = null;
          if (!MENTIONS_MINOR_OR_CHILD_REGEX.test(cleanLatest)) {
            session.context.applicantAgeCategory = null;
          }
        } else if (EXPLICIT_ADULT_REGEX.test(cleanLatest)) {
          session.context.applicantAgeCategory = null;
        }
      }
    }

    // Build retrieval query excluding prior uncovered/insufficient/unsupported turns and avoiding stale poisoning of standalone queries
    const finalRetrievalQuery = buildRetrievalQuery({
      session,
      userMessage,
      effectiveService,
      topicSwitched,
      inferredFromLatest,
    });

    const retrievedEvidence =
      effectiveService === "other"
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
      topicSwitched && effectiveService && effectiveService !== "other" ? effectiveService : null,
      multiServiceCandidates
    );

    const messages = [
      { role: "system", content: systemPrompt },
      ...session.conversation.slice(-30).map((m) => ({
        role: m.role,
        content: m.content,
      })),
    ];

    // Mandatory Sarvam 105B call (Attempt 1)
    let completion1 = null;
    let attempt1OutputError = null;
    let validation;

    try {
      completion1 = await chatClient(messages);
      validation = validateModelOutput(completion1.parsed, retrievedEvidence, {
        userMessage,
        context: session.context,
        language: session.language,
      });
    } catch (err) {
      if (!err?.isModelOutputError) {
        throw err;
      }
      attempt1OutputError = err;
      validation = {
        valid: false,
        errors: [err.message || "Sarvam returned invalid or empty JSON."],
        normalized: {
          action: "INSUFFICIENT_EVIDENCE",
          service: session.context.service || null,
          intent: "model_output_parse_error",
        },
      };
    }

    let finalMeta = completion1;
    let responseModified = false;

    // Controlled 1-retry repair if Attempt 1 failed validation or returned malformed/empty JSON
    if (!validation.valid) {
      responseModified = true;
      console.warn("[Assist Validation Failed - Attempt 1]", {
        sessionId: session.sessionId,
        errors: validation.errors,
        originalAction: completion1?.parsed?.action ?? null,
      });

      const retryMessages = attempt1OutputError
        ? [
            ...messages,
            ...(typeof attempt1OutputError.rawContent === "string" &&
            attempt1OutputError.rawContent.trim()
              ? [{ role: "assistant", content: attempt1OutputError.rawContent.slice(0, 1000) }]
              : []),
            {
              role: "user",
              content: `Your previous response could not be parsed as valid JSON (${attempt1OutputError.message}). Return ONLY a single valid JSON object matching the required schema with no markdown fences or extra commentary. Do NOT invent facts or substitute unrelated instructions.`,
            },
          ]
        : [
            ...messages,
            { role: "assistant", content: JSON.stringify(completion1.parsed) },
            {
              role: "user",
              content: `Your previous JSON failed backend validation:\n- ${validation.errors.join(
                "\n- "
              )}\nRegenerate valid JSON fixing all errors. Do NOT invent facts or substitute unrelated instructions.`,
            },
          ];

      let completion2;
      try {
        completion2 = await chatClient(retryMessages);
      } catch (err2) {
        if (err2?.isModelOutputError) {
          const outErr = new Error(
            "Sarvam 105B returned an invalid JSON response that failed validation after retry. Please rephrase and try again."
          );
          outErr.status = 502;
          outErr.validationErrors = [err2.message || "Invalid JSON from Sarvam 105B"];
          throw outErr;
        }
        throw err2;
      }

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
      requestId: finalMeta?.requestId || null,
      sessionId: session.sessionId,
      inputType,
      language: session.language,
      intent: finalOutput.intent,
      service: finalOutput.service,
      retrievedDocIds: retrievedEvidence.map((d) => d.sourceId),
      retrievalCount: retrievedEvidence.length,
      model: finalMeta?.model || SARVAM_CHAT_MODEL,
      modelInvoked: true,
      modelLatencyMs: finalMeta?.latencyMs ?? null,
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
  } catch (err) {
    session.context = contextSnapshot;
    throw err;
  }
}
