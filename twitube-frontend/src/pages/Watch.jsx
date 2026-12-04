import { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { api, unwrap, toList, errMsg, ownerOf, idOf, fmtViews, timeAgo } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Avatar, Spinner, ErrorBox, Empty } from '../components/ui';

export default function Watch() {
  const { id } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const [v, setV] = useState(null);
  const [liked, setLiked] = useState(false);
  const [likes, setLikes] = useState(0);
  const [subbed, setSubbed] = useState(false);
  const [comments, setComments] = useState([]);
  const [text, setText] = useState('');
  const [playlists, setPlaylists] = useState([]);
  const [err, setErr] = useState('');

  const needLogin = () => { if (!user) { nav('/login'); return true; } };

  useEffect(() => {
    setV(null); setErr('');
    (async () => {
      try {
        const d = unwrap(await api.get(`/videos/${id}`));
        setV(d); setLiked(!!d.isLiked); setLikes(d.likesCount ?? d.likes ?? 0);
        const o = ownerOf(d); setSubbed(!!(o.isSubscribed ?? d.isSubscribed));
      } catch (e) { setErr(errMsg(e)); }
      try { setComments(toList(unwrap(await api.get(`/comments/${id}`, { params: { page: 1, limit: 30 } })))); } catch {}
    })();
  }, [id]);

  useEffect(() => {
    if (!user) return;
    api.get(`/playlists/user/${user._id}`).then((r) => setPlaylists(toList(unwrap(r)))).catch(() => {});
  }, [user]);

  if (err) return <ErrorBox msg={err} />;
  if (!v) return <Spinner />;
  const o = ownerOf(v);
  const ownerId = idOf(o) || v.owner;

  const toggleLike = async () => {
    if (needLogin()) return;
    try { await api.post(`/likes/toggle/v/${id}`); setLiked(!liked); setLikes(likes + (liked ? -1 : 1)); } catch (e) { setErr(errMsg(e)); }
  };
  const toggleSub = async () => {
    if (needLogin()) return;
    try { await api.post(`/subscriptions/c/${ownerId}`); setSubbed(!subbed); } catch (e) { setErr(errMsg(e)); }
  };
  const addComment = async (e) => {
    e.preventDefault();
    if (needLogin() || !text.trim()) return;
    try {
      const c = unwrap(await api.post(`/comments/${id}`, { content: text }));
      setComments([{ ...c, owner: c?.owner?.username ? c.owner : user }, ...comments]); setText('');
    } catch (e2) { setErr(errMsg(e2)); }
  };
  const delComment = async (cid) => {
    try { await api.delete(`/comments/c/${cid}`); setComments(comments.filter((c) => c._id !== cid)); } catch (e2) { setErr(errMsg(e2)); }
  };
  const likeComment = (cid) => api.post(`/likes/toggle/c/${cid}`).catch((e2) => setErr(errMsg(e2)));
  const addToPlaylist = async (pid) => {
    if (!pid) return;
    try { await api.patch(`/playlists/add/${id}/${pid}`); alert('Added to playlist'); } catch (e2) { setErr(errMsg(e2)); }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <video src={v.videoFile} poster={v.thumbnail} controls className="aspect-video w-full rounded-2xl bg-black" />
      <h1 className="font-display text-2xl font-bold md:text-3xl">{v.title}</h1>
      <ErrorBox msg={err} />
      <div className="flex flex-wrap items-center gap-3">
        <Link to={`/c/${o.username}`} className="flex items-center gap-3">
          <Avatar src={o.avatar} name={o.fullName || o.username} size={44} />
          <div><p className="font-semibold">{o.fullName || o.username}</p>
            {o.subscribersCount != null && <p className="text-xs text-mist/50">{o.subscribersCount} subscribers</p>}</div>
        </Link>
        {user?._id !== ownerId && (
          <button onClick={toggleSub} className={`btn ${subbed ? 'btn-ghost' : 'btn-on'}`}>{subbed ? 'Subscribed' : 'Subscribe'}</button>
        )}
        <div className="ml-auto flex items-center gap-2">
          <button onClick={toggleLike} aria-pressed={liked} className={`btn ${liked ? 'btn-grad' : 'btn-ghost'}`}>♥ {likes}</button>
          {user && playlists.length > 0 && (
            <select className="input !w-auto !rounded-full !py-2.5" defaultValue="" onChange={(e) => addToPlaylist(e.target.value)} aria-label="Save to playlist">
              <option value="" disabled>Save to playlist</option>
              {playlists.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
            </select>
          )}
        </div>
      </div>
      <div className="card text-sm">
        <p className="font-semibold">{fmtViews(v.views)} · {timeAgo(v.createdAt)}</p>
        <p className="mt-2 whitespace-pre-wrap text-mist/80">{v.description}</p>
      </div>

      <section>
        <h2 className="mb-4 font-display text-xl font-bold">{comments.length} comments</h2>
        <form onSubmit={addComment} className="mb-6 flex gap-3">
          <input className="input" placeholder={user ? 'Add a comment' : 'Log in to comment'} value={text} onChange={(e) => setText(e.target.value)} />
          <button className="btn btn-grad" disabled={!text.trim()}>Comment</button>
        </form>
        {comments.length === 0 && <Empty title="No comments yet" hint="Start the conversation." />}
        <ul className="space-y-5">
          {comments.map((c) => {
            const co = ownerOf(c);
            return (
              <li key={c._id} className="flex gap-3">
                <Avatar src={co.avatar} name={co.fullName || co.username} />
                <div className="flex-1">
                  <p className="text-sm font-semibold">{co.fullName || co.username} <span className="font-normal text-mist/45">{timeAgo(c.createdAt)}</span></p>
                  <p className="text-[15px]">{c.content}</p>
                  <div className="mt-1 flex gap-4 text-xs text-mist/55">
                    <button onClick={() => likeComment(c._id)} className="hover:text-flare">♥ Like</button>
                    {user && (co._id === user._id || c.owner === user._id) && <button onClick={() => delComment(c._id)} className="hover:text-flare">Delete</button>}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
