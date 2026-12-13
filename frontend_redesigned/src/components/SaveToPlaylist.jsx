import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Check, Plus } from 'lucide-react';
import { Sheet, Spinner, Skeleton, cx } from './ui';
import { errMsg, patch, post } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { usePlaylists } from '../lib/queries';

export default function SaveToPlaylist({ open, onClose, video }) {
  const { user } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const q = usePlaylists(open ? user?._id : null);
  const [busyId, setBusyId] = useState(null);
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  if (!video) return null;

  const refresh = (pid) => { qc.invalidateQueries({ queryKey: ['playlists'] }); if (pid) qc.invalidateQueries({ queryKey: ['playlist', pid] }); };

  const toggle = async (p) => {
    const has = p.videos?.some((v) => v._id === video._id);
    setBusyId(p._id);
    try {
      await patch(`/playlists/${has ? 'remove' : 'add'}/${video._id}/${p._id}`);
      toast.ok(has ? `Removed from ${p.name}` : `Saved to ${p.name}`);
      refresh(p._id);
    } catch (e) { toast.error(errMsg(e)); } finally { setBusyId(null); }
  };

  const create = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      // The backend requires a description, so the name doubles as one when you skip it.
      const p = await post('/playlists', { name: name.trim(), description: name.trim() });
      await patch(`/playlists/add/${video._id}/${p._id}`);
      toast.ok(`Saved to ${p.name}`); setName(''); refresh();
    } catch (err) { toast.error(errMsg(err)); } finally { setCreating(false); }
  };

  return (
    <Sheet open={open} onClose={onClose} title="Save to playlist"
      footer={
        <form onSubmit={create} className="flex gap-2">
          <input className="field" placeholder="New playlist name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} aria-label="New playlist name" />
          <button className="btn btn-primary shrink-0" disabled={creating || !name.trim()}>{creating ? <Spinner size={16} /> : <><Plus size={17} />Create</>}</button>
        </form>
      }>
      {q.isLoading ? <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-14 w-full rounded-xl" />)}</div>
        : (q.data || []).length === 0 ? <p className="py-6 text-center text-sm text-mute">You have no playlists yet. Name one below to save this video.</p>
          : (
            <ul className="space-y-1.5">
              {q.data.map((p) => {
                const has = p.videos?.some((v) => v._id === video._id);
                return (
                  <li key={p._id}>
                    <button onClick={() => toggle(p)} disabled={busyId === p._id} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-raised">
                      <span className={cx('grid h-6 w-6 shrink-0 place-items-center rounded-md border-2', has ? 'border-beam bg-beam text-on-beam' : 'border-line')}>
                        {busyId === p._id ? <Spinner size={13} /> : has && <Check size={15} strokeWidth={3} />}
                      </span>
                      <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{p.name}</span><span className="text-xs text-mute">{p.totalVideos ?? p.videos?.length ?? 0} videos</span></span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
    </Sheet>
  );
}
