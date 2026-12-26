import { useEffect, useState } from 'react';
import { api } from './api.js';
export default function Dashboard() {
  const [stats, setStats] = useState(null); const [digest, setDigest] = useState(null); const [error, setError] = useState(''); const [sending, setSending] = useState(false);
  useEffect(() => { let active = true; const load = () => api('/stats').then((data) => { if (active) setStats(data); }).catch((e) => { if (active) setError(e.message); }); load(); const timer = setInterval(load, 30000); return () => { active = false; clearInterval(timer); }; }, []);
  async function sendDigest() { if (sending) return; setSending(true); setError(''); try { setDigest(await api('/internal/digest', { method: 'POST' })); } catch (e) { setError(e.message); } finally { setSending(false); } }
  return <section><div className="page-heading"><div><div className="eyebrow">YOUR WORKSPACE</div><h1>Good work starts here.</h1><p className="muted">A quick look at the enquiries coming your way.</p></div><span className="live-pill"><i /> LIVE OVERVIEW</span></div>
    <div className="stats-grid"><div className="stat-card"><span className="stat-icon">↗</span><span className="stat-label">NEW ENQUIRIES TODAY</span><strong>{stats ? stats.leadsToday : '—'}</strong><small>Across all teams · IST</small></div>
      <div className="stat-card accent-card"><span className="stat-icon">✉</span><span className="stat-label">DAILY DIGEST</span><strong className="digest-title">Stay in the loop.</strong><small>Send yesterday’s lead summary to the sales head.</small><button className="primary" onClick={sendDigest} disabled={sending}>{sending ? 'Sending…' : 'Send summary now'} <span aria-hidden="true">↗</span></button></div></div>
    {digest && <p className="success status" role="status">Summary for {digest.date} sent to the outbox · {digest.count} {digest.count === 1 ? 'lead' : 'leads'} included.</p>}{error && <p className="error status" role="alert">{error}</p>}
    <div className="tip-card"><span>✦</span><div><strong>Every enquiry deserves a thoughtful reply.</strong><p>Use the Leads workspace to review conversations, assign follow-ups and keep your team in sync.</p></div></div></section>;
}
