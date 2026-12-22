import {AppSettings, AppState, ChatMessage, ChatSession, Grihostho, Worker, WorkLog} from '../types';
import {getBnWeekday, getTodayISO} from '../utils/format';

export const STORAGE_KEY = 'habijul_mentor_v1';

export const AVAILABLE_MODELS = [
  {id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen (দ্রুত ও নির্ভুল - প্রস্তাবিত)'},
  {id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite (হালকা ও দ্রুত)'},
  {id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (স্ট্যান্ডার্ড মাল্টিমোডাল)'},
  {id: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash Lite (সাশ্রয়ী ব্যাকআপ)'},
  {id: 'gemini-4-neon', label: 'Gemini 4 Neon (গভীর বিশ্লেষণ)'},
  {id: 'gemini-3-flash-preview', label: 'Gemini 3 Flash Preview'},
];

export const DEFAULT_SETTINGS: AppSettings = {
  primaryModel: 'gemini-4-hydrogen',
  fallbackModel2: 'gemini-3.5-flash-lite',
  fallbackModel3: 'gemini-2.5-flash',
  showPersonalIncome: true,
  personalWorkerId: '',
};

export function createChatTitleFromMessages(messages: ChatMessage[]): string {
  const firstUser = messages.find((m) => m.role === 'user' && m.text.trim());
  if (!firstUser) return 'নতুন চ্যাট';
  const cleaned = firstUser.text.replace(/\s+/g, ' ').trim();
  return cleaned.length > 36 ? `${cleaned.slice(0, 36)}…` : cleaned;
}

function normalizeChatSessions(
  rawSessions: unknown,
  legacyHistory: unknown,
  rawActiveId: unknown
): {chatSessions: ChatSession[]; activeChatSessionId: string; chatHistory: ChatMessage[]} {
  const validMessages = (arr: unknown): ChatMessage[] =>
    Array.isArray(arr)
      ? (arr.filter(
          (m) =>
            m &&
            typeof m === 'object' &&
            typeof (m as Record<string, unknown>).text === 'string'
        ) as ChatMessage[])
      : [];

  let sessions: ChatSession[] = Array.isArray(rawSessions)
    ? rawSessions
        .filter((s) => s && typeof s === 'object')
        .map((s) => {
          const obj = s as Partial<ChatSession>;
          const msgs = validMessages(obj.messages);
          const nowIso = new Date().toISOString();
          return {
            id:
              typeof obj.id === 'string' && obj.id
                ? obj.id
                : `chat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
            title:
              typeof obj.title === 'string' && obj.title.trim()
                ? obj.title.trim()
                : createChatTitleFromMessages(msgs),
            messages: msgs,
            createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : nowIso,
            updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : nowIso,
          };
        })
    : [];

  const legacyMsgs = validMessages(legacyHistory);
  if (sessions.length === 0 && legacyMsgs.length > 0) {
    const firstTs = legacyMsgs[0]?.timestamp ?? new Date().toISOString();
    const lastTs = legacyMsgs[legacyMsgs.length - 1]?.timestamp ?? firstTs;
    sessions = [
      {
        id: 'chat_migrated_1',
        title: createChatTitleFromMessages(legacyMsgs),
        messages: legacyMsgs,
        createdAt: firstTs,
        updatedAt: lastTs,
      },
    ];
  }

  let activeId = typeof rawActiveId === 'string' ? rawActiveId : '';
  if (activeId && !sessions.some((s) => s.id === activeId)) {
    activeId = sessions[0]?.id ?? '';
  } else if (!activeId && sessions.length > 0) {
    activeId = sessions[0].id;
  }

  const activeSession = sessions.find((s) => s.id === activeId);
  return {
    chatSessions: sessions,
    activeChatSessionId: activeId,
    chatHistory: activeSession ? activeSession.messages : legacyMsgs,
  };
}

export function createInitialState(): AppState {
  return {
    version: 2,
    workers: [],
    grihosthos: [],
    workLogs: [],
    workerPayments: [],
    grihosthoPayments: [],
    expenses: [],
    bookings: [],
    chatHistory: [],
    chatSessions: [],
    activeChatSessionId: '',
    settings: {...DEFAULT_SETTINGS},
  };
}

export function loadAppState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || typeof parsed !== 'object') return createInitialState();
    const chatData = normalizeChatSessions(
      parsed.chatSessions,
      parsed.chatHistory,
      parsed.activeChatSessionId
    );
    return {
      version: 2,
      workers: Array.isArray(parsed.workers) ? parsed.workers : [],
      grihosthos: Array.isArray(parsed.grihosthos) ? parsed.grihosthos : [],
      workLogs: Array.isArray(parsed.workLogs) ? parsed.workLogs : [],
      workerPayments: Array.isArray(parsed.workerPayments) ? parsed.workerPayments : [],
      grihosthoPayments: Array.isArray(parsed.grihosthoPayments) ? parsed.grihosthoPayments : [],
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      bookings: Array.isArray(parsed.bookings) ? parsed.bookings : [],
      ...chatData,
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return createInitialState();
  }
}

export function saveAppState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    try {
      const trimmed: AppState = {
        ...state,
        chatHistory: state.chatHistory.slice(-20).map((msg) => ({
          ...msg,
          imagePreview: undefined,
        })),
        chatSessions: state.chatSessions.slice(0, 30).map((session) => ({
          ...session,
          messages: session.messages.slice(-30).map((msg) => ({
            ...msg,
            imagePreview: undefined,
          })),
        })),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignore quota errors
    }
  }
}

export function getWorkLogBillTotal(log: WorkLog): number {
  if (typeof log.grihosthoBillOverride === 'number' && log.grihosthoBillOverride >= 0) {
    return log.grihosthoBillOverride;
  }
  return log.entries.reduce((sum, e) => sum + (Number(e.wage) || 0), 0);
}

export interface GrihosthoWorkerBreakdown {
  workerId: string;
  workerName: string;
  daysWorked: number;
  totalWage: number;
  totalPaid: number;
  due: number;
}

export interface GrihosthoLedger {
  grihostho: Grihostho;
  workerSupplyBill: number;
  totalBill: number;
  totalPaidFromGrihostho: number;
  receivable: number;
  // Per-Grihostho Worker Bill metrics
  workerCount: number;
  totalWorkerWages: number;
  totalWorkerPaid: number;
  totalWorkerDue: number;
  workers: GrihosthoWorkerBreakdown[];
}

export interface WorkerDueSummary {
  worker: Worker;
  totalEarned: number;
  paidOnSpot: number;
  paidLater: number;
  totalPaid: number;
  due: number;
  advance: number;
  daysWorked: number;
}

export interface ComputedAccountSummary {
  grihosthoLedgers: GrihosthoLedger[];
  totalReceivableFromGrihostho: number;
  totalBilledToGrihostho: number;
  totalReceivedFromGrihostho: number;
  totalWorkerWagesEarned: number;
  totalPaidToWorkers: number;
  totalWorkerDue: number;
  workerDues: WorkerDueSummary[];
  personalWorkerSummary: WorkerDueSummary | null;
  totalExpenses: number;
  cashInHand: number;
  todayWorkersCount: number;
  todayWorkerNames: string[];
  todayWagesTotal: number;
}

export function computeSummary(state: AppState): ComputedAccountSummary {
  const workerNameLookup = new Map<string, string>();
  for (const w of state.workers) {
    workerNameLookup.set(w.id, w.name);
  }

  // Per-grihostho internal maps
  const grihosthoWorkerMaps = new Map<
    string,
    Map<
      string,
      {
        workerId: string;
        workerName: string;
        daysWorked: number;
        totalWage: number;
        totalPaid: number;
      }
    >
  >();

  const grihosthoMap = new Map<string, GrihosthoLedger>();

  for (const g of state.grihosthos) {
    grihosthoMap.set(g.id, {
      grihostho: g,
      workerSupplyBill: 0,
      totalBill: 0,
      totalPaidFromGrihostho: 0,
      receivable: 0,
      workerCount: 0,
      totalWorkerWages: 0,
      totalWorkerPaid: 0,
      totalWorkerDue: 0,
      workers: [],
    });
    grihosthoWorkerMaps.set(g.id, new Map());
  }

  let totalWorkerWagesEarned = 0;
  let totalPaidOnSpotToWorkers = 0;

  const workerMap = new Map<string, WorkerDueSummary>();
  for (const w of state.workers) {
    workerMap.set(w.id, {
      worker: w,
      totalEarned: 0,
      paidOnSpot: 0,
      paidLater: 0,
      totalPaid: 0,
      due: 0,
      advance: 0,
      daysWorked: 0,
    });
  }

  const todayISO = getTodayISO();
  const todayWorkerSet = new Set<string>();
  const todayNames: string[] = [];
  let todayWagesTotal = 0;

  for (const log of state.workLogs) {
    const bill = getWorkLogBillTotal(log);
    const gEntry = grihosthoMap.get(log.grihosthoId);
    const gwMap = grihosthoWorkerMaps.get(log.grihosthoId);

    if (gEntry) {
      gEntry.workerSupplyBill += bill;
    }

    for (const entry of log.entries) {
      const wage = Number(entry.wage) || 0;
      const paid = Number(entry.paidAmount) || 0;
      totalWorkerWagesEarned += wage;
      totalPaidOnSpotToWorkers += paid;

      const wStat = workerMap.get(entry.workerId);
      if (wStat) {
        wStat.totalEarned += wage;
        wStat.paidOnSpot += paid;
        wStat.daysWorked += 1;
      }

      if (gwMap && gEntry) {
        const existing = gwMap.get(entry.workerId) ?? {
          workerId: entry.workerId,
          workerName: workerNameLookup.get(entry.workerId) ?? entry.workerNameSnapshot,
          daysWorked: 0,
          totalWage: 0,
          totalPaid: 0,
        };
        existing.daysWorked += 1;
        existing.totalWage += wage;
        existing.totalPaid += paid;
        gwMap.set(entry.workerId, existing);
        gEntry.totalWorkerWages += wage;
        gEntry.totalWorkerPaid += paid;
      }

      if (log.date === todayISO) {
        todayWagesTotal += wage;
        if (!todayWorkerSet.has(entry.workerId)) {
          todayWorkerSet.add(entry.workerId);
          todayNames.push(entry.workerNameSnapshot);
        }
      }
    }
  }

  let totalPaidLaterToWorkers = 0;
  for (const wp of state.workerPayments) {
    const amt = Number(wp.amount) || 0;
    totalPaidLaterToWorkers += amt;

    const wStat = workerMap.get(wp.workerId);
    if (wStat) {
      wStat.paidLater += amt;
    }

    if (wp.grihosthoId) {
      const gEntry = grihosthoMap.get(wp.grihosthoId);
      const gwMap = grihosthoWorkerMaps.get(wp.grihosthoId);
      if (gEntry && gwMap) {
        const existing = gwMap.get(wp.workerId) ?? {
          workerId: wp.workerId,
          workerName: workerNameLookup.get(wp.workerId) ?? 'কর্মী',
          daysWorked: 0,
          totalWage: 0,
          totalPaid: 0,
        };
        existing.totalPaid += amt;
        gwMap.set(wp.workerId, existing);
        gEntry.totalWorkerPaid += amt;
      }
    }
  }

  let totalReceivedFromGrihostho = 0;
  for (const pay of state.grihosthoPayments) {
    const amt = Number(pay.amount) || 0;
    totalReceivedFromGrihostho += amt;
    const gEntry = grihosthoMap.get(pay.grihosthoId);
    if (gEntry) {
      gEntry.totalPaidFromGrihostho += amt;
    }
  }

  let totalReceivableFromGrihostho = 0;
  let totalBilledToGrihostho = 0;
  const grihosthoLedgers = Array.from(grihosthoMap.values()).map((item) => {
    item.totalBill = item.workerSupplyBill;
    item.receivable = item.totalBill - item.totalPaidFromGrihostho;
    totalBilledToGrihostho += item.totalBill;
    totalReceivableFromGrihostho += item.receivable;

    const gwMap = grihosthoWorkerMaps.get(item.grihostho.id);
    if (gwMap) {
      item.workers = Array.from(gwMap.values()).map((w) => ({
        ...w,
        due: Math.max(0, w.totalWage - w.totalPaid),
      }));
      item.workerCount = item.workers.length;
      item.totalWorkerDue = Math.max(0, item.totalWorkerWages - item.totalWorkerPaid);
    }

    return item;
  });

  const workerDues = Array.from(workerMap.values()).map((item) => {
    item.totalPaid = item.paidOnSpot + item.paidLater;
    item.due = Math.max(0, item.totalEarned - item.totalPaid);
    item.advance = Math.max(0, item.totalPaid - item.totalEarned);
    return item;
  });

  const totalPaidToWorkers = totalPaidOnSpotToWorkers + totalPaidLaterToWorkers;
  const totalWorkerDue = workerDues.reduce((sum, w) => sum + w.due, 0);
  const totalExpenses = state.expenses.reduce((sum, ex) => sum + (Number(ex.amount) || 0), 0);
  const cashInHand = totalReceivedFromGrihostho - totalPaidToWorkers - totalExpenses;

  const personalWorkerSummary = state.settings.personalWorkerId
    ? workerDues.find((w) => w.worker.id === state.settings.personalWorkerId) ?? null
    : null;

  return {
    grihosthoLedgers,
    totalReceivableFromGrihostho,
    totalBilledToGrihostho,
    totalReceivedFromGrihostho,
    totalWorkerWagesEarned,
    totalPaidToWorkers,
    totalWorkerDue,
    workerDues,
    personalWorkerSummary,
    totalExpenses,
    cashInHand,
    todayWorkersCount: todayWorkerSet.size,
    todayWorkerNames: todayNames,
    todayWagesTotal,
  };
}

export function buildAIContextSummary(state: AppState) {
  const summary = computeSummary(state);
  return {
    todayDate: getTodayISO(),
    cashInHandBDT: summary.cashInHand,
    totalReceivableFromGrihosthoBDT: summary.totalReceivableFromGrihostho,
    totalReceivedFromGrihosthoBDT: summary.totalReceivedFromGrihostho,
    totalPaidToWorkersBDT: summary.totalPaidToWorkers,
    totalWorkerDueBDT: summary.totalWorkerDue,
    totalPersonalExpensesBDT: summary.totalExpenses,
    todayActiveWorkersCount: summary.todayWorkersCount,
    todayWorkers: summary.todayWorkerNames,
    todayWagesTotalBDT: summary.todayWagesTotal,
    grihosthoDues: summary.grihosthoLedgers.map((g) => ({
      name: g.grihostho.name,
      workerCount: g.workerCount,
      totalWorkerWagesBDT: g.totalWorkerWages,
      totalWorkerPaidBDT: g.totalWorkerPaid,
      totalWorkerDueBDT: g.totalWorkerDue,
      totalBillBDT: g.totalBill,
      receivedFromGrihosthoBDT: g.totalPaidFromGrihostho,
      receivableFromGrihosthoBDT: g.receivable,
    })),
    workerDues: summary.workerDues
      .filter((w) => w.totalEarned > 0 || w.due > 0 || w.advance > 0)
      .map((w) => ({
        name: w.worker.name,
        defaultWageBDT: w.worker.defaultWage,
        daysWorked: w.daysWorked,
        totalEarnedBDT: w.totalEarned,
        paidBDT: w.totalPaid,
        dueBDT: w.due,
        advanceBDT: w.advance,
      })),
    recentExpenses: state.expenses.slice(0, 10).map((e) => ({
      date: e.date,
      category: e.category,
      amountBDT: e.amount,
      note: e.note || '',
    })),
    upcomingBookings: state.bookings
      .filter((b) => b.status !== 'done')
      .slice(0, 15)
      .map((b) => ({
        date: b.date,
        weekdayBn: getBnWeekday(b.date),
        grihosthoName:
          state.grihosthos.find((g) => g.id === b.grihosthoId)?.name ?? 'অজানা গেরস্ত',
        workersNeeded: b.workersNeeded,
        workType: b.workType || '',
        note: b.note || '',
      })),
    ...(summary.personalWorkerSummary
      ? {
          personalProfileSelected: true,
          personalWorkerName: summary.personalWorkerSummary.worker.name,
          personalDaysWorked: summary.personalWorkerSummary.daysWorked,
          personalTotalEarnedBDT: summary.personalWorkerSummary.totalEarned,
          personalPaidBDT: summary.personalWorkerSummary.totalPaid,
          personalDueBDT: summary.personalWorkerSummary.due,
          personalNetAfterExpensesBDT:
            summary.personalWorkerSummary.totalPaid - summary.totalExpenses,
        }
      : {personalProfileSelected: false}),
  };
}

function stripTrailingCommas(input: string): string {
  return input.replace(/,\s*([}\]])/g, '$1');
}

function extractObjectsFromSection(text: string, keyName: string): unknown[] {
  const keyPattern = new RegExp(`"${keyName}"\\s*:\\s*\\[`);
  const match = keyPattern.exec(text);
  if (!match) return [];

  const startIdx = match.index + match[0].length;
  const items: unknown[] = [];
  let i = startIdx;
  let depth = 0;
  let inString = false;
  let escape = false;
  let objStart = -1;

  while (i < text.length) {
    const ch = text[i];
    if (inString) {
      if (escape) {
        escape = false;
      } else if (ch === '\\') {
        escape = true;
      } else if (ch === '"') {
        inString = false;
      }
      i += 1;
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      if (depth === 0) objStart = i;
      depth += 1;
    } else if (ch === '}') {
      if (depth > 0) {
        depth -= 1;
        if (depth === 0 && objStart !== -1) {
          const chunk = text.slice(objStart, i + 1);
          try {
            items.push(JSON.parse(stripTrailingCommas(chunk)));
          } catch {
            // Skip only the single corrupted object
          }
          objStart = -1;
        }
      }
    } else if (ch === ']' && depth === 0) {
      break;
    }
    i += 1;
  }

  return items;
}

export function parseBackupText(rawText: string): unknown {
  const cleaned = rawText
    .replace(/^\uFEFF/, '')
    .replace(/[\u0000\u200B-\u200D\uFEFF]/g, '')
    .trim();

  if (!cleaned) {
    throw new Error('EMPTY_FILE');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(stripTrailingCommas(cleaned));
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      const sliced = stripTrailingCommas(cleaned.slice(firstBrace, lastBrace + 1));
      parsed = JSON.parse(sliced);
    } else {
      throw new Error('INVALID_JSON');
    }
  }

  if (typeof parsed === 'string') {
    parsed = JSON.parse(stripTrailingCommas(parsed.trim()));
  }

  return parsed;
}

export interface RecoveredBackupResult {
  state: AppState;
  recoveredPartially: boolean;
  warnings: string[];
}

export function recoverBackupFromText(rawText: string): RecoveredBackupResult | null {
  const cleaned = rawText
    .replace(/^\uFEFF/, '')
    .replace(/[\u0000\u200B-\u200D\uFEFF]/g, '')
    .trim();

  if (!cleaned) return null;

  // Attempt 1: Normal / forgiving JSON parse
  try {
    const parsed = parseBackupText(cleaned);
    const validated = validateBackupPayload(parsed);
    if (validated) {
      return {
        state: validated,
        recoveredPartially: false,
        warnings: [],
      };
    }
  } catch {
    // Continue to partial object recovery below
  }

  // Attempt 2: Recover every valid record from partially broken/truncated JSON text
  const recoverableKeys = [
    'workers',
    'grihosthos',
    'workLogs',
    'workerPayments',
    'grihosthoPayments',
    'expenses',
    'bookings',
    'chatSessions',
    'chatHistory',
  ] as const;

  const partialObj: Record<string, unknown> = {};
  let totalRecovered = 0;

  for (const key of recoverableKeys) {
    const items = extractObjectsFromSection(cleaned, key);
    if (items.length > 0) {
      partialObj[key] = items;
      totalRecovered += items.length;
    }
  }

  if (totalRecovered > 0) {
    const recoveredState = validateBackupPayload(partialObj);
    if (recoveredState) {
      return {
        state: recoveredState,
        recoveredPartially: true,
        warnings: ['ফাইলের ভাঙা অংশ বাদ দিয়ে সঠিক রেকর্ডগুলো সরাসরি নেওয়া হয়েছে।'],
      };
    }
  }

  return null;
}

export function validateBackupPayload(raw: unknown): AppState | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;

  let obj = raw as Record<string, unknown>;
  // Unwrap common backup wrappers such as { data: {...} } or { backup: {...} }
  if (
    !Array.isArray(obj.workers) &&
    !Array.isArray(obj.grihosthos) &&
    !Array.isArray(obj.workLogs) &&
    !Array.isArray(obj.expenses) &&
    !Array.isArray(obj.bookings) &&
    !Array.isArray(obj.chatSessions) &&
    !Array.isArray(obj.chatHistory)
  ) {
    const candidate = obj.data ?? obj.backup ?? obj.state;
    if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
      obj = candidate as Record<string, unknown>;
    }
  }

  const safeArray = <T,>(value: unknown): T[] =>
    Array.isArray(value)
      ? (value.filter((item) => item && typeof item === 'object') as T[])
      : [];

  const settingsObj =
    obj.settings && typeof obj.settings === 'object' && !Array.isArray(obj.settings)
      ? (obj.settings as Partial<AppSettings>)
      : {};

  const chatData = normalizeChatSessions(
    obj.chatSessions,
    obj.chatHistory,
    obj.activeChatSessionId
  );

  return {
    version: 2,
    workers: safeArray<AppState['workers'][number]>(obj.workers),
    grihosthos: safeArray<AppState['grihosthos'][number]>(obj.grihosthos),
    workLogs: safeArray<AppState['workLogs'][number]>(obj.workLogs),
    workerPayments: safeArray<AppState['workerPayments'][number]>(obj.workerPayments),
    grihosthoPayments: safeArray<AppState['grihosthoPayments'][number]>(obj.grihosthoPayments),
    expenses: safeArray<AppState['expenses'][number]>(obj.expenses),
    bookings: safeArray<AppState['bookings'][number]>(obj.bookings),
    ...chatData,
    settings: {
      ...DEFAULT_SETTINGS,
      ...settingsObj,
    },
  };
}
