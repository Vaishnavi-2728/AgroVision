import { useState } from 'react';
import {
  Camera,
  MessageSquare,
  FileText,
  AlertTriangle,
  ArrowRight,
  Microscope,
  CheckCircle2,
  Bug,
  Droplets,
  Wind,
  CloudSun,
  Sun,
  Check,
  TrendingUp,
  MapPin,
  Sprout,
} from 'lucide-react';
import { AnalysisRecord, FarmerSettings, PageId } from '../types';
import { ASSETS, NAV_TRANSLATIONS, WEEKLY_FORECAST } from '../data/seedData';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { StatusLabel } from '../components/StatusLabel';
import { CropImage } from '../components/CropImage';
import { useTranslation } from '../i18n/LanguageContext';

interface DashboardPageProps {
  records: AnalysisRecord[];
  settings: FarmerSettings;
  onNavigate: (page: PageId) => void;
  onInspectRecord: (record: AnalysisRecord) => void;
}

const INITIAL_TASKS = [
  { id: 't1', title: 'Inspect Tomato lower leaflets for concentric rings', plot: 'Plot C · Tomato', window: 'Before 10:00 AM', done: false },
  { id: 't2', title: 'Apply preventive Tricyclazole spray on paddy border', plot: 'Plot A · Rice', window: '06:30 – 09:30 AM', done: true },
  { id: 't3', title: 'Run drip irrigation cycle (root zone only)', plot: 'All Plots', window: '07:00 AM', done: true },
  { id: 't4', title: 'Capture daylight follow-up photo of Wheat tips', plot: 'Plot B · Wheat', window: 'Afternoon', done: false },
];

const FIELD_PLOTS = [
  {
    id: 'plot-a',
    name: 'North Paddy Block',
    crop: 'Rice (Paddy)',
    stage: 'Tillering · Day 48',
    area: '1.8 Acres',
    moisture: 76,
    health: 'Watch',
    image: ASSETS.riceLeaf,
  },
  {
    id: 'plot-b',
    name: 'East Ridge Field',
    crop: 'Wheat',
    stage: 'Stem Elongation',
    area: '0.9 Acres',
    moisture: 58,
    health: 'Attention',
    image: ASSETS.wheatLeaf,
  },
  {
    id: 'plot-c',
    name: 'Drip Line Block',
    crop: 'Tomato',
    stage: 'Flowering · Week 7',
    area: '1.1 Acres',
    moisture: 64,
    health: 'Action',
    image: ASSETS.tomatoLeaf,
  },
  {
    id: 'plot-d',
    name: 'Canal South Plot',
    crop: 'Corn (Maize)',
    stage: 'Vegetative V6',
    area: '0.7 Acres',
    moisture: 69,
    health: 'Healthy',
    image: ASSETS.maizeLeaf,
  },
];

export function DashboardPage({
  records,
  settings,
  onNavigate,
  onInspectRecord,
}: DashboardPageProps) {
  const { t: tr } = useTranslation();
  const t = NAV_TRANSLATIONS[settings.language];
  const today = WEEKLY_FORECAST[0];

  const [tasks, setTasks] = useState(INITIAL_TASKS);
  const completedCount = tasks.filter((x) => x.done).length;

  const totalCount = records.length;
  const healthyCount = records.filter((r) => r.status === 'Healthy').length;
  const diseaseCount = records.filter((r) => r.status === 'Diseased').length;
  const uncertainCount = records.filter((r) => r.status === 'Uncertain').length;

  const recentRecords = records.slice(0, 5);

  // Donut chart percentages
  const safeTotal = Math.max(totalCount, 1);
  const healthyPct = Math.round((healthyCount / safeTotal) * 100);
  const diseasePct = Math.round((diseaseCount / safeTotal) * 100);
  const uncertainPct = Math.max(0, 100 - healthyPct - diseasePct);

  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const healthyLen = (healthyPct / 100) * circumference;
  const diseaseLen = (diseasePct / 100) * circumference;
  const uncertainLen = (uncertainPct / 100) * circumference;

  // Weather sparkline
  const pts = today.hourlyTemps;
  const minT = Math.min(...pts.map((p) => p.temp)) - 1;
  const maxT = Math.max(...pts.map((p) => p.temp)) + 1;
  const svgW = 280;
  const svgH = 74;
  const pathPoints = pts.map((p, i) => {
    const x = (i / (pts.length - 1)) * svgW;
    const y = svgH - ((p.temp - minT) / (maxT - minT)) * (svgH - 18) - 8;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const linePath = `M ${pathPoints.join(' L ')}`;
  const areaPath = `${linePath} L ${svgW},${svgH} L 0,${svgH} Z`;

  return (
    <div className="space-y-6 animate-page-enter">
      {/* Cinematic Hero Banner */}
      <section className="relative rounded-2xl overflow-hidden border border-emerald-900/15 shadow-xl shadow-emerald-950/10 min-h-[264px] flex items-center">
        <img
          src={ASSETS.heroCanopy}
          alt="Terraced emerald rice paddy fields in Andhra Pradesh at twilight"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover animate-hero-drift"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#024A34]/95 via-[#056A49]/85 to-[#064E3B]/40"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#022C22]/55 via-transparent to-transparent"
          aria-hidden="true"
        />

        <div className="relative z-10 w-full p-6 sm:p-9 lg:p-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-200 mb-2.5 tracking-wide">
              <MapPin className="w-3.5 h-3.5" />
              Crop Health Intelligence · {settings.location}
            </div>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold text-white leading-[1.1] tracking-tight text-balance">
              {tr('dashboard.welcomeTitle', { name: settings.fullName || tr('nav.farmerRole') })}
            </h2>
            <p className="mt-3 text-sm sm:text-[15px] text-emerald-50/90 leading-relaxed max-w-xl">
              {tr('dashboard.welcomeSubtitle')}
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                onClick={() => onNavigate('detection')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-900 font-semibold text-sm transition-all duration-200 shadow-lg shadow-emerald-950/20 active:scale-[0.98] whitespace-nowrap"
              >
                <Camera className="w-4 h-4 text-emerald-700" />
                {t.analyzePlant}
              </button>
              <button
                onClick={() => onNavigate('assistant')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-medium text-sm backdrop-blur-md transition-all duration-200 active:scale-[0.98] whitespace-nowrap"
              >
                <MessageSquare className="w-4 h-4 text-emerald-200" />
                {t.askAssistant}
              </button>
              <button
                onClick={() => onNavigate('reports')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-white font-semibold text-sm shadow-lg shadow-amber-950/20 transition-all duration-200 active:scale-[0.98] whitespace-nowrap"
              >
                <FileText className="w-4 h-4" />
                {t.viewReports}
              </button>
            </div>
          </div>

          {/* Right Compact Snapshot Overlay inside Hero */}
          <div className="hidden lg:grid grid-cols-2 gap-3 shrink-0 bg-black/25 backdrop-blur-md border border-white/15 rounded-2xl p-4 min-w-[260px]">
            <div>
              <div className="text-[11px] font-medium text-emerald-200/85">{tr('dashboard.activePlots')}</div>
              <div className="font-display text-2xl font-bold text-white mt-0.5 font-mono-num">4</div>
              <div className="text-[11px] text-emerald-100/75">{settings.farmSize || '—'}</div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-emerald-200/85">{tr('weather.sprayAdvisory')}</div>
              <div className="font-display text-2xl font-bold text-emerald-300 mt-0.5">{today.sprayRating}</div>
              <div className="text-[11px] text-emerald-100/75">06:30 – 09:30 AM</div>
            </div>
            <div className="col-span-2 pt-2.5 border-t border-white/15 flex items-center justify-between text-xs text-emerald-100">
              <span className="inline-flex items-center gap-1.5">
                <Sun className="w-3.5 h-3.5 text-amber-300" />
                {today.high}°C {today.condition}
              </span>
              <span className="font-mono-num text-sky-200">RH {today.humidity}% → 84%</span>
            </div>
          </div>
        </div>
      </section>

      {/* Sunlit Warm Weather Alert Bar */}
      <section className="animate-card-rise stagger-1 rounded-2xl p-4 sm:px-6 sm:py-4 border border-amber-200/90 dark:border-amber-500/25 bg-gradient-to-r from-amber-50 via-[#FFFBF0] to-white dark:from-amber-500/[0.08] dark:via-[#121614] dark:to-[#0D1318] flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 flex items-center justify-center shrink-0 text-amber-700 dark:text-amber-400">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-amber-950 dark:text-amber-200">
              {tr('dashboard.weatherAlertsTitle')}
            </div>
            <p className="text-xs sm:text-[13px] text-amber-900/80 dark:text-slate-300 mt-0.5 leading-relaxed">
              {settings.location
                ? `${settings.location}: ${today.humidity}% ${tr('dashboard.humidity')}`
                : tr('dashboard.weatherMissingLocation')}
            </p>
          </div>
        </div>
        <button
          onClick={() => onNavigate('weather')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-100 hover:bg-amber-200/80 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 border border-amber-300/80 dark:border-amber-400/30 text-amber-900 dark:text-amber-200 text-xs font-semibold transition-all duration-200 shrink-0 self-start sm:self-center whitespace-nowrap"
        >
          {tr('dashboard.openWeatherBtn')}
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </section>

      {/* 4 Rich KPI Metric Cards with Sparklines */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          onClick={() => onNavigate('history')}
          className="animate-card-rise stagger-2 surface-card surface-card-interactive rounded-2xl p-5 text-left flex flex-col justify-between gap-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">{tr('dashboard.totalAnalyses')}</div>
              <div className="mt-1.5 font-display text-3xl font-bold text-slate-900 dark:text-white leading-none">
                <AnimatedNumber value={totalCount} />
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-white/[0.05] flex items-center justify-center text-slate-700 dark:text-slate-300">
              <Microscope className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
              <TrendingUp className="w-3.5 h-3.5" />
              {tr('dashboard.totalAnalysesSub')}
            </span>
            <svg viewBox="0 0 64 20" className="w-16 h-5 text-emerald-500" aria-hidden="true">
              <path d="M2,16 L14,13 L26,14 L38,8 L50,10 L62,4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </button>

        <button
          onClick={() => onNavigate('history')}
          className="animate-card-rise stagger-3 surface-card surface-card-interactive rounded-2xl p-5 text-left flex flex-col justify-between gap-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">{tr('dashboard.healthyPlants')}</div>
              <div className="mt-1.5 font-display text-3xl font-bold text-emerald-600 dark:text-emerald-400 leading-none">
                <AnimatedNumber value={healthyCount} />
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/12 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>{tr('dashboard.healthyPlantsSub')}</span>
              <span className="font-mono-num font-semibold text-emerald-700 dark:text-emerald-400">{healthyPct}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
              <div className="h-full bg-emerald-500 rounded-full animate-bar-grow" style={{ width: `${healthyPct}%` }} />
            </div>
          </div>
        </button>

        <button
          onClick={() => onNavigate('detection')}
          className="animate-card-rise stagger-4 surface-card surface-card-interactive rounded-2xl p-5 text-left flex flex-col justify-between gap-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">{tr('dashboard.diseaseDetections')}</div>
              <div className="mt-1.5 font-display text-3xl font-bold text-rose-600 dark:text-rose-400 leading-none">
                <AnimatedNumber value={diseaseCount} />
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-500/12 flex items-center justify-center text-rose-600 dark:text-rose-400">
              <Bug className="w-5 h-5" />
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>{tr('dashboard.diseaseDetectionsSub')}</span>
              <span className="font-mono-num font-semibold text-rose-600 dark:text-rose-400">{diseasePct}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
              <div className="h-full bg-rose-500 rounded-full animate-bar-grow" style={{ width: `${diseasePct}%` }} />
            </div>
          </div>
        </button>

        <button
          onClick={() => onNavigate('weather')}
          className="animate-card-rise stagger-5 surface-card surface-card-interactive rounded-2xl p-5 text-left flex flex-col justify-between gap-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">{tr('dashboard.weatherAlertsTitle')}</div>
              <div className="mt-1.5 font-display text-3xl font-bold text-amber-600 dark:text-amber-400 leading-none">
                <AnimatedNumber value={today.humidity} suffix="%" />
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-500/12 flex items-center justify-center text-amber-600 dark:text-amber-400">
              <Droplets className="w-5 h-5" />
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>{tr('dashboard.humidity')}</span>
              <span className="font-semibold text-amber-700 dark:text-amber-400">{tr('common.severityHigh')}</span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
              <div className="h-full bg-amber-500 rounded-full animate-bar-grow" style={{ width: '84%' }} />
            </div>
          </div>
        </button>
      </section>

      {/* Active Field Plots Visual Gallery */}
      <section className="space-y-3.5 animate-card-rise stagger-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {tr('dashboard.activePlotsSection')}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {tr('dashboard.activePlotsSub')}
            </p>
          </div>
          <button
            onClick={() => onNavigate('detection')}
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1 whitespace-nowrap"
          >
            {tr('dashboard.startFirstScan')}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {FIELD_PLOTS.map((plot) => (
            <button
              key={plot.id}
              onClick={() => onNavigate('detection')}
              className="group surface-card surface-card-interactive rounded-2xl overflow-hidden text-left flex flex-col"
            >
              <div className="relative h-32 w-full overflow-hidden">
                <CropImage
                  src={plot.image}
                  alt={plot.crop}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-end justify-between text-white">
                  <div>
                    <div className="text-sm font-bold leading-tight">{plot.name}</div>
                    <div className="text-[11px] text-emerald-200">{plot.crop} · {plot.area}</div>
                  </div>
                </div>
              </div>
              <div className="p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">{plot.stage}</span>
                  <span
                    className={`font-semibold ${
                      plot.health === 'Healthy'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : plot.health === 'Action'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {plot.health}
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>Soil Moisture</span>
                    <span className="font-mono-num font-semibold text-slate-700 dark:text-slate-300">{plot.moisture}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-500 animate-bar-grow"
                      style={{ width: `${plot.moisture}%` }}
                    />
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Main Analytics Split: Recent Activity + Crop Health Ring & Weather */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Recent Analysis Activity */}
        <div className="animate-card-rise stagger-4 xl:col-span-8 surface-card rounded-2xl flex flex-col overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 dark:border-white/[0.06] flex items-center justify-between gap-4">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {tr('dashboard.recentActivityTitle')}
            </h3>
            <button
              onClick={() => onNavigate('history')}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1 transition-colors whitespace-nowrap"
            >
              {tr('dashboard.viewAllHistory')}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-white/[0.06] text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-white/[0.02]">
                  <th className="py-3 px-6">{tr('common.crop')}</th>
                  <th className="py-3 px-4">{tr('detection.detectedDisease')}</th>
                  <th className="py-3 px-4">{tr('common.status')}</th>
                  <th className="py-3 px-4 hidden sm:table-cell">{tr('common.confidence')}</th>
                  <th className="py-3 px-6 text-right">{tr('common.date')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                {recentRecords.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 px-6 text-center text-sm text-slate-500">
                      {tr('dashboard.noAnalysesDesc')}
                    </td>
                  </tr>
                ) : (
                  recentRecords.map((record) => (
                    <tr
                      key={record.id}
                      onClick={() => onInspectRecord(record)}
                      className="group hover:bg-emerald-50/50 dark:hover:bg-white/[0.03] cursor-pointer transition-colors"
                    >
                      <td className="py-3.5 px-6">
                        <div className="flex items-center gap-3 min-w-[140px]">
                          <CropImage
                            src={record.imageUrl}
                            alt={`${record.cropName} ${record.plantPart}`}
                            className="w-10 h-10 rounded-lg object-cover border border-slate-200 dark:border-white/[0.08] shrink-0 transition-transform duration-200 group-hover:scale-105"
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {record.cropName}
                            </div>
                            <div className="text-xs text-slate-500">{record.plantPart}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-sm text-slate-700 dark:text-slate-300 whitespace-nowrap font-medium">
                        {record.diseaseName}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusLabel status={record.status} />
                      </td>
                      <td className="py-3.5 px-4 font-mono-num text-xs font-medium text-slate-600 dark:text-slate-300 hidden sm:table-cell">
                        {record.confidence}%
                      </td>
                      <td className="py-3.5 px-6 font-mono-num text-xs text-slate-500 dark:text-slate-400 text-right whitespace-nowrap">
                        {record.date}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Today's Weather Card */}
        <div className="animate-card-rise stagger-5 xl:col-span-4 surface-card rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {tr('dashboard.weatherSummaryTitle')}
              </h3>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate max-w-[140px]">
                {settings.location || tr('common.noLocationSet')}
              </span>
            </div>

            <div className="mt-5 flex items-center justify-between gap-4">
              <div>
                <div className="font-display text-5xl font-bold text-slate-900 dark:text-white leading-none font-mono-num">
                  {today.high}°
                  <span className="text-2xl font-medium text-slate-400 align-top ml-0.5">C</span>
                </div>
                <div className="mt-2 text-sm text-slate-600 dark:text-slate-300 flex items-center gap-1.5 font-medium">
                  <Sun className="w-4 h-4 text-amber-500" />
                  {today.condition} · {tr('dashboard.feelsLike', { temp: today.feelsLike })}
                </div>
              </div>
              <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-500/12 border border-amber-200/80 dark:border-amber-400/20 flex items-center justify-center text-amber-500 dark:text-amber-300">
                <CloudSun className="w-7 h-7" />
              </div>
            </div>

            <div className="mt-6">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 mb-2">
                <span>24-Hour Temperature Curve</span>
                <span className="font-mono-num">{today.low}° – {today.high}°</span>
              </div>
              <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-20 overflow-visible" aria-hidden="true">
                <defs>
                  <linearGradient id="tempGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#059669" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#059669" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d={areaPath} fill="url(#tempGrad)" />
                <path d={linePath} fill="none" stroke="#059669" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <div className="flex justify-between text-[11px] font-mono-num text-slate-500 mt-1">
                {pts.map((p) => (
                  <span key={p.hour}>{p.hour}</span>
                ))}
              </div>
            </div>

            <div className="mt-5 pt-5 border-t border-slate-100 dark:border-white/[0.06] grid grid-cols-3 gap-3">
              <div>
                <div className="flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <Droplets className="w-3 h-3 text-sky-600 dark:text-sky-400" />
                  {tr('dashboard.humidity')}
                </div>
                <div className="mt-1 font-mono-num text-sm font-bold text-slate-900 dark:text-white">{today.humidity}%</div>
              </div>
              <div>
                <div className="flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <Wind className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                  {tr('dashboard.wind')}
                </div>
                <div className="mt-1 font-mono-num text-sm font-bold text-slate-900 dark:text-white">{today.windKmh} km/h</div>
              </div>
              <div>
                <div className="flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <CloudSun className="w-3 h-3 text-amber-500 dark:text-amber-400" />
                  {tr('dashboard.rainProb')}
                </div>
                <div className="mt-1 font-mono-num text-sm font-bold text-slate-900 dark:text-white">{today.rainProb}%</div>
              </div>
            </div>
          </div>

          <button
            onClick={() => onNavigate('weather')}
            className="mt-5 w-full py-2.5 px-4 rounded-xl bg-emerald-50 hover:bg-emerald-100/80 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] border border-emerald-200/80 dark:border-white/[0.08] text-sm font-semibold text-emerald-900 dark:text-slate-200 transition-colors flex items-center justify-center gap-2"
          >
            {tr('dashboard.openWeatherBtn')}
            <ArrowRight className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </button>
        </div>
      </section>

      {/* Bottom Row: Crop Health Distribution Donut + Daily Farm Action Plan */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Donut Distribution */}
        <div className="xl:col-span-5 surface-card rounded-2xl p-6 flex flex-col justify-between animate-card-rise stagger-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {tr('dashboard.totalAnalyses')}
              </h3>
              <Sprout className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {tr('dashboard.totalAnalysesSub')}
            </p>
          </div>

          <div className="my-6 flex flex-col sm:flex-row items-center gap-7">
            <div className="relative w-32 h-32 shrink-0">
              <svg viewBox="0 0 110 110" className="w-full h-full -rotate-90" role="img" aria-label="Crop health ratio chart">
                <circle cx="55" cy="55" r={radius} fill="none" stroke="currentColor" className="text-slate-100 dark:text-white/[0.06]" strokeWidth="14" />
                <circle
                  cx="55"
                  cy="55"
                  r={radius}
                  fill="none"
                  stroke="#10B981"
                  strokeWidth="14"
                  strokeDasharray={`${healthyLen} ${circumference}`}
                  strokeLinecap="round"
                />
                <circle
                  cx="55"
                  cy="55"
                  r={radius}
                  fill="none"
                  stroke="#F43F5E"
                  strokeWidth="14"
                  strokeDasharray={`${diseaseLen} ${circumference}`}
                  strokeDashoffset={-healthyLen}
                  strokeLinecap="round"
                />
                <circle
                  cx="55"
                  cy="55"
                  r={radius}
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth="14"
                  strokeDasharray={`${uncertainLen} ${circumference}`}
                  strokeDashoffset={-(healthyLen + diseaseLen)}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono-num text-2xl font-bold text-slate-900 dark:text-white leading-none">{totalCount}</span>
                <span className="text-[11px] text-slate-500 mt-0.5">scans</span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 font-medium">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  {tr('common.healthy')}
                </span>
                <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                  {healthyCount} <span className="text-slate-400 font-normal">({healthyPct}%)</span>
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 font-medium">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                  {tr('common.diseased')}
                </span>
                <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                  {diseaseCount} <span className="text-slate-400 font-normal">({diseasePct}%)</span>
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 font-medium">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                  {tr('common.uncertain')}
                </span>
                <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                  {uncertainCount} <span className="text-slate-400 font-normal">({uncertainPct}%)</span>
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={() => onNavigate('reports')}
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1 self-start"
          >
            {tr('dashboard.quickReportsDesc')}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Today's Farm Action Plan Checklist */}
        <div className="xl:col-span-7 surface-card rounded-2xl p-6 flex flex-col animate-card-rise stagger-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Today&apos;s Field Action Plan
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Interactive checklist tailored to {settings.location} humidity forecast.
              </p>
            </div>
            <div className="text-right shrink-0">
              <div className="font-mono-num text-sm font-bold text-emerald-700 dark:text-emerald-400">
                {completedCount}/{tasks.length} done
              </div>
            </div>
          </div>

          <div className="h-1.5 rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden mb-4">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${(completedCount / tasks.length) * 100}%` }}
            />
          </div>

          <div className="divide-y divide-slate-100 dark:divide-white/[0.05] flex-1">
            {tasks.map((task) => (
              <button
                key={task.id}
                onClick={() =>
                  setTasks((prev) =>
                    prev.map((item) => (item.id === task.id ? { ...item, done: !item.done } : item))
                  )
                }
                className="w-full py-3 flex items-center gap-3.5 text-left group transition-colors hover:bg-slate-50/70 dark:hover:bg-white/[0.02] px-2 -mx-2 rounded-xl"
              >
                <span
                  className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-all ${
                    task.done
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'border-slate-300 dark:border-white/[0.2] group-hover:border-emerald-500'
                  }`}
                >
                  {task.done && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div
                    className={`text-sm font-medium transition-colors ${
                      task.done
                        ? 'line-through text-slate-400 dark:text-slate-500'
                        : 'text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    {task.title}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {task.plot} · {task.window}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
