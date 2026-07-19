import React, { useRef, useState } from "react";
import api from "@/lib/api";
import { Toaster, toast } from "sonner";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Camera, Sparkles, Save, Upload, Trash2, Plus } from "lucide-react";

const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack"];

export default function PhotoScan() {
  const [preview, setPreview] = useState(null);
  const [base64, setBase64] = useState(null);
  const [hint, setHint] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [mealType, setMealType] = useState("lunch");
  const fileRef = useRef(null);
  const nav = useNavigate();

  const handleFile = (f) => {
    if (!f) return;
    if (f.size > 8 * 1024 * 1024) { toast.error("Image too large (max 8MB)"); return; }
    const reader = new FileReader();
    reader.onload = (e) => {
      setPreview(e.target.result);
      setBase64(e.target.result.split(",")[1]);
      setResult(null);
    };
    reader.readAsDataURL(f);
  };

  const scan = async () => {
    if (!base64) { toast.error("Add a photo first"); return; }
    setBusy(true);
    try {
      const { data } = await api.post("/vision/food-scan", { image_base64: base64, hint: hint || undefined });
      setResult(data);
      if (data.source === "fallback") toast.warning("Used estimate - please edit values");
      else toast.success(`Identified ${data.items?.length || 0} item(s)`);
    } catch (e) { toast.error("Scan failed. Try again."); }
    finally { setBusy(false); }
  };

  const updItem = (i, k, v) => {
    setResult(r => ({ ...r, items: r.items.map((it, idx) => idx === i ? { ...it, [k]: v } : it) }));
  };
  const rmItem = (i) => setResult(r => ({ ...r, items: r.items.filter((_, idx) => idx !== i) }));
  const addItem = () => setResult(r => ({ ...r, items: [...(r?.items || []), { name: "", grams: 100, calories: 100, protein_g: 5, carbs_g: 10, fat_g: 3, fiber_g: 1, portion: "custom" }] }));

  const logAll = async () => {
    if (!result?.items?.length) return;
    setBusy(true);
    try {
      for (const it of result.items) {
        await api.post("/logs/meal", {
          name: it.name || "Item",
          calories: +it.calories || 0,
          protein_g: +it.protein_g || 0,
          carbs_g: +it.carbs_g || 0,
          fat_g: +it.fat_g || 0,
          fiber_g: +it.fiber_g || 0,
          portion: it.portion || (it.grams ? `${it.grams}g` : ""),
          meal_type: mealType,
        });
      }
      toast.success("All items logged");
      setTimeout(() => nav("/log/meal"), 500);
    } catch { toast.error("Failed to log"); }
    finally { setBusy(false); }
  };

  const total = result?.items?.reduce((a, i) => a + (+i.calories || 0), 0) || 0;

  return (
    <>
      <Toaster theme="dark" position="top-center" richColors />
      <div className="header">
        <Link to="/dashboard" style={{ color: "var(--text)" }} aria-label="Back"><ArrowLeft size={20} /></Link>
        <div className="row" style={{ gap: 8 }}><Sparkles size={16} color="var(--accent)" /><div className="h2">Photo scan</div></div>
        <div style={{ width: 20 }} />
      </div>

      <div className="container stack fade-in">
        {!preview ? (
          <div className="card" style={{ textAlign: "center", padding: 30 }}>
            <Camera size={40} color="var(--primary-light)" style={{ margin: "0 auto 12px" }} />
            <div className="h2">Snap your plate</div>
            <div className="dim" style={{ marginTop: 6 }}>AI identifies foods & estimates macros. Edit anything before logging.</div>
            <input ref={fileRef} type="file" accept="image/*" capture="environment" onChange={e => handleFile(e.target.files[0])} style={{ display: "none" }} data-testid="photo-input" />
            <button className="btn btn-block" onClick={() => fileRef.current?.click()} style={{ marginTop: 20 }} data-testid="take-photo"><Camera size={16} /> Take photo</button>
            <button className="btn btn-ghost btn-block" onClick={() => fileRef.current?.click()} style={{ marginTop: 10 }} data-testid="upload-photo"><Upload size={16} /> Upload from device</button>
          </div>
        ) : (
          <>
            <div className="card">
              <img src={preview} alt="Meal" style={{ width: "100%", borderRadius: 12, maxHeight: 320, objectFit: "cover" }} />
              <div className="row" style={{ gap: 8, marginTop: 10 }}>
                <button className="btn btn-sm btn-ghost" onClick={() => { setPreview(null); setBase64(null); setResult(null); }}>Retake</button>
                <div style={{ flex: 1 }} />
                {!result && <button className="btn btn-sm" onClick={scan} disabled={busy} data-testid="scan-btn"><Sparkles size={14} /> {busy ? "Analyzing..." : "Analyze with AI"}</button>}
              </div>
              {!result && (
                <input className="input" placeholder="Optional hint: '2 rotis + dal' etc." value={hint} onChange={e => setHint(e.target.value)} style={{ marginTop: 10 }} />
              )}
            </div>

            {busy && !result && <div className="muted pulse-soft" style={{ textAlign: "center", padding: 20 }}>Analyzing food items... this can take a few seconds</div>}

            {result && (
              <>
                <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                  {MEAL_TYPES.map(t => (
                    <button key={t} className={`chip ${mealType === t ? "active" : ""}`} onClick={() => setMealType(t)}>{t}</button>
                  ))}
                </div>
                <div className="card row-between">
                  <div><div className="dim" style={{ fontSize: 11, textTransform: "uppercase" }}>Total</div><div className="h2">{Math.round(total)} kcal</div></div>
                  <div className="dim" style={{ fontSize: 12, textAlign: "right", maxWidth: 180 }}>{result.note}</div>
                </div>
                {result.items?.map((it, i) => (
                  <div key={i} className="card stack">
                    <div className="row-between">
                      <input className="input" value={it.name} onChange={e => updItem(i, "name", e.target.value)} style={{ fontWeight: 600 }} data-testid={`scan-item-name-${i}`} />
                      <button className="btn btn-sm btn-danger-ghost" onClick={() => rmItem(i)} aria-label="Remove"><Trash2 size={12} /></button>
                    </div>
                    <div className="grid-2">
                      <div><label className="label">Grams</label><input className="input" type="number" value={it.grams || 0} onChange={e => updItem(i, "grams", +e.target.value)} /></div>
                      <div><label className="label">Calories</label><input className="input" type="number" value={it.calories || 0} onChange={e => updItem(i, "calories", +e.target.value)} data-testid={`scan-cal-${i}`} /></div>
                      <div><label className="label">Protein (g)</label><input className="input" type="number" step="0.1" value={it.protein_g || 0} onChange={e => updItem(i, "protein_g", +e.target.value)} /></div>
                      <div><label className="label">Carbs (g)</label><input className="input" type="number" step="0.1" value={it.carbs_g || 0} onChange={e => updItem(i, "carbs_g", +e.target.value)} /></div>
                      <div><label className="label">Fat (g)</label><input className="input" type="number" step="0.1" value={it.fat_g || 0} onChange={e => updItem(i, "fat_g", +e.target.value)} /></div>
                      <div><label className="label">Confidence</label><div className="progress" style={{ marginTop: 12 }}><div style={{ width: `${Math.round((it.confidence || 0.5) * 100)}%` }} /></div></div>
                    </div>
                  </div>
                ))}
                <button className="btn btn-ghost btn-block" onClick={addItem}><Plus size={14} /> Add item</button>
                <button className="btn btn-block" onClick={logAll} disabled={busy || !result.items?.length} data-testid="log-all-scan"><Save size={16} /> Log all to {mealType}</button>
              </>
            )}
          </>
        )}
      </div>
    </>
  );
}
