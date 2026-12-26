import React, { useRef, useState } from 'react';
import {
  UploadCloud,
  Camera,
  Microscope,
  CheckCircle2,
  ShieldAlert,
  Leaf,
  FlaskConical,
  ShieldCheck,
  FileBarChart2,
  MessageSquare,
  X,
  RotateCcw,
  Sun,
  Focus,
  Crop,
  ArrowRight,
} from 'lucide-react';
import { AnalysisRecord, FarmerSettings } from '../types';
import { AI_MODELS, ASSETS, CROP_TYPES, PLANT_PARTS, SAMPLE_SPECIMENS } from '../data/seedData';
import { StatusLabel } from '../components/StatusLabel';
import { CropImage } from '../components/CropImage';
import { analyzePlantWithBackend } from '../services/api';
import { useTranslation } from '../i18n/LanguageContext';

interface DiseaseDetectionPageProps {
  settings: FarmerSettings;
  onSaveRecord: (record: AnalysisRecord) => void;
  onOpenReport: (record: AnalysisRecord) => void;
  onAskAboutDiagnosis: (prompt: string) => void;
  onNotify: (msg: string, tone: 'success' | 'error') => void;
}

const REGIONAL_THREATS = [
  {
    id: 'threat-rice',
    title: 'Rice Leaf Blast',
    cropType: 'Rice (Paddy)',
    risk: 'High Risk',
    note: 'Grey-centered diamond spots spreading fast in 84% overnight humidity.',
    image: ASSETS.riceLeaf,
  },
  {
    id: 'threat-tomato',
    title: 'Tomato Early Blight',
    cropType: 'Tomato',
    risk: 'High Risk',
    note: 'Concentric target rings forming on lower shaded foliage first.',
    image: ASSETS.tomatoLeaf,
  },
  {
    id: 'threat-wheat',
    title: 'Wheat Tan Spot',
    cropType: 'Wheat',
    risk: 'Moderate',
    note: 'Oval tan lesions edged with yellow halos after morning dew.',
    image: ASSETS.wheatLeaf,
  },
];

export function DiseaseDetectionPage({
  settings,
  onSaveRecord,
  onOpenReport,
  onAskAboutDiagnosis,
  onNotify,
}: DiseaseDetectionPageProps) {
  const { t } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [selectedImage, setSelectedImage] = useState<string>('');
  const [selectedSamplePath, setSelectedSamplePath] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);

  const [modelId, setModelId] = useState(AI_MODELS[0].id);
  const [cropType, setCropType] = useState(CROP_TYPES[0]);
  const [plantPart, setPlantPart] = useState(PLANT_PARTS[0]);

  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<AnalysisRecord | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'organic' | 'chemical' | 'prevention'>('overview');

  const handleFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      onNotify('Please select a JPG, PNG, or WebP image file.', 'error');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      onNotify('Image exceeds 10MB limit. Please choose a smaller photo.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSelectedImage(reader.result);
        setSelectedSamplePath('');
        setResult(null);
        setErrorMsg('');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const selectSpecimen = (imageUrl: string, crop: string, part = 'Leaf') => {
    setSelectedImage(imageUrl);
    setSelectedSamplePath(imageUrl);
    setCropType(crop);
    setPlantPart(part);
    setResult(null);
    setErrorMsg('');
  };

  const handleAnalyze = async () => {
    if (!selectedImage) {
      onNotify('Upload a plant photo or pick a sample specimen first.', 'error');
      return;
    }

    setAnalyzing(true);
    setErrorMsg('');

    try {
      const newRecord = await analyzePlantWithBackend({
        imageDataUrl: selectedSamplePath ? undefined : selectedImage,
        sampleAssetPath: selectedSamplePath || undefined,
        cropType,
        plantPart,
        modelId,
      });

      setResult(newRecord);
      setActiveTab('overview');
      onSaveRecord(newRecord);
      onNotify(`Diagnosis saved: ${newRecord.diseaseName}`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach diagnostic service.';
      setErrorMsg(msg);
      onNotify(msg, 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-6 animate-page-enter">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t('detection.title')}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {t('detection.subtitle', { language: settings.language })}
          </p>
        </div>
        {selectedImage && (
          <button
            onClick={() => {
              setSelectedImage('');
              setSelectedSamplePath('');
              setResult(null);
              setErrorMsg('');
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors self-start sm:self-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t('detection.clearImage')}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Upload & Config Column */}
        <div className="lg:col-span-5 surface-card rounded-2xl p-6 space-y-5 animate-card-rise stagger-1">
          <div>
            <label className="text-sm font-bold text-slate-900 dark:text-white block mb-3">
              {t('detection.uploadTitle')}
            </label>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => !selectedImage && fileInputRef.current?.click()}
              className={`relative rounded-2xl border-2 border-dashed overflow-hidden transition-all duration-200 ${
                selectedImage
                  ? 'border-emerald-400/70 bg-slate-900'
                  : isDragging
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/10 cursor-pointer'
                    : 'border-emerald-300 dark:border-emerald-500/25 hover:border-emerald-500 bg-emerald-50/45 dark:bg-[#091210]/60 cursor-pointer'
              }`}
            >
              {selectedImage ? (
                <div className="relative h-60 w-full overflow-hidden">
                  <CropImage
                    src={selectedImage}
                    alt="Selected plant specimen"
                    className="w-full h-full object-cover"
                  />
                  {analyzing && (
                    <div className="absolute inset-0 bg-emerald-950/35 pointer-events-none">
                      <div className="w-full h-1 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_24px_rgba(52,211,153,0.95)] animate-scan-sweep" />
                    </div>
                  )}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedImage('');
                      setSelectedSamplePath('');
                      setResult(null);
                    }}
                    className="absolute top-3 right-3 p-1.5 rounded-lg bg-slate-900/75 hover:bg-slate-900 text-white transition-colors"
                    aria-label="Remove image"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="h-56 flex flex-col items-center justify-center p-6 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/25 flex items-center justify-center text-emerald-700 dark:text-emerald-400 mb-3">
                    <UploadCloud className="w-6 h-6" />
                  </div>
                  <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {t('detection.dragDrop')}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    {t('detection.fileLimits')}
                  </div>
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFile(file);
                }}
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFile(file);
                }}
              />
            </div>

            <button
              onClick={() => cameraInputRef.current?.click()}
              className="mt-3 w-full py-2.5 px-4 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] border border-slate-200 dark:border-white/[0.08] text-sm font-semibold text-slate-700 dark:text-slate-200 transition-colors flex items-center justify-center gap-2"
            >
              <Camera className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              {t('detection.useCamera')}
            </button>
          </div>

          <div>
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
              Quick Test Specimens
            </div>
            <div className="grid grid-cols-4 gap-2">
              {SAMPLE_SPECIMENS.map((sample) => {
                const active = selectedSamplePath === sample.imageUrl;
                return (
                  <button
                    key={sample.id}
                    onClick={() => selectSpecimen(sample.imageUrl, sample.cropType, sample.plantPart)}
                    className={`group rounded-xl overflow-hidden border text-left transition-all duration-200 ${
                      active
                        ? 'border-emerald-500 ring-2 ring-emerald-500/30'
                        : 'border-slate-200 dark:border-white/[0.08] hover:border-emerald-400'
                    }`}
                  >
                    <CropImage
                      src={sample.imageUrl}
                      alt={sample.label}
                      className="w-full h-14 object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                    <div className="px-1.5 py-1 bg-slate-50 dark:bg-[#090F13] text-[10px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                      {sample.label}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-4 pt-3 border-t border-slate-100 dark:border-white/[0.06]">
            <div>
              <label htmlFor="model-select" className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1.5">
                {t('detection.modelLabel')}
              </label>
              <select
                id="model-select"
                value={modelId}
                onChange={(e) => setModelId(e.target.value)}
                className="w-full bg-slate-50 dark:bg-[#090F13] border border-slate-200 dark:border-white/[0.1] rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50"
              >
                {AI_MODELS.map((m) => (
                  <option key={m.id} value={m.id} className="bg-white dark:bg-[#0D1318]">
                    {m.id}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="crop-select" className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1.5">
                  {t('detection.cropLabel')}
                </label>
                <select
                  id="crop-select"
                  value={cropType}
                  onChange={(e) => setCropType(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-[#090F13] border border-slate-200 dark:border-white/[0.1] rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50"
                >
                  {CROP_TYPES.map((crop) => (
                    <option key={crop} value={crop} className="bg-white dark:bg-[#0D1318]">
                      {crop}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="part-select" className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1.5">
                  {t('detection.partLabel')}
                </label>
                <select
                  id="part-select"
                  value={plantPart}
                  onChange={(e) => setPlantPart(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-[#090F13] border border-slate-200 dark:border-white/[0.1] rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50"
                >
                  {PLANT_PARTS.map((part) => (
                    <option key={part} value={part} className="bg-white dark:bg-[#0D1318]">
                      {part}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              onClick={handleAnalyze}
              disabled={analyzing || !selectedImage}
              className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-600/40 disabled:text-white/80 text-white font-semibold text-sm transition-all duration-200 shadow-lg shadow-emerald-600/20 disabled:shadow-none flex items-center justify-center gap-2 active:scale-[0.99]"
            >
              <Microscope className={`w-4 h-4 ${analyzing ? 'animate-spin' : ''}`} />
              {analyzing ? t('detection.analyzingBtn') : t('detection.analyzeBtn')}
            </button>
          </div>
        </div>

        {/* Right Result OR Rich Field Guide Column */}
        <div className="lg:col-span-7 space-y-5 animate-card-rise stagger-2">
          {!result && !analyzing && !errorMsg && (
            <>
              {/* Photo Capture Tips */}
              <div className="surface-card rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      {t('detection.emptyResultTitle')}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {t('detection.emptyResultDesc')}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/12 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                    <Microscope className="w-5 h-5" />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-100 dark:border-white/[0.06]">
                    <Sun className="w-5 h-5 text-amber-500 mb-2" />
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">Natural Daylight</div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      Avoid harsh shadows or camera flash glare on damp leaves.
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-100 dark:border-white/[0.06]">
                    <Focus className="w-5 h-5 text-emerald-600 dark:text-emerald-400 mb-2" />
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">Sharp Focus</div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      Hold 15–20cm away so lesion borders and leaf veins stay crisp.
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-100 dark:border-white/[0.06]">
                    <Crop className="w-5 h-5 text-sky-600 dark:text-sky-400 mb-2" />
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">Single Leaf Frame</div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      Center one affected leaf showing both healthy and spotted areas.
                    </p>
                  </div>
                </div>
              </div>

              {/* Active Regional Crop Threats */}
              <div className="surface-card rounded-2xl p-6 space-y-4">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Common Threats Around {settings.location}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Click any threat card to load its reference specimen and run a live analysis.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {REGIONAL_THREATS.map((threat) => (
                    <button
                      key={threat.id}
                      onClick={() => selectSpecimen(threat.image, threat.cropType, 'Leaf')}
                      className="group rounded-xl overflow-hidden border border-slate-200 dark:border-white/[0.08] hover:border-emerald-400 text-left bg-white dark:bg-[#0D1318] transition-all duration-200 hover:-translate-y-0.5"
                    >
                      <div className="relative h-28 overflow-hidden">
                        <CropImage
                          src={threat.image}
                          alt={threat.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                        <div className="absolute bottom-2 left-2.5 text-[11px] font-semibold text-amber-200">
                          {threat.risk}
                        </div>
                      </div>
                      <div className="p-3">
                        <div className="text-sm font-bold text-slate-900 dark:text-white">{threat.title}</div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                          {threat.note}
                        </p>
                        <div className="mt-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                          Load Specimen
                          <ArrowRight className="w-3 h-3" />
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {analyzing && (
            <div className="surface-card rounded-2xl p-8 flex flex-col justify-center space-y-6 min-h-[420px]">
              <div className="flex items-center gap-3 text-emerald-700 dark:text-emerald-300">
                <Microscope className="w-5 h-5 animate-pulse" />
                <span className="font-display text-lg font-bold">
                  Analyzing {cropType} {plantPart} specimen...
                </span>
              </div>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Inspecting leaf texture, lesion geometry, and chlorotic margins using {modelId}.
              </p>
              <div className="space-y-3">
                {[100, 82, 92, 65].map((w, idx) => (
                  <div
                    key={idx}
                    className="relative h-4 rounded-lg bg-slate-100 dark:bg-white/[0.05] overflow-hidden shimmer-overlay"
                    style={{ width: `${w}%` }}
                  />
                ))}
              </div>
            </div>
          )}

          {errorMsg && !analyzing && (
            <div className="surface-card rounded-2xl p-10 flex flex-col items-center justify-center text-center min-h-[380px]">
              <div className="w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-500/12 border border-rose-200 dark:border-rose-500/25 flex items-center justify-center text-rose-600 dark:text-rose-400 mb-4">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">Analysis Unavailable</h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-md leading-relaxed">{errorMsg}</p>
              <button
                onClick={handleAnalyze}
                className="mt-5 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white/[0.1] text-sm font-semibold text-white transition-colors"
              >
                Try Again
              </button>
            </div>
          )}

          {result && !analyzing && (
            <div className="surface-card rounded-2xl p-6 space-y-6 animate-page-enter">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-100 dark:border-white/[0.07]">
                <div>
                  <div className="flex items-center gap-3 flex-wrap">
                    <StatusLabel status={result.status} />
                    <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-400">{t('detection.severityLabel')}: {result.severity}</span>
                    <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                    <span className="font-mono-num text-xs text-slate-500">{result.id}</span>
                  </div>
                  <h3 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-2">
                    {result.diseaseName}
                  </h3>
                  <div className="text-xs text-slate-500 dark:text-slate-400 italic mt-0.5">
                    {result.scientificName} · {result.cropName} ({result.plantPart})
                  </div>
                </div>

                <div className="text-left sm:text-right shrink-0">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{t('detection.confidenceScore')}</div>
                  <div className="font-mono-num text-3xl font-bold text-emerald-600 dark:text-emerald-400 leading-tight">
                    {result.confidence}%
                  </div>
                </div>
              </div>

              <div className="h-2.5 rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
                <div
                  className={`h-full rounded-full animate-bar-grow ${
                    result.status === 'Healthy'
                      ? 'bg-emerald-500'
                      : result.status === 'Diseased'
                        ? 'bg-rose-500'
                        : 'bg-amber-500'
                  }`}
                  style={{ width: `${result.confidence}%` }}
                />
              </div>

              {(result.status === 'Low Confidence' || result.status === 'No Matching Class' || result.confidenceWarning) && (
                <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 flex items-start gap-3">
                  <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div className="text-xs sm:text-sm text-amber-900 dark:text-amber-200 leading-relaxed">
                    <strong>
                      {result.status === 'No Matching Class'
                        ? 'No Matching Class:'
                        : 'Visual Verification Recommended:'}
                    </strong>{' '}
                    {result.confidenceWarning ||
                      'Low confidence – Please upload a clearer image for better results. This prediction is not a confirmed diagnosis.'}
                  </div>
                </div>
              )}

              {result.topPredictions && result.topPredictions.length > 0 && (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.07] space-y-2.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    {t('detection.otherPredictions')} ({result.topPredictions.length})
                  </div>
                  <div className="space-y-2">
                    {result.topPredictions.map((tp, idx) => {
                      const pct = Math.round(tp.confidence_score * 1000) / 10;
                      return (
                        <div key={`${tp.label}-${idx}`} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-slate-800 dark:text-slate-200">
                              {idx + 1}. {tp.display_name || tp.label}
                            </span>
                            <span className="font-mono-num font-bold text-slate-700 dark:text-slate-300">
                              {pct}%
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-emerald-500"
                              style={{ width: `${Math.min(100, Math.max(2, pct))}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {result.immediateAction && (
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-500/[0.08] border border-emerald-200 dark:border-emerald-500/20">
                  <div className="text-xs font-bold text-emerald-800 dark:text-emerald-300 mb-1">
                    {t('detection.recommendedActions')}
                  </div>
                  <p className="text-sm text-emerald-950/90 dark:text-slate-200 leading-relaxed">{result.immediateAction}</p>
                </div>
              )}

              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-white/[0.04] overflow-x-auto">
                {[
                  { id: 'overview', label: t('detection.visibleSymptoms'), icon: CheckCircle2 },
                  { id: 'organic', label: t('detection.preventiveMeasures'), icon: Leaf },
                  { id: 'chemical', label: t('detection.recommendedActions'), icon: FlaskConical },
                  { id: 'prevention', label: t('drawer.prevention'), icon: ShieldCheck },
                ].map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    onClick={() => setActiveTab(id as typeof activeTab)}
                    className={`flex-1 min-w-fit inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                      activeTab === id
                        ? 'bg-white dark:bg-[#121D24] text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                ))}
              </div>

              <div className="space-y-3">
                {activeTab === 'overview' && (
                  <>
                    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{result.summary}</p>
                    <ul className="space-y-2 pt-2">
                      {result.symptoms.map((sym, i) => (
                        <li key={i} className="flex items-start gap-2.5 text-sm text-slate-800 dark:text-slate-200">
                          <span className="mt-2 w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                          <span>{sym}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                {activeTab === 'organic' && (
                  <ul className="space-y-2.5">
                    {result.organicTreatments.map((item, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-sm text-slate-800 dark:text-slate-200">
                        <Leaf className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {activeTab === 'chemical' && (
                  <ul className="space-y-2.5">
                    {result.chemicalTreatments.map((item, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-sm text-slate-800 dark:text-slate-200">
                        <FlaskConical className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {activeTab === 'prevention' && (
                  <ul className="space-y-2.5">
                    {result.prevention.map((item, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-sm text-slate-800 dark:text-slate-200">
                        <ShieldCheck className="w-4 h-4 text-sky-600 dark:text-sky-400 mt-0.5 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-white/[0.06] flex flex-wrap gap-3">
                <button
                  onClick={() => onOpenReport(result)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors shadow-sm"
                >
                  <FileBarChart2 className="w-4 h-4" />
                  {t('detection.generateReport')}
                </button>
                <button
                  onClick={() =>
                    onAskAboutDiagnosis(
                      `I just scanned a ${result.cropName} ${result.plantPart} showing ${result.diseaseName} (${result.confidence}% confidence, ${result.severity} severity). What is the safest 7-day recovery plan?`
                    )
                  }
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-slate-800 dark:text-white text-sm font-semibold transition-colors"
                >
                  <MessageSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  {t('detection.askAgroBot')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
