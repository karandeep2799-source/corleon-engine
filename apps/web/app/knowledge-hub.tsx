"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

type KnowledgeSource = { id: string; title: string; kind: string; _count: { documents: number } };
type KnowledgeDocument = { id: string; sourceId: string; title: string; mimeType: string; _count: { chunks: number } };

export default function KnowledgeHub({ authenticated }: { authenticated: boolean }) {
  const [sources, setSources] = useState<KnowledgeSource[]>([]);
  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [sourceTitle, setSourceTitle] = useState("My Knowledge");
  const [selectedSource, setSelectedSource] = useState("");
  const [documentTitle, setDocumentTitle] = useState("");
  const [content, setContent] = useState("");
  const [documentMimeType, setDocumentMimeType] = useState<"text/plain" | "text/markdown">("text/markdown");
  const [query, setQuery] = useState("");
  const [searchContext, setSearchContext] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    const [sourceResponse, documentResponse] = await Promise.all([
      fetch("/api/ai/knowledge/sources", { cache: "no-store" }),
      fetch("/api/ai/knowledge/documents", { cache: "no-store" }),
    ]);
    const [sourceData, documentData] = await Promise.all([
      sourceResponse.json(),
      documentResponse.json(),
    ]);
    if (!sourceResponse.ok) throw new Error(sourceData.error || "Knowledge sources could not be loaded.");
    if (!documentResponse.ok) throw new Error(documentData.error || "Knowledge documents could not be loaded.");
    const nextSources = sourceData.sources as KnowledgeSource[];
    setSources(nextSources);
    setDocuments(documentData.documents as KnowledgeDocument[]);
    setSelectedSource((current) => nextSources.some((source) => source.id === current) ? current : nextSources[0]?.id || "");
  }, []);

  useEffect(() => {
    if (!authenticated) return;
    const timer = window.setTimeout(() => {
      void load().catch((cause) => setError(cause instanceof Error ? cause.message : "Knowledge hub is unavailable."));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [authenticated, load]);

  async function createSource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!sourceTitle.trim() || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/ai/knowledge/sources", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: sourceTitle }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Source creation failed.");
      setSourceTitle("");
      setNotice("Knowledge source created.");
      await load();
      setSelectedSource(data.source.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Source creation failed.");
    } finally {
      setBusy(false);
    }
  }

  async function ingestDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedSource || !documentTitle.trim() || !content.trim() || busy) return;
    if (content.length > 100_000) { setError("Keep each text document under 100,000 characters."); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/ai/knowledge/documents", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          sourceId: selectedSource,
          title: documentTitle,
          content,
          mimeType: documentMimeType,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Document ingestion failed.");
      setDocumentTitle(""); setContent("");
      setNotice(data.duplicate ? "That document is already in this source." : `Document indexed into ${data.document?._count?.chunks ?? "multiple"} chunks.`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Document ingestion failed.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteSource(sourceId: string) {
    if (!window.confirm("Delete this source and all of its documents?")) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/ai/knowledge/sources/${sourceId}`, { method: "DELETE" });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Source deletion failed.");
      }
      setNotice("Source and its indexed documents were deleted.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Source deletion failed.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteDocument(documentId: string) {
    if (!window.confirm("Delete this indexed document?")) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/ai/knowledge/documents/${documentId}`, { method: "DELETE" });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Document deletion failed.");
      }
      setNotice("Document and its indexed chunks were deleted.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Document deletion failed.");
    } finally {
      setBusy(false);
    }
  }

  async function searchKnowledge(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!query.trim() || busy) return;
    setBusy(true); setError(""); setSearchContext("");
    try {
      const response = await fetch(`/api/ai/knowledge/search?q=${encodeURIComponent(query)}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Knowledge search failed.");
      setSearchContext(data.context || "No matching knowledge excerpts found.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Knowledge search failed.");
    } finally {
      setBusy(false);
    }
  }

  if (!authenticated) {
    return <section className="knowledge-page"><p className="eyebrow">CONNECTED INTELLIGENCE</p><h1>Your knowledge hub<span className="accent">.</span></h1><p className="intro">Sign in to create private knowledge sources and index text for grounded AI answers.</p><a className="text-action" href="/login">Sign in to Corleon →</a></section>;
  }

  return (
    <section className="knowledge-page">
      <p className="eyebrow">CONNECTED INTELLIGENCE</p>
      <h1>Your knowledge hub<span className="accent">.</span></h1>
      <p className="intro">Add approved text and Markdown sources. Corleon chunks, deduplicates and retrieves relevant excerpts privately for your AI conversations.</p>
      {error && <div className="error-banner" role="alert">{error}</div>}
      {notice && <div className="knowledge-notice" role="status">{notice}</div>}
      <div className="knowledge-grid">
        <article className="settings-card">
          <h3>1. Create a source</h3>
          <p>Group related documents under a source, such as product docs, policies or research.</p>
          <form onSubmit={createSource} className="knowledge-form">
            <label>Source name<input value={sourceTitle} onChange={(event) => setSourceTitle(event.target.value)} maxLength={120} required placeholder="Product documentation"/></label>
            <button className="send-button" disabled={busy || !sourceTitle.trim()}>Create source</button>
          </form>
          <div className="knowledge-source-list">
            {sources.map((source) => <div className="knowledge-source-row" key={source.id}><button className={selectedSource === source.id ? "knowledge-source active" : "knowledge-source"} onClick={() => setSelectedSource(source.id)}><span>{source.title}</span><small>{source._count.documents} docs</small></button><button className="knowledge-delete" disabled={busy} onClick={() => void deleteSource(source.id)}>Delete</button></div>)}
            {sources.length === 0 && <p className="muted-copy">No sources yet. Create one to begin.</p>}
          </div>
        </article>
        <article className="settings-card">
          <h3>2. Index a text document</h3>
          <p>Paste text or Markdown up to 100 KB. PDF, OCR and external connector ingestion are not enabled in this first version.</p>
          <form onSubmit={ingestDocument} className="knowledge-form">
            <label>Import a file (.txt or .md)<input type="file" accept=".txt,.md,text/plain,text/markdown" onChange={async (event) => { const file = event.currentTarget.files?.[0]; if (!file) return; if (file.size > 100_000) { setError("Keep each imported file under 100 KB."); event.currentTarget.value = ""; return; } try { const text = await file.text(); setDocumentTitle(file.name.replace(/\\.(txt|md)$/i, "")); setContent(text); setDocumentMimeType(file.name.toLowerCase().endsWith(".md") ? "text/markdown" : "text/plain"); setError(""); setNotice("File loaded. Choose a destination and index it."); } catch { setError("The selected file could not be read."); } }}/></label>
            <label>Document title<input value={documentTitle} onChange={(event) => setDocumentTitle(event.target.value)} maxLength={200} required placeholder="API reference"/></label>
            <label>Destination source<select value={selectedSource} onChange={(event) => setSelectedSource(event.target.value)} required><option value="">Select a source</option>{sources.map((source) => <option key={source.id} value={source.id}>{source.title}</option>)}</select></label>
            <label>Document content<textarea value={content} onChange={(event) => setContent(event.target.value)} rows={8} maxLength={100000} required placeholder="Paste approved text or Markdown here…"/></label>
            <div className="knowledge-form-footer"><small>{content.length.toLocaleString()} / 100,000 characters</small><button className="send-button" disabled={busy || !selectedSource || !documentTitle.trim() || !content.trim()}>Index document</button></div>
          </form>
        </article>
      </div>
      <article className="settings-card knowledge-search">
        <h3>3. Test retrieval</h3>
        <p>Searches your own indexed chunks using lexical matching. Matching excerpts are also supplied to authenticated AI chat as untrusted reference context.</p>
        <form onSubmit={searchKnowledge} className="knowledge-search-form"><input value={query} onChange={(event) => setQuery(event.target.value)} maxLength={500} placeholder="Ask about a topic in your knowledge…" /><button className="send-button" disabled={busy || !query.trim()}>Search</button></form>
        {searchContext && <pre className="knowledge-results">{searchContext}</pre>}
      </article>
      <article className="settings-card">
        <h3>Indexed documents</h3>
        <div className="knowledge-doc-list">
          {documents.map((document) => <div className="knowledge-doc" key={document.id}><span><b>{document.title}</b><small>{sources.find((source) => source.id === document.sourceId)?.title || "Source"} · {document.mimeType}</small></span><small>{document._count.chunks} chunks</small><button className="knowledge-delete" disabled={busy} onClick={() => void deleteDocument(document.id)}>Delete</button></div>)}
          {documents.length === 0 && <p className="muted-copy">Indexed documents will appear here.</p>}
        </div>
      </article>
      <style>{`
        .knowledge-page{display:grid;gap:20px}.knowledge-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
        .knowledge-page .settings-card{min-width:0}.knowledge-page .settings-card h3{margin:0 0 8px}.knowledge-page .settings-card>p{color:var(--muted,#9ba7c0);font-size:12px;line-height:1.6}
        .knowledge-form{display:grid;gap:12px;margin-top:18px}.knowledge-form label{display:grid;gap:7px;font-size:11px;color:var(--muted,#9ba7c0)}
        .knowledge-form input,.knowledge-form select,.knowledge-form textarea,.knowledge-search-form input{width:100%;border:1px solid rgba(163,177,211,.2);border-radius:10px;background:#0b1120;color:#f4f6ff;padding:11px;font:inherit}
        .knowledge-form textarea{resize:vertical;line-height:1.6}.knowledge-form-footer,.knowledge-search-form{display:flex;align-items:center;gap:12px;justify-content:space-between}.knowledge-form-footer small{color:var(--muted,#9ba7c0);font-size:10px}
        .knowledge-source-list,.knowledge-doc-list{display:grid;gap:8px;margin-top:18px}.knowledge-source,.knowledge-doc{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:11px 12px;border:1px solid rgba(163,177,211,.14);border-radius:10px;background:#0b1120;color:#f4f6ff;text-align:left}
        .knowledge-source.active{border-color:#9175ff;background:#6c52d31a}.knowledge-source-row{display:flex;align-items:center;gap:8px}.knowledge-source-row .knowledge-source{flex:1}.knowledge-delete{border:1px solid rgba(163,177,211,.18);border-radius:8px;background:transparent;color:#c7a5a5;padding:7px 9px;font-size:10px}.knowledge-delete:disabled{opacity:.5}.knowledge-source small,.knowledge-doc small{color:var(--muted,#9ba7c0);font-size:10px}
        .knowledge-doc span{display:grid;gap:4px}.knowledge-search-form{margin-top:16px}.knowledge-search-form input{flex:1}.knowledge-results{white-space:pre-wrap;overflow-wrap:anywhere;max-height:360px;overflow:auto;margin-top:14px;padding:14px;border-radius:10px;background:#0b1120;color:#c5d0e7;font-size:11px;line-height:1.6}
        .knowledge-notice{padding:12px;border:1px solid #3b8065;border-radius:10px;color:#9fe0bd;font-size:12px}
        @media(max-width:900px){.knowledge-grid{grid-template-columns:1fr}}
      `}</style>
    </section>
  );
}
