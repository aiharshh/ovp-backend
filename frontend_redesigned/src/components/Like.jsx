import { useEffect, useState } from 'react';
import { Heart } from 'lucide-react';
import { post, errMsg } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useGate } from '../lib/gate';
import { useToast } from '../lib/toast';
import { fmtNum } from '../lib/format';
import { likedPosts } from '../lib/storage';
import { cx } from './ui';

const PATH = { v: 'v', c: 'c', t: 't' };

/* kind: 'v' video, 'c' comment, 't' post. Updates instantly and rolls back if the server says no. */
export default function Like({ kind, id, liked: likedProp, count: countProp = 0, variant = 'ghost', label = 'like this', className = '', onToggle, onDark = false }) {
  const { user } = useAuth();
  const gate = useGate();
  const toast = useToast();
  const remembered = kind === 't' && user ? likedPosts.has(user._id, id) : false; // backend does not return isLiked for posts
  const [liked, setLiked] = useState(!!likedProp || remembered);
  const [count, setCount] = useState(countProp);
  const [busy, setBusy] = useState(false);
  const [pop, setPop] = useState(0);

  useEffect(() => { setLiked(!!likedProp || remembered); }, [likedProp, remembered]);
  useEffect(() => { setCount(countProp); }, [countProp]);

  const toggle = async () => {
    if (!gate(label) || busy) return;
    const was = liked;
    setBusy(true); setLiked(!was); setCount((c) => Math.max(0, c + (was ? -1 : 1))); setPop((n) => n + 1); onToggle?.(!was);
    try {
      const r = await post(`/likes/toggle/${PATH[kind]}/${id}`);
      setLiked(!!r.liked);
      if (kind === 't') likedPosts.set(user._id, id, !!r.liked);
    } catch (e) {
      setLiked(was); setCount((c) => Math.max(0, c + (was ? 1 : -1))); onToggle?.(was);
      toast.error(errMsg(e));
    } finally { setBusy(false); }
  };

  const heart = <Heart key={pop} size={variant === 'pill' ? 19 : 17} className={cx(liked && 'animate-pop fill-current')} />;
  return (
    <button onClick={toggle} aria-pressed={liked} aria-label={liked ? `Unlike (${count})` : `Like (${count})`}
      className={cx(
        variant === 'pill'
          ? 'btn btn-quiet gap-2'
          : 'inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-2 text-[13px] font-semibold hover:bg-raised',
        liked ? 'text-like' : onDark ? 'text-white' : variant === 'pill' ? '' : 'text-mute', className)}>
      {heart}{count > 0 || variant === 'pill' ? <span>{fmtNum(count)}</span> : null}
    </button>
  );
}
