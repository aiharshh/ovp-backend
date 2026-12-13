import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Sheet, Spinner, Avatar } from './ui';
import { errMsg, post } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';

export default function PostComposer({ open, onClose }) {
  const { user } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const send = async () => {
    if (!text.trim()) return;
    setBusy(true);
    try {
      await post('/tweets', { content: text.trim() });
      toast.ok('Posted'); setText(''); onClose();
      qc.invalidateQueries({ queryKey: ['tweets'] }); qc.invalidateQueries({ queryKey: ['feed'] });
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <Sheet open={open} onClose={onClose} title="New post"
      footer={<div className="flex items-center justify-between"><span className="text-xs text-mute">{text.length}/500</span><button className="btn btn-primary" onClick={send} disabled={busy || !text.trim()}>{busy ? <Spinner /> : 'Post'}</button></div>}>
      <div className="flex gap-3">
        <Avatar src={user?.avatar} name={user?.fullName} size={40} />
        <textarea className="field min-h-[140px] resize-none border-0 bg-transparent px-0 text-[17px] shadow-none focus:ring-0" placeholder="What is happening?" autoFocus
          value={text} maxLength={500} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) send(); }} aria-label="Post text" />
      </div>
    </Sheet>
  );
}
