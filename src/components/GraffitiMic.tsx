import { useEffect, useRef, useState } from "react";
import { Mic, X, Send, Loader2, MessageCircle } from "lucide-react";
import { useVocalState } from "@/lib/vocalRecorder";
import { RecorderPanel } from "@/components/RecorderPanel";
import { supabase } from "@/integrations/supabase/client";

type Msg = { role: "user" | "assistant"; content: string };

const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/mentor-chat`;

const MIC_POS_KEY = "lm_mic_pos";
const MIC_SIZE = 40; // h-10 w-10

function readSafeArea(side: "top" | "right" | "bottom" | "left"): number {
  if (typeof window === "undefined") return 0;
  const probe = document.createElement("div");
  probe.style.cssText = `position:fixed;${side}:env(safe-area-inset-${side});visibility:hidden`;
  document.body.appendChild(probe);
  const v = parseFloat(getComputedStyle(probe)[side as "top"]) || 0;
  document.body.removeChild(probe);
  return v;
}

function clampPos(x: number, y: number) {
  if (typeof window === "undefined") return { x, y };
  const pad = 16;
  const minX = Math.max(pad, readSafeArea("left"));
  const minY = Math.max(pad, readSafeArea("top"));
  const maxX = window.innerWidth - MIC_SIZE - Math.max(pad, readSafeArea("right"));
  const maxY = window.innerHeight - MIC_SIZE - Math.max(pad, readSafeArea("bottom"));
  return {
    x: Math.min(Math.max(x, minX), Math.max(minX, maxX)),
    y: Math.min(Math.max(y, minY), Math.max(minY, maxY)),
  };
}

function defaultPos() {
  if (typeof window === "undefined") return { x: 16, y: 16 };
  const pad = Math.max(16, readSafeArea("left"));
  const padB = Math.max(16, readSafeArea("bottom"));
  return { x: pad, y: window.innerHeight - MIC_SIZE - padB };
}

export function GraffitiMic() {
  const [open, setOpen] = useState(false);
  const [recOpen, setRecOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([
    { role: "assistant", content: "Yo. I'm MIC — your old-school mentor. Ask me about flow, multis, hooks, anything. What you working on, fam?" },
  ]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { recording } = useVocalState();
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const dragRef = useRef<{ ox: number; oy: number; px: number; py: number; moved: boolean } | null>(null);

  // Hydrate position after mount (avoids SSR window access)
  useEffect(() => {
    try {
      const saved = localStorage.getItem(MIC_POS_KEY);
      if (saved) {
        const p = JSON.parse(saved) as { x: number; y: number };
        setPos(clampPos(p.x, p.y));
        return;
      }
    } catch { /* ignore */ }
    setPos(defaultPos());
  }, []);

  // Re-clamp on window resize so the button doesn't fall off-screen
  useEffect(() => {
    const onResize = () => setPos((p) => (p ? clampPos(p.x, p.y) : p));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!pos) return;
    (e.currentTarget as HTMLButtonElement).setPointerCapture(e.pointerId);
    dragRef.current = { ox: pos.x, oy: pos.y, px: e.clientX, py: e.clientY, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.px;
    const dy = e.clientY - d.py;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    d.moved = true;
    setPos(clampPos(d.ox + dx, d.oy + dy));
  };
  const onPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    dragRef.current = null;
    try { (e.currentTarget as HTMLButtonElement).releasePointerCapture(e.pointerId); } catch { /* noop */ }
    if (d?.moved) {
      // Suppress the click that would otherwise toggle the recorder right after a drag
      e.preventDefault();
      if (pos) {
        try { localStorage.setItem(MIC_POS_KEY, JSON.stringify(pos)); } catch { /* ignore */ }
      }
    }
  };
  const wasDragged = () => !!dragRef.current?.moved;

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [msgs, open]);

  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    const next: Msg[] = [...msgs, { role: "user", content: text }];
    setMsgs(next);
    setBusy(true);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const accessToken = sess?.session?.access_token;
      if (!accessToken) {
        setMsgs([...next, { role: "assistant", content: "Sign in to chat with MIC, fam." }]);
        return;
      }
      const resp = await fetch(CHAT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        },
        body: JSON.stringify({ messages: next }),
      });
      if (resp.status === 401) { setMsgs([...next, { role: "assistant", content: "Session expired. Sign in again." }]); return; }
      if (resp.status === 429) { setMsgs([...next, { role: "assistant", content: "Hold up, too many bars at once. Try again in a sec." }]); return; }
      if (resp.status === 402) { setMsgs([...next, { role: "assistant", content: "Out of AI credits. Add funds in workspace settings." }]); return; }
      if (!resp.ok || !resp.body) throw new Error("stream failed");

      setMsgs([...next, { role: "assistant", content: "" }]);
      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buf = "", acc = "", done = false;
      while (!done) {
        const { done: d, value } = await reader.read();
        if (d) break;
        buf += decoder.decode(value, { stream: true });
        let i: number;
        while ((i = buf.indexOf("\n")) !== -1) {
          let line = buf.slice(0, i); buf = buf.slice(i + 1);
          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (!line.startsWith("data: ")) continue;
          const j = line.slice(6).trim();
          if (j === "[DONE]") { done = true; break; }
          try {
            const p = JSON.parse(j);
            const c = p.choices?.[0]?.delta?.content;
            if (c) {
              acc += c;
              setMsgs((m) => {
                const copy = [...m];
                copy[copy.length - 1] = { role: "assistant", content: acc };
                return copy;
              });
            }
          } catch { buf = line + "\n" + buf; break; }
        }
      }
    } catch {
      setMsgs((m) => [...m, { role: "assistant", content: "Mic dropped. Try again." }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {!open && (
        <>
          <button
            onClick={() => { if (!wasDragged()) setRecOpen((v) => !v); }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            aria-label="Open recorder"
            className="fixed z-40 group touch-none cursor-grab active:cursor-grabbing select-none"
            style={pos ? { left: pos.x, top: pos.y } : { visibility: "hidden" }}
            title="Drag to move · click to open recorder"
          >
            <span className={`absolute -inset-1 rounded-full blur-md transition-all ${recording ? "bg-destructive/60 animate-pulse" : "bg-primary/30 group-hover:bg-primary/50"}`} />
            <span className={`relative flex items-center justify-center h-10 w-10 rounded-full border-2 border-foreground shadow-[2px_2px_0_0_hsl(var(--foreground))] hover:translate-x-[-1px] hover:translate-y-[-1px] transition-all ${recording ? "bg-destructive" : "bg-gradient-to-br from-primary to-primary/60"}`}>
              <Mic className="h-4 w-4 text-primary-foreground" strokeWidth={2.5} />
            </span>
            <span className="absolute -top-1.5 -left-1.5 px-1.5 py-0.5 rounded-md bg-foreground text-background text-[9px] font-display tracking-widest -rotate-6 shadow">
              {recording ? "REC" : "MIC"}
            </span>
          </button>
          <RecorderPanel open={recOpen} onClose={() => setRecOpen(false)} />
          <button
            onClick={() => setOpen(true)}
            aria-label="Ask MIC mentor"
            className="fixed z-40 right-[max(1rem,env(safe-area-inset-right))] bottom-[max(1rem,env(safe-area-inset-bottom))] sm:right-[max(1.5rem,env(safe-area-inset-right))] sm:bottom-[max(1.5rem,env(safe-area-inset-bottom))] h-12 w-12 sm:h-14 sm:w-14 rounded-full bg-gradient-to-br from-primary to-primary/60 border-2 border-foreground shadow-[4px_4px_0_0_hsl(var(--foreground))] flex items-center justify-center hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0_0_hsl(var(--foreground))] transition-all"
            title="Ask MIC for tips"
          >
            <MessageCircle className="h-6 w-6 text-primary-foreground" strokeWidth={2.5} />
          </button>
        </>
      )}

      {open && (
        <div className="fixed bottom-6 right-6 z-40 w-[360px] max-w-[calc(100vw-2rem)] h-[480px] max-h-[calc(100vh-3rem)] bg-card border-2 border-foreground rounded-lg shadow-[6px_6px_0_0_hsl(var(--foreground))] flex flex-col">
          <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-gradient-to-r from-primary/30 to-transparent">
            <div className="flex items-center gap-2">
              <Mic className="h-4 w-4 text-primary" />
              <span className="font-display text-lg tracking-widest">MIC · MENTOR</span>
            </div>
            <button onClick={() => setOpen(false)} className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
          </div>
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-3">
            {msgs.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] rounded-lg px-3 py-2 text-sm whitespace-pre-wrap ${m.role === "user" ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground"}`}>
                  {m.content || (busy ? <Loader2 className="h-3 w-3 animate-spin" /> : null)}
                </div>
              </div>
            ))}
          </div>
          <div className="p-3 border-t border-border flex gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
              placeholder="Ask MIC for tips…"
              className="flex-1 bg-background border border-border rounded-md px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-ring"
            />
            <button onClick={send} disabled={busy || !input.trim()} className="px-3 rounded-md bg-primary text-primary-foreground disabled:opacity-50">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </button>
          </div>
        </div>
      )}
    </>
  );
}