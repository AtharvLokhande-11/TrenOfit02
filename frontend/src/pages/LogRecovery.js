import React, { useState } from "react";
import api from "@/lib/api";
import { Toaster, toast } from "sonner";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Save } from "lucide-react";

const AREAS = ["Lower back", "Knee", "Shoulder", "Wrist", "Neck", "Hip", "Ankle", "Elbow", "Chest", "Hamstrings", "Quads", "Glutes", "Calves"];

export default function LogRecovery() {
  const [soreness, setSoreness] = useState(3);
  const [energy, setEnergy] = useState(3);
  const [stress, setStress] = useState(3);
  const [pain, setPain] = useState([]);
  const [notes, setNotes] = useState("");
  const nav = useNavigate();
  const toggle = (a) => setPain(p => p.includes(a) ? p.filter(x => x !== a) : [...p, a]);

  const save = async () => {
    try {
      await api.post("/logs/recovery", { soreness, energy, stress, pain_areas: pain, notes });
      toast.success("Body check-in saved");
      setTimeout(() => nav("/dashboard"), 400);
    } catch { toast.error("Failed"); }
  };

  const Slider = ({ label, value, onChange, hint }) => (
    <div>
      <label className="label">{label}: {value}/5 <span className="dim">— {hint}</span></label>
      <input type="range" min={1} max={5} value={value} onChange={e => onChange(+e.target.value)} style={{ width: "100%" }} />
    </div>
  );

  return (
    <>
      <Toaster theme="dark" position="top-center" richColors />
      <div className="header">
        <Link to="/dashboard" style={{ color: "var(--text)" }} aria-label="Back"><ArrowLeft size={20} /></Link>
        <div className="h2">Body check-in</div>
        <div style={{ width: 20 }} />
      </div>
      <div className="container stack fade-in">
        <div className="card stack">
          <Slider label="Soreness" value={soreness} onChange={setSoreness} hint={soreness <= 2 ? "minimal" : soreness === 3 ? "moderate" : "significant"} />
          <Slider label="Energy" value={energy} onChange={setEnergy} hint={energy >= 4 ? "high" : energy === 3 ? "okay" : "low"} />
          <Slider label="Stress" value={stress} onChange={setStress} hint={stress >= 4 ? "high" : stress === 3 ? "moderate" : "low"} />
        </div>
        <div className="card">
          <div className="section-title" style={{ margin: 0 }}>Any pain?</div>
          <div className="row" style={{ flexWrap: "wrap", gap: 8, marginTop: 10 }}>
            {AREAS.map(a => (
              <button key={a} className={`chip ${pain.includes(a) ? "active" : ""}`} onClick={() => toggle(a)} data-testid={`pain-${a}`}>{a}</button>
            ))}
          </div>
        </div>
        <div>
          <label className="label">Notes</label>
          <input className="input" value={notes} onChange={e => setNotes(e.target.value)} placeholder="How are you feeling? (optional)" />
        </div>
        <button className="btn btn-block" onClick={save} data-testid="save-recovery"><Save size={16} /> Save check-in</button>
      </div>
    </>
  );
}
