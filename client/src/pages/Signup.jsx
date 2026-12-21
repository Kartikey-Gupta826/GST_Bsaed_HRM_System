import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { Field, PasswordInput } from '../components/ui.jsx';
import { GSTIN_REGEX } from '../utils.js';
import GstVerify from '../components/GstVerify.jsx';

const GST_REQUIRED = import.meta.env.VITE_GST_REQUIRED !== 'false';

export default function Signup() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ companyName: '', gstin: '', name: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [verification, setVerification] = useState(null);
  const set = (k) => (e) => setForm({ ...form, [k]: k === 'gstin' ? e.target.value.toUpperCase() : e.target.value });

  const validate = () => {
    const e = {};
    if (form.companyName.trim().length < 2) e.companyName = 'Enter your company name';
    if (!GSTIN_REGEX.test(form.gstin.trim())) e.gstin = 'Enter a valid 15-character GSTIN, e.g. 27ABCDE1234F1Z5';
    if (GST_REQUIRED && !verification) e.gstin = e.gstin || 'Verify your GSTIN on the GST portal first';
    if (form.name.trim().length < 2) e.name = 'Enter your name';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) e.email = 'Enter a valid email';
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) e.password = 'At least 8 characters with a letter and a number';
    if (form.confirm !== form.password) e.confirm = 'Passwords do not match';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    setError('');
    if (!validate()) return;
    setBusy(true);
    try {
      await signup({
        companyName: form.companyName.trim(), gstin: form.gstin.trim(),
        name: form.name.trim(), email: form.email.trim(), password: form.password,
        ...(verification && { lookupId: verification.lookupId, lookupToken: verification.lookupToken }),
      });
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <form className="auth-card" onSubmit={submit} noValidate>
        <h1>Create your company</h1>
        <p className="sub">You will be the company admin.</p>
        {error && <div className="alert alert-error form-error" role="alert">{error}</div>}
        <Field label="Company name" htmlFor="companyName" error={errors.companyName}>
          <input id="companyName" value={form.companyName} onChange={set('companyName')} />
        </Field>
        <Field label="GSTIN" htmlFor="gstin" error={errors.gstin}>
          <input id="gstin" maxLength={15} value={form.gstin} onChange={set('gstin')} autoCapitalize="characters" spellCheck="false" disabled={Boolean(verification)} />
        </Field>
        {GSTIN_REGEX.test(form.gstin.trim()) && <GstVerify gstin={form.gstin.trim()} value={verification} onChange={setVerification} />}
        <Field label="Your name" htmlFor="name" error={errors.name}>
          <input id="name" autoComplete="name" value={form.name} onChange={set('name')} />
        </Field>
        <Field label="Work email" htmlFor="email" error={errors.email}>
          <input id="email" type="email" autoComplete="email" value={form.email} onChange={set('email')} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password}>
          <PasswordInput id="password" autoComplete="new-password" value={form.password} onChange={set('password')} />
        </Field>
        <Field label="Confirm password" htmlFor="confirm" error={errors.confirm}>
          <PasswordInput id="confirm" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} />
        </Field>
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Creating...' : 'Create company'}</button>
        <div className="auth-links"><span>Already have an account? <Link to="/login">Sign in</Link></span></div>
      </form>
    </div>
  );
}
