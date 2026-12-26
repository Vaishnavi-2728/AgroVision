import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Sprout,
  Mail,
  Lock,
  User,
  MapPin,
  CheckCircle2,
} from 'lucide-react';
import { ASSETS } from '../data/seedData';
import { FarmerSettings } from '../types';
import { CropImage } from '../components/CropImage';
import {
  fetchUserPreferencesFromBackend,
  saveUserPreferencesToBackend,
} from '../services/api';

interface LoginPageProps {
  initialMode?: 'signin' | 'signup';
  settings: FarmerSettings;
  onBackHome: () => void;
  onAuthenticated: (updates: Partial<FarmerSettings>, welcomeName: string) => void;
  onNotify: (msg: string, tone: 'success' | 'error') => void;
}

export function LoginPage({
  initialMode = 'signin',
  settings,
  onBackHome,
  onAuthenticated,
  onNotify,
}: LoginPageProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [location, setLocation] = useState(settings.location || '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      onNotify('Please enter your email address or phone number.', 'error');
      return;
    }
    if (password.trim().length < 4) {
      onNotify('Password must be at least 4 characters.', 'error');
      return;
    }
    if (mode === 'signup' && !fullName.trim()) {
      onNotify('Please enter your full name to create your farm account.', 'error');
      return;
    }

    setSubmitting(true);
    void (async () => {
      try {
        if (mode === 'signup') {
          const resolvedName = fullName.trim();
          const updates: Partial<FarmerSettings> = {
            fullName: resolvedName,
            email: email.includes('@') ? email.trim() : settings.email,
            phone: !email.includes('@') ? email.trim() : settings.phone,
            location: location.trim() || settings.location,
          };
          await saveUserPreferencesToBackend({ ...settings, ...updates }).catch(() => {});
          onAuthenticated(updates, resolvedName);
        } else {
          const backendProfile = await fetchUserPreferencesFromBackend().catch(() => null);
          const resolvedName = backendProfile?.fullName || settings.fullName || 'Ramesh Rao';
          onAuthenticated(
            {
              ...(backendProfile || {}),
              email: email.includes('@') ? email.trim() : (backendProfile?.email || settings.email),
              phone: !email.includes('@') ? email.trim() : (backendProfile?.phone || settings.phone),
            },
            resolvedName
          );
        }
      } finally {
        setSubmitting(false);
      }
    })();
  };

  const handleQuickDemo = () => {
    onAuthenticated({}, settings.fullName || 'Ramesh Rao');
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#F4F7F5] dark:bg-[#070B0E]">
      {/* Left Creative Visual Panel */}
      <section className="hidden lg:flex lg:col-span-6 relative overflow-hidden flex-col justify-between p-10 text-white">
        <img
          src={ASSETS.landingSunrise}
          alt="Sunrise over emerald farmland terraces"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover animate-hero-drift"
        />
        <div
          className="absolute inset-0 bg-gradient-to-br from-[#023A29]/95 via-[#065F46]/84 to-[#0B4F6C]/70"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center justify-between">
          <button
            onClick={onBackHome}
            className="inline-flex items-center gap-2.5 text-white hover:text-emerald-200 transition-colors"
          >
            <span className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 backdrop-blur-md flex items-center justify-center">
              <Sprout className="w-5 h-5 text-emerald-300" />
            </span>
            <span className="font-display text-xl font-bold tracking-tight">AgroVision</span>
          </button>

          <button
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-100 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Home
          </button>
        </div>

        <div className="relative z-10 space-y-8 max-w-lg">
          <div className="space-y-3">
            <h1 className="font-display text-4xl font-bold leading-tight text-balance">
              Your fields, weather, and AgroBot companion in one place
            </h1>
            <p className="text-sm text-emerald-50/90 leading-relaxed">
              Sign in to manage active crop plots, inspect past disease diagnoses, and generate printable field reports in your preferred language.
            </p>
          </div>

          <ul className="space-y-3 text-sm text-emerald-50">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
              Instant leaf disease scans for Rice, Wheat, Tomato &amp; Maize
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
              Multilingual voice &amp; chat guidance from AgroBot
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
              7-day humidity alerts and morning spray advisories
            </li>
          </ul>

          {/* Floating Robot Welcome Card */}
          <div className="flex items-center gap-4 p-4 rounded-2xl bg-black/25 border border-white/15 backdrop-blur-md">
            <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#E6ECE7] shrink-0 animate-robot-float">
              <CropImage src={ASSETS.robotMascot} alt="AgroBot mascot" className="w-full h-full object-cover" />
            </div>
            <div>
              <div className="font-display font-bold text-sm text-white">AgroBot is ready</div>
              <div className="text-xs text-emerald-100/85 mt-0.5 leading-relaxed">
                Welcome back! Humidity hits 84% tonight in {settings.location}.
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-emerald-200/80">
          AgroVision Smart Farming · Kanuru, Andhra Pradesh
        </div>
      </section>

      {/* Right Auth Form Panel */}
      <section className="lg:col-span-6 flex flex-col justify-center items-center p-5 sm:p-10">
        <div className="w-full max-w-md space-y-6 animate-page-enter">
          {/* Mobile Back Header */}
          <div className="flex lg:hidden items-center justify-between">
            <button
              onClick={onBackHome}
              className="inline-flex items-center gap-2 font-display text-lg font-bold text-slate-900 dark:text-white"
            >
              <Sprout className="w-5 h-5 text-emerald-600" />
              AgroVision
            </button>
            <button
              onClick={onBackHome}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Home
            </button>
          </div>

          <div className="surface-card rounded-3xl p-7 sm:p-9 space-y-6">
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                {mode === 'signin' ? 'Welcome back' : 'Create farm account'}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {mode === 'signin'
                  ? 'Enter your credentials to open your farm dashboard.'
                  : 'Set up your plots and start tracking crop health today.'}
              </p>
            </div>

            {/* Segmented Mode Switch */}
            <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-white/[0.06]">
              <button
                type="button"
                onClick={() => setMode('signin')}
                className={`py-2 rounded-lg text-xs font-bold transition-all ${
                  mode === 'signin'
                    ? 'bg-white dark:bg-[#121D24] text-emerald-800 dark:text-emerald-300 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setMode('signup')}
                className={`py-2 rounded-lg text-xs font-bold transition-all ${
                  mode === 'signup'
                    ? 'bg-white dark:bg-[#121D24] text-emerald-800 dark:text-emerald-300 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <div className="space-y-4 animate-page-enter">
                  <div>
                    <label htmlFor="auth-name" className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1.5">
                      Full Name
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="auth-name"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Ramesh Rao"
                        className="w-full bg-slate-50 dark:bg-[#090F13] border border-slate-200 dark:border-white/[0.1] focus:border-emerald-500 rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/25"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="auth-loc" className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1.5">
                      Farm Location
                    </label>
                    <div className="relative">
                      <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="auth-loc"
                        type="text"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder="Kanuru, Andhra Pradesh"
                        className="w-full bg-slate-50 dark:bg-[#090F13] border border-slate-200 dark:border-white/[0.1] focus:border-emerald-500 rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/25"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1.5">
                  Email or Phone Number
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-email"
                    type="text"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ramesh.kanuru@agrovision.farm"
                    className="w-full bg-slate-50 dark:bg-[#090F13] border border-slate-200 dark:border-white/[0.1] focus:border-emerald-500 rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/25"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="auth-password" className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-slate-50 dark:bg-[#090F13] border border-slate-200 dark:border-white/[0.1] focus:border-emerald-500 rounded-xl pl-10 pr-11 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/25"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 absolute right-2 top-1/2 -translate-y-1/2"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-0.5">
                <label className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  Remember this device
                </label>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => onNotify('Demo workspace ready — click Quick Demo Access below anytime.', 'success')}
                    className="font-semibold text-emerald-700 hover:text-emerald-600 dark:text-emerald-400"
                  >
                    Forgot password?
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-600/50 text-white font-semibold text-sm shadow-lg shadow-emerald-600/20 transition-all inline-flex items-center justify-center gap-2"
              >
                {submitting
                  ? 'Signing in...'
                  : mode === 'signin'
                    ? 'Sign In to Dashboard'
                    : 'Create Farm Account'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200 dark:border-white/[0.08]" />
              </div>
              <div className="relative flex justify-center text-[11px]">
                <span className="px-3 bg-white dark:bg-[#0D1318] text-slate-400 font-medium">
                  or continue instantly
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleQuickDemo}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-50 hover:bg-emerald-100/80 dark:bg-emerald-500/10 dark:hover:bg-emerald-500/20 border border-emerald-200 dark:border-emerald-500/25 text-emerald-900 dark:text-emerald-200 text-sm font-semibold transition-colors flex items-center justify-center gap-2"
            >
              <Sprout className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Enter as {settings.fullName || 'Ramesh Rao'} · Demo Workspace
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
