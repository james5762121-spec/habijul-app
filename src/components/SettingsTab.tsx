import React, {useRef, useState} from 'react';
import {
  CheckCircle2,
  Cpu,
  Download,
  RotateCcw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {AppState} from '../types';
import {
  AVAILABLE_MODELS,
  createInitialState,
  validateBackupPayload,
} from '../store/storage';
import {formatBDT, getTodayISO, toBnDigits} from '../utils/format';
import {ConfirmDialog} from './ConfirmDialog';
import {PWAInstallButton} from './PWAInstallButton';

interface SettingsTabProps {
  state: AppState;
  onUpdateState: (updater: (prev: AppState) => AppState) => void;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({state, onUpdateState}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [pendingRestore, setPendingRestore] = useState<AppState | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const updateModel = (
    field: 'primaryModel' | 'fallbackModel2' | 'fallbackModel3',
    value: string
  ) => {
    onUpdateState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        [field]: value,
      },
    }));
  };

  const togglePersonalIncome = () => {
    onUpdateState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        showPersonalIncome: !prev.settings.showPersonalIncome,
      },
    }));
  };

  const selectPersonalWorker = (workerId: string) => {
    onUpdateState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        personalWorkerId: workerId,
        showPersonalIncome: workerId ? true : prev.settings.showPersonalIncome,
      },
    }));
  };

  const handleDownloadBackup = () => {
    const filename = `habijul-mentor-backup-${getTodayISO()}.json`;
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    setStatusMessage({
      type: 'success',
      text: `ব্যাকআপ ফাইল (${filename}) ডাউনলোড হয়েছে।`,
    });
  };

  const handleUploadSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const validated = validateBackupPayload(parsed);
      if (!validated) {
        setStatusMessage({
          type: 'error',
          text: 'সঠিক ব্যাকআপ ফাইল নয়। অনুগ্রহ করে হাবিজুল মেন্টরের JSON ফাইল দিন।',
        });
        return;
      }
      setPendingRestore(validated);
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'ফাইলটি পড়া যায়নি। সঠিক JSON ব্যাকআপ ফাইল নির্বাচন করুন।',
      });
    }
  };

  const confirmRestoreBackup = () => {
    if (!pendingRestore) return;
    onUpdateState(() => pendingRestore);
    setPendingRestore(null);
    setStatusMessage({
      type: 'success',
      text: 'সকল ডাটা সফলভাবে রিস্টোর হয়েছে!',
    });
  };

  const confirmResetAll = () => {
    onUpdateState(() => createInitialState());
    setConfirmResetOpen(false);
    setStatusMessage({
      type: 'success',
      text: 'অ্যাপের সকল ডাটা নতুন করে রিসেট করা হয়েছে।',
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left Column: Personal Worker Selection + AI Waterfall Models */}
      <div className="lg:col-span-6 space-y-5">
        {/* Personal Worker Profile Selection & Toggle */}
        <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                পার্সোনাল ইনকাম ভিউ ও নিজের নাম
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                কর্মী তালিকা থেকে আপনার নিজের নাম সিলেক্ট করলে "হিসাব ও খরচ" ট্যাবে আপনার নিজের
                কাজের আয়, দিন ও পাওনা সরাসরি চলে আসবে।
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={state.settings.showPersonalIncome}
              onClick={togglePersonalIncome}
              className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors ${
                state.settings.showPersonalIncome ? 'bg-emerald-700' : 'bg-slate-300'
              }`}
              aria-label="পার্সোনাল ইনকাম হিসাব দেখুন"
            >
              <span
                className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-xs transition-transform ${
                  state.settings.showPersonalIncome ? 'translate-x-7' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              নিজের নাম নির্বাচন করুন (কর্মী তালিকা থেকে)
            </label>
            <select
              value={state.settings.personalWorkerId}
              onChange={(e) => selectPersonalWorker(e.target.value)}
              className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900"
            >
              <option value="">-- কর্মী নির্বাচন করুন --</option>
              {state.workers.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({formatBDT(w.defaultWage)})
                </option>
              ))}
            </select>
            {state.workers.length === 0 && (
              <p className="mt-1.5 text-xs text-amber-700">
                এখনো কোনো কর্মী যোগ করা হয়নি। "হাজিরা ও কারবার" ট্যাব থেকে কর্মী যোগ করুন।
              </p>
            )}
          </div>

          <p className="text-xs font-medium text-slate-700">
            পার্সোনাল ইনকাম হিসাব দেখুন:{' '}
            <span
              className={
                state.settings.showPersonalIncome ? 'text-emerald-700' : 'text-slate-500'
              }
            >
              {state.settings.showPersonalIncome ? 'চালু আছে' : 'বন্ধ আছে'}
            </span>
          </p>
        </section>

        {/* 3-Model Priority Waterfall Fallback */}
        <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                এআই মডেল প্রায়োরিটি ও অটো ফ্যালব্যাক
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                প্রথম মডেল ব্যস্ত বা সীমা শেষ হলে স্বয়ংক্রিয়ভাবে পরের মডেলে চেষ্টা করবে। Gemini
                সংযোগ সার্ভার থেকে সুরক্ষিতভাবে যুক্ত আছে।
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                ১. প্রাথমিক মডেল (Primary Model)
              </label>
              <select
                value={state.settings.primaryModel}
                onChange={(e) => updateModel('primaryModel', e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900"
              >
                {AVAILABLE_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                ২. বিকল্প মডেল ২ (Fallback Model 2)
              </label>
              <select
                value={state.settings.fallbackModel2}
                onChange={(e) => updateModel('fallbackModel2', e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900"
              >
                {AVAILABLE_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                ৩. বিকল্প মডেল ৩ (Fallback Model 3)
              </label>
              <select
                value={state.settings.fallbackModel3}
                onChange={(e) => updateModel('fallbackModel3', e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900"
              >
                {AVAILABLE_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>
      </div>

      {/* Right Column: PWA Install, JSON Backup/Restore, Reset */}
      <div className="lg:col-span-6 space-y-5">
        {/* JSON Backup & Restore */}
        <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">ডাটা ব্যাকআপ ও রিস্টোর</h2>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                আপনার সকল হিসাব ফোনে অফলাইনে সংরক্ষিত থাকে। অন্য ফোনে নিতে JSON ফাইল ডাউনলোড
                ও আপলোড করুন।
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>JSON ডাউনলোড</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-100 transition-colors"
            >
              <Upload className="w-4 h-4 shrink-0" />
              <span>JSON আপলোড</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleUploadSelect}
              className="hidden"
            />
          </div>

          {statusMessage && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-center gap-2 ${
                statusMessage.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusMessage.text}</span>
            </div>
          )}

          {/* Data summary counts */}
          <div className="pt-2 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-slate-600 tabular-nums">
            <div>কর্মী: {toBnDigits(state.workers.length)} জন</div>
            <div>গেরস্ত: {toBnDigits(state.grihosthos.length)} জন</div>
            <div>কাজের খাতা: {toBnDigits(state.workLogs.length)} টি</div>
            <div>খরচ: {toBnDigits(state.expenses.length)} টি</div>
          </div>
        </section>

        {/* PWA Install + Reset */}
        <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
          <div className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">অফলাইন অ্যাপ ও রিসেট</h2>
            <p className="text-xs text-slate-500">
              হাবিজুল মেন্টর অফলাইনেও কাজ করে। চাইলে হোম স্ক্রিনে অ্যাপ হিসেবে ইনস্টল করুন।
            </p>
            <PWAInstallButton />
          </div>

          <div className="pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>সব ডাটা মুছে নতুন শুরু করুন</span>
            </button>
          </div>
        </section>
      </div>

      {/* Restore Backup Confirmation */}
      <ConfirmDialog
        open={!!pendingRestore}
        title="ব্যাকআপ ফাইল থেকে রিস্টোর করবেন?"
        description={
          pendingRestore
            ? `এই ফাইলে ${toBnDigits(pendingRestore.workers.length)} জন কর্মী, ${toBnDigits(
                pendingRestore.grihosthos.length
              )} জন গেরস্ত এবং ${toBnDigits(
                pendingRestore.workLogs.length
              )} টি কাজের রেকর্ড রয়েছে। রিস্টোর করলে বর্তমান ডাটার জায়গায় এটি বসে যাবে।`
            : ''
        }
        confirmLabel="হ্যাঁ, রিস্টোর করুন"
        danger={false}
        onConfirm={confirmRestoreBackup}
        onCancel={() => setPendingRestore(null)}
      />

      {/* Reset App Confirmation */}
      <ConfirmDialog
        open={confirmResetOpen}
        title="সব ডাটা মুছে ফেলবেন?"
        description="এতে আপনার ফোনে সংরক্ষিত সব কর্মী, গেরস্ত, হাজিরা ও খরচের হিসাব স্থায়ীভাবে মুছে যাবে। আগে JSON ব্যাকআপ ডাউনলোড করে রাখুন।"
        confirmLabel="সব মুছে ফেলুন"
        onConfirm={confirmResetAll}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
};
