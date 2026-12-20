import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]">
      {toasts.map((toast) => {
        const isSuccess = toast.type === 'success';
        const isError = toast.type === 'error';
        const Icon = isSuccess ? CheckCircle2 : isError ? AlertCircle : Info;
        return (
          <div
            key={toast.id}
            className={`flex items-start gap-2.5 px-4 py-3 rounded-xl border shadow-lg text-sm bg-white ${
              isSuccess
                ? 'border-[#0f7640]/30 text-slate-900'
                : isError
                  ? 'border-red-200 text-red-800'
                  : 'border-slate-200 text-slate-800'
            }`}
          >
            <Icon
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                isSuccess ? 'text-[#0f7640]' : isError ? 'text-red-600' : 'text-slate-500'
              }`}
            />
            <span className="flex-1 leading-snug">{toast.text}</span>
            <button
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
