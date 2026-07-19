import React, { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { toast, Toaster } from "sonner";

export default function AuthCallback() {
  const { googleAuth } = useAuth();
  const nav = useNavigate();
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    (async () => {
      try {
        const hash = window.location.hash || "";
        const params = new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : hash);
        const sessionId = params.get("session_id");
        if (!sessionId) throw new Error("Missing session_id");
        const res = await fetch("https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data", {
          method: "GET",
          headers: { "X-Session-ID": sessionId },
        });
        if (!res.ok) throw new Error("Session exchange failed");
        const data = await res.json();
        const user = await googleAuth({
          email: data.email,
          name: data.name,
          picture: data.picture,
          session_token: data.session_token,
        });
        toast.success("Signed in with Google");
        nav(user.onboarded ? "/dashboard" : "/onboarding", { replace: true });
      } catch (e) {
        toast.error("Google sign-in failed. Please try email/password.");
        setTimeout(() => nav("/auth", { replace: true }), 1200);
      }
    })();
  }, [googleAuth, nav]);

  return (
    <div className="container" style={{ paddingTop: 60, textAlign: "center" }}>
      <Toaster theme="dark" position="top-center" richColors />
      <div className="pulse-soft muted">Signing you in...</div>
    </div>
  );
}
