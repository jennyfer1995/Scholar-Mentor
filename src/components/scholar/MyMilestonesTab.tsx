import React from "react";
import { CheckCircle2, Clock, RotateCcw, Star } from "lucide-react";
import { MILESTONES, StoreState } from "../../types";

interface MyMilestonesTabProps {
  scholarCode: string;
  store: StoreState;
}

export const MyMilestonesTab: React.FC<MyMilestonesTabProps> = ({ scholarCode, store }) => {
  const summaries = store.milestoneSummaries.filter((s) => s.scholarCode === scholarCode);

  const getMilestoneTitle = (id: string) =>
    MILESTONES.find((m) => m.id === id)?.title ?? id;

  return (
    <div className="space-y-6 animate-fade-slide">
      <div className="glass-card p-6">
        <h2 className="text-2xl sm:text-3xl font-bold text-white">My Milestones</h2>
        <p className="text-base text-slate-300 mt-1">
          Submitted milestone summaries and supervisor review decisions from Dr. Jennyfer Susan M B.
        </p>
      </div>

      {summaries.length === 0 ? (
        <div className="glass-card p-10 text-center space-y-2">
          <p className="text-lg font-semibold text-white">No milestone summaries submitted yet</p>
          <p className="text-base text-slate-400 max-w-md mx-auto">
            Discuss your work in Mentor Chat and click &ldquo;Create milestone summary for my supervisor&rdquo; when you are ready for feedback.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {summaries.map((item) => (
            <article key={item.id} className="glass-card p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
                <div>
                  <h3 className="text-xl font-bold text-white">
                    {item.milestoneId}. {getMilestoneTitle(item.milestoneId)}
                  </h3>
                  <p className="text-xs text-slate-400 tabular-nums mt-1">
                    Submitted {new Date(item.submittedAt).toLocaleString()}
                  </p>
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

              {(item.supervisorRating !== undefined || item.supervisorComment) && (
                <div className="pt-4 border-t border-white/10 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white">
                      Supervisor Review · Dr. Jennyfer Susan M B
                    </span>
                    {item.supervisorRating !== undefined && (
                      <div className="inline-flex items-center gap-1 text-[#FBBF24]">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className={`w-4 h-4 ${
                              n <= (item.supervisorRating ?? 0)
                                ? "fill-[#FBBF24] text-[#FBBF24]"
                                : "text-slate-600"
                            }`}
                          />
                        ))}
                        <span className="ml-1.5 font-mono text-sm font-semibold text-white tabular-nums">
                          {item.supervisorRating}/5
                        </span>
                      </div>
                    )}
                  </div>
                  {item.supervisorComment && (
                    <p className="text-base text-slate-300 leading-relaxed">
                      {item.supervisorComment}
                    </p>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
