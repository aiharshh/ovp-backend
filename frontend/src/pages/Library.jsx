import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Clock, ThumbsUp, ListVideo, Plus } from 'lucide-react';
import { get, send, bust, toList, asVideo, idOf, errMsg } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { Tabs, VideoSkeletons, Empty, ErrorNote, Modal, Field } from '../components/ui';
import { VideoGrid } from '../components/VideoCard';
import PlaylistCard from '../components/PlaylistCard';

export default function Library() {
  const { tab = 'history' } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [err, setErr] = useState('');
  const [modal, setModal] = useState(false);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');

  useEffect(() => {
    setItems(null); setErr('');
    const req = tab === 'history' ? get('/users/history', null, 20000).then((d) => toList(d).slice().reverse())
      : tab === 'liked' ? get('/likes/videos', null, 20000).then((d) => { const seen = new Set(); return toList(d).map(asVideo).filter((v) => v?.title && !seen.has(idOf(v)) && seen.add(idOf(v))); })
      : get(`/playlists/user/${user._id}`, null, 20000).then(toList);
    req.then(setItems).catch((e) => { setErr(errMsg(e)); setItems([]); });
  }, [tab, user]);

  const create = async (e) => {
    e.preventDefault();
    try { const p = await send('post', '/playlists', { name: name.trim(), description: desc.trim() || name.trim() }); bust('/playlists'); setItems((x) => [{ ...p, videos: [] }, ...x]); setModal(false); setName(''); setDesc(''); toast('Playlist created'); }
    catch (x) { toast(errMsg(x), 'err'); }
  };
  const meta = { history: [Clock, 'Nothing watched yet', 'Videos you open show up here.'], liked: [ThumbsUp, 'No liked videos', 'Tap the heart on a video to keep it here.'], playlists: [ListVideo, 'No playlists yet', 'Group videos you want to come back to.'] }[tab];

  return (
    <div className="mx-auto max-w-[1500px] space-y-6 p-4 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-extrabold">Library</h1>
        <div className="flex items-center gap-3">
          <Tabs tabs={[['history', 'History'], ['liked', 'Liked'], ['playlists', 'Playlists']]} value={tab} onChange={(t) => nav(`/library/${t}`)} />
          {tab === 'playlists' && <button className="btn btn-brand btn-sm" onClick={() => setModal(true)}><Plus size={15} />New</button>}
        </div>
      </div>
      <ErrorNote msg={err} />
      {!items ? <VideoSkeletons n={6} /> : items.length === 0 ? <Empty icon={meta[0]} title={meta[1]} hint={meta[2]} />
        : tab === 'playlists' ? <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">{items.map((p) => <PlaylistCard key={p._id} p={p} />)}</div>
        : <VideoGrid items={items} cols="sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" />}
      <Modal open={modal} onClose={() => setModal(false)} title="New playlist">
        <form onSubmit={create} className="space-y-4">
          <Field label="Name"><input className="input" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} /></Field>
          <Field label="Description"><input className="input" value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={200} /></Field>
          <button className="btn btn-brand w-full">Create</button>
        </form>
      </Modal>
    </div>
  );
}
