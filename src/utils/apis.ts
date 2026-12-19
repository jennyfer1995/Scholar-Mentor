import {
  JournalCheckResult,
  MilestoneId,
  OpenAlexPaper,
  ReferenceCheckItemResult,
} from "../types";
import {
  buildCrossrefDoiUrl,
  buildCrossrefSearchUrl,
  cleanOpenAlexDoi,
  computeBidirectionalTitleSimilarity,
  evaluateStrictMatch,
  extractCrossrefFirstAuthorDisplay,
  extractCrossrefYear,
  extractOpenAlexFirstAuthorDisplay,
  extractOpenAlexVenue,
  fetchCrossrefWithRetry,
  fetchOpenAlexDoiWithTimeout,
  fetchOpenAlexSearchWithTimeout,
  fetchOpenAlexWithRetry,
  parseReferenceParts,
} from "./guards";

const GEMINI_CLIENT_TIMEOUT_MS = 65_000;

function describeNetworkError(err: unknown, context: string): Error {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.toLowerCase().includes("failed to fetch")) {
    return new Error(
      `Could not reach ${context} (browser error: "${raw}"). The server may be restarting, offline, or the connection timed out before sending a response.`
    );
  }
  return err instanceof Error ? err : new Error(`${context} failed: ${raw}`);
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs: number,
  label: string
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      const timeoutErr = new Error(`${label} timed out after ${timeoutMs / 1000}s.`);
      console.error(`[Timeout] ${label}:`, timeoutErr);
      throw timeoutErr;
    }
    console.error(`[Network Error] ${label}:`, err);
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function streamMentorChatRequest(
  params: {
    messages: Array<{ role: "user" | "model"; text: string }>;
    milestoneId: MilestoneId;
    milestoneTitle: string;
  },
  onDelta: (partialFullText: string, modelUsed?: string) => void
): Promise<{ text: string; modelUsed?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEMINI_CLIENT_TIMEOUT_MS);

  try {
    const resp = await fetch("/api/gemini/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
      signal: controller.signal,
    });

    const contentType = resp.headers.get("content-type") || "";

    if (!resp.ok || !contentType.includes("text/event-stream")) {
      const data = await resp.json().catch(() => ({}));
      const msg = data.error || `ScholarMentor request failed (HTTP ${resp.status}).`;
      const err = new Error(msg);
      console.error("[Mentor Chat Error]", err);
      throw err;
    }

    if (!resp.body) {
      throw new Error("Streaming response body was empty.");
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let fullText = "";
    let modelUsed: string | undefined;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const jsonStr = trimmed.slice(5).trim();
        if (!jsonStr) continue;

        let event: { delta?: string; done?: boolean; error?: string; modelUsed?: string };
        try {
          event = JSON.parse(jsonStr);
        } catch {
          continue;
        }

        if (event.modelUsed) {
          modelUsed = event.modelUsed;
        }
        if (event.error) {
          const err = new Error(event.error);
          console.error("[Mentor Chat Stream Error]", err);
          throw err;
        }
        if (event.delta) {
          fullText += event.delta;
          onDelta(fullText, modelUsed);
        }
      }
    }

    if (!fullText.trim()) {
      throw new Error(
        `ScholarMentor returned an empty reply${modelUsed ? ` (model: "${modelUsed}")` : ""}.`
      );
    }

    return { text: fullText, modelUsed };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      const timeoutErr = new Error(
        `ScholarMentor chat timed out after ${GEMINI_CLIENT_TIMEOUT_MS / 1000}s while waiting for /api/gemini/chat.`
      );
      console.error("[Mentor Chat Timeout]", timeoutErr, err);
      throw timeoutErr;
    }
    const friendly = describeNetworkError(err, "/api/gemini/chat");
    console.error("[Mentor Chat Request Failed]", { originalError: err, message: friendly.message });
    throw friendly;
  } finally {
    clearTimeout(timer);
  }
}

export async function generateMilestoneSummaryRequest(params: {
  messages: Array<{ role: "user" | "model"; text: string }>;
  milestoneId: MilestoneId;
  milestoneTitle: string;
}): Promise<{
  projectIdea: string;
  whatScholarDecided: string;
  openQuestions: string;
  readyForReview: string;
}> {
  let resp: Response;
  try {
    resp = await fetchWithTimeout(
      "/api/gemini/summary",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      },
      GEMINI_CLIENT_TIMEOUT_MS,
      "Milestone summary request"
    );
  } catch (err) {
    const friendly = describeNetworkError(err, "/api/gemini/summary");
    console.error("[Milestone Summary Network Error]", { originalError: err, message: friendly.message });
    throw friendly;
  }
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const err = new Error(data.error || `Unable to create milestone summary (HTTP ${resp.status}).`);
    console.error("[Milestone Summary Error]", err);
    throw err;
  }
  return data;
}

export async function generateGapsFromPapersRequest(params: {
  query: string;
  papers: OpenAlexPaper[];
}): Promise<Array<{ title: string; description: string; citedPapers: string[] }>> {
  let resp: Response;
  try {
    resp = await fetchWithTimeout(
      "/api/gemini/gaps",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      },
      GEMINI_CLIENT_TIMEOUT_MS,
      "Research gaps request"
    );
  } catch (err) {
    const friendly = describeNetworkError(err, "/api/gemini/gaps");
    console.error("[Gap Finder Network Error]", { originalError: err, message: friendly.message });
    throw friendly;
  }
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const err = new Error(data.error || `Unable to generate research gaps (HTTP ${resp.status}).`);
    console.error("[Gap Finder Error]", err);
    throw err;
  }
  return data.gaps ?? [];
}

function buildReferenceResultFromWork(params: {
  lineNumber: number;
  line: string;
  inputYear: number | null;
  inputAuthor: string | null;
  source: "Crossref" | "OpenAlex";
  closestTitle: string;
  venue: string;
  realYear: number | null;
  realAuthorDisplay: string | null;
  doi?: string;
  similarity: number;
}): ReferenceCheckItemResult {
  const {
    lineNumber,
    line,
    inputYear,
    inputAuthor,
    source,
    closestTitle,
    venue,
    realYear,
    realAuthorDisplay,
    doi,
    similarity,
  } = params;

  const verdict = evaluateStrictMatch({
    similarity,
    inputYear,
    inputAuthor,
    realYear,
    realAuthorDisplay,
    closestTitle,
    source,
  });

  return {
    lineNumber,
    rawInput: line,
    status: verdict.status,
    source,
    closestTitle: closestTitle || undefined,
    venue: venue || undefined,
    year: realYear,
    doi,
    note: verdict.note,
    similarity: verdict.similarity,
  };
}

export async function checkSingleReference(
  rawInput: string,
  lineNumber: number
): Promise<ReferenceCheckItemResult> {
  const line = rawInput.trim();
  const parsed = parseReferenceParts(line);
  const { doi: cleanDoi, title: submittedTitle, year: inputYear, firstAuthorSurname } = parsed;
  const submittedTitleWordCount = submittedTitle.split(/\s+/).filter(Boolean).length;

  let crossrefFailed = false;
  let crossrefErrorMsg = "";

  // 1. If DOI is present, try Crossref DOI lookup first (25s timeout + 1 auto-retry, polite pool)
  if (cleanDoi) {
    try {
      const resp = await fetchCrossrefWithRetry(
        buildCrossrefDoiUrl(cleanDoi),
        "Crossref DOI lookup"
      );
      if (resp.ok) {
        const data = await resp.json();
        const work = data?.message;
        const realTitle = Array.isArray(work?.title) ? work.title[0] : work?.title || "";
        const venue = Array.isArray(work?.["container-title"])
          ? work["container-title"][0]
          : work?.["container-title"] || "";
        const realYear = extractCrossrefYear(work);
        const realAuthor = extractCrossrefFirstAuthorDisplay(work);

        // DOI-only input verifies existence; DOI + title/author/year runs full strict match
        const isDoiOnly = submittedTitleWordCount < 3;
        const similarity = isDoiOnly
          ? 1
          : realTitle
          ? computeBidirectionalTitleSimilarity(submittedTitle, realTitle)
          : 0;

        return buildReferenceResultFromWork({
          lineNumber,
          line,
          inputYear,
          inputAuthor: firstAuthorSurname,
          source: "Crossref",
          closestTitle: realTitle,
          venue,
          realYear,
          realAuthorDisplay: realAuthor,
          doi: work?.DOI || cleanDoi,
          similarity,
        });
      }
      if (resp.status !== 404) {
        crossrefFailed = true;
        crossrefErrorMsg = `Crossref returned status ${resp.status}`;
      }
    } catch (err) {
      crossrefFailed = true;
      crossrefErrorMsg = err instanceof Error ? err.message : "Crossref request failed";
      console.error(`[Reference Checker DOI Error - Crossref] line=${lineNumber}:`, err);
    }

    // Fallback to OpenAlex DOI lookup
    try {
      const oaDoiResp = await fetchOpenAlexDoiWithTimeout(
        cleanDoi,
        "OpenAlex DOI fallback"
      );
      if (oaDoiResp.ok) {
        const item = await oaDoiResp.json();
        const realTitle = item?.display_name || item?.title || "";
        const venue = extractOpenAlexVenue(item);
        const realYear =
          typeof item?.publication_year === "number" ? item.publication_year : null;
        const realAuthor = extractOpenAlexFirstAuthorDisplay(item);
        const oaDoi = cleanOpenAlexDoi(item?.doi) || cleanDoi;

        const isDoiOnly = submittedTitleWordCount < 3;
        const similarity = isDoiOnly
          ? 1
          : realTitle
          ? computeBidirectionalTitleSimilarity(submittedTitle, realTitle)
          : 0;

        return buildReferenceResultFromWork({
          lineNumber,
          line,
          inputYear,
          inputAuthor: firstAuthorSurname,
          source: "OpenAlex",
          closestTitle: realTitle,
          venue,
          realYear,
          realAuthorDisplay: realAuthor,
          doi: oaDoi,
          similarity,
        });
      }
    } catch (oaErr) {
      console.error(`[Reference Checker DOI Error - OpenAlex] line=${lineNumber}:`, oaErr);
      if (crossrefFailed) {
        return {
          lineNumber,
          rawInput: line,
          status: "network_error",
          note: `${crossrefErrorMsg}. OpenAlex fallback also failed: ${
            oaErr instanceof Error ? oaErr.message : "network error"
          }.`,
        };
      }
    }
  }

  // 2. Search Crossref bibliographic query (25s timeout + 1 auto-retry, polite pool + select)
  if (!crossrefFailed) {
    try {
      const searchQuery = submittedTitleWordCount >= 3 ? submittedTitle : line;
      const resp = await fetchCrossrefWithRetry(
        buildCrossrefSearchUrl(searchQuery),
        "Crossref bibliographic search"
      );
      if (resp.ok) {
        const data = await resp.json();
        const candidates: any[] = data?.message?.items ?? [];
        if (candidates.length === 0) {
          return {
            lineNumber,
            rawInput: line,
            status: "not_found",
            source: "Crossref",
            note: "No matching paper found in Crossref.",
            similarity: 0,
          };
        }

        let bestWork: any = candidates[0];
        let bestScore = -1;

        for (const work of candidates) {
          const realTitle = Array.isArray(work?.title) ? work.title[0] : "";
          if (!realTitle) continue;
          const score = computeBidirectionalTitleSimilarity(searchQuery, realTitle);
          if (score > bestScore) {
            bestScore = score;
            bestWork = work;
          }
        }

        const safeScore = Math.max(0, bestScore);
        const closestTitle = Array.isArray(bestWork?.title)
          ? bestWork.title[0]
          : bestWork?.title || "";
        const venue = Array.isArray(bestWork?.["container-title"])
          ? bestWork["container-title"][0]
          : bestWork?.["container-title"] || "";
        const realYear = extractCrossrefYear(bestWork);
        const realAuthor = extractCrossrefFirstAuthorDisplay(bestWork);

        return buildReferenceResultFromWork({
          lineNumber,
          line,
          inputYear,
          inputAuthor: firstAuthorSurname,
          source: "Crossref",
          closestTitle,
          venue,
          realYear,
          realAuthorDisplay: realAuthor,
          doi: bestWork?.DOI,
          similarity: safeScore,
        });
      }

      crossrefFailed = true;
      crossrefErrorMsg = `Crossref returned status ${resp.status}`;
      console.error(`[Reference Checker HTTP Error - Crossref] line=${lineNumber}, status=${resp.status}`);
    } catch (err) {
      crossrefFailed = true;
      crossrefErrorMsg = err instanceof Error ? err.message : "Crossref request failed";
      console.error(`[Reference Checker Search Error - Crossref] line=${lineNumber}:`, err);
    }
  }

  // 3. Fallback to OpenAlex search: https://api.openalex.org/works?search={ref}&per_page=3
  try {
    const searchQuery = submittedTitleWordCount >= 3 ? submittedTitle : line;
    const oaResp = await fetchOpenAlexSearchWithTimeout(searchQuery, "OpenAlex fallback search");
    if (!oaResp.ok) {
      return {
        lineNumber,
        rawInput: line,
        status: "network_error",
        note: `${crossrefErrorMsg || "Crossref failed"}; OpenAlex returned status ${oaResp.status}.`,
      };
    }

    const oaData = await oaResp.json();
    const candidates: any[] = oaData?.results ?? [];
    if (candidates.length === 0) {
      return {
        lineNumber,
        rawInput: line,
        status: "not_found",
        source: "OpenAlex",
        note: "No matching paper found in OpenAlex.",
        similarity: 0,
      };
    }

    let bestWork: any = candidates[0];
    let bestScore = -1;

    for (const work of candidates) {
      const realTitle = work?.display_name || work?.title || "";
      if (!realTitle) continue;
      const score = computeBidirectionalTitleSimilarity(searchQuery, realTitle);
      if (score > bestScore) {
        bestScore = score;
        bestWork = work;
      }
    }

    const safeScore = Math.max(0, bestScore);
    const closestTitle = bestWork?.display_name || bestWork?.title || "";
    const venue = extractOpenAlexVenue(bestWork);
    const realYear =
      typeof bestWork?.publication_year === "number" ? bestWork.publication_year : null;
    const realAuthor = extractOpenAlexFirstAuthorDisplay(bestWork);

    return buildReferenceResultFromWork({
      lineNumber,
      line,
      inputYear,
      inputAuthor: firstAuthorSurname,
      source: "OpenAlex",
      closestTitle,
      venue,
      realYear,
      realAuthorDisplay: realAuthor,
      doi: cleanOpenAlexDoi(bestWork?.doi) || undefined,
      similarity: safeScore,
    });
  } catch (oaErr) {
    console.error(`[Reference Checker Fallback Error - OpenAlex] line=${lineNumber}:`, oaErr);
    return {
      lineNumber,
      rawInput: line,
      status: "network_error",
      note: `${crossrefErrorMsg || "Crossref unavailable"}; ${
        oaErr instanceof Error ? oaErr.message : "OpenAlex network error"
      }.`,
    };
  }
}

export function reconstructAbstract(invertedIndex?: Record<string, number[]> | null): string {
  if (!invertedIndex || typeof invertedIndex !== "object") return "";
  const tokens: Array<{ pos: number; word: string }> = [];
  for (const [word, positions] of Object.entries(invertedIndex)) {
    if (!Array.isArray(positions)) continue;
    for (const pos of positions) {
      tokens.push({ pos, word });
    }
  }
  tokens.sort((a, b) => a.pos - b.pos);
  return tokens.map((t) => t.word).join(" ");
}

export async function searchOpenAlexPapers(
  query: string,
  fromYear: number
): Promise<OpenAlexPaper[]> {
  const url = `https://api.openalex.org/works?search=${encodeURIComponent(
    query.trim()
  )}&filter=from_publication_date:${fromYear}-01-01,type:article&per_page=10`;

  let resp: Response;
  try {
    resp = await fetchOpenAlexWithRetry(url, "OpenAlex papers search");
  } catch (err) {
    const friendly = describeNetworkError(err, "OpenAlex papers search");
    console.error("[OpenAlex Papers Network Error]", { originalError: err, message: friendly.message });
    throw friendly;
  }
  if (!resp.ok) {
    const err = new Error(`OpenAlex returned status ${resp.status}. Please try again.`);
    console.error("[OpenAlex Papers Error]", err);
    throw err;
  }
  const data = await resp.json();
  const results: any[] = data?.results ?? [];

  return results.map((item, idx) => {
    const rawDoi: string = item?.doi ?? "";
    const cleanDoi = rawDoi.replace(/^https?:\/\/doi\.org\//i, "");
    const venue =
      item?.primary_location?.source?.display_name ||
      item?.host_venue?.display_name ||
      "Unknown venue";
    const firstAuthor = item?.authorships?.[0]?.author?.display_name || "Unknown author";

    return {
      label: `P${idx + 1}`,
      id: item?.id ?? `P${idx + 1}`,
      title: item?.display_name || item?.title || "Untitled work",
      year: typeof item?.publication_year === "number" ? item.publication_year : null,
      venue,
      firstAuthor,
      citations: typeof item?.cited_by_count === "number" ? item.cited_by_count : 0,
      doi: cleanDoi,
      abstract: reconstructAbstract(item?.abstract_inverted_index),
    };
  });
}

function mapOpenAlexSource(src: any): JournalCheckResult {
  const isOa = Boolean(src?.is_oa);
  const isInDoaj = Boolean(src?.is_in_doaj);
  const apcUsd = typeof src?.apc_usd === "number" ? src.apc_usd : null;
  const hIndex = typeof src?.summary_stats?.h_index === "number" ? src.summary_stats.h_index : null;
  const worksCount = typeof src?.works_count === "number" ? src.works_count : 0;

  let feeVerdict: JournalCheckResult["feeVerdict"];
  if (!isOa) {
    feeVerdict = "No fee via subscription route";
  } else if (apcUsd === null || apcUsd === 0) {
    feeVerdict = "Diamond OA, confirm on site";
  } else {
    feeVerdict = "Charges APC: not allowed";
  }

  const redFlags: string[] = [];
  if (worksCount < 150) {
    redFlags.push(`Low works count (${worksCount} < 150)`);
  }
  if (hIndex !== null && hIndex < 10) {
    redFlags.push(`Low h-index (${hIndex} < 10)`);
  }
  if (isOa && apcUsd !== null && apcUsd > 0 && !isInDoaj) {
    redFlags.push("Fee-charging OA not listed in DOAJ");
  }

  return {
    id: src?.id ?? "",
    displayName: src?.display_name ?? "Unknown source",
    publisher: src?.host_organization_name || "Publisher not listed",
    issn: Array.isArray(src?.issn) ? src.issn : [],
    issnL: src?.issn_l || "",
    isOa,
    isInDoaj,
    apcUsd,
    hIndex,
    worksCount,
    feeVerdict,
    redFlags,
  };
}

export async function searchOpenAlexJournals(query: string): Promise<JournalCheckResult[]> {
  const trimmed = query.trim();
  const isIssn = /^\d{4}-\d{3}[\dXx]$/.test(trimmed);

  let results: any[] = [];
  if (isIssn) {
    let resp: Response;
    try {
      resp = await fetchOpenAlexWithRetry(
        `https://api.openalex.org/sources?filter=issn:${encodeURIComponent(trimmed)}&per_page=10`,
        "OpenAlex Sources ISSN lookup"
      );
    } catch (err) {
      const friendly = describeNetworkError(err, "OpenAlex Sources ISSN lookup");
      console.error("[OpenAlex Journals ISSN Network Error]", { originalError: err, message: friendly.message });
      throw friendly;
    }
    if (!resp.ok) {
      const err = new Error(`OpenAlex Sources returned status ${resp.status}.`);
      console.error("[OpenAlex Journals ISSN Error]", err);
      throw err;
    }
    const data = await resp.json();
    results = data?.results ?? [];
  }

  if (results.length === 0) {
    let resp: Response;
    try {
      resp = await fetchOpenAlexWithRetry(
        `https://api.openalex.org/sources?search=${encodeURIComponent(trimmed)}&per_page=10`,
        "OpenAlex Sources search"
      );
    } catch (err) {
      const friendly = describeNetworkError(err, "OpenAlex Sources search");
      console.error("[OpenAlex Journals Search Network Error]", { originalError: err, message: friendly.message });
      throw friendly;
    }
    if (!resp.ok) {
      const err = new Error(`OpenAlex Sources returned status ${resp.status}.`);
      console.error("[OpenAlex Journals Search Error]", err);
      throw err;
    }
    const data = await resp.json();
    results = data?.results ?? [];
  }

  return results.map(mapOpenAlexSource);
}
