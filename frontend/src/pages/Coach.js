import React, { useEffect, useRef, useState } from "react";
import api from "@/lib/api";
import { Toaster, toast } from "sonner";
import { Send, Sparkles, ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";

const SUGGESTED = [
  "I'm sore, what should I do today?",
  "I only have 15 minutes. Give me a session.",
  "What should I eat for lunch — veg?",
  "I feel tired — rest or train?",
];

export default function Coach() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [threadId, setThreadId] = useState(null);
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    // greet
    setMessages([{ role: "assistant", content: "Hey! I'm your AI coach. I can see your recent logs and can help with training, food, sleep, and recovery. What's on your mind today?" }]);
  }, []);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, busy]);

  const send = async (text) => {
    const msg = (text ?? input).trim();
    if (!msg || busy) return;
    setInput("");
    setMessages(m => [...m, { role: "user", content: msg }]);
    setBusy(true);
    try {
      const { data } = await api.post("/ai/chat", { message: msg, thread_id: threadId });
      setThreadId(data.thread_id);
      setMessages(m => [...m, { role: "assistant", content: data.reply }]);
    } catch (e) {
      toast.error("Couldn't reach the coach. Try again.");
      setMessages(m => [...m, { role: "assistant", content: "Sorry, I'm having trouble right now. Try again in a moment." }]);
    } finally { setBusy(false); }
  };

  return (
    <>
      <Toaster theme="dark" position="top-center" richColors />
      <div className="header">
        <Link to="/dashboard" style={{ color: "var(--text)" }} aria-label="Back"><ArrowLeft size={20} /></Link>
        <div className="row" style={{ gap: 8 }}>
          <Sparkles size={16} color="var(--primary-light)" />
          <div className="h2">Coach</div>
        </div>
        <div style={{ width: 20 }} />
      </div>

      <div ref={scrollRef} style={{ padding: 16, paddingBottom: 24, minHeight: "calc(100dvh - 220px)", overflowY: "auto" }}>
        <div className="stack" data-testid="chat-messages">
          {messages.map((m, i) => (
            <div key={i} className={m.role === "user" ? "chat-bubble-user" : "chat-bubble-ai"}>{m.content}</div>
          ))}
          {busy && <div className="chat-bubble-ai pulse-soft">Coach is thinking...</div>}
        </div>

        {messages.length <= 1 && !busy && (
          <div className="stack" style={{ marginTop: 20 }}>
            <div className="section-title">Try asking</div>
            {SUGGESTED.map((s, i) => (
              <button key={i} className="card-2" style={{ textAlign: "left", cursor: "pointer" }} onClick={() => send(s)} data-testid={`suggest-${i}`}>{s}</button>
            ))}
          </div>
        )}
      </div>

      <div style={{ position: "fixed", bottom: 72, left: "50%", transform: "translateX(-50%)", width: "100%", maxWidth: 480, padding: 12, background: "linear-gradient(to top, var(--bg) 60%, transparent)" }}>
        <form onSubmit={(e) => { e.preventDefault(); send(); }} className="row" style={{ gap: 8 }}>
          <input className="input" data-testid="chat-input" placeholder="Ask your coach..." value={input} onChange={e => setInput(e.target.value)} />
          <button type="submit" className="btn" data-testid="chat-send" disabled={busy || !input.trim()} style={{ padding: "0 14px" }}>
            <Send size={18} />
          </button>
        </form>
      </div>
    </>
  );
}
