import { CitationCheckItem, CitationShieldSummary } from "../types";

export interface PersonalDataCheckResult {
  blocked: boolean;
  reasons: string[];
}

/**
 * Personal Data Guard:
 * Blocks Indian phone numbers (10 digits starting 6-9, optional +91),
 * 12-digit Aadhaar numbers, email addresses, and PAN numbers (5 letters, 4 digits, 1 letter).
 */
export function checkPersonalDataGuard(text: string): PersonalDataCheckResult {
  const reasons: string[] = [];

  // 1. Email address
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
  if (emailRegex.test(text)) {
    reasons.push("Email address");
  }

  // 2. PAN: 5 letters, 4 digits, 1 letter
  const panRegex = /\b[A-Za-z]{5}[0-9]{4}[A-Za-z]\b/;
  if (panRegex.test(text)) {
    reasons.push("PAN number");
  }

  // 3. 12-digit Aadhaar number (with optional spaces or hyphens in 4-4-4)
  const aadhaarRegex = /(?<![\d./])\d{4}[\s-]?\d{4}[\s-]?\d{4}(?!\d)/;
  if (aadhaarRegex.test(text)) {
    reasons.push("12-digit Aadhaar number");
  }

  // 4. Indian mobile number: 10 digits starting 6-9, optional +91
  const phoneRegex = /(?:(?:\+91[\s-]?)|(?<!\d))[6-9]\d{4}[\s-]?\d{5}(?!\d)/;
  if (phoneRegex.test(text)) {
    reasons.push("Indian phone number");
  }

  return {
    blocked: reasons.length > 0,
    reasons,
  };
}

const STOPWORDS = new Set([
  "the",
  "a",
  "an",
  "of",
  "in",
  "on",
  "for",
  "to",
  "and",
  "or",
  "with",
  "by",
  "from",
  "at",
  "as",
  "is",
  "are",
  "was",
  "were",
  "be",
  "been",
  "being",
  "that",
  "this",
  "it",
  "into",
  "via",
  "using",
  "based",
  "its",
  "their",
  "our",
  "these",
  "those",
  "about",
  "between",
  "through",
  "over",
  "under",
  "than",
  "such",
]);

function stripDiacritics(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function extractMeaningfulWords(text: string): string[] {
  const tokens = stripDiacritics(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1);
  const meaningful = tokens.filter((w) => !STOPWORDS.has(w));
  return meaningful.length > 0 ? meaningful : tokens;
}

/**
 * Computes bidirectional meaningful-word similarity between a submitted title
 * and a database record title, ignoring stop words, and returns the LOWER of the two.
 */
export function computeBidirectionalTitleSimilarity(
  submittedTitle: string,
  databaseTitle: string
): number {
  const wordsA = new Set(extractMeaningfulWords(submittedTitle));
  const wordsB = new Set(extractMeaningfulWords(databaseTitle));
  if (wordsA.size === 0 || wordsB.size === 0) return 0;

  let shared = 0;
  for (const w of wordsA) {
    if (wordsB.has(w)) shared += 1;
  }

  const submittedInDb = shared / wordsA.size;
  const dbInSubmitted = shared / wordsB.size;
  return Math.min(submittedInDb, dbInSubmitted);
}

const NAME_SUFFIXES = new Set(["jr", "sr", "ii", "iii", "iv", "v", "phd", "md"]);

export function normalizeSurname(raw: string): string {
  return stripDiacritics(raw)
    .toLowerCase()
    .replace(/[^a-z\s'-]/g, " ")
    .replace(/['-]/g, "")
    .trim();
}

export function extractCrossrefFirstAuthorDisplay(work: any): string | null {
  const first = Array.isArray(work?.author) ? work.author[0] : null;
  if (!first) return null;
  if (typeof first.family === "string" && first.family.trim()) {
    return first.family.trim();
  }
  const combined =
    typeof first.name === "string" && first.name.trim()
      ? first.name.trim()
      : typeof first.given === "string" && first.given.trim()
      ? first.given.trim()
      : "";
  if (!combined) return null;
  const parts = combined.split(/\s+/).filter(Boolean);
  while (parts.length > 1 && NAME_SUFFIXES.has(normalizeSurname(parts[parts.length - 1]))) {
    parts.pop();
  }
  return parts[parts.length - 1] || null;
}

export function extractOpenAlexFirstAuthorDisplay(work: any): string | null {
  const displayName = work?.authorships?.[0]?.author?.display_name;
  if (typeof displayName !== "string" || !displayName.trim()) return null;
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  while (parts.length > 1 && NAME_SUFFIXES.has(normalizeSurname(parts[parts.length - 1]))) {
    parts.pop();
  }
  return parts[parts.length - 1] || null;
}

export function doesAuthorSurnameMatch(
  inputSurname: string,
  dbAuthorDisplay: string | null
): boolean | null {
  const normInput = normalizeSurname(inputSurname);
  if (!normInput) return null;
  if (!dbAuthorDisplay) return null;

  const normDb = normalizeSurname(dbAuthorDisplay);
  if (!normDb) return null;
  if (normDb === normInput) return true;

  // Handle compound surnames like "van der Maaten" matching "Maaten"
  const dbTokens = normDb.split(/\s+/).filter(Boolean);
  return dbTokens.includes(normInput);
}

const ABBREVIATION_END_REGEX =
  /\b(?:et\s+al|vol|no|pp|ed|eds|dr|mr|ms|mrs|prof|fig|eq|st|jr|sr|vs|e\.g|i\.e|[A-Za-z])$/i;

function splitSentenceSegments(text: string): string[] {
  const segments: string[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "." && (i === text.length - 1 || /\s/.test(text[i + 1]))) {
      const candidate = text.slice(start, i).trim();
      if (candidate && ABBREVIATION_END_REGEX.test(candidate)) {
        continue;
      }
      if (candidate) {
        segments.push(candidate);
      }
      start = i + 1;
    }
  }
  const tail = text.slice(start).trim();
  if (tail) segments.push(tail);
  return segments;
}

function extractSurnameFromAuthorBlock(authorBlock: string): string | null {
  const cleaned = authorBlock
    .replace(/^\s*(?:by|see|in|from|e\.g\.?,?)\s+/i, "")
    .replace(/["“”()[\]]/g, " ")
    .trim();
  if (!cleaned) return null;

  // Pattern 1: "Surname, I." or "Surname, Firstname"
  const commaInitialMatch = cleaned.match(
    /^([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'-]{1,}(?:\s+(?:van|von|de|del|la|da)\s+[A-Za-zÀ-ÿ'-]{2,})?)\s*,\s*(?:[A-Za-zÀ-ÿ]\.?|[A-Za-zÀ-ÿ]{2,})/
  );
  if (commaInitialMatch) {
    const surname = commaInitialMatch[1].trim();
    const lastToken = surname.split(/\s+/).pop() || surname;
    if (lastToken.length >= 2) return lastToken;
  }

  // Pattern 2: "Surname et al."
  const etAlMatch = cleaned.match(/^([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'-]{1,})\s+et\s+al\b/i);
  if (etAlMatch) return etAlMatch[1];

  // Pattern 3: "Surname and Surname" / "Surname & Surname"
  const andMatch = cleaned.match(
    /^([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'-]{1,})\s+(?:and|&)\s+[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'-]{1,}\b/i
  );
  if (andMatch) return andMatch[1];

  // Pattern 4: "I. Surname" or "I. J. Surname" (IEEE style)
  const initialFirstMatch = cleaned.match(/^(?:[A-Za-z]\.\s*)+([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'-]{1,})\b/);
  if (initialFirstMatch) return initialFirstMatch[1];

  // Pattern 5: "Firstname Lastname, Firstname Lastname" (only when comma separates multiple authors)
  if (cleaned.includes(",")) {
    const firstAuthor = cleaned.split(",")[0].trim();
    const words = firstAuthor.split(/\s+/).filter(Boolean);
    if (words.length >= 2 && words.length <= 4) {
      const last = words[words.length - 1].replace(/[^A-Za-zÀ-ÿ'-]/g, "");
      if (last.length >= 2) return last;
    }
  }

  return null;
}

export interface ParsedReferenceParts {
  doi: string | null;
  title: string;
  year: number | null;
  firstAuthorSurname: string | null;
  hasStructuredTitle: boolean;
}

export function parseReferenceParts(rawInput: string): ParsedReferenceParts {
  const withoutNumber = rawInput
    .trim()
    .replace(/^\s*(?:\[\d+\]|\d+[.)])\s*/, "")
    .trim();

  const doiMatch = withoutNumber.match(/\b(10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+)/i);
  const doi = doiMatch ? cleanDoi(doiMatch[1]) : null;

  // Strip DOI / URLs for clean title & year parsing
  const cleaned = withoutNumber
    .replace(/https?:\/\/doi\.org\/10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+/gi, " ")
    .replace(/doi\s*:\s*10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+/gi, " ")
    .replace(/\b10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+\b/gi, " ")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  const parenYearMatch = cleaned.match(/\(\s*(19\d{2}|20\d{2})[a-z]?\s*\)/);
  const bareYearMatch = cleaned.match(/\b(19\d{2}|20\d{2})\b/);
  const year = parenYearMatch
    ? Number(parenYearMatch[1])
    : bareYearMatch
    ? Number(bareYearMatch[1])
    : null;

  // 1. Quoted title takes highest priority (e.g. IEEE / MLA / ScholarMentor style)
  const quotedMatch = cleaned.match(/["“]([^"”]{6,})["”]/);
  if (quotedMatch && quotedMatch[1].trim().split(/\s+/).length >= 3) {
    const title = quotedMatch[1].trim().replace(/[.,;:]+$/, "");
    const beforeQuote = cleaned.slice(0, quotedMatch.index ?? 0).trim();
    const firstAuthorSurname = extractSurnameFromAuthorBlock(beforeQuote);
    return { doi, title, year, firstAuthorSurname, hasStructuredTitle: true };
  }

  // 2. APA / Harvard style: Authors (YYYY). Title. Venue...
  if (parenYearMatch && parenYearMatch.index !== undefined) {
    const beforeYear = cleaned.slice(0, parenYearMatch.index).trim();
    const afterYear = cleaned
      .slice(parenYearMatch.index + parenYearMatch[0].length)
      .replace(/^[.,:;\s-]+/, "")
      .trim();
    const firstAuthorSurname = extractSurnameFromAuthorBlock(beforeYear);

    if (afterYear) {
      const afterSegments = splitSentenceSegments(afterYear);
      const candidate = afterSegments[0]
        ?.replace(/\b(?:vol|no|pp|pages?)\.?\s*[\d-]+.*$/i, "")
        .replace(/[.,;:]+$/, "")
        .trim();
      if (candidate && candidate.split(/\s+/).length >= 2) {
        return {
          doi,
          title: candidate,
          year,
          firstAuthorSurname,
          hasStructuredTitle: true,
        };
      }
    }

    // Fallback when line is "Title (YYYY)" with no author prefix
    if (beforeYear && !firstAuthorSurname) {
      return {
        doi,
        title: beforeYear.replace(/[.,;:]+$/, "").trim(),
        year,
        firstAuthorSurname: null,
        hasStructuredTitle: true,
      };
    }
  }

  // 3. Dot-separated style without parens around year: "Smith, J., Kumar, R. 2021. Title. Journal."
  const segments = splitSentenceSegments(cleaned);
  if (segments.length >= 2) {
    const firstSeg = segments[0];
    const looksLikeAuthors =
      /\bet\s+al\b/i.test(firstSeg) ||
      /^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'-]+\s*,\s*[A-Za-zÀ-ÿ]\.?/.test(firstSeg) ||
      /^(?:[A-Za-z]\.\s*)+[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'-]+/.test(firstSeg) ||
      /\s(?:and|&)\s/.test(firstSeg);

    if (looksLikeAuthors) {
      const firstAuthorSurname = extractSurnameFromAuthorBlock(firstSeg);
      let titleSegIdx = 1;
      while (
        titleSegIdx < segments.length &&
        /^(?:19\d{2}|20\d{2})[a-z]?$/.test(segments[titleSegIdx].trim())
      ) {
        titleSegIdx += 1;
      }
      const rawTitleSeg = segments[titleSegIdx] ?? "";
      const title = rawTitleSeg
        .replace(/^(?:19\d{2}|20\d{2})[a-z]?[.,:;\s]+/, "")
        .replace(/[.,;:]+$/, "")
        .trim();
      if (title.split(/\s+/).length >= 2) {
        return { doi, title, year, firstAuthorSurname, hasStructuredTitle: true };
      }
    }
  }

  // 4. Plain title (possibly with trailing year)
  const plainTitle = cleaned
    .replace(/\(\s*(?:19\d{2}|20\d{2})[a-z]?\s*\)/g, " ")
    .replace(/[.,;:\s-]+$/, "")
    .replace(/\s+/g, " ")
    .trim();

  return {
    doi,
    title: plainTitle,
    year,
    firstAuthorSurname: null,
    hasStructuredTitle: false,
  };
}

export interface StrictMatchEvaluation {
  status: "verified" | "check" | "not_found";
  similarity: number;
  note?: string;
}

/**
 * Shared strict evaluation rules for BOTH Reference Checker and Citation Shield:
 * - "verified" ONLY if similarity >= 0.85 AND year matches (when given) AND first author surname matches (when given).
 * - "check" ONLY if 0.6 <= similarity < 0.85, OR similarity >= 0.85 but year/author differ (or cannot be confirmed).
 * - "not_found" if similarity < 0.6, displaying: "No matching paper found. Closest record is a different paper: <title>".
 */
export function evaluateStrictMatch(params: {
  similarity: number;
  inputYear: number | null;
  inputAuthor: string | null;
  realYear: number | null;
  realAuthorDisplay: string | null;
  closestTitle: string;
  source: "Crossref" | "OpenAlex";
}): StrictMatchEvaluation {
  const {
    similarity,
    inputYear,
    inputAuthor,
    realYear,
    realAuthorDisplay,
    closestTitle,
    source,
  } = params;
  const pct = Math.round(similarity * 100);

  if (similarity < 0.6) {
    return {
      status: "not_found",
      similarity,
      note: closestTitle
        ? `No matching paper found. Closest record is a different paper: ${closestTitle}`
        : `No matching paper found in ${source}.`,
    };
  }

  const issues: string[] = [];
  if (inputYear !== null) {
    if (realYear === null) {
      issues.push(`publication year could not be confirmed in ${source} (submitted ${inputYear})`);
    } else if (realYear !== inputYear) {
      issues.push(`year differs (submitted ${inputYear}, ${source} ${realYear})`);
    }
  }

  if (inputAuthor !== null) {
    const authorMatch = doesAuthorSurnameMatch(inputAuthor, realAuthorDisplay);
    if (authorMatch === null) {
      issues.push(`first author could not be confirmed in ${source} (submitted ${inputAuthor})`);
    } else if (authorMatch === false) {
      issues.push(`first author differs (submitted ${inputAuthor}, ${source} ${realAuthorDisplay})`);
    }
  }

  if (similarity >= 0.85 && issues.length === 0) {
    return {
      status: "verified",
      similarity,
    };
  }

  if (similarity >= 0.85) {
    return {
      status: "check",
      similarity,
      note: `Title matches (${pct}%), but ${issues.join(" and ")}.`,
    };
  }

  const extra = issues.length > 0 ? ` Also, ${issues.join(" and ")}.` : "";
  return {
    status: "check",
    similarity,
    note: `Partial title match (${pct}% in ${source}); verify title, authors, and year.${extra}`,
  };
}

export function extractCrossrefYear(work: any): number | null {
  const parts =
    work?.["published-print"]?.["date-parts"]?.[0] ||
    work?.["published-online"]?.["date-parts"]?.[0] ||
    work?.issued?.["date-parts"]?.[0] ||
    work?.created?.["date-parts"]?.[0];
  if (Array.isArray(parts) && typeof parts[0] === "number") {
    return parts[0];
  }
  return null;
}

function cleanDoi(raw: string): string {
  return raw.replace(/[.,;:)\]}>"'`]+$/g, "");
}

interface ExtractedCandidates {
  dois: string[];
  quotedTitles: Array<{ title: string; year: number | null; author: string | null }>;
  authorYears: string[];
}

export function extractCitationCandidates(replyText: string): ExtractedCandidates {
  const doisSet = new Set<string>();
  const doiRegex = /\b(10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+)/gi;
  let match: RegExpExecArray | null;
  while ((match = doiRegex.exec(replyText)) !== null) {
    doisSet.add(cleanDoi(match[1]));
  }

  // Quoted titles of 5+ words near words like paper/study/titled/published
  const quotedTitles: Array<{ title: string; year: number | null; author: string | null }> = [];
  const seenTitles = new Set<string>();
  const quoteRegex = /["“]([^"\n”]{12,})["”]/g;
  const cueRegex =
    /\b(paper|study|titled|entitled|published|article|work|research|journal|conference|survey|review|proposed|authors)\b/i;

  while ((match = quoteRegex.exec(replyText)) !== null) {
    const inner = match[1].trim();
    const wordCount = inner.split(/\s+/).filter(Boolean).length;
    if (wordCount < 5) continue;

    const startIdx = Math.max(0, match.index - 100);
    const endIdx = Math.min(replyText.length, match.index + match[0].length + 100);
    const contextWindow = replyText.slice(startIdx, endIdx);

    if (cueRegex.test(contextWindow)) {
      const normalized = inner.toLowerCase();
      if (!seenTitles.has(normalized)) {
        seenTitles.add(normalized);
        const beforeQuote = replyText.slice(startIdx, match.index);
        const afterQuote = replyText.slice(match.index + match[0].length, endIdx);
        const yearAfter = afterQuote.match(/\b(19\d{2}|20\d{2})\b/);
        const yearBefore = beforeQuote.match(/\b(19\d{2}|20\d{2})\b/);
        const year = yearAfter
          ? Number(yearAfter[1])
          : yearBefore
          ? Number(yearBefore[1])
          : null;

        // Extract author right before the quote if explicitly formatted (e.g. "He et al. (2016) ")
        const authorNearMatch = beforeQuote.match(
          /\b([A-Z][a-zA-Z'-]+)\s+(?:et\s+al\.?|(?:and|&)\s+[A-Z][a-zA-Z'-]+)\s*(?:\(?\s*(?:19|20)\d{2}\s*\)?)?[,:\s]*(?:titled|entitled|paper|study|wrote)?[,:\s]*$/i
        );
        const author = authorNearMatch ? authorNearMatch[1] : null;

        quotedTitles.push({ title: inner, year, author });
      }
    }
  }

  // Author-year citations like "Smith et al. (2020)" or "Kumar and Devi (2021)" or "(Smith et al., 2020)"
  const authorYearsSet = new Set<string>();
  const authorYearRegex1 =
    /\b([A-Z][a-zA-Z'-]+(?:\s+(?:et\s+al\.?|and\s+[A-Z][a-zA-Z'-]+|&\s+[A-Z][a-zA-Z'-]+))\s*\(?(?:19|20)\d{2}\)?)/g;
  const authorYearRegex2 =
    /\(([A-Z][a-zA-Z'-]+(?:\s+et\s+al\.?|(?:\s+(?:and|&)\s+[A-Z][a-zA-Z'-]+))?,?\s*(?:19|20)\d{2})\)/g;

  while ((match = authorYearRegex1.exec(replyText)) !== null) {
    authorYearsSet.add(match[1].trim());
  }
  while ((match = authorYearRegex2.exec(replyText)) !== null) {
    authorYearsSet.add(match[1].trim());
  }

  return {
    dois: Array.from(doisSet),
    quotedTitles,
    authorYears: Array.from(authorYearsSet),
  };
}

export function hasAnyCitationCandidates(replyText: string): boolean {
  const { dois, quotedTitles, authorYears } = extractCitationCandidates(replyText);
  return dois.length > 0 || quotedTitles.length > 0 || authorYears.length > 0;
}

export const CROSSREF_MAILTO = "scholarmentor.demo@gmail.com";
export const CROSSREF_TIMEOUT_MS = 25_000;
export const OPENALEX_FALLBACK_TIMEOUT_MS = 15_000;
export const CROSSREF_SELECT_FIELDS = "DOI,title,container-title,issued,author";

export function buildCrossrefDoiUrl(doi: string): string {
  return `https://api.crossref.org/works/${encodeURIComponent(doi)}?mailto=${encodeURIComponent(
    CROSSREF_MAILTO
  )}`;
}

export function buildCrossrefSearchUrl(query: string): string {
  return `https://api.crossref.org/works?query.bibliographic=${encodeURIComponent(
    query
  )}&select=${CROSSREF_SELECT_FIELDS}&rows=3&mailto=${encodeURIComponent(CROSSREF_MAILTO)}`;
}

export function buildOpenAlexSearchUrl(query: string): string {
  return `https://api.openalex.org/works?search=${encodeURIComponent(query)}&per_page=3`;
}

export async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
  onItemComplete?: (index: number, result: R, completedCount: number) => void
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  let completed = 0;

  async function runWorker(): Promise<void> {
    while (nextIndex < items.length) {
      const current = nextIndex++;
      const res = await worker(items[current], current);
      results[current] = res;
      completed += 1;
      onItemComplete?.(current, res, completed);
    }
  }

  const workerCount = Math.min(Math.max(1, limit), items.length);
  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  return results;
}

async function fetchSingleWithTimeout(
  url: string,
  timeoutMs: number,
  label: string
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error(`${label} timed out after ${timeoutMs / 1000}s.`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export const EXTERNAL_RETRY_DELAY_MS = 2_000;

async function fetchWithSingleRetry(
  url: string,
  timeoutMs: number,
  label: string,
  provider: "Crossref" | "OpenAlex"
): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const resp = await fetchSingleWithTimeout(url, timeoutMs, label);
      // Retry once after 2s on transient rate-limit / server errors
      if ((resp.status === 429 || resp.status >= 500) && attempt === 0) {
        console.warn(
          `[${provider} Retry] ${label} returned ${resp.status}; retrying once in ${EXTERNAL_RETRY_DELAY_MS / 1000}s...`,
          { url }
        );
        await new Promise((r) => setTimeout(r, EXTERNAL_RETRY_DELAY_MS));
        continue;
      }
      return resp;
    } catch (err) {
      lastError = err;
      if (attempt === 0) {
        console.warn(
          `[${provider} Retry] ${label} attempt 1 failed; retrying once in ${EXTERNAL_RETRY_DELAY_MS / 1000}s...`,
          { url, error: err }
        );
        await new Promise((r) => setTimeout(r, EXTERNAL_RETRY_DELAY_MS));
        continue;
      }
      console.error(`[${provider} Error] ${label} failed after retry:`, { url, error: err });
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error(`${label} failed after retry.`);
}

export async function fetchCrossrefWithRetry(
  url: string,
  label: string
): Promise<Response> {
  return fetchWithSingleRetry(url, CROSSREF_TIMEOUT_MS, label, "Crossref");
}

export async function fetchOpenAlexWithRetry(
  url: string,
  label: string
): Promise<Response> {
  return fetchWithSingleRetry(url, OPENALEX_FALLBACK_TIMEOUT_MS, label, "OpenAlex");
}

export async function fetchOpenAlexSearchWithTimeout(
  query: string,
  label = "OpenAlex search"
): Promise<Response> {
  return fetchOpenAlexWithRetry(buildOpenAlexSearchUrl(query), label);
}

export async function fetchOpenAlexDoiWithTimeout(
  doi: string,
  label = "OpenAlex DOI lookup"
): Promise<Response> {
  const url = `https://api.openalex.org/works/https://doi.org/${encodeURIComponent(doi)}`;
  return fetchOpenAlexWithRetry(url, label);
}

export function cleanOpenAlexDoi(rawDoi: unknown): string {
  if (typeof rawDoi !== "string") return "";
  return rawDoi.replace(/^https?:\/\/doi\.org\//i, "").trim();
}

export function extractOpenAlexVenue(item: any): string {
  return (
    item?.primary_location?.source?.display_name ||
    item?.host_venue?.display_name ||
    ""
  );
}

async function verifyDoiCandidate(id: string, doi: string): Promise<CitationCheckItem> {
  let crossrefFailed = false;
  let crossrefErrorMsg = "";

  // 1. Try Crossref DOI lookup (25s timeout + 1 auto-retry, polite pool)
  try {
    const resp = await fetchCrossrefWithRetry(
      buildCrossrefDoiUrl(doi),
      "Crossref DOI lookup"
    );
    if (resp.ok) {
      const data = await resp.json();
      const work = data?.message;
      const realTitle = Array.isArray(work?.title) ? work.title[0] : work?.title;
      return {
        id,
        type: "doi",
        rawText: doi,
        status: work?.DOI ? "verified" : "not_found",
        source: "Crossref",
        matchedTitle: realTitle || undefined,
        matchedDoi: work?.DOI || doi,
        matchedYear: extractCrossrefYear(work),
      };
    }
    if (resp.status === 404) {
      // Crossref explicitly doesn't have it — fall through to OpenAlex for DataCite/non-Crossref DOIs
    } else {
      crossrefFailed = true;
      crossrefErrorMsg = `Crossref returned status ${resp.status}`;
    }
  } catch (err) {
    crossrefFailed = true;
    crossrefErrorMsg = err instanceof Error ? err.message : "Crossref request failed";
    console.error(`[Citation Shield DOI Error - Crossref] doi="${doi}":`, err);
  }

  // 2. Fallback to OpenAlex DOI lookup
  try {
    const oaResp = await fetchOpenAlexDoiWithTimeout(doi, "OpenAlex DOI fallback");
    if (oaResp.ok) {
      const item = await oaResp.json();
      const realTitle = item?.display_name || item?.title || undefined;
      const oaDoi = cleanOpenAlexDoi(item?.doi) || doi;
      return {
        id,
        type: "doi",
        rawText: doi,
        status: "verified",
        source: "OpenAlex",
        matchedTitle: realTitle,
        matchedDoi: oaDoi,
        matchedYear:
          typeof item?.publication_year === "number" ? item.publication_year : null,
      };
    }
    if (oaResp.status === 404) {
      if (crossrefFailed) {
        return {
          id,
          type: "doi",
          rawText: doi,
          status: "network_error",
          reason: `${crossrefErrorMsg}; not found in OpenAlex fallback.`,
        };
      }
      return {
        id,
        type: "doi",
        rawText: doi,
        status: "not_found",
        reason: "DOI was not found in Crossref or OpenAlex.",
      };
    }
    return {
      id,
      type: "doi",
      rawText: doi,
      status: "network_error",
      reason: `${crossrefErrorMsg || "Crossref lookup failed"}; OpenAlex returned status ${oaResp.status}.`,
    };
  } catch (oaErr) {
    console.error(`[Citation Shield DOI Error - OpenAlex] doi="${doi}":`, oaErr);
    const oaMsg = oaErr instanceof Error ? oaErr.message : "OpenAlex request failed";
    return {
      id,
      type: "doi",
      rawText: doi,
      status: "network_error",
      reason: `${crossrefErrorMsg || "Crossref unavailable"}; ${oaMsg}`,
    };
  }
}

async function verifyTitleCandidate(
  id: string,
  rawTitle: string,
  year: number | null,
  author: string | null = null
): Promise<CitationCheckItem> {
  const title = rawTitle.replace(/^["“]|["”]$/g, "").trim();
  const displayRaw = `"${title}"`;
  let crossrefFailed = false;
  let crossrefErrorMsg = "";

  // 1. Try Crossref bibliographic search (25s timeout + 1 auto-retry, polite pool + select)
  try {
    const resp = await fetchCrossrefWithRetry(
      buildCrossrefSearchUrl(title),
      "Crossref bibliographic search"
    );
    if (resp.ok) {
      const data = await resp.json();
      const candidates: any[] = data?.message?.items ?? [];

      if (candidates.length === 0) {
        return {
          id,
          type: "title",
          rawText: displayRaw,
          status: "not_found",
          source: "Crossref",
          reason: "No matching paper found in Crossref.",
          searchYear: year,
          searchAuthor: author,
          similarity: 0,
        };
      }

      let bestWork: any = candidates[0];
      let bestScore = -1;
      for (const work of candidates) {
        const candTitle = Array.isArray(work?.title) ? work.title[0] : "";
        if (!candTitle) continue;
        const score = computeBidirectionalTitleSimilarity(title, candTitle);
        if (score > bestScore) {
          bestScore = score;
          bestWork = work;
        }
      }

      const safeScore = Math.max(0, bestScore);
      const realTitle = Array.isArray(bestWork?.title)
        ? bestWork.title[0]
        : bestWork?.title || "";
      const realYear = extractCrossrefYear(bestWork);
      const realAuthor = extractCrossrefFirstAuthorDisplay(bestWork);
      const verdict = evaluateStrictMatch({
        similarity: safeScore,
        inputYear: year,
        inputAuthor: author,
        realYear,
        realAuthorDisplay: realAuthor,
        closestTitle: realTitle,
        source: "Crossref",
      });

      return {
        id,
        type: "title",
        rawText: displayRaw,
        status: verdict.status,
        source: "Crossref",
        matchedTitle: realTitle || undefined,
        matchedDoi: bestWork?.DOI,
        matchedYear: realYear,
        reason: verdict.note,
        searchYear: year,
        searchAuthor: author,
        similarity: safeScore,
      };
    }

    crossrefFailed = true;
    crossrefErrorMsg = `Crossref returned status ${resp.status}`;
    console.error(`[Citation Shield Title HTTP Error] title="${title}", status=${resp.status}`);
  } catch (err) {
    crossrefFailed = true;
    crossrefErrorMsg = err instanceof Error ? err.message : "Crossref request failed";
    console.error(`[Citation Shield Title Error - Crossref] title="${title}":`, err);
  }

  // 2. Fallback to OpenAlex search
  try {
    const oaResp = await fetchOpenAlexSearchWithTimeout(title, "OpenAlex title fallback");
    if (!oaResp.ok) {
      return {
        id,
        type: "title",
        rawText: displayRaw,
        status: "network_error",
        reason: `${crossrefErrorMsg}; OpenAlex returned status ${oaResp.status}.`,
        searchYear: year,
        searchAuthor: author,
      };
    }

    const oaData = await oaResp.json();
    const oaCandidates: any[] = oaData?.results ?? [];
    if (oaCandidates.length === 0) {
      return {
        id,
        type: "title",
        rawText: displayRaw,
        status: "not_found",
        source: "OpenAlex",
        reason: "No matching paper found in OpenAlex.",
        searchYear: year,
        searchAuthor: author,
        similarity: 0,
      };
    }

    let bestOa: any = oaCandidates[0];
    let bestScore = -1;
    for (const work of oaCandidates) {
      const candTitle = work?.display_name || work?.title || "";
      if (!candTitle) continue;
      const score = computeBidirectionalTitleSimilarity(title, candTitle);
      if (score > bestScore) {
        bestScore = score;
        bestOa = work;
      }
    }

    const safeScore = Math.max(0, bestScore);
    const realTitle = bestOa?.display_name || bestOa?.title || "";
    const realYear =
      typeof bestOa?.publication_year === "number" ? bestOa.publication_year : null;
    const realAuthor = extractOpenAlexFirstAuthorDisplay(bestOa);
    const verdict = evaluateStrictMatch({
      similarity: safeScore,
      inputYear: year,
      inputAuthor: author,
      realYear,
      realAuthorDisplay: realAuthor,
      closestTitle: realTitle,
      source: "OpenAlex",
    });

    return {
      id,
      type: "title",
      rawText: displayRaw,
      status: verdict.status,
      source: "OpenAlex",
      matchedTitle: realTitle || undefined,
      matchedDoi: cleanOpenAlexDoi(bestOa?.doi) || undefined,
      matchedYear: realYear,
      reason: verdict.note,
      searchYear: year,
      searchAuthor: author,
      similarity: safeScore,
    };
  } catch (oaErr) {
    console.error(`[Citation Shield Title Error - OpenAlex] title="${title}":`, oaErr);
    const oaMsg = oaErr instanceof Error ? oaErr.message : "OpenAlex request failed";
    return {
      id,
      type: "title",
      rawText: displayRaw,
      status: "network_error",
      reason: `${crossrefFailed ? crossrefErrorMsg + "; " : ""}${oaMsg}`,
      searchYear: year,
      searchAuthor: author,
    };
  }
}

export async function retrySingleCitationItem(
  item: CitationCheckItem
): Promise<CitationCheckItem> {
  try {
    if (item.type === "doi") {
      return await verifyDoiCandidate(item.id, item.rawText);
    }
    if (item.type === "title") {
      return await verifyTitleCandidate(
        item.id,
        item.rawText,
        item.searchYear ?? null,
        item.searchAuthor ?? null
      );
    }
    return item;
  } catch (err) {
    console.error("[Citation Shield Retry Unexpected Error]", { item, error: err });
    return {
      ...item,
      status: "network_error",
      reason: err instanceof Error ? err.message : "Network error while retrying citation check.",
    };
  }
}

export function summarizeCitationItems(items: CitationCheckItem[]): CitationShieldSummary {
  const verified = items.filter((it) => it.status === "verified").length;
  const notFound = items.filter((it) => it.status === "not_found").length;
  const networkErrors = items.filter((it) => it.status === "network_error").length;
  const toCheck = items.filter(
    (it) => it.status === "check" || it.status === "unverifiable"
  ).length;
  return { verified, notFound, toCheck, networkErrors, items };
}

export async function runCitationShield(replyText: string): Promise<CitationShieldSummary> {
  const { dois, quotedTitles, authorYears } = extractCitationCandidates(replyText);

  type Task =
    | { kind: "doi"; id: string; doi: string }
    | { kind: "title"; id: string; title: string; year: number | null; author: string | null };

  const tasks: Task[] = [
    ...dois.map((doi, i) => ({ kind: "doi" as const, id: `doi-${i}`, doi })),
    ...quotedTitles.map((q, i) => ({
      kind: "title" as const,
      id: `title-${i}`,
      title: q.title,
      year: q.year,
      author: q.author,
    })),
  ];

  // Check up to 4 citations in parallel; isolate failures per citation so one error never drops the others
  const checkedItems =
    tasks.length > 0
      ? await runWithConcurrency(tasks, 4, async (task) => {
          try {
            return task.kind === "doi"
              ? await verifyDoiCandidate(task.id, task.doi)
              : await verifyTitleCandidate(task.id, task.title, task.year, task.author);
          } catch (err) {
            console.error("[Citation Shield Task Error]", { task, error: err });
            return {
              id: task.id,
              type: task.kind,
              rawText: task.kind === "doi" ? task.doi : `"${task.title}"`,
              status: "network_error" as const,
              reason:
                err instanceof Error
                  ? err.message
                  : "Network error while checking this citation.",
              searchYear: task.kind === "title" ? task.year : undefined,
              searchAuthor: task.kind === "title" ? task.author : undefined,
            };
          }
        })
      : [];

  // Author-year only citations -> Unverifiable
  const authorYearItems: CitationCheckItem[] = authorYears.map((ay, i) => ({
    id: `ay-${i}`,
    type: "author_year",
    rawText: ay,
    status: "unverifiable",
    reason: "Author-year only citation cannot be uniquely verified without full title or DOI.",
  }));

  return summarizeCitationItems([...checkedItems, ...authorYearItems]);
}
