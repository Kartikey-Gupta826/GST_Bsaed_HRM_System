import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Field, useToast } from '../components/ui.jsx';
import { fmtDate, fmtDateTime } from '../utils.js';

export default function Company() {
  const { company, refresh, isAdmin } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(company.name);
  const [departments, setDepartments] = useState(company.departments || []);
  const [dept, setDept] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const gst = company.gstDetails || {};
  const verified = company.verification?.isVerified;

  const addDept = () => {
    const v = dept.trim();
    if (v && !departments.some((d) => d.toLowerCase() === v.toLowerCase())) setDepartments([...departments, v]);
    setDept('');
  };
  const save = async (e) => {
    e.preventDefault(); setError(''); setBusy(true);
    try { await api('/company', { method: 'PATCH', body: { name: name.trim(), departments } }); await refresh(); toast('Company updated'); }
    catch (x) { setError(x.message); } finally { setBusy(false); }
  };

  return (
    <>
      <div className="page-head"><h1>Company</h1></div>

      <div className="card">
        <div className="item-top"><h3 style={{ margin: 0 }}>GST details</h3>
          <span className={`badge ${verified ? 'b-ok' : 'b-warn'}`}>{verified ? 'Verified on GST portal' : 'Not verified'}</span>
        </div>
        <dl className="kv" style={{ marginTop: 12 }}>
          <dt>GSTIN</dt><dd>{company.gstin}</dd>
          {verified ? (
            <>
              <dt>Legal name</dt><dd>{gst.legalName || '-'}</dd>
              <dt>Trade name</dt><dd>{gst.tradeName || '-'}</dd>
              <dt>Registration date</dt><dd>{gst.registrationDate || '-'}</dd>
              <dt>Constitution</dt><dd>{gst.constitutionOfBusiness || '-'}</dd>
              <dt>GST status</dt><dd>{gst.gstStatus || '-'}</dd>
              <dt>Principal place of business</dt><dd>{gst.principalPlaceOfBusiness || '-'}</dd>
              <dt>Source</dt><dd>{company.verification.source} on {fmtDateTime(company.verification.verifiedAt)}</dd>
            </>
          ) : <><dt>Status</dt><dd className="muted">The GSTIN was entered at signup and has not been checked against the GST portal.</dd></>}
          <dt>Created</dt><dd>{fmtDate(company.createdAt)}</dd>
        </dl>
      </div>

      <form className="card" onSubmit={save}>
        <h3>Workspace settings</h3>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <Field label="Company name" htmlFor="cn"><input id="cn" value={name} disabled={!isAdmin} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Departments" htmlFor="dept" hint={isAdmin ? 'Used as suggestions when creating tasks and inviting people.' : undefined}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
            {departments.length === 0 && <span className="muted">No departments yet.</span>}
            {departments.map((d) => (
              <span className="badge role" key={d}>{d}{isAdmin && <button type="button" aria-label={`Remove ${d}`} onClick={() => setDepartments(departments.filter((x) => x !== d))} style={{ border: 0, background: 'none', cursor: 'pointer', marginLeft: 4 }}>&times;</button>}</span>
            ))}
          </div>
          {isAdmin && (
            <div className="copy-box">
              <input id="dept" value={dept} maxLength={80} onChange={(e) => setDept(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addDept(); } }} placeholder="e.g. Finance" />
              <button type="button" className="btn" onClick={addDept}>Add</button>
            </div>
          )}
        </Field>
        {isAdmin && <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Save changes'}</button>}
      </form>
    </>
  );
}
