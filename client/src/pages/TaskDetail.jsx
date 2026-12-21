import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { ConfirmDialog, ErrorBox, Field, Modal, PriorityBadge, RoleBadge, Spinner, StatusBadge, useLoad, useToast } from '../components/ui.jsx';
import { ACTIVITY_LABEL, PRIORITIES, PRIORITY_LABEL, ROLE_LABEL, STATUSES, STATUS_LABEL, describeValue, fmtDate, fmtDateTime, toDateInput } from '../utils.js';
import TaskForm from './TaskForm.jsx';

function ReassignDialog({ task, onClose, onDone }) {
  const toast = useToast();
  const { data, error } = useLoad(() => api('/users/assignable'), []);
  const [assigneeId, setAssigneeId] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr('');
    try { await api(`/tasks/${task._id}/assign`, { method: 'PATCH', body: { assigneeId } }); toast('Task reassigned'); onDone(); }
    catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <Modal title="Reassign task" onClose={onClose}>
      <form onSubmit={submit}>
        {(err || error) && <div className="alert alert-error">{err || error}</div>}
        <Field label="New assignee" htmlFor="ra">
          <select id="ra" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
            <option value="">Select a person</option>
            {(data?.users || []).filter((u) => u._id !== task.assigneeId?._id).map((u) => <option key={u._id} value={u._id}>{u.name} ({ROLE_LABEL[u.role]})</option>)}
          </select>
        </Field>
        <div className="modal-actions"><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={!assigneeId || busy}>Reassign</button></div>
      </form>
    </Modal>
  );
}

const blankItem = () => ({ title: '', description: '', assigneeId: '', dueDate: '', priority: 'medium' });

function DelegationDialog({ task, onClose, onDone }) {
  const toast = useToast();
  const { data } = useLoad(() => api('/users/assignable'), []);
  const [items, setItems] = useState([blankItem()]);
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const setItem = (i, patch) => setItems((s) => s.map((it, n) => (n === i ? { ...it, ...patch } : it)));

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    if (items.some((it) => it.title.trim().length < 2 || !it.assigneeId || !it.dueDate)) return setErr('Every subtask needs a title, an assignee and a due date');
    setBusy(true);
    try {
      await api(`/tasks/${task._id}/delegation-requests`, { method: 'POST', body: { note: note.trim() || undefined, items: items.map((it) => ({ ...it, title: it.title.trim(), description: it.description.trim() || undefined })) } });
      toast('Plan sent for approval'); onDone();
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };

  return (
    <Modal title="Split into subtasks" onClose={onClose} wide>
      <form onSubmit={submit} noValidate>
        <p className="muted">Nothing is created until your approver accepts this plan.</p>
        {err && <div className="alert alert-error" role="alert">{err}</div>}
        {items.map((it, i) => (
          <div className="subtask" key={i}>
            <div className="item-top"><b>Subtask {i + 1}</b>{items.length > 1 && <button type="button" className="btn btn-sm" onClick={() => setItems((s) => s.filter((_, n) => n !== i))}>Remove</button>}</div>
            <Field label="Title" htmlFor={`t${i}`}><input id={`t${i}`} value={it.title} onChange={(e) => setItem(i, { title: e.target.value })} /></Field>
            <div className="row">
              <Field label="Assign to" htmlFor={`a${i}`}>
                <select id={`a${i}`} value={it.assigneeId} onChange={(e) => setItem(i, { assigneeId: e.target.value })}>
                  <option value="">Select a person</option>
                  {(data?.users || []).map((u) => <option key={u._id} value={u._id}>{u.name} ({ROLE_LABEL[u.role]})</option>)}
                </select>
              </Field>
              <Field label="Due date" htmlFor={`d${i}`}><input id={`d${i}`} type="date" value={it.dueDate} onChange={(e) => setItem(i, { dueDate: e.target.value })} /></Field>
            </div>
            <Field label="Priority" htmlFor={`p${i}`}>
              <select id={`p${i}`} value={it.priority} onChange={(e) => setItem(i, { priority: e.target.value })}>{PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}</select>
            </Field>
          </div>
        ))}
        {items.length < 20 && <button type="button" className="btn btn-sm" onClick={() => setItems((s) => [...s, blankItem()])}>Add another subtask</button>}
        <Field label="Note for your approver (optional)" htmlFor="note"><textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} /></Field>
        <div className="modal-actions"><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy}>{busy ? 'Sending...' : 'Send for approval'}</button></div>
      </form>
    </Modal>
  );
}

export default function TaskDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const task$ = useLoad(() => api(`/tasks/${id}`), [id]);
  const comments$ = useLoad(() => api(`/tasks/${id}/comments`), [id]);
  const activity$ = useLoad(() => api(`/tasks/${id}/activity`), [id]);
  const [dialog, setDialog] = useState(null);
  const [comment, setComment] = useState({ text: '', linkUrl: '' });
  const [cErr, setCErr] = useState('');
  const [posting, setPosting] = useState(false);

  const refreshAll = () => { task$.reload(); comments$.reload(); activity$.reload(); };

  if (task$.loading && !task$.data) return <Spinner />;
  if (task$.error) return <><ErrorBox message={task$.error} onRetry={task$.reload} /><Link to="/tasks">Back to tasks</Link></>;
  const { task, permissions: perm, parent, subtasks, progress, pendingDelegation } = task$.data;

  const changeStatus = async (status) => {
    try { await api(`/tasks/${id}/status`, { method: 'PATCH', body: { status } }); toast('Status updated'); refreshAll(); }
    catch (e) { toast(e.message, 'error'); }
  };
  const postComment = async (e) => {
    e.preventDefault(); setCErr('');
    if (!comment.text.trim()) return setCErr('Write a comment first');
    setPosting(true);
    try {
      await api(`/tasks/${id}/comments`, { method: 'POST', body: { text: comment.text.trim(), linkUrl: comment.linkUrl.trim() || undefined } });
      setComment({ text: '', linkUrl: '' }); comments$.reload(); activity$.reload();
    } catch (x) { setCErr(x.message); } finally { setPosting(false); }
  };

  return (
    <>
      <p><Link to="/tasks">&larr; All tasks</Link></p>
      {task.isOverdue && <div className="alert alert-error">This task is overdue (due {fmtDate(task.dueDate)}).</div>}
      {pendingDelegation && <div className="alert alert-warn">A plan to split this task is waiting for approval. <Link to="/approvals">View approvals</Link></div>}

      <div className="card">
        <div className="item-top">
          <h1 style={{ overflowWrap: 'anywhere' }}>{task.title}</h1>
          <span style={{ display: 'flex', gap: 6 }}><PriorityBadge priority={task.priority} /><StatusBadge status={task.status} /></span>
        </div>
        {parent && <p className="muted">Subtask of <Link to={`/tasks/${parent.id}`}>{parent.title}</Link></p>}
        {task.description && <p style={{ whiteSpace: 'pre-wrap', marginTop: 12 }}>{task.description}</p>}
        <dl className="kv" style={{ marginTop: 14 }}>
          <dt>Assigned to</dt><dd>{task.assigneeId?.name} {task.assigneeId && <RoleBadge role={task.assigneeId.role} />}</dd>
          <dt>Created by</dt><dd>{task.creatorId?.name}</dd>
          <dt>Due date</dt><dd className={task.isOverdue ? 'overdue' : ''}>{fmtDate(task.dueDate)}</dd>
          <dt>Department</dt><dd>{task.department || '-'}</dd>
          {task.completedAt && (<><dt>Completed</dt><dd>{fmtDateTime(task.completedAt)}</dd></>)}
        </dl>

        <div className="filters" style={{ marginTop: 6 }}>
          {perm.canChangeStatus && (
            <select aria-label="Change status" value={task.status} onChange={(e) => changeStatus(e.target.value)}>
              {STATUSES.filter((s) => s !== 'completed' || perm.canComplete || s === task.status).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
            </select>
          )}
          {perm.canEdit && <button className="btn" onClick={() => setDialog('edit')}>Edit</button>}
          {perm.canReassign && <button className="btn" onClick={() => setDialog('reassign')}>Reassign</button>}
          {perm.canRequestDelegation && <button className="btn" onClick={() => setDialog('delegate')}>Split into subtasks</button>}
          {perm.canDelete && <button className="btn btn-danger" onClick={() => setDialog('delete')}>Delete</button>}
        </div>
        {!perm.canComplete && perm.canChangeStatus && <small className="muted">Move the task to "In review" when you finish; a supervisor marks it completed.</small>}
      </div>

      {(subtasks.length > 0 || progress.total > 0) && (
        <div className="card">
          <h3>Subtasks ({progress.completed}/{progress.total} completed)</h3>
          <div className="bar" style={{ marginBottom: 8 }}><i style={{ width: `${progress.total ? (progress.completed / progress.total) * 100 : 0}%` }} /></div>
          {subtasks.map((s) => (
            <Link key={s._id} to={`/tasks/${s._id}`} className="item" style={{ color: 'inherit' }}>
              <div className="item-top"><span className="item-title">{s.title}</span><StatusBadge status={s.status} /></div>
              <div className="meta"><span>{s.assigneeId?.name}</span><span className={s.isOverdue ? 'overdue' : ''}>Due {fmtDate(s.dueDate)}</span></div>
            </Link>
          ))}
        </div>
      )}

      <div className="two-col">
        <div className="card">
          <h3>Comments</h3>
          {comments$.loading && !comments$.data ? <Spinner /> : comments$.data?.comments.length === 0 ? <p className="muted">No comments yet.</p> : comments$.data?.comments.map((c) => (
            <div className="comment" key={c._id}>
              <div className="meta"><b style={{ color: 'var(--text)' }}>{c.authorId?.name}</b><span>{fmtDateTime(c.createdAt)}</span></div>
              <p style={{ margin: '4px 0 0', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{c.text}</p>
              {c.linkUrl && <a href={c.linkUrl} target="_blank" rel="noopener noreferrer">{c.linkUrl}</a>}
            </div>
          ))}
          <form onSubmit={postComment} style={{ marginTop: 12 }} noValidate>
            {cErr && <div className="alert alert-error" role="alert">{cErr}</div>}
            <Field label="Add a comment" htmlFor="ctext"><textarea id="ctext" value={comment.text} onChange={(e) => setComment({ ...comment, text: e.target.value })} maxLength={2000} /></Field>
            <Field label="Link as evidence (optional)" htmlFor="clink"><input id="clink" type="url" placeholder="https://" value={comment.linkUrl} onChange={(e) => setComment({ ...comment, linkUrl: e.target.value })} /></Field>
            <button className="btn btn-primary" disabled={posting}>{posting ? 'Posting...' : 'Post comment'}</button>
          </form>
        </div>

        <div className="card">
          <h3>Activity</h3>
          {activity$.loading && !activity$.data ? <Spinner /> : activity$.data?.activity.length === 0 ? <p className="muted">No activity yet.</p> : (
            <ul className="timeline">
              {activity$.data?.activity.map((a) => {
                const from = describeValue(a.from); const to = describeValue(a.to);
                return (
                  <li key={a._id}>
                    <b>{a.actorId?.name || 'Someone'}</b> {ACTIVITY_LABEL[a.action] || a.action}
                    {(from || to) && <span className="muted"> {from ? `${from} \u2192 ` : ''}{to}</span>}
                    <div className="muted" style={{ fontSize: '.78rem' }}>{fmtDateTime(a.createdAt)}</div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {dialog === 'edit' && <TaskForm task={task} onClose={() => setDialog(null)} onSaved={() => { setDialog(null); refreshAll(); }} />}
      {dialog === 'reassign' && <ReassignDialog task={task} onClose={() => setDialog(null)} onDone={() => { setDialog(null); refreshAll(); }} />}
      {dialog === 'delegate' && <DelegationDialog task={task} onClose={() => setDialog(null)} onDone={() => { setDialog(null); refreshAll(); }} />}
      {dialog === 'delete' && (
        <ConfirmDialog title="Delete task" danger confirmLabel="Delete" message={`Delete "${task.title}"? This cannot be undone.`} onClose={() => setDialog(null)}
          onConfirm={async () => { try { await api(`/tasks/${id}`, { method: 'DELETE' }); toast('Task deleted'); navigate('/tasks'); } catch (e) { toast(e.message, 'error'); setDialog(null); } }} />
      )}
    </>
  );
}
