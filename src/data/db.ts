import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type DoseLog,
  type Medicine,
  type StockAdjustment,
} from '../types';

const DB_NAME = 'medtrack_db';
const DB_VERSION = 1;
const FALLBACK_KEY = 'medtrack_fallback_v1';

export interface PersistedState {
  medicines: Medicine[];
  doseLogs: DoseLog[];
  stockAdjustments: StockAdjustment[];
  settings: AppSettings;
}

const EMPTY_STATE: PersistedState = {
  medicines: [],
  doseLogs: [],
  stockAdjustments: [],
  settings: { ...DEFAULT_SETTINGS },
};

function canUseIndexedDB(): boolean {
  return typeof window !== 'undefined' && 'indexedDB' in window && window.indexedDB !== null;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('medicines')) {
        db.createObjectStore('medicines', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('doseLogs')) {
        const store = db.createObjectStore('doseLogs', { keyPath: 'id' });
        store.createIndex('dateKey', 'dateKey', { unique: false });
        store.createIndex('medicineId', 'medicineId', { unique: false });
      }
      if (!db.objectStoreNames.contains('stockAdjustments')) {
        const store = db.createObjectStore('stockAdjustments', { keyPath: 'id' });
        store.createIndex('medicineId', 'medicineId', { unique: false });
      }
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
  });
}

function readAll<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result || []) as T[]);
    req.onerror = () => reject(req.error);
  });
}

function loadFallback(): PersistedState {
  try {
    const raw = localStorage.getItem(FALLBACK_KEY);
    if (!raw) return { ...EMPTY_STATE, settings: { ...DEFAULT_SETTINGS } };
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      medicines: Array.isArray(parsed.medicines) ? parsed.medicines : [],
      doseLogs: Array.isArray(parsed.doseLogs) ? parsed.doseLogs : [],
      stockAdjustments: Array.isArray(parsed.stockAdjustments) ? parsed.stockAdjustments : [],
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}), id: 'app' },
    };
  } catch {
    return { ...EMPTY_STATE, settings: { ...DEFAULT_SETTINGS } };
  }
}

function saveFallback(state: PersistedState): void {
  try {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export async function loadAllData(): Promise<PersistedState> {
  if (!canUseIndexedDB()) {
    return loadFallback();
  }
  try {
    const db = await openDb();
    const [medicines, doseLogs, stockAdjustments, settingsRows] = await Promise.all([
      readAll<Medicine>(db, 'medicines'),
      readAll<DoseLog>(db, 'doseLogs'),
      readAll<StockAdjustment>(db, 'stockAdjustments'),
      readAll<AppSettings>(db, 'settings'),
    ]);
    db.close();
    const settings = settingsRows[0]
      ? { ...DEFAULT_SETTINGS, ...settingsRows[0], id: 'app' as const }
      : { ...DEFAULT_SETTINGS };
    return { medicines, doseLogs, stockAdjustments, settings };
  } catch {
    return loadFallback();
  }
}

export async function saveAllData(state: PersistedState): Promise<void> {
  saveFallback(state);
  if (!canUseIndexedDB()) return;

  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(['medicines', 'doseLogs', 'stockAdjustments', 'settings'], 'readwrite');
    tx.onerror = () => reject(tx.error);
    tx.oncomplete = () => resolve();

    const medsStore = tx.objectStore('medicines');
    medsStore.clear();
    for (const m of state.medicines) medsStore.put(m);

    const logsStore = tx.objectStore('doseLogs');
    logsStore.clear();
    for (const l of state.doseLogs) logsStore.put(l);

    const stockStore = tx.objectStore('stockAdjustments');
    stockStore.clear();
    for (const s of state.stockAdjustments) stockStore.put(s);

    const settingsStore = tx.objectStore('settings');
    settingsStore.clear();
    settingsStore.put({ ...state.settings, id: 'app' });
  });
  db.close();
}

export async function clearAllData(): Promise<void> {
  try {
    localStorage.removeItem(FALLBACK_KEY);
  } catch {
    // Ignore
  }
  if (!canUseIndexedDB()) return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(['medicines', 'doseLogs', 'stockAdjustments', 'settings'], 'readwrite');
    tx.onerror = () => reject(tx.error);
    tx.oncomplete = () => resolve();
    tx.objectStore('medicines').clear();
    tx.objectStore('doseLogs').clear();
    tx.objectStore('stockAdjustments').clear();
    tx.objectStore('settings').clear();
  });
  db.close();
}

export function getStorageEngineLabel(): string {
  return canUseIndexedDB() ? 'IndexedDB (on-device)' : 'LocalStorage (on-device)';
}
