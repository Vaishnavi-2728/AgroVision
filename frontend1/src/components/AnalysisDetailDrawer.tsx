import { X, FileBarChart2, MessageSquare, Trash2, Leaf, FlaskConical } from 'lucide-react';
import { AnalysisRecord } from '../types';
import { StatusLabel } from './StatusLabel';
import { CropImage } from './CropImage';
import { useTranslation } from '../i18n/LanguageContext';

interface AnalysisDetailDrawerProps {
  record: AnalysisRecord | null;
  onClose: () => void;
  onOpenReport: (record: AnalysisRecord) => void;
  onAskAboutRecord: (prompt: string) => void;
  onDelete: (id: string) => void;
}

export function AnalysisDetailDrawer({
  record,
  onClose,
  onOpenReport,
  onAskAboutRecord,
  onDelete,
}: AnalysisDetailDrawerProps) {
  const { t } = useTranslation();
  if (!record) return null;

  return (
    <div className="no-print fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={t('drawer.title')}>
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 w-full max-w-lg h-full bg-white dark:bg-[#0A1014] border-l border-slate-200 dark:border-white/[0.08] flex flex-col shadow-2xl animate-drawer-in">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-white/[0.07] flex items-center justify-between gap-4 shrink-0">
          <div>
            <div className="font-mono-num text-xs text-slate-500 dark:text-slate-400">{record.id} · {record.date}</div>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              {record.cropName} — {record.diseaseName}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 dark:hover:text-white dark:hover:bg-white/[0.06] transition-colors"
            aria-label={t('common.close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-white/[0.09] bg-slate-100 dark:bg-[#070B0E]">
            <CropImage
              src={record.imageUrl}
              alt={`${record.cropName} specimen`}
              className="w-full h-56 object-cover"
            />
          </div>

          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-white/[0.06]">
            <div className="space-y-1">
              <StatusLabel status={record.status} />
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {t('common.severity')}: {record.severity} · {record.modelUsed}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-500 dark:text-slate-400">{t('common.confidence')}</div>
              <div className="font-mono-num text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {record.confidence}%
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-800 dark:text-slate-300">{t('drawer.title')}</div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{record.summary}</p>
          </div>

          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-500/[0.07] border border-emerald-200 dark:border-emerald-500/20">
            <div className="text-xs font-bold text-emerald-800 dark:text-emerald-300 mb-1">{t('drawer.treatments')}</div>
            <p className="text-sm text-emerald-950/90 dark:text-slate-200 leading-relaxed">{record.immediateAction}</p>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
              <Leaf className="w-3.5 h-3.5" />
              {t('drawer.prevention')}
            </div>
            <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
              {record.organicTreatments.map((item, i) => (
                <li key={i}>• {item}</li>
              ))}
            </ul>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-300">
              <FlaskConical className="w-3.5 h-3.5" />
              {t('drawer.treatments')}
            </div>
            <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
              {record.chemicalTreatments.map((item, i) => (
                <li key={i}>• {item}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="p-4 border-t border-slate-100 dark:border-white/[0.07] bg-slate-50/80 dark:bg-[#070B0E]/80 flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            onClick={() => {
              onClose();
              onOpenReport(record);
            }}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <FileBarChart2 className="w-4 h-4" />
            {t('drawer.openReport')}
          </button>
          <button
            onClick={() => {
              onClose();
              onAskAboutRecord(
                `Explain treatment options and preventive care for ${record.cropName} ${record.diseaseName} (${record.severity} severity).`
              );
            }}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 dark:bg-white/[0.07] dark:hover:bg-white/[0.12] border border-slate-200 dark:border-transparent text-slate-800 dark:text-white text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <MessageSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            {t('drawer.askAssistant')}
          </button>
          <button
            onClick={() => {
              onDelete(record.id);
              onClose();
            }}
            className="p-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 transition-colors"
            aria-label={t('drawer.deleteRecord')}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </aside>
    </div>
  );
}
