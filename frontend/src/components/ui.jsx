import { useEffect } from 'react';
import { X } from 'lucide-react';

export const Avatar = ({ src, name = '?', size = 36, className = '' }) =>
  src ? (
    <img src={src} alt="" style={{ width: size, height: size }} className={`shrink-0 rounded-full object-cover ${className}`} loading="lazy" />
  ) : (
    <div style={{ width: size, height: size, fontSize: size * 0.4 }} className={`grid shrink-0 place-items-center rounded-full bg-brand font-bold text-white ${className}`}>
      {(name || '?')[0]?.toUpperCase()}
    </div>
  );

export const Skeleton = ({ className = '' }) => <div className={`shimmer rounded-2xl ${className}`} />;

export const VideoSkeletons = ({ n = 6 }) => (
  <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">
    {Array.from({ length: n }, (_, i) => (
      <div key={i}><Skeleton className="aspect-video" /><div className="mt-3 flex gap-3"><Skeleton className="h-9 w-9 !rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-4/5" /><Skeleton className="h-3 w-1/2" /></div></div></div>
    ))}
  </div>
);

export const Empty = ({ icon: Icon, title, hint, children }) => (
  <div className="mx-auto flex max-w-sm flex-col items-center py-14 text-center">
    {Icon && <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-raised text-orchid"><Icon size={26} /></div>}
    <p className="font-display text-xl font-bold">{title}</p>
    {hint && <p className="mt-1 text-sm text-mute">{hint}</p>}
    {children && <div className="mt-5">{children}</div>}
  </div>
);

export const ErrorNote = ({ msg }) => msg ? <p role="alert" className="rounded-2xl bg-flare/10 px-4 py-3 text-sm font-medium text-flare">{msg}</p> : null;

export function Modal({ open, onClose, title, children, wide }) {
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] grid place-items-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-ink/50 backdrop-blur-sm" onClick={onClose} />
      <div className={`card relative max-h-[88vh] w-full animate-rise overflow-y-auto p-6 ${wide ? 'max-w-2xl' : 'max-w-md'}`}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">{title}</h2>
          <button onClick={onClose} className="rounded-full p-1.5 text-mute hover:bg-raised" aria-label="Close"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const Tabs = ({ tabs, value, onChange }) => (
  <div role="tablist" className="flex flex-wrap gap-2">
    {tabs.map(([k, label]) => (
      <button key={k} role="tab" aria-selected={value === k} onClick={() => onChange(k)} className={`btn btn-sm ${value === k ? 'btn-ink' : 'btn-soft'}`}>{label}</button>
    ))}
  </div>
);

export const Field = ({ label, children }) => (
  <label className="block text-sm font-semibold text-mute">{label}<div className="mt-1.5 font-normal">{children}</div></label>
);
