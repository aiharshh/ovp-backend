import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';

const Ctx = createContext(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const toast = useCallback((msg, type = 'ok') => {
    const id = Math.random();
    setItems((x) => [...x.slice(-2), { id, msg, type }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 3800);
  }, []);
  useEffect(() => {
    const h = () => toast('Too many requests. Give it a minute and try again.', 'err');
    window.addEventListener('api:ratelimit', h);
    return () => window.removeEventListener('api:ratelimit', h);
  }, [toast]);
  return (
    <Ctx.Provider value={toast}>
      {children}
      <div className="pointer-events-none fixed bottom-20 left-1/2 z-[100] flex -translate-x-1/2 flex-col items-center gap-2 md:bottom-6" role="status" aria-live="polite">
        {items.map((i) => (
          <div key={i.id} className="glass pointer-events-auto flex animate-rise items-center gap-2 rounded-full border border-line px-4 py-2.5 text-sm font-semibold shadow-soft">
            {i.type === 'err' ? <AlertCircle size={16} className="text-flare" /> : <CheckCircle2 size={16} className="text-volt" />}
            {i.msg}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
