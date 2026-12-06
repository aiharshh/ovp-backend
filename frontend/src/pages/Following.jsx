import { Link } from 'react-router-dom';
import { Users } from 'lucide-react';
import { get, toList, hasNext, errMsg } from '../lib/api';
import { usePaged } from '../lib/hooks';
import { VideoSkeletons, Empty, ErrorNote } from '../components/ui';
import { VideoGrid } from '../components/VideoCard';
import { isTweet, isVideo, TweetMessage } from './Home';

export default function Following() {
  const f = usePaged(async (p) => { const d = await get('/feed', { page: p, limit: 12 }, 30000); return { items: toList(d), next: hasNext(d) }; }, []);
  const videos = f.items.filter(isVideo), tweets = f.items.filter(isTweet);
  return (
    <div className="mx-auto max-w-[1500px] space-y-8 p-4 md:p-8">
      <h1 className="font-display text-3xl font-extrabold">Following</h1>
      <ErrorNote msg={f.error && errMsg(f.error)} />
      {f.loading && !f.items.length ? <VideoSkeletons n={6} /> : !f.items.length && !f.error ? (
        <Empty icon={Users} title="Your feed is quiet" hint="Subscribe to creators and their videos and posts land here."><Link to="/explore" className="btn btn-brand">Find creators</Link></Empty>
      ) : (
        <>
          {videos.length > 0 && <VideoGrid items={videos} cols="sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" />}
          {tweets.length > 0 && (
            <section className="max-w-2xl">
              <h2 className="mb-2 font-display text-xl font-bold">Community posts</h2>
              <div className="card p-2">{tweets.map((t) => <TweetMessage key={t._id} t={t} />)}</div>
            </section>
          )}
        </>
      )}
      {f.next && <div className="text-center"><button className="btn btn-soft" disabled={f.loading} onClick={f.more}>{f.loading ? 'Loading…' : 'Load more'}</button></div>}
    </div>
  );
}
