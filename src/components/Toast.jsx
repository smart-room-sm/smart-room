import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export default function Toast({ toast, onClose }) {
  if (!toast) return null;

  const isSuccess = toast.type === 'success';
  const isError = toast.type === 'error';

  return (
    <div className="fixed bottom-5 right-5 z-50 max-w-md animate-bounce-in shadow-2xl">
      <div
        className={`flex items-center gap-3 px-4 py-3 rounded-xl border backdrop-blur-md text-sm font-medium ${
          isSuccess
            ? 'bg-[#064E3B] text-emerald-100 border-emerald-500/40 shadow-emerald-950/40'
            : isError
            ? 'bg-red-950 text-red-100 border-red-500/40 shadow-red-950/40'
            : 'bg-[#071326] text-slate-100 border-slate-700 shadow-black/40'
        }`}
      >
        {isSuccess && <CheckCircle2 className="w-5 h-5 text-[#22C55E] shrink-0" />}
        {isError && <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />}
        {!isSuccess && !isError && <Info className="w-5 h-5 text-blue-400 shrink-0" />}
        
        <span className="flex-1 leading-snug">{toast.message}</span>

        <button
          onClick={onClose}
          className="text-slate-300 hover:text-white p-1 rounded-md transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
