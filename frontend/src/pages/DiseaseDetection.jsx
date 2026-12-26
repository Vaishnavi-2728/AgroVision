
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Camera,
  Check,
  CloudUpload,
  Eye,
  FileText,
  HelpCircle,
  Info,
  Microscope,
  Save,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CROP_OPTIONS, PLANT_PART_OPTIONS } from '../data/mockData';
import {
  analyzePlantDisease,
  analyzePlantDiseaseHybrid,
} from '../services/api';
import { formatFileSize } from '../utils/formatters';
import CameraModal from '../components/CameraModal';

const ALLOWED_TYPES = ['image/jpeg', 'image/png'];
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

const LOADING_STEPS = [
  'Preparing plant image for inspection...',
  'Scanning leaf lesions and color variance...',
  'Evaluating disease confidence...',
];

export default function DiseaseDetection() {
  const navigate = useNavigate();
  const { addAnalysis, setSelectedReportId, showToast, t } = useApp();
  const fileInputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [isSampleInput, setIsSampleInput] = useState(false);
  const [crop, setCrop] = useState('Rice');
  const [part, setPart] = useState('Leaf');
  const [modelType, setModelType] = useState('sarox');
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [cameraOpen, setCameraOpen] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);
  const [loadingStepIdx, setLoadingStepIdx] = useState(0);
  const [analysisError, setAnalysisError] = useState('');
  const [result, setResult] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState(null);

  useEffect(() => {
    if (!analyzing) return undefined;

    setLoadingStepIdx(0);

    const interval = setInterval(() => {
      setLoadingStepIdx((idx) => (idx + 1) % LOADING_STEPS.length);
    }, 650);

    return () => clearInterval(interval);
  }, [analyzing]);

  const validateAndLoadFile = (file) => {
    setUploadError('');
    setAnalysisError('');

    if (!file) return;

    const lowerName = (file.name || '').toLowerCase();

    const isValidExt =
      lowerName.endsWith('.jpg') ||
      lowerName.endsWith('.jpeg') ||
      lowerName.endsWith('.png');

    if (!ALLOWED_TYPES.includes(file.type) && !isValidExt) {
      const msg = 'Invalid file format. Please upload a JPG or PNG image.';
      setUploadError(msg);
      showToast(msg, 'error');
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      const msg = `File is too large (${formatFileSize(file.size)}). Maximum allowed size is 10 MB.`;
      setUploadError(msg);
      showToast(msg, 'error');
      return;
    }

    const reader = new FileReader();

    reader.onload = (ev) => {
      setSelectedFile(file);
      setPreviewUrl(String(ev.target?.result || ''));
      setIsSampleInput(false);
      setResult(null);
      setSavedId(null);
    };

    reader.onerror = () => {
      setUploadError('Could not read the selected image file. Please try again.');
    };

    reader.readAsDataURL(file);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];

    if (file) validateAndLoadFile(file);

    e.target.value = '';
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const file = e.dataTransfer?.files?.[0];

    if (file) validateAndLoadFile(file);
  };

  const handleCameraCapture = ({ dataUrl, file, isSample }) => {
    setCameraOpen(false);
    setUploadError('');
    setAnalysisError('');
    setPreviewUrl(dataUrl);
    setSelectedFile(file);
    setIsSampleInput(Boolean(isSample));
    setResult(null);
    setSavedId(null);

    showToast(
      isSample
        ? 'Loaded sample leaf image for demo testing.'
        : 'Photo captured from camera!',
      isSample ? 'info' : 'success'
    );
  };

  const handleClearImage = () => {
    setSelectedFile(null);
    setPreviewUrl('');
    setIsSampleInput(false);
    setUploadError('');
    setAnalysisError('');
    setResult(null);
    setSavedId(null);
  };

  const handleAnalyze = async () => {
    setUploadError('');
    setAnalysisError('');

    if (!previewUrl) {
      const msg = 'Please upload or capture a plant image before running analysis.';
      setUploadError(msg);
      showToast(msg, 'error');
      return;
    }

    if (modelType === 'hybrid' && !selectedFile) {
      const msg = 'Please select or capture an image file for Hybrid analysis.';
      setUploadError(msg);
      showToast(msg, 'error');
      return;
    }

    setAnalyzing(true);
    setResult(null);
    setSavedId(null);

    try {
      let response;

      if (modelType === 'hybrid') {
        response = await analyzePlantDiseaseHybrid({
          imageFile: selectedFile,
          imageDataUrl: previewUrl,
        });
      } else {
        response = await analyzePlantDisease({
          imageFile: selectedFile,
          imageDataUrl: previewUrl,
          crop,
          part,
        });
      }

      setResult(response.data);

      if (response.isMock) {
        showToast(
          'Backend not connected — showing clearly marked sample diagnosis.',
          'info'
        );
      } else {
        showToast('Plant analysis completed!', 'success');
      }
    } catch (err) {
      const msg = err.message || 'Analysis failed. Please try again.';
      setAnalysisError(msg);
      showToast(msg, 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSaveAnalysis = async () => {
    if (!result || savedId === result.id) return;

    setSaving(true);

    try {
      await addAnalysis(result);
      setSavedId(result.id);
      showToast('Analysis saved to History & Dashboard KPIs updated!', 'success');
    } catch (err) {
      showToast(err.message || 'Could not save analysis.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateReport = async () => {
    if (!result) return;

    if (savedId !== result.id) {
      try {
        await addAnalysis(result);
        setSavedId(result.id);
      } catch {
        // Continue to report page even if saving fails.
      }
    }

    setSelectedReportId(result.id);
    navigate('/reports');
  };

  const severityClasses =
    result?.severity === 'High'
      ? 'bg-rose-100 text-rose-800'
      : result?.severity === 'Moderate'
        ? 'bg-amber-100 text-amber-800'
        : result?.severity === 'Low'
          ? 'bg-emerald-100 text-emerald-800'
          : 'bg-slate-100 text-slate-700';

  return (
    <section className="space-y-6 fade-in">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-800">
          {t('detect_title')}
        </h2>
        <p className="text-sm text-slate-500 mt-0.5">
          {t('detect_sub')}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Input Panel */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-5">
          {/* Image Upload */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-semibold text-slate-700">
                {t('upload_label')}
              </label>

              {previewUrl && (
                <button
                  type="button"
                  onClick={handleClearImage}
                  className="text-xs font-semibold text-rose-600 hover:text-rose-700 flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              )}
            </div>

            <div
              role="button"
              tabIndex={0}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onDragEnter={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setIsDragging(false);
              }}
              onDrop={handleDrop}
              className={`relative border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition min-h-[215px] flex flex-col items-center justify-center overflow-hidden ${
                isDragging
                  ? 'border-emerald-600 bg-emerald-100/70 scale-[1.01]'
                  : uploadError
                    ? 'border-rose-300 bg-rose-50/40 hover:bg-rose-50/60'
                    : 'border-emerald-300 bg-emerald-50/50 hover:bg-emerald-50'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,.jpg,.jpeg,.png"
                className="hidden"
                onChange={handleFileChange}
              />

              {previewUrl ? (
                <div className="space-y-2 w-full">
                  <img
                    src={previewUrl}
                    alt="Uploaded plant preview"
                    className="max-h-56 w-auto mx-auto rounded-xl object-contain shadow-sm"
                  />

                  <div className="text-[11px] text-slate-600 font-medium truncate">
                    {selectedFile ? (
                      <>
                        {selectedFile.name} &bull; {formatFileSize(selectedFile.size)}
                      </>
                    ) : isSampleInput ? (
                      'Illustrative sample leaf image (demo)'
                    ) : (
                      'Captured image ready for analysis'
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                    <CloudUpload className="w-6 h-6" />
                  </div>

                  <p className="text-sm font-semibold text-slate-700">
                    {t('dropzone_title')}
                  </p>

                  <p className="text-xs text-slate-500">
                    {t('dropzone_hint')}
                  </p>
                </div>
              )}
            </div>

            {uploadError && (
              <p className="mt-2 text-xs text-rose-600 font-medium flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{uploadError}</span>
              </p>
            )}
          </div>

          {/* Camera Capture */}
          <button
            type="button"
            onClick={() => setCameraOpen(true)}
            className="w-full py-2.5 px-4 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Camera className="w-4 h-4 text-emerald-600" />
            <span>{t('capture_cam')}</span>
          </button>

          {/* AI Model Selection */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Select AI Model
            </label>

            <select
              value={modelType}
              onChange={(e) => {
                setModelType(e.target.value);
                setResult(null);
                setAnalysisError('');
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="sarox">Sarox – AgriDetect</option>
              <option value="hybrid">Hybrid – ConvNeXt + EfficientNetV2</option>
            </select>
          </div>

          {/* Sarox Crop and Plant Part Selectors */}
          {modelType === 'sarox' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="detect-crop"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5"
                >
                  {t('select_crop')}
                </label>

                <select
                  id="detect-crop"
                  value={crop}
                  onChange={(e) => setCrop(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {CROP_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="detect-part"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5"
                >
                  {t('select_part')}
                </label>

                <select
                  id="detect-part"
                  value={part}
                  onChange={(e) => setPart(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {PLANT_PART_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-blue-50 border border-blue-200 p-3">
              <p className="text-sm font-semibold text-blue-900">
                Hybrid Leaf Disease Detection
              </p>

              <p className="text-xs text-blue-800 mt-1">
                Upload a leaf image. The Hybrid model identifies the crop and
                predicts the disease automatically. Crop and plant-part
                selection are not required.
              </p>
            </div>
          )}

          {/* Analyze Button */}
          <button
            type="button"
            onClick={handleAnalyze}
            disabled={analyzing}
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white font-bold text-sm shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 transition cursor-pointer disabled:cursor-not-allowed"
          >
            <Sparkles className="w-4 h-4" />
            <span>
              {analyzing ? t('analyzing_btn') : t('analyze_btn')}
            </span>
          </button>
        </div>

        {/* Output Panel */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 min-h-[420px] flex flex-col">
          {!analyzing && !result && !analysisError && (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-12 text-slate-400">
              <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mb-3">
                <Microscope className="w-8 h-8 text-slate-400" />
              </div>

              <p className="font-semibold text-slate-600">
                No analysis results yet
              </p>

              <p className="text-sm max-w-xs mt-1">
                Upload a plant image, select an AI model, and click{' '}
                <strong>Analyze Image</strong>.
              </p>
            </div>
          )}

          {/* Loading */}
          {analyzing && (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-12">
              <div className="w-14 h-14 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin mb-4" />

              <p className="font-bold text-slate-800 text-lg">
                Analyzing Plant Tissue...
              </p>

              <p className="text-sm text-slate-500 mt-1">
                {LOADING_STEPS[loadingStepIdx]}
              </p>
            </div>
          )}

          {/* Error */}
          {!analyzing && analysisError && (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-12">
              <div className="w-14 h-14 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mb-3">
                <AlertCircle className="w-7 h-7" />
              </div>

              <p className="font-bold text-slate-800">
                Analysis Could Not Complete
              </p>

              <p className="text-sm text-rose-600 mt-1 max-w-sm">
                {analysisError}
              </p>

              <button
                type="button"
                onClick={handleAnalyze}
                className="mt-4 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl transition cursor-pointer"
              >
                Try Again
              </button>
            </div>
          )}

          {/* Analysis Results */}
          {!analyzing && result && (
            <div className="space-y-5 fade-in">
              {result.isMock && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5 flex items-start gap-2 text-xs text-amber-900">
                  <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Sample Demo Output:</strong> FastAPI backend is
                    not connected yet. Do not rely on this result for real
                    crop treatment decisions.
                  </span>
                </div>
              )}

              {/* Uncertain Prediction Warning */}
              {result.uncertain && (
                <div className="bg-amber-50 border border-amber-300 rounded-xl p-4">
                  <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
                    <AlertCircle className="w-5 h-5" />
                    Uncertain AI Prediction
                  </div>

                  <p className="text-xs text-amber-800 mt-2">
                    {result.prediction_note}
                  </p>

                  <p className="text-xs text-amber-800 mt-1">
                    Do not use this prediction alone to decide crop treatment.
                    Verify with an agricultural expert.
                  </p>
                </div>
              )}

              {/* Disease Information */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Identified Crop:{' '}
                    <span className="text-slate-800">{result.crop}</span>
                    {' '}&bull;{' '}
                    <span>{result.part}</span>
                  </p>

                  <h3 className="text-2xl font-extrabold text-slate-900 mt-0.5">
                    {result.disease}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                      result.status === 'Healthy'
                        ? 'bg-emerald-100 text-emerald-700'
                        : result.status === 'Uncertain'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {result.status}
                  </span>

                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold ${severityClasses}`}
                  >
                    Severity: {result.severity}
                  </span>
                </div>
              </div>

              {/* AI Confidence Score */}
              <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-100">
                <div className="flex justify-between text-xs font-semibold mb-1.5">
                  <span className="text-slate-600">
                    AI Confidence Score
                  </span>

                  <span className="text-emerald-700 font-bold">
                    {result.confidence}%
                  </span>
                </div>

                <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
                  <div
                    className="bg-emerald-600 h-2.5 rounded-full transition-all duration-700"
                    style={{
                      width: `${Math.min(100, Math.max(0, Number(result.confidence) || 0))}%`,
                    }}
                  />
                </div>
              </div>

              {/* Top Predictions */}
              {result.top_predictions?.length > 0 && (
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                  <h4 className="font-bold text-slate-800 text-sm mb-3">
                    Top AI Predictions
                  </h4>

                  <div className="space-y-3">
                    {result.top_predictions.map((prediction) => (
                      <div key={prediction.label}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-slate-700">
                            {prediction.display_name}
                          </span>

                          <span className="font-bold text-slate-800">
                            {(prediction.confidence_score * 100).toFixed(2)}%
                          </span>
                        </div>

                        <div className="w-full bg-slate-200 rounded-full h-2">
                          <div
                            className="bg-emerald-600 h-2 rounded-full"
                            style={{
                              width: `${Math.min(100, Math.max(0, prediction.confidence_score * 100))}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Analyzed Image */}
              <div className="relative rounded-2xl overflow-hidden bg-slate-900 h-48 flex items-center justify-center border border-slate-200">
                <img
                  src={result.image}
                  alt={`${result.crop} analyzed sample`}
                  className="h-full w-full object-contain"
                />
              </div>

              {/* General Guidance */}
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-3">
                <p className="text-xs text-blue-900">
                  <strong>Important:</strong> AI predictions are preliminary
                  and should be verified before applying crop treatments.
                  Follow the guidance below as general information, not as
                  a confirmed diagnosis.
                </p>
              </div>

              {/* Details Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="bg-slate-50 rounded-xl p-3.5">
                  <h4 className="font-bold text-slate-800 mb-1.5 flex items-center gap-1.5">
                    <Eye className="w-4 h-4 text-amber-500" />
                    Visible Symptoms
                  </h4>

                  <p className="text-slate-600 text-xs leading-relaxed">
                    {result.symptoms}
                  </p>
                </div>

                <div className="bg-slate-50 rounded-xl p-3.5">
                  <h4 className="font-bold text-slate-800 mb-1.5 flex items-center gap-1.5">
                    <HelpCircle className="w-4 h-4 text-sky-500" />
                    Possible Causes
                  </h4>

                  <p className="text-slate-600 text-xs leading-relaxed">
                    {result.causes}
                  </p>
                </div>

                <div className="bg-emerald-50/70 rounded-xl p-3.5 border border-emerald-100">
                  <h4 className="font-bold text-emerald-900 mb-1.5 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    Preventive Measures
                  </h4>

                  <p className="text-emerald-800 text-xs leading-relaxed">
                    {result.preventive}
                  </p>
                </div>

                <div className="bg-amber-50/70 rounded-xl p-3.5 border border-amber-100">
                  <h4 className="font-bold text-amber-900 mb-1.5 flex items-center gap-1.5">
                    <Stethoscope className="w-4 h-4 text-amber-600" />
                    Recommended Actions
                  </h4>

                  <p className="text-amber-800 text-xs leading-relaxed">
                    {result.actions}
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleSaveAnalysis}
                  disabled={saving || savedId === result.id}
                  className={`flex-1 sm:flex-none px-6 py-2.5 font-bold text-sm rounded-xl shadow-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:cursor-default ${
                    savedId === result.id
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  }`}
                >
                  {savedId === result.id ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>{t('saved_analysis')}</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      <span>{saving ? 'Saving...' : t('save_analysis')}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleGenerateReport}
                  className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm rounded-xl flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-rose-500" />
                  <span>{t('generate_report')}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <CameraModal
        open={cameraOpen}
        crop={crop}
        onClose={() => setCameraOpen(false)}
        onCapture={handleCameraCapture}
      />
    </section>
  );
}
