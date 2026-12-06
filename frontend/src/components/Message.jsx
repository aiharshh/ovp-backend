import { Link } from 'react-router-dom';
import { Avatar } from './ui';
import { timeAgo, ownerOf } from '../lib/api';

// Discord-style message row (used for comments and community posts).
export default function Message({ owner, time, children, actions, edited }) {
  const o = owner || {};
  return (
    <div className="group relative flex gap-3 rounded-2xl px-3 py-2.5 transition hover:bg-raised/60">
      <Link to={o.username ? `/c/${o.username}` : '#'}><Avatar src={o.avatar} name={o.fullName || o.username} size={40} /></Link>
      <div className="min-w-0 flex-1">
        <p className="text-sm">
          <Link to={o.username ? `/c/${o.username}` : '#'} className="font-bold hover:underline">{o.fullName || o.username || 'Someone'}</Link>
          <span className="ml-2 text-xs text-mute">{timeAgo(time)}{edited ? ' (edited)' : ''}</span>
        </p>
        <div className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">{children}</div>
        {actions && <div className="mt-1 flex items-center gap-4">{actions}</div>}
      </div>
    </div>
  );
}
export { ownerOf };
