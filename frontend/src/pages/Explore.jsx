import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { get, toList, hasNext, errMsg } from '../lib/api';
import { usePaged } from '../lib/hooks';
import { Tabs, VideoSkeletons, Empty, ErrorNote } from '../components/ui';
import { VideoGrid } from '../components/VideoCard';

export default function Explore() {
  const [sp, setSp] = useSearchParams();
  const q = sp.get('q') || '';
  const sort = sp.get('sort') || 'createdAt';
  const f = usePaged(async (p) => {
    const d = await get('/videos', { page: p, limit: 12, query: q || undefined, sortBy: sort, sortType: 'desc' }, 45000);
    return { items: toList(d), next: hasNext(d) };
  }, [q, sort]);
  const first = f.loading && !f.items.length;
  return (
    <div className="mx-auto max-w-[1500px] space-y-6 p-4 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-extrabold">{q ? <>Results for “{q}”</> : 'Explore'}</h1>
        <Tabs tabs={[['createdAt', 'Latest'], ['views', 'Popular']]} value={sort} onChange={(s) => setSp({ ...(q && { q }), sort: s })} />
      </div>
      <ErrorNote msg={f.error && errMsg(f.error)} />
      {first ? <VideoSkeletons n={9} /> : f.items.length ? <VideoGrid items={f.items} cols="sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" /> : !f.error && <Empty icon={Search} title="No videos found" hint="Try another word or browse the latest uploads." />}
      {f.next && <div className="text-center"><button className="btn btn-soft" disabled={f.loading} onClick={f.more}>{f.loading ? 'Loading…' : 'Load more'}</button></div>}
    </div>
  );
}
