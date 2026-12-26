import { useEffect, useMemo, useState } from 'react';
import { api, formatIST } from './api.js';
export default function LeadList({ onOpen }) {
  const [leads, setLeads] = useState(null); const [error, setError] = useState(''); const [query, setQuery] = useState('');
  const load = () => { setError(''); api('/leads').then(setLeads).catch((e) => setError(e.message)); };
  useEffect(() => { load(); }, []);
  const filtered = useMemo(() => (leads || []).filter((lead) => [lead.name, lead.email, lead.team, lead.owner_name].join(' ').toLowerCase().includes(query.toLowerCase())), [leads, query]);
  if (error) return <section><h1>Leads</h1><p className="error">{error}</p><button onClick={load}>Try again</button></section>;
  if (!leads) return <p className="muted">Loading your leads…</p>;
  return <section>
    <div className="page-heading"><div><div className="eyebrow">CONVERSATIONS</div><h1>Your leads.</h1><p className="muted">{leads.length} {leads.length === 1 ? 'enquiry' : 'enquiries'} in your workspace.</p></div><button onClick={load}>↻ Refresh</button></div>
    <div className="list-toolbar"><label className="search-box"><span>⌕</span><input aria-label="Search leads" placeholder="Search by name, email, team or owner…" value={query} onChange={(e) => setQuery(e.target.value)} /></label><span className="muted result-count">{filtered.length} shown</span></div>
    {filtered.length === 0 ? <div className="empty-state"><strong>{query ? 'No matching leads' : 'No leads just yet'}</strong><p>{query ? 'Try another name, email or team.' : 'New enquiries will appear here as soon as they arrive.'}</p></div> :
    <div className="table-wrap"><table><thead><tr><th>Contact</th><th>Team</th><th>Owner</th><th>Notes</th><th>Received</th><th></th></tr></thead><tbody>
      {filtered.map((lead) => <tr key={lead.id} onClick={() => onOpen(lead.id)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(lead.id); } }}>
        <td><strong className="contact-name">{lead.name}</strong><small className="contact-email">{lead.email}</small></td><td><span className={`team-tag ${lead.team}`}>{lead.team}</span></td><td>{lead.owner_name ?? 'Unassigned'}</td><td>{lead.notes_count}</td><td>{formatIST(lead.created_at)}</td><td className="open-arrow">↗</td>
      </tr>)}
    </tbody></table></div>}
  </section>;
}
