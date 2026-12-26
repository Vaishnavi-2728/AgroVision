import { AlertCircle, CloudRain, Droplets, Info, SprayCan } from 'lucide-react';
import { useApp } from '../context/AppContext';
import WeatherCard, { getWeatherIcon } from '../components/WeatherCard';

export default function WeatherAdvisory() {
  const { weather, weatherLoading, weatherError, refreshWeather, t } = useApp();
  const forecast = weather?.forecast || [];
  const advisories = weather?.advisories || {
    spray: {
      title: 'Spray Advisory: Avoid Midday Spraying',
      description:
        'Schedule foliar fungicide sprays early morning (6 AM – 8:30 AM) for maximum absorption.',
    },
    irrigation: {
      title: 'Irrigation Advisory: Adjust Watering Schedule',
      description:
        'Check rain probability before running drip irrigation to prevent waterlogging.',
    },
  };

  return (
    <section className="space-y-6 fade-in">
      {weatherError && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl p-4 flex items-center gap-3 text-sm">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          <span>{weatherError}</span>
        </div>
      )}

      {/* Hero Weather Card */}
      <WeatherCard
        weather={weather}
        variant="hero"
        humidityLabel={t('humidity')}
        windLabel={t('wind')}
        rainLabel={t('rain_prob')}
        demoLabel={t('demo_badge')}
        onRefresh={() => refreshWeather()}
        loading={weatherLoading}
      />

      {weather?.isMock && (
        <div className="bg-slate-100 border border-slate-200 rounded-xl px-4 py-2.5 flex items-start gap-2.5 text-xs text-slate-600">
          <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
          <span>{t('mock_notice')}</span>
        </div>
      )}

      {/* Actionable Weather Advisories */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 sm:p-5 flex gap-3.5 shadow-sm">
          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
            <SprayCan className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-bold text-amber-900 text-sm">{advisories.spray.title}</h4>
            <p className="text-xs text-amber-800 mt-1 leading-relaxed">
              {advisories.spray.description}
            </p>
          </div>
        </div>

        <div className="bg-sky-50 border border-sky-200 rounded-2xl p-4 sm:p-5 flex gap-3.5 shadow-sm">
          <div className="w-10 h-10 rounded-xl bg-sky-100 text-sky-600 flex items-center justify-center shrink-0">
            <Droplets className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-bold text-sky-900 text-sm">{advisories.irrigation.title}</h4>
            <p className="text-xs text-sky-800 mt-1 leading-relaxed">
              {advisories.irrigation.description}
            </p>
          </div>
        </div>
      </div>

      {/* Next 7 Days Forecast */}
      <div>
        <h3 className="text-lg font-bold text-slate-800 mb-3">{t('forecast_7')}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3">
          {forecast.map((day) => {
            const { Icon, color } = getWeatherIcon(day.icon);
            return (
              <div
                key={`${day.day}-${day.date}`}
                className="bg-white rounded-2xl border border-slate-200 p-4 text-center shadow-sm hover:border-emerald-300 hover:shadow-md transition"
              >
                <p className="font-bold text-slate-800 text-sm">{day.day}</p>
                <p className="text-[11px] text-slate-500">{day.date}</p>
                <Icon className={`w-8 h-8 mx-auto my-3 ${color}`} />
                <p className="text-xs font-semibold text-slate-700">{day.condition}</p>
                <p className="text-sm font-extrabold text-slate-900 mt-1">
                  {day.max}°{' '}
                  <span className="text-slate-400 font-medium">/ {day.min}°</span>
                </p>
                <div className="mt-2.5 pt-2 border-t border-slate-100 flex justify-around text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-0.5">
                    <CloudRain className="w-3 h-3 text-sky-500" />
                    {day.rain}%
                  </span>
                  <span className="inline-flex items-center gap-0.5">
                    <Droplets className="w-3 h-3 text-emerald-500" />
                    {day.hum}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
