import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type BackupPayload,
  type DoseLog,
  type Medicine,
  type StockAdjustment,
  type TabId,
} from '../types';
import { clearAllData, loadAllData, saveAllData } from '../data/db';
import { buildSampleDataset } from '../data/sampleData';
import { getTodayKey, toLocalDateTimeInput, toTimeHHMM } from '../utils/dates';
import { getScheduledDosesForDate } from '../utils/schedule';
import { showAppNotification } from '../utils/notifications';

export interface ToastMessage {
  id: string;
  message: string;
  tone: 'success' | 'info' | 'warning' | 'error';
  actionLabel?: string;
  onAction?: () => void;
}

export interface MedTrackContextValue {
  ready: boolean;
  nowMs: number;
  todayKey: string;
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
  selectedCalendarDate: string;
  setSelectedCalendarDate: (dateKey: string) => void;
  medicines: Medicine[];
  doseLogs: DoseLog[];
  stockAdjustments: StockAdjustment[];
  settings: AppSettings;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (message: string, tone?: ToastMessage['tone'], action?: { label: string; onClick: () => void }) => void;

  // Medicine CRUD
  saveMedicine: (med: Omit<Medicine, 'id' | 'createdAt' | 'updatedAt' | 'active'>, existingId?: string) => void;
  discontinueMedicine: (id: string) => void;
  reactivateMedicine: (id: string) => void;
  deleteMedicine: (id: string) => void;

  // Dose actions
  markDoseTaken: (
    doseId: string,
    medicineId: string,
    dateKey: string,
    scheduledTime: string,
    actualTime?: string,
    note?: string
  ) => void;
  markDoseSkipped: (
    doseId: string,
    medicineId: string,
    dateKey: string,
    scheduledTime: string,
    note?: string
  ) => void;
  markDoseSnoozed: (
    doseId: string,
    medicineId: string,
    dateKey: string,
    scheduledTime: string,
    snoozeMinutes: number
  ) => void;
  undoDoseLog: (doseId: string) => void;
  logPrnDose: (medicineId: string, actualTime?: string, note?: string) => void;

  // Inventory
  adjustStock: (
    medicineId: string,
    mode: 'add' | 'subtract' | 'set',
    amount: number,
    reason: StockAdjustment['reason'],
    note?: string
  ) => void;

  // Settings & Data
  updateSettings: (patch: Partial<AppSettings>) => void;
  acknowledgePrivacy: (loadSample: boolean) => void;
  loadSampleData: () => void;
  restoreBackup: (payload: BackupPayload, mode: 'replace' | 'merge') => void;
  wipeAllData: () => Promise<void>;

  // PWA Install prompt
  canInstallPwa: boolean;
  promptPwaInstall: () => Promise<boolean>;
}

const MedTrackContext = createContext<MedTrackContextValue | null>(null);

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export const MedTrackProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [doseLogs, setDoseLogs] = useState<DoseLog[]>([]);
  const [stockAdjustments, setStockAdjustments] = useState<StockAdjustment[]>([]);
  const [settings, setSettings] = useState<AppSettings>({ ...DEFAULT_SETTINGS });
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [activeTab, setActiveTab] = useState<TabId>(() => {
    if (typeof window === 'undefined') return 'today';
    const param = new URLSearchParams(window.location.search).get('tab');
    if (param === 'meds' || param === 'calendar' || param === 'inventory' || param === 'settings') {
      return param;
    }
    return 'today';
  });
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(() => getTodayKey());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  const notifiedIdsRef = useRef<Set<string>>(new Set());

  const todayKey = useMemo(() => getTodayKey(new Date(nowMs)), [nowMs]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (
      message: string,
      tone: ToastMessage['tone'] = 'success',
      action?: { label: string; onClick: () => void }
    ) => {
      const id = makeId('toast');
      setToasts((prev) => [
        ...prev.slice(-2),
        { id, message, tone, actionLabel: action?.label, onAction: action?.onClick },
      ]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  // Initial load from IndexedDB
  useEffect(() => {
    let active = true;
    loadAllData().then((data) => {
      if (!active) return;
      setMedicines(data.medicines);
      setDoseLogs(data.doseLogs);
      setStockAdjustments(data.stockAdjustments);
      setSettings(data.settings);
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist changes to IndexedDB whenever state changes after load
  useEffect(() => {
    if (!ready) return;
    saveAllData({ medicines, doseLogs, stockAdjustments, settings }).catch(() => undefined);
  }, [ready, medicines, doseLogs, stockAdjustments, settings]);

  // Tick every 30s for live status updates and foreground reminders
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  // Foreground notification reminder checker
  useEffect(() => {
    if (!ready || !settings.notificationsEnabled) return;
    const doses = getScheduledDosesForDate(
      medicines,
      doseLogs,
      todayKey,
      nowMs,
      settings.missedGraceMinutes
    );
    const leadMs = Math.max(0, settings.reminderLeadMinutes) * 60_000;

    for (const dose of doses) {
      if (dose.isPrn) continue;
      if (dose.status === 'taken' || dose.status === 'skipped' || dose.status === 'missed') continue;

      if (dose.status === 'snoozed' && dose.log?.snoozedUntil) {
        const snoozeKey = `${dose.id}::snooze::${dose.log.snoozedUntil}`;
        const snoozeMs = new Date(dose.log.snoozedUntil).getTime();
        if (nowMs >= snoozeMs && nowMs <= snoozeMs + 5 * 60_000 && !notifiedIdsRef.current.has(snoozeKey)) {
          notifiedIdsRef.current.add(snoozeKey);
          showAppNotification({
            title: `Snoozed Reminder: ${dose.medicine.name}`,
            body: `${dose.medicine.dosageLabel} (${dose.medicine.strength}) scheduled for ${dose.scheduledTime}.`,
            tag: dose.id,
          });
        }
        continue;
      }

      const fireAt = dose.scheduledTimestamp - leadMs;
      if (nowMs >= fireAt && nowMs <= fireAt + 5 * 60_000 && !notifiedIdsRef.current.has(dose.id)) {
        notifiedIdsRef.current.add(dose.id);
        showAppNotification({
          title: `Medicine Reminder: ${dose.medicine.name}`,
          body: `${dose.medicine.dosageLabel} (${dose.medicine.strength}) — scheduled ${dose.scheduledTime}.`,
          tag: dose.id,
        });
      }
    }
  }, [ready, nowMs, todayKey, medicines, doseLogs, settings]);

  // Listen for Android Chrome PWA install prompt
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const promptPwaInstall = useCallback(async () => {
    if (!installPrompt) return false;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') {
      setInstallPrompt(null);
      pushToast('MEDTRACK added to your device.', 'success');
      return true;
    }
    return false;
  }, [installPrompt, pushToast]);

  const saveMedicine = useCallback(
    (input: Omit<Medicine, 'id' | 'createdAt' | 'updatedAt' | 'active'>, existingId?: string) => {
      const ts = new Date().toISOString();
      if (existingId) {
        setMedicines((prev) =>
          prev.map((m) => (m.id === existingId ? { ...m, ...input, isSample: false, updatedAt: ts } : m))
        );
        pushToast(`Updated ${input.name}.`, 'success');
      } else {
        const med: Medicine = {
          ...input,
          id: makeId('med'),
          active: true,
          isSample: false,
          createdAt: ts,
          updatedAt: ts,
        };
        setMedicines((prev) => [med, ...prev]);
        pushToast(`Added ${med.name}.`, 'success');
      }
    },
    [pushToast]
  );

  const discontinueMedicine = useCallback(
    (id: string) => {
      const ts = new Date().toISOString();
      setMedicines((prev) =>
        prev.map((m) => (m.id === id ? { ...m, active: false, discontinuedAt: ts, updatedAt: ts } : m))
      );
      pushToast('Medicine discontinued. History preserved.', 'info');
    },
    [pushToast]
  );

  const reactivateMedicine = useCallback(
    (id: string) => {
      const ts = new Date().toISOString();
      setMedicines((prev) =>
        prev.map((m) =>
          m.id === id ? { ...m, active: true, discontinuedAt: undefined, updatedAt: ts } : m
        )
      );
      pushToast('Medicine reactivated.', 'success');
    },
    [pushToast]
  );

  const deleteMedicine = useCallback(
    (id: string) => {
      setMedicines((prev) => prev.filter((m) => m.id !== id));
      setDoseLogs((prev) => prev.filter((l) => l.medicineId !== id));
      setStockAdjustments((prev) => prev.filter((s) => s.medicineId !== id));
      pushToast('Medicine and its logs deleted.', 'info');
    },
    [pushToast]
  );

  const undoDoseLog = useCallback(
    (doseId: string) => {
      const target = doseLogs.find((l) => l.id === doseId);
      if (!target) return;

      if (target.status === 'taken' && target.stockDeducted && target.stockDeducted > 0) {
        const restoreAmt = target.stockDeducted;
        const med = medicines.find((m) => m.id === target.medicineId);
        if (med) {
          const nextQty = Number((med.stockQuantity + restoreAmt).toFixed(2));
          const ts = new Date().toISOString();
          setMedicines((prev) =>
            prev.map((m) => (m.id === target.medicineId ? { ...m, stockQuantity: nextQty, updatedAt: ts } : m))
          );
          setStockAdjustments((adj) => [
            {
              id: makeId('adj'),
              medicineId: med.id,
              delta: restoreAmt,
              newQuantity: nextQty,
              reason: 'dose_undo',
              note: 'Restored after undoing taken dose',
              timestamp: ts,
            },
            ...adj,
          ]);
        }
      }

      setDoseLogs((prev) => prev.filter((l) => l.id !== doseId));
      pushToast('Dose record cleared.', 'info');
    },
    [doseLogs, medicines, pushToast]
  );

  const markDoseTaken = useCallback(
    (
      doseId: string,
      medicineId: string,
      dateKey: string,
      scheduledTime: string,
      actualTime?: string,
      note?: string
    ) => {
      const med = medicines.find((m) => m.id === medicineId);
      if (!med) return;
      const existing = doseLogs.find((l) => l.id === doseId);
      const alreadyDeducted = existing?.stockDeducted || 0;
      const shouldDeduct = settings.autoDeductStock && alreadyDeducted === 0;
      const deductAmt = shouldDeduct ? Math.min(med.stockQuantity, med.dosageAmount) : alreadyDeducted;

      const log: DoseLog = {
        id: doseId,
        medicineId,
        dateKey,
        scheduledTime,
        status: 'taken',
        actualTime: actualTime || toLocalDateTimeInput(new Date()),
        note: note?.trim() || undefined,
        stockDeducted: deductAmt,
        updatedAt: new Date().toISOString(),
      };

      setDoseLogs((prev) => {
        const filtered = prev.filter((l) => l.id !== doseId);
        return [log, ...filtered];
      });

      if (shouldDeduct && deductAmt > 0) {
        const nextQty = Number(Math.max(0, med.stockQuantity - deductAmt).toFixed(2));
        setMedicines((prev) =>
          prev.map((m) =>
            m.id === medicineId ? { ...m, stockQuantity: nextQty, updatedAt: new Date().toISOString() } : m
          )
        );
        setStockAdjustments((prev) => [
          {
            id: makeId('adj'),
            medicineId,
            delta: -deductAmt,
            newQuantity: nextQty,
            reason: 'dose_taken',
            note: `Dose taken (${scheduledTime})`,
            timestamp: new Date().toISOString(),
          },
          ...prev,
        ]);
      }

      pushToast(`${med.name} marked as taken.`, 'success', {
        label: 'Undo',
        onClick: () => undoDoseLog(doseId),
      });
    },
    [medicines, doseLogs, settings.autoDeductStock, pushToast, undoDoseLog]
  );

  const markDoseSkipped = useCallback(
    (
      doseId: string,
      medicineId: string,
      dateKey: string,
      scheduledTime: string,
      note?: string
    ) => {
      const existing = doseLogs.find((l) => l.id === doseId);
      // If reverting from taken to skipped, restore deducted stock
      if (existing?.status === 'taken' && existing.stockDeducted && existing.stockDeducted > 0) {
        const restoreAmt = existing.stockDeducted;
        setMedicines((prev) =>
          prev.map((m) =>
            m.id === medicineId
              ? { ...m, stockQuantity: Number((m.stockQuantity + restoreAmt).toFixed(2)), updatedAt: new Date().toISOString() }
              : m
          )
        );
      }

      const log: DoseLog = {
        id: doseId,
        medicineId,
        dateKey,
        scheduledTime,
        status: 'skipped',
        note: note?.trim() || undefined,
        stockDeducted: 0,
        updatedAt: new Date().toISOString(),
      };

      setDoseLogs((prev) => [log, ...prev.filter((l) => l.id !== doseId)]);
      pushToast('Dose marked as skipped.', 'info');
    },
    [doseLogs, pushToast]
  );

  const markDoseSnoozed = useCallback(
    (
      doseId: string,
      medicineId: string,
      dateKey: string,
      scheduledTime: string,
      snoozeMinutes: number
    ) => {
      const until = new Date(Date.now() + snoozeMinutes * 60_000).toISOString();
      const log: DoseLog = {
        id: doseId,
        medicineId,
        dateKey,
        scheduledTime,
        status: 'snoozed',
        snoozeMinutes,
        snoozedUntil: until,
        updatedAt: new Date().toISOString(),
      };
      setDoseLogs((prev) => [log, ...prev.filter((l) => l.id !== doseId)]);
      pushToast(`Reminder snoozed for ${snoozeMinutes} min.`, 'warning');
    },
    [pushToast]
  );

  const logPrnDose = useCallback(
    (medicineId: string, actualTime?: string, note?: string) => {
      const med = medicines.find((m) => m.id === medicineId);
      if (!med) return;
      const now = new Date();
      const localStamp = actualTime || toLocalDateTimeInput(now);
      const dateKey = localStamp.slice(0, 10) || getTodayKey(now);
      const timePart = localStamp.slice(11, 16) || toTimeHHMM(now);
      const deductAmt = settings.autoDeductStock ? Math.min(med.stockQuantity, med.dosageAmount) : 0;

      const log: DoseLog = {
        id: makeId(`prn-${medicineId}`),
        medicineId,
        dateKey,
        scheduledTime: timePart,
        status: 'taken',
        actualTime: localStamp,
        note: note?.trim() || 'As-needed (PRN) dose',
        stockDeducted: deductAmt,
        isPrn: true,
        updatedAt: now.toISOString(),
      };

      setDoseLogs((prev) => [log, ...prev]);

      if (deductAmt > 0) {
        const nextQty = Number(Math.max(0, med.stockQuantity - deductAmt).toFixed(2));
        setMedicines((prev) =>
          prev.map((m) => (m.id === medicineId ? { ...m, stockQuantity: nextQty, updatedAt: now.toISOString() } : m))
        );
        setStockAdjustments((prev) => [
          {
            id: makeId('adj'),
            medicineId,
            delta: -deductAmt,
            newQuantity: nextQty,
            reason: 'dose_taken',
            note: 'PRN dose taken',
            timestamp: now.toISOString(),
          },
          ...prev,
        ]);
      }

      pushToast(`Logged PRN dose of ${med.name}.`, 'success');
    },
    [medicines, settings.autoDeductStock, pushToast]
  );

  const adjustStock = useCallback(
    (
      medicineId: string,
      mode: 'add' | 'subtract' | 'set',
      amount: number,
      reason: StockAdjustment['reason'],
      note?: string
    ) => {
      const med = medicines.find((m) => m.id === medicineId);
      if (!med) return;
      const safeAmt = Math.max(0, Number(amount) || 0);
      let nextQty = med.stockQuantity;
      if (mode === 'add') nextQty = med.stockQuantity + safeAmt;
      else if (mode === 'subtract') nextQty = Math.max(0, med.stockQuantity - safeAmt);
      else nextQty = safeAmt;
      nextQty = Number(nextQty.toFixed(2));
      const delta = Number((nextQty - med.stockQuantity).toFixed(2));
      const ts = new Date().toISOString();

      setMedicines((prev) =>
        prev.map((m) => (m.id === medicineId ? { ...m, stockQuantity: nextQty, updatedAt: ts } : m))
      );
      setStockAdjustments((prev) => [
        {
          id: makeId('adj'),
          medicineId,
          delta,
          newQuantity: nextQty,
          reason,
          note: note?.trim() || undefined,
          timestamp: ts,
        },
        ...prev,
      ]);
      pushToast(`Updated stock for ${med.name}: ${nextQty} ${med.stockUnit}.`, 'success');
    },
    [medicines, pushToast]
  );

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch, id: 'app' }));
  }, []);

  const loadSampleData = useCallback(() => {
    const sample = buildSampleDataset(new Date());
    setMedicines(sample.medicines);
    setDoseLogs(sample.doseLogs);
    setStockAdjustments(sample.stockAdjustments);
    setSettings((prev) => ({ ...prev, sampleDataLoaded: true, privacyAcknowledged: true }));
    pushToast('Development sample data loaded.', 'info');
  }, [pushToast]);

  const acknowledgePrivacy = useCallback(
    (loadSample: boolean) => {
      if (loadSample) {
        const sample = buildSampleDataset(new Date());
        setMedicines(sample.medicines);
        setDoseLogs(sample.doseLogs);
        setStockAdjustments(sample.stockAdjustments);
        setSettings((prev) => ({ ...prev, privacyAcknowledged: true, sampleDataLoaded: true }));
        pushToast('Sample demo data loaded locally.', 'info');
      } else {
        setSettings((prev) => ({ ...prev, privacyAcknowledged: true }));
        pushToast('Private local workspace ready.', 'success');
      }
    },
    [pushToast]
  );

  const restoreBackup = useCallback(
    (payload: BackupPayload, mode: 'replace' | 'merge') => {
      if (mode === 'replace') {
        setMedicines(payload.data.medicines);
        setDoseLogs(payload.data.doseLogs);
        setStockAdjustments(payload.data.stockAdjustments);
        setSettings({ ...DEFAULT_SETTINGS, ...payload.data.settings, privacyAcknowledged: true, id: 'app' });
      } else {
        setMedicines((prev) => {
          const map = new Map(prev.map((m) => [m.id, m]));
          for (const m of payload.data.medicines) map.set(m.id, m);
          return Array.from(map.values());
        });
        setDoseLogs((prev) => {
          const map = new Map(prev.map((l) => [l.id, l]));
          for (const l of payload.data.doseLogs) map.set(l.id, l);
          return Array.from(map.values());
        });
        setStockAdjustments((prev) => {
          const map = new Map(prev.map((s) => [s.id, s]));
          for (const s of payload.data.stockAdjustments) map.set(s.id, s);
          return Array.from(map.values()).sort((a, b) => b.timestamp.localeCompare(a.timestamp));
        });
      }
      pushToast(`Backup restored (${mode}).`, 'success');
    },
    [pushToast]
  );

  const wipeAllData = useCallback(async () => {
    await clearAllData();
    setMedicines([]);
    setDoseLogs([]);
    setStockAdjustments([]);
    setSettings({ ...DEFAULT_SETTINGS, privacyAcknowledged: true });
    pushToast('All local data erased from this device.', 'info');
  }, [pushToast]);

  const value: MedTrackContextValue = {
    ready,
    nowMs,
    todayKey,
    activeTab,
    setActiveTab,
    selectedCalendarDate,
    setSelectedCalendarDate,
    medicines,
    doseLogs,
    stockAdjustments,
    settings,
    toasts,
    dismissToast,
    pushToast,
    saveMedicine,
    discontinueMedicine,
    reactivateMedicine,
    deleteMedicine,
    markDoseTaken,
    markDoseSkipped,
    markDoseSnoozed,
    undoDoseLog,
    logPrnDose,
    adjustStock,
    updateSettings,
    acknowledgePrivacy,
    loadSampleData,
    restoreBackup,
    wipeAllData,
    canInstallPwa: Boolean(installPrompt),
    promptPwaInstall,
  };

  return <MedTrackContext.Provider value={value}>{children}</MedTrackContext.Provider>;
};

export function useMedTrack(): MedTrackContextValue {
  const ctx = useContext(MedTrackContext);
  if (!ctx) throw new Error('useMedTrack must be used inside MedTrackProvider');
  return ctx;
}
