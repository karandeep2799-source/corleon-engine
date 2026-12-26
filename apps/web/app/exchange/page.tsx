import Link from 'next/link';

const capabilities = [
  ['Market intelligence', 'Asset discovery, quotes, charts and market depth once a licensed provider is integrated.', 'Planned'],
  ['Portfolio workspace', 'Balances, allocation, transaction history and tax-lot exports.', 'Planned'],
  ['Paper trading', 'Simulated orders and fills with a replayable audit trail.', 'Planned'],
  ['INR rails', 'Deposits and withdrawals through an approved, contracted provider only.', 'Disabled'],
  ['KYC and compliance', 'Provider-backed identity checks, AML workflows and manual review.', 'Not configured'],
  ['Live execution', 'Real-money order routing is intentionally unavailable.', 'Disabled'],
] as const;

export const metadata = {
  title: 'Corleon Exchange | Digital Asset Workspace',
  description: 'India-first digital asset market intelligence and portfolio workspace.',
};

export default function ExchangePage() {
  return (
    <main className="min-h-screen bg-[#090b12] px-5 py-12 text-white sm:px-8">
      <div className="mx-auto max-w-6xl">
        <nav className="mb-16 flex items-center justify-between">
          <Link href="/" className="text-sm font-semibold tracking-[0.2em] text-white/80">CORLEON</Link>
          <span className="rounded-full border border-amber-300/30 px-3 py-1 text-xs text-amber-200">FOUNDATION · NO LIVE TRADING</span>
        </nav>

        <section className="max-w-3xl">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.28em] text-cyan-300">Digital asset workspace</p>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">Your markets. Your portfolio. One command center.</h1>
          <p className="mt-6 max-w-2xl text-base leading-7 text-white/65">
            An India-first Corleon experience for market intelligence, portfolio visibility and simulated trading.
            Built as part of Corleon Engine — not a copy of another exchange.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="/api/exchange/status" className="rounded-lg bg-cyan-300 px-5 py-3 text-sm font-semibold text-slate-950">View capability status</a>
            <Link href="/" className="rounded-lg border border-white/15 px-5 py-3 text-sm font-semibold text-white">Back to Command Center</Link>
          </div>
        </section>

        <section className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Exchange capabilities">
          {capabilities.map(([title, description, status]) => (
            <article key={title} className="rounded-2xl border border-white/10 bg-white/[0.035] p-6">
              <div className="mb-5 flex items-center justify-between gap-3">
                <h2 className="font-semibold">{title}</h2>
                <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] uppercase tracking-wide text-white/65">{status}</span>
              </div>
              <p className="text-sm leading-6 text-white/60">{description}</p>
            </article>
          ))}
        </section>

        <section className="mt-12 rounded-2xl border border-amber-200/20 bg-amber-200/[0.06] p-6">
          <h2 className="font-semibold text-amber-100">Important — not an active exchange</h2>
          <p className="mt-2 max-w-4xl text-sm leading-6 text-white/65">
            This is a product foundation only. No live prices, trading, deposits, withdrawals, custody, or derivatives are available.
            Crypto assets are volatile and may be subject to Indian legal, tax and reporting requirements. Obtain qualified advice before use.
          </p>
        </section>

        <footer className="mt-16 border-t border-white/10 pt-6 text-xs text-white/40">
          Corleon Exchange · Part of Corleon Engine · Market data and execution integrations are not configured.
        </footer>
      </div>
    </main>
  );
}
