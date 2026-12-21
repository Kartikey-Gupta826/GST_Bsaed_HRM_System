import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { EmptyState, ErrorBox, PriorityBadge, RoleBadge, Spinner, StatusBadge, useLoad } from '../components/ui.jsx';
import { PRIORITY_LABEL, STATUS_LABEL, fmtDate } from '../utils.js';

const Stat = ({ label, value, warn, to }) => {
  const body = <div className={`stat ${warn && value > 0 ? 'warn' : ''}`}><b>{value}</b><span>{label}</span></div>;
  return to ? <Link to={to} style={{ color: 'inherit', textDecoration: 'none' }}>{body}</Link> : body;
};

const Bars = ({ data, labels }) => {
  const max = Math.max(1, ...Object.values(data));
  return Object.entries(data).map(([k, v]) => (
    <div className="bar-row" key={k}>
      <span>{labels[k] || k}</span>
      <div className="bar"><i style={{ width: `${(v / max) * 100}%` }} /></div>
      <b>{v}</b>
    </div>
  ));
};

const TaskLine = ({ t, who }) => (
  <Link to={`/tasks/${t._id}`} className="item" style={{ color: 'inherit' }}>
    <div className="item-top"><span className="item-title">{t.title}</span><PriorityBadge priority={t.priority} /></div>
    <div className="meta">
      <span className={t.isOverdue ? 'overdue' : ''}>Due {fmtDate(t.dueDate)}</span>
      {who && <span>{who}</span>}
    </div>
  </Link>
);

export default function Dashboard() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useLoad(() => api('/dashboard'), []);

  if (loading) return <Spinner />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const { mine, dueSoon, team } = data;

  return (
    <>
      <div className="page-head"><h1>Hello, {user.name.split(' ')[0]}</h1></div>

      <h3>My work</h3>
      <div className="grid">
        <Stat label="Assigned to me" value={mine.assigned} to="/tasks?view=assigned" />
        <Stat label="Created by me" value={mine.createdByMe} to="/tasks?view=created" />
        <Stat label="Overdue" value={mine.overdue} warn to="/tasks?view=assigned&overdue=true" />
        <Stat label="In progress" value={mine.inProgress} to="/tasks?view=assigned&status=in_progress" />
        <Stat label="To do" value={mine.todo} />
        <Stat label="In review" value={mine.inReview} />
        <Stat label="Completed" value={mine.completed} />
      </div>

      <div className="card">
        <h3>Due in the next 3 days</h3>
        {dueSoon.length === 0 ? <p className="muted">Nothing due soon.</p> : dueSoon.map((t) => <TaskLine key={t._id} t={t} who={t.creatorId && `From ${t.creatorId.name}`} />)}
      </div>

      {team && (
        <>
          <h3>{user.role === 'admin' ? 'Company overview' : 'My team'}</h3>
          <div className="grid">
            <Stat label="Total tasks" value={team.total} to="/tasks" />
            <Stat label="Overdue" value={team.overdue} warn to="/tasks?overdue=true" />
            <Stat label="Completed" value={team.byStatus.completed} />
            <Stat label="Waiting for my approval" value={data.pendingApprovals || 0} to="/approvals" />
          </div>
          <div className="two-col">
            <div className="card"><h3>By status</h3><Bars data={team.byStatus} labels={STATUS_LABEL} /></div>
            <div className="card"><h3>By priority</h3><Bars data={team.byPriority} labels={PRIORITY_LABEL} /></div>
          </div>
          <div className="two-col">
            <div className="card">
              <h3>Overdue tasks</h3>
              {team.overdueTasks.length === 0 ? <p className="muted">No overdue tasks.</p> : team.overdueTasks.map((t) => <TaskLine key={t._id} t={t} who={t.assigneeId && `Assigned to ${t.assigneeId.name}`} />)}
            </div>
            <div className="card">
              <h3>By department</h3>
              {team.byDepartment.length === 0 ? <p className="muted">No data yet.</p> : team.byDepartment.map((d) => (
                <div className="item-top" key={d.department} style={{ padding: '6px 0' }}><span>{d.department}</span><b>{d.count}</b></div>
              ))}
            </div>
          </div>
          <div className="card">
            <h3>Workload by person</h3>
            {team.workload.length === 0 ? <EmptyState title="No tasks assigned yet" /> : team.workload.map((w) => (
              <div className="item" key={w.userId}>
                <div className="item-top"><span className="item-title">{w.name} <RoleBadge role={w.role} /></span><span className="muted">{w.completed}/{w.total} done</span></div>
                <div className="bar"><i style={{ width: `${w.total ? (w.completed / w.total) * 100 : 0}%` }} /></div>
                {w.overdue > 0 && <span className="overdue">{w.overdue} overdue</span>}
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}
