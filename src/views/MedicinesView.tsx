import React, { useMemo, useState } from 'react';
import {
  Archive,
  Clock,
  Edit3,
  Pill,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import type { Medicine } from '../types';
import { useMedTrack } from '../context/MedTrackContext';
import { formatShortDate, formatTime } from '../utils/dates';
import { formatQuantity, getInventoryInfo } from '../utils/inventory';
import { getFrequencyLabel } from '../utils/schedule';
import { FormIcon } from '../components/FormIcon';
import { MedicineFormSheet } from '../components/MedicineFormSheet';
import { ConfirmDialog } from '../components/ConfirmDialog';

export const MedicinesView: React.FC = () => {
  const {
    medicines,
    settings,
    saveMedicine,
    discontinueMedicine,
    reactivateMedicine,
    deleteMedicine,
    logPrnDose,
  } = useMedTrack();

  const [filter, setFilter] = useState<'active' | 'discontinued'>('active');
  const [query, setQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Medicine | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<{
    type: 'discontinue' | 'delete';
    med: Medicine;
  } | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return medicines
      .filter((m) => (filter === 'active' ? m.active : !m.active))
      .filter((m) => {
        if (!q) return true;
        return (
          m.name.toLowerCase().includes(q) ||
          m.strength.toLowerCase().includes(q) ||
          m.form.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [medicines, filter, query]);

  const activeCount = medicines.filter((m) => m.active).length;
  const discontinuedCount = medicines.filter((m) => !m.active).length;

  return (
    <div className="stack-lg view-enter">
      <div className="page-heading">
        <div>
          <h1 className="page-title">Medicines</h1>
          <p className="page-subtitle">
            {activeCount} active · {discontinuedCount} discontinued
          </p>
        </div>
        <button
          type="button"
          id="btn-add-medicine"
          className="btn btn-primary btn-sm"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        >
          <Plus size={16} /> Add
        </button>
      </div>

      <div className="segmented" role="tablist" aria-label="Filter medicines">
        <button
          type="button"
          className={filter === 'active' ? 'active' : ''}
          onClick={() => setFilter('active')}
        >
          Active ({activeCount})
        </button>
        <button
          type="button"
          className={filter === 'discontinued' ? 'active' : ''}
          onClick={() => setFilter('discontinued')}
        >
          Discontinued ({discontinuedCount})
        </button>
      </div>

      <div className="search-wrap">
        <Search size={16} className="search-icon" aria-hidden="true" />
        <input
          type="search"
          className="input search-input"
          placeholder="Search medicine name, strength, form..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search medicines"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <Pill size={34} color="var(--text-muted)" />
          <h3>
            {query
              ? 'No matching medicines'
              : filter === 'active'
              ? 'No active medicines yet'
              : 'No discontinued medicines'}
          </h3>
          <p>
            {filter === 'active'
              ? 'Tap Add to create a schedule with strength, form, times, and stock alerts.'
              : 'Discontinued medicines stay here so your historical dose logs remain accurate.'}
          </p>
          {filter === 'active' && !query && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus size={18} /> Add Medicine
            </button>
          )}
        </div>
      ) : (
        <div className="stack-md">
          {filtered.map((med) => {
            const inv = getInventoryInfo(med);
            return (
              <article key={med.id} className="card stack-sm">
                <div className="dose-card-top">
                  <div
                    className="med-icon-box"
                    style={{
                      background: `${med.color}1c`,
                      borderColor: `${med.color}40`,
                    }}
                  >
                    <FormIcon form={med.form} size={21} color={med.color} />
                  </div>

                  <div className="dose-card-info">
                    <div className="dose-card-title-row">
                      <h2 className="med-name">{med.name}</h2>
                      {inv.needsRefill && med.active && (
                        <span className={`chip ${inv.level === 'out' ? 'chip-missed' : 'chip-warning'}`}>
                          {inv.level === 'out' ? 'Out' : 'Low stock'}
                        </span>
                      )}
                      {!med.active && <span className="chip chip-skipped">Stopped</span>}
                    </div>
                    <p className="med-meta">
                      {med.strength} · {med.dosageLabel} · {med.form}
                    </p>
                    <div className="dose-time-row">
                      <span>{getFrequencyLabel(med.frequency, med.intervalHours, med.daysOfWeek)}</span>
                      {med.times.length > 0 && (
                        <span className="flex-row mono" style={{ gap: 4 }}>
                          <Clock size={12} aria-hidden="true" />
                          {med.times.map((t) => formatTime(t, settings.use24HourTime)).join(', ')}
                        </span>
                      )}
                    </div>
                    <p className="tiny muted" style={{ margin: '5px 0 0' }}>
                      From {formatShortDate(med.startDate)}
                      {med.endDate ? ` to ${formatShortDate(med.endDate)}` : ' · Ongoing'} ·{' '}
                      {formatQuantity(inv.quantity, inv.unit)} in stock
                    </p>
                    {med.instructions && <p className="med-instructions">{med.instructions}</p>}
                  </div>
                </div>

                <div className="flex-row flex-wrap" style={{ paddingTop: 4 }}>
                  {med.active && med.frequency === 'as_needed' && (
                    <button
                      type="button"
                      className="btn btn-taken btn-sm"
                      onClick={() => logPrnDose(med.id)}
                    >
                      Log PRN Dose
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setEditing(med);
                      setFormOpen(true);
                    }}
                  >
                    <Edit3 size={14} /> Edit
                  </button>
                  {med.active ? (
                    <button
                      type="button"
                      className="btn btn-skip btn-sm"
                      onClick={() => setConfirmTarget({ type: 'discontinue', med })}
                    >
                      <Archive size={14} /> Discontinue
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="btn btn-taken btn-sm"
                        onClick={() => reactivateMedicine(med.id)}
                      >
                        <RotateCcw size={14} /> Reactivate
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => setConfirmTarget({ type: 'delete', med })}
                      >
                        <Trash2 size={14} /> Delete
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <MedicineFormSheet
        open={formOpen}
        editingMedicine={editing}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSave={(data, id) => saveMedicine(data, id)}
      />

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title={
          confirmTarget?.type === 'delete'
            ? `Delete ${confirmTarget.med.name}?`
            : `Discontinue ${confirmTarget?.med.name}?`
        }
        description={
          confirmTarget?.type === 'delete'
            ? 'This permanently removes this medicine along with all of its dose history and stock adjustment logs on this device.'
            : 'Future scheduled doses will stop immediately. All past dose history will be preserved for reports.'
        }
        confirmLabel={confirmTarget?.type === 'delete' ? 'Delete Permanently' : 'Discontinue'}
        danger={confirmTarget?.type === 'delete'}
        onCancel={() => setConfirmTarget(null)}
        onConfirm={() => {
          if (!confirmTarget) return;
          if (confirmTarget.type === 'delete') deleteMedicine(confirmTarget.med.id);
          else discontinueMedicine(confirmTarget.med.id);
          setConfirmTarget(null);
        }}
      />
    </div>
  );
};
