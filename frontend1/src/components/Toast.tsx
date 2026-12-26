import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export interface ToastMessage {
  id: number;
  message: string;
  tone: 'success' | 'error';
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;
  return (
    <div
      className="no-print fixed bottom-5 right-5 z-50 animate-toast-in max-w-sm"
      role="status"
      aria-live="polite"
    >
      <div
        className={`flex items-center gap-3 px-4 py-3 rounded-xl border shadow-xl backdrop-blur-md ${
          toast.tone === 'success'
            ? 'bg-white/95 dark:bg-[#0D1A16]/95 border-emerald-200 dark:border-emerald-500/30 text-emerald-950 dark:text-emerald-100'
            : 'bg-white/95 dark:bg-[#1C1014]/95 border-rose-200 dark:border-rose-500/30 text-rose-950 dark:text-rose-100'
        }`}
      >
        {toast.tone === 'success' ? (
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
        ) : (
          <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
        )}
        <span className="text-sm font-medium leading-snug">{toast.message}</span>
        <button
          onClick={onDismiss}
          className="ml-1 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          aria-label="Dismiss notification"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
