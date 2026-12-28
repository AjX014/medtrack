import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { MedTrackProvider, useMedTrack } from './context/MedTrackContext';
import { Layout } from './components/Layout';
import { ToastHost } from './components/ToastHost';
import { DashboardView } from './views/DashboardView';
import { MedicinesView } from './views/MedicinesView';
import { CalendarView } from './views/CalendarView';
import { InventoryView } from './views/InventoryView';
import { SettingsView } from './views/SettingsView';

const WelcomePrivacyModal: React.FC = () => {
  const { settings, acknowledgePrivacy } = useMedTrack();
  if (settings.privacyAcknowledged) return null;

  return (
    <div className="dialog-backdrop" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
      <div className="dialog-card stack-md">
        <div className="flex-row" style={{ gap: 10 }}>
          <img src="./icons/icon-192.png" alt="MEDTRACK icon" style={{ width: 42, height: 42, borderRadius: 12 }} />
          <div>
            <h2 id="welcome-title" style={{ margin: 0, fontSize: '1.22rem', fontWeight: 800 }}>
              Welcome to MEDTRACK
            </h2>
            <p className="tiny" style={{ margin: 0, color: 'var(--accent-turquoise)', fontWeight: 600 }}>
              Private · Local-First · Offline Ready
            </p>
          </div>
        </div>

        <div className="banner banner-teal">
          <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div className="banner-content small">
            Your medication data is stored <strong>only on this device</strong>. MEDTRACK provides logging tools only—no medical advice, no automatic dosage changes, and no missed-dose catch-up recommendations.
          </div>
        </div>

        <p className="small secondary" style={{ margin: 0, lineHeight: 1.5 }}>
          You can start with an empty private list, or load clearly labeled sample data to explore the dashboard, inventory alerts, and adherence reports.
        </p>

        <div className="stack-sm">
          <button
            type="button"
            id="btn-welcome-sample"
            className="btn btn-primary btn-block"
            onClick={() => acknowledgePrivacy(true)}
          >
            Explore with Sample Data
          </button>
          <button
            type="button"
            id="btn-welcome-empty"
            className="btn btn-secondary btn-block"
            onClick={() => acknowledgePrivacy(false)}
          >
            Start with Empty List
          </button>
        </div>
      </div>
    </div>
  );
};

const AppContent: React.FC = () => {
  const { ready, activeTab } = useMedTrack();

  if (!ready) {
    return (
      <div className="app-viewport">
        <div className="app-shell" style={{ alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <img src="./icons/icon-192.png" alt="MEDTRACK" style={{ width: 52, height: 52, borderRadius: 14 }} />
          <p className="small muted">Loading local workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <Layout>
        {activeTab === 'today' && <DashboardView />}
        {activeTab === 'meds' && <MedicinesView />}
        {activeTab === 'calendar' && <CalendarView />}
        {activeTab === 'inventory' && <InventoryView />}
        {activeTab === 'settings' && <SettingsView />}
      </Layout>
      <ToastHost />
      <WelcomePrivacyModal />
    </>
  );
};

export function App() {
  return (
    <MedTrackProvider>
      <AppContent />
    </MedTrackProvider>
  );
}

export default App;
