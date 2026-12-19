import React, { useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import {
  Activity,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  FileSearch,
  Info,
  LogOut,
  MessageSquare,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  MILESTONES,
  MilestoneId,
  MilestoneSummaryRecord,
  StoreState,
} from "../types";
import {
  downloadCsv,
  getApprovedMilestonesForScholar,
  reviewMilestoneSummary,
} from "../utils/storage";
import { AboutModal, BrandLogo } from "./BrandAndAbout";

type SupervisorTab = "overview" | "queue" | "conversations" | "feedback";

interface SupervisorDashboardProps {
  store: StoreState;
  onStoreChange: (nextStore: StoreState) => void;
  onLogout: () => void;
}

const CHART_TOOLTIP_STYLE = {
  backgroundColor: "#0F172A",
  border: "1px solid rgba(255,255,255,0.15)",
  borderRadius: "12px",
  color: "#F8FAFC",
  fontSize: "13px",
};

const ReviewCard: React.FC<{
  item: MilestoneSummaryRecord;
  onReview: (
    id: string,
    status: "Approved" | "Returned",
    rating: number,
    comment: string
  ) => void;
}> = ({ item, onReview }) => {
  const [rating, setRating] = useState<number>(item.supervisorRating ?? 4);
  const [comment, setComment] = useState<string>(item.supervisorComment ?? "");
  const milestoneTitle =
    MILESTONES.find((m) => m.id === item.milestoneId)?.title ?? item.milestoneId;

  return (
    <article className="glass-card p-6 space-y-5 animate-fade-slide">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-0.5 rounded-full bg-gradient-to-r from-[#2EC4B6]/20 to-[#6366F1]/20 border border-[#2EC4B6]/40 text-xs font-mono font-bold text-[#5EEAD4]">
              {item.scholarCode}
            </span>
            <span className="px-3 py-0.5 rounded-full bg-white/10 border border-white/10 text-xs font-mono font-semibold text-white">
              {item.milestoneId}
            </span>
            <span className="text-xs text-slate-400 tabular-nums">
              Submitted {new Date(item.submittedAt).toLocaleString()}
            </span>
          </div>
          <h3 className="text-xl font-bold text-white">
            {item.milestoneId}. {milestoneTitle}
          </h3>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm font-semibold border whitespace-nowrap shrink-0 self-start sm:self-center ${
            item.status === "Approved"
              ? "bg-[#34D399]/15 border-[#34D399]/40 text-[#34D399]"
              : item.status === "Returned"
              ? "bg-[#FBBF24]/15 border-[#FBBF24]/40 text-[#FBBF24]"
              : "bg-[#2EC4B6]/15 border-[#2EC4B6]/40 text-[#5EEAD4]"
          }`}
        >
          {item.status === "Approved" && <CheckCircle2 className="w-4 h-4" />}
          {item.status === "Returned" && <RotateCcw className="w-4 h-4" />}
          {item.status === "Submitted" && <Clock className="w-4 h-4" />}
          <span>{item.status}</span>
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-base">
        <div className="glass-card-subtle p-4">
          <div className="text-xs font-semibold text-[#2EC4B6]">Project idea</div>
          <p className="text-slate-200 mt-1 leading-relaxed">{item.projectIdea}</p>
        </div>
        <div className="glass-card-subtle p-4">
          <div className="text-xs font-semibold text-[#2EC4B6]">What the scholar decided</div>
          <p className="text-slate-200 mt-1 leading-relaxed">{item.whatScholarDecided}</p>
        </div>
        <div className="glass-card-subtle p-4">
          <div className="text-xs font-semibold text-[#2EC4B6]">Open questions</div>
          <p className="text-slate-200 mt-1 leading-relaxed">{item.openQuestions}</p>
        </div>
        <div className="glass-card-subtle p-4">
          <div className="text-xs font-semibold text-[#2EC4B6]">Ready for review?</div>
          <p className="text-slate-200 mt-1 leading-relaxed">{item.readyForReview}</p>
        </div>
      </div>

      <div className="pt-4 border-t border-white/10 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold text-slate-200">Rubric rating:</span>
            <div className="flex items-center gap-1" role="radiogroup" aria-label="Rubric rating 1 to 5 stars">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  aria-label={`${n} stars`}
                  className="p-1 rounded-lg hover:bg-white/10 transition-transform hover:scale-110 cursor-pointer"
                >
                  <Star
                    className={`w-6 h-6 transition-colors ${
                      n <= rating
                        ? "fill-[#FBBF24] text-[#FBBF24]"
                        : "text-slate-600 hover:text-slate-400"
                    }`}
                  />
                </button>
              ))}
              <span className="ml-2 font-mono text-sm font-semibold text-white tabular-nums">
                {rating} / 5
              </span>
            </div>
          </div>

          {item.reviewedAt && (
            <span className="text-xs text-slate-400 tabular-nums">
              Last reviewed {new Date(item.reviewedAt).toLocaleString()}
            </span>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`comment-${item.id}`}
            className="block text-sm font-medium text-slate-200"
          >
            Supervisor comment
          </label>
          <textarea
            id={`comment-${item.id}`}
            rows={2}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Write constructive review feedback or next steps..."
            className="w-full px-4 py-3 text-base bg-white/[0.06] border border-white/15 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#2EC4B6]/40 focus:border-[#2EC4B6]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onReview(item.id, "Approved", rating, comment)}
            className="inline-flex items-center gap-2 py-2.5 px-5 rounded-xl bg-[#34D399] hover:bg-[#22C55E] text-[#06121E] text-sm font-bold transition-all hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Approve</span>
          </button>
          <button
            type="button"
            onClick={() => onReview(item.id, "Returned", rating, comment)}
            className="inline-flex items-center gap-2 py-2.5 px-5 rounded-xl bg-[#FBBF24]/15 hover:bg-[#FBBF24]/25 border border-[#FBBF24]/40 text-[#FBBF24] text-sm font-bold transition-all hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Return</span>
          </button>
        </div>
      </div>
    </article>
  );
};

export const SupervisorDashboard: React.FC<SupervisorDashboardProps> = ({
  store,
  onStoreChange,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<SupervisorTab>("overview");
  const [queueFilter, setQueueFilter] = useState<"pending" | "all">("pending");
  const [aboutOpen, setAboutOpen] = useState(false);

  const scholarList = Object.values(store.scholars).sort((a, b) =>
    a.code.localeCompare(b.code)
  );
  const [selectedScholar, setSelectedScholar] = useState<string>(
    scholarList[0]?.code ?? ""
  );
  const [selectedMilestone, setSelectedMilestone] = useState<MilestoneId>("M1");

  const metrics = useMemo(() => {
    const activeScholars = scholarList.length;
    const sessions = scholarList.reduce((acc, s) => acc + s.sessionsCount, 0);
    const messagesBlocked = scholarList.reduce(
      (acc, s) => acc + s.blockedMessagesCount,
      0
    );

    let questionsAsked = 0;
    let aiPapersMentioned = 0;
    let aiVerified = 0;
    let aiNotFound = 0;
    let aiToCheck = 0;

    for (const scholarChats of Object.values(store.chats)) {
      for (const msgs of Object.values(scholarChats)) {
        for (const msg of msgs) {
          if (msg.role === "user") {
            questionsAsked += 1;
          } else if (msg.role === "model" && msg.citationShield) {
            aiVerified += msg.citationShield.verified;
            aiNotFound += msg.citationShield.notFound;
            aiToCheck += msg.citationShield.toCheck;
            aiPapersMentioned +=
              msg.citationShield.verified +
              msg.citationShield.notFound +
              msg.citationShield.toCheck;
          }
        }
      }
    }

    const approvedKeys = new Set<string>();
    for (const summary of store.milestoneSummaries) {
      if (summary.status === "Approved") {
        approvedKeys.add(`${summary.scholarCode}:${summary.milestoneId}`);
      }
    }
    const milestonesApproved = approvedKeys.size;

    const avgClarity =
      store.feedbacks.length > 0
        ? (
            store.feedbacks.reduce((acc, f) => acc + f.clarity, 0) /
            store.feedbacks.length
          ).toFixed(2)
        : "0";

    const hallucinationRate =
      aiPapersMentioned > 0
        ? ((aiNotFound / aiPapersMentioned) * 100).toFixed(1)
        : "0";

    const refsChecked = store.referenceLogs.reduce(
      (acc, r) => acc + r.totalChecked,
      0
    );
    const refsFlagged = store.referenceLogs.reduce(
      (acc, r) => acc + r.checkDetailsCount + r.notFoundCount,
      0
    );

    const paperSearches = store.paperSearchLogs.length;
    const journalsChecked = store.journalLogs.length;

    return {
      activeScholars,
      sessions,
      questionsAsked,
      milestonesApproved,
      avgClarity,
      messagesBlocked,
      aiPapersMentioned,
      aiVerified,
      aiNotFound,
      aiToCheck,
      hallucinationRate,
      refsChecked,
      refsFlagged,
      paperSearches,
      journalsChecked,
    };
  }, [store, scholarList]);

  const perScholarRows = useMemo(() => {
    return scholarList.map((scholar) => {
      const chats = store.chats[scholar.code];
      let questions = 0;
      let mentioned = 0;
      let verified = 0;
      let notFound = 0;

      if (chats) {
        for (const msgs of Object.values(chats)) {
          for (const msg of msgs) {
            if (msg.role === "user") questions += 1;
            if (msg.role === "model" && msg.citationShield) {
              verified += msg.citationShield.verified;
              notFound += msg.citationShield.notFound;
              mentioned +=
                msg.citationShield.verified +
                msg.citationShield.notFound +
                msg.citationShield.toCheck;
            }
          }
        }
      }

      const approvedCount = getApprovedMilestonesForScholar(store, scholar.code).size;

      const sRefLogs = store.referenceLogs.filter((r) => r.scholarCode === scholar.code);
      const refsChecked = sRefLogs.reduce((acc, r) => acc + r.totalChecked, 0);
      const refsFlagged = sRefLogs.reduce(
        (acc, r) => acc + r.checkDetailsCount + r.notFoundCount,
        0
      );

      const paperSearches = store.paperSearchLogs.filter(
        (p) => p.scholarCode === scholar.code
      ).length;
      const journalsChecked = store.journalLogs.filter(
        (j) => j.scholarCode === scholar.code
      ).length;

      const sFeedbacks = store.feedbacks.filter((f) => f.scholarCode === scholar.code);
      const clarity =
        sFeedbacks.length > 0
          ? (
              sFeedbacks.reduce((acc, f) => acc + f.clarity, 0) / sFeedbacks.length
            ).toFixed(1)
          : "0";

      return {
        code: scholar.code,
        sessions: scholar.sessionsCount,
        questions,
        approvedCount,
        blocked: scholar.blockedMessagesCount,
        mentioned,
        verified,
        notFound,
        refsChecked,
        refsFlagged,
        paperSearches,
        journalsChecked,
        clarity,
        lastActiveAt: scholar.lastActiveAt,
      };
    });
  }, [scholarList, store]);

  // Chart datasets
  const sessionsChartData = useMemo(
    () => perScholarRows.map((r) => ({ scholar: r.code, sessions: r.sessions })),
    [perScholarRows]
  );

  const citationDonutData = useMemo(() => {
    const data = [
      { name: "Verified", value: metrics.aiVerified, color: "#34D399" },
      { name: "Not found", value: metrics.aiNotFound, color: "#F87171" },
      { name: "To check", value: metrics.aiToCheck, color: "#FBBF24" },
    ];
    return data.filter((d) => d.value > 0);
  }, [metrics]);

  const rubricLineData = useMemo(() => {
    return store.milestoneSummaries
      .filter((s) => s.supervisorRating !== undefined && s.reviewedAt)
      .sort(
        (a, b) =>
          new Date(a.reviewedAt!).getTime() - new Date(b.reviewedAt!).getTime()
      )
      .map((s, idx) => ({
        label: `${s.scholarCode} ${s.milestoneId} (#${idx + 1})`,
        rating: s.supervisorRating!,
      }));
  }, [store.milestoneSummaries]);

  const pendingReviewsCount = store.milestoneSummaries.filter(
    (s) => s.status === "Submitted"
  ).length;

  const visibleQueue =
    queueFilter === "pending"
      ? store.milestoneSummaries.filter((s) => s.status === "Submitted")
      : store.milestoneSummaries;

  const handleReview = (
    id: string,
    status: "Approved" | "Returned",
    rating: number,
    comment: string
  ) => {
    const nextStore = reviewMilestoneSummary(id, status, rating, comment);
    onStoreChange(nextStore);
  };

  const activeConversationScholar =
    selectedScholar && store.scholars[selectedScholar]
      ? selectedScholar
      : scholarList[0]?.code ?? "";

  const activeConversationMessages = activeConversationScholar
    ? store.chats[activeConversationScholar]?.[selectedMilestone] ?? []
    : [];

  // CSV Exports
  const handleExportScholarsCsv = () => {
    downloadCsv(
      "scholarmentor_scholars_summary.csv",
      [
        "Scholar Code",
        "Sessions",
        "Questions Asked",
        "Milestones Approved",
        "Messages Blocked",
        "AI Citations Mentioned",
        "AI Citations Verified",
        "AI Citations Not Found",
        "Refs Checked",
        "Refs Flagged",
        "Paper Searches",
        "Journals Checked",
        "Avg Clarity",
        "Last Active",
      ],
      perScholarRows.map((r) => [
        r.code,
        r.sessions,
        r.questions,
        r.approvedCount,
        r.blocked,
        r.mentioned,
        r.verified,
        r.notFound,
        r.refsChecked,
        r.refsFlagged,
        r.paperSearches,
        r.journalsChecked,
        r.clarity,
        r.lastActiveAt,
      ])
    );
  };

  const handleExportReviewsCsv = () => {
    downloadCsv(
      "scholarmentor_milestone_reviews.csv",
      [
        "ID",
        "Scholar Code",
        "Milestone",
        "Status",
        "Submitted At",
        "Reviewed At",
        "Rubric Rating",
        "Supervisor Comment",
        "Project Idea",
        "What Scholar Decided",
        "Open Questions",
        "Ready For Review",
      ],
      store.milestoneSummaries.map((s) => [
        s.id,
        s.scholarCode,
        s.milestoneId,
        s.status,
        s.submittedAt,
        s.reviewedAt ?? "",
        s.supervisorRating ?? "",
        s.supervisorComment ?? "",
        s.projectIdea,
        s.whatScholarDecided,
        s.openQuestions,
        s.readyForReview,
      ])
    );
  };

  const handleExportChatsCsv = () => {
    const rows: Array<Array<string | number>> = [];
    for (const [code, milestonesMap] of Object.entries(store.chats)) {
      for (const [mId, msgs] of Object.entries(milestonesMap)) {
        for (const msg of msgs) {
          rows.push([
            code,
            mId,
            msg.role,
            msg.createdAt,
            msg.text,
            msg.citationShield?.verified ?? 0,
            msg.citationShield?.notFound ?? 0,
            msg.citationShield?.toCheck ?? 0,
          ]);
        }
      }
    }
    downloadCsv(
      "scholarmentor_conversations.csv",
      [
        "Scholar Code",
        "Milestone",
        "Role",
        "Timestamp",
        "Message",
        "Citations Verified",
        "Citations Not Found",
        "Citations To Check",
      ],
      rows
    );
  };

  const handleExportFeedbackCsv = () => {
    downloadCsv(
      "scholarmentor_feedback.csv",
      [
        "Scholar Code",
        "Uses Count",
        "Most Helpful Milestone",
        "Clarity (1-5)",
        "Time Saved (1-5)",
        "One Sentence",
        "Consent To Quote Anonymously",
        "Submitted At",
      ],
      store.feedbacks.map((f) => [
        f.scholarCode,
        f.usesCount,
        f.mostHelpfulMilestone,
        f.clarity,
        f.timeSaved,
        f.oneSentence,
        f.consentToQuote ? "Yes" : "No",
        f.createdAt,
      ])
    );
  };

  return (
    <div className="min-h-screen text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 bg-[#0B1220]/85 backdrop-blur-xl border-b border-white/10 px-4 sm:px-8 py-3.5">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <BrandLogo size="sm" />

          <nav className="flex items-center gap-2 overflow-x-auto" aria-label="Supervisor sections">
            {[
              { id: "overview" as const, label: "Overview & Metrics", icon: BarChart3 },
              {
                id: "queue" as const,
                label: `Review Queue (${pendingReviewsCount})`,
                icon: FileCheck2,
              },
              { id: "conversations" as const, label: "Conversations", icon: MessageSquare },
              {
                id: "feedback" as const,
                label: `Feedback (${store.feedbacks.length})`,
                icon: Star,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                    isActive
                      ? "bg-gradient-to-r from-[#2EC4B6] to-[#6366F1] text-white shadow-lg shadow-teal-500/15"
                      : "bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-slate-300 hover:text-white"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-slate-200 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Info className="w-3.5 h-3.5 text-[#2EC4B6]" />
              <span>About</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-slate-200 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto p-4 sm:p-8 space-y-8">
        {/* Header + CSV Export Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#2EC4B6]">
              Supervisor Dashboard · Dr. Jennyfer Susan M B
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-white mt-0.5">
              PG Research Supervision &amp; Evidence Audit
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { label: "Scholars CSV", onClick: handleExportScholarsCsv },
              { label: "Reviews CSV", onClick: handleExportReviewsCsv },
              { label: "Chats CSV", onClick: handleExportChatsCsv },
              { label: "Feedback CSV", onClick: handleExportFeedbackCsv },
            ].map((btn) => (
              <button
                key={btn.label}
                type="button"
                onClick={btn.onClick}
                className="inline-flex items-center gap-1.5 py-2 px-3.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-slate-200 transition-all hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#2EC4B6]" />
                <span>{btn.label}</span>
              </button>
            ))}
          </div>
        </div>

        {activeTab === "overview" && (
          <div className="space-y-8 animate-fade-slide">
            {/* Primary KPI Tiles */}
            <section aria-label="Core supervision metrics" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {[
                { label: "Active scholars", value: metrics.activeScholars, icon: Users, color: "text-[#2EC4B6]" },
                { label: "Sessions", value: metrics.sessions, icon: Activity, color: "text-[#6366F1]" },
                { label: "Questions asked", value: metrics.questionsAsked, icon: MessageSquare, color: "text-sky-400" },
                { label: "Milestones approved", value: metrics.milestonesApproved, icon: CheckCircle2, color: "text-[#34D399]" },
                { label: "Average clarity", value: metrics.avgClarity, icon: Sparkles, color: "text-[#FBBF24]" },
                { label: "Messages blocked", value: metrics.messagesBlocked, icon: ShieldAlert, color: "text-[#F87171]" },
              ].map((kpi) => {
                const Icon = kpi.icon;
                return (
                  <div key={kpi.label} className="glass-card p-5 space-y-2 transition-all hover:-translate-y-0.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-400">{kpi.label}</span>
                      <Icon className={`w-4 h-4 ${kpi.color}`} />
                    </div>
                    <div className="text-3xl font-mono font-bold text-white tabular-nums">
                      {kpi.value}
                    </div>
                  </div>
                );
              })}
            </section>

            {/* Citation Shield & Tools KPIs */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="glass-card p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-white">Citation Shield Audit</h2>
                    <p className="text-xs text-slate-400">
                      Crossref &amp; OpenAlex verification across papers mentioned in AI replies
                    </p>
                  </div>
                  <ShieldCheck className="w-5 h-5 text-[#2EC4B6]" />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                  <div className="glass-card-subtle p-3.5">
                    <div className="text-xs text-slate-400">Papers mentioned</div>
                    <div className="text-2xl font-mono font-bold text-white mt-1 tabular-nums">
                      {metrics.aiPapersMentioned}
                    </div>
                  </div>
                  <div className="glass-card-subtle p-3.5">
                    <div className="text-xs text-slate-400">Verified</div>
                    <div className="text-2xl font-mono font-bold text-[#34D399] mt-1 tabular-nums">
                      {metrics.aiVerified}
                    </div>
                  </div>
                  <div className="glass-card-subtle p-3.5">
                    <div className="text-xs text-slate-400">Not found</div>
                    <div className="text-2xl font-mono font-bold text-[#F87171] mt-1 tabular-nums">
                      {metrics.aiNotFound}
                    </div>
                  </div>
                  <div className="glass-card-subtle p-3.5">
                    <div className="text-xs text-slate-400">Hallucination rate</div>
                    <div className="text-2xl font-mono font-bold text-white mt-1 tabular-nums">
                      {metrics.hallucinationRate}%
                    </div>
                  </div>
                </div>
              </div>

              <div className="glass-card p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-white">Scholarly Tool Activity</h2>
                    <p className="text-xs text-slate-400">
                      Reference Checker, OpenAlex Paper Discovery, and Journal Checker
                    </p>
                  </div>
                  <BookOpen className="w-5 h-5 text-[#6366F1]" />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                  <div className="glass-card-subtle p-3.5">
                    <div className="text-xs text-slate-400 flex items-center gap-1">
                      <FileSearch className="w-3.5 h-3.5 text-slate-400" />
                      <span>Refs checked</span>
                    </div>
                    <div className="text-2xl font-mono font-bold text-white mt-1 tabular-nums">
                      {metrics.refsChecked}
                    </div>
                  </div>
                  <div className="glass-card-subtle p-3.5">
                    <div className="text-xs text-slate-400">Refs flagged</div>
                    <div className="text-2xl font-mono font-bold text-[#FBBF24] mt-1 tabular-nums">
                      {metrics.refsFlagged}
                    </div>
                  </div>
                  <div className="glass-card-subtle p-3.5">
                    <div className="text-xs text-slate-400">Paper searches</div>
                    <div className="text-2xl font-mono font-bold text-white mt-1 tabular-nums">
                      {metrics.paperSearches}
                    </div>
                  </div>
                  <div className="glass-card-subtle p-3.5">
                    <div className="text-xs text-slate-400 flex items-center gap-1">
                      <Award className="w-3.5 h-3.5 text-slate-400" />
                      <span>Journals checked</span>
                    </div>
                    <div className="text-2xl font-mono font-bold text-white mt-1 tabular-nums">
                      {metrics.journalsChecked}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Recharts Analytics Row */}
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* 1. Sessions per scholar (Bar) */}
              <div className="glass-card p-6 space-y-4">
                <div>
                  <h3 className="text-base font-bold text-white">Sessions per Scholar</h3>
                  <p className="text-xs text-slate-400">Sign-in sessions recorded by scholar code</p>
                </div>
                {sessionsChartData.length === 0 ? (
                  <div className="h-56 flex items-center justify-center text-center text-sm text-slate-400 px-4">
                    No scholar sessions yet. Bar chart appears once a scholar signs in.
                  </div>
                ) : (
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={sessionsChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                        <XAxis dataKey="scholar" stroke="#94A3B8" fontSize={12} />
                        <YAxis stroke="#94A3B8" fontSize={12} allowDecimals={false} />
                        <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                        <Bar dataKey="sessions" fill="#2EC4B6" radius={[8, 8, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              {/* 2. Citation-shield results (Donut) */}
              <div className="glass-card p-6 space-y-4">
                <div>
                  <h3 className="text-base font-bold text-white">Citation Shield Results</h3>
                  <p className="text-xs text-slate-400">Verified vs Not Found vs To Check</p>
                </div>
                {citationDonutData.length === 0 ? (
                  <div className="h-56 flex items-center justify-center text-center text-sm text-slate-400 px-4">
                    No AI citations audited yet. Donut chart appears when replies cite papers.
                  </div>
                ) : (
                  <div className="h-56 w-full flex flex-col items-center justify-center">
                    <ResponsiveContainer width="100%" height="82%">
                      <PieChart>
                        <Pie
                          data={citationDonutData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={48}
                          outerRadius={74}
                          paddingAngle={3}
                        >
                          {citationDonutData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="flex items-center gap-4 text-xs text-slate-300 tabular-nums">
                      {citationDonutData.map((d) => (
                        <span key={d.name} className="inline-flex items-center gap-1.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: d.color }}
                          />
                          <span>
                            {d.name}: {d.value}
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* 3. Rubric ratings over time (Line) */}
              <div className="glass-card p-6 space-y-4">
                <div>
                  <h3 className="text-base font-bold text-white">Rubric Ratings Over Time</h3>
                  <p className="text-xs text-slate-400">Supervisor scores (1–5) across reviews</p>
                </div>
                {rubricLineData.length === 0 ? (
                  <div className="h-56 flex items-center justify-center text-center text-sm text-slate-400 px-4">
                    No milestone reviews scored yet. Line chart appears after approving or returning a milestone.
                  </div>
                ) : (
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={rubricLineData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                        <XAxis dataKey="label" stroke="#94A3B8" fontSize={11} />
                        <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} stroke="#94A3B8" fontSize={12} />
                        <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                        <Line
                          type="monotone"
                          dataKey="rating"
                          stroke="#6366F1"
                          strokeWidth={3}
                          dot={{ r: 4, fill: "#2EC4B6" }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </section>

            {/* Per-Scholar Table */}
            <section className="space-y-3">
              <h2 className="text-xl font-bold text-white">Per-Scholar Activity</h2>
              <div className="glass-card overflow-hidden">
                {perScholarRows.length === 0 ? (
                  <div className="p-10 text-center text-base text-slate-400">
                    No active scholars yet. Metrics will appear here once scholars sign in and start working.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-white/10 bg-white/[0.04] text-xs font-semibold text-slate-300">
                          <th className="py-3.5 px-4">Scholar</th>
                          <th className="py-3.5 px-3 text-right">Sessions</th>
                          <th className="py-3.5 px-3 text-right">Questions</th>
                          <th className="py-3.5 px-3 text-right">Approved</th>
                          <th className="py-3.5 px-3 text-right">Blocked</th>
                          <th className="py-3.5 px-3 text-right">AI Verified / Not Found</th>
                          <th className="py-3.5 px-3 text-right">Refs Checked / Flagged</th>
                          <th className="py-3.5 px-3 text-right">Papers / Journals</th>
                          <th className="py-3.5 px-3 text-right">Clarity</th>
                          <th className="py-3.5 px-4 text-right">Last Active</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/10 tabular-nums">
                        {perScholarRows.map((row) => (
                          <tr key={row.code} className="hover:bg-white/[0.04]">
                            <td className="py-3.5 px-4 font-mono font-bold text-[#5EEAD4]">
                              {row.code}
                            </td>
                            <td className="py-3.5 px-3 text-right font-mono">{row.sessions}</td>
                            <td className="py-3.5 px-3 text-right font-mono">{row.questions}</td>
                            <td className="py-3.5 px-3 text-right font-mono text-[#34D399]">
                              {row.approvedCount} / 6
                            </td>
                            <td className="py-3.5 px-3 text-right font-mono text-[#F87171]">
                              {row.blocked}
                            </td>
                            <td className="py-3.5 px-3 text-right font-mono">
                              {row.verified} / {row.notFound}
                            </td>
                            <td className="py-3.5 px-3 text-right font-mono">
                              {row.refsChecked} / {row.refsFlagged}
                            </td>
                            <td className="py-3.5 px-3 text-right font-mono">
                              {row.paperSearches} / {row.journalsChecked}
                            </td>
                            <td className="py-3.5 px-3 text-right font-mono">{row.clarity}</td>
                            <td className="py-3.5 px-4 text-right text-xs text-slate-400">
                              {new Date(row.lastActiveAt).toLocaleDateString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {activeTab === "queue" && (
          <section className="space-y-5 animate-fade-slide">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold text-white">Milestone Review Queue</h2>
                <p className="text-sm text-slate-400 mt-0.5">
                  Score each submission from 1–5 stars, add feedback, and approve or return for revision.
                </p>
              </div>

              <div className="inline-flex items-center gap-1.5 p-1.5 rounded-full bg-white/[0.05] border border-white/10 self-start">
                <button
                  type="button"
                  onClick={() => setQueueFilter("pending")}
                  className={`px-4 py-1.5 text-xs font-semibold rounded-full transition-all whitespace-nowrap cursor-pointer tabular-nums ${
                    queueFilter === "pending"
                      ? "bg-gradient-to-r from-[#2EC4B6] to-[#6366F1] text-white"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  Pending Review ({pendingReviewsCount})
                </button>
                <button
                  type="button"
                  onClick={() => setQueueFilter("all")}
                  className={`px-4 py-1.5 text-xs font-semibold rounded-full transition-all whitespace-nowrap cursor-pointer tabular-nums ${
                    queueFilter === "all"
                      ? "bg-gradient-to-r from-[#2EC4B6] to-[#6366F1] text-white"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  All Submissions ({store.milestoneSummaries.length})
                </button>
              </div>
            </div>

            {visibleQueue.length === 0 ? (
              <div className="glass-card p-10 text-center text-base text-slate-400">
                {queueFilter === "pending"
                  ? "No milestone summaries awaiting review."
                  : "No milestone summaries have been submitted yet."}
              </div>
            ) : (
              <div className="space-y-4">
                {visibleQueue.map((item) => (
                  <ReviewCard key={item.id} item={item} onReview={handleReview} />
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === "conversations" && (
          <section className="space-y-5 animate-fade-slide">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold text-white">Scholar Conversations</h2>
                <p className="text-sm text-slate-400 mt-0.5">
                  Read any scholar&rsquo;s mentoring transcript and Citation Shield audit by milestone.
                </p>
              </div>

              {scholarList.length > 0 && (
                <div className="flex flex-wrap items-center gap-3">
                  <div>
                    <label htmlFor="conv-scholar" className="block text-xs text-slate-400 mb-1">
                      Scholar
                    </label>
                    <select
                      id="conv-scholar"
                      value={activeConversationScholar}
                      onChange={(e) => setSelectedScholar(e.target.value)}
                      className="px-3.5 py-2.5 text-sm font-mono bg-[#0F172A] border border-white/15 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-[#2EC4B6]/40"
                    >
                      {scholarList.map((s) => (
                        <option key={s.code} value={s.code}>
                          {s.code}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="conv-milestone" className="block text-xs text-slate-400 mb-1">
                      Milestone
                    </label>
                    <select
                      id="conv-milestone"
                      value={selectedMilestone}
                      onChange={(e) => setSelectedMilestone(e.target.value as MilestoneId)}
                      className="px-3.5 py-2.5 text-sm bg-[#0F172A] border border-white/15 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-[#2EC4B6]/40"
                    >
                      {MILESTONES.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.id} · {m.title}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>

            {scholarList.length === 0 ? (
              <div className="glass-card p-10 text-center text-base text-slate-400">
                No scholars have logged in yet.
              </div>
            ) : activeConversationMessages.length === 0 ? (
              <div className="glass-card p-10 text-center text-base text-slate-400">
                No messages recorded for Scholar {activeConversationScholar} in {selectedMilestone}.
              </div>
            ) : (
              <div className="glass-card p-6 space-y-4">
                {activeConversationMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`p-4 rounded-2xl text-base leading-relaxed ${
                      msg.role === "user"
                        ? "bg-gradient-to-br from-[#2EC4B6]/20 to-[#6366F1]/20 border border-[#2EC4B6]/30 text-white"
                        : "bg-white/[0.04] border border-white/10 text-slate-200"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4 text-xs text-slate-400 mb-1.5">
                      <span className="font-semibold text-[#5EEAD4]">
                        {msg.role === "user"
                          ? `Scholar ${activeConversationScholar}`
                          : "ScholarMentor"}
                      </span>
                      <span className="tabular-nums">
                        {new Date(msg.createdAt).toLocaleString()}
                      </span>
                    </div>
                    {msg.role === "model" ? (
                      <div className="mentor-markdown text-base leading-relaxed text-slate-200">
                        <ReactMarkdown
                          components={{
                            a: ({ href, children }) => (
                              <a href={href} target="_blank" rel="noopener noreferrer">
                                {children}
                              </a>
                            ),
                          }}
                        >
                          {msg.text}
                        </ReactMarkdown>
                      </div>
                    ) : (
                      <p className="whitespace-pre-wrap">{msg.text}</p>
                    )}
                    {msg.role === "model" &&
                      msg.citationShield &&
                      msg.citationShield.items.length > 0 && (
                        <div className="mt-2.5 pt-2.5 border-t border-white/10 text-xs text-slate-300 tabular-nums">
                          Citation shield: {msg.citationShield.verified} verified ·{" "}
                          {msg.citationShield.notFound} not found ·{" "}
                          {msg.citationShield.toCheck} to check
                          {(msg.citationShield.networkErrors ?? 0) > 0
                            ? ` · ${msg.citationShield.networkErrors} network`
                            : ""}
                        </div>
                      )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === "feedback" && (
          <section className="space-y-4 animate-fade-slide">
            <div>
              <h2 className="text-2xl font-bold text-white">Scholar Feedback Entries</h2>
              <p className="text-sm text-slate-400 mt-0.5">
                Clarity ratings, time-saved ratings, and optional anonymous quote permissions.
              </p>
            </div>

            {store.feedbacks.length === 0 ? (
              <div className="glass-card p-10 text-center text-base text-slate-400">
                No scholar feedback submitted yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {store.feedbacks.map((fb) => (
                  <div key={fb.id} className="glass-card p-5 space-y-2.5">
                    <div className="flex items-center justify-between text-xs text-slate-400 tabular-nums">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#2EC4B6]/15 border border-[#2EC4B6]/35 font-mono font-bold text-[#5EEAD4]">
                        {fb.scholarCode}
                      </span>
                      <span>{new Date(fb.createdAt).toLocaleDateString()}</span>
                    </div>
                    <p className="text-base text-white">{fb.oneSentence}</p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300 tabular-nums pt-1">
                      <span>Uses: {fb.usesCount}</span>
                      <span aria-hidden="true">·</span>
                      <span>Best: {fb.mostHelpfulMilestone}</span>
                      <span aria-hidden="true">·</span>
                      <span>Clarity: {fb.clarity}/5</span>
                      <span aria-hidden="true">·</span>
                      <span>Time saved: {fb.timeSaved}/5</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Quote consent: {fb.consentToQuote ? "Yes (anonymous)" : "No"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </div>
  );
};
