import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api, unwrap, toList, errMsg, idOf } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Avatar, Spinner, ErrorBox, Empty, VideoGrid, Tabs, TweetCard } from '../components/ui';

export default function Channel() {
  const { username } = useParams();
  const { user } = useAuth();
  const [ch, setCh] = useState(null);
  const [tab, setTab] = useState('Videos');
  const [videos, setVideos] = useState([]);
  const [tweets, setTweets] = useState([]);
  const [lists, setLists] = useState([]);
  const [subbed, setSubbed] = useState(false);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    setCh(null); setErr('');
    (async () => {
      try {
        const c = unwrap(await api.get(`/users/c/${username}`));
        setCh(c); setSubbed(!!c.isSubscribed);
        const cid = idOf(c);
        api.get('/videos', { params: { userId: cid, page: 1, limit: 24 } }).then((r) => setVideos(toList(unwrap(r)))).catch(() => {});
        api.get(`/tweets/user/${cid}`).then((r) => setTweets(toList(unwrap(r)))).catch(() => {});
        api.get(`/playlists/user/${cid}`).then((r) => setLists(toList(unwrap(r)))).catch(() => {});
      } catch (e) { setErr(errMsg(e)); }
    })();
  }, [username]);

  if (err) return <ErrorBox msg={err} />;
  if (!ch) return <Spinner />;
  const mine = user && user._id === idOf(ch);

  const toggleSub = async () => {
    try { await api.post(`/subscriptions/c/${idOf(ch)}`); setSubbed(!subbed); } catch (e) { setErr(errMsg(e)); }
  };
  const post = async (e) => {
    e.preventDefault();
    try {
      const t = unwrap(await api.post('/tweets', { content: text }));
      setTweets([{ ...t, owner: user }, ...tweets]); setText('');
    } catch (e2) { setErr(errMsg(e2)); }
  };
  const del = async (tid) => {
    try { await api.delete(`/tweets/${tid}`); setTweets(tweets.filter((t) => t._id !== tid)); } catch (e2) { setErr(errMsg(e2)); }
  };

  return (
    <div className="space-y-6">
      <div className="h-40 overflow-hidden rounded-3xl bg-grad-main md:h-56">
        {ch.coverImage && <img src={ch.coverImage} alt="" className="h-full w-full object-cover" />}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Avatar src={ch.avatar} name={ch.fullName} size={88} />
        <div>
          <h1 className="font-display text-3xl font-extrabold">{ch.fullName}</h1>
          <p className="text-sm text-mist/60">@{ch.username} · {ch.subscribersCount ?? 0} subscribers · {ch.channelsSubscribedToCount ?? 0} subscribed</p>
        </div>
        {!mine && user && <button onClick={toggleSub} className={`btn ml-auto ${subbed ? 'btn-ghost' : 'btn-grad'}`}>{subbed ? 'Subscribed' : 'Subscribe'}</button>}
      </div>
      <Tabs tabs={['Videos', 'Playlists', 'Community']} value={tab} onChange={setTab} />
      <ErrorBox msg={err} />

      {tab === 'Videos' && (videos.length ? <VideoGrid items={videos} /> : <Empty title="No videos yet" />)}
      {tab === 'Playlists' && (lists.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {lists.map((p) => (
            <div key={p._id} className="card">
              <p className="font-display text-lg font-bold">{p.name}</p>
              <p className="mt-1 text-sm text-mist/60">{p.description}</p>
              <p className="mt-3 text-xs text-mist/45">{p.videos?.length ?? 0} videos</p>
            </div>
          ))}
        </div>
      ) : <Empty title="No playlists" />)}
      {tab === 'Community' && (
        <div className="mx-auto max-w-2xl space-y-3">
          {mine && (
            <form onSubmit={post} className="card space-y-3">
              <textarea className="input" rows={3} placeholder="Share an update with your community" value={text} onChange={(e) => setText(e.target.value)} />
              <button className="btn btn-grad" disabled={!text.trim()}>Post</button>
            </form>
          )}
          {tweets.length ? tweets.map((t) => (
            <TweetCard key={t._id} tweet={{ ...t, owner: t.owner?.username ? t.owner : ch }}
              onLike={user ? () => api.post(`/likes/toggle/t/${t._id}`).catch((e2) => setErr(errMsg(e2))) : null}
              onDelete={mine ? () => del(t._id) : null} />
          )) : <Empty title="No community posts" />}
        </div>
      )}
    </div>
  );
}
