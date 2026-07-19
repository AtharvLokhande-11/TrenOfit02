import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import { Toaster, toast } from "sonner";
import { Link } from "react-router-dom";
import { ArrowLeft, Moon, Save } from "lucide-react";

export default function LogSleep() {
  const [hours, setHours] = useState(7.5);
  const [quality, setQuality] = useState(3);
  const [bedtime, setBedtime] = useState("");
  const [waketime, setWaketime] = useState("");
  const [notes, setNotes] = useState("");
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/logs/sleep?days=14");
      setHistory(data.items);
    } catch { toast.error("Failed to load"); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const save = async () => {
    try {
      await api.post("/logs/sleep", { hours, quality, bedtime, waketime, notes });
      toast.success("Sleep logged");
      setNotes("");
      load();
    } catch { toast.error("Failed"); }
  };

  return (
    <>
      <Toaster theme="dark" position="top-center" richColors />
      <div className="header">
        <Link to="/dashboard" style={{ color: "var(--text)" }} aria-label="Back"><ArrowLeft size={20} /></Link>
        <div className="h2">Sleep</div>
        <div style={{ width: 20 }} />
      </div>
      <div className="container stack fade-in">
        <div className="card stack">
          <div>
            <label className="label">Hours slept: {hours}h</label>
            <input type="range" min={3} max={12} step={0.5} value={hours} onChange={e => setHours(+e.target.value)} data-testid="sleep-hours" style={{ width: "100%" }} />
          </div>
          <div>
            <label className="label">Quality</label>
            <div className="row" style={{ gap: 8 }}>
              {[1, 2, 3, 4, 5].map(n => (
                <button key={n} className={`chip ${quality === n ? "active" : ""}`} onClick={() => setQuality(n)} data-testid={`sleep-quality-${n}`}>{n}</button>
              ))}
            </div>
          </div>
          <div className="grid-2">
            <div><label className="label">Bedtime</label><input className="input" type="time" value={bedtime} onChange={e => setBedtime(e.target.value)} /></div>
            <div><label className="label">Wake time</label><input className="input" type="time" value={waketime} onChange={e => setWaketime(e.target.value)} /></div>
          </div>
          <div><label className="label">Notes</label><input className="input" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Restless? Great sleep? (optional)" /></div>
          <button className="btn btn-block" onClick={save} data-testid="save-sleep"><Save size={16} /> Save</button>
        </div>

        <div className="section-title">History</div>
        {loading ? <div className="muted pulse-soft">Loading...</div> :
         history.length === 0 ? <div className="card" style={{ textAlign: "center", padding: 24 }}><Moon size={28} color="var(--text-mute)" style={{ margin: "0 auto 8px" }} /><div className="muted">No sleep logs yet.</div></div> :
         history.map(s => (
            <div key={s.id} className="card row-between">
              <div>
                <div style={{ fontWeight: 600 }}>{s.hours}h · quality {s.quality}/5</div>
                <div className="dim">{s.date}{s.bedtime ? ` · ${s.bedtime} → ${s.waketime}` : ""}</div>
              </div>
            </div>
         ))
        }
      </div>
    </>
  );
}
