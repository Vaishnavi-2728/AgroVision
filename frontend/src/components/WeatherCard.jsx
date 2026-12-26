import {
  Cloud,
  CloudDrizzle,
  CloudRain,
  CloudSun,
  Droplets,
  MapPin,
  RefreshCw,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react';

export function getWeatherIcon(iconKey) {
  switch (iconKey) {
    case 'sun':
      return { Icon: Sun, color: 'text-amber-500' };
    case 'cloud-sun':
      return { Icon: CloudSun, color: 'text-amber-400' };
    case 'cloud':
      return { Icon: Cloud, color: 'text-slate-400' };
    case 'cloud-rain':
      return { Icon: CloudRain, color: 'text-sky-500' };
    case 'cloud-showers':
      return { Icon: CloudDrizzle, color: 'text-sky-600' };
    default:
      return { Icon: CloudSun, color: 'text-amber-400' };
  }
}

export default function WeatherCard({
  weather,
  variant = 'compact',
  title = "Today's Weather Summary",
  humidityLabel = 'Humidity',
  windLabel = 'Wind',
  rainLabel = 'Rain Prob',
  buttonLabel = 'Full 7-Day Forecast',
  demoLabel = 'Demo Data',
  onAction,
  onRefresh,
  loading = false,
}) {
  const current = weather?.current || {
    temp: 27,
    feelsLike: 29,
    condition: 'Partly Cloudy',
    icon: 'cloud-sun',
    humidity: 78,
    windSpeed: 12,
    rainProb: 35,
    minTemp: 21,
    maxTemp: 30,
  };
  const { Icon: WeatherIcon, color: iconColor } = getWeatherIcon(current.icon);

  if (variant === 'hero') {
    return (
      <div className="rounded-2xl bg-gradient-to-br from-sky-700 via-sky-600 to-emerald-700 text-white p-6 sm:p-8 shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sky-100 text-sm font-medium flex items-center gap-1.5">
                <MapPin className="w-4 h-4 shrink-0" />
                {weather?.location || 'Kanuru, Andhra Pradesh, India'}
              </p>
              {weather?.isMock && (
                <span className="text-[11px] font-semibold bg-white/15 border border-white/25 text-white px-2.5 py-0.5 rounded-full">
                  {demoLabel}
                </span>
              )}
              {onRefresh && (
                <button
                  type="button"
                  onClick={onRefresh}
                  disabled={loading}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold bg-white/15 hover:bg-white/25 px-2.5 py-0.5 rounded-full transition disabled:opacity-60"
                  title="Refresh weather data"
                >
                  <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              )}
            </div>
            <div className="flex items-end gap-4 mt-3">
              <span className="text-5xl sm:text-6xl font-extrabold tracking-tight">
                {current.temp}°C
              </span>
              <div className="pb-1.5">
                <p className="text-lg font-semibold flex items-center gap-2">
                  <WeatherIcon className="w-5 h-5 text-amber-200" />
                  {current.condition}
                </p>
                <p className="text-xs text-sky-100">
                  Feels like {current.feelsLike}°C &bull; High {current.maxTemp}° / Low{' '}
                  {current.minTemp}°
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="bg-white/15 backdrop-blur rounded-xl px-4 py-3">
              <Droplets className="w-4 h-4 text-sky-200 mx-auto mb-1" />
              <p className="text-[11px] text-sky-100">{humidityLabel}</p>
              <p className="font-bold text-base">{current.humidity}%</p>
            </div>
            <div className="bg-white/15 backdrop-blur rounded-xl px-4 py-3">
              <Wind className="w-4 h-4 text-sky-200 mx-auto mb-1" />
              <p className="text-[11px] text-sky-100">{windLabel}</p>
              <p className="font-bold text-base">{current.windSpeed} km/h</p>
            </div>
            <div className="bg-white/15 backdrop-blur rounded-xl px-4 py-3">
              <CloudRain className="w-4 h-4 text-sky-200 mx-auto mb-1" />
              <p className="text-[11px] text-sky-100">{rainLabel}</p>
              <p className="font-bold text-base">{current.rainProb}%</p>
            </div>
            <div className="bg-white/15 backdrop-blur rounded-xl px-4 py-3">
              <Thermometer className="w-4 h-4 text-amber-200 mx-auto mb-1" />
              <p className="text-[11px] text-sky-100">Min / Max</p>
              <p className="font-bold text-base">
                {current.minTemp}°/{current.maxTemp}°
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2 mb-4">
          <h3 className="font-bold text-slate-800 flex items-center gap-2 text-sm sm:text-base">
            <Sun className="w-4 h-4 text-amber-500 shrink-0" />
            <span>{title}</span>
          </h3>
          <span className="text-xs font-medium text-slate-500 truncate">
            {weather?.shortLocation || 'Kanuru, AP'}
          </span>
        </div>

        <div className="flex items-center justify-between bg-gradient-to-br from-sky-50 to-emerald-50 rounded-2xl p-4 border border-sky-100">
          <div>
            <p className="text-4xl font-extrabold text-slate-800">{current.temp}°C</p>
            <p className="text-sm font-medium text-slate-600 mt-1">{current.condition}</p>
            {weather?.isMock && (
              <span className="inline-block mt-1.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700 bg-amber-100/90 px-2 py-0.5 rounded-full">
                {demoLabel}
              </span>
            )}
          </div>
          <WeatherIcon className={`w-12 h-12 shrink-0 ${iconColor}`} />
        </div>

        <div className="grid grid-cols-3 gap-2 mt-4 text-center">
          <div className="bg-slate-50 rounded-xl p-2.5">
            <p className="text-[11px] text-slate-500 font-medium">{humidityLabel}</p>
            <p className="text-sm font-bold text-slate-800 mt-0.5">{current.humidity}%</p>
          </div>
          <div className="bg-slate-50 rounded-xl p-2.5">
            <p className="text-[11px] text-slate-500 font-medium">{windLabel}</p>
            <p className="text-sm font-bold text-slate-800 mt-0.5">
              {current.windSpeed} km/h
            </p>
          </div>
          <div className="bg-slate-50 rounded-xl p-2.5">
            <p className="text-[11px] text-slate-500 font-medium">{rainLabel}</p>
            <p className="text-sm font-bold text-sky-600 mt-0.5">{current.rainProb}%</p>
          </div>
        </div>
      </div>

      {onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm transition cursor-pointer"
        >
          {buttonLabel}
        </button>
      )}
    </div>
  );
}
