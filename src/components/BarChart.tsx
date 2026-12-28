import React from 'react';
import type { DailyReportRow } from '../utils/reports';

interface BarChartProps {
  rows: DailyReportRow[];
  height?: number;
  maxLabels?: number;
}

export const BarChart: React.FC<BarChartProps> = ({ rows, height = 148, maxLabels = 7 }) => {
  const maxTotal = Math.max(
    1,
    ...rows.map((r) => r.taken + r.missed + r.skipped)
  );
  const labelStep = Math.max(1, Math.ceil(rows.length / maxLabels));
  const chartHeight = height - 26;

  if (rows.length === 0) {
    return <p className="muted small">No data in this period.</p>;
  }

  return (
    <div>
      <svg
        width="100%"
        viewBox={`0 0 ${Math.max(rows.length * 18, 280)} ${height}`}
        preserveAspectRatio="none"
        role="img"
        aria-label="Taken versus missed and skipped doses bar chart"
        style={{ display: 'block', overflow: 'visible' }}
      >
        <line
          x1={0}
          y1={chartHeight}
          x2={Math.max(rows.length * 18, 280)}
          y2={chartHeight}
          stroke="rgba(148,163,184,0.18)"
          strokeWidth={1}
        />
        {rows.map((row, idx) => {
          const totalWidth = Math.max(rows.length * 18, 280);
          const slotW = totalWidth / rows.length;
          const barW = Math.max(4, Math.min(20, slotW * 0.62));
          const x = idx * slotW + (slotW - barW) / 2;

          const takenH = (row.taken / maxTotal) * (chartHeight - 10);
          const missedH = (row.missed / maxTotal) * (chartHeight - 10);
          const skippedH = (row.skipped / maxTotal) * (chartHeight - 10);

          const takenY = chartHeight - takenH;
          const missedY = takenY - missedH;
          const skippedY = missedY - skippedH;
          const showLabel = idx % labelStep === 0 || idx === rows.length - 1;
          const dayNum = row.dateKey.slice(8, 10).replace(/^0/, '');

          return (
            <g key={row.dateKey}>
              {row.taken + row.missed + row.skipped === 0 && (
                <rect
                  x={x}
                  y={chartHeight - 3}
                  width={barW}
                  height={3}
                  rx={1.5}
                  fill="rgba(148,163,184,0.16)"
                />
              )}
              {takenH > 0 && (
                <rect x={x} y={takenY} width={barW} height={takenH} rx={2} fill="#2dd4bf" />
              )}
              {missedH > 0 && (
                <rect x={x} y={missedY} width={barW} height={missedH} rx={2} fill="#fb7185" />
              )}
              {skippedH > 0 && (
                <rect x={x} y={skippedY} width={barW} height={skippedH} rx={2} fill="#64748b" />
              )}
              {showLabel && (
                <text
                  x={idx * slotW + slotW / 2}
                  y={height - 6}
                  textAnchor="middle"
                  fill="#7688a4"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {dayNum}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <div className="chart-legend">
        <span className="legend-item">
          <span className="status-dot dot-taken" /> Taken
        </span>
        <span className="legend-item">
          <span className="status-dot dot-missed" /> Missed
        </span>
        <span className="legend-item">
          <span className="status-dot dot-skipped" /> Skipped
        </span>
      </div>
    </div>
  );
};
