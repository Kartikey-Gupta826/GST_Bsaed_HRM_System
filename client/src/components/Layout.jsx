import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { api } from '../api.js';
import { ROLE_LABEL } from '../utils.js';
import { ConfirmDialog } from './ui.jsx';

export default function Layout() {
  const { user, company, logout, canAssign } = useAuth();
  const navigate = useNavigate();
  const [unread, setUnread] = useState(0);
  const [pending, setPending] = useState(0);
  const [confirmOut, setConfirmOut] = useState(false);

  useEffect(() => {
    let live = true;
    const poll = async () => {
      try {
        const n = await api('/notifications');
        if (live) setUnread(n.unreadCount || 0);
        if (canAssign) {
          const d = await api('/dashboard');
          if (live) setPending(d.pendingApprovals || 0);
        }
      } catch {   }
    };
    poll();
    const t = setInterval(poll, 60000);
    return () => { live = false; clearInterval(t); };
  }, [canAssign]);

  const links = [
    { to: '/', label: 'Dashboard', end: true },
    { to: '/tasks', label: 'Tasks' },
    { to: '/team', label: 'Team' },
    ...(canAssign ? [{ to: '/approvals', label: 'Approvals', badge: pending }] : []),
    { to: '/notifications', label: 'Alerts', badge: unread },
    { to: '/company', label: 'Company' },
    { to: '/profile', label: 'Profile' },
  ];
  const mobileLinks = links.filter((l) => !['Company', 'Profile'].includes(l.label)).concat({ to: '/profile', label: 'Me' });

  return (
    <div className="shell">
      <aside className="sidebar" aria-label="Main navigation">
        <div className="brand">TaskFlow</div>
        {links.map((l) => (
          <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => `navlink ${isActive ? 'active' : ''}`}>
            {l.label === 'Alerts' ? 'Notifications' : l.label}
            {l.badge > 0 && <span className="count">{l.badge}</span>}
          </NavLink>
        ))}
        <div className="sidebar-foot">
          <b>{user.name}</b>
          <div className="muted">{ROLE_LABEL[user.role]} &middot; {company?.name}</div>
          <button className="btn btn-sm btn-block" style={{ marginTop: 10 }} onClick={() => setConfirmOut(true)}>Sign out</button>
        </div>
      </aside>

      <header className="topbar">
        <b style={{ color: 'var(--primary)' }}>TaskFlow</b>
        <span className="muted" style={{ fontSize: '.85rem' }}>{company?.name}</span>
      </header>

      <main className="main"><Outlet /></main>

      <nav className="bottom-nav" aria-label="Main navigation">
        {mobileLinks.map((l) => (
          <NavLink key={l.to + l.label} to={l.to} end={l.end} className={({ isActive }) => (isActive ? 'active' : '')}>
            {l.label}
            {l.badge > 0 && <span className="count">{l.badge}</span>}
          </NavLink>
        ))}
      </nav>

      {confirmOut && (
        <ConfirmDialog
          title="Sign out" message="Do you want to sign out?" confirmLabel="Sign out"
          onClose={() => setConfirmOut(false)}
          onConfirm={() => { logout(); navigate('/login'); }}
        />
      )}
    </div>
  );
}
