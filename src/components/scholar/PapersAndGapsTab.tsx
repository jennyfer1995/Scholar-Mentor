import React, { useState } from "react";
import { AlertCircle, ChevronDown, ChevronUp, ExternalLink, Search, Sparkles } from "lucide-react";
import { OpenAlexPaper, StoreState } from "../../types";
import { generateGapsFromPapersRequest, searchOpenAlexPapers } from "../../utils/apis";
import { logPaperSearch } from "../../utils/storage";

interface PapersAndGapsTabProps {
  scholarCode: string;
  onStoreChange: (nextStore: StoreState) => void;
}

export const PapersAndGapsTab: React.FC<PapersAndGapsTabProps> = ({
  scholarCode,
  onStoreChange,
}) => {
  const [keywords, setKeywords] = useState("");
  const [fromYear, setFromYear] = useState(2021);
  const [isSearching, setIsSearching] = useState(false);
  const [isAnalysingGaps, setIsAnalysingGaps] = useState(false);
  const [papers, setPapers] = useState<OpenAlexPaper[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [expandedAbstracts, setExpandedAbstracts] = useState<Record<string, boolean>>({});
  const [gaps, setGaps] = useState<
    Array<{ title: string; description: string; citedPapers: string[] }>
  >([]);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = keywords.trim();
    if (!q) return;

    setError(null);
    setIsSearching(true);
    setGaps([]);
    setExpandedAbstracts({});

    try {
      const results = await searchOpenAlexPapers(q, fromYear);
      setPapers(results);
      setHasSearched(true);

      const updated = logPaperSearch({
        id: `psearch-${Date.now()}`,
        scholarCode,
        query: q,
        fromYear,
        resultCount: results.length,
        createdAt: new Date().toISOString(),
      });
      onStoreChange(updated);
    } catch (err) {
      console.error("[PapersAndGapsTab Search Error]", err);
      setError(
        err instanceof Error ? err.message : "Failed to search OpenAlex. Please try again."
      );
    } finally {
      setIsSearching(false);
    }
  };

  const handleAskMentorForGaps = async () => {
    if (papers.length === 0 || isAnalysingGaps) return;
    setError(null);
    setIsAnalysingGaps(true);
    try {
      const result = await generateGapsFromPapersRequest({
        query: keywords.trim(),
        papers,
      });
      setGaps(result);
    } catch (err) {
      console.error("[PapersAndGapsTab Gap Finder Error]", err);
      setError(
        err instanceof Error ? err.message : "Could not generate research gaps right now."
      );
    } finally {
      setIsAnalysingGaps(false);
    }
  };

  const toggleAbstract = (label: string) => {
    setExpandedAbstracts((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  return (
    <div className="space-y-6 animate-fade-slide">
      <div className="glass-card p-6">
        <h2 className="text-2xl sm:text-3xl font-bold text-white">Find Papers &amp; Gaps</h2>
        <p className="text-base text-slate-300 mt-1">
          Search peer-reviewed journal articles on OpenAlex and ask ScholarMentor to identify 3 grounded gaps citing only P1–P10.
        </p>

        <form onSubmit={handleSearch} className="mt-5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-7 space-y-1.5">
            <label htmlFor="openalex-keywords" className="block text-sm font-medium text-slate-200">
              Research keywords
            </label>
            <input
              id="openalex-keywords"
              type="text"
              required
              value={keywords}
              onChange={(e) => setKeywords(e.target.value)}
              placeholder="e.g. diabetic retinopathy fundus deep learning screening"
              className="w-full px-4 py-3 text-base bg-white/[0.06] border border-white/15 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#2EC4B6]/40 focus:border-[#2EC4B6]"
            />
          </div>

          <div className="sm:col-span-2 space-y-1.5">
            <label htmlFor="openalex-year" className="block text-sm font-medium text-slate-200">
              From year
            </label>
            <input
              id="openalex-year"
              type="number"
              min={1990}
              max={2027}
              required
              value={fromYear}
              onChange={(e) => setFromYear(Number(e.target.value) || 2021)}
              className="w-full px-4 py-3 text-base font-mono tabular-nums bg-white/[0.06] border border-white/15 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-[#2EC4B6]/40 focus:border-[#2EC4B6]"
            />
          </div>

          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={isSearching || !keywords.trim()}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-gradient-to-r from-[#2EC4B6] to-[#6366F1] hover:opacity-95 disabled:opacity-45 text-white text-base font-semibold shadow-lg shadow-teal-500/20 transition-all hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Search className="w-4 h-4" />
              <span>{isSearching ? "Searching..." : "Search OpenAlex"}</span>
            </button>
          </div>
        </form>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-2xl border border-[#F87171]/40 bg-[#F87171]/10 text-rose-200 text-sm flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 text-[#F87171] shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Skeleton Loader */}
      {isSearching && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4" aria-label="Loading OpenAlex papers">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="glass-card p-5 space-y-3 animate-pulse">
              <div className="h-4 w-16 rounded-full bg-white/10" />
              <div className="h-5 w-5/6 rounded bg-white/10" />
              <div className="h-4 w-2/3 rounded bg-white/10" />
            </div>
          ))}
        </div>
      )}

      {!isSearching && hasSearched && papers.length === 0 && (
        <div className="glass-card p-8 text-center text-base text-slate-300">
          No journal articles found on OpenAlex for this query from {fromYear} onward. Try broader keywords or an earlier year.
        </div>
      )}

      {!isSearching && papers.length > 0 && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-base font-semibold text-slate-200 tabular-nums">
              Found {papers.length} OpenAlex articles (P1–P{papers.length})
            </p>
            <button
              type="button"
              onClick={handleAskMentorForGaps}
              disabled={isAnalysingGaps}
              className="inline-flex items-center gap-2 py-2.5 px-5 rounded-xl bg-gradient-to-r from-[#2EC4B6] to-[#6366F1] hover:opacity-95 disabled:opacity-45 text-white text-sm font-semibold shadow-lg shadow-indigo-500/20 transition-all hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>{isAnalysingGaps ? "Analysing P1–P10..." : "Ask the mentor for gaps"}</span>
            </button>
          </div>

          {/* Gap Suggestions Skeleton */}
          {isAnalysingGaps && (
            <div className="gradient-border-card p-6 space-y-4 animate-pulse">
              <div className="h-6 w-64 rounded bg-white/10" />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-32 rounded-2xl bg-white/5" />
                ))}
              </div>
            </div>
          )}

          {/* AI Gap Suggestions in Gradient-Border Card */}
          {gaps.length > 0 && !isAnalysingGaps && (
            <div className="gradient-border-card p-6 space-y-4 animate-fade-slide">
              <div>
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#2EC4B6]" />
                  <span>3 Grounded Research Gaps (citing P1–P{papers.length} only)</span>
                </h3>
                <p className="text-sm text-slate-300 mt-1">
                  Generated strictly from the OpenAlex articles below.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {gaps.map((g, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl bg-[#0B1220]/70 border border-white/10 space-y-2"
                  >
                    <div className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#2EC4B6]/15 border border-[#2EC4B6]/35 text-xs font-mono font-semibold text-[#5EEAD4]">
                      Gap 0{idx + 1} · {g.citedPapers.join(", ")}
                    </div>
                    <h4 className="text-base font-bold text-white">{g.title}</h4>
                    <p className="text-sm leading-relaxed text-slate-300">{g.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Paper Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {papers.map((p) => (
              <article
                key={p.label}
                className="glass-card p-5 flex flex-col justify-between gap-4 transition-all hover:-translate-y-0.5"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#2EC4B6]/20 to-[#6366F1]/20 border border-[#2EC4B6]/40 text-xs font-mono font-bold text-[#5EEAD4]">
                      {p.label}
                    </span>

                    <div className="flex items-center gap-2 text-xs tabular-nums">
                      <span className="px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-slate-200 font-mono">
                        {p.year ?? "n.d."}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#6366F1]/15 border border-[#6366F1]/35 text-indigo-200 font-mono">
                        {p.citations.toLocaleString()} citations
                      </span>
                    </div>
                  </div>

                  <h3 className="text-base font-bold text-white leading-snug">{p.title}</h3>
                  <p className="text-sm text-slate-300">
                    {p.firstAuthor} · <span className="text-slate-400">{p.venue}</span>
                  </p>

                  {p.abstract ? (
                    <div>
                      <button
                        type="button"
                        onClick={() => toggleAbstract(p.label)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#2EC4B6] hover:underline cursor-pointer"
                      >
                        <span>{expandedAbstracts[p.label] ? "Hide abstract" : "Read abstract"}</span>
                        {expandedAbstracts[p.label] ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                      {expandedAbstracts[p.label] && (
                        <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                          {p.abstract}
                        </p>
                      )}
                    </div>
                  ) : (
                    <span className="text-xs text-slate-500">Abstract unavailable in OpenAlex</span>
                  )}
                </div>

                <div className="pt-3 border-t border-white/10 flex items-center justify-between">
                  {p.doi ? (
                    <a
                      href={`https://doi.org/${p.doi}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 text-xs font-mono font-medium text-[#2EC4B6] transition-colors"
                    >
                      <span>Open DOI</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  ) : (
                    <span className="text-xs text-slate-500">No DOI listed</span>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
