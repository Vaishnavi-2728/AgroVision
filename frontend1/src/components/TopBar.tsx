import { Menu, MapPin, Globe, ChevronDown, Sun, Moon } from 'lucide-react';
import { FarmerSettings, PageId, SupportedLanguage } from '../types';
import { LANGUAGE_LABELS } from '../data/seedData';
import { useTranslation } from '../i18n/LanguageContext';
import { TranslationKey } from '../i18n/translations';

interface TopBarProps {
  activePage: PageId;
  settings: FarmerSettings;
  isDark: boolean;
  onToggleTheme: () => void;
  onLanguageChange: (language: SupportedLanguage) => void;
  onOpenMobileMenu: () => void;
}

const LANGUAGES: SupportedLanguage[] = ['English', 'Telugu', 'Hindi', 'Tamil', 'Kannada'];

export function TopBar({
  activePage,
  settings,
  isDark,
  onToggleTheme,
  onLanguageChange,
  onOpenMobileMenu,
}: TopBarProps) {
  const { t } = useTranslation();
  const pageTitle = t(`nav.${activePage}` as TranslationKey);

  return (
    <header className="no-print sticky top-0 z-20 h-16 bg-white/85 dark:bg-[#070B0E]/85 backdrop-blur-xl border-b border-slate-200/80 dark:border-white/[0.06] flex items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 transition-colors">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] rounded-lg transition-colors"
          aria-label={t('nav.openMenu')}
        >
          <Menu className="w-5 h-5" />
        </button>
        <h1 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight truncate">
          {pageTitle}
        </h1>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <div className="hidden sm:flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap mr-1">
          <MapPin className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span className="truncate max-w-[200px]">{settings.location || t('common.noLocationSet')}</span>
        </div>

        <button
          onClick={onToggleTheme}
          className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200/80 dark:bg-[#0D1318] dark:hover:bg-[#162028] border border-slate-200/90 dark:border-white/[0.1] text-slate-600 dark:text-slate-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          aria-label={isDark ? t('nav.lightMode') : t('nav.darkMode')}
          title={isDark ? t('nav.lightMode') : t('nav.darkMode')}
        >
          {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
        </button>

        <div className="relative">
          <Globe className="pointer-events-none w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <select
            value={settings.language}
            onChange={(e) => onLanguageChange(e.target.value as SupportedLanguage)}
            aria-label={t('nav.selectLanguage')}
            className="appearance-none bg-emerald-50/70 hover:bg-emerald-50 dark:bg-[#0D1318] dark:hover:bg-[#131C23] border border-emerald-200 dark:border-white/[0.1] text-emerald-950 dark:text-slate-100 text-xs font-semibold pl-8 pr-8 py-2 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60"
          >
            {LANGUAGES.map((lang) => (
              <option key={lang} value={lang} className="bg-white text-slate-900 dark:bg-[#0D1318] dark:text-slate-100">
                {LANGUAGE_LABELS[lang]}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none w-3.5 h-3.5 text-emerald-700 dark:text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2" />
        </div>
      </div>
    </header>
  );
}
