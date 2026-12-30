import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info } from 'lucide-react';

const Ctx = createContext(null);
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const id = useRef(0);

  const dismiss = useCallback((i) => setItems((l) => l.filter((t) => t.id !== i)), []);
  const push = useCallback((message, type = 'info', opts = {}) => {
    const n = ++id.current;
    setItems((l) => [...l.slice(-2), { id: n, message, type, action: opts.action }]);
    setTimeout(() => dismiss(n), opts.duration ?? (opts.action ? 6000 : 3500));
  }, [dismiss]);

  const api = useMemo(() => ({
    show: (m, o) => push(m, 'info', o),
    ok: (m, o) => push(m, 'ok', o),
    error: (m, o) => push(m, 'error', o),
  }), [push]);

  const Icon = { ok: CheckCircle2, error: AlertTriangle, info: Info };

  return (
    <Ctx.Provider value={api}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 top-[calc(4rem+env(safe-area-inset-top))] z-[90] flex flex-col items-center gap-2 px-4 md:bottom-6 md:top-auto"
        role="status" aria-live="polite"
      >
        {items.map((t) => {
          const I = Icon[t.type];
          return (
            <div key={t.id} className="pointer-events-auto flex max-w-md animate-toast-in items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-sm font-medium text-bg shadow-xl">
              <I size={18} className={`shrink-0 ${t.type === 'ok' ? 'text-ok' : t.type === 'error' ? 'text-like' : 'text-beam'}`} />
              <span className="min-w-0 flex-1">{t.message}</span>
              {t.action && (
                <button className="shrink-0 font-bold text-beam" onClick={() => { t.action.onClick(); dismiss(t.id); }}>
                  {t.action.label}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </Ctx.Provider>
  );
}
