import React, { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import api from "@/lib/api";
import { useAuth } from "@/lib/auth";
import Ring from "@/components/Ring";
import { Toaster, toast } from "sonner";
import { Droplet, Utensils, Dumbbell, Moon, MessageCircle, Sparkles, ChevronDown, ChevronUp, Flame, HeartPulse, RefreshCw, AlertTriangle, Camera, BarChart3, Users, Crown } from "lucide-react";

function greetingForNow(name) {
  const h = new Date().getHours();
  const g = h < 5 ? "Rest well" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : h < 21 ? "Good evening" : "Late night";
  return `${g}, ${name || "there"}👋`;
}

export default function Dashboard() {
  const { user } = useAuth();
  const [metrics, setMetrics] = useState(null);
  const [decision, setDecision] = useState(null);
  const [loadingM, setLoadingM] = useState(true);
  const [loadingD, setLoadingD] = useState(true);
  const [errorM, setErrorM] = useState(false);
  const [errorD, setErrorD] = useState(false);
  const [showWhy, setShowWhy] = useState(false);

  const load = useCallback(async () => {
    setLoadingM(true); setErrorM(false);
    try {
      const { data } = await api.get("/metrics/today");
      setMetrics(data);
    } catch (e) { setErrorM(true); }
    finally { setLoadingM(false); }
    setLoadingD(true); setErrorD(false);
    try {
      const { data } = await api.post("/ai/daily-decision");
      setDecision(data);
    } catch (e) { setErrorD(true); }
    finally { setLoadingD(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const regen = async () => {
    setLoadingD(true); setErrorD(false);
    try {
      const { data } = await api.post("/ai/daily-decision?force=true");
      setDecision(data);
      toast.success("Recommendation refreshed");
    } catch (e) { setErrorD(true); toast.error("Could not refresh"); }
    finally { setLoadingD(false); }
  };

  const quickWater = async (ml) => {
    try {
      await api.post("/logs/water", { ml });
      const { data } = await api.get("/metrics/today");
      setMetrics(data);
      toast.success(`+${ml}ml water`);
    } catch { toast.error("Failed to log water"); }
  };

  const t = metrics?.targets;
  const tot = metrics?.totals;
  const rec = metrics?.recovery;

  const stateColor = rec?.state === "green" ? "var(--success)" : rec?.state === "amber" ? "var(--warning)" : "var(--alert)";
  const modeLabels = {
    train: { l: "Train as planned", c: "var(--success)" },
    train_light: { l: "Train lighter", c: "var(--warning)" },
    active_recovery: { l: "Active recovery", c: "var(--warning)" },
    rest: { l: "Full rest", c: "var(--alert)" },
    deload: { l: "Deload suggested", c: "var(--accent)" },
  };
  const mode = decision?.mode ? (modeLabels[decision.mode] || modeLabels.train) : null;

  return (
    <>
      <Toaster theme="dark" position="top-center" richColors />
      <div className="header">
        <div>
          <div className="dim" style={{ fontSize: 12 }}>{greetingForNow(user?.name?.split(" ")[0])}</div>
          <div className="h2" style={{ marginTop: 2 }}>Today</div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          {metrics?.streak > 0 && (
            <div className="badge badge-coral"><Flame size={12} /> {metrics.streak}</div>
          )}
        </div>
      </div>

      <div className="container stack fade-in">
        {/* Recovery Ring */}
        <div className="card" data-testid="dashboard-recovery">
          <div className="row-between" style={{ marginBottom: 10 }}>
            <div>
              <div className="section-title" style={{ margin: 0 }}>Recovery</div>
              <div className="h2" style={{ marginTop: 4 }}>How you're doing today</div>
            </div>
            <button className="btn btn-sm btn-ghost" onClick={load} aria-label="Refresh" title="Refresh"><RefreshCw size={14} /></button>
          </div>
          {loadingM ? (
            <div className="muted pulse-soft" style={{ padding: 20, textAlign: "center" }}>Calculating...</div>
          ) : errorM ? (
            <div className="stack">
              <div className="row" style={{ color: "var(--alert)" }}><AlertTriangle size={16} /> Couldn't load metrics.</div>
              <button className="btn btn-sm" onClick={load}>Retry</button>
            </div>
          ) : (
            <div className="row" style={{ gap: 16 }}>
              <Ring value={rec.score} size={130} stroke={12} color={stateColor}
                    label={<><span style={{ fontSize: 30, fontWeight: 700 }}>{rec.score}</span></>}>
                <div style={{ textAlign: "center" }}>
                  <div style={{ fontSize: 32, fontWeight: 700 }}>{rec.score}</div>
                  <div className="dim" style={{ fontSize: 11, marginTop: 2 }}>of 100</div>
                </div>
              </Ring>
              <div className="stack" style={{ flex: 1 }}>
                <div className="badge" style={{ background: `${stateColor}22`, color: stateColor, alignSelf: "flex-start" }}>
                  <HeartPulse size={12} /> {rec.state === "green" ? "Recovered" : rec.state === "amber" ? "Watch load" : "Under-recovered"}
                </div>
                {rec.factors.slice(0, 3).map((f, i) => (
                  <div key={i} className="row-between" style={{ fontSize: 13 }}>
                    <span className="muted">{f.factor}</span>
                    <span className="dim">{f.detail}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* AI Daily Decision */}
        <div className="card" style={{ borderColor: "rgba(14,124,102,0.35)" }} data-testid="dashboard-ai-decision">
          <div className="row" style={{ gap: 8, marginBottom: 8 }}>
            <div className="badge badge-teal"><Sparkles size={12} /> AI COACH</div>
            {mode && <div className="badge" style={{ background: `${mode.c}22`, color: mode.c }}>{mode.l}</div>}
          </div>
          {loadingD ? (
            <div className="muted pulse-soft">Thinking about your day...</div>
          ) : errorD ? (
            <div className="stack">
              <div className="row" style={{ color: "var(--alert)" }}><AlertTriangle size={16} /> Couldn't reach AI coach.</div>
              <button className="btn btn-sm" onClick={regen}>Retry</button>
            </div>
          ) : decision ? (
            <>
              <div style={{ fontSize: 18, fontWeight: 600, lineHeight: 1.35, marginBottom: 8 }} data-testid="decision-headline">
                {decision.headline}
              </div>
              {decision.workout_suggestion && (
                <div className="card-2" style={{ marginTop: 8 }}>
                  <div className="dim" style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: 0.08, marginBottom: 4 }}>Today's session</div>
                  <div style={{ fontWeight: 600 }}>{decision.workout_suggestion.focus} · {decision.workout_suggestion.duration_min} min · {decision.workout_suggestion.intensity}</div>
                  <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>{decision.workout_suggestion.notes}</div>
                </div>
              )}
              <button onClick={() => setShowWhy(v => !v)} className="row" data-testid="decision-why" style={{ background: "none", border: "none", color: "var(--primary-light)", padding: "10px 0 0", cursor: "pointer", fontSize: 14, fontWeight: 500 }}>
                {showWhy ? <ChevronUp size={16} /> : <ChevronDown size={16} />} Why this recommendation?
              </button>
              {showWhy && (
                <div className="stack fade-in" style={{ marginTop: 10 }}>
                  <div className="muted" style={{ fontSize: 14 }}>{decision.reasoning}</div>
                  <div className="card-2">
                    <div className="dim" style={{ fontSize: 11, textTransform: "uppercase", marginBottom: 6 }}>Factors</div>
                    {rec?.factors.map((f, i) => (
                      <div key={i} className="row-between" style={{ fontSize: 13, padding: "4px 0" }}>
                        <span>{f.factor}</span>
                        <span className="dim">{f.detail}</span>
                      </div>
                    ))}
                  </div>
                  {decision.nutrition_focus && <div className="card-2"><div className="dim" style={{ fontSize: 11, textTransform: "uppercase" }}>Nutrition</div><div style={{ fontSize: 14, marginTop: 4 }}>{decision.nutrition_focus}</div></div>}
                  {decision.sleep_focus && <div className="card-2"><div className="dim" style={{ fontSize: 11, textTransform: "uppercase" }}>Sleep</div><div style={{ fontSize: 14, marginTop: 4 }}>{decision.sleep_focus}</div></div>}
                  {decision.risks?.length > 0 && (
                    <div className="card-2" style={{ borderColor: "rgba(229,72,77,0.3)" }}>
                      <div className="dim" style={{ fontSize: 11, textTransform: "uppercase", color: "var(--alert)" }}>Watch for</div>
                      {decision.risks.map((r, i) => (<div key={i} style={{ fontSize: 13, marginTop: 4 }}>• {r}</div>))}
                    </div>
                  )}
                  <button onClick={regen} className="btn btn-sm btn-ghost"><RefreshCw size={12} /> Regenerate</button>
                </div>
              )}
            </>
          ) : null}
        </div>

        {/* Rings row */}
        {!loadingM && tot && t && (
          <div className="card">
            <div className="section-title" style={{ margin: "0 0 10px" }}>Today's numbers</div>
            <div className="grid-3">
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                <Ring value={(tot.calories / t.calories) * 100} size={92} stroke={9} color="var(--primary-light)">
                  <div style={{ textAlign: "center" }}>
                    <div style={{ fontSize: 15, fontWeight: 700 }}>{Math.round(tot.calories)}</div>
                    <div className="dim" style={{ fontSize: 10 }}>/ {t.calories}</div>
                  </div>
                </Ring>
                <div className="dim" style={{ fontSize: 11, marginTop: 6 }}>Calories</div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                <Ring value={(metrics.water_ml / t.water_ml) * 100} size={92} stroke={9} color="#4EA6FF">
                  <div style={{ textAlign: "center" }}>
                    <div style={{ fontSize: 15, fontWeight: 700 }}>{metrics.water_ml}</div>
                    <div className="dim" style={{ fontSize: 10 }}>/ {t.water_ml}ml</div>
                  </div>
                </Ring>
                <div className="dim" style={{ fontSize: 11, marginTop: 6 }}>Water</div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                <Ring value={(tot.protein_g / t.protein_g) * 100} size={92} stroke={9} color="var(--accent)">
                  <div style={{ textAlign: "center" }}>
                    <div style={{ fontSize: 15, fontWeight: 700 }}>{Math.round(tot.protein_g)}g</div>
                    <div className="dim" style={{ fontSize: 10 }}>/ {t.protein_g}g</div>
                  </div>
                </Ring>
                <div className="dim" style={{ fontSize: 11, marginTop: 6 }}>Protein</div>
              </div>
            </div>
            <div className="row" style={{ gap: 8, marginTop: 12, justifyContent: "center" }}>
              <button className="chip" onClick={() => quickWater(250)} data-testid="water-250"><Droplet size={13} /> +250ml</button>
              <button className="chip" onClick={() => quickWater(500)} data-testid="water-500"><Droplet size={13} /> +500ml</button>
            </div>
          </div>
        )}

        {/* Sleep summary */}
        {!loadingM && (
          <div className="card row-between" data-testid="dashboard-sleep">
            <div>
              <div className="section-title" style={{ margin: 0 }}>Last night</div>
              <div className="h2" style={{ marginTop: 4 }}>
                {metrics.last_sleep ? `${metrics.last_sleep.hours}h · quality ${metrics.last_sleep.quality}/5` : "Not logged"}
              </div>
              <div className="dim" style={{ marginTop: 2 }}>Target {t?.sleep_hours}h</div>
            </div>
            <Link to="/log/sleep" className="btn btn-sm" data-testid="go-sleep"><Moon size={14} /> Log sleep</Link>
          </div>
        )}

        {/* Quick actions */}
        <div className="section-title">Quick actions</div>
        <div className="grid-2">
          <Link to="/log/meal" className="card" data-testid="quick-meal" style={{ textDecoration: "none", color: "inherit" }}>
            <Utensils size={22} color="var(--primary-light)" />
            <div style={{ fontWeight: 600, marginTop: 8 }}>Log meal</div>
            <div className="dim">Indian foods & more</div>
          </Link>
          <Link to="/log/workout" className="card" data-testid="quick-workout" style={{ textDecoration: "none", color: "inherit" }}>
            <Dumbbell size={22} color="var(--accent)" />
            <div style={{ fontWeight: 600, marginTop: 8 }}>Start workout</div>
            <div className="dim">Sets, reps, timer</div>
          </Link>
          <Link to="/log/recovery" className="card" data-testid="quick-recovery" style={{ textDecoration: "none", color: "inherit" }}>
            <HeartPulse size={22} color="var(--success)" />
            <div style={{ fontWeight: 600, marginTop: 8 }}>Body check-in</div>
            <div className="dim">Soreness, energy, stress</div>
          </Link>
          <Link to="/coach" className="card" data-testid="quick-coach" style={{ textDecoration: "none", color: "inherit" }}>
            <MessageCircle size={22} color="var(--warning)" />
            <div style={{ fontWeight: 600, marginTop: 8 }}>Ask coach</div>
            <div className="dim">Chat with your AI</div>
          </Link>
        </div>

        {/* New features row */}
        <div className="section-title">More</div>
        <div className="grid-2">
          <Link to="/scan" className="card" data-testid="quick-scan" style={{ textDecoration: "none", color: "inherit", borderColor: "rgba(255,122,69,0.35)" }}>
            <div className="row" style={{ gap: 8 }}><Camera size={22} color="var(--accent)" /><div className="badge badge-coral" style={{ fontSize: 10 }}>NEW</div></div>
            <div style={{ fontWeight: 600, marginTop: 8 }}>Photo scan</div>
            <div className="dim">Snap your plate</div>
          </Link>
          <Link to="/analytics" className="card" data-testid="quick-analytics" style={{ textDecoration: "none", color: "inherit" }}>
            <BarChart3 size={22} color="var(--primary-light)" />
            <div style={{ fontWeight: 600, marginTop: 8 }}>Analytics</div>
            <div className="dim">Trends & progress</div>
          </Link>
          <Link to="/social" className="card" data-testid="quick-social" style={{ textDecoration: "none", color: "inherit" }}>
            <Users size={22} color="var(--success)" />
            <div style={{ fontWeight: 600, marginTop: 8 }}>Circle</div>
            <div className="dim">Friends & badges</div>
          </Link>
          <Link to="/premium" className="card" data-testid="quick-premium" style={{ textDecoration: "none", color: "inherit", background: "linear-gradient(135deg, rgba(14,124,102,0.10), rgba(255,122,69,0.08))" }}>
            <Crown size={22} color="var(--accent)" />
            <div style={{ fontWeight: 600, marginTop: 8 }}>Coach+</div>
            <div className="dim">Unlock everything</div>
          </Link>
        </div>
      </div>
    </>
  );
}
