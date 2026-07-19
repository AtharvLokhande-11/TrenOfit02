import React from "react";
import { Link } from "react-router-dom";
import { XCircle } from "lucide-react";

export default function PaymentCancel() {
  return (
    <div className="container fade-in" style={{ paddingTop: 60, textAlign: "center" }}>
      <XCircle size={56} color="var(--warning)" style={{ margin: "0 auto 16px" }} />
      <div className="h2">Payment cancelled</div>
      <div className="muted" style={{ marginTop: 8 }}>No worries — no charge was made.</div>
      <div className="stack" style={{ marginTop: 30 }}>
        <Link to="/premium" className="btn btn-block">Back to plans</Link>
        <Link to="/dashboard" className="btn btn-ghost btn-block">Continue on free plan</Link>
      </div>
    </div>
  );
}
