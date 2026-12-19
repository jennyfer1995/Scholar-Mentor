import React, { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileCheck2,
  GraduationCap,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  WifiOff,
  XCircle,
} from "lucide-react";
import {
  ChatMessage,
  CitationCheckItem,
  CitationShieldSummary,
  MilestoneDefinition,
  MilestoneId,
  MilestoneSummaryRecord,
  StoreState,
} from "../../types";
import {
  appendChatMessages,
  DAILY_MESSAGE_LIMIT,
  getScholarDailyCount,
  incrementScholarBlockedCount,
  saveMilestoneSummary,
  updateMessageCitationShield,
} from "../../utils/storage";
import {
  checkPersonalDataGuard,
  hasAnyCitationCandidates,
  retrySingleCitationItem,
  runCitationShield,
  summarizeCitationItems,
} from "../../utils/guards";
import {
  generateMilestoneSummaryRequest,
  streamMentorChatRequest,
} from "../../utils/apis";

interface MentorChatTabProps {
  scholarCode: string;
  milestone: MilestoneDefinition;
  store: StoreState;
  onStoreChange: (nextStore: StoreState) => void;
  onOpenMilestones: () => void;
}

const MILESTONE_SUGGESTIONS: Record<MilestoneId, string[]> = {
  M1: [
    "Who would benefit most from a computer vision tool in Tamil Nadu?",
    "Help me sharpen my research problem statement without writing it for me.",
    "What questions should I answer to prove my problem gap is real?",
  ],
  M2: [
    "How should I organise my literature comparison table for 8–10 papers?",
    "What gaps usually exist in medical image screening studies?",
    "Check if my research gap logically follows from the papers I read.",
  ],
  M3: [
    "Which free public datasets are ethical under ICMR & DPDP Act 2023?",
    "How can I pair my vision model with an app, website, or AR tool in 1 semester?",
    "Review my proposed dataset split and validation plan.",
  ],
  M4: [
    "Which baseline models and metrics should I compare first?",
    "How do I design an ablation check for my model?",
    "My validation accuracy drops on local images — what should I check?",
  ],
  M5: [
    "Give me a clean section checklist for a Scopus Q3+ manuscript.",
    "Review my draft results table structure for clarity and UGC 2018 compliance.",
    "What error analysis cases should I include in my discussion?",
  ],
  M6: [
    "What checks must a journal pass before I submit (no APC, Scopus Q3+)?",
    "Review my final DPDP Act 2023 and ICMR ethics checklist.",
    "Help me verify if my manuscript aligns with a target journal's scope.",
  ],
};

const CitationShieldBlock: React.FC<{
  shield: CitationShieldSummary;
  onRetryItem?: (item: CitationCheckItem) => Promise<void>;
}> = ({ shield, onRetryItem }) => {
  const networkErrors =
    shield.networkErrors ??
    shield.items.filter((i) => i.status === "network_error").length;
  const [expanded, setExpanded] = useState(shield.notFound > 0 || networkErrors > 0);
  const [retryingIds, setRetryingIds] = useState<Record<string, boolean>>({});

  // Requirement: hide citation shield completely when a reply mentions no papers/citations
  if (shield.items.length === 0) {
    return null;
  }

  const handleRetry = async (item: CitationCheckItem) => {
    if (!onRetryItem || retryingIds[item.id]) return;
    setRetryingIds((prev) => ({ ...prev, [item.id]: true }));
    try {
      await onRetryItem(item);
    } finally {
      setRetryingIds((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  };

  return (
    <div className="mt-3.5 pt-3 border-t border-white/10 text-xs animate-fade-slide">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-slate-200 font-medium transition-colors cursor-pointer tabular-nums"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-[#2EC4B6]" />
          <span>
            Citation shield: {shield.verified} verified · {shield.notFound} not found ·{" "}
            {shield.toCheck} to check
            {networkErrors > 0 ? ` · ${networkErrors} network` : ""}
          </span>
          {expanded ? (
            <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          )}
        </button>
      </div>

      {shield.notFound > 0 && (
        <div className="mt-2.5 p-3 rounded-2xl border border-[#F87171]/40 bg-[#F87171]/10 text-rose-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-[#F87171] shrink-0 mt-0.5" />
          <span>
            Warning: {shield.notFound} citation{shield.notFound > 1 ? "s" : ""} could not be matched in Crossref or OpenAlex. Verify independently before relying on {shield.notFound > 1 ? "them" : "it"}.
          </span>
        </div>
      )}

      {networkErrors > 0 && (
        <div className="mt-2.5 p-3 rounded-2xl border border-slate-500/40 bg-slate-500/10 text-slate-200 flex items-start gap-2">
          <WifiOff className="w-4 h-4 text-slate-300 shrink-0 mt-0.5" />
          <span>
            Couldn&apos;t check {networkErrors} citation{networkErrors > 1 ? "s" : ""} (network error on both Crossref and OpenAlex). Use Retry below.
          </span>
        </div>
      )}

      {expanded && (
        <ul className="mt-2.5 space-y-2">
          {shield.items.map((item) => {
            const isRetrying = Boolean(retryingIds[item.id]);
            return (
              <li
                key={item.id}
                className="p-3 rounded-2xl border border-white/10 bg-white/[0.04] text-slate-200 space-y-1.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <span className="font-medium text-white break-words flex-1 min-w-[160px]">
                    {item.rawText}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap border ${
                        item.status === "verified"
                          ? "bg-[#34D399]/15 border-[#34D399]/40 text-[#34D399]"
                          : item.status === "not_found"
                          ? "bg-[#F87171]/15 border-[#F87171]/40 text-[#F87171]"
                          : item.status === "network_error"
                          ? "bg-slate-500/20 border-slate-400/40 text-slate-200"
                          : "bg-[#FBBF24]/15 border-[#FBBF24]/40 text-[#FBBF24]"
                      }`}
                    >
                      {item.status === "verified" && <CheckCircle2 className="w-3 h-3" />}
                      {item.status === "not_found" && <XCircle className="w-3 h-3" />}
                      {item.status === "network_error" && <WifiOff className="w-3 h-3" />}
                      {(item.status === "check" || item.status === "unverifiable") && (
                        <AlertTriangle className="w-3 h-3" />
                      )}
                      <span>
                        {item.status === "verified"
                          ? `Verified via ${item.source ?? "Crossref"}`
                          : item.status === "not_found"
                          ? "Not found"
                          : item.status === "network_error"
                          ? "Couldn't check (network)"
                          : item.status === "check"
                          ? "Check details"
                          : "To check"}
                      </span>
                    </span>

                    {item.status === "network_error" && onRetryItem && (
                      <button
                        type="button"
                        onClick={() => handleRetry(item)}
                        disabled={isRetrying}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border border-white/20 bg-white/[0.08] hover:bg-white/[0.15] text-white disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className={`w-3 h-3 ${isRetrying ? "animate-spin" : ""}`} />
                        <span>{isRetrying ? "Retrying..." : "Retry"}</span>
                      </button>
                    )}
                  </div>
                </div>

                {item.matchedTitle && (
                  <p className={item.status === "not_found" ? "text-rose-200" : "text-slate-300"}>
                    <span className={item.status === "not_found" ? "font-semibold text-[#F87171]" : ""}>
                      {item.status === "not_found"
                        ? `Closest record (${item.source ?? "Crossref"}): `
                        : `${item.source ?? "Crossref"} match: `}
                    </span>
                    {item.matchedTitle}
                    {item.matchedYear ? ` (${item.matchedYear})` : ""}
                    {typeof item.similarity === "number"
                      ? ` · ${Math.round(item.similarity * 100)}% match`
                      : ""}
                  </p>
                )}

                {item.matchedDoi && (
                  <a
                    href={`https://doi.org/${item.matchedDoi}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-[#2EC4B6] hover:underline"
                  >
                    <span>doi.org/{item.matchedDoi}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}

                {item.reason && (
                  <p
                    className={
                      item.status === "not_found"
                        ? "text-[#F87171] font-medium"
                        : item.status === "check"
                        ? "text-[#FBBF24]"
                        : "text-slate-400"
                    }
                  >
                    {item.reason}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

const MarkdownContent: React.FC<{ content: string }> = ({ content }) => (
  <div className="mentor-markdown text-base leading-relaxed text-slate-100">
    <ReactMarkdown
      components={{
        a: ({ href, children }) => (
          <a href={href} target="_blank" rel="noopener noreferrer">
            {children}
          </a>
        ),
      }}
    >
      {content}
    </ReactMarkdown>
  </div>
);

export const MentorChatTab: React.FC<MentorChatTabProps> = ({
  scholarCode,
  milestone,
  store,
  onStoreChange,
  onOpenMilestones,
}) => {
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [pendingUserMsg, setPendingUserMsg] = useState<ChatMessage | null>(null);
  const [streamingReply, setStreamingReply] = useState<string | null>(null);
  const [checkingCitationsIds, setCheckingCitationsIds] = useState<Record<string, boolean>>({});
  const [isSummarising, setIsSummarising] = useState(false);
  const [guardWarning, setGuardWarning] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [canRetrySend, setCanRetrySend] = useState(false);
  const [latestSummary, setLatestSummary] = useState<MilestoneSummaryRecord | null>(null);
  const threadEndRef = useRef<HTMLDivElement | null>(null);

  const messages: ChatMessage[] = store.chats[scholarCode]?.[milestone.id] ?? [];
  const dailyCount = getScholarDailyCount(store, scholarCode);
  const remainingToday = Math.max(0, DAILY_MESSAGE_LIMIT - dailyCount);
  const suggestions = MILESTONE_SUGGESTIONS[milestone.id] ?? MILESTONE_SUGGESTIONS.M1;

  useEffect(() => {
    setGuardWarning(null);
    setError(null);
    setCanRetrySend(false);
    setLatestSummary(null);
    setPendingUserMsg(null);
    setStreamingReply(null);
  }, [milestone.id]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, pendingUserMsg, streamingReply, isSending]);

  const sendMessageText = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || isSending) return;

    setError(null);
    setCanRetrySend(false);
    setGuardWarning(null);

    if (dailyCount >= DAILY_MESSAGE_LIMIT) {
      setError(`Daily limit of ${DAILY_MESSAGE_LIMIT} messages reached. Please continue tomorrow.`);
      return;
    }

    // Personal Data Guard check before calling AI
    const guard = checkPersonalDataGuard(text);
    if (guard.blocked) {
      const updated = incrementScholarBlockedCount(scholarCode);
      onStoreChange(updated);
      setGuardWarning(guard.reasons);
      return;
    }

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}-u`,
      role: "user",
      text,
      createdAt: new Date().toISOString(),
    };

    const milestoneIdAtSend = milestone.id;
    setPendingUserMsg(userMsg);
    setIsSending(true);
    setStreamingReply("");

    let replySaved = false;

    try {
      const historyForApi = [...messages, userMsg].map((m) => ({
        role: m.role,
        text: m.text,
      }));

      const { text: fullReply } = await streamMentorChatRequest(
        {
          messages: historyForApi,
          milestoneId: milestoneIdAtSend,
          milestoneTitle: milestone.title,
        },
        (partialText) => {
          setStreamingReply(partialText);
        }
      );

      const modelMsgId = `msg-${Date.now()}-m`;
      const modelMsg: ChatMessage = {
        id: modelMsgId,
        role: "model",
        text: fullReply,
        createdAt: new Date().toISOString(),
      };

      // Persist both user message and mentor reply together and ALWAYS show reply first
      const afterModelStore = appendChatMessages(
        scholarCode,
        milestoneIdAtSend,
        [userMsg, modelMsg],
        true
      );
      onStoreChange(afterModelStore);
      replySaved = true;
      setDraft("");
      setPendingUserMsg(null);
      setStreamingReply(null);
      setIsSending(false);

      // Run Citation Shield in background ONLY if the reply contains citations;
      // failures must NEVER block or hide the mentor's reply.
      try {
        if (hasAnyCitationCandidates(fullReply)) {
          setCheckingCitationsIds((prev) => ({ ...prev, [modelMsgId]: true }));
          runCitationShield(fullReply)
            .then((shield) => {
              const withShieldStore = updateMessageCitationShield(
                scholarCode,
                milestoneIdAtSend,
                modelMsgId,
                shield
              );
              onStoreChange(withShieldStore);
            })
            .catch((shieldErr) => {
              console.error("[Background Citation Shield Error]", shieldErr);
            })
            .finally(() => {
              setCheckingCitationsIds((prev) => {
                const next = { ...prev };
                delete next[modelMsgId];
                return next;
              });
            });
        }
      } catch (shieldOuterErr) {
        console.error("[Citation Shield Setup Error]", shieldOuterErr);
        setCheckingCitationsIds((prev) => {
          const next = { ...prev };
          delete next[modelMsgId];
          return next;
        });
      }
    } catch (err) {
      console.error("[MentorChatTab Send Error]", {
        milestoneId: milestoneIdAtSend,
        error: err,
      });
      const errMessage =
        err instanceof Error ? err.message : String(err || "Unknown error reaching ScholarMentor.");
      setError(errMessage);
      if (!replySaved) {
        // Keep the scholar's message in the input box and offer Try again
        setDraft(text);
        setCanRetrySend(true);
      }
    } finally {
      setPendingUserMsg(null);
      setStreamingReply(null);
      setIsSending(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendMessageText(draft);
  };

  const handleCreateSummary = async () => {
    if (isSummarising || messages.length === 0) return;
    setError(null);
    setCanRetrySend(false);
    setIsSummarising(true);
    try {
      const summaryData = await generateMilestoneSummaryRequest({
        messages: messages.map((m) => ({ role: m.role, text: m.text })),
        milestoneId: milestone.id,
        milestoneTitle: milestone.title,
      });

      const record: MilestoneSummaryRecord = {
        id: `sum-${Date.now()}`,
        scholarCode,
        milestoneId: milestone.id,
        projectIdea: summaryData.projectIdea,
        whatScholarDecided: summaryData.whatScholarDecided,
        openQuestions: summaryData.openQuestions,
        readyForReview: summaryData.readyForReview,
        status: "Submitted",
        submittedAt: new Date().toISOString(),
      };

      const updated = saveMilestoneSummary(record);
      onStoreChange(updated);
      setLatestSummary(record);
    } catch (err) {
      console.error("[MentorChatTab Summary Error]", err);
      setError(err instanceof Error ? err.message : "Could not generate milestone summary.");
    } finally {
      setIsSummarising(false);
    }
  };

  const handleRetryCitationItem = async (
    msg: ChatMessage,
    targetItem: CitationCheckItem
  ) => {
    if (!msg.citationShield) return;
    try {
      const updatedItem = await retrySingleCitationItem(targetItem);
      const nextItems = msg.citationShield.items.map((existing) =>
        existing.id === targetItem.id ? updatedItem : existing
      );
      const nextShield = summarizeCitationItems(nextItems);
      const updatedStore = updateMessageCitationShield(
        scholarCode,
        milestone.id,
        msg.id,
        nextShield
      );
      onStoreChange(updatedStore);
    } catch (err) {
      console.error("[MentorChatTab Retry Citation Error]", { item: targetItem, error: err });
    }
  };

  return (
    <div className="flex flex-col h-full animate-fade-slide">
      {/* Subheader */}
      <div className="glass-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white">
            {milestone.id}. {milestone.title}
          </h2>
          <p className="text-sm sm:text-base text-slate-300 mt-1">{milestone.description}</p>
        </div>

        <button
          type="button"
          onClick={handleCreateSummary}
          disabled={isSummarising || messages.filter((m) => m.role === "user").length === 0}
          className="inline-flex items-center gap-2 py-2.5 px-4 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 disabled:opacity-45 disabled:cursor-not-allowed text-sm font-semibold text-white transition-all hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FileCheck2 className="w-4 h-4 text-[#2EC4B6]" />
          <span>
            {isSummarising ? "Creating summary..." : "Create milestone summary for my supervisor"}
          </span>
        </button>
      </div>

      {/* Summary Submitted Confirmation */}
      {latestSummary && (
        <div className="mt-4 p-5 glass-card border-[#34D399]/35 bg-[#34D399]/10 space-y-3 animate-fade-slide">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-base font-semibold text-[#34D399]">
              <CheckCircle2 className="w-5 h-5" />
              <span>Milestone summary submitted to Dr. Jennyfer Susan M B</span>
            </div>
            <button
              type="button"
              onClick={onOpenMilestones}
              className="text-sm font-semibold text-[#2EC4B6] hover:underline whitespace-nowrap cursor-pointer"
            >
              View in My Milestones →
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm text-slate-200">
            <div>
              <span className="font-semibold text-white">Project idea: </span>
              {latestSummary.projectIdea}
            </div>
            <div>
              <span className="font-semibold text-white">What the scholar decided: </span>
              {latestSummary.whatScholarDecided}
            </div>
            <div>
              <span className="font-semibold text-white">Open questions: </span>
              {latestSummary.openQuestions}
            </div>
            <div>
              <span className="font-semibold text-white">Ready for review? </span>
              {latestSummary.readyForReview}
            </div>
          </div>
        </div>
      )}

      {/* Chat Thread */}
      <div className="flex-1 overflow-y-auto py-6 space-y-5 min-h-[340px]">
        {messages.length === 0 && !pendingUserMsg && streamingReply === null ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-xl mx-auto py-10 space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#2EC4B6] to-[#6366F1] flex items-center justify-center shadow-lg shadow-teal-500/20">
              <GraduationCap className="w-6 h-6 text-white" />
            </div>
            <h3 className="text-xl font-bold text-white">
              Start {milestone.id}: {milestone.title}
            </h3>
            <p className="text-base text-slate-300 leading-relaxed">
              Share your idea, dataset thought, or draft in English or Tanglish. ScholarMentor asks guiding questions, checks cited papers live with Crossref &amp; OpenAlex, and helps you prepare for supervisor review.
            </p>
          </div>
        ) : (
          messages.map((msg) =>
            msg.role === "user" ? (
              <div key={msg.id} className="flex justify-end animate-fade-slide">
                <div className="max-w-2xl rounded-[20px] rounded-tr-md px-5 py-3.5 bg-gradient-to-br from-[#2EC4B6] to-[#3B82F6] text-white shadow-lg shadow-teal-950/30">
                  <div className="flex items-center justify-between gap-4 mb-1 text-xs text-white/80">
                    <span className="font-semibold">Scholar {scholarCode}</span>
                    <span className="tabular-nums">
                      {new Date(msg.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <p className="text-base leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                </div>
              </div>
            ) : (
              <div key={msg.id} className="flex items-start gap-3 animate-fade-slide">
                <div
                  className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#2EC4B6] to-[#6366F1] flex items-center justify-center shrink-0 mt-1 shadow-md shadow-indigo-500/20"
                  aria-hidden="true"
                >
                  <Sparkles className="w-4 h-4 text-white" />
                </div>
                <div className="max-w-3xl glass-card rounded-tl-md px-5 py-4">
                  <div className="flex items-center justify-between gap-4 mb-2 text-xs text-slate-400">
                    <span className="font-semibold text-[#5EEAD4]">ScholarMentor</span>
                    <span className="tabular-nums">
                      {new Date(msg.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <MarkdownContent content={msg.text} />

                  {/* Citation shield: ONLY rendered when at least one citation exists */}
                  {msg.citationShield && msg.citationShield.items.length > 0 && (
                    <CitationShieldBlock
                      shield={msg.citationShield}
                      onRetryItem={(item) => handleRetryCitationItem(msg, item)}
                    />
                  )}

                  {!msg.citationShield && checkingCitationsIds[msg.id] && (
                    <div className="mt-3 pt-2.5 border-t border-white/10 text-xs text-slate-400">
                      Checking citations against Crossref &amp; OpenAlex...
                    </div>
                  )}
                </div>
              </div>
            )
          )
        )}

        {pendingUserMsg && (
          <div className="flex justify-end animate-fade-slide opacity-90">
            <div className="max-w-2xl rounded-[20px] rounded-tr-md px-5 py-3.5 bg-gradient-to-br from-[#2EC4B6] to-[#3B82F6] text-white shadow-lg shadow-teal-950/30">
              <div className="flex items-center justify-between gap-4 mb-1 text-xs text-white/80">
                <span className="font-semibold">Scholar {scholarCode}</span>
                <span className="tabular-nums">Sending...</span>
              </div>
              <p className="text-base leading-relaxed whitespace-pre-wrap">{pendingUserMsg.text}</p>
            </div>
          </div>
        )}

        {isSending && (
          <div className="flex items-start gap-3 animate-fade-slide">
            <div
              className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#2EC4B6] to-[#6366F1] flex items-center justify-center shrink-0 mt-1"
              aria-hidden="true"
            >
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div className="max-w-3xl glass-card rounded-tl-md px-5 py-4">
              <div className="text-xs font-semibold text-[#5EEAD4] mb-2">ScholarMentor</div>
              {streamingReply ? (
                <MarkdownContent content={streamingReply} />
              ) : (
                <div className="flex items-center gap-1.5 py-1" aria-label="ScholarMentor is typing">
                  <span className="w-2 h-2 rounded-full bg-[#2EC4B6] typing-dot" />
                  <span className="w-2 h-2 rounded-full bg-[#2EC4B6] typing-dot-2" />
                  <span className="w-2 h-2 rounded-full bg-[#2EC4B6] typing-dot-3" />
                </div>
              )}
            </div>
          </div>
        )}
        <div ref={threadEndRef} />
      </div>

      {/* Personal Data Guard Warning */}
      {guardWarning && (
        <div
          role="alert"
          className="mb-3 p-4 rounded-2xl border border-[#F87171]/40 bg-[#F87171]/10 text-rose-100 text-sm flex items-start gap-3 animate-fade-slide"
        >
          <ShieldAlert className="w-5 h-5 text-[#F87171] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-white">Message blocked by Personal Data Guard</p>
            <p className="text-rose-200">
              Detected: {guardWarning.join(", ")}. Never share phone numbers, Aadhaar, emails, PAN, or patient details. Edit your message to remove personal identifiers before sending.
            </p>
          </div>
        </div>
      )}

      {/* API / Quota Error */}
      {error && (
        <div
          role="alert"
          className="mb-3 p-4 rounded-2xl border border-[#FBBF24]/40 bg-[#FBBF24]/10 text-amber-100 text-sm flex flex-wrap items-start justify-between gap-3 animate-fade-slide"
        >
          <div className="flex items-start gap-2.5 flex-1 min-w-[200px]">
            <AlertTriangle className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5" />
            <span className="break-words">{error}</span>
          </div>
          {canRetrySend && draft.trim() && (
            <button
              type="button"
              disabled={isSending}
              onClick={() => sendMessageText(draft)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-semibold text-white transition-colors shrink-0 cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Try again</span>
            </button>
          )}
        </div>
      )}

      {/* 3 Suggestion Chips for Current Milestone */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {suggestions.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            disabled={isSending || remainingToday === 0}
            onClick={() => setDraft(suggestion)}
            className="px-3.5 py-1.5 rounded-full bg-white/[0.05] hover:bg-white/[0.11] border border-white/10 text-xs sm:text-sm text-slate-300 hover:text-white transition-all hover:-translate-y-0.5 cursor-pointer text-left disabled:opacity-45"
          >
            {suggestion}
          </button>
        ))}
      </div>

      {/* Composer */}
      <form onSubmit={handleSend} className="glass-card p-3">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
          <div className="flex-1">
            <label htmlFor="mentor-chat-input" className="sr-only">
              Message ScholarMentor
            </label>
            <textarea
              id="mentor-chat-input"
              rows={2}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend(e);
                }
              }}
              disabled={remainingToday === 0 || isSending}
              placeholder={
                remainingToday === 0
                  ? "Daily limit of 40 messages reached."
                  : `Message ScholarMentor for ${milestone.id} (Enter to send, Shift+Enter for new line)...`
              }
              className="w-full px-3.5 py-2.5 text-base bg-transparent text-white placeholder:text-slate-500 focus:outline-none resize-none disabled:opacity-50"
            />
          </div>
          <button
            type="submit"
            disabled={!draft.trim() || isSending || remainingToday === 0}
            className="inline-flex items-center justify-center gap-2 py-3 px-6 rounded-2xl bg-gradient-to-r from-[#2EC4B6] to-[#6366F1] hover:opacity-95 disabled:opacity-45 disabled:cursor-not-allowed text-white text-base font-semibold shadow-lg shadow-teal-500/20 transition-all hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>{isSending ? "Sending..." : "Send"}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
