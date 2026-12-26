import { useState } from 'react';
import {
  CloudSun,
  Sun,
  Cloud,
  CloudRain,
  CloudDrizzle,
  Droplets,
  Wind,
  Umbrella,
  Thermometer,
  SprayCan,
  Sprout,
  MapPin,
  Gauge,
  Sunrise,
  Sunset,
  ShieldAlert,
} from 'lucide-react';
import { DailyForecast, FarmerSettings } from '../types';
import { WEEKLY_FORECAST } from '../data/seedData';
import { BackendWeatherPayload } from '../services/api';
import { useTranslation } from '../i18n/LanguageContext';

interface WeatherAdvisoryPageProps {
  settings: FarmerSettings;
  liveWeather?: BackendWeatherPayload | null;
}

function WeatherIcon({ condition, className = 'w-6 h-6' }: { condition: DailyForecast['condition']; className?: string }) {
  switch (condition) {
    case 'Clear Sky':
      return <Sun className={className} />;
    case 'Partly Cloudy':
      return <Cloud className={className} />;
    case 'Light Rain':
      return <CloudRain className={className} />;
    case 'Scattered Showers':
      return <CloudDrizzle className={className} />;
    default:
      return <CloudSun className={className} />;
  }
}

const CROP_RISK_MATRIX = [
  { crop: 'Rice (Paddy)', threat: 'Leaf Blast', riskPct: 82, action: 'Avoid nitrogen top-dress; scout mornings.' },
  { crop: 'Tomato', threat: 'Early Blight', riskPct: 76, action: 'Prune lower leaves; drip irrigate only.' },
  { crop: 'Wheat', threat: 'Tan Spot', riskPct: 54, action: 'Monitor dew retention on lower canopy.' },
  { crop: 'Corn (Maize)', threat: 'Rust / Borer', riskPct: 24, action: 'Nominal risk; maintain weekly scouting.' },
];

export function WeatherAdvisoryPage({ settings, liveWeather }: WeatherAdvisoryPageProps) {
  const { t } = useTranslation();
  const forecastList = liveWeather && liveWeather.forecast.length > 0 ? liveWeather.forecast : WEEKLY_FORECAST;
  const [selectedDayId, setSelectedDayId] = useState(forecastList[0].id);
  const activeDay = forecastList.find((d) => d.id === selectedDayId) ?? forecastList[0];

  const w = 720;
  const h = 180;
  const padX = 28;
  const padY = 22;
  const data = activeDay.hourlyTemps;
  const tMin = Math.min(...data.map((d) => d.temp)) - 2;
  const tMax = Math.max(...data.map((d) => d.temp)) + 2;

  const getX = (i: number) => padX + (i / (data.length - 1)) * (w - padX * 2);
  const getTempY = (temp: number) => h - padY - ((temp - tMin) / (tMax - tMin)) * (h - padY * 2);
  const getHumY = (hum: number) => h - padY - (hum / 100) * (h - padY * 2);

  const tempPoints = data.map((d, i) => `${getX(i).toFixed(1)},${getTempY(d.temp).toFixed(1)}`);
  const humPoints = data.map((d, i) => `${getX(i).toFixed(1)},${getHumY(d.humidity).toFixed(1)}`);
  const tempPath = `M ${tempPoints.join(' L ')}`;
  const tempArea = `${tempPath} L ${getX(data.length - 1)},${h - padY} L ${padX},${h - padY} Z`;
  const humPath = `M ${humPoints.join(' L ')}`;

  return (
    <div className="space-y-6 animate-page-enter">
      {/* Hero Weather Banner */}
      <section className="relative rounded-2xl overflow-hidden border border-sky-900/10 shadow-xl shadow-sky-950/10 bg-gradient-to-br from-[#0F766E] via-[#0E7490] to-[#0B4F6C] p-6 sm:p-8 text-white">
        <div
          className="pointer-events-none absolute -right-16 -top-16 w-72 h-72 rounded-full bg-white/15 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-100">
              <MapPin className="w-3.5 h-3.5" />
              {settings.location || t('common.noLocationSet')} · {activeDay.day}, {activeDay.date}
            </div>
            <div className="flex items-center gap-5">
              <div className="w-16 h-16 rounded-2xl bg-white/15 border border-white/25 backdrop-blur-md flex items-center justify-center text-amber-200 shrink-0">
                <WeatherIcon condition={activeDay.condition} className="w-8 h-8" />
              </div>
              <div>
                <div className="font-display text-5xl sm:text-6xl font-bold text-white leading-none font-mono-num">
                  {activeDay.high}°<span className="text-3xl font-medium text-teal-100 ml-0.5">C</span>
                </div>
                <div className="text-sm text-teal-50/90 mt-1.5 font-medium">
                  {activeDay.condition} · {t('dashboard.feelsLike', { temp: activeDay.feelsLike })} · {activeDay.low}°
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 lg:gap-6 pt-4 lg:pt-0 border-t lg:border-t-0 border-white/20">
            <div>
              <div className="flex items-center gap-1.5 text-xs text-teal-100">
                <Droplets className="w-3.5 h-3.5 text-sky-200" />
                {t('weather.humidity')}
              </div>
              <div className="mt-1.5 font-mono-num text-xl font-bold text-white">{activeDay.humidity}%</div>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-xs text-teal-100">
                <Wind className="w-3.5 h-3.5 text-emerald-200" />
                {t('weather.windSpeed')}
              </div>
              <div className="mt-1.5 font-mono-num text-xl font-bold text-white">
                {activeDay.windKmh} <span className="text-xs font-normal text-teal-100">km/h</span>
              </div>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-xs text-teal-100">
                <Umbrella className="w-3.5 h-3.5 text-indigo-200" />
                {t('weather.rainChance')}
              </div>
              <div className="mt-1.5 font-mono-num text-xl font-bold text-white">{activeDay.rainProb}%</div>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-xs text-teal-100">
                <Thermometer className="w-3.5 h-3.5 text-amber-200" />
                {t('weather.minMax')}
              </div>
              <div className="mt-1.5 font-mono-num text-xl font-bold text-white">
                {activeDay.low}°/{activeDay.high}°
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Spray & Irrigation + Microclimate Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 surface-card rounded-2xl p-6 animate-card-rise stagger-1">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                activeDay.sprayRating === 'Optimal'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-500/12 dark:border-emerald-500/25 dark:text-emerald-400'
                  : activeDay.sprayRating === 'Caution'
                    ? 'bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-500/12 dark:border-amber-500/25 dark:text-amber-400'
                    : 'bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-500/12 dark:border-rose-500/25 dark:text-rose-400'
              }`}
            >
              <SprayCan className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {t('weather.sprayAdvisory')}: {activeDay.sprayRating}
              </h3>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num mt-0.5">
                {activeDay.sprayWindow}
              </div>
            </div>
          </div>
          <p className="mt-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {activeDay.sprayRating === 'Optimal'
              ? `Calm wind (${activeDay.windKmh} km/h) and rain prob (${activeDay.rainProb}%) support early-morning foliar application.`
              : activeDay.sprayRating === 'Caution'
                ? `Intermittent moisture increases wash-off risk. Apply systemic formulas during a confirmed dry break.`
                : `High rain prob (${activeDay.rainProb}%) and gusts (${activeDay.windKmh} km/h) will cause drift. Postpone sprays.`}
          </p>
        </div>

        <div className="lg:col-span-4 surface-card rounded-2xl p-6 animate-card-rise stagger-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 text-sky-700 dark:bg-sky-500/12 dark:border-sky-500/25 dark:text-sky-400 flex items-center justify-center shrink-0">
              <Sprout className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {t('weather.irrigationAdvisory')}
              </h3>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                UV Index {activeDay.uvIndex} · {settings.farmSize}
              </div>
            </div>
          </div>
          <p className="mt-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{activeDay.irrigationNote}</p>
        </div>

        <div className="lg:col-span-4 surface-card rounded-2xl p-6 animate-card-rise stagger-3 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">Field Microclimate</h3>
            <Gauge className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03]">
              <div className="text-slate-500">Dew Point</div>
              <div className="font-mono-num text-sm font-bold text-slate-900 dark:text-white mt-0.5">21°C</div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03]">
              <div className="text-slate-500">ET₀ Rate</div>
              <div className="font-mono-num text-sm font-bold text-slate-900 dark:text-white mt-0.5">4.2 mm</div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] flex items-center gap-2">
              <Sunrise className="w-4 h-4 text-amber-500 shrink-0" />
              <div>
                <div className="text-slate-500">Sunrise</div>
                <div className="font-mono-num font-bold text-slate-900 dark:text-white">06:28</div>
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] flex items-center gap-2">
              <Sunset className="w-4 h-4 text-orange-500 shrink-0" />
              <div>
                <div className="text-slate-500">Sunset</div>
                <div className="font-mono-num font-bold text-slate-900 dark:text-white">17:44</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Dual Chart + Crop Disease Risk Matrix */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-7 surface-card rounded-2xl p-6 animate-card-rise stagger-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Hourly Temperature &amp; Humidity ({activeDay.day}, {activeDay.date})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Rising evening humidity indicates peak leaf-wetness fungal pressure windows.
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-medium text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-emerald-600 rounded-full" />
                Temp (°C)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-sky-500 rounded-full" />
                Humidity (%)
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <svg viewBox={`0 0 ${w} ${h}`} className="w-full min-w-[440px] h-52 overflow-visible" role="img" aria-label="Hourly temperature and humidity curve">
              <defs>
                <linearGradient id="weatherTempArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#059669" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#059669" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[0.25, 0.5, 0.75].map((ratio) => {
                const y = padY + ratio * (h - padY * 2);
                return (
                  <line
                    key={ratio}
                    x1={padX}
                    x2={w - padX}
                    y1={y}
                    y2={y}
                    stroke="currentColor"
                    className="text-slate-200 dark:text-white/[0.06]"
                    strokeDasharray="4 4"
                  />
                );
              })}
              <path d={tempArea} fill="url(#weatherTempArea)" />
              <path d={tempPath} fill="none" stroke="#059669" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              <path d={humPath} fill="none" stroke="#0284C7" strokeWidth="2" strokeDasharray="5 4" strokeLinecap="round" strokeLinejoin="round" />
              {data.map((d, i) => (
                <g key={d.hour}>
                  <circle cx={getX(i)} cy={getTempY(d.temp)} r="4" fill="#059669" stroke="#ffffff" strokeWidth="2" />
                  <text x={getX(i)} y={h - 2} textAnchor="middle" className="fill-slate-500 text-[11px] font-mono">
                    {d.hour}
                  </text>
                  <text x={getX(i)} y={getTempY(d.temp) - 10} textAnchor="middle" className="fill-slate-700 dark:fill-slate-200 text-[11px] font-semibold font-mono">
                    {d.temp}°
                  </text>
                </g>
              ))}
            </svg>
          </div>
        </div>

        {/* Crop-Specific Disease Risk */}
        <div className="xl:col-span-5 surface-card rounded-2xl p-6 animate-card-rise stagger-4 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Crop Disease Risk Index
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Estimated 48-hour pressure from dew and wind forecast.
              </p>
            </div>
            <ShieldAlert className="w-5 h-5 text-amber-500" />
          </div>

          <div className="space-y-4 flex-1">
            {CROP_RISK_MATRIX.map((item) => (
              <div key={item.crop} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {item.crop} <span className="text-xs font-normal text-slate-500">· {item.threat}</span>
                  </span>
                  <span
                    className={`font-mono-num text-xs font-bold ${
                      item.riskPct >= 70
                        ? 'text-rose-600 dark:text-rose-400'
                        : item.riskPct >= 45
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {item.riskPct}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
                  <div
                    className={`h-full rounded-full animate-bar-grow ${
                      item.riskPct >= 70
                        ? 'bg-rose-500'
                        : item.riskPct >= 45
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                    }`}
                    style={{ width: `${item.riskPct}%` }}
                  />
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">{item.action}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Next 7 Days Forecast */}
      <section className="space-y-4">
        <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">{t('weather.forecastTitle')}</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3">
          {forecastList.map((day, i) => {
            const active = day.id === activeDay.id;
            return (
              <button
                key={day.id}
                onClick={() => setSelectedDayId(day.id)}
                className={`animate-card-rise rounded-2xl p-4 text-center transition-all duration-200 border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                  active
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-lg shadow-emerald-600/20 -translate-y-1'
                    : 'bg-white dark:bg-[#0D1318] border-slate-200/80 dark:border-white/[0.07] hover:border-emerald-400 hover:-translate-y-0.5'
                }`}
                style={{ animationDelay: `${i * 40}ms` }}
              >
                <div className={`text-sm font-bold ${active ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
                  {day.day}
                </div>
                <div className={`text-[11px] mt-0.5 ${active ? 'text-emerald-100' : 'text-slate-500 dark:text-slate-400'}`}>
                  {day.date}
                </div>
                <div
                  className={`mx-auto my-4 w-11 h-11 rounded-xl flex items-center justify-center ${
                    active ? 'bg-white/20 text-white' : 'bg-amber-50 dark:bg-white/[0.04] text-amber-500 dark:text-amber-300'
                  }`}
                >
                  <WeatherIcon condition={day.condition} className="w-5 h-5" />
                </div>
                <div className={`text-xs truncate font-medium ${active ? 'text-emerald-50' : 'text-slate-600 dark:text-slate-300'}`}>
                  {day.condition}
                </div>
                <div className={`mt-1.5 font-mono-num text-sm font-bold ${active ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
                  {day.high}° <span className={`font-normal ${active ? 'text-emerald-100' : 'text-slate-400'}`}>/ {day.low}°</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
