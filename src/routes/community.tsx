import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { GraffitiMic } from "@/components/GraffitiMic";
import { MessageCircle } from "lucide-react";

export const Route = createFileRoute("/community")({
  component: CommunityPage,
  head: () => ({ meta: [{ title: "Community — Lyrical Mirical Studios" }] }),
});

type Collab = {
  id: string; user_id: string; title: string; description: string;
  lyrics_excerpt: string; status: string; created_at: string;
  profiles?: { display_name: string | null } | null;
};

function CommunityPage() {
  const { user } = useAuth();
  const [collabs, setCollabs] = useState<Collab[]>([]);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [responses, setResponses] = useState<Record<string, any[]>>({});
  const [reply, setReply] = useState("");

  const load = async () => {
    const { data } = await supabase
      .from("collabs")
      .select("*, profiles(display_name)")
      .order("created_at", { ascending: false });
    setCollabs((data ?? []) as any);
  };
  useEffect(() => { load(); }, []);

  const post = async () => {
    if (!user || !title.trim()) return;
    const { error } = await supabase.from("collabs").insert({ user_id: user.id, title, description: desc, lyrics_excerpt: excerpt });
    if (error) return toast.error(error.message);
    setTitle(""); setDesc(""); setExcerpt(""); load();
  };

  const openCollab = async (id: string) => {
    setOpenId(openId === id ? null : id);
    const { data } = await supabase.from("collab_responses")
      .select("*, profiles(display_name)").eq("collab_id", id).order("created_at");
    setResponses((r) => ({ ...r, [id]: data ?? [] }));
  };

  const send = async (id: string) => {
    if (!user || !reply.trim()) return;
    const { error } = await supabase.from("collab_responses").insert({ collab_id: id, user_id: user.id, message: reply });
    if (error) return toast.error(error.message);
    setReply(""); openCollab(id);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <AppHeader />
      <main className="max-w-4xl mx-auto px-6 py-8 space-y-6">
        <h1 className="font-display text-4xl tracking-wider">COMMUNITY · COLLABS</h1>
        {user ? (
          <div className="bg-card border border-border rounded-lg p-4 space-y-3">
            <Input placeholder="Collab title (e.g. Need a hook for boom-bap)" value={title} onChange={(e) => setTitle(e.target.value)} />
            <Textarea rows={2} placeholder="What you're looking for…" value={desc} onChange={(e) => setDesc(e.target.value)} />
            <Textarea rows={3} placeholder="Bars/excerpt (optional)" value={excerpt} onChange={(e) => setExcerpt(e.target.value)} />
            <Button onClick={post} disabled={!title.trim()}>Post collab</Button>
          </div>
        ) : (
          <div className="text-muted-foreground"><Link to="/auth" className="text-primary underline">Sign in</Link> to post collabs.</div>
        )}

        <div className="grid gap-3">
          {collabs.map((c) => (
            <div key={c.id} className="bg-card border border-border rounded-lg p-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-display text-xl tracking-wider">{c.title}</div>
                  <div className="text-xs text-muted-foreground">by {c.profiles?.display_name ?? "anon"}</div>
                </div>
                <button onClick={() => openCollab(c.id)} className="text-xs uppercase tracking-widest text-primary inline-flex items-center gap-1">
                  <MessageCircle className="h-3 w-3" /> {openId === c.id ? "Hide" : "Open"}
                </button>
              </div>
              {c.description && <p className="text-sm text-muted-foreground mt-2">{c.description}</p>}
              {c.lyrics_excerpt && <pre className="mt-2 text-xs whitespace-pre-wrap bg-background/40 border border-border rounded p-2">{c.lyrics_excerpt}</pre>}
              {openId === c.id && (
                <div className="mt-3 space-y-2 border-t border-border pt-3">
                  {(responses[c.id] ?? []).map((r) => (
                    <div key={r.id} className="text-sm">
                      <span className="text-primary font-medium">{r.profiles?.display_name ?? "anon"}:</span>{" "}
                      <span className="text-foreground">{r.message}</span>
                    </div>
                  ))}
                  {user && (
                    <div className="flex gap-2">
                      <Input placeholder="Reply…" value={reply} onChange={(e) => setReply(e.target.value)} />
                      <Button onClick={() => send(c.id)} disabled={!reply.trim()}>Send</Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
          {collabs.length === 0 && <div className="text-sm text-muted-foreground">No collabs yet — start one above.</div>}
        </div>
      </main>
      <GraffitiMic />
    </div>
  );
}