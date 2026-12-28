import React from 'react';

interface AdherenceRingProps {
  percent: number | null;
  size?: number;
  strokeWidth?: number;
  label?: string;
}

export const AdherenceRing: React.FC<AdherenceRingProps> = ({
  percent,
  size = 96,
  strokeWidth = 9,
  label = 'Adherence',
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = percent === null ? 0 : Math.max(0, Math.min(100, percent));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}
      role="img"
      aria-label={percent === null ? `${label}: no elapsed doses yet` : `${label}: ${clamped}%`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
        <defs>
          <linearGradient id="medtrackRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#2dd4bf" />
            <stop offset="100%" stopColor="#3b82f6" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(148,163,184,0.16)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#medtrackRingGrad)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 520ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
        }}
      >
        <span
          className="tabular"
          style={{ fontSize: size >= 90 ? '1.22rem' : '0.96rem', fontWeight: 800, lineHeight: 1.05 }}
        >
          {percent === null ? '—' : `${clamped}%`}
        </span>
        <span style={{ fontSize: '0.62rem', fontWeight: 600, color: 'var(--text-muted)', marginTop: 2 }}>
          {label}
        </span>
      </div>
    </div>
  );
};
