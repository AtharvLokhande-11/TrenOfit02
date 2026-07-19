import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import { Link } from "react-router-dom";
import { ArrowLeft, TrendingUp, BarChart3, Activity, Utensils } from "lucide-react";
import { ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";

export default function Analytics() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(false);

  const load = async () => {
    setLoading(true); setErr(false);
    try {
      const { data } = await api.get("/analytics/summary?days=30");
      setData(data);
    } catch { setErr(true); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const axis = { stroke: "var(--text-mute)", fontSize: 10 };

  return (
    <>
      <div className="header">
        <Link to="/dashboard" style={{ color: "var(--text)" }} aria-label="Back"><ArrowLeft size={20} /></Link>
        <div className="h2">Analytics</div>
        <div style={{ width: 20 }} />
      </div>
      <div className="container stack fade-in">
        {loading && <div className="muted pulse-soft">Loading...</div>}
        {err && <div className="stack"><div className="muted" style={{ color: "var(--alert)" }}>Couldn't load analytics.</div><button className="btn btn-sm" onClick={load}>Retry</button></div>}
        {data && (
          <>
            <div className="grid-3">
              <div className="card-2" style={{ textAlign: "center" }}><div style={{ fontWeight: 700, fontSize: 22 }}>{data.totals?.workouts || 0}</div><div className="dim" style={{ fontSize: 11 }}>workouts</div></div>
              <div className="card-2" style={{ textAlign: "center" }}><div style={{ fontWeight: 700, fontSize: 22 }}>{data.totals?.meals || 0}</div><div className="dim" style={{ fontSize: 11 }}>meals</div></div>
              <div className="card-2" style={{ textAlign: "center" }}><div style={{ fontWeight: 700, fontSize: 22 }}>{data.totals?.sleep_logs || 0}</div><div className="dim" style={{ fontSize: 11 }}>sleep</div></div>
            </div>

            <div className="card">
              <div className="row" style={{ gap: 8, marginBottom: 8 }}><BarChart3 size={16} color="var(--primary-light)" /><div style={{ fontWeight: 600 }}>Weekly workouts (last 8 weeks)</div></div>
              <div style={{ height: 160 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.weekly_workouts}>
                    <CartesianGrid stroke="rgba(255,255,255,0.04)" vertical={false} />
                    <XAxis dataKey="week" tick={axis} tickFormatter={(v) => v.slice(5)} />
                    <YAxis tick={axis} allowDecimals={false} />
                    <Tooltip contentStyle={{ background: "var(--card-2)", border: "1px solid var(--border-strong)", borderRadius: 8, color: "var(--text)" }} />
                    <Bar dataKey="workouts" fill="var(--primary-light)" radius={[4,4,0,0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card">
              <div className="row" style={{ gap: 8, marginBottom: 8 }}><TrendingUp size={16} color="var(--accent)" /><div style={{ fontWeight: 600 }}>Weight trend</div></div>
              {data.weight_trend?.length ? (
                <div style={{ height: 160 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.weight_trend}>
                      <CartesianGrid stroke="rgba(255,255,255,0.04)" vertical={false} />
                      <XAxis dataKey="date" tick={axis} tickFormatter={(v) => v?.slice(5)} />
                      <YAxis domain={["auto","auto"]} tick={axis} />
                      <Tooltip contentStyle={{ background: "var(--card-2)", border: "1px solid var(--border-strong)", borderRadius: 8, color: "var(--text)" }} />
                      <Line type="monotone" dataKey="weight_kg" stroke="var(--accent)" strokeWidth={2} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : <div className="muted">Log your weight to see trends.</div>}
            </div>

            <div className="card">
              <div className="row" style={{ gap: 8, marginBottom: 8 }}><Activity size={16} color="var(--success)" /><div style={{ fontWeight: 600 }}>Recovery trend</div></div>
              {data.recovery_trend?.length ? (
                <div style={{ height: 160 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.recovery_trend}>
                      <CartesianGrid stroke="rgba(255,255,255,0.04)" vertical={false} />
                      <XAxis dataKey="date" tick={axis} tickFormatter={(v) => v?.slice(5)} />
                      <YAxis domain={[0,100]} tick={axis} />
                      <Tooltip contentStyle={{ background: "var(--card-2)", border: "1px solid var(--border-strong)", borderRadius: 8, color: "var(--text)" }} />
                      <Line type="monotone" dataKey="score" stroke="var(--success)" strokeWidth={2} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : <div className="muted">Do daily check-ins to build a trend.</div>}
            </div>

            <div className="card">
              <div className="row" style={{ gap: 8, marginBottom: 8 }}><Utensils size={16} color="var(--primary-light)" /><div style={{ fontWeight: 600 }}>Nutrition (14-day avg vs target)</div></div>
              <div className="stack">
                {[
                  { l: "Calories", a: data.macros_avg?.calories, t: data.targets?.calories, u: "kcal" },
                  { l: "Protein", a: data.macros_avg?.protein_g, t: data.targets?.protein_g, u: "g" },
                  { l: "Carbs", a: data.macros_avg?.carbs_g, t: data.targets?.carbs_g, u: "g" },
                  { l: "Fat", a: data.macros_avg?.fat_g, t: data.targets?.fat_g, u: "g" },
                ].map(row => (
                  <div key={row.l}>
                    <div className="row-between" style={{ fontSize: 13 }}>
                      <span>{row.l}</span>
                      <span className="dim">{Math.round(row.a || 0)} / {row.t}{row.u}</span>
                    </div>
                    <div className="progress" style={{ marginTop: 4 }}><div style={{ width: `${Math.min(100, (row.a || 0) / (row.t || 1) * 100)}%` }} /></div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
