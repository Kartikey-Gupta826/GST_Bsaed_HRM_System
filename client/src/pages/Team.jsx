import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { ConfirmDialog, EmptyState, ErrorBox, Field, Modal, RoleBadge, Spinner, useLoad, useToast } from '../components/ui.jsx';
import { ROLE_LABEL, ROLE_RANK, fmtDate } from '../utils.js';

const inviteRoles = (actorRole) => (actorRole === 'admin' ? ['manager', 'team_lead', 'employee'] : ['team_lead', 'employee']);

function InviteDialog({ onClose, onDone }) {
  const { user, company } = useAuth();
  const { data } = useLoad(() => api('/users', { query: { isActive: 'true' } }), []);
  const [form, setForm] = useState({ email: '', role: inviteRoles(user.role)[inviteRoles(user.role).length - 1], managerId: user.id, department: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState('');
  const toast = useToast();
  const managers = (data?.users || []).filter((u) => ROLE_RANK[u.role] > ROLE_RANK[form.role]);

  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (!/^\S+@\S+\.\S+$/.test(form.email)) return setErr('Enter a valid email');
    setBusy(true);
    try {
      const r = await api('/invites', { method: 'POST', body: { email: form.email.trim(), role: form.role, managerId: form.managerId || undefined, department: form.department.trim() || undefined } });
      setLink(r.inviteLink);
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };

  if (link) {
    return (
      <Modal title="Invite created" onClose={onDone}>
        <p>Share this link with {form.email}. It is shown only once and expires in 7 days.</p>
        <div className="copy-box">
          <input readOnly value={link} aria-label="Invite link" onFocus={(e) => e.target.select()} />
          <button className="btn" onClick={() => navigator.clipboard?.writeText(link).then(() => toast('Link copied'), () => toast('Select and copy the link', 'error'))}>Copy</button>
        </div>
        <div className="modal-actions"><button className="btn btn-primary" onClick={onDone}>Done</button></div>
      </Modal>
    );
  }
  return (
    <Modal title="Invite an employee" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        {err && <div className="alert alert-error" role="alert">{err}</div>}
        <Field label="Email" htmlFor="ie"><input id="ie" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
        <div className="row">
          <Field label="Role" htmlFor="ir">
            <select id="ir" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value, managerId: '' })}>
              {inviteRoles(user.role).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
            </select>
          </Field>
          <Field label="Reports to" htmlFor="im">
            <select id="im" value={form.managerId} onChange={(e) => setForm({ ...form, managerId: e.target.value })}>
              <option value="">Select a manager</option>
              {managers.map((m) => <option key={m._id} value={m._id}>{m.name} ({ROLE_LABEL[m.role]})</option>)}
            </select>
          </Field>
        </div>
        <Field label="Department (optional)" htmlFor="id">
          <input id="id" list="inv-dept" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
          <datalist id="inv-dept">{(company?.departments || []).map((d) => <option key={d} value={d} />)}</datalist>
        </Field>
        <div className="modal-actions"><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy}>{busy ? 'Creating...' : 'Create invite'}</button></div>
      </form>
    </Modal>
  );
}

function EditDialog({ target, users, onClose, onDone }) {
  const { company } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ name: target.name, role: target.role, managerId: target.managerId?._id || target.managerId || '', department: target.department || '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const managers = users.filter((u) => u.isActive && u._id !== target._id && ROLE_RANK[u.role] > ROLE_RANK[form.role]);

  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      await api(`/users/${target._id}`, { method: 'PATCH', body: { name: form.name.trim(), role: form.role, managerId: form.managerId || undefined, department: form.department.trim() || null } });
      toast('Employee updated'); onDone();
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <Modal title={`Edit ${target.name}`} onClose={onClose}>
      <form onSubmit={submit}>
        {err && <div className="alert alert-error" role="alert">{err}</div>}
        <Field label="Name" htmlFor="en"><input id="en" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <div className="row">
          <Field label="Role" htmlFor="er">
            <select id="er" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value, managerId: '' })}>
              {['manager', 'team_lead', 'employee'].map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
            </select>
          </Field>
          <Field label="Reports to" htmlFor="em">
            <select id="em" value={form.managerId} onChange={(e) => setForm({ ...form, managerId: e.target.value })}>
              <option value="">Company admin (default)</option>
              {managers.map((m) => <option key={m._id} value={m._id}>{m.name} ({ROLE_LABEL[m.role]})</option>)}
            </select>
          </Field>
        </div>
        <Field label="Department" htmlFor="ed">
          <input id="ed" list="edit-dept" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
          <datalist id="edit-dept">{(company?.departments || []).map((d) => <option key={d} value={d} />)}</datalist>
        </Field>
        <div className="modal-actions"><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy}>Save</button></div>
      </form>
    </Modal>
  );
}

export default function Team() {
  const { user, isAdmin, canInvite } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState('people');
  const [dialog, setDialog] = useState(null);
  const [search, setSearch] = useState('');
  const users$ = useLoad(() => api('/users', { query: { search } }), [search]);
  const invites$ = useLoad(() => (canInvite ? api('/invites') : Promise.resolve({ invites: [] })), [canInvite]);

  const toggleActive = async (u) => {
    try { await api(`/users/${u._id}/${u.isActive ? 'deactivate' : 'reactivate'}`, { method: 'PATCH' }); toast(u.isActive ? 'Employee deactivated' : 'Employee reactivated'); users$.reload(); }
    catch (e) { toast(e.message, 'error'); }
    setDialog(null);
  };

  return (
    <>
      <div className="page-head">
        <h1>Team</h1>
        {canInvite && <button className="btn btn-primary" onClick={() => setDialog({ type: 'invite' })}>Invite employee</button>}
      </div>
      {canInvite && (
        <div className="tabs">
          <button className={`tab ${tab === 'people' ? 'active' : ''}`} onClick={() => setTab('people')}>People</button>
          <button className={`tab ${tab === 'invites' ? 'active' : ''}`} onClick={() => setTab('invites')}>Invites</button>
        </div>
      )}

      {tab === 'people' && (
        <>
          <div className="filters"><input className="grow" type="search" placeholder="Search by name" aria-label="Search people" onKeyDown={(e) => e.key === 'Enter' && setSearch(e.target.value.trim())} onBlur={(e) => setSearch(e.target.value.trim())} /></div>
          {users$.loading && !users$.data ? <Spinner /> : users$.error ? <ErrorBox message={users$.error} onRetry={users$.reload} /> : users$.data.users.length === 0 ? <EmptyState title="No people found" /> : (
            <div className="card">
              {users$.data.users.map((u) => (
                <div className="item" key={u._id}>
                  <div className="item-top">
                    <span className="item-title">{u.name} <RoleBadge role={u.role} /> {!u.isActive && <span className="badge b-bad">Inactive</span>}</span>
                    {isAdmin && u.role !== 'admin' && (
                      <span style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-sm" onClick={() => setDialog({ type: 'edit', u })}>Edit</button>
                        <button className="btn btn-sm" onClick={() => setDialog({ type: 'active', u })}>{u.isActive ? 'Deactivate' : 'Reactivate'}</button>
                      </span>
                    )}
                  </div>
                  <div className="meta"><span>{u.email}</span>{u.department && <span>{u.department}</span>}{u.managerId?.name && <span>Reports to {u.managerId.name}</span>}</div>
                </div>
              ))}
            </div>
          )}
          {!isAdmin && <p className="muted">You can see yourself and the people who report to you.</p>}
        </>
      )}

      {tab === 'invites' && (
        invites$.loading ? <Spinner /> : invites$.error ? <ErrorBox message={invites$.error} onRetry={invites$.reload} /> : invites$.data.invites.length === 0 ? <EmptyState title="No invites yet" /> : (
          <div className="card">
            {invites$.data.invites.map((i) => (
              <div className="item" key={i._id}>
                <div className="item-top">
                  <span className="item-title">{i.email} <RoleBadge role={i.role} /></span>
                  <span className={`badge ${i.status === 'accepted' ? 'b-ok' : i.status === 'pending' ? 'b-warn' : 'b-bad'}`}>{i.status}</span>
                </div>
                <div className="meta"><span>Reports to {i.managerId?.name || '-'}</span><span>Expires {fmtDate(i.expiresAt)}</span></div>
                {i.status === 'pending' && <div><button className="btn btn-sm" onClick={() => setDialog({ type: 'revoke', i })}>Revoke</button></div>}
              </div>
            ))}
          </div>
        )
      )}

      {dialog?.type === 'invite' && <InviteDialog onClose={() => setDialog(null)} onDone={() => { setDialog(null); invites$.reload(); }} />}
      {dialog?.type === 'edit' && <EditDialog target={dialog.u} users={users$.data?.users || []} onClose={() => setDialog(null)} onDone={() => { setDialog(null); users$.reload(); }} />}
      {dialog?.type === 'active' && (
        <ConfirmDialog title={dialog.u.isActive ? 'Deactivate employee' : 'Reactivate employee'} danger={dialog.u.isActive}
          confirmLabel={dialog.u.isActive ? 'Deactivate' : 'Reactivate'}
          message={dialog.u.isActive ? `${dialog.u.name} will no longer be able to sign in. You can reactivate them later.` : `Allow ${dialog.u.name} to sign in again?`}
          onClose={() => setDialog(null)} onConfirm={() => toggleActive(dialog.u)} />
      )}
      {dialog?.type === 'revoke' && (
        <ConfirmDialog title="Revoke invite" danger confirmLabel="Revoke" message={`Revoke the invite for ${dialog.i.email}?`} onClose={() => setDialog(null)}
          onConfirm={async () => { try { await api(`/invites/${dialog.i._id}`, { method: 'DELETE' }); toast('Invite revoked'); invites$.reload(); } catch (e) { toast(e.message, 'error'); } setDialog(null); }} />
      )}
    </>
  );
}
