import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Star, Trash2, Globe, Lock, Upload, Play, Music, Search, ArrowDownAZ, Pencil, Check, X } from "lucide-react";
import { Pause, Loader2 } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { GraffitiMic } from "@/components/GraffitiMic";
import { useBlockWindowFileDrops } from "@/hooks/useBlockWindowFileDrops";
import { globalPlayer, useGlobalPlayer } from "@/hooks/useGlobalPlayer";

export const Route = createFileRoute("/library")({
  component: LibraryPage,
  head: () => ({ meta: [{ title: "Library — Lyrical Mirical Studios" }] }),
});

type Track = {
  id: string; user_id: string; title: string; lyrics: string;
  rating: number; is_public: boolean; created_at: string;
};

type Beat = {
  id: string; uploaded_by: string; title: string; storage_path: string;
  duration_seconds: number | null; created_at: string;
};

function LibraryPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const player = useGlobalPlayer();
  const [tracks, setTracks] = useState<Track[]>([]);
  const [title, setTitle] = useState("");
  const [lyrics, setLyrics] = useState("");
  const [beats, setBeats] = useState<Beat[]>([]);
  const [isMain, setIsMain] = useState(false);
  const [beatTitle, setBeatTitle] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"newest" | "oldest" | "title">("newest");
  const [dragActive, setDragActive] = useState(false);
  const dragDepth = useRef(0);

  useBlockWindowFileDrops();
  useEffect(() => {
    const reset = () => { dragDepth.current = 0; setDragActive(false); };
    window.addEventListener("drop", reset);
    window.addEventListener("dragend", reset);
    return () => {
      window.removeEventListener("drop", reset);
      window.removeEventListener("dragend", reset);
    };
  }, []);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const startEdit = (b: Beat) => { setEditingId(b.id); setEditTitle(b.title); };
  const cancelEdit = () => { setEditingId(null); setEditTitle(""); };
  const saveEdit = async (b: Beat) => {
    const next = editTitle.trim();
    if (!next) return toast.error("Title can't be empty");
    if (next === b.title) { cancelEdit(); return; }
    setSavingEdit(true);
    const { error } = await supabase.from("beats").update({ title: next }).eq("id", b.id);
    setSavingEdit(false);
    if (error) return toast.error(error.message);
    setBeats((prev) => prev.map((x) => x.id === b.id ? { ...x, title: next } : x));
    toast.success("Renamed");
    cancelEdit();
  };

  const load = async () => {
    if (!user) return;
    const { data } = await supabase.from("tracks").select("*").eq("user_id", user.id).order("created_at", { ascending: false });
    setTracks(data ?? []);
  };

  const loadBeats = async () => {
    const { data } = await supabase.from("beats").select("*").order("created_at", { ascending: false });
    setBeats((data as Beat[]) ?? []);
  };

  const checkMain = async () => {
    if (!user) { setIsMain(false); return; }
    const { data } = await supabase.from("profiles").select("is_main").eq("id", user.id).maybeSingle();
    setIsMain(!!(data as { is_main?: boolean } | null)?.is_main);
  };

  useEffect(() => { load(); checkMain(); }, [user]);
  useEffect(() => { loadBeats(); }, []);

  const beatPublicUrl = (path: string) =>
    supabase.storage.from("beats").getPublicUrl(path).data.publicUrl;

  const uploadBeat = async (file: File) => {
    if (!user) return toast.error("Sign in first");
    if (!isMain) return toast.error("Only the main profile can upload beats");
    if (!file.type.startsWith("audio/") && !/\.(mp3|wav|m4a|aac|ogg)$/i.test(file.name)) {
      return toast.error("That doesn't look like an audio file");
    }
    const name = beatTitle.trim() || file.name.replace(/\.[^.]+$/, "");
    const ext = file.name.split(".").pop() || "mp3";
    const path = `${user.id}/${Date.now()}.${ext}`;
    setUploading(true);
    setUploadProgress(0);
    // Fake progressive ticks since supabase-js v2 doesn't expose XHR progress.
    const ticker = window.setInterval(() => {
      setUploadProgress((p) => (p < 90 ? p + Math.max(1, (90 - p) / 12) : p));
    }, 200);
    const { error: upErr } = await supabase.storage.from("beats").upload(path, file, { contentType: file.type });
    window.clearInterval(ticker);
    if (upErr) {
      setUploading(false); setUploadProgress(0);
      return toast.error(upErr.message);
    }
    setUploadProgress(95);
    const { error: insErr } = await supabase.from("beats").insert({
      uploaded_by: user.id, title: name, storage_path: path,
    });
    setUploadProgress(100);
    setTimeout(() => { setUploading(false); setUploadProgress(0); }, 400);
    if (insErr) return toast.error(insErr.message);
    setBeatTitle("");
    toast.success("Beat added");
    loadBeats();
  };

  const visibleBeats = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = q ? beats.filter((b) => b.title.toLowerCase().includes(q)) : beats;
    const sorted = [...filtered];
    sorted.sort((a, b) => {
      if (sort === "title") return a.title.localeCompare(b.title);
      const da = new Date(a.created_at).getTime();
      const db = new Date(b.created_at).getTime();
      return sort === "oldest" ? da - db : db - da;
    });
    return sorted;
  }, [beats, search, sort]);

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    dragDepth.current = 0;
    setDragActive(false);
    if (!isMain) return toast.error("Only the main profile can upload beats");
    const file = e.dataTransfer.files?.[0];
    if (file) uploadBeat(file);
  };
  const onDragOver = (e: React.DragEvent) => { e.preventDefault(); };
  const onDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    dragDepth.current += 1;
    setDragActive(true);
  };
  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragActive(false);
  };

  const removeBeat = async (b: Beat) => {
    await supabase.storage.from("beats").remove([b.storage_path]);
    await supabase.from("beats").delete().eq("id", b.id);
    loadBeats();
  };

  const useBeat = (b: Beat) => {
    const url = beatPublicUrl(b.storage_path);
    window.dispatchEvent(new CustomEvent("lm:load-beat", { detail: { url, name: b.title } }));
    navigate({ to: "/" });
    toast.success(`Loaded "${b.title}" into the studio`);
  };

  const add = async () => {
    if (!user || !title.trim()) return;
    const { error } = await supabase.from("tracks").insert({ user_id: user.id, title, lyrics });
    if (error) return toast.error(error.message);
    setTitle(""); setLyrics(""); load();
  };

  const setRating = async (id: string, rating: number) => {
    await supabase.from("tracks").update({ rating }).eq("id", id);
    load();
  };
  const togglePublic = async (t: Track) => {
    await supabase.from("tracks").update({ is_public: !t.is_public }).eq("id", t.id);
    load();
  };
  const remove = async (id: string) => {
    await supabase.from("tracks").delete().eq("id", id);
    load();
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <AppHeader />
      <main className="max-w-5xl mx-auto px-6 py-8 space-y-6">
        <h1 className="font-display text-4xl tracking-wider">LIBRARY</h1>

        {/* Instrumentals — public list */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Music className="h-5 w-5 text-primary" />
            <h2 className="font-display text-2xl tracking-wider">INSTRUMENTALS</h2>
            <span className="text-xs text-muted-foreground">
              {visibleBeats.length}{search ? ` / ${beats.length}` : ""} beat{beats.length === 1 ? "" : "s"}
            </span>
          </div>

          {/* Search + sort */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search beats…"
                className="pl-8"
              />
            </div>
            <Select value={sort} onValueChange={(v) => setSort(v as typeof sort)}>
              <SelectTrigger className="w-[160px]">
                <ArrowDownAZ className="h-4 w-4 mr-1 opacity-70" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Newest first</SelectItem>
                <SelectItem value="oldest">Oldest first</SelectItem>
                <SelectItem value="title">Title (A–Z)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {isMain && (
            <div className="space-y-2">
              <Input
                placeholder="Beat title (optional)"
                value={beatTitle}
                onChange={(e) => setBeatTitle(e.target.value)}
                disabled={uploading}
              />
              <label
                data-lm-dropzone
                onDrop={onDrop}
                onDragOver={onDragOver}
                onDragEnter={onDragEnter}
                onDragLeave={onDragLeave}
                className={`block cursor-pointer rounded-lg border-2 border-dashed p-8 text-center transition-colors ${
                  dragActive ? "border-primary bg-primary/10" : "border-border bg-card hover:bg-secondary/40"
                } ${uploading ? "pointer-events-none opacity-70" : ""}`}
              >
                <input
                  type="file"
                  accept="audio/mpeg,audio/wav,audio/mp3,audio/aac,audio/ogg,.mp3,.wav,.m4a,.aac,.ogg"
                  className="hidden"
                  disabled={uploading}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) uploadBeat(f);
                  }}
                />
                <Upload className={`h-8 w-8 mx-auto mb-2 ${dragActive ? "text-primary" : "text-muted-foreground"}`} />
                <div className="font-display tracking-wider text-lg">
                  {uploading
                    ? `Uploading… ${Math.round(uploadProgress)}%`
                    : dragActive
                      ? "Drop to upload"
                      : "Drag & drop a beat here"}
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  or click to browse — MP3, WAV, M4A, AAC, OGG
                </div>
                {uploading && <Progress value={uploadProgress} className="h-1.5 mt-3" />}
              </label>
            </div>
          )}

          <div className="grid gap-2">
            {visibleBeats.length === 0 && (
              <div className="text-sm text-muted-foreground">
                {beats.length === 0 ? "No instrumentals yet." : "No beats match that search."}
              </div>
            )}
            {visibleBeats.map((b) => (
              <div key={b.id} className="bg-card border border-border rounded-lg p-3 flex items-center gap-3">
                {(() => {
                  const isCurrent = player.beat?.id === b.id;
                  const isPlaying = isCurrent && player.isPlaying;
                  const isLoading = isCurrent && player.isLoading;
                  return (
                    <Button
                      size="icon"
                      variant={isCurrent ? "default" : "outline"}
                      className="h-9 w-9 rounded-full"
                      onClick={() =>
                        globalPlayer.toggle({ id: b.id, title: b.title, src: beatPublicUrl(b.storage_path) })
                      }
                      title={isPlaying ? "Pause" : "Play"}
                    >
                      {isLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : isPlaying ? (
                        <Pause className="h-4 w-4" />
                      ) : (
                        <Play className="h-4 w-4" />
                      )}
                    </Button>
                  );
                })()}
                <div className="flex-1 min-w-0">
                  {editingId === b.id ? (
                    <div className="flex items-center gap-1">
                      <Input
                        autoFocus
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") saveEdit(b);
                          if (e.key === "Escape") cancelEdit();
                        }}
                        disabled={savingEdit}
                        className="h-8"
                      />
                      <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => saveEdit(b)} disabled={savingEdit} title="Save">
                        <Check className="h-4 w-4" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-8 w-8" onClick={cancelEdit} disabled={savingEdit} title="Cancel">
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <div className="font-display tracking-wider truncate">{b.title}</div>
                      {player.beat?.id === b.id && (
                        <span className="text-[10px] uppercase tracking-widest text-primary">
                          {player.isPlaying ? "Playing" : "Paused"}
                        </span>
                      )}
                      {isMain && (
                        <button onClick={() => startEdit(b)} className="text-muted-foreground hover:text-foreground" title="Rename">
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                  <button
                    onClick={() => useBeat(b)}
                    className="mt-1 text-[11px] uppercase tracking-widest text-muted-foreground hover:text-primary transition-colors"
                    title="Load into studio editor"
                  >
                    Load into studio →
                  </button>
                </div>
                {isMain && (
                  <button onClick={() => removeBeat(b)} className="text-muted-foreground hover:text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        {!user ? (
          <div className="text-muted-foreground"><Link to="/auth" className="text-primary underline">Sign in</Link> to save tracks.</div>
        ) : (
          <>
            <div className="bg-card border border-border rounded-lg p-4 space-y-3">
              <Input placeholder="Track title" value={title} onChange={(e) => setTitle(e.target.value)} />
              <Textarea rows={4} placeholder="Lyrics…" value={lyrics} onChange={(e) => setLyrics(e.target.value)} />
              <Button onClick={add} disabled={!title.trim()}>Add to library</Button>
            </div>
            <div className="grid gap-3">
              {tracks.map((t) => (
                <div key={t.id} className="bg-card border border-border rounded-lg p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-display text-xl tracking-wider">{t.title}</div>
                    <div className="flex items-center gap-1">
                      {[1,2,3,4,5].map((n) => (
                        <button key={n} onClick={() => setRating(t.id, n)}>
                          <Star className={`h-4 w-4 ${n <= t.rating ? "fill-primary text-primary" : "text-muted-foreground"}`} />
                        </button>
                      ))}
                      <button onClick={() => togglePublic(t)} className="ml-2 text-muted-foreground hover:text-foreground" title="Toggle public">
                        {t.is_public ? <Globe className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                      </button>
                      <button onClick={() => remove(t.id)} className="text-muted-foreground hover:text-destructive ml-1">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <pre className="text-xs whitespace-pre-wrap text-muted-foreground line-clamp-6">{t.lyrics}</pre>
                </div>
              ))}
              {tracks.length === 0 && <div className="text-sm text-muted-foreground">No tracks yet.</div>}
            </div>
          </>
        )}
      </main>
      <GraffitiMic />
    </div>
  );
}