import { useState } from 'react';
import { api } from './api.js';
const empty = { name: '', email: '', phone: '', message: '', team: 'sales' };
export default function EnquiryForm() {
  const [form, setForm] = useState(empty);
  const [submissionId, setSubmissionId] = useState(() => crypto.randomUUID());
  const [status, setStatus] = useState('');
  const [sending, setSending] = useState(false);
  const update = (field) => (e) => setForm((current) => ({ ...current, [field]: e.target.value }));
  async function submit(e) {
    e.preventDefault();
    if (sending) return;
    setSending(true); setStatus('');
    try {
      await api('/leads', { method: 'POST', body: { ...form, submission_id: submissionId } });
      setStatus('Thanks! Your enquiry has been received. Our team will be in touch.');
      setForm(empty); setSubmissionId(crypto.randomUUID());
    } catch (err) { setStatus(err.message || 'Something went wrong. Please try again.'); }
    finally { setSending(false); }
  }
  return <section className="form-page">
    <div className="eyebrow">WE'RE HERE TO HELP</div><h1>Let’s make something happen.</h1>
    <p className="muted intro">Tell us a little about what you need. The right team will get back to you shortly.</p>
    <form className="enquiry card" onSubmit={submit}>
      <div className="field"><label htmlFor="name">Your name</label><input id="name" autoComplete="name" placeholder="e.g. Alex Morgan" value={form.name} onChange={update('name')} required maxLength={120} /></div>
      <div className="field"><label htmlFor="email">Work email</label><input id="email" type="email" autoComplete="email" placeholder="alex@company.com" value={form.email} onChange={update('email')} required maxLength={254} /></div>
      <div className="field"><label htmlFor="phone">Phone <span className="optional">OPTIONAL</span></label><input id="phone" type="tel" autoComplete="tel" placeholder="+91 98765 43210" value={form.phone} onChange={update('phone')} maxLength={30} /></div>
      <div className="field"><label htmlFor="team">What can we help with?</label><select id="team" value={form.team} onChange={update('team')}><option value="sales">A new project</option><option value="accounts">Billing & accounts</option></select></div>
      <div className="field"><label htmlFor="message">A little about your enquiry</label><textarea id="message" placeholder="Share a few details so we can point you in the right direction..." value={form.message} onChange={update('message')} required minLength={2} maxLength={5000} rows={5} /></div>
      <button className="primary submit-button" type="submit" disabled={sending}>{sending ? 'Sending…' : 'Send enquiry'} <span aria-hidden="true">↗</span></button>
      <p className="privacy-note">Your details will only be used to respond to this enquiry.</p>
    </form>
    {status && <p className={status.startsWith('Thanks') ? 'success status' : 'error status'} role="status">{status}</p>}
  </section>;
}
