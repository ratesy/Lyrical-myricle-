import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Crown } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { GraffitiMic } from "@/components/GraffitiMic";

export const Route = createFileRoute("/profile")({
  component: ProfilePage,
  head: () => ({ meta: [{ title: "Profile — Lyrical Mirical Studios" }] }),
});

function ProfilePage() {
  const { user, loading } = useAuth();
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [avatar, setAvatar] = useState("");
  const [busy, setBusy] = useState(false);
  const [isMain, setIsMain] = useState(false);
  const [mainExists, setMainExists] = useState(false);
  const [friendCount, setFriendCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle().then(({ data }) => {
      if (data) {
        setDisplayName(data.display_name ?? "");
        setBio(data.bio ?? "");
        setAvatar(data.avatar_url ?? "");
        setIsMain(!!(data as { is_main?: boolean }).is_main);
      }
    });
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("is_main", true).then(({ count }) => {
      setMainExists((count ?? 0) > 0);
    });
    supabase.from("friendships").select("id", { count: "exact", head: true }).eq("user_id", user.id).then(({ count }) => {
      setFriendCount(count ?? 0);
    });
  }, [user]);

  const save = async () => {
    if (!user) return;
    setBusy(true);
    const { error } = await supabase.from("profiles").upsert({
      id: user.id, display_name: displayName, bio, avatar_url: avatar, updated_at: new Date().toISOString(),
    });
    setBusy(false);
    if (error) toast.error(error.message); else toast.success("Profile saved");
  };

  const claimMain = async () => {
    if (!user) return;
    const { error } = await supabase.from("profiles").update({ is_main: true }).eq("id", user.id);
    if (error) return toast.error(error.message);
    setIsMain(true); setMainExists(true);
    toast.success("You are now the main profile");
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <AppHeader />
      <main className="max-w-3xl mx-auto px-6 py-8">
        <h1 className="font-display text-4xl tracking-wider mb-6">PROFILE</h1>
        {loading ? null : !user ? (
          <div className="text-muted-foreground">
            <Link to="/auth" className="text-primary underline">Sign in</Link> to manage your profile.
          </div>
        ) : (
          <div className="space-y-4 bg-card border border-border rounded-lg p-6">
            <div className="flex items-center gap-4">
              <div className="h-20 w-20 rounded-full bg-secondary overflow-hidden border border-border">
                {avatar ? <img src={avatar} alt="" className="h-full w-full object-cover" /> : null}
              </div>
              <div className="flex-1 space-y-2">
                <label className="text-xs uppercase tracking-widest text-muted-foreground">Display name</label>
                <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-widest text-muted-foreground">Avatar URL</label>
              <Input value={avatar} onChange={(e) => setAvatar(e.target.value)} placeholder="https://…" />
            </div>
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-widest text-muted-foreground">Bio</label>
              <Textarea rows={4} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Tell the world about your bars…" />
            </div>
            <div className="text-xs text-muted-foreground">{user.email}</div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              {isMain && <span className="inline-flex items-center gap-1 text-primary"><Crown className="h-3.5 w-3.5" /> Main profile</span>}
              <span>{friendCount} friends</span>
            </div>
            {!mainExists && !isMain && (
              <Button variant="outline" onClick={claimMain}>
                <Crown className="h-4 w-4" /> Become the main profile
              </Button>
            )}
            <Button onClick={save} disabled={busy}>{busy ? "Saving…" : "Save profile"}</Button>
          </div>
        )}
      </main>
      <GraffitiMic />
    </div>
  );
}