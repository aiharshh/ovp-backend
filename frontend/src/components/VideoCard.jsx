import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { EyeOff } from 'lucide-react';
import { Avatar } from './ui';
import { asVideo, idOf, ownerOf, fmtViews, fmtDur, timeAgo } from '../lib/api';

// 3D tilt on pointer move (fine pointers only, respects reduced motion).
export function Tilt({ children, max = 7, className = '' }) {
  const ref = useRef(null);
  const ok = typeof window !== 'undefined' && window.matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)').matches;
  const move = (e) => {
    if (!ok) return;
    const el = ref.current, r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    el.style.transform = `perspective(900px) rotateX(${(0.5 - y) * max}deg) rotateY(${(x - 0.5) * max * 1.4}deg) scale3d(1.02,1.02,1.02)`;
    el.style.setProperty('--gx', `${x * 100}%`); el.style.setProperty('--gy', `${y * 100}%`);
  };
  const leave = () => { if (ref.current) ref.current.style.transform = ''; };
  return (
    <div ref={ref} onPointerMove={move} onPointerLeave={leave} style={{ transition: 'transform .25s ease-out', transformStyle: 'preserve-3d' }} className={`group/tilt relative ${className}`}>
      {children}
      <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 mix-blend-overlay transition-opacity group-hover/tilt:opacity-100"
        style={{ background: 'radial-gradient(260px circle at var(--gx,50%) var(--gy,50%), rgba(255,255,255,.55), transparent 60%)' }} />
    </div>
  );
}

export default function VideoCard({ item, owner: forcedOwner, showPrivate, compact }) {
  const v = asVideo(item);
  if (!v?.title || !idOf(v)) return null;
  const o = forcedOwner || ownerOf(v);
  if (compact) return (
    <article className="flex gap-3">
      <Link to={`/watch/${idOf(v)}`} className="block w-44 shrink-0">
        <Tilt max={5} className="aspect-video overflow-hidden rounded-xl bg-raised">
          {v.thumbnail && <img src={v.thumbnail} alt="" loading="lazy" className="h-full w-full rounded-[inherit] object-cover" />}
          {v.duration > 0 && <span className="absolute bottom-1 right-1 rounded-md bg-ink/75 px-1 text-[10px] font-bold text-paper">{fmtDur(v.duration)}</span>}
        </Tilt>
      </Link>
      <div className="min-w-0">
        <Link to={`/watch/${idOf(v)}`} className="line-clamp-2 text-sm font-display font-semibold leading-snug">{v.title}</Link>
        <p className="mt-1 truncate text-xs text-mute">{o.fullName || o.username}</p>
        <p className="text-xs text-mute/80">{fmtViews(v.views)}</p>
      </div>
    </article>
  );
  return (
    <article>
      <Link to={`/watch/${idOf(v)}`} className="block">
        <Tilt className="aspect-video overflow-hidden rounded-2xl bg-raised shadow-soft">
          {v.thumbnail && <img src={v.thumbnail} alt="" loading="lazy" className="h-full w-full rounded-[inherit] object-cover" />}
          {v.duration > 0 && <span className="absolute bottom-2 right-2 rounded-lg bg-ink/75 px-1.5 py-0.5 text-[11px] font-bold text-paper backdrop-blur">{fmtDur(v.duration)}</span>}
          {showPrivate && v.isPublished === false && <span className="absolute left-2 top-2 flex items-center gap-1 rounded-lg bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-ink"><EyeOff size={11} /> Private</span>}
        </Tilt>
      </Link>
      <div className="mt-3 flex gap-3">
        <Link to={o.username ? `/c/${o.username}` : '#'} aria-label={o.fullName}><Avatar src={o.avatar} name={o.fullName || o.username} size={36} /></Link>
        <div className="min-w-0">
          <Link to={`/watch/${idOf(v)}`} className="line-clamp-2 font-display font-semibold leading-snug">{v.title}</Link>
          <p className="mt-0.5 truncate text-[13px] text-mute">{o.fullName || o.username}</p>
          <p className="text-xs text-mute/80">{fmtViews(v.views)} · {timeAgo(v.createdAt)}</p>
        </div>
      </div>
    </article>
  );
}

export const VideoGrid = ({ items, cols = 'sm:grid-cols-2 xl:grid-cols-3', ...p }) => (
  <div className={`grid gap-x-5 gap-y-9 ${cols}`}>
    {items.map((v, i) => <VideoCard key={idOf(asVideo(v)) || i} item={v} {...p} />)}
  </div>
);
