import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, tokenStore } from '../api.js';
import { useAuth } from '../auth.jsx';
import { ConfirmDialog, Field, PasswordInput, RoleBadge, useToast } from '../components/ui.jsx';

export default function Profile() {
  const { user, company, refresh, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [name, setName] = useState(user.name);
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [nameErr, setNameErr] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [confirmOut, setConfirmOut] = useState(false);

  const saveName = async (e) => {
    e.preventDefault(); setNameErr('');
    try { await api('/users/me', { method: 'PATCH', body: { name: name.trim() } }); await refresh(); toast('Name updated'); }
    catch (x) { setNameErr(x.message); }
  };
  const savePw = async (e) => {
    e.preventDefault(); setPwErr('');
    try {
      const r = await api('/auth/change-password', { method: 'POST', body: pw });
      tokenStore.set(r.token);
      setPw({ currentPassword: '', newPassword: '' }); toast('Password changed');
    } catch (x) { setPwErr(x.message); }
  };

  return (
    <>
      <div className="page-head"><h1>My profile</h1><button className="btn" onClick={() => setConfirmOut(true)}>Sign out</button></div>
      <div className="card">
        <p><b>{user.email}</b> <RoleBadge role={user.role} /></p>
        <p className="muted">{company?.name}{user.department ? ` - ${user.department}` : ''}</p>
        <form onSubmit={saveName}>
          {nameErr && <div className="alert alert-error">{nameErr}</div>}
          <Field label="Name" htmlFor="pn"><input id="pn" value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <button className="btn btn-primary" disabled={name.trim().length < 2 || name.trim() === user.name}>Save name</button>
        </form>
      </div>
      <form className="card" onSubmit={savePw}>
        <h3>Change password</h3>
        {pwErr && <div className="alert alert-error" role="alert">{pwErr}</div>}
        <Field label="Current password" htmlFor="cp"><PasswordInput id="cp" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} /></Field>
        <Field label="New password" htmlFor="np" hint="At least 8 characters with a letter and a number."><PasswordInput id="np" autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} /></Field>
        <button className="btn btn-primary" disabled={!pw.currentPassword || !pw.newPassword}>Change password</button>
      </form>
      {confirmOut && <ConfirmDialog title="Sign out" message="Do you want to sign out?" confirmLabel="Sign out" onClose={() => setConfirmOut(false)} onConfirm={() => { logout(); navigate('/login'); }} />}
    </>
  );
}
