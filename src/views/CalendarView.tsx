import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Download } from 'lucide-react';
import type { ScheduledDose } from '../types';
import { useMedTrack } from '../context/MedTrackContext';
import {
  addDays,
  formatDisplayDate,
  formatMonthLabel,
  formatShortDate,
  getWeekDateKeys,
  getWeekdayShort,
  shiftMonth,
  toLocalDateTimeInput,
  toMonthKey,
} from '../utils/dates';
import { buildMonthlyReport, buildPeriodReport, summarizeDoses } from '../utils/reports';
import { getScheduledDosesForDate } from '../utils/schedule';
import { buildDosesCsv, triggerFileDownload } from '../utils/csv';
import { AdherenceRing } from '../components/AdherenceRing';
import { BarChart } from '../components/BarChart';
import { DoseCard } from '../components/DoseCard';
import { DoseActionSheet } from '../components/DoseActionSheet';

export const CalendarView: React.FC = () => {
  const {
    todayKey,
    nowMs,
    medicines,
    doseLogs,
    settings,
    selectedCalendarDate,
    setSelectedCalendarDate,
    markDoseTaken,
    markDoseSkipped,
    markDoseSnoozed,
    undoDoseLog,
    pushToast,
  } = useMedTrack();

  const [mode, setMode] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [monthKey, setMonthKey] = useState(() => toMonthKey(todayKey));
  const [selectedDose, setSelectedDose] = useState<ScheduledDose | null>(null);

  const dayDoses = useMemo(
    () =>
      getScheduledDosesForDate(
        medicines,
        doseLogs,
        selectedCalendarDate,
        nowMs,
        settings.missedGraceMinutes
      ),
    [medicines, doseLogs, selectedCalendarDate, nowMs, settings.missedGraceMinutes]
  );

  const daySummary = useMemo(() => summarizeDoses(dayDoses), [dayDoses]);

  const weekKeys = useMemo(() => getWeekDateKeys(selectedCalendarDate, 1), [selectedCalendarDate]);
  const weekReport = useMemo(
    () => buildPeriodReport(medicines, doseLogs, weekKeys, nowMs, settings.missedGraceMinutes),
    [medicines, doseLogs, weekKeys, nowMs, settings.missedGraceMinutes]
  );

  const monthlyReport = useMemo(
    () => buildMonthlyReport(medicines, doseLogs, monthKey, nowMs, settings.missedGraceMinutes),
    [medicines, doseLogs, monthKey, nowMs, settings.missedGraceMinutes]
  );

  const exportCsv = (doses: ScheduledDose[], label: string) => {
    const csv = buildDosesCsv(doses);
    triggerFileDownload(csv, `medtrack-report-${label}.csv`, 'text/csv;charset=utf-8');
    pushToast(`Exported ${label} CSV report.`, 'success');
  };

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
      <div className="page-heading">
        <div>
          <h1 className="page-title">Calendar & Reports</h1>
          <p className="page-subtitle">Adherence history & CSV exports</p>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => {
            setSelectedCalendarDate(todayKey);
            setMonthKey(toMonthKey(todayKey));
          }}
        >
          Today
        </button>
      </div>

      <div className="segmented" role="tablist" aria-label="Calendar view mode">
        <button
          type="button"
          id="tab-cal-daily"
          className={mode === 'daily' ? 'active' : ''}
          onClick={() => setMode('daily')}
        >
          Daily
        </button>
        <button
          type="button"
          id="tab-cal-weekly"
          className={mode === 'weekly' ? 'active' : ''}
          onClick={() => setMode('weekly')}
        >
          Weekly
        </button>
        <button
          type="button"
          id="tab-cal-monthly"
          className={mode === 'monthly' ? 'active' : ''}
          onClick={() => setMode('monthly')}
        >
          Monthly
        </button>
      </div>

      {/* DAILY VIEW */}
      {mode === 'daily' && (
        <div className="stack-md">
          <div className="card card-compact calendar-nav">
            <button
              type="button"
              className="btn-icon"
              aria-label="Previous day"
              onClick={() => setSelectedCalendarDate(addDays(selectedCalendarDate, -1))}
            >
              <ChevronLeft size={18} />
            </button>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontWeight: 800, fontSize: '0.96rem' }}>
                {formatDisplayDate(selectedCalendarDate, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
              </div>
              <div className="tiny muted">
                {daySummary.taken} taken · {daySummary.missed} missed · {daySummary.skipped} skipped
              </div>
            </div>
            <button
              type="button"
              className="btn-icon"
              aria-label="Next day"
              onClick={() => setSelectedCalendarDate(addDays(selectedCalendarDate, 1))}
            >
              <ChevronRight size={18} />
            </button>
          </div>

          <div className="card flex-between">
            <div>
              <div className="small secondary">Day Adherence</div>
              <div style={{ fontSize: '1.18rem', fontWeight: 800, marginTop: 2 }}>
                {daySummary.taken} / {daySummary.elapsedScheduled} elapsed doses
              </div>
              <div className="tiny muted" style={{ marginTop: 3 }}>
                Future unelapsed doses are excluded from adherence %.
              </div>
            </div>
            <AdherenceRing percent={daySummary.adherencePercent} size={78} strokeWidth={7} label="Day" />
          </div>

          <div className="flex-between">
            <h2 className="section-title">Scheduled Doses</h2>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => exportCsv(dayDoses, selectedCalendarDate)}
            >
              <Download size={14} /> Export Day
            </button>
          </div>

          {dayDoses.length === 0 ? (
            <div className="empty-state">
              <CalendarDays size={30} color="var(--text-muted)" />
              <h3>No doses on this date</h3>
              <p>Try another day or check your medicine start/end dates.</p>
            </div>
          ) : (
            <div className="dose-list">
              {dayDoses.map((d) => (
                <DoseCard
                  key={d.id}
                  dose={d}
                  use24Hour={settings.use24HourTime}
                  onQuickTaken={handleQuickTaken}
                  onQuickSkip={handleQuickSkip}
                  onOpenActions={setSelectedDose}
                  onUndo={(dose) => undoDoseLog(dose.id)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* WEEKLY VIEW */}
      {mode === 'weekly' && (
        <div className="stack-md">
          <div className="card card-compact calendar-nav">
            <button
              type="button"
              className="btn-icon"
              aria-label="Previous week"
              onClick={() => setSelectedCalendarDate(addDays(selectedCalendarDate, -7))}
            >
              <ChevronLeft size={18} />
            </button>
            <div style={{ textAlign: 'center', fontWeight: 800, fontSize: '0.94rem' }}>
              {formatShortDate(weekKeys[0])} – {formatShortDate(weekKeys[6])}
            </div>
            <button
              type="button"
              className="btn-icon"
              aria-label="Next week"
              onClick={() => setSelectedCalendarDate(addDays(selectedCalendarDate, 7))}
            >
              <ChevronRight size={18} />
            </button>
          </div>

          <div className="week-strip" role="listbox" aria-label="Days in week">
            {weekReport.dailyRows.map((row) => {
              const isSelected = row.dateKey === selectedCalendarDate;
              const isToday = row.dateKey === todayKey;
              return (
                <button
                  key={row.dateKey}
                  type="button"
                  className={`week-day-btn ${isSelected ? 'selected' : ''} ${isToday ? 'is-today' : ''}`}
                  aria-selected={isSelected}
                  onClick={() => setSelectedCalendarDate(row.dateKey)}
                >
                  <span className="week-day-name">{getWeekdayShort(row.dateKey).slice(0, 3)}</span>
                  <span className="week-day-num">{row.dateKey.slice(8, 10).replace(/^0/, '')}</span>
                  <span className="status-dots" aria-hidden="true">
                    {row.taken > 0 && <span className="status-dot dot-taken" />}
                    {row.missed > 0 && <span className="status-dot dot-missed" />}
                    {row.skipped > 0 && <span className="status-dot dot-skipped" />}
                    {row.upcoming > 0 && row.taken === 0 && row.missed === 0 && (
                      <span className="status-dot dot-upcoming" />
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="card stack-sm">
            <div className="flex-between">
              <div>
                <h2 className="section-title">Weekly Adherence</h2>
                <p className="tiny muted" style={{ margin: '2px 0 0' }}>
                  {weekReport.summary.taken} taken · {weekReport.summary.missed} missed ·{' '}
                  {weekReport.summary.skipped} skipped
                </p>
              </div>
              <AdherenceRing
                percent={weekReport.summary.adherencePercent}
                size={68}
                strokeWidth={7}
                label="Week"
              />
            </div>
            <BarChart rows={weekReport.dailyRows} height={138} maxLabels={7} />
          </div>

          <div className="flex-between">
            <h2 className="section-title">
              {formatDisplayDate(selectedCalendarDate, { weekday: 'short', month: 'short', day: 'numeric' })}
            </h2>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => exportCsv(weekReport.allDoses, `week-${weekKeys[0]}`)}
            >
              <Download size={14} /> Week CSV
            </button>
          </div>

          {dayDoses.length === 0 ? (
            <div className="empty-state">
              <p style={{ margin: 0 }}>No doses scheduled on this day.</p>
            </div>
          ) : (
            <div className="dose-list">
              {dayDoses.map((d) => (
                <DoseCard
                  key={d.id}
                  dose={d}
                  use24Hour={settings.use24HourTime}
                  onQuickTaken={handleQuickTaken}
                  onQuickSkip={handleQuickSkip}
                  onOpenActions={setSelectedDose}
                  onUndo={(dose) => undoDoseLog(dose.id)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* MONTHLY REPORT */}
      {mode === 'monthly' && (
        <div className="stack-md">
          <div className="card card-compact calendar-nav">
            <button
              type="button"
              className="btn-icon"
              aria-label="Previous month"
              onClick={() => setMonthKey(shiftMonth(monthKey, -1))}
            >
              <ChevronLeft size={18} />
            </button>
            <div style={{ textAlign: 'center', fontWeight: 800, fontSize: '0.98rem' }}>
              {formatMonthLabel(monthKey)}
            </div>
            <button
              type="button"
              className="btn-icon"
              aria-label="Next month"
              onClick={() => setMonthKey(shiftMonth(monthKey, 1))}
            >
              <ChevronRight size={18} />
            </button>
          </div>

          <div className="hero-card">
            <div className="hero-top">
              <div>
                <div className="hero-date">Monthly Adherence Report</div>
                <h2 className="hero-headline" style={{ fontSize: '1.3rem' }}>
                  {monthlyReport.summary.adherencePercent === null
                    ? 'No elapsed doses'
                    : `${monthlyReport.summary.adherencePercent}% adherence`}
                </h2>
                <p className="hero-caption">
                  Based on {monthlyReport.summary.elapsedScheduled} elapsed scheduled doses
                  {monthlyReport.summary.prnTaken > 0 ? ` (+${monthlyReport.summary.prnTaken} PRN)` : ''}.
                </p>
              </div>
              <AdherenceRing
                percent={monthlyReport.summary.adherencePercent}
                size={84}
                strokeWidth={8}
                label="Month"
              />
            </div>

            <div className="kpi-row">
              <div className="kpi-tile">
                <div className="kpi-value taken">{monthlyReport.summary.taken}</div>
                <div className="kpi-label">Taken</div>
              </div>
              <div className="kpi-tile">
                <div className="kpi-value missed">{monthlyReport.summary.missed}</div>
                <div className="kpi-label">Missed</div>
              </div>
              <div className="kpi-tile">
                <div className="kpi-value">{monthlyReport.summary.skipped}</div>
                <div className="kpi-label">Skipped</div>
              </div>
              <div className="kpi-tile">
                <div className="kpi-value upcoming">{monthlyReport.summary.upcoming}</div>
                <div className="kpi-label">Upcoming</div>
              </div>
            </div>
          </div>

          <div className="card stack-sm">
            <h2 className="section-title">Taken vs. Missed by Day</h2>
            <BarChart rows={monthlyReport.dailyRows} height={152} maxLabels={8} />
          </div>

          {monthlyReport.byMedicine.length > 0 && (
            <div className="card stack-sm">
              <h2 className="section-title">Per-Medicine Breakdown</h2>
              {monthlyReport.byMedicine.map((row) => (
                <div key={row.medicine.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--border-subtle)' }}>
                  <div className="flex-between small">
                    <span style={{ fontWeight: 700 }}>{row.medicine.name}</span>
                    <span
                      className="mono"
                      style={{
                        fontWeight: 700,
                        color:
                          row.adherencePercent === null
                            ? 'var(--text-muted)'
                            : row.adherencePercent >= 80
                            ? 'var(--status-taken)'
                            : 'var(--status-warning)',
                      }}
                    >
                      {row.adherencePercent === null ? '—' : `${row.adherencePercent}%`}
                    </span>
                  </div>
                  <div className="stock-track">
                    <div
                      className="stock-fill"
                      style={{
                        width: `${row.adherencePercent ?? 0}%`,
                        background:
                          row.adherencePercent !== null && row.adherencePercent >= 80
                            ? 'var(--accent-turquoise)'
                            : 'var(--status-warning)',
                      }}
                    />
                  </div>
                  <div className="tiny muted">
                    {row.taken} taken · {row.missed} missed · {row.skipped} skipped
                  </div>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            id="btn-export-monthly-csv"
            className="btn btn-primary btn-block"
            onClick={() => exportCsv(monthlyReport.allDoses, monthKey)}
          >
            <Download size={17} /> Export {formatMonthLabel(monthKey)} Report (CSV)
          </button>
        </div>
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
    </div>
  );
};
