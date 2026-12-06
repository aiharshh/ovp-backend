import { useEffect, useState } from 'react';
import { Link, NavLink, useParams } from 'react-router-dom';
import { Hash, Film, MessageCircle, ListVideo, Info, Send } from 'lucide-react';
import { get, send, bust, toList, hasNext, errMsg, fmtNum } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { usePaged } from '../lib/hooks';
import { Avatar, Skeleton, ErrorNote, Empty, VideoSkeletons } from '../components/ui';
import { VideoGrid } from '../components/VideoCard';
import PlaylistCard from '../components/PlaylistCard';
import { TweetMessage } from './Home';

const tabs = [['videos', 'videos', Film], ['community', 'community', MessageCircle], ['playlists', 'playlists', ListVideo], ['about', 'about', Info]];

function Videos({ id, mine }) {
  const f = usePaged(async (p) => { const d = await get('/videos', { userId: id, page: p, limit: 12 }, 45000); return { items: toList(d), next: hasNext(d) }; }, [id]);
  if (f.loading && !f.items.length) return <VideoSkeletons n={6} />;
  return (
    <>
      <ErrorNote msg={f.error && errMsg(f.error)} />
      {f.items.length ? <VideoGrid items={f.items} cols="sm:grid-cols-2 xl:grid-cols-3" /> : !f.error && <Empty icon={Film} title="No videos yet" hint={mine ? 'Upload one and it lands here.' : 'This creator hasn’t posted a video.'}>{mine && <Link to="/upload" className="btn btn-brand">Upload</Link>}</Empty>}
      {f.next && <div className="mt-8 text-center"><button className="btn btn-soft" disabled={f.loading} onClick={f.more}>Load more</button></div>}
    </>
  );
}

function Community({ chan, mine }) {
  const { user } = useAuth();
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [text, setText] = useState('');
  useEffect(() => { setItems(null); get(`/tweets/user/${chan._id}`, null, 20000).then((d) => setItems(toList(d))).catch((e) => { toast(errMsg(e), 'err'); setItems([]); }); }, [chan._id]); // eslint-disable-line
  const post = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    try { const t = await send('post', '/tweets', { content: text.trim() }); bust('/tweets'); bust('/feed'); setItems((x) => [{ ...t, owner: user, likesCount: 0 }, ...(x || [])]); setText(''); }
    catch (e2) { toast(errMsg(e2), 'err'); }
  };
  const del = async (id) => { try { await send('delete', `/tweets/${id}`); bust('/tweets'); bust('/feed'); setItems((x) => x.filter((t) => t._id !== id)); } catch (e) { toast(errMsg(e), 'err'); } };
  return (
    <div className="max-w-2xl">
      {mine && (
        <form onSubmit={post} className="card mb-4 flex items-end gap-3 p-3">
          <textarea className="input !border-0 !ring-0" rows={2} placeholder={`Message #community`} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} />
          <button className="btn btn-brand" disabled={!text.trim()} aria-label="Post"><Send size={16} /></button>
        </form>
      )}
      {!items ? <Skeleton className="h-24" /> : items.length === 0 ? <Empty icon={MessageCircle} title="Quiet in here" hint={mine ? 'Share a short update with your community.' : 'No community posts yet.'} /> : (
        <div className="card p-2">
          {items.map((t) => (
            <div key={t._id} className="group relative">
              <TweetMessage t={{ ...t, owner: t.owner?.username ? t.owner : chan }} />
              {mine && <button onClick={() => del(t._id)} className="absolute right-4 top-3 text-xs font-semibold text-mute opacity-0 hover:text-flare group-hover:opacity-100">Delete</button>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Playlists({ id }) {
  const [items, setItems] = useState(null);
  useEffect(() => { setItems(null); get(`/playlists/user/${id}`, null, 30000).then((d) => setItems(toList(d))).catch(() => setItems([])); }, [id]);
  if (!items) return <VideoSkeletons n={3} />;
  return items.length ? <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">{items.map((p) => <PlaylistCard key={p._id} p={p} />)}</div> : <Empty icon={ListVideo} title="No playlists" />;
}

export default function Channel() {
  const { username, tab = 'videos' } = useParams();
  const { user, ready, reloadSubs } = useAuth();
  const toast = useToast();
  const [chan, setChan] = useState(null);
  const [err, setErr] = useState('');
  const [subbed, setSubbed] = useState(false);

  useEffect(() => {
    if (!ready || !user) return;
    setChan(null); setErr('');
    get(`/users/c/${username}`, null, 30000).then((c) => { setChan(c); setSubbed(!!c.isSubscribed); }).catch((e) => setErr(errMsg(e)));
  }, [username, user, ready]);

  if (ready && !user) return (
    <div className="mx-auto mt-20 max-w-sm text-center">
      <p className="font-display text-3xl font-extrabold">Log in to visit channels</p>
      <p className="mt-2 text-mute">Channel pages are for members right now.</p>
      <Link to="/login" className="btn btn-brand mt-6">Log in</Link>
    </div>
  );
  if (err) return <div className="mx-auto max-w-xl p-8"><ErrorNote msg={err} /></div>;
  if (!chan) return <div className="space-y-4 p-8"><Skeleton className="h-40 max-w-md" /><Skeleton className="h-8 max-w-xs" /></div>;

  const mine = user?._id === chan._id;
  const toggleSub = async () => {
    const was = subbed; setSubbed(!was);
    setChan((c) => ({ ...c, subscribersCount: (c.subscribersCount || 0) + (was ? -1 : 1) }));
    try { await send('post', `/subscriptions/c/${chan._id}`); bust('/users/c/'); await reloadSubs(); toast(was ? 'Unsubscribed' : 'Subscribed'); }
    catch (e) { setSubbed(was); toast(errMsg(e), 'err'); }
  };

  return (
    <div className="flex min-h-full flex-col md:flex-row">
      <aside className="shrink-0 border-b border-line bg-surface/40 md:sticky md:top-0 md:max-h-[calc(100vh-65px)] md:w-64 md:self-start md:overflow-y-auto md:border-b-0 md:border-r">
        <div className="h-28 overflow-hidden bg-brand">{chan.coverImage && <img src={chan.coverImage} alt="" className="h-full w-full object-cover" />}</div>
        <div className="px-4 pb-4">
          <Avatar src={chan.avatar} name={chan.fullName} size={72} className="-mt-9 ring-4 ring-paper" />
          <h1 className="mt-2 font-display text-xl font-extrabold leading-tight">{chan.fullName}</h1>
          <p className="text-sm text-mute">@{chan.username}</p>
          <p className="mt-2 text-sm"><b>{fmtNum(chan.subscribersCount)}</b> <span className="text-mute">subscribers</span></p>
          {!mine ? <button onClick={toggleSub} className={`btn btn-sm mt-3 w-full ${subbed ? 'btn-soft' : 'btn-brand'}`}>{subbed ? 'Subscribed' : 'Subscribe'}</button>
            : <Link to="/settings" className="btn btn-soft btn-sm mt-3 w-full">Edit profile</Link>}
          <p className="px-1 pb-1 pt-5 text-xs font-bold text-mute">Channels</p>
          <nav className="flex gap-1 overflow-x-auto md:flex-col">
            {tabs.map(([k, label, I]) => (
              <NavLink key={k} to={`/c/${chan.username}/${k}`} className={() => `navlink shrink-0 ${tab === k ? 'navlink-active' : ''}`}><Hash size={16} className="text-mute" /><I size={16} />{label}</NavLink>
            ))}
          </nav>
        </div>
      </aside>
      <div className="min-w-0 flex-1 p-4 md:p-8">
        <h2 className="mb-5 flex items-center gap-2 font-display text-2xl font-extrabold"><Hash className="text-mute" size={22} />{tab}</h2>
        {tab === 'videos' && <Videos id={chan._id} mine={mine} />}
        {tab === 'community' && <Community chan={chan} mine={mine} />}
        {tab === 'playlists' && <Playlists id={chan._id} />}
        {tab === 'about' && (
          <div className="card max-w-lg space-y-2 p-5 text-sm">
            <p><b>{chan.fullName}</b> joined {new Date(chan.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}</p>
            <p>{fmtNum(chan.subscribersCount)} subscribers · following {fmtNum(chan.channelsSubscribedToCount)} channels</p>
          </div>
        )}
      </div>
    </div>
  );
}
