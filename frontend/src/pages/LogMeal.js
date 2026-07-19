import React, { useEffect, useState, useCallback } from "react";
import api from "@/lib/api";
import { Toaster, toast } from "sonner";
import { Link } from "react-router-dom";
import { ArrowLeft, Plus, Search, Trash2, Utensils } from "lucide-react";

const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack"];

export default function LogMeal() {
  const [q, setQ] = useState("");
  const [items, setItems] = useState([]);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [today, setToday] = useState([]);
  const [loadingToday, setLoadingToday] = useState(true);
  const [mealType, setMealType] = useState("lunch");
  const [selected, setSelected] = useState(null);
  const [portionMult, setPortionMult] = useState(1);
  const [showManual, setShowManual] = useState(false);
  const [manual, setManual] = useState({ name: "", calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 });

  const load = useCallback(async () => {
    setLoadingToday(true);
    try {
      const { data } = await api.get("/logs/meal?days=1");
      setToday(data.items);
    } catch { toast.error("Failed to load meals"); }
    finally { setLoadingToday(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoadingSearch(true);
      try {
        const { data } = await api.get(`/foods/search?q=${encodeURIComponent(q)}&limit=25`);
        setItems(data.items);
      } catch { /* ignore */ }
      finally { setLoadingSearch(false); }
    }, 250);
    return () => clearTimeout(timer);
  }, [q]);

  const logSelected = async () => {
    if (!selected) return;
    const m = portionMult || 1;
    try {
      await api.post("/logs/meal", {
        name: selected.name + (m !== 1 ? ` (×${m})` : ""),
        calories: Math.round(selected.calories * m),
        protein_g: +(selected.protein_g * m).toFixed(1),
        carbs_g: +(selected.carbs_g * m).toFixed(1),
        fat_g: +(selected.fat_g * m).toFixed(1),
        fiber_g: +(selected.fiber_g * m).toFixed(1),
        portion: selected.portion + (m !== 1 ? ` × ${m}` : ""),
        meal_type: mealType,
      });
      toast.success("Meal logged");
      setSelected(null); setPortionMult(1); setQ("");
      load();
    } catch { toast.error("Failed to log meal"); }
  };

  const logManual = async () => {
    if (!manual.name || !manual.calories) { toast.error("Name and calories required"); return; }
    try {
      await api.post("/logs/meal", { ...manual, meal_type: mealType, portion: "custom" });
      toast.success("Meal logged");
      setManual({ name: "", calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 });
      setShowManual(false);
      load();
    } catch { toast.error("Failed to log meal"); }
  };

  const del = async (id) => {
    if (!window.confirm("Delete this meal?")) return;
    try {
      await api.delete(`/logs/meal/${id}`);
      toast.success("Deleted");
      load();
    } catch { toast.error("Failed to delete"); }
  };

  const totals = today.reduce((a, m) => ({
    calories: a.calories + (m.calories || 0),
    protein_g: a.protein_g + (m.protein_g || 0),
    carbs_g: a.carbs_g + (m.carbs_g || 0),
    fat_g: a.fat_g + (m.fat_g || 0),
  }), { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 });

  return (
    <>
      <Toaster theme="dark" position="top-center" richColors />
      <div className="header">
        <Link to="/dashboard" style={{ color: "var(--text)" }} aria-label="Back"><ArrowLeft size={20} /></Link>
        <div className="h2">Log meal</div>
        <div style={{ width: 20 }} />
      </div>

      <div className="container stack fade-in">
        {/* Today totals */}
        <div className="card">
          <div className="section-title" style={{ margin: 0 }}>Today so far</div>
          <div className="row-between" style={{ marginTop: 8 }}>
            <div><div className="h1">{Math.round(totals.calories)}</div><div className="dim">kcal</div></div>
            <div className="grid-3" style={{ flex: 1, marginLeft: 12 }}>
              <div style={{ textAlign: "center" }}><div style={{ fontWeight: 600 }}>{Math.round(totals.protein_g)}g</div><div className="dim" style={{ fontSize: 11 }}>Protein</div></div>
              <div style={{ textAlign: "center" }}><div style={{ fontWeight: 600 }}>{Math.round(totals.carbs_g)}g</div><div className="dim" style={{ fontSize: 11 }}>Carbs</div></div>
              <div style={{ textAlign: "center" }}><div style={{ fontWeight: 600 }}>{Math.round(totals.fat_g)}g</div><div className="dim" style={{ fontSize: 11 }}>Fat</div></div>
            </div>
          </div>
        </div>

        {/* Meal type chips */}
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          {MEAL_TYPES.map(t => (
            <button key={t} className={`chip ${mealType === t ? "active" : ""}`} onClick={() => setMealType(t)} data-testid={`meal-type-${t}`}>{t}</button>
          ))}
        </div>

        {/* Search */}
        <div className="card">
          <div className="row" style={{ gap: 8 }}>
            <Search size={18} color="var(--text-dim)" />
            <input className="input" placeholder="Search: roti, dal, paneer, chicken..." value={q} onChange={e => setQ(e.target.value)} data-testid="meal-search" style={{ background: "transparent", border: "none", padding: 0 }} />
          </div>
        </div>

        <div className="stack">
          {loadingSearch && <div className="muted pulse-soft">Searching...</div>}
          {!loadingSearch && items.length === 0 && q && <div className="muted">No matches. Try another term or use "Add custom" below.</div>}
          {items.map(f => (
            <button key={f.id} className="card row-between" data-testid={`food-${f.name}`} onClick={() => { setSelected(f); setPortionMult(1); }} style={{ cursor: "pointer", textAlign: "left" }}>
              <div>
                <div style={{ fontWeight: 600 }}>{f.name}</div>
                <div className="dim">{f.portion} • {Math.round(f.calories)} kcal · P{Math.round(f.protein_g)} C{Math.round(f.carbs_g)} F{Math.round(f.fat_g)}</div>
              </div>
              <Plus size={18} color="var(--primary-light)" />
            </button>
          ))}
        </div>

        <button className="btn btn-ghost" onClick={() => setShowManual(v => !v)} data-testid="toggle-manual">{showManual ? "Hide" : "Add custom food"}</button>
        {showManual && (
          <div className="card stack">
            <div>
              <label className="label">Name</label>
              <input className="input" value={manual.name} onChange={e => setManual({ ...manual, name: e.target.value })} data-testid="manual-name" />
            </div>
            <div className="grid-2">
              <div><label className="label">Calories</label><input className="input" type="number" value={manual.calories} onChange={e => setManual({ ...manual, calories: +e.target.value })} data-testid="manual-cal" /></div>
              <div><label className="label">Protein (g)</label><input className="input" type="number" value={manual.protein_g} onChange={e => setManual({ ...manual, protein_g: +e.target.value })} /></div>
              <div><label className="label">Carbs (g)</label><input className="input" type="number" value={manual.carbs_g} onChange={e => setManual({ ...manual, carbs_g: +e.target.value })} /></div>
              <div><label className="label">Fat (g)</label><input className="input" type="number" value={manual.fat_g} onChange={e => setManual({ ...manual, fat_g: +e.target.value })} /></div>
            </div>
            <button className="btn" onClick={logManual}>Log custom meal</button>
          </div>
        )}

        {/* Today's meals list */}
        <div className="section-title">Today's meals</div>
        {loadingToday ? (
          <div className="muted pulse-soft">Loading...</div>
        ) : today.length === 0 ? (
          <div className="card" style={{ textAlign: "center", padding: 24 }}>
            <Utensils size={28} color="var(--text-mute)" style={{ margin: "0 auto 8px" }} />
            <div className="muted">No meals logged yet.</div>
            <div className="dim">Search above to start.</div>
          </div>
        ) : (
          today.map(m => (
            <div key={m.id} className="card row-between" data-testid={`meal-entry-${m.id}`}>
              <div>
                <div style={{ fontWeight: 600 }}>{m.name}</div>
                <div className="dim">{m.meal_type} • {Math.round(m.calories)} kcal · P{Math.round(m.protein_g)} C{Math.round(m.carbs_g)} F{Math.round(m.fat_g)}</div>
              </div>
              <button onClick={() => del(m.id)} className="btn btn-sm btn-danger-ghost" aria-label="Delete"><Trash2 size={14} /></button>
            </div>
          ))
        )}
      </div>

      {/* Portion sheet */}
      {selected && (
        <div onClick={() => setSelected(null)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", zIndex: 100, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: "var(--card)", width: "100%", maxWidth: 480, borderRadius: "20px 20px 0 0", padding: 20 }} className="stack">
            <div className="h2">{selected.name}</div>
            <div className="dim">{selected.portion}</div>
            <div>
              <label className="label">Portions: {portionMult}×</label>
              <input type="range" min={0.25} max={4} step={0.25} value={portionMult} onChange={e => setPortionMult(parseFloat(e.target.value))} style={{ width: "100%" }} />
            </div>
            <div className="grid-2">
              <div className="card-2"><div className="dim" style={{ fontSize: 11 }}>Calories</div><div style={{ fontWeight: 700 }}>{Math.round(selected.calories * portionMult)} kcal</div></div>
              <div className="card-2"><div className="dim" style={{ fontSize: 11 }}>Protein</div><div style={{ fontWeight: 700 }}>{(selected.protein_g * portionMult).toFixed(1)}g</div></div>
              <div className="card-2"><div className="dim" style={{ fontSize: 11 }}>Carbs</div><div style={{ fontWeight: 700 }}>{(selected.carbs_g * portionMult).toFixed(1)}g</div></div>
              <div className="card-2"><div className="dim" style={{ fontSize: 11 }}>Fat</div><div style={{ fontWeight: 700 }}>{(selected.fat_g * portionMult).toFixed(1)}g</div></div>
            </div>
            <button className="btn btn-block" onClick={logSelected} data-testid="log-selected-meal">Log to {mealType}</button>
            <button className="btn btn-ghost btn-block" onClick={() => setSelected(null)}>Cancel</button>
          </div>
        </div>
      )}
    </>
  );
}
