import { LogOut } from 'lucide-react';

export default function LogoutModal({ open, onCancel, onConfirm }) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onCancel}
      role="dialog"
      aria-modal="true"
      aria-label="Confirm logout"
    >
      <div
        className="bg-white rounded-2xl max-w-sm w-full p-6 text-center shadow-2xl fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-3">
          <LogOut className="w-5 h-5" />
        </div>
        <h3 className="font-bold text-slate-900 text-lg">Confirm Logout</h3>
        <p className="text-sm text-slate-500 mt-1">
          Are you sure you want to log out of your AgroVision account?
        </p>
        <div className="flex gap-3 mt-5">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm transition"
          >
            Logout
          </button>
        </div>
      </div>
    </div>
  );
}
