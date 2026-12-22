import React, {useMemo, useState} from 'react';
import {
  Banknote,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  AppState,
  AttendanceType,
  Grihostho,
  GrihosthoBooking,
  GrihosthoPayment,
  PaymentStatus,
  Worker,
  WorkerPayment,
  WorkLog,
  WorkLogEntry,
} from '../types';
import {ComputedAccountSummary, getWorkLogBillTotal} from '../store/storage';
import {
  formatBDT,
  formatBnDate,
  formatBnDateWithDay,
  generateId,
  getBnWeekday,
  getOffsetISO,
  getTodayISO,
  getYesterdayISO,
  toBnDigits,
} from '../utils/format';
import {ConfirmDialog} from './ConfirmDialog';
import {RowActionMenu} from './RowActionMenu';

interface WorkTabProps {
  state: AppState;
  summary: ComputedAccountSummary;
  onUpdateState: (updater: (prev: AppState) => AppState) => void;
}

const WORK_SUGGESTIONS = [
  'মরিচ তোলা',
  'পেঁয়াজ কাটা',
  'ধান কাটা',
  'নিড়ানি',
  'সার ও সেচ',
  'মাটি কাটা',
];

interface DraftWorkerSelection {
  selected: boolean;
  attendanceType: AttendanceType;
  wage: number;
  status: PaymentStatus;
  paidAmount: number;
}

export const WorkTab: React.FC<WorkTabProps> = ({state, summary, onUpdateState}) => {
  const [subMode, setSubMode] = useState<'attendance' | 'bills'>('attendance');
  const [showWorkerManager, setShowWorkerManager] = useState(false);

  // Hidden items visibility toggles
  const [showHiddenWorkers, setShowHiddenWorkers] = useState(false);
  const [showHiddenGrihosthos, setShowHiddenGrihosthos] = useState(false);

  // Worker form modal state
  const [workerFormOpen, setWorkerFormOpen] = useState(false);
  const [editingWorker, setEditingWorker] = useState<Worker | null>(null);
  const [wName, setWName] = useState('');
  const [wPhone, setWPhone] = useState('');
  const [wRate, setWRate] = useState('700');

  // Quick Grihostho add/edit modal
  const [grihosthoModalOpen, setGrihosthoModalOpen] = useState(false);
  const [editingGrihostho, setEditingGrihostho] = useState<Grihostho | null>(null);
  const [gName, setGName] = useState('');
  const [gPhone, setGPhone] = useState('');
  const [gVillage, setGVillage] = useState('');

  // Daily Work / Attendance form state
  const [logDate, setLogDate] = useState(getTodayISO());
  const [selectedGrihosthoId, setSelectedGrihosthoId] = useState<string>(
    state.grihosthos[0]?.id ?? ''
  );
  const [workType, setWorkType] = useState('');
  const [logNote, setLogNote] = useState('');
  const [customBillEnabled, setCustomBillEnabled] = useState(false);
  const [customBillAmount, setCustomBillAmount] = useState('');
  const [selections, setSelections] = useState<Record<string, DraftWorkerSelection>>({});
  const [formFeedback, setFormFeedback] = useState<string | null>(null);

  // Collapsible dropdown toggles on first page for clean mobile UI
  const [showWorkerDropdown, setShowWorkerDropdown] = useState(false);
  const [showBookingsDropdown, setShowBookingsDropdown] = useState(false);

  // Advance Grihostho worker booking form state
  const [editingBookingId, setEditingBookingId] = useState<string | null>(null);
  const [bookingDate, setBookingDate] = useState(getOffsetISO(2));
  const [bookingGrihosthoId, setBookingGrihosthoId] = useState<string>(
    state.grihosthos[0]?.id ?? ''
  );
  const [bookingWorkersNeeded, setBookingWorkersNeeded] = useState('10');
  const [bookingWorkType, setBookingWorkType] = useState('');
  const [bookingNote, setBookingNote] = useState('');
  const [bookingFeedback, setBookingFeedback] = useState<string | null>(null);
  const [showDoneBookings, setShowDoneBookings] = useState(false);

  // Grihostho-grouped Worker Bill expansion & payment modal
  const [expandedBillGrihosthoId, setExpandedBillGrihosthoId] = useState<string | null>(null);
  const [billPayTarget, setBillPayTarget] = useState<{
    grihosthoId: string;
    grihosthoName: string;
    workerId: string;
    workerName: string;
    due: number;
  } | null>(null);
  const [billPayDate, setBillPayDate] = useState(getTodayISO());
  const [billPayAmount, setBillPayAmount] = useState('');
  const [billPayNote, setBillPayNote] = useState('');

  // Grihostho collection modal
  const [collectGrihosthoId, setCollectGrihosthoId] = useState<string | null>(null);
  const [collectDate, setCollectDate] = useState(getTodayISO());
  const [collectAmount, setCollectAmount] = useState('');
  const [collectNote, setCollectNote] = useState('');

  // Expandable log detail
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  // Confirm delete dialog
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

  const visibleGrihosthos = useMemo(
    () => state.grihosthos.filter((g) => !g.hidden),
    [state.grihosthos]
  );

  const hiddenGrihosthoCount = useMemo(
    () => state.grihosthos.filter((g) => g.hidden).length,
    [state.grihosthos]
  );

  const visibleWorkers = useMemo(
    () => state.workers.filter((w) => !w.hidden),
    [state.workers]
  );

  const hiddenWorkerCount = useMemo(
    () => state.workers.filter((w) => w.hidden).length,
    [state.workers]
  );

  const displayedWorkerDues = useMemo(
    () => (showHiddenWorkers ? summary.workerDues : summary.workerDues.filter((w) => !w.worker.hidden)),
    [showHiddenWorkers, summary.workerDues]
  );

  const displayedGrihosthoLedgers = useMemo(
    () =>
      showHiddenGrihosthos
        ? summary.grihosthoLedgers
        : summary.grihosthoLedgers.filter((l) => !l.grihostho.hidden),
    [showHiddenGrihosthos, summary.grihosthoLedgers]
  );

  const activeGrihosthoId = useMemo(() => {
    if (selectedGrihosthoId && visibleGrihosthos.some((g) => g.id === selectedGrihosthoId)) {
      return selectedGrihosthoId;
    }
    return visibleGrihosthos[0]?.id ?? '';
  }, [selectedGrihosthoId, visibleGrihosthos]);

  const activeGrihosthoObj = useMemo(
    () => visibleGrihosthos.find((g) => g.id === activeGrihosthoId) ?? null,
    [visibleGrihosthos, activeGrihosthoId]
  );

  const activeBookingGrihosthoId = useMemo(() => {
    if (bookingGrihosthoId && visibleGrihosthos.some((g) => g.id === bookingGrihosthoId)) {
      return bookingGrihosthoId;
    }
    return visibleGrihosthos[0]?.id ?? '';
  }, [bookingGrihosthoId, visibleGrihosthos]);

  const sortedBookings = useMemo(
    () =>
      [...state.bookings].sort((a, b) => {
        const aDone = a.status === 'done' ? 1 : 0;
        const bDone = b.status === 'done' ? 1 : 0;
        if (aDone !== bDone) return aDone - bDone;
        return a.date.localeCompare(b.date);
      }),
    [state.bookings]
  );

  const scheduledBookings = useMemo(
    () => sortedBookings.filter((b) => b.status !== 'done'),
    [sortedBookings]
  );

  const doneBookingsCount = useMemo(
    () => state.bookings.filter((b) => b.status === 'done').length,
    [state.bookings]
  );

  const nextUpcomingBooking = scheduledBookings[0] ?? null;

  const grihosthoLookup = useMemo(() => {
    const map = new Map<string, Grihostho>();
    for (const g of state.grihosthos) {
      map.set(g.id, g);
    }
    return map;
  }, [state.grihosthos]);

  const collectModalLedger = useMemo(
    () =>
      summary.grihosthoLedgers.find((l) => l.grihostho.id === collectGrihosthoId) ?? null,
    [summary.grihosthoLedgers, collectGrihosthoId]
  );

  // Worker CRUD
  const openAddWorker = () => {
    setEditingWorker(null);
    setWName('');
    setWPhone('');
    setWRate('700');
    setWorkerFormOpen(true);
  };

  const openEditWorker = (worker: Worker) => {
    setEditingWorker(worker);
    setWName(worker.name);
    setWPhone(worker.phone ?? '');
    setWRate(String(worker.defaultWage));
    setWorkerFormOpen(true);
  };

  const saveWorker = (e: React.FormEvent) => {
    e.preventDefault();
    const name = wName.trim();
    const rate = Number(wRate);
    if (!name || !Number.isFinite(rate) || rate <= 0) return;

    if (editingWorker) {
      onUpdateState((prev) => ({
        ...prev,
        workers: prev.workers.map((w) =>
          w.id === editingWorker.id
            ? {...w, name, phone: wPhone.trim() || undefined, defaultWage: Math.round(rate)}
            : w
        ),
        workLogs: prev.workLogs.map((log) => ({
          ...log,
          entries: log.entries.map((entry) =>
            entry.workerId === editingWorker.id
              ? {...entry, workerNameSnapshot: name}
              : entry
          ),
        })),
      }));
    } else {
      const newWorker: Worker = {
        id: generateId('wrk'),
        name,
        phone: wPhone.trim() || undefined,
        defaultWage: Math.round(rate),
        active: true,
        hidden: false,
        createdAt: new Date().toISOString(),
      };
      onUpdateState((prev) => ({
        ...prev,
        workers: [newWorker, ...prev.workers],
      }));
    }
    setWorkerFormOpen(false);
  };

  const toggleHideWorker = (worker: Worker) => {
    const nextHidden = !worker.hidden;
    onUpdateState((prev) => ({
      ...prev,
      workers: prev.workers.map((w) =>
        w.id === worker.id ? {...w, hidden: nextHidden} : w
      ),
    }));
    if (nextHidden) {
      setSelections((prev) => {
        if (!prev[worker.id]?.selected) return prev;
        return {
          ...prev,
          [worker.id]: {...prev[worker.id], selected: false},
        };
      });
    }
  };

  const requestDeleteWorker = (worker: Worker) => {
    setConfirmState({
      open: true,
      title: 'কর্মী মুছে ফেলবেন?',
      description: `"${worker.name}" কে কর্মী তালিকা থেকে মুছে ফেলা হবে। আগের কাজের রেকর্ড অপরিবর্তিত থাকবে।`,
      onConfirm: () => {
        onUpdateState((prev) => ({
          ...prev,
          workers: prev.workers.filter((w) => w.id !== worker.id),
          settings:
            prev.settings.personalWorkerId === worker.id
              ? {...prev.settings, personalWorkerId: ''}
              : prev.settings,
        }));
        setConfirmState((s) => ({...s, open: false}));
      },
    });
  };

  // Grihostho CRUD (add, edit, hide, delete)
  const openAddGrihostho = () => {
    setEditingGrihostho(null);
    setGName('');
    setGPhone('');
    setGVillage('');
    setGrihosthoModalOpen(true);
  };

  const openEditGrihostho = (grihostho: Grihostho) => {
    setEditingGrihostho(grihostho);
    setGName(grihostho.name);
    setGPhone(grihostho.phone ?? '');
    setGVillage(grihostho.village ?? '');
    setGrihosthoModalOpen(true);
  };

  const saveGrihostho = (e: React.FormEvent) => {
    e.preventDefault();
    const name = gName.trim();
    if (!name) return;

    if (editingGrihostho) {
      onUpdateState((prev) => ({
        ...prev,
        grihosthos: prev.grihosthos.map((g) =>
          g.id === editingGrihostho.id
            ? {
                ...g,
                name,
                phone: gPhone.trim() || undefined,
                village: gVillage.trim() || undefined,
              }
            : g
        ),
      }));
    } else {
      const newGrihostho: Grihostho = {
        id: generateId('grh'),
        name,
        phone: gPhone.trim() || undefined,
        village: gVillage.trim() || undefined,
        hidden: false,
        createdAt: new Date().toISOString(),
      };
      onUpdateState((prev) => ({
        ...prev,
        grihosthos: [newGrihostho, ...prev.grihosthos],
      }));
      setSelectedGrihosthoId(newGrihostho.id);
    }

    setEditingGrihostho(null);
    setGName('');
    setGPhone('');
    setGVillage('');
    setGrihosthoModalOpen(false);
  };

  const toggleHideGrihostho = (grihostho: Grihostho) => {
    const nextHidden = !grihostho.hidden;
    onUpdateState((prev) => ({
      ...prev,
      grihosthos: prev.grihosthos.map((g) =>
        g.id === grihostho.id ? {...g, hidden: nextHidden} : g
      ),
    }));
    if (nextHidden && expandedBillGrihosthoId === grihostho.id) {
      setExpandedBillGrihosthoId(null);
    }
  };

  const requestDeleteGrihostho = (grihostho: Grihostho) => {
    setConfirmState({
      open: true,
      title: 'গেরস্ত মুছে ফেলবেন?',
      description: `"${grihostho.name}" কে গেরস্ত তালিকা থেকে মুছে ফেলা হবে।`,
      onConfirm: () => {
        onUpdateState((prev) => ({
          ...prev,
          grihosthos: prev.grihosthos.filter((g) => g.id !== grihostho.id),
        }));
        if (selectedGrihosthoId === grihostho.id) setSelectedGrihosthoId('');
        if (bookingGrihosthoId === grihostho.id) setBookingGrihosthoId('');
        if (expandedBillGrihosthoId === grihostho.id) setExpandedBillGrihosthoId(null);
        setConfirmState((s) => ({...s, open: false}));
      },
    });
  };

  // Advance Grihostho Booking CRUD
  const resetBookingForm = () => {
    setEditingBookingId(null);
    setBookingDate(getOffsetISO(2));
    setBookingWorkersNeeded('10');
    setBookingWorkType('');
    setBookingNote('');
  };

  const handleSaveBooking = () => {
    if (!activeBookingGrihosthoId) {
      setBookingFeedback('আগে একজন গেরস্ত যোগ বা নির্বাচন করুন।');
      setTimeout(() => setBookingFeedback(null), 3000);
      return;
    }
    const count = Math.max(1, Math.round(Number(bookingWorkersNeeded) || 0));
    if (!bookingDate || count <= 0) {
      setBookingFeedback('সঠিক তারিখ ও কতজন লোক লাগবে তা লিখুন।');
      setTimeout(() => setBookingFeedback(null), 3000);
      return;
    }

    if (editingBookingId) {
      onUpdateState((prev) => ({
        ...prev,
        bookings: prev.bookings
          .map((b) =>
            b.id === editingBookingId
              ? {
                  ...b,
                  grihosthoId: activeBookingGrihosthoId,
                  date: bookingDate,
                  workersNeeded: count,
                  workType: bookingWorkType.trim() || undefined,
                  note: bookingNote.trim() || undefined,
                }
              : b
          )
          .sort((a, b) => a.date.localeCompare(b.date)),
      }));
      setBookingFeedback('বুকিং আপডেট হয়েছে।');
    } else {
      const newBooking: GrihosthoBooking = {
        id: generateId('bkg'),
        grihosthoId: activeBookingGrihosthoId,
        date: bookingDate,
        workersNeeded: count,
        workType: bookingWorkType.trim() || undefined,
        note: bookingNote.trim() || undefined,
        status: 'scheduled',
        createdAt: new Date().toISOString(),
      };
      onUpdateState((prev) => ({
        ...prev,
        bookings: [...prev.bookings, newBooking].sort((a, b) => a.date.localeCompare(b.date)),
      }));
      setBookingFeedback('আগাম বুকিং সফলভাবে সংরক্ষিত হয়েছে।');
    }

    resetBookingForm();
    setTimeout(() => setBookingFeedback(null), 3000);
  };

  const startEditBooking = (booking: GrihosthoBooking) => {
    setEditingBookingId(booking.id);
    setBookingDate(booking.date);
    setBookingGrihosthoId(booking.grihosthoId);
    setBookingWorkersNeeded(String(booking.workersNeeded));
    setBookingWorkType(booking.workType ?? '');
    setBookingNote(booking.note ?? '');
    setShowBookingsDropdown(true);
  };

  const toggleBookingStatus = (booking: GrihosthoBooking) => {
    const nextStatus = booking.status === 'done' ? 'scheduled' : 'done';
    onUpdateState((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) =>
        b.id === booking.id ? {...b, status: nextStatus} : b
      ),
    }));
  };

  const applyBookingToAttendance = (booking: GrihosthoBooking) => {
    setLogDate(booking.date);
    setSelectedGrihosthoId(booking.grihosthoId);
    if (booking.workType) setWorkType(booking.workType);
    if (booking.note) setLogNote(booking.note);
    setShowWorkerDropdown(true);
    setShowBookingsDropdown(false);
    setFormFeedback(
      `${formatBnDateWithDay(booking.date)} — ${toBnDigits(booking.workersNeeded)} জন লোকের বুকিং হাজিরায় আনা হয়েছে।`
    );
    setTimeout(() => setFormFeedback(null), 4000);
  };

  const requestDeleteBooking = (booking: GrihosthoBooking) => {
    const gLabel = grihosthoLookup.get(booking.grihosthoId)?.name ?? 'গেরস্ত';
    setConfirmState({
      open: true,
      title: 'বুকিং মুছে ফেলবেন?',
      description: `${gLabel}-এর ${formatBnDateWithDay(booking.date)} তারিখের ${toBnDigits(
        booking.workersNeeded
      )} জন লোকের বুকিংটি মুছে ফেলা হবে।`,
      onConfirm: () => {
        onUpdateState((prev) => ({
          ...prev,
          bookings: prev.bookings.filter((b) => b.id !== booking.id),
        }));
        if (editingBookingId === booking.id) resetBookingForm();
        setConfirmState((s) => ({...s, open: false}));
      },
    });
  };

  const clearAttendanceDraft = () => {
    setSelections({});
    setWorkType('');
    setLogNote('');
    setCustomBillEnabled(false);
    setCustomBillAmount('');
    setFormFeedback('নির্বাচিত কর্মী ও খসড়া আনসেট করা হয়েছে।');
    setTimeout(() => setFormFeedback(null), 2500);
  };

  // Attendance worker selection helpers
  const getWorkerDraft = (worker: Worker): DraftWorkerSelection => {
    return (
      selections[worker.id] ?? {
        selected: false,
        attendanceType: 'full',
        wage: worker.defaultWage,
        status: 'due',
        paidAmount: 0,
      }
    );
  };

  const toggleWorkerSelected = (worker: Worker) => {
    setSelections((prev) => {
      const current = prev[worker.id];
      if (current?.selected) {
        return {
          ...prev,
          [worker.id]: {...current, selected: false},
        };
      }
      const baseWage = current?.wage ?? worker.defaultWage;
      const status = current?.status ?? 'due';
      const paidAmount =
        status === 'paid' ? baseWage : status === 'due' ? 0 : current?.paidAmount ?? 0;
      return {
        ...prev,
        [worker.id]: {
          selected: true,
          attendanceType: current?.attendanceType ?? 'full',
          wage: baseWage,
          status,
          paidAmount,
        },
      };
    });
  };

  const setWorkerAttendanceType = (worker: Worker, type: AttendanceType) => {
    setSelections((prev) => {
      const current = prev[worker.id] ?? {
        selected: true,
        attendanceType: 'full',
        wage: worker.defaultWage,
        status: 'due',
        paidAmount: 0,
      };
      const newWage =
        type === 'full'
          ? worker.defaultWage
          : type === 'half'
          ? Math.round(worker.defaultWage / 2)
          : current.wage;
      const newPaid =
        current.status === 'paid'
          ? newWage
          : current.status === 'due'
          ? 0
          : Math.min(current.paidAmount, newWage);
      return {
        ...prev,
        [worker.id]: {
          ...current,
          selected: true,
          attendanceType: type,
          wage: newWage,
          paidAmount: newPaid,
        },
      };
    });
  };

  const setWorkerCustomWage = (worker: Worker, rawWage: string) => {
    const val = Math.max(0, Number(rawWage) || 0);
    setSelections((prev) => {
      const current = prev[worker.id];
      if (!current) return prev;
      const newPaid =
        current.status === 'paid'
          ? val
          : current.status === 'due'
          ? 0
          : Math.min(current.paidAmount, val);
      return {
        ...prev,
        [worker.id]: {
          ...current,
          attendanceType: 'custom',
          wage: val,
          paidAmount: newPaid,
        },
      };
    });
  };

  const setWorkerPaymentStatus = (worker: Worker, status: PaymentStatus) => {
    setSelections((prev) => {
      const current = prev[worker.id];
      if (!current) return prev;
      const paidAmount =
        status === 'paid'
          ? current.wage
          : status === 'due'
          ? 0
          : Math.round(current.wage / 2);
      return {
        ...prev,
        [worker.id]: {
          ...current,
          status,
          paidAmount,
        },
      };
    });
  };

  const setWorkerPartialPaid = (worker: Worker, rawAmt: string) => {
    const val = Math.max(0, Number(rawAmt) || 0);
    setSelections((prev) => {
      const current = prev[worker.id];
      if (!current) return prev;
      return {
        ...prev,
        [worker.id]: {
          ...current,
          status: 'partial',
          paidAmount: val,
        },
      };
    });
  };

  const selectedEntriesList = useMemo(() => {
    const items: Array<{worker: Worker; draft: DraftWorkerSelection}> = [];
    for (const w of state.workers) {
      const draft = selections[w.id];
      if (draft?.selected) {
        items.push({worker: w, draft});
      }
    }
    return items;
  }, [state.workers, selections]);

  const draftTotals = useMemo(() => {
    let totalWage = 0;
    let totalPaid = 0;
    for (const item of selectedEntriesList) {
      totalWage += item.draft.wage;
      totalPaid += item.draft.paidAmount;
    }
    return {
      count: selectedEntriesList.length,
      totalWage,
      totalPaid,
      totalDue: Math.max(0, totalWage - totalPaid),
    };
  }, [selectedEntriesList]);

  const saveWorkLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGrihosthoId) {
      setFormFeedback('অনুগ্রহ করে প্রথমে একজন গেরস্ত যোগ বা নির্বাচন করুন।');
      return;
    }
    if (selectedEntriesList.length === 0) {
      setFormFeedback('অন্তত একজন কর্মী নির্বাচন করুন।');
      return;
    }

    const entries: WorkLogEntry[] = selectedEntriesList.map(({worker, draft}) => ({
      workerId: worker.id,
      workerNameSnapshot: worker.name,
      attendanceType: draft.attendanceType,
      wage: Math.round(draft.wage),
      paidAmount: Math.round(draft.paidAmount),
      status:
        draft.paidAmount >= draft.wage
          ? 'paid'
          : draft.paidAmount > 0
          ? 'partial'
          : 'due',
    }));

    const parsedOverride =
      customBillEnabled && customBillAmount.trim() !== ''
        ? Math.max(0, Math.round(Number(customBillAmount) || 0))
        : undefined;

    const newLog: WorkLog = {
      id: generateId('log'),
      date: logDate,
      grihosthoId: activeGrihosthoId,
      workType: workType.trim() || 'মাঠের কাজ',
      entries,
      grihosthoBillOverride: parsedOverride,
      note: logNote.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    onUpdateState((prev) => ({
      ...prev,
      workLogs: [newLog, ...prev.workLogs].sort((a, b) => b.date.localeCompare(a.date)),
    }));

    setSelections({});
    setWorkType('');
    setLogNote('');
    setCustomBillEnabled(false);
    setCustomBillAmount('');
    setFormFeedback('আজকের হাজিরা ও কারবার সফলভাবে সংরক্ষিত হয়েছে।');
    setTimeout(() => setFormFeedback(null), 3500);
  };

  const settleWorkerEntry = (logId: string, workerId: string) => {
    onUpdateState((prev) => ({
      ...prev,
      workLogs: prev.workLogs.map((log) => {
        if (log.id !== logId) return log;
        return {
          ...log,
          entries: log.entries.map((entry) =>
            entry.workerId === workerId
              ? {...entry, paidAmount: entry.wage, status: 'paid'}
              : entry
          ),
        };
      }),
    }));
  };

  const requestDeleteWorkLog = (log: WorkLog) => {
    const gNameText = grihosthoLookup.get(log.grihosthoId)?.name ?? 'গেরস্ত';
    setConfirmState({
      open: true,
      title: 'হাজিরা রেকর্ড মুছবেন?',
      description: `${formatBnDate(log.date)} তারিখের "${gNameText} · ${log.workType}" রেকর্ডটি স্থায়ীভাবে মুছে যাবে।`,
      onConfirm: () => {
        onUpdateState((prev) => ({
          ...prev,
          workLogs: prev.workLogs.filter((l) => l.id !== log.id),
        }));
        setConfirmState((s) => ({...s, open: false}));
      },
    });
  };

  // Per-Grihostho Worker bill payment handlers
  const openBillPayModal = (
    grihosthoId: string,
    grihosthoName: string,
    workerId: string,
    workerName: string,
    dueAmount: number
  ) => {
    setBillPayTarget({
      grihosthoId,
      grihosthoName,
      workerId,
      workerName,
      due: dueAmount,
    });
    setBillPayDate(getTodayISO());
    setBillPayAmount(dueAmount > 0 ? String(Math.round(dueAmount)) : '');
    setBillPayNote('');
  };

  const submitWorkerBillPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!billPayTarget) return;
    const amt = Math.round(Number(billPayAmount) || 0);
    if (amt <= 0) return;

    const newPayment: WorkerPayment = {
      id: generateId('wpay'),
      workerId: billPayTarget.workerId,
      grihosthoId: billPayTarget.grihosthoId,
      date: billPayDate,
      amount: amt,
      note: billPayNote.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    onUpdateState((prev) => ({
      ...prev,
      workerPayments: [newPayment, ...prev.workerPayments].sort((a, b) =>
        b.date.localeCompare(a.date)
      ),
    }));
    setBillPayTarget(null);
  };

  const requestDeleteWorkerPayment = (wp: WorkerPayment) => {
    setConfirmState({
      open: true,
      title: 'পরিশোধের রেকর্ড মুছবেন?',
      description: `${formatBnDate(wp.date)} তারিখের ${formatBDT(wp.amount)} পরিশোধের হিসাব মুছে ফেলা হবে।`,
      onConfirm: () => {
        onUpdateState((prev) => ({
          ...prev,
          workerPayments: prev.workerPayments.filter((p) => p.id !== wp.id),
        }));
        setConfirmState((s) => ({...s, open: false}));
      },
    });
  };

  // Grihostho payment collection handlers
  const openCollectModal = (grihosthoId: string, dueAmount: number) => {
    setCollectGrihosthoId(grihosthoId);
    setCollectDate(getTodayISO());
    setCollectAmount(dueAmount > 0 ? String(Math.round(dueAmount)) : '');
    setCollectNote('');
  };

  const submitGrihosthoCollect = (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectGrihosthoId) return;
    const amt = Math.round(Number(collectAmount) || 0);
    if (amt <= 0) return;

    const newPay: GrihosthoPayment = {
      id: generateId('gpay'),
      grihosthoId: collectGrihosthoId,
      date: collectDate,
      amount: amt,
      note: collectNote.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    onUpdateState((prev) => ({
      ...prev,
      grihosthoPayments: [newPay, ...prev.grihosthoPayments].sort((a, b) =>
        b.date.localeCompare(a.date)
      ),
    }));
    setCollectGrihosthoId(null);
  };

  return (
    <div className="space-y-4">
      {/* Compact Top Team & Grihostho Dashboard */}
      <section className="rounded-2xl bg-white border border-slate-200 p-3.5 space-y-3">
        <div className="grid grid-cols-3 gap-2 divide-x divide-slate-100">
          <div className="pr-1">
            <p className="text-[11px] font-medium text-slate-500">আজ হাজিরা</p>
            <p className="text-base sm:text-lg font-bold text-slate-900 tabular-nums mt-0.5">
              {toBnDigits(summary.todayWorkersCount)} জন
            </p>
            <p className="text-[11px] text-emerald-700 font-medium tabular-nums">
              {formatBDT(summary.todayWagesTotal)}
            </p>
          </div>

          <div className="px-2">
            <p className="text-[11px] font-medium text-slate-500">গেরস্তে পাওনা</p>
            <p className="text-base sm:text-lg font-bold text-emerald-800 tabular-nums mt-0.5">
              {formatBDT(summary.totalReceivableFromGrihostho)}
            </p>
            <p className="text-[11px] text-slate-500 tabular-nums">
              আদায় {formatBDT(summary.totalReceivedFromGrihostho)}
            </p>
          </div>

          <div className="pl-2">
            <p className="text-[11px] font-medium text-slate-500">কর্মী পাবে</p>
            <p className="text-base sm:text-lg font-bold text-rose-700 tabular-nums mt-0.5">
              {formatBDT(summary.totalWorkerDue)}
            </p>
            <p className="text-[11px] text-slate-500 tabular-nums">
              দিয়েছি {formatBDT(summary.totalPaidToWorkers)}
            </p>
          </div>
        </div>

        {/* Large, Eye-Catching Quick Add Buttons + Worker List */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <button
            type="button"
            onClick={openAddWorker}
            className="min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 active:scale-[0.99] transition-all shadow-xs"
          >
            <UserPlus className="w-4 h-4 shrink-0" />
            <span>+ নতুন কর্মী</span>
          </button>

          <button
            type="button"
            onClick={openAddGrihostho}
            className="min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-emerald-700/30 bg-emerald-50 px-3 py-2.5 text-sm font-bold text-emerald-900 hover:bg-emerald-100 active:scale-[0.99] transition-all"
          >
            <Plus className="w-4 h-4 shrink-0 text-emerald-700" />
            <span>+ নতুন গেরস্ত</span>
          </button>

          <button
            type="button"
            onClick={() => setShowWorkerManager((v) => !v)}
            className="col-span-2 sm:col-span-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <Users className="w-4 h-4 text-emerald-700" />
            <span>কর্মী তালিকা ({toBnDigits(visibleWorkers.length)})</span>
          </button>
        </div>
      </section>

      {/* Segmented Sub-Tab Switcher: Daily Attendance vs Grihostho-grouped Worker Bills */}
      <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-200/70 rounded-xl">
        <button
          type="button"
          onClick={() => setSubMode('attendance')}
          className={`min-h-[46px] flex items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap px-2 ${
            subMode === 'attendance'
              ? 'bg-white text-emerald-800 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <UserCheck className="w-4 h-4 shrink-0" />
          <span>দৈনিক হাজিরা</span>
        </button>
        <button
          type="button"
          onClick={() => setSubMode('bills')}
          className={`min-h-[46px] flex items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap px-2 ${
            subMode === 'bills'
              ? 'bg-white text-emerald-800 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Banknote className="w-4 h-4 shrink-0" />
          <span>কর্মচারীদের বিল</span>
        </button>
      </div>

      {/* Collapsible Worker Master List Drawer */}
      {showWorkerManager && (
        <section className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h2 className="text-base font-bold text-slate-900">স্থায়ী কর্মী ও দৈনিক মজুরি</h2>
              <p className="text-xs text-slate-500">
                রেট সেভ করলে হাজিরার সময় স্বয়ংক্রিয়ভাবে চলে আসবে
              </p>
            </div>
            <button
              type="button"
              onClick={openAddWorker}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800"
            >
              <UserPlus className="w-4 h-4" />
              <span>নতুন কর্মী যোগ</span>
            </button>
          </div>

          {hiddenWorkerCount > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowHiddenWorkers((v) => !v)}
                className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 transition-colors"
              >
                {showHiddenWorkers ? (
                  <EyeOff className="w-3.5 h-3.5" />
                ) : (
                  <Eye className="w-3.5 h-3.5" />
                )}
                <span>
                  {showHiddenWorkers
                    ? 'লুকানো কর্মী লুকান'
                    : `লুকানো কর্মী দেখুন (${toBnDigits(hiddenWorkerCount)})`}
                </span>
              </button>
            </div>
          )}

          {displayedWorkerDues.length === 0 ? (
            <div className="rounded-xl bg-slate-50 border border-dashed border-slate-300 p-5 text-center">
              <p className="text-sm text-slate-600">
                {state.workers.length === 0
                  ? 'এখনো কোনো কর্মী যোগ করা হয়নি।'
                  : 'সব কর্মী হাইড করা আছে।'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {displayedWorkerDues.map(({worker, due, daysWorked}) => (
                <div
                  key={worker.id}
                  className={`py-2.5 flex items-center justify-between gap-2 ${
                    worker.hidden ? 'opacity-60' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {worker.name}
                      {worker.hidden ? ' (হাইড)' : ''}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      রেট {formatBDT(worker.defaultWage)}
                      {worker.phone ? ` · ${worker.phone}` : ''}
                      {daysWorked > 0 ? ` · ${toBnDigits(daysWorked)} দিন` : ''}
                      {due > 0 ? ` · পাবে ${formatBDT(due)}` : ''}
                    </p>
                  </div>
                  <RowActionMenu
                    isHidden={worker.hidden}
                    ariaLabel={`${worker.name} অপশন`}
                    onToggleHide={() => toggleHideWorker(worker)}
                    onEdit={() => openEditWorker(worker)}
                    onDelete={() => requestDeleteWorker(worker)}
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {subMode === 'attendance' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Upcoming Booking Dropdown + Daily Attendance Form */}
          <div className="lg:col-span-7 space-y-4">
            {/* Collapsible Upcoming Grihostho Worker Bookings Dropdown */}
            <section className="rounded-2xl bg-white border border-slate-200 overflow-visible">
              <button
                type="button"
                onClick={() => setShowBookingsDropdown((v) => !v)}
                className="w-full min-h-[58px] px-4 py-3 flex items-center justify-between gap-3 text-left rounded-2xl hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                    <CalendarClock className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">
                      আগামী কাজের বুকিং ({toBnDigits(scheduledBookings.length)} টি)
                    </p>
                    <p className="text-xs text-slate-500 truncate tabular-nums">
                      {nextUpcomingBooking
                        ? `পরেরটি: ${
                            grihosthoLookup.get(nextUpcomingBooking.grihosthoId)?.name ?? 'গেরস্ত'
                          } · ${formatBnDateWithDay(nextUpcomingBooking.date)} · ${toBnDigits(
                            nextUpcomingBooking.workersNeeded
                          )} জন`
                        : 'কোন গেরস্তের কবে, কি বারে ও কতজন লোক লাগবে আগে থেকেই ঠিক করুন'}
                    </p>
                  </div>
                </div>
                {showBookingsDropdown ? (
                  <ChevronUp className="w-5 h-5 text-slate-400 shrink-0" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-slate-400 shrink-0" />
                )}
              </button>

              {showBookingsDropdown && (
                <div className="px-4 pb-4 pt-3 border-t border-slate-100 space-y-4">
                  {/* Booking Form */}
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-800">
                        {editingBookingId ? 'বুকিং পরিবর্তন করুন' : 'নতুন আগাম বুকিং যোগ করুন'}
                      </p>
                      {(editingBookingId || bookingWorkType || bookingNote) && (
                        <button
                          type="button"
                          onClick={resetBookingForm}
                          className="min-h-[32px] inline-flex items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-200"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>রিসেট</span>
                        </button>
                      )}
                    </div>

                    {/* Quick relative date buttons */}
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        {label: 'আজ', offset: 0},
                        {label: 'আগামীকাল', offset: 1},
                        {label: '২ দিন পর', offset: 2},
                        {label: '৩ দিন পর', offset: 3},
                      ].map((opt) => {
                        const targetISO = getOffsetISO(opt.offset);
                        const isActive = bookingDate === targetISO;
                        return (
                          <button
                            key={opt.offset}
                            type="button"
                            onClick={() => setBookingDate(targetISO)}
                            className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors ${
                              isActive
                                ? 'bg-emerald-700 text-white'
                                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          তারিখ ও বার
                        </label>
                        <input
                          type="date"
                          value={bookingDate}
                          onChange={(e) => setBookingDate(e.target.value)}
                          className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                        {bookingDate && (
                          <p className="mt-1 text-xs font-semibold text-emerald-800">
                            বার: {getBnWeekday(bookingDate)} · {formatBnDate(bookingDate)}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          গেরস্ত নির্বাচন করুন
                        </label>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={activeBookingGrihosthoId}
                            onChange={(e) => setBookingGrihosthoId(e.target.value)}
                            className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                          >
                            {visibleGrihosthos.length === 0 ? (
                              <option value="">প্রথমে গেরস্ত যোগ করুন</option>
                            ) : (
                              visibleGrihosthos.map((g) => (
                                <option key={g.id} value={g.id}>
                                  {g.name} {g.village ? `(${g.village})` : ''}
                                </option>
                              ))
                            )}
                          </select>
                          <button
                            type="button"
                            onClick={openAddGrihostho}
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 shrink-0"
                            aria-label="নতুন গেরস্ত যোগ করুন"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Needed workers count stepper + quick picks */}
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        কতজন লোক লাগবে
                      </label>
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white overflow-hidden">
                          <button
                            type="button"
                            onClick={() =>
                              setBookingWorkersNeeded((v) =>
                                String(Math.max(1, (Number(v) || 1) - 1))
                              )
                            }
                            className="min-h-[44px] min-w-[42px] flex items-center justify-center text-slate-700 hover:bg-slate-100"
                            aria-label="একজন কমান"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <input
                            type="number"
                            min={1}
                            value={bookingWorkersNeeded}
                            onChange={(e) => setBookingWorkersNeeded(e.target.value)}
                            className="w-16 min-h-[44px] text-center text-sm font-bold text-slate-900 tabular-nums focus:outline-none"
                            aria-label="কতজন লোক লাগবে"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setBookingWorkersNeeded((v) => String((Number(v) || 0) + 1))
                            }
                            className="min-h-[44px] min-w-[42px] flex items-center justify-center text-slate-700 hover:bg-slate-100"
                            aria-label="একজন বাড়ান"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {[2, 5, 10, 15].map((num) => (
                            <button
                              key={num}
                              type="button"
                              onClick={() => setBookingWorkersNeeded(String(num))}
                              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold tabular-nums transition-colors ${
                                Number(bookingWorkersNeeded) === num
                                  ? 'bg-slate-900 text-white'
                                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              {toBnDigits(num)} জন
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={bookingWorkType}
                        onChange={(e) => setBookingWorkType(e.target.value)}
                        placeholder="কাজের ধরন (ঐচ্ছিক, যেমন: ধান কাটা)"
                        className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                      <input
                        type="text"
                        value={bookingNote}
                        onChange={(e) => setBookingNote(e.target.value)}
                        placeholder="নোট (ঐচ্ছিক)"
                        className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>

                    {bookingFeedback && (
                      <p className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
                        {bookingFeedback}
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={handleSaveBooking}
                      className="w-full min-h-[46px] rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 active:scale-[0.99] transition-all"
                    >
                      {editingBookingId ? 'বুকিং আপডেট করুন' : 'আগাম বুকিং সেভ করুন'}
                    </button>
                  </div>

                  {/* Bookings List */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-700">
                        নির্ধারিত বুকিং তালিকা ({toBnDigits(scheduledBookings.length)} টি)
                      </p>
                      {doneBookingsCount > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowDoneBookings((v) => !v)}
                          className="min-h-[32px] rounded-lg bg-slate-100 px-2.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-200"
                        >
                          {showDoneBookings
                            ? 'সম্পন্নগুলো লুকান'
                            : `সম্পন্ন দেখুন (${toBnDigits(doneBookingsCount)})`}
                        </button>
                      )}
                    </div>

                    {sortedBookings.filter((b) => showDoneBookings || b.status !== 'done')
                      .length === 0 ? (
                      <p className="text-xs text-slate-500 py-3 text-center">
                        এখনো কোনো আগাম বুকিং সেট করা হয়নি।
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl bg-white">
                        {sortedBookings
                          .filter((b) => showDoneBookings || b.status !== 'done')
                          .map((b) => {
                            const gNameText =
                              grihosthoLookup.get(b.grihosthoId)?.name ?? 'অজানা গেরস্ত';
                            const isDone = b.status === 'done';
                            return (
                              <div
                                key={b.id}
                                className={`p-3 space-y-2 ${isDone ? 'opacity-65 bg-slate-50' : ''}`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <p
                                      className={`text-sm font-bold text-slate-900 truncate ${
                                        isDone ? 'line-through' : ''
                                      }`}
                                    >
                                      {gNameText}
                                      {b.workType ? ` · ${b.workType}` : ''}
                                    </p>
                                    <p className="text-xs text-slate-600 tabular-nums mt-0.5">
                                      {formatBnDateWithDay(b.date)}
                                    </p>
                                    {b.note && (
                                      <p className="text-[11px] text-slate-500 mt-0.5">
                                        নোট: {b.note}
                                      </p>
                                    )}
                                  </div>
                                  <span className="text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200/80 rounded-lg px-2.5 py-1 whitespace-nowrap shrink-0 tabular-nums">
                                    {toBnDigits(b.workersNeeded)} জন লাগবে
                                  </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5">
                                  {!isDone && (
                                    <button
                                      type="button"
                                      onClick={() => applyBookingToAttendance(b)}
                                      className="min-h-[36px] rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800"
                                    >
                                      হাজিরায় আনুন
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => toggleBookingStatus(b)}
                                    className="min-h-[36px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                  >
                                    {isDone ? 'আনসেট করুন' : 'সম্পন্ন'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => startEditBooking(b)}
                                    className="min-h-[36px] inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                  >
                                    <Pencil className="w-3 h-3" />
                                    <span>এডিট</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => requestDeleteBooking(b)}
                                    className="min-h-[36px] inline-flex items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    <span>মুছুন</span>
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>

            {/* Daily Attendance & Karbar Log Form */}
            <form
              onSubmit={saveWorkLog}
              className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4"
            >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="text-base font-bold text-slate-900">দৈনিক হাজিরা ও কারবার</h2>
              <div className="flex items-center gap-1">
                {(draftTotals.count > 0 || workType || logNote || customBillEnabled) && (
                  <button
                    type="button"
                    onClick={clearAttendanceDraft}
                    className="min-h-[38px] inline-flex items-center gap-1 px-2.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>আনসেট</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setLogDate(getTodayISO())}
                  className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition-colors ${
                    logDate === getTodayISO()
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  আজ
                </button>
                <button
                  type="button"
                  onClick={() => setLogDate(getYesterdayISO())}
                  className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition-colors ${
                    logDate === getYesterdayISO()
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  গতকাল
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">তারিখ</label>
                <input
                  type="date"
                  value={logDate}
                  onChange={(e) => setLogDate(e.target.value)}
                  className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  গেরস্ত (জমির মালিক)
                </label>
                <div className="flex items-center gap-1.5">
                  <select
                    value={activeGrihosthoId}
                    onChange={(e) => setSelectedGrihosthoId(e.target.value)}
                    className="flex-1 min-w-0 min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    {visibleGrihosthos.length === 0 ? (
                      <option value="">প্রথমে গেরস্ত যোগ করুন</option>
                    ) : (
                      visibleGrihosthos.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name} {g.village ? `(${g.village})` : ''}
                        </option>
                      ))
                    )}
                  </select>
                  {activeGrihosthoObj && (
                    <RowActionMenu
                      isHidden={activeGrihosthoObj.hidden}
                      ariaLabel={`${activeGrihosthoObj.name} অপশন`}
                      onToggleHide={() => toggleHideGrihostho(activeGrihosthoObj)}
                      onEdit={() => openEditGrihostho(activeGrihosthoObj)}
                      onDelete={() => requestDeleteGrihostho(activeGrihosthoObj)}
                    />
                  )}
                  <button
                    type="button"
                    onClick={openAddGrihostho}
                    className="min-h-[46px] inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>গেরস্ত</span>
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                কাজের ধরন (যেমন: মরিচ তোলা, পেঁয়াজ কাটা)
              </label>
              <input
                type="text"
                value={workType}
                onChange={(e) => setWorkType(e.target.value)}
                placeholder="কাজের বিবরণ লিখুন..."
                className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {WORK_SUGGESTIONS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setWorkType(item)}
                    className={`min-h-[36px] rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                      workType === item
                        ? 'bg-emerald-700 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            {/* Collapsible Worker Checklist Dropdown with Auto-Rate */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowWorkerDropdown((v) => !v)}
                  className="flex-1 min-w-0 min-h-[52px] flex items-center justify-between gap-2 rounded-xl border border-emerald-700/25 bg-emerald-50/70 px-3.5 py-2.5 text-left hover:bg-emerald-50 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Users className="w-4 h-4 text-emerald-700 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-emerald-950 truncate">
                        কর্মী নির্বাচন করুন ({toBnDigits(draftTotals.count)}/
                        {toBnDigits(visibleWorkers.length)} জন)
                      </p>
                      <p className="text-[11px] text-emerald-800/80 truncate tabular-nums">
                        {draftTotals.count > 0
                          ? `নির্বাচিত মজুরি মোট ${formatBDT(draftTotals.totalWage)}`
                          : 'ট্যাপ করলে সব কর্মীর নাম দেখা যাবে'}
                      </p>
                    </div>
                  </div>
                  {showWorkerDropdown ? (
                    <ChevronUp className="w-4 h-4 text-emerald-700 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-emerald-700 shrink-0" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={openAddWorker}
                  className="min-h-[52px] inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800 transition-colors shrink-0 whitespace-nowrap"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>কর্মী যোগ</span>
                </button>
              </div>

              {draftTotals.count > 0 && (
                <div className="flex items-center justify-between gap-2 px-1">
                  <p className="text-xs text-slate-600 truncate">
                    নির্বাচিত:{' '}
                    <span className="font-semibold text-slate-900">
                      {selectedEntriesList.map((i) => i.worker.name).join(', ')}
                    </span>
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelections({})}
                    className="min-h-[32px] px-2.5 rounded-lg text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 whitespace-nowrap shrink-0"
                  >
                    আনচেক করুন
                  </button>
                </div>
              )}

              {showWorkerDropdown &&
                (visibleWorkers.length === 0 ? (
                  <div className="rounded-xl bg-slate-50 border border-dashed border-slate-300 p-5 text-center space-y-2.5">
                    <p className="text-sm text-slate-600">
                      {state.workers.length === 0
                        ? 'হাজিরা নেওয়ার জন্য অন্তত একজন কর্মী যোগ করুন।'
                        : 'সব কর্মী হাইড করা আছে।'}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={openAddWorker}
                        className="min-h-[48px] inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-800"
                      >
                        <UserPlus className="w-4 h-4" />
                        <span>+ নতুন কর্মী যোগ করুন</span>
                      </button>
                      {hiddenWorkerCount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowWorkerManager(true);
                            setShowHiddenWorkers(true);
                          }}
                          className="min-h-[48px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Eye className="w-4 h-4" />
                          <span>লুকানো কর্মী দেখুন ({toBnDigits(hiddenWorkerCount)})</span>
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-visible">
                    {visibleWorkers.map((worker, idx) => {
                      const draft = getWorkerDraft(worker);
                      const isFirst = idx === 0;
                      const isLast = idx === visibleWorkers.length - 1;
                      return (
                      <div
                        key={worker.id}
                        className={`p-3 transition-colors ${
                          draft.selected ? 'bg-emerald-50/50' : 'bg-white'
                        } ${isFirst ? 'rounded-t-xl' : ''} ${isLast ? 'rounded-b-xl' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => toggleWorkerSelected(worker)}
                            className="flex items-center gap-3 min-h-[44px] flex-1 min-w-0 text-left"
                          >
                            <span
                              className={`w-6 h-6 rounded-lg flex items-center justify-center border shrink-0 transition-colors ${
                                draft.selected
                                  ? 'bg-emerald-700 border-emerald-700 text-white'
                                  : 'bg-white border-slate-300 text-transparent'
                              }`}
                            >
                              <Check className="w-4 h-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 truncate">
                                {worker.name}
                              </p>
                              <p className="text-xs text-slate-500 tabular-nums">
                                নির্ধারিত রেট: {formatBDT(worker.defaultWage)}
                              </p>
                            </div>
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            {draft.selected && (
                              <span className="text-sm font-bold text-emerald-800 tabular-nums">
                                {formatBDT(draft.wage)}
                              </span>
                            )}
                            <RowActionMenu
                              isHidden={worker.hidden}
                              ariaLabel={`${worker.name} অপশন`}
                              onToggleHide={() => toggleHideWorker(worker)}
                              onEdit={() => openEditWorker(worker)}
                              onDelete={() => requestDeleteWorker(worker)}
                            />
                          </div>
                        </div>

                        {draft.selected && (
                          <div className="mt-2.5 pl-9 space-y-2.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setWorkerAttendanceType(worker, 'full')}
                                className={`min-h-[38px] px-3 rounded-lg text-xs font-medium ${
                                  draft.attendanceType === 'full'
                                    ? 'bg-slate-900 text-white'
                                    : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                পূর্ণ দিন
                              </button>
                              <button
                                type="button"
                                onClick={() => setWorkerAttendanceType(worker, 'half')}
                                className={`min-h-[38px] px-3 rounded-lg text-xs font-medium ${
                                  draft.attendanceType === 'half'
                                    ? 'bg-slate-900 text-white'
                                    : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                অর্ধেক দিন
                              </button>
                              <button
                                type="button"
                                onClick={() => setWorkerAttendanceType(worker, 'custom')}
                                className={`min-h-[38px] px-3 rounded-lg text-xs font-medium ${
                                  draft.attendanceType === 'custom'
                                    ? 'bg-slate-900 text-white'
                                    : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                কাস্টম রেট
                              </button>
                              {draft.attendanceType === 'custom' && (
                                <input
                                  type="number"
                                  min={0}
                                  value={draft.wage}
                                  onChange={(e) => setWorkerCustomWage(worker, e.target.value)}
                                  className="w-24 min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-900 tabular-nums"
                                  aria-label="কাস্টম মজুরি"
                                />
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setWorkerPaymentStatus(worker, 'paid')}
                                className={`min-h-[38px] px-3 rounded-lg text-xs font-medium ${
                                  draft.status === 'paid'
                                    ? 'bg-emerald-700 text-white'
                                    : 'bg-white border border-slate-200 text-slate-700'
                                }`}
                              >
                                পরিশোধিত
                              </button>
                              <button
                                type="button"
                                onClick={() => setWorkerPaymentStatus(worker, 'partial')}
                                className={`min-h-[38px] px-3 rounded-lg text-xs font-medium ${
                                  draft.status === 'partial'
                                    ? 'bg-amber-600 text-white'
                                    : 'bg-white border border-slate-200 text-slate-700'
                                }`}
                              >
                                আংশিক/অগ্রিম
                              </button>
                              <button
                                type="button"
                                onClick={() => setWorkerPaymentStatus(worker, 'due')}
                                className={`min-h-[38px] px-3 rounded-lg text-xs font-medium ${
                                  draft.status === 'due'
                                    ? 'bg-rose-600 text-white'
                                    : 'bg-white border border-slate-200 text-slate-700'
                                }`}
                              >
                                বকেয়া
                              </button>

                              {draft.status === 'partial' && (
                                <input
                                  type="number"
                                  min={0}
                                  value={draft.paidAmount}
                                  onChange={(e) => setWorkerPartialPaid(worker, e.target.value)}
                                  placeholder="প্রদত্ত টাকা"
                                  className="w-24 min-h-[38px] rounded-lg border border-amber-300 bg-white px-2.5 text-xs font-semibold text-slate-900 tabular-nums"
                                />
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  </div>
                ))}
            </div>

            {draftTotals.count > 0 && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
                  <span>নির্বাচিত কর্মী: {toBnDigits(draftTotals.count)} জন</span>
                  <span>মোট কর্মী মজুরি: {formatBDT(draftTotals.totalWage)}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
                  <span>আজ পরিশোধ: {formatBDT(draftTotals.totalPaid)}</span>
                  <span>কর্মী বকেয়া: {formatBDT(draftTotals.totalDue)}</span>
                </div>
                <label className="flex items-center gap-2 pt-1 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={customBillEnabled}
                    onChange={(e) => {
                      setCustomBillEnabled(e.target.checked);
                      if (e.target.checked && !customBillAmount) {
                        setCustomBillAmount(String(draftTotals.totalWage));
                      }
                    }}
                    className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                  />
                  <span>গেরস্তের বিল ভিন্ন হলে আলাদা অঙ্ক লিখুন</span>
                </label>
                {customBillEnabled && (
                  <input
                    type="number"
                    min={0}
                    value={customBillAmount}
                    onChange={(e) => setCustomBillAmount(e.target.value)}
                    placeholder="গেরস্তকে মোট বিল (৳)"
                    className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm tabular-nums"
                  />
                )}
              </div>
            )}

            <div>
              <input
                type="text"
                value={logNote}
                onChange={(e) => setLogNote(e.target.value)}
                placeholder="অতিরিক্ত নোট (ঐচ্ছিক)"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            {formFeedback && (
              <p className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2.5">
                {formFeedback}
              </p>
            )}

            <button
              type="submit"
              className="w-full min-h-[50px] rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-800 active:scale-[0.99] transition-all"
            >
              হাজিরা ও কারবার সংরক্ষণ করুন
            </button>
            </form>
          </div>

          {/* Right Column: Recent Work Logs */}
          <section className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900">সাম্প্রতিক কাজের খাতা</h2>
            {state.workLogs.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                এখনো কোনো হাজিরা রেকর্ড সংরক্ষণ করা হয়নি।
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {state.workLogs.slice(0, 25).map((log) => {
                  const g = grihosthoLookup.get(log.grihosthoId);
                  const totalBill = getWorkLogBillTotal(log);
                  const totalPaid = log.entries.reduce((s, e) => s + e.paidAmount, 0);
                  const totalWages = log.entries.reduce((s, e) => s + e.wage, 0);
                  const workerDue = Math.max(0, totalWages - totalPaid);
                  const isOpen = expandedLogId === log.id;

                  return (
                    <div key={log.id} className="py-3">
                      <button
                        type="button"
                        onClick={() => setExpandedLogId(isOpen ? null : log.id)}
                        className="w-full flex items-center justify-between gap-2 text-left min-h-[44px]"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {g?.name ?? 'অজানা গেরস্ত'} · {log.workType}
                          </p>
                          <p className="text-xs text-slate-500 tabular-nums">
                            {formatBnDate(log.date)} · {toBnDigits(log.entries.length)} জন · বিল{' '}
                            {formatBDT(totalBill)}
                            {workerDue > 0 ? ` · বাকি ${formatBDT(workerDue)}` : ' · পরিশোধিত'}
                          </p>
                        </div>
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                      </button>

                      {isOpen && (
                        <div className="mt-2.5 rounded-xl bg-slate-50 p-3 space-y-2">
                          {log.entries.map((entry) => {
                            const due = Math.max(0, entry.wage - entry.paidAmount);
                            return (
                              <div
                                key={entry.workerId}
                                className="flex items-center justify-between gap-2 text-xs py-1 border-b border-slate-200/70 last:border-none"
                              >
                                <div className="min-w-0">
                                  <p className="font-semibold text-slate-800 truncate">
                                    {entry.workerNameSnapshot}
                                  </p>
                                  <p className="text-slate-500 tabular-nums">
                                    মজুরি {formatBDT(entry.wage)} · জমা {formatBDT(entry.paidAmount)}
                                    {due > 0 ? ` · বাকি ${formatBDT(due)}` : ' · পরিশোধিত'}
                                  </p>
                                </div>
                                {due > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => settleWorkerEntry(log.id, entry.workerId)}
                                    className="min-h-[38px] rounded-lg bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
                                  >
                                    পরিশোধ করুন
                                  </button>
                                )}
                              </div>
                            );
                          })}
                          {log.note && (
                            <p className="text-xs text-slate-600 pt-1">নোট: {log.note}</p>
                          )}
                          <div className="flex justify-end pt-1">
                            <button
                              type="button"
                              onClick={() => requestDeleteWorkLog(log)}
                              className="min-h-[38px] inline-flex items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>রেকর্ড মুছুন</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      ) : (
        /* Grihostho-Grouped Worker Bills Sub-Tab (গেরস্ত অনুযায়ী কর্মচারীদের বিল) */
        <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-3">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                গেরস্ত অনুযায়ী কর্মচারীদের বিল
              </h2>
              <p className="text-xs text-slate-500">
                যেকোনো গেরস্তে ক্লিক করলে সেখানে কে কে কাজ করেছে তা দেখতে ও আলাদাভাবে বিল পরিশোধ
                করতে পারবেন
              </p>
            </div>
            {hiddenGrihosthoCount > 0 && (
              <button
                type="button"
                onClick={() => setShowHiddenGrihosthos((v) => !v)}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 transition-colors shrink-0"
              >
                {showHiddenGrihosthos ? (
                  <EyeOff className="w-3.5 h-3.5" />
                ) : (
                  <Eye className="w-3.5 h-3.5" />
                )}
                <span>
                  {showHiddenGrihosthos
                    ? 'লুকানো গেরস্ত লুকান'
                    : `লুকানো গেরস্ত দেখুন (${toBnDigits(hiddenGrihosthoCount)})`}
                </span>
              </button>
            )}
          </div>

          {displayedGrihosthoLedgers.length === 0 ? (
            <div className="rounded-xl bg-slate-50 border border-dashed border-slate-300 p-6 text-center space-y-3">
              <p className="text-sm text-slate-600">
                {state.grihosthos.length === 0
                  ? 'এখনো কোনো গেরস্ত যোগ করা হয়নি।'
                  : 'সব গেরস্ত হাইড করা আছে।'}
              </p>
              <button
                type="button"
                onClick={openAddGrihostho}
                className="min-h-[46px] inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-800"
              >
                <Plus className="w-4 h-4" />
                <span>+ নতুন গেরস্ত যোগ করুন</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {displayedGrihosthoLedgers.map((ledger) => {
                const isExpanded = expandedBillGrihosthoId === ledger.grihostho.id;
                const gWorkerPayments = state.workerPayments.filter(
                  (p) => p.grihosthoId === ledger.grihostho.id
                );

                return (
                  <div
                    key={ledger.grihostho.id}
                    className={`py-3.5 ${ledger.grihostho.hidden ? 'opacity-70' : ''}`}
                  >
                    {/* Grihostho Header Row: Left = Name, Right = 3 metrics + Chevron + 3-dot Menu */}
                    <div className="flex items-center justify-between gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedBillGrihosthoId(isExpanded ? null : ledger.grihostho.id)
                        }
                        className="flex-1 min-w-0 flex items-center justify-between gap-2 text-left min-h-[52px]"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-base font-bold text-slate-900 truncate">
                            {ledger.grihostho.name}
                            {ledger.grihostho.hidden ? ' (হাইড)' : ''}
                          </p>
                          <p className="text-xs text-slate-500 truncate tabular-nums">
                            {ledger.grihostho.village ? `${ledger.grihostho.village} · ` : ''}
                            {ledger.totalWorkerDue > 0
                              ? `কর্মী বাকি ${formatBDT(ledger.totalWorkerDue)}`
                              : ledger.totalWorkerWages > 0
                              ? 'কর্মী বিল পরিশোধিত'
                              : 'কাজ শুরু হয়নি'}
                          </p>
                        </div>

                        {/* Right Side: Total Money, Total Paid, Worker Count */}
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right space-y-0.5 tabular-nums">
                            <p className="text-xs font-bold text-slate-900">
                              টোটাল {formatBDT(ledger.totalWorkerWages)}
                            </p>
                            <p className="text-xs font-semibold text-emerald-700">
                              পরিশোধ {formatBDT(ledger.totalWorkerPaid)}
                            </p>
                            <p className="text-[11px] font-medium text-slate-600">
                              লোক: {toBnDigits(ledger.workerCount)} জন
                            </p>
                          </div>
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                          )}
                        </div>
                      </button>

                      <RowActionMenu
                        isHidden={ledger.grihostho.hidden}
                        ariaLabel={`${ledger.grihostho.name} অপশন`}
                        onToggleHide={() => toggleHideGrihostho(ledger.grihostho)}
                        onEdit={() => openEditGrihostho(ledger.grihostho)}
                        onDelete={() => requestDeleteGrihostho(ledger.grihostho)}
                      />
                    </div>

                    {/* Expanded View: List of workers who worked for THIS Grihostho + Pay buttons */}
                    {isExpanded && (
                      <div className="mt-3 rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-3">
                        {/* Grihostho Collection Strip */}
                        <div className="flex items-center justify-between gap-2 flex-wrap pb-2.5 border-b border-slate-200">
                          <div className="text-xs text-slate-600 tabular-nums">
                            গেরস্তের মোট বিল {formatBDT(ledger.totalBill)} · আদায়{' '}
                            {formatBDT(ledger.totalPaidFromGrihostho)} ·{' '}
                            <span className="font-semibold text-emerald-800">
                              পাওনা {formatBDT(ledger.receivable)}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              openCollectModal(ledger.grihostho.id, Math.max(0, ledger.receivable))
                            }
                            className="min-h-[38px] rounded-lg border border-emerald-700/30 bg-white px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-50 whitespace-nowrap"
                          >
                            গেরস্ত জমা নিন
                          </button>
                        </div>

                        {ledger.workers.length === 0 ? (
                          <p className="text-xs text-slate-500 py-2">
                            এই গেরস্তের অধীনে এখনো কোনো কর্মীর হাজিরা লেখা হয়নি।
                          </p>
                        ) : (
                          <div className="divide-y divide-slate-200/80">
                            {ledger.workers.map((wItem) => {
                              const workerObj = state.workers.find((w) => w.id === wItem.workerId);
                              return (
                                <div
                                  key={wItem.workerId}
                                  className={`py-2.5 flex items-center justify-between gap-2 ${
                                    workerObj?.hidden ? 'opacity-65' : ''
                                  }`}
                                >
                                  <div className="min-w-0 flex-1">
                                    <p className="text-sm font-bold text-slate-900 truncate">
                                      {wItem.workerName}
                                      {workerObj?.hidden ? ' (হাইড)' : ''}
                                    </p>
                                    <p className="text-xs text-slate-600 tabular-nums">
                                      {toBnDigits(wItem.daysWorked)} দিন · মোট{' '}
                                      {formatBDT(wItem.totalWage)} · দিয়েছি{' '}
                                      {formatBDT(wItem.totalPaid)}
                                    </p>
                                    <p
                                      className={`text-xs font-bold tabular-nums mt-0.5 ${
                                        wItem.due > 0 ? 'text-rose-700' : 'text-emerald-700'
                                      }`}
                                    >
                                      {wItem.due > 0
                                        ? `পাবে: ${formatBDT(wItem.due)}`
                                        : 'পরিশোধিত'}
                                    </p>
                                  </div>

                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openBillPayModal(
                                          ledger.grihostho.id,
                                          ledger.grihostho.name,
                                          wItem.workerId,
                                          wItem.workerName,
                                          wItem.due
                                        )
                                      }
                                      className="min-h-[42px] rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 whitespace-nowrap"
                                    >
                                      {wItem.due > 0 ? 'বিল দিন' : 'অগ্রিম দিন'}
                                    </button>
                                    {workerObj && (
                                      <RowActionMenu
                                        isHidden={workerObj.hidden}
                                        ariaLabel={`${workerObj.name} অপশন`}
                                        onToggleHide={() => toggleHideWorker(workerObj)}
                                        onEdit={() => openEditWorker(workerObj)}
                                        onDelete={() => requestDeleteWorker(workerObj)}
                                      />
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {gWorkerPayments.length > 0 && (
                          <div className="pt-2 border-t border-slate-200 space-y-1.5">
                            <p className="text-xs font-semibold text-slate-600">
                              এই গেরস্তে কর্মচারী বিল পরিশোধের হিসাব:
                            </p>
                            {gWorkerPayments.map((wp) => {
                              const workerName =
                                state.workers.find((w) => w.id === wp.workerId)?.name ?? 'কর্মী';
                              return (
                                <div
                                  key={wp.id}
                                  className="flex items-center justify-between gap-2 text-xs py-1"
                                >
                                  <span className="text-slate-700 tabular-nums truncate">
                                    {formatBnDate(wp.date)} · {workerName} —{' '}
                                    <strong>{formatBDT(wp.amount)}</strong>
                                    {wp.note ? ` (${wp.note})` : ''}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => requestDeleteWorkerPayment(wp)}
                                    className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 shrink-0"
                                    aria-label="মুছুন"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Pay Worker Bill Modal (Scoped to Grihostho) */}
      {billPayTarget && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4">
          <form
            onSubmit={submitWorkerBillPayment}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white p-6 shadow-xl border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  কর্মীর বিল পরিশোধ — {billPayTarget.workerName}
                </h3>
                <p className="text-xs text-slate-500 tabular-nums">
                  গেরস্ত: {billPayTarget.grihosthoName} ·{' '}
                  {billPayTarget.due > 0
                    ? `বাকি পাওনা ${formatBDT(billPayTarget.due)}`
                    : 'বকেয়া নেই (অগ্রিম দিতে পারেন)'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBillPayTarget(null)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  টাকার পরিমাণ (৳) *
                </label>
                <input
                  type="number"
                  min={1}
                  value={billPayAmount}
                  onChange={(e) => setBillPayAmount(e.target.value)}
                  placeholder="যেমন: ৭০০"
                  className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold tabular-nums"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">তারিখ</label>
                <input
                  type="date"
                  value={billPayDate}
                  onChange={(e) => setBillPayDate(e.target.value)}
                  className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
                  required
                />
              </div>
            </div>

            {billPayTarget.due > 0 && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setBillPayAmount(String(billPayTarget.due))}
                  className="min-h-[38px] rounded-lg bg-emerald-50 border border-emerald-200 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 tabular-nums"
                >
                  পুরো বকেয়া ({formatBDT(billPayTarget.due)})
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setBillPayAmount(String(Math.round(billPayTarget.due / 2)))
                  }
                  className="min-h-[38px] rounded-lg bg-slate-100 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-200 tabular-nums"
                >
                  অর্ধেক ({formatBDT(Math.round(billPayTarget.due / 2))})
                </button>
              </div>
            )}

            <div>
              <input
                type="text"
                value={billPayNote}
                onChange={(e) => setBillPayNote(e.target.value)}
                placeholder="নোট (যেমন: নগদ / বিকাশ)"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[50px] rounded-xl bg-emerald-700 py-3 text-sm font-bold text-white hover:bg-emerald-800"
            >
              বিল পরিশোধ নিশ্চিত করুন
            </button>
          </form>
        </div>
      )}

      {/* Collect Payment From Grihostho Modal */}
      {collectModalLedger && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4">
          <form
            onSubmit={submitGrihosthoCollect}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white p-6 shadow-xl border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">গেরস্ত থেকে টাকা জমা</h3>
                <p className="text-xs text-slate-500 tabular-nums">
                  {collectModalLedger.grihostho.name} · পাওনা{' '}
                  {formatBDT(collectModalLedger.receivable)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCollectGrihosthoId(null)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  জমার পরিমাণ (৳) *
                </label>
                <input
                  type="number"
                  min={1}
                  value={collectAmount}
                  onChange={(e) => setCollectAmount(e.target.value)}
                  className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold tabular-nums"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">তারিখ</label>
                <input
                  type="date"
                  value={collectDate}
                  onChange={(e) => setCollectDate(e.target.value)}
                  className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
                  required
                />
              </div>
            </div>

            <div>
              <input
                type="text"
                value={collectNote}
                onChange={(e) => setCollectNote(e.target.value)}
                placeholder="নোট (যেমন: নগদ / বিকাশ)"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[50px] rounded-xl bg-emerald-700 py-3 text-sm font-bold text-white hover:bg-emerald-800"
            >
              জমা সংরক্ষণ করুন
            </button>
          </form>
        </div>
      )}

      {/* Add/Edit Worker Modal */}
      {workerFormOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4">
          <form
            onSubmit={saveWorker}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white p-6 shadow-xl border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingWorker ? 'কর্মীর তথ্য পরিবর্তন' : 'নতুন কর্মী যোগ করুন'}
              </h3>
              <button
                type="button"
                onClick={() => setWorkerFormOpen(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">কর্মীর নাম *</label>
              <input
                type="text"
                value={wName}
                onChange={(e) => setWName(e.target.value)}
                placeholder="যেমন: করিম মিয়া"
                className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  দৈনিক মজুরি (৳) *
                </label>
                <input
                  type="number"
                  min={1}
                  value={wRate}
                  onChange={(e) => setWRate(e.target.value)}
                  className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold tabular-nums"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  মোবাইল নম্বর (ঐচ্ছিক)
                </label>
                <input
                  type="tel"
                  value={wPhone}
                  onChange={(e) => setWPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm tabular-nums"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[50px] rounded-xl bg-emerald-700 py-3 text-sm font-bold text-white hover:bg-emerald-800"
            >
              সংরক্ষণ করুন
            </button>
          </form>
        </div>
      )}

      {/* Add / Edit Grihostho Modal */}
      {grihosthoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4">
          <form
            onSubmit={saveGrihostho}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white p-6 shadow-xl border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingGrihostho ? 'গেরস্তের তথ্য পরিবর্তন' : 'নতুন গেরস্ত (জমির মালিক)'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setGrihosthoModalOpen(false);
                  setEditingGrihostho(null);
                }}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">গেরস্তের নাম *</label>
              <input
                type="text"
                value={gName}
                onChange={(e) => setGName(e.target.value)}
                placeholder="যেমন: হাজী সাহেব"
                className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  গ্রাম/এলাকা (ঐচ্ছিক)
                </label>
                <input
                  type="text"
                  value={gVillage}
                  onChange={(e) => setGVillage(e.target.value)}
                  placeholder="যেমন: উত্তরপাড়া"
                  className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  মোবাইল (ঐচ্ছিক)
                </label>
                <input
                  type="tel"
                  value={gPhone}
                  onChange={(e) => setGPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[50px] rounded-xl bg-emerald-700 py-3 text-sm font-bold text-white hover:bg-emerald-800"
            >
              {editingGrihostho ? 'পরিবর্তন সংরক্ষণ করুন' : 'গেরস্ত যোগ করুন'}
            </button>
          </form>
        </div>
      )}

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
