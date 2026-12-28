import React, { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import {
  FREQUENCY_OPTIONS,
  MEDICINE_COLORS,
  MEDICINE_FORMS,
  type FrequencyType,
  type Medicine,
  type MedicineForm,
} from '../types';
import { getTodayKey } from '../utils/dates';

interface MedicineFormSheetProps {
  open: boolean;
  editingMedicine?: Medicine | null;
  onClose: () => void;
  onSave: (med: Omit<Medicine, 'id' | 'createdAt' | 'updatedAt' | 'active'>, existingId?: string) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const MedicineFormSheet: React.FC<MedicineFormSheetProps> = ({
  open,
  editingMedicine,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [strength, setStrength] = useState('');
  const [form, setForm] = useState<MedicineForm>('tablet');
  const [dosageAmount, setDosageAmount] = useState('1');
  const [dosageLabel, setDosageLabel] = useState('1 tablet');
  const [frequency, setFrequency] = useState<FrequencyType>('once_daily');
  const [intervalHours, setIntervalHours] = useState('8');
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([1, 3, 5]);
  const [times, setTimes] = useState<string[]>(['08:00']);
  const [startDate, setStartDate] = useState(getTodayKey());
  const [endDate, setEndDate] = useState('');
  const [instructions, setInstructions] = useState('');
  const [color, setColor] = useState(MEDICINE_COLORS[0]);
  const [stockQuantity, setStockQuantity] = useState('30');
  const [stockUnit, setStockUnit] = useState('tablets');
  const [lowStockThreshold, setLowStockThreshold] = useState('7');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingMedicine) {
      setName(editingMedicine.name);
      setStrength(editingMedicine.strength);
      setForm(editingMedicine.form);
      setDosageAmount(String(editingMedicine.dosageAmount));
      setDosageLabel(editingMedicine.dosageLabel);
      setFrequency(editingMedicine.frequency);
      setIntervalHours(String(editingMedicine.intervalHours || 8));
      setDaysOfWeek(editingMedicine.daysOfWeek || [1, 3, 5]);
      setTimes(editingMedicine.times.length > 0 ? editingMedicine.times : ['08:00']);
      setStartDate(editingMedicine.startDate);
      setEndDate(editingMedicine.endDate || '');
      setInstructions(editingMedicine.instructions || '');
      setColor(editingMedicine.color);
      setStockQuantity(String(editingMedicine.stockQuantity));
      setStockUnit(editingMedicine.stockUnit);
      setLowStockThreshold(String(editingMedicine.lowStockThreshold));
    } else {
      setName('');
      setStrength('');
      setForm('tablet');
      setDosageAmount('1');
      setDosageLabel('1 tablet');
      setFrequency('once_daily');
      setIntervalHours('8');
      setDaysOfWeek([1, 3, 5]);
      setTimes(['08:00']);
      setStartDate(getTodayKey());
      setEndDate('');
      setInstructions('');
      setColor(MEDICINE_COLORS[Math.floor(Math.random() * 4)]);
      setStockQuantity('30');
      setStockUnit('tablets');
      setLowStockThreshold('7');
    }
  }, [open, editingMedicine]);

  if (!open) return null;

  const handleFormChange = (nextForm: MedicineForm) => {
    setForm(nextForm);
    const meta = MEDICINE_FORMS.find((f) => f.value === nextForm);
    if (meta && !editingMedicine) {
      setStockUnit(meta.defaultUnit);
      const amt = Number(dosageAmount) || 1;
      setDosageLabel(`${amt} ${amt === 1 ? meta.defaultUnit.replace(/s$/, '') : meta.defaultUnit}`);
    }
  };

  const handleFrequencyChange = (nextFreq: FrequencyType) => {
    setFrequency(nextFreq);
    const opt = FREQUENCY_OPTIONS.find((f) => f.value === nextFreq);
    if (opt) {
      setTimes(opt.defaultTimes.length > 0 ? [...opt.defaultTimes] : []);
    }
  };

  const toggleWeekday = (day: number) => {
    setDaysOfWeek((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b)
    );
  };

  const updateTime = (idx: number, val: string) => {
    setTimes((prev) => prev.map((t, i) => (i === idx ? val : t)));
  };

  const addTimeSlot = () => {
    setTimes((prev) => [...prev, '12:00']);
  };

  const removeTimeSlot = (idx: number) => {
    setTimes((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a medicine name.');
      return;
    }
    if (frequency !== 'as_needed' && times.length === 0) {
      setError('Please add at least one administration time.');
      return;
    }
    if (frequency === 'specific_days' && daysOfWeek.length === 0) {
      setError('Please choose at least one day of the week.');
      return;
    }
    if (endDate && endDate < startDate) {
      setError('End date cannot be earlier than start date.');
      return;
    }
    const parsedDosage = Math.max(0.1, Number(dosageAmount) || 1);
    const parsedQty = Math.max(0, Number(stockQuantity) || 0);
    const parsedThreshold = Math.max(0, Number(lowStockThreshold) || 0);

    onSave(
      {
        name: name.trim(),
        strength: strength.trim() || 'Unspecified',
        dosageAmount: parsedDosage,
        dosageLabel: dosageLabel.trim() || `${parsedDosage} ${stockUnit}`,
        form,
        frequency,
        intervalHours: frequency === 'every_n_hours' ? Math.max(1, Math.min(24, Number(intervalHours) || 8)) : undefined,
        daysOfWeek: frequency === 'specific_days' ? daysOfWeek : undefined,
        times:
          frequency === 'as_needed'
            ? []
            : frequency === 'every_n_hours'
            ? [times[0] || '08:00']
            : [...new Set(times)].sort(),
        startDate,
        endDate: endDate || undefined,
        instructions: instructions.trim() || undefined,
        color,
        stockQuantity: parsedQty,
        stockUnit: stockUnit.trim() || 'units',
        lowStockThreshold: parsedThreshold,
      },
      editingMedicine?.id
    );
    onClose();
  };

  return (
    <div
      className="sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="med-form-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sheet-panel">
        <div className="sheet-handle" />
        <div className="sheet-header">
          <h2 id="med-form-title" className="sheet-title">
            {editingMedicine ? 'Edit Medicine' : 'Add Medicine'}
          </h2>
          <button type="button" className="btn-icon" aria-label="Close form" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
          <div className="sheet-body form-grid">
            {error && (
              <div className="banner banner-danger" role="alert">
                {error}
              </div>
            )}

            <div className="field">
              <label className="field-label" htmlFor="med-name">
                Medicine Name *
              </label>
              <input
                id="med-name"
                type="text"
                className="input"
                placeholder="e.g., Amoxicillin"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="form-row-2">
              <div className="field">
                <label className="field-label" htmlFor="med-strength">
                  Strength
                </label>
                <input
                  id="med-strength"
                  type="text"
                  className="input"
                  placeholder="e.g., 500 mg"
                  value={strength}
                  onChange={(e) => setStrength(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="med-form">
                  Medicine Form
                </label>
                <select
                  id="med-form"
                  className="select"
                  value={form}
                  onChange={(e) => handleFormChange(e.target.value as MedicineForm)}
                >
                  {MEDICINE_FORMS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-row-2">
              <div className="field">
                <label className="field-label" htmlFor="med-dosage-label">
                  Dosage Label
                </label>
                <input
                  id="med-dosage-label"
                  type="text"
                  className="input"
                  placeholder="e.g., 1 tablet"
                  value={dosageLabel}
                  onChange={(e) => setDosageLabel(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="med-dosage-amount">
                  Units / Dose
                </label>
                <input
                  id="med-dosage-amount"
                  type="number"
                  min="0.1"
                  step="any"
                  className="input mono"
                  value={dosageAmount}
                  onChange={(e) => setDosageAmount(e.target.value)}
                />
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="med-frequency">
                Frequency
              </label>
              <select
                id="med-frequency"
                className="select"
                value={frequency}
                onChange={(e) => handleFrequencyChange(e.target.value as FrequencyType)}
              >
                {FREQUENCY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {frequency === 'every_n_hours' && (
              <div className="form-row-2">
                <div className="field">
                  <label className="field-label" htmlFor="med-interval">
                    Every (hours)
                  </label>
                  <input
                    id="med-interval"
                    type="number"
                    min="1"
                    max="24"
                    className="input mono"
                    value={intervalHours}
                    onChange={(e) => setIntervalHours(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="med-first-time">
                    First Dose Time
                  </label>
                  <input
                    id="med-first-time"
                    type="time"
                    className="input mono"
                    value={times[0] || '08:00'}
                    onChange={(e) => setTimes([e.target.value])}
                  />
                </div>
              </div>
            )}

            {frequency === 'specific_days' && (
              <div className="field">
                <span className="field-label">Days of Week</span>
                <div className="weekday-grid">
                  {WEEKDAYS.map((label, idx) => (
                    <button
                      key={label}
                      type="button"
                      className={`weekday-btn ${daysOfWeek.includes(idx) ? 'selected' : ''}`}
                      onClick={() => toggleWeekday(idx)}
                      aria-pressed={daysOfWeek.includes(idx)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {frequency !== 'as_needed' && frequency !== 'every_n_hours' && (
              <div className="field">
                <span className="field-label">Administration Times</span>
                <div className="times-list">
                  {times.map((t, idx) => (
                    <div key={`${idx}-${t}`} className="time-chip-edit">
                      <input
                        type="time"
                        aria-label={`Dose time ${idx + 1}`}
                        value={t}
                        onChange={(e) => updateTime(idx, e.target.value)}
                      />
                      {times.length > 1 && (
                        <button
                          type="button"
                          className="time-remove-btn"
                          aria-label={`Remove time ${t}`}
                          onClick={() => removeTimeSlot(idx)}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  ))}
                  <button type="button" className="btn btn-secondary btn-sm" onClick={addTimeSlot}>
                    <Plus size={15} /> Add time
                  </button>
                </div>
              </div>
            )}

            <div className="form-row-2">
              <div className="field">
                <label className="field-label" htmlFor="med-start-date">
                  Start Date
                </label>
                <input
                  id="med-start-date"
                  type="date"
                  className="input mono"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="med-end-date">
                  End Date (optional)
                </label>
                <input
                  id="med-end-date"
                  type="date"
                  className="input mono"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="med-instructions">
                Optional Instructions
              </label>
              <textarea
                id="med-instructions"
                className="textarea"
                placeholder="e.g., Take after food with a full glass of water"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
              />
            </div>

            <div className="divider" />

            <div className="form-row-2">
              <div className="field">
                <label className="field-label" htmlFor="med-stock-qty">
                  Current Stock
                </label>
                <input
                  id="med-stock-qty"
                  type="number"
                  min="0"
                  step="any"
                  className="input mono"
                  value={stockQuantity}
                  onChange={(e) => setStockQuantity(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="med-stock-unit">
                  Stock Unit
                </label>
                <input
                  id="med-stock-unit"
                  type="text"
                  className="input"
                  placeholder="tablets"
                  value={stockUnit}
                  onChange={(e) => setStockUnit(e.target.value)}
                />
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="med-low-threshold">
                Low-Stock Alert Threshold ({stockUnit})
              </label>
              <input
                id="med-low-threshold"
                type="number"
                min="0"
                step="any"
                className="input mono"
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(e.target.value)}
              />
            </div>

            <div className="field">
              <span className="field-label">Card Accent Color</span>
              <div className="color-swatches">
                {MEDICINE_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Accent color ${c}`}
                    className={`color-swatch ${color === c ? 'selected' : ''}`}
                    style={{ backgroundColor: c }}
                    onClick={() => setColor(c)}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="sheet-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" id="btn-save-medicine" className="btn btn-primary" style={{ flex: 1 }}>
              {editingMedicine ? 'Save Changes' : 'Add Medicine'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
