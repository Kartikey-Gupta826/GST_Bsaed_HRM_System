import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';

export default function GstVerify({ gstin, value, onChange }) {
  const [phase, setPhase] = useState('idle');
  const [image, setImage] = useState('');
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [attemptsLeft, setAttemptsLeft] = useState(null);
  const lookup = useRef(null);
  const inputRef = useRef(null);

  const release = () => {
    const l = lookup.current;
    lookup.current = null;
    if (l) api(`/gst/lookups/${l.id}`, { method: 'DELETE', headers: { 'x-lookup-token': l.token } }).catch(() => {});
  };

  useEffect(() => () => release(), []);

  useEffect(() => { reset(true); }, [gstin]);

  function reset(callRelease = true) {
    if (callRelease) release();
    setPhase('idle'); setImage(''); setText(''); setNote(''); setError(''); setAttemptsLeft(null);
    if (value) onChange(null);
  }

  const start = async () => {
    setError(''); setNote(''); setText(''); setPhase('opening');
    try {
      const d = await api('/gst/lookups', { method: 'POST', body: { gstin } });
      lookup.current = { id: d.lookup.id, token: d.lookupToken };
      setImage(d.captchaImage); setAttemptsLeft(d.attemptsLeft); setPhase('captcha');
      setTimeout(() => inputRef.current?.focus(), 50);
    } catch (e) { setError(e.message); setPhase('error'); }
  };

  const submit = async (ev) => {
    ev.preventDefault();
    const l = lookup.current;
    if (!l) return;
    if (!/^[A-Za-z0-9]{3,10}$/.test(text.trim())) return setError('Type the letters and numbers shown in the image');
    setError(''); setNote(''); setPhase('submitting');
    try {
      const d = await api(`/gst/lookups/${l.id}/captcha`, { method: 'POST', body: { captcha: text.trim() }, headers: { 'x-lookup-token': l.token } });
      if (d.retry) {
        setImage(d.captchaImage); setAttemptsLeft(d.attemptsLeft); setNote(`${d.message} ${d.attemptsLeft} attempt(s) left.`); setText(''); setPhase('captcha');
        setTimeout(() => inputRef.current?.focus(), 50);
        return;
      }
      onChange({ lookupId: d.lookup.id, lookupToken: l.token, details: d.lookup.details });
      lookup.current = null; setPhase('idle');
    } catch (e) {
      lookup.current = null;
      setError(e.message); setPhase('error');
    }
  };

  if (value) {
    const d = value.details || {};
    return (
      <div className="card" style={{ background: '#f6fef9', borderColor: '#abefc6' }}>
        <div className="item-top"><b>Verified on the GST portal</b><span className="badge b-ok">Verified</span></div>
        <p className="muted" style={{ margin: '4px 0 10px' }}>Check that these details belong to your company.</p>
        <dl className="kv">
          <dt>Legal name</dt><dd>{d.legalName || '-'}</dd>
          <dt>Trade name</dt><dd>{d.tradeName || '-'}</dd>
          <dt>GST status</dt><dd>{d.gstStatus || '-'}</dd>
          <dt>Constitution</dt><dd>{d.constitutionOfBusiness || '-'}</dd>
          <dt>Registered on</dt><dd>{d.registrationDate || '-'}</dd>
          <dt>Principal place</dt><dd>{d.principalPlaceOfBusiness || '-'}</dd>
        </dl>
        <button type="button" className="btn btn-sm" onClick={() => reset(true)}>Wrong company? Change GSTIN</button>
      </div>
    );
  }

  return (
    <div className="card" style={{ padding: 14 }}>
      <b>Verify your GSTIN</b>
      <p className="muted" style={{ margin: '4px 0 10px' }}>We check it on the official GST portal. You will type the CAPTCHA shown by the portal.</p>
      {error && <div className="alert alert-error" role="alert">{error}</div>}

      {(phase === 'idle' || phase === 'error') && (
        <button type="button" className="btn btn-primary" onClick={start}>{phase === 'error' ? 'Try again' : 'Verify GSTIN'}</button>
      )}
      {phase === 'opening' && <p className="muted" role="status">Contacting the GST portal... this can take up to 30 seconds.</p>}

      {(phase === 'captcha' || phase === 'submitting') && (
        <div>
          {note && <div className="alert alert-warn" role="alert">{note}</div>}
          <div style={{ background: '#fff', border: '1px solid var(--border)', borderRadius: 8, padding: 8, display: 'inline-block', marginBottom: 10 }}>
            <img src={image} alt="CAPTCHA from the GST portal" style={{ display: 'block', maxWidth: '100%', height: 'auto' }} />
          </div>
          <div className="field">
            <label htmlFor="captcha">Type the characters shown above</label>
            <input id="captcha" ref={inputRef} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') submit(e); }} autoComplete="off" autoCapitalize="off" spellCheck="false" maxLength={10} disabled={phase === 'submitting'} />
            {attemptsLeft !== null && <small className="muted">Attempts left: {attemptsLeft}. The image expires after a few minutes.</small>}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" onClick={submit} disabled={phase === 'submitting'}>{phase === 'submitting' ? 'Checking...' : 'Submit CAPTCHA'}</button>
            <button type="button" className="btn" onClick={() => reset(true)} disabled={phase === 'submitting'}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}
