import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Check, Loader2, MoreVertical, X } from 'lucide-react';
import { useInView } from '../lib/hooks';

export const cx = (...a) => a.filter(Boolean).join(' ');

export function Logo({ size = 28, className = '' }) {
  const clipId = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs><clipPath id={clipId}><rect width="64" height="64" rx="18" /></clipPath></defs>
      <g clipPath={`url(#${clipId})`}>
        <rect width="64" height="64" fill="rgb(var(--ink))" />
        {['#FFD23F', '#2EC4D6', '#3DD68C', '#F0368C', '#FF5A3C', '#4C6FFF'].map((c, i) => (
          <rect key={c} x={i * 10.67} width="10.8" height="22" fill={c} />
        ))}
        <path d="M25 31.5 L45 42 L25 52.5z" fill="rgb(var(--bg))" />
      </g>
    </svg>
  );
}

export function Wordmark({ className = '' }) {
  return <span className={cx('font-display text-[22px] font-extrabold leading-none tracking-tight', className)} style={{ fontStretch: '115%' }}>TwiTube</span>;
}

export function Avatar({ src, name = '?', size = 36, className = '' }) {
  const [bad, setBad] = useState(false);
  useEffect(() => { setBad(false); }, [src]);
  const letter = (name || '?').trim().charAt(0).toUpperCase();
  return (
    <span className={cx('inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-raised font-bold text-mute', className)} style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {src && !bad ? <img src={src} alt="" loading="lazy" onError={() => setBad(true)} className="h-full w-full object-cover" /> : letter}
    </span>
  );
}

export const Skeleton = ({ className = '' }) => <div className={cx('skeleton rounded-lg', className)} />;

export function VideoSkeleton({ row = false }) {
  return row ? (
    <div className="flex gap-3"><Skeleton className="aspect-video w-40 shrink-0 rounded-xl" /><div className="flex-1 space-y-2 pt-1"><Skeleton className="h-4 w-full" /><Skeleton className="h-3 w-2/3" /></div></div>
  ) : (
    <div><Skeleton className="aspect-video w-full rounded-2xl" /><div className="mt-3 flex gap-3"><Skeleton className="h-9 w-9 shrink-0 rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-full" /><Skeleton className="h-3 w-2/3" /></div></div></div>
  );
}

export const Spinner = ({ size = 18, className = '' }) => <Loader2 size={size} className={cx('animate-spin', className)} />;

export function Empty({ icon: Icon, title, text, action }) {
  return (
    <div role="alert" className="mx-auto flex max-w-sm flex-col items-center px-4 py-14 text-center">
      {Icon && <span className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-raised text-mute"><Icon size={26} /></span>}
      <h3 className="font-title text-xl">{title}</h3>
      {text && <p className="mt-1.5 text-sm text-mute">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry, title = 'Could not load this' }) {
  const status = error?.response?.status;
  const text = status === 403 ? 'You do not have access to this.' : status === 404 ? 'It may have been removed.'
    : !error?.response ? 'Check your connection. If the server was asleep it needs about 30 seconds to wake up.' : (error.response.data?.message || 'Please try again.');
  return (
    <div role="alert" className="mx-auto flex max-w-sm flex-col items-center px-4 py-14 text-center">
      <span className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-like/10 text-like"><AlertTriangle size={26} /></span>
      <h3 className="font-title text-xl">{title}</h3>
      <p className="mt-1.5 text-sm text-mute">{text}</p>
      {onRetry && <button className="btn btn-quiet mt-5" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function LoadMore({ hasMore, loading, onMore }) {
  const ref = useInView(onMore, hasMore && !loading);
  if (!hasMore) return null;
  return (
    <div ref={ref} className="flex justify-center py-8">
      <button className="btn btn-quiet" onClick={onMore} disabled={loading}>{loading ? <Spinner /> : 'Load more'}</button>
    </div>
  );
}

export function Tabs({ items, value, onChange, to }) {
  // items: [{ key, label, count? }] - renders links when `to(key)` is given, buttons otherwise
  return (
    <div className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto border-b border-line px-4 md:mx-0 md:px-0" role="tablist">
      {items.map((t) => {
        const on = value === t.key;
        const cls = cx('relative shrink-0 whitespace-nowrap px-4 py-3 text-sm font-semibold transition-colors', on ? 'text-ink' : 'text-mute hover:text-ink');
        const inner = (<>{t.label}{t.count != null && <span className="ml-1.5 text-xs font-medium text-mute">{t.count}</span>}{on && <span className="absolute inset-x-3 -bottom-px h-[3px] rounded-full bg-ink" />}</>);
        return to
          ? <Link key={t.key} to={to(t.key)} role="tab" aria-selected={on} className={cls} replace>{inner}</Link>
          : <button key={t.key} role="tab" aria-selected={on} className={cls} onClick={() => onChange(t.key)}>{inner}</button>;
      })}
    </div>
  );
}

// ---------- Sheet: bottom sheet on phones, centered dialog on larger screens ----------
export function Sheet({ open, onClose, title, children, footer, wide = false }) {
  const startY = useRef(null);
  const [drag, setDrag] = useState(0);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);

  if (!open) return null;
  const down = (e) => { startY.current = e.touches[0].clientY; };
  const move = (e) => { if (startY.current != null) setDrag(Math.max(0, e.touches[0].clientY - startY.current)); };
  const up = () => { if (drag > 110) onClose(); setDrag(0); startY.current = null; };

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center md:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 animate-fade-in bg-black/55" onClick={onClose} />
      <div
        className={cx('relative flex max-h-[92dvh] w-full animate-sheet-up flex-col rounded-t-[28px] bg-surface shadow-2xl md:max-h-[86dvh] md:rounded-3xl', wide ? 'md:max-w-2xl' : 'md:max-w-md')}
        style={drag ? { transform: `translateY(${drag}px)`, transition: 'none' } : undefined}
      >
        <div className="md:hidden" onTouchStart={down} onTouchMove={move} onTouchEnd={up}>
          <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-line" />
        </div>
        <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-3 md:pt-5">
          <h2 className="font-title text-xl">{title}</h2>
          <button className="icon-btn -mr-2" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">{children}</div>
        {footer && <div className="border-t border-line px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 md:pb-4">{footer}</div>}
        {!footer && <div className="pb-safe" />}
      </div>
    </div>
  );
}

export function Confirm({ open, onClose, onConfirm, title, text, confirmLabel = 'Delete', busy, danger = true }) {
  return (
    <Sheet open={open} onClose={onClose} title={title}
      footer={<div className="flex justify-end gap-2"><button className="btn btn-quiet" onClick={onClose}>Cancel</button><button className={cx('btn', danger ? 'btn-danger' : 'btn-primary')} onClick={onConfirm} disabled={busy}>{busy ? <Spinner /> : confirmLabel}</button></div>}>
      <p className="text-sm text-mute">{text}</p>
    </Sheet>
  );
}

// ---------- three-dot menu ----------
export function ActionMenu({ items, label = 'More actions', align = 'right', className = '', icon, trigger }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  const visible = items.filter(Boolean);
  if (!visible.length) return null;
  return (
    <div ref={box} className={cx('relative inline-flex items-center', className)}>
      <button className={trigger ? 'inline-flex items-center justify-center rounded-full' : 'icon-btn h-9 w-9'} aria-label={label} aria-haspopup="menu" aria-expanded={open}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen((o) => !o); }}>
        {trigger || icon || <MoreVertical size={18} />}
      </button>
      {open && (
        <div role="menu" className={cx('absolute z-40 mt-1 min-w-[190px] rounded-2xl border border-line bg-surface p-1.5 shadow-xl animate-fade-in', align === 'right' ? 'right-0' : 'left-0')}>
          {visible.map((it) => {
            const I = it.icon;
            return (
              <button key={it.label} role="menuitem" className={cx('menu-item', it.danger && 'text-like')}
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(false); it.onClick(); }}>
                {I && <I size={17} />}{it.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function Field({ label, hint, error, children }) {
  return (
    <label className="block">
      {label && <span className="mb-1.5 block text-sm font-semibold">{label}</span>}
      {children}
      {error ? <span className="mt-1 block text-xs font-medium text-like">{error}</span> : hint ? <span className="mt-1 block text-xs text-mute">{hint}</span> : null}
    </label>
  );
}

export function Switch({ checked, onChange, label }) {
  return (
    <button role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className={cx('relative h-7 w-12 shrink-0 rounded-full transition-colors', checked ? 'bg-beam' : 'bg-line')}>
      <span className={cx('absolute left-0.5 top-0.5 grid h-6 w-6 place-items-center rounded-full bg-white shadow transition-transform', checked && 'translate-x-5')}>
        {checked && <Check size={13} className="text-beam" />}
      </span>
    </button>
  );
}

export function Segmented({ value, onChange, options }) {
  return (
    <div className="inline-flex rounded-full bg-raised p-1">
      {options.map((o) => (
        <button key={o.value} onClick={() => onChange(o.value)} aria-pressed={value === o.value}
          className={cx('inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-colors', value === o.value ? 'bg-surface text-ink shadow-sm' : 'text-mute')}>
          {o.icon}{o.label}
        </button>
      ))}
    </div>
  );
}
