import { Link } from 'react-router-dom';
import { ListVideo } from 'lucide-react';
import { Tilt } from './VideoCard';

export default function PlaylistCard({ p }) {
  const cover = p.videos?.[0]?.thumbnail;
  const n = p.totalVideos ?? p.videos?.length ?? 0;
  return (
    <Link to={`/playlist/${p._id}`} className="block">
      <Tilt className="aspect-video overflow-hidden rounded-2xl bg-brand shadow-soft">
        {cover && <img src={cover} alt="" loading="lazy" className="h-full w-full rounded-[inherit] object-cover" />}
        <span className="absolute inset-y-0 right-0 flex w-2/5 flex-col items-center justify-center gap-1 bg-ink/70 text-paper backdrop-blur"><ListVideo size={22} /><b className="text-sm">{n}</b></span>
      </Tilt>
      <p className="mt-3 line-clamp-1 font-display font-semibold">{p.name}</p>
      <p className="line-clamp-1 text-xs text-mute">{p.description}</p>
    </Link>
  );
}
