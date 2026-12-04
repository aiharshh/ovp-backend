import { useEffect, useState } from 'react';
import { api, unwrap, toList, errMsg } from '../lib/api';
import { useAuth } from '../lib/auth';
import { VideoGrid, Spinner, Empty, ErrorBox, Tabs } from '../components/ui';

export default function Library() {
  const { user } = useAuth();
  const [tab, setTab] = useState('History');
  const [items, setItems] = useState(null);
  const [name, setName] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    setItems(null); setErr('');
    const url = tab === 'History' ? '/users/history' : tab === 'Liked' ? '/likes/videos' : `/playlists/user/${user._id}`;
    api.get(url).then((r) => setItems(toList(unwrap(r)))).catch((e) => { setErr(errMsg(e)); setItems([]); });
  }, [tab, user]);

  const create = async (e) => {
    e.preventDefault();
    try {
      const p = unwrap(await api.post('/playlists', { name, description: name }));
      setItems([p, ...items]); setName('');
    } catch (x) { setErr(errMsg(x)); }
  };
  const del = async (id) => {
    try { await api.delete(`/playlists/${id}`); setItems(items.filter((p) => p._id !== id)); } catch (x) { setErr(errMsg(x)); }
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-extrabold">Library</h1>
      <Tabs tabs={['History', 'Liked', 'Playlists']} value={tab} onChange={setTab} />
      <ErrorBox msg={err} />
      {tab === 'Playlists' && (
        <form onSubmit={create} className="flex max-w-md gap-3">
          <input className="input" placeholder="New playlist name" value={name} onChange={(e) => setName(e.target.value)} required />
          <button className="btn btn-grad">Create</button>
        </form>
      )}
      {!items ? <Spinner /> : items.length === 0 ? <Empty title={`No ${tab.toLowerCase()} yet`} /> : tab === 'Playlists' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((p) => (
            <div key={p._id} className="card">
              <p className="font-display text-lg font-bold">{p.name}</p>
              <p className="mt-1 text-sm text-mist/60">{p.videos?.length ?? 0} videos</p>
              <button onClick={() => del(p._id)} className="mt-3 text-sm text-flare hover:underline">Delete</button>
            </div>
          ))}
        </div>
      ) : <VideoGrid items={items} />}
    </div>
  );
}
