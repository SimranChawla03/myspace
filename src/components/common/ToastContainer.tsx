import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useUIStore } from '@/store/uiStore';

export function ToastContainer() {
  const { toasts, removeToast } = useUIStore();

  return (
    <div className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: 16, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            className="pointer-events-auto flex items-start gap-3 rounded-2xl border border-[#F2D7E2] bg-white p-4 shadow-lg"
          >
            <div className="mt-0.5">
              {t.variant === 'error' ? (
                <AlertCircle className="h-5 w-5 text-rose-500" />
              ) : t.variant === 'info' ? (
                <Info className="h-5 w-5 text-[#E98BB1]" />
              ) : (
                <CheckCircle2 className="h-5 w-5 text-[#D94F89]" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-[#493641]">{t.title}</p>
              {t.description && <p className="text-xs text-[#927A87] mt-0.5">{t.description}</p>}
            </div>
            <button
              onClick={() => removeToast(t.id)}
              className="text-[#927A87] hover:text-[#D94F89]"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
