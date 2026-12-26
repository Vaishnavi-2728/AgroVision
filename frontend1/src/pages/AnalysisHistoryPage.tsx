import { useMemo, useState } from 'react';
import {
  Search,
  SlidersHorizontal,
  ArrowUpRight,
  Trash2,
  RotateCcw,
  LayoutGrid,
  List,
  Microscope,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
} from 'lucide-react';
import { AnalysisRecord, DiagnosisStatus } from '../types';
import { CROP_TYPES } from '../data/seedData';
import { StatusLabel } from '../components/StatusLabel';
import { CropImage } from '../components/CropImage';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { useTranslation } from '../i18n/LanguageContext';

interface AnalysisHistoryPageProps {
  records: AnalysisRecord[];
  onInspectRecord: (record: AnalysisRecord) => void;
  onDeleteRecord: (id: string) => void;
}

export function AnalysisHistoryPage({
  records,
  onInspectRecord,
  onDeleteRecord,
}: AnalysisHistoryPageProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [cropFilter, setCropFilter] = useState('All Crops');
  const [statusFilter, setStatusFilter] = useState<'All Statuses' | DiagnosisStatus>('All Statuses');
  const [dateFilter, setDateFilter] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((r) => {
      if (cropFilter !== 'All Crops' && r.cropName !== cropFilter) return false;
      if (statusFilter !== 'All Statuses' && r.status !== statusFilter) return false;
      if (dateFilter && r.date !== dateFilter) return false;
      if (
        q &&
        !`${r.id} ${r.cropName} ${r.diseaseName} ${r.plantPart}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [records, query, cropFilter, statusFilter, dateFilter]);

  const healthyCount = records.filter((r) => r.status === 'Healthy').length;
  const diseaseCount = records.filter((r) => r.status === 'Diseased').length;
  const uncertainCount = records.filter((r) => r.status === 'Uncertain').length;

  const hasFilters = Boolean(query || cropFilter !== 'All Crops' || statusFilter !== 'All Statuses' || dateFilter);

  return (
    <div className="space-y-5 animate-page-enter">
      {/* Compact Stats Header */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="surface-card rounded-2xl p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-white/[0.05] flex items-center justify-center text-slate-700 dark:text-slate-300">
            <Microscope className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">{t('dashboard.totalAnalyses')}</div>
            <div className="font-display text-2xl font-bold text-slate-900 dark:text-white leading-tight">
              <AnimatedNumber value={records.length} />
            </div>
          </div>
        </div>
        <div className="surface-card rounded-2xl p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/12 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">{t('common.healthy')}</div>
            <div className="font-display text-2xl font-bold text-emerald-600 dark:text-emerald-400 leading-tight">
              <AnimatedNumber value={healthyCount} />
            </div>
          </div>
        </div>
        <div className="surface-card rounded-2xl p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-500/12 flex items-center justify-center text-rose-600 dark:text-rose-400">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">{t('common.diseased')}</div>
            <div className="font-display text-2xl font-bold text-rose-600 dark:text-rose-400 leading-tight">
              <AnimatedNumber value={diseaseCount} />
            </div>
          </div>
        </div>
        <div className="surface-card rounded-2xl p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-500/12 flex items-center justify-center text-amber-600 dark:text-amber-400">
            <HelpCircle className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">{t('common.uncertain')}</div>
            <div className="font-display text-2xl font-bold text-amber-600 dark:text-amber-400 leading-tight">
              <AnimatedNumber value={uncertainCount} />
            </div>
          </div>
        </div>
      </section>

      {/* Filter Toolbar */}
      <section className="surface-card rounded-2xl p-4 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('history.searchPlaceholder')}
            className="w-full bg-slate-50 dark:bg-[#090F13] border border-slate-200 dark:border-white/[0.09] focus:border-emerald-500 rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/25"
          />
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          <select
            value={cropFilter}
            onChange={(e) => setCropFilter(e.target.value)}
            aria-label={t('history.filterCrop')}
            className="flex-1 sm:flex-initial bg-slate-50 dark:bg-[#090F13] border border-slate-200 dark:border-white/[0.09] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            <option value="All Crops">{t('common.allCrops')}</option>
            {CROP_TYPES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All Statuses' | DiagnosisStatus)}
            aria-label={t('history.filterStatus')}
            className="flex-1 sm:flex-initial bg-slate-50 dark:bg-[#090F13] border border-slate-200 dark:border-white/[0.09] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            <option value="All Statuses">{t('common.allStatuses')}</option>
            <option value="Healthy">{t('common.healthy')}</option>
            <option value="Diseased">{t('common.diseased')}</option>
            <option value="Uncertain">{t('common.uncertain')}</option>
          </select>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            aria-label="Filter by date"
            className="bg-slate-50 dark:bg-[#090F13] border border-slate-200 dark:border-white/[0.09] rounded-xl px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 dark:[color-scheme:dark]"
          />

          <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-white/[0.05] shrink-0">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg transition-colors ${
                viewMode === 'grid' ? 'bg-white dark:bg-[#121D24] text-emerald-700 dark:text-emerald-400 shadow-sm' : 'text-slate-400'
              }`}
              aria-label="Gallery grid view"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-lg transition-colors ${
                viewMode === 'table' ? 'bg-white dark:bg-[#121D24] text-emerald-700 dark:text-emerald-400 shadow-sm' : 'text-slate-400'
              }`}
              aria-label="Table list view"
            >
              <List className="w-4 h-4" />
            </button>
          </div>

          {hasFilters && (
            <button
              onClick={() => {
                setQuery('');
                setCropFilter('All Crops');
                setStatusFilter('All Statuses');
                setDateFilter('');
              }}
              className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.05] text-slate-600 dark:text-slate-300"
              aria-label="Reset filters"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
        </div>
      </section>

      <div className="flex items-center justify-between px-1 text-xs font-medium text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          Showing <strong className="text-slate-900 dark:text-slate-200 font-mono-num">{filtered.length}</strong> of{' '}
          <strong className="text-slate-900 dark:text-slate-200 font-mono-num">{records.length}</strong> scans
        </span>
      </div>

      {/* Gallery Grid View */}
      {viewMode === 'grid' ? (
        filtered.length === 0 ? (
          <div className="surface-card rounded-2xl py-16 px-6 text-center text-sm text-slate-500">
            {records.length === 0 ? t('history.emptyTitle') : t('history.noMatches')}
          </div>
        ) : (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((record, idx) => (
              <article
                key={record.id}
                onClick={() => onInspectRecord(record)}
                className="group surface-card surface-card-interactive rounded-2xl overflow-hidden cursor-pointer flex flex-col animate-card-rise"
                style={{ animationDelay: `${Math.min(idx, 6) * 45}ms` }}
              >
                <div className="relative h-44 w-full overflow-hidden bg-slate-100 dark:bg-[#090F13]">
                  <CropImage
                    src={record.imageUrl}
                    alt={`${record.cropName} ${record.diseaseName}`}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between text-white">
                    <div>
                      <div className="text-xs text-emerald-200 font-medium">{record.cropName} · {record.plantPart}</div>
                      <div className="font-display text-lg font-bold leading-tight">{record.diseaseName}</div>
                    </div>
                    <div className="font-mono-num text-sm font-bold">{record.confidence}%</div>
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <StatusLabel status={record.status} />
                      <span className="font-mono-num text-xs text-slate-500">{record.date}</span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                      {record.summary}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-white/[0.06] flex items-center justify-between">
                    <span className="font-mono-num text-[11px] text-slate-400">{record.id}</span>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        {t('common.viewDetails')}
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteRecord(record.id);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
                        aria-label={`Delete ${record.id}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </section>
        )
      ) : (
        <section className="surface-card rounded-2xl overflow-hidden animate-card-rise">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-white/[0.07] text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/80 dark:bg-white/[0.02]">
                  <th className="py-3.5 px-5">{t('history.colImage')}</th>
                  <th className="py-3.5 px-4">{t('history.colCropPart')}</th>
                  <th className="py-3.5 px-4">{t('history.colDisease')}</th>
                  <th className="py-3.5 px-4">{t('history.colStatus')}</th>
                  <th className="py-3.5 px-4">{t('history.colDate')}</th>
                  <th className="py-3.5 px-5 text-right">{t('history.colAction')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-16 px-6 text-center text-sm text-slate-500">
                      {records.length === 0 ? t('history.emptyTitle') : t('history.noMatches')}
                    </td>
                  </tr>
                ) : (
                  filtered.map((record) => (
                    <tr
                      key={record.id}
                      onClick={() => onInspectRecord(record)}
                      className="group hover:bg-emerald-50/50 dark:hover:bg-white/[0.03] cursor-pointer transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <CropImage
                          src={record.imageUrl}
                          alt={`${record.cropName} leaf`}
                          className="w-12 h-10 rounded-lg object-cover border border-slate-200 dark:border-white/[0.09] group-hover:scale-105 transition-transform duration-200"
                        />
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{record.cropName}</div>
                        <div className="text-xs text-slate-500">{record.plantPart} · {record.id}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-sm font-medium text-slate-800 dark:text-slate-200">{record.diseaseName}</div>
                        <div className="font-mono-num text-xs text-slate-500">{record.confidence}% confidence</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusLabel status={record.status} />
                      </td>
                      <td className="py-3.5 px-4 font-mono-num text-xs text-slate-500 whitespace-nowrap">
                        {record.date}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onInspectRecord(record);
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
                          >
                            {t('common.viewDetails')}
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteRecord(record.id);
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                            aria-label={`Delete ${record.id}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
