import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { Field, PasswordInput, useToast } from '../components/ui.jsx';

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      setResult(await api('/auth/forgot-password', { method: 'POST', body: { email: email.trim() } }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const devPath = result?.resetLink ? `/reset-password${result.resetLink.slice(result.resetLink.indexOf('?'))}` : null;

  return (
    <div className="auth-wrap">
      <form className="auth-card" onSubmit={submit}>
        <h1>Forgot password</h1>
        <p className="sub">Enter your email and we will create a reset link.</p>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        {result && <div className="alert alert-ok">{result.message}</div>}
        {devPath && <p>Demo mode (no email service): <Link to={devPath}>open the reset link</Link></p>}
        <Field label="Email" htmlFor="email">
          <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <button className="btn btn-primary btn-block" disabled={busy || !email}>{busy ? 'Sending...' : 'Send reset link'}</button>
        <div className="auth-links"><Link to="/login">Back to sign in</Link></div>
      </form>
    </div>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const navigate = useNavigate();
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (password !== confirm) return setError('Passwords do not match');
    setBusy(true);
    try {
      await api('/auth/reset-password', { method: 'POST', body: { token, password } });
      toast('Password updated. Please sign in.');
      navigate('/login');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!token) return <div className="auth-wrap"><div className="auth-card"><h1>Invalid link</h1><p>This reset link is missing its token.</p><Link to="/forgot-password">Request a new link</Link></div></div>;

  return (
    <div className="auth-wrap">
      <form className="auth-card" onSubmit={submit}>
        <h1>Set a new password</h1>
        <p className="sub">At least 8 characters with a letter and a number.</p>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <Field label="New password" htmlFor="password">
          <PasswordInput id="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <Field label="Confirm password" htmlFor="confirm">
          <PasswordInput id="confirm" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </Field>
        <button className="btn btn-primary btn-block" disabled={busy || !password}>{busy ? 'Saving...' : 'Update password'}</button>
      </form>
    </div>
  );
}
