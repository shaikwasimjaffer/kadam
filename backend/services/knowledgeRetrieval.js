import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const KNOWLEDGE_DIR = join(__dirname, "../knowledge");
const CATALOG_PATH = join(KNOWLEDGE_DIR, "service-catalog.json");

const STOP_WORDS = new Set([
  "a", "an", "the", "is", "are", "was", "were", "my", "i", "me", "to", "for",
  "of", "in", "on", "at", "and", "or", "with", "what", "how", "why", "do",
  "does", "did", "can", "it", "this", "that", "from", "have", "has", "been"
]);

/**
 * Load the service catalog from disk.
 * @returns {Array<{id: string, name: string, jurisdiction: string, supportedIssues: string[], status: string}>}
 */
export function getServiceCatalog() {
  return JSON.parse(readFileSync(CATALOG_PATH, "utf-8"));
}

/**
 * Return only active services that have verified official sources.
 */
export function getActiveServices() {
  return getServiceCatalog().filter((service) => service.status === "active");
}

/**
 * Check whether a serviceId exists and is active in the catalog.
 * @param {string} serviceId
 * @returns {boolean}
 */
export function isServiceActive(serviceId) {
  if (!serviceId) return false;
  return getActiveServices().some((service) => service.id === serviceId);
}

/**
 * Load all curated knowledge documents from service subdirectories (nsp/, pan/, passport/).
 */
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

/**
 * Tokenize a query string into meaningful lowercase keywords.
 * @param {string} text
 * @returns {string[]}
 */
function tokenize(text) {
  if (!text || typeof text !== "string") return [];
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word));
}

/**
 * Deterministically retrieve up to 3 verified official sources matching the request.
 * Returns [] if the service is inactive/unsupported or no matching sources exist.
 *
 * @param {{ serviceId?: string | null, jurisdiction?: string | null, issueType?: string | null, query?: string | null }} params
 * @returns {Array<Record<string, unknown>>}
 */
export function retrieveSources({ serviceId, jurisdiction, issueType, query } = {}) {
  if (!serviceId || !isServiceActive(serviceId)) {
    return [];
  }

  const serviceMeta = getActiveServices().find((s) => s.id === serviceId);
  const allSources = loadAllKnowledgeSources();
  const queryTokens = tokenize(query);

  // Filter strictly by active serviceId; only enforce jurisdiction for non-central services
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

  // Prefer exact issueType matches, falling back to all docs in the active service if none tagged
  const issueMatched =
    issueType ? serviceDocs.filter((s) => s.issueTypes?.includes(issueType)) : serviceDocs;
  const candidates = issueMatched.length > 0 ? issueMatched : serviceDocs;

  const scored = candidates.map((source) => {
    let score = 1;
    const titleLower = (source.title || "").toLowerCase();
    const contentLower = (source.content || "").toLowerCase();
    const sectionLower = (source.sourceSection || "").toLowerCase();

    if (issueType && source.issueTypes?.includes(issueType)) {
      score += 4;
    }

    for (const token of queryTokens) {
      if (titleLower.includes(token)) score += 3;
      if (sectionLower.includes(token)) score += 2;
      if (contentLower.includes(token)) score += 1;
    }

    return { source, score };
  });

  scored.sort((a, b) => b.score - a.score);

  return scored.slice(0, 3).map((item) => item.source);
}
