import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './auth';
import { useToast } from './toast';

// Use before any action that needs an account:  if (!gate('like videos')) return;
export function useGate() {
  const { user } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const toast = useToast();
  return (what = 'do that') => {
    if (user) return true;
    toast.show(`Sign in to ${what}.`, { action: { label: 'Sign in', onClick: () => nav('/login', { state: { from: loc.pathname + loc.search } }) } });
    return false;
  };
}
