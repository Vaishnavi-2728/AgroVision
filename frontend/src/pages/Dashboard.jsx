import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  FileDown,
  History,
  Leaf,
  MessageSquare,
  Microscope,
  Sparkles,
  TrendingUp,
  Bug,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import StatCard from '../components/StatCard';
import WeatherCard from '../components/WeatherCard';
import AnalysisDetailModal from '../components/AnalysisDetailModal';

export default function Dashboard() {
  const navigate = useNavigate();
  const {
    history,
    stats,
    weather,
    removeAnalysis,
    setSelectedReportId,
    showToast,
    t,
  } = useApp();
  const [activeItem, setActiveItem] = useState(null);

  const recentRecords = history.slice(0, 5);

  const handleGenerateReportFromModal = (item) => {
    setSelectedReportId(item.id);
    setActiveItem(null);
    navigate('/reports');
  };

  const handleDeleteRecord = async (id) => {
    try {
      await removeAnalysis(id);
      showToast('Analysis record deleted.', 'info');
    } catch (err) {
      showToast(err.message || 'Failed to delete record.', 'error');
    }
  };

  return (
    <section className="space-y-6 fade-in">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-700 text-white p-6 sm:p-8 shadow-lg">
        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full mb-3">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>{t('badge_ai_platform')}</span>
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {t('welcome_title')}
          </h1>
          <p className="text-emerald-100 mt-2 text-sm sm:text-base leading-relaxed">
            {t('welcome_subtitle')}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate('/disease-detection')}
              className="px-4 py-2.5 bg-white text-emerald-800 hover:bg-emerald-50 font-semibold text-sm rounded-xl shadow-sm flex items-center gap-2 transition cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span>{t('qa_analyze')}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/ai-assistant')}
              className="px-4 py-2.5 bg-emerald-600/80 hover:bg-emerald-600 border border-emerald-400/40 text-white font-semibold text-sm rounded-xl flex items-center gap-2 transition cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" />
              <span>{t('qa_assistant')}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/reports')}
              className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white font-semibold text-sm rounded-xl flex items-center gap-2 transition shadow-sm cursor-pointer"
            >
              <FileDown className="w-4 h-4" />
              <span>{t('qa_reports')}</span>
            </button>
          </div>
        </div>
        <Leaf
          className="w-48 h-48 text-white/10 absolute -right-8 -bottom-10 rotate-12 pointer-events-none"
          strokeWidth={1.5}
        />
      </div>

      {/* Weather Alert Banner */}
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-amber-900">{t('alert_title')}</h3>
              {weather?.isMock && (
                <span className="text-[10px] font-semibold uppercase tracking-wide bg-amber-200/70 text-amber-900 px-2 py-0.5 rounded-full">
                  {t('demo_badge')}
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-amber-800 mt-0.5">{t('alert_desc')}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('/weather-advisory')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900 bg-amber-200/70 hover:bg-amber-200 px-3.5 py-2 rounded-lg shrink-0 self-start sm:self-center transition cursor-pointer"
        >
          <span>{t('view_advisory')}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
        <StatCard
          label={t('kpi_total')}
          value={stats.total}
          subtitle={t('kpi_total_sub')}
          subtitleIcon={TrendingUp}
          icon={Microscope}
          tone="slate"
        />
        <StatCard
          label={t('kpi_healthy')}
          value={stats.healthy}
          subtitle={t('kpi_healthy_sub')}
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          label={t('kpi_diseased')}
          value={stats.diseased}
          subtitle={t('kpi_diseased_sub')}
          icon={Bug}
          tone="rose"
        />
      </div>

      {/* Recent Activity & Today's Weather */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Analysis Activity */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-bold text-slate-800 flex items-center gap-2">
              <History className="w-4 h-4 text-emerald-600" />
              <span>{t('recent_activity')}</span>
            </h3>
            <button
              type="button"
              onClick={() => navigate('/analysis-history')}
              className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 cursor-pointer"
            >
              {t('view_all')}
            </button>
          </div>

          {recentRecords.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-12 px-4 text-slate-400">
              <Microscope className="w-10 h-10 mb-2 text-slate-300" />
              <p className="font-semibold text-slate-600 text-sm">No analyses recorded yet</p>
              <p className="text-xs mt-1 max-w-xs">
                Upload a plant image on the Disease Detection page to see recent activity here.
              </p>
              <button
                type="button"
                onClick={() => navigate('/disease-detection')}
                className="mt-4 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl transition cursor-pointer"
              >
                {t('qa_analyze')}
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3 font-semibold">{t('col_crop')}</th>
                    <th className="px-5 py-3 font-semibold">{t('col_finding')}</th>
                    <th className="px-5 py-3 font-semibold">{t('col_status')}</th>
                    <th className="px-5 py-3 font-semibold">{t('col_date')}</th>
                    <th className="px-5 py-3 font-semibold text-right">{t('col_action')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {recentRecords.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50 transition">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={item.image}
                            alt={item.crop}
                            className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                          />
                          <div className="min-w-0">
                            <span className="font-semibold text-slate-800 block truncate">
                              {item.crop}
                            </span>
                            {item.isMock && (
                              <span className="text-[10px] font-semibold text-amber-700">
                                Sample
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-slate-600 whitespace-nowrap">
                        {item.disease}
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-bold whitespace-nowrap ${
                            item.status === 'Healthy'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-slate-500 text-xs whitespace-nowrap">
                        {item.date}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setActiveItem(item)}
                          className="text-xs font-semibold text-emerald-600 hover:bg-emerald-50 px-2.5 py-1.5 rounded-lg transition cursor-pointer"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Today's Weather Summary Widget */}
        <WeatherCard
          weather={weather}
          variant="compact"
          title={t('today_weather')}
          humidityLabel={t('humidity')}
          windLabel={t('wind')}
          rainLabel={t('rain_prob')}
          buttonLabel={t('full_forecast')}
          demoLabel={t('demo_badge')}
          onAction={() => navigate('/weather-advisory')}
        />
      </div>

      <AnalysisDetailModal
        item={activeItem}
        onClose={() => setActiveItem(null)}
        onGenerateReport={handleGenerateReportFromModal}
        onDelete={handleDeleteRecord}
      />
    </section>
  );
}
