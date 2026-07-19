import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import { Toaster, toast } from "sonner";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Sparkles, Check, X, Zap, Camera, Brain, HeartPulse, Users } from "lucide-react";

const FEATURES = [
  { icon: Brain, l: "Full AI Daily Decision + unlimited reasoning detail", free: "1/day, limited", pro: true },
  { icon: Camera, l: "AI photo calorie scan (unlimited)", free: false, pro: true },
  { icon: Sparkles, l: "Unlimited AI Coach chat with full history", free: "10 msgs/day", pro: true },
  { icon: HeartPulse, l: "Recovery + Injury Prevention Coach", free: "basic", pro: true },
  { icon: Zap, l: "Life-Aware modes (Travel/Time-Crunched/Sick)", free: false, pro: true },
  { icon: Users, l: "Friend circle & shared badges", free: false, pro: true },
];

export default function Premium() {
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();

  const load = async () => {
    try { const { data } = await api.get("/premium/status"); setStatus(data); } catch {}
  };
  useEffect(() => { load(); }, []);

  const startTrial = async () => {
    setBusy(true);
    try {
      const { data } = await api.post("/premium/start-trial");
      toast.success("14-day trial started!");
      load();
    } catch (e) { toast.error(e.response?.data?.detail || "Failed"); }
    finally { setBusy(false); }
  };
  const upgrade = async () => {
    if (!window.confirm("This is a demo upgrade (no real charge). Continue?")) return;
    setBusy(true);
    try {
      await api.post("/premium/upgrade");
      toast.success("Welcome to Coach+ ✨");
      load();
    } catch { toast.error("Failed"); }
    finally { setBusy(false); }
  };

  return (
    <>
      <Toaster theme="dark" position="top-center" richColors />
      <div className="header">
        <Link to="/dashboard" style={{ color: "var(--text)" }} aria-label="Back"><ArrowLeft size={20} /></Link>
        <div className="h2">Coach+</div>
        <div style={{ width: 20 }} />
      </div>
      <div className="container stack fade-in">
        <div className="card" style={{ background: "linear-gradient(135deg, rgba(14,124,102,0.15) 0%, rgba(255,122,69,0.12) 100%)", borderColor: "rgba(14,124,102,0.4)", textAlign: "center", padding: 24 }}>
          <div className="badge badge-teal" style={{ marginBottom: 12 }}><Sparkles size={12} /> COACH+</div>
          <div className="h1 brand-gradient" style={{ fontSize: 30, marginBottom: 8 }}>Unlock the full brain</div>
          <div className="muted" style={{ maxWidth: 320, margin: "0 auto" }}>Everything you've felt so far, without limits.</div>
          {status?.premium ? (
            <div className="badge badge-green" style={{ marginTop: 18, padding: "6px 14px", fontSize: 13 }}><Check size={14} /> {status.is_trial ? "Trial active" : "Coach+ active"}{status.is_trial && status.trial_ends ? ` • ends ${status.trial_ends.slice(0,10)}` : ""}</div>
          ) : (
            <>
              <div style={{ marginTop: 20, fontSize: 34, fontWeight: 800 }}>₹299<span style={{ fontSize: 14, fontWeight: 500, color: "var(--text-dim)" }}> / month</span></div>
              <div className="dim" style={{ fontSize: 12, marginTop: 4 }}>or ₹2,499/year • save 30%</div>
            </>
          )}
        </div>

        <div className="card">
          <div className="section-title" style={{ margin: 0, marginBottom: 8 }}>What's included</div>
          <div className="stack">
            {FEATURES.map((f, i) => {
              const Icon = f.icon;
              return (
                <div key={i} className="row" style={{ gap: 12, alignItems: "flex-start" }}>
                  <div style={{ background: "rgba(14,124,102,0.14)", padding: 8, borderRadius: 10, color: "var(--primary-light)", flexShrink: 0 }}>
                    <Icon size={16} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14, fontWeight: 500 }}>{f.l}</div>
                    <div className="row" style={{ gap: 8, marginTop: 3, fontSize: 12 }}>
                      <span className="dim">Free: {f.free === false ? "—" : f.free}</span>
                      <span style={{ color: "var(--primary-light)", fontWeight: 600 }}>Coach+: ✓</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {!status?.premium && (
          <>
            {!status?.trial_ends && (
              <button className="btn btn-block" onClick={startTrial} disabled={busy} data-testid="start-trial"><Sparkles size={16} /> Start 14-day free trial</button>
            )}
            <button className="btn btn-accent btn-block" onClick={upgrade} disabled={busy} data-testid="upgrade-btn">Upgrade to Coach+</button>
            <div className="dim" style={{ textAlign: "center", fontSize: 12 }}>Demo mode — no payment processed. Stripe integration coming soon.</div>
          </>
        )}

        {status?.premium && (
          <button className="btn btn-block" onClick={() => nav("/dashboard")}>Continue to dashboard</button>
        )}
      </div>
    </>
  );
}
