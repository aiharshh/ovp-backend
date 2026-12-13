import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Empty } from '../components/ui';
import { useTitle } from '../lib/hooks';

export default function NotFound() {
  useTitle('Page not found');
  return (
    <div className="page">
      <Empty icon={Compass} title="This page does not exist" text="The link may be broken, or the page was moved."
        action={<Link to="/" className="btn btn-primary">Go home</Link>} />
    </div>
  );
}
