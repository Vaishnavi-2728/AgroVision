import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Columns2,
  FileDown,
  GitCompare,
  Layers,
  MapPin,
  Microscope,
  Plus,
  RefreshCw,
  Sprout,
  Trash2,
  TrendingDown,
  TrendingUp,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  CompareRecordsResponse,
  CropDashboardStats,
  CropMonitoringStatus,
  CropTrendsResponse,
  FarmerSettings,
  MonitoredCrop,
  MonitoringRecord,
} from '../types';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { CropImage } from '../components/CropImage';
import { useTranslation } from '../i18n/LanguageContext';
import {
  addCropMonitoringRecord,
  compareCropMonitoringRecords,
  CropCreatePayload,
  deleteRegisteredCrop,
  fetchCropDetail,
  fetchCropHistory,
  fetchCropMonitoringDashboard,
  fetchCropTrends,
  getCropReportDownloadUrl,
  registerCrop,
  updateRegisteredCrop,
} from '../services/cropMonitoringApi';

interface CropMonitoringPageProps {
  settings: FarmerSettings;
  onNotify: (msg: string, tone: 'success' | 'error') => void;
}

const SUPPORTED_MONITORING_CROPS = ['Rice', 'Tomato', 'Cotton', 'Chili', 'Maize', 'Wheat'];
const PLANT_PARTS = ['Leaf', 'Stem', 'Fruit', 'Other'];

const EMPTY_STATS: CropDashboardStats = {
  total_crops: 0,
  crops_requiring_attention: 0,
  healthy_crops: 0,
  total_monitoring_records: 0,
  crops_improving: 0,
  crops_deteriorating: 0,
};

function StatusBadge({ status }: { status: CropMonitoringStatus | string }) {
  const styles: Record<string, string> = {
    Healthy:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
    Improving:
      'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/30',
    Stable:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
    Worsening:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
    'Needs Attention':
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
    'Not Monitored':
      'bg-slate-100 text-slate-600 border-slate-200 dark:bg-white/[0.06] dark:text-slate-300 dark:border-white/[0.1]',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${
        styles[status] || styles['Not Monitored']
      }`}
    >
      {status}
    </span>
  );
}

function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function CropMonitoringPage({ settings, onNotify }: CropMonitoringPageProps) {
  const { t } = useTranslation();
  const [loadingDashboard, setLoadingDashboard] = useState(true);
  const [dashboardError, setDashboardError] = useState('');
  const [stats, setStats] = useState<CropDashboardStats>(EMPTY_STATS);
  const [crops, setCrops] = useState<MonitoredCrop[]>([]);

  // Detail state
  const [selectedCropId, setSelectedCropId] = useState<string | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [cropDetail, setCropDetail] = useState<MonitoredCrop | null>(null);
  const [latestRecord, setLatestRecord] = useState<MonitoringRecord | null>(null);
  const [history, setHistory] = useState<MonitoringRecord[]>([]);
  const [trends, setTrends] = useState<CropTrendsResponse | null>(null);
  const [detailTab, setDetailTab] = useState<'history' | 'trends' | 'compare'>('history');

  // Compare state
  const [compareA, setCompareA] = useState('');
  const [compareB, setCompareB] = useState('');
  const [compareData, setCompareData] = useState<CompareRecordsResponse | null>(null);
  const [comparing, setComparing] = useState(false);

  // Modals
  const [registerOpen, setRegisterOpen] = useState(false);
  const [editingCrop, setEditingCrop] = useState<MonitoredCrop | null>(null);
  const [monitorModalOpen, setMonitorModalOpen] = useState(false);
  const [inspectedRecord, setInspectedRecord] = useState<MonitoringRecord | null>(null);

  // Register/Edit form state
  const [form, setForm] = useState<CropCreatePayload>({
    crop_name: '',
    crop_type: 'Rice',
    variety: '',
    planting_date: new Date().toISOString().slice(0, 10),
    field_name: '',
    field_location: settings.location || 'Kanuru, Andhra Pradesh',
    area_cultivated: '',
    notes: '',
  });
  const [submittingCrop, setSubmittingCrop] = useState(false);

  // Add Monitoring Record state
  const monitorFileRef = useRef<HTMLInputElement>(null);
  const [monitorFile, setMonitorFile] = useState<File | null>(null);
  const [monitorPreview, setMonitorPreview] = useState('');
  const [monitorPart, setMonitorPart] = useState('Leaf');
  const [monitorCapturedAt, setMonitorCapturedAt] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [monitoringLoading, setMonitoringLoading] = useState(false);
  const [monitorError, setMonitorError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoadingDashboard(true);
    setDashboardError('');
    try {
      const data = await fetchCropMonitoringDashboard();
      setStats(data.stats);
      setCrops(data.crops);
    } catch (err) {
      setDashboardError(
        err instanceof Error ? err.message : 'Unable to load Crop Monitoring dashboard.'
      );
    } finally {
      setLoadingDashboard(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const loadCropDetailBundle = useCallback(
    async (cropId: string) => {
      setLoadingDetail(true);
      try {
        const [detailRes, historyRes, trendsRes] = await Promise.all([
          fetchCropDetail(cropId),
          fetchCropHistory(cropId),
          fetchCropTrends(cropId),
        ]);
        setCropDetail(detailRes.crop);
        setLatestRecord(detailRes.latest_record);
        setHistory(historyRes);
        setTrends(trendsRes);

        if (historyRes.length >= 2) {
          setCompareA(historyRes[1].record_id);
          setCompareB(historyRes[0].record_id);
          const cmp = await compareCropMonitoringRecords(
            cropId,
            historyRes[1].record_id,
            historyRes[0].record_id
          );
          setCompareData(cmp);
        } else {
          setCompareA('');
          setCompareB('');
          setCompareData(null);
        }
      } catch (err) {
        onNotify(
          err instanceof Error ? err.message : 'Failed to load crop details.',
          'error'
        );
      } finally {
        setLoadingDetail(false);
      }
    },
    [onNotify]
  );

  const openCropDetails = (cropId: string) => {
    setSelectedCropId(cropId);
    setDetailTab('history');
    void loadCropDetailBundle(cropId);
  };

  const openRegisterModal = (crop?: MonitoredCrop) => {
    if (crop) {
      setEditingCrop(crop);
      setForm({
        crop_name: crop.crop_name,
        crop_type: crop.crop_type,
        variety: crop.variety,
        planting_date: crop.planting_date,
        field_name: crop.field_name,
        field_location: crop.field_location,
        area_cultivated: crop.area_cultivated,
        notes: crop.notes,
      });
    } else {
      setEditingCrop(null);
      setForm({
        crop_name: '',
        crop_type: 'Rice',
        variety: '',
        planting_date: new Date().toISOString().slice(0, 10),
        field_name: '',
        field_location: settings.location || 'Kanuru, Andhra Pradesh',
        area_cultivated: '',
        notes: '',
      });
    }
    setRegisterOpen(true);
  };

  const handleSaveCrop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.crop_name.trim() || !form.field_name.trim() || !form.field_location.trim()) {
      onNotify('Crop name, field name, and field location are required.', 'error');
      return;
    }

    setSubmittingCrop(true);
    try {
      if (editingCrop) {
        await updateRegisteredCrop(editingCrop.crop_id, form);
        onNotify(`Updated ${form.crop_name}`, 'success');
        if (selectedCropId === editingCrop.crop_id) {
          await loadCropDetailBundle(editingCrop.crop_id);
        }
      } else {
        const created = await registerCrop(form);
        onNotify(`Registered crop ${created.crop_name} (${created.crop_id})`, 'success');
      }
      setRegisterOpen(false);
      await loadDashboard();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save crop.', 'error');
    } finally {
      setSubmittingCrop(false);
    }
  };

  const handleDeleteCrop = async (crop: MonitoredCrop) => {
    try {
      await deleteRegisteredCrop(crop.crop_id);
      onNotify(`Deleted ${crop.crop_name} and its monitoring history.`, 'success');
      if (selectedCropId === crop.crop_id) {
        setSelectedCropId(null);
        setCropDetail(null);
      }
      await loadDashboard();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete crop.', 'error');
    }
  };

  const handleMonitorFileSelect = (file: File) => {
    setMonitorError('');
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setMonitorError('Invalid format. Only JPG and PNG images are allowed.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setMonitorError('Image exceeds the 10 MB limit.');
      return;
    }
    setMonitorFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setMonitorPreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitMonitorRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCropId) return;
    if (!monitorFile) {
      setMonitorError('Please select a plant image to analyze.');
      return;
    }

    setMonitoringLoading(true);
    setMonitorError('');
    try {
      const created = await addCropMonitoringRecord({
        cropId: selectedCropId,
        imageFile: monitorFile,
        plantPart: monitorPart,
        capturedAt: monitorCapturedAt,
      });
      onNotify(
        `Monitoring scan saved: ${created.detected_disease} (${created.confidence}% confidence)`,
        'success'
      );
      setMonitorModalOpen(false);
      setMonitorFile(null);
      setMonitorPreview('');
      await Promise.all([loadCropDetailBundle(selectedCropId), loadDashboard()]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to analyze monitoring image.';
      setMonitorError(msg);
      onNotify(msg, 'error');
    } finally {
      setMonitoringLoading(false);
    }
  };

  const handleRunComparison = async (idA: string, idB: string) => {
    if (!selectedCropId || !idA || !idB || idA === idB) return;
    setComparing(true);
    try {
      const res = await compareCropMonitoringRecords(selectedCropId, idA, idB);
      setCompareData(res);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Comparison failed.', 'error');
    } finally {
      setComparing(false);
    }
  };

  const handleDownloadCropPdf = () => {
    if (!selectedCropId) return;
    const url = getCropReportDownloadUrl(selectedCropId);
    const link = document.createElement('a');
    link.href = url;
    link.download = `crop-monitoring-${selectedCropId}.pdf`;
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    link.remove();
    onNotify('Generating Crop Monitoring PDF report...', 'success');
  };

  const inputClass =
    'w-full bg-slate-50 dark:bg-[#090F13] border border-slate-200 dark:border-white/[0.1] focus:border-emerald-500 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/25';

  const trendChart = useMemo(() => {
    const pts = trends?.points || [];
    if (pts.length === 0) return null;
    const w = 640;
    const h = 170;
    const padX = 36;
    const padY = 24;
    const getX = (idx: number) =>
      pts.length === 1 ? w / 2 : padX + (idx / (pts.length - 1)) * (w - padX * 2);
    const getY = (rank: number | null) => {
      const r = rank === null ? 1.5 : rank;
      // 0 (Healthy/Low) at bottom-ish -> higher health visually; 3 (Critical) at top of severity
      return h - padY - (r / 3) * (h - padY * 2);
    };
    const validPts = pts
      .map((p, i) => ({ ...p, x: getX(i), y: getY(p.severity_rank) }));
    const pathD = validPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    return { w, h, padX, padY, validPts, pathD };
  }, [trends]);

  // ============================================================
  // RENDER: INDIVIDUAL CROP DETAILS VIEW
  // ============================================================
  if (selectedCropId) {
    return (
      <div className="space-y-6 animate-page-enter">
        {/* Top Navigation & Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setSelectedCropId(null);
              setCropDetail(null);
            }}
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            {t('monitoring.backToAll')}
          </button>

          {cropDetail && (
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMonitorModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold shadow-sm transition-colors"
              >
                <Plus className="w-4 h-4" />
                {t('monitoring.addRecordBtn')}
              </button>
              <button
                type="button"
                onClick={handleDownloadCropPdf}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white/[0.1] dark:hover:bg-white/[0.16] text-white text-sm font-semibold transition-colors"
              >
                <FileDown className="w-4 h-4" />
                {t('monitoring.downloadPdfBtn')}
              </button>
              <button
                type="button"
                onClick={() => openRegisterModal(cropDetail)}
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.1] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
              >
                Edit Crop
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteCrop(cropDetail)}
                className="p-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/25 transition-colors"
                title="Delete registered crop"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {loadingDetail || !cropDetail ? (
          <div className="surface-card rounded-2xl p-12 text-center text-sm text-slate-500">
            Loading crop monitoring profile...
          </div>
        ) : (
          <>
            {/* Crop Overview + Latest AI Diagnosis */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 surface-card rounded-2xl p-6 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <div className="w-16 h-16 rounded-2xl overflow-hidden border border-slate-200 dark:border-white/[0.08] shrink-0">
                      <CropImage
                        src={cropDetail.thumbnail_url}
                        alt={cropDetail.crop_name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div>
                      <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                        {cropDetail.crop_name}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {cropDetail.crop_type}
                        {cropDetail.variety ? ` · ${cropDetail.variety}` : ''} · {cropDetail.crop_id}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={cropDetail.monitoring_status} />
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-100 dark:border-white/[0.06]">
                  <div>
                    <span className="text-slate-500 block">Field / Plot</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {cropDetail.field_name}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Location</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {cropDetail.field_location}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Planting Date</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {cropDetail.planting_date}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Area Cultivated</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {cropDetail.area_cultivated || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Last Monitored</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {formatDate(cropDetail.last_monitored_at)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Total Scans</span>
                    <span className="font-semibold font-mono-num text-slate-800 dark:text-slate-200">
                      {cropDetail.record_count}
                    </span>
                  </div>
                </div>
                {cropDetail.notes && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-white/[0.03] rounded-xl p-3">
                    {cropDetail.notes}
                  </p>
                )}
              </div>

              {/* Latest AI Diagnosis Card */}
              <div className="lg:col-span-7 surface-card rounded-2xl p-6 flex flex-col justify-between space-y-4">
                {latestRecord ? (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-white/[0.06]">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                          Latest AI Diagnosis ({latestRecord.plant_part})
                        </span>
                        <h3 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
                          {latestRecord.detected_disease}
                        </h3>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                        <span className="px-3 py-1 rounded-full bg-slate-100 dark:bg-white/[0.08] text-slate-800 dark:text-slate-200">
                          {latestRecord.disease_status}
                        </span>
                        <span className="px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300">
                          Severity: {latestRecord.severity}
                        </span>
                        <span className="px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-mono-num">
                          AI Confidence: {latestRecord.confidence}%
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03]">
                        <div className="font-bold text-slate-800 dark:text-slate-200 mb-1">
                          Visible Symptoms
                        </div>
                        <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                          {latestRecord.symptoms || 'No symptoms recorded.'}
                        </p>
                      </div>
                      <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-100 dark:border-emerald-500/20">
                        <div className="font-bold text-emerald-900 dark:text-emerald-300 mb-1">
                          Recommendations
                        </div>
                        <p className="text-emerald-800 dark:text-emerald-200 leading-relaxed">
                          {latestRecord.recommendations}
                        </p>
                      </div>
                    </div>

                    {latestRecord.prediction_note && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {latestRecord.prediction_note}
                      </p>
                    )}
                  </>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
                    <Microscope className="w-10 h-10 text-slate-300 mb-2" />
                    <p className="font-semibold text-slate-700 dark:text-slate-200">
                      No monitoring scans recorded yet
                    </p>
                    <p className="text-xs text-slate-500 mt-1 max-w-sm">
                      Upload a plant image to run Sarox AgriDetector and start tracking this crop&apos;s health over time.
                    </p>
                    <button
                      type="button"
                      onClick={() => setMonitorModalOpen(true)}
                      className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                    >
                      <Plus className="w-4 h-4" />
                      {t('monitoring.addRecordBtn')}
                    </button>
                  </div>
                )}
              </div>
            </section>

            {/* Sub-tabs: History | Health Trends | Compare Images */}
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-white/[0.08] pb-3">
              <button
                type="button"
                onClick={() => setDetailTab('history')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                  detailTab === 'history'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white dark:bg-[#0D1318] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/[0.08]'
                }`}
              >
                <ClipboardList className="w-3.5 h-3.5" />
                {t('monitoring.tabHistory')} ({history.length})
              </button>
              <button
                type="button"
                onClick={() => setDetailTab('trends')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                  detailTab === 'trends'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white dark:bg-[#0D1318] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/[0.08]'
                }`}
              >
                <Activity className="w-3.5 h-3.5" />
                {t('monitoring.tabTrends')}
              </button>
              <button
                type="button"
                onClick={() => setDetailTab('compare')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                  detailTab === 'compare'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white dark:bg-[#0D1318] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/[0.08]'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5" />
                {t('monitoring.tabCompare')}
              </button>
            </div>

            {/* TAB 1: MONITORING HISTORY */}
            {detailTab === 'history' && (
              <section className="surface-card rounded-2xl overflow-hidden">
                {history.length === 0 ? (
                  <div className="p-10 text-center text-sm text-slate-500">
                    No monitoring records yet for {cropDetail.crop_name}.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-white/[0.03] text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-white/[0.06]">
                          <th className="px-5 py-3 font-semibold">Image</th>
                          <th className="px-5 py-3 font-semibold">Date</th>
                          <th className="px-5 py-3 font-semibold">Detected Disease</th>
                          <th className="px-5 py-3 font-semibold">Confidence</th>
                          <th className="px-5 py-3 font-semibold">Severity</th>
                          <th className="px-5 py-3 font-semibold">Change From Previous</th>
                          <th className="px-5 py-3 font-semibold text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                        {history.map((rec) => (
                          <tr key={rec.record_id} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                            <td className="px-5 py-3">
                              <div className="w-12 h-10 rounded-lg overflow-hidden border border-slate-200 dark:border-white/[0.08] shrink-0">
                                <CropImage
                                  src={rec.image_url}
                                  alt={rec.detected_disease}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                            </td>
                            <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              {formatDate(rec.analyzed_at)}
                            </td>
                            <td className="px-5 py-3">
                              <div className="font-semibold text-slate-900 dark:text-white">
                                {rec.detected_disease}
                              </div>
                              <div className="text-[11px] text-slate-500">{rec.plant_part}</div>
                            </td>
                            <td className="px-5 py-3 font-mono-num text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                              {rec.confidence}%
                            </td>
                            <td className="px-5 py-3 text-xs font-semibold text-slate-700 dark:text-slate-200">
                              {rec.severity}
                            </td>
                            <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-300 max-w-xs">
                              {rec.change_from_previous || 'Baseline scan'}
                            </td>
                            <td className="px-5 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => setInspectedRecord(rec)}
                                className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
                              >
                                View Analysis
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}

            {/* TAB 2: CROP HEALTH TRENDS */}
            {detailTab === 'trends' && trends && (
              <section className="surface-card rounded-2xl p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      Severity &amp; Disease Progression Timeline
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {trends.progression_summary}
                    </p>
                  </div>
                  <StatusBadge status={trends.overall_status} />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03]">
                    <span className="text-slate-500 block">Previous Diagnosis</span>
                    <span className="font-bold text-slate-900 dark:text-white mt-0.5 block">
                      {trends.previous_diagnosis || '—'}
                    </span>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03]">
                    <span className="text-slate-500 block">Current Diagnosis</span>
                    <span className="font-bold text-slate-900 dark:text-white mt-0.5 block">
                      {trends.current_diagnosis || '—'}
                    </span>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03]">
                    <span className="text-slate-500 block">Previous Severity</span>
                    <span className="font-bold text-slate-900 dark:text-white mt-0.5 block">
                      {trends.previous_severity || '—'}
                    </span>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03]">
                    <span className="text-slate-500 block">Current Severity</span>
                    <span className="font-bold text-slate-900 dark:text-white mt-0.5 block">
                      {trends.current_severity || '—'}
                    </span>
                  </div>
                </div>

                {trendChart ? (
                  <div className="overflow-x-auto pt-2">
                    <svg
                      viewBox={`0 0 ${trendChart.w} ${trendChart.h}`}
                      className="w-full min-w-[460px] h-48 overflow-visible"
                      role="img"
                      aria-label="Severity progression timeline"
                    >
                      {[
                        { rank: 0, label: 'Healthy/Low' },
                        { rank: 1, label: 'Moderate' },
                        { rank: 2, label: 'High' },
                        { rank: 3, label: 'Critical' },
                      ].map((lvl) => {
                        const y =
                          trendChart.h -
                          trendChart.padY -
                          (lvl.rank / 3) * (trendChart.h - trendChart.padY * 2);
                        return (
                          <g key={lvl.rank}>
                            <line
                              x1={trendChart.padX}
                              x2={trendChart.w - trendChart.padX}
                              y1={y}
                              y2={y}
                              stroke="currentColor"
                              className="text-slate-200 dark:text-white/[0.07]"
                              strokeDasharray="4 4"
                            />
                            <text
                              x={4}
                              y={y + 3}
                              className="fill-slate-400 text-[10px]"
                            >
                              {lvl.label}
                            </text>
                          </g>
                        );
                      })}
                      <path
                        d={trendChart.pathD}
                        fill="none"
                        stroke="#059669"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      {trendChart.validPts.map((pt) => (
                        <g key={pt.record_id}>
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r="5"
                            fill={pt.disease_status === 'Healthy' ? '#10b981' : '#f43f5e'}
                            stroke="#ffffff"
                            strokeWidth="2"
                          />
                          <text
                            x={pt.x}
                            y={trendChart.h - 4}
                            textAnchor="middle"
                            className="fill-slate-500 text-[10px]"
                          >
                            {pt.date_label}
                          </text>
                          <text
                            x={pt.x}
                            y={pt.y - 10}
                            textAnchor="middle"
                            className="fill-slate-700 dark:fill-slate-200 text-[10px] font-semibold"
                          >
                            {pt.severity}
                          </text>
                        </g>
                      ))}
                    </svg>
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 py-6 text-center">
                    Add at least one monitoring scan to visualize crop health trends.
                  </p>
                )}

                <p className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-white/[0.03] rounded-xl p-3">
                  <strong>How Trend Is Calculated:</strong> {trends.methodology}
                </p>
              </section>
            )}

            {/* TAB 3: COMPARE MONITORING IMAGES */}
            {detailTab === 'compare' && (
              <section className="surface-card rounded-2xl p-6 space-y-5">
                {history.length < 2 ? (
                  <div className="text-center py-8 text-sm text-slate-500">
                    Add at least two monitoring records for this crop to compare images side by side.
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                      <div>
                        <label className="text-xs font-semibold text-slate-500 block mb-1">
                          First Scan
                        </label>
                        <select
                          value={compareA}
                          onChange={(e) => {
                            setCompareA(e.target.value);
                            void handleRunComparison(e.target.value, compareB);
                          }}
                          className={inputClass}
                        >
                          {history.map((r) => (
                            <option key={r.record_id} value={r.record_id}>
                              {formatDate(r.analyzed_at)} — {r.detected_disease} ({r.severity})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-slate-500 block mb-1">
                          Second Scan
                        </label>
                        <select
                          value={compareB}
                          onChange={(e) => {
                            setCompareB(e.target.value);
                            void handleRunComparison(compareA, e.target.value);
                          }}
                          className={inputClass}
                        >
                          {history.map((r) => (
                            <option key={r.record_id} value={r.record_id}>
                              {formatDate(r.analyzed_at)} — {r.detected_disease} ({r.severity})
                            </option>
                          ))}
                        </select>
                      </div>
                      <button
                        type="button"
                        disabled={comparing || !compareA || !compareB || compareA === compareB}
                        onClick={() => void handleRunComparison(compareA, compareB)}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-300 text-white text-sm font-semibold"
                      >
                        <GitCompare className="w-4 h-4" />
                        {comparing ? 'Comparing...' : 'Compare'}
                      </button>
                    </div>

                    {compareData && (
                      <div className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                          {[
                            { title: 'Previous Scan', rec: compareData.previous_record },
                            { title: 'Latest Scan', rec: compareData.latest_record },
                          ].map(({ title, rec }) => (
                            <div
                              key={rec.record_id}
                              className="rounded-2xl border border-slate-200 dark:border-white/[0.08] overflow-hidden bg-slate-50/50 dark:bg-white/[0.02]"
                            >
                              <div className="px-4 py-2.5 border-b border-slate-200 dark:border-white/[0.06] flex items-center justify-between text-xs font-bold">
                                <span>{title}</span>
                                <span className="text-slate-500">{formatDate(rec.analyzed_at)}</span>
                              </div>
                              <CropImage
                                src={rec.image_url}
                                alt={rec.detected_disease}
                                className="w-full h-56 object-cover"
                              />
                              <div className="p-4 space-y-1 text-xs">
                                <div className="font-bold text-sm text-slate-900 dark:text-white">
                                  {rec.detected_disease}
                                </div>
                                <div className="text-slate-600 dark:text-slate-300">
                                  Status: <strong>{rec.disease_status}</strong> · Severity:{' '}
                                  <strong>{rec.severity}</strong> · Confidence:{' '}
                                  <strong className="font-mono-num">{rec.confidence}%</strong>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="rounded-2xl p-4 bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/25 text-xs space-y-1">
                          <div className="font-bold text-emerald-900 dark:text-emerald-300">
                            Diagnosis: {compareData.diagnosis_comparison} · Severity:{' '}
                            {compareData.severity_comparison}
                          </div>
                          <p className="text-emerald-800 dark:text-emerald-200 leading-relaxed">
                            {compareData.explanation}
                          </p>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </section>
            )}
          </>
        )}

        {/* Modal: Add Monitoring Record */}
        {monitorModalOpen && (
          <div
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setMonitorModalOpen(false)}
          >
            <div
              className="bg-white dark:bg-[#0D1318] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200 dark:border-white/[0.08]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  {t('monitoring.scanModalTitle')}
                </h3>
                <button
                  type="button"
                  onClick={() => setMonitorModalOpen(false)}
                  className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmitMonitorRecord} className="space-y-4">
                <div
                  onClick={() => monitorFileRef.current?.click()}
                  className="border-2 border-dashed border-emerald-300 dark:border-emerald-500/30 rounded-2xl p-5 text-center cursor-pointer hover:bg-emerald-50/40 dark:hover:bg-emerald-500/10 transition-colors"
                >
                  <input
                    ref={monitorFileRef}
                    type="file"
                    accept="image/jpeg,image/png"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleMonitorFileSelect(f);
                    }}
                  />
                  {monitorPreview ? (
                    <img
                      src={monitorPreview}
                      alt="Monitoring preview"
                      className="max-h-48 mx-auto rounded-xl object-contain"
                    />
                  ) : (
                    <div className="space-y-1.5">
                      <UploadCloud className="w-8 h-8 text-emerald-600 mx-auto" />
                      <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                        {t('monitoring.scanImageLabel')}
                      </p>
                      <p className="text-xs text-slate-500">{t('detection.fileLimits')}</p>
                    </div>
                  )}
                </div>

                {monitorError && (
                  <p className="text-xs text-rose-600 font-medium">{monitorError}</p>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-500 block mb-1">
                      {t('monitoring.scanPartLabel')}
                    </label>
                    <select
                      value={monitorPart}
                      onChange={(e) => setMonitorPart(e.target.value)}
                      className={inputClass}
                    >
                      {PLANT_PARTS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-500 block mb-1">
                      {t('monitoring.scanDateLabel')}
                    </label>
                    <input
                      type="date"
                      value={monitorCapturedAt}
                      onChange={(e) => setMonitorCapturedAt(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={monitoringLoading}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-400 text-white font-semibold text-sm transition-colors"
                >
                  {monitoringLoading ? 'Running Sarox AI Analysis...' : 'Analyze & Save Record'}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Modal: Inspect Individual Monitoring Record */}
        {inspectedRecord && (
          <div
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setInspectedRecord(null)}
          >
            <div
              className="bg-white dark:bg-[#0D1318] rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200 dark:border-white/[0.08] max-h-[85vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    {inspectedRecord.detected_disease}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {inspectedRecord.record_id} · {formatDate(inspectedRecord.analyzed_at)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedRecord(null)}
                  className="p-1 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <CropImage
                src={inspectedRecord.image_url}
                alt={inspectedRecord.detected_disease}
                className="w-full h-48 rounded-xl object-cover"
              />
              <div className="text-xs space-y-2.5 text-slate-700 dark:text-slate-200">
                <p>
                  <strong>Status:</strong> {inspectedRecord.disease_status} ·{' '}
                  <strong>Severity:</strong> {inspectedRecord.severity} ·{' '}
                  <strong>Confidence:</strong> {inspectedRecord.confidence}%
                </p>
                <p>
                  <strong>Symptoms:</strong> {inspectedRecord.symptoms}
                </p>
                <p>
                  <strong>Possible Causes:</strong> {inspectedRecord.possible_causes}
                </p>
                <p>
                  <strong>Recommendations:</strong> {inspectedRecord.recommendations}
                </p>
                <p>
                  <strong>Preventive Measures:</strong> {inspectedRecord.preventive_measures}
                </p>
                {inspectedRecord.change_from_previous && (
                  <p className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.04]">
                    <strong>Progression Note:</strong> {inspectedRecord.change_from_previous}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ============================================================
  // RENDER: CROP MONITORING DASHBOARD
  // ============================================================
  return (
    <div className="space-y-6 animate-page-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t('monitoring.title')}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {t('monitoring.subtitle')}
          </p>
        </div>
        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="p-2.5 rounded-xl border border-slate-200 dark:border-white/[0.1] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
            title={t('weather.refreshBtn')}
          >
            <RefreshCw className={`w-4 h-4 ${loadingDashboard ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => openRegisterModal()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            {t('monitoring.registerBtn')}
          </button>
        </div>
      </div>

      {dashboardError && (
        <div className="rounded-2xl p-4 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 text-sm text-rose-800 dark:text-rose-200 flex items-center gap-2.5">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>{dashboardError}</span>
        </div>
      )}

      {/* 6 Summary KPIs */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {[
          { label: t('monitoring.totalCrops'), value: stats.total_crops, icon: Sprout, tone: 'text-slate-800 dark:text-white' },
          { label: t('monitoring.attentionCrops'), value: stats.crops_requiring_attention, icon: AlertTriangle, tone: 'text-amber-600 dark:text-amber-400' },
          { label: t('monitoring.healthyCrops'), value: stats.healthy_crops, icon: CheckCircle2, tone: 'text-emerald-600 dark:text-emerald-400' },
          { label: t('monitoring.totalRecords'), value: stats.total_monitoring_records, icon: Layers, tone: 'text-sky-600 dark:text-sky-400' },
          { label: t('monitoring.improvingCrops'), value: stats.crops_improving, icon: TrendingUp, tone: 'text-teal-600 dark:text-teal-400' },
          { label: t('monitoring.worseningCrops'), value: stats.crops_deteriorating, icon: TrendingDown, tone: 'text-rose-600 dark:text-rose-400' },
        ].map((kpi) => (
          <div key={kpi.label} className="surface-card rounded-2xl p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>{kpi.label}</span>
              <kpi.icon className="w-4 h-4 text-slate-400" />
            </div>
            <div className={`font-display text-2xl font-bold ${kpi.tone}`}>
              <AnimatedNumber value={kpi.value} />
            </div>
          </div>
        ))}
      </section>

      {/* Registered Crops Grid */}
      {loadingDashboard ? (
        <div className="surface-card rounded-2xl p-12 text-center text-sm text-slate-500">
          {t('common.loading')}
        </div>
      ) : crops.length === 0 ? (
        <div className="surface-card rounded-2xl p-12 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-500/12 text-emerald-600 flex items-center justify-center mx-auto">
            <Sprout className="w-7 h-7" />
          </div>
          <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {t('monitoring.emptyTitle')}
          </h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            {t('monitoring.emptyDesc')}
          </p>
          <button
            type="button"
            onClick={() => openRegisterModal()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            {t('monitoring.registerBtn')}
          </button>
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {crops.map((crop) => (
            <div
              key={crop.crop_id}
              onClick={() => openCropDetails(crop.crop_id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') openCropDetails(crop.crop_id);
              }}
              className="surface-card surface-card-interactive rounded-2xl overflow-hidden text-left cursor-pointer flex flex-col"
            >
              <div className="relative h-40 bg-slate-100 dark:bg-[#091115]">
                <CropImage
                  src={crop.thumbnail_url}
                  alt={crop.crop_name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 right-3">
                  <StatusBadge status={crop.monitoring_status} />
                </div>
                <div className="absolute bottom-3 left-3 bg-black/60 backdrop-blur-md text-white text-[11px] font-semibold px-2.5 py-1 rounded-lg">
                  {crop.crop_type} · {crop.record_count} scans
                </div>
              </div>

              <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    {crop.crop_name}
                  </h3>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400 mt-1">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                      {crop.field_name} · {crop.field_location}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      Planted {crop.planting_date}
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-white/[0.06] grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-slate-500 block">Latest Condition</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 truncate block">
                      {crop.latest_disease || 'Not scanned yet'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Severity / Last Scan</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 truncate block">
                      {crop.latest_severity ? `${crop.latest_severity} · ` : ''}
                      {formatDate(crop.last_monitored_at)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Modal: Register / Edit Crop */}
      {registerOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setRegisterOpen(false)}
        >
          <div
            className="bg-white dark:bg-[#0D1318] rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200 dark:border-white/[0.08] max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {editingCrop ? t('monitoring.registerBtn') : t('monitoring.registerBtn')}
              </h3>
              <button
                type="button"
                onClick={() => setRegisterOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCrop} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-semibold text-slate-500 block mb-1">
                    {t('monitoring.formCropName')} *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.crop_name}
                    onChange={(e) => setForm({ ...form, crop_name: e.target.value })}
                    placeholder="e.g. North Paddy Plot"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 block mb-1">
                    {t('monitoring.formCropType')} *
                  </label>
                  <select
                    value={form.crop_type}
                    onChange={(e) => setForm({ ...form, crop_type: e.target.value })}
                    className={inputClass}
                  >
                    {SUPPORTED_MONITORING_CROPS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 block mb-1">
                    {t('monitoring.formVariety')}
                  </label>
                  <input
                    type="text"
                    value={form.variety}
                    onChange={(e) => setForm({ ...form, variety: e.target.value })}
                    placeholder="e.g. BPT-5204"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 block mb-1">
                    {t('monitoring.formPlantingDate')} *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.planting_date}
                    onChange={(e) => setForm({ ...form, planting_date: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 block mb-1">
                    {t('monitoring.formFieldName')} *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.field_name}
                    onChange={(e) => setForm({ ...form, field_name: e.target.value })}
                    placeholder="e.g. Block A"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 block mb-1">
                    {t('monitoring.formFieldLocation')} *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.field_location}
                    onChange={(e) => setForm({ ...form, field_location: e.target.value })}
                    placeholder="e.g. Vijayawada"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-500 block mb-1">
                  {t('monitoring.formArea')}
                </label>
                <input
                  type="text"
                  value={form.area_cultivated}
                  onChange={(e) => setForm({ ...form, area_cultivated: e.target.value })}
                  placeholder="e.g. 1.5 Acres"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-500 block mb-1">
                  {t('monitoring.formNotes')}
                </label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Soil type, irrigation setup, or baseline notes..."
                  className={inputClass}
                />
              </div>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setRegisterOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 text-xs font-semibold"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submittingCrop}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-400 text-white text-xs font-semibold"
                >
                  {submittingCrop
                    ? t('common.loading')
                    : editingCrop
                      ? t('common.save')
                      : t('monitoring.formSubmit')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
