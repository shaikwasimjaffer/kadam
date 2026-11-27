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
  mistake: ["discrepancy", "error", "mismatch", "defective", "correction"],
  wrong: ["discrepancy", "error", "mismatch", "defective", "correction"],
  spelling: ["discrepancy", "mismatch", "correction", "name"],
  blurred: ["illegible", "defective", "clear", "upload"],
  unclear: ["illegible", "defective", "clear", "upload"],
  coupon: ["utiitsl", "tracking", "status"],
  acknowledgement: ["protean", "tracking", "status", "return"],
  police: ["verification", "pvr", "sho", "rpo"],
  complaint: ["grievance", "feedback", "srn", "helpline"],
};

// Specific information/location queries that MUST NOT fall back to generic status/procedure docs
const SPECIFIC_UNCOVERED_QUERY_REGEX =
  /\b(timings?|opening\s+hours?|working\s+hours?|office\s+hours?|saturday|sunday|holiday|closed|open\s+on|address|directions?|phone\s+number\s+of\s+\w+\s+(center|centre|office|psk)|begumpet|ameerpet|kukatpally|tolichowki)\b/i;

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
  const normalizedTelugu = text
    .replace(/డిఫెక్టివ్|సవరణ|తిరిగి/g, " defective returned correction ")
    .replace(/పెండింగ్|ఆలస్యం/g, " pending delayed ")
    .replace(/తిరస్కరించ/g, " rejected ")
    .replace(/మైనర్|18\s*సంవత్సరాల\s*లోపు/g, " minor under18 representative assessee ")
    .replace(/స్టేటస్/g, " status tracking ")
    .replace(/డిస్క్రిపెన్సీ|పేరు\s*సరిపోలలేదు/g, " discrepancy mismatch ");

  const raw = normalizedTelugu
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

/**
 * Infer likely active service(s) from query text when serviceId is not explicitly pre-selected,
 * so central retrieval can supply relevant official evidence on Turn 1 without waiting for intake.
 */
function inferCandidateServices(queryText) {
  const lower = (queryText || "").toLowerCase();
  const candidates = new Set();
  if (/(nsp|national\s+scholarship|scholarship|bonafide|ino|స్కాలర్)/.test(lower)) {
    candidates.add("nsp");
  }
  if (/(pan\b|49a|protean|utiitsl|representative\s+assessee|discrepancy\s+letter|పాన్)/.test(lower)) {
    candidates.add("pan");
  }
  if (/(passport|psk|rpo|police\s+verification|pvr|file\s+number|పాస్‌పోర్ట్)/.test(lower)) {
    candidates.add("passport");
  }
  return [...candidates];
}

/**
 * Dynamic multi-field relevance-gated retrieval across verified official knowledge documents.
 * Never returns generic unrelated docs when the user asks about uncovered specifics (e.g. Begumpet PSK timings).
 */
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

  // 1. Check if query asks for specific centre timings/location not present in any doc
  const asksSpecificLocationOrHours =
    Boolean(requiresLocationSpecificEvidence) ||
    Boolean(location) ||
    SPECIFIC_UNCOVERED_QUERY_REGEX.test(query || "");

  // Determine which active service(s) to search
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

      // If specific location was named, require that location token to actually appear in the doc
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

      // If user asked for office hours / timings / Saturday, require hours-related keywords in the doc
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

      // If raw English tokens were provided and NONE matched at all, reject false positives
      if (rawTokens.length > 0 && keywordHits === 0) {
        return { source, score: 0, keywordHits: 0 };
      }

      // Non-ASCII (e.g. Telugu) query matching an active service without ASCII keywords
      if (rawTokens.length === 0 && score === 0) {
        score = 0.5;
      }

      return { source, score, keywordHits };
    })
    .filter((item) => item.score > 0);

  scored.sort((a, b) => b.score - a.score);

  return scored.slice(0, 3).map((item) => item.source);
}
