import React from "react";
import { Link } from "react-router-dom";
import { Sparkles, HeartPulse, Brain, Utensils } from "lucide-react";

export default function Landing() {
  return (
    <div className="container fade-in" style={{ paddingTop: 40 }}>
      <div style={{ textAlign: "center", padding: "20px 0 30px" }}>
        <div className="badge badge-teal" style={{ marginBottom: 18 }}>
          <Sparkles size={12} /> AI FITNESS BRAIN
        </div>
        <h1 className="h1 brand-gradient" style={{ fontSize: 40, lineHeight: 1.1, margin: "0 0 14px" }}>
          TRENOFIT.AI
        </h1>
        <p className="muted" style={{ fontSize: 16, lineHeight: 1.5, maxWidth: 340, margin: "0 auto" }}>
          Your personal AI coach who remembers you. India-first nutrition. One question every day: what should you do today?
        </p>
      </div>

      <div className="stack" style={{ marginTop: 24 }}>
        <div className="card row" style={{ gap: 14 }}>
          <div style={{ background: "rgba(14,124,102,0.16)", padding: 10, borderRadius: 12, color: "var(--primary-light)" }}>
            <Brain size={22} />
          </div>
          <div>
            <div style={{ fontWeight: 600 }}>AI Daily Decision</div>
            <div className="dim">Train, rest, or recover — explained with your data.</div>
          </div>
        </div>
        <div className="card row" style={{ gap: 14 }}>
          <div style={{ background: "rgba(255,122,69,0.14)", padding: 10, borderRadius: 12, color: "var(--accent)" }}>
            <HeartPulse size={22} />
          </div>
          <div>
            <div style={{ fontWeight: 600 }}>Recovery-Aware</div>
            <div className="dim">Adjusts to your sleep, soreness, and stress.</div>
          </div>
        </div>
        <div className="card row" style={{ gap: 14 }}>
          <div style={{ background: "rgba(52,199,123,0.12)", padding: 10, borderRadius: 12, color: "var(--success)" }}>
            <Utensils size={22} />
          </div>
          <div>
            <div style={{ fontWeight: 600 }}>India-first Nutrition</div>
            <div className="dim">Roti, dal, sabzi, thali portions — built in.</div>
          </div>
        </div>
      </div>

      <div style={{ marginTop: 30 }}>
        <Link to="/auth" className="btn btn-block" data-testid="landing-get-started">Get started — free</Link>
        <div className="dim" style={{ textAlign: "center", marginTop: 12 }}>
          Not medical advice. For general fitness & wellness only.
        </div>
      </div>
    </div>
  );
}
