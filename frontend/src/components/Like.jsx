import { useState } from 'react';
import { Heart } from 'lucide-react';
import { send, errMsg, fmtNum } from '../lib/api';
import { useRequireAuth } from '../lib/hooks';
import { useToast } from '../lib/toast';

// Optimistic like toggle with a little heart burst. kind: v | c | t
export default function Like({ kind, id, liked: l0 = false, count: c0 = 0, big = false }) {
  const [liked, setLiked] = useState(l0);
  const [count, setCount] = useState(c0);
  const [burst, setBurst] = useState(0);
  const need = useRequireAuth();
  const toast = useToast();

  const toggle = async () => {
    if (!need()) return;
    const was = liked;
    setLiked(!was); setCount((c) => c + (was ? -1 : 1));
    if (!was) setBurst((b) => b + 1);
    try { await send('post', `/likes/toggle/${kind}/${id}`); }
    catch (e) { setLiked(was); setCount((c) => c + (was ? 1 : -1)); toast(errMsg(e), 'err'); }
  };
  return (
    <button onClick={toggle} aria-pressed={liked}
      className={`relative inline-flex items-center gap-1.5 rounded-full font-semibold transition ${big ? 'btn btn-sm ' + (liked ? 'btn-brand' : 'btn-soft') : `text-xs ${liked ? 'text-flare' : 'text-mute hover:text-flare'}`}`}>
      <Heart size={big ? 16 : 14} className={liked ? 'animate-pop fill-current' : ''} />
      {fmtNum(count)}
      {burst > 0 && (
        <span key={burst} className="pointer-events-none absolute left-3 top-1/2" aria-hidden>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <span key={i} className="absolute animate-burst text-flare" style={{ '--dx': `${Math.cos(i * 1.05) * 26}px`, '--dy': `${Math.sin(i * 1.05) * -26 - 8}px` }}>
              <Heart size={9} className="fill-current" />
            </span>
          ))}
        </span>
      )}
    </button>
  );
}
