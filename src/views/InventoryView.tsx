import React, { useMemo, useState } from 'react';
import { Download, Package, PlusCircle } from 'lucide-react';
import type { Medicine } from '../types';
import { useMedTrack } from '../context/MedTrackContext';
import { buildInventoryCsv, triggerFileDownload } from '../utils/csv';
import { formatQuantity, getInventoryInfo } from '../utils/inventory';
import { formatShortDate, formatTime, toDateKey, toTimeHHMM } from '../utils/dates';
import { FormIcon } from '../components/FormIcon';
import { StockUpdateSheet } from '../components/StockUpdateSheet';

export const InventoryView: React.FC = () => {
  const { medicines, stockAdjustments, settings, adjustStock, pushToast } = useMedTrack();
  const [selectedMed, setSelectedMed] = useState<Medicine | null>(null);

  const items = useMemo(
    () =>
      medicines
        .filter((m) => m.active)
        .map((med) => ({ med, inv: getInventoryInfo(med) }))
        .sort((a, b) => {
          const rank = { out: 0, critical: 1, low: 2, ok: 3, prn: 4 };
          return rank[a.inv.level] - rank[b.inv.level] || a.med.name.localeCompare(b.med.name);
        }),
    [medicines]
  );

  const alertCount = items.filter((i) => i.inv.needsRefill).length;
  const outCount = items.filter((i) => i.inv.level === 'out').length;
  const medById = useMemo(() => new Map(medicines.map((m) => [m.id, m])), [medicines]);

  const handleExportCsv = () => {
    const csv = buildInventoryCsv(medicines);
    triggerFileDownload(csv, `medtrack-inventory-${toDateKey(new Date())}.csv`, 'text/csv;charset=utf-8');
    pushToast('Inventory CSV downloaded.', 'success');
  };

  return (
    <div className="stack-lg view-enter">
      <div className="page-heading">
        <div>
          <h1 className="page-title">Inventory</h1>
          <p className="page-subtitle">
            {alertCount > 0 ? `${alertCount} refill alert${alertCount === 1 ? '' : 's'}` : 'All stock levels healthy'}
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportCsv}>
          <Download size={15} /> CSV
        </button>
      </div>

      {/* Overview KPI Strip */}
      <div className="kpi-row" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginTop: 0 }}>
        <div className="kpi-tile">
          <div className="kpi-value">{items.length}</div>
          <div className="kpi-label">Tracked</div>
        </div>
        <div className="kpi-tile">
          <div className="kpi-value warning">{alertCount}</div>
          <div className="kpi-label">Low / Refill</div>
        </div>
        <div className="kpi-tile">
          <div className="kpi-value missed">{outCount}</div>
          <div className="kpi-label">Out of Stock</div>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="empty-state">
          <Package size={34} color="var(--text-muted)" />
          <h3>No active stock to track</h3>
          <p>Add active medicines in the Meds tab to monitor remaining quantities and refill estimates.</p>
        </div>
      ) : (
        <div className="stack-md">
          {items.map(({ med, inv }) => {
            const barMax = Math.max(med.lowStockThreshold * 3, inv.quantity, 10);
            const pct = Math.min(100, Math.round((inv.quantity / barMax) * 100));
            const barColor =
              inv.level === 'out' || inv.level === 'critical'
                ? 'var(--status-missed)'
                : inv.level === 'low'
                ? 'var(--status-warning)'
                : 'var(--accent-turquoise)';

            const badge =
              inv.level === 'out'
                ? { text: 'Out of Stock', cls: 'chip-missed' }
                : inv.level === 'critical'
                ? { text: 'Critical', cls: 'chip-missed' }
                : inv.level === 'low'
                ? { text: 'Refill Soon', cls: 'chip-warning' }
                : inv.level === 'prn'
                ? { text: 'As Needed', cls: 'chip-neutral' }
                : { text: 'Healthy', cls: 'chip-taken' };

            return (
              <article key={med.id} className="card stack-sm">
                <div className="flex-between" style={{ alignItems: 'flex-start' }}>
                  <div className="flex-row" style={{ gap: 10, minWidth: 0 }}>
                    <div
                      className="med-icon-box"
                      style={{
                        background: `${med.color}1c`,
                        borderColor: `${med.color}40`,
                      }}
                    >
                      <FormIcon form={med.form} size={20} color={med.color} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <h2 className="med-name">{med.name}</h2>
                      <p className="tiny muted" style={{ margin: '2px 0 0' }}>
                        {med.strength} · Alert at ≤ {formatQuantity(med.lowStockThreshold, inv.unit)}
                      </p>
                    </div>
                  </div>
                  <span className={`chip ${badge.cls}`}>{badge.text}</span>
                </div>

                <div className="stock-track" aria-hidden="true">
                  <div className="stock-fill" style={{ width: `${pct}%`, background: barColor }} />
                </div>

                <div className="flex-between small">
                  <span>
                    <strong className="mono">{formatQuantity(inv.quantity, inv.unit)}</strong> remaining
                  </span>
                  <span className="secondary">
                    {inv.daysRemaining === null
                      ? 'PRN usage'
                      : `~${inv.daysRemaining} day${inv.daysRemaining === 1 ? '' : 's'} left`}
                  </span>
                </div>

                {inv.dailyUsage > 0 && (
                  <p className="tiny muted" style={{ margin: 0 }}>
                    Estimated daily usage: {formatQuantity(Number(inv.dailyUsage.toFixed(1)), inv.unit)} / day
                  </p>
                )}

                <div style={{ paddingTop: 4 }}>
                  <button
                    type="button"
                    id={`btn-refill-${med.id}`}
                    className="btn btn-secondary btn-sm btn-block"
                    onClick={() => setSelectedMed(med)}
                  >
                    <PlusCircle size={15} /> Update Stock / Refill
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Recent Stock History */}
      {stockAdjustments.length > 0 && (
        <section aria-label="Recent stock adjustments">
          <div className="section-header">
            <h2 className="section-title">Recent Stock History</h2>
            <span className="section-count">{Math.min(12, stockAdjustments.length)}</span>
          </div>
          <div className="card card-compact stack-sm">
            {stockAdjustments.slice(0, 12).map((adj) => {
              const med = medById.get(adj.medicineId);
              const dt = new Date(adj.timestamp);
              const dk = toDateKey(dt);
              return (
                <div
                  key={adj.id}
                  className="flex-between small"
                  style={{ paddingBottom: 8, borderBottom: '1px solid var(--border-subtle)' }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                      {med?.name || 'Removed medicine'}
                    </div>
                    <div className="tiny muted">
                      {adj.reason.replace('_', ' ')}
                      {adj.note ? ` · ${adj.note}` : ''} · {formatShortDate(dk)}{' '}
                      {formatTime(toTimeHHMM(dt), settings.use24HourTime)}
                    </div>
                  </div>
                  <div className="mono" style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div
                      style={{
                        fontWeight: 700,
                        color: adj.delta >= 0 ? 'var(--status-taken)' : 'var(--status-missed)',
                      }}
                    >
                      {adj.delta >= 0 ? `+${adj.delta}` : adj.delta}
                    </div>
                    <div className="tiny muted">→ {adj.newQuantity}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <StockUpdateSheet
        medicine={selectedMed}
        onClose={() => setSelectedMed(null)}
        onSave={(mode, amount, reason, note) => {
          if (!selectedMed) return;
          adjustStock(selectedMed.id, mode, amount, reason, note);
        }}
      />
    </div>
  );
};
