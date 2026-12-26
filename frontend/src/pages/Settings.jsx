import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Lock, LogOut, SlidersHorizontal, UserCog } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LANGUAGE_LABELS } from '../data/translations';
import { changePassword } from '../services/api';
import LogoutModal from '../components/LogoutModal';

export default function Settings() {
  const navigate = useNavigate();
  const {
    preferences,
    updatePreferences,
    refreshWeather,
    setLanguage,
    performLogout,
    showToast,
    t,
  } = useApp();

  const [form, setForm] = useState({
    name: preferences.name,
    phone: preferences.phone,
    email: preferences.email,
    location: preferences.location,
    farmSize: preferences.farmSize,
    language: preferences.language,
    voiceRate: preferences.voiceRate,
    notifications: {
      weatherAlerts: preferences.notifications?.weatherAlerts ?? true,
      diseaseAlerts: preferences.notifications?.diseaseAlerts ?? true,
      weeklyReports: preferences.notifications?.weeklyReports ?? false,
    },
  });
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      language: preferences.language,
    }));
  }, [preferences.language]);

  const validate = () => {
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = 'Full name is required.';
    if (!form.location.trim()) nextErrors.location = 'Farm location is required.';

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!form.email.trim() || !emailPattern.test(form.email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }

    const phoneDigits = form.phone.replace(/\D/g, '');
    if (form.phone.trim() && phoneDigits.length < 10) {
      nextErrors.phone = 'Enter a valid phone number (at least 10 digits).';
    }

    if (passwords.newPassword) {
      if (!passwords.currentPassword) {
        nextErrors.currentPassword = 'Enter your current password to set a new one.';
      }
      if (passwords.newPassword.length < 6) {
        nextErrors.newPassword = 'New password must be at least 6 characters.';
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!validate()) {
      showToast('Please fix the highlighted fields.', 'error');
      return;
    }

    setSaving(true);
    try {
      const cleaned = {
        ...form,
        name: form.name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        location: form.location.trim(),
        farmSize: form.farmSize.trim(),
      };
      await updatePreferences(cleaned);
      if (cleaned.location !== preferences.location) {
        refreshWeather(cleaned.location);
      }

      if (passwords.newPassword) {
        await changePassword(passwords);
        setPasswords({ currentPassword: '', newPassword: '' });
      }

      showToast('Profile and preferences saved!', 'success');
    } catch (err) {
      showToast(err.message || 'Unable to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleLogoutConfirm = async () => {
    setLogoutOpen(false);
    await performLogout();
    navigate('/');
  };

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: '' }));
    }
  };

  const updateNotif = (key, value) => {
    setForm((prev) => ({
      ...prev,
      notifications: { ...prev.notifications, [key]: value },
    }));
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 fade-in max-w-4xl" noValidate>
      {/* Farmer Profile */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
        <h3 className="font-bold text-slate-800 text-lg mb-4 flex items-center gap-2">
          <UserCog className="w-5 h-5 text-emerald-600" />
          <span>{t('settings_profile')}</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-name" className="block text-xs font-semibold text-slate-500 mb-1">
              Full Name
            </label>
            <input
              id="set-name"
              type="text"
              value={form.name}
              onChange={(e) => updateField('name', e.target.value)}
              className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none ${
                errors.name ? 'border-rose-400' : 'border-slate-300'
              }`}
            />
            {errors.name && <p className="text-[11px] text-rose-600 mt-1">{errors.name}</p>}
          </div>

          <div>
            <label htmlFor="set-phone" className="block text-xs font-semibold text-slate-500 mb-1">
              Phone Number
            </label>
            <input
              id="set-phone"
              type="tel"
              value={form.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none ${
                errors.phone ? 'border-rose-400' : 'border-slate-300'
              }`}
            />
            {errors.phone && <p className="text-[11px] text-rose-600 mt-1">{errors.phone}</p>}
          </div>

          <div>
            <label htmlFor="set-email" className="block text-xs font-semibold text-slate-500 mb-1">
              Email Address
            </label>
            <input
              id="set-email"
              type="email"
              value={form.email}
              onChange={(e) => updateField('email', e.target.value)}
              className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none ${
                errors.email ? 'border-rose-400' : 'border-slate-300'
              }`}
            />
            {errors.email && <p className="text-[11px] text-rose-600 mt-1">{errors.email}</p>}
          </div>

          <div>
            <label
              htmlFor="set-location"
              className="block text-xs font-semibold text-slate-500 mb-1"
            >
              Farm Location
            </label>
            <input
              id="set-location"
              type="text"
              value={form.location}
              onChange={(e) => updateField('location', e.target.value)}
              className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none ${
                errors.location ? 'border-rose-400' : 'border-slate-300'
              }`}
            />
            {errors.location && (
              <p className="text-[11px] text-rose-600 mt-1">{errors.location}</p>
            )}
          </div>

          <div>
            <label htmlFor="set-size" className="block text-xs font-semibold text-slate-500 mb-1">
              Farm Size (Acres)
            </label>
            <input
              id="set-size"
              type="text"
              value={form.farmSize}
              onChange={(e) => updateField('farmSize', e.target.value)}
              placeholder="e.g. 4.5 Acres"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Preferences & Notifications */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-4">
          <h3 className="font-bold text-slate-800 text-base flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-emerald-600" />
            <span>{t('settings_language')}</span>
          </h3>
          <div>
            <label htmlFor="set-lang" className="block text-xs font-semibold text-slate-500 mb-1">
              Preferred Language
            </label>
            <select
              id="set-lang"
              value={form.language}
              onChange={(e) => {
                updateField('language', e.target.value);
                setLanguage(e.target.value);
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {Object.entries(LANGUAGE_LABELS).map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="set-voice" className="block text-xs font-semibold text-slate-500 mb-1">
              Voice Output Speed
            </label>
            <select
              id="set-voice"
              value={form.voiceRate}
              onChange={(e) => updateField('voiceRate', e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="0.85">Slow (Clear)</option>
              <option value="1">Normal</option>
              <option value="1.15">Fast</option>
            </select>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-4">
          <h3 className="font-bold text-slate-800 text-base flex items-center gap-2">
            <Bell className="w-4 h-4 text-amber-500" />
            <span>{t('settings_notifications')}</span>
          </h3>
          <label className="flex items-center justify-between text-sm cursor-pointer">
            <span className="font-medium text-slate-700">Weather Alerts</span>
            <input
              type="checkbox"
              checked={form.notifications.weatherAlerts}
              onChange={(e) => updateNotif('weatherAlerts', e.target.checked)}
              className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
            />
          </label>
          <label className="flex items-center justify-between text-sm cursor-pointer">
            <span className="font-medium text-slate-700">Disease Outbreak Alerts</span>
            <input
              type="checkbox"
              checked={form.notifications.diseaseAlerts}
              onChange={(e) => updateNotif('diseaseAlerts', e.target.checked)}
              className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
            />
          </label>
          <label className="flex items-center justify-between text-sm cursor-pointer">
            <span className="font-medium text-slate-700">Weekly Summary Reports</span>
            <input
              type="checkbox"
              checked={form.notifications.weeklyReports}
              onChange={(e) => updateNotif('weeklyReports', e.target.checked)}
              className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
            />
          </label>
        </div>
      </div>

      {/* Account Security */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-4">
        <h3 className="font-bold text-slate-800 text-base flex items-center gap-2">
          <Lock className="w-4 h-4 text-slate-600" />
          <span>{t('settings_security')}</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <input
              type="password"
              value={passwords.currentPassword}
              onChange={(e) => {
                setPasswords((prev) => ({ ...prev, currentPassword: e.target.value }));
                if (errors.currentPassword) {
                  setErrors((prev) => ({ ...prev, currentPassword: '' }));
                }
              }}
              placeholder="Current Password"
              className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                errors.currentPassword ? 'border-rose-400' : 'border-slate-300'
              }`}
            />
            {errors.currentPassword && (
              <p className="text-[11px] text-rose-600 mt-1">{errors.currentPassword}</p>
            )}
          </div>
          <div>
            <input
              type="password"
              value={passwords.newPassword}
              onChange={(e) => {
                setPasswords((prev) => ({ ...prev, newPassword: e.target.value }));
                if (errors.newPassword) {
                  setErrors((prev) => ({ ...prev, newPassword: '' }));
                }
              }}
              placeholder="New Password"
              className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                errors.newPassword ? 'border-rose-400' : 'border-slate-300'
              }`}
            />
            {errors.newPassword && (
              <p className="text-[11px] text-rose-600 mt-1">{errors.newPassword}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white font-bold text-sm rounded-xl shadow-sm transition cursor-pointer"
          >
            {saving ? 'Saving...' : t('save_changes')}
          </button>
          <button
            type="button"
            onClick={() => setLogoutOpen(true)}
            className="px-5 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold text-sm rounded-xl border border-rose-200 inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t('logout')}</span>
          </button>
        </div>
      </div>

      <LogoutModal
        open={logoutOpen}
        onCancel={() => setLogoutOpen(false)}
        onConfirm={handleLogoutConfirm}
      />
    </form>
  );
}
