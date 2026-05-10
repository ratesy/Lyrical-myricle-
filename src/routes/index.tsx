import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BeatPlayer } from "@/components/BeatPlayer";
import { LyricEditor, type LyricEditorHandle } from "@/components/LyricEditor";
import { RhymePanel } from "@/components/RhymePanel";
import { SharePreview } from "@/components/SharePreview";
import { Button } from "@/components/ui/button";
import { Download, Save, FolderOpen, Trash2, Sparkles, Loader2 } from "lucide-react";
import { countBars, countWords, analyzeRhymeScheme, countSyllablesTotal } from "@/lib/lyrics";
import { AppHeader } from "@/components/AppHeader";
import { GraffitiMic } from "@/components/GraffitiMic";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    meta: [
      { title: "Lyrical Mirical Studios" },
      { name: "description", content: "A dark, moody writing studio for rappers and poets. Write bars over your beats with a built-in rhyme dictionary." },
    ],
  }),
});

function Index() {
  const { user, ready } = useAuth();
  const [text, setText] = useState("");
  const [title, setTitle] = useState("");
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [activeWord, setActiveWord] = useState<string | null>(null);
  const [notes, setNotes] = useState<Array<{ id: string; title: string; lyrics: string; updated_at: string }>>([]);
  const [improving, setImproving] = useState(false);
  const [improveOpen, setImproveOpen] = useState(false);
  const [improveResult, setImproveResult] = useState("");
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [savingCloud, setSavingCloud] = useState(false);
  const replaceRef = useRef<((rhyme: string) => void) | null>(null);
  const editorRef = useRef<LyricEditorHandle | null>(null);

  const registerReplace = useCallback((fn: (rhyme: string) => void) => {
    replaceRef.current = fn;
  }, []);

  // Hydrate draft from localStorage on the client only — keeps SSR markup
  // identical to the first client render so React doesn't bail on hydration.
  useEffect(() => {
    if (typeof window === "undefined") return;
    setText(localStorage.getItem("lm_draft_text") ?? "");
    setTitle(localStorage.getItem("lm_draft_title") ?? "");
    setCurrentId(localStorage.getItem("lm_draft_id"));
    setHydrated(true);
  }, []);

  const loadNotes = useCallback(async () => {
    if (!ready || !user) return;
    const { data } = await supabase
      .from("tracks")
      .select("id,title,lyrics,updated_at")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false });
    setNotes(data ?? []);
  }, [user, ready]);

  useEffect(() => { loadNotes(); }, [loadNotes]);

  // Autosave draft to localStorage so it survives navigation/reload
  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem("lm_draft_text", text);
    localStorage.setItem("lm_draft_title", title);
    if (currentId) localStorage.setItem("lm_draft_id", currentId);
    else localStorage.removeItem("lm_draft_id");
  }, [text, title, currentId, hydrated]);

  const saveNote = useCallback(async (silent = false) => {
    if (!user) { if (!silent) toast.error("Sign in to save notes"); return; }
    if (!text.trim() && !title.trim()) return;
    const t = title.trim() || "Untitled";
    setSavingCloud(true);
    if (currentId) {
      const { error } = await supabase.from("tracks").update({ title: t, lyrics: text, updated_at: new Date().toISOString() }).eq("id", currentId);
      setSavingCloud(false);
      if (error) { if (!silent) toast.error(error.message); return; }
      setSavedAt(Date.now());
      if (!silent) toast.success("Updated");
    } else {
      const { data, error } = await supabase.from("tracks").insert({ user_id: user.id, title: t, lyrics: text }).select("id").single();
      setSavingCloud(false);
      if (error) { if (!silent) toast.error(error.message); return; }
      setCurrentId(data.id);
      setSavedAt(Date.now());
      if (!silent) toast.success("Saved");
    }
    loadNotes();
  }, [user, title, text, currentId, loadNotes]);

  // Debounced cloud autosave (1.5s) once signed in
  useEffect(() => {
    if (!user) return;
    if (!text.trim() && !title.trim()) return;
    const h = setTimeout(() => { saveNote(true); }, 1500);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, title, user]);

  const improveFlow = useCallback(async () => {
    if (!user) return toast.error("Sign in to use AI assists");
    if (!text.trim()) return toast.error("Write some bars first");
    setImproving(true);
    try {
      const { data, error } = await supabase.functions.invoke("improve-flow", { body: { lyrics: text } });
      if (error) {
        const msg = (error as { message?: string }).message ?? "AI error";
        if (msg.includes("429")) toast.error("Slow down — rate limit hit. Try again in a few seconds.");
        else if (msg.includes("402")) toast.error("AI credits required. Add funds in workspace settings.");
        else toast.error(msg);
        return;
      }
      const out = (data as { rewritten?: string } | null)?.rewritten ?? "";
      if (!out) return toast.error("AI returned nothing");
      setImproveResult(out);
      setImproveOpen(true);
    } finally {
      setImproving(false);
    }
  }, [user, text]);

  // Keyboard shortcuts: Ctrl/Cmd+S save, Ctrl/Cmd+I improve
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const meta = e.ctrlKey || e.metaKey;
      if (!meta) return;
      if (e.key.toLowerCase() === "s") { e.preventDefault(); saveNote(); }
      else if (e.key.toLowerCase() === "i") { e.preventDefault(); improveFlow(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [saveNote, improveFlow]);

  const openNote = (n: { id: string; title: string; lyrics: string }) => {
    setCurrentId(n.id); setTitle(n.title); setText(n.lyrics);
  };
  const newNote = () => { setCurrentId(null); setTitle(""); setText(""); };
  const deleteNote = async (id: string) => {
    await supabase.from("tracks").delete().eq("id", id);
    if (currentId === id) newNote();
    loadNotes();
  };

  const analysis = useMemo(() => analyzeRhymeScheme(text), [text]);
  const stats = useMemo(() => ({
    words: countWords(text),
    bars: countBars(text),
    syllables: countSyllablesTotal(text),
    scheme: analysis.scheme,
  }), [text, analysis]);

  const focusScheme = () => {
    const first = analysis.lines[0];
    if (first) editorRef.current?.scrollToLine(first.lineIndex);
  };

  const exportTxt = () => {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lyrical-miricals-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <AppHeader />

      <main className="max-w-[1400px] mx-auto px-6 py-6 space-y-6">
        <BeatPlayer />

        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Note title…"
            className="max-w-xs"
          />
          <Button size="sm" onClick={() => saveNote()} disabled={!user}>
            <Save className="h-4 w-4" /> {currentId ? "Update" : "Save"}
          </Button>
          <Button size="sm" variant="outline" onClick={newNote}>New</Button>
          {user && (
            <span className="text-xs text-muted-foreground">
              {savingCloud ? "Saving…" : savedAt ? `Saved · ${timeAgo(savedAt)}` : "Not saved yet"}
            </span>
          )}
          <Sheet>
            <SheetTrigger asChild>
              <Button size="sm" variant="outline"><FolderOpen className="h-4 w-4" /> My Notes</Button>
            </SheetTrigger>
            <SheetContent>
              <SheetHeader><SheetTitle>My Notes</SheetTitle></SheetHeader>
              <ScrollArea className="h-[calc(100vh-100px)] mt-4 pr-2">
                <div className="space-y-2">
                  {notes.length === 0 && <div className="text-sm text-muted-foreground">No saved notes yet.</div>}
                  {notes.map((n) => (
                    <div key={n.id} className="group bg-card border border-border rounded-md p-3 hover:border-primary cursor-pointer" onClick={() => openNote(n)}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-display tracking-wider truncate">{n.title}</div>
                        <button onClick={(e) => { e.stopPropagation(); deleteNote(n.id); }} className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="text-xs text-muted-foreground line-clamp-2 mt-1 whitespace-pre-wrap">{n.lyrics}</div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </SheetContent>
          </Sheet>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-10 gap-6">
          <div className="md:col-span-7 space-y-3">
            <LyricEditor
              ref={editorRef}
              value={text}
              onChange={setText}
              onActiveWord={setActiveWord}
              registerReplace={registerReplace}
              highlightLines={analysis.lines}
            />
            <div className="flex flex-wrap gap-3 text-xs">
              <Stat label="Words" value={stats.words} />
              <Stat label="Bars" value={stats.bars} />
              <Stat label="Syll" value={stats.syllables} />
              <Stat label="Scheme" value={stats.scheme} highlight onClick={focusScheme} />
              <div className="flex-1" />
              <Button variant="outline" size="sm" onClick={improveFlow} disabled={improving || !text.trim()}>
                {improving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                Improve Flow
              </Button>
              <Button variant="outline" size="sm" onClick={exportTxt} disabled={!text.trim()}>
                <Download className="h-4 w-4" />
                Export .txt
              </Button>
              <SharePreview text={text} />
            </div>
          </div>
          <div className="md:col-span-3 h-[480px]">
            <RhymePanel
              word={activeWord}
              onPick={(r) => replaceRef.current?.(r)}
            />
          </div>
        </div>
      </main>
      <GraffitiMic />
      <Dialog open={improveOpen} onOpenChange={setImproveOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Improve Flow — preview</DialogTitle>
            <DialogDescription>Review the AI rewrite. Accept replaces your lyrics; cancel keeps the original.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3 max-h-[50vh] overflow-auto">
            <div>
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1">Original</div>
              <pre className="text-xs whitespace-pre-wrap bg-background/40 border border-border rounded p-2">{text}</pre>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-widest text-primary mb-1">Rewritten</div>
              <pre className="text-xs whitespace-pre-wrap bg-background/40 border border-primary/40 rounded p-2">{improveResult}</pre>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setImproveOpen(false)}>Cancel</Button>
            <Button onClick={() => { setText(improveResult); setImproveOpen(false); toast.success("Bars improved"); }}>Accept</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function timeAgo(ts: number): string {
  const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (s < 5) return "just now";
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  return `${h}h ago`;
}

function Stat({ label, value, highlight, onClick }: { label: string; value: string | number; highlight?: boolean; onClick?: () => void }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      onClick={onClick}
      className={`bg-card border border-border rounded-md px-3 py-2 flex items-center gap-2 ${onClick ? "hover:border-primary cursor-pointer transition-colors" : ""}`}
    >
      <span className="uppercase tracking-widest text-muted-foreground text-[10px]">{label}</span>
      <span className={`font-display text-lg tracking-wider ${highlight ? "text-primary" : "text-foreground"}`}>{value}</span>
    </Tag>
  );
}
