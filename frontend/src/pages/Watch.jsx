import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Share2, ListPlus, Trash2, Check, Plus, Send } from 'lucide-react';
import { get, send, bust, toList, hasNext, ownerOf, idOf, errMsg, fmtViews, fmtNum, timeAgo } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { useRequireAuth } from '../lib/hooks';
import { Avatar, Skeleton, ErrorNote, Empty } from '../components/ui';
import VideoCard from '../components/VideoCard';
import Message from '../components/Message';
import Like from '../components/Like';

function SaveMenu({ videoId }) {
  const { user } = useAuth();
  const toast = useToast();
  const need = useRequireAuth();
  const [open, setOpen] = useState(false);
  const [lists, setLists] = useState(null);
  const [name, setName] = useState('');

  const openMenu = async () => {
    if (!need()) return;
    setOpen(true);
    try { setLists(toList(await get(`/playlists/user/${user._id}`, null, 5000))); } catch (e) { toast(errMsg(e), 'err'); setOpen(false); }
  };
  const has = (p) => p.videos?.some((x) => (x._id || x) === videoId);
  const toggle = async (p) => {
    const was = has(p);
    try {
      await send('patch', `/playlists/${was ? 'remove' : 'add'}/${videoId}/${p._id}`);
      bust('/playlists');
      setLists((ls) => ls.map((x) => (x._id === p._id ? { ...x, videos: was ? x.videos.filter((v) => (v._id || v) !== videoId) : [...(x.videos || []), { _id: videoId }] } : x)));
      toast(was ? 'Removed from playlist' : 'Saved to playlist');
    } catch (e) { toast(errMsg(e), 'err'); }
  };
  const create = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      const p = await send('post', '/playlists', { name: name.trim(), description: name.trim() });
      await send('patch', `/playlists/add/${videoId}/${p._id}`);
      bust('/playlists'); setLists((ls) => [{ ...p, videos: [{ _id: videoId }] }, ...(ls || [])]); setName(''); toast('Playlist created');
    } catch (e2) { toast(errMsg(e2), 'err'); }
  };
  return (
    <div className="relative">
      <button onClick={openMenu} className="btn btn-soft btn-sm"><ListPlus size={16} />Save</button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="card absolute right-0 top-11 z-50 w-72 animate-rise p-3">
            <p className="px-2 pb-2 font-display font-bold">Save to playlist</p>
            <div className="max-h-52 overflow-y-auto">
              {!lists ? <Skeleton className="h-10" /> : lists.length === 0 ? <p className="px-2 pb-2 text-sm text-mute">No playlists yet.</p> : lists.map((p) => (
                <button key={p._id} onClick={() => toggle(p)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-sm font-semibold hover:bg-raised">
                  <span className={`grid h-5 w-5 place-items-center rounded-md border ${has(p) ? 'border-transparent bg-brand text-white' : 'border-line'}`}>{has(p) && <Check size={13} />}</span>
                  <span className="truncate">{p.name}</span>
                </button>
              ))}
            </div>
            <form onSubmit={create} className="mt-2 flex gap-2 border-t border-line pt-3">
              <input className="input !rounded-xl !py-2" placeholder="New playlist" value={name} onChange={(e) => setName(e.target.value)} />
              <button className="btn btn-brand btn-sm" aria-label="Create playlist"><Plus size={16} /></button>
            </form>
          </div>
        </>
      )}
    </div>
  );
}

export default function Watch() {
  const { id } = useParams();
  const { user, reloadSubs } = useAuth();
  const toast = useToast();
  const need = useRequireAuth();
  const [v, setV] = useState(null);
  const [err, setErr] = useState('');
  const [chan, setChan] = useState(null);
  const [subbed, setSubbed] = useState(false);
  const [comments, setComments] = useState([]);
  const [cp, setCp] = useState({ page: 1, next: false });
  const [text, setText] = useState('');
  const [up, setUp] = useState([]);

  useEffect(() => {
    setV(null); setErr(''); setChan(null); setComments([]); setText('');
    get(`/videos/${id}`, null, 20000).then((d) => { setV(d); document.title = `${d.title} · TwiTube`; }).catch((e) => setErr(errMsg(e)));
    get(`/comments/${id}`, { page: 1, limit: 20 }, 15000).then((d) => { setComments(toList(d)); setCp({ page: 1, next: hasNext(d) }); }).catch(() => {});
    return () => { document.title = 'TwiTube'; };
  }, [id]);
  useEffect(() => { get('/videos', { page: 1, limit: 9, sortBy: 'views', sortType: 'desc' }, 60000).then((d) => setUp(toList(d))).catch(() => {}); }, []);

  const o = ownerOf(v);
  // The video endpoint doesn't say if you're subscribed, so ask the channel endpoint (needs login).
  useEffect(() => {
    if (!user || !o.username) return;
    get(`/users/c/${o.username}`, null, 30000).then((c) => { setChan(c); setSubbed(!!c.isSubscribed); }).catch(() => {});
  }, [user, o.username]);

  if (err) return <div className="mx-auto max-w-xl p-8"><ErrorNote msg={err} /></div>;
  if (!v) return <div className="mx-auto max-w-[1400px] space-y-4 p-4 md:p-8"><Skeleton className="aspect-video max-w-5xl" /><Skeleton className="h-8 max-w-xl" /></div>;

  const mine = user?._id === o._id;
  const toggleSub = async () => {
    if (!need()) return;
    const was = subbed; setSubbed(!was);
    setChan((c) => c && { ...c, subscribersCount: (c.subscribersCount || 0) + (was ? -1 : 1) });
    try { await send('post', `/subscriptions/c/${o._id}`); bust('/users/c/'); await reloadSubs(); toast(was ? 'Unsubscribed' : `Subscribed to ${o.fullName || o.username}`); }
    catch (e) { setSubbed(was); toast(errMsg(e), 'err'); }
  };
  const addComment = async (e) => {
    e.preventDefault();
    if (!need() || !text.trim()) return;
    try {
      const c = await send('post', `/comments/${id}`, { content: text.trim() });
      bust('/comments'); setComments((x) => [{ ...c, owner: user, likesCount: 0 }, ...x]); setText('');
    } catch (e2) { toast(errMsg(e2), 'err'); }
  };
  const del = async (cid) => {
    try { await send('delete', `/comments/c/${cid}`); bust('/comments'); setComments((x) => x.filter((c) => c._id !== cid)); } catch (e) { toast(errMsg(e), 'err'); }
  };
  const moreComments = async () => {
    try { const d = await get(`/comments/${id}`, { page: cp.page + 1, limit: 20 }, 15000); setComments((x) => [...x, ...toList(d)]); setCp({ page: cp.page + 1, next: hasNext(d) }); } catch (e) { toast(errMsg(e), 'err'); }
  };

  return (
    <div className="mx-auto grid max-w-[1500px] gap-8 p-4 md:p-8 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-5">
        <div className="relative isolate">
          <img src={v.thumbnail} alt="" aria-hidden className="absolute inset-0 -z-10 h-full w-full scale-[1.04] rounded-3xl object-cover opacity-60 blur-3xl" />
          <video key={id} src={v.videoFile} poster={v.thumbnail} controls playsInline className="aspect-video w-full rounded-3xl bg-black shadow-lift" />
        </div>
        <h1 className="font-display text-2xl font-extrabold leading-tight md:text-3xl">{v.title}</h1>
        <div className="flex flex-wrap items-center gap-3">
          <Link to={`/c/${o.username}`} className="flex items-center gap-3">
            <Avatar src={o.avatar} name={o.fullName} size={46} />
            <div><p className="font-bold leading-tight">{o.fullName || o.username}</p>{chan && <p className="text-xs text-mute">{fmtNum(chan.subscribersCount)} subscribers</p>}</div>
          </Link>
          {!mine && <button onClick={toggleSub} className={`btn btn-sm ${subbed ? 'btn-soft' : 'btn-ink'}`}>{subbed ? 'Subscribed' : 'Subscribe'}</button>}
          <div className="ml-auto flex items-center gap-2">
            <Like big kind="v" id={id} liked={v.isLiked} count={v.likesCount || 0} />
            <SaveMenu videoId={idOf(v)} />
            <button className="btn btn-soft btn-sm" onClick={() => { navigator.clipboard?.writeText(location.href); toast('Link copied'); }}><Share2 size={16} />Share</button>
          </div>
        </div>
        <div className="card p-4 text-sm"><p className="font-bold">{fmtViews(v.views)} · {timeAgo(v.createdAt)}</p><p className="mt-2 whitespace-pre-wrap text-mute">{v.description}</p></div>

        <section>
          <h2 className="mb-3 font-display text-xl font-bold">{comments.length}{cp.next ? '+' : ''} comments</h2>
          <form onSubmit={addComment} className="mb-4 flex items-center gap-3">
            <Avatar src={user?.avatar} name={user?.fullName || '?'} size={40} />
            <input className="input !rounded-full" placeholder={user ? 'Add a comment' : 'Log in to join the conversation'} value={text} onChange={(e) => setText(e.target.value)} onFocus={() => !user && need()} maxLength={1000} />
            <button className="btn btn-brand" disabled={!text.trim()} aria-label="Send comment"><Send size={16} /></button>
          </form>
          {comments.length === 0 && <Empty title="No comments yet" hint="Start the conversation." />}
          {comments.map((c) => (
            <Message key={c._id} owner={ownerOf(c)} time={c.createdAt}
              actions={<><Like kind="c" id={c._id} count={c.likesCount || 0} />{(ownerOf(c)._id === user?._id) && <button onClick={() => del(c._id)} className="flex items-center gap-1 text-xs text-mute opacity-0 hover:text-flare group-hover:opacity-100"><Trash2 size={13} />Delete</button>}</>}>
              {c.content}
            </Message>
          ))}
          {cp.next && <div className="mt-3 text-center"><button className="btn btn-soft btn-sm" onClick={moreComments}>Load more comments</button></div>}
        </section>
      </div>
      <aside className="space-y-4">
        <h2 className="font-display text-lg font-bold">Up next</h2>
        {up.filter((x) => x._id !== id).slice(0, 8).map((x) => <VideoCard compact key={x._id} item={x} />)}
      </aside>
    </div>
  );
}
