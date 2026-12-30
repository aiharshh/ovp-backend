import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import VideoCard from './VideoCard';
import PostCard from './PostCard';

export const GRID = 'grid gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4';

export function PostStrip({ posts, title = 'From the community' }) {
  if (!posts.length) return null;
  return (
    <section className="my-9" aria-label={title}>
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="font-title text-xl">{title}</h2>
        <Link to="/posts" className="text-xs font-semibold text-beam hover:underline">See all</Link>
      </div>
      <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
        {posts.map((p) => <div key={p._id} className="w-[285px] shrink-0 snap-start md:w-[330px]"><PostCard tweet={p} compact className="h-full" /></div>)}
      </div>
    </section>
  );
}

/* Takes the mixed feed (videos + posts) and lays it out: a video grid, then a strip of posts, repeat. */
export default function FeedBlocks({ items, hideFirstOnDesktop = false, postsTitle }) {
  const videos = items.filter((i) => i.type === 'video' || (i.title && i.videoFile));
  const posts = items.filter((i) => i.type === 'tweet');
  const chunks = [];
  for (let i = 0; i < videos.length; i += 8) chunks.push(videos.slice(i, i + 8));
  return (
    <>
      {chunks.map((c, ci) => (
        <Fragment key={ci}>
          <div className={GRID}>
            {c.map((v, vi) => <VideoCard key={v._id} video={v} className={hideFirstOnDesktop && ci === 0 && vi === 0 ? 'md:hidden' : ''} />)}
          </div>
          <PostStrip posts={posts.slice(ci * 4, ci * 4 + 4)} title={postsTitle} />
        </Fragment>
      ))}
      <PostStrip posts={posts.slice(Math.max(1, chunks.length) * 4)} title={postsTitle} />
    </>
  );
}
