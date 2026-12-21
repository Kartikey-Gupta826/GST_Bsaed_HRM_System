import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Field, PasswordInput, Spinner } from '../components/ui.jsx';
import { ROLE_LABEL } from '../utils.js';

export default function AcceptInvite() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const { acceptInvite } = useAuth();
  const navigate = useNavigate();
  const [invite, setInvite] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [form, setForm] = useState({ name: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return setLoadError('This invite link is missing its token.');
    api(`/invites/verify/${encodeURIComponent(token)}`).then((d) => setInvite(d.invite), (e) => setLoadError(e.message));
  }, [token]);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.name.trim().length < 2) return setError('Enter your name');
    if (form.password !== form.confirm) return setError('Passwords do not match');
    setBusy(true);
    try {
      await acceptInvite({ token, name: form.name.trim(), password: form.password });
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (loadError) return <div className="auth-wrap"><div className="auth-card"><h1>Invite problem</h1><div className="alert alert-error">{loadError}</div><Link to="/login">Go to sign in</Link></div></div>;
  if (!invite) return <Spinner />;

  return (
    <div className="auth-wrap">
      <form className="auth-card" onSubmit={submit}>
        <h1>Join {invite.companyName}</h1>
        <p className="sub">You were invited as <b>{ROLE_LABEL[invite.role]}</b>{invite.department ? ` in ${invite.department}` : ''}.</p>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <Field label="Email"><input value={invite.email} disabled /></Field>
        <Field label="Your name" htmlFor="name"><input id="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <Field label="Password" htmlFor="password" hint="At least 8 characters with a letter and a number.">
          <PasswordInput id="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </Field>
        <Field label="Confirm password" htmlFor="confirm">
          <PasswordInput id="confirm" autoComplete="new-password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
        </Field>
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Joining...' : 'Join company'}</button>
      </form>
    </div>
  );
}
