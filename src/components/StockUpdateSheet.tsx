import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Medicine, StockAdjustment } from '../types';

interface StockUpdateSheetProps {
  medicine: Medicine | null;
  onClose: () => void;
  onSave: (
    mode: 'add' | 'subtract' | 'set',
    amount: number,
    reason: StockAdjustment['reason'],
    note: string
  ) => void;
}

const REFILL_PRESETS = [10, 15, 30, 60, 90];

export const StockUpdateSheet: React.FC<StockUpdateSheetProps> = ({
  medicine,
  onClose,
  onSave,
}) => {
  const [mode, setMode] = useState<'add' | 'subtract' | 'set'>('add');
  const [amount, setAmount] = useState('30');
  const [reason, setReason] = useState<StockAdjustment['reason']>('refill');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!medicine) return;
    setMode('add');
    setAmount('30');
    setReason('refill');
    setNote('');
  }, [medicine]);

  if (!medicine) return null;

  const numAmt = Math.max(0, Number(amount) || 0);
  const preview =
    mode === 'add'
      ? medicine.stockQuantity + numAmt
      : mode === 'subtract'
      ? Math.max(0, medicine.stockQuantity - numAmt)
      : numAmt;

  return (
    <div
      className="sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stock-sheet-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sheet-panel">
        <div className="sheet-handle" />
        <div className="sheet-header">
          <div>
            <h2 id="stock-sheet-title" className="sheet-title">
              Update Stock
            </h2>
            <p className="tiny muted" style={{ margin: '2px 0 0' }}>
              {medicine.name} · Current: {medicine.stockQuantity} {medicine.stockUnit}
            </p>
          </div>
          <button type="button" className="btn-icon" aria-label="Close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="sheet-body stack-md">
          <div className="segmented" role="tablist" aria-label="Adjustment mode">
            <button
              type="button"
              className={mode === 'add' ? 'active' : ''}
              onClick={() => {
                setMode('add');
                setReason('refill');
              }}
            >
              Add Refill
            </button>
            <button
              type="button"
              className={mode === 'subtract' ? 'active' : ''}
              onClick={() => {
                setMode('subtract');
                setReason('correction');
              }}
            >
              Subtract
            </button>
            <button
              type="button"
              className={mode === 'set' ? 'active' : ''}
              onClick={() => {
                setMode('set');
                setReason('manual_set');
              }}
            >
              Set Exact
            </button>
          </div>

          {mode === 'add' && (
            <div className="flex-row flex-wrap">
              {REFILL_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`chip-btn ${Number(amount) === preset ? 'active' : ''}`}
                  onClick={() => setAmount(String(preset))}
                >
                  +{preset}
                </button>
              ))}
            </div>
          )}

          <div className="field">
            <label className="field-label" htmlFor="stock-amount">
              Quantity ({medicine.stockUnit})
            </label>
            <input
              id="stock-amount"
              type="number"
              min="0"
              step="any"
              className="input mono"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="stock-reason">
              Reason
            </label>
            <select
              id="stock-reason"
              className="select"
              value={reason}
              onChange={(e) => setReason(e.target.value as StockAdjustment['reason'])}
            >
              <option value="refill">Pharmacy refill</option>
              <option value="manual_set">Manual recount</option>
              <option value="correction">Correction</option>
              <option value="expired">Expired / discarded</option>
            </select>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="stock-note">
              Optional Note
            </label>
            <input
              id="stock-note"
              type="text"
              className="input"
              placeholder="e.g., Bought 1 month strip"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <div className="banner banner-teal">
            <div className="banner-content">
              New remaining quantity:{' '}
              <strong className="mono" style={{ color: 'var(--text-primary)' }}>
                {preview} {medicine.stockUnit}
              </strong>
            </div>
          </div>
        </div>

        <div className="sheet-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            id="btn-save-stock"
            className="btn btn-primary"
            style={{ flex: 1 }}
            onClick={() => {
              onSave(mode, numAmt, reason, note);
              onClose();
            }}
          >
            Save Stock
          </button>
        </div>
      </div>
    </div>
  );
};
