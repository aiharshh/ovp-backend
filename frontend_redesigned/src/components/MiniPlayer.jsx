import { useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Pause, PictureInPicture2, Play, X } from 'lucide-react';
import { usePlayer } from '../lib/player';

/* Floating player that keeps the video going while you browse. Same <video> element as the Watch page. */
export default function MiniPlayer() {
  const p = usePlayer();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const host = useRef(null);
  const show = !!p.current && !p.watching && !pathname.startsWith('/shorts');

  useLayoutEffect(() => {
    if (!show || !host.current) return undefined;
    const node = host.current;
    p.attach(node); p.setControls(false);
    return () => p.release(node);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show]);

  if (!show) return null;
  const ratio = p.time.d ? (p.time.t / p.time.d) * 100 : 0;
  const pipOk = typeof document !== 'undefined' && document.pictureInPictureEnabled;

  return (
    <div className="fixed inset-x-2 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-50 overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl animate-fade-in md:inset-x-auto md:bottom-5 md:right-5 md:w-[360px]" role="region" aria-label="Mini player">
      <div className="flex md:flex-col">
        <div className="relative w-[132px] shrink-0 md:w-full">
          <div ref={host} className="player-host aspect-video w-full bg-black" />
          <button className="absolute inset-0" onClick={() => nav(`/watch/${p.current.id}`)} aria-label="Expand player" />
        </div>
        <div className="flex min-w-0 flex-1 items-center gap-1 px-3 py-2">
          <button className="min-w-0 flex-1 text-left" onClick={() => nav(`/watch/${p.current.id}`)}>
            <span className="line-clamp-1 text-sm font-semibold">{p.current.title}</span>
            <span className="line-clamp-1 text-xs text-mute">{p.current.owner?.fullName || p.current.owner?.username}</span>
          </button>
          <button className="icon-btn h-9 w-9" onClick={p.toggle} aria-label={p.playing ? 'Pause' : 'Play'}>{p.playing ? <Pause size={19} /> : <Play size={19} />}</button>
          {pipOk && <button className="icon-btn hidden h-9 w-9 md:grid" onClick={p.pip} aria-label="Picture in picture"><PictureInPicture2 size={18} /></button>}
          <button className="icon-btn h-9 w-9" onClick={p.close} aria-label="Close mini player"><X size={19} /></button>
        </div>
      </div>
      <div className="h-[3px] bg-raised"><div className="h-full bg-beam" style={{ width: `${ratio}%` }} /></div>
    </div>
  );
}
