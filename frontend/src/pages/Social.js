import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import { Toaster, toast } from "sonner";
import { Link } from "react-router-dom";
import { ArrowLeft, Users, Copy, Trophy, Flame, Award, UserPlus } from "lucide-react";

export default function Social() {
  const [me, setMe] = useState(null);
  const [board, setBoard] = useState([]);
  const [badges, setBadges] = useState(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [m, b, bg] = await Promise.all([
        api.get("/social/me"),
        api.get("/social/leaderboard"),
        api.get("/badges"),
      ]);
      setMe(m.data); setBoard(b.data.items); setBadges(bg.data);
    } catch { toast.error("Failed to load"); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(me?.invite_code || "");
      toast.success("Copied!");
    } catch { toast.error("Copy failed"); }
  };
  const join = async () => {
    if (!code) return;
    setBusy(true);
    try {
      const { data } = await api.post("/social/join", { code: code.trim().toUpperCase() });
      toast.success(data.already ? "Already friends!" : `Added ${data.friend.name}`);
      setCode("");
      load();
    } catch (e) { toast.error(e.response?.data?.detail || "Failed"); }
    finally { setBusy(false); }
  };

  return (
    <>
      <Toaster theme="dark" position="top-center" richColors />
      <div className="header">
        <Link to="/dashboard" style={{ color: "var(--text)" }} aria-label="Back"><ArrowLeft size={20} /></Link>
        <div className="h2">Circle</div>
        <div style={{ width: 20 }} />
      </div>
      <div className="container stack fade-in">
        {loading && <div className="muted pulse-soft">Loading...</div>}

        {me && (
          <div className="card">
            <div className="section-title" style={{ margin: 0 }}>Your invite code</div>
            <div className="row" style={{ gap: 8, marginTop: 8 }}>
              <div className="card-2" style={{ flex: 1, fontFamily: "ui-monospace, monospace", fontSize: 22, textAlign: "center", fontWeight: 700, letterSpacing: 2 }} data-testid="invite-code">{me.invite_code}</div>
              <button className="btn btn-sm" onClick={copy} aria-label="Copy"><Copy size={14} /></button>
            </div>
            <div className="dim" style={{ marginTop: 8, fontSize: 12 }}>Share this code with a friend. Everything private by default — they only see what you both agree to share.</div>
          </div>
        )}

        <div className="card">
          <div className="section-title" style={{ margin: 0 }}>Join a friend's circle</div>
          <div className="row" style={{ gap: 8, marginTop: 8 }}>
            <input className="input" placeholder="Enter 6-char code" value={code} onChange={e => setCode(e.target.value.toUpperCase())} maxLength={6} data-testid="join-code" style={{ textTransform: "uppercase", letterSpacing: 2 }} />
            <button className="btn" onClick={join} disabled={busy || code.length < 6} data-testid="join-btn"><UserPlus size={14} /> Add</button>
          </div>
        </div>

        <div className="section-title">This week's leaderboard</div>
        {board.length === 0 ? (
          <div className="card" style={{ textAlign: "center", padding: 20 }}>
            <Users size={22} color="var(--text-mute)" style={{ margin: "0 auto 8px" }} />
            <div className="muted">Just you here — invite a friend to compare weekly progress.</div>
          </div>
        ) : (
          board.map((r, i) => (
            <div key={r.id} className="card row-between" data-testid={`lb-${i}`} style={{ borderColor: r.is_me ? "var(--primary)" : "var(--border)" }}>
              <div className="row" style={{ gap: 10 }}>
                <div style={{ width: 28, height: 28, borderRadius: "50%", background: i === 0 ? "var(--accent)" : i === 1 ? "var(--primary)" : "var(--card-2)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 12 }}>{i === 0 ? <Trophy size={14} /> : i + 1}</div>
                <div>
                  <div style={{ fontWeight: 600 }}>{r.name}{r.is_me && <span className="dim" style={{ marginLeft: 6, fontSize: 12 }}>(you)</span>}</div>
                  <div className="dim" style={{ fontSize: 12 }}><Flame size={11} style={{ display: "inline" }} /> {r.streak}-day streak</div>
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontWeight: 700 }}>{r.weekly_xp}</div>
                <div className="dim" style={{ fontSize: 11 }}>weekly XP</div>
              </div>
            </div>
          ))
        )}

        <div className="section-title">Badges ({badges?.earned || 0}/{badges?.total || 0})</div>
        <div className="grid-2">
          {badges?.items?.map(b => (
            <div key={b.id} className="card" style={{ opacity: b.have ? 1 : 0.5 }} data-testid={`badge-${b.id}`}>
              <div style={{ fontSize: 28 }}>{b.emoji}</div>
              <div style={{ fontWeight: 600, marginTop: 6 }}>{b.name}</div>
              <div className="dim" style={{ fontSize: 12, marginTop: 2 }}>{b.desc}</div>
              {!b.have && (<div className="progress" style={{ marginTop: 8 }}><div style={{ width: `${Math.round(b.progress * 100)}%` }} /></div>)}
              {b.have && <div className="badge badge-green" style={{ marginTop: 8 }}><Award size={12} /> Earned</div>}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
