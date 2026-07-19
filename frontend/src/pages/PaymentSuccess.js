import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import api from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { CheckCircle2, Loader2, XCircle, Sparkles, ArrowRight } from "lucide-react";

export default function PaymentSuccess() {
  const [params] = useSearchParams();
  const sessionId = params.get("session_id");
  const [status, setStatus] = useState("checking"); // checking, paid, failed, expired, timeout
  const [pkg, setPkg] = useState(null);
  const tries = useRef(0);
  const { refresh } = useAuth();
  const nav = useNavigate();

  useEffect(() => {
    if (!sessionId) { setStatus("failed"); return; }
    let cancelled = false;
    const poll = async () => {
      if (cancelled) return;
      tries.current += 1;
      if (tries.current > 15) { setStatus("timeout"); return; }
      try {
        const { data } = await api.get(`/payments/status/${sessionId}`);
        setPkg(data.package_id);
        if (data.payment_status === "paid") {
          setStatus("paid");
          await refresh?.();
          return;
        }
        if (["failed", "expired"].includes(data.payment_status)) { setStatus(data.payment_status); return; }
      } catch {}
      setTimeout(poll, 2000);
    };
    poll();
    return () => { cancelled = true; };
  }, [sessionId, refresh]);

  return (
    <div className="container fade-in" style={{ paddingTop: 60, textAlign: "center" }}>
      {status === "checking" && (
        <>
          <Loader2 size={48} className="pulse-soft" color="var(--primary-light)" style={{ margin: "0 auto 16px" }} />
          <div className="h2">Confirming your payment...</div>
          <div className="muted" style={{ marginTop: 8 }}>Hang tight, this takes a few seconds.</div>
        </>
      )}
      {status === "paid" && (
        <>
          <CheckCircle2 size={56} color="var(--success)" style={{ margin: "0 auto 16px" }} />
          <div className="badge badge-teal" style={{ marginBottom: 12 }}><Sparkles size={12} /> COACH+ ACTIVE</div>
          <div className="h1 brand-gradient" style={{ fontSize: 30 }}>Welcome to Coach+</div>
          <div className="muted" style={{ marginTop: 12, maxWidth: 340, marginLeft: "auto", marginRight: "auto" }}>
            Your subscription is active. Unlimited AI coaching, photo scans, life-aware modes and more — all unlocked.
          </div>
          <div className="stack" style={{ marginTop: 30 }}>
            <button className="btn btn-block" onClick={() => nav("/dashboard")} data-testid="success-dashboard">Go to dashboard <ArrowRight size={16} /></button>
            <button className="btn btn-ghost btn-block" onClick={() => nav("/scan")}>Try photo scan</button>
          </div>
        </>
      )}
      {(status === "failed" || status === "expired" || status === "timeout") && (
        <>
          <XCircle size={56} color="var(--alert)" style={{ margin: "0 auto 16px" }} />
          <div className="h2">{status === "timeout" ? "Payment still processing" : "Payment didn't complete"}</div>
          <div className="muted" style={{ marginTop: 8, maxWidth: 320, marginLeft: "auto", marginRight: "auto" }}>
            {status === "timeout"
              ? "We're still confirming. Check your dashboard in a moment; if premium isn't active, contact support."
              : "No charge was made. You can try again from the pricing page."}
          </div>
          <div className="stack" style={{ marginTop: 24 }}>
            <button className="btn btn-block" onClick={() => nav("/premium")}>Back to plans</button>
            <Link to="/dashboard" className="btn btn-ghost btn-block">Go to dashboard</Link>
          </div>
        </>
      )}
    </div>
  );
}
