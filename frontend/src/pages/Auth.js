import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { toast, Toaster } from "sonner";
import { LogIn, UserPlus, ArrowLeft } from "lucide-react";

export default function Auth() {
  const [mode, setMode] = useState("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const { login, signup } = useAuth();
  const nav = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    if (!email || !password) { toast.error("Email and password required"); return; }
    if (password.length < 6) { toast.error("Password must be at least 6 characters"); return; }
    setBusy(true);
    try {
      const user = mode === "signup" ? await signup(email, password, name) : await login(email, password);
      toast.success(mode === "signup" ? "Welcome!" : "Signed in");
      nav(user.onboarded ? "/dashboard" : "/onboarding", { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.detail || "Authentication failed");
    } finally { setBusy(false); }
  };

  const googleSignIn = () => {
    const redirect = encodeURIComponent(window.location.origin + "/auth/callback");
    window.location.href = `https://auth.emergentagent.com/?redirect=${redirect}`;
  };

  return (
    <div className="container fade-in" style={{ paddingTop: 24 }}>
      <Toaster theme="dark" position="top-center" richColors />
      <Link to="/" className="row" style={{ color: "var(--text-dim)", textDecoration: "none", marginBottom: 16 }}>
        <ArrowLeft size={18} /> Back
      </Link>
      <h1 className="h1" style={{ marginBottom: 6 }}>{mode === "signup" ? "Create your account" : "Welcome back"}</h1>
      <div className="dim" style={{ marginBottom: 22 }}>{mode === "signup" ? "Start your AI coach in under a minute." : "Sign in to continue your journey."}</div>

      <button onClick={googleSignIn} className="btn btn-ghost btn-block" data-testid="google-signin" style={{ marginBottom: 12 }}>
        <svg width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.99.66-2.25 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.1s.13-1.44.35-2.1V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.83z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.83C6.71 7.31 9.14 5.38 12 5.38z"/></svg>
        Continue with Google
      </button>

      <div className="row" style={{ margin: "14px 0", gap: 10 }}>
        <div style={{ flex: 1, height: 1, background: "var(--border)" }} />
        <div className="dim">or</div>
        <div style={{ flex: 1, height: 1, background: "var(--border)" }} />
      </div>

      <form onSubmit={submit} className="stack">
        {mode === "signup" && (
          <div>
            <label className="label">Name</label>
            <input className="input" data-testid="auth-name" value={name} onChange={e => setName(e.target.value)} placeholder="Your name" />
          </div>
        )}
        <div>
          <label className="label">Email</label>
          <input className="input" type="email" data-testid="auth-email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required autoComplete="email" />
        </div>
        <div>
          <label className="label">Password</label>
          <input className="input" type="password" data-testid="auth-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 6 characters" required minLength={6} autoComplete={mode === "signup" ? "new-password" : "current-password"} />
        </div>
        <button type="submit" className="btn btn-block" disabled={busy} data-testid="auth-submit">
          {mode === "signup" ? <><UserPlus size={18} /> Create account</> : <><LogIn size={18} /> Sign in</>}
        </button>
      </form>

      <div style={{ textAlign: "center", marginTop: 18 }}>
        {mode === "signup" ? (
          <span className="dim">Already have an account? <button onClick={() => setMode("login")} className="link" data-testid="switch-login" style={{ background: "none", border: "none", cursor: "pointer" }}>Sign in</button></span>
        ) : (
          <span className="dim">New here? <button onClick={() => setMode("signup")} className="link" data-testid="switch-signup" style={{ background: "none", border: "none", cursor: "pointer" }}>Create account</button></span>
        )}
      </div>
    </div>
  );
}
