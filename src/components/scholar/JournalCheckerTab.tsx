import React, { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Search,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { JournalCheckResult, StoreState } from "../../types";
import { searchOpenAlexJournals } from "../../utils/apis";
import { logJournalCheck } from "../../utils/storage";

interface JournalCheckerTabProps {
  scholarCode: string;
  onStoreChange: (nextStore: StoreState) => void;
}

export const JournalCheckerTab: React.FC<JournalCheckerTabProps> = ({
  scholarCode,
  onStoreChange,
}) => {
  const [query, setQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [journals, setJournals] = useState<JournalCheckResult[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;

    setError(null);
    setIsSearching(true);
    try {
      const results = await searchOpenAlexJournals(q);
      setJournals(results);
      setHasSearched(true);

      const updated = logJournalCheck({
        id: `jlog-${Date.now()}`,
        scholarCode,
        query: q,
        topJournalName: results[0]?.displayName ?? "No match",
        createdAt: new Date().toISOString(),
      });
      onStoreChange(updated);
    } catch (err) {
      console.error("[JournalCheckerTab Error]", err);
      setError(
        err instanceof Error ? err.message : "Failed to search OpenAlex Sources. Please try again."
      );
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-slide">
      <div className="glass-card p-6 space-y-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white">Journal Checker</h2>
          <p className="text-base text-slate-300 mt-1">
            Verify publisher, DOAJ listing, APC fees, and quality signals on OpenAlex Sources. UGC-CARE was discontinued in Feb 2025; target no-fee Scopus Q3+ journals.
          </p>
        </div>

        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
          <div className="flex-1 space-y-1.5">
            <label htmlFor="journal-query" className="block text-sm font-medium text-slate-200">
              Journal name or ISSN
            </label>
            <input
              id="journal-query"
              type="text"
              required
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. Computers in Biology and Medicine or 0010-4825"
              className="w-full px-4 py-3 text-base bg-white/[0.06] border border-white/15 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#2EC4B6]/40 focus:border-[#2EC4B6]"
            />
          </div>
          <button
            type="submit"
            disabled={isSearching || !query.trim()}
            className="inline-flex items-center justify-center gap-2 py-3 px-6 rounded-xl bg-gradient-to-r from-[#2EC4B6] to-[#6366F1] hover:opacity-95 disabled:opacity-45 text-white text-base font-semibold shadow-lg shadow-teal-500/20 transition-all hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Search className="w-4 h-4" />
            <span>{isSearching ? "Checking..." : "Check Journal"}</span>
          </button>
        </form>

        {/* External Verification Links */}
        <div className="flex flex-wrap items-center gap-4 text-sm text-slate-300 pt-1">
          <span className="font-medium text-slate-400">Verify quartile &amp; Scopus indexing:</span>
          <a
            href={`https://www.scimagojr.com/journalsearch.php?q=${encodeURIComponent(query.trim() || "")}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-[#2EC4B6] hover:underline font-medium"
          >
            <span>SCImago Journal Rank</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a
            href="https://www.scopus.com/sources.uri"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-[#2EC4B6] hover:underline font-medium"
          >
            <span>Scopus Sources</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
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
        <div className="glass-card p-6 space-y-4 animate-pulse" aria-label="Loading journal report">
          <div className="h-14 w-full rounded-2xl bg-white/10" />
          <div className="h-6 w-2/3 rounded bg-white/10" />
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[1, 2, 3, 4, 5].map((n) => (
              <div key={n} className="h-16 rounded-2xl bg-white/10" />
            ))}
          </div>
        </div>
      )}

      {!isSearching && hasSearched && journals.length === 0 && (
        <div className="glass-card p-8 text-center text-base text-slate-300">
          No journal source matched &ldquo;{query}&rdquo; on OpenAlex. Check the spelling or ISSN and verify on SCImago / Scopus Sources.
        </div>
      )}

      {!isSearching && journals.length > 0 && (
        <div className="space-y-5">
          {journals.map((j) => {
            const isFeeBlocked = j.feeVerdict === "Charges APC: not allowed";
            const isSubscriptionNoFee = j.feeVerdict === "No fee via subscription route";

            return (
              <article
                key={j.id || j.displayName}
                className="glass-card p-6 space-y-5 transition-all hover:-translate-y-0.5"
              >
                {/* Big Banner: Safe to consider / Not allowed: fees */}
                <div
                  className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isFeeBlocked
                      ? "bg-[#F87171]/15 border-[#F87171]/40 text-rose-100"
                      : isSubscriptionNoFee && j.redFlags.length === 0
                      ? "bg-[#34D399]/15 border-[#34D399]/40 text-emerald-100"
                      : "bg-[#FBBF24]/15 border-[#FBBF24]/40 text-amber-100"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {isFeeBlocked ? (
                      <XCircle className="w-6 h-6 text-[#F87171] shrink-0" />
                    ) : isSubscriptionNoFee && j.redFlags.length === 0 ? (
                      <ShieldCheck className="w-6 h-6 text-[#34D399] shrink-0" />
                    ) : (
                      <ShieldAlert className="w-6 h-6 text-[#FBBF24] shrink-0" />
                    )}
                    <div>
                      <div className="text-base sm:text-lg font-bold">
                        {isFeeBlocked
                          ? "Not allowed: fees"
                          : j.redFlags.length === 0
                          ? "Safe to consider"
                          : "Verify red flags before considering"}
                      </div>
                      <div className="text-xs sm:text-sm opacity-90">{j.feeVerdict}</div>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border self-start sm:self-center ${
                      isFeeBlocked
                        ? "bg-[#F87171]/20 border-[#F87171]/40 text-[#F87171]"
                        : isSubscriptionNoFee
                        ? "bg-[#34D399]/20 border-[#34D399]/40 text-[#34D399]"
                        : "bg-[#FBBF24]/20 border-[#FBBF24]/40 text-[#FBBF24]"
                    }`}
                  >
                    {isFeeBlocked ? (
                      <XCircle className="w-3.5 h-3.5" />
                    ) : isSubscriptionNoFee ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5" />
                    )}
                    <span>{j.feeVerdict}</span>
                  </span>
                </div>

                {/* Journal Title & Publisher */}
                <div>
                  <h3 className="text-xl font-bold text-white">{j.displayName}</h3>
                  <p className="text-sm text-slate-300 mt-1">
                    {j.publisher}
                    {j.issnL || j.issn.length > 0 ? " · ISSN " : ""}
                    <span className="font-mono text-slate-200">
                      {j.issn.length > 0 ? j.issn.join(", ") : j.issnL}
                    </span>
                  </p>
                </div>

                {/* Metric Tiles */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div className="glass-card-subtle p-3.5">
                    <div className="text-xs text-slate-400">Open Access</div>
                    <div className="text-base font-bold text-white mt-1">
                      {j.isOa ? "Yes" : "No"}
                    </div>
                  </div>
                  <div className="glass-card-subtle p-3.5">
                    <div className="text-xs text-slate-400">In DOAJ</div>
                    <div className="text-base font-bold text-white mt-1">
                      {j.isInDoaj ? "Yes" : "No"}
                    </div>
                  </div>
                  <div className="glass-card-subtle p-3.5">
                    <div className="text-xs text-slate-400">APC (USD)</div>
                    <div className="text-base font-mono font-bold text-white mt-1 tabular-nums">
                      {j.apcUsd !== null ? `$${j.apcUsd.toLocaleString()}` : "None / N/A"}
                    </div>
                  </div>
                  <div className="glass-card-subtle p-3.5">
                    <div className="text-xs text-slate-400">h-index</div>
                    <div className="text-base font-mono font-bold text-white mt-1 tabular-nums">
                      {j.hIndex !== null ? j.hIndex.toLocaleString() : "N/A"}
                    </div>
                  </div>
                  <div className="glass-card-subtle p-3.5">
                    <div className="text-xs text-slate-400">Works count</div>
                    <div className="text-base font-mono font-bold text-white mt-1 tabular-nums">
                      {j.worksCount.toLocaleString()}
                    </div>
                  </div>
                </div>

                {/* Red Flag Chips */}
                {j.redFlags.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    {j.redFlags.map((flag) => (
                      <span
                        key={flag}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F87171]/15 border border-[#F87171]/40 text-xs font-semibold text-[#F87171]"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>{flag}</span>
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href={`https://www.scimagojr.com/journalsearch.php?q=${encodeURIComponent(
                      j.issnL || j.displayName
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-[#2EC4B6]"
                  >
                    <span>Check on SCImago</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <a
                    href="https://www.scopus.com/sources.uri"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-[#2EC4B6]"
                  >
                    <span>Check on Scopus Sources</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
