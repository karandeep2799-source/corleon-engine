import LoginForm from "./login-form";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  return (
    <main className="login-shell">
      <section className="login-card">
        <div className="login-brand"><span className="login-mark">C</span><span>corleon<span className="login-accent">.</span></span></div>
        <p className="login-eyebrow">SECURE WORKSPACE ACCESS</p>
        <h1>Sign in to Corleon<span className="login-accent">.</span></h1>
        <p className="login-copy">Use your configured secure sign-in method to access your private AI workspace.</p>
        <LoginForm googleEnabled={Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET)} emailEnabled={Boolean(process.env.EMAIL_SERVER && process.env.EMAIL_FROM)} />
        <p className="login-footnote">Your account and sessions are stored securely in Corleon’s database.</p>
      </section>
      <style>{`
        .login-shell{min-height:100vh;display:grid;place-items:center;padding:24px;background:radial-gradient(ellipse at 50% 0%,#5541aa2b,transparent 48%),#080b14}
        .login-card{width:min(440px,100%);padding:38px;border:1px solid rgba(163,177,211,.17);border-radius:22px;background:#101626;box-shadow:0 24px 90px #0006}
        .login-brand{display:flex;align-items:center;gap:12px;font:700 22px 'Space Grotesk',sans-serif;margin-bottom:42px}
        .login-mark{width:40px;height:40px;border-radius:14px;display:grid;place-items:center;background:linear-gradient(140deg,#a17bff,#5c43d8);color:white}
        .login-accent{color:#a48aff}.login-eyebrow{font-size:10px;font-weight:700;letter-spacing:1.7px;color:#8e80cf}
        .login-card h1{font:600 32px/1.15 'Space Grotesk',sans-serif;letter-spacing:-1px;margin:10px 0}
        .login-copy,.login-footnote{color:#9ba7c0;font-size:13px;line-height:1.7}
        .login-footnote{font-size:11px;margin-top:26px;border-top:1px solid rgba(163,177,211,.13);padding-top:18px}
      `}</style>
    </main>
  );
}
