import { useState } from 'react';
import {
  ArrowRight,
  Camera,
  CloudSun,
  FileBarChart2,
  ShieldCheck,
  Sprout,
  CheckCircle2,
  Sun,
  Moon,
} from 'lucide-react';
import { ASSETS } from '../data/seedData';
import { PageId } from '../types';
import { CropImage } from '../components/CropImage';

interface HomePageProps {
  onGoLogin: (mode?: 'signin' | 'signup') => void;
  onEnterApp: (page?: PageId) => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

const CROP_SPOTLIGHTS = [
  {
    id: 'rice',
    name: 'Rice (Paddy)',
    threat: 'Rice Leaf Blast',
    detail: 'Spots diamond-shaped grey lesions early before humid monsoon nights accelerate spread across paddy borders.',
    tip: 'Pause excess nitrogen and schedule Tricyclazole sprays in calm morning windows.',
    image: ASSETS.riceLeaf,
  },
  {
    id: 'tomato',
    name: 'Tomato',
    threat: 'Early Blight',
    detail: 'Identifies concentric target-ring spots on lower shaded leaves before defoliation impacts fruit yield.',
    tip: 'Prune lower leaflets, mulch soil, and shift strictly to root-zone drip irrigation.',
    image: ASSETS.tomatoLeaf,
  },
  {
    id: 'wheat',
    name: 'Wheat',
    threat: 'Tan Spot',
    detail: 'Flags oval tan necrotic flecks with yellow chlorotic halos favored by prolonged morning dew.',
    tip: 'Rotate with legumes post-harvest and clear infected crop residue cleanly.',
    image: ASSETS.wheatLeaf,
  },
  {
    id: 'maize',
    name: 'Corn (Maize)',
    threat: 'Canopy Health Verification',
    detail: 'Confirms healthy chlorophyll balance, clean parallel venation, and absence of rust pustules or borers.',
    tip: 'Maintain weekly scouting around perimeter rows and knee-high zinc nutrition.',
    image: ASSETS.maizeLeaf,
  },
];

const WORKFLOW_STEPS = [
  {
    num: '01.',
    title: 'Capture a Leaf Photo',
    desc: 'Upload directly from your phone camera or choose a field specimen inside Disease Detection.',
  },
  {
    num: '02.',
    title: 'Get Instant Diagnosis & Risk',
    desc: 'Review pathogen identification, confidence breakdown, and local Kanuru humidity impact within seconds.',
  },
  {
    num: '03.',
    title: 'Act With Safe Protocols',
    desc: 'Follow tailored organic or targeted treatments, ask AgroBot in your language, and export PDF reports.',
  },
];

export function HomePage({ onGoLogin, onEnterApp, isDark, onToggleTheme }: HomePageProps) {
  const [activeCropId, setActiveCropId] = useState(CROP_SPOTLIGHTS[0].id);
  const activeCrop = CROP_SPOTLIGHTS.find((c) => c.id === activeCropId) ?? CROP_SPOTLIGHTS[0];

  return (
    <div className="min-h-screen bg-[#F4F7F5] dark:bg-[#070B0E] text-slate-900 dark:text-slate-100 transition-colors">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 h-16 bg-white/85 dark:bg-[#070B0E]/85 backdrop-blur-xl border-b border-slate-200/80 dark:border-white/[0.06]">
        <div className="max-w-[1280px] mx-auto h-full px-5 sm:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single wordmark */}
          <a
            href="#top"
            className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 flex items-center gap-2.5"
          >
            <span className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
              <Sprout className="w-4.5 h-4.5 stroke-[2.3]" />
            </span>
            AgroVision
          </a>

          {/* Zone 2: Clean single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#features" className="hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#workflow" className="hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#crops" className="hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0">
              Crop Library
            </a>
            <a href="#assistant" className="hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0">
              AgroBot
            </a>
          </nav>

          {/* Zone 3: 1 primary CTA (+ subtle icon theme switch) */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={onToggleTheme}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={() => onGoLogin('signin')}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors shadow-sm whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="relative overflow-hidden min-h-[600px] lg:min-h-[650px] flex items-center">
          <img
            src={ASSETS.landingSunrise}
            alt="Golden sunrise illuminating terraced rice paddy farms in Andhra Pradesh"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover animate-hero-drift"
          />
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#03261B]/92 via-[#063E2C]/76 to-[#063E2C]/22"
            aria-hidden="true"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#03261B]/65 via-transparent to-transparent"
            aria-hidden="true"
          />

          <div className="relative z-10 w-full max-w-[1280px] mx-auto px-5 sm:px-8 py-20 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-6 animate-page-enter">
              <div className="text-xs font-semibold text-emerald-200 tracking-wide">
                Kanuru, Andhra Pradesh · Multilingual Field Companion
              </div>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[58px] font-bold text-white leading-[1.08] tracking-tight text-balance">
                Protect every harvest with sharper field intelligence
              </h1>
              <p className="text-base sm:text-lg text-emerald-50/90 leading-relaxed max-w-xl">
                Detect leaf diseases in seconds, plan foliar sprays around real humidity swings, and chat with AgroBot in English, Telugu, Hindi, Tamil, or Kannada.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <button
                  onClick={() => onEnterApp('dashboard')}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-950 font-bold text-sm shadow-xl shadow-black/20 transition-all active:scale-[0.98] whitespace-nowrap"
                >
                  Open Dashboard
                  <ArrowRight className="w-4 h-4 text-emerald-700" />
                </button>
                <button
                  onClick={() => onGoLogin('signup')}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-semibold text-sm backdrop-blur-md transition-all whitespace-nowrap"
                >
                  Create Free Farm Account
                </button>
              </div>
            </div>

            {/* Right Interactive AgroBot Hero Preview */}
            <div className="lg:col-span-5 flex justify-center lg:justify-end animate-card-rise stagger-2">
              <div className="relative bg-white/95 dark:bg-[#0D161A]/95 backdrop-blur-xl rounded-3xl p-6 shadow-2xl border border-white/40 dark:border-white/[0.1] max-w-sm w-full">
                <div className="flex items-center gap-4">
                  <div className="relative w-20 h-20 rounded-2xl overflow-hidden bg-[#E6ECE7] shrink-0 border border-emerald-200 animate-robot-float">
                    <CropImage
                      src={ASSETS.robotMascot}
                      alt="AgroBot friendly agricultural assistant"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div>
                    <div className="font-display text-lg font-bold text-slate-900 dark:text-white">Meet AgroBot</div>
                    <div className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold mt-0.5">
                      Voice &amp; Chat Agronomy Advisor
                    </div>
                  </div>
                </div>

                <p className="mt-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  &ldquo;Humidity hits 84% tonight in Kanuru. Check lower Tomato leaves and spray before 9:30 AM for best protection.&rdquo;
                </p>

                <button
                  onClick={() => onEnterApp('assistant')}
                  className="mt-5 w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2"
                >
                  Chat With AgroBot
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Asymmetric Capabilities Bento Grid */}
        <section id="features" className="max-w-[1280px] mx-auto px-5 sm:px-8 py-20 space-y-10">
          <div className="max-w-2xl">
            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-2">
              Built for daily farm decisions
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white tracking-tight text-balance">
              Everything your fields need in one workspace
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
            {/* Marquee Wide Card */}
            <div className="md:col-span-7 surface-card rounded-3xl overflow-hidden grid grid-cols-1 sm:grid-cols-12 group">
              <div className="sm:col-span-6 p-7 flex flex-col justify-between">
                <div>
                  <Camera className="w-6 h-6 text-emerald-600 dark:text-emerald-400 mb-4" />
                  <h3 className="font-display text-2xl font-bold text-slate-900 dark:text-white leading-tight">
                    Instant Leaf Disease Detection
                  </h3>
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    Upload a leaf photo or use your mobile camera to pinpoint fungal blast, early blight, tan spot, or healthy foliage with organic and targeted treatment steps.
                  </p>
                </div>
                <button
                  onClick={() => onEnterApp('detection')}
                  className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:text-emerald-600 dark:text-emerald-400 self-start"
                >
                  Try Plant Scanner
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
              <div className="sm:col-span-6 relative min-h-[240px] overflow-hidden">
                <CropImage
                  src={ASSETS.tomatoLeaf}
                  alt="Macro tomato leaf showing concentric early blight rings"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
            </div>

            {/* Weather & Spray Card */}
            <div className="md:col-span-5 surface-card rounded-3xl p-7 flex flex-col justify-between bg-gradient-to-br from-[#0F766E] to-[#0B4F6C] text-white border-transparent">
              <div>
                <CloudSun className="w-6 h-6 text-amber-200 mb-4" />
                <h3 className="font-display text-2xl font-bold leading-tight">
                  Weather &amp; Spray Timing
                </h3>
                <p className="mt-3 text-sm text-teal-50/90 leading-relaxed">
                  Track 7-day forecasts, hourly dew-point curves, wind gusts, and optimal morning spray windows so treatments never wash away.
                </p>
              </div>
              <button
                onClick={() => onEnterApp('weather')}
                className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-white hover:text-teal-100 self-start"
              >
                View 7-Day Advisory
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* AgroBot Companion Card */}
            <div id="assistant" className="md:col-span-5 surface-card rounded-3xl p-7 flex items-center gap-5">
              <div className="w-24 h-24 rounded-2xl overflow-hidden bg-[#E6ECE7] shrink-0 border border-slate-200/80 dark:border-white/[0.1]">
                <CropImage
                  src={ASSETS.robotMascot}
                  alt="AgroBot agricultural robot"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Multilingual AgroBot
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Speak or type questions in 5 Indian languages with instant read-aloud answers.
                </p>
                <button
                  onClick={() => onEnterApp('assistant')}
                  className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400"
                >
                  Open Assistant
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Reports & History Card */}
            <div className="md:col-span-7 surface-card rounded-3xl p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="max-w-md">
                <FileBarChart2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 mb-3" />
                <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Field History &amp; Printable PDF Reports
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Archive every scan with confidence trends, compare past seasons in gallery or table views, and export clean PDF summaries for agronomists or buyers.
                </p>
              </div>
              <button
                onClick={() => onEnterApp('reports')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
              >
                Explore Reports
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        {/* How It Works Section */}
        <section id="workflow" className="border-y border-slate-200/80 dark:border-white/[0.06] bg-white dark:bg-[#0A1014]">
          <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-20 space-y-12">
            <div className="max-w-xl">
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white tracking-tight">
                From leaf spot to recovery plan in three steps
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
              {WORKFLOW_STEPS.map((step) => (
                <div key={step.num} className="space-y-3 pt-4 border-t border-emerald-500/35">
                  <div className="font-mono-num text-sm font-bold text-emerald-700 dark:text-emerald-400">
                    {step.num}
                  </div>
                  <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                    {step.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {step.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Interactive Crop Library Spotlight */}
        <section id="crops" className="max-w-[1280px] mx-auto px-5 sm:px-8 py-20 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white tracking-tight">
                Local crop protection library
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5">
                Inspect regional disease signs across major Andhra Pradesh crops.
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-white/[0.06] overflow-x-auto">
              {CROP_SPOTLIGHTS.map((crop) => (
                <button
                  key={crop.id}
                  onClick={() => setActiveCropId(crop.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                    activeCropId === crop.id
                      ? 'bg-white dark:bg-[#121D24] text-emerald-800 dark:text-emerald-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {crop.name}
                </button>
              ))}
            </div>
          </div>

          <div
            key={activeCrop.id}
            className="surface-card rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch animate-page-enter"
          >
            <div className="lg:col-span-6 relative min-h-[280px] lg:min-h-[360px]">
              <CropImage
                src={activeCrop.image}
                alt={`${activeCrop.name} leaf specimen`}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="lg:col-span-6 p-8 sm:p-10 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  {activeCrop.name} · Regional Focus
                </div>
                <h3 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
                  {activeCrop.threat}
                </h3>
                <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                  {activeCrop.detail}
                </p>
                <div className="flex items-start gap-2.5 pt-2 text-sm text-slate-800 dark:text-slate-200 font-medium">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-1 shrink-0" />
                  <span>{activeCrop.tip}</span>
                </div>
              </div>

              <div>
                <button
                  onClick={() => onEnterApp('detection')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors"
                >
                  Scan This Crop
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom Conversion Band */}
        <section className="max-w-[1280px] mx-auto px-5 sm:px-8 pb-20">
          <div className="rounded-3xl bg-gradient-to-r from-[#064E3B] via-[#047857] to-[#0F766E] p-8 sm:p-12 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-8 shadow-xl shadow-emerald-950/15">
            <div className="max-w-xl space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-200">
                <ShieldCheck className="w-4 h-4" />
                Ready for the 2026 season
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold leading-tight">
                Start monitoring your plots with AgroVision today
              </h2>
              <p className="text-sm text-emerald-50/90 leading-relaxed">
                Sign in to track your fields, save pathology reports, and get local weather advisories personalized to your acres.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <button
                onClick={() => onGoLogin('signup')}
                className="px-6 py-3.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-950 font-bold text-sm transition-colors whitespace-nowrap"
              >
                Create Account
              </button>
              <button
                onClick={() => onGoLogin('signin')}
                className="px-6 py-3.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-semibold text-sm transition-colors whitespace-nowrap"
              >
                Sign In
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200/80 dark:border-white/[0.06] bg-white dark:bg-[#070B0E]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2 font-display text-sm font-bold text-slate-900 dark:text-white">
            <Sprout className="w-4 h-4 text-emerald-600" />
            AgroVision
            <span className="font-sans font-normal text-slate-400">· Kanuru, Andhra Pradesh</span>
          </div>
          <div className="flex items-center gap-6">
            <button onClick={() => onEnterApp('dashboard')} className="hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors">
              Dashboard
            </button>
            <button onClick={() => onEnterApp('detection')} className="hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors">
              Disease Detection
            </button>
            <button onClick={() => onEnterApp('assistant')} className="hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors">
              AgroBot
            </button>
            <button onClick={() => onGoLogin('signin')} className="hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors">
              Sign In
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
