import React from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  RotateCcw,
  SkipForward,
  Timer,
} from 'lucide-react';
import type { ScheduledDose } from '../types';
import { formatActualTimestamp, formatTime } from '../utils/dates';
import { FormIcon } from './FormIcon';

interface DoseCardProps {
  dose: ScheduledDose;
  use24Hour: boolean;
  onQuickTaken: (dose: ScheduledDose) => void;
  onQuickSkip: (dose: ScheduledDose) => void;
  onOpenActions: (dose: ScheduledDose) => void;
  onUndo: (dose: ScheduledDose) => void;
}

const STATUS_META: Record<
  ScheduledDose['status'],
  { label: string; chipClass: string }
> = {
  taken: { label: 'Taken', chipClass: 'chip-taken' },
  missed: { label: 'Missed', chipClass: 'chip-missed' },
  skipped: { label: 'Skipped', chipClass: 'chip-skipped' },
  snoozed: { label: 'Snoozed', chipClass: 'chip-warning' },
  due: { label: 'Due now', chipClass: 'chip-upcoming' },
  upcoming: { label: 'Upcoming', chipClass: 'chip-neutral' },
};

export const DoseCard: React.FC<DoseCardProps> = ({
  dose,
  use24Hour,
  onQuickTaken,
  onQuickSkip,
  onOpenActions,
  onUndo,
}) => {
  const { medicine, status, log, scheduledTime, isPrn } = dose;
  const meta = STATUS_META[status];
  const isCompleted = status === 'taken' || status === 'skipped';

  return (
    <article className="dose-card" aria-label={`${medicine.name} ${scheduledTime}`}>
      <div className="dose-card-top">
        <div
          className="med-icon-box"
          style={{
            background: `${medicine.color}1c`,
            borderColor: `${medicine.color}40`,
          }}
        >
          <FormIcon form={medicine.form} size={21} color={medicine.color} />
        </div>

        <div className="dose-card-info">
          <div className="dose-card-title-row">
            <h3 className="med-name">{medicine.name}</h3>
            <span className={`chip ${meta.chipClass}`}>
              {isPrn ? 'PRN · Taken' : meta.label}
            </span>
          </div>

          <p className="med-meta">
            {medicine.strength} · {medicine.dosageLabel}
          </p>

          <div className="dose-time-row">
            <span className="flex-row mono" style={{ gap: 4 }}>
              <Clock size={13} aria-hidden="true" />
              {formatTime(scheduledTime, use24Hour)}
            </span>

            {status === 'taken' && log?.actualTime && (
              <span style={{ color: 'var(--status-taken)' }}>
                Taken at {formatActualTimestamp(log.actualTime, use24Hour)}
              </span>
            )}

            {status === 'snoozed' && log?.snoozedUntil && (
              <span style={{ color: 'var(--status-warning)' }}>
                Until {formatActualTimestamp(log.snoozedUntil, use24Hour)}
              </span>
            )}
          </div>

          {medicine.instructions && (
            <p className="med-instructions">{medicine.instructions}</p>
          )}
          {log?.note && (
            <p className="med-instructions" style={{ color: 'var(--text-secondary)' }}>
              Note: {log.note}
            </p>
          )}
        </div>
      </div>

      {status === 'missed' && (
        <div className="missed-safety-note" role="note">
          <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 1 }} aria-hidden="true" />
          <span>
            Missed dose logged. MEDTRACK does not recommend taking or doubling a missed dose—follow your prescription guide or ask your pharmacist or doctor.
          </span>
        </div>
      )}

      {!isCompleted ? (
        <div className="dose-actions">
          <button
            type="button"
            id={`btn-take-${dose.id.replace(/[^a-zA-Z0-9_-]/g, '-')}`}
            className="btn btn-taken btn-sm"
            onClick={() => onQuickTaken(dose)}
          >
            <Check size={16} />
            Mark Taken
          </button>
          <button
            type="button"
            className="btn btn-skip btn-sm"
            onClick={() => onQuickSkip(dose)}
          >
            <SkipForward size={15} />
            Skip
          </button>
          <button
            type="button"
            className="btn btn-snooze btn-sm"
            onClick={() => onOpenActions(dose)}
          >
            <Timer size={15} />
            {status === 'snoozed' ? 'Edit' : 'Snooze'}
          </button>
        </div>
      ) : (
        <div className="dose-actions-compact">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onOpenActions(dose)}
          >
            Edit Time / Note
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onUndo(dose)}
          >
            <RotateCcw size={14} />
            Undo
          </button>
        </div>
      )}
    </article>
  );
};
