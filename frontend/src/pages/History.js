import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

export default function History() {
  const [meals, setMeals] = useState([]);
  const [workouts, setWorkouts] = useState([]);
  const [sleep, setSleep] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [m, w, s] = await Promise.all([
          api.get("/logs/meal?days=14"),
          api.get("/logs/workout?days=30"),
          api.get("/logs/sleep?days=30"),
        ]);
        setMeals(m.data.items); setWorkouts(w.data.items); setSleep(s.data.items);
      } catch {}
      finally { setLoading(false); }
    })();
  }, []);

  return (
    <>
      <div className="header">
        <Link to="/dashboard" style={{ color: "var(--text)" }} aria-label="Back"><ArrowLeft size={20} /></Link>
        <div className="h2">History</div>
        <div style={{ width: 20 }} />
      </div>
      <div className="container stack fade-in">
        {loading && <div className="muted pulse-soft">Loading...</div>}
        {!loading && (
          <>
            <div className="section-title">Workouts ({workouts.length})</div>
            {workouts.length === 0 ? <div className="muted">Nothing yet.</div> : workouts.slice(0, 20).map(w => (
              <div key={w.id} className="card"><div className="row-between"><div style={{ fontWeight: 600 }}>{w.session_name}</div><div className="dim">{w.date}</div></div><div className="dim" style={{ fontSize: 13, marginTop: 4 }}>{w.exercises?.length} exercises</div></div>
            ))}
            <div className="section-title">Sleep ({sleep.length})</div>
            {sleep.length === 0 ? <div className="muted">Nothing yet.</div> : sleep.slice(0, 14).map(s => (
              <div key={s.id} className="card row-between"><div>{s.hours}h • Q{s.quality}/5</div><div className="dim">{s.date}</div></div>
            ))}
            <div className="section-title">Meals ({meals.length})</div>
            {meals.length === 0 ? <div className="muted">Nothing yet.</div> : meals.slice(0, 30).map(m => (
              <div key={m.id} className="card row-between"><div><div style={{ fontWeight: 600 }}>{m.name}</div><div className="dim">{m.meal_type} • {m.date}</div></div><div style={{ fontWeight: 600 }}>{Math.round(m.calories)} kcal</div></div>
            ))}
          </>
        )}
      </div>
    </>
  );
}
