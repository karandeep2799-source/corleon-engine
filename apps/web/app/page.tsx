'use client';
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { signOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import KnowledgeHub from './knowledge-hub';
type Provider='primary'|'reasoning'|'fast'; type View='home'|'chat'|'agents'|'knowledge'|'tasks'|'integrations'|'activity'|'settings';
type Message={role:'user'|'assistant';content:string;id:string}; type Conversation={id:string;title:string;updatedAt:string;_count:{messages:number}}; type ProviderStatus={id:Provider;name:string;configured:boolean;model:string};
const nav:{id:View;label:string;icon:string}[]=[{id:'home',label:'Command center',icon:'⌂'},{id:'chat',label:'AI workspace',icon:'✳'},{id:'agents',label:'Agents',icon:'◈'},{id:'knowledge',label:'Knowledge hub',icon:'▤'},{id:'tasks',label:'Tasks & workflows',icon:'✓'},{id:'integrations',label:'Integrations',icon:'⌘'},{id:'activity',label:'Activity',icon:'↗'}];
const names:Record<Provider,string>={primary:'Primary model',reasoning:'Advanced reasoning',fast:'Fast model'};
export default function Home(){
 const router=useRouter();
 const [view,setView]=useState<View>('home'),[provider,setProvider]=useState<Provider>('primary'),[providers,setProviders]=useState<ProviderStatus[]>([]),[token,setToken]=useState(''),[tokenInput,setTokenInput]=useState(''),[draft,setDraft]=useState(''),[messages,setMessages]=useState<Message[]>([]),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(''),[mobile,setMobile]=useState(false),[protectedAccess,setProtectedAccess]=useState(false),[authenticated,setAuthenticated]=useState(false),[conversationId,setConversationId]=useState<string|null>(null),[conversations,setConversations]=useState<Conversation[]>([]);
 const scroll=useRef<HTMLDivElement>(null);
 useEffect(()=>{scroll.current?.scrollTo({top:scroll.current.scrollHeight,behavior:'smooth'})},[messages,busy]);
 const loadConversations=useCallback(async()=>{const response=await fetch('/api/ai/conversations',{cache:'no-store'});if(!response.ok)return;const data=await response.json().catch(()=>({}));if(Array.isArray(data.conversations))setConversations(data.conversations)},[]);
 const refresh=useCallback(async()=>{setLoading(true);try{const r=await fetch('/api/ai/status',{cache:'no-store'});const d=await r.json();let signedIn=false;if(d.authenticationConfigured){const sessionResponse=await fetch('/api/auth/session',{cache:'no-store'});const session=await sessionResponse.json().catch(()=>null);signedIn=Boolean(session?.user?.id)}setAuthenticated(signedIn);if(r.ok&&Array.isArray(d.providers))setProviders(d.providers);setProtectedAccess(signedIn||Boolean(d.accessControlEnabled));if(signedIn)await loadConversations();else setConversations([])}catch{setError('Could not reach Corleon services. Check your connection.')}finally{setLoading(false)}},[loadConversations]);
 useEffect(()=>{
  const timeout=window.setTimeout(()=>{
   const saved=sessionStorage.getItem('corleon-ai-access');
   if(saved){setToken(saved);setTokenInput(saved)}
   void refresh();
  },0);
  return ()=>window.clearTimeout(timeout);
 },[refresh]);
 async function openConversation(id:string){setError('');try{const response=await fetch('/api/ai/conversations/'+encodeURIComponent(id),{cache:'no-store'});const data=await response.json();if(!response.ok)throw new Error(data.error||'Conversation could not be opened.');const conversation=data.conversation;setConversationId(conversation.id);setMessages((conversation.messages||[]).map((message: {id:string;role:'user'|'assistant';content:string})=>({id:message.id,role:message.role,content:message.content})));choose('chat')}catch(cause){setError(cause instanceof Error?cause.message:'Conversation could not be opened.')}}
 function newConversation(){setConversationId(null);setMessages([]);setDraft('');setError('');choose('chat')}
 function choose(v:View){setView(v);setMobile(false);setError('')}
 function saveToken(){const value=tokenInput.trim();if(!value){setError('Enter your private Corleon AI access token.');return}sessionStorage.setItem('corleon-ai-access',value);setToken(value);setError('')}
 async function send(e?:FormEvent){e?.preventDefault();const text=draft.trim();if(!text||busy)return;if(!token&&!authenticated){router.push('/login');return}
 const next=[...messages,{role:'user' as const,content:text,id:crypto.randomUUID()}];setMessages(next);setDraft('');setBusy(true);setError('');
 try{
 const headers:Record<string,string>={'content-type':'application/json'};
 if(token)headers['x-corleon-access-token']=token;
 const payload={provider,messages:authenticated?[{role:'user',content:text}]:next.slice(-20).map(({role,content})=>({role,content})),...(authenticated&&conversationId?{conversationId}:{})};
 if(authenticated){
  const response=await fetch('/api/ai/chat/stream',{method:'POST',headers,body:JSON.stringify(payload)});
  if(!response.ok){const errorData=await response.json().catch(()=>({}));throw new Error(errorData.error||'AI request failed.')}
  if(!response.body)throw new Error('Streaming is unavailable in this browser.');
  const assistantId=crypto.randomUUID();
  setMessages(current=>[...current,{role:'assistant',content:'',id:assistantId}]);
  const reader=response.body.getReader();
  const decoder=new TextDecoder();
  let buffer='';
  let completed=false;
  while(true){
   const {done,value}=await reader.read();
   buffer+=decoder.decode(value||new Uint8Array(),{stream:!done});
   buffer=buffer.replace(/\r\n/g,'\n');
   let boundary=buffer.indexOf('\n\n');
   while(boundary>=0){
    const frame=buffer.slice(0,boundary);buffer=buffer.slice(boundary+2);
    const data=frame.split('\n').filter(line=>line.startsWith('data:')).map(line=>line.slice(5).trimStart()).join('\n');
    if(data){
     const event=JSON.parse(data);
     if(event.type==='delta'&&typeof event.text==='string'){
      setMessages(current=>current.map(message=>message.id===assistantId?{...message,content:message.content+event.text}:message));
     }else if(event.type==='done'){
      if(typeof event.conversationId==='string')setConversationId(event.conversationId);
      completed=true;
     }else if(event.type==='error'){
      throw new Error(typeof event.message==='string'?event.message:'The AI stream failed.');
     }
    }
    boundary=buffer.indexOf('\n\n');
   }
   if(done)break;
  }
  if(!completed)throw new Error('The AI stream ended before completion. Try again.');
  void loadConversations();
 }else{
  const response=await fetch('/api/ai/chat',{method:'POST',headers,body:JSON.stringify(payload)});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||'AI request failed.');
  setMessages(current=>[...current,{role:'assistant',content:data.message,id:crypto.randomUUID()}]);
 }
}
 catch(cause){setError(cause instanceof Error?cause.message:'Something went wrong. Try again.')}finally{setBusy(false)}}
 const ready=useMemo(()=>providers.filter(p=>p.configured),[providers]),active=providers.find(p=>p.id===provider),title=nav.find(n=>n.id===view)?.label||'Command center';
 const selectProvider=<select value={provider} onChange={e=>setProvider(e.target.value as Provider)}>{(['primary','reasoning','fast'] as Provider[]).map(id=><option key={id} value={id}>{names[id]}</option>)}</select>;
 return <main className="app-shell">
  <aside className={'sidebar '+(mobile?'sidebar-open':'')}>
   <button className="brand" onClick={()=>choose('home')}><span className="brand-symbol">C</span><span className="brand-copy"><b>corleon<span>.</span></b><small>ENGINE / AI COMMAND</small></span></button>
   <div className="workspace-label">WORKSPACE</div><nav className="side-nav" aria-label="Main navigation">{nav.map(n=><button key={n.id} className={'nav-link '+(view===n.id?'active':'')} onClick={()=>choose(n.id)}><span className="nav-icon">{n.icon}</span>{n.label}{n.id==='chat'&&<i className="nav-live"/>}</button>)}</nav>
   <div className="sidebar-bottom"><div className="sidebar-status"><i className="status-dot"/>Platform online <small>·</small><span>v1.0</span></div><button className="profile-button" onClick={()=>choose('settings')}><span className="avatar">CE</span><span><b>Owner workspace</b><small>Workspace settings</small></span><span className="profile-more">···</span></button></div>
  </aside>
  <section className="main-area"><header className="topbar"><button className="mobile-menu" onClick={()=>setMobile(!mobile)} aria-label="Toggle navigation">☰</button><div className="breadcrumbs">Corleon Engine <span>/</span> <b>{title}</b></div><div className="topbar-right"><span className="environment-pill"><i/>PRIVATE WORKSPACE</span><button className="top-icon" onClick={()=>choose('settings')} aria-label="Settings">⚙</button><span className="avatar top-avatar">CE</span></div></header>
   <div className="page-content">
   {view==='home'&&<>
    <div className="welcome-line"><div><p className="eyebrow">YOUR INTELLIGENCE, IN ONE PLACE</p><h1>Good to see you<span className="accent">.</span></h1><p className="intro">Your AI workspace is ready. Ask a question, run an agent, or explore your connected knowledge.</p></div><div className="online-pill"><i className="status-dot"/>Core online</div></div>
    <section className="prompt-panel"><div className="prompt-heading"><b><span className="prompt-glow">✳</span>What would you like Corleon to do?</b><span>AI WORKSPACE</span></div><form onSubmit={e=>{choose('chat');void send(e)}}><textarea aria-label="Ask Corleon AI" rows={2} placeholder="Ask anything. Research, analyze, plan, or create…" value={draft} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();choose('chat');void send()}}}/><div className="prompt-actions"><label className="provider-select"><span>Model</span>{selectProvider}</label><button className="send-button" type="submit" disabled={!draft.trim()||busy}>Start with Corleon ↗</button></div></form><div className="suggestion-row">{['Research a topic','Summarize a document','Plan my next tasks'].map(t=><button key={t} onClick={()=>{setDraft(t);choose('chat')}}>{t} <span>↗</span></button>)}</div></section>
    <div className="section-heading"><div><p className="eyebrow">WORKSPACE OVERVIEW</p><h2>Your AI ecosystem</h2></div><button className="subtle-button" onClick={()=>void refresh()}>Refresh status ↻</button></div>
    <div className="overview-grid"><Card icon="✳" color="purple" meta="CORE EXPERIENCE" title="AI Workspace" desc="Chat with your configured intelligence models in one private workspace." action="Open workspace" click={()=>choose('chat')}/><Card icon="◈" color="blue" meta="AUTONOMOUS WORK" title="AI Agents" desc="Manage specialist agents, tools, permissions and execution state." action="Explore agents" click={()=>choose('agents')}/><Card icon="▤" color="teal" meta="YOUR CONTEXT" title="Knowledge Hub" desc="Bring trusted sources together for grounded AI work." action="Explore knowledge" click={()=>choose('knowledge')}/><Card icon="✓" color="amber" meta="EXECUTION" title="Tasks & workflows" desc="Keep work visible with clear states, history and approvals." action="View tasks" click={()=>choose('tasks')}/></div>
    <div className="lower-grid"><section className="panel"><div className="panel-heading"><div><p className="eyebrow">MODEL CONNECTIONS</p><h3>AI models</h3></div><button onClick={()=>choose('integrations')}>Manage →</button></div>{loading?<p className="muted-copy">Checking model configuration…</p>:providers.map(p=><div className="provider-row" key={p.id}><span className={'provider-mark '+p.id}>{p.id==='primary'?'P':p.id==='reasoning'?'R':'F'}</span><span><b>{p.name}</b><small>{p.configured?p.model:'Not configured'}</small></span><span className={'state-label '+(p.configured?'ready':'')}><i/>{p.configured?'Ready':'Not connected'}</span></div>)}</section>
    <section className="panel"><div className="panel-heading"><div><p className="eyebrow">PLATFORM STATUS</p><h3>System health</h3></div><span className="health-badge"><i/>Operational</span></div><div className="health-line"><span>Web application</span><b className="healthy">Online</b></div><div className="health-line"><span>AI access control</span><b>{protectedAccess?'Protected':'Setup required'}</b></div><div className="health-line"><span>Configured providers</span><b>{ready.length} / 3</b></div><a className="health-link" href="/api/health" target="_blank" rel="noreferrer">View health endpoint ↗</a></section></div>
   </>}
   {view==='chat'&&<section className="chat-workspace"><div className="chat-title"><div><p className="eyebrow">PRIVATE AI SESSION</p><h1>AI Workspace<span className="accent">.</span></h1><p className="intro">One conversation. Your choice of model. Your context stays in control.</p></div><label className="provider-select chat-provider"><span>MODEL</span>{selectProvider}</label></div>
    <div className="conversation-toolbar"><div className="conversation-actions"><button className="subtle-button" onClick={newConversation}>＋ New chat</button><button className="subtle-button" onClick={()=>void loadConversations()}>Refresh history ↻</button></div><div className="conversation-history" aria-label="Recent conversations">{conversations.map(item=><button key={item.id} className={'conversation-history-item '+(conversationId===item.id?'selected':'')} onClick={()=>void openConversation(item.id)} title={item.title}><span>{item.title}</span><small>{item._count.messages} messages</small></button>)}{conversations.length===0&&<span className="muted-copy">Your saved conversations will appear here.</span>}</div></div><div className="chat-window"><div className="chat-messages" ref={scroll}>{messages.length===0?<div className="chat-empty"><div className="empty-orb">✳</div><h2>What can I help you with?</h2><p>Start a conversation with Corleon. Your configured provider will power the response.</p><div className="chat-suggestions">{['Explain a complex topic simply','Help me plan a project','Analyze an idea and its risks'].map(t=><button key={t} onClick={()=>setDraft(t)}>{t} ↗</button>)}</div></div>:messages.map(m=><article className={'message '+m.role} key={m.id}><span className="message-avatar">{m.role==='user'?'YOU':'C'}</span><div><small>{m.role==='user'?'You':'Corleon AI'}</small><p>{m.content}</p></div></article>)}{busy&&<article className="message assistant"><span className="message-avatar">C</span><div><small>Corleon AI</small><p className="typing">Thinking…</p></div></article>}</div><form className="chat-compose" onSubmit={send}><textarea aria-label="Message Corleon AI" rows={2} placeholder="Message Corleon… (Enter to send, Shift + Enter for a new line)" value={draft} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();void send()}}}/><div><span>{active?.configured?active.name+' · '+active.model:names[provider]+' · setup required'}</span><button className="send-button" type="submit" disabled={!draft.trim()||busy}>Send ↗</button></div></form></div><div className="chat-footnote">AI responses can be inaccurate. Verify important information before acting.</div></section>}
   {view==='agents'&&<Empty icon="◈" eyebrow="AGENT OPERATIONS" title="Your agents, orchestrated." desc="This workspace is ready for specialist agents. Connect an agent runtime before enabling autonomous execution." action="Configure integrations" click={()=>choose('integrations')}/>}
   {view==='knowledge'&&<KnowledgeHub authenticated={authenticated}/>}
   {view==='tasks'&&<Empty icon="✓" eyebrow="WORKFLOW CONTROL" title="A clear view of every task." desc="Your task queue will show workflow runs, owners, execution history and approval gates as they are connected." action="View integrations" click={()=>choose('integrations')}/>}
   {view==='activity'&&<Empty icon="↗" eyebrow="AUDIT & OBSERVABILITY" title="Nothing to report yet." desc="AI requests and workflow events will appear here when services are connected and activity begins." action="Open AI workspace" click={()=>choose('chat')}/>}
   {view==='integrations'&&<section className="settings-page"><p className="eyebrow">CONNECT YOUR ECOSYSTEM</p><h1>Integrations<span className="accent">.</span></h1><p className="intro">Provider credentials are read only by server-side routes. Never paste model credentials into the browser.</p><div className="integration-grid">{providers.map(p=><article className="integration-card" key={p.id}><div className={'provider-mark large '+p.id}>{p.id==='primary'?'P':p.id==='reasoning'?'R':'F'}</div><h3>{p.name}</h3><p>{p.configured?'Configured · '+p.model:'Add the model credentials in Vercel environment variables.'}</p><span className={'state-label '+(p.configured?'ready':'')}><i/>{p.configured?'Ready':'Not connected'}</span></article>)}</div><div className="notice-card"><b>Server-side configuration</b><p>Configure sign-in and model credentials using encrypted server-side environment variables. Redeploy after changing environment variables.</p></div></section>}
   {view==='settings'&&<section className="settings-page"><p className="eyebrow">WORKSPACE SECURITY</p><h1>Settings<span className="accent">.</span></h1><p className="intro">Manage your account and secure AI workspace access.</p><div className="settings-card"><h3>Account access</h3><p>Sign in with your configured identity provider or a verified email link. Legacy access tokens remain temporarily supported for existing clients.</p><a className="text-action" href="/login">{authenticated?'Manage sign-in':'Sign in to Corleon'} →</a><label className="token-label">Legacy access token<input type="password" autoComplete="off" value={tokenInput} onChange={e=>setTokenInput(e.target.value)} placeholder="Paste your Corleon access token"/></label><div className="settings-actions"><button className="send-button" onClick={saveToken}>Save for this session</button><button className="subtle-button" onClick={()=>{sessionStorage.removeItem('corleon-ai-access');setToken('');setTokenInput('');setMessages([]);setConversationId(null);setError('')}}>Clear token</button>{authenticated&&<button className="subtle-button" onClick={()=>void signOut({callbackUrl:'/login'})}>Sign out</button>}</div><p className="muted-copy">{token?'A session token is saved in this tab.':'No access token saved.'}</p></div><div className="notice-card"><b>Provider setup</b><p>Configure sign-in and model credentials using encrypted server-side environment variables.</p><button className="text-action" onClick={()=>choose('integrations')}>View integrations →</button></div></section>}
   {error&&<div className="error-banner" role="alert"><span>{error}</span><button onClick={()=>setError('')} aria-label="Dismiss error">×</button></div>}
   </div><footer className="app-footer"><span>Corleon Engine <b>·</b> AI Command Center</span><span>Secure by design · Financial execution remains disabled</span></footer>
  </section>{mobile&&<button className="nav-scrim" aria-label="Close navigation" onClick={()=>setMobile(false)}/>}</main>;
}
function Card({icon,color,meta,title,desc,action,click}:{icon:string;color:string;meta:string;title:string;desc:string;action:string;click:()=>void}){return <article className="overview-card"><div className={'card-icon '+color}>{icon}</div><div className="card-meta">{meta}</div><h3>{title}</h3><p>{desc}</p><button onClick={click}>{action} <span>→</span></button></article>}
function Empty({icon,eyebrow,title,desc,action,click}:{icon:string;eyebrow:string;title:string;desc:string;action:string;click:()=>void}){return <section className="empty-workspace"><div className="empty-orb">{icon}</div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p>{desc}</p><button className="send-button" onClick={click}>{action} ↗</button></section>}
