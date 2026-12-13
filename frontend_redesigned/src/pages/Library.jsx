import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { History, LayoutDashboard, ListVideo, Plus, Settings, ThumbsUp } from 'lucide-react';
import VideoCard from '../components/VideoCard';
import { PlaylistCard } from './Channel';
import { GRID } from '../components/FeedBlocks';
import { Avatar, Empty, ErrorState, Field, Sheet, Spinner, Tabs, VideoSkeleton } from '../components/ui';
import { useAuth } from '../lib/auth';
import { useHistory, useLiked, usePlaylists } from '../lib/queries';
import { errMsg, post } from '../lib/api';
import { useToast } from '../lib/toast';
import { useTitle } from '../lib/hooks';

function VideoList({ q, icon, title, text }) {
  if (q.isLoading) return <div className={GRID}>{Array.from({ length: 4 }, (_, i) => <VideoSkeleton key={i} />)}</div>;
  if (q.isError) return <ErrorState error={q.error} onRetry={q.refetch} />;
  if (!q.data?.length) return <Empty icon={icon} title={title} text={text} action={<Link to="/" className="btn btn-quiet">Browse videos</Link>} />;
  return <div className={GRID}>{q.data.map((v) => <VideoCard key={v._id} video={v} />)}</div>;
}

function NewPlaylist({ open, onClose }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await post('/playlists', { name: name.trim(), description: desc.trim() || name.trim() });
      toast.ok('Playlist created'); setName(''); setDesc(''); onClose();
      qc.invalidateQueries({ queryKey: ['playlists'] });
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };
  return (
    <Sheet open={open} onClose={onClose} title="New playlist"
      footer={<div className="flex justify-end gap-2"><button className="btn btn-quiet" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={submit} disabled={busy || !name.trim()}>{busy ? <Spinner /> : 'Create'}</button></div>}>
      <form onSubmit={submit} className="space-y-4 pb-2">
        <Field label="Name"><input className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoFocus /></Field>
        <Field label="Description" hint="Optional"><textarea className="field min-h-[80px]" value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={200} /></Field>
      </form>
    </Sheet>
  );
}

export default function Library() {
  useTitle('Library');
  const { user } = useAuth();
  const { tab = 'history' } = useParams();
  const [creating, setCreating] = useState(false);
  const history = useHistory();
  const liked = useLiked();
  const lists = usePlaylists(user._id);
  const current = ['history', 'liked', 'playlists'].includes(tab) ? tab : 'history';

  return (
    <div className="page">
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <Link to={`/c/${user.username}`}><Avatar src={user.avatar} name={user.fullName} size={64} /></Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-title text-3xl">{user.fullName}</h1>
          <Link to={`/c/${user.username}`} className="text-sm text-mute hover:text-ink">@{user.username}, view channel</Link>
        </div>
        <div className="flex gap-2"><Link to="/studio" className="btn btn-quiet btn-sm"><LayoutDashboard size={16} />Studio</Link><Link to="/settings" className="btn btn-quiet btn-sm"><Settings size={16} />Settings</Link></div>
      </div>

      <Tabs value={current} to={(k) => `/library/${k}`} items={[
        { key: 'history', label: 'History', count: history.data?.length },
        { key: 'liked', label: 'Liked', count: liked.data?.length },
        { key: 'playlists', label: 'Playlists', count: lists.data?.length },
      ]} />

      <div className="py-6">
        {current === 'history' && <VideoList q={history} icon={History} title="No watch history" text="Videos you watch will be listed here, newest first." />}
        {current === 'liked' && <VideoList q={liked} icon={ThumbsUp} title="No liked videos" text="Tap the heart on a video to keep it here." />}
        {current === 'playlists' && (
          <>
            <div className="mb-5"><button className="btn btn-primary" onClick={() => setCreating(true)}><Plus size={18} />New playlist</button></div>
            {lists.isLoading ? <div className={GRID}>{Array.from({ length: 3 }, (_, i) => <VideoSkeleton key={i} />)}</div>
              : lists.isError ? <ErrorState error={lists.error} onRetry={lists.refetch} />
                : !lists.data?.length ? <Empty icon={ListVideo} title="No playlists yet" text="Group videos you want to keep together." />
                  : <div className={GRID}>{lists.data.map((p) => <PlaylistCard key={p._id} p={p} />)}</div>}
          </>
        )}
      </div>
      <NewPlaylist open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}
