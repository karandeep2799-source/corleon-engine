'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import './business-os.css';

type Section = 'Overview' | 'AI Command' | 'CRM' | 'Finance' | 'Automations' | 'AI Agents' | 'Governance';
type RecordItem = { id: number; name: string; detail: string; amount?: string; status: string };

const nav: { label: Section; icon: string }[] = [
  { label: 'Overview', icon: '◫' }, { label: 'AI Command', icon: '✳' },
  { label: 'CRM', icon: '♙' }, { label: 'Finance', icon: '₹' },
  { label: 'Automations', icon: '⌁' }, { label: 'AI Agents', icon: '◈' },
  { label: 'Governance', icon: '⛨' },
];

const initialLeads: RecordItem[] = [
  { id: 1, name: 'Aarav Mehta', detail: 'Website enquiry · 2 hours ago', amount: '₹48,000', status: 'New' },
  { id: 2, name: 'Mira Kapoor', detail: 'WhatsApp · Yesterday', amount: '₹1,25,000', status: 'Contacted' },
  { id: 3, name: 'Northstar Studio', detail: 'Referral · 2 days ago', amount: '₹76,500', status: 'Qualified' },
];
const initialApprovals = [
  { id: 1, title: 'Send payment reminder', detail: 'Aarav Mehta · WhatsApp message', risk: 'External communication' },
  { id: 2, title: 'Issue invoice INV-2026-014', detail: 'Northstar Studio · ₹76,500', risk: 'Financial document' },
];

function Metric({ label, value, change, tone = 'up' }: { label: string; value: string; change: string; tone?: string }) {
  return <article className="bo-card metric"><div className="metric-top"><span>{label}</span><span className="metric-icon">↗</span></div><strong>{value}</strong><small className={tone}>{change}</small></article>;
}

export default function BusinessOSPage() {
  const [section, setSection] = useState<Section>('Overview');
  const [dark, setDark] = useState(true);
  const [query, setQuery] = useState('');
  const [leads, setLeads] = useState(initialLeads);
  const [approvals, setApprovals] = useState(initialApprovals);
  const [modal, setModal] = useState<'lead' | 'expense' | 'task' | null>(null);
  const [toast, setToast] = useState('');
  const [formName, setFormName] = useState('');
  const [formValue, setFormValue] = useState('');

  const filteredLeads = useMemo(() => leads.filter((lead) => (lead.name + lead.detail).toLowerCase().includes(query.toLowerCase())), [leads, query]);

  function submitQuickEntry() {
    if (!formName.trim()) return;
    if (modal === 'lead') setLeads((items) => [{ id: Date.now(), name: formName.trim(), detail: 'Added just now · Manual entry', amount: formValue ? '₹' + formValue : '—', status: 'New' }, ...items]);
    setToast(modal === 'lead' ? 'Lead added to this preview.' : modal === 'expense' ? 'Expense captured in this preview.' : 'Task added to this preview.');
    setModal(null); setFormName(''); setFormValue('');
    window.setTimeout(() => setToast(''), 3200);
  }

  function decideApproval(id: number, decision: 'Approved' | 'Rejected') {
    setApprovals((items) => items.filter((item) => item.id !== id));
    setToast(decision + ' in preview only — no external action was executed.');
    window.setTimeout(() => setToast(''), 4200);
  }

  return (
    <main className={dark ? 'business-os dark' : 'business-os light'}>
      <aside className="sidebar">
        <Link className="brand" href="/"><span className="brand-mark">C</span><span>corleon<span className="brand-light">.</span><small>BUSINESS OS</small></span></Link>
        <div className="workspace-switch"><span className="workspace-avatar">R</span><span><b>My Business</b><small>Owner workspace</small></span><span className="chevron">⌄</span></div>
        <p className="nav-caption">WORKSPACE</p>
        <nav className="side-nav">{nav.map((item) => <button key={item.label} className={section === item.label ? 'nav-item active' : 'nav-item'} onClick={() => setSection(item.label)}><span className="nav-icon">{item.icon}</span>{item.label}{item.label === 'Governance' && <span className="nav-lock">●</span>}</button>)}</nav>
        <div className="sidebar-bottom"><div className="plan-card"><span className="plan-spark">✳</span><b>Your business, in sync.</b><p>Bring customers, cash flow and AI workflows into one calm workspace.</p><button onClick={() => setSection('AI Command')}>Explore AI Command <span>→</span></button></div><div className="profile"><span className="profile-avatar">RO</span><span><b>Business Owner</b><small>Administrator</small></span><button aria-label="Profile menu">···</button></div></div>
      </aside>

      <section className="main-panel">
        <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <b>{section}</b></div><div className="top-actions"><span className="preview-pill"><i /> PREVIEW MODE</span><button className="icon-button" onClick={() => setDark(!dark)} aria-label="Toggle theme">{dark ? '☼' : '☾'}</button><button className="icon-button notification" aria-label="Notifications">♧<i /></button><span className="top-avatar">RO</span></div></header>
        <div className="content">
          {section === 'Overview' && <>
            <div className="welcome-row"><div><p className="eyebrow">WEDNESDAY, 18 NOVEMBER 2026</p><h1>Good evening. <span>Here’s your business pulse.</span></h1><p className="subheading">A clear view of what’s moving, what’s due, and what needs your attention.</p></div><button className="primary-button" onClick={() => setModal('task')}>＋ Create task</button></div>
            <div className="metrics-grid"><Metric label="Total revenue" value="₹4,82,500" change="↑ 12.8% vs last month" /><Metric label="Total expenses" value="₹1,36,200" change="↓ 4.2% vs last month" tone="good" /><Metric label="Net profit" value="₹3,46,300" change="↑ 18.4% vs last month" /><Metric label="Outstanding" value="₹92,000" change="3 invoices awaiting payment" tone="warning" /></div>
            <div className="dashboard-grid"><article className="bo-card revenue-card"><div className="card-heading"><div><p className="eyebrow">FINANCIAL OVERVIEW</p><h2>Revenue & expenses</h2></div><select aria-label="Chart period" defaultValue="6 months"><option>6 months</option><option>12 months</option></select></div><div className="chart-legend"><span><i className="legend-revenue" /> Revenue</span><span><i className="legend-expense" /> Expenses</span></div><div className="chart-wrap"><div className="y-labels"><span>₹5L</span><span>₹4L</span><span>₹3L</span><span>₹2L</span><span>₹1L</span><span>₹0</span></div><svg viewBox="0 0 650 220" preserveAspectRatio="none" role="img" aria-label="Revenue and expenses trend chart"><defs><linearGradient id="revenueFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#9b8cff" stopOpacity=".26"/><stop offset="100%" stopColor="#9b8cff" stopOpacity="0"/></linearGradient></defs>{[10,50,90,130,170,210].map(y => <line key={y} x1="0" x2="650" y1={y} y2={y} stroke="currentColor" opacity=".09" strokeDasharray="4 5" />)}<path d="M0 172 C48 160 60 140 108 148 S170 110 216 122 S280 92 325 105 S390 66 434 82 S500 42 542 58 S610 26 650 35 L650 210 L0 210Z" fill="url(#revenueFill)"/><path d="M0 172 C48 160 60 140 108 148 S170 110 216 122 S280 92 325 105 S390 66 434 82 S500 42 542 58 S610 26 650 35" fill="none" stroke="#a99bff" strokeWidth="3" vectorEffect="non-scaling-stroke"/><path d="M0 194 C50 188 65 175 108 182 S170 163 216 171 S280 151 325 161 S390 137 434 148 S500 126 542 137 S610 111 650 121" fill="none" stroke="#4dc8ad" strokeWidth="2.5" vectorEffect="non-scaling-stroke"/></svg></div><div className="x-labels"><span>Jun</span><span>Jul</span><span>Aug</span><span>Sep</span><span>Oct</span><span>Nov</span></div></article>
              <article className="bo-card activity-card"><div className="card-heading"><div><p className="eyebrow">WHAT’S HAPPENING</p><h2>Recent activity</h2></div><button className="text-button" onClick={() => setSection('Governance')}>View all →</button></div><div className="activity-list"><div className="activity-item"><span className="activity-dot violet">₹</span><div><b>Payment received</b><p>₹32,000 from Mira Kapoor</p><small>12 minutes ago</small></div></div><div className="activity-item"><span className="activity-dot teal">♙</span><div><b>New lead captured</b><p>Aarav Mehta · Website</p><small>2 hours ago</small></div></div><div className="activity-item"><span className="activity-dot amber">⌁</span><div><b>Follow-up workflow paused</b><p>Awaiting owner approval</p><small>Yesterday, 4:32 PM</small></div></div><div className="activity-item"><span className="activity-dot blue">▤</span><div><b>Invoice created</b><p>INV-2026-013 · ₹18,500</p><small>Yesterday, 11:08 AM</small></div></div></div></article></div>
            <div className="lower-grid"><article className="bo-card leads-card"><div className="card-heading"><div><p className="eyebrow">CUSTOMER PIPELINE</p><h2>Recent leads</h2></div><button className="text-button" onClick={() => setSection('CRM')}>Open CRM →</button></div><div className="table-wrap"><table><thead><tr><th>CONTACT</th><th>EST. VALUE</th><th>STATUS</th></tr></thead><tbody>{leads.slice(0,4).map((lead) => <tr key={lead.id}><td><b>{lead.name}</b><small>{lead.detail}</small></td><td>{lead.amount}</td><td><span className="status-tag">{lead.status}</span></td></tr>)}</tbody></table></div></article><article className="bo-card approvals-card"><div className="card-heading"><div><p className="eyebrow">OWNER IN THE LOOP</p><h2>Needs your approval <span className="count">{approvals.length}</span></h2></div><span className="shield">⛨</span></div>{approvals.length ? approvals.map((item) => <div className="approval-item" key={item.id}><div><b>{item.title}</b><p>{item.detail}</p><small>{item.risk}</small></div><div className="approval-actions"><button onClick={() => decideApproval(item.id, 'Rejected')}>Decline</button><button className="approve" onClick={() => decideApproval(item.id, 'Approved')}>Review</button></div></div>) : <p className="empty-state">You’re all caught up. New requests will appear here.</p>}</article></div>
          </>}

          {section === 'CRM' && <><div className="welcome-row"><div><p className="eyebrow">RELATIONSHIPS</p><h1>Customer <span>workspace.</span></h1><p className="subheading">Keep every conversation, opportunity and next step in one place.</p></div><button className="primary-button" onClick={() => setModal('lead')}>＋ Add lead</button></div><div className="bo-card table-card"><div className="card-heading"><div><p className="eyebrow">PIPELINE</p><h2>Leads & customers</h2></div><input className="search-input" placeholder="Search contacts…" value={query} onChange={e => setQuery(e.target.value)} /></div><div className="table-wrap"><table><thead><tr><th>CONTACT</th><th>EST. VALUE</th><th>STAGE</th><th>LAST TOUCH</th></tr></thead><tbody>{filteredLeads.map(lead => <tr key={lead.id}><td><b>{lead.name}</b><small>{lead.detail}</small></td><td>{lead.amount}</td><td><span className="status-tag">{lead.status}</span></td><td>Today</td></tr>)}</tbody></table>{!filteredLeads.length && <p className="empty-state">No matching contacts. Try another search or add a lead.</p>}</div></div></>}

          {section === 'Finance' && <><div className="welcome-row"><div><p className="eyebrow">MONEY, MADE CLEAR</p><h1>Finance <span>overview.</span></h1><p className="subheading">Track cash flow, invoices and expenses. All amounts shown in INR.</p></div><button className="primary-button" onClick={() => setModal('expense')}>＋ Record expense</button></div><div className="metrics-grid"><Metric label="Income this month" value="₹4,82,500" change="Demo ledger data" /><Metric label="Expenses this month" value="₹1,36,200" change="Demo ledger data" tone="good" /><Metric label="Net operating result" value="₹3,46,300" change="Before tax" /><Metric label="Receivables" value="₹92,000" change="3 open invoices" tone="warning" /></div><div className="bo-card table-card"><div className="card-heading"><div><p className="eyebrow">RECENT ENTRIES</p><h2>Transaction ledger</h2></div><span className="status-tag">Preview data</span></div><div className="table-wrap"><table><thead><tr><th>DESCRIPTION</th><th>DATE</th><th>TYPE</th><th>AMOUNT</th></tr></thead><tbody><tr><td><b>Project milestone · Mira Kapoor</b><small>UPI · Reference demo-001</small></td><td>18 Nov 2026</td><td>Income</td><td className="good">+₹32,000</td></tr><tr><td><b>Software subscription</b><small>Operating expense</small></td><td>17 Nov 2026</td><td>Expense</td><td className="negative">−₹2,499</td></tr><tr><td><b>Consulting retainer · Northstar</b><small>Invoice INV-2026-013</small></td><td>17 Nov 2026</td><td>Receivable</td><td>₹18,500</td></tr></tbody></table></div></div></>}

          {section === 'AI Command' && <><div className="welcome-row"><div><p className="eyebrow">YOUR BUSINESS COPILOT</p><h1>AI Command <span>Center.</span></h1><p className="subheading">Plan work, inspect recommendations and keep a human in control.</p></div><span className="preview-pill"><i /> MOCK PROVIDER</span></div><div className="command-layout"><article className="bo-card command-chat"><span className="ai-orb">✳</span><p className="eyebrow">CORLEON ASSISTANT</p><h2>What would you like to move forward?</h2><p className="subheading">The assistant is running in preview mode. Connect an approved AI provider to enable live reasoning and tool execution.</p><div className="suggestions"><button onClick={() => setToast('Preview suggestion: review overdue invoices.')}>Review overdue invoices</button><button onClick={() => setToast('Preview suggestion: prepare today’s follow-ups.')}>Prepare today’s follow-ups</button><button onClick={() => setToast('Preview suggestion: summarize this month’s cash flow.')}>Summarize cash flow</button></div><div className="chat-input"><input placeholder="Ask Corleon to help with your business…" onKeyDown={e => { if (e.key === 'Enter') setToast('AI provider is not connected. No request was sent.'); }} /><button onClick={() => setToast('AI provider is not connected. No request was sent.')}>↑</button></div></article><article className="bo-card"><p className="eyebrow">WORK QUEUE</p><h2>Suggested next steps</h2><div className="activity-list"><div className="activity-item"><span className="activity-dot violet">1</span><div><b>Follow up with 3 warm leads</b><p>Suggested priority · High</p></div></div><div className="activity-item"><span className="activity-dot teal">2</span><div><b>Reconcile November expenses</b><p>Suggested priority · Medium</p></div></div><div className="activity-item"><span className="activity-dot amber">3</span><div><b>Prepare GST-ready invoice batch</b><p>Suggested priority · Medium</p></div></div></div></article></div></>}

          {section === 'Automations' && <><div className="welcome-row"><div><p className="eyebrow">REPEATABLE OPERATIONS</p><h1>Automation <span>center.</span></h1><p className="subheading">Design reliable workflows with visible execution history and safe defaults.</p></div><button className="primary-button" onClick={() => setModal('task')}>＋ New workflow</button></div><div className="bo-card table-card"><div className="card-heading"><div><p className="eyebrow">WORKFLOW LIBRARY</p><h2>Your automations</h2></div><span className="status-tag">Mock execution</span></div>{[['Lead welcome sequence','New lead → create follow-up task','Paused · approval required'],['Invoice due reminder','Invoice overdue → prepare reminder','Draft · not connected'],['Daily business briefing','Every day at 8:30 AM → summarize activity','Preview only']].map((row) => <div className="workflow-row" key={row[0]}><span className="workflow-icon">⌁</span><div><b>{row[0]}</b><p>{row[1]}</p></div><span className="status-tag">{row[2]}</span><button className="text-button" onClick={() => setToast('Workflow details are preview-only. Execution is disabled.')}>Details →</button></div>)}</div></>}

          {section === 'AI Agents' && <><div className="welcome-row"><div><p className="eyebrow">MODEL-AGNOSTIC INTELLIGENCE</p><h1>AI agent <span>management.</span></h1><p className="subheading">Configure providers, scope permissions and monitor usage before enabling execution.</p></div><button className="primary-button" onClick={() => setToast('Provider setup is not connected in this preview.')}>＋ Connect provider</button></div><div className="agent-grid">{[['OpenAI','Reasoning & business workflows','Not connected'],['Google Gemini','Research & multimodal tasks','Not connected'],['Anthropic Claude','Writing & code assistance','Not connected']].map(([name,desc,status]) => <article className="bo-card agent-card" key={name}><span className="agent-symbol">✳</span><h2>{name}</h2><p>{desc}</p><span className="status-tag muted">{status}</span><div className="agent-foot"><span>Usage limits: not configured</span><button onClick={() => setToast(name + ' adapter is awaiting secure credentials.')}>Configure →</button></div></article>)}</div></>}

          {section === 'Governance' && <><div className="welcome-row"><div><p className="eyebrow">CONTROL & ACCOUNTABILITY</p><h1>Trust, by <span>design.</span></h1><p className="subheading">Sensitive actions remain gated. Preview decisions do not execute external operations.</p></div><span className="shield-large">⛨</span></div><div className="governance-grid">{[['Owner approval','Required for payments, refunds, external messages and destructive actions.'],['Role-based access','Owner, administrator, finance, support and member permissions.'],['Audit trail','Record actor, action, timestamp, resource and approval decision.'],['Secret isolation','Provider credentials belong in server-side secret storage only.'],['Data portability','Export business records and support verified account deletion.'],['Execution controls','Rate limits, scoped tools, retries and idempotency safeguards.']].map(([title,desc]) => <article className="bo-card governance-item" key={title}><span className="shield">✓</span><div><b>{title}</b><p>{desc}</p></div></article>)}</div></>}
        </div>
        <footer className="app-footer"><span>© 2026 Corleon Business OS</span><span>India · INR · Asia/Kolkata</span><span className="footer-secure">⛨ Owner-controlled workspace</span></footer>
      </section>
      {modal && <div className="modal-backdrop" role="presentation" onClick={() => setModal(null)}><form className="quick-modal" onSubmit={e => { e.preventDefault(); submitQuickEntry(); }} onClick={e => e.stopPropagation()}><button type="button" className="modal-close" onClick={() => setModal(null)}>×</button><p className="eyebrow">QUICK ENTRY</p><h2>{modal === 'lead' ? 'Add a lead' : modal === 'expense' ? 'Record an expense' : 'Create a task'}</h2><label>{modal === 'lead' ? 'Contact or business name' : modal === 'expense' ? 'Expense description' : 'Task title'}<input autoFocus value={formName} onChange={e => setFormName(e.target.value)} required placeholder="Enter a name or description" /></label>{modal !== 'task' && <label>Amount (INR)<input inputMode="numeric" value={formValue} onChange={e => setFormValue(e.target.value.replace(/[^0-9]/g, ''))} placeholder="e.g. 12500" /></label>}<p className="modal-note">This is a local preview entry. It will not be saved to your business database yet.</p><button className="primary-button modal-submit" type="submit">Add to preview</button></form></div>}
      {toast && <div className="toast" role="status">{toast}</div>}
    </main>
  );
}
