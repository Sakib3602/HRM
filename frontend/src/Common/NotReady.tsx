import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from './ui';

// Pages that are in the menu but not built yet
const NotReady = ({ title, hint, icon, link }: { title: string; hint: string; icon: ReactNode; link?: { to: string; label: string } }) => (
  <div className="space-y-6">
    <h1 className="page-title">{title}</h1>
    <div className="card py-8">
      <EmptyState icon={icon} title="This page is not ready yet" hint={hint}>
        {link && (
          <Link to={link.to} className="btn btn-secondary">
            {link.label}
          </Link>
        )}
      </EmptyState>
    </div>
  </div>
);

export default NotReady;
