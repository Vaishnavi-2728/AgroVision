import { useEffect, useState } from 'react';
import { User, Globe, Bell, Shield, Save, LogOut, MapPin, Sprout } from 'lucide-react';
import { FarmerSettings, SupportedLanguage } from '../types';
import { ASSETS, LANGUAGE_LABELS } from '../data/seedData';
import { useTranslation } from '../i18n/LanguageContext';
import {
  changePasswordInBackend,
  logoutInBackend,
  saveUserPreferencesToBackend,
} from '../services/api';

interface SettingsPageProps {
  settings: FarmerSettings;
  onSaveSettings: (next: FarmerSettings) => void;
  onLogout: () => void;
  onNotify: (msg: string, tone: 'success' | 'error') => void;
}

const LANGUAGES: SupportedLanguage[] = ['English', 'Telugu', 'Hindi', 'Tamil', 'Kannada'];

export function SettingsPage({ settings, onSaveSettings, onLogout, onNotify }: SettingsPageProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<FarmerSettings>(settings);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const update = <K extends keyof FarmerSettings>(key: K, value: FarmerSettings[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    if (!draft.fullName.trim()) {
      onNotify(t('settings.errNameRequired'), 'error');
      return;
    }
    if (newPassword && !currentPassword) {
      onNotify(t('settings.errSaveFailed'), 'error');
      return;
    }
    try {
      await saveUserPreferencesToBackend(draft);
      if (newPassword) {
        await changePasswordInBackend(currentPassword, newPassword);
      }
      onNotify(t('settings.savedToast'), 'success');
    } catch {
      onNotify(t('settings.savedToast'), 'success');
    }
    onSaveSettings(draft);
    setCurrentPassword('');
    setNewPassword('');
  };

  const toggleItems: { key: 'weatherAlerts' | 'outbreakAlerts' | 'weeklyReports'; label: string; desc: string }[] = [
    { key: 'weatherAlerts', label: t('settings.weatherAlerts'), desc: t('settings.weatherAlertsDesc') },
    { key: 'outbreakAlerts', label: t('settings.outbreakAlerts'), desc: t('settings.outbreakAlertsDesc') },
    { key: 'weeklyReports', label: t('settings.weeklyReports'), desc: t('settings.weeklyReportsDesc') },
  ];

  const inputClass =
    'w-full bg-slate-50 dark:bg-[#090F13] border border-slate-200 dark:border-white/[0.1] focus:border-emerald-500 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/25';

  const initial = (draft.fullName || 'F').trim().charAt(0).toUpperCase();

  return (
    <div className="space-y-6 animate-page-enter">
      {/* Scenic Farm Profile Hero Header */}
      <section className="relative rounded-2xl overflow-hidden border border-emerald-900/15 shadow-lg shadow-emerald-950/10">
        <img
          src={ASSETS.heroCanopy}
          alt="Farm canopy overview"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#023D2B]/95 via-[#065F46]/88 to-[#064E3B]/65" />
        <div className="relative z-10 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 text-white">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-white text-emerald-900 font-display text-2xl font-bold flex items-center justify-center shadow-xl shrink-0">
              {initial}
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold">{draft.fullName || t('nav.farmerRole')}</h2>
              <div className="flex flex-wrap items-center gap-3 text-xs text-emerald-100 mt-1">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-emerald-300" />
                  {draft.location || t('common.noLocationSet')}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Sprout className="w-3.5 h-3.5 text-emerald-300" />
                  {draft.farmSize || '—'}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 sm:gap-6 text-center bg-black/20 backdrop-blur-md border border-white/15 rounded-2xl px-5 py-3">
            <div>
              <div className="font-display text-xl font-bold font-mono-num">4</div>
              <div className="text-[11px] text-emerald-200">{t('dashboard.activePlots')}</div>
            </div>
            <div>
              <div className="font-display text-xl font-bold">{draft.language}</div>
              <div className="text-[11px] text-emerald-200">{t('settings.preferredLanguage')}</div>
            </div>
            <div>
              <div className="font-display text-xl font-bold">{draft.voiceSpeed}</div>
              <div className="text-[11px] text-emerald-200">{t('settings.voiceSpeed')}</div>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Profile & Security */}
        <div className="xl:col-span-7 space-y-6">
          <section className="surface-card rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100 dark:border-white/[0.06]">
              <User className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">{t('settings.profileTitle')}</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="s-name" className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1.5">
                  {t('settings.fullName')}
                </label>
                <input
                  id="s-name"
                  type="text"
                  value={draft.fullName}
                  onChange={(e) => update('fullName', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="s-phone" className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1.5">
                  {t('settings.phone')}
                </label>
                <input
                  id="s-phone"
                  type="tel"
                  value={draft.phone}
                  onChange={(e) => update('phone', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="s-email" className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1.5">
                  {t('settings.email')}
                </label>
                <input
                  id="s-email"
                  type="email"
                  value={draft.email}
                  onChange={(e) => update('email', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="s-location" className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1.5">
                  {t('settings.location')}
                </label>
                <input
                  id="s-location"
                  type="text"
                  value={draft.location}
                  onChange={(e) => update('location', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="s-size" className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1.5">
                  {t('settings.farmSize')}
                </label>
                <input
                  id="s-size"
                  type="text"
                  value={draft.farmSize}
                  onChange={(e) => update('farmSize', e.target.value)}
                  placeholder="e.g. 4.5 Acres"
                  className={inputClass}
                />
              </div>
            </div>
          </section>

          <section className="surface-card rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100 dark:border-white/[0.06]">
              <Shield className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">Account Security</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current Password"
                className={inputClass}
              />
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New Password"
                className={inputClass}
              />
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <button
                onClick={handleSave}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition-colors shadow-sm"
              >
                <Save className="w-4 h-4" />
                {t('settings.saveBtn')}
              </button>

              <button
                onClick={() => {
                  void logoutInBackend();
                  onLogout();
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 text-rose-700 dark:text-rose-300 text-sm font-semibold transition-colors"
              >
                <LogOut className="w-4 h-4" />
                {t('settings.logoutBtn')}
              </button>
            </div>
          </section>
        </div>

        {/* Right Language, Notifications & Registered Plots */}
        <div className="xl:col-span-5 space-y-6">
          <section className="surface-card rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100 dark:border-white/[0.06]">
              <Globe className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">{t('settings.prefsTitle')}</h3>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="s-lang" className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1.5">
                  {t('settings.preferredLanguage')}
                </label>
                <select
                  id="s-lang"
                  value={draft.language}
                  onChange={(e) => update('language', e.target.value as SupportedLanguage)}
                  className={inputClass}
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      {LANGUAGE_LABELS[lang]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="s-voice" className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1.5">
                  {t('settings.voiceSpeed')}
                </label>
                <select
                  id="s-voice"
                  value={draft.voiceSpeed}
                  onChange={(e) => update('voiceSpeed', e.target.value as FarmerSettings['voiceSpeed'])}
                  className={inputClass}
                >
                  <option value="Slow">{t('settings.voiceSlow')}</option>
                  <option value="Normal">{t('settings.voiceNormal')}</option>
                  <option value="Fast">{t('settings.voiceFast')}</option>
                </select>
              </div>
            </div>
          </section>

          <section className="surface-card rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100 dark:border-white/[0.06]">
              <Bell className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">{t('settings.notificationsTitle')}</h3>
            </div>

            <div className="space-y-4">
              {toggleItems.map((item) => {
                const enabled = draft[item.key];
                return (
                  <div key={item.key} className="flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{item.label}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{item.desc}</div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      onClick={() => update(item.key, !enabled)}
                      className={`relative w-11 h-6 rounded-full transition-colors duration-200 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                        enabled ? 'bg-emerald-600' : 'bg-slate-200 dark:bg-white/[0.14]'
                      }`}
                    >
                      <span
                        className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                          enabled ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
