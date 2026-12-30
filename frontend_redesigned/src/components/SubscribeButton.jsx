import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Bell, BellRing } from 'lucide-react';
import { post, errMsg } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useGate } from '../lib/gate';
import { useToast } from '../lib/toast';
import { cx, Spinner } from './ui';

/* Follow / Following toggle. Instant on tap, rolls back if the server refuses. */
export default function SubscribeButton({ channelId, subscribed, onChange, className = '', small = false }) {
  const { user } = useAuth();
  const gate = useGate();
  const toast = useToast();
  const qc = useQueryClient();
  const [on, setOn] = useState(!!subscribed);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setOn(!!subscribed); }, [subscribed]);

  if (user?._id === channelId) return null; // you cannot follow yourself

  const toggle = async () => {
    if (!gate('follow channels') || busy) return;
    const was = on;
    setBusy(true); setOn(!was); onChange?.(!was);
    try {
      const r = await post(`/subscriptions/c/${channelId}`);
      setOn(!!r.subscribed);
      toast.ok(r.subscribed ? 'Following' : 'Unfollowed');
      qc.invalidateQueries({ queryKey: ['subs'] });
      qc.invalidateQueries({ queryKey: ['feed', 'following'] });
      qc.invalidateQueries({ queryKey: ['channel'] });
      qc.invalidateQueries({ queryKey: ['video'] });
    } catch (e) { setOn(was); onChange?.(was); toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <button onClick={toggle} aria-pressed={on}
      className={cx('btn', small && 'btn-sm', on ? 'btn-quiet' : 'btn-ink', className)}>
      {busy ? <Spinner size={15} /> : on ? <BellRing size={small ? 15 : 17} /> : <Bell size={small ? 15 : 17} />}
      {on ? 'Following' : 'Follow'}
    </button>
  );
}
