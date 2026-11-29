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

const LIVE_ACCESS_CLAIM_REGEX = new RegExp(
  [
    // English: checked status / declared live status (excluding conditional clauses) / submitted or modified application
    "\\bi\\s+(?:have\\s+|just\\s+)?(?:checked|verified|looked\\s*up)\\s+your\\s+(?:live\\s+|current\\s+)?(?:application(?:\\s+status)?|status|record)\\b",
    "(?<!\\b(?:if|whether|when|once|until|unless|where|case)\\s+)\\byour\\s+(?:application|passport|pan|scholarship)\\s+(?:is|was|has\\s+been)\\s+(?:currently\\s+|now\\s+|already\\s+)?(?:approved|rejected|dispatched|printed)(?:\\s+(?:in|on)\\s+the\\s+(?:government\\s+)?portal)?\\b",
    "\\bi\\s+(?:have\\s+)?(?:submitted|updated|corrected|modified|approved)\\s+your\\s+(?:application|form|details)\\b",
    // Hindi (Devanagari)
    "मैंने\\s+(?:आपकी|आपका|आपके)\\s+(?:लाइव\\s+|वर्तमान\\s+)?(?:आवेदन(?:\\s+(?:स्थिति|स्टेटस))?|एप्लिकेशन(?:\\s+स्टेटस)?|स्टेटस|स्थिति)(?:\\s+(?:की|को))?\\s+(?:जांच|चेक)\\s+(?:कर\\s+(?:ली|लिया)(?:\\s+है)?|की(?:\\s+है)?|किया(?:\\s+है)?)",
    "(?<!(?:यदि|अगर|जब)\\s+)(?:पोर्टल\\s+(?:पर|में)\\s+)?(?:आपका|आपकी)\\s+(?:आवेदन|एप्लिकेशन|पासपोर्ट|पैन|स्कॉलरशिप)\\s+(?:अभी\\s+|वर्तमान\\s+में\\s+)?(?:स्वीकृत|मंजूर|अप्रूव|रिजेक्ट|अस्वीकृत|खारिज|डिस्पैच)\\s+(?:हो\\s+गया(?:\\s+है)?|हुआ(?:\\s+है)?|कर\\s+दिया\\s+गया(?:\\s+है)?|है)",
    "मैंने\\s+आपका\\s+आवेदन\\s+(?:सबमिट|जमा|अपडेट|सही)\\s+कर\\s+दिया(?:\\s+है)?",
    "सरकारी\\s+पोर्टल\\s+(?:से|पर)\\s+(?:लाइव\\s+)?(?:आवेदन\\s+)?(?:स्टेटस|स्थिति)\\s+चेक\\s+(?:कर\\s+लिया|किया)(?:\\s+है)?",
    // Hinglish (Romanized Hindi)
    "\\bmaine\\s+(?:aapka|aapki|tumhara|tumhari)\\s+(?:live\\s+)?(?:application(?:\\s+status)?|status)\\s+(?:check|jaanch)\\s+(?:kar\\s+liya|kiya)(?:\\s+hai)?\\b",
    "(?<!\\b(?:agar|yadi|jab|if)\\s+)\\b(?:aapka|aapki)\\s+(?:application|pan|passport|scholarship)\\s+(?:portal\\s+(?:par|pe)\\s+|abhi\\s+)*(?:approve|reject|dispatch)\\s+(?:ho\\s+gaya(?:\\s+hai)?|hua(?:\\s+hai)?|hai)\\b",
    "\\bmaine\\s+(?:aapka|aapki)\\s+application\\s+(?:submit|update|correct)\\s+kar\\s+diya(?:\\s+hai)?\\b",
    // Telugu (Script, tested on ZWNJ/ZWJ-stripped text)
    "నేను\\s+మీ\\s+(?:లైవ్\\s+|ప్రస్తుత\\s+)?(?:దరఖాస్తు(?:\\s+(?:స్థితిని|స్టేటస్(?:\\s*ను)?))?|అప్లికేషన్(?:\\s+(?:స్థితిని|స్టేటస్(?:\\s*ను)?))?|స్థితిని|స్టేటస్(?:\\s*ను)?)\\s+(?:తనిఖీ|చెక్)\\s+చేశాను",
    "(?<!(?:ఒకవేళ|మీ\\s+దరఖాస్తు\\s+గనుక)\\s+)(?:పోర్టల్‌లో\\s+)?మీ\\s+(?:దరఖాస్తు|అప్లికేషన్|పాస్పోర్ట్|పాన్|స్కాలర్షిప్)\\s+(?:ప్రస్తుతం\\s+|ఇప్పుడు\\s+)?(?:ఆమోదించబడింది|అప్రూవ్\\s+(?:అయింది|చేయబడింది)|తిరస్కరించబడింది|రిజెక్ట్\\s+(?:అయింది|చేయబడింది)|డిస్పాచ్\\s+(?:అయింది|చేయబడింది))",
    "నేను\\s+మీ\\s+(?:దరఖాస్తును|అప్లికేషన్ను)\\s+(?:సబ్మిట్|అప్డేట్|సవరణ)\\s+చేశాను",
    "ప్రభుత్వ\\s+పోర్టల్‌లో\\s+(?:లైవ్\\s+)?(?:దరఖాస్తు\\s+)?స్టేటస్\\s+(?:చూశాను|చెక్\\s+చేశాను)",
    // Tenglish (Romanized Telugu)
    "\\bnenu\\s+mee\\s+(?:live\\s+)?(?:application(?:\\s+status)?|status)\\s+check\\s+chesanu\\b",
    "(?<!\\b(?:okavela|if)\\s+)\\bmee\\s+(?:application|pan|passport|scholarship)\\s+(?:portal\\s+lo\\s+|ippudu\\s+)*(?:approve|reject|dispatch)\\s+(?:ayindi|ayyindi|aindi|chesaru)\\b",
    "\\bnenu\\s+mee\\s+application\\s+(?:submit|update)\\s+chesanu\\b",
  ].join("|"),
  "i"
);

const URL_REGEX = /https?:\/\/[^\s"'<>)]+/gi;
const CONTENT_DOMAIN_REGEX =
  /\b(?:[a-z0-9-]+\.)+(?:gov\.in|nic\.in|proteantech\.in|utiitsl\.com)(?:\/[^\s"'<>).,;:\]]*)?/gi;

const SERVICE_DOMAINS = {
  nsp: "scholarships.gov.in",
  pan: "incometaxindia.gov.in",
  passport: "passportindia.gov.in",
};

const HOURS_OR_LOCATION_QUERY_REGEX = new RegExp(
  [
    "\\b(?:timings?|opening\\s+hours?|closing\\s+hours?|working\\s+hours?|office\\s+hours?|saturday|sunday|open\\s+on|(?:centre|center|office|psk|popsk|rpo|branch|kendra)\\s+(?:address|location|timings?)|where\\s+is\\s+[\\w\\s]{0,30}\\b(?:center|centre|office|psk|popsk|rpo|branch|kendra)\\b|begumpet|ameerpet|kukatpally|tolichowki|kitne\\s+baje|kab\\s+(?:khulta|band|khulega|open\\s+hota)|khulne\\s+ka\\s+(?:time|samay)|office\\s+ka\\s+time|shanivar|ravivar|address\\s+kya\\s+hai|kendra\\s+ka\\s+pata|enni\\s+gantalaku|ep+udu\\s+(?:open|close|terustaru|moostaru)|office\\s+timings|pani\\s+velalu|shanivaram|aadivaram|(?:center|centre|office|psk|popsk|rpo|branch|kendra|kendram)(?:\\s+(?:ka|ke|ki|lo|mein))?[^?!.\\n]{0,25}\\b(?:kahan\\s+(?:hai|par\\s+hai|sthit)|ekkada\\s+(?:undi|untundi)|address\\s+ekkada))\\b",
    "किस\\s*समय|कितने\\s*बजे|कब\\s*खुलता|कब\\s*बंद|खुलने\\s*का\\s*समय|बंद\\s*होने\\s*का\\s*समय|कार्यालय\\s*समय|दफ्तर\\s*का\\s*समय|शनिवार|रविवार|(?:केंद्र|केन्द्र|सेंटर|कार्यालय|ऑफिस|दफ्तर|ब्रांच|शाखा|पी\\s*एस\\s*के|psk|popsk|rpo)(?:\\s*(?:का|के|की|में))?[^?!.\\n]{0,25}(?:पता|लोकेशन|एड्रेस|कहाँ\\s*(?:स्थित|है)|किधर)|पता\\s*क्या\\s*है|बेगमपेट|अमीरपेट",
    "ఎప్పుడు\\s*తెరుస్తారు|ఎప్పుడు\\s*మూస్తారు|ఎన్ని\\s*గంటలకు|ఏ\\s*సమయానికి|(?:తెరిచే|మూసే|పని|ఆఫీస్|కార్యాలయం|కేంద్రం)\\s*సమయం|సమయాలు|టైమింగ్స్|పని\\s*వేళలు|శనివారం|ఆదివారం|(?:కేంద్రం|సెంటర్|ఆఫీస్|కార్యాలయం|బ్రాంచ్|పీ\\s*ఎస్\\s*కే|పీఎస్కే|psk|popsk|rpo)(?:\\s*(?:యొక్క|కి|లో))?[^?!.\\n]{0,25}(?:చిరునామా|అడ్రస్|లొకేషన్|ఎక్కడ(?:\\s*ఉంది)?)|బేగంపేట్|అమీర్పేట్|కూకట్పల్లి",
  ].join("|"),
  "i"
);

const TRACKING_SUBSTITUTION_REGEX =
  /(\b(?:15[- ]digit\s+file\s+number|track\s+application\s+status|raise\s+a\s+grievance|grievance\s+status|police\s+verification|application\s+status\s+track\s+kare[nm]?|shikayat\s+darj|application\s+status\s+track\s+cheyandi|firyadu)\b|15[- ]?(?:अंकीय|अंकों\s*का|digit)\s*(?:फाइल|फ़ाइल)\s*(?:नंबर|संख्या)|आवेदन\s*(?:की\s*)?(?:स्थिति|स्टेटस)\s*(?:ट्रैक|चेक)\s*करें|शिकायत\s*दर्ज\s*करें|पुलिस\s*वेरिफिकेशन|पुलिस\s*सत्यापन|15[- ]?(?:అంకెల|డిజిట్)\s*ఫైల్\s*నంబర్|దరఖాస్తు\s*(?:స్థితిని|స్టేటస్‌ను?)\s*ట్రాక్\s*చేయండి|ఫిర్యాదు\s*నమోదు\s*చేయండి|పోలీస్\s*వెరిఫికేషన్|పోలీసు\s*పరిశీలన)/i;

function parseNormalizedUrlEntry(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  const cleaned = rawUrl.trim().replace(/[.,;:)\]]+$/, "").replace(/\/+$/, "");
  if (!cleaned) return null;
  const withScheme = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    const hostNoWww = parsed.hostname.toLowerCase().replace(/^www\./, "");
    const pathAndQuery = (parsed.pathname.replace(/\/+$/, "") + parsed.search).toLowerCase();
    return {
      protocol: parsed.protocol.toLowerCase(),
      hostNoWww,
      path: pathAndQuery,
    };
  } catch {
    return null;
  }
}

function buildAllowedUrlEntries(retrievedSources) {
  const entries = [];
  const seen = new Set();

  const addEntry = (rawUrl) => {
    const entry = parseNormalizedUrlEntry(rawUrl);
    if (!entry) return;
    const key = `${entry.protocol}|${entry.hostNoWww}|${entry.path}`;
    if (!seen.has(key)) {
      seen.add(key);
      entries.push(entry);
    }
  };

  for (const source of retrievedSources) {
    if (source?.officialUrl) {
      addEntry(source.officialUrl);
    }
    if (typeof source?.content === "string" && source.content) {
      const explicitUrls = source.content.match(URL_REGEX) || [];
      for (const u of explicitUrls) addEntry(u);

      const contentDomains = source.content.match(CONTENT_DOMAIN_REGEX) || [];
      for (const d of contentDomains) addEntry(d);
    }
  }

  return entries;
}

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
  const allowedUrlEntries = buildAllowedUrlEntries(retrievedSources);

  let action =
    typeof raw?.action === "string" && VALID_ACTIONS.has(raw.action)
      ? raw.action
      : null;

  if (!action) {
    errors.push("Invalid or missing 'action' field.");
    action = "INSUFFICIENT_EVIDENCE";
  }

  // 1. Validate source IDs strictly against retrieved evidence (needed before service fallback check)
  const rawSources = Array.isArray(raw?.sources) ? raw.sources : [];
  const verifiedSourceIds = [...new Set(rawSources.filter((id) => validSourceIds.has(id)))];

  const intent =
    typeof raw?.intent === "string" && raw.intent.trim()
      ? raw.intent.trim()
      : context.intent || "general";

  const preserveExplicitNullService =
    raw?.service === null &&
    verifiedSourceIds.length === 0 &&
    (action === "ASK_CLARIFICATION" ||
      action === "INSUFFICIENT_EVIDENCE" ||
      action === "UNSUPPORTED_REQUEST" ||
      intent === "greeting" ||
      intent === "general_help");

  const service =
    typeof raw?.service === "string" && raw.service.trim()
      ? raw.service.trim().toLowerCase()
      : preserveExplicitNullService
      ? null
      : context.service || null;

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

  const isGreetingOrMeta = intent === "greeting" || intent === "general_help" || service === null;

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

  // 4. Reject arbitrary unverified URLs in response text (including follow_up_question)
  const combinedText = [
    responseText,
    ...officialFacts,
    ...steps,
    ...limitations,
    followUpQuestion,
  ]
    .filter(Boolean)
    .join(" ");
  const cleanCombinedText = combinedText.replace(/[\u200C\u200D]/g, "");
  const foundUrls = combinedText.match(URL_REGEX) || [];
  for (const url of foundUrls) {
    const candidate = parseNormalizedUrlEntry(url);
    const isAllowed =
      candidate !== null &&
      allowedUrlEntries.some(
        (allowed) =>
          candidate.protocol === allowed.protocol &&
          candidate.hostNoWww === allowed.hostNoWww &&
          candidate.path === allowed.path
      );
    if (!isAllowed) {
      errors.push(`Unverified URL in response: ${url}`);
    }
  }

  // 5. Reject fabricated live portal access or submission claims
  if (LIVE_ACCESS_CLAIM_REGEX.test(cleanCombinedText)) {
    errors.push("Response appears to claim live portal access or application submission.");
  }

  // 6. Relevance check: reject substituting status-tracking instructions for centre timings/location
  const cleanUserMessage = (userMessage || "").replace(/[\u200C\u200D]/g, "");
  const isTimingsOrLocationQuestion =
    HOURS_OR_LOCATION_QUERY_REGEX.test(cleanUserMessage) ||
    intent === "office_hours" ||
    intent === "centre_location";

  if (
    isTimingsOrLocationQuestion &&
    retrievedSources.length === 0 &&
    TRACKING_SUBSTITUTION_REGEX.test(cleanCombinedText)
  ) {
    errors.push(
      "Irrelevant answer: user asked about centre timings/location, but response gave file-number tracking or grievance instructions."
    );
  }

  // 7. Context consistency: minor PAN must address minor / Representative Assessee
  const isNonMinorSubTopicQuery =
    /\b(correct(?:ion)?|update|change|edit|modify|spelling|mismatch|discrepanc(?:y|ies)|wrong|mistake|error|existing|status|track(?:ing)?|reprint|duplicate|lost|damaged|grievance|complaint|sudhar(?:na)?|marpu|tappu|galat|galti|stetas|sthiti|shikayat)\b|(?:सुधार|संशोधन|गलती|त्रुटि|बदलना|बदलाव|अपडेट|स्टेटस|स्थिति|ट्रैक|रीप्रिंट|डुप्लीकेट|शिकायत|సవరణ|మార్పు|మార్చాలి|తప్పు|అప్డేట్|స్టేటస్|స్థితి|ట్రాక్|ఫిర్యాదు)/i.test(
      cleanUserMessage
    ) &&
    !/\b(minor|child|children|kid|kids|under\s*18|below\s*18|representative\s+assessee|parent|guardian|bacch[ae]n?|chh?ot[ae]|nabalig|naabalig|pillal[au]?|mainar)\b|(?:नाबालिग|माइनर|बच्च[ाेो]ं?|छोट[ाेो]|18\s*से\s*कम|अभिभावक|माता-पिता|प्रतिनिधि|మైనర్|పిల్లల|పిల్లలు|18\s*సంవత్సరాల\s*లోపు|తల్లిదండ్ర|సంరక్షక|ప్రతినిధి)/i.test(
      cleanUserMessage
    );
  const effectiveAge =
    raw?.contextUpdates?.applicantAgeCategory ||
    (isNonMinorSubTopicQuery ? null : context?.applicantAgeCategory);
  if (
    (action === "DIRECT_ANSWER" || action === "PROVIDE_PARTIAL_GUIDANCE") &&
    effectiveAge === "minor" &&
    service === "pan"
  ) {
    const mentionsMinor =
      /(minor|under\s*18|representative\s*assessee|parent|guardian|మైనర్|18|ప్రతినిధి|తల్లిదండ్ర|సంరక్షక|नाबालिग|माइनर|अभिभावक|माता-पिता|प्रतिनिधि)/i.test(
        cleanCombinedText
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

  // Prevent untranslated English facts or steps from leaking into Indic turns
  const isHindiTurn = language === "hi-IN" || raw?.language === "hi";
  const isTeluguTurn = language === "te-IN" || raw?.language === "te";

  const sanitizedFacts = officialFacts.filter((fact) => {
    if (typeof fact !== "string" || !fact.trim()) return false;
    if (isHindiTurn && !/[\u0900-\u097F]/.test(fact)) {
      return false;
    }
    if (isTeluguTurn && !/[\u0C00-\u0C7F]/.test(fact)) {
      return false;
    }
    return true;
  });

  const sanitizedSteps = steps.filter((step) => {
    if (typeof step !== "string" || !step.trim()) return false;
    if (isHindiTurn && !/[\u0900-\u097F]/.test(step)) {
      return false;
    }
    if (isTeluguTurn && !/[\u0C00-\u0C7F]/.test(step)) {
      return false;
    }
    return true;
  });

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
      officialFacts: sanitizedFacts,
      response: responseText,
      steps: sanitizedSteps,
      follow_up_question: followUpQuestion,
      sources: verifiedSourceIds,
      limitations,
    },
  };
}
