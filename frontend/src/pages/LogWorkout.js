import React, { useEffect, useState, useRef } from "react";
import api from "@/lib/api";
import { Toaster, toast } from "sonner";
import { Link } from "react-router-dom";
import { ArrowLeft, Plus, Trash2, Play, Pause, RotateCcw, Save, Dumbbell } from "lucide-react";

export default function LogWorkout() {
  const [exList, setExList] = useState([]);
  const [name, setName] = useState("Session");
  const [items, setItems] = useState([]); // [{name, sets:[{reps,weight_kg,rpe}]}]
  const [history, setHistory] = useState([]);
  const [loadingHist, setLoadingHist] = useState(true);
  const [effort, setEffort] = useState(7);
  const [notes, setNotes] = useState("");
  // rest timer
  const [restSec, setRestSec] = useState(0);
  const [restLeft, setRestLeft] = useState(0);
  const [running, setRunning] = useState(false);
  const intervalRef = useRef(null);

  const load = async () => {
    try {
      const { data } = await api.get("/exercises");
      setExList(data.items);
    } catch { /* silent */ }
    setLoadingHist(true);
    try {
      const { data } = await api.get("/logs/workout?days=14");
      setHistory(data.items);
    } catch { /* silent */ }
    finally { setLoadingHist(false); }
  };
  useEffect(() => { load(); }, []);

  // restore in-progress workout from localStorage
  useEffect(() => {
    const saved = localStorage.getItem("trenofit_workout_in_progress");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setName(parsed.name || "Session");
        setItems(parsed.items || []);
        setEffort(parsed.effort || 7);
        setNotes(parsed.notes || "");
      } catch {}
    }
  }, []);

  useEffect(() => {
    if (items.length === 0 && !notes) {
      localStorage.removeItem("trenofit_workout_in_progress");
    } else {
      localStorage.setItem("trenofit_workout_in_progress", JSON.stringify({ name, items, effort, notes }));
    }
  }, [name, items, effort, notes]);

  useEffect(() => {
    if (running && restLeft > 0) {
      intervalRef.current = setInterval(() => setRestLeft(l => l - 1), 1000);
    } else if (restLeft === 0 && running) {
      setRunning(false);
      try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch {}
      toast.success("Rest complete!");
    }
    return () => clearInterval(intervalRef.current);
  }, [running, restLeft]);

  const addExercise = (n) => {
    setItems(v => [...v, { name: n, sets: [{ reps: 8, weight_kg: 0, rpe: 7 }] }]);
  };
  const addSet = (i) => {
    setItems(v => v.map((ex, idx) => idx === i ? { ...ex, sets: [...ex.sets, { reps: 8, weight_kg: ex.sets[ex.sets.length - 1]?.weight_kg || 0, rpe: 7 }] } : ex));
  };
  const updSet = (i, j, k, val) => {
    setItems(v => v.map((ex, idx) => idx === i ? { ...ex, sets: ex.sets.map((s, sj) => sj === j ? { ...s, [k]: val } : s) } : ex));
  };
  const rmSet = (i, j) => {
    setItems(v => v.map((ex, idx) => idx === i ? { ...ex, sets: ex.sets.filter((_, sj) => sj !== j) } : ex));
  };
  const rmEx = (i) => setItems(v => v.filter((_, idx) => idx !== i));

  const startTimer = (sec) => { setRestSec(sec); setRestLeft(sec); setRunning(true); };

  const save = async () => {
    if (items.length === 0) { toast.error("Add at least one exercise"); return; }
    try {
      await api.post("/logs/workout", {
        session_name: name || "Session",
        exercises: items.map(ex => ({
          name: ex.name,
          sets: ex.sets.map(s => ({ reps: +s.reps || 0, weight_kg: +s.weight_kg || 0, rpe: +s.rpe || 0 })),
        })),
        perceived_effort: effort,
        notes,
      });
      toast.success("Workout logged");
      setItems([]); setNotes(""); setEffort(7);
      localStorage.removeItem("trenofit_workout_in_progress");
      load();
    } catch { toast.error("Failed to save workout"); }
  };

  const clearInProgress = () => {
    if (window.confirm("Discard current workout?")) {
      setItems([]); setNotes(""); setEffort(7);
      localStorage.removeItem("trenofit_workout_in_progress");
    }
  };

  return (
    <>
      <Toaster theme="dark" position="top-center" richColors />
      <div className="header">
        <Link to="/dashboard" style={{ color: "var(--text)" }} aria-label="Back"><ArrowLeft size={20} /></Link>
        <div className="h2">Workout</div>
        {items.length > 0 ? <button className="btn btn-sm btn-danger-ghost" onClick={clearInProgress}>Clear</button> : <div style={{ width: 40 }} />}
      </div>

      <div className="container stack fade-in">
        <div className="card">
          <label className="label">Session name</label>
          <input className="input" value={name} onChange={e => setName(e.target.value)} data-testid="workout-name" placeholder="e.g. Push Day, Full body" />
        </div>

        {/* Rest timer */}
        <div className="card">
          <div className="row-between">
            <div className="section-title" style={{ margin: 0 }}>Rest timer</div>
            <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 24, fontWeight: 700, color: restLeft > 0 ? "var(--accent)" : "var(--text-dim)" }}>
              {Math.floor(restLeft / 60).toString().padStart(2, "0")}:{(restLeft % 60).toString().padStart(2, "0")}
            </div>
          </div>
          <div className="row" style={{ gap: 8, marginTop: 10, flexWrap: "wrap" }}>
            <button className="chip" onClick={() => startTimer(60)} data-testid="rest-60">60s</button>
            <button className="chip" onClick={() => startTimer(90)} data-testid="rest-90">90s</button>
            <button className="chip" onClick={() => startTimer(120)}>2m</button>
            <button className="chip" onClick={() => startTimer(180)}>3m</button>
            {restLeft > 0 && (
              <>
                <button className="chip" onClick={() => setRunning(r => !r)}>{running ? <><Pause size={12} /> Pause</> : <><Play size={12} /> Resume</>}</button>
                <button className="chip" onClick={() => { setRunning(false); setRestLeft(0); }}><RotateCcw size={12} /> Reset</button>
              </>
            )}
          </div>
        </div>

        {/* Exercises */}
        {items.length === 0 && (
          <div className="card" style={{ textAlign: "center", padding: 24 }}>
            <Dumbbell size={28} color="var(--text-mute)" style={{ margin: "0 auto 8px" }} />
            <div className="muted">No exercises yet.</div>
            <div className="dim">Pick from the library below.</div>
          </div>
        )}
        {items.map((ex, i) => (
          <div key={i} className="card stack">
            <div className="row-between">
              <div style={{ fontWeight: 600 }}>{ex.name}</div>
              <button className="btn btn-sm btn-danger-ghost" onClick={() => rmEx(i)} aria-label="Remove exercise"><Trash2 size={14} /></button>
            </div>
            <div className="row" style={{ fontSize: 12, color: "var(--text-dim)", padding: "0 4px" }}>
              <div style={{ width: 30 }}>Set</div>
              <div style={{ flex: 1 }}>Reps</div>
              <div style={{ flex: 1 }}>Weight (kg)</div>
              <div style={{ flex: 1 }}>RPE</div>
              <div style={{ width: 32 }} />
            </div>
            {ex.sets.map((s, j) => (
              <div key={j} className="row" style={{ gap: 6 }}>
                <div style={{ width: 30, textAlign: "center", color: "var(--text-dim)", fontWeight: 600 }}>{j + 1}</div>
                <input className="input" style={{ flex: 1, padding: "10px" }} type="number" value={s.reps} onChange={e => updSet(i, j, "reps", +e.target.value)} data-testid={`set-reps-${i}-${j}`} />
                <input className="input" style={{ flex: 1, padding: "10px" }} type="number" step="0.5" value={s.weight_kg} onChange={e => updSet(i, j, "weight_kg", +e.target.value)} data-testid={`set-weight-${i}-${j}`} />
                <input className="input" style={{ flex: 1, padding: "10px" }} type="number" step="0.5" min="1" max="10" value={s.rpe} onChange={e => updSet(i, j, "rpe", +e.target.value)} />
                <button className="btn btn-sm btn-danger-ghost" onClick={() => rmSet(i, j)} style={{ width: 32, padding: 0 }} aria-label="Remove set"><Trash2 size={12} /></button>
              </div>
            ))}
            <button className="btn btn-sm btn-ghost" onClick={() => addSet(i)} data-testid={`add-set-${i}`}><Plus size={12} /> Add set</button>
          </div>
        ))}

        {items.length > 0 && (
          <div className="card">
            <label className="label">Perceived effort (1-10): {effort}</label>
            <input type="range" min={1} max={10} value={effort} onChange={e => setEffort(+e.target.value)} style={{ width: "100%" }} />
            <label className="label" style={{ marginTop: 10 }}>Notes</label>
            <input className="input" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Optional" />
            <button className="btn btn-block" onClick={save} style={{ marginTop: 12 }} data-testid="save-workout"><Save size={16} /> Save workout</button>
          </div>
        )}

        {/* Library */}
        <div className="section-title">Exercise library</div>
        <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
          {exList.map(ex => (
            <button key={ex.id} className="chip" onClick={() => addExercise(ex.name)} data-testid={`add-ex-${ex.name}`}>+ {ex.name}</button>
          ))}
        </div>

        {/* History */}
        <div className="section-title">Recent sessions</div>
        {loadingHist ? <div className="muted pulse-soft">Loading...</div> :
          history.length === 0 ? <div className="muted">No sessions yet.</div> :
          history.slice(0, 10).map(w => (
            <div key={w.id} className="card">
              <div className="row-between">
                <div style={{ fontWeight: 600 }}>{w.session_name}</div>
                <div className="dim" style={{ fontSize: 12 }}>{w.date}</div>
              </div>
              <div className="dim" style={{ marginTop: 6, fontSize: 13 }}>
                {w.exercises?.length} exercises • effort {w.perceived_effort}/10
              </div>
            </div>
          ))
        }
      </div>
    </>
  );
}
