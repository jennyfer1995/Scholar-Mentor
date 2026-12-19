import React, { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { MILESTONES, MilestoneId, StoreState } from "../../types";
import { saveFeedback } from "../../utils/storage";

interface FeedbackTabProps {
  scholarCode: string;
  store: StoreState;
  onStoreChange: (nextStore: StoreState) => void;
}

export const FeedbackTab: React.FC<FeedbackTabProps> = ({
  scholarCode,
  store,
  onStoreChange,
}) => {
  const scholarSessions = store.scholars[scholarCode]?.sessionsCount ?? 1;

  const [usesCount, setUsesCount] = useState(scholarSessions);
  const [mostHelpfulMilestone, setMostHelpfulMilestone] = useState<MilestoneId>("M1");
  const [clarity, setClarity] = useState(5);
  const [timeSaved, setTimeSaved] = useState(4);
  const [oneSentence, setOneSentence] = useState("");
  const [consentToQuote, setConsentToQuote] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const myFeedbacks = store.feedbacks.filter((f) => f.scholarCode === scholarCode);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!oneSentence.trim()) return;

    const nextStore = saveFeedback({
      id: `fb-${Date.now()}`,
      scholarCode,
      usesCount: Math.max(1, usesCount),
      mostHelpfulMilestone,
      clarity,
      timeSaved,
      oneSentence: oneSentence.trim(),
      consentToQuote,
      createdAt: new Date().toISOString(),
    });
    onStoreChange(nextStore);
    setOneSentence("");
    setSubmitted(true);
  };

  return (
    <div className="space-y-6 max-w-3xl animate-fade-slide">
      <div className="glass-card p-6">
        <h2 className="text-2xl sm:text-3xl font-bold text-white">Scholar Feedback</h2>
        <p className="text-base text-slate-300 mt-1">
          Share brief feedback on how ScholarMentor supported your PG research process.
        </p>
      </div>

      {submitted && (
        <div className="p-4 rounded-2xl border border-[#34D399]/40 bg-[#34D399]/15 text-emerald-100 text-base flex items-center gap-2.5">
          <CheckCircle2 className="w-5 h-5 text-[#34D399] shrink-0" />
          <span>Thank you! Your feedback has been recorded.</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="glass-card p-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="fb-uses" className="block text-sm font-medium text-slate-200">
              How many times have you used ScholarMentor?
            </label>
            <input
              id="fb-uses"
              type="number"
              min={1}
              max={500}
              required
              value={usesCount}
              onChange={(e) => setUsesCount(Number(e.target.value) || 1)}
              className="w-full px-4 py-3 text-base font-mono tabular-nums bg-white/[0.06] border border-white/15 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-[#2EC4B6]/40 focus:border-[#2EC4B6]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="fb-milestone" className="block text-sm font-medium text-slate-200">
              Most helpful milestone
            </label>
            <select
              id="fb-milestone"
              value={mostHelpfulMilestone}
              onChange={(e) => setMostHelpfulMilestone(e.target.value as MilestoneId)}
              className="w-full px-4 py-3 text-base bg-[#0F172A] border border-white/15 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-[#2EC4B6]/40 focus:border-[#2EC4B6]"
            >
              {MILESTONES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id} · {m.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="space-y-2">
            <span className="block text-sm font-medium text-slate-200">
              Clarity of guidance (1–5)
            </span>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setClarity(n)}
                  className={`w-11 h-11 rounded-xl text-base font-mono tabular-nums font-bold border transition-all cursor-pointer ${
                    clarity === n
                      ? "bg-gradient-to-r from-[#2EC4B6] to-[#6366F1] text-white border-transparent shadow-lg shadow-teal-500/20"
                      : "bg-white/[0.05] text-slate-300 border-white/15 hover:bg-white/[0.1]"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-sm font-medium text-slate-200">
              Time saved (1–5)
            </span>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setTimeSaved(n)}
                  className={`w-11 h-11 rounded-xl text-base font-mono tabular-nums font-bold border transition-all cursor-pointer ${
                    timeSaved === n
                      ? "bg-gradient-to-r from-[#2EC4B6] to-[#6366F1] text-white border-transparent shadow-lg shadow-indigo-500/20"
                      : "bg-white/[0.05] text-slate-300 border-white/15 hover:bg-white/[0.1]"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="fb-sentence" className="block text-sm font-medium text-slate-200">
            One sentence on your experience
          </label>
          <input
            id="fb-sentence"
            type="text"
            required
            maxLength={240}
            value={oneSentence}
            onChange={(e) => {
              setOneSentence(e.target.value);
              if (submitted) setSubmitted(false);
            }}
            placeholder="Describe in one sentence how ScholarMentor helped or could improve..."
            className="w-full px-4 py-3 text-base bg-white/[0.06] border border-white/15 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#2EC4B6]/40 focus:border-[#2EC4B6]"
          />
        </div>

        <label className="flex items-start gap-3 text-base text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={consentToQuote}
            onChange={(e) => setConsentToQuote(e.target.checked)}
            className="mt-1 w-4 h-4 rounded border-white/20 bg-white/10 text-[#2EC4B6] focus:ring-[#2EC4B6]"
          />
          <span>I consent to quoting this feedback anonymously in academic evaluations.</span>
        </label>

        <button
          type="submit"
          disabled={!oneSentence.trim()}
          className="py-3 px-6 rounded-xl bg-gradient-to-r from-[#2EC4B6] to-[#6366F1] hover:opacity-95 disabled:opacity-45 text-white text-base font-semibold shadow-lg shadow-teal-500/20 transition-all hover:-translate-y-0.5 cursor-pointer"
        >
          Submit Feedback
        </button>
      </form>

      {myFeedbacks.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-lg font-bold text-white">Your submitted feedback</h3>
          {myFeedbacks.map((fb) => (
            <div key={fb.id} className="glass-card p-5 space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 tabular-nums">
                <span className="font-semibold text-[#2EC4B6]">Uses: {fb.usesCount}</span>
                <span aria-hidden="true">·</span>
                <span>Helpful: {fb.mostHelpfulMilestone}</span>
                <span aria-hidden="true">·</span>
                <span>Clarity: {fb.clarity}/5</span>
                <span aria-hidden="true">·</span>
                <span>Time saved: {fb.timeSaved}/5</span>
                <span aria-hidden="true">·</span>
                <span>{new Date(fb.createdAt).toLocaleDateString()}</span>
              </div>
              <p className="text-base text-white">{fb.oneSentence}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
