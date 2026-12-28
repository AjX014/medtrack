import React from 'react';
import { X } from 'lucide-react';
import { useMedTrack } from '../context/MedTrackContext';

export const ToastHost: React.FC = () => {
  const { toasts, dismissToast } = useMedTrack();
  if (toasts.length === 0) return null;

  return (
    <div className="toast-host" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.tone}`}>
          <span>{t.message}</span>
          <div className="flex-row" style={{ gap: 4 }}>
            {t.actionLabel && t.onAction && (
              <button
                type="button"
                className="toast-action"
                onClick={() => {
                  t.onAction?.();
                  dismissToast(t.id);
                }}
              >
                {t.actionLabel}
              </button>
            )}
            <button
              type="button"
              className="time-remove-btn"
              aria-label="Dismiss notification"
              onClick={() => dismissToast(t.id)}
            >
              <X size={16} />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};
