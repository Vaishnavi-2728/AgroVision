import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileDown, FileText, Info, Sprout } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CROP_OPTIONS, REPORT_TYPE_OPTIONS } from '../data/mockData';
import { generateReport } from '../services/api';
import { filterHistoryByDateRange, formatDisplayDate } from '../utils/formatters';

const DATE_RANGES = ['Last 7 Days', 'Last 30 Days', 'This Season', 'Custom Range'];

export default function Reports() {
  const navigate = useNavigate();
  const { history, preferences, weather, selectedReportId, setSelectedReportId, showToast, t } =
    useApp();

  const [crop, setCrop] = useState('All');
  const [reportType, setReportType] = useState(REPORT_TYPE_OPTIONS[0]);
  const [dateRange, setDateRange] = useState('This Season');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [selectedRecordId, setSelectedRecordId] = useState('');
  const [reportData, setReportData] = useState(null);
  const [generating, setGenerating] = useState(false);

  // When navigated from DiseaseDetection or History modal, pre-focus that exact record
  useEffect(() => {
    if (!selectedReportId) return;
    const match = history.find((item) => item.id === selectedReportId);
    if (match) {
      setCrop(match.crop);
      setDateRange('This Season');
      setSelectedRecordId(match.id);
    }
    setSelectedReportId(null);
  }, [selectedReportId, history, setSelectedReportId]);

  const matchingRecords = useMemo(() => {
    const byCrop = history.filter((item) => crop === 'All' || item.crop === crop);
    return filterHistoryByDateRange(byCrop, dateRange, customStart, customEnd);
  }, [history, crop, dateRange, customStart, customEnd]);

  useEffect(() => {
    if (matchingRecords.length === 0) {
      setSelectedRecordId('');
    } else if (!matchingRecords.some((r) => r.id === selectedRecordId)) {
      setSelectedRecordId(matchingRecords[0].id);
    }
  }, [matchingRecords, selectedRecordId]);

  const buildReport = useCallback(
    async (notify = false) => {
      if (dateRange === 'Custom Range' && customStart && customEnd && customStart > customEnd) {
        showToast('Start date cannot be after end date.', 'error');
        return;
      }

      setGenerating(true);
      try {
        const orderedRecords = selectedRecordId
          ? [
              ...matchingRecords.filter((r) => r.id === selectedRecordId),
              ...matchingRecords.filter((r) => r.id !== selectedRecordId),
            ]
          : matchingRecords;

        const res = await generateReport({
          crop,
          reportType,
          dateRange:
            dateRange === 'Custom Range'
              ? `${customStart || 'Start'} to ${customEnd || 'Today'}`
              : dateRange,
          records: orderedRecords,
          farmer: preferences,
        });
        setReportData(res.data);
        if (notify) {
          showToast(
            res.isMock
              ? 'Report preview generated from local analysis records.'
              : 'Report generated from backend!',
            'success'
          );
        }
      } catch (err) {
        showToast(err.message || 'Unable to generate report.', 'error');
      } finally {
        setGenerating(false);
      }
    },
    [crop, reportType, dateRange, customStart, customEnd, selectedRecordId, matchingRecords, preferences, showToast]
  );

  useEffect(() => {
    buildReport(false);
  }, [buildReport]);

  const handleDownloadPdf = () => {
    if (!reportData?.primaryRecord) {
      showToast('No analysis data available to print as PDF.', 'error');
      return;
    }
    showToast('Opening print dialog — select "Save as PDF" to download.', 'info');
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const primary = reportData?.primaryRecord || null;
  const records = reportData?.records || [];
  const summary = reportData?.summary || { total: 0, healthy: 0, diseased: 0 };

  return (
    <section className="space-y-6 fade-in">
      {/* Controls (Hidden on print) */}
      <div className="no-print bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-4">
        <div>
          <h3 className="font-bold text-slate-800 text-lg">{t('reports_gen_title')}</h3>
          <p className="text-xs text-slate-500 mt-0.5">{t('reports_sub')}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          <div>
            <label
              htmlFor="report-crop"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5"
            >
              Select Crop
            </label>
            <select
              id="report-crop"
              value={crop}
              onChange={(e) => setCrop(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="All">All Crops</option>
              {CROP_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="report-type"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5"
            >
              Report Type
            </label>
            <select
              id="report-type"
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {REPORT_TYPE_OPTIONS.map((type, idx) => (
                <option key={type} value={type}>
                  {idx + 1}. {type}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="report-range"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5"
            >
              Date Range
            </label>
            <select
              id="report-range"
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {DATE_RANGES.map((range) => (
                <option key={range} value={range}>
                  {range === 'This Season' ? 'This Season (Rabi 2026)' : range}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => buildReport(true)}
              disabled={generating}
              className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white font-semibold text-sm rounded-xl transition cursor-pointer"
            >
              {generating ? 'Loading...' : t('view_report')}
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="py-2.5 px-4 bg-slate-800 hover:bg-slate-900 text-white font-semibold text-sm rounded-xl flex items-center gap-2 transition cursor-pointer"
              title="Download report as PDF"
            >
              <FileDown className="w-4 h-4" />
              <span className="hidden xl:inline">PDF</span>
            </button>
          </div>
        </div>

        {/* Custom Range & Specific Record Selector */}
        {(dateRange === 'Custom Range' || matchingRecords.length > 1) && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
            {dateRange === 'Custom Range' && (
              <>
                <div>
                  <label
                    htmlFor="report-start"
                    className="block text-xs font-semibold text-slate-500 mb-1"
                  >
                    Start Date
                  </label>
                  <input
                    id="report-start"
                    type="date"
                    value={customStart}
                    onChange={(e) => setCustomStart(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label
                    htmlFor="report-end"
                    className="block text-xs font-semibold text-slate-500 mb-1"
                  >
                    End Date
                  </label>
                  <input
                    id="report-end"
                    type="date"
                    value={customEnd}
                    onChange={(e) => setCustomEnd(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </>
            )}

            {matchingRecords.length > 1 && (
              <div>
                <label
                  htmlFor="report-record"
                  className="block text-xs font-semibold text-slate-500 mb-1"
                >
                  Featured Analysis Record
                </label>
                <select
                  id="report-record"
                  value={selectedRecordId}
                  onChange={(e) => setSelectedRecordId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {matchingRecords.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.id} — {item.crop}: {item.disease} ({item.date})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Formatted Report Preview */}
      {!primary ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-10 text-center max-w-4xl mx-auto">
          <FileText className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h4 className="font-bold text-slate-700">No Matching Analysis Records</h4>
          <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
            No plant analyses match <strong>{crop === 'All' ? 'All Crops' : crop}</strong> in{' '}
            <strong>{dateRange}</strong>. Change the filters or run a new plant disease analysis.
          </p>
          <button
            type="button"
            onClick={() => navigate('/disease-detection')}
            className="mt-4 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl transition cursor-pointer"
          >
            {t('qa_analyze')}
          </button>
        </div>
      ) : (
        <div
          id="report-preview-card"
          className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 max-w-4xl mx-auto"
        >
          {/* Report Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b-2 border-emerald-600">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Sprout className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                  {reportData.reportType}
                </h2>
                <p className="text-xs text-slate-500 font-medium">
                  Generated by AgroVision AI &bull; {reportData.location}
                </p>
              </div>
            </div>
            <div className="text-left sm:text-right text-xs text-slate-600 space-y-0.5">
              <p>
                <strong>Analysis Date:</strong> {formatDisplayDate(primary.date)}
              </p>
              <p>
                <strong>Range:</strong> {reportData.dateRange}
              </p>
              <p>
                <strong>Report ID:</strong> #{reportData.reportId}
              </p>
            </div>
          </div>

          {(reportData.isMock || primary.isMock) && (
            <div className="mt-4 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2 flex items-center gap-2 text-xs text-amber-900">
              <Info className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Includes sample/demo analysis data (backend not connected). Verify against field
                agronomy advice before treatment.
              </span>
            </div>
          )}

          {/* Summary Strip for Crop Analysis & Complete Agricultural Reports */}
          {reportData.reportType !== 'Plant Disease Detection Report' && (
            <div className="grid grid-cols-3 gap-3 py-5 border-b border-slate-100 print-break-inside-avoid">
              <div className="bg-slate-50 rounded-xl p-3.5 text-center">
                <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                  Analyses Included
                </p>
                <p className="text-2xl font-extrabold text-slate-800 mt-1">{summary.total}</p>
              </div>
              <div className="bg-emerald-50 rounded-xl p-3.5 text-center border border-emerald-100">
                <p className="text-[11px] uppercase tracking-wider text-emerald-700 font-semibold">
                  Healthy
                </p>
                <p className="text-2xl font-extrabold text-emerald-700 mt-1">{summary.healthy}</p>
              </div>
              <div className="bg-rose-50 rounded-xl p-3.5 text-center border border-rose-100">
                <p className="text-[11px] uppercase tracking-wider text-rose-700 font-semibold">
                  Diseased
                </p>
                <p className="text-2xl font-extrabold text-rose-700 mt-1">{summary.diseased}</p>
              </div>
            </div>
          )}

          {/* Primary Featured Record */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 py-6 border-b border-slate-100 print-break-inside-avoid">
            <div className="md:col-span-1">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Uploaded Plant Image
              </p>
              <img
                src={primary.image}
                alt={`${primary.crop} sample`}
                className="w-full h-44 object-cover rounded-xl border border-slate-200"
              />
            </div>

            <div className="md:col-span-2 grid grid-cols-2 gap-4 text-sm">
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500">Crop Details</p>
                <p className="font-bold text-slate-800 mt-0.5">
                  {primary.crop} ({primary.part})
                </p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500">Detected Disease</p>
                <p
                  className={`font-bold mt-0.5 ${
                    primary.status === 'Healthy' ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {primary.disease}
                </p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500">Confidence Score</p>
                <p className="font-bold text-emerald-700 mt-0.5">
                  {primary.confidence}% &bull; {primary.severity} Severity
                </p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500">Farmer / Farm</p>
                <p className="font-bold text-slate-800 mt-0.5">
                  {reportData.farmerName}
                  {reportData.farmSize ? ` (${reportData.farmSize})` : ''}
                </p>
              </div>
            </div>
          </div>

          {/* Clinical Details */}
          <div className="space-y-4 py-6 text-sm text-slate-700">
            <div>
              <h4 className="font-bold text-slate-900 mb-1">Symptoms</h4>
              <p className="leading-relaxed text-slate-600">{primary.symptoms}</p>
            </div>
            <div>
              <h4 className="font-bold text-slate-900 mb-1">AI Explanation</h4>
              <p className="leading-relaxed text-slate-600">
                Analysis indicates <strong>{primary.disease}</strong> ({primary.status}) with{' '}
                <strong>{primary.confidence}%</strong> confidence. {primary.causes}
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 print-break-inside-avoid">
              <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4">
                <h4 className="font-bold text-emerald-900 mb-1">Preventive Measures</h4>
                <p className="text-xs text-emerald-800 leading-relaxed">{primary.preventive}</p>
              </div>
              <div className="bg-amber-50 border border-amber-100 rounded-xl p-4">
                <h4 className="font-bold text-amber-900 mb-1">Recommended Actions</h4>
                <p className="text-xs text-amber-800 leading-relaxed">{primary.actions}</p>
              </div>
            </div>
          </div>

          {/* Multi-record Table for Crop Analysis & Complete Reports */}
          {reportData.reportType !== 'Plant Disease Detection Report' && records.length > 0 && (
            <div className="py-4 border-t border-slate-100 print-break-inside-avoid">
              <h4 className="font-bold text-slate-900 text-sm mb-3">
                Included Analysis Records ({records.length})
              </h4>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500 uppercase tracking-wider">
                      <th className="px-3 py-2 font-semibold">ID</th>
                      <th className="px-3 py-2 font-semibold">Crop</th>
                      <th className="px-3 py-2 font-semibold">Disease</th>
                      <th className="px-3 py-2 font-semibold">Status</th>
                      <th className="px-3 py-2 font-semibold">Confidence</th>
                      <th className="px-3 py-2 font-semibold">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {records.map((item) => (
                      <tr key={item.id}>
                        <td className="px-3 py-2 font-medium text-slate-700">{item.id}</td>
                        <td className="px-3 py-2 text-slate-800 font-semibold">{item.crop}</td>
                        <td className="px-3 py-2 text-slate-600">{item.disease}</td>
                        <td className="px-3 py-2">
                          <span
                            className={`font-bold ${
                              item.status === 'Healthy' ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {item.status}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-slate-600">{item.confidence}%</td>
                        <td className="px-3 py-2 text-slate-500">{item.date}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Weather Context for Complete Agricultural Report */}
          {reportData.reportType === 'Complete Agricultural Report' && weather?.current && (
            <div className="py-4 border-t border-slate-100 print-break-inside-avoid">
              <h4 className="font-bold text-slate-900 text-sm mb-2">
                Local Weather Snapshot ({weather.location})
              </h4>
              <div className="bg-sky-50 border border-sky-100 rounded-xl p-4 text-xs text-sky-900 space-y-1">
                <p>
                  <strong>Current:</strong> {weather.current.temp}°C, {weather.current.condition}{' '}
                  &bull; Humidity {weather.current.humidity}% &bull; Wind{' '}
                  {weather.current.windSpeed} km/h &bull; Rain Prob {weather.current.rainProb}%
                </p>
                <p>
                  <strong>Spray Advisory:</strong> {weather.advisories?.spray?.description}
                </p>
                <p>
                  <strong>Irrigation Advisory:</strong>{' '}
                  {weather.advisories?.irrigation?.description}
                </p>
              </div>
            </div>
          )}

          {/* References */}
          <div className="pt-4 border-t border-slate-100 text-xs text-slate-500">
            <p className="font-semibold text-slate-700 mb-1">References</p>
            <ul className="list-disc list-inside space-y-0.5">
              {(reportData.references || []).map((ref) => (
                <li key={ref}>{ref}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
