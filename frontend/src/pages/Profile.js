import React, { useState } from "react";
import api from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Toaster, toast } from "sonner";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, LogOut, Save, History as HistoryIcon, Flame, Trophy, Info } from "lucide-react";

export default function Profile() {
  const { user, updateUser, logout } = useAuth();
  const [edit, setEdit] = useState({
    name: user?.name || "",
    weight_kg: user?.weight_kg || 70,
    height_cm: user?.height_cm || 170,
    goal: user?.goal || "general_health",
    dietary_pattern: user?.dietary_pattern || "vegetarian",
    sleep_target_hours: user?.sleep_target_hours || 8,
    days_per_week: user?.days_per_week || 3,
    session_minutes: user?.session_minutes || 45,
    units: user?.units || "metric",
  });
  const [showDisclaimer, setShowDisclaimer] = useState(false);
  const nav = useNavigate();

  const save = async () => {
    try {
      const { data } = await api.put("/profile", edit);
      updateUser(data.user);
      toast.success("Profile saved");
    } catch { toast.error("Failed to save"); }
  };

  const doLogout = () => { logout(); nav("/", { replace: true }); };

  return (
    <>
      <Toaster theme="dark" position="top-center" richColors />
      <div className="header">
        <Link to="/dashboard" style={{ color: "var(--text)" }} aria-label="Back"><ArrowLeft size={20} /></Link>
        <div className="h2">You</div>
        <div style={{ width: 20 }} />
      </div>

      <div className="container stack fade-in">
        <div className="card">
          <div className="row" style={{ gap: 14 }}>
            <div style={{ width: 60, height: 60, borderRadius: "50%", background: "linear-gradient(135deg,#0E7C66,#FF7A45)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 22, color: "white" }}>
              {(user?.name || "?").slice(0, 1).toUpperCase()}
            </div>
            <div>
              <div className="h2">{user?.name}</div>
              <div className="dim">{user?.email}</div>
            </div>
          </div>
          <div className="grid-2" style={{ marginTop: 14 }}>
            <div className="card-2 row" style={{ gap: 8 }}><Flame size={18} color="var(--accent)" /><div><div style={{ fontWeight: 700 }}>{user?.streak || 0}</div><div className="dim" style={{ fontSize: 11 }}>day streak</div></div></div>
            <div className="card-2 row" style={{ gap: 8 }}><Trophy size={18} color="var(--primary-light)" /><div><div style={{ fontWeight: 700 }}>{user?.xp || 0}</div><div className="dim" style={{ fontSize: 11 }}>XP</div></div></div>
          </div>
        </div>

        <div className="section-title">Edit profile</div>
        <div className="card stack">
          <div><label className="label">Name</label><input className="input" value={edit.name} onChange={e => setEdit({ ...edit, name: e.target.value })} data-testid="profile-name" /></div>
          <div className="grid-2">
            <div><label className="label">Weight (kg)</label><input className="input" type="number" step="0.1" value={edit.weight_kg} onChange={e => setEdit({ ...edit, weight_kg: +e.target.value })} /></div>
            <div><label className="label">Height (cm)</label><input className="input" type="number" value={edit.height_cm} onChange={e => setEdit({ ...edit, height_cm: +e.target.value })} /></div>
          </div>
          <div>
            <label className="label">Goal</label>
            <select className="select" value={edit.goal} onChange={e => setEdit({ ...edit, goal: e.target.value })}>
              <option value="fat_loss">Fat loss</option>
              <option value="muscle_gain">Muscle gain</option>
              <option value="recomp">Recomposition</option>
              <option value="performance">Performance</option>
              <option value="general_health">General health</option>
              <option value="injury_recovery">Injury recovery</option>
            </select>
          </div>
          <div>
            <label className="label">Diet</label>
            <select className="select" value={edit.dietary_pattern} onChange={e => setEdit({ ...edit, dietary_pattern: e.target.value })}>
              <option value="omnivore">Omnivore</option>
              <option value="vegetarian">Vegetarian</option>
              <option value="vegan">Vegan</option>
              <option value="jain">Jain</option>
              <option value="halal">Halal</option>
              <option value="eggetarian">Eggetarian</option>
            </select>
          </div>
          <div className="grid-2">
            <div><label className="label">Days/week</label><input className="input" type="number" min={1} max={7} value={edit.days_per_week} onChange={e => setEdit({ ...edit, days_per_week: +e.target.value })} /></div>
            <div><label className="label">Session (min)</label><input className="input" type="number" value={edit.session_minutes} onChange={e => setEdit({ ...edit, session_minutes: +e.target.value })} /></div>
          </div>
          <div>
            <label className="label">Units</label>
            <div className="row" style={{ gap: 8 }}>
              <button className={`chip ${edit.units === "metric" ? "active" : ""}`} onClick={() => setEdit({ ...edit, units: "metric" })}>Metric</button>
              <button className={`chip ${edit.units === "imperial" ? "active" : ""}`} onClick={() => setEdit({ ...edit, units: "imperial" })}>Imperial</button>
            </div>
          </div>
          <button className="btn btn-block" onClick={save} data-testid="save-profile"><Save size={16} /> Save changes</button>
        </div>

        <div className="section-title">More</div>
        <Link to="/history" className="card row-between" style={{ textDecoration: "none", color: "inherit" }}>
          <div className="row" style={{ gap: 10 }}><HistoryIcon size={18} color="var(--primary-light)" /><div style={{ fontWeight: 600 }}>Full history</div></div>
          <div className="dim">›</div>
        </Link>
        <button className="card row-between" onClick={() => setShowDisclaimer(v => !v)} style={{ textAlign: "left", cursor: "pointer" }}>
          <div className="row" style={{ gap: 10 }}><Info size={18} color="var(--warning)" /><div style={{ fontWeight: 600 }}>Medical disclaimer</div></div>
          <div className="dim">{showDisclaimer ? "–" : "+"}</div>
        </button>
        {showDisclaimer && (
          <div className="card-2" style={{ fontSize: 13, lineHeight: 1.55 }}>
            TRENOFIT.AI provides general fitness & wellness guidance based on the information you share. It is not a medical device and does not diagnose, treat, cure, or prevent any disease. Always consult a qualified healthcare professional for medical advice, especially if you have injuries, chronic conditions, or you are pregnant.
          </div>
        )}

        <button className="btn btn-ghost btn-block" onClick={doLogout} data-testid="logout" style={{ marginTop: 20 }}><LogOut size={16} /> Log out</button>

        <div className="dim" style={{ textAlign: "center", padding: 20 }}>TRENOFIT.AI • v1.0</div>
      </div>
    </>
  );
}
