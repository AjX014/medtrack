import React, { useEffect, useState } from 'react';
import { AlertTriangle, Check, RotateCcw, SkipForward, Timer, X } from 'lucide-react';
import type { ScheduledDose } from '../types';
import { formatTime, toLocalDateTimeInput } from '../utils/dates';

interface DoseActionSheetProps {
  dose: ScheduledDose | null;
  defaultSnoozeMinutes: number;
  use24Hour: boolean;
  onClose: () => void;
  onSaveTaken: (actualTime: string, note: string) => void;
  onSaveSkipped: (note: string) => void;
  onSaveSnoozed: (minutes: number) => void;
  onUndo: () => void;
}

const SNOOZE_PRESETS = [15, 30, 60, 120];

export const DoseActionSheet: React.FC<DoseActionSheetProps> = ({
  dose,
  defaultSnoozeMinutes,
  use24Hour,
  onClose,
  onSaveTaken,
  onSaveSkipped,
  onSaveSnoozed,
  onUndo,
}) => {
  const [actualTime, setActualTime] = useState('');
  const [note, setNote] = useState('');
  const [snoozeMinutes, setSnoozeMinutes] = useState(defaultSnoozeMinutes);

  useEffect(() => {
    if (!dose) return;
    setActualTime(dose.log?.actualTime || toLocalDateTimeInput(new Date()));
    setNote(dose.log?.note || '');
    setSnoozeMinutes(dose.log?.snoozeMinutes || defaultSnoozeMinutes);
  }, [dose, defaultSnoozeMinutes]);

  if (!dose) return null;

  return (
    <div
      className="sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dose-action-sheet-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sheet-panel">
        <div className="sheet-handle" />
        <div className="sheet-header">
          <div>
            <h2 id="dose-action-sheet-title" className="sheet-title">
              {dose.medicine.name}
            </h2>
            <p className="tiny muted" style={{ margin: '2px 0 0' }}>
              {dose.medicine.strength} · {dose.medicine.dosageLabel} · Scheduled {formatTime(dose.scheduledTime, use24Hour)}
            </p>
          </div>
          <button type="button" className="btn-icon" aria-label="Close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="sheet-body stack-md">
          {dose.status === 'missed' && (
            <div className="banner banner-danger">
              <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
              <div className="banner-content">
                <div className="banner-title">No automatic catch-up advice</div>
                Only record this dose as taken if you actually took it per your prescribed instructions. Consult a pharmacist or healthcare provider if unsure.
              </div>
            </div>
          )}

          <div className="field">
            <label className="field-label" htmlFor="dose-actual-time">
              Actual Time Taken
            </label>
            <input
              id="dose-actual-time"
              type="datetime-local"
              className="input mono"
              value={actualTime}
              onChange={(e) => setActualTime(e.target.value)}
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="dose-note">
              Optional Note (reason skipped, symptoms, etc.)
            </label>
            <textarea
              id="dose-note"
              className="textarea"
              placeholder="e.g., Taken with dinner"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <div className="stack-sm">
            <span className="field-label">Snooze Reminder (minutes)</span>
            <div className="flex-row flex-wrap">
              {SNOOZE_PRESETS.map((min) => (
                <button
                  key={min}
                  type="button"
                  className={`chip-btn ${snoozeMinutes === min ? 'active' : ''}`}
                  onClick={() => setSnoozeMinutes(min)}
                >
                  {min >= 60 ? `${min / 60}h` : `${min}m`}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn btn-snooze btn-block"
              onClick={() => {
                onSaveSnoozed(snoozeMinutes);
                onClose();
              }}
            >
              <Timer size={16} />
              Snooze for {snoozeMinutes} min
            </button>
          </div>

          <div className="divider" />

          <div className="form-row-2">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                onSaveTaken(actualTime, note);
                onClose();
              }}
            >
              <Check size={16} />
              Save as Taken
            </button>
            <button
              type="button"
              className="btn btn-skip"
              onClick={() => {
                onSaveSkipped(note);
                onClose();
              }}
            >
              <SkipForward size={16} />
              Mark Skipped
            </button>
          </div>

          {dose.log && (
            <button
              type="button"
              className="btn btn-ghost btn-block"
              onClick={() => {
                onUndo();
                onClose();
              }}
            >
              <RotateCcw size={15} />
              Clear Dose Log Entry
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
