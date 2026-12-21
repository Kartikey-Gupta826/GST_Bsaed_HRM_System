import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { EmptyState, ErrorBox, Spinner, useLoad, useToast } from '../components/ui.jsx';
import { fmtDateTime } from '../utils.js';

export default function Notifications() {
  const navigate = useNavigate();
  const toast = useToast();
  const { data, error, loading, reload } = useLoad(() => api('/notifications'), []);

  const open = async (n) => {
    try { if (!n.read) await api(`/notifications/${n._id}/read`, { method: 'PATCH' }); } catch {   }
    if (n.taskId) navigate(`/tasks/${n.taskId}`); else reload();
  };
  const readAll = async () => {
    try { await api('/notifications/read-all', { method: 'PATCH' }); reload(); } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <>
      <div className="page-head">
        <h1>Notifications</h1>
        {data?.unreadCount > 0 && <button className="btn" onClick={readAll}>Mark all as read</button>}
      </div>
      {loading && !data ? <Spinner /> : error ? <ErrorBox message={error} onRetry={reload} /> : data.notifications.length === 0 ? <EmptyState title="You are all caught up" hint="New assignments, comments and approvals show up here." /> : (
        <div className="card">
          {data.notifications.map((n) => (
            <button key={n._id} className="item" onClick={() => open(n)} style={{ width: '100%', textAlign: 'left', background: 'none', border: 0, borderBottom: '1px solid var(--border)', font: 'inherit', cursor: 'pointer', color: 'inherit' }}>
              <div className="item-top">
                <span style={{ fontWeight: n.read ? 400 : 700 }}>{!n.read && <span aria-label="Unread" style={{ color: 'var(--primary)' }}>&bull; </span>}{n.message}</span>
              </div>
              <span className="muted" style={{ fontSize: '.8rem' }}>{fmtDateTime(n.createdAt)}</span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
