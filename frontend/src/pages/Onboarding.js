import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import api from "@/lib/api";
import { toast, Toaster } from "sonner";
import { ChevronRight, ChevronLeft, Check } from "lucide-react";

const GOALS = [
  { v: "fat_loss", l: "Fat loss" },
  { v: "muscle_gain", l: "Muscle gain" },
  { v: "recomp", l: "Recomposition" },
  { v: "performance", l: "Performance" },
  { v: "general_health", l: "General health" },
  { v: "injury_recovery", l: "Injury recovery" },
];
const EXPERIENCE = [{ v: "new", l: "New" }, { v: "intermediate", l: "Intermediate" }, { v: "advanced", l: "Advanced" }];
const EQUIPMENT = [
  { v: "home_bw", l: "Home · bodyweight" },
  { v: "home_some", l: "Home · some equipment" },
  { v: "full_gym", l: "Full gym" },
  { v: "travel", l: "Travel-frequent" },
];
const DIETARY = [
  { v: "omnivore", l: "Omnivore" },
  { v: "vegetarian", l: "Vegetarian" },
  { v: "vegan", l: "Vegan" },
  { v: "jain", l: "Jain" },
  { v: "halal", l: "Halal" },
  { v: "eggetarian", l: "Eggetarian" },
];
const GENDERS = [{ v: "male", l: "Male" }, { v: "female", l: "Female" }, { v: "na", l: "Prefer not to say" }];
const INJURY_AREAS = ["Lower back", "Knee", "Shoulder", "Wrist", "Neck", "Hip", "Ankle", "Elbow"];

export default function Onboarding() {
  const { user, updateUser } = useAuth();
  const nav = useNavigate();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [data, setData] = useState({
    name: user?.name || "",
    dob: "",
    gender: "na",
    height_cm: 170,
    weight_kg: 70,
    goal: "general_health",
    experience: "new",
    equipment: "home_some",
    days_per_week: 3,
    session_minutes: 45,
    injuries: [],
    dietary_pattern: "vegetarian",
    allergies: [],
    sleep_target_hours: 8,
    stress_baseline: 3,
    units: "metric",
    country: "India",
    consent_medical: false,
  });

  const set = (k, v) => setData(d => ({ ...d, [k]: v }));
  const toggleInjury = (a) => set("injuries", data.injuries.includes(a) ? data.injuries.filter(x => x !== a) : [...data.injuries, a]);

  const steps = [
    {
      title: "Let's meet, coach-style.",
      sub: "A few quick things so I can tailor everything to you.",
      render: () => (
        <div className="stack">
          <div>
            <label className="label">Your name</label>
            <input className="input" data-testid="ob-name" value={data.name} onChange={e => set("name", e.target.value)} placeholder="First name" />
          </div>
          <div>
            <label className="label">Date of birth</label>
            <input className="input" type="date" data-testid="ob-dob" value={data.dob} onChange={e => set("dob", e.target.value)} />
          </div>
          <div>
            <label className="label">Gender (optional — used only if you want tailored guidance)</label>
            <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
              {GENDERS.map(g => (
                <button key={g.v} type="button" className={`chip ${data.gender === g.v ? "active" : ""}`} onClick={() => set("gender", g.v)} data-testid={`ob-gender-${g.v}`}>{g.l}</button>
              ))}
            </div>
          </div>
        </div>
      ),
      valid: () => !!data.name,
    },
    {
      title: "Your basics.",
      sub: "Rough numbers are fine — we'll refine as you go.",
      render: () => (
        <div className="stack">
          <div>
            <label className="label">Height (cm)</label>
            <input className="input" type="number" data-testid="ob-height" value={data.height_cm} onChange={e => set("height_cm", parseFloat(e.target.value) || 0)} />
          </div>
          <div>
            <label className="label">Weight (kg)</label>
            <input className="input" type="number" data-testid="ob-weight" step="0.1" value={data.weight_kg} onChange={e => set("weight_kg", parseFloat(e.target.value) || 0)} />
          </div>
          <div>
            <label className="label">Units</label>
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className={`chip ${data.units === "metric" ? "active" : ""}`} onClick={() => set("units", "metric")}>Metric</button>
              <button type="button" className={`chip ${data.units === "imperial" ? "active" : ""}`} onClick={() => set("units", "imperial")}>Imperial</button>
            </div>
          </div>
        </div>
      ),
      valid: () => data.height_cm > 0 && data.weight_kg > 0,
    },
    {
      title: "What are you working toward?",
      sub: "You can change this any time.",
      render: () => (
        <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
          {GOALS.map(g => (
            <button key={g.v} type="button" className={`chip ${data.goal === g.v ? "active" : ""}`} onClick={() => set("goal", g.v)} data-testid={`ob-goal-${g.v}`}>{g.l}</button>
          ))}
        </div>
      ),
      valid: () => !!data.goal,
    },
    {
      title: "Your training life.",
      sub: "Experience, equipment, and time available.",
      render: () => (
        <div className="stack">
          <div>
            <label className="label">Experience</label>
            <div className="row" style={{ gap: 8 }}>{EXPERIENCE.map(e => (
              <button key={e.v} type="button" className={`chip ${data.experience === e.v ? "active" : ""}`} onClick={() => set("experience", e.v)} data-testid={`ob-exp-${e.v}`}>{e.l}</button>
            ))}</div>
          </div>
          <div>
            <label className="label">Equipment access</label>
            <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>{EQUIPMENT.map(e => (
              <button key={e.v} type="button" className={`chip ${data.equipment === e.v ? "active" : ""}`} onClick={() => set("equipment", e.v)}>{e.l}</button>
            ))}</div>
          </div>
          <div className="grid-2">
            <div>
              <label className="label">Days per week</label>
              <input className="input" type="number" min={1} max={7} value={data.days_per_week} onChange={e => set("days_per_week", parseInt(e.target.value) || 1)} />
            </div>
            <div>
              <label className="label">Session length (min)</label>
              <input className="input" type="number" min={10} max={120} step={5} value={data.session_minutes} onChange={e => set("session_minutes", parseInt(e.target.value) || 30)} />
            </div>
          </div>
        </div>
      ),
      valid: () => true,
    },
    {
      title: "Anything I should know about your body?",
      sub: "Tap any current pain points — I'll adapt around them.",
      render: () => (
        <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
          {INJURY_AREAS.map(a => (
            <button key={a} type="button" className={`chip ${data.injuries.includes(a) ? "active" : ""}`} onClick={() => toggleInjury(a)} data-testid={`ob-injury-${a}`}>{a}</button>
          ))}
          <button type="button" className={`chip ${data.injuries.length === 0 ? "active" : ""}`} onClick={() => set("injuries", [])}>None</button>
        </div>
      ),
      valid: () => true,
    },
    {
      title: "How do you eat?",
      sub: "I'll prioritize Indian foods & portions by default.",
      render: () => (
        <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
          {DIETARY.map(d => (
            <button key={d.v} type="button" className={`chip ${data.dietary_pattern === d.v ? "active" : ""}`} onClick={() => set("dietary_pattern", d.v)} data-testid={`ob-diet-${d.v}`}>{d.l}</button>
          ))}
        </div>
      ),
      valid: () => true,
    },
    {
      title: "One quick baseline.",
      sub: "Sleep target and typical stress.",
      render: () => (
        <div className="stack">
          <div>
            <label className="label">Sleep target (hours): {data.sleep_target_hours}h</label>
            <input type="range" min={5} max={10} step={0.5} value={data.sleep_target_hours} onChange={e => set("sleep_target_hours", parseFloat(e.target.value))} style={{ width: "100%" }} />
          </div>
          <div>
            <label className="label">Typical stress: {data.stress_baseline}/5</label>
            <input type="range" min={1} max={5} value={data.stress_baseline} onChange={e => set("stress_baseline", parseInt(e.target.value))} style={{ width: "100%" }} />
          </div>
        </div>
      ),
      valid: () => true,
    },
    {
      title: "Quick heads-up.",
      sub: "A short note on how this app works.",
      render: () => (
        <div className="stack">
          <div className="card-2" style={{ fontSize: 14, lineHeight: 1.55 }}>
            TRENOFIT.AI is an AI coach, not a medical provider. It gives general fitness & wellness guidance based on the info you share.
            It is not a substitute for professional medical advice. If you have a health condition, injury, or concern, please consult a qualified professional.
          </div>
          <label className="row" style={{ gap: 10, alignItems: "flex-start", cursor: "pointer" }}>
            <input type="checkbox" data-testid="ob-consent" checked={data.consent_medical} onChange={e => set("consent_medical", e.target.checked)} style={{ marginTop: 4 }} />
            <span style={{ fontSize: 14 }}>I understand and want to continue.</span>
          </label>
        </div>
      ),
      valid: () => data.consent_medical,
    },
  ];

  const cur = steps[step];

  const next = async () => {
    if (!cur.valid()) { toast.error("Please complete this step to continue."); return; }
    if (step < steps.length - 1) { setStep(step + 1); return; }
    setBusy(true);
    try {
      const { data: res } = await api.put("/profile", { ...data, onboarded: true });
      updateUser(res.user);
      toast.success("Profile saved!");
      nav("/dashboard", { replace: true });
    } catch (e) {
      toast.error("Could not save profile. Please try again.");
    } finally { setBusy(false); }
  };

  return (
    <div className="container fade-in" style={{ paddingTop: 20 }}>
      <Toaster theme="dark" position="top-center" richColors />
      <div className="row" style={{ gap: 6, marginBottom: 20 }}>
        {steps.map((_, i) => (
          <div key={i} style={{ flex: 1, height: 4, borderRadius: 999, background: i <= step ? "var(--primary)" : "rgba(255,255,255,0.08)", transition: "background 0.3s" }} />
        ))}
      </div>
      <div className="dim" style={{ marginBottom: 4 }}>Step {step + 1} of {steps.length}</div>
      <h2 className="h1" style={{ marginBottom: 6 }}>{cur.title}</h2>
      <div className="muted" style={{ marginBottom: 20 }}>{cur.sub}</div>

      {cur.render()}

      <div className="row-between" style={{ marginTop: 28 }}>
        <button className="btn btn-ghost" onClick={() => step > 0 && setStep(step - 1)} disabled={step === 0} data-testid="ob-back">
          <ChevronLeft size={18} /> Back
        </button>
        <button className="btn" onClick={next} disabled={busy} data-testid="ob-next">
          {step === steps.length - 1 ? <><Check size={18} /> Finish</> : <>Next <ChevronRight size={18} /></>}
        </button>
      </div>
    </div>
  );
}
