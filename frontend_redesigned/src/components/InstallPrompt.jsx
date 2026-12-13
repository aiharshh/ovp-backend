import { Download, Share, X } from 'lucide-react';
import { useInstall } from '../lib/pwa';
import { Logo } from './ui';

/* Offers "install app". Chrome/Android show a real prompt; iPhone needs the manual Share steps. */
export default function InstallPrompt({ inline = false }) {
  const i = useInstall();
  if (i.installed || (!i.canPrompt && !i.iosHint) || (!inline && i.dismissed)) return null;
  return (
    <div className="panel flex items-center gap-3 p-3.5">
      <Logo size={40} className="shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold">Get TwiTube on your home screen</p>
        <p className="text-xs text-mute">
          {i.canPrompt ? 'Opens full screen, loads faster, and keeps playing in the mini player.'
            : <>Tap <Share size={12} className="inline -translate-y-px" /> Share, then "Add to Home Screen".</>}
        </p>
      </div>
      {i.canPrompt && <button className="btn btn-primary btn-sm" onClick={i.prompt}><Download size={15} />Install</button>}
      {!inline && <button className="icon-btn h-9 w-9" onClick={i.dismiss} aria-label="Dismiss"><X size={17} /></button>}
    </div>
  );
}
