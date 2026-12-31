import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { cn } from '../../lib/cn';

type ToastKind = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
  leaving?: boolean;
}

interface ToastContextValue {
  pushToast: (message: string, kind?: ToastKind) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 150);
  }, []);

  const pushToast = useCallback(
    (message: string, kind: ToastKind = 'success') => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev.slice(-3), { id, kind, message }]);
      window.setTimeout(() => dismiss(id), 4000);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      {createPortal(
        <div
          aria-live="polite"
          aria-atomic="false"
          style={{ bottom: 'var(--toast-bottom-offset, 1rem)' }}
          className="fixed right-4 z-[95] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none transition-[bottom] duration-200"
        >
          {toasts.map((t) => {
            const Icon = t.kind === 'error' ? AlertCircle : t.kind === 'info' ? Info : CheckCircle2;
            return (
              <div
                key={t.id}
                className={cn(
                  'pointer-events-auto flex items-start gap-2.5 rounded-[11px] border px-3.5 py-2.5 text-[13px] shadow-xl bg-[var(--bg-surface)]/95 backdrop-blur-md text-[var(--text-primary)]',
                  t.leaving ? 'toast-out' : 'toast-in',
                  t.kind === 'success' && 'border-[#16a34a]/40',
                  t.kind === 'error' && 'border-[#dc2626]/40',
                  t.kind === 'info' && 'border-[var(--accent-primary)]/40',
                )}
              >
                <Icon
                  className={cn(
                    'h-4 w-4 shrink-0 mt-0.5',
                    t.kind === 'success' && 'text-[#16a34a]',
                    t.kind === 'error' && 'text-[#dc2626]',
                    t.kind === 'info' && 'text-[var(--accent-primary)]',
                  )}
                  aria-hidden="true"
                />
                <span className="flex-1 leading-snug">{t.message}</span>
                <button
                  type="button"
                  onClick={() => dismiss(t.id)}
                  aria-label="Dismiss notification"
                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
