import React, { useState } from "react";
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  FileSearch,
  Flag,
  Info,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { MILESTONES, MilestoneId, StoreState } from "../types";
import {
  DAILY_MESSAGE_LIMIT,
  getApprovedMilestonesForScholar,
  getScholarDailyCount,
} from "../utils/storage";
import { AboutModal, BrandLogo } from "./BrandAndAbout";
import { MentorChatTab } from "./scholar/MentorChatTab";
import { ReferenceCheckerTab } from "./scholar/ReferenceCheckerTab";
import { PapersAndGapsTab } from "./scholar/PapersAndGapsTab";
import { JournalCheckerTab } from "./scholar/JournalCheckerTab";
import { MyMilestonesTab } from "./scholar/MyMilestonesTab";
import { FeedbackTab } from "./scholar/FeedbackTab";

type ScholarTabId =
  | "chat"
  | "references"
  | "papers"
  | "journals"
  | "milestones"
  | "feedback";

interface ScholarWorkspaceProps {
  scholarCode: string;
  store: StoreState;
  onStoreChange: (nextStore: StoreState) => void;
  onLogout: () => void;
}

const TABS: Array<{ id: ScholarTabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "chat", label: "Mentor Chat", icon: MessageSquare },
  { id: "references", label: "Reference Checker", icon: FileSearch },
  { id: "papers", label: "Find Papers & Gaps", icon: BookOpen },
  { id: "journals", label: "Journal Checker", icon: ShieldCheck },
  { id: "milestones", label: "My Milestones", icon: Flag },
  { id: "feedback", label: "Feedback", icon: Star },
];

export const ScholarWorkspace: React.FC<ScholarWorkspaceProps> = ({
  scholarCode,
  store,
  onStoreChange,
  onLogout,
}) => {
  const [activeMilestoneId, setActiveMilestoneId] = useState<MilestoneId>("M1");
  const [activeTab, setActiveTab] = useState<ScholarTabId>("chat");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  const approvedSet = getApprovedMilestonesForScholar(store, scholarCode);
  const activeMilestone = MILESTONES.find((m) => m.id === activeMilestoneId) ?? MILESTONES[0];
  const dailyUsed = getScholarDailyCount(store, scholarCode);
  const dailyLeft = Math.max(0, DAILY_MESSAGE_LIMIT - dailyUsed);
  const leftRatio = dailyLeft / DAILY_MESSAGE_LIMIT;
  const ringRadius = 13;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - leftRatio);

  const getLatestStatusForMilestone = (id: MilestoneId) => {
    const match = store.milestoneSummaries.find(
      (s) => s.scholarCode === scholarCode && s.milestoneId === id
    );
    return match?.status;
  };

  const activeTabLabel = TABS.find((t) => t.id === activeTab)?.label ?? "Mentor Chat";

  return (
    <div className="min-h-screen text-slate-100 flex">
      {/* Mobile backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Collapsible Left Sidebar */}
      <aside
        className={`${
          mobileNavOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        } fixed lg:sticky top-0 left-0 z-40 h-screen ${
          sidebarCollapsed ? "lg:w-20" : "lg:w-80"
        } w-80 bg-[#0D1526]/95 backdrop-blur-xl border-r border-white/10 transition-all duration-200 flex flex-col justify-between p-4 shrink-0`}
      >
        <div className="space-y-5 overflow-y-auto pr-0.5">
          {/* Sidebar Header: Logo + Collapse Button */}
          <div className="flex items-center justify-between gap-2">
            {!sidebarCollapsed ? (
              <BrandLogo size="sm" />
            ) : (
              <div className="mx-auto">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#2EC4B6] to-[#6366F1] flex items-center justify-center shadow-lg shadow-teal-500/20">
                  <Sparkles className="w-4 h-4 text-white" />
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden lg:inline-flex p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              {sidebarCollapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close sidebar"
              className="lg:hidden p-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-300"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Scholar Code Badge */}
          {!sidebarCollapsed ? (
            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-white/[0.05] border border-white/10">
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#2EC4B6]/20 to-[#6366F1]/20 border border-[#2EC4B6]/40 text-xs font-mono font-semibold text-[#5EEAD4] truncate">
                  {scholarCode} · M.Sc. Scholar
                </span>
              </div>
              <span className="text-xs font-mono text-slate-400 tabular-nums shrink-0">
                {approvedSet.size}/6 ✓
              </span>
            </div>
          ) : (
            <div className="flex justify-center">
              <span className="px-2 py-1 rounded-full bg-[#2EC4B6]/20 border border-[#2EC4B6]/40 text-[11px] font-mono font-semibold text-[#5EEAD4]">
                {scholarCode}
              </span>
            </div>
          )}

          {/* M1-M6 Vertical Progress Stepper */}
          <div className="space-y-1">
            {!sidebarCollapsed && (
              <p className="px-1 text-xs font-semibold tracking-wide text-slate-400 mb-2">
                Research Milestones
              </p>
            )}
            <ol className="relative space-y-1.5">
              {MILESTONES.map((m, idx) => {
                const isApproved = approvedSet.has(m.id);
                const isCurrent = activeMilestoneId === m.id;
                const latestStatus = getLatestStatusForMilestone(m.id);
                const isLast = idx === MILESTONES.length - 1;

                return (
                  <li key={m.id} className="relative">
                    {/* Vertical connector line */}
                    {!isLast && !sidebarCollapsed && (
                      <span
                        aria-hidden="true"
                        className={`absolute left-[22px] top-9 bottom-[-8px] w-px ${
                          isApproved ? "bg-[#34D399]/50" : "bg-white/10"
                        }`}
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setActiveMilestoneId(m.id);
                        setMobileNavOpen(false);
                      }}
                      title={`${m.id}: ${m.title}`}
                      className={`w-full text-left flex items-start gap-3 p-2.5 rounded-2xl transition-all cursor-pointer ${
                        isCurrent
                          ? "bg-white/[0.08] border border-white/15 shadow-sm"
                          : "border border-transparent hover:bg-white/[0.04]"
                      }`}
                    >
                      {/* Stepper Node */}
                      <span
                        className={`relative z-10 w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-[11px] font-mono font-bold transition-all mt-0.5 ${
                          isApproved
                            ? "bg-[#34D399]/20 border border-[#34D399] text-[#34D399]"
                            : isCurrent
                            ? "bg-[#2EC4B6]/20 border-2 border-[#2EC4B6] text-[#5EEAD4] shadow-[0_0_12px_rgba(46,196,182,0.5)]"
                            : "bg-white/5 border border-white/20 text-slate-400"
                        }`}
                      >
                        {isApproved ? <Check className="w-3.5 h-3.5" strokeWidth={2.7} /> : m.id}
                      </span>

                      {!sidebarCollapsed && (
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-sm font-semibold leading-snug ${
                                isCurrent ? "text-white" : "text-slate-300"
                              }`}
                            >
                              {m.title}
                            </span>
                          </div>
                          <span
                            className={`inline-block mt-1 text-[11px] font-medium ${
                              isApproved
                                ? "text-[#34D399]"
                                : latestStatus === "Returned"
                                ? "text-[#FBBF24]"
                                : latestStatus === "Submitted"
                                ? "text-[#2EC4B6]"
                                : "text-slate-400"
                            }`}
                          >
                            {isApproved ? "Approved" : latestStatus ?? "Upcoming"}
                          </span>
                        </div>
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>

        {/* Privacy Notice */}
        {!sidebarCollapsed && (
          <div className="mt-4 p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 text-xs text-slate-300 leading-relaxed space-y-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-white">
              <Lock className="w-3.5 h-3.5 text-[#2EC4B6] shrink-0" />
              <span>Privacy Notice</span>
            </div>
            <p className="text-slate-400">
              Never type phone numbers, Aadhaar, emails or patient details. Your supervisor can read these chats.
            </p>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 bg-[#0B1220]/80 backdrop-blur-xl border-b border-white/10 px-4 sm:px-8 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open milestones sidebar"
                className="lg:hidden p-2 rounded-xl bg-white/5 border border-white/10 text-slate-200"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-bold text-white truncate">
                  {activeTabLabel}
                </h1>
                <p className="text-xs text-slate-400 truncate">
                  {activeMilestone.id} · {activeMilestone.title}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              {/* Grounding Pill */}
              <span className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/[0.06] border border-white/10 text-xs font-medium text-slate-200 whitespace-nowrap">
                <Sparkles className="w-3.5 h-3.5 text-[#2EC4B6]" />
                <span>Gemini · Verified by Crossref &amp; OpenAlex</span>
              </span>

              {/* Messages Left Today Progress Ring */}
              <div
                className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.06] border border-white/10"
                title={`${dailyLeft} of ${DAILY_MESSAGE_LIMIT} messages left today`}
              >
                <svg className="w-8 h-8 -rotate-90" viewBox="0 0 32 32" aria-hidden="true">
                  <circle
                    cx="16"
                    cy="16"
                    r={ringRadius}
                    fill="none"
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="3"
                  />
                  <circle
                    cx="16"
                    cy="16"
                    r={ringRadius}
                    fill="none"
                    stroke={dailyLeft <= 5 ? "#F87171" : "#2EC4B6"}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className="transition-all duration-300"
                  />
                </svg>
                <div className="text-xs leading-tight tabular-nums pr-1">
                  <div className="font-mono font-semibold text-white">{dailyLeft} left</div>
                  <div className="text-[11px] text-slate-400">of {DAILY_MESSAGE_LIMIT}</div>
                </div>
              </div>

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

          {/* Pill Navigation Tabs with Icons */}
          <nav
            className="mt-3.5 flex items-center gap-2 overflow-x-auto pb-0.5"
            aria-label="Scholar workspace tabs"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? "bg-gradient-to-r from-[#2EC4B6] to-[#6366F1] text-white shadow-lg shadow-teal-500/15"
                      : "bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-slate-300 hover:text-white"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </header>

        {/* Active Tab Viewport */}
        <main className="flex-1 p-4 sm:p-8 max-w-6xl w-full mx-auto flex flex-col">
          {activeTab === "chat" && (
            <MentorChatTab
              scholarCode={scholarCode}
              milestone={activeMilestone}
              store={store}
              onStoreChange={onStoreChange}
              onOpenMilestones={() => setActiveTab("milestones")}
            />
          )}
          {activeTab === "references" && (
            <ReferenceCheckerTab scholarCode={scholarCode} onStoreChange={onStoreChange} />
          )}
          {activeTab === "papers" && (
            <PapersAndGapsTab scholarCode={scholarCode} onStoreChange={onStoreChange} />
          )}
          {activeTab === "journals" && (
            <JournalCheckerTab scholarCode={scholarCode} onStoreChange={onStoreChange} />
          )}
          {activeTab === "milestones" && (
            <MyMilestonesTab scholarCode={scholarCode} store={store} />
          )}
          {activeTab === "feedback" && (
            <FeedbackTab
              scholarCode={scholarCode}
              store={store}
              onStoreChange={onStoreChange}
            />
          )}
        </main>
      </div>

      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </div>
  );
};
