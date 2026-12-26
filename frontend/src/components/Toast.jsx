import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function Toast() {
  const { toast, hideToast } = useApp();

  if (!toast.open) return null;

  const styles =
    toast.type === 'error'
      ? { Icon: AlertCircle, iconColor: 'text-rose-400', border: 'border-rose-500/40' }
      : toast.type === 'info'
        ? { Icon: Info, iconColor: 'text-sky-400', border: 'border-sky-500/40' }
        : { Icon: CheckCircle2, iconColor: 'text-emerald-400', border: 'border-emerald-500/40' };

  const { Icon } = styles;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`no-print fixed bottom-5 right-5 z-[60] max-w-sm bg-slate-900 text-white text-sm font-medium px-4 py-3 rounded-xl shadow-xl border ${styles.border} flex items-center gap-2.5 fade-in`}
    >
      <Icon className={`w-4 h-4 shrink-0 ${styles.iconColor}`} />
      <span className="leading-snug">{toast.message}</span>
      <button
        type="button"
        onClick={hideToast}
        className="ml-1 text-slate-400 hover:text-white transition shrink-0"
        aria-label="Dismiss notification"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
