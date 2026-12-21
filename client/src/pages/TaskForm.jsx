import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Field, Modal, useToast } from '../components/ui.jsx';
import { PRIORITIES, PRIORITY_LABEL, ROLE_LABEL, toDateInput } from '../utils.js';

export default function TaskForm({ task, onClose, onSaved }) {
  const { company } = useAuth();
  const toast = useToast();
  const [people, setPeople] = useState([]);
  const [form, setForm] = useState({
    title: task?.title || '', description: task?.description || '', assigneeId: '',
    priority: task?.priority || 'medium', dueDate: toDateInput(task?.dueDate), department: task?.department || '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  useEffect(() => {
    if (!task) api('/users/assignable').then((d) => setPeople(d.users), (e) => setError(e.message));
  }, [task]);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.title.trim().length < 2) return setError('Enter a title');
    if (!form.dueDate) return setError('Choose a due date');
    if (!task && !form.assigneeId) return setError('Choose who this task is assigned to');
    setBusy(true);
    try {
      const body = {
        title: form.title.trim(), description: form.description.trim(),
        priority: form.priority, dueDate: form.dueDate,
        department: form.department.trim() || (task ? null : undefined),
      };
      const data = task
        ? await api(`/tasks/${task._id}`, { method: 'PATCH', body })
        : await api('/tasks', { method: 'POST', body: { ...body, assigneeId: form.assigneeId } });
      toast(task ? 'Task updated' : 'Task created');
      onSaved(data.task);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={task ? 'Edit task' : 'New task'} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <Field label="Title" htmlFor="title"><input id="title" value={form.title} onChange={set('title')} maxLength={200} /></Field>
        <Field label="Description" htmlFor="desc"><textarea id="desc" value={form.description} onChange={set('description')} maxLength={5000} /></Field>
        {!task && (
          <Field label="Assign to" htmlFor="assignee">
            <select id="assignee" value={form.assigneeId} onChange={set('assigneeId')}>
              <option value="">Select a person</option>
              {people.map((p) => <option key={p._id} value={p._id}>{p.name} ({ROLE_LABEL[p.role]})</option>)}
            </select>
          </Field>
        )}
        <div className="row">
          <Field label="Priority" htmlFor="priority">
            <select id="priority" value={form.priority} onChange={set('priority')}>
              {PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}
            </select>
          </Field>
          <Field label="Due date" htmlFor="due"><input id="due" type="date" value={form.dueDate} onChange={set('dueDate')} /></Field>
        </div>
        <Field label="Department (optional)" htmlFor="dept">
          <input id="dept" list="dept-list" value={form.department} onChange={set('department')} maxLength={80} />
          <datalist id="dept-list">{(company?.departments || []).map((d) => <option key={d} value={d} />)}</datalist>
        </Field>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : task ? 'Save changes' : 'Create task'}</button>
        </div>
      </form>
    </Modal>
  );
}
