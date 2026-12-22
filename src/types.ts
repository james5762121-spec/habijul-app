export type TabId = 'work' | 'cash' | 'ai' | 'settings';

export type AttendanceType = 'full' | 'half' | 'custom';
export type PaymentStatus = 'paid' | 'partial' | 'due';

export interface Worker {
  id: string;
  name: string;
  phone?: string;
  defaultWage: number;
  active: boolean;
  hidden?: boolean;
  createdAt: string;
}

export interface Grihostho {
  id: string;
  name: string;
  phone?: string;
  village?: string;
  hidden?: boolean;
  createdAt: string;
}

export interface GrihosthoBooking {
  id: string;
  grihosthoId: string;
  date: string; // YYYY-MM-DD
  workersNeeded: number;
  workType?: string;
  note?: string;
  status?: 'scheduled' | 'done';
  createdAt: string;
}

export interface WorkLogEntry {
  workerId: string;
  workerNameSnapshot: string;
  attendanceType: AttendanceType;
  wage: number;
  paidAmount: number;
  status: PaymentStatus;
}

export interface WorkLog {
  id: string;
  date: string; // YYYY-MM-DD
  grihosthoId: string;
  workType: string;
  entries: WorkLogEntry[];
  grihosthoBillOverride?: number;
  note?: string;
  createdAt: string;
}

export interface WorkerPayment {
  id: string;
  workerId: string;
  grihosthoId?: string;
  date: string; // YYYY-MM-DD
  amount: number;
  note?: string;
  createdAt: string;
}

export interface GrihosthoPayment {
  id: string;
  grihosthoId: string;
  date: string; // YYYY-MM-DD
  amount: number;
  note?: string;
  createdAt: string;
}

export type ExpenseCategory =
  | 'বাজার'
  | 'সার-ওষুধ'
  | 'নাস্তা'
  | 'যাতায়াত'
  | 'ব্যক্তিগত খরচ'
  | 'অন্যান্য';

export interface Expense {
  id: string;
  date: string; // YYYY-MM-DD
  category: ExpenseCategory;
  amount: number;
  note?: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  imagePreview?: string;
  modelUsed?: string;
  fallbackCount?: number;
  timestamp: string;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface AppSettings {
  primaryModel: string;
  fallbackModel2: string;
  fallbackModel3: string;
  showPersonalIncome: boolean;
  personalWorkerId: string;
}

export interface AppState {
  version: number;
  workers: Worker[];
  grihosthos: Grihostho[];
  workLogs: WorkLog[];
  workerPayments: WorkerPayment[];
  grihosthoPayments: GrihosthoPayment[];
  expenses: Expense[];
  bookings: GrihosthoBooking[];
  chatHistory: ChatMessage[];
  chatSessions: ChatSession[];
  activeChatSessionId: string;
  settings: AppSettings;
}
