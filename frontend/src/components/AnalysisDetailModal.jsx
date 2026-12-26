import { useEffect, useState } from 'react';
import { FileText, Trash2, X } from 'lucide-react';

export default function AnalysisDetailModal({ item, onClose, onGenerateReport, onDelete }) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setConfirmDelete(false);
  }, [item?.id]);

  useEffect(() => {
    if (!item) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [item, onClose]);

  if (!item) return null;

  const isHealthy = item.status === 'Healthy';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Analysis details"
    >
      <div
        className="bg-white rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-800">Analysis Details</h3>
            <p className="text-[11px] text-slate-500">Record ID: {item.id}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100 transition"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
            <img
              src={item.image}
              alt={`${item.crop} ${item.part}`}
              className="w-full h-48 object-cover"
            />
            {item.isMock && (
              <span className="absolute top-2.5 right-2.5 bg-amber-500/95 text-white text-[10px] font-bold uppercase tracking-wide px-2.5 py-0.5 rounded-full shadow">
                Sample Demo Record
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xl font-extrabold text-slate-900">{item.disease}</h4>
              <p className="text-xs text-slate-500">
                {item.crop} &bull; {item.part} &bull; {item.date} &bull; Severity:{' '}
                <strong className="text-slate-700">{item.severity}</strong>
              </p>
            </div>
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold ${
                isHealthy
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-rose-100 text-rose-700'
              }`}
            >
              {item.status} ({item.confidence}%)
            </span>
          </div>

          <div className="space-y-2.5 text-sm text-slate-700">
            <div className="bg-slate-50 rounded-xl p-3">
              <p className="font-bold text-slate-800 text-xs uppercase tracking-wider mb-1">
                Visible Symptoms
              </p>
              <p className="text-xs leading-relaxed text-slate-600">{item.symptoms}</p>
            </div>
            <div className="bg-slate-50 rounded-xl p-3">
              <p className="font-bold text-slate-800 text-xs uppercase tracking-wider mb-1">
                Possible Causes
              </p>
              <p className="text-xs leading-relaxed text-slate-600">{item.causes}</p>
            </div>
            <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-3">
              <p className="font-bold text-emerald-900 text-xs uppercase tracking-wider mb-1">
                Preventive Measures
              </p>
              <p className="text-xs leading-relaxed text-emerald-800">{item.preventive}</p>
            </div>
            <div className="bg-amber-50 border border-amber-100 rounded-xl p-3">
              <p className="font-bold text-amber-900 text-xs uppercase tracking-wider mb-1">
                Recommended Actions
              </p>
              <p className="text-xs leading-relaxed text-amber-800">{item.actions}</p>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
            {onGenerateReport && (
              <button
                type="button"
                onClick={() => onGenerateReport(item)}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl flex items-center gap-1.5 transition"
              >
                <FileText className="w-3.5 h-3.5" />
                Generate Report
              </button>
            )}

            {onDelete && !confirmDelete && (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold text-xs rounded-xl flex items-center gap-1.5 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            )}

            {onDelete && confirmDelete && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDelete(item.id);
                    onClose();
                  }}
                  className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs rounded-lg transition"
                >
                  Confirm Delete
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
