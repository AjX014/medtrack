import React, { useRef, useState } from 'react';
import {
  Bell,
  Database,
  Download,
  Info,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import type { BackupPayload } from '../types';
import { useMedTrack } from '../context/MedTrackContext';
import { getStorageEngineLabel } from '../data/db';
import {
  createBackupPayload,
  downloadBackupJson,
  validateBackupJson,
} from '../utils/backup';
import {
  getNotificationPermissionState,
  requestNotificationPermission,
  showAppNotification,
} from '../utils/notifications';
import { ConfirmDialog } from '../components/ConfirmDialog';

export const SettingsView: React.FC = () => {
  const {
    medicines,
    doseLogs,
    stockAdjustments,
    settings,
    updateSettings,
    loadSampleData,
    restoreBackup,
    wipeAllData,
    pushToast,
    canInstallPwa,
    promptPwaInstall,
  } = useMedTrack();

  const [permState, setPermState] = useState(() => getNotificationPermissionState());
  const [pendingRestore, setPendingRestore] = useState<BackupPayload | null>(null);
  const [wipeOpen, setWipeOpen] = useState(false);
  const [sampleOpen, setSampleOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleRequestPerm = async () => {
    const next = await requestNotificationPermission();
    setPermState(next);
    if (next === 'granted') {
      updateSettings({ notificationsEnabled: true });
      pushToast('Notification permission granted.', 'success');
    } else if (next === 'denied') {
      updateSettings({ notificationsEnabled: false });
      pushToast('Permission denied. Update it in browser site settings.', 'warning');
    } else if (next === 'unsupported') {
      pushToast('Notifications are not supported in this browser.', 'warning');
    }
  };

  const handleTestNotification = async () => {
    if (permState !== 'granted') {
      const next = await requestNotificationPermission();
      setPermState(next);
      if (next !== 'granted') {
        pushToast('Grant notification permission first to test reminders.', 'warning');
        return;
      }
    }
    const ok = await showAppNotification({
      title: 'MEDTRACK Test Reminder',
      body: 'Foreground & service-worker notification test succeeded on this browser.',
      tag: 'medtrack-test',
    });
    if (ok) {
      pushToast('Test notification sent.', 'success');
    } else {
      pushToast('Could not display notification in this environment.', 'warning');
    }
  };

  const handleExportBackup = () => {
    const payload = createBackupPayload(medicines, doseLogs, stockAdjustments, settings);
    downloadBackupJson(payload);
    pushToast('JSON backup downloaded.', 'success');
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = validateBackupJson(String(reader.result || ''));
      if (!result.ok) {
        pushToast(result.error, 'error');
        return;
      }
      setPendingRestore(result.payload);
    };
    reader.readAsText(file);
  };

  const permBadge =
    permState === 'granted'
      ? { text: 'Allowed', cls: 'chip-taken' }
      : permState === 'denied'
      ? { text: 'Blocked', cls: 'chip-missed' }
      : permState === 'unsupported'
      ? { text: 'Unsupported', cls: 'chip-skipped' }
      : { text: 'Not requested', cls: 'chip-warning' };

  return (
    <div className="stack-lg view-enter">
      <div>
        <h1 className="page-title">Settings & Privacy</h1>
        <p className="page-subtitle">Notifications, backups, Android install, and safety</p>
      </div>

      {/* Notifications */}
      <section className="card stack-md" aria-label="Notification settings">
        <div className="flex-between">
          <div className="flex-row">
            <Bell size={18} color="var(--accent-turquoise)" />
            <h2 className="med-name">Reminders & Notifications</h2>
          </div>
          <span className={`chip ${permBadge.cls}`}>{permBadge.text}</span>
        </div>

        <div className="banner banner-info">
          <Info size={17} style={{ flexShrink: 0, marginTop: 2 }} />
          <div className="banner-content">
            <div className="banner-title">Honest Android limitation</div>
            This app implements foreground reminders and Web Notification / Service Worker test alerts. On Android Chrome, <strong>background notifications when the browser is fully closed or sleeping are not guaranteed</strong> without a server-backed Web Push service and testing on your target Android device.
          </div>
        </div>

        <div className="toggle-row">
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Enable Foreground Reminders</div>
            <div className="tiny muted">Triggers browser alerts while MEDTRACK is open.</div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.notificationsEnabled}
            aria-label="Enable foreground reminders"
            className={`toggle-btn ${settings.notificationsEnabled ? 'on' : ''}`}
            onClick={() => {
              if (!settings.notificationsEnabled && permState !== 'granted') {
                handleRequestPerm();
              } else {
                updateSettings({ notificationsEnabled: !settings.notificationsEnabled });
              }
            }}
          >
            <span className="toggle-thumb" />
          </button>
        </div>

        <div className="form-row-2">
          <div className="field">
            <label className="field-label" htmlFor="set-grace">
              Missed Grace (min)
            </label>
            <select
              id="set-grace"
              className="select"
              value={settings.missedGraceMinutes}
              onChange={(e) => updateSettings({ missedGraceMinutes: Number(e.target.value) })}
            >
              <option value={30}>30 minutes</option>
              <option value={60}>60 minutes</option>
              <option value={90}>90 minutes</option>
              <option value={120}>2 hours</option>
            </select>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="set-snooze">
              Default Snooze
            </label>
            <select
              id="set-snooze"
              className="select"
              value={settings.defaultSnoozeMinutes}
              onChange={(e) => updateSettings({ defaultSnoozeMinutes: Number(e.target.value) })}
            >
              <option value={15}>15 minutes</option>
              <option value={30}>30 minutes</option>
              <option value={60}>60 minutes</option>
            </select>
          </div>
        </div>

        <div className="form-row-2">
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleRequestPerm}>
            Request Permission
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleTestNotification}>
            Send Test Alert
          </button>
        </div>

        <p className="tiny muted" style={{ margin: 0 }}>
          Android requirements: HTTPS connection (or localhost during testing), allow notifications in Android App Info → Chrome → Notifications, and check battery optimization settings.
        </p>
      </section>

      {/* Preferences */}
      <section className="card stack-sm" aria-label="App preferences">
        <h2 className="med-name">Preferences</h2>
        <div className="toggle-row">
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Auto-deduct Stock on Taken</div>
            <div className="tiny muted">Subtracts dosage units when marking a dose taken.</div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.autoDeductStock}
            aria-label="Auto-deduct stock on taken"
            className={`toggle-btn ${settings.autoDeductStock ? 'on' : ''}`}
            onClick={() => updateSettings({ autoDeductStock: !settings.autoDeductStock })}
          >
            <span className="toggle-thumb" />
          </button>
        </div>
        <div className="divider" style={{ margin: 0 }} />
        <div className="toggle-row">
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Use 24-Hour Time</div>
            <div className="tiny muted">Display times as 14:00 instead of 2:00 PM.</div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.use24HourTime}
            aria-label="Use 24-hour time"
            className={`toggle-btn ${settings.use24HourTime ? 'on' : ''}`}
            onClick={() => updateSettings({ use24HourTime: !settings.use24HourTime })}
          >
            <span className="toggle-thumb" />
          </button>
        </div>
      </section>

      {/* Backup & Restore */}
      <section className="card stack-md" aria-label="Backup and restore">
        <div className="flex-row">
          <Database size={18} color="var(--accent-sky)" />
          <h2 className="med-name">Local Backup & Restore</h2>
        </div>
        <p className="tiny muted" style={{ margin: 0 }}>
          Storage engine: <strong style={{ color: 'var(--text-secondary)' }}>{getStorageEngineLabel()}</strong>
          <br />
          {medicines.length} medicines · {doseLogs.length} dose logs · {stockAdjustments.length} stock events
        </p>

        <div className="form-row-2">
          <button type="button" id="btn-export-backup" className="btn btn-secondary btn-sm" onClick={handleExportBackup}>
            <Download size={15} /> Export JSON
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={15} /> Restore JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={handleFileSelected}
          />
        </div>

        <div className="form-row-2">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSampleOpen(true)}>
            Load Sample Data
          </button>
          <button type="button" className="btn btn-danger btn-sm" onClick={() => setWipeOpen(true)}>
            <Trash2 size={14} /> Erase All Data
          </button>
        </div>
      </section>

      {/* Android PWA Install */}
      <section className="card stack-sm" aria-label="Install on Android">
        <div className="flex-row">
          <Smartphone size={18} color="var(--accent-turquoise)" />
          <h2 className="med-name">Install on Android</h2>
        </div>
        {canInstallPwa && (
          <button type="button" className="btn btn-primary btn-block" onClick={() => promptPwaInstall()}>
            <Download size={16} /> Install MEDTRACK App
          </button>
        )}
        <ol className="small secondary" style={{ margin: '6px 0 0', paddingLeft: 18, lineHeight: 1.65 }}>
          <li>Open MEDTRACK in Google Chrome on Android over HTTPS.</li>
          <li>Tap the three-dot menu (⋮) in the top-right corner.</li>
          <li>Select <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
          <li>Launch from your home screen in standalone full-screen mode.</li>
        </ol>
      </section>

      {/* Privacy & Medical Safety Notice */}
      <section className="card stack-sm" aria-label="Privacy and safety notice">
        <div className="flex-row">
          <ShieldCheck size={18} color="var(--accent-turquoise)" />
          <h2 className="med-name">Privacy & Safety Notice</h2>
        </div>
        <ul className="small secondary" style={{ margin: '4px 0 0', paddingLeft: 18, lineHeight: 1.6 }}>
          <li><strong>Local-first privacy:</strong> All medication schedules, dose history, and inventory records remain strictly on this device. Nothing is uploaded or shared.</li>
          <li><strong>No medical advice:</strong> MEDTRACK is a personal logging tool only. It never changes dosages or recommends medical treatments.</li>
          <li><strong>Missed doses:</strong> MEDTRACK never advises taking a missed dose or doubling up. Always follow your prescription or ask a qualified clinician/pharmacist.</li>
          <li><strong>Sample data:</strong> Any built-in medicines marked <span style={{ whiteSpace: 'nowrap' }}>“(Sample)”</span> exist solely for development testing.</li>
        </ul>
      </section>

      {/* Restore Mode Dialog */}
      {pendingRestore && (
        <div className="dialog-backdrop" role="dialog" aria-modal="true">
          <div className="dialog-card stack-md">
            <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800 }}>Restore Backup</h2>
            <p className="small secondary" style={{ margin: 0 }}>
              Found <strong>{pendingRestore.data.medicines.length}</strong> medicines and{' '}
              <strong>{pendingRestore.data.doseLogs.length}</strong> dose logs from{' '}
              {pendingRestore.exportedAt.slice(0, 10)}.
            </p>
            <div className="stack-sm">
              <button
                type="button"
                className="btn btn-primary btn-block"
                onClick={() => {
                  restoreBackup(pendingRestore, 'replace');
                  setPendingRestore(null);
                }}
              >
                Replace All Local Data
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-block"
                onClick={() => {
                  restoreBackup(pendingRestore, 'merge');
                  setPendingRestore(null);
                }}
              >
                Merge with Existing Data
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-block"
                onClick={() => setPendingRestore(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={sampleOpen}
        title="Load development sample data?"
        description="This replaces current records on this device with clearly labeled sample medicines and 12 days of demo history for testing."
        confirmLabel="Load Sample Data"
        onCancel={() => setSampleOpen(false)}
        onConfirm={() => {
          loadSampleData();
          setSampleOpen(false);
        }}
      />

      <ConfirmDialog
        open={wipeOpen}
        title="Erase all local data?"
        description="This permanently deletes all medicines, dose logs, stock history, and settings from this browser. Export a JSON backup first if you want to keep a copy."
        confirmLabel="Erase Everything"
        danger
        onCancel={() => setWipeOpen(false)}
        onConfirm={async () => {
          await wipeAllData();
          setWipeOpen(false);
        }}
      />
    </div>
  );
};
