import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import { Toaster, toast } from "sonner";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Sparkles, Check, Zap, Camera, Brain, HeartPulse, Users, CreditCard } from "lucide-react";
import { useAuth } from "@/lib/auth";

const FEATURES = [
  { icon: Brain, l: "Full AI Daily Decision + unlimited reasoning detail", free: "1/day", pro: true },
  { icon: Camera, l: "AI photo calorie scan (unlimited)", free: false, pro: true },
  { icon: Sparkles, l: "Unlimited AI Coach chat with full history", free: "10 msgs/day", pro: true },
  { icon: HeartPulse, l: "Recovery + Injury Prevention Coach", free: "basic", pro: true },
  { icon: Zap, l: "Life-Aware modes (Travel/Time-Crunched/Sick)", free: false, pro: true },
  { icon: Users, l: "Friend circle & shared badges", free: false, pro: true },
];

const PLANS = [
  { id: "coach_monthly", label: "Monthly", price: "₹299", suffix: "/mo", note: "Cancel anytime" },
  { id: "coach_yearly", label: "Yearly", price: "₹2,499", suffix: "/yr", note: "Save ~30% • ₹208/mo", badge: "BEST VALUE" },
];

export default function Premium() {
  const [status, setStatus] = useState(null);
  const [selectedPlan, setSelectedPlan] = useState("coach_yearly");
  const [busy, setBusy] = useState(false);
  const { refresh } = useAuth();
  const nav = useNavigate();

  const load = async () => {
    try { const { data } = await api.get("/premium/status"); setStatus(data); } catch {}
  };
  useEffect(() => { load(); refresh?.(); }, []);

  const startTrial = async () => {
    setBusy(true);
    try {
      await api.post("/premium/start-trial");
      toast.success("14-day trial started!");
      await refresh?.();
      load();
    } catch (e) { toast.error(e.response?.data?.detail || "Failed"); }
    finally { setBusy(false); }
  };

  const checkout = async () => {
    setBusy(true);
    try {
      const origin = window.location.origin;
      const { data } = await api.post("/payments/checkout", {
        package_id: selectedPlan,
        origin_url: origin,
      });
      if (data.checkout_url) {
        window.location.href = data.checkout_url;
      } else {
        throw new Error("No checkout URL");
      }
    } catch (e) {
      const msg = e.response?.data?.detail || e.message || "Checkout failed";
      toast.error(msg);
      setBusy(false);
    }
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
          <div className="muted" style={{ maxWidth: 320, margin: "0 auto" }}>Your AI coach, without limits.</div>
          {status?.premium && (
            <div className="badge badge-green" style={{ marginTop: 18, padding: "6px 14px", fontSize: 13 }}><Check size={14} /> {status.is_trial ? "Trial active" : "Coach+ active"}{status.is_trial && status.trial_ends ? ` • ends ${status.trial_ends.slice(0,10)}` : ""}</div>
          )}
        </div>

        {!status?.premium && (
          <>
            <div className="section-title">Choose your plan</div>
            <div className="stack">
              {PLANS.map(p => (
                <button key={p.id} onClick={() => setSelectedPlan(p.id)}
                        className="card" data-testid={`plan-${p.id}`}
                        style={{ textAlign: "left", cursor: "pointer",
                                 borderColor: selectedPlan === p.id ? "var(--primary)" : "var(--border)",
                                 borderWidth: 2, background: selectedPlan === p.id ? "rgba(14,124,102,0.08)" : "var(--card)" }}>
                  <div className="row-between">
                    <div>
                      <div className="row" style={{ gap: 8 }}>
                        <div style={{ fontWeight: 700, fontSize: 16 }}>{p.label}</div>
                        {p.badge && <div className="badge badge-coral" style={{ fontSize: 10 }}>{p.badge}</div>}
                      </div>
                      <div className="dim" style={{ marginTop: 4, fontSize: 12 }}>{p.note}</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: 22, fontWeight: 800 }}>{p.price}</div>
                      <div className="dim" style={{ fontSize: 11 }}>{p.suffix}</div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}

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
            <button className="btn btn-accent btn-block" onClick={checkout} disabled={busy} data-testid="stripe-checkout">
              <CreditCard size={16} /> {busy ? "Redirecting to Stripe..." : `Continue to payment • ${selectedPlan === "coach_yearly" ? "₹2,499/yr" : "₹299/mo"}`}
            </button>
            {!status?.trial_ends && (
              <button className="btn btn-ghost btn-block" onClick={startTrial} disabled={busy} data-testid="start-trial"><Sparkles size={16} /> Or start 14-day free trial first</button>
            )}
            <div className="dim" style={{ textAlign: "center", fontSize: 12 }}>
              Secure payment via Stripe. Test card: 4242 4242 4242 4242 • any future date • any CVC.
            </div>
          </>
        )}

        {status?.premium && (
          <button className="btn btn-block" onClick={() => nav("/dashboard")}>Continue to dashboard</button>
        )}
      </div>
    </>
  );
}
