import {useCallback, useEffect, useMemo, useState} from 'react';
import {
  Bot,
  ClipboardList,
  Settings,
  Sprout,
  Wallet,
  WifiOff,
} from 'lucide-react';
import {AppState, TabId} from './types';
import {computeSummary, loadAppState, saveAppState} from './store/storage';
import {useOnlineStatus, useServiceWorkerRegistration} from './hooks/usePWA';
import {WorkTab} from './components/WorkTab';
import {CashTab} from './components/CashTab';
import {AiTab} from './components/AiTab';
import {SettingsTab} from './components/SettingsTab';
import {PWAInstallButton} from './components/PWAInstallButton';

const NAV_ITEMS: Array<{id: TabId; label: string; icon: typeof ClipboardList}> = [
  {id: 'work', label: 'হাজিরা ও কারবার', icon: ClipboardList},
  {id: 'cash', label: 'হিসাব ও খরচ', icon: Wallet},
  {id: 'ai', label: 'কৃষি মেন্টর AI', icon: Bot},
  {id: 'settings', label: 'সেটিংস', icon: Settings},
];

export default function App() {
  useServiceWorkerRegistration();
  const isOnline = useOnlineStatus();

  const [state, setState] = useState<AppState>(() => loadAppState());
  const [activeTab, setActiveTab] = useState<TabId>('work');

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  const handleUpdateState = useCallback((updater: (prev: AppState) => AppState) => {
    setState((prev) => updater(prev));
  }, []);

  const summary = useMemo(() => computeSummary(state), [state]);

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900 flex flex-col">
      {/* Compact Top App Bar (48px mobile height to honor 15% sticky budget) */}
      <header className="sticky top-0 z-30 h-12 sm:h-14 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-6xl mx-auto h-full px-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 shrink-0">
            <span className="w-7 h-7 rounded-lg bg-emerald-700 text-white flex items-center justify-center shrink-0">
              <Sprout className="w-4 h-4" />
            </span>
            <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              হাবিজুল মেন্টর
            </h1>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-semibold">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-emerald-700 text-emerald-800'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
          </div>
        </div>
      </header>

      {/* Non-intrusive Offline Banner */}
      {!isOnline && (
        <div className="bg-amber-600 text-white text-xs font-medium px-4 py-1.5 flex items-center justify-center gap-2">
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>অফলাইন মোড — আপনার সব হিসাব ফোনে নিরাপদে সংরক্ষিত হচ্ছে</span>
        </div>
      )}

      {/* Main Scrollable Viewport */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-3.5 sm:px-6 py-4 pb-20 lg:pb-8">
        {activeTab === 'work' && (
          <WorkTab state={state} summary={summary} onUpdateState={handleUpdateState} />
        )}
        {activeTab === 'cash' && (
          <CashTab state={state} summary={summary} onUpdateState={handleUpdateState} />
        )}
        {activeTab === 'ai' && (
          <AiTab state={state} isOnline={isOnline} onUpdateState={handleUpdateState} />
        )}
        {activeTab === 'settings' && (
          <SettingsTab state={state} onUpdateState={handleUpdateState} />
        )}
      </main>

      {/* Fixed Bottom Navigation Bar (Mobile / Tablet Portrait) */}
      <nav
        aria-label="মূল মেনু"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-4 items-center h-14 max-w-xl mx-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
                  active ? 'text-emerald-700' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.8]'}`} />
                <span className="text-[10px] font-semibold tracking-tight leading-none whitespace-nowrap truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
