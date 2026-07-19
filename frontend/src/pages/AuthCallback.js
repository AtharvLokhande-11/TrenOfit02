import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { toast, Toaster } from "sonner";

export default function AuthCallback() {
  const { googleAuth } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const ran = useRef(false);
  const [status, setStatus] = useState("Signing you in...");
  const [err, setErr] = useState(null);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    (async () => {
      try {
        const hash = window.location.hash || "";
        const search = window.location.search || "";
        let sessionId = null;
        const h = new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : hash);
        sessionId = h.get("session_id");
        if (!sessionId) {
          const s = new URLSearchParams(search);
          sessionId = s.get("session_id");
        }
        if (!sessionId) throw new Error("Missing session_id in redirect URL");
        setStatus("Verifying your Google session...");
        const res = await fetch("https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data", {
          method: "GET",
          headers: { "X-Session-ID": sessionId },
        });
        if (!res.ok) throw new Error(`Session exchange failed (${res.status})`);
        const data = await res.json();
        if (!data?.email) throw new Error("No email returned from Google");
        setStatus("Signing you in...");
        const user = await googleAuth({
          email: data.email,
          name: data.name,
          picture: data.picture,
          session_token: data.session_token,
        });
        toast.success("Signed in with Google");
        nav(user.onboarded ? "/dashboard" : "/onboarding", { replace: true });
      } catch (e) {
        console.error("Google auth error:", e);
        setErr(e.message || "Google sign-in failed");
        toast.error("Google sign-in didn't complete");
      }
    })();
  }, [googleAuth, nav, loc]);

  return (
    <div className="container fade-in" style={{ paddingTop: 60, textAlign: "center" }}>
      <Toaster theme="dark" position="top-center" richColors />
      {!err ? (
        <div className="pulse-soft muted">{status}</div>
      ) : (
        <div className="stack">
          <div style={{ fontSize: 40 }}>😕</div>
          <div className="h2">Google sign-in didn't work</div>
          <div className="muted">{err}</div>
          <button className="btn btn-block" onClick={() => nav("/auth", { replace: true })}>Try email/password instead</button>
          <button className="btn btn-ghost btn-block" onClick={() => nav("/", { replace: true })}>Back to home</button>
        </div>
      )}
    </div>
  );
}
