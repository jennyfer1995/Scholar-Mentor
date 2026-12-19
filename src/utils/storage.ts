import {
  ActiveSession,
  ChatMessage,
  JournalCheckLog,
  MilestoneId,
  MilestoneStatus,
  MilestoneSummaryRecord,
  PaperSearchLog,
  ReferenceCheckLog,
  ScholarAccount,
  ScholarFeedback,
  StoreState,
} from "../types";

const CLEAN_VERSION_KEY = "scholarmentor_clean_version";
const CLEAN_VERSION_VALUE = "v2";
const STORE_KEY = "scholarmentor_state_v2";
const SESSION_KEY = "scholarmentor_session_v2";

export const DAILY_MESSAGE_LIMIT = 40;
export const TEST_SCHOLAR_CODE = "S99";
export const TEST_SCHOLAR_PIN = "0000";
export const SUPERVISOR_PASSWORD = "supervisor2026";

function ensureCleanStorageVersion(): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    if (window.localStorage.getItem(CLEAN_VERSION_KEY) !== CLEAN_VERSION_VALUE) {
      window.localStorage.clear();
      window.localStorage.setItem(CLEAN_VERSION_KEY, CLEAN_VERSION_VALUE);
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
}

// Execute once on module load before React reads initial state
ensureCleanStorageVersion();

function createEmptyStore(): StoreState {
  return {
    scholars: {},
    chats: {},
    milestoneSummaries: [],
    referenceLogs: [],
    paperSearchLogs: [],
    journalLogs: [],
    feedbacks: [],
  };
}

export function loadStore(): StoreState {
  ensureCleanStorageVersion();
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return createEmptyStore();
    const parsed = JSON.parse(raw) as Partial<StoreState>;
    return {
      scholars: parsed.scholars ?? {},
      chats: parsed.chats ?? {},
      milestoneSummaries: parsed.milestoneSummaries ?? [],
      referenceLogs: parsed.referenceLogs ?? [],
      paperSearchLogs: parsed.paperSearchLogs ?? [],
      journalLogs: parsed.journalLogs ?? [],
      feedbacks: parsed.feedbacks ?? [],
    };
  } catch {
    return createEmptyStore();
  }
}

export function saveStore(state: StoreState): void {
  ensureCleanStorageVersion();
  localStorage.setItem(STORE_KEY, JSON.stringify(state));
}

export function loadSession(): ActiveSession | null {
  ensureCleanStorageVersion();
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ActiveSession;
  } catch {
    return null;
  }
}

export function saveSession(session: ActiveSession | null): void {
  ensureCleanStorageVersion();
  if (!session) {
    localStorage.removeItem(SESSION_KEY);
  } else {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }
}

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function normalizeScholarCode(code: string): string {
  return code.trim().toUpperCase();
}

export function authenticateScholar(
  codeInput: string,
  pinInput: string,
  mode: "signin" | "register"
): { ok: true; scholarCode: string } | { ok: false; error: string } {
  const code = normalizeScholarCode(codeInput);
  const pin = pinInput.trim();

  if (!code || !/^[A-Z0-9_-]{2,20}$/.test(code)) {
    return { ok: false, error: "Enter a valid scholar code (2-20 letters or digits, e.g. S99)." };
  }
  if (!/^\d{4}$/.test(pin)) {
    return { ok: false, error: "PIN must be exactly 4 digits." };
  }

  const store = loadStore();
  const nowIso = new Date().toISOString();
  const existing = store.scholars[code];

  if (mode === "register") {
    if (existing || code === TEST_SCHOLAR_CODE) {
      return { ok: false, error: `Scholar code ${code} already exists. Please sign in instead.` };
    }
    store.scholars[code] = {
      code,
      pin,
      createdAt: nowIso,
      lastActiveAt: nowIso,
      sessionsCount: 1,
      blockedMessagesCount: 0,
      dailyCounts: {},
    };
    saveStore(store);
    return { ok: true, scholarCode: code };
  }

  // Sign in mode
  if (existing) {
    if (existing.pin !== pin) {
      return { ok: false, error: "Incorrect PIN for this scholar code." };
    }
    existing.sessionsCount += 1;
    existing.lastActiveAt = nowIso;
    saveStore(store);
    return { ok: true, scholarCode: code };
  }

  // Built-in test account S99 / 0000 (not stored until first login so empty state stays 0)
  if (code === TEST_SCHOLAR_CODE && pin === TEST_SCHOLAR_PIN) {
    store.scholars[code] = {
      code,
      pin,
      createdAt: nowIso,
      lastActiveAt: nowIso,
      sessionsCount: 1,
      blockedMessagesCount: 0,
      dailyCounts: {},
    };
    saveStore(store);
    return { ok: true, scholarCode: code };
  }

  return {
    ok: false,
    error: "Scholar code not found. Check your code or register a new scholar code.",
  };
}

export function getScholarDailyCount(store: StoreState, scholarCode: string): number {
  const scholar = store.scholars[scholarCode];
  if (!scholar) return 0;
  return scholar.dailyCounts[getTodayDateKey()] ?? 0;
}

export function incrementScholarBlockedCount(scholarCode: string): StoreState {
  const store = loadStore();
  const scholar = store.scholars[scholarCode];
  if (scholar) {
    scholar.blockedMessagesCount += 1;
    scholar.lastActiveAt = new Date().toISOString();
    saveStore(store);
  }
  return store;
}

export function appendChatMessages(
  scholarCode: string,
  milestoneId: MilestoneId,
  newMessages: ChatMessage[],
  incrementDailyUserCount: boolean
): StoreState {
  const store = loadStore();
  if (!store.chats[scholarCode]) {
    store.chats[scholarCode] = { M1: [], M2: [], M3: [], M4: [], M5: [], M6: [] };
  }
  if (!store.chats[scholarCode][milestoneId]) {
    store.chats[scholarCode][milestoneId] = [];
  }
  store.chats[scholarCode][milestoneId].push(...newMessages);

  const scholar: ScholarAccount | undefined = store.scholars[scholarCode];
  if (scholar) {
    scholar.lastActiveAt = new Date().toISOString();
    if (incrementDailyUserCount) {
      const today = getTodayDateKey();
      scholar.dailyCounts[today] = (scholar.dailyCounts[today] ?? 0) + 1;
    }
  }
  saveStore(store);
  return store;
}

export function updateMessageCitationShield(
  scholarCode: string,
  milestoneId: MilestoneId,
  messageId: string,
  citationShield: ChatMessage["citationShield"]
): StoreState {
  const store = loadStore();
  const thread = store.chats[scholarCode]?.[milestoneId];
  if (thread) {
    const msg = thread.find((m) => m.id === messageId);
    if (msg) {
      msg.citationShield = citationShield;
      saveStore(store);
    }
  }
  return store;
}

export function saveMilestoneSummary(record: MilestoneSummaryRecord): StoreState {
  const store = loadStore();
  store.milestoneSummaries.unshift(record);
  if (store.scholars[record.scholarCode]) {
    store.scholars[record.scholarCode].lastActiveAt = new Date().toISOString();
  }
  saveStore(store);
  return store;
}

export function reviewMilestoneSummary(
  summaryId: string,
  status: Extract<MilestoneStatus, "Approved" | "Returned">,
  rating: number,
  comment: string
): StoreState {
  const store = loadStore();
  const target = store.milestoneSummaries.find((s) => s.id === summaryId);
  if (target) {
    target.status = status;
    target.supervisorRating = rating;
    target.supervisorComment = comment.trim();
    target.reviewedAt = new Date().toISOString();
    saveStore(store);
  }
  return store;
}

export function logReferenceCheck(entry: ReferenceCheckLog): StoreState {
  const store = loadStore();
  store.referenceLogs.unshift(entry);
  if (store.scholars[entry.scholarCode]) {
    store.scholars[entry.scholarCode].lastActiveAt = new Date().toISOString();
  }
  saveStore(store);
  return store;
}

export function logPaperSearch(entry: PaperSearchLog): StoreState {
  const store = loadStore();
  store.paperSearchLogs.unshift(entry);
  if (store.scholars[entry.scholarCode]) {
    store.scholars[entry.scholarCode].lastActiveAt = new Date().toISOString();
  }
  saveStore(store);
  return store;
}

export function logJournalCheck(entry: JournalCheckLog): StoreState {
  const store = loadStore();
  store.journalLogs.unshift(entry);
  if (store.scholars[entry.scholarCode]) {
    store.scholars[entry.scholarCode].lastActiveAt = new Date().toISOString();
  }
  saveStore(store);
  return store;
}

export function saveFeedback(entry: ScholarFeedback): StoreState {
  const store = loadStore();
  store.feedbacks.unshift(entry);
  if (store.scholars[entry.scholarCode]) {
    store.scholars[entry.scholarCode].lastActiveAt = new Date().toISOString();
  }
  saveStore(store);
  return store;
}

export function getApprovedMilestonesForScholar(
  store: StoreState,
  scholarCode: string
): Set<MilestoneId> {
  const approved = new Set<MilestoneId>();
  for (const item of store.milestoneSummaries) {
    if (item.scholarCode === scholarCode && item.status === "Approved") {
      approved.add(item.milestoneId);
    }
  }
  return approved;
}

export function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number | boolean | null | undefined>>): void {
  const escapeCell = (val: string | number | boolean | null | undefined): string => {
    const str = val === null || val === undefined ? "" : String(val);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.map(escapeCell).join(","),
    ...rows.map((row) => row.map(escapeCell).join(",")),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
