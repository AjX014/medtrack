import React, { useEffect, useState } from 'react';
import {
  CalendarDays,
  Download,
  Home,
  Package,
  Pill,
  Settings,
  WifiOff,
} from 'lucide-react';
import type { TabId } from '../types';
import { useMedTrack } from '../context/MedTrackContext';
import { getInventoryInfo } from '../utils/inventory';

interface LayoutProps {
  children: React.ReactNode;
}

const NAV_ITEMS: { id: TabId; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
  { id: 'today', label: 'Today', icon: Home },
  { id: 'meds', label: 'Meds', icon: Pill },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'inventory', label: 'Stock', icon: Package },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { activeTab, setActiveTab, medicines, canInstallPwa, promptPwaInstall } = useMedTrack();
  const [online, setOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const lowStockCount = medicines.filter((m) => getInventoryInfo(m).needsRefill).length;

  return (
    <div className="app-viewport">
      <div className="app-shell">
        <header className="app-header">
          <div className="brand-mark">
            <img src="./icons/icon-192.png" alt="" className="brand-logo" />
            <div className="brand-text">
              <span className="brand-name">MEDTRACK</span>
              <span className="brand-sub">Local · Private</span>
            </div>
          </div>

          <div className="header-actions">
            {!online && (
              <span className="chip chip-warning" aria-label="Working offline">
                <WifiOff size={12} /> Offline
              </span>
            )}
            {canInstallPwa && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => promptPwaInstall()}
              >
                <Download size={14} /> Install
              </button>
            )}
          </div>
        </header>

        <main className="app-main" id="main-content">
          {children}
        </main>

        <nav className="bottom-nav" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                id={`nav-${item.id}`}
                className={`nav-item ${isActive ? 'active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => setActiveTab(item.id)}
              >
                <Icon size={21} />
                <span>{item.label}</span>
                {item.id === 'inventory' && lowStockCount > 0 && (
                  <span className="nav-badge" aria-label={`${lowStockCount} low stock alerts`}>
                    {lowStockCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
