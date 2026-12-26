import {
  LayoutDashboard,
  Microscope,
  Activity,
  Calendar,
  Bot,
  CloudSunRain,
  FileBarChart2,
  History,
  Settings,
  Sprout,
  Home,
  X,
} from 'lucide-react';
import { FarmerSettings, PageId } from '../types';
import { useTranslation } from '../i18n/LanguageContext';
import { TranslationKey } from '../i18n/translations';

interface SidebarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  onGoHome: () => void;
  settings: FarmerSettings;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: PageId; icon: typeof LayoutDashboard; key: TranslationKey }[] = [
  { id: 'dashboard', icon: LayoutDashboard, key: 'nav.dashboard' },
  { id: 'detection', icon: Microscope, key: 'nav.detection' },
  { id: 'monitoring', icon: Activity, key: 'nav.monitoring' },
  { id: 'calendar', icon: Calendar, key: 'nav.calendar' },
  { id: 'assistant', icon: Bot, key: 'nav.assistant' },
  { id: 'weather', icon: CloudSunRain, key: 'nav.weather' },
  { id: 'reports', icon: FileBarChart2, key: 'nav.reports' },
  { id: 'history', icon: History, key: 'nav.history' },
  { id: 'settings', icon: Settings, key: 'nav.settings' },
];

export function Sidebar({
  activePage,
  onNavigate,
  onGoHome,
  settings,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { t } = useTranslation();
  const initial = (settings.fullName || 'F').trim().charAt(0).toUpperCase();

  const handleSelect = (page: PageId) => {
    onNavigate(page);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex flex-col h-full bg-[#0C1921] text-white border-r border-slate-800/80 select-none">
      {/* Brand Lockup */}
      <div className="flex items-center justify-between h-16 px-5 border-b border-white/[0.08] shrink-0">
        <button
          onClick={() => handleSelect('dashboard')}
          className="flex items-center gap-3 text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded-lg"
        >
          <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 text-[#04160E] flex items-center justify-center shadow-lg shadow-emerald-500/25 transition-transform duration-200 group-hover:scale-105">
            <Sprout className="w-5 h-5 stroke-[2.2]" />
          </span>
          <div className="min-w-0">
            <div className="font-display text-[17px] font-bold tracking-tight text-white leading-none whitespace-nowrap">
              AgroVision
            </div>
            <div className="text-[11px] font-medium text-emerald-400 mt-1 leading-none whitespace-nowrap">
              {t('nav.brandSubtitle')}
            </div>
          </div>
        </button>
        <button
          onClick={onCloseMobile}
          className="lg:hidden p-2 text-slate-400 hover:text-white rounded-lg"
          aria-label={t('nav.closeMenu')}
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Main navigation">
        {NAV_ITEMS.map(({ id, icon: Icon, key }) => {
          const isActive = activePage === id;
          return (
            <button
              key={id}
              onClick={() => handleSelect(id)}
              className={`relative w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 whitespace-nowrap ${
                isActive
                  ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/25'
                  : 'text-slate-300/85 hover:text-white hover:bg-white/[0.06]'
              }`}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon
                className={`w-[18px] h-[18px] shrink-0 transition-transform duration-200 ${
                  isActive ? 'text-white scale-105' : 'text-slate-400'
                }`}
              />
              <span className="truncate">{t(key)}</span>
            </button>
          );
        })}
      </nav>

      {/* Back to Home Link */}
      <div className="px-3 pb-2 shrink-0">
        <button
          onClick={() => {
            onGoHome();
            onCloseMobile();
          }}
          className="w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70"
        >
          <Home className="w-4 h-4 shrink-0" />
          <span className="truncate">{t('nav.backHome')}</span>
        </button>
      </div>

      {/* Farmer Profile Footer */}
      <div className="p-3 border-t border-white/[0.08] shrink-0">
        <button
          onClick={() => handleSelect('settings')}
          className="w-full flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] transition-all duration-200 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
        >
          <div className="w-9 h-9 rounded-full bg-emerald-500 text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
            {initial}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-white truncate">
              {settings.fullName || t('nav.farmerRole')}
            </div>
            <div className="text-xs text-slate-400 truncate">
              {settings.location}
            </div>
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="no-print hidden lg:block fixed inset-y-0 left-0 w-64 z-30">
        {navContent}
      </aside>
      {mobileOpen && (
        <div className="no-print lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm transition-opacity"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[82vw] h-full z-10 animate-drawer-in">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
