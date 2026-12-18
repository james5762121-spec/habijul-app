import {AppSettings, AppState, Grihostho, Worker, WorkLog} from '../types';
import {getTodayISO} from '../utils/format';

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

export function createInitialState(): AppState {
  return {
    version: 2,
    workers: [],
    grihosthos: [],
    workLogs: [],
    workerPayments: [],
    grihosthoPayments: [],
    expenses: [],
    chatHistory: [],
    settings: {...DEFAULT_SETTINGS},
  };
}

export function loadAppState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || typeof parsed !== 'object') return createInitialState();
    return {
      version: 2,
      workers: Array.isArray(parsed.workers) ? parsed.workers : [],
      grihosthos: Array.isArray(parsed.grihosthos) ? parsed.grihosthos : [],
      workLogs: Array.isArray(parsed.workLogs) ? parsed.workLogs : [],
      workerPayments: Array.isArray(parsed.workerPayments) ? parsed.workerPayments : [],
      grihosthoPayments: Array.isArray(parsed.grihosthoPayments) ? parsed.grihosthoPayments : [],
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      chatHistory: Array.isArray(parsed.chatHistory) ? parsed.chatHistory : [],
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

export function validateBackupPayload(raw: unknown): AppState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const requiredArrays = [
    'workers',
    'grihosthos',
    'workLogs',
    'grihosthoPayments',
    'expenses',
  ];
  for (const key of requiredArrays) {
    if (!Array.isArray(obj[key])) return null;
  }
  const settingsObj =
    obj.settings && typeof obj.settings === 'object'
      ? (obj.settings as Partial<AppSettings>)
      : {};
  return {
    version: 2,
    workers: obj.workers as AppState['workers'],
    grihosthos: obj.grihosthos as AppState['grihosthos'],
    workLogs: obj.workLogs as AppState['workLogs'],
    workerPayments: Array.isArray(obj.workerPayments)
      ? (obj.workerPayments as AppState['workerPayments'])
      : [],
    grihosthoPayments: obj.grihosthoPayments as AppState['grihosthoPayments'],
    expenses: obj.expenses as AppState['expenses'],
    chatHistory: Array.isArray(obj.chatHistory) ? (obj.chatHistory as AppState['chatHistory']) : [],
    settings: {
      ...DEFAULT_SETTINGS,
      ...settingsObj,
    },
  };
}
