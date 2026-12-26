'use client';

import Image from 'next/image';
import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import styles from './studio.module.css';

type MediaType = 'image' | 'video' | 'voice' | 'music';
type Section = 'overview' | 'creative' | 'chat' | 'agents' | 'flows' | 'knowledge' | 'campaigns' | 'ai-blaster' | 'social-blaster' | 'assets' | 'integrations' | 'inbox' | 'contacts' | 'audience' | 'calendar' | 'cdp' | 'drip' | 'channels' | 'influencer' | 'smart-crm' | 'surveys' | 'call-centre' | 'billing' | 'domains' | 'support' | 'roles' | 'bot-flows';
type Provider = { id: string; label: string; configured: boolean; models: string[] };
const media: { id: MediaType; label: string; symbol: string; detail: string }[] = [
  { id: 'image', label: 'Image', symbol: '▧', detail: 'Text-to-image · references · styles' },
  { id: 'video', label: 'Video', symbol: '▷', detail: 'Text-to-video · image-to-video' },
  { id: 'voice', label: 'Voice', symbol: '◖', detail: 'Speech · dubbing · consented cloning' },
  { id: 'music', label: 'Music', symbol: '♫', detail: 'Lyrics · instrumental · soundtracks' },
];
const modules: { id: Section; label: string; group: string; symbol: string; description: string; tools: string[] }[] = [
  { id: 'overview', label: 'Studio overview', group: 'WORKSPACE', symbol: '⌂', description: 'A single control room for creative AI and business automation.', tools: ['Readiness dashboard', 'Recent work', 'Provider health'] },
  { id: 'creative', label: 'Creative Studio', group: 'CREATE', symbol: '✳', description: 'Generate and organize images, video, voice and music.', tools: ['Image generation', 'Video generation', 'Text-to-speech', 'Music generation', 'Reference uploads', 'Saved asset views'] },
  { id: 'chat', label: 'Multi-AI Chat', group: 'INTELLIGENCE', symbol: '◉', description: 'Compare models and run tool-assisted research.', tools: ['Ask / compare mode', 'Agent mode', 'Web search and fetch', 'Document analysis', 'Excel and PowerPoint deliverables', 'Skills and projects'] },
  { id: 'agents', label: 'Agent Studio', group: 'INTELLIGENCE', symbol: '◇', description: 'Build specialist agents with tools, memory and human approval.', tools: ['Agent instructions', 'Model and tool binding', 'Memory modes', 'Guardrails', 'Human approval', 'Execution traces'] },
  { id: 'flows', label: 'Workflow Studio', group: 'AUTOMATION', symbol: '⌘', description: 'Design event-driven workflows and conversational journeys.', tools: ['Visual flow builder', 'Keyword forms', 'Voice IVR', 'Conditional branches', 'HTTP and MCP nodes', 'Simulator'] },
  { id: 'knowledge', label: 'Knowledge Hub', group: 'AUTOMATION', symbol: '▤', description: 'Connect trusted business knowledge to agents and workflows.', tools: ['Document ingestion', 'Website sources', 'Retrieval and citations', 'Knowledge collections', 'Sync status', 'Access controls'] },
  { id: 'campaigns', label: 'Campaign Studio', group: 'GROWTH', symbol: '↗', description: 'Coordinate approved messaging and customer journeys.', tools: ['Omnichannel campaigns', 'Email and SMS', 'RCS and WhatsApp', 'Drip journeys', 'Email visual builder', 'Templates and sender management'] },
  { id: 'ai-blaster', label: 'AI Blaster', group: 'GROWTH', symbol: '◉', description: 'Manage consent-based SMS/RCS workflows through approved device and provider routes.', tools: ['Device pairing and API keys', 'Projects and templates', 'Campaign scheduling', 'Vendor routing', 'Delivery telemetry', 'Spend and latency reporting'] },
  { id: 'social-blaster', label: 'Social Blaster', group: 'GROWTH', symbol: '◎', description: 'Plan platform-compliant social publishing and engagement workflows.', tools: ['Platform connections', 'Campaign variants', 'Scheduling', 'Device health', 'Task completion analytics', 'Platform policy checks'] },
  { id: 'assets', label: 'Asset Vault', group: 'CREATE', symbol: '▦', description: 'A searchable home for generated and imported creative assets.', tools: ['Search and filters', 'Owner and status', 'Media type and model', 'Saved views', 'Version and rights metadata'] },
  { id: 'integrations', label: 'Integrations', group: 'CONTROL', symbol: '⛓', description: 'Connect model providers, storage, channels and external tools.', tools: ['Provider registry', 'MCP connections', 'API credentials', 'Webhooks', 'Channel connections', 'Usage governance'] },
  { id: 'inbox', label: 'Omnichannel Inbox', group: 'COMMUNICATION', symbol: '▣', description: 'Manage customer conversations and team handoffs in one inbox.', tools: ['Conversation list and thread', 'Contact profile panel', 'Channel and status filters', 'Assignment and priority', 'Tags and search', 'Human handoff'] },
  { id: 'contacts', label: 'Contacts', group: 'SALES', symbol: '♧', description: 'Manage contact records, lists, custom fields and communication consent.', tools: ['CSV import and mapping', 'Duplicate detection', 'Custom fields', 'WhatsApp consent', 'SMS and email consent', 'Suppression lists'] },
  { id: 'audience', label: 'Audience Hub', group: 'SALES', symbol: '◎', description: 'Discover B2B and B2C audiences and export selected research results.', tools: ['B2B business search', 'B2C consumer search', 'Industry and geography filters', 'Role and company filters', 'Email and phone filters', 'CSV/XLSX export'] },
  { id: 'calendar', label: 'Calendar', group: 'SALES', symbol: '▦', description: 'Coordinate personal and team bookings with availability controls.', tools: ['Personal booking links', 'Team booking links', 'Weekly availability', 'Meeting duration and buffers', 'Google/Outlook calendar connection', 'Booking approval'] },
  { id: 'cdp', label: 'Customer Data Platform', group: 'DATA', symbol: '◫', description: 'Unify customer profiles and build event-driven audience segments.', tools: ['Unified customer profiles', 'Store and ad data connectors', 'Event-based segments', 'Purchase behavior rules', 'High-value and at-risk segments', 'Audience export'] },
  { id: 'drip', label: 'Drip Campaigns', group: 'GROWTH', symbol: '⌁', description: 'Build timed customer journeys across supported communication channels.', tools: ['Multi-step sequences', 'Enrollment triggers', 'Channel and template per step', 'Delay and send windows', 'Quiet hours and holidays', 'Journey testing'] },
  { id: 'channels', label: 'Channels & Connections', group: 'COMMUNICATION', symbol: '⛓', description: 'Configure messaging accounts, senders, templates and channel health.', tools: ['WhatsApp connection', 'SMS and RCS senders', 'Email configuration', 'Messenger and Instagram', 'Telegram and Webchat', 'Sending limits and health checks'] },
  { id: 'influencer', label: 'Influencer Marketing', group: 'GROWTH', symbol: '✧', description: 'Coordinate creator tasks, proof review and rewards with governance.', tools: ['Creator task publishing', 'Category and location targeting', 'Reward points and slot limits', 'Proof submission review', 'Referral tracking', 'Payout request review'] },
  { id: 'smart-crm', label: 'Smart CRM & Team Hub', group: 'PEOPLE', symbol: '▤', description: 'Manage employee records, attendance, leave and operational tasks.', tools: ['Company and policy records', 'Employee directory', 'Attendance', 'Leave and WFH approvals', 'Payroll report export', 'Work Hub tasks'] },
  { id: 'surveys', label: 'Survey Forms', group: 'GROWTH', symbol: '☷', description: 'Build surveys, agent scripts and quality forms with conditional logic.', tools: ['Agent scripts and BANT', 'CSAT and NPS', 'QA audit forms', 'Verification forms', 'Conditional logic', 'Preview and response export'] },
  { id: 'call-centre', label: 'Mobile Call Centre', group: 'COMMUNICATION', symbol: '◖', description: 'Coordinate supported SIM, SIP/PBX and cloud voice operations.', tools: ['Agent and lead management', 'Android SIM calling', 'SIP trunk and PBX', 'Cloud VoIP softphone', 'Fallback routing', 'Call reports and recordings'] },
  { id: 'billing', label: 'Billing & Usage', group: 'ADMIN', symbol: '₹', description: 'Track subscriptions, prepaid balances, usage and tax invoices.', tools: ['Plan and subscription', 'Wallet and credits', 'Usage and cost', 'Price book', 'Invoices and GST', 'Payment gateway configuration'] },
  { id: 'domains', label: 'Domains & Web Presence', group: 'ADMIN', symbol: '⌘', description: 'Verify domains and manage tracking, short links and web origins.', tools: ['Domain catalog', 'DNS verification', 'Email tracking domain', 'Short links', 'Preference center', 'Webchat origins and certificates'] },
  { id: 'support', label: 'Support & Help', group: 'ADMIN', symbol: '?', description: 'Search product guidance and track support requests.', tools: ['Help Center search', 'Guides and categories', 'Support tickets', 'Priority and attachments', 'Ticket status', 'Article feedback'] },
  { id: 'roles', label: 'User Roles & Access', group: 'ADMIN', symbol: '♙', description: 'Control workspace membership, roles, permissions and security.', tools: ['Member invitations', 'Role and status management', 'Custom roles', 'Per-module permissions', 'MFA and device state', 'CSV member import'] },
  { id: 'bot-flows', label: 'Bot & Flows', group: 'AUTOMATION', symbol: '⌘', description: 'Build AI agents, keyword-triggered forms and voice IVR journeys.', tools: ['Bot Flow agent builder', 'Keyword Flow forms', 'Call Flow IVR', 'Knowledge base and RAG', 'HTTP and MCP nodes', 'Chat/voice simulation and traces'] },
];

export default function AIStudioPage() {
  const [section, setSection] = useState<Section>('overview');
  const [mediaType, setMediaType] = useState<MediaType>('image');
  const [providers, setProviders] = useState<Provider[]>([]);
  const [storageReady, setStorageReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState('');
  const [prompt, setPrompt] = useState('');
  const [quality, setQuality] = useState('medium');
  const [size, setSize] = useState('1024x1024');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [image, setImage] = useState('');
  const [imageModel, setImageModel] = useState('');
  const [mobileNav, setMobileNav] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/studio/capabilities', { cache: 'no-store' });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Could not load provider capabilities.');
      setProviders(body.providers || []);
      setStorageReady(Boolean(body.storageConfigured));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not reach Corleon services.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setToken(sessionStorage.getItem('corleon-ai-access') || '');
      void refresh();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  const selected = modules.find((item) => item.id === section) || modules[0];
  const readyCount = providers.filter((provider) => provider.configured).length;
  function navigate(id: Section) { setSection(id); setMobileNav(false); setError(''); }

  async function generate(event: FormEvent) {
    event.preventDefault();
    if (!prompt.trim() || busy) return;
    if (!token) { setError('Add your private Corleon AI access token in the main Command Center settings first.'); return; }
    if (mediaType !== 'image') { setError('This media type is catalogued, but its provider adapter is not connected yet. No mock output will be shown.'); return; }
    setBusy(true); setError(''); setImage('');
    try {
      const response = await fetch('/api/studio/generate', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-corleon-access-token': token },
        body: JSON.stringify({ type: mediaType, prompt: prompt.trim(), quality, size }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || 'Generation failed.');
      setImage(body.dataUrl);
      setImageModel(body.model);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Generation failed. Please try again.');
    } finally { setBusy(false); }
  }

  return <main className={styles.shell}>
    <aside className={styles.sidebar + (mobileNav ? ' ' + styles.sidebarOpen : '')}>
      <Link href="/" className={styles.brand}><span className={styles.brandMark}>C</span><span><b>corleon<span>.</span></b><small>ENGINE / CREATIVE INTELLIGENCE</small></span></Link>
      <div className={styles.workspaceLabel}>WORKSPACE</div>
      {['WORKSPACE', 'CREATE', 'INTELLIGENCE', 'AUTOMATION', 'COMMUNICATION', 'SALES', 'DATA', 'GROWTH', 'PEOPLE', 'ADMIN', 'CONTROL'].map((group) => {
        const entries = modules.filter((item) => item.group === group);
        if (!entries.length) return null;
        return <div className={styles.navGroup} key={group}><p>{group}</p>{entries.map((item) => <button key={item.id} className={section === item.id ? styles.navActive : ''} onClick={() => navigate(item.id)}><span>{item.symbol}</span>{item.label}</button>)}</div>;
      })}
      <div className={styles.sidebarBottom}><i />Private workspace <small>·</small> Controlled mode</div>
    </aside>
    <section className={styles.main}>
      <header className={styles.topbar}><button className={styles.mobileToggle} onClick={() => setMobileNav(!mobileNav)} aria-label="Toggle navigation">☰</button><div>Corleon Engine <span>/</span> <b>{selected.label}</b></div><div className={styles.topActions}><span className={styles.environment}>PRIVATE WORKSPACE</span><Link href="/" className={styles.backLink}>Command Center ↗</Link></div></header>
      <div className={styles.content}>
        <div className={styles.headingRow}><div><p className={styles.eyebrow}>CORLEON / UNIFIED AI PLATFORM</p><h1>{selected.label}<span>.</span></h1><p className={styles.subtitle}>{selected.description}</p></div><button className={styles.refresh} onClick={() => void refresh()} disabled={loading}>↻ Refresh status</button></div>
        {section === 'overview' && <><div className={styles.stats}><div><small>PROVIDER CONNECTIONS</small><b>{loading ? '—' : providers.length ? readyCount + ' / ' + providers.length : '0'}</b><span>Configured on server</span></div><div><small>MEDIA WORKFLOWS</small><b>04</b><span>Image · Video · Voice · Music</span></div><div><small>PLATFORM MODULES</small><b>22</b><span>BOL7 core modules mapped</span></div><div><small>ASSET STORAGE</small><b>{storageReady ? 'Ready' : 'Pending'}</b><span>Durable object storage</span></div></div>
          <div className={styles.sectionTitle}><div><p className={styles.eyebrow}>YOUR CREATIVE AND AUTOMATION STACK</p><h2>Everything works together.</h2></div><span>MODULE DIRECTORY</span></div>
          <div className={styles.moduleGrid}>{modules.filter((item) => item.id !== 'overview').map((item) => <button key={item.id} className={styles.moduleCard} onClick={() => navigate(item.id)}><span>{item.symbol}</span><b>{item.label}</b><p>{item.description}</p><small>Open module ↗</small></button>)}</div>
          <section className={styles.panel}><div className={styles.panelHeader}><div><p className={styles.eyebrow}>SERVER-SIDE READINESS</p><h2>Connected providers</h2></div><button className={styles.textButton} onClick={() => navigate('integrations')}>Manage integrations →</button></div>{loading ? <p className={styles.muted}>Checking provider configuration…</p> : providers.map((provider) => <div className={styles.providerRow} key={provider.id}><span className={styles.providerIcon}>{provider.label.slice(0, 1)}</span><span><b>{provider.label}</b><small>{provider.models.join(', ')}</small></span><strong className={provider.configured ? styles.ready : styles.notReady}>{provider.configured ? '● Configured' : '○ Not connected'}</strong></div>)}</section>
        </>}
        {section === 'creative' && <section className={styles.panel}><div className={styles.panelHeader}><div><p className={styles.eyebrow}>GENERATIVE MEDIA WORKSPACE</p><h2>Make something remarkable.</h2></div><span className={styles.statusPill}>Provider-aware generation</span></div>
          <div className={styles.mediaTabs}>{media.map((item) => <button key={item.id} onClick={() => { setMediaType(item.id); setError(''); setImage(''); }} className={mediaType === item.id ? styles.mediaActive : ''}><span>{item.symbol}</span><b>{item.label}</b><small>{item.detail}</small></button>)}</div>
          <div className={styles.generatorGrid}><form className={styles.generatorForm} onSubmit={generate}><label className={styles.fieldLabel}>YOUR CREATIVE BRIEF<textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} rows={6} maxLength={4000} placeholder="Describe the subject, composition, lighting, style and visual direction…" /></label>
            <div className={styles.fieldGrid}><label className={styles.fieldLabel}>MODEL<select disabled={mediaType !== 'image'}><option>OpenAI Images · gpt-image-1</option></select></label><label className={styles.fieldLabel}>QUALITY<select value={quality} onChange={(event) => setQuality(event.target.value)}><option value="low">Draft</option><option value="medium">Standard</option><option value="high">High</option></select></label></div>
            {mediaType === 'image' && <label className={styles.fieldLabel}>CANVAS SIZE<select value={size} onChange={(event) => setSize(event.target.value)}><option value="1024x1024">Square · 1:1</option><option value="1536x1024">Landscape · 3:2</option><option value="1024x1536">Portrait · 2:3</option></select></label>}
            <div className={styles.formFooter}><span>{prompt.length}/4,000 characters</span><button className={styles.primaryButton} disabled={busy || !prompt.trim()}>{busy ? 'Generating…' : 'Generate ' + mediaType + ' ↗'}</button></div>
            {error && <p className={styles.error}>{error}</p>}{!token && <p className={styles.hint}>Private access token required. Configure it in Command Center settings.</p>}
          </form><div className={styles.preview}>{busy ? <div className={styles.loadingState}><i className={styles.spinner} /><b>Creating your image</b><small>Waiting for the configured provider.</small></div> : image ? <><Image src={image} alt="Generated creative output" width={1024} height={1024} unoptimized /><div className={styles.previewFooter}><span>{imageModel}</span><a href={image} download="corleon-generated-image.png">Download PNG ↓</a></div></> : <div className={styles.previewEmpty}><span>✳</span><b>Your canvas starts here</b><small>Generated output appears here. Shared asset persistence requires configured object storage.</small></div>}</div></div>
          <div className={styles.modelNote}><b>Provider catalog:</b> FLUX, GPT Image, Grok, Recraft, Qwen · Kling, Veo, Sora, LTX · ElevenLabs, MiniMax, xAI · Suno, Lyria. Catalog entries do not imply API access; only configured and tested adapters can execute.</div>
        </section>}
        {section !== 'overview' && section !== 'creative' && <section className={styles.panel}><div className={styles.panelHeader}><div><p className={styles.eyebrow}>{selected.group} / CAPABILITY MAP</p><h2>{selected.label}</h2></div><span className={styles.statusPill}>{section === 'chat' ? 'Existing workspace' : 'Integration-gated'}</span></div>
          <p className={styles.moduleIntro}>{section === 'chat' ? 'The existing Corleon AI workspace is available. Open it to use configured OpenAI, Claude or Gemini chat.' : 'This module is included in the unified architecture. Production actions require the corresponding provider, storage or channel integration to be configured and verified.'}</p>
          <div className={styles.toolGrid}>{selected.tools.map((tool, index) => <div className={styles.toolItem} key={tool}><span>{String(index + 1).padStart(2, '0')}</span><b>{tool}</b><small>{section === 'chat' ? 'Available in the existing AI workspace' : 'Implementation target · provider dependent'}</small></div>)}</div>
          {section === 'chat' ? <Link href="/" className={styles.primaryLink}>Open Corleon AI Workspace ↗</Link> : <div className={styles.notice}><b>Safe implementation state</b><p>External delivery, social actions, paid media generation and persistent asset writes remain disabled until real provider credentials, consent rules, storage and approval policies are configured.</p><button className={styles.textButton} onClick={() => navigate('integrations')}>Review integration requirements →</button></div>}
          {section === 'integrations' && <div className={styles.providerList}>{providers.map((provider) => <div key={provider.id}><b>{provider.label}</b><span>{provider.configured ? 'Server credential detected' : 'Credential not detected'}</span></div>)}</div>}
        </section>}
        <footer className={styles.footer}>CORLEON ENGINE <span>·</span> Private by design <span>·</span> Production actions remain approval-gated.</footer>
      </div>
    </section>
  </main>;
}
