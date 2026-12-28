import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Package,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import type { ScheduledDose } from '../types';
import { useMedTrack } from '../context/MedTrackContext';
import { formatDisplayDate, toLocalDateTimeInput } from '../utils/dates';
import { getInventoryInfo, formatQuantity } from '../utils/inventory';
import { getScheduledDosesForDate } from '../utils/schedule';
import { summarizeDoses } from '../utils/reports';
import { AdherenceRing } from '../components/AdherenceRing';
import { DoseCard } from '../components/DoseCard';
import { DoseActionSheet } from '../components/DoseActionSheet';
import { MedicineFormSheet } from '../components/MedicineFormSheet';

export const DashboardView: React.FC = () => {
  const {
    todayKey,
    nowMs,
    medicines,
    doseLogs,
    settings,
    markDoseTaken,
    markDoseSkipped,
    markDoseSnoozed,
    undoDoseLog,
    logPrnDose,
    saveMedicine,
    setActiveTab,
  } = useMedTrack();

  const [selectedDose, setSelectedDose] = useState<ScheduledDose | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  const todayDoses = useMemo(
    () =>
      getScheduledDosesForDate(
        medicines,
        doseLogs,
        todayKey,
        nowMs,
        settings.missedGraceMinutes
      ),
    [medicines, doseLogs, todayKey, nowMs, settings.missedGraceMinutes]
  );

  const summary = useMemo(() => summarizeDoses(todayDoses), [todayDoses]);

  const lowStockMeds = useMemo(
    () =>
      medicines
        .filter((m) => m.active)
        .map((m) => ({ med: m, inv: getInventoryInfo(m) }))
        .filter((item) => item.inv.needsRefill)
        .sort((a, b) => (a.inv.daysRemaining ?? 999) - (b.inv.daysRemaining ?? 999)),
    [medicines]
  );

  const missedDoses = todayDoses.filter((d) => !d.isPrn && d.status === 'missed');
  const dueOrSnoozedDoses = todayDoses.filter(
    (d) => !d.isPrn && (d.status === 'due' || d.status === 'snoozed')
  );
  const upcomingDoses = todayDoses.filter((d) => !d.isPrn && d.status === 'upcoming');
  const completedDoses = todayDoses.filter((d) => d.status === 'taken' || d.status === 'skipped');
  const prnMeds = medicines.filter((m) => m.active && m.frequency === 'as_needed');
  const hasSampleData = medicines.some((m) => m.isSample);

  const handleQuickTaken = (dose: ScheduledDose) => {
    markDoseTaken(
      dose.id,
      dose.medicine.id,
      dose.dateKey,
      dose.scheduledTime,
      toLocalDateTimeInput(new Date(nowMs))
    );
  };

  const handleQuickSkip = (dose: ScheduledDose) => {
    markDoseSkipped(dose.id, dose.medicine.id, dose.dateKey, dose.scheduledTime);
  };

  return (
    <div className="stack-lg view-enter">
      {/* Today Summary Hero */}
      <section className="hero-card" aria-label="Today's medication summary">
        <div className="hero-top">
          <div>
            <div className="hero-date">{formatDisplayDate(todayKey)}</div>
            <h1 className="hero-headline">
              {summary.totalScheduled === 0
                ? 'No doses scheduled'
                : summary.taken === summary.totalScheduled
                ? 'All doses logged'
                : `${summary.taken} of ${summary.totalScheduled} taken`}
            </h1>
            <p className="hero-caption">
              {summary.totalScheduled === 0
                ? 'Add a medicine to build your daily schedule.'
                : summary.missed > 0
                ? `${summary.missed} missed dose${summary.missed === 1 ? '' : 's'} logged today.`
                : summary.due + summary.snoozed > 0
                ? `${summary.due + summary.snoozed} dose${summary.due + summary.snoozed === 1 ? '' : 's'} ready now.`
                : `${summary.upcoming} upcoming later today.`}
            </p>
          </div>
          <AdherenceRing percent={summary.adherencePercent} size={88} strokeWidth={8} label="Today" />
        </div>

        <div className="kpi-row">
          <div className="kpi-tile">
            <div className="kpi-value">{summary.totalScheduled}</div>
            <div className="kpi-label">Scheduled</div>
          </div>
          <div className="kpi-tile">
            <div className="kpi-value taken">{summary.taken}</div>
            <div className="kpi-label">Taken</div>
          </div>
          <div className="kpi-tile">
            <div className="kpi-value upcoming">{summary.upcoming + summary.due + summary.snoozed}</div>
            <div className="kpi-label">Upcoming</div>
          </div>
          <div className="kpi-tile">
            <div className="kpi-value missed">{summary.missed}</div>
            <div className="kpi-label">Missed</div>
          </div>
        </div>
      </section>

      {hasSampleData && (
        <div className="banner banner-info">
          <ShieldCheck size={17} style={{ flexShrink: 0, marginTop: 2 }} />
          <div className="banner-content">
            <strong style={{ color: 'var(--text-primary)' }}>Sample demo data active.</strong>{' '}
            These medicines are for testing only. You can clear them anytime in Settings.
          </div>
        </div>
      )}

      {/* Low Stock Alerts */}
      {lowStockMeds.length > 0 && (
        <section aria-label="Low-stock medicine alerts">
          <div className="section-header">
            <h2 className="section-title">Low-Stock Alerts</h2>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ color: 'var(--accent-turquoise)', padding: '0 6px' }}
              onClick={() => setActiveTab('inventory')}
            >
              Manage Stock <ArrowRight size={14} />
            </button>
          </div>
          <div className="stack-sm">
            {lowStockMeds.map(({ med, inv }) => (
              <button
                key={med.id}
                type="button"
                className="banner banner-warning"
                style={{ width: '100%', textAlign: 'left', background: 'rgba(251, 191, 36, 0.1)' }}
                onClick={() => setActiveTab('inventory')}
              >
                <Package size={18} style={{ flexShrink: 0, marginTop: 1 }} />
                <div className="banner-content">
                  <div className="banner-title">
                    {med.name} — {inv.level === 'out' ? 'Out of stock' : formatQuantity(inv.quantity, inv.unit)} left
                  </div>
                  <span>
                    {inv.daysRemaining === null
                      ? `Below alert threshold (${med.lowStockThreshold} ${inv.unit}).`
                      : `Estimated ~${inv.daysRemaining} day${inv.daysRemaining === 1 ? '' : 's'} remaining.`}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Empty Workspace Prompt */}
      {medicines.length === 0 && (
        <div className="empty-state">
          <CheckCircle2 size={36} color="var(--accent-turquoise)" />
          <h3>Ready for your schedule</h3>
          <p>Everything stays strictly on this device in private local storage.</p>
          <button type="button" className="btn btn-primary" onClick={() => setAddOpen(true)}>
            <Plus size={18} /> Add Your First Medicine
          </button>
        </div>
      )}

      {/* Due / Snoozed */}
      {dueOrSnoozedDoses.length > 0 && (
        <section aria-label="Due and snoozed doses">
          <div className="section-header">
            <h2 className="section-title">Due Now</h2>
            <span className="section-count">{dueOrSnoozedDoses.length}</span>
          </div>
          <div className="dose-list">
            {dueOrSnoozedDoses.map((dose) => (
              <DoseCard
                key={dose.id}
                dose={dose}
                use24Hour={settings.use24HourTime}
                onQuickTaken={handleQuickTaken}
                onQuickSkip={handleQuickSkip}
                onOpenActions={setSelectedDose}
                onUndo={(d) => undoDoseLog(d.id)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Missed Doses */}
      {missedDoses.length > 0 && (
        <section aria-label="Missed doses">
          <div className="section-header">
            <h2 className="section-title" style={{ color: 'var(--status-missed)' }}>
              <span className="flex-row" style={{ gap: 6 }}>
                <AlertTriangle size={14} /> Missed Doses
              </span>
            </h2>
            <span className="section-count">{missedDoses.length}</span>
          </div>
          <div className="dose-list">
            {missedDoses.map((dose) => (
              <DoseCard
                key={dose.id}
                dose={dose}
                use24Hour={settings.use24HourTime}
                onQuickTaken={handleQuickTaken}
                onQuickSkip={handleQuickSkip}
                onOpenActions={setSelectedDose}
                onUndo={(d) => undoDoseLog(d.id)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Upcoming Doses */}
      {upcomingDoses.length > 0 && (
        <section aria-label="Upcoming medicines">
          <div className="section-header">
            <h2 className="section-title">Upcoming Today</h2>
            <span className="section-count">{upcomingDoses.length}</span>
          </div>
          <div className="dose-list">
            {upcomingDoses.map((dose) => (
              <DoseCard
                key={dose.id}
                dose={dose}
                use24Hour={settings.use24HourTime}
                onQuickTaken={handleQuickTaken}
                onQuickSkip={handleQuickSkip}
                onOpenActions={setSelectedDose}
                onUndo={(d) => undoDoseLog(d.id)}
              />
            ))}
          </div>
        </section>
      )}

      {/* As Needed (PRN) Quick Actions */}
      {prnMeds.length > 0 && (
        <section aria-label="As-needed medicines">
          <div className="section-header">
            <h2 className="section-title">As Needed (PRN)</h2>
            <span className="section-count">{prnMeds.length}</span>
          </div>
          <div className="stack-sm">
            {prnMeds.map((med) => (
              <div key={med.id} className="card card-compact flex-between">
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>{med.name}</div>
                  <div className="tiny muted">
                    {med.strength} · {med.dosageLabel} · {formatQuantity(med.stockQuantity, med.stockUnit)} left
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => logPrnDose(med.id)}
                >
                  Log Dose
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Completed */}
      {completedDoses.length > 0 && (
        <section aria-label="Completed doses">
          <div className="section-header">
            <h2 className="section-title">Completed Today</h2>
            <span className="section-count">{completedDoses.length}</span>
          </div>
          <div className="dose-list">
            {completedDoses.map((dose) => (
              <DoseCard
                key={dose.id}
                dose={dose}
                use24Hour={settings.use24HourTime}
                onQuickTaken={handleQuickTaken}
                onQuickSkip={handleQuickSkip}
                onOpenActions={setSelectedDose}
                onUndo={(d) => undoDoseLog(d.id)}
              />
            ))}
          </div>
        </section>
      )}

      <DoseActionSheet
        dose={selectedDose}
        defaultSnoozeMinutes={settings.defaultSnoozeMinutes}
        use24Hour={settings.use24HourTime}
        onClose={() => setSelectedDose(null)}
        onSaveTaken={(actualTime, note) => {
          if (!selectedDose) return;
          markDoseTaken(
            selectedDose.id,
            selectedDose.medicine.id,
            selectedDose.dateKey,
            selectedDose.scheduledTime,
            actualTime,
            note
          );
        }}
        onSaveSkipped={(note) => {
          if (!selectedDose) return;
          markDoseSkipped(
            selectedDose.id,
            selectedDose.medicine.id,
            selectedDose.dateKey,
            selectedDose.scheduledTime,
            note
          );
        }}
        onSaveSnoozed={(minutes) => {
          if (!selectedDose) return;
          markDoseSnoozed(
            selectedDose.id,
            selectedDose.medicine.id,
            selectedDose.dateKey,
            selectedDose.scheduledTime,
            minutes
          );
        }}
        onUndo={() => {
          if (!selectedDose) return;
          undoDoseLog(selectedDose.id);
        }}
      />

      <MedicineFormSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onSave={(med) => saveMedicine(med)}
      />
    </div>
  );
};
