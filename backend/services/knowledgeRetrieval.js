import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const KNOWLEDGE_DIR = join(__dirname, "../knowledge");
const CATALOG_PATH = join(KNOWLEDGE_DIR, "service-catalog.json");

const STOP_WORDS = new Set([
  "a", "an", "the", "is", "are", "was", "were", "my", "i", "me", "to", "for",
  "of", "in", "on", "at", "and", "or", "with", "what", "how", "why", "do",
  "does", "did", "can", "it", "this", "that", "from", "have", "has", "been",
  "about", "please", "tell", "help", "application", "government", "service",
  "should", "could", "would", "there", "here", "any", "get", "know", "want"
]);

const SYNONYM_MAP = {
  stuck: ["pending", "delay", "delayed", "institute", "police", "verification"],
  arrived: ["pending", "dispatched", "received", "status"],
  received: ["dispatched", "status", "pending", "undelivered"],
  institute: ["ino", "nodal", "verification", "pending"],
  college: ["institute", "ino", "bonafide", "nodal"],
  school: ["institute", "ino", "bonafide", "nodal"],
  minor: ["representative", "assessee", "parent", "guardian", "under", "49a"],
  child: ["minor", "representative", "assessee", "parent", "guardian"],
  young: ["minor", "representative", "assessee", "parent"],
  kid: ["minor", "representative", "assessee", "parent"],
  under18: ["minor", "representative", "assessee", "parent", "guardian"],
  apply: ["procedure", "fresh", "online", "appointment", "steps", "form"],
  applying: ["procedure", "fresh", "online", "appointment", "steps", "form"],
  fresh: ["procedure", "online", "appointment", "steps", "form49a"],
  mistake: ["discrepancy", "error", "mismatch", "defective", "correction"],
  wrong: ["discrepancy", "error", "mismatch", "defective", "correction"],
  spelling: ["discrepancy", "mismatch", "correction", "name"],
  blurred: ["illegible", "defective", "clear", "upload"],
  unclear: ["illegible", "defective", "clear", "upload"],
  ineligible: ["eligibility", "eligible", "rejected", "criteria", "guidelines"],
  eligible: ["eligibility", "criteria", "guidelines"],
  reject: ["rejected", "rejection", "reason", "grievance"],
  rejected: ["rejection", "reason", "grievance", "eligibility"],
  coupon: ["utiitsl", "tracking", "status"],
  acknowledgement: ["protean", "tracking", "status", "return"],
  police: ["verification", "pvr", "sho", "rpo"],
  complaint: ["grievance", "feedback", "srn", "helpline"],
};

const SPECIFIC_UNCOVERED_QUERY_REGEX =
  /\b(timings?|opening\s+hours?|working\s+hours?|office\s+hours?|saturday|sunday|holiday|closed|open\s+on|(centre|center|office|psk)\s+address|where\s+is\s+[\w\s]{0,30}\b(center|centre|office|psk)\b|begumpet|ameerpet|kukatpally|tolichowki)\b/i;

const UNSUPPORTED_CIVIC_SERVICES_ENGLISH =
  /\b(driving\s+licen[sc]e|driver'?s?\s+licen[sc]e|dl\b|rto\b|ration\s+card|voter\s+id|epic\s+card|birth\s+certificate|death\s+certificate|caste\s+certificate|income\s+certificate|domicile\s+certificate|property\s+tax|electricity\s+bill|water\s+bill|dharani|patta|epfo\b|provident\s+fund|\bpf\s+withdrawal\b|ayushman\s+bharat|pm\s*kisan|lpg\s+subsidy|gas\s+cylinder|uidai\b|aadhaar\s+(?:enrolment|update|correction|card|download))\b/i;

// Indic scripts (Telugu, Devanagari) do not use ASCII \b word boundaries
const UNSUPPORTED_CIVIC_SERVICES_INDIC =
  /(రైస్\s*కార్డు|రేషన్\s*కార్డు|డ్రైవింగ్\s*లైసెన్స్|ఆధార్\s*కార్డు|పీఎఫ్|ఓటర్\s*ఐడీ|జనన\s*ధృవీకరణ|మరణ\s*ధృవీకరణ|కులం\s*సర్టిఫికెట్|విద్యుత్\s*బిల్లు|ड्राइविंग\s*लाइसेंस|राशन\s*कार्ड|वोटर\s*आईडी|जन्म\s*प्रमाण\s*पत्र|मृत्यु\s*प्रमाण\s*पत्र|जाति\s*प्रमाण\s*पत्र|आय\s*प्रमाण\s*पत्र|बिजली\s*बिल|आधार\s*कार्ड|पीएफ|ईपीएफओ)/i;

export function isExplicitlyUnsupportedService(text) {
  if (!text || typeof text !== "string") return false;
  const cleanText = text.replace(/[\u200C\u200D]/g, "");
  const lower = cleanText.toLowerCase();
  const hasSupported =
    /(nsp|national\s+scholarship|scholarship|bonafide|ino|pan\b|49a|protean|utiitsl|passport|psk|rpo|పాన్|పాస్?పోర్|స్కాలర్|पैन|पासपोर्ट|स्कॉलरशिप)/i.test(
      lower
    );
  if (
    hasSupported &&
    !/(driving\s+licen|ration\s+card|voter\s+id|birth\s+certificate|రైస్|రేషన్|డ్రైవింగ్|राशन|ड्राइविंग)/i.test(
      lower
    )
  ) {
    return false;
  }
  return (
    UNSUPPORTED_CIVIC_SERVICES_ENGLISH.test(cleanText) ||
    UNSUPPORTED_CIVIC_SERVICES_INDIC.test(cleanText)
  );
}

export function getServiceCatalog() {
  return JSON.parse(readFileSync(CATALOG_PATH, "utf-8"));
}

export function getActiveServices() {
  return getServiceCatalog().filter((service) => service.status === "active");
}

export function isServiceActive(serviceId) {
  if (!serviceId) return false;
  return getActiveServices().some((service) => service.id === serviceId);
}

export function loadAllKnowledgeSources() {
  const docs = [];
  const entries = readdirSync(KNOWLEDGE_DIR);

  for (const entry of entries) {
    const fullPath = join(KNOWLEDGE_DIR, entry);
    if (!statSync(fullPath).isDirectory()) continue;

    const files = readdirSync(fullPath).filter((f) => f.endsWith(".json"));
    for (const file of files) {
      const parsed = JSON.parse(readFileSync(join(fullPath, file), "utf-8"));
      if (Array.isArray(parsed)) {
        docs.push(...parsed);
      } else if (parsed && typeof parsed === "object") {
        docs.push(parsed);
      }
    }
  }

  return docs;
}

function tokenizeAndExpand(text) {
  if (!text || typeof text !== "string") return { raw: [], expanded: [] };
  const cleanText = text.replace(/[\u200C\u200D]/g, "");
  const normalizedTeluguAndHindi = cleanText
    .replace(/డిఫెక్టివ్|సవరణ|తిరిగి|डिफेक्टिव|त्रुटिपूर्ण|खामी|सुधार/g, " defective returned correction ")
    .replace(/పెండింగ్|ఆలస్యం|पेंडिंग|लंबित|अटका/g, " pending delayed ")
    .replace(/తిరస్కరించ|రిజెక్ట్|తిరస్కరణ|रिजेक्ट|खारिज|अस्वीकृत/g, " rejected rejection ")
    .replace(/అనర్హత|ఇనెలిజిబుల్|अपात्र|इनएलिजिबल|पात्रता/g, " ineligible eligibility criteria ")
    .replace(/కారణం|తెలియదు|कारण/g, " reason ")
    .replace(/బోనఫైడ్|बोनाफाइड|సంస్థాన్|कॉलेज|स्कूल/g, " bonafide institute college ")
    .replace(/మైనర్|18\s*సంవత్సరాల\s*లోపు|नाबालिग|माइनर|18\s*से\s*कम/g, " minor under18 representative assessee ")
    .replace(/స్టేటస్|స్ఠితి|ట్రాక్|स्टेटस|स्थिति|ट्रैक/g, " status tracking ")
    .replace(/డిస్క్రిపెన్సీ|పేరు\s*సరిపోలలేదు|विसंगति|डिस्क्रिपेंसी|गलती/g, " discrepancy mismatch ")
    .replace(/పోలీస్\s*వెరిఫికేషన్|పోలీసు\s*పరిశీలన|पुलिस\s*वेरिफिकेशन|सत्यापन/g, " police verification pvr ")
    .replace(/పాస్?పోర్[ట్టు]*|पासपोर्ट/g, " passport ")
    .replace(/స్కాలర్|స్కాలర్‌షిప్|स्कॉलरशिप|छात्रवृत्ति/g, " scholarship nsp ")
    .replace(/పాన్|ప్యాన్|पैन/g, " pan ")
    .replace(/దరఖాస్తు|आवेदन|अप्लाई/g, " apply procedure fresh online ")
    .replace(/కొత్త|నయా|नया|ताजा/g, " new fresh ")
    .replace(/ఫీజు|చెల్లింపు|शुल्क|फीस|भुगतान/g, " fee payment challan online ")
    .replace(/అపాయింట్‌మెంట్|अपాయింట్మెంట్|अपॉइंटमेंट/g, " appointment slot ")
    .replace(/తప్పు|సరిచేయ|సవరణ|गलती|सुधार|संशोधन/g, " correction discrepancy mismatch change ");

  const raw = normalizedTeluguAndHindi
    .toLowerCase()
    .replace(/under\s+18/g, "under18 minor")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word));

  const expanded = new Set(raw);
  for (const token of raw) {
    const synonyms = SYNONYM_MAP[token];
    if (synonyms) {
      for (const syn of synonyms) expanded.add(syn);
    }
  }
  return { raw, expanded: [...expanded] };
}

export function inferCandidateServices(queryText) {
  const normalized = (queryText || "").replace(/[\u200C\u200D]/g, "");
  const lower = normalized.toLowerCase();
  const candidates = new Set();
  if (/(nsp|national\s+scholarship|scholarship|bonafide|ino|స్కాలర్|स्कॉलरशिप|छात्रवृत्ति)/i.test(lower)) {
    candidates.add("nsp");
  }
  if (/(pan\b|49a|protean|utiitsl|representative\s+assessee|discrepancy\s+letter|పాన్|ప్యాన్|पैन)/i.test(lower)) {
    candidates.add("pan");
  }
  if (/(passport|psk|rpo|police\s+verification|pvr|file\s+number|పాస్?పోర్|पासपोर्ट)/i.test(lower)) {
    candidates.add("passport");
  }
  return [...candidates];
}

export function retrieveSources({
  serviceId,
  jurisdiction,
  issueType,
  applicationType,
  applicantAgeCategory,
  location,
  requiresLocationSpecificEvidence,
  query,
} = {}) {
  const allSources = loadAllKnowledgeSources();
  const queryText = [query, location, applicationType, applicantAgeCategory]
    .filter(Boolean)
    .join(" ");

  const asksSpecificLocationOrHours =
    Boolean(requiresLocationSpecificEvidence) ||
    Boolean(location) ||
    SPECIFIC_UNCOVERED_QUERY_REGEX.test(query || "");

  let targetServices = [];
  if (serviceId) {
    if (!isServiceActive(serviceId)) return [];
    targetServices = [serviceId];
  } else {
    targetServices = inferCandidateServices(queryText);
    if (targetServices.length === 0) return [];
  }

  const serviceDocs = allSources.filter((source) => {
    if (!targetServices.includes(source.serviceId)) return false;
    const meta = getActiveServices().find((s) => s.id === source.serviceId);
    if (
      meta?.jurisdiction !== "central" &&
      jurisdiction &&
      source.jurisdiction !== jurisdiction
    ) {
      return false;
    }
    return true;
  });

  if (serviceDocs.length === 0) return [];

  const { raw: rawTokens, expanded: contextTokens } = tokenizeAndExpand(queryText);

  const scored = serviceDocs
    .map((source) => {
      const titleLower = (source.title || "").toLowerCase();
      const topicLower = (source.topic || "").toLowerCase();
      const sectionLower = (source.sourceSection || "").toLowerCase();
      const contentLower = (source.content || "").toLowerCase();
      const searchableAll = `${titleLower} ${topicLower} ${sectionLower} ${contentLower}`;

      if (location) {
        const locTokens = location
          .toLowerCase()
          .split(/[^a-z0-9]+/)
          .filter((t) => t.length > 2);
        const hasLocationMatch = locTokens.some((t) => searchableAll.includes(t));
        if (!hasLocationMatch) {
          return { source, score: 0, keywordHits: 0 };
        }
      }

      if (asksSpecificLocationOrHours) {
        const hasHoursOrLocation =
          /(timings|opening\s+hours|working\s+hours|begumpet|saturday|sunday|center\s+address)/i.test(
            searchableAll
          );
        if (!hasHoursOrLocation) {
          return { source, score: 0, keywordHits: 0 };
        }
      }

      let score = 0;
      let keywordHits = 0;

      if (issueType && source.issueTypes?.includes(issueType)) {
        score += 3;
      }

      if (
        applicantAgeCategory === "minor" &&
        (titleLower.includes("minor") || contentLower.includes("representative assessee"))
      ) {
        score += 8;
        keywordHits += 1;
      }

      if (
        applicationType === "new" &&
        (titleLower.includes("new pan") || contentLower.includes("form 49a"))
      ) {
        score += 4;
        keywordHits += 1;
      }

      for (const token of contextTokens) {
        let matched = false;
        if (titleLower.includes(token)) {
          score += 3;
          matched = true;
        }
        if (topicLower.includes(token)) {
          score += 2.5;
          matched = true;
        }
        if (sectionLower.includes(token)) {
          score += 2;
          matched = true;
        }
        if (contentLower.includes(token)) {
          score += 1;
          matched = true;
        }
        if (matched) keywordHits += 1;
      }

      if (rawTokens.length > 0 && keywordHits === 0) {
        return { source, score: 0, keywordHits: 0 };
      }

      if (rawTokens.length === 0 && score === 0) {
        score = 0.5;
      }

      return { source, score, keywordHits };
    })
    .filter((item) => item.score > 0);

  scored.sort((a, b) => b.score - a.score);

  return scored.slice(0, 3).map((item) => item.source);
}
