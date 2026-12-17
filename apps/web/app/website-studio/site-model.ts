export type SectionKind = "features" | "story" | "proof" | "cta" | "contact";
export type SiteSection = { id: string; kind: SectionKind; eyebrow: string; title: string; body: string; points: string[] };
export type SiteDocument = {
  brand: string; headline: string; subheadline: string; description: string; primaryCta: string;
  secondaryCta: string; primaryColor: string; backgroundColor: string; sections: SiteSection[];
};
export const starterSite: SiteDocument = {
  brand: "NORTHSTAR STUDIO",
  headline: "Make your next move your best one.",
  subheadline: "A clearer strategy. A stronger digital presence.",
  description: "We help ambitious teams turn complex ideas into focused experiences that move their business forward.",
  primaryCta: "Start a conversation", secondaryCta: "Explore our work",
  primaryColor: "#7865e8", backgroundColor: "#f5f4f1",
  sections: [
    { id: "services", kind: "features", eyebrow: "WHAT WE DO", title: "Everything you need to move forward.", body: "A thoughtful mix of strategy, creative direction and practical execution.", points: ["Brand strategy", "Digital experiences", "Growth systems"] },
    { id: "story", kind: "story", eyebrow: "A BETTER WAY TO BUILD", title: "Good work starts with a clear point of view.", body: "We bring the right people, ideas and tools together around the outcome that matters. No unnecessary complexity. Just useful work, made with care.", points: ["Focused collaboration", "Insight-led decisions", "Visible progress"] },
    { id: "approach", kind: "proof", eyebrow: "OUR APPROACH", title: "Small details. Meaningful momentum.", body: "Every part of the experience is designed to feel considered, consistent and easy to use.", points: ["Clarity before complexity", "Craft at every touchpoint", "Built to keep improving"] },
    { id: "contact", kind: "cta", eyebrow: "YOUR NEXT CHAPTER", title: "Have something good in mind?", body: "Tell us where you want to go. We will help you work out the next step.", points: [] }
  ]
};
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function cleanText(value: unknown, fallback: string, max: number): string {
  if (typeof value !== "string") return fallback;
  const clean = value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "").trim();
  return clean ? clean.slice(0, max) : fallback;
}
function cleanColor(value: unknown, fallback: string): string {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback;
}
export function normalizeSite(value: unknown): SiteDocument {
  const source = isRecord(value) ? value : {};
  const kinds: SectionKind[] = ["features", "story", "proof", "cta", "contact"];
  const sections = Array.isArray(source.sections) ? source.sections.slice(0, 8).filter(isRecord).map((item, index): SiteSection => ({
    id: cleanText(item.id, "section-" + (index + 1), 80),
    kind: kinds.includes(item.kind as SectionKind) ? item.kind as SectionKind : "features",
    eyebrow: cleanText(item.eyebrow, "A CLOSER LOOK", 48),
    title: cleanText(item.title, "A thoughtful way forward.", 100),
    body: cleanText(item.body, "A useful experience, shaped around what matters.", 420),
    points: Array.isArray(item.points) ? item.points.filter((point): point is string => typeof point === "string").slice(0, 4).map((point) => cleanText(point, "", 72)).filter(Boolean) : []
  })) : [];
  return {
    brand: cleanText(source.brand, starterSite.brand, 48),
    headline: cleanText(source.headline, starterSite.headline, 110),
    subheadline: cleanText(source.subheadline, starterSite.subheadline, 150),
    description: cleanText(source.description, starterSite.description, 320),
    primaryCta: cleanText(source.primaryCta, starterSite.primaryCta, 40),
    secondaryCta: cleanText(source.secondaryCta, starterSite.secondaryCta, 40),
    primaryColor: cleanColor(source.primaryColor, starterSite.primaryColor),
    backgroundColor: cleanColor(source.backgroundColor, starterSite.backgroundColor),
    sections: sections.length ? sections : starterSite.sections
  };
}
export function parseAiSite(response: string): SiteDocument {
  const start = response.indexOf("{"), end = response.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("The AI response did not contain a website design. Try again.");
  let parsed: unknown;
  try { parsed = JSON.parse(response.slice(start, end + 1)); }
  catch { throw new Error("The AI response was not valid JSON. Try generating again."); }
  if (!isRecord(parsed)) throw new Error("The AI response did not contain a valid website design.");
  return normalizeSite(parsed);
}
function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
export function createStaticHtml(input: SiteDocument): string {
  const site = normalizeSite(input);
  const sections = site.sections.map((section) => {
    const points = section.points.length ? "<ul>" + section.points.map((point) => "<li>" + escapeHtml(point) + "</li>").join("") + "</ul>" : "";
    return '<section class="section' + (section.kind === "cta" ? " cta" : "") + '"><p class="eyebrow">' +
      escapeHtml(section.eyebrow) + "</p><h2>" + escapeHtml(section.title) + "</h2><p>" +
      escapeHtml(section.body) + "</p>" + points + "</section>";
  }).join("");
  return "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">" +
    "<meta name=\"description\" content=\"" + escapeHtml(site.description) + "\"><title>" + escapeHtml(site.brand) +
    "</title><style>:root{font-family:Arial,sans-serif;color:#202923;background:" + site.backgroundColor + ";--brand:" + site.primaryColor +
    "}*{box-sizing:border-box}body{margin:0}.wrap{max-width:1100px;margin:auto;padding:0 7vw}header{height:76px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #22332218}.brand{font-weight:800;letter-spacing:.08em;font-size:13px}nav{display:flex;gap:24px;font-size:12px;color:#68716e}a{color:inherit}.hero{padding:100px 0 85px;max-width:850px}.eyebrow{text-transform:uppercase;letter-spacing:.17em;font-size:10px;font-weight:800;color:var(--brand)}h1{font-size:clamp(42px,7vw,82px);line-height:1.02;letter-spacing:-.06em;margin:20px 0}.sub{font-size:20px;color:#505b57;line-height:1.5;max-width:650px}.desc,.section>p:not(.eyebrow){font-size:14px;line-height:1.8;color:#66706c;max-width:650px}.actions{display:flex;gap:12px;margin-top:28px;flex-wrap:wrap}.button{display:inline-block;background:var(--brand);color:white;text-decoration:none;padding:14px 20px;border-radius:5px;font-size:12px;font-weight:700}.secondary{background:transparent;color:#26302c;border:1px solid #26302c33}.section{padding:65px 0;border-top:1px solid #1c292018;max-width:800px}.section h2{font-size:clamp(28px,4vw,46px);letter-spacing:-.04em;margin:14px 0}.section ul{display:flex;gap:10px;flex-wrap:wrap;padding:0;list-style:none;margin-top:22px}.section li{background:white;padding:12px 15px;border-radius:5px;font-size:12px;color:#49534f}.cta{margin:35px 0;background:#fff;padding:32px;border:0;border-radius:8px}footer{padding:30px 0;border-top:1px solid #1c292018;color:#7a8580;font-size:11px}@media(max-width:600px){nav{display:none}.hero{padding:65px 0}.sub{font-size:17px}.section{padding:45px 0}.cta{padding:22px}}</style></head><body><div class=\"wrap\">" +
    "<header><div class=\"brand\">" + escapeHtml(site.brand) + "</div><nav><a href=\"#top\">Home</a><a href=\"#services\">About</a><a href=\"#contact\">Contact</a></nav></header>" +
    "<main id=\"top\"><section class=\"hero\"><p class=\"eyebrow\">A NEW PERSPECTIVE</p><h1>" + escapeHtml(site.headline) + "</h1><p class=\"sub\">" +
    escapeHtml(site.subheadline) + "</p><p class=\"desc\">" + escapeHtml(site.description) + "</p><div class=\"actions\"><a class=\"button\" href=\"#contact\">" +
    escapeHtml(site.primaryCta) + "</a><a class=\"button secondary\" href=\"#services\">" + escapeHtml(site.secondaryCta) + "</a></div></section>" +
    sections + "</main><footer>© " + new Date().getFullYear() + " " + escapeHtml(site.brand) + ". Built with care.</footer></div></body></html>";
}
