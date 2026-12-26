import { CheckCircle2, AlertTriangle, HelpCircle } from 'lucide-react';
import { DiagnosisStatus } from '../types';
import { useTranslation } from '../i18n/LanguageContext';

interface StatusLabelProps {
  status: DiagnosisStatus;
  className?: string;
}

export function StatusLabel({ status, className = '' }: StatusLabelProps) {
  const { t } = useTranslation();

  if (status === 'Healthy') {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap ${className}`}>
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        {t('common.healthy')}
      </span>
    );
  }
  if (status === 'Diseased') {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-400 whitespace-nowrap ${className}`}>
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        {t('common.diseased')}
      </span>
    );
  }
  if (status === 'Low Confidence') {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap ${className}`}>
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        {t('common.lowConfidence')}
      </span>
    );
  }
  if (status === 'No Matching Class') {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap ${className}`}>
        <HelpCircle className="w-3.5 h-3.5 shrink-0" />
        {t('common.noMatchingClass')}
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap ${className}`}>
      <HelpCircle className="w-3.5 h-3.5 shrink-0" />
      {t('common.uncertain')}
    </span>
  );
}
