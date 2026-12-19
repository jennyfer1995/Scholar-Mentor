import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  RotateCcw,
  Search,
  WifiOff,
  XCircle,
} from "lucide-react";
import { ReferenceCheckItemResult, StoreState } from "../../types";
import { checkSingleReference } from "../../utils/apis";
import { runWithConcurrency } from "../../utils/guards";
import { logReferenceCheck } from "../../utils/storage";

interface ReferenceCheckerTabProps {
  scholarCode: string;
  onStoreChange: (nextStore: StoreState) => void;
}

const MAX_LINES = 25;
const CONCURRENCY_LIMIT = 4;

export const ReferenceCheckerTab: React.FC<ReferenceCheckerTabProps> = ({
  scholarCode,
  onStoreChange,
}) => {
  const [inputText, setInputText] = useState("");
  const [isChecking, setIsChecking] = useState(false);
  const [retryingLines, setRetryingLines] = useState<Record<number, boolean>>({});
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [results, setResults] = useState<Array<ReferenceCheckItemResult | null> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const lines = inputText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const completedResults: ReferenceCheckItemResult[] = results
    ? results.filter((r): r is ReferenceCheckItemResult => r !== null)
    : [];

  const handleCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (lines.length === 0) {
      setError("Paste at least one reference line to check.");
      return;
    }
    if (lines.length > MAX_LINES) {
      setError(`Maximum ${MAX_LINES} references allowed per check (currently ${lines.length}).`);
      return;
    }

    setIsChecking(true);
    setProgress({ current: 0, total: lines.length });
    const slots: Array<ReferenceCheckItemResult | null> = new Array(lines.length).fill(null);
    setResults([...slots]);

    try {
      const collected = await runWithConcurrency(
        lines,
        CONCURRENCY_LIMIT,
        (line, idx) => checkSingleReference(line, idx + 1),
        (idx, res, completedCount) => {
          slots[idx] = res;
          setResults([...slots]);
          setProgress({ current: completedCount, total: lines.length });
        }
      );

      const verifiedCount = collected.filter((r) => r.status === "verified").length;
      const checkDetailsCount = collected.filter((r) => r.status === "check").length;
      const notFoundCount = collected.filter((r) => r.status === "not_found").length;

      const updated = logReferenceCheck({
        id: `reflog-${Date.now()}`,
        scholarCode,
        createdAt: new Date().toISOString(),
        totalChecked: collected.length,
        verifiedCount,
        checkDetailsCount,
        notFoundCount,
      });
      onStoreChange(updated);
    } catch (err) {
      console.error("[ReferenceCheckerTab Error]", err);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to complete reference verification. Please try again."
      );
    } finally {
      setIsChecking(false);
      setProgress(null);
    }
  };

  const handleRetryOne = async (item: ReferenceCheckItemResult) => {
    if (retryingLines[item.lineNumber]) return;
    setRetryingLines((prev) => ({ ...prev, [item.lineNumber]: true }));
    try {
      const fresh = await checkSingleReference(item.rawInput, item.lineNumber);
      setResults((prev) => {
        if (!prev) return prev;
        const next = [...prev];
        const idx = next.findIndex((r) => r?.lineNumber === item.lineNumber);
        if (idx !== -1) {
          next[idx] = fresh;
        }
        return next;
      });
    } catch (err) {
      console.error(`[ReferenceCheckerTab Retry Error] line=${item.lineNumber}:`, err);
    } finally {
      setRetryingLines((prev) => {
        const next = { ...prev };
        delete next[item.lineNumber];
        return next;
      });
    }
  };

  const handleRetryAllFailed = async () => {
    const failed = completedResults.filter((r) => r.status === "network_error");
    if (failed.length === 0) return;
    const mark: Record<number, boolean> = {};
    for (const f of failed) mark[f.lineNumber] = true;
    setRetryingLines((prev) => ({ ...prev, ...mark }));

    await runWithConcurrency(
      failed,
      CONCURRENCY_LIMIT,
      (item) => checkSingleReference(item.rawInput, item.lineNumber),
      (_idx, fresh) => {
        setResults((prev) => {
          if (!prev) return prev;
          const next = [...prev];
          const pos = next.findIndex((r) => r?.lineNumber === fresh.lineNumber);
          if (pos !== -1) next[pos] = fresh;
          return next;
        });
        setRetryingLines((prev) => {
          const next = { ...prev };
          delete next[fresh.lineNumber];
          return next;
        });
      }
    );
  };

  const verifiedCount = completedResults.filter((r) => r.status === "verified").length;
  const checkCount = completedResults.filter((r) => r.status === "check").length;
  const notFoundCount = completedResults.filter((r) => r.status === "not_found").length;
  const networkErrorCount = completedResults.filter((r) => r.status === "network_error").length;
  const progressPercent =
    progress && progress.total > 0
      ? Math.round((progress.current / progress.total) * 100)
      : 0;

  return (
    <div className="space-y-6 animate-fade-slide">
      <div className="glass-card p-6">
        <h2 className="text-2xl sm:text-3xl font-bold text-white">Reference Checker</h2>
        <p className="text-base text-slate-300 mt-1">
          Verify up to 25 references in parallel against Crossref (with automatic OpenAlex fallback).
        </p>

        <form onSubmit={handleCheck} className="mt-5 space-y-4">
          <div className="flex items-center justify-between text-sm text-slate-300">
            <label htmlFor="ref-checker-input" className="font-medium">
              Paste one reference per line (title, full citation, or DOI)
            </label>
            <span
              className={`tabular-nums font-mono font-semibold ${
                lines.length > MAX_LINES ? "text-[#F87171]" : "text-[#2EC4B6]"
              }`}
            >
              {lines.length} / {MAX_LINES} lines
            </span>
          </div>

          <textarea
            id="ref-checker-input"
            rows={7}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Paste one reference per line..."
            className="w-full px-4 py-3 text-sm font-mono bg-white/[0.05] border border-white/15 rounded-2xl text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#2EC4B6]/40 focus:border-[#2EC4B6]"
          />

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-2xl border border-[#F87171]/40 bg-[#F87171]/10 text-rose-200 text-sm flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 text-[#F87171] shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="submit"
              disabled={isChecking || lines.length === 0 || lines.length > MAX_LINES}
              className="inline-flex items-center gap-2 py-3 px-6 rounded-xl bg-gradient-to-r from-[#2EC4B6] to-[#6366F1] hover:opacity-95 disabled:opacity-45 disabled:cursor-not-allowed text-white text-base font-semibold shadow-lg shadow-teal-500/20 transition-all hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Search className="w-4 h-4" />
              <span>
                {isChecking && progress
                  ? `Checking ${progress.current} of ${progress.total}...`
                  : "Verify references"}
              </span>
            </button>

            {results && !isChecking && (
              <button
                type="button"
                onClick={() => {
                  setResults(null);
                  setInputText("");
                  setError(null);
                }}
                className="px-4 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-sm font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          {/* Progress Bar */}
          {isChecking && progress && (
            <div className="space-y-2 pt-2 animate-fade-slide">
              <div className="flex items-center justify-between text-xs text-slate-300 tabular-nums">
                <span>
                  Checking up to {CONCURRENCY_LIMIT} at a time ({progress.current} of{" "}
                  {progress.total} complete)
                </span>
                <span className="font-mono font-semibold text-[#2EC4B6]">
                  {progressPercent}%
                </span>
              </div>
              <div
                className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden"
                role="progressbar"
                aria-valuenow={progressPercent}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#2EC4B6] to-[#6366F1] transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          )}
        </form>
      </div>

      {/* Skeleton Loader while waiting for first batch */}
      {isChecking && completedResults.length === 0 && (
        <div className="space-y-3" aria-label="Loading verification results">
          {[1, 2, 3].map((n) => (
            <div key={n} className="glass-card p-5 space-y-3 animate-pulse">
              <div className="flex justify-between">
                <div className="h-4 w-24 rounded bg-white/10" />
                <div className="h-7 w-36 rounded-full bg-white/10" />
              </div>
              <div className="h-4 w-3/4 rounded bg-white/10" />
              <div className="h-3 w-1/2 rounded bg-white/10" />
            </div>
          ))}
        </div>
      )}

      {completedResults.length > 0 && (
        <div className="space-y-4">
          {/* Summary Bar of Counts */}
          <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-4 text-sm sm:text-base tabular-nums">
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <span className="font-semibold text-white">
                Checked: <span className="font-mono">{completedResults.length}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#34D399]/15 border border-[#34D399]/40 text-[#34D399] font-semibold text-sm">
                <CheckCircle2 className="w-4 h-4" />
                <span>Verified: {verifiedCount}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FBBF24]/15 border border-[#FBBF24]/40 text-[#FBBF24] font-semibold text-sm">
                <AlertTriangle className="w-4 h-4" />
                <span>Check details: {checkCount}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F87171]/15 border border-[#F87171]/40 text-[#F87171] font-semibold text-sm">
                <XCircle className="w-4 h-4" />
                <span>Not found: {notFoundCount}</span>
              </span>
              {networkErrorCount > 0 && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-500/20 border border-slate-400/40 text-slate-200 font-semibold text-sm">
                  <WifiOff className="w-4 h-4" />
                  <span>Network error: {networkErrorCount}</span>
                </span>
              )}
            </div>

            {networkErrorCount > 0 && !isChecking && (
              <button
                type="button"
                onClick={handleRetryAllFailed}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Retry failed ({networkErrorCount})</span>
              </button>
            )}
          </div>

          {/* Result Cards */}
          <div className="space-y-3">
            {completedResults.map((item) => {
              const isRetrying = Boolean(retryingLines[item.lineNumber]);

              return (
                <div
                  key={item.lineNumber}
                  className="glass-card p-5 space-y-3 transition-all hover:-translate-y-0.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="font-mono text-xs text-slate-400 tabular-nums">
                      Reference #{item.lineNumber}
                    </span>

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-semibold border whitespace-nowrap shrink-0 ${
                          item.status === "verified"
                            ? "bg-[#34D399]/15 border-[#34D399]/40 text-[#34D399]"
                            : item.status === "check"
                            ? "bg-[#FBBF24]/15 border-[#FBBF24]/40 text-[#FBBF24]"
                            : item.status === "network_error"
                            ? "bg-slate-500/20 border-slate-400/40 text-slate-200"
                            : "bg-[#F87171]/15 border-[#F87171]/40 text-[#F87171]"
                        }`}
                      >
                        {item.status === "verified" && <CheckCircle2 className="w-4 h-4" />}
                        {item.status === "check" && <AlertTriangle className="w-4 h-4" />}
                        {item.status === "network_error" && <WifiOff className="w-4 h-4" />}
                        {item.status === "not_found" && <XCircle className="w-4 h-4" />}
                        <span>
                          {item.status === "verified"
                            ? `Verified via ${item.source ?? "Crossref"}`
                            : item.status === "check"
                            ? "Check details"
                            : item.status === "network_error"
                            ? "Couldn't check (network)"
                            : "Not found"}
                        </span>
                      </span>

                      {item.status === "network_error" && (
                        <button
                          type="button"
                          disabled={isRetrying}
                          onClick={() => handleRetryOne(item)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-50 border border-white/20 text-xs font-semibold text-white transition-colors cursor-pointer"
                        >
                          <RotateCcw
                            className={`w-3.5 h-3.5 ${isRetrying ? "animate-spin" : ""}`}
                          />
                          <span>{isRetrying ? "Retrying..." : "Retry"}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-base text-white break-words">{item.rawInput}</p>

                  {(item.closestTitle || item.venue || item.year || item.doi) && (
                    <div className="pt-3 border-t border-white/10 text-sm text-slate-300 space-y-1.5">
                      {item.closestTitle && item.status !== "not_found" && (
                        <p>
                          <span className="font-semibold text-slate-100">
                            {item.status === "verified" ? "Matched title" : "Closest title"}
                            {item.source ? ` (${item.source})` : ""}:{" "}
                          </span>
                          {item.closestTitle}
                        </p>
                      )}
                      {item.closestTitle && item.status === "not_found" && (
                        <p className="text-rose-200">
                          <span className="font-semibold text-[#F87171]">
                            Closest record{item.source ? ` (${item.source})` : ""}:{" "}
                          </span>
                          {item.closestTitle}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-3 text-slate-400 tabular-nums">
                        {item.venue && <span>{item.venue}</span>}
                        {item.venue && item.year && <span aria-hidden="true">·</span>}
                        {item.year && <span className="font-mono">{item.year}</span>}
                        {typeof item.similarity === "number" && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-xs">
                              {Math.round(item.similarity * 100)}% match
                            </span>
                          </>
                        )}
                        {item.doi && (
                          <a
                            href={`https://doi.org/${item.doi}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 font-mono text-xs text-[#2EC4B6]"
                          >
                            <span>doi.org/{item.doi}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  )}

                  {item.note && (
                    <p
                      className={`text-sm font-medium ${
                        item.status === "network_error"
                          ? "text-slate-300"
                          : item.status === "not_found"
                          ? "text-[#F87171]"
                          : "text-[#FBBF24]"
                      }`}
                    >
                      {item.note}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
