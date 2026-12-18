import React, {useMemo, useState} from 'react';
import {Plus, Trash2, UserCheck, Wallet, X} from 'lucide-react';
import {AppState, Expense, ExpenseCategory} from '../types';
import {ComputedAccountSummary} from '../store/storage';
import {formatBDT, formatBnDate, generateId, getTodayISO, toBnDigits} from '../utils/format';
import {ConfirmDialog} from './ConfirmDialog';

interface CashTabProps {
  state: AppState;
  summary: ComputedAccountSummary;
  onUpdateState: (updater: (prev: AppState) => AppState) => void;
}

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'বাজার',
  'সার-ওষুধ',
  'নাস্তা',
  'যাতায়াত',
  'ব্যক্তিগত খরচ',
  'অন্যান্য',
];

export const CashTab: React.FC<CashTabProps> = ({state, summary, onUpdateState}) => {
  // Expense Form State
  const [expDate, setExpDate] = useState(getTodayISO());
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('বাজার');
  const [expAmount, setExpAmount] = useState('');
  const [expNote, setExpNote] = useState('');
  const [expFeedback, setExpFeedback] = useState<string | null>(null);

  // Expense Filters
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [filterDate, setFilterDate] = useState<string>('');

  // Confirm Dialog
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    onConfirm: () => void;
  }>({
    open: false,
    title: '',
    description: '',
    onConfirm: () => {},
  });

  const addExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.round(Number(expAmount) || 0);
    if (amt <= 0) return;

    const newExp: Expense = {
      id: generateId('exp'),
      date: expDate,
      category: expCategory,
      amount: amt,
      note: expNote.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    onUpdateState((prev) => ({
      ...prev,
      expenses: [newExp, ...prev.expenses].sort((a, b) => b.date.localeCompare(a.date)),
    }));
    setExpAmount('');
    setExpNote('');
    setExpFeedback('খরচ সংরক্ষিত হয়েছে।');
    setTimeout(() => setExpFeedback(null), 3000);
  };

  const requestDeleteExpense = (exp: Expense) => {
    setConfirmState({
      open: true,
      title: 'খরচের হিসাব মুছবেন?',
      description: `${formatBnDate(exp.date)} তারিখের ${exp.category} (${formatBDT(exp.amount)}) মুছে যাবে।`,
      onConfirm: () => {
        onUpdateState((prev) => ({
          ...prev,
          expenses: prev.expenses.filter((x) => x.id !== exp.id),
        }));
        setConfirmState((s) => ({...s, open: false}));
      },
    });
  };

  const filteredExpenses = useMemo(() => {
    return state.expenses.filter((exp) => {
      if (filterCategory !== 'ALL' && exp.category !== filterCategory) return false;
      if (filterDate && exp.date !== filterDate) return false;
      return true;
    });
  }, [state.expenses, filterCategory, filterDate]);

  const filteredExpenseTotal = useMemo(
    () => filteredExpenses.reduce((sum, e) => sum + e.amount, 0),
    [filteredExpenses]
  );

  const personalWorker = summary.personalWorkerSummary;
  const personalRemainingAfterExpenses = personalWorker
    ? personalWorker.totalPaid - summary.totalExpenses
    : -summary.totalExpenses;

  return (
    <div className="space-y-5">
      {/* Top Personal Dashboard (Only Selected User from Settings + Personal Expenses) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {/* Selected User's Personal Earnings Card */}
        <div className="rounded-2xl bg-emerald-800 text-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-emerald-100">
              {personalWorker
                ? `আমার হিসাব (${personalWorker.worker.name})`
                : 'আমার ব্যক্তিগত কাজের হিসাব'}
            </span>
            <UserCheck className="w-4 h-4 text-emerald-200" />
          </div>

          {personalWorker ? (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-3xl font-bold tracking-tight tabular-nums">
                  {formatBDT(personalWorker.totalEarned)}
                </p>
                <span className="text-xs font-medium text-emerald-100 tabular-nums">
                  মোট কাজ {toBnDigits(personalWorker.daysWorked)} দিন
                </span>
              </div>
              <div className="pt-2 border-t border-emerald-700/80 space-y-1 text-xs text-emerald-100 tabular-nums">
                <div className="flex justify-between">
                  <span>হাতে পেয়েছি</span>
                  <span>{formatBDT(personalWorker.totalPaid)}</span>
                </div>
                <div className="flex justify-between">
                  <span>পাওনা বাকি</span>
                  <span>{formatBDT(personalWorker.due)}</span>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-1.5 pt-1">
              <p className="text-base font-bold text-white">নিজের নাম নির্বাচন করা হয়নি</p>
              <p className="text-xs text-emerald-100 leading-relaxed">
                <strong>সেটিংস</strong> ট্যাবে গিয়ে কর্মী তালিকা থেকে আপনার নিজের নাম সিলেক্ট
                করুন। শুধু সেই ব্যক্তির কাজের হিসাব এখানে দেখাবে।
              </p>
            </div>
          )}
        </div>

        {/* Personal Expense & Net Balance Card */}
        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600">
              ব্যক্তিগত খরচ ও হাতে অবশিষ্ট
            </span>
            <Wallet className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="text-3xl font-bold text-slate-900 tracking-tight tabular-nums">
            {formatBDT(summary.totalExpenses)}
          </p>
          <div className="pt-2 border-t border-slate-100 space-y-1 text-xs text-slate-600 tabular-nums">
            <div className="flex justify-between">
              <span>মোট ব্যক্তিগত খরচ</span>
              <span className="text-rose-700 font-semibold">
                - {formatBDT(summary.totalExpenses)}
              </span>
            </div>
            {personalWorker && (
              <div className="flex justify-between font-semibold text-slate-800">
                <span>খরচের পর হাতে অবশিষ্ট</span>
                <span className="text-emerald-800">
                  {formatBDT(personalRemainingAfterExpenses)}
                </span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Personal Expense Tracker Only */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form
          onSubmit={addExpense}
          className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-3.5"
        >
          <h2 className="text-base font-bold text-slate-900">ব্যক্তিগত খরচ যোগ করুন</h2>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">খরচের খাত</label>
            <div className="flex flex-wrap gap-1.5">
              {EXPENSE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setExpCategory(cat)}
                  className={`min-h-[38px] rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                    expCategory === cat
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                টাকার পরিমাণ (৳) *
              </label>
              <input
                type="number"
                min={1}
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                placeholder="যেমন: ২৫০"
                className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold tabular-nums"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">তারিখ</label>
              <input
                type="date"
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
                required
              />
            </div>
          </div>

          <div>
            <input
              type="text"
              value={expNote}
              onChange={(e) => setExpNote(e.target.value)}
              placeholder="বিবরণ / নোট (যেমন: বাজার, নাস্তা)"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
            />
          </div>

          {expFeedback && (
            <p className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
              {expFeedback}
            </p>
          )}

          <button
            type="submit"
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>খরচ সংরক্ষণ করুন</span>
          </button>
        </form>

        {/* Expense History with Category & Date Filter */}
        <section className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="text-base font-bold text-slate-900">ব্যক্তিগত খরচের তালিকা</h3>
            <span className="text-xs font-semibold text-slate-700 tabular-nums">
              মোট: {formatBDT(filteredExpenseTotal)}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800"
            >
              <option value="ALL">সব খাত</option>
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="flex-1 min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800"
              />
              {filterDate && (
                <button
                  type="button"
                  onClick={() => setFilterDate('')}
                  className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-100"
                  aria-label="তারিখ ফিল্টার মুছুন"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {filteredExpenses.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              কোনো খরচের হিসাব পাওয়া যায়নি।
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredExpenses.map((exp) => (
                <div key={exp.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {exp.category}
                      {exp.note ? ` · ${exp.note}` : ''}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {formatBnDate(exp.date)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-bold text-rose-700 tabular-nums">
                      -{formatBDT(exp.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => requestDeleteExpense(exp)}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-rose-600 hover:bg-rose-50"
                      aria-label="মুছুন"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={confirmState.open}
        title={confirmState.title}
        description={confirmState.description}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState((s) => ({...s, open: false}))}
      />
    </div>
  );
};
