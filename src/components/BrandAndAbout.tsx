import React from "react";
import {
  ArrowRight,
  GraduationCap,
  Shield,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";

export const BrandLogo: React.FC<{ size?: "sm" | "md" }> = ({ size = "md" }) => {
  const iconBoxSize = size === "sm" ? "w-9 h-9 rounded-xl" : "w-10 h-10 rounded-xl";
  const textSize = size === "sm" ? "text-lg" : "text-xl";

  return (
    <div className="inline-flex items-center gap-3 shrink-0">
      <div
        className={`${iconBoxSize} bg-gradient-to-br from-[#2EC4B6] to-[#6366F1] flex items-center justify-center shadow-lg shadow-teal-500/20 relative shrink-0`}
        aria-hidden="true"
      >
        <Shield className="w-5 h-5 text-white/95" strokeWidth={2.2} />
        <GraduationCap
          className="w-3 h-3 text-[#0B1220] fill-[#0B1220] absolute"
          strokeWidth={2.4}
        />
      </div>
      <span
        className={`${textSize} font-bold tracking-tight text-white whitespace-nowrap shrink-0`}
      >
        ScholarMentor
      </span>
    </div>
  );
};

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  const flowSteps = [
    "Scholar",
    "AI mentor",
    "Evidence checks",
    "Milestone summary",
    "Supervisor review",
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#060B14]/80 backdrop-blur-sm animate-fade-slide"
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl glass-card p-6 sm:p-8 space-y-6 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/10">
          <div className="space-y-2">
            <BrandLogo size="sm" />
            <h2 id="about-modal-title" className="text-2xl font-bold text-white">
              About ScholarMentor
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close About dialog"
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Purpose */}
        <section className="space-y-2">
          <h3 className="text-base font-semibold text-[#2EC4B6] flex items-center gap-2">
            <Sparkles className="w-4 h-4" />
            <span>Purpose</span>
          </h3>
          <p className="text-base text-slate-300 leading-relaxed">
            ScholarMentor is an evidence-grounded AI research mentor built for PG (M.Sc.) scholars at PSGR Krishnammal College for Women, Coimbatore. It guides scholars step by step through one-semester AI + application projects under the supervision of{" "}
            <span className="text-white font-semibold">Dr. Jennyfer Susan M B</span>.
          </p>
        </section>

        {/* How it works */}
        <section className="space-y-3">
          <h3 className="text-base font-semibold text-[#2EC4B6] flex items-center gap-2">
            <UserCheck className="w-4 h-4" />
            <span>How it works</span>
          </h3>
          <div className="flex flex-wrap items-center gap-2 p-4 rounded-2xl bg-white/[0.04] border border-white/10">
            {flowSteps.map((step, idx) => (
              <React.Fragment key={step}>
                <span className="px-3 py-1.5 rounded-full bg-white/10 border border-white/10 text-sm font-medium text-white whitespace-nowrap">
                  {step}
                </span>
                {idx < flowSteps.length - 1 && (
                  <ArrowRight className="w-4 h-4 text-[#2EC4B6] shrink-0" />
                )}
              </React.Fragment>
            ))}
          </div>
        </section>

        {/* Responsible-AI rules */}
        <section className="space-y-2.5">
          <h3 className="text-base font-semibold text-[#2EC4B6] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" />
            <span>Responsible-AI &amp; Research Integrity Rules</span>
          </h3>
          <ul className="space-y-2 text-sm sm:text-base text-slate-300 list-disc list-inside leading-relaxed">
            <li>
              <strong className="text-white">Guides, never ghost-writes:</strong> asks focused questions, checks drafts, and never writes abstracts, paper sections, or full code.
            </li>
            <li>
              <strong className="text-white">Live database verification:</strong> checks citations and references against Crossref and discovers papers and journals through OpenAlex.
            </li>
            <li>
              <strong className="text-white">Personal Data Guard:</strong> blocks Indian phone numbers, 12-digit Aadhaar, emails, and PAN before messages reach the AI (DPDP Act 2023).
            </li>
            <li>
              <strong className="text-white">Academic &amp; ethics compliance:</strong> follows UGC Plagiarism Regulations 2018, ICMR guidelines, and targets no-fee Scopus Q3+ journals (UGC-CARE discontinued Feb 2025).
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
};
