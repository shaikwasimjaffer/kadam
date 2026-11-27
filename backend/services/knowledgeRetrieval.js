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
  "about", "please", "tell", "help", "application", "government", "service"
]);

// Light synonym expansion for common citizen phrasing (not hardcoded answers, purely lexical recall)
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
  if (!text || typeof text !== "string") return [];
  const rawTokens = text
    .toLowerCase()
    .replace(/under\s+18/g, "under18 minor")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word));

  const expanded = new Set(rawTokens);
  for (const token of rawTokens) {
    const synonyms = SYNONYM_MAP[token];
    if (synonyms) {
      for (const syn of synonyms) expanded.add(syn);
    }
  }
  return [...expanded];
}

/**
 * Dynamic multi-field weighted retrieval across verified official knowledge documents.
 * Uses full conversation context (query, issueType, applicantAgeCategory, applicationType).
 * Returns [] if the service is inactive/unsupported or no matching documents exist.
 */
export function retrieveSources({
  serviceId,
  jurisdiction,
  issueType,
  applicationType,
  applicantAgeCategory,
  query,
} = {}) {
  if (!serviceId || !isServiceActive(serviceId)) {
    return [];
  }

  const serviceMeta = getActiveServices().find((s) => s.id === serviceId);
  const allSources = loadAllKnowledgeSources();

  const serviceDocs = allSources.filter((source) => {
    if (source.serviceId !== serviceId) return false;
    if (
      serviceMeta?.jurisdiction !== "central" &&
      jurisdiction &&
      source.jurisdiction !== jurisdiction
    ) {
      return false;
    }
    return true;
  });

  if (serviceDocs.length === 0) {
    return [];
  }

  const contextTokens = tokenizeAndExpand(
    [query, applicationType, applicantAgeCategory].filter(Boolean).join(" ")
  );

  const scored = serviceDocs.map((source) => {
    let score = 0.5; // base service match
    const titleLower = (source.title || "").toLowerCase();
    const topicLower = (source.topic || "").toLowerCase();
    const sectionLower = (source.sourceSection || "").toLowerCase();
    const contentLower = (source.content || "").toLowerCase();

    if (issueType && source.issueTypes?.includes(issueType)) {
      score += 4;
    }

    // Strong contextual boost for minor PAN / representative assessee
    if (
      applicantAgeCategory === "minor" &&
      (titleLower.includes("minor") || contentLower.includes("representative assessee"))
    ) {
      score += 8;
    }

    if (
      applicationType === "new" &&
      (titleLower.includes("new pan") || contentLower.includes("form 49a"))
    ) {
      score += 4;
    }

    if (
      applicationType === "correction" &&
      (titleLower.includes("correction") || titleLower.includes("discrepancy"))
    ) {
      score += 3;
    }

    for (const token of contextTokens) {
      if (titleLower.includes(token)) score += 3;
      if (topicLower.includes(token)) score += 2.5;
      if (sectionLower.includes(token)) score += 2;
      if (contentLower.includes(token)) score += 1;
    }

    return { source, score };
  });

  scored.sort((a, b) => b.score - a.score);

  return scored.slice(0, 3).map((item) => item.source);
}
