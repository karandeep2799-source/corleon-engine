'use client';
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import styles from './studio.module.css';
import { createStaticHtml, normalizeSite, parseAiSite, starterSite, type SiteDocument, type SiteSection } from './site-model';

type Provider = 'openai' | 'anthropic' | 'google';
type ProviderStatus = { id: Provider; name: string; configured: boolean; model: string };
type Panel = 'generate' | 'content' | 'style';
const providerNames: Record<Provider, string> = { openai: 'OpenAI', anthropic: 'Claude', google: 'Gemini' };
const draftKey = 'corleon:website-studio:draft:v1';

const templates: Array<{ id: string; label: string; note: string; site: SiteDocument }> = [
  { id: 'studio', label: 'Creative studio', note: 'Editorial and expressive', site: starterSite },
  { id: 'commerce', label: 'Modern storefront', note: 'Product-led and focused', site: normalizeSite({
    brand: 'FORM & FIELD', headline: 'Objects made for everyday rituals.', subheadline: 'Considered essentials. Better by design.',
    description: 'Discover useful pieces, honest materials and thoughtful details that make daily life feel more intentional.',
    primaryCta: 'Explore collection', secondaryCta: 'Our approach', primaryColor: '#b56a46', backgroundColor: '#f7f2ec',
    sections: [
      { id: 'collection', kind: 'features', eyebrow: 'THE COLLECTION', title: 'A little more intention in every detail.', body: 'A focused collection of pieces designed to be used, loved and kept close.', points: ['Made to last', 'Thoughtful materials', 'Easy everyday use'] },
      { id: 'point-of-view', kind: 'story', eyebrow: 'OUR POINT OF VIEW', title: 'Buy less. Choose with care.', body: 'The best products earn their place through usefulness, quality and small details.', points: ['Simple forms', 'Responsible choices', 'Made for real life'] },
      { id: 'next-step', kind: 'cta', eyebrow: 'FIND YOUR EVERYDAY', title: 'Meet the pieces you will reach for.', body: 'Start with the essentials and make them your own.', points: [] }
    ]
  }) },
  { id: 'portfolio', label: 'Personal portfolio', note: 'Confident and minimal', site: normalizeSite({
    brand: 'ALEX MORGAN', headline: 'I turn ambitious ideas into clear digital experiences.', subheadline: 'Independent designer and creative partner.',
    description: 'I work with founders and teams to shape products, identities and experiences that make a meaningful difference.',
    primaryCta: 'Work with me', secondaryCta: 'Selected work', primaryColor: '#287b70', backgroundColor: '#f1f5f2',
    sections: [
      { id: 'selected-work', kind: 'features', eyebrow: 'SELECTED WORK', title: 'A few things I have helped bring to life.', body: 'A mix of strategy, product thinking and hands-on design.', points: ['Digital products', 'Brand identities', 'Creative direction'] },
      { id: 'about', kind: 'story', eyebrow: 'A LITTLE ABOUT ME', title: 'Curious by nature. Practical by design.', body: 'I partner with people who care about what they put into the world.', points: ['Independent practice', 'Collaborative process', 'Outcome-led thinking'] },
      { id: 'contact', kind: 'cta', eyebrow: 'HAVE A PROJECT IN MIND?', title: 'Let us make something meaningful.', body: 'Share what you are thinking about and we can take it from there.', points: [] }
    ]
  }) }
];

export default function WebsiteStudioPage() {
  const [site, setSite] = useState<SiteDocument>(starterSite);
  const [brief, setBrief] = useState('A premium, modern website for a creative agency working with ambitious founders.');
  const [industry, setIndustry] = useState('Creative services');
  const [provider, setProvider] = useState<Provider>('openai');
  const [providers, setProviders] = useState<ProviderStatus[]>([]);
  const [panel, setPanel] = useState<Panel>('generate');
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [token, setToken] = useState('');
  const [tokenInput, setTokenInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [savedLabel, setSavedLabel] = useState('Not saved');

  useEffect(() => {
    const savedToken = window.sessionStorage.getItem('corleon-ai-access') || '';
    setToken(savedToken); setTokenInput(savedToken);
    const draft = window.localStorage.getItem(draftKey);
    if (draft) {
      try { setSite(normalizeSite(JSON.parse(draft) as unknown)); setSavedLabel('Draft restored'); }
      catch { window.localStorage.removeItem(draftKey); }
    }
    void fetch('/api/ai/status', { cache: 'no-store' }).then(async (response) => {
      const data = await response.json();
      if (response.ok && Array.isArray(data.providers)) {
        setProviders(data.providers as ProviderStatus[]);
        const ready = data.providers.find((item: ProviderStatus) => item.configured);
        if (ready && ['openai', 'anthropic', 'google'].includes(ready.id)) setProvider(ready.id);
      }
    }).catch(() => setError('Could not check AI provider status. You can still edit and export a starter website.'));
  }, []);

  function patchSite(patch: Partial<SiteDocument>) {
    setSite((current) => ({ ...current, ...patch })); setSavedLabel('Unsaved changes');
  }
  function saveToken() {
    const value = tokenInput.trim();
    if (!value) { setError('Enter the private Corleon AI workspace access token.'); return; }
    window.sessionStorage.setItem('corleon-ai-access', value); setToken(value); setError('');
    setNotice('Access token saved for this browser session.');
  }
  async function generate() {
    if (!brief.trim()) { setError('Describe the website you want to create first.'); return; }
    if (!token) { setError('Add your private Corleon AI access token below to enable generation.'); return; }
    const active = providers.find((item) => item.id === provider);
    if (providers.length && !active?.configured) { setError('The selected AI provider is not configured on this deployment.'); return; }
    setBusy(true); setError(''); setNotice('');
    const prompt = [
      'Create a polished website content and design blueprint for the brief below.',
      'Return ONLY one valid JSON object, without markdown or commentary.',
      'Required shape: {"brand":"short brand name","headline":"strong hero headline","subheadline":"supporting line","description":"short introduction","primaryCta":"primary action","secondaryCta":"secondary action","primaryColor":"#RRGGBB","backgroundColor":"#RRGGBB","sections":[{"id":"unique-id","kind":"features|story|proof|cta|contact","eyebrow":"short label","title":"section title","body":"section copy","points":["short point"]}]}',
      'Create 3 to 6 sections. Keep copy specific and conversion-aware. Do not invent customer logos, testimonials, statistics, certifications, addresses, phone numbers, prices or legal claims. Use accessible contrast and plain language.',
      'Industry: ' + industry,
      'Website brief: ' + brief.trim()
    ].join('\n');
    try {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-corleon-access-token': token },
        body: JSON.stringify({ provider, messages: [{ role: 'user', content: prompt }] })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Website generation failed.');
      if (typeof data.message !== 'string') throw new Error('The AI provider returned an unexpected response.');
      setSite(parseAiSite(data.message)); setPanel('content'); setSavedLabel('Unsaved changes');
      setNotice('Website draft created. Edit the content and style, then export the HTML.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Website generation failed. Try again.');
    } finally { setBusy(false); }
  }
  function saveDraft() {
    try {
      window.localStorage.setItem(draftKey, JSON.stringify(site));
      setSavedLabel('Saved on this device'); setNotice('Draft saved in this browser only. Cloud project sync is not enabled in this release.'); setError('');
    } catch { setError('Could not save this draft. Check available browser storage.'); }
  }
  function exportHtml() {
    const blob = new Blob([createStaticHtml(site)], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob); const anchor = document.createElement('a');
    anchor.href = url; anchor.download = (site.brand.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'corleon-website') + '.html';
    document.body.appendChild(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url);
    setNotice('Standalone HTML exported. Hosting and domain publishing are not enabled in this preview.'); setError('');
  }
  function chooseTemplate(id: string) {
    const item = templates.find((template) => template.id === id);
    if (!item) return;
    setSite(normalizeSite(item.site)); setSavedLabel('Unsaved changes');
    setNotice(item.label + ' starter loaded. Customize it or generate another direction with AI.');
  }
  function patchSection(id: string, patch: Partial<SiteSection>) {
    setSite((current) => ({ ...current, sections: current.sections.map((section) => section.id === id ? { ...section, ...patch } : section) }));
    setSavedLabel('Unsaved changes');
  }
  function moveSection(index: number, direction: -1 | 1) {
    setSite((current) => {
      const destination = index + direction;
      if (destination < 0 || destination >= current.sections.length) return current;
      const sections = [...current.sections]; const moving = sections.splice(index, 1)[0];
      sections.splice(destination, 0, moving); return { ...current, sections };
    });
    setSavedLabel('Unsaved changes');
  }
  function addSection() {
    const section: SiteSection = { id: 'section-' + Date.now(), kind: 'features', eyebrow: 'NEW SECTION', title: 'A useful idea, clearly explained.', body: 'Add the detail your visitors need to understand what makes this offer valuable.', points: ['First benefit', 'Second benefit'] };
    setSite((current) => ({ ...current, sections: [...current.sections, section].slice(0, 8) }));
    setSavedLabel('Unsaved changes');
  }
  function removeSection(id: string) {
    setSite((current) => ({ ...current, sections: current.sections.filter((section) => section.id !== id) }));
    setSavedLabel('Unsaved changes');
  }

  const readyCount = providers.filter((item) => item.configured).length;
  const previewStyle = { '--preview-brand': site.primaryColor, '--preview-bg': site.backgroundColor } as unknown as CSSProperties;
  return (
    <main className={styles.studio}>
      <header className={styles.topbar}>
        <a className={styles.backLink} href="/">← Command center</a>
        <div className={styles.productMark}><span>C</span><div><b>corleon.</b><small>WEBSITE STUDIO</small></div></div>
        <div className={styles.topActions}><span className={styles.saveState}>{savedLabel}</span><button className={styles.secondaryButton} onClick={saveDraft}>Save draft</button><button className={styles.primaryButton} onClick={exportHtml}>Export HTML ↗</button></div>
      </header>
      <div className={styles.workspace}>
        <aside className={styles.editor}>
          <div className={styles.editorHeading}><p className={styles.eyebrow}>NEW PROJECT</p><h1>Website Studio<span>.</span></h1><p>From a clear brief to a website you can shape and export.</p></div>
          <div className={styles.tabs} role="tablist" aria-label="Website editor">
            <button type="button" role="tab" aria-selected={panel === 'generate'} className={panel === 'generate' ? styles.tabActive : ''} onClick={() => setPanel('generate')}>Generate</button>
            <button type="button" role="tab" aria-selected={panel === 'content'} className={panel === 'content' ? styles.tabActive : ''} onClick={() => setPanel('content')}>Content</button>
            <button type="button" role="tab" aria-selected={panel === 'style'} className={panel === 'style' ? styles.tabActive : ''} onClick={() => setPanel('style')}>Style</button>
          </div>
          {panel === 'generate' && <section className={styles.panelBody}>
            <label className={styles.fieldLabel}>What are you building?<textarea rows={5} maxLength={1200} value={brief} onChange={(event) => setBrief(event.target.value)} placeholder="Describe the business, audience and website goal." /></label>
            <label className={styles.fieldLabel}>Industry or website type<input maxLength={80} value={industry} onChange={(event) => setIndustry(event.target.value)} placeholder="e.g. Consulting, retail, SaaS" /></label>
            <label className={styles.fieldLabel}>AI provider<select value={provider} onChange={(event) => setProvider(event.target.value as Provider)}>{(['openai', 'anthropic', 'google'] as Provider[]).map((id) => <option key={id} value={id}>{providerNames[id]}</option>)}</select></label>
            <p className={styles.providerState}>{readyCount ? readyCount + ' AI provider(s) configured' : 'AI setup required · Starter templates remain available'}</p>
            {!token && <div className={styles.tokenBox}><b>Connect your Corleon workspace</b><p>Use the same private access token as the AI Command Center. It stays in this browser session.</p><input type="password" autoComplete="off" aria-label="Private workspace access token" placeholder="Private workspace access token" value={tokenInput} onChange={(event) => setTokenInput(event.target.value)} /><button type="button" className={styles.secondaryButton} onClick={saveToken}>Save session token</button></div>}
            <button type="button" className={styles.generateButton} disabled={busy || !brief.trim()} onClick={() => void generate()}>{busy ? 'Creating your direction…' : '✳ Generate website　↗'}</button>
            <p className={styles.helperText}>Uses the existing protected Corleon AI gateway. Provider keys remain server-side.</p>
            <div className={styles.templateBlock}><div className={styles.blockTitle}>Start from a direction <span>OR</span></div>
              {templates.map((item) => <button type="button" className={styles.templateButton} key={item.id} onClick={() => chooseTemplate(item.id)}><span className={styles.templateSwatch} data-template={item.id} /><span><b>{item.label}</b><small>{item.note}</small></span><i>↗</i></button>)}
            </div>
          </section>}
          {panel === 'content' && <section className={styles.panelBody}>
            <div className={styles.blockTitle}>Brand and hero <span>EDIT</span></div>
            <label className={styles.fieldLabel}>Brand name<input maxLength={48} value={site.brand} onChange={(event) => patchSite({ brand: event.target.value })} /></label>
            <label className={styles.fieldLabel}>Main headline<textarea rows={3} maxLength={110} value={site.headline} onChange={(event) => patchSite({ headline: event.target.value })} /></label>
            <label className={styles.fieldLabel}>Supporting line<input maxLength={150} value={site.subheadline} onChange={(event) => patchSite({ subheadline: event.target.value })} /></label>
            <label className={styles.fieldLabel}>Introduction<textarea rows={3} maxLength={320} value={site.description} onChange={(event) => patchSite({ description: event.target.value })} /></label>
            <label className={styles.fieldLabel}>Primary action<input maxLength={40} value={site.primaryCta} onChange={(event) => patchSite({ primaryCta: event.target.value })} /></label>
            <div className={styles.blockTitle}>Page sections <span>{site.sections.length}/8</span></div>
            {site.sections.map((section, index) => <article className={styles.sectionEditor} key={section.id}>
              <div className={styles.sectionEditorHead}><b>{String(index + 1).padStart(2, '0')} · {section.kind}</b><div>
                <button type="button" aria-label="Move section up" disabled={index === 0} onClick={() => moveSection(index, -1)}>↑</button>
                <button type="button" aria-label="Move section down" disabled={index === site.sections.length - 1} onClick={() => moveSection(index, 1)}>↓</button>
                <button type="button" aria-label="Remove section" onClick={() => removeSection(section.id)}>×</button>
              </div></div>
              <label className={styles.fieldLabel}>Section title<input maxLength={100} value={section.title} onChange={(event) => patchSection(section.id, { title: event.target.value })} /></label>
              <label className={styles.fieldLabel}>Section copy<textarea rows={3} maxLength={420} value={section.body} onChange={(event) => patchSection(section.id, { body: event.target.value })} /></label>
              <label className={styles.fieldLabel}>Section label<input maxLength={48} value={section.eyebrow} onChange={(event) => patchSection(section.id, { eyebrow: event.target.value })} /></label>
              <label className={styles.fieldLabel}>Benefits, one per line<textarea rows={3} value={section.points.join('\n')} onChange={(event) => patchSection(section.id, { points: event.target.value.split('\n').slice(0, 4).map((item) => item.trim()).filter(Boolean) })} /></label>
            </article>)}
            <button type="button" className={styles.addSectionButton} disabled={site.sections.length >= 8} onClick={addSection}>＋ Add section</button>
          </section>}
          {panel === 'style' && <section className={styles.panelBody}>
            <div className={styles.blockTitle}>Color direction <span>LIVE</span></div><p className={styles.helperText}>Choose a brand color and background. The preview updates as you edit.</p>
            <label className={styles.colorField}>Primary brand color<span><input type="color" value={site.primaryColor} onChange={(event) => patchSite({ primaryColor: event.target.value })} /><code>{site.primaryColor}</code></span></label>
            <label className={styles.colorField}>Page background<span><input type="color" value={site.backgroundColor} onChange={(event) => patchSite({ backgroundColor: event.target.value })} /><code>{site.backgroundColor}</code></span></label>
            <div className={styles.presetColors}>{['#7865e8', '#287b70', '#b56a46', '#263c59', '#9a5574'].map((color) => <button type="button" key={color} style={{ background: color }} aria-label={'Use color ' + color} onClick={() => patchSite({ primaryColor: color })} />)}</div>
            <div className={styles.noticeCard}><b>Design foundations</b><p>Readable type, clear calls to action and a responsive layout are included in the exported page.</p></div>
            <button type="button" className={styles.secondaryButton} onClick={() => chooseTemplate('studio')}>Reset to studio direction</button>
          </section>}
          {(error || notice) && <div className={error ? styles.errorNotice : styles.successNotice} role={error ? 'alert' : 'status'}><span>{error || notice}</span><button type="button" aria-label="Dismiss message" onClick={() => { setError(''); setNotice(''); }}>×</button></div>}
        </aside>
        <section className={styles.previewArea}>
          <div className={styles.previewToolbar}><div><i className={styles.liveDot} /> LIVE PREVIEW <small>Changes appear as you edit</small></div>
            <div className={styles.deviceSwitch}><button type="button" className={device === 'desktop' ? styles.deviceActive : ''} onClick={() => setDevice('desktop')}>▱ Desktop</button><button type="button" className={device === 'mobile' ? styles.deviceActive : ''} onClick={() => setDevice('mobile')}>▯ Mobile</button></div>
          </div>
          <div className={styles.canvas}>
            <div className={device === 'mobile' ? styles.mobileFrame : styles.desktopFrame} style={previewStyle}>
              <header className={styles.siteHeader}><b>{site.brand || 'YOUR BRAND'}</b><nav><span>Home</span><span>About</span><span>Work</span><span>Contact</span></nav><span className={styles.headerMenu}>☰</span></header>
              <section className={styles.heroPreview}><p className={styles.previewEyebrow}>A NEW PERSPECTIVE</p><h2>{site.headline}</h2><p className={styles.previewSubhead}>{site.subheadline}</p><p className={styles.previewDescription}>{site.description}</p><div className={styles.previewActions}><span>{site.primaryCta}</span><span>{site.secondaryCta}</span></div><div className={styles.heroOrb} aria-hidden="true" /></section>
              <div className={styles.previewSections}>{site.sections.map((section, index) => <section className={section.kind === 'cta' ? styles.previewCallout : styles.previewSection} key={section.id}>
                <p className={styles.previewEyebrow}>{section.eyebrow || 'SECTION ' + (index + 1)}</p><h3>{section.title}</h3><p className={styles.previewBody}>{section.body}</p>
                {section.points.length > 0 && <div className={styles.previewPoints}>{section.points.map((point, pointIndex) => <span key={pointIndex}>{point}</span>)}</div>}
                {section.kind === 'cta' && <span className={styles.previewCta}>{site.primaryCta} ↗</span>}
              </section>)}</div>
              <footer className={styles.siteFooter}><b>{site.brand}</b><span>Thoughtfully made. Built to move you forward.</span></footer>
            </div>
          </div>
          <div className={styles.canvasFooter}><span>Draft preview · Not published</span><span>Responsive layout <i /> Accessible controls <i /> Editable content</span></div>
        </section>
      </div>
    </main>
  );
}
