import './platform-studio.css';

const modules = [
  {
    number: '01',
    name: 'Website & App Studio',
    label: 'CREATION',
    status: 'Planned',
    description:
      'Turn a business brief into a reviewed project specification, a versioned application, an isolated preview, and an approval-gated deployment request.',
    capabilities: ['Prompt-to-project briefs', 'Reviewed templates', 'Preview environments', 'Deployment approvals'],
    href: null,
  },
  {
    number: '02',
    name: 'Commerce Engine',
    label: 'REVENUE',
    status: 'Foundation exists',
    description:
      'Unify products, checkout, orders, subscriptions, refunds, GST-aware invoices, and payment reconciliation across supported providers.',
    capabilities: ['Razorpay & Stripe adapters', 'INR and GST workflows', 'Subscriptions & invoices', 'Signed webhook processing'],
    href: '/business',
  },
  {
    number: '03',
    name: 'Multi-Model AI Gateway',
    label: 'INTELLIGENCE',
    status: 'Connected providers vary',
    description:
      'Route work across OpenAI, Claude, Gemini, and future providers with model policies, budgets, usage metering, and traceable requests.',
    capabilities: ['Provider-neutral routing', 'Model allowlists', 'Usage & cost ledger', 'Budget and data policies'],
    href: '/#integrations',
  },
  {
    number: '04',
    name: 'Agent Marketplace',
    label: 'AUTOMATION',
    status: 'Runtime required',
    description:
      'Discover and operate versioned specialist agents with explicit tool permissions, scoped access, human approvals, and execution history.',
    capabilities: ['Versioned agent manifests', 'Tool allowlists', 'Approval checkpoints', 'Auditable agent runs'],
    href: '/#agents',
  },
  {
    number: '05',
    name: 'Infrastructure Manager',
    label: 'OPERATIONS',
    status: 'Read-only first',
    description:
      'Bring GitHub and Vercel projects, deployments, build health, and domains into one operational view. Privileged changes remain approval-gated.',
    capabilities: ['GitHub project inventory', 'Vercel deployment status', 'Domain and environment mapping', 'Approval-gated production actions'],
    href: null,
  },
];

export default function PlatformStudioPage() {
  return (
    <main className="platform-studio">
      <header className="ps-topbar">
        <a className="ps-brand" href="/" aria-label="Corleon Engine home">
          <span className="ps-brand-mark">C</span>
          <span>corleon<span className="ps-accent">.</span></span>
        </a>
        <nav aria-label="Platform navigation">
          <a href="/">Command Center</a>
          <a href="/business">Business OS</a>
          <span className="ps-current">Platform Studio</span>
        </nav>
        <span className="ps-private"><i /> PRIVATE WORKSPACE</span>
      </header>

      <section className="ps-hero">
        <div className="ps-kicker"><span /> ONE PLATFORM. FIVE ENGINES.</div>
        <h1>Build, operate, and<br /><em>scale with Corleon.</em></h1>
        <p>
          A unified operating layer for AI applications, commerce, agents, and infrastructure.
          Shared identity, billing, governance, and audit — without splitting your work across disconnected tools.
        </p>
        <div className="ps-hero-actions">
          <a className="ps-primary" href="/business">Open Business OS <span>↗</span></a>
          <a className="ps-secondary" href="#modules">Explore platform modules <span>↓</span></a>
        </div>
        <div className="ps-orbit ps-orbit-one" aria-hidden="true" />
        <div className="ps-orbit ps-orbit-two" aria-hidden="true" />
        <div className="ps-orbit-core" aria-hidden="true">C</div>
      </section>

      <section className="ps-principles" aria-label="Platform principles">
        <div><span>01</span><b>One identity layer</b><small>Organization-scoped access</small></div>
        <div><span>02</span><b>One governance layer</b><small>Policies, approvals, audit</small></div>
        <div><span>03</span><b>One usage ledger</b><small>Metering and cost controls</small></div>
        <div><span>04</span><b>Open integrations</b><small>Providers stay replaceable</small></div>
      </section>

      <section className="ps-modules" id="modules">
        <div className="ps-section-heading">
          <div>
            <div className="ps-kicker">THE CORLEON PLATFORM</div>
            <h2>Five engines. One command layer.</h2>
          </div>
          <p>Readiness is shown honestly. Capabilities become actionable as their services and permissions are connected.</p>
        </div>
        <div className="ps-module-grid">
          {modules.map((module) => (
            <article className="ps-module-card" key={module.number}>
              <div className="ps-card-top">
                <span className="ps-number">{module.number}</span>
                <span className="ps-status">{module.status}</span>
              </div>
              <div className="ps-module-label">{module.label}</div>
              <h3>{module.name}</h3>
              <p>{module.description}</p>
              <ul>
                {module.capabilities.map((capability) => <li key={capability}>{capability}</li>)}
              </ul>
              {module.href ? (
                <a className="ps-card-link" href={module.href}>Open existing workspace <span>↗</span></a>
              ) : (
                <span className="ps-card-note">Integration rollout planned</span>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="ps-governance">
        <div>
          <div className="ps-kicker">BUILT FOR CONTROL</div>
          <h2>Automation with<br /><em>human accountability.</em></h2>
        </div>
        <div className="ps-governance-copy">
          <p>Every module follows the same platform rules: tenant isolation, least-privilege permissions, server-side validation, immutable usage records, and traceable approvals.</p>
          <div className="ps-guardrails">
            <span><i /> Live payments disabled by default</span>
            <span><i /> Production deploys require approval</span>
            <span><i /> Generated code runs in isolated sandboxes</span>
            <span><i /> Provider secrets stay server-side</span>
          </div>
        </div>
      </section>

      <footer className="ps-footer">
        <a className="ps-brand" href="/"><span className="ps-brand-mark">C</span><span>corleon<span className="ps-accent">.</span></span></a>
        <span>Corleon Engine · Platform Studio</span>
        <a href="/api/health">System health ↗</a>
      </footer>
    </main>
  );
}
