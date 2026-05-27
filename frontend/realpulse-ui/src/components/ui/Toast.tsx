import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, XCircle, Info, AlertTriangle, X } from 'lucide-react';

type ToastType = 'success' | 'error' | 'info' | 'warning';

interface Toast {
  id: number;
  type: ToastType;
  message: string;
}

interface ToastContextValue {
  push: (type: ToastType, message: string) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

const META: Record<ToastType, { icon: typeof Info; color: string; glow: string }> = {
  success: { icon: CheckCircle2, color: '#22FFA7', glow: 'shadow-[0_0_22px_rgba(34,255,167,0.35)]' },
  error: { icon: XCircle, color: '#FF3B3B', glow: 'shadow-glow-red' },
  info: { icon: Info, color: '#00F5FF', glow: 'shadow-glow-cyan' },
  warning: { icon: AlertTriangle, color: '#FF9500', glow: 'shadow-glow-amber' },
};

let counter = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const remove = useCallback((id: number) => {
    setToasts((t) => t.filter((x) => x.id !== id));
  }, []);

  const push = useCallback(
    (type: ToastType, message: string) => {
      const id = ++counter;
      setToasts((t) => [...t, { id, type, message }]);
      window.setTimeout(() => remove(id), 4200);
    },
    [remove],
  );

  return (
    <ToastContext.Provider value={{ push }}>
      {children}
      <div className="fixed bottom-5 right-5 z-[10000] flex flex-col gap-3">
        <AnimatePresence>
          {toasts.map((t) => {
            const meta = META[t.type];
            const Icon = meta.icon;
            return (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, x: 60, scale: 0.9 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 60, scale: 0.9 }}
                transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                className={`flex items-center gap-3 rounded-lg border border-border bg-bg-card/95 px-4 py-3 backdrop-blur ${meta.glow}`}
                style={{ borderColor: `${meta.color}40` }}
              >
                <Icon size={18} style={{ color: meta.color }} />
                <span className="max-w-xs text-sm text-text-primary">{t.message}</span>
                <button
                  onClick={() => remove(t.id)}
                  className="ml-1 text-text-muted hover:text-text-primary"
                  aria-label="Dismiss"
                >
                  <X size={14} />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
