import { createPortal } from 'react-dom';

export function Modal({ children, maxWidth = 'max-w-lg' }) {
  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-slate-900/35 backdrop-blur-sm overflow-y-auto">
      <div
        className={`relative w-full ${maxWidth} my-auto max-h-[92vh] overflow-y-auto rounded-2xl bg-white text-[#0F172A] p-5 sm:p-6 shadow-2xl border border-slate-200 animate-scaleIn`}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}

export function Drawer({ children, maxWidth = 'max-w-lg' }) {
  return createPortal(
    <div className="fixed inset-0 z-[9999] bg-slate-900/35 backdrop-blur-sm flex justify-end">
      <div
        className={`w-full ${maxWidth} h-full bg-white text-[#0F172A] border-l border-slate-200 shadow-2xl flex flex-col justify-between overflow-y-auto p-6 animate-slideInRight`}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}
