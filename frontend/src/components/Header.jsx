import { useLocation } from 'react-router-dom';
import { Globe, MapPin, Menu } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LANGUAGE_LABELS } from '../data/translations';

const ROUTE_TITLE_KEYS = {
  '/': 'nav_dashboard',
  '/disease-detection': 'nav_detect',
  '/ai-assistant': 'nav_assistant',
  '/weather-advisory': 'nav_weather',
  '/reports': 'nav_reports',
  '/analysis-history': 'nav_history',
  '/settings': 'nav_settings',
};

export default function Header() {
  const { pathname } = useLocation();
  const { preferences, language, setLanguage, setSidebarOpen, t } = useApp();
  const titleKey = ROUTE_TITLE_KEYS[pathname] || 'nav_dashboard';

  return (
    <header className="no-print sticky top-0 z-30 h-16 bg-white/90 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <h2 className="text-lg sm:text-xl font-bold text-slate-800 truncate">
          {t(titleKey)}
        </h2>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {/* Location Pill */}
        <div className="hidden md:flex items-center gap-1.5 text-xs font-medium text-slate-600 bg-slate-100 px-3 py-1.5 rounded-full">
          <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span className="truncate max-w-[200px]">{preferences.location}</span>
        </div>

        {/* Working Language Selector */}
        <div className="relative flex items-center">
          <Globe className="w-3.5 h-3.5 text-emerald-600 absolute left-3 pointer-events-none" />
          <select
            aria-label="Select display language"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="pl-8 pr-6 py-1.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-semibold rounded-full focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer transition hover:bg-emerald-100/70"
          >
            {Object.entries(LANGUAGE_LABELS).map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </header>
  );
}
