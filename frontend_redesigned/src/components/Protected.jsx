import { Link, useLocation } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { Empty, Spinner } from './ui';

// Wrap pages that need an account. Guests see a friendly prompt instead of an error.
export default function Protected({ children, title = 'Sign in to continue', text = 'Create a free account to use this part of TwiTube.' }) {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!ready) return <div className="grid min-h-[50dvh] place-items-center text-mute"><Spinner size={26} /></div>;
  if (user) return children;
  return (
    <div className="page">
      <Empty icon={Lock} title={title} text={text}
        action={<div className="flex gap-2"><Link to="/login" state={{ from: loc.pathname + loc.search }} className="btn btn-primary">Sign in</Link><Link to="/register" className="btn btn-quiet">Create account</Link></div>} />
    </div>
  );
}
