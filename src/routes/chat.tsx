import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import { Send } from "lucide-react";

export const Route = createFileRoute("/chat")({
  component: ChatPage,
  head: () => ({ meta: [{ title: "Chat — Lyrical Mirical Studios" }] }),
});

type Profile = { id: string; display_name: string | null; avatar_url: string | null };
type Message = { id: string; sender_id: string; recipient_id: string; body: string; created_at: string };

function ChatPage() {
  const { user, ready } = useAuth();
  const [friends, setFriends] = useState<Profile[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [body, setBody] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  // Load friends
  useEffect(() => {
    if (!ready || !user) return;
    (async () => {
      const { data: f } = await supabase.from("friendships").select("friend_id").eq("user_id", user.id);
      const ids = (f ?? []).map((x: any) => x.friend_id);
      if (ids.length === 0) return setFriends([]);
      const { data: p } = await supabase.from("profiles").select("id,display_name,avatar_url").in("id", ids);
      setFriends((p ?? []) as Profile[]);
      if (!activeId && p && p[0]) setActiveId(p[0].id);
    })();
  }, [ready, user]);

  // Load messages + subscribe
  useEffect(() => {
    if (!user || !activeId) return;
    let mounted = true;
    (async () => {
      const { data } = await supabase
        .from("direct_messages")
        .select("*")
        .or(`and(sender_id.eq.${user.id},recipient_id.eq.${activeId}),and(sender_id.eq.${activeId},recipient_id.eq.${user.id})`)
        .order("created_at", { ascending: true });
      if (mounted) setMessages((data ?? []) as Message[]);
    })();

    const channel = supabase
      .channel(`dm-${user.id}-${activeId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "direct_messages" }, (payload) => {
        const m = payload.new as Message;
        const involves = (m.sender_id === user.id && m.recipient_id === activeId) || (m.sender_id === activeId && m.recipient_id === user.id);
        if (involves) setMessages((prev) => [...prev, m]);
      })
      .subscribe();
    return () => { mounted = false; supabase.removeChannel(channel); };
  }, [user, activeId]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const send = async () => {
    if (!user || !activeId || !body.trim()) return;
    const text = body.trim();
    setBody("");
    const { error } = await supabase.from("direct_messages").insert({ sender_id: user.id, recipient_id: activeId, body: text });
    if (error) toast.error(error.message);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <AppHeader />
      <main className="max-w-6xl mx-auto px-6 py-8">
        <h1 className="font-display text-4xl tracking-wider mb-6">PRIVATE CHAT</h1>
        {!user ? (
          <div className="text-muted-foreground"><Link to="/auth" className="text-primary underline">Sign in</Link> to chat.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-4 h-[70vh]">
            <aside className="bg-card border border-border rounded-lg p-2 overflow-hidden">
              <ScrollArea className="h-full">
                <div className="space-y-1">
                  {friends.length === 0 && <div className="text-sm text-muted-foreground p-3">No friends yet.</div>}
                  {friends.map((f) => (
                    <button key={f.id} onClick={() => setActiveId(f.id)}
                      className={`w-full text-left px-3 py-2 rounded-md transition-colors ${activeId === f.id ? "bg-primary text-primary-foreground" : "hover:bg-secondary"}`}>
                      {f.display_name || "Unknown"}
                    </button>
                  ))}
                </div>
              </ScrollArea>
            </aside>
            <section className="bg-card border border-border rounded-lg flex flex-col overflow-hidden">
              <ScrollArea className="flex-1 p-4">
                <div className="space-y-2">
                  {messages.map((m) => (
                    <div key={m.id} className={`flex ${m.sender_id === user.id ? "justify-end" : "justify-start"}`}>
                      <div className={`px-3 py-2 rounded-lg max-w-[70%] text-sm ${m.sender_id === user.id ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground"}`}>
                        {m.body}
                      </div>
                    </div>
                  ))}
                  <div ref={endRef} />
                </div>
              </ScrollArea>
              <form onSubmit={(e) => { e.preventDefault(); send(); }} className="border-t border-border p-3 flex gap-2">
                <Input value={body} onChange={(e) => setBody(e.target.value)} placeholder={activeId ? "Type a message…" : "Pick a friend"} disabled={!activeId} />
                <Button type="submit" disabled={!activeId || !body.trim()}><Send className="h-4 w-4" /></Button>
              </form>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}