import { createPortal } from 'react-dom';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export function Toast({ message, type = 'success', onClose }) {
  if (!message) return null;

  const isError = type === 'error';

  return createPortal(
    <div className="fixed top-20 right-6 z-[10001] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none">
      <div
        className={`pointer-events-auto rounded-xl px-4 py-3 flex items-center justify-between gap-3 border shadow-xl animate-toast text-white ${
          isError
            ? 'bg-rose-600 shadow-rose-900/20 border-rose-400/40'
            : 'bg-emerald-600 shadow-emerald-900/20 border-emerald-400/40'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          {isError ? (
            <AlertCircle className="w-5 h-5 shrink-0 text-white" />
          ) : (
            <CheckCircle2 className="w-5 h-5 shrink-0 text-white" />
          )}
          <span className="text-sm font-bold leading-snug">{message}</span>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white/15 text-white/90 hover:text-white cursor-pointer shrink-0"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>,
    document.body
  );
}
