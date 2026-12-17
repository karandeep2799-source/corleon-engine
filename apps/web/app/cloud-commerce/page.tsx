'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';

type Tab = 'overview' | 'sites' | 'store' | 'agents' | 'deployments';
type Resource = { id: string; name: string; status: string; createdAt: string; slug?: string; description?: string | null; type?: string; purpose?: string; provider?: string; pricePaise?: string; inventory?: number; project?: { name: string } | null; environment?: string; url?: string | null };
type Overview = { workspace: { name: string; slug: string; currency: string }; metrics: { projects: number; products: number; agents: number; deployments: number }; projects: Resource[]; products: Resource[]; agents: Resource[]; deployments: Resource[]; auditLogs: Array<{id:string;action:string;resourceType:string;createdAt:string}>; capabilities: {database:string;paymentExecution:boolean;liveDeployments:boolean;domainPurchases:boolean} };

const nav: Array<{id:Tab;label:string;icon:string}> = [
  {id:'overview',label:'Overview',icon:'◫'}, {id:'sites',label:'Websites & apps',icon:'▣'},
  {id:'store',label:'Commerce',icon:'◇'}, {id:'agents',label:'AI agents',icon:'✳'},
  {id:'deployments',label:'Deployments',icon:'↗'},
];

export default function CloudCommercePage() {
  const [tab,setTab]=useState<Tab>('overview');
  const [token,setToken]=useState('');
  const [tokenInput,setTokenInput]=useState('');
  const [data,setData]=useState<Overview|null>(null);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const [projectName,setProjectName]=useState('');
  const [projectType,setProjectType]=useState('website');
  const [productName,setProductName]=useState('');
  const [price,setPrice]=useState('');
  const [inventory,setInventory]=useState('0');
  const [agentName,setAgentName]=useState('');
  const [agentPurpose,setAgentPurpose]=useState('');
  const [provider,setProvider]=useState('openai');

  useEffect(()=>{const timer=window.setTimeout(()=>{const saved=sessionStorage.getItem('corleon-cloud-token');if(saved){setToken(saved);setTokenInput(saved)}},0);return()=>window.clearTimeout(timer)},[]);
  const headers=useMemo(()=>({'x-corleon-cloud-token':token,'x-corleon-workspace':'owner-workspace'}),[token]);
  const load=useCallback(async()=>{if(!token)return;setLoading(true);setError('');try{const response=await fetch('/api/cloud-commerce',{headers,cache:'no-store'});const body=await response.json();if(!response.ok)throw new Error(body.error||'Unable to load Cloud & Commerce.');setData(body)}catch(cause){setError(cause instanceof Error?cause.message:'Unexpected error.')}finally{setLoading(false)}},[headers,token]);
  useEffect(()=>{const timer=window.setTimeout(()=>{if(token)void load()},0);return()=>window.clearTimeout(timer)},[token,load]);

  function connect(event:FormEvent){event.preventDefault();const value=tokenInput.trim();if(!value){setError('Enter the workspace access token.');return}sessionStorage.setItem('corleon-cloud-token',value);setToken(value);setError('')}
  async function create(event:FormEvent,kind:'project'|'product'|'agent'){
    event.preventDefault();if(busy)return;setBusy(true);setError('');setNotice('');
    const body=kind==='project'?{kind,name:projectName,type:projectType}:kind==='product'?{kind,name:productName,pricePaise:Math.round(Number(price)*100).toString(),inventory:Number(inventory)}:{kind,name:agentName,purpose:agentPurpose,provider};
    try{const response=await fetch('/api/cloud-commerce',{method:'POST',headers:{...headers,'content-type':'application/json'},body:JSON.stringify(body)});const result=await response.json();if(!response.ok)throw new Error(result.error||'Could not create resource.');setNotice('Created successfully.');setProjectName('');setProductName('');setPrice('');setInventory('0');setAgentName('');setAgentPurpose('');await load()}catch(cause){setError(cause instanceof Error?cause.message:'Unexpected error.')}finally{setBusy(false)}
  }
  function disconnect(){sessionStorage.removeItem('corleon-cloud-token');setToken('');setTokenInput('');setData(null);setError('')}

  return <main className="cc-shell">
    <aside className="cc-sidebar">
      <Link className="cc-brand" href="/"><span className="cc-mark">C</span><span><b>corleon<span>.</span></b><small>CLOUD & COMMERCE</small></span></Link>
      <div className="cc-nav-label">WORKSPACE</div>
      <nav>{nav.map(item=><button key={item.id} className={tab===item.id?'active':''} onClick={()=>setTab(item.id)}><span>{item.icon}</span>{item.label}</button>)}</nav>
      <div className="cc-sidebar-bottom"><span className="cc-dot"/>Private workspace <button onClick={disconnect}>Disconnect</button></div>
    </aside>
    <section className="cc-main">
      <header className="cc-topbar"><div><span>Corleon Engine</span><b>/ Cloud & Commerce</b></div><div className="cc-status"><i/>CONTROLLED ENVIRONMENT</div></header>
      <div className="cc-content">
        <div className="cc-heading"><div><p className="cc-eyebrow">ONE WORKSPACE. YOUR DIGITAL BUSINESS.</p><h1>Cloud & Commerce<span>.</span></h1><p>Build your digital presence, manage products, and orchestrate AI-assisted operations.</p></div><button className="cc-ghost" onClick={()=>void load()} disabled={!token||loading}>↻ Refresh</button></div>
        {!token?<section className="cc-connect"><div className="cc-connect-icon">⌑</div><p className="cc-eyebrow">PRIVATE WORKSPACE ACCESS</p><h2>Connect your workspace</h2><p>Enter the private token configured as <code>CORLEON_CLOUD_ACCESS_TOKEN</code> in the deployment environment. The token stays in session storage for this browser tab.</p><form onSubmit={connect}><input type="password" autoComplete="off" value={tokenInput} onChange={e=>setTokenInput(e.target.value)} placeholder="Workspace access token" aria-label="Workspace access token"/><button className="cc-primary">Connect workspace ↗</button></form></section>:<>
          <div className="cc-tabs">{nav.map(item=><button key={item.id} className={tab===item.id?'selected':''} onClick={()=>setTab(item.id)}>{item.label}</button>)}</div>
          {loading&&!data?<p className="cc-loading">Connecting to your workspace…</p>:null}
          {data&&tab==='overview'&&<><div className="cc-metrics">{[['Websites & apps',data.metrics.projects,'▣'],['Products',data.metrics.products,'◇'],['AI agents',data.metrics.agents,'✳'],['Deployment records',data.metrics.deployments,'↗']].map(([label,value,icon])=><article key={String(label)}><span>{icon}</span><small>{label}</small><b>{value}</b></article>)}</div><div className="cc-grid"><section className="cc-panel"><div className="cc-panel-head"><div><p className="cc-eyebrow">YOUR DIGITAL FOOTPRINT</p><h2>Recent projects</h2></div><button onClick={()=>setTab('sites')}>View all →</button></div>{data.projects.length?data.projects.slice(0,5).map(item=><ResourceRow key={item.id} icon="▣" title={item.name} meta={item.type||'website'} status={item.status}/>):<EmptyLine text="No websites or applications yet."/>}</section><section className="cc-panel"><div className="cc-panel-head"><div><p className="cc-eyebrow">BUSINESS OPERATIONS</p><h2>Commerce catalogue</h2></div><button onClick={()=>setTab('store')}>Manage →</button></div>{data.products.length?data.products.slice(0,5).map(item=><ResourceRow key={item.id} icon="◇" title={item.name} meta={'₹'+(Number(item.pricePaise||0)/100).toLocaleString('en-IN')} status={item.status}/>):<EmptyLine text="Your product catalogue is ready to start."/>}</section></div><section className="cc-panel cc-audit"><div className="cc-panel-head"><div><p className="cc-eyebrow">GOVERNANCE</p><h2>Recent activity</h2></div><span className="cc-pill">AUDIT LOG</span></div>{data.auditLogs.length?data.auditLogs.map(log=><ResourceRow key={log.id} icon="✓" title={log.action+' '+log.resourceType} meta={new Date(log.createdAt).toLocaleString()} status="RECORDED"/>):<EmptyLine text="Workspace activity will appear here as resources are created."/>}</section><div className="cc-safety"><b>Execution safeguards</b><span>Payments: disabled</span><span>Live deployments: disabled</span><span>Domain purchases: disabled</span></div></>}
          {data&&tab==='sites'&&<div className="cc-single"><section className="cc-panel"><div className="cc-panel-head"><div><p className="cc-eyebrow">AI WEBSITE & APP STUDIO</p><h2>Create a project</h2></div><span className="cc-pill">DRAFT FIRST</span></div><form className="cc-form" onSubmit={e=>void create(e,'project')}><label>Project name<input required maxLength={100} value={projectName} onChange={e=>setProjectName(e.target.value)} placeholder="My business website"/></label><label>Project type<select value={projectType} onChange={e=>setProjectType(e.target.value)}><option value="website">Website</option><option value="application">Web application</option></select></label><button className="cc-primary" disabled={busy}>Create project ↗</button></form></section><section className="cc-panel"><div className="cc-panel-head"><h2>Your projects</h2><span className="cc-pill">{data.projects.length} TOTAL</span></div>{data.projects.length?data.projects.map(item=><ResourceRow key={item.id} icon="▣" title={item.name} meta={item.slug||''} status={item.status}/>):<EmptyLine text="Create your first website or application."/>}</section></div>}
          {data&&tab==='store'&&<div className="cc-single"><section className="cc-panel"><div className="cc-panel-head"><div><p className="cc-eyebrow">COMMERCE ENGINE</p><h2>Add a product</h2></div><span className="cc-pill">INR · PAISE LEDGER</span></div><form className="cc-form" onSubmit={e=>void create(e,'product')}><label>Product name<input required maxLength={100} value={productName} onChange={e=>setProductName(e.target.value)} placeholder="Product or service"/></label><div className="cc-form-row"><label>Price (₹)<input required type="number" min="0.01" step="0.01" value={price} onChange={e=>setPrice(e.target.value)} placeholder="499.00"/></label><label>Inventory<input type="number" min="0" step="1" value={inventory} onChange={e=>setInventory(e.target.value)}/></label></div><button className="cc-primary" disabled={busy}>Add product ↗</button></form></section><section className="cc-panel"><div className="cc-panel-head"><h2>Product catalogue</h2><span className="cc-pill">{data.products.length} PRODUCTS</span></div>{data.products.length?data.products.map(item=><ResourceRow key={item.id} icon="◇" title={item.name} meta={'₹'+(Number(item.pricePaise||0)/100).toLocaleString('en-IN')+' · Stock '+item.inventory} status={item.status}/>):<EmptyLine text="Your catalogue is empty."/>}</section></div>}
          {data&&tab==='agents'&&<div className="cc-single"><section className="cc-panel"><div className="cc-panel-head"><div><p className="cc-eyebrow">AGENT MARKETPLACE</p><h2>Register an agent</h2></div><span className="cc-pill">MANUAL APPROVAL</span></div><form className="cc-form" onSubmit={e=>void create(e,'agent')}><label>Agent name<input required maxLength={100} value={agentName} onChange={e=>setAgentName(e.target.value)} placeholder="Commerce assistant"/></label><label>Purpose<textarea required maxLength={500} value={agentPurpose} onChange={e=>setAgentPurpose(e.target.value)} placeholder="Describe what this agent should help with."/></label><label>Preferred model<select value={provider} onChange={e=>setProvider(e.target.value)}><option value="openai">OpenAI</option><option value="anthropic">Claude</option><option value="google">Gemini</option></select></label><button className="cc-primary" disabled={busy}>Register agent ↗</button></form></section><section className="cc-panel"><div className="cc-panel-head"><h2>Registered agents</h2><span className="cc-pill">{data.agents.length} AGENTS</span></div>{data.agents.length?data.agents.map(item=><ResourceRow key={item.id} icon="✳" title={item.name} meta={item.purpose||item.provider||''} status={item.status}/>):<EmptyLine text="No agents registered yet."/>}</section></div>}
          {data&&tab==='deployments'&&<section className="cc-panel"><div className="cc-panel-head"><div><p className="cc-eyebrow">CLOUD CONTROL PLANE</p><h2>Deployment history</h2></div><span className="cc-pill">READ ONLY</span></div>{data.deployments.length?data.deployments.map(item=><ResourceRow key={item.id} icon="↗" title={item.project?.name||'Project deployment'} meta={item.provider+' · '+item.environment} status={item.status}/>):<EmptyLine text="No deployment records. Connect a provider before creating deployments."/>}<div className="cc-safety"><b>Live deployment controls are locked.</b><span>Provider credentials and project permissions must be configured and explicitly approved before a deployment adapter is enabled.</span></div></section>}
        </>}
        {error&&<div className="cc-error" role="alert">{error}<button onClick={()=>setError('')}>×</button></div>}{notice&&<div className="cc-notice" role="status">{notice}<button onClick={()=>setNotice('')}>×</button></div>}
        <footer className="cc-footer">Corleon Engine · Cloud & Commerce <span>Private by default · INR-native · Execution gated</span></footer>
      </div>
    </section>
  </main>;
}

function ResourceRow({icon,title,meta,status}:{icon:string;title:string;meta:string;status:string}){return <div className="cc-resource"><span className="cc-resource-icon">{icon}</span><div><b>{title}</b><small>{meta}</small></div><span className="cc-resource-status">{status}</span></div>}
function EmptyLine({text}:{text:string}){return <div className="cc-empty-line">{text}</div>}
