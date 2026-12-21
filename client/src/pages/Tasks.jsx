import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { EmptyState, ErrorBox, Pagination, PriorityBadge, Spinner, StatusBadge, useLoad } from '../components/ui.jsx';
import { PRIORITIES, PRIORITY_LABEL, STATUSES, STATUS_LABEL, fmtDate } from '../utils.js';
import TaskForm from './TaskForm.jsx';

export default function Tasks() {
  const { canAssign } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [creating, setCreating] = useState(false);

  const q = {
    view: params.get('view') || 'all', status: params.get('status') || '', priority: params.get('priority') || '',
    overdue: params.get('overdue') || '', search: params.get('search') || '',
    sortBy: params.get('sortBy') || 'dueDate', order: params.get('order') || 'asc', page: Number(params.get('page')) || 1,
  };
  const update = (patch) => {
    const next = { ...q, page: 1, ...patch };
    const p = new URLSearchParams();
    Object.entries(next).forEach(([k, v]) => { if (v && !(k === 'page' && v === 1)) p.set(k, v); });
    setParams(p, { replace: true });
  };

  const { data, error, loading, reload } = useLoad(
    () => api('/tasks', { query: { ...q, limit: 15 } }),
    [q.view, q.status, q.priority, q.overdue, q.search, q.sortBy, q.order, q.page]
  );

  const views = [['all', 'All'], ['assigned', 'Assigned to me'], ['created', 'Created by me'], ...(canAssign ? [['team', 'My team']] : [])];

  return (
    <>
      <div className="page-head">
        <h1>Tasks</h1>
        {canAssign && <button className="btn btn-primary" onClick={() => setCreating(true)}>New task</button>}
      </div>

      <div className="tabs" role="tablist">
        {views.map(([v, label]) => (
          <button key={v} role="tab" aria-selected={q.view === v} className={`tab ${q.view === v ? 'active' : ''}`} onClick={() => update({ view: v })}>{label}</button>
        ))}
      </div>

      <div className="filters">
        <input className="grow" type="search" placeholder="Search by title" aria-label="Search tasks" defaultValue={q.search} onKeyDown={(e) => e.key === 'Enter' && update({ search: e.target.value.trim() })} onBlur={(e) => e.target.value.trim() !== q.search && update({ search: e.target.value.trim() })} />
        <select aria-label="Status" value={q.status} onChange={(e) => update({ status: e.target.value })}>
          <option value="">All statuses</option>{STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </select>
        <select aria-label="Priority" value={q.priority} onChange={(e) => update({ priority: e.target.value })}>
          <option value="">All priorities</option>{PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}
        </select>
        <select aria-label="Sort" value={`${q.sortBy}:${q.order}`} onChange={(e) => { const [sortBy, order] = e.target.value.split(':'); update({ sortBy, order }); }}>
          <option value="dueDate:asc">Due soonest</option><option value="dueDate:desc">Due latest</option>
          <option value="createdAt:desc">Newest</option><option value="updatedAt:desc">Recently updated</option>
        </select>
        <label className="btn" style={{ gap: 8 }}>
          <input type="checkbox" checked={q.overdue === 'true'} onChange={(e) => update({ overdue: e.target.checked ? 'true' : '' })} /> Overdue only
        </label>
      </div>

      {loading ? <Spinner /> : error ? <ErrorBox message={error} onRetry={reload} /> : data.tasks.length === 0 ? (
        <EmptyState title="No tasks found" hint="Try changing the filters." action={canAssign && <button className="btn btn-primary" onClick={() => setCreating(true)}>Create a task</button>} />
      ) : (
        <>
          {data.tasks.map((t) => (
            <Link to={`/tasks/${t._id}`} className="task-card" key={t._id}>
              <div className="item-top">
                <span className="item-title">{t.title}</span>
                <span style={{ display: 'flex', gap: 6 }}><PriorityBadge priority={t.priority} /><StatusBadge status={t.status} /></span>
              </div>
              <div className="meta" style={{ marginTop: 6 }}>
                <span className={t.isOverdue ? 'overdue' : ''}>{t.isOverdue ? 'Overdue - ' : 'Due '}{fmtDate(t.dueDate)}</span>
                <span>To: {t.assigneeId?.name || '-'}</span>
                <span>By: {t.creatorId?.name || '-'}</span>
                {t.department && <span>{t.department}</span>}
              </div>
            </Link>
          ))}
          <Pagination page={data.page} totalPages={data.totalPages} onChange={(page) => update({ page })} />
        </>
      )}

      {creating && <TaskForm onClose={() => setCreating(false)} onSaved={(t) => { setCreating(false); navigate(`/tasks/${t._id}`); }} />}
    </>
  );
}
