import { useMemo, useState } from 'react';
import { Printer, Sprout, Leaf, FlaskConical, ShieldCheck, FileText, BarChart3, CheckCircle2, AlertTriangle } from 'lucide-react';
import { AnalysisRecord, FarmerSettings } from '../types';
import { CROP_TYPES } from '../data/seedData';
import { StatusLabel } from '../components/StatusLabel';
import { CropImage } from '../components/CropImage';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { generateBackendReportPdf } from '../services/api';
import { useTranslation } from '../i18n/LanguageContext';

interface ReportsPageProps {
  records: AnalysisRecord[];
  settings: FarmerSettings;
  selectedRecordId: string | null;
  onSelectRecordId: (id: string) => void;
  onNotify: (msg: string, tone: 'success' | 'error') => void;
}

export function ReportsPage({
  records,
  settings,
  selectedRecordId,
  onSelectRecordId,
  onNotify,
}: ReportsPageProps) {
  const { t } = useTranslation();
  const [cropFilter, setCropFilter] = useState('All Crops');
  const [reportType, setReportType] = useState('Plant Disease Detection Report');
  const [dateRange, setDateRange] = useState('This Season (2026)');

  const filteredRecords = useMemo(() => {
    if (cropFilter === 'All Crops') return records;
    return records.filter((r) => r.cropName === cropFilter);
  }, [records, cropFilter]);

  const activeRecord =
    filteredRecords.find((r) => r.id === selectedRecordId) ??
    records.find((r) => r.id === selectedRecordId) ??
    filteredRecords[0] ??
    records[0];

  const avgConfidence = records.length
    ? Math.round(records.reduce((sum, r) => sum + r.confidence, 0) / records.length)
    : 0;
  const diseaseCount = records.filter((r) => r.status === 'Diseased').length;
  const healthyCount = records.filter((r) => r.status === 'Healthy').length;

  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const handlePrintPdf = async () => {
    setDownloadingPdf(true);
    try {
      const { reportId, downloadUrl } = await generateBackendReportPdf({
        crop: cropFilter,
        reportType,
        dateRange,
        analysisId: activeRecord?.id,
      });
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `${reportId}.pdf`;
      link.target = '_blank';
      document.body.appendChild(link);
      link.click();
      link.remove();
      onNotify(`Generated ReportLab PDF (#${reportId}).`, 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to generate PDF report.',
        'error'
      );
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div className="space-y-6 animate-page-enter">
      {/* Compact Executive Stats Row */}
      <section className="no-print grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="surface-card rounded-2xl p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-white/[0.05] flex items-center justify-center text-slate-700 dark:text-slate-300 shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">{t('reports.totalIncluded')}</div>
            <div className="font-display text-2xl font-bold text-slate-900 dark:text-white leading-tight">
              <AnimatedNumber value={records.length} />
            </div>
          </div>
        </div>
        <div className="surface-card rounded-2xl p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/12 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">{t('reports.healthyCount')}</div>
            <div className="font-display text-2xl font-bold text-emerald-600 dark:text-emerald-400 leading-tight">
              <AnimatedNumber value={healthyCount} />
            </div>
          </div>
        </div>
        <div className="surface-card rounded-2xl p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-500/12 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">{t('reports.diseasedCount')}</div>
            <div className="font-display text-2xl font-bold text-rose-600 dark:text-rose-400 leading-tight">
              <AnimatedNumber value={diseaseCount} />
            </div>
          </div>
        </div>
        <div className="surface-card rounded-2xl p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-500/12 flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">{t('common.confidence')}</div>
            <div className="font-display text-2xl font-bold text-slate-900 dark:text-white leading-tight">
              <AnimatedNumber value={avgConfidence} suffix="%" />
            </div>
          </div>
        </div>
      </section>

      {/* Toolbar */}
      <section className="no-print surface-card rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">{t('reports.generateTitle')}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t('reports.subtitle')}
            </p>
          </div>
          <button
            onClick={handlePrintPdf}
            disabled={downloadingPdf}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-400 text-white font-semibold text-sm transition-colors shadow-sm shrink-0 self-start sm:self-auto"
          >
            <Printer className="w-4 h-4" />
            {downloadingPdf ? t('reports.generatingPdf') : t('reports.downloadPdfBtn')}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          <select
            value={cropFilter}
            onChange={(e) => setCropFilter(e.target.value)}
            aria-label={t('reports.cropSelect')}
            className="w-full bg-slate-50 dark:bg-[#090F13] border border-slate-200 dark:border-white/[0.1] rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50"
          >
            <option value="All Crops">{t('common.allCrops')}</option>
            {CROP_TYPES.map((crop) => (
              <option key={crop} value={crop}>
                {crop}
              </option>
            ))}
          </select>
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
            aria-label={t('reports.typeSelect')}
            className="w-full bg-slate-50 dark:bg-[#090F13] border border-slate-200 dark:border-white/[0.1] rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50"
          >
            <option value="Plant Disease Detection Report">1. {t('reports.typeDisease')}</option>
            <option value="Treatment & Spray Protocol">2. {t('reports.typeCrop')}</option>
            <option value="Seasonal Crop Health Audit">3. {t('reports.typeComplete')}</option>
          </select>
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            aria-label={t('reports.dateRange')}
            className="w-full bg-slate-50 dark:bg-[#090F13] border border-slate-200 dark:border-white/[0.1] rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50"
          >
            <option value="This Season (2026)">{t('reports.rangeAll')}</option>
            <option value="Last 30 Days">{t('reports.range30')}</option>
            <option value="Last 7 Days">{t('reports.range7')}</option>
          </select>
        </div>
      </section>

      {/* Split: Reports Library Sidebar + Live Printable Sheet */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <aside className="no-print xl:col-span-3 surface-card rounded-2xl overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-100 dark:border-white/[0.06]">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {t('reports.previewTitle')} ({filteredRecords.length})
            </h3>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-white/[0.05] max-h-[600px] overflow-y-auto">
            {filteredRecords.map((rec) => {
              const active = rec.id === activeRecord?.id;
              return (
                <button
                  key={rec.id}
                  onClick={() => onSelectRecordId(rec.id)}
                  className={`w-full p-3.5 flex items-center gap-3 text-left transition-colors ${
                    active
                      ? 'bg-emerald-50 dark:bg-emerald-500/12'
                      : 'hover:bg-slate-50 dark:hover:bg-white/[0.03]'
                  }`}
                >
                  <CropImage
                    src={rec.imageUrl}
                    alt={rec.cropName}
                    className="w-11 h-11 rounded-lg object-cover border border-slate-200 dark:border-white/[0.08] shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className={`text-xs font-bold truncate ${active ? 'text-emerald-800 dark:text-emerald-300' : 'text-slate-900 dark:text-white'}`}>
                      {rec.cropName} · {rec.diseaseName}
                    </div>
                    <div className="font-mono-num text-[11px] text-slate-500 mt-0.5">
                      {rec.id} · {rec.confidence}%
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Printable Report Sheet */}
        <div className="xl:col-span-9">
          {!activeRecord ? (
            <div className="surface-card rounded-2xl p-12 text-center">
              <FileText className="w-8 h-8 text-slate-400 mx-auto mb-3" />
              <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">{t('reports.emptyTitle')}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{t('reports.emptyDesc')}</div>
            </div>
          ) : (
            <article className="print-report-sheet surface-card rounded-2xl p-6 sm:p-9 space-y-7 animate-card-rise stagger-1">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-slate-200 dark:border-white/[0.08]">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-xl bg-emerald-100 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center text-emerald-700 dark:text-emerald-400 shrink-0">
                    <Sprout className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-display text-2xl font-bold text-slate-900 dark:text-white">{reportType}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Generated by AgroVision · {settings.location}
                    </p>
                  </div>
                </div>

                <div className="text-left sm:text-right text-xs text-slate-500 dark:text-slate-400 font-mono-num space-y-1">
                  <div>Analysis Date: {activeRecord.date} · {activeRecord.time}</div>
                  <div>Range: {dateRange}</div>
                  <div className="text-emerald-700 dark:text-emerald-400 font-semibold">
                    Report ID: RPT-{activeRecord.id}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-5">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">Uploaded Plant Image</div>
                  <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-white/[0.1] bg-slate-100 dark:bg-[#090E12] h-56 flex items-center justify-center">
                    <CropImage
                      src={activeRecord.imageUrl}
                      alt={`${activeRecord.cropName} specimen`}
                      className="w-full h-56 object-contain"
                    />
                  </div>
                </div>

                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.07]">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{t('detection.identifiedCrop')}</div>
                    <div className="mt-1.5 font-display text-lg font-bold text-slate-900 dark:text-white">
                      {activeRecord.cropName} ({activeRecord.plantPart})
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">{activeRecord.modelUsed}</div>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.07]">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{t('detection.detectedDisease')}</div>
                    <div className="mt-1.5 font-display text-lg font-bold text-slate-900 dark:text-white">
                      {activeRecord.diseaseName}
                    </div>
                    <div className="mt-1">
                      <StatusLabel status={activeRecord.status} />
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.07]">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{t('detection.confidenceScore')}</div>
                    <div className="mt-1.5 font-mono-num text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                      {activeRecord.confidence}%
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">{t('common.severity')}: {activeRecord.severity}</div>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.07]">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{t('reports.farmerName')}</div>
                    <div className="mt-1.5 font-display text-lg font-bold text-slate-900 dark:text-white">
                      {settings.fullName || t('nav.farmerRole')}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {settings.location || t('common.noLocationSet')} · {settings.farmSize || '—'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 pt-4 border-t border-slate-100 dark:border-white/[0.06]">
                <h4 className="font-display text-base font-bold text-slate-900 dark:text-white">{t('reports.findingsTitle')}</h4>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed max-w-4xl">
                  {activeRecord.summary}
                </p>
                <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300 pt-1">
                  {t('detection.recommendedActions')}: {activeRecord.immediateAction}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-100 dark:border-white/[0.06]">
                <div>
                  <div className="flex items-center gap-2 text-sm font-bold text-emerald-700 dark:text-emerald-300 mb-3">
                    <Leaf className="w-4 h-4" />
                    {t('detection.preventiveMeasures')}
                  </div>
                  <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
                    {activeRecord.organicTreatments.map((item, i) => (
                      <li key={i} className="leading-relaxed">• {item}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <div className="flex items-center gap-2 text-sm font-bold text-amber-700 dark:text-amber-300 mb-3">
                    <FlaskConical className="w-4 h-4" />
                    {t('detection.recommendedActions')}
                  </div>
                  <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
                    {activeRecord.chemicalTreatments.map((item, i) => (
                      <li key={i} className="leading-relaxed">• {item}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <div className="flex items-center gap-2 text-sm font-bold text-sky-700 dark:text-sky-300 mb-3">
                    <ShieldCheck className="w-4 h-4" />
                    {t('drawer.prevention')}
                  </div>
                  <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
                    {activeRecord.prevention.map((item, i) => (
                      <li key={i} className="leading-relaxed">• {item}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </article>
          )}
        </div>
      </div>
    </div>
  );
}
