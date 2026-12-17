import React, { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle2, AlertCircle, Sparkles, BellRing, ArrowRight, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'info' | 'booking';

export interface ToastOptions {
  title?: string;
  durationMs?: number;
  actionLabel?: string;
  onAction?: () => void;
}

interface Toast {
  id: string;
  title?: string;
  message: string;
  type: ToastType;
  durationMs: number;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastContextType {
  toast: (message: string, type?: ToastType, options?: ToastOptions) => void;
  success: (message: string, options?: ToastOptions) => void;
  error: (message: string, options?: ToastOptions) => void;
  info: (message: string, options?: ToastOptions) => void;
  notifyBooking: (title: string, message: string, options?: Omit<ToastOptions, 'title'>) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

const DEFAULT_TITLES: Record<ToastType, string> = {
  success: 'Berhasil Disimpan',
  error: 'Terjadi Kendala',
  info: 'Informasi Sistem',
  booking: 'Notifikasi Masuk',
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (message: string, type: ToastType = 'info', options?: ToastOptions) => {
      const id = `${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 7)}`;
      const durationMs = options?.durationMs ?? (type === 'booking' ? 7000 : 4800);

      setToasts((prev) => [
        ...prev.slice(-3),
        {
          id,
          title: options?.title,
          message,
          type,
          durationMs,
          actionLabel: options?.actionLabel,
          onAction: options?.onAction,
        },
      ]);

      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, durationMs);
    },
    []
  );

  const success = useCallback(
    (msg: string, options?: ToastOptions) => addToast(msg, 'success', options),
    [addToast]
  );
  const error = useCallback(
    (msg: string, options?: ToastOptions) => addToast(msg, 'error', options),
    [addToast]
  );
  const info = useCallback(
    (msg: string, options?: ToastOptions) => addToast(msg, 'info', options),
    [addToast]
  );
  const notifyBooking = useCallback(
    (title: string, msg: string, options?: Omit<ToastOptions, 'title'>) =>
      addToast(msg, 'booking', { ...options, title }),
    [addToast]
  );

  return (
    <ToastContext.Provider value={{ toast: addToast, success, error, info, notifyBooking }}>
      {children}
      <div
        aria-live="polite"
        className="fixed top-4 sm:top-5 left-4 right-4 sm:left-auto sm:right-5 z-[60] flex flex-col gap-3 sm:w-[390px] pointer-events-none"
      >
        {toasts.map((t) => {
          const isBooking = t.type === 'booking';
          const isSuccess = t.type === 'success';
          const isError = t.type === 'error';
          const displayTitle = t.title || DEFAULT_TITLES[t.type];

          return (
            <div
              key={t.id}
              className={`pointer-events-auto animate-toast-in relative rounded-2xl overflow-hidden border backdrop-blur-xl transition-all duration-300 ${
                isBooking
                  ? 'bg-taupe-900/95 border-gold-400/65 text-ivory-50 shadow-gold-glow'
                  : isSuccess
                  ? 'bg-ivory-50/95 border-gold-300/80 text-taupe-900 shadow-soft-lg ring-1 ring-emerald-500/15'
                  : isError
                  ? 'bg-ivory-50/95 border-blush-400/90 text-taupe-900 shadow-soft-lg ring-1 ring-rose-500/15'
                  : 'bg-ivory-50/95 border-champagne-300 text-taupe-900 shadow-soft-lg'
              }`}
            >
              <div className="p-4 flex items-start gap-3.5">
                {/* Icon Pill */}
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                    isBooking
                      ? 'bg-gold-500/20 border-gold-400/40 text-gold-300'
                      : isSuccess
                      ? 'bg-gradient-to-br from-emerald-50 to-gold-50 border-emerald-200/80 text-emerald-700'
                      : isError
                      ? 'bg-blush-100 border-blush-300 text-rose-700'
                      : 'bg-gold-50 border-gold-200 text-gold-600'
                  }`}
                >
                  {isBooking && <BellRing className="w-4 h-4 animate-pulse" />}
                  {isSuccess && <CheckCircle2 className="w-4 h-4" />}
                  {isError && <AlertCircle className="w-4 h-4" />}
                  {t.type === 'info' && <Sparkles className="w-4 h-4" />}
                </div>

                {/* Text Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[10px] uppercase tracking-[0.18em] font-semibold ${
                        isBooking
                          ? 'text-gold-300'
                          : isSuccess
                          ? 'text-emerald-700'
                          : isError
                          ? 'text-rose-700'
                          : 'text-gold-600'
                      }`}
                    >
                      {displayTitle}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeToast(t.id)}
                      className={`p-0.5 rounded-lg transition-colors shrink-0 ${
                        isBooking
                          ? 'text-taupe-400 hover:text-ivory-50 hover:bg-taupe-800'
                          : 'text-taupe-400 hover:text-taupe-800 hover:bg-champagne-200/70'
                      }`}
                      aria-label="Tutup notifikasi"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <p
                    className={`mt-1 text-xs sm:text-[13px] leading-relaxed font-medium ${
                      isBooking ? 'text-ivory-100' : 'text-taupe-700'
                    }`}
                  >
                    {t.message}
                  </p>

                  {t.actionLabel && t.onAction && (
                    <button
                      type="button"
                      onClick={() => {
                        t.onAction?.();
                        removeToast(t.id);
                      }}
                      className={`mt-2.5 inline-flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1 rounded-full transition-all ${
                        isBooking
                          ? 'bg-gold-500 text-taupe-950 hover:bg-gold-400'
                          : 'bg-champagne-200 text-taupe-900 hover:bg-champagne-300'
                      }`}
                    >
                      <span>{t.actionLabel}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {/* Subtle Auto-Dismiss Progress Bar */}
              <div
                className={`h-[2.5px] w-full ${
                  isBooking ? 'bg-taupe-800' : 'bg-champagne-200/70'
                }`}
              >
                <div
                  className={`h-full animate-toast-progress ${
                    isBooking
                      ? 'bg-gradient-to-r from-gold-300 via-gold-400 to-gold-500'
                      : isSuccess
                      ? 'bg-gradient-to-r from-emerald-500 to-gold-400'
                      : isError
                      ? 'bg-gradient-to-r from-rose-500 to-blush-400'
                      : 'bg-gradient-to-r from-gold-400 to-gold-600'
                  }`}
                  style={{ animationDuration: `${t.durationMs}ms` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};
