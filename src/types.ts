export type MilestoneId = "M1" | "M2" | "M3" | "M4" | "M5" | "M6";

export interface MilestoneDefinition {
  id: MilestoneId;
  title: string;
  description: string;
}

export const MILESTONES: MilestoneDefinition[] = [
  {
    id: "M1",
    title: "Problem and research gap",
    description: "Define the real-world target user, local problem, and clear research gap.",
  },
  {
    id: "M2",
    title: "Literature map",
    description: "Compare existing papers, verify references, and map methodological gaps.",
  },
  {
    id: "M3",
    title: "Dataset and method plan",
    description: "Select ethical public/consent datasets, AI architecture, and companion app/AR tool.",
  },
  {
    id: "M4",
    title: "Build and experiments",
    description: "Track implementation, baseline comparisons, ablation runs, and evaluation metrics.",
  },
  {
    id: "M5",
    title: "Results and paper structure",
    description: "Organise tables, error analysis, and manuscript outline under UGC 2018 rules.",
  },
  {
    id: "M6",
    title: "Journal selection and submission check",
    description: "Verify no-fee Scopus Q3+ journals, APC rules, and final ethics/DPDP checklist.",
  },
];

export type VerificationSource = "Crossref" | "OpenAlex";

export type CitationStatus =
  | "verified"
  | "check"
  | "not_found"
  | "unverifiable"
  | "network_error";

export interface CitationCheckItem {
  id: string;
  type: "doi" | "title" | "author_year";
  rawText: string;
  status: CitationStatus;
  source?: VerificationSource;
  matchedTitle?: string;
  matchedDoi?: string;
  matchedYear?: number | null;
  reason?: string;
  searchYear?: number | null;
  searchAuthor?: string | null;
  similarity?: number;
}

export interface CitationShieldSummary {
  verified: number;
  notFound: number;
  toCheck: number;
  networkErrors?: number;
  items: CitationCheckItem[];
}

export interface ChatMessage {
  id: string;
  role: "user" | "model";
  text: string;
  createdAt: string;
  citationShield?: CitationShieldSummary;
}

export type MilestoneStatus = "Submitted" | "Approved" | "Returned";

export interface MilestoneSummaryRecord {
  id: string;
  scholarCode: string;
  milestoneId: MilestoneId;
  projectIdea: string;
  whatScholarDecided: string;
  openQuestions: string;
  readyForReview: string;
  status: MilestoneStatus;
  submittedAt: string;
  reviewedAt?: string;
  supervisorRating?: number;
  supervisorComment?: string;
}

export interface ReferenceCheckItemResult {
  lineNumber: number;
  rawInput: string;
  status: "verified" | "check" | "not_found" | "network_error";
  source?: VerificationSource;
  closestTitle?: string;
  venue?: string;
  year?: number | null;
  doi?: string;
  note?: string;
  similarity?: number;
}

export interface ReferenceCheckLog {
  id: string;
  scholarCode: string;
  createdAt: string;
  totalChecked: number;
  verifiedCount: number;
  checkDetailsCount: number;
  notFoundCount: number;
}

export interface OpenAlexPaper {
  label: string; // P1..P10
  id: string;
  title: string;
  year: number | null;
  venue: string;
  firstAuthor: string;
  citations: number;
  doi: string;
  abstract: string;
}

export interface PaperSearchLog {
  id: string;
  scholarCode: string;
  query: string;
  fromYear: number;
  resultCount: number;
  createdAt: string;
}

export interface JournalCheckResult {
  id: string;
  displayName: string;
  publisher: string;
  issn: string[];
  issnL: string;
  isOa: boolean;
  isInDoaj: boolean;
  apcUsd: number | null;
  hIndex: number | null;
  worksCount: number;
  feeVerdict:
    | "No fee via subscription route"
    | "Diamond OA, confirm on site"
    | "Charges APC: not allowed";
  redFlags: string[];
}

export interface JournalCheckLog {
  id: string;
  scholarCode: string;
  query: string;
  topJournalName: string;
  createdAt: string;
}

export interface ScholarFeedback {
  id: string;
  scholarCode: string;
  usesCount: number;
  mostHelpfulMilestone: MilestoneId;
  clarity: number; // 1-5
  timeSaved: number; // 1-5
  oneSentence: string;
  consentToQuote: boolean;
  createdAt: string;
}

export interface ScholarAccount {
  code: string;
  pin: string;
  createdAt: string;
  lastActiveAt: string;
  sessionsCount: number;
  blockedMessagesCount: number;
  dailyCounts: Record<string, number>; // YYYY-MM-DD -> count
}

export interface StoreState {
  scholars: Record<string, ScholarAccount>;
  chats: Record<string, Record<MilestoneId, ChatMessage[]>>; // scholarCode -> M1..M6 -> messages
  milestoneSummaries: MilestoneSummaryRecord[];
  referenceLogs: ReferenceCheckLog[];
  paperSearchLogs: PaperSearchLog[];
  journalLogs: JournalCheckLog[];
  feedbacks: ScholarFeedback[];
}

export interface ActiveSession {
  role: "scholar" | "supervisor";
  scholarCode?: string;
}
