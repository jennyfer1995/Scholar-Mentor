import React, { useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Compass,
  Info,
  Lock,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { ActiveSession } from "../types";
import { authenticateScholar, SUPERVISOR_PASSWORD } from "../utils/storage";
import { AboutModal, BrandLogo } from "./BrandAndAbout";

interface LoginPageProps {
  onLogin: (session: ActiveSession) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLogin }) => {
  const [role, setRole] = useState<"scholar" | "supervisor">("scholar");
  const [scholarMode, setScholarMode] = useState<"signin" | "register">("signin");
  const [scholarCode, setScholarCode] = useState("");
  const [pin, setPin] = useState("");
  const [supervisorPassword, setSupervisorPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);

  const handleScholarSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const result = authenticateScholar(scholarCode, pin, scholarMode);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onLogin({ role: "scholar", scholarCode: result.scholarCode });
  };

  const handleSupervisorSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (supervisorPassword !== SUPERVISOR_PASSWORD) {
      setError("Incorrect supervisor password. Please try again.");
      return;
    }
    onLogin({ role: "supervisor" });
  };

  return (
    <div className="min-h-screen flex flex-col justify-between text-slate-100">
      {/* Top Bar */}
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-4">
        <BrandLogo />
        <button
          type="button"
          onClick={() => setAboutOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-sm font-medium text-slate-200 transition-all hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Info className="w-4 h-4 text-[#2EC4B6]" />
          <span>About</span>
        </button>
      </header>

      {/* Split Hero */}
      <main className="flex-1 flex items-center justify-center px-6 py-8 sm:py-12">
        <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center animate-fade-slide">
          {/* Left Hero Column */}
          <section className="lg:col-span-7 space-y-6">
            <p className="text-sm font-semibold tracking-wide text-[#2EC4B6]">
              Evidence-grounded AI research mentor for PG scholars · PSGR Krishnammal College for Women, Coimbatore
            </p>

            <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-[1.15] bg-gradient-to-r from-white via-[#99F6E4] to-[#A5B4FC] bg-clip-text text-transparent">
              Your AI research mentor — honest, verified, supervisor-led
            </h1>

            <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
              ScholarMentor guides you with questions instead of writing for you, checks references and journals against real scholarly databases (Crossref, OpenAlex), and every milestone is reviewed by Dr. Jennyfer Susan M B.
            </p>

            {/* Three Feature Chips */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/[0.06] border border-white/10 text-sm font-medium text-slate-100">
                <Compass className="w-4 h-4 text-[#2EC4B6] shrink-0" />
                <span>Guides, never ghost-writes</span>
              </div>
              <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/[0.06] border border-white/10 text-sm font-medium text-slate-100">
                <ShieldCheck className="w-4 h-4 text-[#34D399] shrink-0" />
                <span>Every citation verified live</span>
              </div>
              <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/[0.06] border border-white/10 text-sm font-medium text-slate-100">
                <UserCheck className="w-4 h-4 text-[#818CF8] shrink-0" />
                <span>Supervisor in the loop</span>
              </div>
            </div>
          </section>

          {/* Right Glass Login Card */}
          <section className="lg:col-span-5">
            <div className="glass-card p-6 sm:p-8 space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-white">Sign in</h2>
                <p className="text-sm text-slate-400 mt-1">
                  Enter with your scholar code or supervisor password. Never enter names or emails.
                </p>
              </div>

              {/* Role Switcher */}
              <div
                className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-white/[0.05] border border-white/10"
                role="tablist"
                aria-label="Role selector"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={role === "scholar"}
                  onClick={() => {
                    setRole("scholar");
                    setError(null);
                  }}
                  className={`py-2.5 px-4 text-sm font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    role === "scholar"
                      ? "bg-gradient-to-r from-[#2EC4B6] to-[#6366F1] text-white shadow-lg shadow-teal-500/15"
                      : "text-slate-300 hover:text-white hover:bg-white/5"
                  }`}
                >
                  Scholar
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={role === "supervisor"}
                  onClick={() => {
                    setRole("supervisor");
                    setError(null);
                  }}
                  className={`py-2.5 px-4 text-sm font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    role === "supervisor"
                      ? "bg-gradient-to-r from-[#2EC4B6] to-[#6366F1] text-white shadow-lg shadow-indigo-500/15"
                      : "text-slate-300 hover:text-white hover:bg-white/5"
                  }`}
                >
                  Supervisor
                </button>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3.5 rounded-2xl border border-[#F87171]/40 bg-[#F87171]/10 text-rose-200 text-sm"
                >
                  <AlertCircle className="w-4 h-4 text-[#F87171] mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {role === "scholar" ? (
                <form onSubmit={handleScholarSubmit} className="space-y-4">
                  <div className="flex items-center justify-between text-xs border-b border-white/10 pb-3">
                    <span className="text-slate-400 font-medium">Scholar code access</span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setScholarMode("signin");
                          setError(null);
                        }}
                        className={`font-semibold cursor-pointer whitespace-nowrap ${
                          scholarMode === "signin"
                            ? "text-[#2EC4B6] underline underline-offset-4"
                            : "text-slate-400 hover:text-white"
                        }`}
                      >
                        Existing code
                      </button>
                      <span className="text-white/20" aria-hidden="true">/</span>
                      <button
                        type="button"
                        onClick={() => {
                          setScholarMode("register");
                          setError(null);
                        }}
                        className={`font-semibold cursor-pointer whitespace-nowrap ${
                          scholarMode === "register"
                            ? "text-[#2EC4B6] underline underline-offset-4"
                            : "text-slate-400 hover:text-white"
                        }`}
                      >
                        Register new code
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="scholar-code" className="block text-sm font-medium text-slate-200">
                      Scholar Code
                    </label>
                    <input
                      id="scholar-code"
                      type="text"
                      required
                      autoComplete="username"
                      value={scholarCode}
                      onChange={(e) => setScholarCode(e.target.value)}
                      placeholder="e.g. S99"
                      className="w-full px-4 py-3 text-base font-mono uppercase bg-white/[0.06] border border-white/15 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#2EC4B6]/40 focus:border-[#2EC4B6]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="scholar-pin" className="block text-sm font-medium text-slate-200">
                      4-Digit PIN
                    </label>
                    <input
                      id="scholar-pin"
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      required
                      autoComplete="current-password"
                      value={pin}
                      onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                      placeholder="••••"
                      className="w-full px-4 py-3 text-base font-mono tracking-widest bg-white/[0.06] border border-white/15 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#2EC4B6]/40 focus:border-[#2EC4B6]"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-gradient-to-r from-[#2EC4B6] to-[#6366F1] hover:opacity-95 text-white text-base font-semibold shadow-lg shadow-teal-500/20 transition-all hover:-translate-y-0.5 cursor-pointer"
                  >
                    <span>
                      {scholarMode === "signin" ? "Enter Scholar Workspace" : "Register Code & Enter"}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <p className="text-xs text-slate-400 pt-1">
                    Test scholar account: <span className="font-mono text-slate-200">S99</span> · PIN{" "}
                    <span className="font-mono text-slate-200">0000</span>. Never enter names or emails.
                  </p>
                </form>
              ) : (
                <form onSubmit={handleSupervisorSubmit} className="space-y-4">
                  <div className="flex items-center gap-2 text-xs text-slate-300 border-b border-white/10 pb-3">
                    <Lock className="w-3.5 h-3.5 text-[#2EC4B6]" />
                    <span>
                      Supervisor Dashboard · <strong className="text-white">Dr. Jennyfer Susan M B</strong>
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="supervisor-password"
                      className="block text-sm font-medium text-slate-200"
                    >
                      Supervisor Password
                    </label>
                    <input
                      id="supervisor-password"
                      type="password"
                      required
                      autoComplete="current-password"
                      value={supervisorPassword}
                      onChange={(e) => setSupervisorPassword(e.target.value)}
                      placeholder="Enter supervisor password"
                      className="w-full px-4 py-3 text-base bg-white/[0.06] border border-white/15 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#2EC4B6]/40 focus:border-[#2EC4B6]"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-gradient-to-r from-[#2EC4B6] to-[#6366F1] hover:opacity-95 text-white text-base font-semibold shadow-lg shadow-indigo-500/20 transition-all hover:-translate-y-0.5 cursor-pointer"
                  >
                    <span>Enter Supervisor Dashboard</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              )}
            </div>
          </section>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/10 px-6 py-4">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-sm text-slate-400">
          <span>PSGR Krishnammal College for Women, Coimbatore · Built by Dr. Jennyfer Susan M B</span>
          <span className="text-xs text-slate-500">All workspace data stays in browser localStorage</span>
        </div>
      </footer>

      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </div>
  );
};
