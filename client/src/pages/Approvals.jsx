import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { ConfirmDialog, EmptyState, ErrorBox, Field, Modal, PriorityBadge, Spinner, useLoad, useToast } from '../components/ui.jsx';
import { fmtDate, fmtDateTime } from '../utils.js';

const STATUS_CLASS = { pending: 'b-warn', approved: 'b-ok', rejected: 'b-bad', cancelled: '' };

function DecisionDialog({ request, mode, onClose, onDone }) {
  const toast = useToast();
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const reject = mode === 'reject';

  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (reject && note.trim().length < 2) return setErr('Please tell them why you are rejecting');
    setBusy(true);
    try {
      await api(`/delegation-requests/${request._id}/${mode}`, { method: 'PATCH', body: { note: note.trim() || undefined } });
      toast(reject ? 'Plan rejected' : 'Plan approved, subtasks created'); onDone();
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <Modal title={reject ? 'Reject plan' : 'Approve plan'} onClose={onClose}>
      <form onSubmit={submit}>
        {err && <div className="alert alert-error" role="alert">{err}</div>}
        {!reject && <p>Approving creates {request.items.length} subtask(s) for the people listed.</p>}
        <Field label={reject ? 'Reason (required)' : 'Note (optional)'} htmlFor="dn"><textarea id="dn" value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} /></Field>
        <div className="modal-actions"><button type="button" className="btn" onClick={onClose}>Cancel</button><button className={`btn ${reject ? 'btn-danger' : 'btn-primary'}`} disabled={busy}>{reject ? 'Reject' : 'Approve'}</button></div>
      </form>
    </Modal>
  );
}

export default function Approvals() {
  const toast = useToast();
  const [tab, setTab] = useState('waiting');
  const [dialog, setDialog] = useState(null);
  const { data, error, loading, reload } = useLoad(() => api('/delegation-requests', { query: { view: tab } }), [tab]);

  return (
    <>
      <div className="page-head"><h1>Approvals</h1></div>
      <div className="tabs">
        <button className={`tab ${tab === 'waiting' ? 'active' : ''}`} onClick={() => setTab('waiting')}>Waiting for me</button>
        <button className={`tab ${tab === 'mine' ? 'active' : ''}`} onClick={() => setTab('mine')}>My requests</button>
      </div>

      {loading ? <Spinner /> : error ? <ErrorBox message={error} onRetry={reload} /> : data.requests.length === 0 ? (
        <EmptyState title={tab === 'waiting' ? 'Nothing waiting for your approval' : 'You have not sent any plans'} hint="When a team lead splits a task into subtasks, the plan appears here for approval." />
      ) : data.requests.map((r) => (
        <div className="card" key={r._id}>
          <div className="item-top">
            <h3 style={{ margin: 0 }}><Link to={`/tasks/${r.parentTaskId?._id}`}>{r.parentTaskId?.title || 'Task'}</Link></h3>
            <span className={`badge ${STATUS_CLASS[r.status]}`}>{r.status}</span>
          </div>
          <div className="meta" style={{ margin: '6px 0 10px' }}>
            <span>From {r.requestedBy?.name}</span><span>Approver {r.approverId?.name}</span><span>{fmtDateTime(r.createdAt)}</span>
          </div>
          {r.note && <p><b>Note:</b> {r.note}</p>}
          {r.items.map((it, i) => (
            <div className="item" key={i}>
              <div className="item-top"><span className="item-title">{it.title}</span><PriorityBadge priority={it.priority} /></div>
              <div className="meta"><span>{it.assigneeId?.name}</span><span>Due {fmtDate(it.dueDate)}</span></div>
            </div>
          ))}
          {r.decisionNote && <p className="muted">Decision note: {r.decisionNote}</p>}
          {r.status === 'pending' && (
            <div className="modal-actions" style={{ justifyContent: 'flex-start' }}>
              {tab === 'waiting' ? (
                <>
                  <button className="btn btn-primary" onClick={() => setDialog({ r, mode: 'approve' })}>Approve</button>
                  <button className="btn btn-danger" onClick={() => setDialog({ r, mode: 'reject' })}>Reject</button>
                </>
              ) : <button className="btn" onClick={() => setDialog({ r, mode: 'cancel' })}>Withdraw plan</button>}
            </div>
          )}
        </div>
      ))}

      {dialog && (dialog.mode === 'cancel' ? (
        <ConfirmDialog title="Withdraw plan" confirmLabel="Withdraw" message="Withdraw this plan? Nothing will be created." onClose={() => setDialog(null)}
          onConfirm={async () => { try { await api(`/delegation-requests/${dialog.r._id}/cancel`, { method: 'PATCH' }); toast('Plan withdrawn'); reload(); } catch (e) { toast(e.message, 'error'); } setDialog(null); }} />
      ) : <DecisionDialog request={dialog.r} mode={dialog.mode} onClose={() => setDialog(null)} onDone={() => { setDialog(null); reload(); }} />)}
    </>
  );
}
