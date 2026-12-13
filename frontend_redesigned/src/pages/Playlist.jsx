import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ListVideo, Pencil, Play, Trash2, X } from 'lucide-react';
import VideoCard from '../components/VideoCard';
import { ActionMenu, Avatar, Confirm, ErrorState, Field, Sheet, Skeleton, Spinner, VideoSkeleton } from '../components/ui';
import { useAuth } from '../lib/auth';
import { usePlaylist } from '../lib/queries';
import { del, errMsg, patch } from '../lib/api';
import { useToast } from '../lib/toast';
import { useTitle } from '../lib/hooks';

export default function Playlist() {
  const { id } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const q = usePlaylist(id);
  const pl = q.data;
  useTitle(pl?.name);
  const [edit, setEdit] = useState(false);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const mine = user && pl?.owner?._id === user._id;
  const videos = pl?.videos || [];

  const refresh = () => { qc.invalidateQueries({ queryKey: ['playlist', id] }); qc.invalidateQueries({ queryKey: ['playlists'] }); };

  const save = async () => {
    if (!name.trim()) return;
    setBusy(true);
    try { await patch(`/playlists/${id}`, { name: name.trim(), description: desc.trim() || name.trim() }); toast.ok('Playlist updated'); setEdit(false); refresh(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const remove = async () => {
    setBusy(true);
    try { await del(`/playlists/${id}`); toast.ok('Playlist deleted'); qc.invalidateQueries({ queryKey: ['playlists'] }); nav('/library/playlists', { replace: true }); }
    catch (e) { toast.error(errMsg(e)); setBusy(false); }
  };
  const removeVideo = async (v) => {
    try { await patch(`/playlists/remove/${v._id}/${id}`); toast.ok('Removed from playlist'); refresh(); } catch (e) { toast.error(errMsg(e)); }
  };

  if (q.isError) return <div className="page"><ErrorState error={q.error} onRetry={q.refetch} title="Could not open this playlist" /></div>;

  return (
    <div className="page grid gap-8 lg:grid-cols-[340px_minmax(0,1fr)]">
      <header className="lg:sticky lg:top-20 lg:self-start">
        <div className="overflow-hidden rounded-3xl bg-raised">
          <div className="relative aspect-video">
            {videos[0]?.thumbnail ? <img src={videos[0].thumbnail} alt="" className="h-full w-full object-cover" /> : <span className="grid h-full place-items-center text-mute"><ListVideo size={40} /></span>}
          </div>
        </div>
        {!pl ? <div className="mt-4 space-y-2"><Skeleton className="h-8 w-2/3" /><Skeleton className="h-4 w-full" /></div> : (
          <>
            <div className="mt-4 flex items-start gap-2">
              <h1 className="min-w-0 flex-1 font-title text-3xl leading-tight">{pl.name}</h1>
              {mine && <ActionMenu items={[
                { label: 'Edit details', icon: Pencil, onClick: () => { setName(pl.name); setDesc(pl.description === pl.name ? '' : pl.description); setEdit(true); } },
                { label: 'Delete playlist', icon: Trash2, danger: true, onClick: () => setConfirm(true) },
              ]} />}
            </div>
            <Link to={`/c/${pl.owner?.username}`} className="mt-2 flex items-center gap-2 text-sm font-semibold"><Avatar src={pl.owner?.avatar} name={pl.owner?.fullName} size={24} />{pl.owner?.fullName}</Link>
            <p className="mt-1 text-sm text-mute">{videos.length} {videos.length === 1 ? 'video' : 'videos'}</p>
            {pl.description && pl.description !== pl.name && <p className="mt-3 text-sm">{pl.description}</p>}
            {videos[0] && <Link to={`/watch/${videos[0]._id}?list=${id}`} className="btn btn-primary mt-5 w-full"><Play size={17} className="fill-current" />Play all</Link>}
          </>
        )}
      </header>

      <section aria-label="Videos in this playlist" className="space-y-4">
        {q.isLoading ? Array.from({ length: 4 }, (_, i) => <VideoSkeleton key={i} row />)
          : videos.length === 0 ? <p className="py-10 text-center text-mute">This playlist is empty. Use "Save" on any video to add it.</p>
            : videos.map((v, i) => (
              <div key={v._id} className="flex items-start gap-3">
                <span className="w-5 shrink-0 pt-1 text-center text-sm text-mute">{i + 1}</span>
                <VideoCard video={v} row listId={id} menu={false} className="min-w-0 flex-1" />
                {mine && <button className="icon-btn h-9 w-9 shrink-0" onClick={() => removeVideo(v)} aria-label={`Remove ${v.title}`}><X size={18} /></button>}
              </div>
            ))}
      </section>

      <Sheet open={edit} onClose={() => setEdit(false)} title="Edit playlist"
        footer={<div className="flex justify-end gap-2"><button className="btn btn-quiet" onClick={() => setEdit(false)}>Cancel</button><button className="btn btn-primary" onClick={save} disabled={busy || !name.trim()}>{busy ? <Spinner /> : 'Save'}</button></div>}>
        <div className="space-y-4 pb-2">
          <Field label="Name"><input className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} /></Field>
          <Field label="Description"><textarea className="field min-h-[80px]" value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={200} /></Field>
        </div>
      </Sheet>
      <Confirm open={confirm} onClose={() => setConfirm(false)} onConfirm={remove} busy={busy} title="Delete this playlist?" text="The videos stay on TwiTube. Only the playlist is removed." />
    </div>
  );
}
