"use client";

import { useMemo, useState } from "react";
import { isIdentifierScheme, validateIdentifier, type IdentifierScheme } from "@corleon/securities-reference";

const schemes: { id: IdentifierScheme; label: string; purpose: string; example: string; scope: string }[] = [
  { id: "CUSIP", label: "CUSIP", purpose: "North American security identifier", example: "037833100", scope: "Format + check digit" },
  { id: "CINS", label: "CINS", purpose: "International security identifier convention", example: "G0052B105", scope: "Format + check digit" },
  { id: "ISIN", label: "ISIN", purpose: "International securities identification", example: "US0378331005", scope: "Format + check digit" },
  { id: "LEI", label: "LEI", purpose: "Legal entity identifier", example: "529900JG20MI5AEY4G62", scope: "Format + MOD 97" },
  { id: "MIC", label: "MIC", purpose: "Market identification code", example: "XNAS", scope: "Format only" },
  { id: "CEI", label: "CEI", purpose: "Syndicated-loan entity identifier", example: "1234567890", scope: "Format only" }
];

export default function SecuritiesReferenceConsole() {
  const [scheme, setScheme] = useState<IdentifierScheme>("ISIN");
  const [value, setValue] = useState("US0378331005");
  const result = useMemo(() => validateIdentifier(scheme, value), [scheme, value]);
  const selected = schemes.find(item => item.id === scheme)!;
  const [showAll, setShowAll] = useState(false);

  return (
    <main style={styles.shell}>
      <header style={styles.topbar}>
        <a href="/" style={styles.brand}>CORLEON <span style={styles.brandAccent}>ENGINE</span></a>
        <div style={styles.topLinks}><a href="/business">Business OS</a><a href="/observability/dynatrace">Observability</a><span style={styles.environment}>LOCAL VALIDATION</span></div>
      </header>

      <section style={styles.hero}>
        <div>
          <p style={styles.eyebrow}>TRADE INTELLIGENCE / REFERENCE DATA</p>
          <h1 style={styles.title}>Securities<br/><span style={styles.titleMuted}>Reference.</span></h1>
          <p style={styles.subtitle}>A unified identity layer for securities, legal entities and trading venues — built to make every downstream financial workflow speak the same language.</p>
        </div>
        <div style={styles.heroAside}>
          <div style={styles.orbit}><span>CGS</span><i>ISIN</i><b>LEI</b><em>MIC</em></div>
          <p>IDENTITY BEFORE EXECUTION</p>
        </div>
      </section>

      <section style={styles.metrics}>
        <Metric label="IDENTIFIER SCHEMES" value="06" note="Supported formats"/>
        <Metric label="LIVE DATA PROVIDERS" value="00" note="Not connected"/>
        <Metric label="PAID FEEDS" value="OFF" note="Approval required"/>
        <Metric label="DATABASE WRITES" value="OFF" note="Preview environment"/>
      </section>

      <section style={styles.workspace}>
        <div style={styles.panel}>
          <div style={styles.panelHead}><div><p style={styles.eyebrow}>VALIDATION WORKBENCH</p><h2 style={styles.panelTitle}>Check an identifier</h2></div><span style={styles.livePill}>LOCAL ENGINE</span></div>
          <label style={styles.label} htmlFor="scheme">IDENTIFIER TYPE</label>
          <select id="scheme" value={scheme} onChange={event => { const next = event.target.value; if (isIdentifierScheme(next)) { setScheme(next); setValue(schemes.find(item => item.id === next)?.example ?? ""); } }} style={styles.select}>
            {schemes.map(item => <option key={item.id} value={item.id}>{item.id} — {item.purpose}</option>)}
          </select>
          <label style={styles.label} htmlFor="identifier">IDENTIFIER VALUE</label>
          <div style={styles.inputRow}><input id="identifier" value={value} onChange={event => setValue(event.target.value)} placeholder={selected.example} style={styles.input}/><button type="button" onClick={() => setValue(selected.example)} style={styles.sampleButton}>Use sample</button></div>
          <div style={{...styles.result, borderColor: result.valid ? "#287b65" : "#9b5b43"}}>
            <div><span style={styles.resultLabel}>VALIDATION RESULT</span><strong style={{...styles.resultState, color: result.valid ? "#75d6b2" : "#ffad8a"}}>{result.valid ? "STRUCTURE VALID" : "CHECK REQUIRED"}</strong></div>
            <p style={styles.normalized}>Normalized value <code>{result.normalized || "—"}</code></p>
            {result.errors.length > 0 ? result.errors.map(error => <p key={error} style={styles.error}>{error}</p>) : <p style={styles.success}>The value passes the implemented format checks{scheme === "MIC" || scheme === "CEI" ? ". Assignment and active status are not verified." : " and check-digit validation."}</p>}
          </div>
          <p style={styles.disclaimer}>A valid check digit does not prove that an identifier is assigned, active, licensed, or linked to a particular security or issuer.</p>
        </div>

        <aside style={styles.sidePanel}>
          <p style={styles.eyebrow}>REFERENCE MODEL</p><h2 style={styles.panelTitle}>Six schemes.<br/>One identity layer.</h2>
          <div style={styles.schemeList}>{schemes.map(item => <button key={item.id} type="button" onClick={() => { setScheme(item.id); setValue(item.example); }} style={{...styles.schemeItem, background: scheme === item.id ? "#202c3b" : "transparent", borderColor: scheme === item.id ? "#52677f" : "#27313d"}}><span style={styles.schemeCode}>{item.id}</span><span style={styles.schemePurpose}>{item.purpose}</span><span style={styles.schemeScope}>{item.scope}</span></button>)}</div>
          <button type="button" onClick={() => setShowAll(!showAll)} style={styles.textButton}>{showAll ? "Hide architecture notes ↑" : "View architecture notes ↓"}</button>
          {showAll && <div style={styles.architecture}><p><b>Security identifiers:</b> CUSIP, CINS, ISIN.</p><p><b>Entity identifier:</b> LEI.</p><p><b>Venue identifier:</b> MIC.</p><p><b>Loan entity reference:</b> CEI.</p></div>}
        </aside>
      </section>

      <section style={styles.providers}>
        <div><p style={styles.eyebrow}>PROVIDER CONNECTIVITY</p><h2 style={styles.panelTitle}>Reference sources</h2><p style={styles.providerSub}>Adapters are staged; no external lookup or paid feed is active.</p></div>
        <div style={styles.providerGrid}>
          <Provider name="CUSIP Global Services" tag="LICENSE REQUIRED" description="CUSIP, CINS and related reference data."/>
          <Provider name="GLEIF" tag="NOT CONNECTED" description="Official LEI reference data."/>
          <Provider name="ISO 10383 MIC" tag="SOURCE REVIEW" description="Market and trading venue codes."/>
        </div>
      </section>

      <footer style={styles.footer}><span>© CORLEON ENGINE · SECURITIES REFERENCE INTELLIGENCE</span><span>PREVIEW BUILD · NO LIVE DATA · NO EXECUTION</span></footer>
    </main>
  );
}

function Metric({ label, value, note }: { label: string; value: string; note: string }) {
  return <div style={styles.metric}><span>{label}</span><strong>{value}</strong><small>{note}</small></div>;
}
function Provider({ name, tag, description }: { name: string; tag: string; description: string }) {
  return <article style={styles.provider}><div style={styles.providerTop}><b>{name}</b><span>{tag}</span></div><p>{description}</p></article>;
}

const styles: Record<string, React.CSSProperties> = {
  shell:{minHeight:"100vh",background:"#0b1119",color:"#edf2f7",padding:"0 clamp(18px,5vw,76px)",fontFamily:"Arial,Helvetica,sans-serif"},
  topbar:{height:76,borderBottom:"1px solid #26303b",display:"flex",alignItems:"center",justifyContent:"space-between",gap:20},
  brand:{fontSize:14,fontWeight:900,letterSpacing:".14em"},brandAccent:{color:"#9baec4",fontWeight:500},
  topLinks:{display:"flex",alignItems:"center",gap:24,fontSize:12,color:"#aab6c4"},environment:{fontSize:9,letterSpacing:".12em",padding:"8px 10px",border:"1px solid #43556a",borderRadius:20,color:"#b6c9dc"},
  hero:{display:"grid",gridTemplateColumns:"minmax(0,1.5fr) minmax(220px,.7fr)",gap:30,alignItems:"center",padding:"68px 0 46px"},
  eyebrow:{fontSize:10,letterSpacing:".18em",fontWeight:800,color:"#8296ad",margin:"0 0 15px"},
  title:{fontSize:"clamp(48px,8vw,92px)",letterSpacing:"-.065em",lineHeight:.92,margin:0,fontWeight:750},titleMuted:{color:"#8092a8"},
  subtitle:{maxWidth:650,fontSize:16,lineHeight:1.7,color:"#a9b5c3",marginTop:24},
  heroAside:{display:"flex",flexDirection:"column",alignItems:"center",gap:16,color:"#8092a8",fontSize:9,letterSpacing:".16em"},
  orbit:{width:190,height:190,border:"1px solid #35485c",borderRadius:"50%",position:"relative",display:"grid",placeItems:"center",background:"radial-gradient(circle,#1c2a39 0%,#101923 60%,transparent 61%)",fontSize:28,fontWeight:800,color:"#d7e2ed",boxShadow:"0 0 80px #263e552e"},
  metrics:{display:"grid",gridTemplateColumns:"repeat(4,minmax(0,1fr))",borderTop:"1px solid #26303b",borderBottom:"1px solid #26303b",marginBottom:30},
  metric:{padding:"22px 18px",borderRight:"1px solid #26303b",display:"flex",flexDirection:"column",gap:7},metricLast:{borderRight:0},
  metricLabel:{fontSize:9,color:"#7f91a5",letterSpacing:".13em"},metricValue:{fontSize:27,fontWeight:750},metricNote:{fontSize:11,color:"#8290a0"},
  workspace:{display:"grid",gridTemplateColumns:"minmax(0,1.3fr) minmax(300px,.7fr)",gap:18},
  panel:{background:"#121b26",border:"1px solid #293746",borderRadius:14,padding:"28px clamp(18px,3vw,34px)"},
  panelHead:{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:14,marginBottom:30},panelTitle:{fontSize:25,letterSpacing:"-.035em",margin:"0 0 10px"},
  livePill:{border:"1px solid #356a5c",color:"#8bd4b8",fontSize:9,letterSpacing:".12em",padding:"7px 10px",borderRadius:30},
  label:{display:"block",fontSize:9,letterSpacing:".14em",fontWeight:800,color:"#8194a9",margin:"20px 0 9px"},
  select:{width:"100%",background:"#0b121b",border:"1px solid #354555",color:"#e6edf5",padding:"14px 12px",borderRadius:8,fontSize:13},
  inputRow:{display:"flex",gap:9},input:{minWidth:0,flex:1,background:"#0b121b",border:"1px solid #354555",color:"#f0f5fa",padding:"14px 12px",borderRadius:8,fontSize:15,letterSpacing:".06em"},
  sampleButton:{background:"#26384b",border:"1px solid #42566c",borderRadius:8,color:"#dbe6f0",padding:"0 13px",fontSize:11,cursor:"pointer"},
  result:{marginTop:24,border:"1px solid",background:"#0b141e",borderRadius:10,padding:18},resultLabel:{display:"block",fontSize:9,letterSpacing:".15em",color:"#8194a9",marginBottom:8},resultState:{fontSize:17,letterSpacing:".04em"},
  normalized:{fontSize:12,color:"#9eacba",margin:"14px 0 4px"},error:{fontSize:12,color:"#ffad8a"},success:{fontSize:12,lineHeight:1.6,color:"#8ed4b7"},
  disclaimer:{fontSize:10,lineHeight:1.6,color:"#7f8d9d",marginTop:16},
  sidePanel:{background:"#101923",border:"1px solid #293746",borderRadius:14,padding:28},
  schemeList:{display:"grid",gap:7,marginTop:18},schemeItem:{display:"grid",gridTemplateColumns:"55px 1fr",textAlign:"left",gap:"4px 10px",padding:"11px 12px",border:"1px solid",borderRadius:8,color:"#dfe7ef",cursor:"pointer"},
  schemeCode:{fontSize:12,fontWeight:800,gridRow:"span 2",alignSelf:"center"},schemePurpose:{fontSize:11},schemeScope:{fontSize:9,color:"#8c9bad"},
  textButton:{background:"transparent",border:0,color:"#9db4cc",fontSize:11,padding:"16px 0",cursor:"pointer"},architecture:{fontSize:11,lineHeight:1.6,color:"#a8b6c4",borderTop:"1px solid #2c3b4a",paddingTop:10},
  providers:{padding:"58px 0 34px"},providerSub:{fontSize:12,color:"#8796a7"},providerGrid:{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:12,marginTop:22},
  provider:{background:"#121b26",border:"1px solid #293746",borderRadius:10,padding:18},providerTop:{display:"flex",justifyContent:"space-between",gap:10,alignItems:"center",fontSize:12},providerTag:{fontSize:8,color:"#c3a77c"},provider:{background:"#121b26",border:"1px solid #293746",borderRadius:10,padding:18},providerTop:{display:"flex",justifyContent:"space-between",gap:10,alignItems:"center",fontSize:12},provider:{background:"#121b26",border:"1px solid #293746",borderRadius:10,padding:18},
  footer:{borderTop:"1px solid #26303b",padding:"22px 0 30px",display:"flex",justifyContent:"space-between",gap:18,fontSize:8,letterSpacing:".12em",color:"#718196"}
};

styles.metric = { ...styles.metric, borderRight:"1px solid #26303b" };
styles.metric["&:last-child"] = { borderRight:0 };
