import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, unwrap, toList, errMsg, asVideo } from '../lib/api';
import { useAuth } from '../lib/auth';
import { VideoGrid, Spinner, Empty, ErrorBox, Tabs, TweetCard } from '../components/ui';

const LIMIT = 12;

export default function Home() {
  const { user } = useAuth();
  const [sp, setSp] = useSearchParams();
  const q = sp.get('q') || '';
  const tab = sp.get('tab') === 'following' && user ? 'Following' : 'Explore';
  const setTab = (t) => setSp(t === 'Following' ? { tab: 'following' } : {});
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const load = async (p, reset) => {
    setLoading(true); setErr('');
    try {
      const url = q ? '/videos' : tab === 'Following' ? '/feed' : '/feed/explore';
      const params = q ? { page: p, limit: LIMIT, query: q, sortBy: 'createdAt', sortType: 'desc' } : { page: p, limit: LIMIT };
      const list = toList(unwrap(await api.get(url, { params })));
      setItems((prev) => (reset ? list : [...prev, ...list]));
      setMore(list.length >= LIMIT);
      setPage(p);
    } catch (e) { setErr(errMsg(e)); } finally { setLoading(false); }
  };

  useEffect(() => { load(1, true); /* eslint-disable-next-line */ }, [q, tab]);

  const isTweet = (x) => x.content && !x.title;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800/80 pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-white">
            {q ? `Search results for “${q}”` : tab === 'Following' ? 'Following' : 'Explore'}
          </h1>
          {!q && (
            <p className="mt-0.5 text-sm text-zinc-400">
              {tab === 'Following' ? 'Videos and posts from creators you subscribe to.' : 'Latest videos and community posts across TwiTube.'}
            </p>
          )}
        </div>
        {!q && user && <Tabs tabs={['Explore', 'Following']} value={tab} onChange={setTab} />}
      </div>
      <ErrorBox msg={err} />
      {loading && !items.length ? <Spinner /> : items.length === 0 ? (
        <Empty title={q ? 'No videos found' : 'Nothing here yet'} hint={tab === 'Following' && !q ? 'Subscribe to channels to fill this feed.' : 'Try a different search.'} />
      ) : (
        <>
          <VideoGrid items={items.filter((x) => !isTweet(x))} />
          {items.some(isTweet) && (
            <div className="mx-auto max-w-2xl space-y-3">
              <h3 className="font-display text-xl font-bold">Community posts</h3>
              {items.filter(isTweet).map((t) => <TweetCard key={t._id} tweet={t} />)}
            </div>
          )}
          {more && <div className="text-center"><button className="btn btn-ghost" disabled={loading} onClick={() => load(page + 1)}>{loading ? 'Loading…' : 'Load more'}</button></div>}
        </>
      )}
    </div>
  );
}
