'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import styles from './rwa.module.css';

type AssetStatus = 'Due diligence' | 'Structuring' | 'Monitoring';
type Asset = {
  id: string; name: string; location: string; type: string; status: AssetStatus;
  value: string; target: string; occupancy: string; yield: string; initials: string;
  accent: string; description: string;
};

const assets: Asset[] = [
  { id: 'RWA-001', name: 'The Meridian Offices', location: 'Gurugram, Haryana', type: 'Commercial office', status: 'Due diligence', value: '₹42.0 Cr', target: '₹18.0 Cr', occupancy: '92%', yield: '8.1%', initials: 'MO', accent: 'sand', description: 'Grade-A office asset with a diversified tenant mix and long-duration leases. Indicative figures only; title, valuation and cash flows have not been independently verified.' },
  { id: 'RWA-002', name: 'Palm Residences', location: 'Pune, Maharashtra', type: 'Residential', status: 'Structuring', value: '₹18.5 Cr', target: '₹7.5 Cr', occupancy: '86%', yield: '6.4%', initials: 'PR', accent: 'sage', description: 'Mid-market residential rental portfolio proposed for an SPV-level investment structure. No securities or property interests are currently being offered.' },
  { id: 'RWA-003', name: 'Harbour Logistics Park', location: 'Navi Mumbai, Maharashtra', type: 'Industrial logistics', status: 'Monitoring', value: '₹65.0 Cr', target: '₹25.0 Cr', occupancy: '98%', yield: '9.2%', initials: 'HL', accent: 'blue', description: 'Illustrative logistics asset profile with contracted occupancy assumptions. The dashboard does not represent a live investment or a verified return.' },
];

const filters = ['All assets', 'Due diligence', 'Structuring', 'Monitoring'] as const;

function ArrowUpRight() {
  return <svg aria-hidden="true" viewBox="0 0 16 16" className={styles.arrow}><path d="M4 12 12 4M5 4h7v7" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

export default function RwaWorkspace() {
  const [filter, setFilter] = useState<(typeof filters)[number]>('All assets');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Asset | null>(null);
  const visibleAssets = useMemo(() => assets.filter((asset) => {
    const matchesFilter = filter === 'All assets' || asset.status === filter;
    const haystack = `${asset.name} ${asset.location} ${asset.type}`.toLowerCase();
    return matchesFilter && haystack.includes(query.toLowerCase());
  }), [filter, query]);

  return (
    <main className={styles.app}>
      <aside className={styles.sidebar}>
        <Link className={styles.brand} href="/" aria-label="Corleon Engine home"><span className={styles.brandMark}>C</span><span>corleon<span className={styles.brandLight}>.</span></span></Link>
        <div className={styles.workspaceLabel}>WORKSPACE</div>
        <a className={styles.navItem} href="/business"><span>◫</span> Command center</a>
        <a className={styles.navItem} href="/realty/rwa" aria-current="page"><span>▦</span> Realty &amp; RWA</a>
        <a className={styles.navItem} href="/market-intelligence"><span>⌁</span> Market intelligence</a>
        <a className={styles.navItem} href="/securities-reference"><span>◎</span> Securities reference</a>
        <div className={styles.sidebarBottom}><span className={styles.avatar}>R</span><span><strong>Workspace owner</strong><small>Administrator</small></span><span className={styles.more}>···</span></div>
      </aside>

      <section className={styles.main}>
        <header className={styles.topbar}><div className={styles.breadcrumb}>Corleon Engine <span>/</span> Realty &amp; RWA</div><div className={styles.topActions}><span className={styles.environment}><i /> DEMO ENVIRONMENT</span><button className={styles.helpButton} type="button" onClick={() => setSelected(null)}>Help &amp; guidance</button></div></header>
        <div className={styles.content}>
          <div className={styles.headingRow}><div><p className={styles.kicker}>REAL-WORLD ASSET INTELLIGENCE</p><h1>Realty &amp; RWA</h1><p className={styles.subtitle}>A governed workspace for property diligence, asset structuring and token lifecycle oversight.</p></div><button className={styles.primaryButton} type="button" onClick={() => setSelected({ ...assets[0], name: 'New asset intake', description: 'Asset intake is a guided workflow planned for a later release. No property data has been submitted or saved.' })}>＋ <span>New asset intake</span></button></div>

          <div className={styles.notice}><span className={styles.noticeIcon}>i</span><p><strong>Demonstration workspace.</strong> All assets, valuations, yields and investor figures shown here are illustrative sample data. No token issuance, investment offer, wallet connection, trading or payment activity is enabled.</p><a href="#controls">Platform controls <ArrowUpRight /></a></div>

          <section className={styles.metrics} aria-label="Portfolio overview">
            <article className={styles.metricCard}><div className={styles.metricTop}>Tracked asset value <span>↗</span></div><strong>₹125.5 Cr</strong><small><b>3</b> illustrative assets</small><div className={styles.metricLine}><i style={{ width: '72%' }} /></div></article>
            <article className={styles.metricCard}><div className={styles.metricTop}>Indicative pipeline <span>⌁</span></div><strong>₹50.5 Cr</strong><small>Across diligence and structuring</small><div className={styles.metricLine}><i style={{ width: '48%' }} /></div></article>
            <article className={styles.metricCard}><div className={styles.metricTop}>Assets under review <span>◷</span></div><strong>2 <em>/ 3</em></strong><small>Legal and financial review</small><div className={styles.metricLine}><i style={{ width: '66%' }} /></div></article>
            <article className={styles.metricCard}><div className={styles.metricTop}>Compliance checks <span>◎</span></div><strong>0 <em>live</em></strong><small>Provider integrations not configured</small><div className={styles.metricLine}><i style={{ width: '4%' }} /></div></article>
          </section>

          <section className={styles.assetSection}>
            <div className={styles.sectionHeading}><div><p className={styles.kicker}>ASSET REGISTER</p><h2>Property portfolio</h2></div><button className={styles.exportButton} type="button" onClick={() => window.print()}>Export view ↗</button></div>
            <div className={styles.toolbar}><div className={styles.tabs} role="tablist" aria-label="Filter assets">{filters.map((item) => <button key={item} type="button" role="tab" aria-selected={filter === item} className={filter === item ? styles.activeTab : ''} onClick={() => setFilter(item)}>{item}</button>)}</div><label className={styles.search}><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search assets or locations" aria-label="Search assets or locations" /></label></div>
            <div className={styles.tableWrap}><table><thead><tr><th>ASSET</th><th>CLASS</th><th>STATUS</th><th>EST. VALUE</th><th>OCCUPANCY</th><th>INDICATIVE YIELD</th><th /></tr></thead><tbody>{visibleAssets.map((asset) => <tr key={asset.id} onClick={() => setSelected(asset)} tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter') setSelected(asset); }}><td><div className={styles.assetName}><span className={`${styles.assetIcon} ${styles[asset.accent]}`}>{asset.initials}</span><span><strong>{asset.name}</strong><small>{asset.id} · {asset.location}</small></span></div></td><td>{asset.type}</td><td><span className={`${styles.status} ${styles[asset.status === 'Monitoring' ? 'green' : asset.status === 'Structuring' ? 'purple' : 'amber']}`}>{asset.status}</span></td><td className={styles.value}>{asset.value}</td><td>{asset.occupancy}</td><td className={styles.value}>{asset.yield}</td><td><button className={styles.rowAction} aria-label={`View ${asset.name}`} type="button" onClick={(event) => { event.stopPropagation(); setSelected(asset); }}>↗</button></td></tr>)}</tbody></table>{visibleAssets.length === 0 && <div className={styles.empty}>No assets match this search. Try another name or status.</div>}</div>
            <div className={styles.tableFooter}>Showing {visibleAssets.length} of {assets.length} illustrative assets <span>Data status: sample records</span></div>
          </section>

          <section className={styles.bottomGrid} id="controls"><article className={styles.controlCard}><div className={styles.cardIcon}>⌘</div><p className={styles.kicker}>GOVERNANCE</p><h3>Compliance before capital</h3><p>Keep legal structure, investor eligibility, jurisdiction rules and transfer restrictions ahead of any issuance workflow.</p><a href="#roadmap">Explore control framework <ArrowUpRight /></a></article><article className={styles.controlCard}><div className={styles.cardIcon}>◇</div><p className={styles.kicker}>TOKEN LIFECYCLE</p><h3>Permissioned by design</h3><p>Plan for identity-bound token transfers, issuance controls, pause mechanisms and auditable corporate actions.</p><a href="#roadmap">View lifecycle roadmap <ArrowUpRight /></a></article><article className={styles.controlCard}><div className={styles.cardIcon}>↗</div><p className={styles.kicker}>INVESTOR OPERATIONS</p><h3>One source of truth</h3><p>Unify asset records, investor servicing, distribution calculations and reconciliation with clear approval boundaries.</p><a href="#roadmap">See operating model <ArrowUpRight /></a></article></section>

          <section className={styles.roadmap} id="roadmap"><div><p className={styles.kicker}>DELIVERY ROADMAP</p><h2>From verified property to governed asset lifecycle.</h2><p>Production activation requires legal sign-off, provider due diligence, security review and explicit operational approval.</p></div><ol><li><span>01</span><div><strong>Asset verification</strong><small>Title, valuation, encumbrance and document checks</small></div><b>FOUNDATION</b></li><li><span>02</span><div><strong>Legal structuring</strong><small>SPV, rights, disclosures and jurisdiction mapping</small></div><b>FOUNDATION</b></li><li><span>03</span><div><strong>Investor &amp; compliance</strong><small>KYC, AML, eligibility and transfer policy</small></div><b>PLANNED</b></li><li><span>04</span><div><strong>Tokenization &amp; servicing</strong><small>Testnet issuance, registry, distributions and audit</small></div><b>PLANNED</b></li></ol></section>
          <footer className={styles.footer}><span>© {new Date().getFullYear()} Corleon Engine</span><span>Built for controlled asset operations · Not an investment offer</span></footer>
        </div>
      </section>
      {selected && <div className={styles.overlay} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}><section className={styles.drawer} role="dialog" aria-modal="true" aria-labelledby="drawer-title"><button className={styles.close} type="button" onClick={() => setSelected(null)} aria-label="Close details">×</button><p className={styles.kicker}>ASSET OVERVIEW · {selected.id}</p><h2 id="drawer-title">{selected.name}</h2><p className={styles.drawerLocation}>{selected.location}</p><div className={styles.drawerStats}><div><small>Illustrative asset value</small><strong>{selected.value}</strong></div><div><small>Indicative yield</small><strong>{selected.yield}</strong></div><div><small>Occupancy</small><strong>{selected.occupancy}</strong></div><div><small>Pipeline target</small><strong>{selected.target}</strong></div></div><p className={styles.drawerDescription}>{selected.description}</p><div className={styles.drawerWarning}>Sample record only. Figures are not verified and cannot be relied upon for an investment decision.</div><button className={styles.primaryButton} type="button" onClick={() => setSelected(null)}>Close overview</button></section></div>}
    </main>
  );
}
