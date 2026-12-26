import { useEffect, useState } from 'react';
import { api, getUser, setUser } from './api.js';
import Dashboard from './Dashboard.jsx';
import LeadList from './LeadList.jsx';
import LeadDetail from './LeadDetail.jsx';
import EnquiryForm from './EnquiryForm.jsx';
export default function App() {
  const [users, setUsers] = useState([]);
  const [userId, setUserId] = useState(getUser());
  const [page, setPage] = useState({ name: 'dashboard' });
  useEffect(() => { api('/users').then(setUsers).catch(() => setUsers([])); }, []);
  function switchUser(id) { setUser(id); setUserId(id); setPage({ name: 'leads' }); }
  const activePage = (name) => page.name === name ? 'active' : '';
  return <div className="shell">
    <header className="topbar">
      <button className="brand" onClick={() => setPage({ name: 'dashboard' })} aria-label="Lead Desk home"><span className="brand-mark">L</span><span>lead<span className="brand-light">desk</span><small>ENQUIRY MANAGEMENT</small></span></button>
      <nav aria-label="Main navigation"><button className={activePage('dashboard')} onClick={() => setPage({ name: 'dashboard' })}>Overview</button><button className={activePage('leads') || activePage('lead')} onClick={() => setPage({ name: 'leads' })}>Leads</button><button className={activePage('form')} onClick={() => setPage({ name: 'form' })}>Enquiry form</button></nav>
      <label className="user-picker"><span>WORKSPACE</span><select value={userId} onChange={(e) => switchUser(Number(e.target.value))} aria-label="Signed in as">{users.map((u) => <option key={u.id} value={u.id}>{u.name} · {u.role}</option>)}</select></label>
    </header>
    <main>{page.name === 'dashboard' && <Dashboard />}{page.name === 'leads' && <LeadList key={userId} onOpen={(id) => setPage({ name: 'lead', id })} />}{page.name === 'lead' && <LeadDetail id={page.id} onBack={() => setPage({ name: 'leads' })} />}{page.name === 'form' && <EnquiryForm />}</main>
    <footer>LEAD DESK <span>·</span> A clearer way to manage every conversation.</footer>
  </div>;
}
