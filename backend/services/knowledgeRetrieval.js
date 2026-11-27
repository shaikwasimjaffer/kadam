import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const CATALOG_PATH = join(__dirname, "../knowledge/service-catalog.json");
const SOURCES_PATH = join(__dirname, "../knowledge/sources.json");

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

  const sources = JSON.parse(readFileSync(SOURCES_PATH, "utf-8"));
  const queryTokens = tokenize(query);

  const candidates = sources.filter((source) => {
    if (source.serviceId !== serviceId) return false;
    if (jurisdiction && source.jurisdiction !== jurisdiction) return false;
    if (issueType && !source.issueTypes.includes(issueType)) return false;
    return true;
  });

  if (candidates.length === 0) {
    return [];
  }

  const scored = candidates.map((source) => {
    let score = 1; // Base score for matching service + filters
    const titleLower = source.title.toLowerCase();
    const contentLower = source.content.toLowerCase();

    if (issueType && source.issueTypes.includes(issueType)) {
      score += 3;
    }

    for (const token of queryTokens) {
      if (titleLower.includes(token)) score += 3;
      if (contentLower.includes(token)) score += 1;
    }

    return { source, score };
  });

  scored.sort((a, b) => b.score - a.score);

  return scored.slice(0, 3).map((item) => item.source);
}
