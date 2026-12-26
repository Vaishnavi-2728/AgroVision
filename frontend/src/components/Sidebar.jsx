import { NavLink } from 'react-router-dom';
import {
  Bot,
  CloudSunRain,
  FilePlus2,
  History,
  Microscope,
  PieChart,
  Settings,
  Sprout,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getInitials } from '../utils/formatters';

const NAV_ITEMS = [
  { to: '/', labelKey: 'nav_dashboard', icon: PieChart, end: true },
  { to: '/disease-detection', labelKey: 'nav_detect', icon: Microscope },
  { to: '/ai-assistant', labelKey: 'nav_assistant', icon: Bot },
  { to: '/weather-advisory', labelKey: 'nav_weather', icon: CloudSunRain },
  { to: '/reports', labelKey: 'nav_reports', icon: FilePlus2 },
  { to: '/analysis-history', labelKey: 'nav_history', icon: History },
  { to: '/settings', labelKey: 'nav_settings', icon: Settings },
];

export default function Sidebar() {
  const { preferences, shortLocation, sidebarOpen, setSidebarOpen, t } = useApp();
  const initials = getInitials(preferences.name);

  return (
    <>
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-slate-900/50 z-40 lg:hidden backdrop-blur-sm no-print"
          aria-hidden="true"
        />
      )}

      {/* Persistent Left Sidebar */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-slate-900 text-slate-100 flex flex-col transition-transform duration-300 shrink-0 shadow-xl ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand */}
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center shadow-lg shadow-emerald-900/40 shrink-0">
              <Sprout className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-lg tracking-tight leading-none text-white">
                AgroVision
              </h1>
              <p className="text-[11px] text-emerald-400 font-medium tracking-wide mt-0.5 truncate">
                {t('brand_subtitle')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-slate-400 hover:text-white p-1.5 rounded-lg transition"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map(({ to, labelKey, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-all ${
                  isActive
                    ? 'font-semibold bg-emerald-600 text-white shadow-md shadow-emerald-900/30'
                    : 'font-medium text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{t(labelKey)}</span>
            </NavLink>
          ))}
        </nav>

        {/* Farmer Mini Card */}
        <div className="p-4 border-t border-slate-800">
          <div className="bg-slate-800/80 rounded-xl p-3 flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-emerald-600 flex items-center justify-center font-bold text-sm text-white shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">
                {preferences.name || 'Farmer'}
              </p>
              <p className="text-xs text-slate-400 truncate">{shortLocation}</p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
