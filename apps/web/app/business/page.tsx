'use client';

import Link from "next/link";
import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import "./business-os.css";

type Section = "Overview" | "CRM" | "Finance" | "Tasks" | "Approvals" | "Automations" | "AI Command" | "AI Agents" | "Governance";
type Lead = { id: string; name: string; company?: string | null; email?: string | null; phone?: string | null; source?: string | null; status: string; estimatedValuePaise: string; updatedAt: string };
type Transaction = { id: string; kind: "INCOME" | "EXPENSE"; description: string; category: string; party?: string | null; amountPaise: string; happenedAt: string };
type Task = { id: string; title: string; description?: string | null; status: string; dueAt?: string | null; createdAt: string };
type Approval = { id: string; title: string; detail?: string | null; risk?: string | null; status: string; createdAt: string };
type Invoice = { id: string; invoiceNumber: string; customerName: string; description: string; subtotalPaise: string; taxRateBps: number; taxPaise: string; totalPaise: string; status: string; dueAt?: string | null; createdAt: string };
type Workflow = { id: string; name: string; description?: string | null; triggerType: string; actionType: string; status: string };
type Audit = { id: string; action: string; entityType: string; entityId: string; after?: Record<string, unknown> | null; createdAt: string };
type Dashboard = { organization: { name: string; currency: string; timezone: string }; revenuePaise: string; expensesPaise: string; netPaise: string; outstandingPaise: string; leadCount: number; pendingApprovals: number; openTasks: number; invoiceCount: number; recentTransactions: Transaction[] };
type Modal = "lead" | "income" | "expense" | "task" | "approval" | "invoice" | "workflow" | null;

const nav: { label: Section; icon: string }[] = [
  { label: "Overview", icon: "◫" }, { label: "CRM", icon: "♙" }, { label: "Finance", icon: "₹" },
  { label: "Tasks", icon: "✓" }, { label: "Approvals", icon: "⛨" }, { label: "Automations", icon: "⌁" },
  { label: "AI Command", icon: "✳" }, { label: "AI Agents", icon: "◈" }, { label: "Governance", icon: "▤" },
];
function money(paise?: string | null) {
  if (!paise) return "₹0.00";
  try { const value = BigInt(paise); return "₹" + (value / BigInt(100)).toLocaleString("en-IN") + "." + (value % BigInt(100)).toString().padStart(2, "0"); }
  catch { return "₹0.00"; }
}
function shortDate(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(date);
}
function Metric({ label, value, hint }: { label: string; value: string; hint: string }) {
  return <article className="bo-card metric"><div className="metric-top"><span>{label}</span><span className="metric-icon">↗</span></div><strong>{value}</strong><small>{hint}</small></article>;
}

export default function BusinessOSPage() {
  const [section, setSection] = useState<Section>("Overview");
  const [dark, setDark] = useState(true);
  const [token, setToken] = useState("");
  const [tokenDraft, setTokenDraft] = useState("");
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [audit, setAudit] = useState<Audit[]>([]);
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState<Modal>(null);
  const [form, setForm] = useState({ name: "", company: "", email: "", phone: "", source: "Manual", notes: "", amount: "", category: "General", party: "", dueAt: "", detail: "", risk: "Owner review", subtotal: "", customerName: "", customerEmail: "", taxRateBps: "1800", triggerType: "MANUAL", actionType: "CREATE_TASK" });
  const [aiProviders, setAiProviders] = useState<{ id: string; name: string; configured: boolean; model: string }[]>([]);
  const [aiToken, setAiToken] = useState("");
  const [aiProvider, setAiProvider] = useState("openai");
  const [aiInput, setAiInput] = useState("");
  const [aiMessages, setAiMessages] = useState<{ role: "user" | "assistant"; content: string }[]>([]);
  const [aiBusy, setAiBusy] = useState(false);

  const request = useCallback(async (path: string, accessKey = token, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    headers.set("Content-Type", "application/json");
    headers.set("x-corleon-business-token", accessKey);
    const response = await fetch(path, { ...init, headers, cache: "no-store" });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || "Request failed.");
    return payload;
  }, [token]);

  const loadWorkspace = useCallback(async (accessKey = token) => {
    setLoading(true); setError("");
    try {
      const [summary, leadRows, transactionRows, taskRows, approvalRows, invoiceRows, workflowRows, auditRows] = await Promise.all([
        request("/api/business?view=dashboard", accessKey), request("/api/business?view=leads", accessKey),
        request("/api/business?view=transactions", accessKey), request("/api/business?view=tasks", accessKey),
        request("/api/business?view=approvals", accessKey), request("/api/business?view=invoices", accessKey),
        request("/api/business?view=workflows", accessKey), request("/api/business?view=audit", accessKey),
      ]);
      setDashboard(summary); setLeads(leadRows); setTransactions(transactionRows); setTasks(taskRows);
      setApprovals(approvalRows); setInvoices(invoiceRows); setWorkflows(workflowRows); setAudit(auditRows);
      setToken(accessKey); setConnected(true);
    } catch (err) {
      setConnected(false); setError(err instanceof Error ? err.message : "Could not connect to the workspace.");
    } finally { setLoading(false); }
  }, [request, token]);

  useEffect(() => {
    fetch("/api/ai/status", { cache: "no-store" }).then(r => r.ok ? r.json() : null)
      .then(data => { if (data?.providers) setAiProviders(data.providers); }).catch(() => undefined);
  }, []);

  async function connect(event: FormEvent) {
    event.preventDefault();
    if (tokenDraft.length < 32) { setError("The owner access key must contain at least 32 characters."); return; }
    await loadWorkspace(tokenDraft);
  }
  async function refresh() { await loadWorkspace(token); }

  async function submitModal(event: FormEvent) {
    event.preventDefault();
    if (!modal) return;
    const actions: Record<Exclude<Modal, null>, Record<string, unknown>> = {
      lead: { action: "createLead", name: form.name, company: form.company, email: form.email, phone: form.phone, source: form.source, notes: form.notes, estimatedValue: form.amount || "0" },
      income: { action: "createTransaction", kind: "INCOME", description: form.name, category: form.category, amount: form.amount, party: form.party },
      expense: { action: "createTransaction", kind: "EXPENSE", description: form.name, category: form.category, amount: form.amount, party: form.party },
      task: { action: "createTask", title: form.name, description: form.detail, dueAt: form.dueAt || undefined },
      approval: { action: "createApproval", title: form.name, detail: form.detail, risk: form.risk },
      invoice: { action: "createInvoice", customerName: form.customerName, customerEmail: form.customerEmail, description: form.name, subtotal: form.subtotal, taxRateBps: Number(form.taxRateBps), dueAt: form.dueAt || undefined },
      workflow: { action: "createWorkflow", name: form.name, description: form.detail, triggerType: form.triggerType, actionType: form.actionType },
    };
    try {
      await request("/api/business", token, { method: "POST", body: JSON.stringify(actions[modal]) });
      setModal(null);
      setForm({ name: "", company: "", email: "", phone: "", source: "Manual", notes: "", amount: "", category: "General", party: "", dueAt: "", detail: "", risk: "Owner review", subtotal: "", customerName: "", customerEmail: "", taxRateBps: "1800", triggerType: "MANUAL", actionType: "CREATE_TASK" });
      setToast("Saved to your business workspace."); await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save the record."); }
  }

  async function update(action: string, id: string, fields: Record<string, unknown>) {
    try {
      await request("/api/business", token, { method: "PATCH", body: JSON.stringify({ action, id, ...fields }) });
      setToast("Update saved."); await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Update failed."); }
  }

  async function sendAI(event: FormEvent) {
    event.preventDefault();
    const question = aiInput.trim();
    if (!question || !aiToken.trim()) { setError("Enter the AI access token configured for Corleon AI."); return; }
    const messages = [...aiMessages, { role: "user" as const, content: question }];
    setAiMessages(messages); setAiInput(""); setAiBusy(true); setError("");
    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST", headers: { "Content-Type": "application/json", "x-corleon-access-token": aiToken },
        body: JSON.stringify({ provider: aiProvider, messages }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "AI request failed.");
      setAiMessages([...messages, { role: "assistant", content: payload.message }]);
    } catch (err) { setError(err instanceof Error ? err.message : "AI request failed."); }
    finally { setAiBusy(false); }
  }

  const filteredLeads = useMemo(() => leads.filter(lead => (lead.name + " " + (lead.company || "") + " " + (lead.email || "")).toLowerCase().includes(query.toLowerCase())), [leads, query]);
  const pendingApprovals = approvals.filter(item => item.status === "PENDING").length;

  if (!connected) return <main className={dark ? "business-os dark" : "business-os light"}>
    <section className="biz-connect"><Link className="brand" href="/"><span className="brand-mark">C</span><span>corleon<span className="brand-light">.</span><small>BUSINESS OS</small></span></Link>
      <article className="bo-card biz-connect-card"><p className="eyebrow">PRIVATE OWNER WORKSPACE</p><h1>Bring your business into focus.</h1>
        <p className="subheading">Connect with the owner access key configured for this deployment. Your key stays in page memory only and is sent in a request header over HTTPS.</p>
        <form onSubmit={connect} className="biz-form"><label>Owner access key<input type="password" autoComplete="off" value={tokenDraft} onChange={e => setTokenDraft(e.target.value)} placeholder="Paste the configured 32+ character key" required minLength={32} /></label><button className="primary-button" disabled={loading}>{loading ? "Connecting…" : "Connect workspace →"}</button></form>
        {error && <p className="biz-error" role="alert">{error}</p>}
        <p className="biz-footnote">Business records load from PostgreSQL after the migration is applied. Configure the access key and database variables in Vercel. No demo figures are shown.</p>
      </article>
    </section>
  </main>;

  return <main className={dark ? "business-os dark" : "business-os light"}>
    <aside className="sidebar"><Link className="brand" href="/"><span className="brand-mark">C</span><span>corleon<span className="brand-light">.</span><small>BUSINESS OS</small></span></Link>
      <div className="workspace-switch"><span className="workspace-avatar">C</span><span><b>{dashboard?.organization.name || "My Business"}</b><small>Owner workspace · INR</small></span><span className="chevron">⌄</span></div>
      <p className="nav-caption">WORKSPACE</p>
      <nav className="side-nav">{nav.map(item => <button key={item.label} className={section === item.label ? "nav-item active" : "nav-item"} onClick={() => setSection(item.label)}><span className="nav-icon">{item.icon}</span>{item.label}{item.label === "Approvals" && pendingApprovals > 0 && <span className="nav-lock">{pendingApprovals}</span>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="plan-card"><span className="plan-spark">✳</span><b>Your business, in sync.</b><p>Real customer, finance and task records in one private workspace.</p><button onClick={() => setSection("AI Command")}>Open AI Command <span>→</span></button></div>
        <div className="profile"><span className="profile-avatar">OW</span><span><b>Business Owner</b><small>Owner access</small></span><button onClick={() => { setConnected(false); setToken(""); setTokenDraft(""); }} aria-label="Disconnect workspace">↗</button></div>
      </div>
    </aside>
    <section className="main-panel"><header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <b>{section}</b></div><div className="top-actions"><span className="preview-pill biz-live-pill"><i /> LIVE DATA</span><button className="icon-button" onClick={() => setDark(!dark)} aria-label="Toggle theme">{dark ? "☼" : "☾"}</button><button className="icon-button" onClick={refresh} aria-label="Refresh workspace">↻</button><button className="icon-button" onClick={() => { setConnected(false); setToken(""); }} aria-label="Disconnect">⇥</button></div></header>
      <div className="content">{error && <div className="biz-banner" role="alert"><span>{error}</span><button onClick={() => setError("")} aria-label="Dismiss error">×</button></div>}
        {section === "Overview" && <>
          <div className="welcome-row"><div><p className="eyebrow">OWNER DASHBOARD · ASIA/KOLKATA</p><h1>Business <span>overview.</span></h1><p className="subheading">Live figures from your ledger and work queue. No sample totals or seeded transactions.</p></div><button className="primary-button" onClick={() => setModal("task")}>＋ Create task</button></div>
          <div className="metrics-grid"><Metric label="Revenue this month" value={money(dashboard?.revenuePaise)} hint="Recorded income · INR" /><Metric label="Expenses this month" value={money(dashboard?.expensesPaise)} hint="Recorded expenses · INR" /><Metric label="Net operating result" value={money(dashboard?.netPaise)} hint="Income minus expenses" /><Metric label="Outstanding invoices" value={money(dashboard?.outstandingPaise)} hint="Invoices marked issued" /></div>
          <div className="dashboard-grid"><article className="bo-card"><div className="card-heading"><div><p className="eyebrow">BUSINESS SNAPSHOT</p><h2>What needs attention</h2></div><button className="text-button" onClick={refresh}>Refresh ↻</button></div><div className="biz-kpi-list"><button onClick={() => setSection("CRM")}><span>Customer pipeline</span><b>{dashboard?.leadCount ?? 0} leads</b></button><button onClick={() => setSection("Tasks")}><span>Open tasks</span><b>{dashboard?.openTasks ?? 0}</b></button><button onClick={() => setSection("Approvals")}><span>Owner approvals</span><b>{dashboard?.pendingApprovals ?? 0} pending</b></button><button onClick={() => setSection("Finance")}><span>Invoices</span><b>{dashboard?.invoiceCount ?? 0} created</b></button></div></article>
            <article className="bo-card activity-card"><div className="card-heading"><div><p className="eyebrow">LATEST LEDGER ENTRIES</p><h2>Recent transactions</h2></div><button className="text-button" onClick={() => setSection("Finance")}>Open ledger →</button></div>{dashboard?.recentTransactions.length ? dashboard.recentTransactions.map(row => <div className="activity-item" key={row.id}><span className={row.kind === "INCOME" ? "activity-dot teal" : "activity-dot amber"}>{row.kind === "INCOME" ? "↙" : "↗"}</span><div><b>{row.description}</b><p>{row.category} · {row.kind}</p><small>{shortDate(row.happenedAt)}</small></div><strong className={row.kind === "INCOME" ? "good biz-amount" : "negative biz-amount"}>{row.kind === "INCOME" ? "+" : "−"}{money(row.amountPaise)}</strong></div>) : <p className="empty-state">Your ledger is empty. Record your first income or expense to start the dashboard.</p>}</article></div>
        </>}

        {section === "CRM" && <><div className="welcome-row"><div><p className="eyebrow">CUSTOMER RELATIONSHIPS</p><h1>Customer <span>workspace.</span></h1><p className="subheading">Capture leads, track pipeline stages and keep contact details together.</p></div><button className="primary-button" onClick={() => setModal("lead")}>＋ Add lead</button></div><article className="bo-card table-card"><div className="card-heading"><div><p className="eyebrow">PIPELINE · {leads.length} RECORDS</p><h2>Leads & prospects</h2></div><input className="search-input" placeholder="Search leads…" value={query} onChange={e => setQuery(e.target.value)} /></div><div className="table-wrap"><table><thead><tr><th>CONTACT</th><th>VALUE</th><th>STAGE</th><th>UPDATED</th></tr></thead><tbody>{filteredLeads.map(lead => <tr key={lead.id}><td><b>{lead.name}</b><small>{[lead.company, lead.email, lead.phone].filter(Boolean).join(" · ") || lead.source || "No contact details"}</small></td><td>{money(lead.estimatedValuePaise)}</td><td><select className="biz-select" value={lead.status} onChange={e => update("updateLeadStatus", lead.id, { status: e.target.value })}>{["NEW","CONTACTED","QUALIFIED","PROPOSAL","WON","LOST"].map(value => <option key={value}>{value}</option>)}</select></td><td>{shortDate(lead.updatedAt)}</td></tr>)}</tbody></table>{!filteredLeads.length && <p className="empty-state">No leads yet. Add a contact to start your CRM.</p>}</div></article></>}

        {section === "Finance" && <><div className="welcome-row"><div><p className="eyebrow">INR LEDGER · GST SUPPORT</p><h1>Finance <span>workspace.</span></h1><p className="subheading">Record income and expenses, prepare GST-aware invoice drafts and track receivables.</p></div><div className="biz-actions"><button className="primary-button" onClick={() => setModal("income")}>＋ Income</button><button className="secondary-button" onClick={() => setModal("expense")}>− Expense</button><button className="secondary-button" onClick={() => setModal("invoice")}>＋ Invoice</button></div></div>
          <div className="metrics-grid"><Metric label="Income this month" value={money(dashboard?.revenuePaise)} hint="Ledger entries" /><Metric label="Expenses this month" value={money(dashboard?.expensesPaise)} hint="Ledger entries" /><Metric label="Net result" value={money(dashboard?.netPaise)} hint="Before tax" /><Metric label="Receivables" value={money(dashboard?.outstandingPaise)} hint="Issued invoices" /></div>
          <article className="bo-card table-card"><div className="card-heading"><div><p className="eyebrow">BOOKKEEPING</p><h2>Transaction ledger</h2></div></div><div className="table-wrap"><table><thead><tr><th>DESCRIPTION</th><th>DATE</th><th>TYPE</th><th>AMOUNT</th></tr></thead><tbody>{transactions.map(row => <tr key={row.id}><td><b>{row.description}</b><small>{row.category}{row.party ? " · " + row.party : ""}</small></td><td>{shortDate(row.happenedAt)}</td><td><span className="status-tag">{row.kind}</span></td><td className={row.kind === "INCOME" ? "good" : "negative"}>{row.kind === "INCOME" ? "+" : "−"}{money(row.amountPaise)}</td></tr>)}</tbody></table>{!transactions.length && <p className="empty-state">No transactions recorded.</p>}</div></article>
          <article className="bo-card table-card"><div className="card-heading"><div><p className="eyebrow">GST-AWARE DOCUMENTS</p><h2>Invoices</h2></div></div><div className="table-wrap"><table><thead><tr><th>INVOICE</th><th>CUSTOMER</th><th>TOTAL</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>{invoices.map(invoice => <tr key={invoice.id}><td><b>{invoice.invoiceNumber}</b><small>{invoice.description}</small></td><td>{invoice.customerName}</td><td>{money(invoice.totalPaise)}</td><td><span className="status-tag">{invoice.status}</span></td><td>{invoice.status === "DRAFT" ? <button className="text-button" onClick={() => update("updateInvoiceStatus", invoice.id, { status: "ISSUED" })}>Mark issued →</button> : invoice.status === "ISSUED" ? <button className="text-button" onClick={() => update("updateInvoiceStatus", invoice.id, { status: "PAID" })}>Mark paid →</button> : "—"}</td></tr>)}</tbody></table>{!invoices.length && <p className="empty-state">No invoices yet. Create a draft to begin.</p>}</div></article>
        </>}

        {section === "Tasks" && <><div className="welcome-row"><div><p className="eyebrow">WORK MANAGEMENT</p><h1>Tasks & <span>priorities.</span></h1><p className="subheading">Create and track follow-ups and business operations.</p></div><button className="primary-button" onClick={() => setModal("task")}>＋ Create task</button></div><article className="bo-card table-card"><div className="card-heading"><div><p className="eyebrow">TASK BOARD</p><h2>{tasks.length} tasks</h2></div></div>{tasks.length ? tasks.map(task => <div className="workflow-row" key={task.id}><span className="workflow-icon">✓</span><div><b>{task.title}</b><p>{task.description || "No description"} · Due {shortDate(task.dueAt)}</p></div><select className="biz-select" value={task.status} onChange={e => update("updateTaskStatus", task.id, { status: e.target.value })}>{["TODO","IN_PROGRESS","DONE"].map(value => <option key={value}>{value}</option>)}</select></div>) : <p className="empty-state">No tasks yet. Create a task to build your work queue.</p>}</article></>}

        {section === "Approvals" && <><div className="welcome-row"><div><p className="eyebrow">OWNER CONTROL</p><h1>Approval <span>queue.</span></h1><p className="subheading">Review and record decisions. This queue does not execute payments, messages or other external actions.</p></div><button className="primary-button" onClick={() => setModal("approval")}>＋ Add request</button></div><article className="bo-card table-card"><div className="card-heading"><div><p className="eyebrow">PENDING · {pendingApprovals}</p><h2>Requests requiring review</h2></div></div>{approvals.length ? approvals.map(item => <div className="approval-item" key={item.id}><div><b>{item.title}</b><p>{item.detail || "No additional details"} · {item.risk || "Owner review"}</p><small>{shortDate(item.createdAt)} · {item.status}</small></div>{item.status === "PENDING" && <div className="approval-actions"><button onClick={() => update("decideApproval", item.id, { status: "REJECTED" })}>Reject</button><button className="approve" onClick={() => update("decideApproval", item.id, { status: "APPROVED" })}>Approve</button></div>}</div>) : <p className="empty-state">No approval requests.</p>}</article></>}

        {section === "Automations" && <><div className="welcome-row"><div><p className="eyebrow">WORKFLOW CONFIGURATION</p><h1>Automation <span>studio.</span></h1><p className="subheading">Define workflow intent and lifecycle. Execution remains disabled until a scheduler and action adapters are configured.</p></div><button className="primary-button" onClick={() => setModal("workflow")}>＋ New workflow</button></div><article className="bo-card table-card"><div className="card-heading"><div><p className="eyebrow">CONFIGURATION LIBRARY</p><h2>{workflows.length} workflows</h2></div></div>{workflows.length ? workflows.map(workflow => <div className="workflow-row" key={workflow.id}><span className="workflow-icon">⌁</span><div><b>{workflow.name}</b><p>{workflow.triggerType} → {workflow.actionType} · {workflow.description || "No description"}</p></div><select className="biz-select" value={workflow.status} onChange={e => update("updateWorkflowStatus", workflow.id, { status: e.target.value })}>{["DRAFT","ACTIVE","PAUSED"].map(value => <option key={value}>{value}</option>)}</select></div>) : <p className="empty-state">No workflows configured.</p>}</article></>}

        {section === "AI Command" && <><div className="welcome-row"><div><p className="eyebrow">CORLEON AI</p><h1>AI Command <span>Center.</span></h1><p className="subheading">Ask the configured provider for analysis. AI responses do not execute business actions.</p></div><span className="status-tag">{aiProviders.filter(p => p.configured).length} providers ready</span></div><div className="command-layout"><article className="bo-card command-chat"><span className="ai-orb">✳</span><p className="eyebrow">PRIVATE BUSINESS COPILOT</p><div className="biz-ai-messages">{aiMessages.length ? aiMessages.map((message, index) => <div className={"biz-ai-message " + message.role} key={index}><b>{message.role === "user" ? "You" : "Corleon AI"}</b><p>{message.content}</p></div>) : <p className="empty-state">Ask for a cash-flow summary, customer follow-up plan or operational checklist.</p>}</div><form className="biz-ai-form" onSubmit={sendAI}><label>AI provider<select className="biz-select" value={aiProvider} onChange={e => setAiProvider(e.target.value)}>{aiProviders.map(provider => <option key={provider.id} value={provider.id} disabled={!provider.configured}>{provider.name}{provider.configured ? "" : " · not configured"}</option>)}</select></label><label>AI access key<input type="password" autoComplete="off" value={aiToken} onChange={e => setAiToken(e.target.value)} placeholder="CORLEON_AI_ACCESS_TOKEN" /></label><div className="chat-input"><input value={aiInput} onChange={e => setAiInput(e.target.value)} placeholder="Ask Corleon about your business…" /><button disabled={aiBusy || !aiInput.trim()}>{aiBusy ? "…" : "↑"}</button></div></form></article><article className="bo-card"><p className="eyebrow">PROVIDER HEALTH</p><h2>Connected models</h2>{aiProviders.map(provider => <div className="workflow-row" key={provider.id}><span className="workflow-icon">✳</span><div><b>{provider.name}</b><p>{provider.model}</p></div><span className="status-tag">{provider.configured ? "Ready" : "Not configured"}</span></div>)}</article></div></>}

        {section === "AI Agents" && <><div className="welcome-row"><div><p className="eyebrow">MODEL-AGNOSTIC INFRASTRUCTURE</p><h1>AI agent <span>registry.</span></h1><p className="subheading">Provider health is read from the server. Agent execution permissions are not enabled in this workspace.</p></div><button className="text-button" onClick={() => setSection("AI Command")}>Open AI Command →</button></div><div className="agent-grid">{aiProviders.map(provider => <article className="bo-card agent-card" key={provider.id}><span className="agent-symbol">✳</span><h2>{provider.name}</h2><p>{provider.model}</p><span className="status-tag">{provider.configured ? "Configured" : "Not connected"}</span><div className="agent-foot"><span>Server-side credentials</span><span>{provider.configured ? "Ready" : "Required"}</span></div></article>)}</div></>}

        {section === "Governance" && <><div className="welcome-row"><div><p className="eyebrow">ACCOUNTABILITY & SECURITY</p><h1>Governance <span>ledger.</span></h1><p className="subheading">Audit events for business record creation, updates and approval decisions.</p></div><span className="shield-large">⛨</span></div><article className="bo-card table-card"><div className="card-heading"><div><p className="eyebrow">AUDIT EVENTS</p><h2>Recent changes</h2></div></div><div className="table-wrap"><table><thead><tr><th>WHEN</th><th>ACTION</th><th>RECORD</th><th>DETAIL</th></tr></thead><tbody>{audit.map(item => <tr key={item.id}><td>{shortDate(item.createdAt)}</td><td>{item.action}</td><td>{item.entityType}</td><td>{String(item.after?.name || item.after?.invoiceNumber || item.after?.description || item.after?.title || item.entityId)}</td></tr>)}</tbody></table>{!audit.length && <p className="empty-state">No audit events yet.</p>}</div></article></>}
      </div>
      <footer className="app-footer"><span>© 2026 Corleon Business OS</span><span>India · INR · Asia/Kolkata</span><span className="footer-secure">⛨ Owner-controlled workspace</span></footer>
    </section>

    {modal && <div className="modal-backdrop" role="presentation" onClick={() => setModal(null)}><form className="quick-modal biz-modal" onSubmit={submitModal} onClick={e => e.stopPropagation()}><button type="button" className="modal-close" onClick={() => setModal(null)}>×</button><p className="eyebrow">BUSINESS WORKSPACE</p><h2>{modal === "lead" ? "Add a lead" : modal === "income" ? "Record income" : modal === "expense" ? "Record expense" : modal === "task" ? "Create task" : modal === "approval" ? "Create approval request" : modal === "invoice" ? "Create invoice draft" : "Create workflow"}</h2>
      {modal === "lead" && <><label>Contact or business name<input autoFocus value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required maxLength={120} /></label><label>Company<input value={form.company} onChange={e => setForm({ ...form, company: e.target.value })} /></label><label>Email<input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></label><label>Phone<input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></label><label>Estimated value (INR)<input inputMode="decimal" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} placeholder="0.00" /></label><label>Source<input value={form.source} onChange={e => setForm({ ...form, source: e.target.value })} /></label><label>Notes<textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} /></label></>}
      {(modal === "income" || modal === "expense") && <><label>Description<input autoFocus value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required /></label><label>Amount (INR)<input inputMode="decimal" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} placeholder="12500.00" required /></label><label>Category<input value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} required /></label><label>Customer / vendor<input value={form.party} onChange={e => setForm({ ...form, party: e.target.value })} /></label></>}
      {modal === "task" && <><label>Task title<input autoFocus value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required /></label><label>Description<textarea value={form.detail} onChange={e => setForm({ ...form, detail: e.target.value })} /></label><label>Due date<input type="date" value={form.dueAt} onChange={e => setForm({ ...form, dueAt: e.target.value })} /></label></>}
      {modal === "approval" && <><label>Request title<input autoFocus value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required /></label><label>Details<textarea value={form.detail} onChange={e => setForm({ ...form, detail: e.target.value })} /></label><label>Risk category<input value={form.risk} onChange={e => setForm({ ...form, risk: e.target.value })} /></label></>}
      {modal === "invoice" && <><label>Customer name<input autoFocus value={form.customerName} onChange={e => setForm({ ...form, customerName: e.target.value })} required /></label><label>Customer email<input type="email" value={form.customerEmail} onChange={e => setForm({ ...form, customerEmail: e.target.value })} /></label><label>Invoice description<input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required /></label><label>Subtotal (INR)<input inputMode="decimal" value={form.subtotal} onChange={e => setForm({ ...form, subtotal: e.target.value })} required placeholder="10000.00" /></label><label>GST rate<select className="biz-select" value={form.taxRateBps} onChange={e => setForm({ ...form, taxRateBps: e.target.value })}><option value="0">0%</option><option value="500">5%</option><option value="1200">12%</option><option value="1800">18%</option><option value="2800">28%</option></select></label><label>Due date<input type="date" value={form.dueAt} onChange={e => setForm({ ...form, dueAt: e.target.value })} /></label></>}
      {modal === "workflow" && <><label>Workflow name<input autoFocus value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required /></label><label>Description<textarea value={form.detail} onChange={e => setForm({ ...form, detail: e.target.value })} /></label><label>Trigger type<input value={form.triggerType} onChange={e => setForm({ ...form, triggerType: e.target.value })} required /></label><label>Action type<input value={form.actionType} onChange={e => setForm({ ...form, actionType: e.target.value })} required /></label></>}
      <p className="modal-note">Saved to PostgreSQL. Invoice drafts are records only; they are not sent or charged.</p><button className="primary-button modal-submit" type="submit">Save record</button></form></div>}
    {toast && <div className="toast" role="status">{toast}</div>}
  </main>;
}
