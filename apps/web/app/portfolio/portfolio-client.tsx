'use client';

import { useMemo, useState } from 'react';

type Category = 'All' | 'AI & Intelligence' | 'Commerce' | 'Infrastructure';
type Project = {
  name: string;
  category: Exclude<Category, 'All'>;
  summary: string;
  detail: string;
  tags: string[];
  mark: string;
  tone: string;
  href?: string;
  label: string;
};

const projects: Project[] = [
  {
    name: 'Corleon Engine',
    category: 'AI & Intelligence',
    summary: 'A unified AI command center for agents, knowledge, integrations, and operational workflows.',
    detail: 'Platform',
    tags: ['Next.js', 'AI agents', 'MCP', 'Prisma'],
    mark: 'C',
    tone: 'violet',
    href: '/',
    label: 'Explore platform',
  },
  {
    name: 'Developer Intelligence',
    category: 'AI & Intelligence',
    summary: 'A research pipeline that collects, verifies, and organizes technical knowledge into useful signals.',
    detail: 'Research system',
    tags: ['Collection', 'Verification', 'Technology radar'],
    mark: 'DI',
    tone: 'blue',
    label: 'Part of Corleon',
  },
  {
    name: 'Lost in Space',
    category: 'Commerce',
    summary: 'A storefront concept exploring product discovery and a distinctive digital retail experience.',
    detail: 'Storefront concept',
    tags: ['E-commerce', 'Catalog', 'Brand experience'],
    mark: 'LS',
    tone: 'pink',
    label: 'Commerce concept',
  },
  {
    name: 'kickfreaks',
    category: 'Commerce',
    summary: 'A sneaker commerce concept focused on a clear shopping journey and an INR-first experience.',
    detail: 'Commerce concept',
    tags: ['Retail', 'INR', 'Payments'],
    mark: 'KF',
    tone: 'orange',
    label: 'Commerce concept',
  },
  {
    name: 'soldsoul',
    category: 'Commerce',
    summary: 'A fashion storefront direction built around bold typography, monochrome styling, and curated drops.',
    detail: 'Brand & storefront',
    tags: ['Fashion', 'Storefront', 'Brand system'],
    mark: 'SS',
    tone: 'lime',
    label: 'Commerce concept',
  },
  {
    name: 'Corleon Infrastructure',
    category: 'Infrastructure',
    summary: 'Shared foundations for secure integrations, observability, deployment, and reliable application services.',
    detail: 'Platform foundation',
    tags: ['Vercel', 'PostgreSQL', 'CI/CD', 'Security'],
    mark: 'CI',
    tone: 'teal',
    label: 'Platform foundation',
  },
];

const categories: Category[] = ['All', 'AI & Intelligence', 'Commerce', 'Infrastructure'];

export default function PortfolioClient() {
  const [category, setCategory] = useState<Category>('All');
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);

  const visibleProjects = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return projects.filter((project) => {
      const matchesCategory = category === 'All' || project.category === category;
      const searchable = [project.name, project.summary, project.category, ...project.tags].join(' ').toLowerCase();
      return matchesCategory && (!normalized || searchable.includes(normalized));
    });
  }, [category, query]);

  return (
    <main className="portfolio-shell">
      <header className="portfolio-header">
        <a className="portfolio-brand" href="/portfolio" aria-label="Corleon portfolio home">
          <span className="portfolio-brand-mark">C</span>
          <span>corleon<span className="brand-period">.</span></span>
        </a>
        <button className="portfolio-menu-toggle" type="button" aria-expanded={menuOpen} aria-label="Toggle navigation" onClick={() => setMenuOpen((open) => !open)}>
          <span /><span />
        </button>
        <nav className={menuOpen ? 'portfolio-nav is-open' : 'portfolio-nav'} aria-label="Portfolio navigation">
          <a href="#work" onClick={() => setMenuOpen(false)}>Selected work</a>
          <a href="#about" onClick={() => setMenuOpen(false)}>About</a>
          <a href="#contact" className="nav-contact" onClick={() => setMenuOpen(false)}>Get in touch <span>↗</span></a>
        </nav>
      </header>

      <section className="portfolio-hero">
        <div className="hero-copy">
          <p className="portfolio-kicker"><span className="kicker-line" /> INDEPENDENT BUILDER · PRODUCT & TECHNOLOGY</p>
          <h1>Building useful things<br />for a <span>complex world.</span></h1>
          <p className="hero-description">A growing collection of products, experiments, and systems across AI, developer intelligence, and digital commerce.</p>
          <div className="hero-actions">
            <a className="primary-link" href="#work">Explore selected work <span>↘</span></a>
            <a className="secondary-link" href="https://github.com/karandeep2799-source" target="_blank" rel="noreferrer">GitHub profile ↗</a>
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="orbit orbit-three" />
          <div className="orbit-core"><span>C</span></div>
          <span className="orbit-node node-one">AI</span><span className="orbit-node node-two">DEV</span><span className="orbit-node node-three">OPS</span>
          <span className="art-caption">IDEAS → SYSTEMS → IMPACT</span>
        </div>
        <div className="hero-index"><span>01 / 03</span><span>PORTFOLIO OVERVIEW</span></div>
      </section>

      <section className="portfolio-work" id="work">
        <div className="work-heading">
          <div><p className="portfolio-kicker">A FEW THINGS IN MOTION</p><h2>Selected work<span>.</span></h2></div>
          <p className="work-intro">Different problems. One consistent approach: make technology practical, connected, and easier to use.</p>
        </div>

        <div className="project-controls">
          <div className="category-filters" role="group" aria-label="Filter projects by category">
            {categories.map((item) => (
              <button key={item} type="button" className={category === item ? 'filter-chip active' : 'filter-chip'} aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>
            ))}
          </div>
          <label className="project-search">
            <span aria-hidden="true">⌕</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a project" aria-label="Search projects" />
          </label>
        </div>

        <div className="project-grid" aria-live="polite">
          {visibleProjects.map((project, index) => (
            <article className="project-card" key={project.name}>
              <div className="project-card-top">
                <span className={'project-mark ' + project.tone}>{project.mark}</span>
                <span className="project-number">0{index + 1}</span>
              </div>
              <div className="project-card-body">
                <p className="project-category">{project.category} <span>·</span> {project.detail}</p>
                <h3>{project.name}</h3>
                <p className="project-summary">{project.summary}</p>
                <div className="project-tags">{project.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>
              </div>
              <div className="project-card-footer">
                <span>{project.label}</span>
                {project.href ? <a href={project.href} aria-label={project.label + ': ' + project.name}>Explore <span>↗</span></a> : <span className="project-status">In development</span>}
              </div>
            </article>
          ))}
          {visibleProjects.length === 0 && <div className="empty-projects"><span>⌕</span><h3>No matching projects</h3><p>Try another keyword or choose a different category.</p><button type="button" onClick={() => { setCategory('All'); setQuery(''); }}>Clear filters</button></div>}
        </div>
      </section>

      <section className="portfolio-about" id="about">
        <div className="about-label"><p className="portfolio-kicker">THE THINKING</p><span>02 / 03</span></div>
        <div className="about-content">
          <h2>Curiosity is the starting point.<br /><span>Execution is the differentiator.</span></h2>
          <p>The work spans product building, automation, AI systems, and online commerce. The goal is to connect the moving parts—from a useful interface to the data and infrastructure that make it dependable.</p>
          <div className="principles">
            <div><span>01</span><b>Build with purpose</b><p>Start with a real problem and keep the experience focused.</p></div>
            <div><span>02</span><b>Connect the system</b><p>Design products that work with the tools and workflows people already use.</p></div>
            <div><span>03</span><b>Improve continuously</b><p>Prefer measurable progress, clear feedback, and dependable foundations.</p></div>
          </div>
        </div>
      </section>

      <section className="portfolio-contact" id="contact">
        <div><p className="portfolio-kicker">HAVE A GOOD PROBLEM?</p><h2>Let’s make<br /><span>something matter.</span></h2></div>
        <div className="contact-side"><p>Open to thoughtful collaborations, product ideas, and conversations about technology.</p><a href="https://github.com/karandeep2799-source" target="_blank" rel="noreferrer">Connect on GitHub <span>↗</span></a></div>
        <span className="contact-index">03 / 03</span>
      </section>

      <footer className="portfolio-footer">
        <a className="portfolio-brand" href="/portfolio"><span className="portfolio-brand-mark">C</span><span>corleon<span className="brand-period">.</span></span></a>
        <span>Independent work. Connected thinking.</span>
        <a href="/">Back to Corleon Engine ↗</a>
        <span>© {new Date().getFullYear()} Corleon</span>
      </footer>
    </main>
  );
}
